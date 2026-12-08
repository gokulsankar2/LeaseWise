// Ported 1:1 from pkg2d5160e6/src/RouterAgent.js
import { db } from '../db.js';
import { nowIso } from '../dbutil.js';
import * as usageGuard from '../usageGuard.js';
import { logAgentRun, submitFeedback as submitFeedbackImpl } from '../agentRun.js';
import { complete } from '../llm.js';
import * as leaseChat from './leaseChat.js';
import * as housingMatchEngine from './housingMatchEngine.js';
import { computeForStudentAndListing } from './commuteCalculator.js';

const ROUTER_SYSTEM_PROMPT_TEMPLATE = [
  'You are the intent router for LeaseWise, a tool for University of Michigan Ann Arbor students covering',
  'housing search, lease review, and commute planning (verified renter reviews are a planned feature, not built yet).',
  '',
  'Classify the message into exactly one intent:',
  '- "match": wants to search, filter, or rank apartments.',
  "- \"lease\": asks about THEIR uploaded lease's terms, legality, fees, or rights.",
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

interface ListingLite {
  id: string;
  title: string;
  zoneId: string | null;
  trueMonthlyCost: number | null;
  rentPerPersonMonthly: number | null;
  priceFlag: string | null;
}

interface Outcome {
  answer: string;
  planSteps: { label: string; status: string; resultSummary: string }[];
  deepLinks: { label: string; path: string }[];
  clarifyingQuestion?: string | null;
}

export interface AnswerResult {
  intent: string;
  planStepsJson: string;
  answer: string;
  deepLinksJson: string;
  agentRunId: string | null;
  clarifyingQuestion: string | null;
}

export async function ask(studentId: string, message: string): Promise<AnswerResult> {
  const startedAt = nowIso();

  usageGuard.assertTextLength(message, usageGuard.MAX_QUESTION_CHARS, 'message');
  usageGuard.assertUnderDailyLimit(studentId, 'router', usageGuard.MAX_ROUTER_MESSAGES_PER_DAY);

  const student = db.prepare('SELECT id, budget_per_person_monthly, bedrooms_wanted, campus_focus FROM lw_student WHERE id = ?').get(studentId) as
    | { id: string; budget_per_person_monthly: number | null; bedrooms_wanted: number | null; campus_focus: string | null }
    | undefined;
  const listings = db
    .prepare('SELECT id, title, zone_id, true_monthly_cost, rent_per_person_monthly, price_flag FROM lw_listing LIMIT 200')
    .all() as { id: string; title: string; zone_id: string | null; true_monthly_cost: number | null; rent_per_person_monthly: number | null; price_flag: string | null }[];
  const listingsLite: ListingLite[] = listings.map((l) => ({
    id: l.id,
    title: l.title,
    zoneId: l.zone_id,
    trueMonthlyCost: l.true_monthly_cost,
    rentPerPersonMonthly: l.rent_per_person_monthly,
    priceFlag: l.price_flag,
  }));

  const systemPrompt = ROUTER_SYSTEM_PROMPT_TEMPLATE.replace('{{listing_titles}}', listingsLite.map((l) => l.title).join('; '));

  let tokensUsed = 0;
  let raw: string;
  try {
    const result = await complete(systemPrompt, message, 400);
    raw = result.text;
    tokensUsed = result.totalTokens || 0;
  } catch (e) {
    logAgentRun({ studentId, agentType: 'router', startedAt, success: false, tokenCount: tokensUsed, errorMessage: (e as Error).message });
    throw e;
  }

  const parsed = parseJsonLoosely(raw) || {};
  const intent = ['match', 'lease', 'commute', 'multi_step', 'account_help', 'out_of_scope'].includes(parsed.intent as string)
    ? (parsed.intent as string)
    : 'out_of_scope';
  const fragments = Array.isArray(parsed.listing_fragments) ? (parsed.listing_fragments as string[]) : [];
  const matchedListings = resolveListings(fragments, listingsLite);

  let outcome: Outcome;
  try {
    if (intent === 'match') {
      outcome = await handleMatch(studentId, message);
    } else if (intent === 'lease') {
      outcome = await handleLease(studentId, message);
    } else if (intent === 'commute') {
      outcome = await handleCommute(studentId, matchedListings);
    } else if (intent === 'multi_step') {
      outcome = await handleMultiStep(studentId, matchedListings, listingsLite);
    } else if (intent === 'account_help') {
      outcome = handleAccountHelp(student || null);
    } else {
      outcome = handleOutOfScope();
    }
  } catch (e) {
    const message2 = (e as Error).message || '';
    const isQuotaError = message2.indexOf(usageGuard.QUOTA_ERROR_PREFIX) === 0;
    logAgentRun({ studentId, agentType: 'router', startedAt, success: false, tokenCount: tokensUsed, errorMessage: message2 });
    outcome = {
      answer: isQuotaError ? message2 : "Something went wrong running that for you. Please try again, or use the page directly — it's more reliable than this chat for now.",
      planSteps: [],
      deepLinks: [],
      clarifyingQuestion: null,
    };
  }

  const clarifyingQuestion = outcome.clarifyingQuestion || null;
  const agentRunId = logAgentRun({ studentId, agentType: 'router', startedAt, success: true, tokenCount: tokensUsed, outputJson: JSON.stringify({ intent, summary: outcome.answer }).substring(0, 2000) });

  return {
    intent,
    planStepsJson: JSON.stringify(outcome.planSteps || []),
    answer: outcome.answer,
    deepLinksJson: JSON.stringify(outcome.deepLinks || []),
    agentRunId,
    clarifyingQuestion,
  };
}

export function submitFeedback(agentRunId: string, feedback: string): boolean {
  return submitFeedbackImpl(agentRunId, feedback);
}

async function handleMatch(studentId: string, message: string): Promise<Outcome> {
  const parsedQuery = await housingMatchEngine.parseNlQuery(message, studentId);
  const matchRequest = await housingMatchEngine.runMatch(studentId, message, parsedQuery.parsedFiltersJson, null);
  const fresh = db.prepare('SELECT no_results_suggestion FROM lw_match_request WHERE id = ?').get(matchRequest.id) as
    | { no_results_suggestion: string | null }
    | undefined;

  if (fresh?.no_results_suggestion) {
    return {
      answer: `I parsed that as: ${parsedQuery.summary} But nothing matched every filter. ${fresh.no_results_suggestion}`,
      planSteps: [],
      deepLinks: [{ label: 'Open Find Housing', path: '/housing' }],
    };
  }

  const topResults = db
    .prepare(
      `SELECT r.rank as rank, r.overall_score as overall_score, l.title as title, l.true_monthly_cost as true_monthly_cost,
              l.rent_per_person_monthly as rent_per_person_monthly, l.price_flag as price_flag
       FROM lw_match_result r JOIN lw_listing l ON r.listing_id = l.id
       WHERE r.match_request_id = ? ORDER BY r.rank LIMIT 1`
    )
    .all(matchRequest.id) as { rank: number; overall_score: number; title: string; true_monthly_cost: number | null; rent_per_person_monthly: number | null; price_flag: string | null }[];
  const countRow = db.prepare('SELECT COUNT(*) as c FROM lw_match_result WHERE match_request_id = ?').get(matchRequest.id) as { c: number };

  if (topResults.length === 0) {
    return {
      answer: `I parsed that as: ${parsedQuery.summary} No ranked results came back — try Find Housing directly.`,
      planSteps: [],
      deepLinks: [{ label: 'Open Find Housing', path: '/housing' }],
    };
  }

  const top = topResults[0];
  const flagNote =
    top.price_flag === 'suspiciously_low'
      ? ' Heads up: that price is flagged as unusually low — verify it in person before paying anything.'
      : top.price_flag === 'above_market'
        ? ' Note: that price is flagged as above market.'
        : '';

  return {
    answer:
      `I parsed that as: ${parsedQuery.summary} Out of ${countRow.c} matching listing(s), the top pick is "${top.title}" at ` +
      `$${Math.round(top.true_monthly_cost || top.rent_per_person_monthly || 0)}/mo true cost (match score ${top.overall_score}/100).${flagNote}` +
      ' Open Find Housing to see the full ranked list and adjust the weight sliders.',
    planSteps: [],
    deepLinks: [{ label: 'View ranked listings', path: '/housing' }],
  };
}

async function handleLease(studentId: string, message: string): Promise<Outcome> {
  const doc = mostRecentCompleteLease(studentId);
  if (!doc) {
    return {
      answer: "You don't have a fully analyzed lease yet. Upload one on Check My Lease and I can answer grounded questions about it.",
      planSteps: [],
      deepLinks: [{ label: 'Upload a lease', path: '/lease' }],
      clarifyingQuestion: null,
    };
  }

  const chatAnswer = await leaseChat.ask(doc.id, message);
  const citations: { ref: string }[] = chatAnswer.citationsJson ? JSON.parse(chatAnswer.citationsJson) : [];
  const citationNote = citations.length > 0 ? ` (cites ${citations.map((c) => c.ref).join(', ')})` : '';

  return {
    answer: chatAnswer.answer + citationNote + (chatAnswer.escalateToSls ? ' This looks worth a free review from U-M Student Legal Services.' : ''),
    planSteps: [],
    deepLinks: [{ label: 'Open Check My Lease', path: '/lease' }],
  };
}

async function handleCommute(studentId: string, matchedListings: ListingLite[]): Promise<Outcome> {
  if (matchedListings.length === 0) {
    return {
      answer: 'Which listing did you mean? Try naming it, e.g. "How\'s the commute from the Kerrytown listing?"',
      planSteps: [],
      deepLinks: [{ label: 'Browse listings', path: '/housing' }],
      clarifyingQuestion: 'Which listing would you like the commute for?',
    };
  }

  const listing = matchedListings[0];
  const profile = await tryComputeCommute(studentId, listing.id);
  if (!profile) {
    return {
      answer: `I could not compute a commute for "${listing.title}" — make sure a class schedule is on file in Plan My Commute.`,
      planSteps: [],
      deepLinks: [{ label: 'Open Plan My Commute', path: '/commute' }],
    };
  }

  return {
    answer:
      `For "${listing.title}", your schedule works out to about ${Math.round(profile.semesterCommuteHours as number)} commute hours for the semester ` +
      `(${profile.dataTier} data). See Plan My Commute for the full weekly breakdown with leave-by times.`,
    planSteps: [],
    deepLinks: [{ label: 'Open Plan My Commute', path: '/commute' }],
  };
}

async function handleMultiStep(studentId: string, matchedListings: ListingLite[], allListings: ListingLite[]): Promise<Outcome> {
  if (matchedListings.length < 2) {
    const sample = allListings.slice(0, 3).map((l) => l.title).join('; ');
    return {
      answer: `To compare listings I need two names. Try something like: "Compare the Kerrytown listing and the Burns Park listing for my schedule, and check the lease on the cheaper one." Listings on file include: ${sample}\u2026`,
      planSteps: [],
      deepLinks: [{ label: 'Browse listings', path: '/housing' }],
      clarifyingQuestion: 'Which two listings would you like to compare?',
    };
  }

  const a = matchedListings[0];
  const b = matchedListings[1];
  const steps: { label: string; status: string; resultSummary: string }[] = [];

  const profileA = await tryComputeCommute(studentId, a.id);
  steps.push({
    label: `Check commute for "${a.title}"`,
    status: profileA ? 'done' : 'skipped',
    resultSummary: profileA ? `${Math.round(profileA.semesterCommuteHours as number)}h/semester (${profileA.dataTier})` : 'no schedule on file',
  });

  const profileB = await tryComputeCommute(studentId, b.id);
  steps.push({
    label: `Check commute for "${b.title}"`,
    status: profileB ? 'done' : 'skipped',
    resultSummary: profileB ? `${Math.round(profileB.semesterCommuteHours as number)}h/semester (${profileB.dataTier})` : 'no schedule on file',
  });

  const costA = a.trueMonthlyCost || a.rentPerPersonMonthly || 0;
  const costB = b.trueMonthlyCost || b.rentPerPersonMonthly || 0;
  const cheaper = costA <= costB ? a : b;
  const pricier = costA <= costB ? b : a;
  steps.push({
    label: 'Compare True Monthly Cost',
    status: 'done',
    resultSummary: `"${cheaper.title}" ($${Math.round(costA <= costB ? costA : costB)}/mo) is cheaper than "${pricier.title}" ($${Math.round(costA <= costB ? costB : costA)}/mo)`,
  });

  const leaseDoc = mostRecentCompleteLease(studentId);
  let leaseSummary: string;
  if (leaseDoc) {
    const findings = db.prepare('SELECT label FROM lease_finding WHERE lease_document_id = ? LIMIT 200').all(leaseDoc.id) as { label: string }[];
    const redCount = findings.filter((f) => f.label === 'likely_unenforceable').length;
    leaseSummary = `"${leaseDoc.originalFilename}" has ${redCount} likely-unenforceable clause(s) (this is your most recently analyzed lease, used as a stand-in since per-listing leases aren't linked yet)`;
  } else {
    leaseSummary = 'no analyzed lease on file to check';
  }
  steps.push({ label: 'Check the lease on the cheaper listing', status: leaseDoc ? 'done' : 'skipped', resultSummary: leaseSummary });

  const commuteCompareNote =
    profileA && profileB
      ? ` Commute-wise, "${a.title}" is ${Math.round(profileA.semesterCommuteHours as number)}h/semester vs. "${b.title}" at ${Math.round(profileB.semesterCommuteHours as number)}h/semester.`
      : '';

  return {
    answer:
      `"${cheaper.title}" is the cheaper of the two at $${Math.round(costA <= costB ? costA : costB)}/mo true cost.${commuteCompareNote} ${leaseSummary}.` +
      ' Open Find Housing to compare them side by side, or Check My Lease for the full clause-by-clause findings.',
    planSteps: steps,
    deepLinks: [
      { label: 'Compare on Find Housing', path: '/housing' },
      { label: 'Open Check My Lease', path: '/lease' },
    ],
  };
}

function handleAccountHelp(student: { budget_per_person_monthly: number | null; bedrooms_wanted: number | null; campus_focus: string | null } | null): Outcome {
  const profileSummary = student
    ? `budget $${student.budget_per_person_monthly || '\u2014'}/person, ${student.bedrooms_wanted || '\u2014'} bedroom(s), campus focus: ${student.campus_focus || 'not set'}`
    : 'no profile on file';
  return {
    answer: `Your current profile: ${profileSummary}. This demo build doesn't have in-chat profile editing yet — use Find Housing's filters, or ask me a housing/lease/commute question directly.`,
    planSteps: [],
    deepLinks: [],
  };
}

function handleOutOfScope(): Outcome {
  return {
    answer: "That's outside what LeaseWise can help with. I can help with apartment search, lease review, and commute planning for University of Michigan Ann Arbor students.",
    planSteps: [],
    deepLinks: [],
  };
}

function mostRecentCompleteLease(studentId: string): { id: string; originalFilename: string } | null {
  const docs = db
    .prepare('SELECT id, original_filename, processing_status FROM lease_document WHERE student_id = ? ORDER BY uploaded_at DESC LIMIT 20')
    .all(studentId) as { id: string; original_filename: string; processing_status: string }[];
  const found = docs.find((d) => d.processing_status === 'complete');
  return found ? { id: found.id, originalFilename: found.original_filename } : null;
}

async function tryComputeCommute(studentId: string, listingId: string) {
  try {
    return await computeForStudentAndListing(studentId, listingId, 5, 30);
  } catch (e) {
    console.warn(`Commute compute failed for listing ${listingId}: ${(e as Error).message}`);
    return null;
  }
}

function resolveListings(fragments: string[], listings: ListingLite[]): ListingLite[] {
  const resolved: ListingLite[] = [];
  const usedIds = new Set<string>();
  for (const fragment of fragments) {
    if (!fragment) continue;
    const needle = String(fragment).toLowerCase();
    const match = listings.find((l) => !usedIds.has(l.id) && (l.title || '').toLowerCase().includes(needle));
    if (match) {
      usedIds.add(match.id);
      resolved.push(match);
    }
  }
  return resolved;
}
