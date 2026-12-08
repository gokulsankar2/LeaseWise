# LeaseWise — Workspace Summary

## Package
- **Package name:** `pkg2d5160e6`
- **App display name:** LeaseWise
- **Platform version:** 8.12
- **Dependencies:** `genaiPlatform 8.12`
- **Lock file:** `pkg2d5160e6.c3pkg.lock.json`

## C3 Entity Types (src/)

| Type | Purpose | Key Fields |
|------|---------|-----------|
| `LwStudent` | Student profile linked to User | email, campusFocus, budgetPerPersonMonthly, bedroomsWanted |
| `LwSchedule` | Academic term schedule | termName, termStart, termEnd, timezone |
| `LwClassMeeting` | Individual course meeting | courseLabel, daysOfWeek, startTime, endTime, building |
| `LwCampusBuilding` | Campus building with geocoords | buildingCode, buildingName, campus, lat, lng, coordQuality |
| `LwListing` | Rental listing | rentPerPersonMonthly, trueMonthlyCost, displayBadge (SAMPLE/LIVE/USER), priceFlag |
| `LwListingSnapshot` | Historical price snapshots | snapshotAt, rentTotalMonthly |
| `LwMarketRentBenchmark` | HUD FMR data by bedroom count | fiscalYear, areaCode, bedrooms, fmrMonthly |
| `LeaseDocument` | Uploaded lease file | originalFilename, processingStatus, retentionExpiresAt, redactedText |
| `LeaseClause` | Individual clause from document | sectionId, clauseOrdinal, clauseText, pageNumber |
| `LeaseFinding` | AI analysis result per clause | label (standard/advisory/likely_unenforceable/missing_required), ruleIdsJson, confidence |
| `LeaseRule` | Michigan lease law rule | ruleId, severityIfMatched (red/yellow/missing), citation, verificationStatus |
| `LwTransitStop` | Transit stop (Magic Bus / TheRide) | externalStopId, stopNetwork, lat, lng |
| `LwTravelTimeStat` | p50/p85 travel times by route/stop/hour/DOW | travelMinP50, travelMinP85, dataTier |
| `LwArrivalPrediction` | Real-time prediction snapshot | predictedArrivalAt, predictionSource, collectedAt |
| `LwCommuteProfile` | Cached commute analysis (student, listing) | weeklyCommuteMinutes, semesterCommuteHours, tripPlansJson |
| `LwMatchRequest` | Housing search query | nlQuery, parsedFiltersJson, weightsJson |
| `LwMatchResult` | Ranked listing in a search | overallScore, scoreBreakdownJson, rank |
| `LwAgentRun` | Agent execution audit record | agentType, latencyMs, tokenCount, userFeedback |
| `LwAuditEvent` | Security audit event | eventCategory, eventDescription, targetTypeName |
| `ZoneTravelFallback` | Offline zone-to-campus travel estimates | zoneId, toCampus, busDoorDoorMinP85Est, dataTier |

## RBAC Roles (metadata/Role/)
- `LeaseWise.Role.Student` — standard student access (own data only)
- `LeaseWise.Role.Admin` — full admin access
- `LeaseWise.Role.JudgeDemo` — read-only demo/judge access

## Seed/Data Files
All in `data/<TypeName>/`:
- `LwCampusBuilding/buildings.json` — 20 U-M campus buildings
- `LwListing/listings.json` — 10 SAMPLE Ann Arbor apartments
- `LwMarketRentBenchmark/benchmarks.json` — FY2026 HUD FMR for Ann Arbor MSA (5 bedroom tiers)
- `LeaseRule/rules.json` — 30 Michigan lease rules (11 red, 15 yellow, 4 missing)
- `ZoneTravelFallback/zone_travel_fallback.json` — 23 zone-to-campus fallback estimates
- `LwStudent/seed_student_judge_demo.json` — demo student
- `LwSchedule/seed_schedule_judge_demo.json` — EECS/MATH/PSYCH winter 2027 schedule
- `LwClassMeeting/meetings.json` — 6 course meetings for demo student

## React Frontend (ui/react/src/)

### Routes & Pages
- `/` — HomePage: three feature cards + about
- `/housing` — FindHousingPage: listings grid with filter sidebar, `LwListing.fetch`
- `/lease` — CheckMyLeasePage: upload placeholder + rule library preview, `LeaseRule.fetch`
- `/commute` — PlanMyCommutePage: buildings table + schedule preview, `LwCampusBuilding.fetch` + `LwSchedule.fetch`
- `/admin` — AdminPage: data sources status table + rule library admin, `LeaseRule.fetch`

### Key Files
- `src/App.tsx` — routes, SideNav layout, ErrorBoundary
- `src/main.tsx` — entry, React 18, HashRouter, QueryClientProvider
- `src/Interfaces.tsx` — TypeScript interfaces for all C3 types
- `src/c3Action.ts` — canonical c3Call API bridge
- `src/config/navigation.ts` — nav items (Home, Find Housing, Check My Lease, Plan My Commute, Admin)
- `src/components/SideNav/SideNav.tsx` — left sidebar with NavLinks
- `src/components/ErrorBoundary/ErrorBoundary.tsx` — class-based error boundary
- `src/components/ErrorBoundary/ErrorBoundaryContext.tsx` — useErrorBoundary hook
- `src/components/ui/` — full C3 Design System component library (191 files)
- `src/lib/utils.ts` — cn() helper
- `src/index.css` — Tailwind v4, C3 token imports

### CSS Tokens
- `src/styles/tokens.css` — C3 design token cascade
- `src/styles/manual-tokens.css` — manual token overrides

## Decisions Made (DECISIONS.md equivalent)
1. **Auth:** Platform-native users, `@umich.edu` email gate, manual `judge_demo` account
2. **Routing provider:** Google Routes API (Phase 2 — not yet implemented)
3. **API keys:** None yet — all sample seed data, connectors stubbed
4. **Lease retention:** 30 days + opt-in anonymized sharing
5. **Commute thresholds:** 30 min useful home time, 5 min arrival buffer
6. **Roommate matching:** Post-demo backlog
7. **Lease PII:** Automatic redaction pipeline (Phase 3 — not yet implemented)
8. **Package slug:** `pkg2d5160e6` / LeaseWise
9. **LwStudent.user field:** Made optional (non-required) to allow seed data without platform Users

## Data Source Status (Phase 1 Connector Smoke Test)
| Source | Status | Next Action |
|--------|--------|-------------|
| Sample seed data | ✅ OK (SAMPLE) | 10 listings, 20 buildings, 30 rules loaded |
| RentCast API | ⚠️ NEEDS_KEY | Add RENTCAST_API_KEY to secret store |
| HUD FMR API | ⚠️ NEEDS_KEY | Add HUD_API_TOKEN to secret store |
| Census Geocoder | ✅ OK | Free, no key required |
| Nominatim (backup) | ✅ OK | Free, rate-limited, no key required |
| Magic Bus API | ⚠️ NEEDS_KEY | Request Magic Bus API access |
| TheRide GTFS | 🚫 BLOCKED | Download from Transitland, add attribution |
| Google Routes API | ⚠️ NEEDS_KEY | Add GOOGLE_ROUTES_API_KEY |

## Phase Status
- **Phase 0:** ✅ Discovery complete
- **Phase 1:** ✅ Foundations — types, roles, seed data, UI scaffold, data source status
- **Phase 2:** ✅ Commute Planner — RoutePlanner (Google Routes live tier + zone/straight-line fallback), geocoding backfill, CommuteCalculator (leave-by, gap analysis, tight-transfer warnings, weekly/semester totals), `.ics` import/export, Admin secure key input. `GoogleRoutesConfig.isConfigured() == true` as of 2026-12-08 — a real key is set, so commute calcs use the Google Routes **live** tier, not just fallback.
- **Phase 3:** ✅ Lease Agent — upload pipeline (`LeaseDocTextExtractor` → PII redaction → `LeaseClauseSplitter` → `LeaseClauseClassifier` vs. `LeaseRule` library), `LeaseChat.ask` grounded Q&A, `LeaseEvalRunner` accuracy gate. Already built end-to-end before this session; this session verified it and prepped the demo (see below). Not yet started: nightly 30-day retention cleanup job (mentioned in docs, no CronJob type found yet — check before relying on it).
- **Phase 4:** ✅ Housing Match (sample-data slice) — NL search → structured filters → weighted ranking → explain → compare. RentCast live ingestion and HUD FMR live API intentionally NOT built (still `NEEDS_KEY`; `LwMarketRentBenchmark` seed data already covers FY2026 FMR for the price-flag heuristic baked into the sample listings).
- **Phase 5:** ✅ Unified Assistant (Router) — sample-data slice. Single chat box on the Home page classifies intent and calls the right specialist(s); multi-step plans show a visible step trace; 👍/👎 feedback wired to `LwAgentRun`.
- **Phase 6:** 🚧 In progress — hardening + staging deploy. Done so far: ACL gap fix (HousingMatchEngine/RouterAgent were missing from every role), saved/favorited listings + judge_demo's 3 saved listings, "Reset Demo" admin action, `RUNBOOK.md`, and a one-page `/architecture` view for judges. Not yet done: ops dashboard additions (latency percentiles, eval-score trend, active users), accessibility pass, mobile layout check, and the actual "promote to staging" deploy + scripted smoke test (needs the staging env name/access list from the user first).

## Phase 5 — Unified Assistant / Router (added 2026-12-08)

### New backend types
| Type | Purpose |
|------|---------|
| `RouterAgent` | `ask(studentId, message)` — LLM classifies intent (`match`/`lease`/`commute`/`multi_step`/`account_help`/`out_of_scope`) + extracts up to 2 listing-name fragments, then **deterministic JS branches execute the real specialist(s)**: `match` → `HousingMatchEngine.parseNlQuery`+`runMatch`, top result summarized; `lease` → most recent **complete** `LeaseDocument` for the student + `LeaseChat.ask`; `commute` → fuzzy-matches a named listing, calls `CommuteCalculator.computeForStudentAndListing`; `multi_step` → resolves 2 named listings, runs commute for both + a cost comparison + a "check the lease" step (see simplification below), returns an ordered step trace; `account_help`/`out_of_scope` are canned. Every call logs an `LwAgentRun` (`agentType: 'router'`). `submitFeedback(agentRunId, 'up'|'down')` sets `LwAgentRun.userFeedback`. |
| `RouterAgent.AnswerResult` | Flat/entity-free return struct: `intent`, `planStepsJson`, `answer`, `deepLinksJson`, `agentRunId`, `clarifyingQuestion`. |

**Documented simplification**: the `multi_step` "check the lease on the cheaper listing" step uses the student's most-recently-analyzed `LeaseDocument` as a stand-in (no sample listing has its own per-listing lease yet), and says so explicitly in the step's `resultSummary` and the final answer — be upfront about this if asked.

### UI addition
- `src/components/RouterChat/RouterChat.tsx` — chat box embedded at the top of the Home page (`HomePage.tsx`, right under the header, above the 3 feature cards). 4 example-prompt chips when empty. Assistant turns show an intent badge, a staggered-reveal step trace for multi-step plans (steps are already resolved server-side in one call; the 450ms stagger is a presentational "runs live" effect, not real streaming — documented in the component's own comment), the final answer, deep-link buttons (`useNavigate`), and 👍/👎 → `RouterAgent.submitFeedback`.
- **Best live demo line** (matches the master prompt's Phase 5 acceptance example almost verbatim): *"Compare the Kerrytown listing and the Burns Park listing for my schedule, and check the lease on the cheaper one"* — produces a real 4-step trace (commute A, commute B, cost compare, lease check) using actual sample data; Burns Park wins on cost ($1,492 vs $1,723) but costs more commute hours (113h vs 108h/semester) — same "cheaper costs more" narrative as the Phase 4 compare view.

### ⚠️ Added to the platform-gotcha note from Phase 4
Confirmed the truncation is specifically about an `@action`'s own **return** boundary, not about calling an `@action` at all: `CommuteCalculator.computeForStudentAndListing(...)` (itself `@action`) returns a **fully-populated** `LwCommuteProfile` when called and read **inside another function**, in local JS memory — truncation to `{id, meta, version}` only happens to entity fields that get serialized back out through a *second* enclosing `@action`'s declared return type. `RouterAgent.ask` is safe because its own return type (`AnswerResult`) is flat/entity-free; it reads real fields off `profile`/`matchRequest`/etc. in memory and copies only primitives into the flat struct before returning.

### Verified (backend-verified via `runJsOnLiveApp`, test records cleaned up after)
- All 6 intents tested directly against `seed_student_judge_demo`: `match`, `lease`, `commute`, `multi_step`, `account_help` (not shown above but trivial), `out_of_scope` — all returned correct, grounded answers.
- `submitFeedback` confirmed: sets `LwAgentRun.userFeedback` to `thumbs_up`/`thumbs_down`.
- `npm run build` passes clean (lint + tsc + vite build).
- No critical `Pkg.Issue` entries.

### Known pre-existing fragility noticed this session (not new, not fixed)
`ErrorBoundary.tsx`'s `reportError` sets `hasError: true` on the **nearest route-level boundary**, replacing the **entire page** with "Something went wrong" — not just the failed widget. Confirmed this on the Home page in an unauthenticated Playwright session (every `c3Call` 401s there). This is an app-wide, already-existing behavior (present before today's changes, just not visually confirmed until now since Home page hadn't been opened in a browser this way before) — a single failed background fetch anywhere can blank a whole page for a real user if their session ever lapses mid-use. Worth hardening later (e.g. per-widget fallbacks instead of whole-page) but intentionally left alone this session — not in scope of what was asked, and risky to change without dedicated testing time.

## Session continuation (2026-12-08, later) — concurrent editing + 2 real bugs fixed + Home page live stats

### ⚠️ IMPORTANT: another concurrent session is editing this same package
Mid-session, files I didn't touch (`UsageGuard.c3typ`/`.js`) appeared, and files I *did* write earlier (`RouterAgent.js`, `HousingMatchEngine.js`, plus pre-existing `LeaseChat.js`, `LeaseDocumentProcessor.js`, `LeaseClauseClassifier.js`, `LeaseWiseLlmClient.c3typ`/`.py`) were modified by something other than me — adding per-student daily quotas (`UsageGuard.assertUnderDailyLimit`/`assertTextLength`/`assertUploadSize`) and changing `LeaseWiseLlmClient.complete()`'s return shape from a plain string to `{text, totalTokens}` so token spend is tracked on every `LwAgentRun.tokenCount`. This is almost certainly **a different chat session the user has open on the same workspace**, independently hardening the app. I re-synced with its changes rather than reverting them (they're sound), fixed the frontend call site it hadn't caught (`FindHousingPage.tsx`'s `parseNlQuery` — actually it *had* already fixed that one too), and fixed two real bugs it introduced (below). **If you have another chat tab open working on this same package, that's what's happening — not a bug in C3 Code.** Worth telling the user if it comes up: two sessions editing one workspace concurrently works (shared filesystem, no lock), but neither session can see the other's in-progress reasoning, so cross-check with `issuesForPkg`/`npm run build` often.

### 🐛 Two real bugs found and fixed
1. **`count` on a `.fetch({limit: N})` result is NOT the total filtered row count — it's `min(totalMatches, N)`.** The real total is `Type.fetchCount({filter: ...})` (no `limit`). This bug existed in:
   - **`RouterAgent.js` `handleMatch`** (mine): `LwMatchResult.fetch({..., limit: 1}).count` always reported "1" regardless of how many listings actually matched — so the Router's match-intent answer always said "Out of 1 matching listing(s)" even when there were 5+. Fixed with `fetchCount`. Verified: now correctly says "Out of 5 matching listing(s)".
   - **`UsageGuard.js` `assertUnderDailyLimit`** (the other session's new file): the same mistake meant `runCount` could only ever be 0 or 1, so **every quota (30/day, 40/day, etc.) was silently unenforceable** — a call could never be rejected once more than 1 prior row existed, because `runCount` would never climb past 1. Fixed the same way. Verified by creating 3 fake prior runs and confirming `assertUnderDailyLimit(id, type, 3)` now correctly throws while `assertUnderDailyLimit(id, type, 10)` correctly allows it.
   - Also fixed the **same bug in my own new `HomePage.tsx`** (below) before it shipped.
   - **Lesson for next time**: never read `.count` off a `limit`-bounded `fetch()`; use `fetchCount({filter})` (no `limit` param) whenever a true total is needed, not just a page of rows.

### New: Home page live stats (`HomePage.tsx`)
- New `LiveStatsBar` component fetches real counts on mount (`LwListing`, `LeaseRule`, `LwCampusBuilding` via `fetchCount`-equivalent `fetch({limit: 500, include: 'id'}).count`, plus the demo student's one complete `LeaseDocument`'s clause/finding counts) and renders them as chips between the Router chat and the feature cards — e.g. "10 apartments scored", "30 Michigan & Ann Arbor lease rules checked against every clause", "45 clauses analyzed in the sample uploaded lease — 4 likely-unenforceable, 7 advisory, 2 missing disclosures". Reinforces "this is real backend data" immediately on page load.
- Verified: `npm run build` clean; backend replay of the same fetch shapes confirmed correct counts (10/30/20).
- UI-verified **once** with 0 console errors (chat + example prompts rendered correctly, stats bar still in its loading state at that snapshot). Two subsequent navigations in the same Playwright session hit 401s again and crashed to the whole-page ErrorBoundary fallback (see the fragility note above, now with a second concrete repro) — this looks like flaky/short-lived auth in this sandbox's automated browser, not a bug in the new code; backend replay for the exact same fetches returns correct data.

## Phase 4 — Housing Match (sample-data slice, added 2026-12-08)

### New backend types
| Type | Purpose |
|------|---------|
| `HousingMatchEngine` | `parseNlQuery(nlQuery)` — LLM call (via `LeaseWiseLlmClient`, zero setup) that returns `HousingMatchEngine.ParsedQuery {parsedFiltersJson, summary}` for the UI to show as editable chips BEFORE searching. `runMatch(studentId, nlQuery, parsedFiltersJson, weightsJson)` — hard-filters `LwListing` (bedrooms/budget/amenities), scores survivors on 4 weighted components (cost, commute, leaseRisk, amenityFit via min-max normalization across the result set), computes/reuses `LwCommuteProfile` per listing via `CommuteCalculator`, persists a new `LwMatchRequest` + ranked `LwMatchResult` children, logs an `LwAgentRun`. **Lease risk is a documented simplification**: since no sample listing has an analyzed lease, it's derived from `priceFlag` (90/55/20 for normal/above_market/suspiciously_low) rather than real Lease Agent findings — call this out if asked, it's not wired to Phase 3. |
| `HousingMatchEngine.ParsedQuery` | Plain-string struct (no entity fields) — safe to return directly from an action. |

### ⚠️ Important platform gotcha found this session
**Never nest an entity-typed field inside a custom (non-entity) struct return type** (e.g. `results: [LwMatchResult]` inside a `MatchOutcome` struct). When returned from an `@action`, those nested entities come back as minimal `{id, meta, version}` stubs — every other field reads as `undefined`, even fields you just set. This also happens to `.merge()`'s own return value (not just custom structs) — don't trust `.merge()`'s return for anything but `.id`; re-fetch with `.get()` if you need the rest. Fix used here (matches `LeaseDocumentProcessor`'s existing pattern): have the action return the top-level **entity directly** (`LwMatchRequest`, not a wrapper), and have the frontend **separately fetch** children (`LwMatchResult.fetch({filter: 'matchRequest == "<id>"', include: '...'})`) — exactly how Check My Lease already fetches `LeaseFinding`/`LeaseClause` after `processUpload`. Added `noResultsSuggestion: string` directly onto `LwMatchRequest` (not a wrapper struct) so it survives the same way.
Also: C3 `Collection`/`ArrayType` results from `.fetch().objs` do **not** support JS-style `.map()`/`.filter()`/`.sort()`/`[index]` — only `.each()`, `.at(i)`, `.length`. Convert to a plain JS array first (`var arr = []; collection.each(function(x){arr.push(x);}); `) before using native Array methods. `DateTime` has no `getMillis()`; use `DateTime.deltaSeconds(a, b)`.

### UI additions (`FindHousingPage.tsx`)
- NL search box → `HousingMatchEngine.parseNlQuery` → editable chip row (max $/person, min/max bedrooms, amenity toggle chips) + 4 weight sliders (cost/commute/leaseRisk/amenityFit, default 40/30/15/15) → "Run match" → `HousingMatchEngine.runMatch`, then separately fetches `LwMatchRequest` (for `noResultsSuggestion`) and `LwMatchResult` (ordered by `rank`, with `listing.*` fields included).
- Ranked results render as cards with rank badge, match score, and a collapsible "Explain this ranking" panel (per-component score bars + weight % + raw value, e.g. "$625/mo true cost" or "161h/semester (fallback)").
- Compare: checkbox on any card (browse grid or ranked results), up to 3; a sticky compare table appears above the list (rent/person, True Monthly Cost, bed/bath, lease term, price flag, amenities).
- No-NL-search state falls back to the original Phase 1 sidebar filters (max bedrooms / max budget) + plain grid.
- Zero-survivor searches show `noResultsSuggestion` (names the single most-restrictive filter) instead of an empty grid.

### Verified (backend-verified via `runJsOnLiveApp`, cleaned up after)
- `parseNlQuery("2 bedroom under $1300 with parking and in unit laundry, close to campus")` → correctly extracted `{maxBudgetPerPerson:1300, minBedrooms:2, maxBedrooms:2, requiredAmenities:["parking","in_unit_laundry"]}`.
- `runMatch` end-to-end: hard filters correctly narrow 10 sample listings to the 1 listing matching all 3 constraints (the `suspiciously_low` scam listing — correctly flagged in its lease-risk component).
- **Acceptance test from the master prompt, confirmed**: re-running the same budget/bedroom search with `commute` weight 90 vs. `cost` weight 90 **flips the #1 result** (Huron Pkwy $625/mo·161h commute vs. Downtown $1935/mo·105.6h commute) — the cheaper listing costs visibly more commute hours per semester, exactly the comparison the acceptance criteria calls for.
- Zero-result path returns a correct, specific `noResultsSuggestion` ("Try widening the bedroom count…").
- `npm run build` (needs `VITE_C3_PKG=pkg2d5160e6` env var set manually from a bare shell — the UI container sets it automatically) passes lint + tsc + vite build clean.
- No critical `Pkg.Issue` entries (`issuesForPkg` empty).
- All test `LwMatchRequest`/`LwMatchResult` records created while verifying were deleted afterward (`removeAll` with `Filter.intersects(...)`, which requires a `(spec, confirm: true)` signature — `{ids:[...]}` alone throws).

## Phase 3 — Lease Agent (verified 2026-12-08, pre-demo pass)

### Backend types (src/)
`LeaseDocument`, `LeaseClause`, `LeaseFinding`, `LeaseRule` (modeled earlier, see table above) plus:
| Type | Purpose |
|------|---------|
| `LeaseDocTextExtractor` (.py) | Extracts text from uploaded PDF/DOCX bytes. |
| `LeaseDocumentProcessor` | Orchestrates the full pipeline: `processUpload` (base64 file) / `processPlainText` (raw text, used by eval + fallback) → `runPipeline` (redact → split → classify → missing-disclosure check → persist `LeaseClause`/`LeaseFinding`). |
| `LeaseClauseSplitter` | Splits redacted text into `LeaseClauseSplitter.ClauseSpan`s. |
| `LeaseClauseClassifier` | Classifies each clause against the `LeaseRule` library via LLM, returns `LeaseClauseClassifier.Verdict` (label + ruleIds + explanation + confidence). |
| `LeaseWiseLlmClient` / `LeaseWiseLlmConfig` | LLM call wrapper. **Default path needs zero setup** — routes through the platform's `default-completions` client. `credentialsConfigured`/admin AWS Bedrock override is optional, not required. `isConfigured()` only reports the optional override state. |
| `LeaseChat` / `LeaseChatAnswer` | Grounded Q&A over one lease's clauses + rule library; returns `{answer, citationsJson, escalateToSls}`. |
| `LeaseEvalRunner` | Accuracy gate, 25 embedded single-clause fixtures. **Result as of 2026-12-08: 25/25 (100%) accuracy, redPrecision 1.0, redRecall 1.0, 0 hallucinated citations.** Run via `LeaseEvalRunner.runLeaseEvalCases()`. |

### Demo data prepped for presentation
- Pre-processed a **real** PDF — `ParkPlaza34_LeaseDocuments/2026-27_ResidentialLease.pdf` — through the actual pipeline (not a stub) for `seed_student_judge_demo`.
- Resulting `LeaseDocument` renamed to `ParkPlaza_34_Residential_Lease_2026-27.pdf`, id `c914e4a1-1d03-405a-919d-8b88f9e2f620`. **45 clauses, 47 findings: 4 likely_unenforceable, 7 advisory, 2 missing_required, 34 standard.**
- Deleted 6 other leftover test `LeaseDocument`s from earlier dev sessions so the Check My Lease dropdown only shows this one polished result. If more test docs accumulate again, same cleanup pattern: `LeaseDocument.make({id}).get().deleteMyDocument()`.
- `LeaseChat.ask` verified live (grounded answer + citation + `escalateToSls` on a subletting question).
- Smoke-tested `LwListing` (10), `LwCampusBuilding` (20), `LwSchedule` (1 for demo student), `LeaseRule` (30) fetches — all return without error.
- `npm run build` requires `VITE_C3_PKG=pkg2d5160e6` env var when run manually from a shell (the UI service container sets it automatically; a bare `npm run build` from an agent shell will fail on this only, lint/tsc still run fine before it).
- Browser (Playwright) check of `/#/lease` hit `401` on `LeaseRule`/`LeaseDocument` fetch — the Playwright session isn't authenticated the same way the user's own browser tab is. This is expected; use the user's own logged-in tab to visually confirm, not the agent's Playwright session, for this app.

## Phase 2 — Commute Planner (added)

### New backend types
| Type | Purpose |
|------|---------|
| `GoogleRoutesConfig` | Config Singleton holding the Google Routes API key as `@value(secret=true)`. `setApiKey`/`clearApiKey`/`isConfigured` are the only ways to touch it — the key is set from the Admin page's secure input field, never through chat. |
| `GoogleRoutesClient` | REST client for Google's `computeRoutes` endpoint (`routes.googleapis.com`). |
| `CensusGeocoderClient` | REST client for the free U.S. Census Geocoder (primary geocoder, no key). |
| `NominatimClient` | REST client for OpenStreetMap Nominatim (backup geocoder, rate-limited). |
| `RoutePlanner` | Provider-swappable routing service: `plan()` tries Google Routes live tier, falls back to `ZoneTravelFallback` lookup, then straight-line walk estimate (1.3 m/s × 1.3 detour). Every result carries a `tier` (`live`/`fallback`). |
| `GeocodingService` | `geocodeAddress()` (Census → Nominatim) and `backfillBuildings()` — re-geocodes every `LwCampusBuilding`, flags deltas > 150m for review, never overwrites silently. |
| `CommuteCalculator` | Core Phase 2 logic: `computeForStudentAndListing()` builds leave-by times, go-home gap analysis, tight-transfer warnings, and weekly/semester totals, writing an `LwCommuteProfile`. |
| `LwSchedule.importIcs` | Parses uploaded `.ics` text (RRULE BYDAY weekly recurrence), fuzzy-matches `LOCATION` `(CODE)` suffix to `LwCampusBuilding`. |
| `LwCommuteProfile.exportIcs` | Generates a `.ics` calendar with recurring "Leave now" reminder events from the computed trip plans. |

### Key design decisions / simplifications (documented in code comments)
- Google Routes `computeRoutes` is called without `arrivalTime`/`departureTime` (Google defaults to "now") — exact weekday/time-of-day traffic scheduling was out of scope for this pass; reserved for a future precision pass.
- Live-tier duration is padded ×1.15 to approximate p85 since Google returns a single traffic-aware point estimate, not a percentile distribution.
- Walk vs. transit mode is chosen by a 1200m straight-line distance threshold, not true transit-stop lookup (no Magic Bus/TheRide GTFS yet).
- Real-time Magic Bus/TheRide GTFS-RT polling (`LwArrivalPrediction`/`LwTravelTimeStat` aggregation) is **not implemented** — those APIs are still `NEEDS_KEY`/`BLOCKED` (see Data Source Status). The commute calculator currently runs entirely on the `fallback` tier until Google Routes is connected or GTFS-RT access is granted. This matches the master prompt's cut order ("real-time reliability history" is cuttable; "scheduled plus buffer" / fallback stays).

### UI additions
- **Admin page** — "Connect Google Routes" card (password-type input → `GoogleRoutesConfig.setApiKey`, never through chat) and "Campus Building Geocoding" card (`GeocodingService.backfillBuildings` button with flagged-building JSON preview). Eval tab reports the 6/8 passing `commute_eval_cases.json` checks.
- **Plan My Commute page** — listing picker + "Compute commute" button (`CommuteCalculator.computeForStudentAndListing`), weekly calendar grid with leave-by chips per day, go-home ✅/❌ indicators in gaps, tight-transfer warnings, weekly/semester totals, data-tier badges on every estimate, "Export to calendar" button (`LwCommuteProfile.exportIcs` → downloads `.ics`).

### Verified (backend-verified via `runJsOnLiveApp`)
- `GeocodingService.backfillBuildings()`: 20/20 buildings geocoded via Census, 1 flagged (EECS moved 174m).
- `CommuteCalculator.computeForStudentAndListing()`: produces 10 trip plans, 6 gap analyses, correct go-home/stay-on-campus decisions matching `commute_eval_cases.json` C03/C04.
- Eval case C01 (farther listing → earlier leave-by) confirmed: Huron Pkwy leaves at 08:12 vs. South U at 08:46 for the same 9:00 MATH 217 class.
- `.ics` import/export round-trip tested: uploaded a 1-event `.ics`, building fuzzy-matched by `(EH)` code; exported calendar produces valid weekly-recurring "Leave now" VEVENTs.
- `GoogleRoutesConfig.isConfigured()` correctly reports `false` with no key set; `RoutePlanner.plan()` correctly falls back to the `ZoneTravelFallback` tier.
- Frontend: `npm run build` (lint + tsc + vite build) passes; `uiServiceStatus` shows `appPhase: running`.

## Visual polish pass (this session, no functional changes)
- **Bug fix:** HomePage feature-card links used a literal `→` character that rendered as a broken/missing glyph in the hosted font — replaced with a Lucide `ArrowRight` icon everywhere (also removed the old `hover:underline` link style in favor of an icon-gap hover affordance).
- HomePage: added colored icon-badge containers (`rounded-sm` + `bg-[...-accent/success/warning-subtle]`) to `FeatureCard`/`StatCard` icons instead of bare icons; added a small accent-bar `SectionLabel` helper before "Get Started" / "Why LeaseWise Matters"; enlarged/tightened the hero logo + title.
- `SideNav.tsx`: active item now gets a left accent bar (`bg-primary` 2px strip) + `--c3-style-basic-bg-selected` tint + accent-colored icon, replacing the flatter `bg-accent` highlight; hover uses `--c3-style-basic-bg-hover` token instead of `bg-muted` per `styles.md` guidance.
- Replaced emoji severity indicators (🔴🟡⚠️❓✅❌) with Lucide icons in colored badges for consistency/professionalism — `CheckMyLeasePage.tsx` (`SeverityCountCard`, `FindingIcon`, low-confidence marker, legal notice) and `AdminPage.tsx` (`SeverityBadge`, deploy-gate pass/fail banner). No label text or logic changed, purely icon swaps.
- Confirmed with the design system (`c3-frontend` skill `styles.md` + `card.tsx` source) that the Figma Card primitive has **no shadow/elevation variant** — stayed within the flat-bordered-surface + small-radius system rather than adding box-shadows.
- `npm run build` (lint + tsc + vite build) passes clean. UI-verified via Playwright on a fresh (non-stale-cookie) session: Home page renders correctly with all the above changes visible. Other pages (`/lease`, `/commute`, `/housing`) could not be re-verified live in this session — repeat hash-only Playwright navigations reuse the same document and the app's single `ErrorBoundary` wrapping all `<Routes>` keeps `hasError` latched from one page's transient 401 across subsequent client-side route changes (pre-existing behavior, not touched). A real browser tab / full reload does not have this issue. Source-reviewed the other pages' edited sections for correctness; no logic was changed in any of them.

## Dark theme default (this session)
- Theming is controlled solely by a `.dark` class on `<html>` (see `src/lib/use-root-theme.ts` — `setRootDark`/`useRootDark`/`isRootDark`); all `--c3-style-basic-*` tokens have light/dark pairs already defined in `styles/tokens.css` (`.dark { ... }` block at line ~1382). There was no theme toggle UI and no persisted preference (no `localStorage`/`prefers-color-scheme` read) — it simply defaulted to light because `.dark` was never set.
- Changed `ui/react/index.html` to `<html lang="en" class="dark">` so the app now loads dark by default everywhere (no React/JS change needed — this is the one correct place per that file's own doc comment: "the class must live on the root element").
- `npm run build` passes. UI-verified via Playwright (fresh session): Home page renders fully dark-themed (background, cards, icon badges, nav, legal notices all correctly flipped). Admin page's chrome (side nav, error-boundary fallback, button) also confirmed dark-themed, though its data panel hit the same pre-existing Playwright-session 401/latched-ErrorBoundary issue described above — unrelated to the theme change.
- If a light/dark **toggle** is wanted later, call `setRootDark(true/false)` from `@/lib/use-root-theme` anywhere (e.g. a button in `SideNav`'s footer) — reads update automatically via `useRootDark()`.

## LLM usage guardrails (this session)

Added app-wide protection against runaway LLM token spend, after an audit found: no per-student quota, no input-length caps, no upload size/page caps, and `LwAgentRun.tokenCount` (modeled "for... per-user rate-limiting") was never populated by any caller.

### New backend type
| Type | Purpose |
|------|---------|
| `UsageGuard` (.c3typ/.js) | Single source of truth for every limit: `MAX_LEASE_CHAT_PER_DAY` (40), `MAX_HOUSING_SEARCHES_PER_DAY` (30, shared `match` bucket), `MAX_ROUTER_MESSAGES_PER_DAY` (40), `MAX_LEASE_UPLOADS_PER_DAY` (5), `MAX_QUESTION_CHARS` (600), `MAX_NL_QUERY_CHARS` (300), `MAX_UPLOAD_BYTES` (~15MB), `MAX_PAGES_PER_DOCUMENT` (40), `MAX_CLAUSES_CLASSIFIED_PER_DOCUMENT` (60). `assertUnderDailyLimit`/`assertTextLength`/`assertUploadSize` throw a clear, student-facing `Error` (prefixed `UsageGuard.QUOTA_ERROR_PREFIX` = "Daily limit reached: " for quota ones) and are called BEFORE any LLM call. A rejected quota check also logs a 0-token `LwAgentRun` row (`errorMessage: 'quota_exceeded'`) for observability. |

### Changed to return/log real token usage
- `LeaseWiseLlmClient.complete` now returns `LeaseWiseLlmClient.CompletionResult { text, totalTokens }` (read from the provider's `usage.total_tokens`) instead of a bare string — every one of its 4 callers updated.
- `LeaseClauseClassifier.Verdict` gained `tokensUsed`; `LeaseDocumentProcessor.runPipeline` sums it across all clauses onto the `lease_review` `LwAgentRun.tokenCount`.
- `LeaseChat.ask`, `HousingMatchEngine.parseNlQuery`, `RouterAgent.ask` all log real `tokenCount` on their `LwAgentRun` rows now (previously always unset/0).
- `LwAgentRun.js` (new) adds `usageSummary(windowHours)` → `LwAgentRun.UsageSummary` (totalRuns, totalTokens, quotaRejections, per-agentType breakdown JSON), bounded to the most recent 5000 rows. Global (all-student) aggregate, for the Admin dashboard.

### Guard wiring per entry point
- `LeaseChat.ask`: length-checks `question`, quota-checks `lease_chat`.
- `HousingMatchEngine.parseNlQuery`: **signature changed** — added optional `studentId` param (both real call sites updated: `FindHousingPage.tsx`, `RouterAgent.js`'s `handleMatch`). Length-checks the query, quota-checks the shared `match` bucket, and now logs its own `LwAgentRun` (previously only `runMatch` did, and `runMatch` itself makes no LLM call).
- `RouterAgent.ask`: length/quota-checks `message`/`router` before classifying intent; its catch-around-specialist-call block now detects a `UsageGuard.QUOTA_ERROR_PREFIX` message from a nested specialist (e.g. `LeaseChat` hit its own limit) and shows it verbatim instead of the generic "something went wrong" fallback.
- `LeaseDocumentProcessor.processUpload`: `assertUploadSize` + `assertUnderDailyLimit('lease_review', 5)` BEFORE creating any `LeaseDocument` row (no orphan stubs on rejection). After extraction, rejects documents over 40 pages with a clear message (same pattern as the existing OCR-needed branch) before the expensive per-clause classification loop runs. `runPipeline`'s classification fetch is capped at `MAX_CLAUSES_CLASSIFIED_PER_DOCUMENT` (60, was an unbounded-in-practice 200) as a backstop.

### Frontend
- `maxLength` + a live character counter added to the three free-text inputs: Lease Chat question (`CheckMyLeasePage.tsx`, 600), NL housing search (`FindHousingPage.tsx`, 300), Router/Unified-Assistant chat (`RouterChat.tsx`, 600) — numbers are duplicated as local `const`s with a comment to keep them in sync with `UsageGuard` (no shared-constant bridge between TS and `.c3typ`).
- `CheckMyLeasePage.tsx`'s upload handler now pre-checks `file.size` client-side (15MB) before even reading the file.
- **Bug fix, found while wiring this up:** `handleFileChange`/`handleSendChat` (`CheckMyLeasePage.tsx`) and `send` (`RouterChat.tsx`) were calling the shared `reportError` (which trips the single app-wide `ErrorBoundary` wrapping all of `<Routes>`) *in addition to* already showing the error inline — so any error, including a clean guardrail message, replaced the ENTIRE page with the generic "Something went wrong" fallback. Removed the redundant `reportError` call in those three spots (kept it everywhere else, e.g. initial mount-level fetches, where there's no inline alternative). `FindHousingPage.tsx`'s `handleParse`/`handleRunMatch` had no inline error display at all before this — added a `parseError` state shown under the search box instead of calling `reportError`.
- Admin page: new 4th tab **"Token Usage"** (`Gauge` icon) — two side-by-side cards (Last 24h / All time) via `LwAgentRun.usageSummary`, each showing total runs, total tokens, quota-rejection count, and a per-agentType table. Fetched on mount alongside the existing routes/Bedrock status calls, with a manual Refresh button.
- Also fixed 3 more instances of the same broken-arrow-glyph bug from the earlier visual-polish pass (a literal `→` character rendering as a missing glyph box) that this work surfaced: `AdminPage.tsx`'s data-source `nextAction` line (now a Lucide `ArrowRight` icon) and sample-record string (now `->` ASCII, since it's inside a JS string constant, not JSX), and `PlanMyCommutePage.tsx`'s tight-transfer warning (now an inline `ArrowRight` icon).

### Verified
- **Backend-verified** via `runJsOnLiveApp`: `UsageGuard.assertTextLength`/`assertUploadSize`/`assertUnderDailyLimit` all throw the expected messages at their boundaries; `LeaseWiseLlmClient.complete` returns real `{text, totalTokens}` (confirmed `usage.total_tokens` is present on the platform's `default-completions` client response); `LeaseClauseClassifier.classify` populates `tokensUsed` (1123 for a real clause); `LeaseChat.ask` end-to-end against the real `ParkPlaza_34_Residential_Lease_2026-27.pdf` document logged `tokenCount: 8528`; `HousingMatchEngine.parseNlQuery` end-to-end logged `tokenCount: 435` on a new `match`-type `LwAgentRun`; `RouterAgent.ask` end-to-end (commute intent) logged `tokenCount: 886`; `LwAgentRun.usageSummary(24)` / `(null)` both return correctly-shaped aggregates (confirmed it's a global/all-student aggregate by design, not per-student — a per-student spot-check via direct `Filter.eq('student.id', ...)` showed the real demo account's `lease_review` count is 1/5 used today, not exhausted). `isValidationComplete` / `issuesForPkg` clean.
- **Built:** `npm run build` (lint + tsc + vite build) passes clean after every batch of edits.
- **UI-verified (partial):** Home page confirmed dark-themed and fully rendering in a fresh Playwright session. Admin page rendered correctly ONCE with the new "Token Usage" tab button visible in the tab bar (screenshot taken, not saved) — further attempts to click into the tab hit the same pre-existing Playwright-session 401/latched-`ErrorBoundary` flakiness documented earlier in this file, so the tab's actual card contents (the two usage-summary cards) are backend-verified only, not click-through UI-verified. Recommend checking Admin → Token Usage in your own logged-in tab.

### Known follow-ups not done (flagged, not fixed, out of scope for this pass)
- `HousingMatchEngine` and `RouterAgent` are not listed in ANY of the three `metadata/Role/*.json` permission files (unlike every other LLM-calling type) — possibly means Student/JudgeDemo can't call them at all (a pre-existing, unrelated ACL gap, not re-verified this session).
- `LwAgentRun.usageSummary` is readable by any role with `LwAgentRun:read` (Student and JudgeDemo both have it already) — it's a global aggregate with no PII, so left as-is, but note it's not Admin-exclusive at the ACL level.
- Quotas are per-`LwStudent.id`, and every page still hardcodes the same `DEMO_STUDENT_ID` for all visitors (no real multi-tenancy) — so today the quotas effectively bound "the whole deployed app," not a true per-visitor limit. That's the same underlying gap flagged in the earlier production-readiness review; real per-user quotas need real per-user identity first.

## Push to GitHub main (this session)

Phases 0-2 were committed and pushed to `origin/main` (commit `8ff6055`).
Rebased cleanly on top of the user's own direct commits (PITCH.md, Building
Reports feature — root-level files only, no overlap with `pkg2d5160e6/`).

**Deliberately excluded from the push** (left as uncommitted local changes,
Phase 3 in progress): `LeaseWiseLlmConfig`/`LeaseWiseLlmClient` (Bedrock BYO
LLM), `PiiRedactor`, `LeaseClauseSplitter`, `LeaseDocTextExtractor`,
`RuleRetriever`, `LeaseClauseClassifier`, `MissingDisclosureDetector`,
`LeaseDocumentProcessor`, `LeaseChat`/`LeaseChatAnswer`, `LeaseEvalRunner`,
the `leasedocs_312` Python runtime metadata, the Phase-3 permission lines in
the three `metadata/Role/*.json` files, and the full (non-placeholder)
`AdminPage.tsx`/`CheckMyLeasePage.tsx`. The committed versions of the Role
JSONs and those two pages are trimmed to their pre-Phase-3 (Phase 2) form so
`main` still builds and type-checks cleanly on its own.

**Phase 3 status (verified via `runJsOnLiveApp`, uncommitted):** the full
pipeline works end-to-end — `LeaseDocumentProcessor.processUpload`/
`processPlainText` → `PiiRedactor.redact` → `LeaseClauseSplitter.split` →
per-clause `RuleRetriever.retrieveCandidates` + `LeaseClauseClassifier.classify`
→ `LeaseFinding` rows, plus `MissingDisclosureDetector` for whole-document
missing-disclosure findings. `LeaseChat.ask` answers with correct rule
citations and escalates to Student Legal Services when appropriate.
`LeaseEvalRunner.runLeaseEvalCases()` scores 24-25/25 (96-100%, LLM-judge has
some run-to-run variance), 0 hallucinated citations, red precision/recall
both ~0.92-1.0 — meeting the Admin page's ≥90%/0-hallucination deploy gate.
Fixed one near-miss retrieval gap by adding more `matchHintsJson` phrases to
`MI-TRA-NO-MITIGATION` (data-only change, re-upserted live, not yet synced
back into the `data/LeaseRule/rules.json` seed... actually it was edited in
place in `data/LeaseRule/rules.json` and merged live).

## Phase 6 — Hardening + staging deploy (in progress, added 2026-12-08 later session)

### ⚠️ Found mid-session: branch silently switched away from `main`
Git checked-out HEAD moved from `main` to a branch called `nonC3` on its own
between two of my commands (confirmed via `git reflog` — not something I
ran). A third branch, `workspace/<uuid>`, also exists. There's also an
untracked `standalone/` directory at the repo root (a separate web+server
project, unrelated to `pkg2d5160e6`) — almost certainly what the `nonC3`
branch is for, and almost certainly the other concurrent session's work
(see the earlier "concurrent editing" note). **Always run `git branch
--show-current` immediately before committing** — don't assume you're still
on `main` just because you were a few commands ago. If you find yourself on
`nonC3` (or anything but `main`) with a real commit on it,
`git checkout main && git cherry-pick <sha>` recovers cleanly. Left
`standalone/` and the extra branches alone — not mine to touch.

### New: saved/favorited listings
- `LwSavedListing` entity (student × listing, `@db(unique=['student, listing'])`
  **composite** index as a single comma-joined string at the type level —
  `unique=['student','listing']` as two separate field names would create
  two separate unique indexes instead, not what "composite" means here).
  Reciprocal collections added: `LwStudent.savedListings`, `LwListing.savedBy`.
- No custom service type — the frontend calls the standard `create`/`remove`
  CRUD actions directly (per `c3-crud` convention for a thin join row).
- `FindHousingPage.tsx`: heart-icon `SaveButton` on every listing card
  (browse grid + ranked results), plus a "Saved (N)" filter chip in the
  header that hides everything else.
- Seeded `data/LwSavedListing/saved_listings.json` — 3 rows for
  `seed_student_judge_demo` (Kerrytown, Burns Park, Lower Town/Broadway),
  satisfying the Phase 6 judge_demo-preload spec item.

### New: `DemoResetService.resetJudgeDemo()` ("Reset Demo" admin action)
Deletes `LwMatchRequest`/`LwMatchResult` and `LwCommuteProfile` rows for
`seed_student_judge_demo`, deletes any `LeaseDocument` **except** one whose
`originalFilename` starts with `ParkPlaza_34` (the one canonical,
already-LLM-analyzed demo lease — not cheaply regenerable, so never
deleted), then calls `C3.pkg().upsertAllSeed()` to restore the student
profile/schedule/saved-listings to their shipped values. Wired into Admin →
Data Sources as a "Reset Demo" card with a `window.confirm` guard. Verified
via `runJsOnLiveApp`: injected 1 fake match request + used the 9 stale
commute profiles already sitting in the DB from earlier testing as a live
test — reset correctly deleted all 10 while preserving the 1 canonical
lease doc and all 3 saved listings.

### ACL gap fixed (flagged in an earlier session, now fixed)
`HousingMatchEngine` and `RouterAgent` had **zero** permission entries in
any of the three `metadata/Role/*.json` files, despite being core,
user-facing features. Added `read`+`write` / `write` respectively to
Student, JudgeDemo, and Admin. Also added `LwSavedListing` (read/write/delete)
to all three, and `DemoResetService:write` to Admin only. Swept every
`c3Call(...)` site in `ui/react/src` against the three role files afterward
to confirm no other gaps exist.

### Also fixed: stray corruption in `scripts/generate_seed_data.py`
Found an uncommitted, unexplained stray `ontinu` inserted mid-line (broke
Python syntax). Not something I typed; reverted with `git checkout --` since
it was pure corruption with no intentional content. If this recurs, it may
be worth asking whoever/whatever is concurrently editing this workspace
about it.

### New: `RUNBOOK.md` (repo root)
Deploy / upgrade / rollback (via `env.upgradeAppById`, not stop+reconfigure)
/ key rotation (points at the existing secure Admin fields, never a config
file) / per-external-source outage playbook (what falls back automatically
vs. what still needs a human) / the Phase 6 scripted smoke test script
(login → commute → lease upload → match → router multi-step) / how to use
"Reset Demo" between runs / who-can-do-what role summary.

### New: `/architecture` one-page view for judges
`ArchitecturePage.tsx`, new nav item (last position, `Network` icon).
**Deliberately zero backend calls** — purely static — so it loads instantly
with no spinner, matching the master prompt's "show judges for 20 seconds"
framing. Four sections: Agents (Router/Housing Match/Lease/Commute, each
with trigger + types it calls + one-line behavior note), Data model (types
grouped into Housing/Lease/Commute/Platform columns), External data sources
(condensed status+fallback table, points to `RUNBOOK.md` for detail), and
Guardrails (PII redaction, UsageGuard quotas, the eval deploy gate, role ACLs).
**UI-verified** (not just backend-verified) via Playwright with 0 console
errors and the full expected content confirmed in the snapshot — the first
fully-clean UI verification this project has had, precisely because the
page makes no `c3Call` at all and so can't hit the recurring Playwright-session
401/flaky-auth issue documented earlier in this file.

### Still not done this pass (Phase 6 items remaining)
- Ops dashboard: agent latency p50/p95 (have raw `LwAgentRun.latencyMs`,
  not yet aggregated into percentiles), eval-score trend over time (no
  history stored — `LeaseEvalRunner` results aren't persisted anywhere,
  only returned to the caller), active-user count.
- Accessibility pass (keyboard nav, contrast, screen-reader labels) and a
  mobile layout check — not started.
- "Promote to staging, run the eval gate, then the scripted smoke test" —
  needs the user's staging env name + who should get access first (the
  master prompt's own Phase 6 prompt says to ask for this before building);
  not done pending that answer.
- Global circuit breakers per external source (per-student quotas exist via
  `UsageGuard`; no cross-student/global breaker yet).

### Ops dashboard additions (latency percentiles, eval history, active users)
- `LwAgentRun.usageSummary` now also returns `latencyP50Ms`/`latencyP95Ms`
  (nearest-rank percentile over the window's `latencyMs` values — plain JS
  array sort, not a C3 collection, so `.sort()` is safe there) and
  `activeStudentCount` (distinct `student.id` seen). Admin → Token Usage
  cards show 6 stat tiles now instead of 3.
- New `LeaseEvalRun` entity: one persisted row per `LeaseEvalRunner.runLeaseEvalCases()`
  call (written automatically at the end of that method, inside a try/catch
  so a persistence failure never breaks the eval response itself). Admin →
  Eval Results now has an "Accuracy trend" table below the live run card,
  fetched directly (`c3Call('LeaseEvalRun','fetch',...)` — no custom method
  needed, same "thin row, standard CRUD" pattern as `LwSavedListing`),
  refetched after every new run.
- Verified via `runJsOnLiveApp`: `usageSummary(null)` on real data returned
  `latencyP50Ms: 93000, latencyP95Ms: 354000` (the lease_review pipeline's
  many classification calls, consistent with reality) and
  `activeStudentCount: 1`. Ran the real 25-case eval once end-to-end:
  96% accuracy (24/25, within the previously-documented run-to-run LLM-judge
  variance), 0 hallucinated citations, and confirmed exactly one new
  `LeaseEvalRun` row was created.
- `npm run build` clean, no `Pkg.Issue` entries.

### Accessibility pass (partial — icon-only buttons + range inputs)
Added `aria-label` (and `aria-pressed`/`aria-valuetext` where applicable)
to every icon-only `<button>` that was missing one: RouterChat's send
button and 👍/👎 feedback buttons, Find Housing's clear-search button,
compare-row remove button, and the save/heart toggle, Check My Lease's
delete-document and send-chat buttons, and the 4 housing-match weight
sliders (`<input type="range">`, which needs its own `aria-label` — a
sibling `<span>` isn't programmatically associated with it). Scanned
Plan My Commute, Admin, Home, and SideNav too — their buttons all already
have visible text alongside any icon, so no changes needed there.
**Not done**: a full keyboard-nav walkthrough, contrast audit, or a mobile
layout check (Phase 6 item 6) — this pass only covered the specific
icon-only-button gap, not the whole accessibility checklist.

## Phase 6 continued — global circuit breakers (+ a real bug they immediately caught)

### New: `CircuitBreaker` / `CircuitBreakerState` (Phase 6 item 1, the part `UsageGuard` doesn't cover)
`UsageGuard` limits a *student's* call volume; `CircuitBreaker` tracks a
*source's* health regardless of who's calling. `CircuitBreakerState` is one
row per source name (`google_routes`, `census_geocoder`, `nominatim`);
`CircuitBreaker.isOpen(source)` / `.recordSuccess(source)` / `.recordFailure(source)`
are the only three entry points. 3 consecutive failures trips a source
open for 5 minutes; after the cooldown, `isOpen` returns `false` once
(a "half-open" probe) and that call's own record* decides whether it
re-closes or reopens with a fresh cooldown. Wired into `RoutePlanner.tryLiveRoute`
(google_routes) and `GeocodingService.geocodeAddress` (census_geocoder,
nominatim) — both already had a fallback tier; the breaker just stops them
from attempting a doomed live call on every single request once a source
is confirmed down. Admin → Data Sources now shows a "Circuit Breakers" card
(fetches `CircuitBreakerState` directly, same thin-row pattern as
`LwSavedListing`/`LeaseEvalRun` — no custom read action, avoiding the
entity-array-return-truncation risk entirely).

**ACL note**: `CircuitBreaker`'s actions are called from `RoutePlanner.plan()`
(no `@action` itself, so not independently checked) and `GeocodingService.geocodeAddress`
(is `@action`) — but the ACL check that matters is on `CircuitBreaker`'s
*own* `@action`s, checked against whichever role is driving the call chain
at that moment (Student/JudgeDemo via Commute Planner, Admin via the
geocoding backfill button). Granted `CircuitBreaker:read`+`:write` to all
three roles; `CircuitBreakerState:read` to Admin only (for the UI panel).

### 🐛 Real bug found and fixed: Google Routes live tier was silently broken
Testing the breaker immediately tripped `google_routes` open with 3 real
consecutive failures. Root cause: `GoogleRoutesClient.computeRoutes`'s
`requestBody: !json` parameter had no `@rest` annotation, so the platform's
default single-body-param behavior wrapped it as `{"requestBody": {...}}`
— Google's API responded `400 INVALID_ARGUMENT: Unknown name "requestBody"`.
**This means every commute calculation since Phase 2 had been silently
running on the `fallback` tier even though `GoogleRoutesConfig.isConfigured()`
was `true` and the Admin page said "Connected — commute estimates use live
tier."** The `try { } catch { fall back }` swallowed the error cleanly, so
nothing ever surfaced it until a circuit breaker started counting failures.
**Fix**: added `@rest(doNotUseParameterName=true)` to the `requestBody`
parameter (`Ann.Rest#doNotUseParameterName`: "Excludes parameter name from
the request body") — sends the value directly as the raw HTTP body instead
of wrapping it in a key. Verified with a direct `GoogleRoutesClient.computeRoutes`
call: now returns a real `200` with actual route data (previously `400`).
Re-ran `CommuteCalculator.computeForStudentAndListing` end-to-end:
`dataTier` is now `"live"` with a real `20`-minute transit duration, where
it was silently `"fallback"` before. **Lesson for next time**: a single
unannotated `json` body parameter on an outbound `@rest` method gets
wrapped as `{"<paramName>": <value>}`, not sent raw — use
`@rest(doNotUseParameterName=true)` whenever the parameter's value IS the
whole intended body.

### Verified
- `CircuitBreaker` state machine tested directly: 2 failures stays closed,
  the 3rd trips it open, a success immediately closes it and resets the
  counter.
- `npm run build` clean, no `Pkg.Issue` entries.
- Ran `DemoResetService.resetJudgeDemo()` afterward to leave the demo
  account's commute-profile cache clean (the canonical lease and 3 saved
  listings were untouched, as designed).

## Phase 6 continued — mobile layout check (Phase 6 item 6)

### Real bug found and fixed: no responsive mobile nav at all
Screenshot-verified at a 375×667 (phone-sized) viewport: the fixed `w-56`
`SideNav` ate roughly half the screen and every page's content was
clipped/truncated on the right with no way to see or dismiss the sidebar —
this directly contradicts the master prompt's own Phase 6 acceptance
criterion ("a fresh @umich.edu user on a **phone** can sign up and use all
three features on staging").

**Fix** (kept the existing bespoke `SideNav.tsx` — did not migrate to the
design system's `SideNavPanelV2` primitives, to avoid risking the
already-established desktop visual polish from an earlier session for a
system I hadn't used before):
- `SideNav.tsx` now takes `mobileOpen`/`onRequestClose` props. At `md:` and
  up it's unchanged (`md:static md:w-56 md:translate-x-0`, always visible).
  Below `md:`, it's a `fixed inset-y-0 left-0 z-50` drawer that starts
  `-translate-x-full` (off-screen) and slides in to `translate-x-0` when
  open, with a `fixed inset-0 bg-black/50` backdrop button (click-to-close)
  rendered only when open. Added a close (`X`) button next to the logo,
  visible only on mobile (`md:hidden`). Every `NavLink` now also calls
  `onRequestClose` on click, so picking a destination auto-closes the drawer.
- `App.tsx` now owns `mobileNavOpen` state and renders a compact top bar
  (`flex md:hidden` — hidden at `md:` and up, where the full sidebar is
  already visible) with a hamburger (`Menu` icon) button that opens the
  drawer, plus the logo/title.

### Verified
- **UI-verified** via Playwright screenshots at 375×667: before the fix,
  content was visibly clipped with no nav access; after, a clean top bar +
  full-width content, and clicking the hamburger visually opens the drawer
  with the backdrop dimming the page behind it; clicking a nav link
  navigates AND closes the drawer (confirmed on Find Housing, which also
  surfaced the pre-existing, already-documented stale-401 ErrorBoundary
  state — unrelated to this change).
- **UI-verified** at 1280×800 (desktop) with a genuine fresh page load
  (`about:blank` → target URL, since a same-document hash-only
  `page.goto()` does NOT force React to remount, and can show a stale
  previous page's crashed `ErrorBoundary` state — this is the pre-existing
  issue already documented earlier in this file; the first "desktop looks
  broken" screenshot taken right after this fix was exactly that artifact,
  not a regression): layout is pixel-identical to before this change.
- `npm run build` clean.

### Still not done (Phase 6 item 6 remainder)
A full keyboard-only navigation walkthrough and a contrast ratio audit —
only the specific "phone-sized viewport" failure was targeted and fixed
this pass.
