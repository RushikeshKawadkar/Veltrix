import { formatAttachmentsForPrompt } from '../services/fileProcessor.js';

export class ProviderError extends Error {
  constructor(statusCode, code, provider, message, details = null) {
    super(message);
    this.name = 'ProviderError';
    this.statusCode = statusCode;
    this.code = code;
    this.provider = provider;
    this.details = details;
  }
}

export const SYSTEM_PROMPT =
  'You are VELTRIX, an accurate, thoughtful, and versatile AI assistant. Format responses using clean Markdown with syntax-highlighted code blocks, structured lists, and tables when helpful. When files or documents are attached, analyze their contents thoroughly and cite specific details.';

export function extractBase64FromMessageImage(img) {
  if (!img) return null;
  if (img.base64 && img.mimeType) {
    return { mimeType: img.mimeType, base64: img.base64, dataUrl: `data:${img.mimeType};base64,${img.base64}` };
  }
  if (typeof img.dataUrl === 'string') {
    const match = img.dataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
    if (match) {
      return { mimeType: match[1], base64: match[2], dataUrl: img.dataUrl };
    }
  }
  return null;
}

export function extractMessageParts(msg, includeImages = true) {
  const text = (msg.content || '').trim();
  const attachments = Array.isArray(msg.attachments) ? msg.attachments : [];

  const docAttachments = attachments.filter((a) => a && a.kind === 'document' && a.extractedText);
  const docContext = formatAttachmentsForPrompt(docAttachments);

  const images = [];
  if (includeImages) {
    for (const att of attachments) {
      if (att && att.kind === 'image') {
        const parsed = extractBase64FromMessageImage(att);
        if (parsed) images.push(parsed);
      }
    }
    if (images.length === 0 && msg.image) {
      const legacy = extractBase64FromMessageImage(msg.image);
      if (legacy) images.push(legacy);
    }
  }

  const hasSkippedImages =
    !includeImages &&
    (Boolean(msg.image) || attachments.some((a) => a && a.kind === 'image'));

  const sections = [];
  if (hasSkippedImages) {
    sections.push('[An image was attached in this turn]');
  }
  if (docContext) {
    sections.push(docContext);
  }
  if (text) {
    sections.push(text);
  } else if (images.length > 0 && !docContext) {
    sections.push('Please analyze the attached image(s) in detail.');
  } else if (docContext && !text) {
    sections.push('Please summarize and analyze the attached file(s).');
  }

  return {
    textContent: sections.join('\n\n').trim() || ' ',
    images,
  };
}

function buildProviderHttpError(status, rawText, providerName) {
  let data = null;
  try {
    data = rawText ? JSON.parse(rawText) : null;
  } catch {
    data = null;
  }

  const upstreamMsg =
    data?.error?.message ||
    data?.message ||
    data?.detail ||
    (typeof data?.error === 'string' ? data.error : null) ||
    rawText?.slice(0, 300) ||
    `HTTP ${status}`;

  if (status === 401 || status === 403) {
    return new ProviderError(
      status,
      'PROVIDER_AUTH_ERROR',
      providerName,
      `${providerName} authentication failed: ${upstreamMsg}`
    );
  }
  if (status === 429) {
    return new ProviderError(
      429,
      'PROVIDER_RATE_LIMIT',
      providerName,
      `${providerName} rate limit or quota exceeded: ${upstreamMsg}`
    );
  }
  return new ProviderError(
    status >= 400 && status < 500 ? status : 502,
    'PROVIDER_API_ERROR',
    providerName,
    `${providerName} API error (${status}): ${upstreamMsg}`,
    data
  );
}

export async function requestJson(url, options, providerName, timeoutMs = 90000, externalSignal = null) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  const onExternalAbort = () => controller.abort();
  if (externalSignal) {
    if (externalSignal.aborted) controller.abort();
    else externalSignal.addEventListener('abort', onExternalAbort, { once: true });
  }

  try {
    const response = await fetch(url, {
      ...options,
      signal: controller.signal,
    });

    const rawText = await response.text();
    if (!response.ok) {
      throw buildProviderHttpError(response.status, rawText, providerName);
    }

    try {
      return rawText ? JSON.parse(rawText) : null;
    } catch {
      return null;
    }
  } catch (err) {
    if (err instanceof ProviderError) throw err;
    if (err.name === 'AbortError') {
      if (externalSignal?.aborted) {
        const abortErr = new Error('Generation stopped by user.');
        abortErr.name = 'AbortError';
        throw abortErr;
      }
      throw new ProviderError(
        504,
        'PROVIDER_TIMEOUT',
        providerName,
        `${providerName} request timed out after ${Math.round(timeoutMs / 1000)} seconds.`
      );
    }
    throw new ProviderError(
      502,
      'PROVIDER_NETWORK_ERROR',
      providerName,
      `Failed to connect to ${providerName}: ${err.message}`
    );
  } finally {
    clearTimeout(timer);
    if (externalSignal) {
      externalSignal.removeEventListener('abort', onExternalAbort);
    }
  }
}

export async function readSseStream(url, options, providerName, onEvent, externalSignal = null, timeoutMs = 120000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  const onExternalAbort = () => controller.abort();
  if (externalSignal) {
    if (externalSignal.aborted) controller.abort();
    else externalSignal.addEventListener('abort', onExternalAbort, { once: true });
  }

  try {
    const response = await fetch(url, {
      ...options,
      signal: controller.signal,
    });

    if (!response.ok) {
      const rawText = await response.text();
      throw buildProviderHttpError(response.status, rawText, providerName);
    }

    if (!response.body) {
      throw new ProviderError(502, 'STREAM_UNAVAILABLE', providerName, `${providerName} did not return a readable stream.`);
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split(/\r?\n/);
      buffer = lines.pop() || '';

      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed || trimmed.startsWith(':')) continue;
        if (trimmed.startsWith('data:')) {
          const payload = trimmed.slice(5).trim();
          if (payload === '[DONE]') {
            return;
          }
          try {
            const parsed = JSON.parse(payload);
            await onEvent(parsed);
          } catch {
            // ignore non-JSON keepalive lines
          }
        }
      }
    }
  } catch (err) {
    if (err instanceof ProviderError) throw err;
    if (err.name === 'AbortError') {
      if (externalSignal?.aborted) {
        const abortErr = new Error('Generation stopped by user.');
        abortErr.name = 'AbortError';
        throw abortErr;
      }
      throw new ProviderError(
        504,
        'PROVIDER_TIMEOUT',
        providerName,
        `${providerName} stream timed out.`
      );
    }
    throw new ProviderError(
      502,
      'PROVIDER_NETWORK_ERROR',
      providerName,
      `Failed to connect to ${providerName}: ${err.message}`
    );
  } finally {
    clearTimeout(timer);
    if (externalSignal) {
      externalSignal.removeEventListener('abort', onExternalAbort);
    }
  }
}

export function formatOpenAICompatibleMessages(messages, includeImages = true, customSystemPrompt = '') {
  const effectivePrompt = customSystemPrompt
    ? `${SYSTEM_PROMPT}\n\nProject Instructions:\n${customSystemPrompt}`
    : SYSTEM_PROMPT;
  const formatted = [{ role: 'system', content: effectivePrompt }];

  for (const msg of messages) {
    const role = msg.role === 'assistant' ? 'assistant' : 'user';
    const { textContent, images } = extractMessageParts(msg, includeImages);

    if (role === 'user' && images.length > 0) {
      const parts = [{ type: 'text', text: textContent }];
      for (const img of images) {
        parts.push({
          type: 'image_url',
          image_url: { url: img.dataUrl },
        });
      }
      formatted.push({ role: 'user', content: parts });
    } else {
      formatted.push({
        role,
        content: textContent,
      });
    }
  }

  return formatted;
}

export async function callOpenAICompatible({
  endpoint,
  apiKey,
  model,
  messages,
  supportsVision,
  providerId,
  providerLabel,
  extraHeaders = {},
  extraBody = {},
  customSystemPrompt = '',
  signal = null,
}) {
  const formattedMessages = formatOpenAICompatibleMessages(messages, supportsVision, customSystemPrompt);

  const data = await requestJson(
    endpoint,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
        ...extraHeaders,
      },
      body: JSON.stringify({
        model,
        messages: formattedMessages,
        ...extraBody,
      }),
    },
    providerLabel,
    90000,
    signal
  );

  const choice = data?.choices?.[0];
  let reply = '';
  const content = choice?.message?.content;
  const reasoning = choice?.message?.reasoning_content || '';

  if (typeof content === 'string') {
    reply = content;
  } else if (Array.isArray(content)) {
    reply = content
      .filter((part) => part?.type === 'text' && typeof part.text === 'string')
      .map((part) => part.text)
      .join('\n');
  }

  if (!reply || !reply.trim()) {
    throw new ProviderError(
      502,
      'EMPTY_PROVIDER_RESPONSE',
      providerLabel,
      `${providerLabel} returned an empty response.`
    );
  }

  return {
    provider: providerId,
    providerLabel,
    model: data?.model || model,
    content: reply.trim(),
    reasoning: reasoning ? String(reasoning).trim() : '',
    usage: data?.usage || null,
  };
}

export async function streamOpenAICompatible({
  endpoint,
  apiKey,
  model,
  messages,
  supportsVision,
  providerId,
  providerLabel,
  extraHeaders = {},
  extraBody = {},
  customSystemPrompt = '',
  onDelta,
  signal = null,
}) {
  const formattedMessages = formatOpenAICompatibleMessages(messages, supportsVision, customSystemPrompt);
  let fullContent = '';
  let fullReasoning = '';
  let resolvedModel = model;
  let usage = null;
  const citations = new Set();

  await readSseStream(
    endpoint,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
        ...extraHeaders,
      },
      body: JSON.stringify({
        model,
        messages: formattedMessages,
        stream: true,
        ...extraBody,
      }),
    },
    providerLabel,
    async (chunk) => {
      if (chunk?.model) resolvedModel = chunk.model;
      if (chunk?.usage) usage = chunk.usage;
      if (Array.isArray(chunk?.citations)) {
        for (const c of chunk.citations) {
          if (typeof c === 'string') citations.add(c);
        }
      }

      const delta = chunk?.choices?.[0]?.delta;
      if (!delta) return;

      const reasoningChunk = typeof delta.reasoning_content === 'string' ? delta.reasoning_content : '';
      const textChunk = typeof delta.content === 'string' ? delta.content : '';

      if (reasoningChunk) {
        fullReasoning += reasoningChunk;
        await onDelta?.({ reasoning: reasoningChunk });
      }
      if (textChunk) {
        fullContent += textChunk;
        await onDelta?.({ text: textChunk });
      }
    },
    signal
  );

  if (citations.size > 0 && fullContent.trim()) {
    const sourcesText = `\n\n---\n**Sources:**\n${Array.from(citations)
      .slice(0, 6)
      .map((url, idx) => `${idx + 1}. ${url}`)
      .join('\n')}`;
    fullContent += sourcesText;
    await onDelta?.({ text: sourcesText });
  }

  if (!fullContent.trim() && !signal?.aborted) {
    throw new ProviderError(
      502,
      'EMPTY_PROVIDER_RESPONSE',
      providerLabel,
      `${providerLabel} returned an empty streamed response.`
    );
  }

  return {
    provider: providerId,
    providerLabel,
    model: resolvedModel,
    content: fullContent.trim(),
    reasoning: fullReasoning.trim(),
    usage,
  };
}
