function ensureConfigured() {
  var current = null;
  try {
    current = CensusGeocoderClient.make().config().configValue('url');
  } catch (e) {
    current = null;
  }
  if (current !== 'https://geocoding.geo.census.gov/') {
    CensusGeocoderClient.setApiUrlAndAuth('https://geocoding.geo.census.gov/', '');
  }
}
