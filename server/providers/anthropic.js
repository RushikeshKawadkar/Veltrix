import Anthropic from '@anthropic-ai/sdk';
import {
  ProviderError,
  SYSTEM_PROMPT,
  createTimeoutSignal,
  extractMessageParts,
  normalizeSdkError,
} from './baseAdapter.js';

function normalizeAnthropicMessages(messages, supportsVision) {
  const mapped = [];

  for (const msg of messages) {
    const role = msg.role === 'assistant' ? 'assistant' : 'user';
    const { textContent, images } = extractMessageParts(msg, supportsVision);

    const blocks = [];
    if (role === 'user' && images.length > 0) {
      for (const img of images) {
        blocks.push({
          type: 'image',
          source: {
            type: 'base64',
            media_type: img.mimeType,
            data: img.base64,
          },
        });
      }
    }
    if (textContent.trim() || blocks.length > 0) {
      blocks.push({
        type: 'text',
        text: textContent.trim() || 'Please analyze the attached image(s) in detail.',
      });
    }

    if (blocks.length === 0) continue;

    const prev = mapped[mapped.length - 1];
    if (prev && prev.role === role) {
      prev.content.push(...blocks);
    } else {
      mapped.push({ role, content: blocks });
    }
  }

  while (mapped.length > 0 && mapped[0].role !== 'user') {
    mapped.shift();
  }

  return mapped;
}

function buildAnthropicPayload({ model, formattedMessages, supportsReasoning, thinkMode, customSystemPrompt = '', stream }) {
  const useThinking = Boolean(thinkMode && supportsReasoning);
  const effectivePrompt = customSystemPrompt
    ? `${SYSTEM_PROMPT}\n\nProject Instructions:\n${customSystemPrompt}`
    : SYSTEM_PROMPT;
  const payload = {
    model,
    max_tokens: useThinking ? 8192 : 4096,
    system: effectivePrompt,
    messages: formattedMessages,
  };
  if (stream) payload.stream = true;
  if (useThinking) {
    payload.thinking = {
      type: 'enabled',
      budget_tokens: 4096,
    };
  }
  return payload;
}

export async function generateAnthropicResponse({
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
  const formattedMessages = normalizeAnthropicMessages(messages, supportsVision);
  const client = new Anthropic({ apiKey, timeout: timeoutMs, maxRetries: 1 });

  try {
    const data = await client.messages.create(
      buildAnthropicPayload({
        model,
        formattedMessages,
        supportsReasoning,
        thinkMode,
        customSystemPrompt,
        stream: false,
      }),
      { signal }
    );

    const contentBlocks = Array.isArray(data?.content) ? data.content : [];
    const reasoning = contentBlocks
      .filter((block) => block.type === 'thinking' && typeof block.thinking === 'string')
      .map((block) => block.thinking)
      .join('\n')
      .trim();

    const reply = contentBlocks
      .filter((block) => block.type === 'text' && typeof block.text === 'string')
      .map((block) => block.text)
      .join('\n')
      .trim();

    if (!reply) {
      throw new ProviderError(
        502,
        'EMPTY_PROVIDER_RESPONSE',
        'Anthropic Claude',
        'Claude returned an empty response.'
      );
    }

    return {
      provider: 'anthropic',
      providerLabel: 'Anthropic',
      model: data?.model || model,
      content: reply,
      reasoning,
      usage: data?.usage || null,
    };
  } catch (err) {
    throw normalizeSdkError(err, 'Anthropic Claude', timeoutMs, externalSignal, didTimeout());
  } finally {
    cleanup();
  }
}

export async function streamAnthropicResponse({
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
  const formattedMessages = normalizeAnthropicMessages(messages, supportsVision);
  const client = new Anthropic({ apiKey, timeout: timeoutMs, maxRetries: 1 });

  let fullContent = '';
  let fullReasoning = '';
  let resolvedModel = model;
  let usage = null;

  try {
    const stream = await client.messages.create(
      buildAnthropicPayload({
        model,
        formattedMessages,
        supportsReasoning,
        thinkMode,
        customSystemPrompt,
        stream: true,
      }),
      { signal }
    );

    for await (const chunk of stream) {
      if (chunk?.type === 'message_start' && chunk?.message?.model) {
        resolvedModel = chunk.message.model;
      }
      if (chunk?.type === 'message_delta' && chunk?.usage) {
        usage = chunk.usage;
      }
      if (chunk?.type === 'content_block_delta') {
        if (chunk?.delta?.type === 'thinking_delta') {
          const thinking = chunk.delta.thinking || '';
          if (thinking) {
            fullReasoning += thinking;
            await onDelta?.({ reasoning: thinking });
          }
        } else if (chunk?.delta?.type === 'text_delta') {
          const text = chunk.delta.text || '';
          if (text) {
            fullContent += text;
            await onDelta?.({ text });
          }
        }
      }
    }

    if (!fullContent.trim() && !externalSignal?.aborted) {
      throw new ProviderError(
        502,
        'EMPTY_PROVIDER_RESPONSE',
        'Anthropic Claude',
        'Claude returned an empty streamed response.'
      );
    }

    return {
      provider: 'anthropic',
      providerLabel: 'Anthropic',
      model: resolvedModel,
      content: fullContent.trim(),
      reasoning: fullReasoning.trim(),
      usage,
    };
  } catch (err) {
    throw normalizeSdkError(err, 'Anthropic Claude', timeoutMs, externalSignal, didTimeout());
  } finally {
    cleanup();
  }
}

export async function testAnthropicConnection({ apiKey, model, signal: externalSignal }) {
  const timeoutMs = 20000;
  const startedAt = Date.now();
  const { signal, didTimeout, cleanup } = createTimeoutSignal(externalSignal, timeoutMs);
  const client = new Anthropic({ apiKey, timeout: timeoutMs, maxRetries: 1 });

  try {
    await client.models.list({ limit: 1 }, { signal });
    return {
      ok: true,
      status: 'connected',
      provider: 'anthropic',
      providerName: 'Anthropic Claude',
      model,
      latencyMs: Date.now() - startedAt,
      message: 'Connected to Anthropic Claude API.',
    };
  } catch (err) {
    throw normalizeSdkError(err, 'Anthropic Claude', timeoutMs, externalSignal, didTimeout());
  } finally {
    cleanup();
  }
}
