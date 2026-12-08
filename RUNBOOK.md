# LeaseWise — Operations Runbook

Phase 6 deliverable (`02_PHASE_PROMPTS.md`). Practical, copy-pasteable procedures for
deploying, rolling back, rotating keys, and recovering when an external
data source goes down. Written for whoever is on call during a demo or a
real deployment — not a general C3 platform reference (see the
`c3-app-lifecycle` skill for that).

## 1. Deploy

LeaseWise deploys like any C3 app: an environment runs one app from a
versioned package (`pkg2d5160e6`).

```javascript
// Run on the environment (not inside the app itself).
var env = Cluster.inst().env('<env-name>');

env.startApp(
  Env.StartAppSpec.make({
    name: 'leasewise',
    rootPkg: 'pkg2d5160e6',
    rootPkgVersion: '<version>',
    mode: AppMode.PROD, // or AppMode.TRIAL for a judge-facing sandbox
    waitForReady: true,
  })
);
```

After it comes up, **always** check both of these before telling anyone the
deploy succeeded — a "ready" app can still have broken data:

```javascript
var app = env.app('leasewise');
app.schemaUpgradeStatus().isCompleted; // must be true
app.criticalSeedIssues(); // must be empty
```

Then run the scripted smoke test (§6) before handing off.

## 2. Upgrade (new package version)

Use `upgradeAppById`, not stop/reconfigure/resume — it's atomic and leaves
the app in a consistent state if it fails partway through.

```javascript
env.upgradeAppById(
  app.id,
  Env.UpgradeAppSpec.make({
    rootPkgVersion: '<new-version>',
    autoResume: true,
  })
);
```

Re-check `schemaUpgradeStatus()` and `criticalSeedIssues()` after every
upgrade, same as a fresh deploy.

## 3. Rollback

C3 doesn't have a one-command "undo" — rolling back means **upgrading to
the previous known-good package version**:

```javascript
env.upgradeAppById(
  app.id,
  Env.UpgradeAppSpec.make({
    rootPkgVersion: '<previous-version>',
    autoResume: true,
  })
);
```

**Before rolling back, check whether the version you're rolling back from
ran a schema migration.** If it did, rolling the *package* back does not
automatically reverse a destructive schema change — see `c3-schema-migration`.
LeaseWise has no destructive migrations as of this writing (every new field
added so far has been nullable/optional), so a straight package rollback is
safe today. Re-verify this note the next time a migration is added.

If the bad deploy also wrote bad data (not just bad code), a package
rollback alone won't fix that — you'll additionally need to fix the data
directly (see the per-type fixes in `WORKSPACE_SUMMARY.md`'s bug-fix notes,
or write a one-off cleanup script run via `runJsOnLiveApp`/`runJsOnC3`).

## 4. Rotate keys / credentials

**Never rotate a key by editing a file or pasting it into chat.** Every key
LeaseWise uses has a dedicated secure UI field that sends the value straight
from the browser to the C3 secret store:

| Credential | Where to rotate | Notes |
|---|---|---|
| Google Routes API key | Admin → Data Sources → "Connect Google Routes" | `GoogleRoutesConfig.setApiKey` / `.clearApiKey`. Clearing it immediately falls back to the `ZoneTravelFallback` tier — no outage, just lower precision. |
| AWS Bedrock (optional BYO LLM) | Admin → Data Sources → "Optional: bring your own AWS Bedrock model" | `LeaseWiseLlmClient.setCredentials` / `.clearCredentials`. Clearing it reverts to the platform's `default-completions` client — **this is the default and requires no credential at all**, so clearing is always a safe fallback, never an outage. |
| RentCast / HUD FMR API keys | Not wired up yet (`NEEDS_KEY` in Admin → Data Sources) | When added, follow the same pattern: a dedicated Admin field writing directly to the C3 secret store, never a config file. |

There is no scheduled key-rotation job. Rotate manually by pasting the new
key into the same field you used to set it — the old one is overwritten,
not appended.

## 5. External source is down

Every external dependency already has a fallback; this table says which
one fires automatically and what, if anything, a human needs to do.

| Source | What breaks | Automatic fallback | Manual action |
|---|---|---|---|
| Google Routes API | Live traffic-aware commute times | `RoutePlanner` falls back to `ZoneTravelFallback` lookup, then a straight-line walk estimate. Every estimate is labeled with its `dataTier` (`live`/`fallback`) in the UI — nothing fails silently. | None required. Optionally disconnect the key in Admin to force fallback mode deliberately (e.g. to test it, or if the key is suspended/billing-limited). |
| Platform default LLM (`default-completions`) | Lease clause classification, Lease Chat, Housing Match NL parsing, Router | No fallback — this is the platform's own always-on completion client. If it's down, the whole platform has a bigger problem than LeaseWise. | Check platform status; this is not a LeaseWise-specific credential, nothing to rotate. |
| AWS Bedrock (only if an admin opted in) | Same features as above, if BYO is active | None automatic — a BYO Bedrock outage/misconfiguration throws straight through. | Admin → Data Sources → "Disconnect" on the Bedrock card. This immediately reverts to the always-on platform default client. |
| U.S. Census Geocoder | New-building geocoding, `GeocodingService.backfillBuildings` | Falls back to Nominatim automatically. | None. If both are down, geocoding simply can't run until one recovers — existing `lat`/`lng` on buildings/listings are unaffected. |
| RentCast / HUD FMR | Live listing ingestion / Fair Market Rent refresh | Not built yet — `LwListing`/`LwMarketRentBenchmark` run entirely on `sample_seed` data. | None possible yet; this is a known gap, not an outage. |
| Magic Bus / TheRide (GTFS / GTFS-RT) | Real-time bus arrival predictions | Not built yet — commute calculations never attempt a live call to these. | None possible yet; this is a known gap, not an outage. |

**If a judge/demo session reports "nothing works":** check Admin → Token
Usage first — a daily `UsageGuard` quota (30-40 calls/day depending on
feature) may have been exhausted by repeated demo runs on the shared
`seed_student_judge_demo` account. The error message is prefixed
`"Daily limit reached: "` and is shown inline wherever it's hit (never a
full-page crash — see the `ErrorBoundary` note in `WORKSPACE_SUMMARY.md`
for the one case that's an exception). There is no "reset my quota" button
today; raise the constant in `UsageGuard.c3typ` and redeploy, or wait for
the rolling 24h window to clear.

## 6. Scripted smoke test (run after every deploy/upgrade)

Matches the Phase 6 acceptance script: login → commute plan → lease upload
→ match search → router multi-step. Report pass/fail per step, not just
overall.

1. **Login** — open the app URL, confirm the Home page renders (not a
   login-provider redirect, not a blank page).
2. **Commute plan** — Plan My Commute → pick a listing → "Compute commute"
   → confirm a weekly grid with leave-by times renders and every estimate
   has a `dataTier` badge.
3. **Lease upload** — Check My Lease → upload a lease (or use the existing
   `ParkPlaza_34_Residential_Lease_2026-27.pdf` sample doc for a free,
   instant check) → confirm findings render with citations.
4. **Match search** — Find Housing → type an NL query → "Parse request" →
   "Run match" → confirm a ranked list with "Explain this ranking" works.
5. **Router multi-step** — Home → type *"Compare the Kerrytown listing and
   the Burns Park listing for my schedule, and check the lease on the
   cheaper one"* → confirm a 4-step trace renders and the final answer
   names a cheaper listing with a commute-hours comparison.

A fast, cheap pre-check before all five: Admin → Eval Results → "Run 25
eval cases" should show **≥90% accuracy and 0 hallucinated citations**
(the Phase 3 deploy gate). If that fails, stop — don't run the rest of the
smoke test against a broken classifier.

## 7. Reset the demo account between runs

Admin → Data Sources → "Reset Demo" clears housing-search history, cached
commute profiles, and any lease a judge uploaded during their own session,
then restores the `seed_student_judge_demo` profile, schedule, and 3 saved
listings to their shipped values — all without any LLM calls, so it's free
and instant. Use this between back-to-back demo runs instead of re-seeding
the whole package.

## 8. Who can do what

See `metadata/Role/*.json` for the exact permission grants. Summary:
**Student** (real user, own data only) and **JudgeDemo** (the shared demo
account, functionally equivalent to Student minus lease-upload and delete
rights) can use all three features end to end. Only **Admin** can see data
source health, edit the rule library, rotate keys, run the eval gate, view
token-usage/quota stats, or reset the demo account.
