var log = Logger.for('HousingMatchEngine');

var KNOWN_AMENITIES = ['parking', 'pets_allowed', 'furnished', 'air_conditioning', 'dishwasher', 'gym', 'in_unit_laundry'];

function parseNlQuery(nlQuery, studentId) {
  UsageGuard.assertTextLength(nlQuery, UsageGuard.MAX_NL_QUERY_CHARS, 'search');
  UsageGuard.assertUnderDailyLimit(studentId, 'match', UsageGuard.MAX_HOUSING_SEARCHES_PER_DAY);

  var systemPrompt = [
    'You turn a U-M student\'s free-text off-campus housing request into structured search filters.',
    'Known amenity tokens (use ONLY these, lowercase, exactly as spelled): ' + KNOWN_AMENITIES.join(', ') + '.',
    'NEVER infer or output anything related to protected characteristics (race, religion, national origin, familial status, disability, etc.) or neighborhood "safety"/demographic proxies, even if the user mentions them — silently drop those parts of the request.',
    'If the student does not mention a constraint, leave it null/empty rather than guessing.',
    'Respond with STRICT JSON ONLY, no markdown fencing, matching exactly this schema:',
    '{"max_budget_per_person": 0, "min_bedrooms": 0, "max_bedrooms": 0, "required_amenities": ["..."], "summary": "..."}',
    '"summary" is one short plain-English sentence restating what you understood, for the student to confirm before searching.',
  ].join('\n');

  var startedAt = DateTime.now();
  var raw;
  var tokensUsed = 0;
  try {
    var result = LeaseWiseLlmClient.complete(systemPrompt, nlQuery, 500);
    raw = result.text;
    tokensUsed = result.totalTokens || 0;
  } catch (e) {
    log.error('NL query parse failed: {}', e.message);
    throw e;
  }

  var parsed = parseJsonLoosely(raw) || {};
  var requiredAmenities = (Array.isArray(parsed.required_amenities) ? parsed.required_amenities : [])
    .filter(function (a) { return KNOWN_AMENITIES.indexOf(a) !== -1; });

  var filters = {
    maxBudgetPerPerson: typeof parsed.max_budget_per_person === 'number' && parsed.max_budget_per_person > 0 ? parsed.max_budget_per_person : null,
    minBedrooms: typeof parsed.min_bedrooms === 'number' && parsed.min_bedrooms > 0 ? parsed.min_bedrooms : null,
    maxBedrooms: typeof parsed.max_bedrooms === 'number' && parsed.max_bedrooms > 0 ? parsed.max_bedrooms : null,
    requiredAmenities: requiredAmenities,
  };

  logParseUsage(studentId, startedAt, tokensUsed);

  return HousingMatchEngine.ParsedQuery.make({
    parsedFiltersJson: JSON.stringify(filters),
    summary: parsed.summary || 'Showing all listings (could not confidently parse specific filters).',
  });
}

function runMatch(studentId, nlQuery, parsedFiltersJson, weightsJson) {
  var startedAt = DateTime.now();
  var student = LwStudent.make({ id: studentId }).get();
  var filters = safeParse(parsedFiltersJson) || {};
  var weights = normalizeWeights(safeParse(weightsJson));

  var scheduleResult = LwSchedule.fetch({
    filter: 'student == "' + studentId + '"',
    limit: 1,
    order: 'descending(termStart)',
  });
  var schedule = scheduleResult.objs && scheduleResult.objs.length > 0 ? scheduleResult.objs.at(0) : null;

  var allListings = toJsArray(LwListing.fetch({ limit: 200 }).objs);

  var minBedrooms = filters.minBedrooms || null;
  var maxBedrooms = filters.maxBedrooms || null;
  var maxBudget = filters.maxBudgetPerPerson || (student ? student.budgetPerPersonMonthly : null) || null;
  var requiredAmenities = Array.isArray(filters.requiredAmenities) ? filters.requiredAmenities : [];

  var eliminatedBy = { bedrooms: 0, budget: 0, amenities: 0 };
  var survivors = [];
  allListings.forEach(function (listing) {
    var listingAmenities = (listing.amenities || '').split(',').map(function (a) { return a.trim(); }).filter(Boolean);
    var okBedrooms = (minBedrooms == null || (listing.bedrooms || 0) >= minBedrooms) && (maxBedrooms == null || (listing.bedrooms || 0) <= maxBedrooms);
    var okBudget = maxBudget == null || (listing.rentPerPersonMonthly || 0) <= maxBudget;
    var okAmenities = requiredAmenities.every(function (a) { return listingAmenities.indexOf(a) !== -1; });

    if (!okBedrooms) eliminatedBy.bedrooms++;
    if (!okBudget) eliminatedBy.budget++;
    if (!okAmenities) eliminatedBy.amenities++;

    if (okBedrooms && okBudget && okAmenities) {
      survivors.push(listing);
    }
  });

  var matchRequest = LwMatchRequest.make({
    student: { id: studentId },
    nlQuery: nlQuery || null,
    parsedFiltersJson: JSON.stringify(filters),
    weightsJson: JSON.stringify(weights),
    schedule: schedule ? { id: schedule.id } : null,
    requestedAt: startedAt,
  }).create();

  if (survivors.length === 0) {
    var mostRestrictive = Object.keys(eliminatedBy).reduce(function (best, key) {
      return eliminatedBy[key] > eliminatedBy[best] ? key : best;
    }, 'bedrooms');
    var suggestionText = {
      bedrooms: 'Try widening the bedroom count — it eliminated the most listings.',
      budget: 'Try raising your max budget per person — it eliminated the most listings.',
      amenities: 'Try dropping one required amenity — that filter eliminated the most listings.',
    }[mostRestrictive];

    logAgentRun(studentId, startedAt, true, 0, { survivors: 0 });
    matchRequest.withField('noResultsSuggestion', suggestionText).merge();
    // Re-fetch rather than trust merge()'s return value, which can come back
    // as a minimal stub missing fields that were not just-updated.
    return LwMatchRequest.make({ id: matchRequest.id }).get();
  }

  // Gather raw per-listing metrics.
  var metrics = survivors.map(function (listing) {
    var commuteHours = null;
    var dataTier = null;
    if (schedule) {
      try {
        var profile = CommuteCalculator.computeForStudentAndListing(studentId, listing.id, 5, 30);
        commuteHours = profile.semesterCommuteHours;
        dataTier = profile.dataTier;
      } catch (e) {
        log.warn('Commute compute failed for listing {}: {}', listing.id, e.message);
      }
    }
    var amenityMatchCount = requiredAmenities.length === 0
      ? null
      : requiredAmenities.filter(function (a) { return (listing.amenities || '').indexOf(a) !== -1; }).length;

    return {
      listing: listing,
      trueMonthlyCost: listing.trueMonthlyCost || listing.rentPerPersonMonthly || 0,
      commuteHours: commuteHours,
      dataTier: dataTier,
      priceFlag: listing.priceFlag,
      amenityMatchCount: amenityMatchCount,
    };
  });

  var costRange = minMax(metrics.map(function (m) { return m.trueMonthlyCost; }));
  var commuteValues = metrics.filter(function (m) { return m.commuteHours != null; }).map(function (m) { return m.commuteHours; });
  var commuteRange = commuteValues.length > 0 ? minMax(commuteValues) : null;

  var scored = metrics.map(function (m) {
    var costScore = invertedNormalize(m.trueMonthlyCost, costRange);
    var commuteScore = m.commuteHours != null && commuteRange ? invertedNormalize(m.commuteHours, commuteRange) : 50;
    var leaseRiskScore = m.priceFlag === 'suspiciously_low' ? 20 : m.priceFlag === 'above_market' ? 55 : 90;
    var amenityScore = m.amenityMatchCount == null ? 100 : Math.round((m.amenityMatchCount / requiredAmenities.length) * 100);

    var overallScore = Math.round(
      costScore * weights.cost + commuteScore * weights.commute + leaseRiskScore * weights.leaseRisk + amenityScore * weights.amenityFit
    );

    return {
      listing: m.listing,
      overallScore: overallScore,
      breakdown: {
        costScore: costScore,
        commuteScore: commuteScore,
        leaseRiskScore: leaseRiskScore,
        amenityScore: amenityScore,
        weights: weights,
        raw: {
          trueMonthlyCost: m.trueMonthlyCost,
          semesterCommuteHours: m.commuteHours,
          commuteDataTier: m.dataTier,
          priceFlag: m.priceFlag,
        },
      },
    };
  });

  scored.sort(function (a, b) { return b.overallScore - a.overallScore; });

  var resultCount = 0;
  scored.forEach(function (s, idx) {
    LwMatchResult.make({
      matchRequest: { id: matchRequest.id },
      listing: { id: s.listing.id },
      overallScore: s.overallScore,
      scoreBreakdownJson: JSON.stringify(s.breakdown),
      rank: idx + 1,
      passedHardFilters: true,
    }).create();
    resultCount++;
  });

  logAgentRun(studentId, startedAt, true, resultCount, { survivors: survivors.length, total: allListings.length });

  return matchRequest;
}

function normalizeWeights(w) {
  var defaults = JSON.parse(HousingMatchEngine.DEFAULT_WEIGHTS_JSON);
  var merged = {
    cost: (w && typeof w.cost === 'number') ? w.cost : defaults.cost,
    commute: (w && typeof w.commute === 'number') ? w.commute : defaults.commute,
    leaseRisk: (w && typeof w.leaseRisk === 'number') ? w.leaseRisk : defaults.leaseRisk,
    amenityFit: (w && typeof w.amenityFit === 'number') ? w.amenityFit : defaults.amenityFit,
  };
  var sum = merged.cost + merged.commute + merged.leaseRisk + merged.amenityFit;
  if (sum <= 0) sum = 1;
  return {
    cost: merged.cost / sum,
    commute: merged.commute / sum,
    leaseRisk: merged.leaseRisk / sum,
    amenityFit: merged.amenityFit / sum,
  };
}

function minMax(values) {
  return { min: Math.min.apply(null, values), max: Math.max.apply(null, values) };
}

// Lower raw value -> higher score (0-100). Flat range (min === max) scores everyone 100.
function invertedNormalize(value, range) {
  if (range.max === range.min) return 100;
  var ratio = (value - range.min) / (range.max - range.min);
  return Math.round((1 - ratio) * 100);
}

function logAgentRun(studentId, startedAt, success, resultCount, extra) {
  try {
    LwAgentRun.make({
      student: { id: studentId },
      agentType: 'match',
      latencyMs: Math.round(DateTime.deltaSeconds(startedAt, DateTime.now()) * 1000),
      tokenCount: 0, // runMatch is pure JS scoring — parseNlQuery logs the LLM call's tokens separately.
      outputJson: JSON.stringify({ resultCount: resultCount, extra: extra }),
      startedAt: startedAt,
      completedAt: DateTime.now(),
      success: success,
    }).create();
  } catch (e) {
    log.warn('Failed to write LwAgentRun: {}', e.message);
  }
}

function logParseUsage(studentId, startedAt, tokensUsed) {
  try {
    LwAgentRun.make({
      student: studentId ? { id: studentId } : null,
      agentType: 'match',
      latencyMs: Math.round(DateTime.deltaSeconds(startedAt, DateTime.now()) * 1000),
      tokenCount: tokensUsed || 0,
      outputJson: JSON.stringify({ step: 'parseNlQuery' }),
      startedAt: startedAt,
      completedAt: DateTime.now(),
      success: true,
    }).create();
  } catch (e) {
    log.warn('Failed to write LwAgentRun for parseNlQuery: {}', e.message);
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
