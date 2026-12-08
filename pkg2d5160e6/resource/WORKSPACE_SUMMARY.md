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
- **Phase 2:** ✅ Commute Planner — RoutePlanner (Google Routes live tier + zone/straight-line fallback), geocoding backfill, CommuteCalculator (leave-by, gap analysis, tight-transfer warnings, weekly/semester totals), `.ics` import/export, Admin secure key input
- **Phase 3:** ⬜ Lease Agent (upload pipeline, PII redaction, clause classification, eval)
- **Phase 4:** ⬜ Housing Match (RentCast ingest, scoring, NL search)
- **Phase 5:** ⬜ Unified Assistant (router agent)
- **Phase 6:** ⬜ Hardening + staging deploy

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
