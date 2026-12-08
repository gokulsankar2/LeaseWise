import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { db } from './db.js';
import { toSnake } from './dbutil.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.resolve(__dirname, '../data');

// Folder name (matches the original C3 `data/<TypeName>/` layout) -> SQL table.
const FOLDER_TO_TABLE: Record<string, string> = {
  LwStudent: 'lw_student',
  LwSchedule: 'lw_schedule',
  LwClassMeeting: 'lw_class_meeting',
  LwCampusBuilding: 'lw_campus_building',
  LwListing: 'lw_listing',
  LwMarketRentBenchmark: 'lw_market_rent_benchmark',
  LeaseRule: 'lease_rule',
  ZoneTravelFallback: 'zone_travel_fallback',
  LwSavedListing: 'lw_saved_listing',
};

/** Flattens one seed JSON record into snake_case columns ready for an INSERT. */
function flattenRecord(record: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(record)) {
    if (value && typeof value === 'object' && !Array.isArray(value) && 'id' in (value as Record<string, unknown>)) {
      // C3 reference shorthand: { "student": { "id": "..." } } -> student_id column.
      out[`${toSnake(key)}_id`] = (value as { id: unknown }).id;
    } else if (typeof value === 'boolean') {
      out[toSnake(key)] = value ? 1 : 0;
    } else {
      out[toSnake(key)] = value;
    }
  }
  return out;
}

function seedTable(table: string, records: Record<string, unknown>[], force: boolean): number {
  if (records.length === 0) return 0;
  let affected = 0;
  for (const record of records) {
    const flat = flattenRecord(record);
    const columns = Object.keys(flat);
    const placeholders = columns.map(() => '?').join(', ');
    // `force` (used by DemoResetService) overwrites existing rows back to
    // their shipped values, matching the original C3 app's
    // `C3.pkg().upsertAllSeed()` call during a demo reset. Normal boot-time
    // seeding uses INSERT OR IGNORE so it never clobbers real usage data.
    const verb = force ? 'INSERT OR REPLACE' : 'INSERT OR IGNORE';
    const sql = `${verb} INTO ${table} (${columns.join(', ')}) VALUES (${placeholders})`;
    const result = db.prepare(sql).run(...columns.map((c) => flat[c] as never));
    affected += result.changes;
  }
  return affected;
}

export function runSeed(force = false): void {
  if (!fs.existsSync(DATA_DIR)) {
    console.log(`No data directory at ${DATA_DIR}; skipping seed.`);
    return;
  }

  for (const folder of fs.readdirSync(DATA_DIR)) {
    const table = FOLDER_TO_TABLE[folder];
    if (!table) continue;
    const folderPath = path.join(DATA_DIR, folder);
    if (!fs.statSync(folderPath).isDirectory()) continue;

    for (const file of fs.readdirSync(folderPath)) {
      if (!file.endsWith('.json')) continue;
      const raw = fs.readFileSync(path.join(folderPath, file), 'utf-8');
      const records: Record<string, unknown>[] = JSON.parse(raw);
      const count = seedTable(table, records, force);
      console.log(`Seeded ${count}/${records.length} row(s) from ${folder}/${file} into ${table}`);
    }
  }
}

// Allow `npm run seed` (tsx src/seed.ts) as a standalone command too.
if (process.argv[1] && process.argv[1].endsWith('seed.ts')) {
  runSeed();
}
