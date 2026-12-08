var log = Logger.for('RouterAgent');

var ROUTER_SYSTEM_PROMPT_TEMPLATE = [
  'You are the intent router for LeaseWise, a tool for University of Michigan Ann Arbor students covering',
  'housing search, lease review, and commute planning (verified renter reviews are a planned feature, not built yet).',
  '',
  'Classify the message into exactly one intent:',
  '- "match": wants to search, filter, or rank apartments.',
  '- "lease": asks about THEIR uploaded lease\'s terms, legality, fees, or rights.',
  '- "commute": asks about travel time or schedule fit for ONE specific listing.',
  '- "multi_step": asks to compare two or more listings, or combine cost + commute + lease reasoning.',
  '- "account_help": asks about their profile, preferences, or how the app works.',
  '- "out_of_scope": anything unrelated to housing/leases/commuting at U-M Ann Arbor, roommate disputes beyond lease',
  '  interpretation, or requests for personal legal representation.',
  '',
  'Also extract up to 2 short fragments of the message that might name a listing from this list (case-insensitive',
  'substring match is fine, e.g. "Kerrytown" or "Burns Park"): {{listing_titles}}',
  '',
  'Never use or infer protected characteristics (race, religion, sex, national origin, familial status, disability, etc.).',
  'If you need exactly one more piece of information before this could be answered (e.g. no schedule on file for a',
  'commute question), set clarifying_question to that single question; otherwise null.',
  '',
  'Respond with STRICT JSON ONLY, no markdown fencing, matching exactly this schema:',
  '{"intent": "match|lease|commute|multi_step|account_help|out_of_scope", "listing_fragments": ["..."], "clarifying_question": null}',
].join('\n');

function ask(studentId, message) {
  var startedAt = DateTime.now();

  UsageGuard.assertTextLength(message, UsageGuard.MAX_QUESTION_CHARS, 'message');
  UsageGuard.assertUnderDailyLimit(studentId, 'router', UsageGuard.MAX_ROUTER_MESSAGES_PER_DAY);

  var student = LwStudent.make({ id: studentId }).get();
  var listings = toJsArray(LwListing.fetch({ limit: 200, include: 'id, title, zoneId, trueMonthlyCost, rentPerPersonMonthly, priceFlag' }).objs);

  var systemPrompt = ROUTER_SYSTEM_PROMPT_TEMPLATE.replace(
    '{{listing_titles}}',
    listings.map(function (l) { return l.title; }).join('; ')
  );

  var tokensUsed = 0;
  var raw;
  try {
    var result = LeaseWiseLlmClient.complete(systemPrompt, message, 400);
    raw = result.text;
    tokensUsed = result.totalTokens || 0;
  } catch (e) {
    log.error('Router classification failed: {}', e.message);
    logAgentRun(studentId, startedAt, false, 'router', e.message, tokensUsed);
    throw e;
  }

  var parsed = parseJsonLoosely(raw) || {};
  var intent = ['match', 'lease', 'commute', 'multi_step', 'account_help', 'out_of_scope'].indexOf(parsed.intent) !== -1
    ? parsed.intent
    : 'out_of_scope';
  var fragments = Array.isArray(parsed.listing_fragments) ? parsed.listing_fragments : [];
  var matchedListings = resolveListings(fragments, listings);

  var outcome;
  try {
    if (intent === 'match') {
      outcome = handleMatch(studentId, message);
    } else if (intent === 'lease') {
      outcome = handleLease(studentId, message);
    } else if (intent === 'commute') {
      outcome = handleCommute(studentId, matchedListings, student);
    } else if (intent === 'multi_step') {
      outcome = handleMultiStep(studentId, message, matchedListings, listings, student);
    } else if (intent === 'account_help') {
      outcome = handleAccountHelp(student);
    } else {
      outcome = handleOutOfScope();
    }
  } catch (e) {
    log.error('Router specialist call failed for intent {}: {}', intent, e.message);
    logAgentRun(studentId, startedAt, false, intent, e.message, tokensUsed);
    // A quota rejection from a specialist (e.g. LeaseChat hit its own daily
    // limit) is informative and student-facing — show it verbatim rather
    // than hiding it behind the generic fallback below.
    var isQuotaError = ('' + e.message).indexOf(UsageGuard.QUOTA_ERROR_PREFIX) === 0;
    outcome = {
      answer: isQuotaError
        ? e.message
        : "Something went wrong running that for you. Please try again, or use the page directly — it's more reliable than this chat for now.",
      planSteps: [],
      deepLinks: [],
      clarifyingQuestion: null,
    };
  }

  var clarifyingQuestion = outcome.clarifyingQuestion || null;

  var agentRun = logAgentRun(studentId, startedAt, true, intent, outcome.answer, tokensUsed);

  return RouterAgent.AnswerResult.make({
    intent: intent,
    planStepsJson: JSON.stringify(outcome.planSteps || []),
    answer: outcome.answer,
    deepLinksJson: JSON.stringify(outcome.deepLinks || []),
    agentRunId: agentRun ? agentRun.id : null,
    clarifyingQuestion: clarifyingQuestion,
  });
}

function submitFeedback(agentRunId, feedback) {
  var normalized = feedback === 'up' ? 'thumbs_up' : feedback === 'down' ? 'thumbs_down' : feedback;
  LwAgentRun.make({ id: agentRunId }).withField('userFeedback', normalized).merge();
  return true;
}

// --- Intent handlers -------------------------------------------------------

function handleMatch(studentId, message) {
  var parsedQuery = HousingMatchEngine.parseNlQuery(message, studentId);
  var matchRequest = HousingMatchEngine.runMatch(studentId, message, parsedQuery.parsedFiltersJson, null);
  var fresh = LwMatchRequest.make({ id: matchRequest.id }).get('id, noResultsSuggestion');

  if (fresh.noResultsSuggestion) {
    return {
      answer: "I parsed that as: " + parsedQuery.summary + ' But nothing matched every filter. ' + fresh.noResultsSuggestion,
      planSteps: [],
      deepLinks: [{ label: 'Open Find Housing', path: '/housing' }],
    };
  }

  var topResults = toJsArray(LwMatchResult.fetch({
    filter: 'matchRequest == "' + matchRequest.id + '"',
    order: 'rank',
    limit: 1,
    include: 'rank, overallScore, listing.title, listing.trueMonthlyCost, listing.rentPerPersonMonthly, listing.priceFlag',
  }).objs);
  var count = LwMatchResult.fetchCount({ filter: 'matchRequest == "' + matchRequest.id + '"' });

  if (topResults.length === 0) {
    return {
      answer: "I parsed that as: " + parsedQuery.summary + ' No ranked results came back — try Find Housing directly.',
      planSteps: [],
      deepLinks: [{ label: 'Open Find Housing', path: '/housing' }],
    };
  }

  var top = topResults[0];
  var flagNote = top.listing.priceFlag === 'suspiciously_low'
    ? ' Heads up: that price is flagged as unusually low — verify it in person before paying anything.'
    : top.listing.priceFlag === 'above_market' ? ' Note: that price is flagged as above market.' : '';

  return {
    answer: 'I parsed that as: ' + parsedQuery.summary + ' Out of ' + count + ' matching listing(s), the top pick is "'
      + top.listing.title + '" at $' + Math.round(top.listing.trueMonthlyCost || top.listing.rentPerPersonMonthly)
      + '/mo true cost (match score ' + top.overallScore + '/100).' + flagNote
      + ' Open Find Housing to see the full ranked list and adjust the weight sliders.',
    planSteps: [],
    deepLinks: [{ label: 'View ranked listings', path: '/housing' }],
  };
}

function handleLease(studentId, message) {
  var doc = mostRecentCompleteLease(studentId);
  if (!doc) {
    return {
      answer: "You don't have a fully analyzed lease yet. Upload one on Check My Lease and I can answer grounded questions about it.",
      planSteps: [],
      deepLinks: [{ label: 'Upload a lease', path: '/lease' }],
      clarifyingQuestion: null,
    };
  }

  var chatAnswer = LeaseChat.ask(doc.id, message);
  var citations = safeParse(chatAnswer.citationsJson) || [];
  var citationNote = citations.length > 0
    ? ' (cites ' + citations.map(function (c) { return c.ref; }).join(', ') + ')'
    : '';

  return {
    answer: chatAnswer.answer + citationNote + (chatAnswer.escalateToSls
      ? ' This looks worth a free review from U-M Student Legal Services.'
      : ''),
    planSteps: [],
    deepLinks: [{ label: 'Open Check My Lease', path: '/lease' }],
  };
}

function handleCommute(studentId, matchedListings, student) {
  if (matchedListings.length === 0) {
    return {
      answer: 'Which listing did you mean? Try naming it, e.g. "How\'s the commute from the Kerrytown listing?"',
      planSteps: [],
      deepLinks: [{ label: 'Browse listings', path: '/housing' }],
      clarifyingQuestion: 'Which listing would you like the commute for?',
    };
  }

  var listing = matchedListings[0];
  var profile = tryComputeCommute(studentId, listing.id);
  if (!profile) {
    return {
      answer: 'I could not compute a commute for "' + listing.title + '" — make sure a class schedule is on file in Plan My Commute.',
      planSteps: [],
      deepLinks: [{ label: 'Open Plan My Commute', path: '/commute' }],
    };
  }

  return {
    answer: 'For "' + listing.title + '", your schedule works out to about ' + Math.round(profile.semesterCommuteHours)
      + ' commute hours for the semester (' + profile.dataTier + ' data). See Plan My Commute for the full weekly breakdown'
      + ' with leave-by times.',
    planSteps: [],
    deepLinks: [{ label: 'Open Plan My Commute', path: '/commute' }],
  };
}

function handleMultiStep(studentId, message, matchedListings, allListings, student) {
  if (matchedListings.length < 2) {
    var sample = allListings.slice(0, 3).map(function (l) { return l.title; }).join('; ');
    return {
      answer: 'To compare listings I need two names. Try something like: "Compare the Kerrytown listing and the Burns Park listing for my schedule, and check the lease on the cheaper one." Listings on file include: ' + sample + '…',
      planSteps: [],
      deepLinks: [{ label: 'Browse listings', path: '/housing' }],
      clarifyingQuestion: 'Which two listings would you like to compare?',
    };
  }

  var a = matchedListings[0];
  var b = matchedListings[1];
  var steps = [];

  var profileA = tryComputeCommute(studentId, a.id);
  steps.push({
    label: 'Check commute for "' + a.title + '"',
    status: profileA ? 'done' : 'skipped',
    resultSummary: profileA ? Math.round(profileA.semesterCommuteHours) + 'h/semester (' + profileA.dataTier + ')' : 'no schedule on file',
  });

  var profileB = tryComputeCommute(studentId, b.id);
  steps.push({
    label: 'Check commute for "' + b.title + '"',
    status: profileB ? 'done' : 'skipped',
    resultSummary: profileB ? Math.round(profileB.semesterCommuteHours) + 'h/semester (' + profileB.dataTier + ')' : 'no schedule on file',
  });

  var costA = a.trueMonthlyCost || a.rentPerPersonMonthly || 0;
  var costB = b.trueMonthlyCost || b.rentPerPersonMonthly || 0;
  var cheaper = costA <= costB ? a : b;
  var pricier = costA <= costB ? b : a;
  steps.push({
    label: 'Compare True Monthly Cost',
    status: 'done',
    resultSummary: '"' + cheaper.title + '" ($' + Math.round(costA <= costB ? costA : costB) + '/mo) is cheaper than "'
      + pricier.title + '" ($' + Math.round(costA <= costB ? costB : costA) + '/mo)',
  });

  var leaseDoc = mostRecentCompleteLease(studentId);
  var leaseSummary;
  if (leaseDoc) {
    var findings = LeaseFinding.fetch({ filter: 'leaseDocument == "' + leaseDoc.id + '"', limit: 200, include: 'label' }).objs;
    var redCount = 0;
    findings.each(function (f) { if (f.label === 'likely_unenforceable') redCount++; });
    leaseSummary = '"' + leaseDoc.originalFilename + '" has ' + redCount + ' likely-unenforceable clause(s)'
      + ' (this is your most recently analyzed lease, used as a stand-in since per-listing leases aren\'t linked yet)';
  } else {
    leaseSummary = 'no analyzed lease on file to check';
  }
  steps.push({ label: 'Check the lease on the cheaper listing', status: leaseDoc ? 'done' : 'skipped', resultSummary: leaseSummary });

  var commuteCompareNote = (profileA && profileB)
    ? ' Commute-wise, "' + a.title + '" is ' + Math.round(profileA.semesterCommuteHours) + 'h/semester vs. "'
      + b.title + '" at ' + Math.round(profileB.semesterCommuteHours) + 'h/semester.'
    : '';

  return {
    answer: '"' + cheaper.title + '" is the cheaper of the two at $' + Math.round(costA <= costB ? costA : costB)
      + '/mo true cost.' + commuteCompareNote + ' ' + leaseSummary + '.'
      + ' Open Find Housing to compare them side by side, or Check My Lease for the full clause-by-clause findings.',
    planSteps: steps,
    deepLinks: [
      { label: 'Compare on Find Housing', path: '/housing' },
      { label: 'Open Check My Lease', path: '/lease' },
    ],
  };
}

function handleAccountHelp(student) {
  var profileSummary = student
    ? 'budget $' + (student.budgetPerPersonMonthly || '—') + '/person, ' + (student.bedroomsWanted || '—') + ' bedroom(s), campus focus: ' + (student.campusFocus || 'not set')
    : 'no profile on file';
  return {
    answer: 'Your current profile: ' + profileSummary + '. This demo build doesn\'t have in-chat profile editing yet — use Find Housing\'s filters, or ask me a housing/lease/commute question directly.',
    planSteps: [],
    deepLinks: [],
  };
}

function handleOutOfScope() {
  return {
    answer: "That's outside what LeaseWise can help with. I can help with apartment search, lease review, and commute planning for University of Michigan Ann Arbor students.",
    planSteps: [],
    deepLinks: [],
  };
}

// --- Helpers -----------------------------------------------------------

function mostRecentCompleteLease(studentId) {
  var docs = toJsArray(LeaseDocument.fetch({
    filter: 'student == "' + studentId + '"',
    order: 'descending(uploadedAt)',
    limit: 20,
    include: 'id, originalFilename, processingStatus',
  }).objs);
  return docs.find(function (d) { return d.processingStatus === 'complete'; }) || null;
}

function tryComputeCommute(studentId, listingId) {
  try {
    return CommuteCalculator.computeForStudentAndListing(studentId, listingId, 5, 30);
  } catch (e) {
    log.warn('Commute compute failed for listing {}: {}', listingId, e.message);
    return null;
  }
}

function resolveListings(fragments, listings) {
  var resolved = [];
  var usedIds = {};
  fragments.forEach(function (fragment) {
    if (!fragment) return;
    var needle = ('' + fragment).toLowerCase();
    var match = listings.find(function (l) {
      return !usedIds[l.id] && (l.title || '').toLowerCase().indexOf(needle) !== -1;
    });
    if (match) {
      usedIds[match.id] = true;
      resolved.push(match);
    }
  });
  return resolved;
}

function logAgentRun(studentId, startedAt, success, intent, outputSummary, tokensUsed) {
  try {
    return LwAgentRun.make({
      student: studentId ? { id: studentId } : null,
      agentType: 'router',
      outputJson: JSON.stringify({ intent: intent, summary: outputSummary }).substring(0, 2000),
      latencyMs: Math.round(DateTime.deltaSeconds(startedAt, DateTime.now()) * 1000),
      tokenCount: tokensUsed || 0,
      startedAt: startedAt,
      completedAt: DateTime.now(),
      success: success,
      errorMessage: success ? null : ('' + outputSummary),
    }).create();
  } catch (e) {
    log.warn('Failed to write LwAgentRun: {}', e.message);
    return null;
  }
}

function toJsArray(collection) {
  var arr = [];
  if (!collection) return arr;
  collection.each(function (item) {
    arr.push(item);
  });
  return arr;
}

function safeParse(text) {
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch (e) {
    return null;
  }
}

function parseJsonLoosely(text) {
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch (e) {
    // fall through
  }
  var start = text.indexOf('{');
  var end = text.lastIndexOf('}');
  if (start === -1 || end === -1 || end <= start) return null;
  try {
    return JSON.parse(text.substring(start, end + 1));
  } catch (e2) {
    return null;
  }
}
