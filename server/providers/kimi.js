import { env } from '../config/env.js';
import { callOpenAICompatible, streamOpenAICompatible } from './baseAdapter.js';

export async function generateKimiResponse({ apiKey, model, messages, supportsVision, customSystemPrompt = '', signal }) {
  const baseUrl = env.endpoints.kimiBaseUrl.replace(/\/+$/, '');
  return callOpenAICompatible({
    endpoint: `${baseUrl}/chat/completions`,
    apiKey,
    model,
    messages,
    supportsVision,
    providerId: 'kimi',
    providerLabel: 'Moonshot AI',
    customSystemPrompt,
    signal,
  });
}

export async function streamKimiResponse({ apiKey, model, messages, supportsVision, customSystemPrompt = '', onDelta, signal }) {
  const baseUrl = env.endpoints.kimiBaseUrl.replace(/\/+$/, '');
  return streamOpenAICompatible({
    endpoint: `${baseUrl}/chat/completions`,
    apiKey,
    model,
    messages,
    supportsVision,
    providerId: 'kimi',
    providerLabel: 'Moonshot AI',
    customSystemPrompt,
    onDelta,
    signal,
  });
}
