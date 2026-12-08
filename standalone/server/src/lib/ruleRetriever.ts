// Ported 1:1 from pkg2d5160e6/src/RuleRetriever.js
import { db } from '../db.js';

const STOPWORDS = new Set(['the', 'a', 'an', 'to', 'of', 'and', 'or', 'in', 'on', 'at', 'by', 'for', 'is', 'this']);

export function retrieveCandidates(clauseText: string, topK = 8): string[] {
  const lowerClause = clauseText.toLowerCase();

  const rules = db
    .prepare("SELECT rule_id, match_hints_json, rule_type FROM lease_rule LIMIT 50")
    .all() as { rule_id: string; match_hints_json: string | null; rule_type: string }[];

  const scored: { ruleId: string; score: number }[] = [];

  for (const rule of rules) {
    // required_disclosure rules are matched by the whole-document missing-disclosure
    // check (missingDisclosureDetector), not by per-clause retrieval.
    if (rule.rule_type === 'required_disclosure') continue;

    let hints: string[] = [];
    try {
      hints = JSON.parse(rule.match_hints_json || '[]');
    } catch {
      hints = [];
    }

    let score = 0;
    for (const h of hints) {
      if (!h) continue;
      const hint = String(h).toLowerCase();
      if (lowerClause.indexOf(hint) !== -1) {
        score += 2;
        continue;
      }
      const words = hint.split(/\s+/).filter((w) => w.length >= 4 && !STOPWORDS.has(w));
      if (words.length === 0) continue;
      const matchedWords = words.filter((w) => lowerClause.indexOf(w) !== -1);
      if (matchedWords.length / words.length >= 0.7) {
        score += 1;
      }
    }
    if (score > 0) scored.push({ ruleId: rule.rule_id, score });
  }

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, topK).map((s) => s.ruleId);
}
