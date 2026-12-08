import {
  callOpenAICompatible,
  streamOpenAICompatible,
  testOpenAISdkConnection,
} from './baseAdapter.js';

const DEEPSEEK_BASE_URL = 'https://api.deepseek.com';

export async function generateDeepSeekResponse({ apiKey, model, messages, supportsVision, customSystemPrompt = '', signal }) {
  return callOpenAICompatible({
    apiKey,
    baseURL: DEEPSEEK_BASE_URL,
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
    apiKey,
    baseURL: DEEPSEEK_BASE_URL,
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

export async function testDeepSeekConnection({ apiKey, model, signal }) {
  return testOpenAISdkConnection({
    apiKey,
    baseURL: DEEPSEEK_BASE_URL,
    model,
    providerId: 'deepseek',
    providerLabel: 'DeepSeek',
    signal,
  });
}
