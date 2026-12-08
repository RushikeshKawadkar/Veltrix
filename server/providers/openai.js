import {
  callOpenAICompatible,
  streamOpenAICompatible,
  testOpenAISdkConnection,
} from './baseAdapter.js';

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

export async function testOpenAIConnection({ apiKey, model, signal }) {
  return testOpenAISdkConnection({
    apiKey,
    model,
    providerId: 'openai',
    providerLabel: 'OpenAI',
    signal,
  });
}
