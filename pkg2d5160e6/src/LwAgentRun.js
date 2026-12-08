// Bounds the aggregation read so this stays a quick admin-dashboard query
// rather than an unbounded scan; a production deployment at much higher
// volume would roll this up into a scheduled summary table instead.
var MAX_ROWS_SCANNED = 5000;

function usageSummary(windowHours) {
  var filter = null;
  if (windowHours != null) {
    var cutoff = DateTime.now().minusHours(windowHours);
    filter = Filter.ge('startedAt', cutoff);
  }

  var fetchSpec = { limit: MAX_ROWS_SCANNED, include: 'agentType, tokenCount, errorMessage, latencyMs, student' };
  if (filter) {
    fetchSpec.filter = filter;
  }
  var rows = LwAgentRun.fetch(fetchSpec).objs;

  var totalTokens = 0;
  var quotaRejections = 0;
  var byType = {};
  var latencies = [];
  var studentIds = {};
  rows.each(function (row) {
    var type = row.agentType || 'unknown';
    if (!byType[type]) {
      byType[type] = { agentType: type, runCount: 0, tokenCount: 0 };
    }
    byType[type].runCount += 1;
    byType[type].tokenCount += row.tokenCount || 0;
    totalTokens += row.tokenCount || 0;
    if (row.errorMessage === 'quota_exceeded') {
      quotaRejections += 1;
    }
    if (typeof row.latencyMs === 'number') {
      latencies.push(row.latencyMs);
    }
    if (row.student) {
      studentIds[row.student.id] = true;
    }
  });

  var byAgentType = Object.keys(byType).map(function (k) { return byType[k]; });
  byAgentType.sort(function (a, b) { return b.tokenCount - a.tokenCount; });

  latencies.sort(function (a, b) { return a - b; });

  return LwAgentRun.UsageSummary.make({
    windowHours: windowHours != null ? windowHours : null,
    totalRuns: rows.length,
    totalTokens: totalTokens,
    quotaRejections: quotaRejections,
    latencyP50Ms: percentile(latencies, 0.5),
    latencyP95Ms: percentile(latencies, 0.95),
    activeStudentCount: Object.keys(studentIds).length,
    byAgentTypeJson: JSON.stringify(byAgentType),
  });
}

// Nearest-rank percentile over an already-sorted array. Returns null for an
// empty array rather than NaN/0, so the UI can show "n/a" instead of a
// misleading zero.
function percentile(sortedValues, p) {
  if (sortedValues.length === 0) return null;
  var idx = Math.min(sortedValues.length - 1, Math.ceil(p * sortedValues.length) - 1);
  return sortedValues[Math.max(0, idx)];
}
