# LeaseWise: C3 Code build kit

Find an apartment that fits your budget **and** your class schedule, have AI check the lease before you sign, and see your real commute. Built for the C3 AI Accelerator at the University of Michigan on Dec 8, 2026.

## How to use this kit (in order)
1. **Before 10:30:** sign up for API keys. They take the longest:
   - RentCast: https://developers.rentcast.io (free tier, about 50 requests/month)
   - HUD FMR API token: https://www.huduser.gov/portal/datasets/fmr.html
   - U-M Magic Bus API: create a Magic Bus account, then a separate API account (see https://ltp.umich.edu/bus/magic-bus/)
   - Google Routes API key (optional, if you don't self-host OpenTripPlanner)
2. Paste **`01_MASTER_PROMPT.md`** into C3 Code. It will start with Phase 0 and ask you its discovery questions.
3. After each phase, paste the next block from **`02_PHASE_PROMPTS.md`**.
4. When C3 Code builds each agent, give it the matching system prompt from **`03_AGENT_SYSTEM_PROMPTS.md`**.
5. Upload everything in **`/data`** when asked.

## Time budget for today (10:30 AM – 2:30 PM)
| Time | Phase |
|---|---|
| 10:30–10:45 | Phase 0 discovery + Phase 1 foundations start |
| 10:45–11:30 | Phase 1 finish + Phase 2 Commute |
| 11:30–12:30 | Phase 3 Lease (your real lease = demo centerpiece) |
| 12:30–1:30 | Phase 4 Match |
| 1:30–2:00 | Phase 5 Router (cut if behind) |
| 2:00–2:30 | Phase 6 staging deploy, demo account, rehearse |

## Files
| File | What it is |
|---|---|
| `01_MASTER_PROMPT.md` | The full product and architecture spec, plus instructions for C3 Code to interview you |
| `02_PHASE_PROMPTS.md` | Follow-up prompts for each phase, with acceptance criteria |
| `03_AGENT_SYSTEM_PROMPTS.md` | System prompts for the Router, Match, Lease, Lease Chat and Commute agents |
| `PITCH.md` | 5-minute run of show, word-for-word script, demo checklist, backup plan, Q&A prep |
| `data/demo_personas.json` | You (real lease, schedule, and Saga compare) plus 3 fictional demo students |
| `data/lease_rules_michigan.json` | 32 rules (now including fire/casualty and the federal Consumer Review Fairness Act): Michigan Truth in Renting Act, Security Deposit Act, habitability, Ann Arbor ordinance §8:530, and advisory rules. Each has a citation and source URL. |
| `data/sample_lease_redflags.md` | **Fictional** lease with planted red flags and an answer key (for evals and as a backup demo) |
| `data/listings_sample.json` | 24 **synthetic** listings across 11 real Ann Arbor neighborhoods, including 2 planted price anomalies |
| `data/um_buildings.json` | 20 U-M buildings with **approximate** coordinates (the app re-geocodes them) |
| `data/sample_schedule.json` / `.ics` | Sample Central and North schedule: a tight Central→North transfer, a long gap that's worth going home for, and a Friday lab |
| `data/zone_travel_fallback.json` | Offline commute estimates for degraded or demo mode |
| `data/sample_reviews.json` | 6 **fictional** renter reviews for a fictional property, with the expected counts the summary must match (for Building Reports) |
| `data/eval/review_moderation_cases.json` | 14 review-comment moderation test cases (publish / hold / reject) |
| `data/eval/*.json` | 28 lease-clause test cases and 8 commute property tests |
| `scripts/generate_seed_data.py` | Regenerates all of the synthetic data |

## Real data sources
| Source | Use | Notes |
|---|---|---|
| [RentCast API](https://developers.rentcast.io) | Live Ann Arbor rental listings | Free tier is about 50 requests/month, so the app caches listings and refreshes daily |
| [offcampushousing.umich.edu](https://offcampushousing.umich.edu/) | Official U-M listings (Beyond the Diag, run by Rent College Pads) | Link out only, plus users can import listings themselves. No scraping unless a feed is permitted |
| [HUD Fair Market Rents](https://www.huduser.gov/portal/datasets/fmr.html) | Price sanity check (Ann Arbor MSA, FY2026 revised) | Free token |
| [U.S. Census Geocoder](https://geocoding.geo.census.gov/) | Geocoding | Free, no key |
| [U-M Magic Bus](https://ltp.umich.edu/bus/magic-bus/) | Real-time campus bus predictions | Free developer API account |
| [TheRide GTFS (Transitland)](https://www.transit.land/feeds/f-dps2-annarborareatransportationauthority) / [TheRide developer terms](https://www.theride.org/business/software-developers) | City bus schedules and real-time data | Required attribution: "Transit scheduling, geographic, and real-time data provided by permission of AAATA/TheRide." |
| [Truth in Renting Act (MCL Act 454 of 1978)](https://www.legislature.mi.gov/documents/mcl/archive/2026/September/mcl-Act-454-of-1978.pdf), [Michigan Courts benchbook](https://www.courts.michigan.gov/4ab03e/siteassets/publications/benchbooks/lltbb/lltbbresponsivehtml5.zip/LLTBB/Ch_2_Specific_Acts/Truth_in_Renting_Act.htm) | Lease rules | — |
| [Security Deposit Act (MCL Act 348 of 1972)](https://www.legislature.mi.gov/documents/mcl/pdf/MCL-ACT-348-OF-1972.pdf) | Deposit rules | — |
| [Ann Arbor Early Leasing / Right to Renew (§8:530)](https://a2gov.org/media/lpijxcs2/elo-rtr.pdf) | Local renewal and showing rules | Amended in 2024. Verify the exact day windows |
| [U-M Student Legal Services](https://studentlegalservices.umich.edu/) | Where the app escalates red-flag findings | — |

## Honesty notes (also good to say in the pitch)
- All `sample_seed` data is labeled SAMPLE in the UI. Only RentCast listings and listings users import themselves are shown as real.
- Every legal rule is marked `verify_before_launch`. The summaries are paraphrased from the statutes and benchbook and must be checked against the current text before a production launch.
- Building coordinates are approximate until the app re-geocodes them.

## Standalone (non-C3) build

`standalone/` is the same app rebuilt as a plain Node.js + React project with
no C3 AI Platform dependency — a fallback copy you can keep running even
without access to C3 AI Code. See `standalone/README.md`.
