# LeaseWise: pitch, demo, and Q&A plan

**Format:** solo, your laptop, 5 minutes (demo-heavy), then Q&A.
**Goal:** recruiting. Show judges you can take an AI idea to something real that students could use, built with production habits.
**Landlord name:** hidden on screen (redaction rule). Rent and your address: OK to show.

---

## Run of show (5:00)

| Clock | Section | Screen | Cue |
|---|---|---|---|
| 0:00 | Hook: friend's story | Slide 2 | Slow down. Eye contact. No clicking. |
| 0:40 | The problem | Slide 3 | Three short lines. |
| 1:05 | Meet LeaseWise | Slide 4, then **switch to the app** | "Let me show you." |
| 1:15 | **Demo 1: Lease Check** | App | Upload, summary, red flags, chat |
| 2:15 | **Demo 2: Commute** | App | Leave-by, go home or not, tight transfer |
| 3:00 | **Demo 3: Match / Compare** | App | Your place vs. Saga, hours-per-semester punchline |
| 3:30 | **Demo 4: Building Report** | App | SAMPLE report, then your building's "1 of 3 reviews" privacy screen |
| 3:50 | Why it's real (production) | Slide 6 (Built to be trusted), plus a 5-second look at the Admin/ops page | Guardrails + eval gate |
| 4:25 | Real today / next | Slide 7 (Honest scope) | Honest scope |
| 4:40 | Close + ask | Slide 8 | Land the recruiting ask |

---

## Script (about 600 spoken words; [bracketed] = fill in)

### 0:00 Hook (slide 2)
> "A friend of mine signed a lease at a complex near campus. It's old and not well maintained, and other friends of ours had lived there and had bad experiences. He didn't know any of that, and honestly, he didn't know what to ask.
>
> A few weeks ago, part of his building caught fire. The smoke got into his unit, and he spent entire days away from his own apartment.
>
> No app could have stopped that fire. But the information that should have changed his decision was out there: in other students' experiences, in the building's history, and in a lease he never really read. It just wasn't in one place, and he had no way to know what to look for."

### 0:40 Problem (slide 3)
> "And he's not unusual. U-M doesn't guarantee housing after first year, so most of us end up off campus. Ann Arbor leases get signed so early that the city had to pass an ordinance about it, usually before we know our class schedule. And the tools we use are a Facebook group, Google Maps, and a 30-page PDF we skim and sign."

### 1:05 Meet LeaseWise (slide 4)
> "So I built LeaseWise on C3 Code today. It finds housing that fits your budget *and* your schedule, reads your lease and flags clauses that are unfair or likely unenforceable under Michigan law, tells you what your commute will actually look like, and, for exactly what my friend was missing, shows what verified past tenants experienced in that building. Let me show you, with my real lease and my real schedule."

### 1:15 Demo 1: Lease Check (about 60 s)
1. **Upload your real lease.** While it processes: *"First it removes names, emails and signatures. The AI never sees my personal info, and the landlord's name is redacted."*
2. **Summary card:** *"Here's the lease in one card: rent, deposit, renewal, subletting, move-out charges."*
3. **Findings:**
   - **If your lease has 🔴 items:** click one. *"This clause is likely unenforceable under Michigan's Truth in Renting Act. It quotes the exact clause, cites the statute, and links to Student Legal Services, which reviews leases for free."*
   - **If your lease is mostly clean:** *"Mine is actually pretty clean, which is good news. Here's what it catches on a bad one,"* then switch to the preloaded **sample red-flag lease** and click the 2-months-deposit finding: *"Michigan caps deposits at one and a half months' rent."*
4. **Chat:** type **"What happens if there's a fire and I can't live here?"** *(this ties back to your story)*, then **"Can I sublet this summer?"** *"Every answer quotes the clause it's based on. If the lease doesn't say, it tells you that."*

### 2:15 Demo 2: Commute (about 45 s)
1. Open **Plan My Commute** with your real schedule and address already loaded.
2. *"For my 9 AM, LeaseWise says leave by [time]. That's based on the bus's 85th-percentile time, not the average, because averages are why you're late."*
3. Point to a gap: *"Tuesday I have a [X]-hour gap. Going home costs [Y] minutes round trip, so I get [Z] minutes at home. Worth it."*
4. Point to a tight transfer if one exists: *"And here it warns me that Central to North in [N] minutes isn't realistic."*
5. Point at the data-tier badge: *"Every number says whether it came from live bus data, schedules, or an estimate."*

### 3:00 Demo 3: Match / Compare (about 30 s)
1. Open **Compare**: your apartment vs. **Saga, 411 E Washington St**.
2. *"Rent is only part of the cost. Here's true monthly cost, plus commute for my schedule."*
3. **Punchline:** *"[Option A] is $[__] cheaper a month, but it costs me [__] more hours commuting this semester."* (Use whichever direction the real numbers show. Saga is downtown, so it may win on Central and lose on North.)
4. Optional, only if you're under time: type in the chat bar *"2-bed under $1,200 each, I need to be on North Campus at 9 AM MWF,"* show the parsed filter chips and say *"it shows you what it understood before it searches."*

### 3:30 Demo 4: Building Report (about 20 s)
1. Open the **SAMPLE** property's Building Report (judge_demo tab). *"This is what my friend needed. Only renters with a verified lease can review. Here, 2 of 5 said smoke detectors weren't working at move-in, and every number links to the reviews behind it."* (The SAMPLE data has exactly that: 2 of 5.)
2. Switch to **your real building**: *"Mine has one review, mine, so it stays hidden until there are three. That protects whoever writes them from their landlord."*

### 3:50 Why it's real (slide 6)
> "The hard part of AI isn't the demo, it's making it trustworthy at scale. So every lease citation has to match a rule in a versioned legal library, and if the model makes up a law, the answer is thrown out. A test suite runs on every deploy, and the deploy is blocked if accuracy drops or a single citation is made up. Every record says where it came from, live or sample. If a bus or listings API goes down, it falls back and tells you. And it's all built on C3 Types with role-based access, so your lease is visible only to you."

*(Spend 5 seconds on the Admin page: data-source health and eval score.)*

### 4:25 Real today, and what's next (slide 7)
> "Today it's on staging with live bus data, live listings, the lease agent, and verified Building Reports. Next: adding the city's rental inspection records to those reports, and a pilot with Beyond the Diag before spring lease season."

### 4:40 Close (slide 8)
> "I built this alone, today, on C3 Code. It's not finished, but it's real, students can use it, and it's built the way production software should be. That's the kind of work I want to do, and I'd love to talk about doing it with C3. Thank you."

---

## Demo prep checklist (do this at 2:00 PM)
- [ ] Logged into staging as **your account** (real lease/schedule) and, in a second tab, as **judge_demo** (backup).
- [ ] Tabs, in order: Slides → App (Lease) → App (Commute) → App (Compare) → Admin → **backup screen recording**.
- [ ] Real lease **already uploaded once** (so results are cached). Re-upload live only if it's fast (< 10 s); otherwise click into the existing result and say "I uploaded this earlier."
- [ ] The sample red-flag lease is already analyzed in the judge_demo account.
- [ ] `sample_reviews.json` is loaded in judge_demo, and the SAMPLE property's Building Report renders with takeaways that match the data.
- [ ] You've left **one real review of your own building**, so it shows the "1 of 3 reviews" privacy screen. Keep the comment free of names, and check that it passed moderation.
- [ ] Browser zoom at 125–150%, notifications off (Do Not Disturb), bookmarks bar hidden, dark mode off.
- [ ] Phone hotspot ready in case venue Wi-Fi fails.
- [ ] 90-second **screen recording** of the full demo path, saved locally.
- [ ] Rehearse twice with a timer. If you're over 5:00, cut Demo 3's NL search first, then the tight-transfer line.

### If something breaks live
- **App is slow:** keep talking through what it's doing ("it's redacting, then classifying each clause against the rule library…"). If it takes more than 15 s, switch tabs to the cached result.
- **API is down:** *"And this is the degraded mode I mentioned. It's on the fallback tier and says so."* Turn the failure into a feature.
- **Everything is down:** play the recording, narrate over it, and say so plainly.

---

## Q&A prep

**1. "Isn't this legal advice? What's your liability?"**
> "It's triage, not advice, and the product says so everywhere. It points out clauses worth asking about, cites the public statute, and sends serious items to U-M Student Legal Services, which reviews leases for free. The goal is that students walk into that appointment knowing what to ask."

**2. "How do you know the lease analysis is accurate?"**
> "There's a labeled test set: [25] single-clause cases plus a full lease with an answer key. It runs on every deploy, and the current score is [__]%. The rules are paraphrased from the statutes with source links, and each one is marked 'verify before launch.' Before real production I'd want Student Legal Services or a law clinic to sign off on the rule library."

**3. "What if the model hallucinates a law?"**
> "It can't cite anything outside the library. The output is structured, every rule ID is checked against the library, and an unknown citation is dropped and the confidence lowered. The deploy gate fails on even one made-up citation."

**4. "Leases are sensitive. How do you handle privacy?"**
> "Personal information is removed before any text reaches the model, and the user sees what was removed. Originals are encrypted and visible only to the owner (row-level access on C3), there's a delete button, data is kept for a limited time by default, and every document access is logged."

**5. "Are the listings real?"**
> "Live listings come from the RentCast API, cached daily because the free tier is small. Students can also import any listing themselves. U-M's official listing site gets a link-out because I didn't want to scrape it without permission. Anything synthetic is labeled SAMPLE in the UI."

**6. "Would this have helped your friend?"**
> "It wouldn't have stopped a fire. But Building Reports would have shown him what our other friends already knew about that building: slow repairs, poor upkeep. And Lease Check would have pointed him to the fire and casualty terms: whether rent stops, and whether he can end the lease. Next I'm adding the city's rental inspection records to those reports."

**6b. "Couldn't landlords post fake reviews, or students trash a building unfairly?"**
> "Reviews need a verified lease for that address, or at least a @umich.edu account and a confirmed lease term, and the badge shows which. One review per person per lease term, with duplicate detection and rate limits. The core is structured questions about repairs, safety, deposits and fees, which are harder to fake than free text. The optional comment goes through an AI screen first, and landlords get a public reply."

**6c. "What about defamation, or landlords retaliating against reviewers?"**
> "The comment screen holds anything that names a person, accuses someone of a crime as fact, or includes personal info, and suggests rewording it as the reviewer's own experience. Results stay hidden until there are three reviews, and then appear only as combined numbers with year ranges, so a landlord can't easily tell who wrote what. Also, the federal Consumer Review Fairness Act generally voids lease clauses that ban honest reviews, and the lease agent flags those clauses."

**6d. "How do you get enough reviews to start?"**
> "Every student who uploads a lease to get it checked is already a verified tenant, so the review prompt comes right after that, and it takes under two minutes. A Beyond the Diag partnership around spring lease season would fill the most popular buildings first."

**7. "How does this scale beyond U-M?"**
> "Each part is built to generalize. Transit uses GTFS, the standard format that thousands of agencies publish. The listings API is national. The legal rules are one versioned library per jurisdiction, so a new state is a new rule file plus its test set, not new code. U-M-specific things like Magic Bus are plug-ins."

**8. "Why C3?"**
> "The hard parts here are enterprise problems: a data model across many sources, ingestion jobs, agent orchestration, access control, and a deploy pipeline. C3 gave me those as platform features, so I spent my day on the product instead of plumbing. That's why one person could get this to staging in a day."

**9. "What's the business model?"**
> "Free for students. The natural customer is the university, through off-campus housing and student legal services, because it saves staff time and prevents disputes. One thing I wouldn't do is let landlords pay for ranking. That would destroy the trust."

**10. "What was the hardest part?"**
> "Being honest with the data. It's easy to make an AI demo look confident. It was harder to make every number say where it came from, have fallbacks, and make the lease agent say 'your lease doesn't address this' instead of guessing."

**11. "What would you do with another week?"**
> "Add city inspection records to Building Reports, collect real bus arrival data so commute estimates use real delays, have Student Legal Services verify the rule library, and run a usability test with 10 students before spring lease signing."

**12. "What's actually working vs. mocked?"** *(update at 2:15 PM)*
> Live: [__]. Fallback/sample: [__]. Answer plainly. Judges respect honesty about scope.
