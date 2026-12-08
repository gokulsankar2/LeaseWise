var ISO_DAY_TO_CODE = ['MO', 'TU', 'WE', 'TH', 'FR', 'SA', 'SU']; // index 0 -> DateTime.dayOfWeek === 1

function exportIcs() {
  var schedule = LwSchedule.make({ id: this.schedule.id }).get('id, termStart, termEnd, termName');
  var tripPlans = JSON.parse(this.tripPlansJson || '[]');
  var toClass = tripPlans.filter(function (t) {
    return t.kind === 'to_class';
  });

  var lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//LeaseWise//Commute Export//EN', 'CALSCALE:GREGORIAN'];
  var until = schedule.termEnd.format('yyyyMMdd') + 'T235959Z';

  toClass.forEach(function (trip, idx) {
    var firstDate = firstOccurrenceOnOrAfter(schedule.termStart, trip.day);
    var leaveParts = trip.leaveByTime.split(':');
    var hour = parseInt(leaveParts[0], 10);
    var minute = parseInt(leaveParts[1], 10);
    var startDateTime = firstDate.withTimeAtStartOfDay().plusHours(hour).plusMinutes(minute);
    var endDateTime = startDateTime.plusMinutes(5);

    lines.push('BEGIN:VEVENT');
    lines.push('UID:leavenow-' + idx + '-' + trip.meetingId + '@leasewise');
    lines.push('SUMMARY:Leave now for ' + trip.courseLabel);
    lines.push('DTSTART;TZID=America/Detroit:' + startDateTime.format("yyyyMMdd'T'HHmmss"));
    lines.push('DTEND;TZID=America/Detroit:' + endDateTime.format("yyyyMMdd'T'HHmmss"));
    lines.push('RRULE:FREQ=WEEKLY;BYDAY=' + trip.day + ';UNTIL=' + until);
    lines.push(
      'DESCRIPTION:Estimated travel time ' +
        trip.durationMinutes +
        ' min (' +
        trip.dataTier +
        ' tier). Route: ' +
        (trip.routeDescription || '')
    );
    lines.push('END:VEVENT');
  });

  lines.push('END:VCALENDAR');
  return lines.join('\r\n');
}

function firstOccurrenceOnOrAfter(startDateTime, dayCode) {
  var targetIso = ISO_DAY_TO_CODE.indexOf(dayCode) + 1;
  var current = startDateTime;
  for (var i = 0; i < 7; i++) {
    if (current.dayOfWeek === targetIso) {
      return current;
    }
    current = current.plusDays(1);
  }
  return startDateTime;
}
