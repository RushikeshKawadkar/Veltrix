import {
  ProviderError,
  SYSTEM_PROMPT,
  extractMessageParts,
  readSseStream,
  requestJson,
} from './baseAdapter.js';

function buildGeminiContents(messages, supportsVision) {
  const contents = [];

  for (const msg of messages) {
    const role = msg.role === 'assistant' ? 'model' : 'user';
    const { textContent, images } = extractMessageParts(msg, supportsVision);
    const parts = [];

    if (textContent && textContent.trim()) {
      parts.push({ text: textContent });
    }

    if (role === 'user' && images.length > 0) {
      for (const img of images) {
        parts.push({
          inlineData: {
            mimeType: img.mimeType,
            data: img.base64,
          },
        });
      }
    }

    if (parts.length > 0) {
      contents.push({ role, parts });
    }
  }

  return contents;
}

function buildGeminiBody(contents, supportsReasoning, thinkMode, customSystemPrompt = '') {
  const effectivePrompt = customSystemPrompt
    ? `${SYSTEM_PROMPT}\n\nProject Instructions:\n${customSystemPrompt}`
    : SYSTEM_PROMPT;
  const body = {
    systemInstruction: {
      parts: [{ text: effectivePrompt }],
    },
    contents,
  };
  if (supportsReasoning) {
    body.generationConfig = {
      thinkingConfig: {
        thinkingBudget: thinkMode ? 8192 : 0,
        includeThoughts: false,
      },
    };
  }
  return body;
}

export async function generateGeminiResponse({
  apiKey,
  model,
  messages,
  supportsVision,
  supportsReasoning,
  thinkMode,
  customSystemPrompt = '',
  signal,
}) {
  const contents = buildGeminiContents(messages, supportsVision);

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model
  )}:generateContent`;

  const data = await requestJson(
    endpoint,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-goog-api-key': apiKey,
      },
      body: JSON.stringify(buildGeminiBody(contents, supportsReasoning, thinkMode, customSystemPrompt)),
    },
    'Google Gemini',
    90000,
    signal
  );

  const candidate = data?.candidates?.[0];
  if (!candidate) {
    const blockReason = data?.promptFeedback?.blockReason;
    throw new ProviderError(
      400,
      'GEMINI_NO_CANDIDATE',
      'Google Gemini',
      blockReason
        ? `Gemini blocked the request (${blockReason}).`
        : 'Gemini did not return any response candidates.'
    );
  }

  const parts = candidate?.content?.parts || [];
  const reply = parts
    .filter((p) => !p.thought && typeof p.text === 'string')
    .map((p) => p.text)
    .join('\n')
    .trim();

  if (!reply) {
    throw new ProviderError(
      502,
      'EMPTY_PROVIDER_RESPONSE',
      'Google Gemini',
      `Gemini returned an empty response (finishReason: ${candidate.finishReason || 'unknown'}).`
    );
  }

  return {
    provider: 'gemini',
    providerLabel: 'Google',
    model,
    content: reply,
    usage: data?.usageMetadata || null,
  };
}

export async function streamGeminiResponse({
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
  const contents = buildGeminiContents(messages, supportsVision);
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model
  )}:streamGenerateContent?alt=sse`;

  let fullContent = '';
  let usage = null;

  await readSseStream(
    endpoint,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-goog-api-key': apiKey,
      },
      body: JSON.stringify(buildGeminiBody(contents, supportsReasoning, thinkMode, customSystemPrompt)),
    },
    'Google Gemini',
    async (chunk) => {
      if (chunk?.usageMetadata) usage = chunk.usageMetadata;
      const candidate = chunk?.candidates?.[0];
      const parts = candidate?.content?.parts || [];
      for (const p of parts) {
        if (!p.thought && typeof p.text === 'string' && p.text) {
          fullContent += p.text;
          await onDelta?.({ text: p.text });
        }
      }
    },
    signal
  );

  if (!fullContent.trim() && !signal?.aborted) {
    throw new ProviderError(
      502,
      'EMPTY_PROVIDER_RESPONSE',
      'Google Gemini',
      'Gemini returned an empty streamed response.'
    );
  }

  return {
    provider: 'gemini',
    providerLabel: 'Google',
    model,
    content: fullContent.trim(),
    usage,
  };
}
