import { resolveModelForProvider } from '../config/modelsRegistry.js';
import { ProviderError } from './baseAdapter.js';
import { generateGeminiResponse, streamGeminiResponse } from './gemini.js';
import { generateOpenAIResponse, streamOpenAIResponse } from './openai.js';
import { generateAnthropicResponse, streamAnthropicResponse } from './anthropic.js';
import { generateDeepSeekResponse, streamDeepSeekResponse } from './deepseek.js';
import { generateGrokResponse, streamGrokResponse } from './grok.js';
import { generatePerplexityResponse, streamPerplexityResponse } from './perplexity.js';
import { generateKimiResponse, streamKimiResponse } from './kimi.js';

const ADAPTER_MAP = {
  gemini: { generate: generateGeminiResponse, stream: streamGeminiResponse },
  openai: { generate: generateOpenAIResponse, stream: streamOpenAIResponse },
  anthropic: { generate: generateAnthropicResponse, stream: streamAnthropicResponse },
  deepseek: { generate: generateDeepSeekResponse, stream: streamDeepSeekResponse },
  grok: { generate: generateGrokResponse, stream: streamGrokResponse },
  perplexity: { generate: generatePerplexityResponse, stream: streamPerplexityResponse },
  kimi: { generate: generateKimiResponse, stream: streamKimiResponse },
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
      `${definition.name} (${definition.provider}) is not configured. Add ${definition.envKey} to your server/.env file and restart the server.`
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
