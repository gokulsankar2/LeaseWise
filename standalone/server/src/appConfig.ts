import { db } from './db.js';

/**
 * Generic local key/value config store, replacing C3's Config/Secret
 * framework for this standalone build (GoogleRoutesConfig.apiKey,
 * LeaseWiseLlmConfig overrides, etc.). See README "Secrets" for why this is
 * fine for a personal fallback app but not a substitute for real secret
 * management in a multi-user deployment.
 */
export function getConfigValue(key: string): string | null {
  const row = db.prepare('SELECT value FROM app_config WHERE key = ?').get(key) as { value: string } | undefined;
  return row ? row.value : null;
}

export function setConfigValue(key: string, value: string): void {
  db.prepare('INSERT INTO app_config (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value').run(key, value);
}

export function clearConfigValue(key: string): void {
  db.prepare('DELETE FROM app_config WHERE key = ?').run(key);
}
