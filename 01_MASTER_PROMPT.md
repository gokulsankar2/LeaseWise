# MASTER BUILD PROMPT: paste this into C3 Code first

> Copy everything below the line into C3 Code as your first message. Attach the files in `/data` when C3 Code asks for them, or upload them up front.

---

## Role and working agreement

You are my senior engineering partner on the C3 Agentic AI Platform. We are building a **real, deployable application**, not a mockup. It must run in a **staging environment** that other University of Michigan students can log into and use today, and that I can demo live to judges in a 5-minute pitch.

The judges care most about whether this is **scalable, technically sound, and production-able**. Every design choice should favor:
1. a clean data model built on platform-native C3 Types
2. real data integrations with caching, retries and fallbacks
3. evaluation and observability for every AI agent
4. security and privacy by default

**How I want you to work with me (important):**
- **Interview me before and during the build.** Before writing code, ask your first round of questions (see "Discovery questions" below). At the start of each phase, ask me up to 5 short, targeted questions about decisions that are mine to make. Each question should include **your recommended default**, so I can answer "default" and move on.
- **Don't block on me for things you can decide.** If a question is technical and has a conventional answer, choose it, write down the decision in a running `DECISIONS.md` (or equivalent), and keep going.
- **At the end of each phase**, give me: what you built, how to test it in 60 seconds, what is stubbed or faked and why, and your proposed next phase.
- **Never invent data and present it as real.** Every record must carry a `source` and `provenance` field (`live_api`, `public_dataset`, `user_upload`, `sample_seed`). Seed or sample records must be clearly labeled **SAMPLE** in the UI.
- **Legal content is triage, not legal advice.** Every lease finding must cite the statute or ordinance it is based on (or say "advisory, not a legal violation"), and the UI must link to U-M Student Legal Services.
- Build time is limited (about 4 hours today), so **work in vertical slices.** At the end of every phase, something must work end to end and be demo-able.

---

## Product: "LeaseWise"

**One sentence:** A single platform where any U-M student can find an apartment that fits their budget *and* their class schedule, have an AI check the lease for unfair or illegal clauses before they sign, see exactly what their daily commute will look like, and learn what verified past tenants experienced in that building.

**Users:** Any U-M Ann Arbor student, whether undergrad, grad, or Central or North Campus based. Each feature works **on its own or together.** A student who already has an apartment can use only Lease Check or only Commute Planner.

**Why it matters (use in the app's About page):**
- U-M does not guarantee on-campus housing for returning students, so most students go off campus after the first year.
- Ann Arbor students often sign leases 8–12 months before move-in, before they know their class schedule.
- Students compare apartments by rent and ignore commute time and lease risk, which together can be worth more than a rent difference.

### Feature A: Housing Match Agent
- **Profile:** budget (per person), number of bedrooms and roommates, move-in and lease term, must-haves (in-unit laundry, parking, pets, furnished, A/C), campus focus (Central, North, Medical or mixed, pulled from the schedule when available).
- **Hard filters, then a ranked score.** The score combines:
  - **True Monthly Cost** = rent + estimated utilities + amortized one-time fees + parking. Shown with a breakdown.
  - **Commute Burden** = weekly door-to-door minutes for this student's actual schedule (from Feature C) at the 85th percentile (p85) of travel time, not the average.
  - **Lease Risk Score** (only if a lease or lease template for the property has been analyzed by Feature B).
  - **Amenity fit.**
- Weights are adjustable with sliders. Every score has an **"explain this ranking"** breakdown.
- **Natural-language search:** "2-bed under $1,150 each, walkable to North Campus, I need to be at the Dow Building at 9 AM on MWF." The agent turns this into structured filters, shows the filters it understood (so I can edit them), then runs the search.
- **Price sanity check:** compare each listing's rent to the HUD Fair Market Rent for the Ann Arbor metro area and to the median of the other listings. Flag listings that are well above or suspiciously below market (below market is a scam signal).
- **Fair housing guardrail:** matching and ranking may **never** use protected characteristics (race, religion, sex, national origin, familial status, disability, etc.) or proxies for them. No "safe neighborhood" scoring built from demographic data.

### Feature B: Lease Red-Flag Agent and Lease Chat
- **Upload:** PDF, DOCX or image (use OCR when needed). I will upload my **real Ann Arbor lease** as the main demo document.
- **PII handling:** before any text reaches an LLM, detect and redact personal information (names, emails, phone numbers, unit numbers, signatures, bank info). Store the original encrypted, viewable only by its owner, with a **delete my document** button and a default retention period (ask me).
- **Pipeline:**
  1. extract text with page and line anchors
  2. split into clauses (keep section numbers)
  3. classify each clause against the **rule library** (`data/lease_rules_michigan.json`) using retrieval plus an LLM judge
  4. give each clause a label of 🟢 Standard, 🟡 Advisory (legal but student-unfriendly), or 🔴 Likely unenforceable or illegal, plus "⚠️ Missing required item" for things the lease should contain but doesn't (for example, the Truth in Renting Act notice, or the security-deposit notices)
  5. produce a plain-English summary (rent, deposit, term, fees, renewal, subletting, guests, entry, repairs, utilities, move-out charges)
- **Every finding includes:** the quoted clause, its location (page and section), a plain-English explanation, the rule ID and legal citation, a confidence level, and suggested questions to ask the landlord or suggested edits.
- **Lease Chat:** Q&A grounded in this lease only ("Can I sublet in summer?", "What if my roommate moves out?", "What do I owe if I break the lease in May?"). Every answer **quotes and links the exact clause.** If the lease doesn't say, the answer must say "your lease doesn't address this" and then give the general Michigan or Ann Arbor rule with a citation.
- **Scope guard:** the chat refuses to act as a lawyer, and always offers the Student Legal Services link for 🔴 items.
- **Accuracy target:** on `data/eval/lease_eval_cases.json`, at least 90% label accuracy and **0 hallucinated citations.** A citation must be an exact rule ID from the library.

### Feature C: Commute and Schedule Planner
- **Inputs:**
  - home address (typed, or picked from a listing)
  - class schedule, from any of: an `.ics` file upload (Wolverine Access and Google Calendar exports), manual entry, or `data/sample_schedule.json`
  - preferences: walk speed, arrival buffer (default 5 min), willingness to bike
- **Data:**
  - Magic Bus (U-M): real-time predictions API (free developer account)
  - TheRide (AAATA): GTFS static and GTFS-Realtime
  - walking routes
  - U-M building locations (`data/um_buildings.json`, then geocode-verified)
- **Outputs:**
  - **Leave-by time** for every class meeting: `leave_by = class_start − (walk_to_stop + expected_wait + ride_time_p85(hour, weekday) + walk_from_stop + arrival_buffer)`. Show the chosen route, plus a backup route and its leave-by time.
  - **Go-home check** for every gap between classes: `time_at_home = gap − trip_home_p85 − trip_back_p85`. Say yes if `time_at_home ≥ min_useful_minutes` (default 30, user-adjustable). Show something like "✅ 1h22m at home" or "❌ only 9 min, stay on campus".
  - **Tight-transfer warnings:** back-to-back classes where getting from one building to the next at p85 takes longer than the passing time. Show the estimated miss rate.
  - **Weekly and semester totals:** hours commuting per week and per semester. This feeds Feature A.
  - **Calendar export:** an `.ics` file with "Leave now" reminder events.
- **Reliability modeling:** log real-time Magic Bus and TheRide predictions and arrivals over time to build p50 and p85 ride and wait times by route, stop, hour and weekday. **Until enough history exists**, fall back to scheduled GTFS times plus a configurable delay buffer, then to `data/zone_travel_fallback.json`. Always label which tier produced each estimate: `live`, `historical`, `scheduled`, or `fallback`.

### Feature D: Building Reports (verified renter reviews)
**Why:** the warning signs about a bad building usually already exist, in past tenants' experiences, but they're scattered and hard to find before you sign. Building Reports collect them in a way that is trustworthy, fair, and safe for reviewers.

- **Verified renters only.** A student can review an address only if (a) they uploaded a lease for that address in Feature B, or (b) they're signed in with @umich.edu and confirm their lease term and address, with the badge "self-reported" instead of "lease-verified". Show the verification level on every review. One review per student per address per lease term.
- **Structured first.** The core of a review is a fixed questionnaire (1–5 scale or yes/no/unsure):
  - maintenance: how fast urgent repairs were handled and how fast routine ones were
  - heat and hot water reliability; pests; noise; water leaks or mold
  - safety: smoke and CO detectors working at move-in, secure locks and entry, how emergencies (fire, flood, outage) were handled
  - money: was the deposit returned fairly, were there surprise fees, were utility costs as advertised
  - management: responsiveness, respect for entry notice, honored the lease
  - "Would you rent here again?" (yes/no)
- **One optional comment (max 600 characters).** An AI screen runs before it's published (see the Review Moderation agent in 03_AGENT_SYSTEM_PROMPTS.md). It blocks or holds anything that names private individuals (staff names, neighbors, other tenants), accuses anyone of a crime, makes threats, contains personal info (phones, emails, unit numbers), or makes claims about protected characteristics. Allowed: first-hand experiences of the building and its management ("my heat was out for 5 days in January"). Held comments go to an admin moderation queue. The reviewer sees why, and can edit and resubmit.
- **Reviewer safety (k-anonymity).** Show nothing for an address until it has **at least 3 published reviews**. Show results only as combined numbers (percentages, medians, counts), never reviewer names. Show the lease term as a year range only ("2024–2026"), never exact dates. Quoted comments are shown without names, and only after the 3-review threshold.
- **AI summary with sources.** A Building Report card shows 3–5 plain-English takeaways, each with counts and a link to the reviews behind it (for example, "4 of 6 renters said urgent repairs took more than 3 days"). Every takeaway must cite review IDs and come from the stored answers; nothing invented. The card always shows "Based on N verified reviews, last updated …".
- **Fairness.** Reviews are about the **building and its management only**. Never about neighbors, the neighborhood's residents, or demographics. No "safe area" claims. Building Reports must not use protected characteristics or proxies for them.
- **Abuse and due process.**
  - Rate-limit review submissions.
  - Flag duplicate review patterns (similar text across accounts).
  - "Report this review" button.
  - Landlords or managers may post one public reply per review, after verifying through the admin team.
  - Every moderation decision is logged in `AuditEvent`.
  - Reviews older than 4 years are hidden from the summary by default.
- **Integration:**
  - Feature A adds a "Renter experience" score component when a report exists, with an adjustable weight.
  - Listing cards show a Building Report badge.
  - The router answers "What do past tenants say about this place?"
  - After a student uploads a lease in Feature B, prompt: "Lived here before? Help the next student. Leave a 2-minute review."
- **Cold start (demo day):**
  - Load `data/sample_reviews.json` into the `judge_demo` account only, labeled SAMPLE.
  - A real address with fewer than 3 reviews shows "1 of 3 reviews needed before this report is visible". That screen proves the privacy rule works and is shown on purpose in the demo.

### The unified assistant
- One chat entry point. A **router** sends each request to the Match, Lease, Commute or Building Report agent, or to several of them in order ("Compare these 2 apartments for my schedule and check the lease on the cheaper one").
- Agents share context through the student's profile (schedule, saved listings, uploaded leases). They never share across users.

---

## Real data sources (verify each and report status in Phase 1)

| Need | Source | Access | Notes |
|---|---|---|---|
| Rental listings (live) | **RentCast API**, `/listings/rental/long-term` (city=Ann Arbor, state=MI, or a radius around campus) | API key; free tier is about 50 requests/month | Cache aggressively. Refresh on a schedule (for example, daily) into a `Listing` Type. Never call it on every user search. |
| Rental listings (U-M official) | **offcampushousing.umich.edu** (U-M Beyond the Diag, run by Rent College Pads) | Check whether there is a feed or partner API. **Do not scrape against the terms of service.** | If there is no API, link out to it as "Browse official U-M listings" and support **manual import of a listing URL or details** by the user. |
| User-submitted listings | Users paste a listing URL or details | — | Fill in fields with the LLM, then have the user confirm them. Mark the source as `user_upload`. |
| Market rent baseline | **HUD Fair Market Rents API** (huduser.gov), Ann Arbor MSA, FY2026 *revised* values | Free API token | Used for the price sanity check. |
| Geocoding | **U.S. Census Geocoder** (free, no key) as primary; OpenStreetMap Nominatim as backup (max 1 request/sec, cache results) | — | Geocode all listings and buildings, and store the latitude and longitude. |
| Campus buses | **U-M Magic Bus API** (Clever Devices). Needs a Magic Bus account, then a separate API account, following its terms of use. | API key | Real-time predictions by 4-digit stop ID. Store snapshots for reliability modeling. |
| City buses | **TheRide (AAATA) GTFS** (listed on Transitland and the Mobility Database) plus GTFS-Realtime | Open, with attribution | **Required attribution, shown in the UI:** "Transit scheduling, geographic, and real-time data provided by permission of AAATA/TheRide." |
| Walking and transit routing | Option 1: self-hosted **OpenTripPlanner** using the TheRide GTFS (plus Magic Bus GTFS if available). Option 2: **Google Routes API** with `TRANSIT` and `WALK` modes. | — | Pick one for the routing interface and keep the provider swappable. |
| Class meeting buildings | `data/um_buildings.json` (seeded, approximate), geocode-verified | — | The U-M API Directory (Apigee) may have schedule or class data. Ask me whether I have access; otherwise use `.ics` upload. |
| Lease law | `data/lease_rules_michigan.json`: Michigan Truth in Renting Act (MCL 554.631–.641), Security Deposit Act (MCL 554.601–.616), habitability (MCL 554.139), Ann Arbor City Code Ch. 105 §8:530 (Early Leasing / Right to Renew) | Static, versioned | Every rule has `verified_on` and `source_url`. **Add an admin page to review and update rules.** |

**Secrets** (RentCast, HUD, Magic Bus, Google keys) go in the platform's secret store, never in code or the client.

---

## Architecture requirements (make these platform-native)

**Data model (C3 Types).** Suggested starting point; refine it and tell me what you changed:
- `Student`, `StudentPreferences`
- `Schedule`, `ClassMeeting`, `CampusBuilding`
- `Listing`, `ListingSnapshot`, `ListingSource`, `MarketRentBenchmark`
- `Lease`, `LeaseDocument`, `LeaseClause`, `LeaseFinding`, `LeaseRule`
- `TransitStop`, `TransitRoute`, `ArrivalPrediction`, `TravelTimeStat` (p50/p85 by route, stop, hour and weekday)
- `TripPlan`, `CommuteProfile` (per student and address)
- `MatchRequest`, `MatchResult`, `ScoreBreakdown`
- `Property` (a normalized address that listings, leases and reviews all link to), `Review`, `ReviewAnswer`, `ReviewVerification`, `ReviewModerationResult`, `ReviewReport`, `LandlordResponse`, `BuildingReport` (cached aggregate + AI summary)
- `AgentRun`, `AgentEvalResult`, `AuditEvent`

**Ingestion jobs:**
- listings refresh (scheduled)
- geocoding backfill
- GTFS static refresh (weekly)
- real-time poller (every 30–60 s during service hours, with backoff)
- travel-time statistics aggregation (hourly)

All jobs must be idempotent, retried with exponential backoff, and must report failures to an ops dashboard.

**Agents:** Router, Housing Match, Lease Review, Lease Chat, Commute Planner, Review Moderation, Building Report Summarizer. Each has:
- typed tool functions (no free-form database access)
- a structured JSON output schema that is validated before display
- a timeout and a fallback message
- logging to `AgentRun` (input hash, tools called, latency, tokens, output, user feedback 👍/👎)

**Evals:** a runnable evaluation suite that uses `data/eval/*.json`, with a results page. It runs on every deploy to staging, and **a deploy fails if lease accuracy falls below 90%, any citation is hallucinated, review-moderation accuracy falls below 90%, or any review summary makes a claim not backed by review data.**

**Security:**
- Sign-in required. Use U-M SSO if the platform supports it in staging; otherwise email magic-link sign-in limited to `@umich.edu`.
- Role-based access control with `student`, `admin` and `judge_demo` roles. Row-level security so students see only their own schedules and leases.
- Uploaded documents encrypted. PII redacted before any LLM call. Audit log of document access. Per-user rate limits on LLM and API calls.

**Environments:** `dev` and `staging`, with promotion from dev to staging through the platform's deploy pipeline, and separate secrets per environment. Write a short `RUNBOOK.md` covering how to deploy, roll back, rotate keys, and what to do if an API is down.

**Observability:** a dashboard with API health per source (last successful sync, error rate), agent latency and cost, eval scores, and active users.

**Degraded mode:** if any external API is down, the app still works using cached or fallback data and shows a small banner naming the stale source. **Demo mode:** a `judge_demo` account preloaded with a sample student, a schedule and saved listings, so the live demo never depends on Wi-Fi luck.

---

## UI (simple and polished, mobile-friendly)
1. **Home:** four cards (Find Housing, Check My Lease, Plan My Commute, Building Reports) and the chat bar.
2. **Find Housing:**
   - Filters on the left; a map plus ranked list on the right.
   - Each listing card shows: rent → True Monthly Cost, weekly commute hours, a lease risk badge (if analyzed), a SAMPLE or LIVE source badge, and a market-price flag.
   - Compare view for 2–3 listings side by side: cost, commute per day of the week, lease flags.
3. **Check My Lease:**
   - Upload the lease, see a summary card, then the clause list filtered by 🔴/🟡/⚠️.
   - Click a finding to jump to the highlighted clause in the document viewer.
   - A chat panel docked on the right.
4. **Plan My Commute:**
   - Weekly calendar with a leave-by chip on each class and go-home indicators in gaps.
   - Tight-transfer warnings.
   - Semester totals.
   - "Export to calendar" button.
5. **Building Reports:**
   - Search by address, or open from a listing card.
   - Report card: overall "would rent again" %, category bars, AI takeaways with review counts, verification badges, "based on N reviews".
   - Under the 3-review threshold, a privacy-explainer empty state.
   - "Leave a review" flow: verify → structured questions → optional comment → moderation result.
6. **Admin:** rule library editor, data source health, eval results, agent run logs, review moderation queue.

---

## Phased plan (propose changes, then execute)
- **Phase 0, Discovery (about 10 min):** ask me the discovery questions and confirm the plan, the Types and the environments.
- **Phase 1, Foundations:**
  - Types, auth/RBAC, environments.
  - Load the seed data from `/data`.
  - Connect and smoke-test each external source, and **report a status table** (works / needs key / blocked).
- **Phase 2, Commute Planner** (the most self-contained, and it unblocks Feature A): building geocoding, routing provider, schedule parsing (.ics and JSON), leave-by and go-home logic, then the real-time poller and fallback tiers.
- **Phase 3, Lease Agent:** upload, redaction, clause splitting, classification against the rule library, findings UI, Lease Chat, eval suite.
- **Phase 4, Housing Match:** listing ingestion (RentCast, user import, sample), HUD benchmark, True Monthly Cost, scoring with commute integration, NL search, compare view.
- **Phase 4.5, Building Reports:** `Property` normalization, verified reviews, structured form, moderation agent, 3-review threshold, summary card, Match integration, sample reviews for judge_demo.
- **Phase 5, Unified Assistant:** router agent and multi-agent flows.
- **Phase 6, Hardening and staging:** rate limits, degraded mode, observability dashboard, RUNBOOK, demo account, deploy to staging, smoke test from a phone.

If time runs short, cut in this order: live listing ingestion first (keep user import and sample), then the real-time reliability history (keep scheduled plus buffer), then the roommate features, then the Building Reports moderation queue and landlord replies (keep verification, the 3-review threshold and the AI screen). **Never cut:** citations, PII redaction, provenance labels, reviewer anonymity, or evals.

---

## Discovery questions: ask me these first (with your recommended defaults)
1. Which sign-in method can staging support today: U-M SSO, @umich.edu magic link, or platform-native users?
2. Which routing provider: self-hosted OpenTripPlanner, or the Google Routes API? Your recommendation should take build time into account.
3. Do I already have a RentCast key, a HUD API token, and a Magic Bus API account? If not, which should we start signing up for first, and what should we fall back to meanwhile?
4. Lease retention: how long should uploaded leases be kept by default (recommend 30 days), and can users opt in to share an **anonymized** lease to improve the rule library?
5. What counts as a "useful" amount of time at home between classes (default 30 min), and what is the default arrival buffer (default 5 min)?
6. Should Feature A include roommate matching now, or later?
7. Anything about my real lease I want kept out of the demo (for example, the landlord's name)?
8. What should the staging URL and app name be?

Then continue asking questions at each phase as described above.

Start now with Phase 0.
