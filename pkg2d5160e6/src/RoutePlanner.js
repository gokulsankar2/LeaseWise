var log = Logger.for('RoutePlanner');

function plan(originLat, originLng, destLat, destLng, arriveByIso, mode, zoneId, destCampus) {
  var distanceMeters = haversineMeters(originLat, originLng, destLat, destLng);

  if (GoogleRoutesConfig.isConfigured() && !CircuitBreaker.isOpen('google_routes')) {
    try {
      var liveResult = tryLiveRoute(originLat, originLng, destLat, destLng, arriveByIso, mode, distanceMeters);
      if (liveResult) {
        CircuitBreaker.recordSuccess('google_routes');
        return liveResult;
      }
    } catch (e) {
      log.warn('Google Routes call failed, falling back to zone/estimate tier: {}', e.message);
      CircuitBreaker.recordFailure('google_routes');
    }
  }

  if (zoneId && destCampus) {
    var fallbackResult = tryZoneFallback(zoneId, destCampus, mode, distanceMeters);
    if (fallbackResult) {
      return fallbackResult;
    }
  }

  return straightLineEstimate(distanceMeters, mode);
}

function tryLiveRoute(originLat, originLng, destLat, destLng, arriveByIso, mode, distanceMeters) {
  GoogleRoutesClient.ensureConfigured();
  var apiKey = GoogleRoutesConfig.inst().secretValue('apiKey');
  var travelMode = mode === 'transit' ? 'TRANSIT' : 'WALK';

  var body = {
    origin: { location: { latLng: { latitude: originLat, longitude: originLng } } },
    destination: { location: { latLng: { latitude: destLat, longitude: destLng } } },
    travelMode: travelMode,
    computeAlternativeRoutes: true,
    languageCode: 'en-US',
    units: 'IMPERIAL',
  };
  // Simplification: Google's computeRoutes defaults transit departure to "now"
  // when no departureTime/arrivalTime is given. Matching the exact class
  // weekday/time would need full timezone-aware date math; `arriveByIso` is
  // accepted for a future precision pass but not sent on this call.

  var fieldMask = 'routes.duration,routes.distanceMeters,routes.description';
  var response = GoogleRoutesClient.computeRoutes(apiKey, fieldMask, body);
  if (!response.succeeded()) {
    throw new Error('Google Routes HTTP ' + response.statusCode + ': ' + response.string());
  }
  var parsed = response.json();
  if (!parsed.routes || parsed.routes.length === 0) {
    return null;
  }

  var primary = parsed.routes[0];
  var primaryMinutes = parseDurationSeconds(primary.duration) / 60;
  // Google's computeRoutes returns a single traffic-aware point estimate, not a
  // percentile distribution. Pad by 15% to approximate p85 until enough
  // ArrivalPrediction history exists to compute a true p85 (see LwTravelTimeStat).
  var p85Minutes = primaryMinutes * 1.15;

  var fields = {
    durationMinutes: p85Minutes,
    distanceMeters: primary.distanceMeters || distanceMeters,
    tier: 'live',
    routeDescription: primary.description || (mode === 'transit' ? 'Transit route' : 'Walking route'),
    mode: mode,
  };

  if (parsed.routes.length > 1) {
    var backup = parsed.routes[1];
    fields.backupDurationMinutes = (parseDurationSeconds(backup.duration) / 60) * 1.15;
    fields.backupRouteDescription = backup.description || 'Alternate route';
  }

  return RoutePlanner.PlanResult.make(fields);
}

function parseDurationSeconds(durationStr) {
  if (!durationStr) {
    return 0;
  }
  var match = ('' + durationStr).match(/(\d+)s/);
  return match ? parseInt(match[1], 10) : 0;
}

function tryZoneFallback(zoneId, destCampus, mode, distanceMeters) {
  var result = ZoneTravelFallback.fetch({
    filter: Filter.eq('zoneId', zoneId).and().eq('toCampus', destCampus),
    limit: 1,
  });
  if (!result.objs || result.objs.length === 0) {
    return null;
  }
  var row = result.objs.at(0);
  var minutes = mode === 'transit' && row.busDoorDoorMinP85Est != null ? row.busDoorDoorMinP85Est : row.walkMinEst;
  if (minutes == null) {
    return null;
  }
  return RoutePlanner.PlanResult.make({
    durationMinutes: minutes,
    distanceMeters: row.straightLineM || distanceMeters,
    tier: 'fallback',
    routeDescription: mode === 'transit' ? 'Magic Bus / TheRide (scheduled estimate)' : 'Walking (estimated)',
    mode: mode,
  });
}

function straightLineEstimate(distanceMeters, mode) {
  var walkSpeedMps = 1.3;
  var detourFactor = 1.3;
  var walkMinutes = (distanceMeters * detourFactor) / walkSpeedMps / 60;
  var minutes = mode === 'transit' ? Math.max(walkMinutes * 0.6, 10) : walkMinutes;
  return RoutePlanner.PlanResult.make({
    durationMinutes: minutes,
    distanceMeters: distanceMeters,
    tier: 'fallback',
    routeDescription: mode === 'transit' ? 'Estimated transit (no zone data)' : 'Estimated walk (straight-line)',
    mode: mode,
  });
}

function haversineMeters(lat1, lng1, lat2, lng2) {
  var earthRadiusM = 6371000;
  var toRad = function (deg) {
    return (deg * Math.PI) / 180;
  };
  var dLat = toRad(lat2 - lat1);
  var dLng = toRad(lng2 - lng1);
  var a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  var c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return earthRadiusM * c;
}
