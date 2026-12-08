// Ported 1:1 from pkg2d5160e6/src/PiiRedactor.js — regex-based PII detection.
// Order matters: more specific patterns (SSN, email) run before broader ones
// (bare long digit sequences) so overlapping matches resolve in favor of the
// more specific category.

interface Pattern {
  category: string;
  regex: RegExp;
  flags: string;
  captureGroup?: number;
  validate?: (text: string, matchIndex: number) => boolean;
}

const PATTERNS: Pattern[] = [
  { category: 'email', regex: /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/, flags: 'g' },
  { category: 'ssn', regex: /\b\d{3}-\d{2}-\d{4}\b/, flags: 'g' },
  { category: 'phone', regex: /(\+?1[-.\s]?)?\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4}\b/, flags: 'g' },
  { category: 'unit_number', regex: /\b(?:Unit|Apt\.?|Apartment)\s*#?\s*\d+[A-Za-z]?\b/, flags: 'gi' },
  { category: 'account_number', regex: /\b\d{9,17}\b/, flags: 'g' },
  { category: 'signature', regex: /^.*(?:signature|signed\s+by|\/s\/).*$/, flags: 'gim' },
  {
    category: 'name',
    regex: /\b(Tenant(?:\(s\))?|Lessee|Resident|Landlord|Property Manager|Guarantor|Co-Signer|Applicant)(?:[ \t]+Name)?[ \t]*:[ \t]*([A-Z][a-zA-Z.'-]+(?:[ \t]+[A-Z][a-zA-Z.'-]+){0,3})/,
    flags: 'g',
    captureGroup: 2,
  },
  {
    category: 'name_list',
    regex: /(?:[A-Z][a-zA-Z'-]{1,20}\s+[A-Z][a-zA-Z'-]{1,20},\s*){2,}[A-Z][a-zA-Z'-]{1,20}\s+[A-Z][a-zA-Z'-]{1,20}\b/,
    flags: 'g',
    validate: (text, matchIndex) => {
      const lineStart = text.lastIndexOf('\n', matchIndex - 1) + 1;
      const linePrefix = text.substring(lineStart, matchIndex);
      return !/\d/.test(linePrefix);
    },
  },
];

export interface RedactionSpan {
  start: number;
  end: number;
  category: string;
}

export interface RedactionResult {
  redactedText: string;
  redactionSpansJson: string;
  totalRedactions: number;
}

export function redact(text: string): RedactionResult {
  const rawMatches: RedactionSpan[] = [];

  for (const p of PATTERNS) {
    const regex = new RegExp(p.regex.source, p.flags);
    let m: RegExpExecArray | null;
    // eslint-disable-next-line no-cond-assign
    while ((m = regex.exec(text)) !== null) {
      if (p.validate && !p.validate(text, m.index)) {
        if (!regex.global) break;
        continue;
      }
      if (p.captureGroup) {
        const group = m[p.captureGroup];
        if (!group) continue;
        const groupStart = m.index + m[0].lastIndexOf(group);
        rawMatches.push({ start: groupStart, end: groupStart + group.length, category: p.category });
      } else {
        rawMatches.push({ start: m.index, end: m.index + m[0].length, category: p.category });
      }
      if (!regex.global) break;
    }
  }

  rawMatches.sort((a, b) => a.start - b.start || a.end - b.end);
  const kept: RedactionSpan[] = [];
  let lastEnd = -1;
  for (const m of rawMatches) {
    if (m.start >= lastEnd) {
      kept.push(m);
      lastEnd = m.end;
    }
  }

  const out: string[] = [];
  let cursor = 0;
  for (const m of kept) {
    out.push(text.substring(cursor, m.start));
    out.push(`[REDACTED:${m.category.toUpperCase()}]`);
    cursor = m.end;
  }
  out.push(text.substring(cursor));

  return {
    redactedText: out.join(''),
    redactionSpansJson: JSON.stringify(kept),
    totalRedactions: kept.length,
  };
}
