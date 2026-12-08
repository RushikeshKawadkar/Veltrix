import { resolveModelForProvider } from '../config/modelsRegistry.js';
import { ProviderError } from './baseAdapter.js';
import { generateGeminiResponse, streamGeminiResponse, testGeminiConnection } from './gemini.js';
import { generateOpenAIResponse, streamOpenAIResponse, testOpenAIConnection } from './openai.js';
import { generateAnthropicResponse, streamAnthropicResponse, testAnthropicConnection } from './anthropic.js';
import { generateDeepSeekResponse, streamDeepSeekResponse, testDeepSeekConnection } from './deepseek.js';
import { generateGrokResponse, streamGrokResponse, testGrokConnection } from './grok.js';
import { generatePerplexityResponse, streamPerplexityResponse, testPerplexityConnection } from './perplexity.js';
import { generateKimiResponse, streamKimiResponse, testKimiConnection } from './kimi.js';

const ADAPTER_MAP = {
  gemini: { generate: generateGeminiResponse, stream: streamGeminiResponse, test: testGeminiConnection },
  openai: { generate: generateOpenAIResponse, stream: streamOpenAIResponse, test: testOpenAIConnection },
  anthropic: { generate: generateAnthropicResponse, stream: streamAnthropicResponse, test: testAnthropicConnection },
  deepseek: { generate: generateDeepSeekResponse, stream: streamDeepSeekResponse, test: testDeepSeekConnection },
  grok: { generate: generateGrokResponse, stream: streamGrokResponse, test: testGrokConnection },
  perplexity: { generate: generatePerplexityResponse, stream: streamPerplexityResponse, test: testPerplexityConnection },
  kimi: { generate: generateKimiResponse, stream: streamKimiResponse, test: testKimiConnection },
};

function validateAndResolve({ providerId, requestedModel, hasCurrentImage }) {
  const resolved = resolveModelForProvider(providerId, requestedModel);
  if (!resolved) {
    throw new ProviderError(
      400,
      'UNKNOWN_PROVIDER',
      providerId || 'Unknown',
      `Unsupported AI provider "${providerId}".`
    );
  }

  const { definition, modelId, configured, supportsVision, supportsReasoning } = resolved;

  if (!configured) {
    throw new ProviderError(
      400,
      'PROVIDER_NOT_CONFIGURED',
      definition.name,
      `${definition.name} (${definition.provider}) is Not Configured. Add ${definition.envKey} to your server/.env file and restart the server.`
    );
  }

  if (hasCurrentImage && !supportsVision) {
    throw new ProviderError(
      400,
      'VISION_UNSUPPORTED',
      definition.name,
      `Image analysis is not supported by ${definition.name} (${modelId}). Please switch to a vision-capable model such as GPT-4o, Gemini 2.5 Flash, Claude Sonnet, or Grok 2 Vision.`
    );
  }

  const adapter = ADAPTER_MAP[providerId];
  if (!adapter) {
    throw new ProviderError(
      500,
      'ADAPTER_NOT_FOUND',
      definition.name,
      `No provider adapter registered for ${definition.name}.`
    );
  }

  return { definition, modelId, supportsVision, supportsReasoning, adapter };
}

export async function dispatchToProvider({
  providerId,
  requestedModel,
  messages,
  hasCurrentImage,
  thinkMode = false,
  customSystemPrompt = '',
  signal,
}) {
  const { definition, modelId, supportsVision, supportsReasoning, adapter } = validateAndResolve({
    providerId,
    requestedModel,
    hasCurrentImage,
  });

  return adapter.generate({
    apiKey: definition.getApiKey(),
    model: modelId,
    messages,
    supportsVision,
    supportsReasoning,
    thinkMode: Boolean(thinkMode),
    customSystemPrompt,
    signal,
  });
}

export async function dispatchStreamToProvider({
  providerId,
  requestedModel,
  messages,
  hasCurrentImage,
  thinkMode = false,
  customSystemPrompt = '',
  onDelta,
  signal,
}) {
  const { definition, modelId, supportsVision, supportsReasoning, adapter } = validateAndResolve({
    providerId,
    requestedModel,
    hasCurrentImage,
  });

  return adapter.stream({
    apiKey: definition.getApiKey(),
    model: modelId,
    messages,
    supportsVision,
    supportsReasoning,
    thinkMode: Boolean(thinkMode),
    customSystemPrompt,
    onDelta,
    signal,
  });
}

export async function testProviderConnection({ providerId, requestedModel, signal }) {
  const resolved = resolveModelForProvider(providerId, requestedModel);
  if (!resolved) {
    throw new ProviderError(
      400,
      'UNKNOWN_PROVIDER',
      providerId || 'Unknown',
      `Unsupported AI provider "${providerId}".`
    );
  }

  const { definition, modelId, configured } = resolved;

  if (!configured) {
    return {
      ok: false,
      status: 'not_configured',
      provider: definition.id,
      providerName: definition.name,
      envKey: definition.envKey,
      model: modelId,
      latencyMs: null,
      message: `${definition.name} (${definition.provider}) is Not Configured. Add ${definition.envKey} to server/.env and restart the server.`,
    };
  }

  const adapter = ADAPTER_MAP[providerId];
  if (!adapter?.test) {
    throw new ProviderError(
      500,
      'ADAPTER_NOT_FOUND',
      definition.name,
      `Connection test is not available for ${definition.name}.`
    );
  }

  try {
    return await adapter.test({
      apiKey: definition.getApiKey(),
      model: modelId,
      signal,
    });
  } catch (err) {
    return {
      ok: false,
      status: 'error',
      code: err.code || 'CONNECTION_TEST_FAILED',
      provider: definition.id,
      providerName: definition.name,
      envKey: definition.envKey,
      model: modelId,
      latencyMs: null,
      message: err.message || `Failed to connect to ${definition.name}.`,
    };
  }
}
