var log = Logger.for('LeaseChat');
var MAX_CLAUSE_CONTEXT_CHARS = 14000;

function ask(documentId, question) {
  var startedAt = DateTime.now();
  var doc = LeaseDocument.make({ id: documentId }).get('id, student');
  var studentId = doc.student ? doc.student.id : null;

  UsageGuard.assertTextLength(question, UsageGuard.MAX_QUESTION_CHARS, 'question');
  UsageGuard.assertUnderDailyLimit(studentId, 'lease_chat', UsageGuard.MAX_LEASE_CHAT_PER_DAY);

  var clauses = LeaseClause.fetch({
    filter: Filter.eq('leaseDocument', documentId),
    order: 'clauseOrdinal',
    limit: 200,
    include: 'id, sectionId, clauseOrdinal, clauseText',
  }).objs;

  var findings = LeaseFinding.fetch({
    filter: Filter.eq('leaseDocument', documentId),
    limit: 200,
    include: 'id, leaseClause, label, ruleIdsJson',
  }).objs;

  var redFlagClauseIds = {};
  findings.each(function (f) {
    if (f.label === 'likely_unenforceable' && f.leaseClause) {
      redFlagClauseIds[f.leaseClause.id] = true;
    }
  });

  var clauseLines = [];
  var validSectionRefs = {};
  var usedChars = 0;
  clauses.each(function (c) {
    var ref = c.sectionId || 'clause ' + c.clauseOrdinal;
    validSectionRefs[ref] = true;
    validSectionRefs['§' + c.clauseOrdinal] = true;
    var line = ref + ': ' + c.clauseText.replace(/\s+/g, ' ').substring(0, 600);
    if (usedChars + line.length > MAX_CLAUSE_CONTEXT_CHARS) {
      return;
    }
    usedChars += line.length;
    clauseLines.push(line);
  });

  var rules = LeaseRule.fetch({ limit: 50, include: 'ruleId, severityIfMatched, title, summary, citation' }).objs;
  var ruleLines = [];
  var validRuleIds = {};
  rules.each(function (r) {
    validRuleIds[r.ruleId] = true;
    ruleLines.push(r.ruleId + ' | ' + r.severityIfMatched + ' | ' + r.title + ' | ' + r.summary + ' | ' + (r.citation || 'n/a'));
  });

  var systemPrompt = [
    "You answer a student's questions about THEIR lease. Ground every answer in:",
    '(1) the clauses of this lease (redacted, with section refs), and',
    '(2) the rule library (for general Michigan / Ann Arbor law).',
    '',
    'Rules:',
    '- Start with the direct answer in one sentence, then quote the relevant clause(s) with section refs, e.g. "§12: \'...\'".',
    '- If the lease does not address the question, say "Your lease does not address this," then give the general rule from the rule library WITH its rule_id and citation, or say you do not know.',
    '- Never invent clauses, numbers, dates, or citations. Never cite anything not in the rule library or not a real section ref from this lease.',
    '- If a relevant clause is flagged likely_unenforceable, say so and include that the student should contact U-M Student Legal Services for a free review.',
    '- Not legal advice: never tell the student to break the lease, withhold rent, or take legal action; explain options and point to Student Legal Services.',
    '- Keep answers under 120 words unless asked for more.',
    '- Refuse politely and say this is outside what you can help with if asked for something other than questions about this lease or Michigan/Ann Arbor rental law (e.g. general legal advice unrelated to leases, personal legal representation).',
    '',
    'Respond with STRICT JSON ONLY, no markdown fencing, matching exactly this schema:',
    '{"answer": "...", "citations": [{"type": "clause"|"rule", "ref": "..."}], "escalate_to_sls": true|false}',
  ].join('\n');

  var userPrompt =
    'LEASE CLAUSES:\n' +
    clauseLines.join('\n') +
    '\n\nRULE LIBRARY:\n' +
    ruleLines.join('\n') +
    '\n\nQUESTION:\n' +
    question;

  var tokensUsed = 0;
  var raw;
  try {
    var result = LeaseWiseLlmClient.complete(systemPrompt, userPrompt, 600);
    raw = result.text;
    tokensUsed += result.totalTokens || 0;
  } catch (e) {
    log.error('LeaseChat LLM call failed: {}', e.message);
    logAgentRun(studentId, startedAt, false, e.message, null, tokensUsed);
    throw e;
  }

  var parsed = parseJsonLoosely(raw);
  if (!parsed) {
    // One retry before giving up — an occasional malformed response is worth
    // one extra call rather than showing the student a dead end.
    log.warn('Could not parse LeaseChat response as JSON; retrying once.');
    try {
      var retryResult = LeaseWiseLlmClient.complete(systemPrompt, userPrompt, 600);
      raw = retryResult.text;
      tokensUsed += retryResult.totalTokens || 0;
      parsed = parseJsonLoosely(raw);
    } catch (e2) {
      log.warn('LeaseChat retry also failed: {}', e2.message);
    }
  }
  if (!parsed) {
    logAgentRun(studentId, startedAt, true, null, 'unparseable response', tokensUsed);
    return LeaseChatAnswer.make({
      answer: "I couldn't generate a grounded answer just now. Please try rephrasing your question.",
      citationsJson: '[]',
      escalateToSls: false,
    });
  }

  var rawCitations = Array.isArray(parsed.citations) ? parsed.citations : [];
  var validCitations = [];
  rawCitations.forEach(function (c) {
    if (!c || !c.type || !c.ref) {
      return;
    }
    if (c.type === 'rule' && validRuleIds[c.ref]) {
      validCitations.push(c);
    } else if (c.type === 'clause' && validSectionRefs[c.ref]) {
      validCitations.push(c);
    }
  });

  logAgentRun(studentId, startedAt, true, null, parsed.answer, tokensUsed);

  return LeaseChatAnswer.make({
    answer: parsed.answer || '',
    citationsJson: JSON.stringify(validCitations),
    escalateToSls: !!parsed.escalate_to_sls,
  });
}

function logAgentRun(studentId, startedAt, success, errorMessage, outputSummary, tokensUsed) {
  try {
    LwAgentRun.make({
      student: studentId ? { id: studentId } : null,
      agentType: 'lease_chat',
      latencyMs: DateTime.deltaSeconds(startedAt, DateTime.now()) * 1000,
      tokenCount: tokensUsed || 0,
      outputJson: outputSummary ? JSON.stringify(outputSummary).substring(0, 2000) : null,
      startedAt: startedAt,
      completedAt: DateTime.now(),
      success: success,
      errorMessage: errorMessage,
    }).create();
  } catch (e) {
    log.warn('Failed to log AgentRun: {}', e.message);
  }
}

function parseJsonLoosely(text) {
  if (!text) {
    return null;
  }
  try {
    return JSON.parse(text);
  } catch (e) {
    // fall through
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
