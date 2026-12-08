function ensureConfigured() {
  var current = null;
  try {
    current = NominatimClient.make().config().configValue('url');
  } catch (e) {
    current = null;
  }
  if (current !== 'https://nominatim.openstreetmap.org/') {
    NominatimClient.setApiUrlAndAuth('https://nominatim.openstreetmap.org/', '');
  }
}
