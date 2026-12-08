var log = Logger.for('UsageGuard');

function assertUnderDailyLimit(studentId, agentType, limitPerDay) {
  if (!studentId) {
    // System/anonymous calls (e.g. the eval harness) have nothing to meter against.
    return;
  }
  var cutoff = DateTime.now().minusHours(UsageGuard.QUOTA_WINDOW_HOURS);
  var runCount = LwAgentRun.fetchCount({
    filter: Filter.eq('student', studentId).and(Filter.eq('agentType', agentType)).and(Filter.ge('startedAt', cutoff)),
  });

  if (runCount >= limitPerDay) {
    log.warn('Student {} hit the {} daily quota ({}/{}).', studentId, agentType, runCount, limitPerDay);
    try {
      LwAgentRun.make({
        student: { id: studentId },
        agentType: agentType,
        latencyMs: 0,
        tokenCount: 0,
        startedAt: DateTime.now(),
        completedAt: DateTime.now(),
        success: false,
        errorMessage: 'quota_exceeded',
      }).create();
    } catch (e) {
      log.warn('Failed to log quota rejection: {}', e.message);
    }
    throw new Error(
      UsageGuard.QUOTA_ERROR_PREFIX + "you've used this feature " + runCount + ' time(s) in the last ' +
      UsageGuard.QUOTA_WINDOW_HOURS + ' hours (limit ' + limitPerDay + '). Please try again later.'
    );
  }
}

function assertTextLength(text, maxChars, fieldLabel) {
  var len = text ? text.length : 0;
  if (len > maxChars) {
    throw new Error(
      'Your ' + fieldLabel + ' is too long (' + len + ' characters; limit ' + maxChars +
      '). Please shorten it and try again.'
    );
  }
}

function assertUploadSize(base64Content) {
  // Base64 encodes 3 raw bytes as 4 characters, so decoded size ≈ length * 3/4
  // (minus padding, which we ignore — this is a cheap pre-check, not exact).
  var approxDecodedBytes = Math.floor((base64Content ? base64Content.length : 0) * 0.75);
  if (approxDecodedBytes > UsageGuard.MAX_UPLOAD_BYTES) {
    throw new Error(
      'This file is too large (~' + Math.round(approxDecodedBytes / 1000000) + ' MB; limit ' +
      Math.round(UsageGuard.MAX_UPLOAD_BYTES / 1000000) + ' MB). Please upload a smaller document.'
    );
  }
}
