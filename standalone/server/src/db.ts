import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DB_PATH = process.env.DB_PATH || path.resolve(__dirname, '../leasewise.db');

const dataDir = path.dirname(DB_PATH);
if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });

// Uses Node's own built-in `node:sqlite` (stable since Node 22/24) rather
// than a native npm module (e.g. better-sqlite3) on purpose: this app is a
// "in case I lose access to C3 AI Code" fallback, so it must run with
// nothing more than `npm install` on a plain machine — no C/C++ build
// toolchain, no prebuilt-binary download required.
const rawDb = new DatabaseSync(DB_PATH);
rawDb.exec('PRAGMA journal_mode = WAL');
rawDb.exec('PRAGMA foreign_keys = ON');

/**
 * `node:sqlite`'s TS types are intentionally strict (`SQLInputValue` /
 * `SQLOutputValue` unions) to keep the stdlib type-safe. Every module in
 * this app already treats query params/results loosely (same style as the
 * original C3 `.js` files it was ported from — plain JS objects, no ORM),
 * so `db` is exposed with relaxed signatures here once, rather than casting
 * at every one of the ~80 `db.prepare(...).get/all/run(...)` call sites.
 */
export interface LooseStatement {
  get(...params: unknown[]): Record<string, unknown> | undefined;
  all(...params: unknown[]): Record<string, unknown>[];
  run(...params: unknown[]): { changes: number; lastInsertRowid: number | bigint };
}
export interface LooseDb {
  exec(sql: string): void;
  prepare(sql: string): LooseStatement;
}
export const db = rawDb as unknown as LooseDb;

// Schema mirrors the original C3 entity types (see pkg2d5160e6/src/*.c3typ).
// snake_case columns, camelCase at the API boundary (see mapRow helpers in
// routes/*). LwTransitStop / LwArrivalPrediction / LwTravelTimeStat are
// intentionally omitted — those backed only NEEDS_KEY/BLOCKED data sources
// (Magic Bus, TheRide GTFS-RT) that were never wired to live data in the
// original app either; nothing in the UI reads them.
db.exec(`
CREATE TABLE IF NOT EXISTS lw_student (
  id TEXT PRIMARY KEY,
  user_id TEXT,
  email TEXT NOT NULL,
  display_name TEXT,
  campus_focus TEXT,
  budget_per_person_monthly REAL,
  bedrooms_wanted INTEGER,
  roommates_planned INTEGER,
  move_in_target TEXT,
  lease_term_months INTEGER,
  must_have_amenities TEXT,
  roommate_matching_opt_in INTEGER,
  provenance TEXT NOT NULL DEFAULT 'sample_seed',
  data_source TEXT,
  created_at TEXT,
  updated_at TEXT
);

CREATE TABLE IF NOT EXISTS lw_schedule (
  id TEXT PRIMARY KEY,
  student_id TEXT NOT NULL,
  term_name TEXT NOT NULL,
  term_start TEXT NOT NULL,
  term_end TEXT NOT NULL,
  timezone TEXT NOT NULL,
  ingest_source TEXT,
  provenance TEXT NOT NULL DEFAULT 'sample_seed'
);

CREATE TABLE IF NOT EXISTS lw_class_meeting (
  id TEXT PRIMARY KEY,
  schedule_id TEXT NOT NULL,
  course_label TEXT NOT NULL,
  days_of_week TEXT NOT NULL,
  start_time TEXT NOT NULL,
  end_time TEXT NOT NULL,
  building_id TEXT,
  raw_location TEXT,
  room TEXT
);

CREATE TABLE IF NOT EXISTS lw_campus_building (
  id TEXT PRIMARY KEY,
  building_code TEXT NOT NULL,
  building_name TEXT NOT NULL,
  address TEXT,
  campus TEXT,
  lat REAL,
  lng REAL,
  coord_quality TEXT,
  coord_delta_meters REAL,
  pending_review INTEGER DEFAULT 0,
  provenance TEXT NOT NULL DEFAULT 'sample_seed'
);

CREATE TABLE IF NOT EXISTS lw_listing (
  id TEXT PRIMARY KEY,
  external_id TEXT,
  title TEXT,
  address_display TEXT,
  zone_id TEXT,
  lat REAL,
  lng REAL,
  bedrooms INTEGER,
  bathrooms REAL,
  rent_total_monthly REAL,
  rent_per_person_monthly REAL,
  security_deposit REAL,
  fees_one_time_json TEXT,
  fees_monthly_json TEXT,
  amenities TEXT,
  utilities_included TEXT,
  est_utilities_per_person_monthly REAL,
  lease_term_months INTEGER,
  available_from TEXT,
  lease_template_analyzed INTEGER,
  price_flag TEXT,
  source TEXT NOT NULL DEFAULT 'sample_seed',
  provenance TEXT NOT NULL DEFAULT 'sample_seed',
  display_badge TEXT NOT NULL DEFAULT 'SAMPLE',
  is_real_listing INTEGER DEFAULT 0,
  true_monthly_cost REAL,
  listed_at TEXT,
  refreshed_at TEXT
);

CREATE TABLE IF NOT EXISTS lw_listing_snapshot (
  id TEXT PRIMARY KEY,
  listing_id TEXT NOT NULL,
  snapshot_at TEXT NOT NULL,
  rent_total_monthly REAL,
  rent_per_person_monthly REAL,
  source TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS lw_market_rent_benchmark (
  id TEXT PRIMARY KEY,
  fiscal_year TEXT NOT NULL,
  area_code TEXT NOT NULL,
  area_label TEXT,
  bedrooms INTEGER NOT NULL,
  fmr_monthly REAL NOT NULL,
  effective_date TEXT,
  source TEXT NOT NULL,
  provenance TEXT NOT NULL DEFAULT 'sample_seed'
);

CREATE TABLE IF NOT EXISTS lease_document (
  id TEXT PRIMARY KEY,
  student_id TEXT NOT NULL,
  original_filename TEXT NOT NULL,
  mime_type TEXT,
  page_count INTEGER,
  ocr_applied INTEGER,
  redacted_text TEXT,
  redaction_spans_json TEXT,
  processing_status TEXT NOT NULL,
  processing_error TEXT,
  uploaded_at TEXT NOT NULL,
  retention_expires_at TEXT NOT NULL,
  share_anonymized INTEGER DEFAULT 0
);

CREATE TABLE IF NOT EXISTS lease_clause (
  id TEXT PRIMARY KEY,
  lease_document_id TEXT NOT NULL,
  section_id TEXT,
  clause_ordinal INTEGER NOT NULL,
  clause_text TEXT NOT NULL,
  page_number INTEGER,
  line_number INTEGER,
  char_offset INTEGER
);

CREATE TABLE IF NOT EXISTS lease_finding (
  id TEXT PRIMARY KEY,
  lease_document_id TEXT NOT NULL,
  lease_clause_id TEXT,
  label TEXT NOT NULL,
  rule_ids_json TEXT,
  explanation_plain_english TEXT,
  confidence REAL,
  suggested_questions_json TEXT,
  suggested_edit TEXT,
  surfaced INTEGER DEFAULT 1,
  student_feedback TEXT
);

CREATE TABLE IF NOT EXISTS lease_rule (
  id TEXT PRIMARY KEY,
  rule_id TEXT NOT NULL,
  title TEXT NOT NULL,
  rule_type TEXT NOT NULL,
  severity_if_matched TEXT NOT NULL,
  summary TEXT,
  match_hints_json TEXT,
  citation TEXT,
  source_url TEXT,
  jurisdiction TEXT,
  verification_status TEXT,
  verified_on TEXT,
  verified_by TEXT,
  library_version TEXT,
  provenance TEXT NOT NULL DEFAULT 'sample_seed'
);

CREATE TABLE IF NOT EXISTS lw_commute_profile (
  id TEXT PRIMARY KEY,
  student_id TEXT NOT NULL,
  listing_id TEXT NOT NULL,
  schedule_id TEXT NOT NULL,
  home_lat REAL,
  home_lng REAL,
  weekly_commute_minutes REAL,
  semester_commute_hours REAL,
  trip_plans_json TEXT,
  gap_analysis_json TEXT,
  tight_transfers_json TEXT,
  data_tier TEXT,
  computed_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS lw_match_request (
  id TEXT PRIMARY KEY,
  student_id TEXT NOT NULL,
  nl_query TEXT,
  parsed_filters_json TEXT,
  weights_json TEXT,
  schedule_id TEXT,
  requested_at TEXT NOT NULL,
  no_results_suggestion TEXT
);

CREATE TABLE IF NOT EXISTS lw_match_result (
  id TEXT PRIMARY KEY,
  match_request_id TEXT NOT NULL,
  listing_id TEXT NOT NULL,
  overall_score REAL,
  score_breakdown_json TEXT,
  rank INTEGER,
  passed_hard_filters INTEGER
);

CREATE TABLE IF NOT EXISTS lw_audit_event (
  id TEXT PRIMARY KEY,
  actor_user_id TEXT,
  event_category TEXT NOT NULL,
  event_description TEXT,
  event_metadata_json TEXT,
  target_type_name TEXT,
  target_id TEXT,
  client_ip TEXT,
  occurred_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS zone_travel_fallback (
  id TEXT PRIMARY KEY,
  zone_id TEXT NOT NULL,
  zone_label TEXT,
  to_campus TEXT NOT NULL,
  straight_line_m REAL,
  walk_min_est REAL,
  bus_door_door_min_p50_est REAL,
  bus_door_door_min_p85_est REAL,
  data_tier TEXT NOT NULL DEFAULT 'fallback',
  provenance TEXT NOT NULL DEFAULT 'sample_seed'
);

CREATE TABLE IF NOT EXISTS lw_agent_run (
  id TEXT PRIMARY KEY,
  student_id TEXT,
  agent_type TEXT NOT NULL,
  input_hash TEXT,
  tools_called_json TEXT,
  latency_ms INTEGER,
  token_count INTEGER DEFAULT 0,
  output_json TEXT,
  user_feedback TEXT,
  started_at TEXT NOT NULL,
  completed_at TEXT,
  success INTEGER,
  error_message TEXT
);

CREATE TABLE IF NOT EXISTS lease_eval_run (
  id TEXT PRIMARY KEY,
  run_at TEXT NOT NULL,
  accuracy REAL NOT NULL,
  total_cases INTEGER NOT NULL,
  passed_cases INTEGER NOT NULL,
  hallucinated_citation_count INTEGER NOT NULL,
  red_precision REAL,
  red_recall REAL,
  passed_gate INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS lw_saved_listing (
  id TEXT PRIMARY KEY,
  student_id TEXT NOT NULL,
  listing_id TEXT NOT NULL,
  saved_at TEXT NOT NULL,
  UNIQUE(student_id, listing_id)
);

-- Generic key/value store replacing C3's Config/Secret framework
-- (GoogleRoutesConfig.apiKey, LLM override settings, etc.) for this
-- standalone build. Values are stored as plain text in the local SQLite
-- file — this is a personal fallback app, not a multi-tenant secret store;
-- see README "Secrets" for why env vars are still preferred for real keys.
CREATE TABLE IF NOT EXISTS app_config (
  key TEXT PRIMARY KEY,
  value TEXT
);
`);

export default db;
