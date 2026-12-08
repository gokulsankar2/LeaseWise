var log = Logger.for('LeaseDocumentProcessor');

function processUpload(studentId, originalFilename, mimeType, base64Content, shareAnonymized) {
  UsageGuard.assertUploadSize(base64Content);
  UsageGuard.assertUnderDailyLimit(studentId, 'lease_review', UsageGuard.MAX_LEASE_UPLOADS_PER_DAY);

  var doc = LeaseDocument.make({
    student: { id: studentId },
    originalFilename: originalFilename,
    mimeType: mimeType,
    processingStatus: 'extracting',
    uploadedAt: DateTime.now(),
    retentionExpiresAt: DateTime.now().plusDays(LeaseDocumentProcessor.DEFAULT_RETENTION_DAYS),
    shareAnonymized: !!shareAnonymized,
  }).create();

  LwAuditEvent.make({
    actorUserId: User.myUser() ? User.myUser().id : null,
    eventCategory: 'document_access',
    eventDescription: 'Student uploaded lease document "' + originalFilename + '".',
    targetTypeName: 'LeaseDocument',
    targetId: doc.id,
    occurredAt: DateTime.now(),
  }).create();

  try {
    var extracted = LeaseDocTextExtractor.extractFromBase64(base64Content, mimeType);
    LeaseDocument.make({ id: doc.id, pageCount: extracted.pageCount, ocrApplied: false }).merge();

    if (extracted.ocrNeeded) {
      LeaseDocument.make({
        id: doc.id,
        processingStatus: 'error',
        processingError:
          'This document appears to be scanned or image-only with little selectable text. OCR is not yet supported for this app — please upload a digital PDF or Word document with selectable text.',
      }).merge();
      return LeaseDocument.make({ id: doc.id }).get(
        'id, originalFilename, processingStatus, processingError, uploadedAt, retentionExpiresAt'
      );
    }

    if (extracted.pageCount > UsageGuard.MAX_PAGES_PER_DOCUMENT) {
      LeaseDocument.make({
        id: doc.id,
        processingStatus: 'error',
        processingError:
          'This document is ' + extracted.pageCount + ' pages, longer than the ' + UsageGuard.MAX_PAGES_PER_DOCUMENT +
          '-page limit LeaseWise can analyze clause-by-clause right now. Try uploading just the lease agreement itself, without attached addenda or move-in checklists.',
      }).merge();
      return LeaseDocument.make({ id: doc.id }).get(
        'id, originalFilename, processingStatus, processingError, uploadedAt, retentionExpiresAt'
      );
    }

    return LeaseDocumentProcessor.runPipeline(doc.id, extracted.fullText);
  } catch (e) {
    log.error('processUpload failed for {}: {}', doc.id, e.message);
    LeaseDocument.make({ id: doc.id, processingStatus: 'error', processingError: e.message }).merge();
    return LeaseDocument.make({ id: doc.id }).get(
      'id, originalFilename, processingStatus, processingError, uploadedAt, retentionExpiresAt'
    );
  }
}

function processPlainText(studentId, originalFilename, plainText, shareAnonymized) {
  var doc = LeaseDocument.make({
    student: { id: studentId },
    originalFilename: originalFilename,
    mimeType: 'text/plain',
    processingStatus: 'extracting',
    pageCount: 1,
    ocrApplied: false,
    uploadedAt: DateTime.now(),
    retentionExpiresAt: DateTime.now().plusDays(LeaseDocumentProcessor.DEFAULT_RETENTION_DAYS),
    shareAnonymized: !!shareAnonymized,
  }).create();

  try {
    return LeaseDocumentProcessor.runPipeline(doc.id, plainText);
  } catch (e) {
    log.error('processPlainText failed for {}: {}', doc.id, e.message);
    LeaseDocument.make({ id: doc.id, processingStatus: 'error', processingError: e.message }).merge();
    return LeaseDocument.make({ id: doc.id }).get(
      'id, originalFilename, processingStatus, processingError, uploadedAt, retentionExpiresAt'
    );
  }
}

function runPipeline(documentId, rawFullText) {
  var startedAt = DateTime.now();
  var studentId = null;
  try {
    var docRef = LeaseDocument.make({ id: documentId }).get('id, student');
    studentId = docRef.student ? docRef.student.id : null;
  } catch (e) {
    studentId = null;
  }

  LeaseDocument.make({ id: documentId, processingStatus: 'redacting' }).merge();

  var redaction = PiiRedactor.redact(rawFullText);
  LeaseDocument.make({
    id: documentId,
    redactedText: redaction.redactedText,
    redactionSpansJson: redaction.redactionSpansJson,
    processingStatus: 'analyzing',
  }).merge();

  var spans = LeaseClauseSplitter.split(redaction.redactedText);
  spans.each(function (span) {
    LeaseClause.make({
      leaseDocument: { id: documentId },
      sectionId: span.sectionId,
      clauseOrdinal: span.clauseOrdinal,
      clauseText: span.clauseText,
      pageNumber: span.pageNumber,
    }).create();
  });

  var clauses = LeaseClause.fetch({
    filter: Filter.eq('leaseDocument', documentId),
    order: 'clauseOrdinal',
    limit: UsageGuard.MAX_CLAUSES_CLASSIFIED_PER_DOCUMENT,
    include: 'id, clauseText, sectionId',
  }).objs;

  if (spans.length > clauses.length) {
    log.warn(
      'Document {} split into {} clauses; only classifying the first {} (MAX_CLAUSES_CLASSIFIED_PER_DOCUMENT) to bound LLM cost.',
      documentId, spans.length, clauses.length
    );
  }

  var tokensUsedTotal = 0;
  clauses.each(function (clause) {
    var candidateIds = RuleRetriever.retrieveCandidates(clause.clauseText, 8);
    var verdict = LeaseClauseClassifier.classify(clause.clauseText, candidateIds);
    tokensUsedTotal += verdict.tokensUsed || 0;

    LeaseFinding.make({
      leaseDocument: { id: documentId },
      leaseClause: { id: clause.id },
      label: verdict.label,
      ruleIdsJson: JSON.stringify(verdict.ruleIds.toNative()),
      explanationPlainEnglish: verdict.explanationPlainEnglish,
      confidence: verdict.confidence,
      suggestedQuestionsJson: JSON.stringify(verdict.suggestedQuestions.toNative()),
      suggestedEdit: verdict.suggestedEdit,
      surfaced: verdict.label !== 'standard',
    }).create();
  });

  var missingRuleIds = MissingDisclosureDetector.detectMissing(redaction.redactedText);
  missingRuleIds.each(function (ruleId) {
    LeaseFinding.make({
      leaseDocument: { id: documentId },
      leaseClause: null,
      label: 'missing_required',
      ruleIdsJson: JSON.stringify([ruleId]),
      explanationPlainEnglish: 'This required disclosure does not appear anywhere in the lease.',
      confidence: 0.7,
      suggestedQuestionsJson: JSON.stringify(['Can you confirm this disclosure was provided, and send me a copy?']),
      surfaced: true,
    }).create();
  });

  LeaseDocument.make({ id: documentId, processingStatus: 'complete' }).merge();

  try {
    LwAgentRun.make({
      student: studentId ? { id: studentId } : null,
      agentType: 'lease_review',
      latencyMs: DateTime.deltaSeconds(startedAt, DateTime.now()) * 1000,
      tokenCount: tokensUsedTotal,
      outputJson: JSON.stringify({ clauseCount: clauses.length, missingDisclosureCount: missingRuleIds.length }),
      startedAt: startedAt,
      completedAt: DateTime.now(),
      success: true,
    }).create();
  } catch (e) {
    log.warn('Failed to log AgentRun for lease_review: {}', e.message);
  }

  return LeaseDocument.make({ id: documentId }).get(
    'id, originalFilename, mimeType, pageCount, redactedText, processingStatus, uploadedAt, retentionExpiresAt, shareAnonymized'
  );
}
