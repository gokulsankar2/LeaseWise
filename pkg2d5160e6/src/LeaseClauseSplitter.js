var HEADING_PATTERNS = [
  { regex: /^\*\*§\s*(\d+[A-Za-z]?)\.\s*([^*]*)\*\*\s*(.*)$/, idPrefix: '§' },
  { regex: /^§\s*(\d+[A-Za-z]?)\.?\s*(.*)$/, idPrefix: '§' },
  { regex: /^(?:Section|SECTION)\s+(\d+[A-Za-z]?)[:.]?\s*(.*)$/, idPrefix: 'Section ' },
  { regex: /^(?:Article|ARTICLE)\s+([IVXLCDM0-9]+)[:.]?\s*(.*)$/, idPrefix: 'Article ' },
  { regex: /^(\d{1,2})\.\s+([A-Z][A-Za-z ,'/&-]{1,60}?)\.\s*(.*)$/, idPrefix: '' },
];

function split(fullText) {
  var lines = fullText.split('\n');
  var spans = [];
  var currentPage = null;
  var currentSectionId = null;
  var currentLines = [];
  var ordinal = 0;
  var anyHeadingFound = false;

  function flush() {
    if (currentLines.length === 0) {
      return;
    }
    var text = currentLines.join('\n').trim();
    if (text.length === 0) {
      currentLines = [];
      return;
    }
    ordinal++;
    spans.push(
      LeaseClauseSplitter.ClauseSpan.make({
        sectionId: currentSectionId,
        clauseText: text,
        pageNumber: currentPage,
        clauseOrdinal: ordinal,
      })
    );
    currentLines = [];
  }

  lines.forEach(function (rawLine) {
    var line = rawLine;
    var pageMatch = line.match(/^\[PAGE (\d+)\]$/);
    if (pageMatch) {
      currentPage = parseInt(pageMatch[1], 10);
      return;
    }

    for (var i = 0; i < HEADING_PATTERNS.length; i++) {
      var p = HEADING_PATTERNS[i];
      var m = line.match(p.regex);
      if (m) {
        flush();
        currentSectionId = p.idPrefix + m[1];
        anyHeadingFound = true;
        var rest = m.length > 3 ? (m[2] || '') + ' ' + (m[3] || '') : m[2] || '';
        currentLines = [line.trim()];
        if (rest.trim()) {
          // Heading line already captured verbatim above; no separate push needed.
        }
        return;
      }
    }

    currentLines.push(line);
  });
  flush();

  if (!anyHeadingFound) {
    // Fallback: re-split the raw text on blank lines into paragraphs.
    var paragraphs = fullText
      .split(/\n\s*\n/)
      .map(function (p) {
        return p.replace(/^\[PAGE \d+\]\s*/, '').trim();
      })
      .filter(function (p) {
        return p.length > 0;
      });
    var fallbackSpans = [];
    paragraphs.forEach(function (p, idx) {
      fallbackSpans.push(
        LeaseClauseSplitter.ClauseSpan.make({
          sectionId: null,
          clauseText: p,
          pageNumber: null,
          clauseOrdinal: idx + 1,
        })
      );
    });
    return ArrayType.of(LeaseClauseSplitter.ClauseSpan.meta().referenceType()).makeArray(fallbackSpans);
  }

  return ArrayType.of(LeaseClauseSplitter.ClauseSpan.meta().referenceType()).makeArray(spans);
}
