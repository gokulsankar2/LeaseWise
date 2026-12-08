// Ported 1:1 from pkg2d5160e6/src/LwSchedule.js (importIcs) and
// pkg2d5160e6/src/LwCommuteProfile.js (exportIcs).
import { db } from '../db.js';
import { genId } from '../dbutil.js';

const DAY_CODE_BY_JS_DAY = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];

function extractLine(block: string, key: string): string | null {
  const m = block.match(new RegExp(`${key}:(.+)`));
  return m ? m[1].trim() : null;
}
function extractFullLine(block: string, key: string): string | null {
  const m = block.match(new RegExp(`${key}[^\\n\\r]*`));
  return m ? m[0].trim() : null;
}
function parseIcsDateTime(line: string) {
  const valueMatch = line.match(/:(\d{8}T\d{6})/);
  if (!valueMatch) throw new Error(`Could not parse date/time from: ${line}`);
  const raw = valueMatch[1];
  const year = parseInt(raw.substring(0, 4), 10);
  const month = parseInt(raw.substring(4, 6), 10);
  const day = parseInt(raw.substring(6, 8), 10);
  const hour = parseInt(raw.substring(9, 11), 10);
  const minute = parseInt(raw.substring(11, 13), 10);
  const jsDate = new Date(year, month - 1, day);
  return { year, month, day, hour, minute, weekdayCode: DAY_CODE_BY_JS_DAY[jsDate.getDay()] };
}
function pad2(n: number): string {
  return n < 10 ? `0${n}` : `${n}`;
}
function numToIsoDate(num: number): string {
  const s = `${num}`;
  return `${s.substring(0, 4)}-${s.substring(4, 6)}-${s.substring(6, 8)}T00:00:00Z`;
}

export function importIcs(studentId: string, icsText: string, termNameOverride?: string | null) {
  const veventBlocks = icsText
    .split('BEGIN:VEVENT')
    .slice(1)
    .map((block) => block.split('END:VEVENT')[0]);

  const timezoneMatch = icsText.match(/X-WR-TIMEZONE:(.+)/);
  const timezone = timezoneMatch ? timezoneMatch[1].trim() : 'America/Detroit';

  interface ParsedEvent {
    courseLabel: string;
    rawLocation: string | null;
    daysOfWeek: string;
    startTime: string;
    endTime: string;
  }
  const parsedEvents: ParsedEvent[] = [];
  let minDate: number | null = null;
  let maxDate: number | null = null;

  for (const block of veventBlocks) {
    const summary = extractLine(block, 'SUMMARY');
    const location = extractLine(block, 'LOCATION');
    const dtstartLine = extractFullLine(block, 'DTSTART');
    const dtendLine = extractFullLine(block, 'DTEND');
    const rruleLine = extractFullLine(block, 'RRULE');

    if (!summary || !dtstartLine || !dtendLine) continue;

    const dtstart = parseIcsDateTime(dtstartLine);
    const dtend = parseIcsDateTime(dtendLine);

    let daysOfWeek: string;
    let untilDate: string | null = null;
    if (rruleLine) {
      const bydayMatch = rruleLine.match(/BYDAY=([A-Z,]+)/);
      daysOfWeek = bydayMatch ? bydayMatch[1] : dtstart.weekdayCode;
      const untilMatch = rruleLine.match(/UNTIL=(\d{8})/);
      if (untilMatch) untilDate = untilMatch[1];
    } else {
      daysOfWeek = dtstart.weekdayCode;
    }

    const startDateNum = dtstart.year * 10000 + dtstart.month * 100 + dtstart.day;
    if (minDate === null || startDateNum < minDate) minDate = startDateNum;
    const endBound = untilDate ? parseInt(untilDate, 10) : startDateNum;
    if (maxDate === null || endBound > maxDate) maxDate = endBound;

    parsedEvents.push({
      courseLabel: summary,
      rawLocation: location,
      daysOfWeek,
      startTime: `${pad2(dtstart.hour)}:${pad2(dtstart.minute)}`,
      endTime: `${pad2(dtend.hour)}:${pad2(dtend.minute)}`,
    });
  }

  if (parsedEvents.length === 0) {
    throw new Error('No VEVENT entries with DTSTART/DTEND found in the .ics file.');
  }

  const termStartIso = numToIsoDate(minDate!);
  const termEndIso = numToIsoDate(maxDate!);

  const buildings = db.prepare('SELECT id, building_code FROM lw_campus_building LIMIT 50').all() as { id: string; building_code: string }[];
  const buildingByCode = new Map(buildings.map((b) => [b.building_code, b.id]));

  const scheduleId = genId('sched');
  db.prepare(
    `INSERT INTO lw_schedule (id, student_id, term_name, term_start, term_end, timezone, ingest_source, provenance)
     VALUES (?, ?, ?, ?, ?, ?, 'ics_upload', 'user_upload')`
  ).run(scheduleId, studentId, termNameOverride || `Imported schedule (${termStartIso.substring(0, 10)})`, termStartIso, termEndIso, timezone);

  const insertMeeting = db.prepare(
    `INSERT INTO lw_class_meeting (id, schedule_id, course_label, days_of_week, start_time, end_time, building_id, raw_location) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  );
  for (const ev of parsedEvents) {
    const codeMatch = ev.rawLocation ? ev.rawLocation.match(/\(([A-Z0-9]+)\)\s*$/) : null;
    const buildingId = codeMatch ? buildingByCode.get(codeMatch[1]) || null : null;
    insertMeeting.run(genId('meeting'), scheduleId, ev.courseLabel, ev.daysOfWeek, ev.startTime, ev.endTime, buildingId, ev.rawLocation);
  }

  const row = db.prepare('SELECT id, term_name, term_start, term_end, timezone, provenance FROM lw_schedule WHERE id = ?').get(scheduleId) as Record<
    string,
    unknown
  >;
  return {
    id: row.id,
    termName: row.term_name,
    termStart: row.term_start,
    termEnd: row.term_end,
    timezone: row.timezone,
    provenance: row.provenance,
  };
}

const ISO_DAY_TO_CODE = ['MO', 'TU', 'WE', 'TH', 'FR', 'SA', 'SU'];

function firstOccurrenceOnOrAfter(startDateTime: Date, dayCode: string): Date {
  const targetIndex = ISO_DAY_TO_CODE.indexOf(dayCode); // 0 = Monday
  let current = new Date(startDateTime);
  for (let i = 0; i < 7; i++) {
    const jsDay = current.getDay(); // 0 = Sunday
    const isoIndex = jsDay === 0 ? 6 : jsDay - 1;
    if (isoIndex === targetIndex) return current;
    current = new Date(current.getTime() + 86400000);
  }
  return startDateTime;
}

function formatIcsDate(d: Date): string {
  const yyyy = d.getFullYear();
  const mm = pad2(d.getMonth() + 1);
  const dd = pad2(d.getDate());
  return `${yyyy}${mm}${dd}`;
}
function formatIcsDateTime(d: Date): string {
  return `${formatIcsDate(d)}T${pad2(d.getHours())}${pad2(d.getMinutes())}${pad2(d.getSeconds())}`;
}

interface TripPlan {
  kind: string;
  day: string;
  meetingId: string;
  courseLabel: string;
  leaveByTime?: string;
  durationMinutes: number;
  routeDescription?: string;
  dataTier: string;
}

export function exportIcs(profileId: string, scheduleId: string, tripPlansJson: string): string {
  const schedule = db.prepare('SELECT term_start, term_end FROM lw_schedule WHERE id = ?').get(scheduleId) as
    | { term_start: string; term_end: string }
    | undefined;
  if (!schedule) throw new Error(`Schedule ${scheduleId} not found.`);

  const tripPlans: TripPlan[] = JSON.parse(tripPlansJson || '[]');
  const toClass = tripPlans.filter((t) => t.kind === 'to_class');

  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//LeaseWise//Commute Export//EN', 'CALSCALE:GREGORIAN'];
  const termEnd = new Date(schedule.term_end);
  const until = `${formatIcsDate(termEnd)}T235959Z`;
  const termStart = new Date(schedule.term_start);

  toClass.forEach((trip, idx) => {
    const firstDate = firstOccurrenceOnOrAfter(termStart, trip.day);
    const [hourStr, minuteStr] = (trip.leaveByTime || '00:00').split(':');
    const startDateTime = new Date(firstDate);
    startDateTime.setHours(parseInt(hourStr, 10), parseInt(minuteStr, 10), 0, 0);
    const endDateTime = new Date(startDateTime.getTime() + 5 * 60000);

    lines.push('BEGIN:VEVENT');
    lines.push(`UID:leavenow-${idx}-${trip.meetingId}@leasewise`);
    lines.push(`SUMMARY:Leave now for ${trip.courseLabel}`);
    lines.push(`DTSTART;TZID=America/Detroit:${formatIcsDateTime(startDateTime)}`);
    lines.push(`DTEND;TZID=America/Detroit:${formatIcsDateTime(endDateTime)}`);
    lines.push(`RRULE:FREQ=WEEKLY;BYDAY=${trip.day};UNTIL=${until}`);
    lines.push(`DESCRIPTION:Estimated travel time ${trip.durationMinutes} min (${trip.dataTier} tier). Route: ${trip.routeDescription || ''}`);
    lines.push('END:VEVENT');
  });

  lines.push('END:VCALENDAR');
  void profileId;
  return lines.join('\r\n');
}
