import { env } from '../config/env.js';
import {
  callOpenAICompatible,
  streamOpenAICompatible,
  testOpenAISdkConnection,
} from './baseAdapter.js';

function getKimiBaseUrl() {
  return env.endpoints.kimiBaseUrl.replace(/\/+$/, '');
}

export async function generateKimiResponse({ apiKey, model, messages, supportsVision, customSystemPrompt = '', signal }) {
  return callOpenAICompatible({
    apiKey,
    baseURL: getKimiBaseUrl(),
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
  return streamOpenAICompatible({
    apiKey,
    baseURL: getKimiBaseUrl(),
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

export async function testKimiConnection({ apiKey, model, signal }) {
  return testOpenAISdkConnection({
    apiKey,
    baseURL: getKimiBaseUrl(),
    model,
    providerId: 'kimi',
    providerLabel: 'Moonshot AI (Kimi)',
    signal,
  });
}
