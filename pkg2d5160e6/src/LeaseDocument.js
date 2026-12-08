function deleteMyDocument() {
  var doc = this.get('id, student, originalFilename');
  var docId = doc.id;

  LeaseFinding.fetch({ filter: Filter.eq('leaseDocument', docId), limit: 500, include: 'id' }).objs.each(function (f) {
    LeaseFinding.make({ id: f.id }).remove();
  });
  LeaseClause.fetch({ filter: Filter.eq('leaseDocument', docId), limit: 500, include: 'id' }).objs.each(function (c) {
    LeaseClause.make({ id: c.id }).remove();
  });

  LwAuditEvent.make({
    actorUserId: User.myUser() ? User.myUser().id : null,
    eventCategory: 'document_delete',
    eventDescription: 'Student deleted their lease document "' + doc.originalFilename + '".',
    targetTypeName: 'LeaseDocument',
    targetId: docId,
    occurredAt: DateTime.now(),
  }).create();

  LeaseDocument.make({ id: docId }).remove();
  return true;
}
