import { callOpenAICompatible, streamOpenAICompatible } from './baseAdapter.js';

export async function generateOpenAIResponse({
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
    endpoint: 'https://api.openai.com/v1/chat/completions',
    apiKey,
    model,
    messages,
    supportsVision,
    providerId: 'openai',
    providerLabel: 'OpenAI',
    extraBody,
    customSystemPrompt,
    signal,
  });
}

export async function streamOpenAIResponse({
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
    endpoint: 'https://api.openai.com/v1/chat/completions',
    apiKey,
    model,
    messages,
    supportsVision,
    providerId: 'openai',
    providerLabel: 'OpenAI',
    extraBody,
    customSystemPrompt,
    onDelta,
    signal,
  });
}
