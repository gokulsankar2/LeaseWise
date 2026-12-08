var log = Logger.for('LeaseClauseClassifier');

function classify(clauseText, candidateRuleIds) {
  if (!candidateRuleIds || candidateRuleIds.length === 0) {
    return standardVerdict(0);
  }

  var candidateRules = LeaseRule.fetch({
    filter: Filter.intersects('ruleId', candidateRuleIds),
    limit: 20,
    include: 'ruleId, title, severityIfMatched, summary, citation, ruleType',
  }).objs;

  var candidateIdSet = {};
  var candidateLines = [];
  candidateRules.each(function (r) {
    candidateIdSet[r.ruleId] = true;
    candidateLines.push(
      '- id: ' + r.ruleId + ' | type: ' + r.ruleType + ' | severity: ' + r.severityIfMatched + ' | title: ' + r.title + ' | summary: ' + r.summary + ' | citation: ' + (r.citation || 'n/a')
    );
  });

  var systemPrompt = [
    'You are a lease clause triage classifier for a student-housing app. You are NOT a lawyer and this is NOT legal advice.',
    'You will be given one clause from a residential lease and a list of CANDIDATE rules from a fixed Michigan/Ann Arbor lease-law library.',
    'Decide whether the clause is: "standard" (no issue), "advisory" (legal but student-unfriendly, worth negotiating), or "likely_unenforceable" (probably illegal or unenforceable under Michigan law).',
    'For a candidate rule of type "numeric_check" (e.g. the security-deposit cap), compute the actual numbers stated in the clause yourself (for example security deposit ÷ monthly rent) and compare against the threshold described in that rule\'s summary before deciding whether it applies. Only cite that rule if the computed value actually crosses the threshold.',
    'CRITICAL: rule_ids in your response MUST be an exact subset of the candidate rule ids listed below. NEVER invent a rule id. NEVER cite a rule not in the candidate list. If none of the candidates truly fit this clause, respond with label "standard" and rule_ids: [].',
    'Respond with STRICT JSON ONLY, no markdown fencing, matching exactly this schema:',
    '{"label": "standard|advisory|likely_unenforceable", "rule_ids": ["..."], "explanation_plain_english": "...", "confidence": 0.0, "suggested_questions": ["..."], "suggested_edit": "..."}',
  ].join('\n');

  var userPrompt = 'CLAUSE:\n' + clauseText + '\n\nCANDIDATE RULES:\n' + candidateLines.join('\n');

  var tokensUsed = 0;
  var raw;
  try {
    var result = LeaseWiseLlmClient.complete(systemPrompt, userPrompt, 800);
    raw = result.text;
    tokensUsed += result.totalTokens || 0;
  } catch (e) {
    log.error('LLM classification call failed: {}', e.message);
    throw e;
  }

  var parsed = parseJsonLoosely(raw);
  if (!parsed) {
    // One retry: an occasional malformed response is worth one extra call
    // before falling back to "standard" (which the UI shows as a 🟢 finding,
    // not an error, so a lost retry never surfaces as a crash).
    log.warn('Could not parse LLM response as JSON; retrying once. Raw: {}', raw);
    try {
      var retryResult = LeaseWiseLlmClient.complete(systemPrompt, userPrompt, 800);
      raw = retryResult.text;
      tokensUsed += retryResult.totalTokens || 0;
      parsed = parseJsonLoosely(raw);
    } catch (e2) {
      log.warn('Retry also failed: {}', e2.message);
    }
  }
  if (!parsed) {
    log.warn('Retry still unparseable; defaulting to standard. Raw: {}', raw);
    return standardVerdict(tokensUsed);
  }

  var label = ['standard', 'advisory', 'likely_unenforceable'].indexOf(parsed.label) !== -1 ? parsed.label : 'standard';
  var confidence = typeof parsed.confidence === 'number' ? Math.max(0, Math.min(1, parsed.confidence)) : 0.5;

  var rawRuleIds = Array.isArray(parsed.rule_ids) ? parsed.rule_ids : [];
  var validatedIds = [];
  var droppedAny = false;
  rawRuleIds.forEach(function (id) {
    if (candidateIdSet[id]) {
      validatedIds.push(id);
    } else {
      droppedAny = true;
      log.warn('Dropped hallucinated rule id "{}" not in candidate list.', id);
    }
  });
  if (droppedAny) {
    confidence = confidence * 0.5;
  }
  if (validatedIds.length === 0 && label !== 'standard') {
    // A finding with no valid citation is not allowed to stand as advisory/red.
    label = 'standard';
    confidence = Math.min(confidence, 0.4);
  }

  var idsBuilder = ArrayType.ofStr().makeBuilder();
  validatedIds.forEach(function (id) {
    idsBuilder.add(id);
  });

  var questionsBuilder = ArrayType.ofStr().makeBuilder();
  (Array.isArray(parsed.suggested_questions) ? parsed.suggested_questions : []).forEach(function (q) {
    if (q) questionsBuilder.add('' + q);
  });

  return LeaseClauseClassifier.Verdict.make({
    label: label,
    ruleIds: idsBuilder.build(),
    explanationPlainEnglish: parsed.explanation_plain_english || '',
    confidence: confidence,
    suggestedQuestions: questionsBuilder.build(),
    suggestedEdit: parsed.suggested_edit || null,
    tokensUsed: tokensUsed,
  });
}

function standardVerdict(tokensUsed) {
  return LeaseClauseClassifier.Verdict.make({
    label: 'standard',
    ruleIds: ArrayType.ofStr().emptyArray(),
    explanationPlainEnglish: 'No rule in the library appears to apply to this clause.',
    confidence: 0.6,
    suggestedQuestions: ArrayType.ofStr().emptyArray(),
    suggestedEdit: null,
    tokensUsed: tokensUsed || 0,
  });
}

function parseJsonLoosely(text) {
  if (!text) {
    return null;
  }
  try {
    return JSON.parse(text);
  } catch (e) {
    // Fall through to a defensive brace-matched extraction.
  }
  var start = text.indexOf('{');
  var end = text.lastIndexOf('}');
  if (start === -1 || end === -1 || end <= start) {
    return null;
  }
  try {
    return JSON.parse(text.substring(start, end + 1));
  } catch (e2) {
    return null;
  }
}
