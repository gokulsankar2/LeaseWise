function setApiKey(key) {
  if (!key || key.trim().length === 0) {
    throw new Error('API key must not be empty.');
  }
  GoogleRoutesConfig.inst().setSecretValue('apiKey', key.trim(), ConfigOverride.APP);
  return true;
}

function isConfigured() {
  var key = null;
  try {
    key = GoogleRoutesConfig.inst().secretValue('apiKey');
  } catch (e) {
    return false;
  }
  return !!(key && key.length > 0);
}

function clearApiKey() {
  GoogleRoutesConfig.inst().clearSecretValue('apiKey', ConfigOverride.APP);
  return true;
}
