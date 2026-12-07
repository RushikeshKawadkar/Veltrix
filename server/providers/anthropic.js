import {
  ProviderError,
  SYSTEM_PROMPT,
  extractMessageParts,
  readSseStream,
  requestJson,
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
  signal,
}) {
  const formattedMessages = normalizeAnthropicMessages(messages, supportsVision);

  const data = await requestJson(
    'https://api.anthropic.com/v1/messages',
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify(
        buildAnthropicPayload({
          model,
          formattedMessages,
          supportsReasoning,
          thinkMode,
          customSystemPrompt,
          stream: false,
        })
      ),
    },
    'Anthropic Claude',
    90000,
    signal
  );

  const contentBlocks = Array.isArray(data?.content) ? data.content : [];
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
    usage: data?.usage || null,
  };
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
  signal,
}) {
  const formattedMessages = normalizeAnthropicMessages(messages, supportsVision);
  let fullContent = '';
  let resolvedModel = model;
  let usage = null;

  await readSseStream(
    'https://api.anthropic.com/v1/messages',
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify(
        buildAnthropicPayload({
          model,
          formattedMessages,
          supportsReasoning,
          thinkMode,
          customSystemPrompt,
          stream: true,
        })
      ),
    },
    'Anthropic Claude',
    async (chunk) => {
      if (chunk?.type === 'message_start' && chunk?.message?.model) {
        resolvedModel = chunk.message.model;
      }
      if (chunk?.type === 'message_delta' && chunk?.usage) {
        usage = chunk.usage;
      }
      if (chunk?.type === 'content_block_delta' && chunk?.delta?.type === 'text_delta') {
        const text = chunk.delta.text || '';
        if (text) {
          fullContent += text;
          await onDelta?.({ text });
        }
      }
    },
    signal
  );

  if (!fullContent.trim() && !signal?.aborted) {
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
    usage,
  };
}
