// Regex-based PII detection. Order matters: more specific patterns (SSN, email)
// run before broader ones (bare long digit sequences) so overlapping matches
// resolve in favor of the more specific category.
//
// Flags are stored as an explicit string (not read via RegExp#flags) because
// the server-side Rhino JS engine does not implement the ES6 `.flags`
// getter — reading it silently returns undefined, which drops every flag
// when the regex is cloned.
var PATTERNS = [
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
    // Cover-page tenant rosters often list multiple people as
    // "Firstname Lastname, Firstname Lastname, ..." with no adjacent label
    // (the "Tenant(s):" label can land elsewhere after PDF text extraction
    // reorders a form layout). Two or more repeated "Word Word," groups in a
    // row is a strong signal of a name list. `validate` guards against the
    // one common false-positive shape (a street address's "Street, City,"
    // segment) by rejecting any match whose line contains a digit before it
    // — street numbers always precede a street name on the same line.
    category: 'name_list',
    regex: /(?:[A-Z][a-zA-Z'-]{1,20}\s+[A-Z][a-zA-Z'-]{1,20},\s*){2,}[A-Z][a-zA-Z'-]{1,20}\s+[A-Z][a-zA-Z'-]{1,20}\b/,
    flags: 'g',
    validate: function (text, matchIndex) {
      var lineStart = text.lastIndexOf('\n', matchIndex - 1) + 1;
      var linePrefix = text.substring(lineStart, matchIndex);
      return !/\d/.test(linePrefix);
    },
  },
];

function redact(text) {
  var rawMatches = [];

  PATTERNS.forEach(function (p) {
    var regex = new RegExp(p.regex.source, p.flags);
    var m;
    while ((m = regex.exec(text)) !== null) {
      if (p.validate && !p.validate(text, m.index)) {
        if (!regex.global) {
          break;
        }
        continue;
      }
      if (p.captureGroup) {
        var group = m[p.captureGroup];
        if (!group) {
          continue;
        }
        var groupStart = m.index + m[0].lastIndexOf(group);
        rawMatches.push({ start: groupStart, end: groupStart + group.length, category: p.category });
      } else {
        rawMatches.push({ start: m.index, end: m.index + m[0].length, category: p.category });
      }
      if (!regex.global) {
        break;
      }
    }
  });

  // Sort by start, then drop any match that overlaps one already kept (first wins = more specific pattern).
  rawMatches.sort(function (a, b) {
    return a.start - b.start || a.end - b.end;
  });
  var kept = [];
  var lastEnd = -1;
  rawMatches.forEach(function (m) {
    if (m.start >= lastEnd) {
      kept.push(m);
      lastEnd = m.end;
    }
  });

  // Build the redacted string by walking the original text once.
  var out = [];
  var cursor = 0;
  kept.forEach(function (m) {
    out.push(text.substring(cursor, m.start));
    out.push('[REDACTED:' + m.category.toUpperCase() + ']');
    cursor = m.end;
  });
  out.push(text.substring(cursor));

  return PiiRedactor.RedactionResult.make({
    redactedText: out.join(''),
    redactionSpansJson: JSON.stringify(kept),
    totalRedactions: kept.length,
  });
}
