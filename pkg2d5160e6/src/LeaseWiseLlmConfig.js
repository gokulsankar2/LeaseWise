function isConfigured() {
  try {
    return !!LeaseWiseLlmConfig.inst().configValue('credentialsConfigured');
  } catch (e) {
    return false;
  }
}
