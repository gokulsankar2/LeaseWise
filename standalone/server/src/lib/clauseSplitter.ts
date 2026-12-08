// Ported 1:1 from pkg2d5160e6/src/LeaseClauseSplitter.js

interface HeadingPattern {
  regex: RegExp;
  idPrefix: string;
}

const HEADING_PATTERNS: HeadingPattern[] = [
  { regex: /^\*\*§\s*(\d+[A-Za-z]?)\.\s*([^*]*)\*\*\s*(.*)$/, idPrefix: '§' },
  { regex: /^§\s*(\d+[A-Za-z]?)\.?\s*(.*)$/, idPrefix: '§' },
  { regex: /^(?:Section|SECTION)\s+(\d+[A-Za-z]?)[:.]?\s*(.*)$/, idPrefix: 'Section ' },
  { regex: /^(?:Article|ARTICLE)\s+([IVXLCDM0-9]+)[:.]?\s*(.*)$/, idPrefix: 'Article ' },
  { regex: /^(\d{1,2})\.\s+([A-Z][A-Za-z ,'/&-]{1,60}?)\.\s*(.*)$/, idPrefix: '' },
];

export interface ClauseSpan {
  sectionId: string | null;
  clauseText: string;
  pageNumber: number | null;
  clauseOrdinal: number;
}

export function split(fullText: string): ClauseSpan[] {
  const lines = fullText.split('\n');
  const spans: ClauseSpan[] = [];
  let currentPage: number | null = null;
  let currentSectionId: string | null = null;
  let currentLines: string[] = [];
  let ordinal = 0;
  let anyHeadingFound = false;

  function flush() {
    if (currentLines.length === 0) return;
    const text = currentLines.join('\n').trim();
    if (text.length === 0) {
      currentLines = [];
      return;
    }
    ordinal++;
    spans.push({ sectionId: currentSectionId, clauseText: text, pageNumber: currentPage, clauseOrdinal: ordinal });
    currentLines = [];
  }

  for (const rawLine of lines) {
    const line = rawLine;
    const pageMatch = line.match(/^\[PAGE (\d+)\]$/);
    if (pageMatch) {
      currentPage = parseInt(pageMatch[1], 10);
      continue;
    }

    let matched = false;
    for (const p of HEADING_PATTERNS) {
      const m = line.match(p.regex);
      if (m) {
        flush();
        currentSectionId = p.idPrefix + m[1];
        anyHeadingFound = true;
        currentLines = [line.trim()];
        matched = true;
        break;
      }
    }
    if (matched) continue;

    currentLines.push(line);
  }
  flush();

  if (!anyHeadingFound) {
    const paragraphs = fullText
      .split(/\n\s*\n/)
      .map((p) => p.replace(/^\[PAGE \d+\]\s*/, '').trim())
      .filter((p) => p.length > 0);
    return paragraphs.map((p, idx) => ({ sectionId: null, clauseText: p, pageNumber: null, clauseOrdinal: idx + 1 }));
  }

  return spans;
}
