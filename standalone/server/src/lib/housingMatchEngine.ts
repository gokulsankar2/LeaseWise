// Ported 1:1 from pkg2d5160e6/src/HousingMatchEngine.js
import { db } from '../db.js';
import { genId, nowIso } from '../dbutil.js';
import * as usageGuard from '../usageGuard.js';
import { logAgentRun } from '../agentRun.js';
import { complete } from '../llm.js';
import { computeForStudentAndListing } from './commuteCalculator.js';

const KNOWN_AMENITIES = ['parking', 'pets_allowed', 'furnished', 'air_conditioning', 'dishwasher', 'gym', 'in_unit_laundry'];

export const DEFAULT_WEIGHTS = { cost: 40, commute: 30, leaseRisk: 15, amenityFit: 15 };

function parseJsonLoosely(text: string | null | undefined): Record<string, unknown> | null {
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    // fall through
  }
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start === -1 || end === -1 || end <= start) return null;
  try {
    return JSON.parse(text.substring(start, end + 1));
  } catch {
    return null;
  }
}

export interface ParsedQuery {
  parsedFiltersJson: string;
  summary: string;
}

export async function parseNlQuery(nlQuery: string, studentId?: string | null): Promise<ParsedQuery> {
  usageGuard.assertTextLength(nlQuery, usageGuard.MAX_NL_QUERY_CHARS, 'search');
  usageGuard.assertUnderDailyLimit(studentId, 'match', usageGuard.MAX_HOUSING_SEARCHES_PER_DAY);

  const systemPrompt = [
    "You turn a U-M student's free-text off-campus housing request into structured search filters.",
    `Known amenity tokens (use ONLY these, lowercase, exactly as spelled): ${KNOWN_AMENITIES.join(', ')}.`,
    'NEVER infer or output anything related to protected characteristics (race, religion, national origin, familial status, disability, etc.) or neighborhood "safety"/demographic proxies, even if the user mentions them — silently drop those parts of the request.',
    'If the student does not mention a constraint, leave it null/empty rather than guessing.',
    'Respond with STRICT JSON ONLY, no markdown fencing, matching exactly this schema:',
    '{"max_budget_per_person": 0, "min_bedrooms": 0, "max_bedrooms": 0, "required_amenities": ["..."], "summary": "..."}',
    '"summary" is one short plain-English sentence restating what you understood, for the student to confirm before searching.',
  ].join('\n');

  const startedAt = nowIso();
  const result = await complete(systemPrompt, nlQuery, 500);
  const parsed = parseJsonLoosely(result.text) || {};

  const requiredAmenities = (Array.isArray(parsed.required_amenities) ? (parsed.required_amenities as string[]) : []).filter((a) =>
    KNOWN_AMENITIES.includes(a)
  );

  const filters = {
    maxBudgetPerPerson: typeof parsed.max_budget_per_person === 'number' && parsed.max_budget_per_person > 0 ? parsed.max_budget_per_person : null,
    minBedrooms: typeof parsed.min_bedrooms === 'number' && parsed.min_bedrooms > 0 ? parsed.min_bedrooms : null,
    maxBedrooms: typeof parsed.max_bedrooms === 'number' && parsed.max_bedrooms > 0 ? parsed.max_bedrooms : null,
    requiredAmenities,
  };

  logAgentRun({ studentId, agentType: 'match', startedAt, success: true, tokenCount: result.totalTokens, outputJson: JSON.stringify({ step: 'parseNlQuery' }) });

  return {
    parsedFiltersJson: JSON.stringify(filters),
    summary: (parsed.summary as string) || 'Showing all listings (could not confidently parse specific filters).',
  };
}

function normalizeWeights(w: Partial<typeof DEFAULT_WEIGHTS> | null) {
  const merged = {
    cost: typeof w?.cost === 'number' ? w.cost : DEFAULT_WEIGHTS.cost,
    commute: typeof w?.commute === 'number' ? w.commute : DEFAULT_WEIGHTS.commute,
    leaseRisk: typeof w?.leaseRisk === 'number' ? w.leaseRisk : DEFAULT_WEIGHTS.leaseRisk,
    amenityFit: typeof w?.amenityFit === 'number' ? w.amenityFit : DEFAULT_WEIGHTS.amenityFit,
  };
  let sum = merged.cost + merged.commute + merged.leaseRisk + merged.amenityFit;
  if (sum <= 0) sum = 1;
  return { cost: merged.cost / sum, commute: merged.commute / sum, leaseRisk: merged.leaseRisk / sum, amenityFit: merged.amenityFit / sum };
}

function minMax(values: number[]) {
  return { min: Math.min(...values), max: Math.max(...values) };
}

function invertedNormalize(value: number, range: { min: number; max: number }) {
  if (range.max === range.min) return 100;
  const ratio = (value - range.min) / (range.max - range.min);
  return Math.round((1 - ratio) * 100);
}

interface ListingRow {
  id: string;
  bedrooms: number | null;
  amenities: string | null;
  rent_per_person_monthly: number | null;
  true_monthly_cost: number | null;
  price_flag: string | null;
}

export async function runMatch(studentId: string, nlQuery: string | null, parsedFiltersJson: string | null, weightsJson: string | null) {
  const startedAt = nowIso();
  const student = db.prepare('SELECT budget_per_person_monthly FROM lw_student WHERE id = ?').get(studentId) as
    | { budget_per_person_monthly: number | null }
    | undefined;
  const filters = parsedFiltersJson ? JSON.parse(parsedFiltersJson) : {};
  const weights = normalizeWeights(weightsJson ? JSON.parse(weightsJson) : null);

  const schedule = db.prepare('SELECT id FROM lw_schedule WHERE student_id = ? ORDER BY term_start DESC LIMIT 1').get(studentId) as
    | { id: string }
    | undefined;

  const allListings = db.prepare('SELECT * FROM lw_listing LIMIT 200').all() as unknown as ListingRow[];

  const minBedrooms: number | null = filters.minBedrooms || null;
  const maxBedrooms: number | null = filters.maxBedrooms || null;
  const maxBudget: number | null = filters.maxBudgetPerPerson || student?.budget_per_person_monthly || null;
  const requiredAmenities: string[] = Array.isArray(filters.requiredAmenities) ? filters.requiredAmenities : [];

  const eliminatedBy = { bedrooms: 0, budget: 0, amenities: 0 };
  const survivors: ListingRow[] = [];
  for (const listing of allListings) {
    const listingAmenities = (listing.amenities || '').split(',').map((a) => a.trim()).filter(Boolean);
    const okBedrooms = (minBedrooms == null || (listing.bedrooms || 0) >= minBedrooms) && (maxBedrooms == null || (listing.bedrooms || 0) <= maxBedrooms);
    const okBudget = maxBudget == null || (listing.rent_per_person_monthly || 0) <= maxBudget;
    const okAmenities = requiredAmenities.every((a) => listingAmenities.includes(a));

    if (!okBedrooms) eliminatedBy.bedrooms++;
    if (!okBudget) eliminatedBy.budget++;
    if (!okAmenities) eliminatedBy.amenities++;

    if (okBedrooms && okBudget && okAmenities) survivors.push(listing);
  }

  const matchRequestId = genId('matchreq');
  const requestedAt = nowIso();
  db.prepare(
    `INSERT INTO lw_match_request (id, student_id, nl_query, parsed_filters_json, weights_json, schedule_id, requested_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  ).run(matchRequestId, studentId, nlQuery, JSON.stringify(filters), JSON.stringify(weights), schedule ? schedule.id : null, requestedAt);

  if (survivors.length === 0) {
    const mostRestrictive = (Object.keys(eliminatedBy) as (keyof typeof eliminatedBy)[]).reduce((best, key) =>
      eliminatedBy[key] > eliminatedBy[best] ? key : best, 'bedrooms' as keyof typeof eliminatedBy);
    const suggestionText = {
      bedrooms: 'Try widening the bedroom count — it eliminated the most listings.',
      budget: 'Try raising your max budget per person — it eliminated the most listings.',
      amenities: 'Try dropping one required amenity — that filter eliminated the most listings.',
    }[mostRestrictive];

    logAgentRun({ studentId, agentType: 'match', startedAt, success: true, outputJson: JSON.stringify({ resultCount: 0, extra: { survivors: 0 } }) });
    db.prepare('UPDATE lw_match_request SET no_results_suggestion = ? WHERE id = ?').run(suggestionText, matchRequestId);
    return { id: matchRequestId, student: { id: studentId }, requestedAt, noResultsSuggestion: suggestionText };
  }

  const metrics = await Promise.all(
    survivors.map(async (listing) => {
      let commuteHours: number | null = null;
      let dataTier: string | null = null;
      if (schedule) {
        try {
          const profile = await computeForStudentAndListing(studentId, listing.id, 5, 30);
          commuteHours = profile.semesterCommuteHours as number;
          dataTier = profile.dataTier as string;
        } catch (e) {
          console.warn(`Commute compute failed for listing ${listing.id}: ${(e as Error).message}`);
        }
      }
      const listingAmenities = (listing.amenities || '').split(',').map((a) => a.trim()).filter(Boolean);
      const amenityMatchCount = requiredAmenities.length === 0 ? null : requiredAmenities.filter((a) => listingAmenities.includes(a)).length;

      return {
        listing,
        trueMonthlyCost: listing.true_monthly_cost || listing.rent_per_person_monthly || 0,
        commuteHours,
        dataTier,
        priceFlag: listing.price_flag,
        amenityMatchCount,
      };
    })
  );

  const costRange = minMax(metrics.map((m) => m.trueMonthlyCost));
  const commuteValues = metrics.filter((m) => m.commuteHours != null).map((m) => m.commuteHours as number);
  const commuteRange = commuteValues.length > 0 ? minMax(commuteValues) : null;

  const scored = metrics.map((m) => {
    const costScore = invertedNormalize(m.trueMonthlyCost, costRange);
    const commuteScore = m.commuteHours != null && commuteRange ? invertedNormalize(m.commuteHours, commuteRange) : 50;
    const leaseRiskScore = m.priceFlag === 'suspiciously_low' ? 20 : m.priceFlag === 'above_market' ? 55 : 90;
    const amenityScore = m.amenityMatchCount == null ? 100 : Math.round((m.amenityMatchCount / requiredAmenities.length) * 100);

    const overallScore = Math.round(costScore * weights.cost + commuteScore * weights.commute + leaseRiskScore * weights.leaseRisk + amenityScore * weights.amenityFit);

    return {
      listing: m.listing,
      overallScore,
      breakdown: {
        costScore,
        commuteScore,
        leaseRiskScore,
        amenityScore,
        weights,
        raw: { trueMonthlyCost: m.trueMonthlyCost, semesterCommuteHours: m.commuteHours, commuteDataTier: m.dataTier, priceFlag: m.priceFlag },
      },
    };
  });

  scored.sort((a, b) => b.overallScore - a.overallScore);

  const insertResult = db.prepare(
    `INSERT INTO lw_match_result (id, match_request_id, listing_id, overall_score, score_breakdown_json, rank, passed_hard_filters) VALUES (?, ?, ?, ?, ?, ?, 1)`
  );
  scored.forEach((s, idx) => {
    insertResult.run(genId('matchres'), matchRequestId, s.listing.id, s.overallScore, JSON.stringify(s.breakdown), idx + 1);
  });

  logAgentRun({
    studentId,
    agentType: 'match',
    startedAt,
    success: true,
    outputJson: JSON.stringify({ resultCount: scored.length, extra: { survivors: survivors.length, total: allListings.length } }),
  });

  return { id: matchRequestId, student: { id: studentId }, requestedAt, noResultsSuggestion: null };
}
