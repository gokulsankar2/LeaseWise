// Ported 1:1 from pkg2d5160e6/src/DemoResetService.js
import { db } from '../db.js';
import { deleteMyDocument } from './documentProcessor.js';
import { runSeed } from '../seed.js';

const JUDGE_DEMO_STUDENT_ID = 'seed_student_judge_demo';
const CANONICAL_LEASE_FILENAME_PREFIX = 'ParkPlaza_34';

export interface ResetResult {
  deletedMatchRequests: number;
  deletedCommuteProfiles: number;
  deletedLeaseDocuments: number;
  preservedLeaseDocuments: number;
  reseeded: boolean;
}

export function resetJudgeDemo(): ResetResult {
  const studentId = JUDGE_DEMO_STUDENT_ID;

  const matchRequestIds = (db.prepare('SELECT id FROM lw_match_request WHERE student_id = ? LIMIT 500').all(studentId) as { id: string }[]).map(
    (r) => r.id
  );
  const deletedMatchRequests = matchRequestIds.length;
  if (matchRequestIds.length > 0) {
    const placeholders = matchRequestIds.map(() => '?').join(',');
    db.prepare(`DELETE FROM lw_match_result WHERE match_request_id IN (${placeholders})`).run(...matchRequestIds);
    db.prepare(`DELETE FROM lw_match_request WHERE id IN (${placeholders})`).run(...matchRequestIds);
  }

  const commuteProfileIds = (db.prepare('SELECT id FROM lw_commute_profile WHERE student_id = ? LIMIT 500').all(studentId) as { id: string }[]).map(
    (p) => p.id
  );
  const deletedCommuteProfiles = commuteProfileIds.length;
  if (commuteProfileIds.length > 0) {
    const placeholders = commuteProfileIds.map(() => '?').join(',');
    db.prepare(`DELETE FROM lw_commute_profile WHERE id IN (${placeholders})`).run(...commuteProfileIds);
  }

  const allDocs = db.prepare('SELECT id, original_filename FROM lease_document WHERE student_id = ? LIMIT 200').all(studentId) as {
    id: string;
    original_filename: string;
  }[];
  const toDelete = allDocs.filter((d) => (d.original_filename || '').indexOf(CANONICAL_LEASE_FILENAME_PREFIX) !== 0);
  const preservedCount = allDocs.length - toDelete.length;
  for (const d of toDelete) {
    try {
      deleteMyDocument(d.id);
    } catch (e) {
      console.warn(`Failed to delete lease document ${d.id} during demo reset: ${(e as Error).message}`);
    }
  }

  // Restores the student profile, schedule, class meetings, and the 3
  // seeded saved listings to their shipped values, in case the demo
  // account was edited. force=true -> INSERT OR REPLACE (see seed.ts).
  runSeed(true);

  return {
    deletedMatchRequests,
    deletedCommuteProfiles,
    deletedLeaseDocuments: toDelete.length,
    preservedLeaseDocuments: preservedCount,
    reseeded: true,
  };
}
