function ensureConfigured() {
  var current = null;
  try {
    current = GoogleRoutesClient.make().config().configValue('url');
  } catch (e) {
    current = null;
  }
  if (current !== 'https://routes.googleapis.com/') {
    GoogleRoutesClient.setApiUrlAndAuth('https://routes.googleapis.com/', '');
  }
}
