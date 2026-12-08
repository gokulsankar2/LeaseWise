// Ported 1:1 from pkg2d5160e6/src/MissingDisclosureDetector.js
import { db } from '../db.js';

export function detectMissing(fullRedactedText: string): string[] {
  const lowerText = fullRedactedText.toLowerCase();
  const rules = db
    .prepare("SELECT rule_id, match_hints_json FROM lease_rule WHERE rule_type = 'required_disclosure' LIMIT 20")
    .all() as { rule_id: string; match_hints_json: string | null }[];

  const missing: string[] = [];
  for (const rule of rules) {
    let hints: string[] = [];
    try {
      hints = JSON.parse(rule.match_hints_json || '[]');
    } catch {
      hints = [];
    }
    const found = hints.some((h) => h && lowerText.indexOf(String(h).toLowerCase()) !== -1);
    if (!found) missing.push(rule.rule_id);
  }
  return missing;
}
