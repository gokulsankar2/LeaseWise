// Ported 1:1 from pkg2d5160e6/src/LeaseChat.js
import { db } from '../db.js';
import { nowIso } from '../dbutil.js';
import * as usageGuard from '../usageGuard.js';
import { logAgentRun } from '../agentRun.js';
import { complete } from '../llm.js';

const MAX_CLAUSE_CONTEXT_CHARS = 14000;

export interface LeaseChatAnswer {
  answer: string;
  citationsJson: string;
  escalateToSls: boolean;
}

function parseJsonLoosely(text: string | null | undefined): Record<string, unknown> | null {
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    // fall through
  }
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start === -1 || end === -1 || end <= start) return null;
  try {
    return JSON.parse(text.substring(start, end + 1));
  } catch {
    return null;
  }
}

export async function ask(documentId: string, question: string): Promise<LeaseChatAnswer> {
  const startedAt = nowIso();
  const doc = db.prepare('SELECT student_id FROM lease_document WHERE id = ?').get(documentId) as { student_id: string } | undefined;
  const studentId = doc ? doc.student_id : null;

  usageGuard.assertTextLength(question, usageGuard.MAX_QUESTION_CHARS, 'question');
  usageGuard.assertUnderDailyLimit(studentId, 'lease_chat', usageGuard.MAX_LEASE_CHAT_PER_DAY);

  const clauses = db
    .prepare('SELECT section_id, clause_ordinal, clause_text FROM lease_clause WHERE lease_document_id = ? ORDER BY clause_ordinal LIMIT 200')
    .all(documentId) as { section_id: string | null; clause_ordinal: number; clause_text: string }[];

  const clauseLines: string[] = [];
  const validSectionRefs = new Set<string>();
  let usedChars = 0;
  for (const c of clauses) {
    const ref = c.section_id || `clause ${c.clause_ordinal}`;
    validSectionRefs.add(ref);
    validSectionRefs.add(`§${c.clause_ordinal}`);
    const line = `${ref}: ${c.clause_text.replace(/\s+/g, ' ').substring(0, 600)}`;
    if (usedChars + line.length > MAX_CLAUSE_CONTEXT_CHARS) continue;
    usedChars += line.length;
    clauseLines.push(line);
  }

  const rules = db
    .prepare('SELECT rule_id, severity_if_matched, title, summary, citation FROM lease_rule LIMIT 50')
    .all() as { rule_id: string; severity_if_matched: string; title: string; summary: string | null; citation: string | null }[];
  const validRuleIds = new Set(rules.map((r) => r.rule_id));
  const ruleLines = rules.map((r) => `${r.rule_id} | ${r.severity_if_matched} | ${r.title} | ${r.summary} | ${r.citation || 'n/a'}`);

  const systemPrompt = [
    "You answer a student's questions about THEIR lease. Ground every answer in:",
    '(1) the clauses of this lease (redacted, with section refs), and',
    '(2) the rule library (for general Michigan / Ann Arbor law).',
    '',
    'Rules:',
    '- Start with the direct answer in one sentence, then quote the relevant clause(s) with section refs, e.g. "§12: \'...\'".',
    '- If the lease does not address the question, say "Your lease does not address this," then give the general rule from the rule library WITH its rule_id and citation, or say you do not know.',
    '- Never invent clauses, numbers, dates, or citations. Never cite anything not in the rule library or not a real section ref from this lease.',
    '- If a relevant clause is flagged likely_unenforceable, say so and include that the student should contact U-M Student Legal Services for a free review.',
    '- Not legal advice: never tell the student to break the lease, withhold rent, or take legal action; explain options and point to Student Legal Services.',
    '- Keep answers under 120 words unless asked for more.',
    '- Refuse politely and say this is outside what you can help with if asked for something other than questions about this lease or Michigan/Ann Arbor rental law (e.g. general legal advice unrelated to leases, personal legal representation).',
    '',
    'Respond with STRICT JSON ONLY, no markdown fencing, matching exactly this schema:',
    '{"answer": "...", "citations": [{"type": "clause"|"rule", "ref": "..."}], "escalate_to_sls": true|false}',
  ].join('\n');

  const userPrompt = `LEASE CLAUSES:\n${clauseLines.join('\n')}\n\nRULE LIBRARY:\n${ruleLines.join('\n')}\n\nQUESTION:\n${question}`;

  let tokensUsed = 0;
  let raw: string;
  try {
    const result = await complete(systemPrompt, userPrompt, 600);
    raw = result.text;
    tokensUsed += result.totalTokens || 0;
  } catch (e) {
    logAgentRun({ studentId, agentType: 'lease_chat', startedAt, success: false, tokenCount: tokensUsed, errorMessage: (e as Error).message });
    throw e;
  }

  let parsed = parseJsonLoosely(raw);
  if (!parsed) {
    try {
      const retryResult = await complete(systemPrompt, userPrompt, 600);
      raw = retryResult.text;
      tokensUsed += retryResult.totalTokens || 0;
      parsed = parseJsonLoosely(raw);
    } catch {
      // handled below
    }
  }
  if (!parsed) {
    logAgentRun({ studentId, agentType: 'lease_chat', startedAt, success: true, tokenCount: tokensUsed, outputJson: JSON.stringify('unparseable response') });
    return {
      answer: "I couldn't generate a grounded answer just now. Please try rephrasing your question.",
      citationsJson: '[]',
      escalateToSls: false,
    };
  }

  const rawCitations: { type: string; ref: string }[] = Array.isArray(parsed.citations) ? (parsed.citations as { type: string; ref: string }[]) : [];
  const validCitations = rawCitations.filter((c) => {
    if (!c || !c.type || !c.ref) return false;
    if (c.type === 'rule' && validRuleIds.has(c.ref)) return true;
    if (c.type === 'clause' && validSectionRefs.has(c.ref)) return true;
    return false;
  });

  logAgentRun({ studentId, agentType: 'lease_chat', startedAt, success: true, tokenCount: tokensUsed, outputJson: JSON.stringify(parsed.answer).substring(0, 2000) });

  return {
    answer: (parsed.answer as string) || '',
    citationsJson: JSON.stringify(validCitations),
    escalateToSls: !!parsed.escalate_to_sls,
  };
}
