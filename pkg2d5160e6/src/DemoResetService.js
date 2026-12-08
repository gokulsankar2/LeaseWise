var log = Logger.for('DemoResetService');

function resetJudgeDemo() {
  var studentId = DemoResetService.JUDGE_DEMO_STUDENT_ID;

  var matchRequestIds = toJsArray(LwMatchRequest.fetch({
    filter: 'student == "' + studentId + '"',
    limit: 500,
    include: 'id',
  }).objs).map(function (r) { return r.id; });
  var deletedMatchRequests = matchRequestIds.length;
  if (matchRequestIds.length > 0) {
    LwMatchResult.removeAll({ filter: Filter.intersects('matchRequest', matchRequestIds) }, true);
    LwMatchRequest.removeAll({ filter: Filter.intersects('id', matchRequestIds) }, true);
  }

  var commuteProfileIds = toJsArray(LwCommuteProfile.fetch({
    filter: 'student == "' + studentId + '"',
    limit: 500,
    include: 'id',
  }).objs).map(function (p) { return p.id; });
  var deletedCommuteProfiles = commuteProfileIds.length;
  if (commuteProfileIds.length > 0) {
    LwCommuteProfile.removeAll({ filter: Filter.intersects('id', commuteProfileIds) }, true);
  }

  var allDocs = toJsArray(LeaseDocument.fetch({
    filter: 'student == "' + studentId + '"',
    limit: 200,
    include: 'id, originalFilename',
  }).objs);
  var prefix = DemoResetService.CANONICAL_LEASE_FILENAME_PREFIX;
  var toDelete = allDocs.filter(function (d) {
    return (d.originalFilename || '').indexOf(prefix) !== 0;
  });
  var preservedCount = allDocs.length - toDelete.length;
  toDelete.forEach(function (d) {
    try {
      LeaseDocument.make({ id: d.id }).get('id').deleteMyDocument();
    } catch (e) {
      log.warn('Failed to delete lease document {} during demo reset: {}', d.id, e.message);
    }
  });

  // Restores the student profile, schedule, class meetings, and the 3 seeded
  // saved listings to their shipped values, in case a judge edited any of
  // them. Safe/idempotent — every seed row has a fixed id.
  C3.pkg().upsertAllSeed();

  return DemoResetService.ResetResult.make({
    deletedMatchRequests: deletedMatchRequests,
    deletedCommuteProfiles: deletedCommuteProfiles,
    deletedLeaseDocuments: toDelete.length,
    preservedLeaseDocuments: preservedCount,
    reseeded: true,
  });
}

function toJsArray(collection) {
  var arr = [];
  if (!collection) return arr;
  collection.each(function (item) {
    arr.push(item);
  });
  return arr;
}
