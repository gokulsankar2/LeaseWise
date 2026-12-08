var log = Logger.for('CommuteCalculator');

var DAY_CODES = ['MO', 'TU', 'WE', 'TH', 'FR', 'SA', 'SU'];
var WALK_THRESHOLD_M = 1200; // ~15 min walk; beyond this, assume transit.

function computeForStudentAndListing(studentId, listingId, arrivalBufferMinutes, minUsefulMinutes) {
  var buffer = arrivalBufferMinutes != null ? arrivalBufferMinutes : 5;
  var minHome = minUsefulMinutes != null ? minUsefulMinutes : 30;

  var listing = LwListing.make({ id: listingId }).get('id, lat, lng, zoneId, title');
  if (listing.lat == null || listing.lng == null) {
    throw new Error('Listing ' + listingId + ' has no coordinates; geocode it first.');
  }

  var scheduleResult = LwSchedule.fetch({
    filter: Filter.eq('student', studentId),
    order: 'descending(termStart)',
    limit: 1,
    include:
      'id, termName, termStart, termEnd, timezone, meetings.id, meetings.courseLabel, meetings.daysOfWeek, meetings.startTime, meetings.endTime, meetings.building.id, meetings.building.buildingCode, meetings.building.buildingName, meetings.building.campus, meetings.building.lat, meetings.building.lng',
  });
  if (!scheduleResult.objs || scheduleResult.objs.length === 0) {
    throw new Error('Student ' + studentId + ' has no schedule.');
  }
  var schedule = scheduleResult.objs.at(0);

  var dayMeetings = explodeMeetingsByDay(schedule.meetings);

  var tripPlans = [];
  var gapAnalyses = [];
  var tightTransfers = [];
  var tiersSeen = {};
  var weeklyMinutes = 0;

  DAY_CODES.slice(0, 5).forEach(function (day) {
    var meetingsToday = dayMeetings[day];
    if (!meetingsToday || meetingsToday.length === 0) {
      return;
    }

    // Morning trip: home -> first class.
    var first = meetingsToday[0];
    if (first.building && first.building.lat != null) {
      var toFirst = routeHomeToBuilding(listing, first.building);
      tiersSeen[toFirst.tier] = true;
      weeklyMinutes += toFirst.durationMinutes;
      tripPlans.push({
        kind: 'to_class',
        day: day,
        meetingId: first.id,
        courseLabel: first.courseLabel,
        classStartTime: first.startTime,
        leaveByTime: minutesToHHMM(hhmmToMinutes(first.startTime) - toFirst.durationMinutes - buffer),
        durationMinutes: round1(toFirst.durationMinutes),
        routeDescription: toFirst.routeDescription,
        dataTier: toFirst.tier,
        backupDurationMinutes: toFirst.backupDurationMinutes != null ? round1(toFirst.backupDurationMinutes) : null,
        backupRouteDescription: toFirst.backupRouteDescription || null,
      });
    }

    // Gaps + tight transfers between consecutive meetings.
    for (var i = 0; i < meetingsToday.length - 1; i++) {
      var prev = meetingsToday[i];
      var next = meetingsToday[i + 1];
      var gapMinutes = hhmmToMinutes(next.startTime) - hhmmToMinutes(prev.endTime);
      if (gapMinutes <= 0 || !prev.building || !next.building) {
        continue;
      }

      var tripHome = routeBuildingToHome(prev.building, listing);
      var tripBack = routeHomeToBuilding(listing, next.building);
      var timeAtHome = gapMinutes - tripHome.durationMinutes - tripBack.durationMinutes;
      var goHome = timeAtHome >= minHome;
      tiersSeen[tripHome.tier] = true;
      tiersSeen[tripBack.tier] = true;

      if (goHome) {
        weeklyMinutes += tripHome.durationMinutes + tripBack.durationMinutes;
      }

      gapAnalyses.push({
        day: day,
        gapStart: prev.endTime,
        gapEnd: next.startTime,
        gapMinutes: gapMinutes,
        timeAtHomeMinutes: round1(timeAtHome),
        decision: goHome,
        explanation: goHome
          ? '\u2705 about ' + formatHoursMinutes(timeAtHome) + ' at home'
          : '\u274C only ' + Math.max(0, Math.round(timeAtHome)) + ' min available, stay on campus',
        dataTier: tripHome.tier === 'live' && tripBack.tier === 'live' ? 'live' : 'fallback',
      });

      if (prev.building.id !== next.building.id) {
        var direct = routeBuildingToBuilding(prev.building, next.building);
        tiersSeen[direct.tier] = true;
        if (gapMinutes < direct.durationMinutes) {
          var missRate = Math.min(100, Math.round(((direct.durationMinutes - gapMinutes) / direct.durationMinutes) * 100));
          tightTransfers.push({
            day: day,
            fromMeetingId: prev.id,
            fromCourse: prev.courseLabel,
            toMeetingId: next.id,
            toCourse: next.courseLabel,
            availableMinutes: gapMinutes,
            estimatedTransitMinutes: round1(direct.durationMinutes),
            missRatePct: missRate,
            dataTier: direct.tier,
          });
        }
      }
    }

    // Evening trip: last class -> home.
    var last = meetingsToday[meetingsToday.length - 1];
    if (last.building && last.building.lat != null) {
      var toHome = routeBuildingToHome(last.building, listing);
      tiersSeen[toHome.tier] = true;
      weeklyMinutes += toHome.durationMinutes;
      tripPlans.push({
        kind: 'to_home',
        day: day,
        meetingId: last.id,
        courseLabel: last.courseLabel,
        classEndTime: last.endTime,
        durationMinutes: round1(toHome.durationMinutes),
        routeDescription: toHome.routeDescription,
        dataTier: toHome.tier,
      });
    }
  });

  var termWeeks = Math.max(1, Math.round(DateTime.deltaSeconds(schedule.termStart, schedule.termEnd) / 86400 / 7));
  var overallTier = tiersSeen.fallback ? 'fallback' : 'live';

  var profile = LwCommuteProfile.make({
    id: 'commute_' + studentId + '_' + listingId,
    student: { id: studentId },
    listing: { id: listingId },
    schedule: { id: schedule.id },
    homeLat: listing.lat,
    homeLng: listing.lng,
    weeklyCommuteMinutes: round1(weeklyMinutes),
    semesterCommuteHours: round1((weeklyMinutes * termWeeks) / 60),
    tripPlansJson: JSON.stringify(tripPlans),
    gapAnalysisJson: JSON.stringify(gapAnalyses),
    tightTransfersJson: JSON.stringify(tightTransfers),
    dataTier: overallTier,
    computedAt: DateTime.now(),
  });
  profile.merge();
  return LwCommuteProfile.make({ id: profile.id }).get(
    'id, student, listing, schedule, weeklyCommuteMinutes, semesterCommuteHours, tripPlansJson, gapAnalysisJson, tightTransfersJson, dataTier, computedAt'
  );
}

function routeHomeToBuilding(listing, building) {
  return RoutePlanner.plan(
    listing.lat,
    listing.lng,
    building.lat,
    building.lng,
    DateTime.now().toString(),
    pickMode(listing.lat, listing.lng, building.lat, building.lng),
    listing.zoneId,
    building.campus
  );
}

function routeBuildingToHome(building, listing) {
  return RoutePlanner.plan(
    building.lat,
    building.lng,
    listing.lat,
    listing.lng,
    DateTime.now().toString(),
    pickMode(listing.lat, listing.lng, building.lat, building.lng),
    listing.zoneId,
    building.campus
  );
}

function routeBuildingToBuilding(fromBuilding, toBuilding) {
  return RoutePlanner.plan(
    fromBuilding.lat,
    fromBuilding.lng,
    toBuilding.lat,
    toBuilding.lng,
    DateTime.now().toString(),
    pickMode(fromBuilding.lat, fromBuilding.lng, toBuilding.lat, toBuilding.lng),
    null,
    null
  );
}

function pickMode(lat1, lng1, lat2, lng2) {
  var distanceM = RoutePlanner.haversineMeters(lat1, lng1, lat2, lng2);
  return distanceM <= WALK_THRESHOLD_M ? 'walk' : 'transit';
}

function explodeMeetingsByDay(meetings) {
  var byDay = { MO: [], TU: [], WE: [], TH: [], FR: [], SA: [], SU: [] };
  meetings.each(function (m) {
    var days = m.daysOfWeek.split(',').map(function (d) {
      return d.trim();
    });
    days.forEach(function (day) {
      if (byDay[day]) {
        byDay[day].push({
          id: m.id,
          courseLabel: m.courseLabel,
          startTime: m.startTime,
          endTime: m.endTime,
          building: m.building,
        });
      }
    });
  });
  Object.keys(byDay).forEach(function (day) {
    byDay[day].sort(function (a, b) {
      return hhmmToMinutes(a.startTime) - hhmmToMinutes(b.startTime);
    });
  });
  return byDay;
}

function hhmmToMinutes(hhmm) {
  var parts = hhmm.split(':');
  return parseInt(parts[0], 10) * 60 + parseInt(parts[1], 10);
}

function minutesToHHMM(totalMinutes) {
  var m = Math.round(totalMinutes);
  var sign = m < 0 ? '-' : '';
  m = Math.abs(m);
  var hh = Math.floor(m / 60) % 24;
  var mm = m % 60;
  return sign + (hh < 10 ? '0' + hh : '' + hh) + ':' + (mm < 10 ? '0' + mm : '' + mm);
}

function formatHoursMinutes(totalMinutes) {
  var m = Math.max(0, Math.round(totalMinutes));
  var h = Math.floor(m / 60);
  var mm = m % 60;
  return h > 0 ? h + 'h' + (mm > 0 ? mm + 'm' : '') : mm + 'm';
}

function round1(n) {
  return Math.round(n * 10) / 10;
}
