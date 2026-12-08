import { Router } from 'express';
import { db } from '../db.js';
import { genericFetch, mapRow, mapRows, genId, nowIso } from '../dbutil.js';
import * as llm from '../llm.js';
import * as routePlanner from '../lib/routePlanner.js';
import * as geocoding from '../lib/geocoding.js';
import * as housingMatchEngine from '../lib/housingMatchEngine.js';
import * as commuteCalculator from '../lib/commuteCalculator.js';
import * as documentProcessor from '../lib/documentProcessor.js';
import * as leaseChat from '../lib/leaseChat.js';
import * as routerAgent from '../lib/routerAgent.js';
import * as evalRunner from '../lib/evalRunner.js';
import * as demoResetService from '../lib/demoResetService.js';
import * as agentRun from '../agentRun.js';
import * as ics from '../lib/ics.js';

/* eslint-disable @typescript-eslint/no-explicit-any */
type Handler = (thisArg: any, args: any[], kwargs: Record<string, any>) => unknown | Promise<unknown>;

const dispatch: Record<string, Record<string, Handler>> = {};
function register(typeName: string, actionName: string, handler: Handler) {
  if (!dispatch[typeName]) dispatch[typeName] = {};
  dispatch[typeName][actionName] = handler;
}

// ---------------------------------------------------------------------------
// LwListing — plain entity, generic fetch only.
// ---------------------------------------------------------------------------
register('LwListing', 'fetch', (_this, args) =>
  genericFetch('lw_listing', args[0] || {}, {}, { boolFields: ['leaseTemplateAnalyzed', 'isRealListing'] })
);

// ---------------------------------------------------------------------------
// LeaseRule — plain entity.
// ---------------------------------------------------------------------------
register('LeaseRule', 'fetch', (_this, args) => genericFetch('lease_rule', args[0] || {}, {}));

// ---------------------------------------------------------------------------
// LwCampusBuilding — plain entity.
// ---------------------------------------------------------------------------
register('LwCampusBuilding', 'fetch', (_this, args) => genericFetch('lw_campus_building', args[0] || {}, {}, { boolFields: ['pendingReview'] }));

// ---------------------------------------------------------------------------
// LeaseDocument — fetch (by student) + deleteMyDocument (member action).
// ---------------------------------------------------------------------------
register('LeaseDocument', 'fetch', (_this, args) =>
  genericFetch('lease_document', args[0] || {}, { student: 'student_id' }, { refFields: ['student'], boolFields: ['ocrApplied', 'shareAnonymized'] })
);
register('LeaseDocument', 'deleteMyDocument', (thisArg) => documentProcessor.deleteMyDocument(thisArg.id));

// ---------------------------------------------------------------------------
// LeaseClause / LeaseFinding — fetch (by leaseDocument).
// ---------------------------------------------------------------------------
register('LeaseClause', 'fetch', (_this, args) =>
  genericFetch('lease_clause', args[0] || {}, { leaseDocument: 'lease_document_id' }, { refFields: ['leaseDocument'] })
);
register('LeaseFinding', 'fetch', (_this, args) =>
  genericFetch('lease_finding', args[0] || {}, { leaseDocument: 'lease_document_id' }, { refFields: ['leaseDocument', 'leaseClause'], boolFields: ['surfaced'] })
);

// ---------------------------------------------------------------------------
// LwMatchRequest — fetch (by id); LwMatchResult — fetch (by matchRequest,
// with the full nested `listing` the UI needs for ranked cards).
// ---------------------------------------------------------------------------
register('LwMatchRequest', 'fetch', (_this, args) =>
  genericFetch('lw_match_request', args[0] || {}, {}, { refFields: ['student', 'schedule'] })
);
register('LwMatchResult', 'fetch', (_this, args) => {
  const spec = args[0] || {};
  const eq = spec.filter ? spec.filter.match(/^\s*matchRequest\s*==\s*"([^"]*)"\s*$/) : null;
  const matchRequestId = eq ? eq[1] : null;
  const limit = spec.limit && spec.limit > 0 ? spec.limit : 50;
  const offset = spec.offset || 0;
  const order = spec.order === 'rank' ? 'ORDER BY r.rank ASC' : '';
  const where = matchRequestId ? 'WHERE r.match_request_id = ?' : '';
  const params = matchRequestId ? [matchRequestId] : [];

  const rows = db
    .prepare(
      `SELECT r.*, l.id as l_id, l.external_id as l_external_id, l.title as l_title, l.address_display as l_address_display,
              l.zone_id as l_zone_id, l.bedrooms as l_bedrooms, l.bathrooms as l_bathrooms, l.rent_total_monthly as l_rent_total_monthly,
              l.rent_per_person_monthly as l_rent_per_person_monthly, l.amenities as l_amenities, l.utilities_included as l_utilities_included,
              l.lease_term_months as l_lease_term_months, l.available_from as l_available_from, l.price_flag as l_price_flag,
              l.source as l_source, l.provenance as l_provenance, l.display_badge as l_display_badge, l.is_real_listing as l_is_real_listing,
              l.true_monthly_cost as l_true_monthly_cost
       FROM lw_match_result r JOIN lw_listing l ON r.listing_id = l.id ${where} ${order} LIMIT ? OFFSET ?`
    )
    .all(...params, limit, offset) as Record<string, unknown>[];

  const countRow = db.prepare(`SELECT COUNT(*) as c FROM lw_match_result r ${where}`).get(...params) as { c: number };

  const objs = rows.map((row) => ({
    id: row.id,
    matchRequest: { id: row.match_request_id },
    overallScore: row.overall_score,
    scoreBreakdownJson: row.score_breakdown_json,
    rank: row.rank,
    passedHardFilters: !!row.passed_hard_filters,
    listing: {
      id: row.l_id,
      externalId: row.l_external_id,
      title: row.l_title,
      addressDisplay: row.l_address_display,
      zoneId: row.l_zone_id,
      bedrooms: row.l_bedrooms,
      bathrooms: row.l_bathrooms,
      rentTotalMonthly: row.l_rent_total_monthly,
      rentPerPersonMonthly: row.l_rent_per_person_monthly,
      amenities: row.l_amenities,
      utilitiesIncluded: row.l_utilities_included,
      leaseTermMonths: row.l_lease_term_months,
      availableFrom: row.l_available_from,
      priceFlag: row.l_price_flag,
      source: row.l_source,
      provenance: row.l_provenance,
      displayBadge: row.l_display_badge,
      isRealListing: !!row.l_is_real_listing,
      trueMonthlyCost: row.l_true_monthly_cost,
    },
  }));

  return { objs, count: countRow.c };
});

// ---------------------------------------------------------------------------
// LwSchedule — fetch (by student, with nested meetings + building the
// Plan My Commute page needs) + importIcs.
// ---------------------------------------------------------------------------
register('LwSchedule', 'fetch', (_this, args) => {
  const spec = args[0] || {};
  const eq = spec.filter ? spec.filter.match(/^\s*student\s*==\s*"([^"]*)"\s*$/) : null;
  const studentId = eq ? eq[1] : null;
  const limit = spec.limit && spec.limit > 0 ? spec.limit : 10;

  const where = studentId ? 'WHERE student_id = ?' : '';
  const params = studentId ? [studentId] : [];
  const schedules = db.prepare(`SELECT * FROM lw_schedule ${where} ORDER BY term_start DESC LIMIT ?`).all(...params, limit) as Record<string, unknown>[];
  const countRow = db.prepare(`SELECT COUNT(*) as c FROM lw_schedule ${where}`).get(...params) as { c: number };

  const objs = schedules.map((s) => {
    const meetings = db
      .prepare(
        `SELECT m.id as id, m.course_label as course_label, m.days_of_week as days_of_week, m.start_time as start_time, m.end_time as end_time, m.room as room,
                b.id as b_id, b.building_code as b_building_code, b.building_name as b_building_name, b.campus as b_campus
         FROM lw_class_meeting m LEFT JOIN lw_campus_building b ON m.building_id = b.id WHERE m.schedule_id = ?`
      )
      .all(s.id) as Record<string, unknown>[];

    return {
      id: s.id,
      student: { id: s.student_id },
      termName: s.term_name,
      termStart: s.term_start,
      termEnd: s.term_end,
      timezone: s.timezone,
      provenance: s.provenance,
      meetings: meetings.map((m) => ({
        id: m.id,
        courseLabel: m.course_label,
        daysOfWeek: m.days_of_week,
        startTime: m.start_time,
        endTime: m.end_time,
        room: m.room,
        building: m.b_id ? { id: m.b_id, buildingCode: m.b_building_code, buildingName: m.b_building_name, campus: m.b_campus } : null,
      })),
    };
  });

  return { objs, count: countRow.c };
});
register('LwSchedule', 'importIcs', (_this, args) => ics.importIcs(args[0], args[1], args[2]));

// ---------------------------------------------------------------------------
// LwCommuteProfile — exportIcs (member action; thisArg carries id/schedule/tripPlansJson).
// ---------------------------------------------------------------------------
register('LwCommuteProfile', 'exportIcs', (thisArg) => ics.exportIcs(thisArg.id, thisArg.schedule?.id, thisArg.tripPlansJson));

// ---------------------------------------------------------------------------
// CommuteCalculator
// ---------------------------------------------------------------------------
register('CommuteCalculator', 'computeForStudentAndListing', (_this, args) =>
  commuteCalculator.computeForStudentAndListing(args[0], args[1], args[2], args[3])
);

// ---------------------------------------------------------------------------
// HousingMatchEngine
// ---------------------------------------------------------------------------
register('HousingMatchEngine', 'parseNlQuery', (_this, args) => housingMatchEngine.parseNlQuery(args[0], args[1]));
register('HousingMatchEngine', 'runMatch', (_this, args) => housingMatchEngine.runMatch(args[0], args[1], args[2], args[3]));

// ---------------------------------------------------------------------------
// LeaseDocumentProcessor
// ---------------------------------------------------------------------------
register('LeaseDocumentProcessor', 'processUpload', (_this, args) => documentProcessor.processUpload(args[0], args[1], args[2], args[3], args[4]));
register('LeaseDocumentProcessor', 'processPlainText', (_this, args) => documentProcessor.processPlainText(args[0], args[1], args[2], args[3]));

// ---------------------------------------------------------------------------
// LeaseChat
// ---------------------------------------------------------------------------
register('LeaseChat', 'ask', (_this, args) => leaseChat.ask(args[0], args[1]));

// ---------------------------------------------------------------------------
// RouterAgent
// ---------------------------------------------------------------------------
register('RouterAgent', 'ask', (_this, args) => routerAgent.ask(args[0], args[1]));
register('RouterAgent', 'submitFeedback', (_this, args) => routerAgent.submitFeedback(args[0], args[1]));

// ---------------------------------------------------------------------------
// LeaseEvalRunner / LeaseEvalRun history
// ---------------------------------------------------------------------------
register('LeaseEvalRunner', 'runLeaseEvalCases', () => evalRunner.runLeaseEvalCases());
register('LeaseEvalRun', 'fetch', (_this, args) =>
  genericFetch('lease_eval_run', args[0] || {}, {}, { boolFields: ['passedGate'] })
);

// ---------------------------------------------------------------------------
// LwAgentRun — usageSummary (admin dashboard).
// ---------------------------------------------------------------------------
register('LwAgentRun', 'usageSummary', (_this, args) => agentRun.usageSummary(args[0] ?? null));

// ---------------------------------------------------------------------------
// GoogleRoutesConfig — local key/value store standing in for C3's secret config.
// ---------------------------------------------------------------------------
register('GoogleRoutesConfig', 'isConfigured', () => routePlanner.isGoogleRoutesConfigured());
register('GoogleRoutesConfig', 'setApiKey', (_this, args) => routePlanner.setGoogleRoutesApiKey(args[0]));
register('GoogleRoutesConfig', 'clearApiKey', () => routePlanner.clearGoogleRoutesApiKey());

// ---------------------------------------------------------------------------
// LeaseWiseLlmConfig / LeaseWiseLlmClient — repurposed for this standalone
// build: there is no "platform default" client to fall back to, so
// `setCredentials` configures the ONE Anthropic API key this app uses
// (args[0] = apiKey, args[1] = optional model id), stored locally, never
// sent anywhere but Anthropic. See web/src/pages/Admin/AdminPage.tsx for the
// matching UI change (AWS fields -> a single API key field).
// ---------------------------------------------------------------------------
register('LeaseWiseLlmConfig', 'isConfigured', () => llm.isLlmConfigured());
register('LeaseWiseLlmClient', 'setCredentials', (_this, args) => llm.setCredentials(args[0], args[1]));
register('LeaseWiseLlmClient', 'clearCredentials', () => llm.clearCredentials());

// ---------------------------------------------------------------------------
// GeocodingService
// ---------------------------------------------------------------------------
register('GeocodingService', 'backfillBuildings', () => geocoding.backfillBuildings());

// ---------------------------------------------------------------------------
// DemoResetService
// ---------------------------------------------------------------------------
register('DemoResetService', 'resetJudgeDemo', () => demoResetService.resetJudgeDemo());

// ---------------------------------------------------------------------------
// LwSavedListing — a thin student<->listing bookmark join (ported from
// LwSavedListing.c3typ, which has no custom logic — the C3 version also
// just used the standard fetch/create/remove CRUD actions every entity has).
// ---------------------------------------------------------------------------
register('LwSavedListing', 'fetch', (_this, args) =>
  genericFetch('lw_saved_listing', args[0] || {}, { student: 'student_id', listing: 'listing_id' }, { refFields: ['student', 'listing'] })
);
register('LwSavedListing', 'create', (thisArg) => {
  const id = genId('saved');
  db.prepare('INSERT INTO lw_saved_listing (id, student_id, listing_id, saved_at) VALUES (?, ?, ?, ?)').run(
    id,
    thisArg.student?.id,
    thisArg.listing?.id,
    thisArg.savedAt || nowIso()
  );
  const row = db.prepare('SELECT * FROM lw_saved_listing WHERE id = ?').get(id) as Record<string, unknown>;
  return mapRow(row, { refFields: ['student', 'listing'] });
});
register('LwSavedListing', 'remove', (thisArg) => {
  db.prepare('DELETE FROM lw_saved_listing WHERE id = ?').run(thisArg.id);
  return true;
});

export const apiRouter = Router();

apiRouter.post('/:typeName/:actionName', async (req, res) => {
  const { typeName, actionName } = req.params;
  const handler = dispatch[typeName]?.[actionName];
  if (!handler) {
    res.status(404).json({ message: `No handler registered for ${typeName}.${actionName}` });
    return;
  }

  const { thisArg, args, kwargs } = req.body || {};
  try {
    const result = await handler(thisArg, args || [], kwargs || {});
    res.json(result);
  } catch (e) {
    console.error(`${typeName}.${actionName} failed:`, (e as Error).message);
    res.status(500).json({ message: (e as Error).message || 'Internal error' });
  }
});

// Re-exported for the seed/smoke-test scripts.
export { mapRow, mapRows };
