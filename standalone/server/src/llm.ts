import Anthropic from '@anthropic-ai/sdk';
import { getConfigValue, setConfigValue, clearConfigValue } from './appConfig.js';

export interface CompletionResult {
  text: string;
  totalTokens: number;
}

const DEFAULT_MODEL = 'claude-3-5-sonnet-20241022';

function resolveApiKey(): string {
  const configured = getConfigValue('anthropic_api_key');
  const key = configured || process.env.ANTHROPIC_API_KEY;
  if (!key) {
    throw new Error(
      'No LLM API key configured. Set ANTHROPIC_API_KEY in server/.env, or paste a key on the Admin page (stored locally, never sent anywhere but Anthropic).'
    );
  }
  return key;
}

function resolveModel(): string {
  return getConfigValue('anthropic_model') || process.env.ANTHROPIC_MODEL || DEFAULT_MODEL;
}

/**
 * The single entry point for every LLM call this app makes — the standalone
 * equivalent of `LeaseWiseLlmClient.complete` in the original C3 app. Same
 * signature and return shape (`{text, totalTokens}`) so every ported agent
 * module (leaseChat, clauseClassifier, housingMatchEngine, routerAgent) is
 * an almost line-for-line port of its C3 `.js` source.
 */
export async function complete(systemPrompt: string, userPrompt: string, maxTokens?: number): Promise<CompletionResult> {
  const apiKey = resolveApiKey();
  const model = resolveModel();
  const client = new Anthropic({ apiKey });

  const response = await client.messages.create({
    model,
    max_tokens: maxTokens && maxTokens > 0 ? maxTokens : 2000,
    system: systemPrompt,
    messages: [{ role: 'user', content: userPrompt }],
  });

  const textBlock = response.content.find((b) => b.type === 'text');
  const text = textBlock && textBlock.type === 'text' ? textBlock.text : '';
  const totalTokens = (response.usage?.input_tokens || 0) + (response.usage?.output_tokens || 0);

  return { text, totalTokens };
}

export function isLlmConfigured(): boolean {
  try {
    resolveApiKey();
    return true;
  } catch {
    return false;
  }
}

/**
 * Stores the Anthropic API key (and optional model override) in the local
 * `app_config` table. Repurposed from the original `LeaseWiseLlmClient`'s
 * "bring your own AWS Bedrock account" flow — this standalone build has no
 * platform-default client to fall back to, so configuring a key here IS
 * what makes every LLM-backed feature work at all. Called only from the
 * Admin page's input field; the key never passes through chat.
 */
export function setCredentials(apiKey: string, modelId?: string | null): boolean {
  if (!apiKey || apiKey.trim().length === 0) {
    throw new Error('API key must not be empty.');
  }
  setConfigValue('anthropic_api_key', apiKey.trim());
  if (modelId && modelId.trim()) {
    setConfigValue('anthropic_model', modelId.trim());
  }
  return true;
}

export function clearCredentials(): boolean {
  clearConfigValue('anthropic_api_key');
  clearConfigValue('anthropic_model');
  return true;
}
