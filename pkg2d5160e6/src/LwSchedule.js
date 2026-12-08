var DAY_CODE_BY_JS_DAY = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];

function importIcs(studentId, icsText, termNameOverride) {
  var veventBlocks = icsText.split('BEGIN:VEVENT').slice(1).map(function (block) {
    return block.split('END:VEVENT')[0];
  });

  var timezoneMatch = icsText.match(/X-WR-TIMEZONE:(.+)/);
  var timezone = timezoneMatch ? timezoneMatch[1].trim() : 'America/Detroit';

  var parsedEvents = [];
  var minDate = null;
  var maxDate = null;

  veventBlocks.forEach(function (block) {
    var summary = extractLine(block, 'SUMMARY');
    var location = extractLine(block, 'LOCATION');
    var dtstartLine = extractFullLine(block, 'DTSTART');
    var dtendLine = extractFullLine(block, 'DTEND');
    var rruleLine = extractFullLine(block, 'RRULE');

    if (!summary || !dtstartLine || !dtendLine) {
      return;
    }

    var dtstart = parseIcsDateTime(dtstartLine);
    var dtend = parseIcsDateTime(dtendLine);

    var daysOfWeek;
    var untilDate = null;
    if (rruleLine) {
      var bydayMatch = rruleLine.match(/BYDAY=([A-Z,]+)/);
      daysOfWeek = bydayMatch ? bydayMatch[1] : dtstart.weekdayCode;
      var untilMatch = rruleLine.match(/UNTIL=(\d{8})/);
      if (untilMatch) {
        untilDate = untilMatch[1];
      }
    } else {
      daysOfWeek = dtstart.weekdayCode;
    }

    var startDateNum = dtstart.year * 10000 + dtstart.month * 100 + dtstart.day;
    if (minDate === null || startDateNum < minDate) {
      minDate = startDateNum;
    }
    var endBound = untilDate ? parseInt(untilDate, 10) : startDateNum;
    if (maxDate === null || endBound > maxDate) {
      maxDate = endBound;
    }

    parsedEvents.push({
      courseLabel: summary,
      rawLocation: location,
      daysOfWeek: daysOfWeek,
      startTime: pad2(dtstart.hour) + ':' + pad2(dtstart.minute),
      endTime: pad2(dtend.hour) + ':' + pad2(dtend.minute),
    });
  });

  if (parsedEvents.length === 0) {
    throw new Error('No VEVENT entries with DTSTART/DTEND found in the .ics file.');
  }

  var termStartIso = numToIsoDate(minDate);
  var termEndIso = numToIsoDate(maxDate);

  var buildings = LwCampusBuilding.fetch({ limit: 50, include: 'id, buildingCode' }).objs;
  var buildingByCode = {};
  buildings.each(function (b) {
    buildingByCode[b.buildingCode] = b.id;
  });

  var schedule = LwSchedule.make({
    student: { id: studentId },
    termName: termNameOverride || 'Imported schedule (' + termStartIso.substring(0, 10) + ')',
    termStart: DateTime.fromString(termStartIso),
    termEnd: DateTime.fromString(termEndIso),
    timezone: timezone,
    ingestSource: 'ics_upload',
    provenance: 'user_upload',
  }).create();

  parsedEvents.forEach(function (ev) {
    var codeMatch = ev.rawLocation ? ev.rawLocation.match(/\(([A-Z0-9]+)\)\s*$/) : null;
    var buildingId = codeMatch ? buildingByCode[codeMatch[1]] : null;
    LwClassMeeting.make({
      schedule: { id: schedule.id },
      courseLabel: ev.courseLabel,
      daysOfWeek: ev.daysOfWeek,
      startTime: ev.startTime,
      endTime: ev.endTime,
      building: buildingId ? { id: buildingId } : null,
      rawLocation: ev.rawLocation,
    }).create();
  });

  return LwSchedule.make({ id: schedule.id }).get('id, termName, termStart, termEnd, timezone, provenance');
}

function extractLine(block, key) {
  var regex = new RegExp(key + ':(.+)');
  var m = block.match(regex);
  return m ? m[1].trim() : null;
}

function extractFullLine(block, key) {
  var regex = new RegExp(key + '[^\\n\\r]*');
  var m = block.match(regex);
  return m ? m[0].trim() : null;
}

function parseIcsDateTime(line) {
  var valueMatch = line.match(/:(\d{8}T\d{6})/);
  if (!valueMatch) {
    throw new Error('Could not parse date/time from: ' + line);
  }
  var raw = valueMatch[1];
  var year = parseInt(raw.substring(0, 4), 10);
  var month = parseInt(raw.substring(4, 6), 10);
  var day = parseInt(raw.substring(6, 8), 10);
  var hour = parseInt(raw.substring(9, 11), 10);
  var minute = parseInt(raw.substring(11, 13), 10);
  var jsDate = new Date(year, month - 1, day);
  return {
    year: year,
    month: month,
    day: day,
    hour: hour,
    minute: minute,
    weekdayCode: DAY_CODE_BY_JS_DAY[jsDate.getDay()],
  };
}

function pad2(n) {
  return n < 10 ? '0' + n : '' + n;
}

function numToIsoDate(num) {
  var s = '' + num;
  return s.substring(0, 4) + '-' + s.substring(4, 6) + '-' + s.substring(6, 8) + 'T00:00:00Z';
}
