var log = Logger.for('GeocodingService');

function geocodeAddress(address) {
  CensusGeocoderClient.ensureConfigured();
  if (!CircuitBreaker.isOpen('census_geocoder')) {
    try {
      var censusResp = CensusGeocoderClient.geocodeOneLine(address, 'Public_AR_Current', 'json');
      var matches = censusResp && censusResp.result && censusResp.result.addressMatches;
      if (matches && matches.length > 0) {
        CircuitBreaker.recordSuccess('census_geocoder');
        var m = matches[0];
        return GeocodingService.GeocodeResult.make({
          lat: m.coordinates.y,
          lng: m.coordinates.x,
          source: 'census',
          matched: true,
          matchedAddress: m.matchedAddress,
        });
      }
      CircuitBreaker.recordSuccess('census_geocoder'); // reachable, just no match for this address — not a source-health failure
    } catch (e) {
      log.warn('Census geocoder failed for "{}": {}', address, e.message);
      CircuitBreaker.recordFailure('census_geocoder');
    }
  } else {
    log.info('Census geocoder circuit breaker open; skipping straight to Nominatim.');
  }

  NominatimClient.ensureConfigured();
  if (!CircuitBreaker.isOpen('nominatim')) {
    try {
      var nomResp = NominatimClient.search('LeaseWise/1.0 (U-M student housing app)', address, 'json', 1);
      if (nomResp && nomResp.length > 0) {
        CircuitBreaker.recordSuccess('nominatim');
        var n = nomResp[0];
        return GeocodingService.GeocodeResult.make({
          lat: parseFloat(n.lat),
          lng: parseFloat(n.lon),
          source: 'nominatim',
          matched: true,
          matchedAddress: n.display_name,
        });
      }
      CircuitBreaker.recordSuccess('nominatim');
    } catch (e) {
      log.warn('Nominatim geocoder failed for "{}": {}', address, e.message);
      CircuitBreaker.recordFailure('nominatim');
    }
  } else {
    log.info('Nominatim circuit breaker open; no geocoder available for this address.');
  }

  return GeocodingService.GeocodeResult.make({ matched: false, source: 'none' });
}

function backfillBuildings() {
  var buildings = LwCampusBuilding.fetch({
    limit: 50,
    include: 'id, buildingCode, buildingName, address, lat, lng',
  }).objs;

  var geocodedCount = 0;
  var flaggedCount = 0;
  var unmatchedCount = 0;
  var flagged = [];

  buildings.each(function (b) {
    var result = GeocodingService.geocodeAddress(b.address);
    if (!result.matched) {
      unmatchedCount++;
      return;
    }
    geocodedCount++;
    var deltaM = RoutePlanner.haversineMeters(b.lat, b.lng, result.lat, result.lng);
    var pendingReview = deltaM > 150;
    if (pendingReview) {
      flaggedCount++;
      flagged.push({
        buildingCode: b.buildingCode,
        deltaMeters: Math.round(deltaM),
        oldLat: b.lat,
        oldLng: b.lng,
        newLat: result.lat,
        newLng: result.lng,
      });
    }

    // Never overwrite lat/lng silently: record the delta and quality flag only.
    // An admin reviews flagged buildings before coordinates are updated.
    LwCampusBuilding.make({
      id: b.id,
      coordQuality: 'geocoded',
      coordDeltaMeters: deltaM,
      pendingReview: pendingReview,
    }).merge();
  });

  return GeocodingService.BackfillResult.make({
    totalBuildings: buildings.length,
    geocodedCount: geocodedCount,
    flaggedCount: flaggedCount,
    unmatchedCount: unmatchedCount,
    flaggedBuildingsJson: JSON.stringify(flagged),
  });
}
