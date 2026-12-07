import { callOpenAICompatible, streamOpenAICompatible } from './baseAdapter.js';

export async function generateDeepSeekResponse({ apiKey, model, messages, supportsVision, customSystemPrompt = '', signal }) {
  return callOpenAICompatible({
    endpoint: 'https://api.deepseek.com/chat/completions',
    apiKey,
    model,
    messages,
    supportsVision,
    providerId: 'deepseek',
    providerLabel: 'DeepSeek',
    customSystemPrompt,
    signal,
  });
}

export async function streamDeepSeekResponse({ apiKey, model, messages, supportsVision, customSystemPrompt = '', onDelta, signal }) {
  return streamOpenAICompatible({
    endpoint: 'https://api.deepseek.com/chat/completions',
    apiKey,
    model,
    messages,
    supportsVision,
    providerId: 'deepseek',
    providerLabel: 'DeepSeek',
    customSystemPrompt,
    onDelta,
    signal,
  });
}
