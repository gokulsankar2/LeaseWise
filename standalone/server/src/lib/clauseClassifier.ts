// Ported 1:1 from pkg2d5160e6/src/LeaseClauseClassifier.js
import { db } from '../db.js';
import { complete } from '../llm.js';

export interface Verdict {
  label: string;
  ruleIds: string[];
  explanationPlainEnglish: string;
  confidence: number;
  suggestedQuestions: string[];
  suggestedEdit: string | null;
  tokensUsed: number;
}

function standardVerdict(tokensUsed: number): Verdict {
  return {
    label: 'standard',
    ruleIds: [],
    explanationPlainEnglish: 'No rule in the library appears to apply to this clause.',
    confidence: 0.6,
    suggestedQuestions: [],
    suggestedEdit: null,
    tokensUsed,
  };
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

export async function classify(clauseText: string, candidateRuleIds: string[]): Promise<Verdict> {
  if (!candidateRuleIds || candidateRuleIds.length === 0) {
    return standardVerdict(0);
  }

  const candidateRules = db
    .prepare(
      `SELECT rule_id, title, severity_if_matched, summary, citation, rule_type FROM lease_rule
       WHERE rule_id IN (${candidateRuleIds.map(() => '?').join(',')}) LIMIT 20`
    )
    .all(...candidateRuleIds) as {
    rule_id: string;
    title: string;
    severity_if_matched: string;
    summary: string | null;
    citation: string | null;
    rule_type: string;
  }[];

  const candidateIdSet = new Set(candidateRules.map((r) => r.rule_id));
  const candidateLines = candidateRules.map(
    (r) => `- id: ${r.rule_id} | type: ${r.rule_type} | severity: ${r.severity_if_matched} | title: ${r.title} | summary: ${r.summary} | citation: ${r.citation || 'n/a'}`
  );

  const systemPrompt = [
    'You are a lease clause triage classifier for a student-housing app. You are NOT a lawyer and this is NOT legal advice.',
    'You will be given one clause from a residential lease and a list of CANDIDATE rules from a fixed Michigan/Ann Arbor lease-law library.',
    'Decide whether the clause is: "standard" (no issue), "advisory" (legal but student-unfriendly, worth negotiating), or "likely_unenforceable" (probably illegal or unenforceable under Michigan law).',
    "For a candidate rule of type \"numeric_check\" (e.g. the security-deposit cap), compute the actual numbers stated in the clause yourself (for example security deposit \u00f7 monthly rent) and compare against the threshold described in that rule's summary before deciding whether it applies. Only cite that rule if the computed value actually crosses the threshold.",
    'CRITICAL: rule_ids in your response MUST be an exact subset of the candidate rule ids listed below. NEVER invent a rule id. NEVER cite a rule not in the candidate list. If none of the candidates truly fit this clause, respond with label "standard" and rule_ids: [].',
    'Respond with STRICT JSON ONLY, no markdown fencing, matching exactly this schema:',
    '{"label": "standard|advisory|likely_unenforceable", "rule_ids": ["..."], "explanation_plain_english": "...", "confidence": 0.0, "suggested_questions": ["..."], "suggested_edit": "..."}',
  ].join('\n');

  const userPrompt = `CLAUSE:\n${clauseText}\n\nCANDIDATE RULES:\n${candidateLines.join('\n')}`;

  let tokensUsed = 0;
  let raw: string;
  try {
    const result = await complete(systemPrompt, userPrompt, 800);
    raw = result.text;
    tokensUsed += result.totalTokens || 0;
  } catch (e) {
    throw e;
  }

  let parsed = parseJsonLoosely(raw);
  if (!parsed) {
    // One retry: an occasional malformed response is worth one extra call
    // before falling back to "standard".
    try {
      const retryResult = await complete(systemPrompt, userPrompt, 800);
      raw = retryResult.text;
      tokensUsed += retryResult.totalTokens || 0;
      parsed = parseJsonLoosely(raw);
    } catch {
      // swallow — handled by the !parsed branch below
    }
  }
  if (!parsed) {
    return standardVerdict(tokensUsed);
  }

  let label = ['standard', 'advisory', 'likely_unenforceable'].includes(parsed.label as string) ? (parsed.label as string) : 'standard';
  let confidence = typeof parsed.confidence === 'number' ? Math.max(0, Math.min(1, parsed.confidence)) : 0.5;

  const rawRuleIds: string[] = Array.isArray(parsed.rule_ids) ? (parsed.rule_ids as string[]) : [];
  const validatedIds: string[] = [];
  let droppedAny = false;
  for (const id of rawRuleIds) {
    if (candidateIdSet.has(id)) {
      validatedIds.push(id);
    } else {
      droppedAny = true;
    }
  }
  if (droppedAny) confidence *= 0.5;
  if (validatedIds.length === 0 && label !== 'standard') {
    label = 'standard';
    confidence = Math.min(confidence, 0.4);
  }

  const suggestedQuestions: string[] = (Array.isArray(parsed.suggested_questions) ? (parsed.suggested_questions as unknown[]) : [])
    .filter((q) => !!q)
    .map((q) => String(q));

  return {
    label,
    ruleIds: validatedIds,
    explanationPlainEnglish: (parsed.explanation_plain_english as string) || '',
    confidence,
    suggestedQuestions,
    suggestedEdit: (parsed.suggested_edit as string) || null,
    tokensUsed,
  };
}
