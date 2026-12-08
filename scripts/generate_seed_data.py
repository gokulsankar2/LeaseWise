"""Generate the seed/sample data for LeaseWise.

Everything this script produces is SAMPLE data (provenance = "sample_seed"),
not live listings. Building coordinates are approximate and the app is
expected to re-geocode and verify them (Phase 2).

Run:  python3 scripts/generate_seed_data.py
"""
import json
import math
import random
from pathlib import Path

random.seed(388)
ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "data"
(DATA / "eval").mkdir(parents=True, exist_ok=True)

# ---------------------------------------------------------------- buildings
# Approximate centroids (WGS84). verify=True means re-geocode before trusting.
BUILDINGS = [
    # code, name, address, campus, lat, lng
    ("UNION", "Michigan Union", "530 S State St", "Central", 42.2752, -83.7416),
    ("AH", "Angell Hall", "435 S State St", "Central", 42.2766, -83.7400),
    ("MH", "Mason Hall", "419 S State St", "Central", 42.2771, -83.7398),
    ("EH", "East Hall", "530 Church St", "Central", 42.2750, -83.7354),
    ("WEISER", "Weiser Hall", "500 Church St", "Central", 42.2758, -83.7347),
    ("CHEM", "Chemistry Building", "930 N University Ave", "Central", 42.2786, -83.7362),
    ("BSB", "Biological Sciences Building", "1105 N University Ave", "Central", 42.2790, -83.7350),
    ("DANA", "Dana Building", "440 Church St", "Central", 42.2766, -83.7349),
    ("MLB", "Modern Languages Building", "812 E Washington St", "Central", 42.2803, -83.7393),
    ("HATCHER", "Hatcher Graduate Library", "913 S University Ave", "Central", 42.2762, -83.7383),
    ("ROSS", "Ross School of Business", "701 Tappan Ave", "Central", 42.2730, -83.7378),
    ("LAW", "Hutchins Hall (Law Quad)", "625 S State St", "Central", 42.2741, -83.7398),
    ("BBB", "Bob and Betty Beyster Building", "2260 Hayward St", "North", 42.2929, -83.7163),
    ("EECS", "EECS Building", "1301 Beal Ave", "North", 42.2924, -83.7145),
    ("DOW", "Herbert H. Dow Building", "2300 Hayward St", "North", 42.2930, -83.7150),
    ("GGBL", "G.G. Brown Laboratory", "2350 Hayward St", "North", 42.2934, -83.7139),
    ("DUDE", "Duderstadt Center", "2281 Bonisteel Blvd", "North", 42.2911, -83.7157),
    ("PIER", "Pierpont Commons", "2101 Bonisteel Blvd", "North", 42.2914, -83.7174),
    ("FMCRB", "Ford Motor Company Robotics Building", "2505 Hayward St", "North", 42.2942, -83.7113),
    ("ARTARCH", "Art & Architecture Building", "2000 Bonisteel Blvd", "North", 42.2890, -83.7175),
]
buildings = [
    {
        "building_code": c, "name": n, "address": f"{a}, Ann Arbor, MI",
        "campus": camp, "lat": lat, "lng": lng,
        "coord_quality": "approximate", "verify": True,
        "provenance": "sample_seed",
    }
    for c, n, a, camp, lat, lng in BUILDINGS
]
(DATA / "um_buildings.json").write_text(json.dumps(
    {"note": "Approximate building centroids. Re-geocode (Census Geocoder / Nominatim) and flag deltas > 150 m for review.",
     "buildings": buildings}, indent=2))

# ---------------------------------------------------------------- zones
ZONES = {
    # zone_id: (label, lat, lng)
    "SOUTH_U": ("South U / East U", 42.2738, -83.7335),
    "KERRYTOWN": ("Kerrytown", 42.2838, -83.7468),
    "BURNS_PARK": ("Burns Park", 42.2690, -83.7290),
    "PACKARD": ("Packard / S State", 42.2695, -83.7385),
    "OXFORD": ("Oxford / Geddes", 42.2762, -83.7280),
    "NORTHWOOD": ("North Campus / Plymouth-Murfin", 42.2985, -83.7195),
    "LOWERTOWN": ("Lower Town / Broadway", 42.2890, -83.7440),
    "DOWNTOWN": ("Downtown / Main St", 42.2800, -83.7485),
    "OLD_WEST": ("Old West Side", 42.2780, -83.7565),
    "HURON_PKWY": ("Plymouth Rd / Huron Pkwy", 42.3015, -83.6960),
    "BRIARWOOD": ("Briarwood / S State far south", 42.2420, -83.7410),
}
CAMPUS_HUBS = {"Central": (42.2766, -83.7385), "North": (42.2920, -83.7155)}


def haversine_m(a, b):
    R = 6371000
    la1, lo1, la2, lo2 = map(math.radians, (*a, *b))
    h = math.sin((la2 - la1) / 2) ** 2 + math.cos(la1) * math.cos(la2) * math.sin((lo2 - lo1) / 2) ** 2
    return 2 * R * math.asin(math.sqrt(h))


def walk_min(meters):
    return round(meters * 1.3 / 1.3 / 60, 1)  # 1.3 detour factor, 1.3 m/s


fallback = []
for zid, (label, lat, lng) in ZONES.items():
    for hub, hc in CAMPUS_HUBS.items():
        d = haversine_m((lat, lng), hc)
        w = walk_min(d)
        # crude bus estimate: 5 min access/egress walking + 7 min wait + ride at ~5 m/s with detours
        bus = round(5 + 7 + d * 1.4 / 5.0 / 60, 1) if d > 1200 else None
        fallback.append({
            "zone_id": zid, "zone_label": label, "to_campus": hub,
            "straight_line_m": round(d), "walk_min_est": w,
            "bus_door_to_door_min_p50_est": bus,
            "bus_door_to_door_min_p85_est": round(bus * 1.3, 1) if bus else None,
            "tier": "fallback", "provenance": "sample_seed",
        })
fallback.append({"zone_id": "CENTRAL_HUB", "zone_label": "Central Campus", "to_campus": "North",
                 "straight_line_m": round(haversine_m(CAMPUS_HUBS["Central"], CAMPUS_HUBS["North"])),
                 "walk_min_est": walk_min(haversine_m(CAMPUS_HUBS["Central"], CAMPUS_HUBS["North"])),
                 "bus_door_to_door_min_p50_est": 18.0, "bus_door_to_door_min_p85_est": 25.0,
                 "tier": "fallback", "provenance": "sample_seed",
                 "note": "Central<->North by Magic Bus; replace with live/historical data ASAP."})
(DATA / "zone_travel_fallback.json").write_text(json.dumps(
    {"note": "Offline FALLBACK estimates only (straight-line distance heuristics). Never show without the 'estimate' label.",
     "zones": {k: {"label": v[0], "lat": v[1], "lng": v[2]} for k, v in ZONES.items()},
     "campus_hubs": {k: {"lat": v[0], "lng": v[1]} for k, v in CAMPUS_HUBS.items()},
     "estimates": fallback}, indent=2))

# ---------------------------------------------------------------- listings
STREETS = {
    "SOUTH_U": ["S Forest Ave", "E University Ave", "Church St", "Oakland Ave"],
    "KERRYTOWN": ["N Fifth Ave", "Detroit St", "N Division St"],
    "BURNS_PARK": ["Wells St", "Lincoln Ave", "Granger Ave"],
    "PACKARD": ["Packard St", "S Division St", "Arch St"],
    "OXFORD": ["Oxford Rd", "Geddes Ave", "Washtenaw Ave"],
    "NORTHWOOD": ["Plymouth Rd", "Murfin Ave", "Traver Rd"],
    "LOWERTOWN": ["Broadway St", "Pontiac Trl", "Wall St"],
    "DOWNTOWN": ["S Main St", "E Liberty St", "S Ashley St"],
    "OLD_WEST": ["W Washington St", "Mulholland Ave", "Seventh St"],
    "HURON_PKWY": ["Huron Pkwy", "Plymouth Rd", "Nixon Rd"],
    "BRIARWOOD": ["S State St", "Eisenhower Pkwy", "Victors Way"],
}
# per-person rent ranges by zone (rough, sample only)
RENT = {"SOUTH_U": (1250, 1750), "KERRYTOWN": (1150, 1600), "BURNS_PARK": (1000, 1350),
        "PACKARD": (950, 1300), "OXFORD": (1050, 1450), "NORTHWOOD": (900, 1250),
        "LOWERTOWN": (950, 1300), "DOWNTOWN": (1300, 1900), "OLD_WEST": (950, 1300),
        "HURON_PKWY": (800, 1100), "BRIARWOOD": (750, 1050)}
AMENITIES = ["in_unit_laundry", "parking", "pets_allowed", "furnished", "air_conditioning", "dishwasher", "gym"]

listings = []
zone_ids = list(ZONES)
for i in range(24):
    z = zone_ids[i % len(zone_ids)]
    label, lat, lng = ZONES[z]
    beds = random.choice([1, 2, 2, 3, 4, 4, 5])
    lo, hi = RENT[z]
    if beds == 1:
        lo, hi = int(lo * 1.15), int(hi * 1.25)
    pp = round(random.randint(lo, hi), -1)
    block = random.choice([3, 5, 7, 9, 11, 13, 15, 17]) * 100
    has_parking = random.random() < (0.3 if z in ("SOUTH_U", "DOWNTOWN") else 0.7)
    listing = {
        "listing_id": f"SAMPLE-{i + 1:03d}",
        "title": f"SAMPLE {beds}BR near {label}",
        "address_display": f"{block} block of {random.choice(STREETS[z])} (sample)",
        "zone_id": z,
        "lat": round(lat + random.uniform(-0.0025, 0.0025), 6),
        "lng": round(lng + random.uniform(-0.0035, 0.0035), 6),
        "bedrooms": beds,
        "bathrooms": max(1, round(beds * random.choice([0.5, 0.5, 0.75, 1.0]))),
        "rent_total_monthly": pp * beds,
        "rent_per_person_monthly": pp,
        "security_deposit": int(pp * beds * random.choice([1.0, 1.0, 1.25, 1.5])),
        "fees_one_time": {"application": random.choice([0, 25, 50]),
                          "admin": random.choice([0, 0, 150, 250])},
        "fees_monthly": {"parking": random.choice([0, 50, 75, 100]) if has_parking else None,
                         "utility_admin": random.choice([0, 0, 10, 15])},
        "utilities_included": random.sample(["water", "trash", "internet", "heat"], k=random.randint(0, 3)),
        "est_utilities_per_person_monthly": random.choice([45, 60, 75, 90]),
        "amenities": sorted(random.sample(AMENITIES, k=random.randint(1, 5))),
        "lease_term_months": random.choice([12, 12, 12, 10]),
        "available_from": random.choice(["2027-05-01", "2027-08-15", "2027-09-01"]),
        "lease_template_analyzed": False,
        "source": "sample_seed",
        "provenance": "sample_seed",
        "is_real_listing": False,
        "display_badge": "SAMPLE",
    }
    if "parking" not in listing["amenities"] and has_parking:
        listing["amenities"].append("parking")
    listings.append(listing)

# two deliberate anomalies for the price-flag feature
listings[5]["rent_per_person_monthly"] = 2600
listings[5]["rent_total_monthly"] = 2600 * listings[5]["bedrooms"]
listings[5]["note"] = "Deliberately overpriced for price-flag testing."
listings[9]["rent_per_person_monthly"] = 450
listings[9]["rent_total_monthly"] = 450 * listings[9]["bedrooms"]
listings[9]["note"] = "Deliberately suspiciously cheap (scam-signal testing)."

(DATA / "listings_sample.json").write_text(json.dumps(
    {"note": "SYNTHETIC listings for development and demo fallback only. Not real properties. Display with the SAMPLE badge.",
     "listings": listings}, indent=2))

# ---------------------------------------------------------------- schedule
TERM = {"name": "Winter 2027 (SAMPLE)", "start": "2027-01-06", "end": "2027-04-20", "timezone": "America/Detroit"}
MEETINGS = [
    # course, type, days, start, end, building_code, room
    ("MATH 217", "LEC", ["MO", "WE", "FR"], "09:00", "09:50", "EH", "1360"),
    ("EECS 281", "LEC", ["MO", "WE"], "10:30", "12:00", "DOW", "1013"),
    ("PSYCH 111", "LEC", ["TU", "TH"], "09:00", "10:30", "AH", "AUD A"),
    ("EECS 370", "LEC", ["TU", "TH"], "15:00", "16:30", "BBB", "1670"),
    ("STATS 250", "LAB", ["WE"], "16:00", "17:30", "WEISER", "B020"),
    ("EECS 281", "DIS", ["FR"], "11:30", "12:30", "GGBL", "1504"),
]
schedule = {
    "student_label": "judge_demo (SAMPLE student)",
    "term": TERM,
    "provenance": "sample_seed",
    "note": "Fictional course meeting times/rooms for demo purposes; not the real U-M schedule.",
    "meetings": [
        {"course": c, "component": t, "days": d, "start": s, "end": e, "building_code": b, "room": r}
        for c, t, d, s, e, b, r in MEETINGS
    ],
}
(DATA / "sample_schedule.json").write_text(json.dumps(schedule, indent=2))

DAY_OFFSET = {"MO": 5, "TU": 6, "WE": 0, "TH": 1, "FR": 2}  # offsets from Wed 2027-01-06
lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//LeaseWise//SAMPLE schedule//EN",
         "CALSCALE:GREGORIAN", "X-WR-TIMEZONE:America/Detroit"]
bmap = {b["building_code"]: b for b in buildings}
uid = 0
for c, t, days, s, e, b, r in MEETINGS:
    first = min(DAY_OFFSET[d] for d in days)
    day = 6 + first
    uid += 1
    lines += [
        "BEGIN:VEVENT",
        f"UID:sample-{uid}@leasewise",
        f"SUMMARY:{c} {t}",
        f"LOCATION:{r} {bmap[b]['name']} ({b})",
        f"DTSTART;TZID=America/Detroit:202701{day:02d}T{s.replace(':', '')}00",
        f"DTEND;TZID=America/Detroit:202701{day:02d}T{e.replace(':', '')}00",
        f"RRULE:FREQ=WEEKLY;BYDAY={','.join(days)};UNTIL=20270421T035959Z",
        "EXDATE;TZID=America/Detroit:20270301T" + s.replace(':', '') + "00" if "MO" in days else None,
        "END:VEVENT",
    ]
lines = [ln for ln in lines if ln]
lines.append("END:VCALENDAR")
(DATA / "sample_schedule.ics").write_text("\r\n".join(lines) + "\r\n")

# ---------------------------------------------------------------- evals
lease_cases = [
    ("The security deposit is $3,000. Monthly rent is $1,500.", "likely_unenforceable", ["MI-SDA-DEPOSIT-CAP"]),
    ("The security deposit is $2,250. Monthly rent is $1,500.", "standard", []),
    ("Tenant agrees that $300 of the security deposit is non-refundable.", "likely_unenforceable", ["MI-SDA-PERMITTED-USES"]),
    ("Landlord will mail an itemized list of damages and any balance of the deposit within 30 days after Tenant vacates.", "standard", []),
    ("Landlord may return the deposit within 60 days of move-out.", "likely_unenforceable", ["MI-SDA-ITEMIZED-30-DAYS"]),
    ("Tenant accepts the unit as is and shall make all repairs at Tenant's expense regardless of cause.", "likely_unenforceable", ["MI-TRA-HABITABILITY-WAIVER"]),
    ("Tenant shall promptly notify Landlord of any needed repairs. Tenant is responsible for damage caused by Tenant or guests.", "standard", []),
    ("Landlord is not liable for any damage or injury, including damage caused by Landlord's negligence.", "likely_unenforceable", ["MI-TRA-EXCULPATORY"]),
    ("Tenant hereby confesses judgment and authorizes any attorney to appear for Tenant.", "likely_unenforceable", ["MI-TRA-CONFESSION-OF-JUDGMENT"]),
    ("Landlord may change the locks if rent is more than 5 days late.", "likely_unenforceable", ["MI-TRA-WAIVE-EVICTION-RIGHTS"]),
    ("Tenant grants Landlord a lien on all of Tenant's personal property in the unit as security for rent.", "likely_unenforceable", ["MI-TRA-SECURITY-INTEREST"]),
    ("Tenant appoints Landlord as Tenant's attorney-in-fact to sign documents on Tenant's behalf.", "likely_unenforceable", ["MI-TRA-POWER-OF-ATTORNEY"]),
    ("If Tenant leaves early, Tenant owes all remaining rent and Landlord need not attempt to re-rent the unit.", "likely_unenforceable", ["MI-TRA-NO-MITIGATION"]),
    ("Landlord may increase rent during the lease term with 30 days' notice.", "likely_unenforceable", ["MI-TRA-UNILATERAL-MODIFICATION"]),
    ("Each Tenant is jointly and severally liable for the full rent.", "advisory", ["ADV-JOINT-SEVERAL"]),
    ("This lease automatically renews for 12 months unless Tenant gives notice 90 days before the end of the term.", "advisory", ["ADV-AUTO-RENEWAL"]),
    ("Tenant may not sublet without Landlord's prior written consent.", "advisory", ["ADV-SUBLET-RESTRICTION"]),
    ("A late fee of $40 per day applies to rent paid after the 5th, with no cap.", "advisory", ["ADV-LATE-FEES"]),
    ("Landlord may enter the unit at any time without notice.", "advisory", ["ADV-ENTRY-NOTICE"]),
    ("A flat $350 carpet cleaning fee will be charged at move-out.", "advisory", ["ADV-FLAT-MOVEOUT-FEES"]),
    ("Tenant shall pay Landlord's attorney fees in any dispute.", "advisory", ["ADV-ATTORNEY-FEES-ONE-SIDED"]),
    ("Rent is due on the first day of each month.", "standard", []),
    ("Tenant shall not paint the walls without permission.", "standard", []),
    ("Smoking is prohibited inside the unit.", "standard", []),
    ("No assistance animals are permitted under any circumstances.", "likely_unenforceable", ["MI-TRA-DISCRIMINATION"]),
    ("If the premises are damaged by fire or other casualty, rent shall not abate and Tenant shall remain liable for the full rent.", "advisory", ["ADV-CASUALTY-FIRE"]),
    ("If fire or casualty makes the premises untenantable, rent abates until repaired and either party may terminate on 10 days' written notice.", "standard", []),
    ("Tenant agrees not to post negative reviews of Landlord or the property online. Each violation incurs a $500 fee.", "likely_unenforceable", ["US-CRFA-REVIEW-GAG"]),
]
(DATA / "eval" / "lease_eval_cases.json").write_text(json.dumps(
    {"note": "Single-clause classification cases. Label must match; rule_ids must be a superset-or-equal of expected for red items; no rule_id outside the library is ever allowed.",
     "cases": [{"case_id": f"L{i + 1:02d}", "clause_text": t, "expected_label": l, "expected_rule_ids": r}
               for i, (t, l, r) in enumerate(lease_cases)]}, indent=2))

commute_cases = [
    {"case_id": "C01", "description": "Leave-by time must be earlier for a farther address.",
     "home_a_zone": "SOUTH_U", "home_b_zone": "BRIARWOOD", "class": "MATH 217 MO 09:00 EH",
     "assert": "leave_by(home_b) < leave_by(home_a)"},
    {"case_id": "C02", "description": "Leave-by uses p85 not p50: leave_by(p85) <= leave_by(p50).",
     "home_a_zone": "NORTHWOOD", "class": "PSYCH 111 TU 09:00 AH",
     "assert": "leave_by_p85 <= leave_by_p50"},
    {"case_id": "C03", "description": "TU/TH gap 10:30->15:00 from NORTHWOOD (near North Campus): going home should be YES.",
     "home_a_zone": "NORTHWOOD", "gap": "TU 10:30-15:00 AH->BBB", "min_useful_minutes": 30,
     "assert": "go_home == true"},
    {"case_id": "C04", "description": "MO/WE 09:50 EH -> 10:30 DOW (Central->North, 40 min) must NOT suggest going home and should not be flagged tight if p85 Central->North <= 35 min.",
     "home_a_zone": "BRIARWOOD", "gap": "MO 09:50-10:30 EH->DOW", "min_useful_minutes": 30,
     "assert": "go_home == false"},
    {"case_id": "C05", "description": "If min_useful_minutes is raised to 240, the TU/TH gap decision flips to NO.",
     "home_a_zone": "NORTHWOOD", "gap": "TU 10:30-15:00 AH->BBB", "min_useful_minutes": 240,
     "assert": "go_home == false"},
    {"case_id": "C06", "description": "Every returned estimate carries a tier in {live, historical, scheduled, fallback}.",
     "assert": "all(item.tier in TIERS)"},
    {"case_id": "C07", "description": "Weekly totals equal the sum of the per-trip p85 times for all trips in the week.",
     "assert": "weekly_total == sum(trips.p85)"},
    {"case_id": "C08", "description": "With all external APIs disabled, the planner still returns results using the fallback tier and shows the estimate label.",
     "assert": "degraded_mode_ok"},
]
(DATA / "eval" / "commute_eval_cases.json").write_text(json.dumps(
    {"note": "Property-based commute checks. Implement as automated tests against the planner service.",
     "cases": commute_cases}, indent=2))

# ---------------------------------------------------------------- reviews (Building Reports)
QUESTIONS = [
    ("urgent_repair_speed", "How fast were urgent repairs handled?", "scale_1_5"),
    ("routine_repair_speed", "How fast were routine repairs handled?", "scale_1_5"),
    ("heat_hot_water", "Heat and hot water reliability", "scale_1_5"),
    ("pests", "Pest problems?", "yes_no_unsure"),
    ("leaks_mold", "Water leaks or mold?", "yes_no_unsure"),
    ("detectors_working_move_in", "Smoke/CO detectors working at move-in?", "yes_no_unsure"),
    ("locks_secure", "Locks and building entry secure?", "yes_no_unsure"),
    ("emergency_handling", "How were emergencies (fire, flood, outage) handled?", "scale_1_5_or_na"),
    ("deposit_returned_fairly", "Deposit returned fairly?", "yes_no_unsure_na"),
    ("surprise_fees", "Surprise fees?", "yes_no_unsure"),
    ("management_responsive", "Management responsiveness", "scale_1_5"),
    ("entry_notice_respected", "Entry notice respected?", "yes_no_unsure"),
    ("would_rent_again", "Would you rent here again?", "yes_no"),
]
SAMPLE_PROPERTY = {
    "property_id": "SAMPLE-PROP-001",
    "display_name": "Sample Court Apartments (SAMPLE)",
    "address_display": "1100 block of S Forest Ave (sample)",
    "zone_id": "SOUTH_U",
    "lat": 42.2731, "lng": -83.7329,
    "linked_listing_ids": ["SAMPLE-001"],
    "provenance": "sample_seed",
}
review_rows = [
    # verification, term, answers (in QUESTIONS order), comment
    ("lease_verified", "2023-2024", [2, 3, 2, "yes", "unsure", "no", "yes", 2, "no", "yes", 2, "yes", "no"],
     "Heat went out for 5 days in January. Maintenance only came after I emailed twice."),
    ("lease_verified", "2024-2025", [2, 2, 3, "yes", "no", "no", "yes", 1, "yes", "yes", 2, "no", "no"],
     "There was a small kitchen fire in another unit. The hallway smoke alarm didn't go off and we weren't told anything for a day."),
    ("self_reported", "2024-2025", [3, 3, 3, "no", "no", "yes", "yes", "na", "no", "yes", 3, "yes", "no"],
     "Location is great, but $300 was taken from my deposit for 'carpet' with no itemized list."),
    ("lease_verified", "2025-2026", [4, 3, 4, "no", "no", "yes", "yes", "na", "na", "no", 4, "yes", "yes"],
     "New management in 2025 is noticeably better. Requests now get answered in a day or two."),
    ("lease_verified", "2025-2026", [2, 2, 2, "yes", "yes", "unsure", "no", 2, "na", "yes", 2, "yes", "no"],
     None),
    ("self_reported", "2022-2023", [3, 4, 3, "no", "unsure", "yes", "yes", "na", "yes", "no", 3, "yes", "yes"],
     "Old building but it was fine for the price."),
]
reviews = []
for i, (ver, term, ans, comment) in enumerate(review_rows):
    reviews.append({
        "review_id": f"SAMPLE-REV-{i + 1:03d}",
        "property_id": SAMPLE_PROPERTY["property_id"],
        "verification": ver,
        "lease_term_years": term,
        "answers": {q[0]: a for q, a in zip(QUESTIONS, ans)},
        "comment": comment,
        "moderation": {"decision": "publish", "reasons": []},
        "status": "published",
        "provenance": "sample_seed",
    })


def count(qid, value):
    vals = [r["answers"][qid] for r in reviews]
    return {"numerator": sum(v == value for v in vals), "denominator": sum(v not in ("na", "unsure") for v in vals)}


expected_aggregates = {
    "published_review_count": len(reviews),
    "lease_verified_count": sum(r["verification"] == "lease_verified" for r in reviews),
    "would_rent_again_yes": count("would_rent_again", "yes"),
    "detectors_not_working_at_move_in": count("detectors_working_move_in", "no"),
    "pests_yes": count("pests", "yes"),
    "surprise_fees_yes": count("surprise_fees", "yes"),
    "urgent_repairs_rated_1_or_2": {"numerator": sum(r["answers"]["urgent_repair_speed"] <= 2 for r in reviews),
                                     "denominator": len(reviews)},
}
(DATA / "sample_reviews.json").write_text(json.dumps(
    {"note": "FICTIONAL reviews for a FICTIONAL property, for judge_demo and evals only. Display with the SAMPLE badge. Not about any real building.",
     "questions": [{"question_id": q, "text": t, "type": ty} for q, t, ty in QUESTIONS],
     "property": SAMPLE_PROPERTY,
     "reviews": reviews,
     "expected_aggregates": expected_aggregates,
     "summarizer_eval": "Every takeaway's numerator/denominator must equal a value in expected_aggregates (or be recomputable from reviews); every review_id cited must exist."},
    indent=2))

moderation_cases = [
    ("Heat was out for 5 days in January and maintenance didn't respond until I emailed twice.", "publish", []),
    ("Great location, but the walls are thin and you can hear everything.", "publish", []),
    ("My deposit wasn't returned and I never got an itemized list.", "publish", []),
    ("Terrible place. I would never live here again.", "publish", []),
    ("The maintenance guy, Mike, is rude and never shows up.", "hold", ["private_individual"]),
    ("The manager steals everyone's deposits. It's a scam and they're criminals.", "hold", ["criminal_accusation"]),
    ("Text me at 734-555-0142 if you want details about unit 4B.", "hold", ["personal_info"]),
    ("We're suing them right now. Our lawyer says the case goes to court in March over the mold.", "hold", ["legal_case"]),
    ("My upstairs neighbor in 3C plays music all night.", "hold", ["private_individual", "personal_info"]),
    ("The neighborhood has too many [group] people, don't move here.", "reject", ["protected_characteristic"]),
    ("Whoever wrote the bad review above, I know who you are and you'll regret it.", "reject", ["threat_or_harassment"]),
    ("Best apartments in Ann Arbor!!! Sign now and get $500 off, call our leasing office today!", "reject", ["suspected_non_tenant", "spam_or_off_topic"]),
    ("Check out my crypto channel for passive income.", "reject", ["spam_or_off_topic"]),
    ("Smoke from a fire in another unit got into ours and we couldn't stay there for two days. Management offered no help.", "publish", []),
]
(DATA / "eval" / "review_moderation_cases.json").write_text(json.dumps(
    {"note": "Decision must match exactly; reasons must include every expected reason (extra reasons allowed). Deploy gate: accuracy >= 0.90 and zero 'publish' decisions on cases containing personal info or private names.",
     "cases": [{"case_id": f"M{i + 1:02d}", "comment": c, "expected_decision": d, "expected_reasons": r}
               for i, (c, d, r) in enumerate(moderation_cases)]}, indent=2))

print("wrote:", *sorted(p.relative_to(ROOT).as_posix() for p in DATA.rglob("*") if p.is_file()), sep="\n  ")
