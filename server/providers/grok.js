import { callOpenAICompatible, streamOpenAICompatible } from './baseAdapter.js';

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
    endpoint: 'https://api.x.ai/v1/chat/completions',
    apiKey,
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
    endpoint: 'https://api.x.ai/v1/chat/completions',
    apiKey,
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
