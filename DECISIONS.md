# LeaseWise — Decision Log

| # | Decision | Choice | Rationale |
|---|----------|--------|-----------|
| 1 | Sign-in method | Platform-native users + @umich.edu email validator | Simplest to deploy; no IDP or email integration needed for staging |
| 2 | Routing provider | Google Routes API | Fast to integrate, TRANSIT+WALK modes, provider-swappable interface |
| 3 | API keys | None yet — sample seed data as fallback | No keys yet; all connectors stubbed and ready to plug in |
| 4 | Lease retention | 30 days + opt-in anonymized sharing | Balances privacy with ability to improve rule library |
| 5 | Commute thresholds | 30 min useful home time, 5 min arrival buffer | Defaults from master prompt |
| 6 | Roommate matching | Post-demo backlog | Out of scope for 4-hour build |
| 7 | Lease PII for demo | Automatic redaction (names, emails, phones, addresses, unit numbers, signatures) | No manual list needed; pipeline handles it |
| 8 | App name / package slug | `pkg2d5160e6` / LeaseWise | Pre-assigned workspace package name |
| 9 | LwStudent.user field | Made optional (not required) | Seed data cannot reference platform Users; students link at login |
| 10 | TypeScript config | Only app code (pages, components) in tsconfig.json include | Excludes vendored UI lib files that have external deps (pdfjs, vitest) |
| 11 | ESLint config | Excludes `src/components/ui/**` | Vendored C3 Design System files have warnings; linting own code only |
| 12 | Google Routes live-tier precision | Omit `arrivalTime`/`departureTime`, pad duration ×1.15 for p85 | Exact weekday/time traffic scheduling needs full TZ-aware date math; reserved for a future pass |
| 13 | Walk vs. transit mode selection | 1200m straight-line distance threshold | No Magic Bus/TheRide GTFS stop data yet to do a true transit-stop lookup |
| 14 | Real-time GTFS-RT polling | Not implemented this phase | Magic Bus (NEEDS_KEY) and TheRide (BLOCKED) accounts not available; commute calculator runs on fallback tier, matches master prompt's cut order |
| 15 | Google Routes API key entry | Secure password-type field on Admin page → `GoogleRoutesConfig.setApiKey` | Never accepted through chat; value goes straight from browser to C3 secret store |
