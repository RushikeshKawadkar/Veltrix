import OpenAI from 'openai';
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

export function createTimeoutSignal(externalSignal = null, timeoutMs = 90000) {
  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);

  const onExternalAbort = () => controller.abort();
  if (externalSignal) {
    if (externalSignal.aborted) controller.abort();
    else externalSignal.addEventListener('abort', onExternalAbort, { once: true });
  }

  return {
    signal: controller.signal,
    didTimeout: () => timedOut && !externalSignal?.aborted,
    cleanup: () => {
      clearTimeout(timer);
      if (externalSignal) {
        externalSignal.removeEventListener('abort', onExternalAbort);
      }
    },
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

export function normalizeSdkError(err, providerName, timeoutMs = 90000, externalSignal = null, timedOut = false) {
  if (err instanceof ProviderError) return err;

  if (err?.name === 'AbortError' || err?.name === 'APIUserAbortError' || externalSignal?.aborted) {
    if (externalSignal?.aborted && !timedOut) {
      const abortErr = new Error('Generation stopped by user.');
      abortErr.name = 'AbortError';
      return abortErr;
    }
    return new ProviderError(
      504,
      'PROVIDER_TIMEOUT',
      providerName,
      `${providerName} request timed out after ${Math.round(timeoutMs / 1000)} seconds.`
    );
  }

  const status = err?.status || err?.statusCode || err?.error?.status;
  const rawMessage =
    err?.error?.message ||
    err?.error?.error?.message ||
    err?.message ||
    'Unknown provider error';

  let parsedMessage = rawMessage;
  if (typeof rawMessage === 'string' && rawMessage.trim().startsWith('{')) {
    try {
      const parsed = JSON.parse(rawMessage);
      parsedMessage = parsed?.error?.message || parsed?.message || rawMessage;
    } catch {
      // keep rawMessage
    }
  }

  if (status === 401 || status === 403) {
    return new ProviderError(
      status,
      'PROVIDER_AUTH_ERROR',
      providerName,
      `${providerName} authentication failed: ${parsedMessage}`
    );
  }
  if (status === 429) {
    return new ProviderError(
      429,
      'PROVIDER_RATE_LIMIT',
      providerName,
      `${providerName} rate limit or quota exceeded: ${parsedMessage}`
    );
  }
  if (typeof status === 'number' && status >= 400) {
    return new ProviderError(
      status < 500 ? status : 502,
      'PROVIDER_API_ERROR',
      providerName,
      `${providerName} API error (${status}): ${parsedMessage}`,
      err?.error || null
    );
  }

  return new ProviderError(
    502,
    'PROVIDER_NETWORK_ERROR',
    providerName,
    `Failed to connect to ${providerName}: ${parsedMessage}`
  );
}

export async function requestJson(url, options, providerName, timeoutMs = 90000, externalSignal = null) {
  const { signal, didTimeout, cleanup } = createTimeoutSignal(externalSignal, timeoutMs);

  try {
    const response = await fetch(url, {
      ...options,
      signal,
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
      if (externalSignal?.aborted && !didTimeout()) {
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
    cleanup();
  }
}

export async function readSseStream(url, options, providerName, onEvent, externalSignal = null, timeoutMs = 120000) {
  const { signal, didTimeout, cleanup } = createTimeoutSignal(externalSignal, timeoutMs);

  try {
    const response = await fetch(url, {
      ...options,
      signal,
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
      if (externalSignal?.aborted && !didTimeout()) {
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
    cleanup();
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

function createOpenAIClient({ apiKey, baseURL, extraHeaders = {}, timeout = 90000 }) {
  const config = {
    apiKey,
    timeout,
    maxRetries: 1,
  };
  if (baseURL) config.baseURL = baseURL;
  if (extraHeaders && Object.keys(extraHeaders).length > 0) {
    config.defaultHeaders = extraHeaders;
  }
  return new OpenAI(config);
}

export async function callOpenAICompatible({
  apiKey,
  baseURL = undefined,
  model,
  messages,
  supportsVision,
  providerId,
  providerLabel,
  extraHeaders = {},
  extraBody = {},
  customSystemPrompt = '',
  signal: externalSignal = null,
}) {
  const timeoutMs = 90000;
  const { signal, didTimeout, cleanup } = createTimeoutSignal(externalSignal, timeoutMs);
  const formattedMessages = formatOpenAICompatibleMessages(messages, supportsVision, customSystemPrompt);
  const client = createOpenAIClient({ apiKey, baseURL, extraHeaders, timeout: timeoutMs });

  try {
    const data = await client.chat.completions.create(
      {
        model,
        messages: formattedMessages,
        ...extraBody,
      },
      { signal }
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

    if (Array.isArray(data?.citations) && data.citations.length > 0 && reply.trim()) {
      const sourcesText = `\n\n---\n**Sources:**\n${data.citations
        .filter((c) => typeof c === 'string')
        .slice(0, 6)
        .map((url, idx) => `${idx + 1}. ${url}`)
        .join('\n')}`;
      reply += sourcesText;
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
  } catch (err) {
    throw normalizeSdkError(err, providerLabel, timeoutMs, externalSignal, didTimeout());
  } finally {
    cleanup();
  }
}

export async function streamOpenAICompatible({
  apiKey,
  baseURL = undefined,
  model,
  messages,
  supportsVision,
  providerId,
  providerLabel,
  extraHeaders = {},
  extraBody = {},
  customSystemPrompt = '',
  onDelta,
  signal: externalSignal = null,
}) {
  const timeoutMs = 120000;
  const { signal, didTimeout, cleanup } = createTimeoutSignal(externalSignal, timeoutMs);
  const formattedMessages = formatOpenAICompatibleMessages(messages, supportsVision, customSystemPrompt);
  const client = createOpenAIClient({ apiKey, baseURL, extraHeaders, timeout: timeoutMs });

  let fullContent = '';
  let fullReasoning = '';
  let resolvedModel = model;
  let usage = null;
  const citations = new Set();

  try {
    const stream = await client.chat.completions.create(
      {
        model,
        messages: formattedMessages,
        stream: true,
        ...extraBody,
      },
      { signal }
    );

    for await (const chunk of stream) {
      if (chunk?.model) resolvedModel = chunk.model;
      if (chunk?.usage) usage = chunk.usage;
      if (Array.isArray(chunk?.citations)) {
        for (const c of chunk.citations) {
          if (typeof c === 'string') citations.add(c);
        }
      }

      const delta = chunk?.choices?.[0]?.delta;
      if (!delta) continue;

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
    }

    if (citations.size > 0 && fullContent.trim()) {
      const sourcesText = `\n\n---\n**Sources:**\n${Array.from(citations)
        .slice(0, 6)
        .map((url, idx) => `${idx + 1}. ${url}`)
        .join('\n')}`;
      fullContent += sourcesText;
      await onDelta?.({ text: sourcesText });
    }

    if (!fullContent.trim() && !externalSignal?.aborted) {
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
  } catch (err) {
    throw normalizeSdkError(err, providerLabel, timeoutMs, externalSignal, didTimeout());
  } finally {
    cleanup();
  }
}

export async function testOpenAISdkConnection({
  apiKey,
  baseURL = undefined,
  model,
  providerId,
  providerLabel,
  extraHeaders = {},
  useMinimalChat = false,
  signal: externalSignal = null,
}) {
  const timeoutMs = 20000;
  const startedAt = Date.now();
  const { signal, didTimeout, cleanup } = createTimeoutSignal(externalSignal, timeoutMs);
  const client = createOpenAIClient({ apiKey, baseURL, extraHeaders, timeout: timeoutMs });

  try {
    if (useMinimalChat) {
      await client.chat.completions.create(
        {
          model,
          messages: [{ role: 'user', content: 'ping' }],
          max_tokens: 1,
        },
        { signal }
      );
    } else {
      await client.models.list({ signal });
    }

    return {
      ok: true,
      status: 'connected',
      provider: providerId,
      providerName: providerLabel,
      model,
      latencyMs: Date.now() - startedAt,
      message: `Connected to ${providerLabel} API.`,
    };
  } catch (err) {
    throw normalizeSdkError(err, providerLabel, timeoutMs, externalSignal, didTimeout());
  } finally {
    cleanup();
  }
}
