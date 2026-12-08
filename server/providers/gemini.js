import { GoogleGenAI } from '@google/genai';
import {
  ProviderError,
  SYSTEM_PROMPT,
  createTimeoutSignal,
  extractMessageParts,
  normalizeSdkError,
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

function buildGeminiConfig({ model, supportsReasoning, thinkMode, customSystemPrompt = '', signal }) {
  const effectivePrompt = customSystemPrompt
    ? `${SYSTEM_PROMPT}\n\nProject Instructions:\n${customSystemPrompt}`
    : SYSTEM_PROMPT;

  const config = {
    systemInstruction: effectivePrompt,
    abortSignal: signal,
  };

  if (supportsReasoning) {
    if (thinkMode) {
      config.thinkingConfig = {
        thinkingBudget: 8192,
        includeThoughts: true,
      };
    } else if (!(model || '').toLowerCase().includes('pro')) {
      config.thinkingConfig = {
        thinkingBudget: 0,
        includeThoughts: false,
      };
    }
  }

  return config;
}

export async function generateGeminiResponse({
  apiKey,
  model,
  messages,
  supportsVision,
  supportsReasoning,
  thinkMode,
  customSystemPrompt = '',
  signal: externalSignal,
}) {
  const timeoutMs = 90000;
  const { signal, didTimeout, cleanup } = createTimeoutSignal(externalSignal, timeoutMs);
  const contents = buildGeminiContents(messages, supportsVision);
  const ai = new GoogleGenAI({ apiKey });

  try {
    const data = await ai.models.generateContent({
      model,
      contents,
      config: buildGeminiConfig({ model, supportsReasoning, thinkMode, customSystemPrompt, signal }),
    });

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
    const reasoning = parts
      .filter((p) => p.thought && typeof p.text === 'string')
      .map((p) => p.text)
      .join('\n')
      .trim();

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
      reasoning,
      usage: data?.usageMetadata || null,
    };
  } catch (err) {
    throw normalizeSdkError(err, 'Google Gemini', timeoutMs, externalSignal, didTimeout());
  } finally {
    cleanup();
  }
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
  signal: externalSignal,
}) {
  const timeoutMs = 120000;
  const { signal, didTimeout, cleanup } = createTimeoutSignal(externalSignal, timeoutMs);
  const contents = buildGeminiContents(messages, supportsVision);
  const ai = new GoogleGenAI({ apiKey });

  let fullContent = '';
  let fullReasoning = '';
  let usage = null;

  try {
    const stream = await ai.models.generateContentStream({
      model,
      contents,
      config: buildGeminiConfig({ model, supportsReasoning, thinkMode, customSystemPrompt, signal }),
    });

    for await (const chunk of stream) {
      if (chunk?.usageMetadata) usage = chunk.usageMetadata;
      const candidate = chunk?.candidates?.[0];
      const parts = candidate?.content?.parts || [];
      for (const p of parts) {
        if (typeof p.text !== 'string' || !p.text) continue;
        if (p.thought) {
          fullReasoning += p.text;
          await onDelta?.({ reasoning: p.text });
        } else {
          fullContent += p.text;
          await onDelta?.({ text: p.text });
        }
      }
    }

    if (!fullContent.trim() && !externalSignal?.aborted) {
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
      reasoning: fullReasoning.trim(),
      usage,
    };
  } catch (err) {
    throw normalizeSdkError(err, 'Google Gemini', timeoutMs, externalSignal, didTimeout());
  } finally {
    cleanup();
  }
}

export async function testGeminiConnection({ apiKey, model, signal: externalSignal }) {
  const timeoutMs = 20000;
  const startedAt = Date.now();
  const { signal, didTimeout, cleanup } = createTimeoutSignal(externalSignal, timeoutMs);
  const ai = new GoogleGenAI({ apiKey });

  try {
    const targetModel = model || 'gemini-2.5-flash';
    await ai.models.get({
      model: targetModel,
      config: { abortSignal: signal },
    });

    return {
      ok: true,
      status: 'connected',
      provider: 'gemini',
      providerName: 'Google Gemini',
      model: targetModel,
      latencyMs: Date.now() - startedAt,
      message: 'Connected to Google Gemini API.',
    };
  } catch (err) {
    throw normalizeSdkError(err, 'Google Gemini', timeoutMs, externalSignal, didTimeout());
  } finally {
    cleanup();
  }
}
