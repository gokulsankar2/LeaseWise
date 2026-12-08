// Ported from pkg2d5160e6/src/LeaseDocumentProcessor.js
import { db } from '../db.js';
import { genId, nowIso, mapRow } from '../dbutil.js';
import * as usageGuard from '../usageGuard.js';
import { logAgentRun } from '../agentRun.js';
import { extractFromBase64 } from './docTextExtractor.js';
import { redact } from './piiRedactor.js';
import { split as splitClauses } from './clauseSplitter.js';
import { retrieveCandidates } from './ruleRetriever.js';
import { classify } from './clauseClassifier.js';
import { detectMissing } from './missingDisclosureDetector.js';

const DEFAULT_RETENTION_DAYS = 30;
const DOC_REF_FIELDS = ['student'];
const DOC_BOOL_FIELDS = ['ocrApplied', 'shareAnonymized'];

function getDocument(id: string) {
  const row = db.prepare('SELECT * FROM lease_document WHERE id = ?').get(id);
  return mapRow(row as Record<string, unknown>, { refFields: DOC_REF_FIELDS, boolFields: DOC_BOOL_FIELDS });
}

export async function processUpload(
  studentId: string,
  originalFilename: string,
  mimeType: string,
  base64Content: string,
  shareAnonymized: boolean
) {
  usageGuard.assertUploadSize(base64Content);
  usageGuard.assertUnderDailyLimit(studentId, 'lease_review', usageGuard.MAX_LEASE_UPLOADS_PER_DAY);

  const id = genId('doc');
  const uploadedAt = nowIso();
  const retentionExpiresAt = new Date(Date.now() + DEFAULT_RETENTION_DAYS * 86400 * 1000).toISOString();

  db.prepare(
    `INSERT INTO lease_document (id, student_id, original_filename, mime_type, processing_status, uploaded_at, retention_expires_at, share_anonymized)
     VALUES (?, ?, ?, ?, 'extracting', ?, ?, ?)`
  ).run(id, studentId, originalFilename, mimeType, uploadedAt, retentionExpiresAt, shareAnonymized ? 1 : 0);

  db.prepare(
    `INSERT INTO lw_audit_event (id, event_category, event_description, target_type_name, target_id, occurred_at)
     VALUES (?, 'document_access', ?, 'LeaseDocument', ?, ?)`
  ).run(genId('audit'), `Student uploaded lease document "${originalFilename}".`, id, nowIso());

  try {
    const extracted = await extractFromBase64(base64Content, mimeType);
    db.prepare('UPDATE lease_document SET page_count = ?, ocr_applied = 0 WHERE id = ?').run(extracted.pageCount, id);

    if (extracted.ocrNeeded) {
      db.prepare('UPDATE lease_document SET processing_status = ?, processing_error = ? WHERE id = ?').run(
        'error',
        'This document appears to be scanned or image-only with little selectable text. OCR is not yet supported for this app — please upload a digital PDF or Word document with selectable text.',
        id
      );
      return getDocument(id);
    }

    if (extracted.pageCount > usageGuard.MAX_PAGES_PER_DOCUMENT) {
      db.prepare('UPDATE lease_document SET processing_status = ?, processing_error = ? WHERE id = ?').run(
        'error',
        `This document is ${extracted.pageCount} pages, longer than the ${usageGuard.MAX_PAGES_PER_DOCUMENT}-page limit LeaseWise can analyze clause-by-clause right now. Try uploading just the lease agreement itself, without attached addenda or move-in checklists.`,
        id
      );
      return getDocument(id);
    }

    return await runPipeline(id, extracted.fullText);
  } catch (e) {
    db.prepare('UPDATE lease_document SET processing_status = ?, processing_error = ? WHERE id = ?').run('error', (e as Error).message, id);
    return getDocument(id);
  }
}

export async function processPlainText(studentId: string, originalFilename: string, plainText: string, shareAnonymized: boolean) {
  const id = genId('doc');
  const uploadedAt = nowIso();
  const retentionExpiresAt = new Date(Date.now() + DEFAULT_RETENTION_DAYS * 86400 * 1000).toISOString();

  db.prepare(
    `INSERT INTO lease_document (id, student_id, original_filename, mime_type, page_count, ocr_applied, processing_status, uploaded_at, retention_expires_at, share_anonymized)
     VALUES (?, ?, ?, 'text/plain', 1, 0, 'extracting', ?, ?, ?)`
  ).run(id, studentId, originalFilename, uploadedAt, retentionExpiresAt, shareAnonymized ? 1 : 0);

  try {
    return await runPipeline(id, plainText);
  } catch (e) {
    db.prepare('UPDATE lease_document SET processing_status = ?, processing_error = ? WHERE id = ?').run('error', (e as Error).message, id);
    return getDocument(id);
  }
}

export async function runPipeline(documentId: string, rawFullText: string) {
  const startedAt = nowIso();
  const docRow = db.prepare('SELECT student_id FROM lease_document WHERE id = ?').get(documentId) as { student_id: string } | undefined;
  const studentId = docRow ? docRow.student_id : null;

  db.prepare('UPDATE lease_document SET processing_status = ? WHERE id = ?').run('redacting', documentId);

  const redaction = redact(rawFullText);
  db.prepare('UPDATE lease_document SET redacted_text = ?, redaction_spans_json = ?, processing_status = ? WHERE id = ?').run(
    redaction.redactedText,
    redaction.redactionSpansJson,
    'analyzing',
    documentId
  );

  const spans = splitClauses(redaction.redactedText);
  const insertClause = db.prepare(
    `INSERT INTO lease_clause (id, lease_document_id, section_id, clause_ordinal, clause_text, page_number) VALUES (?, ?, ?, ?, ?, ?)`
  );
  for (const span of spans) {
    insertClause.run(genId('clause'), documentId, span.sectionId, span.clauseOrdinal, span.clauseText, span.pageNumber);
  }

  const allClauses = db
    .prepare('SELECT id, clause_text FROM lease_clause WHERE lease_document_id = ? ORDER BY clause_ordinal LIMIT ?')
    .all(documentId, usageGuard.MAX_CLAUSES_CLASSIFIED_PER_DOCUMENT) as { id: string; clause_text: string }[];

  if (spans.length > allClauses.length) {
    console.warn(
      `Document ${documentId} split into ${spans.length} clauses; only classifying the first ${allClauses.length} (MAX_CLAUSES_CLASSIFIED_PER_DOCUMENT) to bound LLM cost.`
    );
  }

  const insertFinding = db.prepare(
    `INSERT INTO lease_finding (id, lease_document_id, lease_clause_id, label, rule_ids_json, explanation_plain_english, confidence, suggested_questions_json, suggested_edit, surfaced)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );

  let tokensUsedTotal = 0;
  for (const clause of allClauses) {
    const candidateIds = retrieveCandidates(clause.clause_text, 8);
    const verdict = await classify(clause.clause_text, candidateIds);
    tokensUsedTotal += verdict.tokensUsed || 0;

    insertFinding.run(
      genId('finding'),
      documentId,
      clause.id,
      verdict.label,
      JSON.stringify(verdict.ruleIds),
      verdict.explanationPlainEnglish,
      verdict.confidence,
      JSON.stringify(verdict.suggestedQuestions),
      verdict.suggestedEdit,
      verdict.label !== 'standard' ? 1 : 0
    );
  }

  const missingRuleIds = detectMissing(redaction.redactedText);
  for (const ruleId of missingRuleIds) {
    insertFinding.run(
      genId('finding'),
      documentId,
      null,
      'missing_required',
      JSON.stringify([ruleId]),
      'This required disclosure does not appear anywhere in the lease.',
      0.7,
      JSON.stringify(['Can you confirm this disclosure was provided, and send me a copy?']),
      null,
      1
    );
  }

  db.prepare('UPDATE lease_document SET processing_status = ? WHERE id = ?').run('complete', documentId);

  logAgentRun({
    studentId,
    agentType: 'lease_review',
    startedAt,
    success: true,
    tokenCount: tokensUsedTotal,
    outputJson: JSON.stringify({ clauseCount: allClauses.length, missingDisclosureCount: missingRuleIds.length }),
  });

  return getDocument(documentId);
}

export function deleteMyDocument(documentId: string): boolean {
  const doc = db.prepare('SELECT original_filename FROM lease_document WHERE id = ?').get(documentId) as
    | { original_filename: string }
    | undefined;
  if (!doc) return true;

  db.prepare('DELETE FROM lease_finding WHERE lease_document_id = ?').run(documentId);
  db.prepare('DELETE FROM lease_clause WHERE lease_document_id = ?').run(documentId);

  db.prepare(
    `INSERT INTO lw_audit_event (id, event_category, event_description, target_type_name, target_id, occurred_at)
     VALUES (?, 'document_delete', ?, 'LeaseDocument', ?, ?)`
  ).run(genId('audit'), `Student deleted their lease document "${doc.original_filename}".`, documentId, nowIso());

  db.prepare('DELETE FROM lease_document WHERE id = ?').run(documentId);
  return true;
}
