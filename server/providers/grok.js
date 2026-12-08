import {
  callOpenAICompatible,
  streamOpenAICompatible,
  testOpenAISdkConnection,
} from './baseAdapter.js';

const XAI_BASE_URL = 'https://api.x.ai/v1';

export async function generateGrokResponse({
  apiKey,
  model,
  messages,
  supportsVision,
  supportsReasoning,
  thinkMode,
  customSystemPrompt = '',
  signal,
}) {
  const extraBody =
    thinkMode && supportsReasoning ? { reasoning_effort: 'high' } : {};

  return callOpenAICompatible({
    apiKey,
    baseURL: XAI_BASE_URL,
    model,
    messages,
    supportsVision,
    providerId: 'grok',
    providerLabel: 'xAI',
    extraBody,
    customSystemPrompt,
    signal,
  });
}

export async function streamGrokResponse({
  apiKey,
  model,
  messages,
  supportsVision,
  supportsReasoning,
  thinkMode,
  customSystemPrompt = '',
  onDelta,
  signal,
}) {
  const extraBody =
    thinkMode && supportsReasoning ? { reasoning_effort: 'high' } : {};

  return streamOpenAICompatible({
    apiKey,
    baseURL: XAI_BASE_URL,
    model,
    messages,
    supportsVision,
    providerId: 'grok',
    providerLabel: 'xAI',
    extraBody,
    customSystemPrompt,
    onDelta,
    signal,
  });
}

export async function testGrokConnection({ apiKey, model, signal }) {
  return testOpenAISdkConnection({
    apiKey,
    baseURL: XAI_BASE_URL,
    model,
    providerId: 'grok',
    providerLabel: 'xAI Grok',
    signal,
  });
}
