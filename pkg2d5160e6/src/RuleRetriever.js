var STOPWORDS = { the: 1, a: 1, an: 1, to: 1, of: 1, and: 1, or: 1, in: 1, on: 1, at: 1, by: 1, for: 1, is: 1, this: 1 };

function retrieveCandidates(clauseText, topK) {
  var limit = topK != null ? topK : 8;
  var lowerClause = clauseText.toLowerCase();

  var rules = LeaseRule.fetch({ limit: 50, include: 'id, ruleId, matchHintsJson, ruleType' }).objs;
  var scored = [];

  rules.each(function (rule) {
    // required_disclosure rules are matched by the whole-document missing-disclosure
    // check (MissingDisclosureDetector), not by per-clause retrieval.
    if (rule.ruleType === 'required_disclosure') {
      return;
    }
    var hints = [];
    try {
      hints = JSON.parse(rule.matchHintsJson || '[]');
    } catch (e) {
      hints = [];
    }
    var score = 0;
    hints.forEach(function (h) {
      if (!h) {
        return;
      }
      var hint = ('' + h).toLowerCase();
      if (lowerClause.indexOf(hint) !== -1) {
        score += 2;
        return;
      }
      // Fuzzy fallback: credit a partial match when most of the hint's
      // significant words (ignoring short stopwords) appear anywhere in the
      // clause, even if the exact phrase doesn't (e.g. a word inserted
      // mid-phrase: "increase rent during the term" vs "...during the lease term").
      var words = hint.split(/\s+/).filter(function (w) {
        return w.length >= 4 && !STOPWORDS[w];
      });
      if (words.length === 0) {
        return;
      }
      var matchedWords = words.filter(function (w) {
        return lowerClause.indexOf(w) !== -1;
      });
      if (matchedWords.length / words.length >= 0.7) {
        score += 1;
      }
    });
    if (score > 0) {
      scored.push({ ruleId: rule.ruleId, score: score });
    }
  });

  scored.sort(function (a, b) {
    return b.score - a.score;
  });

  var ids = ArrayType.ofStr().makeBuilder();
  scored.slice(0, limit).forEach(function (s) {
    ids.add(s.ruleId);
  });
  return ids.build();
}
