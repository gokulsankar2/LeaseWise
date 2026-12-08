import { db } from './db.js';
import { genId, nowIso } from './dbutil.js';

/**
 * UsageGuard — ported 1:1 from `pkg2d5160e6/src/UsageGuard.c3typ`/`.js`.
 * Same constants, same rolling-24h-window quota check, same throw messages
 * (prefixed `QUOTA_ERROR_PREFIX` so routerAgent.ts can detect and pass a
 * nested specialist's quota rejection through verbatim, exactly like the
 * original `RouterAgent.js`).
 */
export const QUOTA_WINDOW_HOURS = 24;
export const MAX_LEASE_CHAT_PER_DAY = 40;
export const MAX_HOUSING_SEARCHES_PER_DAY = 30;
export const MAX_ROUTER_MESSAGES_PER_DAY = 40;
export const MAX_LEASE_UPLOADS_PER_DAY = 5;
export const MAX_QUESTION_CHARS = 600;
export const MAX_NL_QUERY_CHARS = 300;
export const MAX_UPLOAD_BYTES = 15_000_000;
export const MAX_PAGES_PER_DOCUMENT = 40;
export const MAX_CLAUSES_CLASSIFIED_PER_DOCUMENT = 60;
export const QUOTA_ERROR_PREFIX = 'Daily limit reached: ';

export function assertUnderDailyLimit(studentId: string | null | undefined, agentType: string, limitPerDay: number): void {
  if (!studentId) return; // system/anonymous calls have nothing to meter against.

  const cutoff = new Date(Date.now() - QUOTA_WINDOW_HOURS * 3600 * 1000).toISOString();
  const row = db
    .prepare('SELECT COUNT(*) as c FROM lw_agent_run WHERE student_id = ? AND agent_type = ? AND started_at >= ?')
    .get(studentId, agentType, cutoff) as { c: number };

  if (row.c >= limitPerDay) {
    db.prepare(
      `INSERT INTO lw_agent_run (id, student_id, agent_type, latency_ms, token_count, started_at, completed_at, success, error_message)
       VALUES (?, ?, ?, 0, 0, ?, ?, 0, 'quota_exceeded')`
    ).run(genId('run'), studentId, agentType, nowIso(), nowIso());

    throw new Error(
      `${QUOTA_ERROR_PREFIX}you've used this feature ${row.c} time(s) in the last ${QUOTA_WINDOW_HOURS} hours (limit ${limitPerDay}). Please try again later.`
    );
  }
}

export function assertTextLength(text: string | null | undefined, maxChars: number, fieldLabel: string): void {
  const len = text ? text.length : 0;
  if (len > maxChars) {
    throw new Error(`Your ${fieldLabel} is too long (${len} characters; limit ${maxChars}). Please shorten it and try again.`);
  }
}

export function assertUploadSize(base64Content: string | null | undefined): void {
  const approxDecodedBytes = Math.floor((base64Content ? base64Content.length : 0) * 0.75);
  if (approxDecodedBytes > MAX_UPLOAD_BYTES) {
    throw new Error(
      `This file is too large (~${Math.round(approxDecodedBytes / 1_000_000)} MB; limit ${Math.round(MAX_UPLOAD_BYTES / 1_000_000)} MB). Please upload a smaller document.`
    );
  }
}
