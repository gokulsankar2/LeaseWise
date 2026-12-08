function detectMissing(fullRedactedText) {
  var lowerText = fullRedactedText.toLowerCase();
  var rules = LeaseRule.fetch({
    filter: Filter.eq('ruleType', 'required_disclosure'),
    limit: 20,
    include: 'id, ruleId, matchHintsJson',
  }).objs;

  var missing = ArrayType.ofStr().makeBuilder();
  rules.each(function (rule) {
    var hints = [];
    try {
      hints = JSON.parse(rule.matchHintsJson || '[]');
    } catch (e) {
      hints = [];
    }
    var found = hints.some(function (h) {
      return h && lowerText.indexOf(('' + h).toLowerCase()) !== -1;
    });
    if (!found) {
      missing.add(rule.ruleId);
    }
  });

  return missing.build();
}
