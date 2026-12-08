// Ported 1:1 from pkg2d5160e6/src/CommuteCalculator.js
import { db } from '../db.js';
import * as routePlanner from './routePlanner.js';

const DAY_CODES = ['MO', 'TU', 'WE', 'TH', 'FR', 'SA', 'SU'];
const WALK_THRESHOLD_M = 1200;

interface Building {
  id: string;
  lat: number | null;
  lng: number | null;
  campus: string | null;
}

interface Meeting {
  id: string;
  courseLabel: string;
  startTime: string;
  endTime: string;
  building: Building | null;
}

function hhmmToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':');
  return parseInt(h, 10) * 60 + parseInt(m, 10);
}

function minutesToHHMM(totalMinutes: number): string {
  let m = Math.round(totalMinutes);
  const sign = m < 0 ? '-' : '';
  m = Math.abs(m);
  const hh = Math.floor(m / 60) % 24;
  const mm = m % 60;
  return sign + (hh < 10 ? `0${hh}` : `${hh}`) + ':' + (mm < 10 ? `0${mm}` : `${mm}`);
}

function formatHoursMinutes(totalMinutes: number): string {
  const m = Math.max(0, Math.round(totalMinutes));
  const h = Math.floor(m / 60);
  const mm = m % 60;
  return h > 0 ? `${h}h${mm > 0 ? `${mm}m` : ''}` : `${mm}m`;
}

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

function pickMode(lat1: number, lng1: number, lat2: number, lng2: number): string {
  const distanceM = routePlanner.haversineMeters(lat1, lng1, lat2, lng2);
  return distanceM <= WALK_THRESHOLD_M ? 'walk' : 'transit';
}

function explodeMeetingsByDay(meetings: { daysOfWeek: string; meeting: Meeting }[]): Record<string, Meeting[]> {
  const byDay: Record<string, Meeting[]> = { MO: [], TU: [], WE: [], TH: [], FR: [], SA: [], SU: [] };
  for (const m of meetings) {
    const days = m.daysOfWeek.split(',').map((d) => d.trim());
    for (const day of days) {
      if (byDay[day]) byDay[day].push(m.meeting);
    }
  }
  for (const day of Object.keys(byDay)) {
    byDay[day].sort((a, b) => hhmmToMinutes(a.startTime) - hhmmToMinutes(b.startTime));
  }
  return byDay;
}

async function routeHomeToBuilding(listing: { lat: number; lng: number; zoneId: string | null }, building: Building) {
  return routePlanner.plan(listing.lat, listing.lng, building.lat!, building.lng!, pickMode(listing.lat, listing.lng, building.lat!, building.lng!), listing.zoneId, building.campus);
}
async function routeBuildingToHome(building: Building, listing: { lat: number; lng: number; zoneId: string | null }) {
  return routePlanner.plan(building.lat!, building.lng!, listing.lat, listing.lng, pickMode(listing.lat, listing.lng, building.lat!, building.lng!), listing.zoneId, building.campus);
}
async function routeBuildingToBuilding(fromBuilding: Building, toBuilding: Building) {
  return routePlanner.plan(fromBuilding.lat!, fromBuilding.lng!, toBuilding.lat!, toBuilding.lng!, pickMode(fromBuilding.lat!, fromBuilding.lng!, toBuilding.lat!, toBuilding.lng!), null, null);
}

export async function computeForStudentAndListing(studentId: string, listingId: string, arrivalBufferMinutes?: number, minUsefulMinutes?: number) {
  const buffer = arrivalBufferMinutes != null ? arrivalBufferMinutes : 5;
  const minHome = minUsefulMinutes != null ? minUsefulMinutes : 30;

  const listing = db.prepare('SELECT id, lat, lng, zone_id, title FROM lw_listing WHERE id = ?').get(listingId) as
    | { id: string; lat: number | null; lng: number | null; zone_id: string | null; title: string }
    | undefined;
  if (!listing || listing.lat == null || listing.lng == null) {
    throw new Error(`Listing ${listingId} has no coordinates; geocode it first.`);
  }

  const schedule = db
    .prepare('SELECT id, term_start, term_end FROM lw_schedule WHERE student_id = ? ORDER BY term_start DESC LIMIT 1')
    .get(studentId) as { id: string; term_start: string; term_end: string } | undefined;
  if (!schedule) {
    throw new Error(`Student ${studentId} has no schedule.`);
  }

  const meetingRows = db
    .prepare(
      `SELECT m.id as id, m.course_label as course_label, m.days_of_week as days_of_week, m.start_time as start_time, m.end_time as end_time,
              b.id as b_id, b.lat as b_lat, b.lng as b_lng, b.campus as b_campus
       FROM lw_class_meeting m LEFT JOIN lw_campus_building b ON m.building_id = b.id
       WHERE m.schedule_id = ?`
    )
    .all(schedule.id) as {
    id: string;
    course_label: string;
    days_of_week: string;
    start_time: string;
    end_time: string;
    b_id: string | null;
    b_lat: number | null;
    b_lng: number | null;
    b_campus: string | null;
  }[];

  const meetings = meetingRows.map((r) => ({
    daysOfWeek: r.days_of_week,
    meeting: {
      id: r.id,
      courseLabel: r.course_label,
      startTime: r.start_time,
      endTime: r.end_time,
      building: r.b_id ? { id: r.b_id, lat: r.b_lat, lng: r.b_lng, campus: r.b_campus } : null,
    },
  }));

  const dayMeetings = explodeMeetingsByDay(meetings);

  const tripPlans: Record<string, unknown>[] = [];
  const gapAnalyses: Record<string, unknown>[] = [];
  const tightTransfers: Record<string, unknown>[] = [];
  const tiersSeen: Record<string, boolean> = {};
  let weeklyMinutes = 0;

  const homeListing = { lat: listing.lat, lng: listing.lng, zoneId: listing.zone_id };

  for (const day of DAY_CODES.slice(0, 5)) {
    const meetingsToday = dayMeetings[day];
    if (!meetingsToday || meetingsToday.length === 0) continue;

    const first = meetingsToday[0];
    if (first.building && first.building.lat != null) {
      const toFirst = await routeHomeToBuilding(homeListing, first.building);
      tiersSeen[toFirst.tier] = true;
      weeklyMinutes += toFirst.durationMinutes;
      tripPlans.push({
        kind: 'to_class',
        day,
        meetingId: first.id,
        courseLabel: first.courseLabel,
        classStartTime: first.startTime,
        leaveByTime: minutesToHHMM(hhmmToMinutes(first.startTime) - toFirst.durationMinutes - buffer),
        durationMinutes: round1(toFirst.durationMinutes),
        routeDescription: toFirst.routeDescription,
        dataTier: toFirst.tier,
        backupDurationMinutes: toFirst.backupDurationMinutes != null ? round1(toFirst.backupDurationMinutes) : null,
        backupRouteDescription: toFirst.backupRouteDescription || null,
      });
    }

    for (let i = 0; i < meetingsToday.length - 1; i++) {
      const prev = meetingsToday[i];
      const next = meetingsToday[i + 1];
      const gapMinutes = hhmmToMinutes(next.startTime) - hhmmToMinutes(prev.endTime);
      if (gapMinutes <= 0 || !prev.building || !next.building) continue;

      const tripHome = await routeBuildingToHome(prev.building, homeListing);
      const tripBack = await routeHomeToBuilding(homeListing, next.building);
      const timeAtHome = gapMinutes - tripHome.durationMinutes - tripBack.durationMinutes;
      const goHome = timeAtHome >= minHome;
      tiersSeen[tripHome.tier] = true;
      tiersSeen[tripBack.tier] = true;

      if (goHome) weeklyMinutes += tripHome.durationMinutes + tripBack.durationMinutes;

      gapAnalyses.push({
        day,
        gapStart: prev.endTime,
        gapEnd: next.startTime,
        gapMinutes,
        timeAtHomeMinutes: round1(timeAtHome),
        decision: goHome,
        explanation: goHome
          ? `\u2705 about ${formatHoursMinutes(timeAtHome)} at home`
          : `\u274C only ${Math.max(0, Math.round(timeAtHome))} min available, stay on campus`,
        dataTier: tripHome.tier === 'live' && tripBack.tier === 'live' ? 'live' : 'fallback',
      });

      if (prev.building.id !== next.building.id) {
        const direct = await routeBuildingToBuilding(prev.building, next.building);
        tiersSeen[direct.tier] = true;
        if (gapMinutes < direct.durationMinutes) {
          const missRate = Math.min(100, Math.round(((direct.durationMinutes - gapMinutes) / direct.durationMinutes) * 100));
          tightTransfers.push({
            day,
            fromMeetingId: prev.id,
            fromCourse: prev.courseLabel,
            toMeetingId: next.id,
            toCourse: next.courseLabel,
            availableMinutes: gapMinutes,
            estimatedTransitMinutes: round1(direct.durationMinutes),
            missRatePct: missRate,
            dataTier: direct.tier,
          });
        }
      }
    }

    const last = meetingsToday[meetingsToday.length - 1];
    if (last.building && last.building.lat != null) {
      const toHome = await routeBuildingToHome(last.building, homeListing);
      tiersSeen[toHome.tier] = true;
      weeklyMinutes += toHome.durationMinutes;
      tripPlans.push({
        kind: 'to_home',
        day,
        meetingId: last.id,
        courseLabel: last.courseLabel,
        classEndTime: last.endTime,
        durationMinutes: round1(toHome.durationMinutes),
        routeDescription: toHome.routeDescription,
        dataTier: toHome.tier,
      });
    }
  }

  const termWeeks = Math.max(1, Math.round((Date.parse(schedule.term_end) - Date.parse(schedule.term_start)) / 86400000 / 7));
  const overallTier = tiersSeen.fallback ? 'fallback' : 'live';

  const id = `commute_${studentId}_${listingId}`;
  const computedAt = new Date().toISOString();
  db.prepare(
    `INSERT INTO lw_commute_profile (id, student_id, listing_id, schedule_id, home_lat, home_lng, weekly_commute_minutes, semester_commute_hours, trip_plans_json, gap_analysis_json, tight_transfers_json, data_tier, computed_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET home_lat=excluded.home_lat, home_lng=excluded.home_lng, weekly_commute_minutes=excluded.weekly_commute_minutes,
       semester_commute_hours=excluded.semester_commute_hours, trip_plans_json=excluded.trip_plans_json, gap_analysis_json=excluded.gap_analysis_json,
       tight_transfers_json=excluded.tight_transfers_json, data_tier=excluded.data_tier, computed_at=excluded.computed_at`
  ).run(
    id,
    studentId,
    listingId,
    schedule.id,
    listing.lat,
    listing.lng,
    round1(weeklyMinutes),
    round1((weeklyMinutes * termWeeks) / 60),
    JSON.stringify(tripPlans),
    JSON.stringify(gapAnalyses),
    JSON.stringify(tightTransfers),
    overallTier,
    computedAt
  );

  const row = db.prepare('SELECT * FROM lw_commute_profile WHERE id = ?').get(id) as Record<string, unknown>;
  return {
    id: row.id,
    student: { id: row.student_id },
    listing: { id: row.listing_id },
    schedule: { id: row.schedule_id },
    weeklyCommuteMinutes: row.weekly_commute_minutes,
    semesterCommuteHours: row.semester_commute_hours,
    tripPlansJson: row.trip_plans_json,
    gapAnalysisJson: row.gap_analysis_json,
    tightTransfersJson: row.tight_transfers_json,
    dataTier: row.data_tier,
    computedAt: row.computed_at,
  };
}
