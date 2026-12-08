# LeaseWise — standalone (non-C3) build

This is the **same LeaseWise app** — find housing, check a lease for red
flags, plan a commute — rebuilt as a plain Node.js + React project with
**no C3 AI Platform dependency at all**. It exists as a fallback: if you
ever lose access to C3 AI Code, this folder is a complete, independently
runnable copy you can keep developing or just keep running.

It was ported from the C3 version at `../pkg2d5160e6` (see that package's
`src/*.c3typ`/`.js`/`.py` files — every module below has a one-line comment
pointing back to the exact file it was ported from) onto:

| C3 piece | Standalone replacement |
|---|---|
| C3 entity types + the platform's built-in CRUD/fetch engine | SQLite via Node's own built-in `node:sqlite` module (no native driver to compile) — schema in `server/src/db.ts`, generic fetch helper in `server/src/dbutil.ts` |
| C3 custom actions (`LeaseChat.ask`, `RouterAgent.ask`, ...) | Plain TypeScript functions in `server/src/lib/*.ts`, called by a dispatch table in `server/src/routes/router.ts` |
| `c3Call` → `/api/8/<Type>/<action>` on the platform | The exact same `c3Call` function signature in `web/src/c3Action.ts`, now posting to `/api/<Type>/<action>` on this app's own Express server |
| `GenaiCore.Llm.Completion.Client` (`default-completions`) | The Anthropic API directly (`server/src/llm.ts`, `@anthropic-ai/sdk`) |
| C3 Config/Secret framework (`GoogleRoutesConfig`, `LeaseWiseLlmConfig`) | A local key/value table (`app_config`) plus `.env`, see "Secrets" below |
| C3 Role/ACL permissions | Not ported — this is a personal, single-user app. Everything is open to whoever can reach the server. Do not expose it to the public internet as-is. |

**The React frontend (`web/`) is almost a byte-for-byte copy** of
`../pkg2d5160e6/ui/react` — every page, component, and the whole design
system. Only `c3Action.ts`, `vite.config.mts`, `index.html`, and
`package.json` changed (removing C3 Code's dev-proxy auth plumbing).

## What's ported vs. what's not

**Fully ported and working**, same logic, same prompts, same Michigan lease
rules and sample data:
- Find Housing: browse + natural-language search + weighted ranking + "Explain this ranking" + saved/favorite listings
- Check My Lease: upload (PDF/DOCX) → PII redaction → clause splitting → per-clause LLM classification against the 30-rule library → missing-disclosure detection → Lease Chat Q&A
- Plan My Commute: schedule `.ics` import, leave-by times, go-home gap analysis, tight-transfer warnings, `.ics` export, Google Routes live tier + zone/straight-line fallback
- The Unified Assistant (Router) on the Home page, including its multi-step plan trace
- Admin: data-source status, rule library viewer, the 25-case lease eval harness with persisted accuracy-trend history, the Token Usage dashboard (latency p50/p95, active students, quota rejections), every `UsageGuard` quota/length/size guardrail, and a one-click "Reset Demo" to restore the judge-demo account between runs
- The static Architecture page (agents, data model, sources, guardrails at a glance)

**Intentionally NOT ported** (these were `NEEDS_KEY`/`BLOCKED` placeholders
in the C3 version too — nothing you're losing that worked before):
- RentCast live listings, HUD FMR live refresh, U-M Magic Bus / TheRide GTFS-RT real-time predictions, roommate matching
- Multi-user accounts / roles / ACLs. There is one implicit "demo student" (`seed_student_judge_demo`), same as the C3 app's hardcoded `DEMO_STUDENT_ID` on every page. Anyone who can reach this server sees/edits that one profile's data.
- AWS Bedrock "bring your own account" — the Admin page's LLM card now configures a direct Anthropic API key instead (see "Secrets").

## Prerequisites

- **Node.js 22.5+** (24 recommended) — this app uses Node's own built-in `node:sqlite` module on purpose, so there's no native database driver to compile; a plain `npm install` works on any machine with a recent Node, no C/C++ build toolchain required.
- An Anthropic API key (https://console.anthropic.com/settings/keys) — every AI feature needs this
- Optional: a Google Routes API key, only for live (not estimated) commute directions

## Setup

```bash
cd standalone
npm run install:all          # installs server/ and web/ dependencies
cp server/.env.example server/.env
# edit server/.env and set ANTHROPIC_API_KEY=sk-ant-...
npm run seed                 # loads the sample listings/buildings/rules/demo student into SQLite
```

## Running it

**Development** (hot reload, two processes):
```bash
npm run dev:server   # terminal 1 — Express API on :4000
npm run dev:web      # terminal 2 — Vite dev server on :5173, proxies /api to :4000
```
Open http://localhost:5173.

**Production-style** (one process, one port):
```bash
npm run build        # builds web/dist, then compiles server/dist
npm run start         # serves the API AND the built React app on :4000
```
Open http://localhost:4000.

## Secrets

This is a personal, local, single-user app, so secrets are handled simply:

- **Preferred:** put `ANTHROPIC_API_KEY` (and optionally `GOOGLE_ROUTES_API_KEY` —
  actually set via the Admin page, see below) in `server/.env`. This file is
  gitignored; never commit it.
- **Also supported:** the Admin page's "LLM API key" and "Connect Google
  Routes" cards write directly to a local `app_config` table in the SQLite
  file (`server/leasewise.db`, also gitignored). This mirrors the original
  C3 app's "paste a key in the Admin page" flow, but there is no encrypted
  secret store underneath it here — it's a plain SQLite column. Fine for
  running this on your own machine; do not deploy this as-is somewhere
  multiple people can reach it.

## Database

SQLite, one file: `server/leasewise.db` (WAL mode). Schema is created
automatically on first run (`server/src/db.ts`). Seed data lives in
`server/data/<TypeName>/*.json` — copied verbatim from the C3 package's
`data/` folder, loaded by `server/src/seed.ts` (`npm run seed`, or
automatically on first boot if the `lw_student` table is empty).

To start over: stop the server, delete `server/leasewise.db*`, run `npm run seed` again.

## Project layout

```
standalone/
  server/
    data/              sample seed JSON (listings, buildings, rules, FMR benchmarks, demo student/schedule)
    src/
      db.ts            SQLite schema
      dbutil.ts         generic fetch/row-mapping helpers
      seed.ts           seed loader
      llm.ts            Anthropic client wrapper (-> {text, totalTokens})
      appConfig.ts      local key/value store (replaces C3 Config/Secret)
      usageGuard.ts     quotas + input-size caps (ported from UsageGuard.c3typ/.js)
      agentRun.ts        LwAgentRun logging + usageSummary aggregation
      lib/               one file per ported agent/service (see the header comment in each)
      routes/router.ts   the (typeName, actionName) -> handler dispatch table behind /api
      index.ts           Express entry point
  web/                 the React app (see above — nearly identical to ui/react)
```

## Known simplifications vs. the C3 version

- **No per-row ACLs / row-level security.** The C3 version scoped `LwStudent` rows by platform user; this build has exactly one implicit student.
- **No background jobs.** The original app's "nightly retention cleanup" was never actually wired to a CronJob in the C3 version either (see `pkg2d5160e6/resource/WORKSPACE_SUMMARY.md`) — still just a documented gap, not a regression.
- **`LeaseDocumentProcessor.processUpload`'s pipeline runs synchronously in the HTTP request**, same as the original C3 app (see the earlier production-readiness review) — a very large lease can take a while. The `UsageGuard` page/clause caps bound this, but it's not a background job.
- **The Admin page's "bring your own AWS Bedrock" card became a plain Anthropic API key field** — see the table above.
- **PDF page-splitting is approximate.** `pdf-parse` doesn't expose per-page text as cleanly as `pypdf` did; pages are split on form-feed characters, which is usually but not always exact. This only affects the `pageNumber` shown next to a clause, never the clause text or classification itself.

## What's actually been tested (as of this port)

This isn't a paper port — every piece below was run for real against this exact code:
- `npm run build` passes clean (lint + `tsc` + `vite build`) on both `server/` and `web/`.
- The full app was loaded in a real browser against the compiled server (`npm run build && npm run start`): Home (live stats + Router chat), Find Housing (listings, filters, saved/favorite toggle), Plan My Commute (schedule table, "Compute commute" → real leave-by times and gap analysis), Admin (all 4 tabs, including Token Usage and a real "Reset Demo" run), and the static Architecture page all rendered real data end-to-end, not placeholders.
- `GeocodingService.backfillBuildings()` was run for real against the live U.S. Census Geocoder (no key needed) — 20/20 buildings geocoded, 1 flagged (EECS, ~174m delta), matching the original C3 app's own documented result almost exactly.
- `CommuteCalculator.computeForStudentAndListing()` was run for real — produced the same shape of leave-by times, go-home decisions, and tight-transfer analysis as the C3 version.
- `LwSavedListing` create/remove/fetch and `DemoResetService.resetJudgeDemo()` were exercised end-to-end (including verifying the 3 seeded saved listings come back after a reset).
- The LLM-backed paths (`LeaseChat`, clause classification, `HousingMatchEngine.parseNlQuery`, `RouterAgent.ask`, the eval harness) compile and the client correctly reports a clear setup error with no key configured — they were **not** run against a real Anthropic key in this environment (no credentials available here). Set your own `ANTHROPIC_API_KEY` and try Check My Lease / the Unified Assistant chat to confirm those end-to-end yourself; the request/response shapes and prompts are an unmodified line-for-line port of the C3 version's, which was independently verified there (25/25 eval cases, grounded citations, no hallucinations — see `pkg2d5160e6/resource/WORKSPACE_SUMMARY.md`).
