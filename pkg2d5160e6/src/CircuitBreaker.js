var log = Logger.for('CircuitBreaker');

function isOpen(sourceName) {
  var state = forSource(sourceName);
  if (!state || state.state !== 'open') {
    return false;
  }
  var cooldownElapsed = DateTime.deltaSeconds(state.openedAt, DateTime.now()) >= CircuitBreaker.COOLDOWN_MINUTES * 60;
  if (cooldownElapsed) {
    log.info('Circuit breaker for {} cooldown elapsed; allowing one half-open probe.', sourceName);
    return false;
  }
  return true;
}

function recordSuccess(sourceName) {
  upsert(sourceName, {
    consecutiveFailures: 0,
    state: 'closed',
    openedAt: null,
    lastSuccessAt: DateTime.now(),
  });
  return true;
}

function recordFailure(sourceName) {
  var existing = forSource(sourceName);
  var failures = (existing ? existing.consecutiveFailures : 0) + 1;
  var tripped = failures >= CircuitBreaker.FAILURE_THRESHOLD;
  var fields = {
    consecutiveFailures: failures,
    lastFailureAt: DateTime.now(),
  };
  if (tripped) {
    fields.state = 'open';
    fields.openedAt = DateTime.now();
    log.warn('Circuit breaker for {} tripped OPEN after {} consecutive failures.', sourceName, failures);
  } else if (!existing) {
    fields.state = 'closed';
  }
  upsert(sourceName, fields);
  return true;
}

function forSource(sourceName) {
  var rows = CircuitBreakerState.fetch({
    filter: Filter.eq('sourceName', sourceName),
    limit: 1,
    include: 'id, sourceName, consecutiveFailures, state, openedAt, lastFailureAt, lastSuccessAt',
  }).objs;
  return rows.length > 0 ? rows.at(0) : null;
}

function upsert(sourceName, fields) {
  var existing = forSource(sourceName);
  if (existing) {
    CircuitBreakerState.make(withId(fields, existing.id)).merge();
  } else {
    CircuitBreakerState.make(withSourceName(fields, sourceName, {
      consecutiveFailures: 0,
      state: 'closed',
    })).create();
  }
}

function withId(fields, id) {
  var out = { id: id };
  Object.keys(fields).forEach(function (k) { out[k] = fields[k]; });
  return out;
}

function withSourceName(fields, sourceName, defaults) {
  var out = { sourceName: sourceName };
  Object.keys(defaults).forEach(function (k) { out[k] = defaults[k]; });
  Object.keys(fields).forEach(function (k) { out[k] = fields[k]; });
  return out;
}
