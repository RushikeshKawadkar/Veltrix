import { env } from '../config/env.js';
import { ProviderError, requestJson } from './baseAdapter.js';

const IMAGE_PROVIDERS = [
  {
    id: 'openai',
    name: 'OpenAI',
    model: 'dall-e-3',
    envKey: 'OPENAI_API_KEY',
    getApiKey: () => env.keys.openai,
  },
  {
    id: 'gemini',
    name: 'Google Gemini',
    model: 'imagen-3.0-generate-002',
    envKey: 'GEMINI_API_KEY',
    getApiKey: () => env.keys.gemini,
  },
  {
    id: 'grok',
    name: 'xAI Grok',
    model: 'grok-2-image',
    envKey: 'XAI_API_KEY',
    getApiKey: () => env.keys.grok,
  },
];

export function listImageProviders() {
  return IMAGE_PROVIDERS.map((p) => ({
    id: p.id,
    name: p.name,
    model: p.model,
    envKey: p.envKey,
    configured: Boolean(p.getApiKey()),
  }));
}

export async function generateImageWithProvider({ providerId, prompt, size = '1024x1024' }) {
  const def = IMAGE_PROVIDERS.find((p) => p.id === providerId);
  if (!def) {
    throw new ProviderError(
      400,
      'IMAGE_GEN_UNSUPPORTED',
      providerId || 'VELTRIX',
      `Image generation is not supported for "${providerId}". Supported image generation providers: OpenAI, Google Gemini, and xAI Grok.`
    );
  }

  const apiKey = def.getApiKey();
  if (!apiKey) {
    throw new ProviderError(
      400,
      'PROVIDER_NOT_CONFIGURED',
      def.name,
      `${def.name} image generation is not configured. Add ${def.envKey} to server/.env and restart the server.`
    );
  }

  if (providerId === 'openai') {
    const data = await requestJson(
      'https://api.openai.com/v1/images/generations',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model: 'dall-e-3',
          prompt,
          n: 1,
          size,
          response_format: 'b64_json',
        }),
      },
      'OpenAI Image Generation',
      90000
    );

    const item = data?.data?.[0];
    if (!item?.b64_json && !item?.url) {
      throw new ProviderError(502, 'EMPTY_IMAGE_RESPONSE', 'OpenAI', 'OpenAI did not return an image.');
    }

    return {
      provider: 'openai',
      providerLabel: 'OpenAI',
      model: 'dall-e-3',
      revisedPrompt: item.revised_prompt || prompt,
      dataUrl: item.b64_json ? `data:image/png;base64,${item.b64_json}` : item.url,
    };
  }

  if (providerId === 'grok') {
    const data = await requestJson(
      'https://api.x.ai/v1/images/generations',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model: 'grok-2-image',
          prompt,
          n: 1,
          response_format: 'b64_json',
        }),
      },
      'xAI Image Generation',
      90000
    );

    const item = data?.data?.[0];
    if (!item?.b64_json && !item?.url) {
      throw new ProviderError(502, 'EMPTY_IMAGE_RESPONSE', 'xAI Grok', 'xAI did not return an image.');
    }

    return {
      provider: 'grok',
      providerLabel: 'xAI',
      model: 'grok-2-image',
      revisedPrompt: item.revised_prompt || prompt,
      dataUrl: item.b64_json ? `data:image/png;base64,${item.b64_json}` : item.url,
    };
  }

  // Google Gemini Imagen 3 predict endpoint
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/imagen-3.0-generate-002:predict`;
  const data = await requestJson(
    endpoint,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-goog-api-key': apiKey,
      },
      body: JSON.stringify({
        instances: [{ prompt }],
        parameters: {
          sampleCount: 1,
          aspectRatio: size === '1792x1024' ? '16:9' : size === '1024x1792' ? '9:16' : '1:1',
        },
      }),
    },
    'Google Imagen',
    90000
  );

  const prediction = data?.predictions?.[0];
  const b64 = prediction?.bytesBase64Encoded;
  const mime = prediction?.mimeType || 'image/png';
  if (!b64) {
    throw new ProviderError(502, 'EMPTY_IMAGE_RESPONSE', 'Google Gemini', 'Google Imagen did not return an image.');
  }

  return {
    provider: 'gemini',
    providerLabel: 'Google',
    model: 'imagen-3.0-generate-002',
    revisedPrompt: prompt,
    dataUrl: `data:${mime};base64,${b64}`,
  };
}
