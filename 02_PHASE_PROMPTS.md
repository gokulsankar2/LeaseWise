# Phase prompts: paste each one into C3 Code when the previous phase is done

Each prompt assumes the master prompt (`01_MASTER_PROMPT.md`) is already in the conversation. Every phase ends with C3 Code reporting four things: what was built, a 60-second test, what's stubbed, and what comes next.

---

## Phase 1: Foundations

```
Phase 1: Foundations. Before starting, ask me up to 5 questions (with defaults) about anything that's still my call.

Build:
1. Create the C3 Types from the master prompt's data model. Show me the final type list and relationships as a short table before generating everything.
2. Auth + RBAC (roles: student, admin, judge_demo) and row-level security so a student can only read their own Schedule, Lease, LeaseDocument, MatchRequest, CommuteProfile.
3. dev + staging environments with separate secrets. Put API keys in the secret store.
4. Seed loaders for every file in /data (listings_sample.json, um_buildings.json, sample_schedule.json, lease_rules_michigan.json, zone_travel_fallback.json). Every seeded record gets provenance = "sample_seed".
5. A connector smoke test for each external source (RentCast, HUD FMR, Census Geocoder, Nominatim, Magic Bus, TheRide GTFS static, TheRide GTFS-RT, routing provider). Output a status table: source | status (OK / NEEDS_KEY / BLOCKED / ERROR) | latency | sample record | next action.
6. An AuditEvent written on every document read/write and every admin action.

Acceptance: I can log in as judge_demo on staging, see seeded data counts per Type, and see the connector status table on an Admin > Data Sources page.
```

---

## Phase 2: Commute and Schedule Planner

```
Phase 2: Commute & Schedule Planner. Ask me up to 5 questions first (routing provider, buffers, min useful home time, etc.) with your recommended defaults.

Build:
1. Geocode every CampusBuilding (Census Geocoder → Nominatim fallback). Compare against the approximate lat/lng in um_buildings.json and flag any building that moved > 150 m for my review. Never overwrite silently.
2. Schedule ingestion: parse .ics (handle RRULE weekly recurrences, EXDATE, timezone America/Detroit), manual entry form, and sample_schedule.json. Map each meeting's location string to a CampusBuilding (fuzzy match on building code/name; ask the user when ambiguous).
3. Routing service interface `RoutePlanner.plan(origin, destination, arriveBy, mode)` with a provider implementation (OTP or Google Routes) and a fallback implementation using zone_travel_fallback.json + straight-line walk estimates (1.3 m/s × 1.3 detour factor). Each result carries tier = live | historical | scheduled | fallback.
4. Leave-by calculator (formula in master prompt) using p85, plus a backup route.
5. Gap analyzer: for every gap between consecutive meetings on the same day, compute time_at_home, decision, and explanation. Also flag tight transfers between back-to-back meetings with estimated miss probability.
6. Weekly + semester commute totals (use term dates from the schedule).
7. Real-time poller for Magic Bus + TheRide GTFS-RT writing ArrivalPrediction snapshots (30–60 s during service hours, exponential backoff, idempotent). Hourly job aggregates TravelTimeStat p50/p85 by route/stop/hour/weekday. If there's no history yet, use scheduled + configurable delay buffer.
8. UI: Plan My Commute page (weekly calendar with leave-by chips, go-home indicators, tight-transfer warnings, totals, data-tier badges, TheRide attribution), and .ics export with "Leave now" alerts.
9. Run data/eval/commute_eval_cases.json and show results.

Acceptance: with the judge_demo schedule and a North-Campus address vs. a Kerrytown address, I can see different leave-by times, go-home decisions, and weekly hours, and every number says which data tier it came from.
```

---

## Phase 3: Lease Red-Flag Agent and Lease Chat

```
Phase 3: Lease Agent. Ask me up to 5 questions first (retention period, what to redact from my real lease for the demo, OCR needs, etc.) with defaults.

Build:
1. Upload (PDF/DOCX/image) → encrypted LeaseDocument owned by the user. OCR when there's no text layer.
2. PII redaction pass BEFORE any LLM call (names, emails, phones, signatures, account numbers, specific unit numbers). Show the user a redaction preview and let them add/remove redactions.
3. Clause segmentation preserving section numbers and page/line anchors → LeaseClause records.
4. Classification: for each clause, retrieve candidate rules from LeaseRule (embedding + keyword), then an LLM judge returns strict JSON:
   {clause_id, label: "standard"|"advisory"|"likely_unenforceable", rule_ids: [..], explanation_plain_english, confidence: 0-1, suggested_questions: [..], suggested_edit}
   Validate: every rule_id must exist in LeaseRule, otherwise drop the citation and lower confidence. Never output a statute that isn't in the library.
5. "Missing required item" detector: run the rules with type = "required_disclosure" across the whole lease (e.g., Truth in Renting Act notice, security-deposit notices).
6. Lease Summary card (rent, deposit, term, fees, renewal, sublet, guests, entry, repairs, utilities, move-out charges, early termination).
7. Lease Chat agent (use the system prompt in 03_AGENT_SYSTEM_PROMPTS.md): grounded only in this lease's clauses + the rule library; every answer quotes and links clauses; refuses to be a lawyer; links U-M Student Legal Services on 🔴 items.
8. Eval harness over data/eval/lease_eval_cases.json AND data/sample_lease_redflags.md (expected findings listed at the bottom of that file). Report accuracy, precision/recall on 🔴, and hallucinated-citation count. Wire it into the staging deploy gate (fail if accuracy < 0.90 or hallucinated citations > 0).
9. UI: Check My Lease page with clause list, filters, click-to-highlight in the document viewer, chat docked right, "Delete my document" button.

Acceptance: uploading sample_lease_redflags.md finds every 🔴 item listed in its answer key with correct citations; uploading my real lease produces a summary and findings with zero PII sent to the LLM (show me the redacted text that was sent).
```

---

## Phase 4: Housing Match Agent

```
Phase 4: Housing Match. Ask me up to 5 questions first (scoring weights, which listing sources are live yet, roommate matching now or later) with defaults.

Build:
1. Listing ingestion:
   a. RentCast /listings/rental/long-term for Ann Arbor, MI on a daily schedule (respect free-tier limits: cache, dedupe by address+unit, store ListingSnapshot history for price changes).
   b. User import: paste a listing URL or text → LLM extracts fields → user confirms → provenance = user_upload.
   c. Sample listings from listings_sample.json (labeled SAMPLE).
   d. Link-out card to offcampushousing.umich.edu (official U-M listings). Do not scrape it unless an API/feed is confirmed and permitted.
2. Geocode every listing; compute CommuteProfile per (student, listing) lazily and cache it; invalidate when the schedule changes.
3. HUD FMR benchmark for Ann Arbor MSA (FY2026 revised) by bedroom count, stored as MarketRentBenchmark. Price flag: > 1.25 × FMR-per-bedroom-adjusted or > 1.3 × local median = "above market"; < 0.6 × local median = "suspiciously low, possible scam".
4. True Monthly Cost = rent + utilities estimate (use listing data if present; else configurable defaults per bedroom; label as estimate) + amortized fees + parking.
5. Scoring: hard filters → weighted score (cost, commute burden, lease risk if known, amenity fit). Sliders for weights. "Explain this ranking" with per-component contributions.
6. NL search: the agent converts my sentence into a structured MatchRequest, shows the parsed filters as editable chips, then runs. Never use protected characteristics or proxies.
7. Compare view for 2–3 listings: cost breakdown, commute per weekday, go-home opportunities, lease flags.
8. UI: Find Housing page with map + list, source badges (LIVE / USER / SAMPLE), price flags.

Acceptance: with the judge_demo schedule, the ranking changes visibly when I move the commute-weight slider, and the compare view shows the cheaper listing costs more hours per semester.
```

---

## Phase 4.5: Building Reports (verified renter reviews)

```
Phase 4.5: Building Reports (Feature D in the master prompt). Ask me up to 5 questions first, with defaults:
- the minimum-review threshold (default 3)
- the comment length limit (default 600)
- whether self-reported (non-lease-verified) reviews are allowed (default: yes, with a badge)
- the review age cutoff for summaries (default 4 years)
- who can moderate (default: admin role only)

Build:
1. Property normalization: geocode and standardize every address (Census Geocoder), then link Listing, Lease and Review records to one Property. Unit numbers are stored on the lease only, never shown on a Property.
2. Verification: a "lease-verified" badge when the reviewer has a Lease for that Property (from Phase 3); otherwise "self-reported" with an @umich.edu account and a confirmed lease term. One review per student, per property, per lease term.
3. Structured review form (the questionnaire in the master prompt), plus one optional comment of up to 600 characters. Mobile-first and under 2 minutes to complete.
4. Review Moderation agent (system prompt in 03_AGENT_SYSTEM_PROMPTS.md):
   - runs on every comment before it's published
   - returns publish / hold / reject, with reasons and suggested edits
   - holds go to an Admin > Moderation queue
   - the reviewer sees the reason and can edit and resubmit
   - every decision is logged in AuditEvent
5. Privacy threshold: a Property shows NOTHING until it has at least 3 published reviews. Below that, show the privacy explainer empty state ("1 of 3 reviews needed…"). Show only aggregates and year ranges, never reviewer identity.
6. Building Report Summarizer agent (system prompt in 03_AGENT_SYSTEM_PROMPTS.md):
   - writes 3–5 takeaways computed from stored answers
   - each takeaway cites the review IDs and counts behind it
   - a validator rejects any takeaway whose numbers don't match the data
   - cache the result in BuildingReport and refresh it when a new review is published
7. Abuse controls: per-user rate limits, a duplicate-text detector across accounts, a "Report this review" button, and one landlord reply per review (only after admin verifies the landlord).
8. Integration:
   - a "Renter experience" score component in Match, with a weight slider
   - a Building Report badge on listing cards
   - router intent "reviews"
   - a post-lease-upload prompt: "Lived here before? Leave a 2-minute review"
9. Load data/sample_reviews.json into judge_demo only (provenance = sample_seed, SAMPLE badge on every review and on the report).
10. Run data/eval/review_moderation_cases.json. Wire it into the deploy gate: moderation accuracy must be at least 0.90, and there must be 0 published comments containing personal info or private names.

Acceptance:
- The SAMPLE property in judge_demo shows a full Building Report whose takeaways match the raw answers.
- A real address with 1 review shows the privacy empty state.
- Submitting a comment that names a staff member or includes a phone number gets held, with an explanation.
```

---

## Phase 5: Unified Assistant (Router)

```
Phase 5: Unified Assistant. Ask me any remaining questions first.

Build:
1. Router agent (system prompt in 03_AGENT_SYSTEM_PROMPTS.md) that classifies each message into match / lease / commute / multi-step / out_of_scope and calls the specialist agents as tools.
2. Multi-step plans, e.g. "Compare these two apartments for my schedule and check the lease on the cheaper one" → Commute(A), Commute(B), Match.compare, Lease.analyze(cheaper). Show the plan steps live as they run.
3. Shared, per-user context: profile, schedule, saved listings, uploaded leases. No cross-user context ever.
4. Chat bar on every page; deep links from chat answers into the relevant page (e.g., click a lease finding to open it highlighted).
5. 👍/👎 feedback on every answer stored on AgentRun.

Acceptance: the multi-step example works end to end on judge_demo in under 30 seconds with a visible step trace.
```

---

## Phase 6: Hardening, staging deploy, and demo mode

```
Phase 6: Hardening & Staging. Ask me for the staging URL/name and anyone I want to give access to.

Build:
1. Per-user rate limits on LLM calls and external APIs; global circuit breakers per external source.
2. Degraded mode: every external source has a cached/fallback path and a stale-data banner naming the source and last-sync time.
3. Ops dashboard: per-source health (last success, error rate), agent latency/cost p50/p95, eval scores over time, active users.
4. RUNBOOK.md: deploy, rollback, rotate keys, what to do if Magic Bus / RentCast / LLM is down.
5. judge_demo account preloaded: sample student, schedule, 3 saved listings, one analyzed sample lease. "Reset demo" admin button.
6. Accessibility pass (keyboard nav, contrast, screen-reader labels) and a mobile layout check.
7. Promote to staging, run the eval gate, then a scripted smoke test: login → commute plan → lease upload → match search → router multi-step. Report pass/fail per step.
8. A one-page "Architecture" view in the app (Types, agents, data sources, jobs) that I can show judges for 20 seconds.

Acceptance: a fresh @umich.edu user on a phone can sign up and use all three features on staging; judge_demo works with Wi-Fi APIs disabled (fallback tier).
```
