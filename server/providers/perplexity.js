import {
  ProviderError,
  SYSTEM_PROMPT,
  callOpenAICompatible,
  extractMessageParts,
  requestJson,
  streamOpenAICompatible,
  testOpenAISdkConnection,
} from './baseAdapter.js';

const PERPLEXITY_BASE_URL = 'https://api.perplexity.ai';

function buildPerplexityAgentInput(messages, supportsVision) {
  return messages.map((msg) => {
    const role = msg.role === 'assistant' ? 'assistant' : 'user';
    const { textContent, images } = extractMessageParts(msg, supportsVision);

    if (role === 'user' && images.length > 0) {
      const content = [{ type: 'input_text', text: textContent }];
      for (const img of images) {
        content.push({ type: 'input_image', image_url: img.dataUrl });
      }
      return { role: 'user', content };
    }

    return {
      role,
      content: textContent,
    };
  });
}

function extractPerplexityTextAndCitations(data) {
  if (typeof data?.output_text === 'string' && data.output_text.trim()) {
    return data.output_text.trim();
  }

  const outputItems = Array.isArray(data?.output) ? data.output : [];
  const textParts = [];
  const citations = new Set();

  for (const item of outputItems) {
    if (item?.type === 'message' && Array.isArray(item.content)) {
      for (const block of item.content) {
        if ((block?.type === 'output_text' || block?.type === 'text') && typeof block.text === 'string') {
          textParts.push(block.text);
          if (Array.isArray(block.annotations)) {
            for (const ann of block.annotations) {
              if (ann?.url) citations.add(ann.url);
            }
          }
        }
      }
    }
  }

  if (textParts.length === 0 && typeof data?.choices?.[0]?.message?.content === 'string') {
    textParts.push(data.choices[0].message.content);
  }

  if (Array.isArray(data?.citations)) {
    for (const url of data.citations) {
      if (typeof url === 'string') citations.add(url);
    }
  }

  let combined = textParts.join('\n').trim();
  if (combined && citations.size > 0) {
    const sourcesList = Array.from(citations)
      .slice(0, 6)
      .map((url, idx) => `${idx + 1}. ${url}`)
      .join('\n');
    combined += `\n\n---\n**Sources:**\n${sourcesList}`;
  }
  return combined;
}

export async function generatePerplexityResponse({ apiKey, model, messages, supportsVision, customSystemPrompt = '', signal }) {
  if (!model.startsWith('perplexity/')) {
    return callOpenAICompatible({
      apiKey,
      baseURL: PERPLEXITY_BASE_URL,
      model: model || 'sonar',
      messages,
      supportsVision,
      providerId: 'perplexity',
      providerLabel: 'Perplexity AI',
      customSystemPrompt,
      signal,
    });
  }

  const input = buildPerplexityAgentInput(messages, supportsVision);
  const payload = {
    instructions: customSystemPrompt ? `${SYSTEM_PROMPT}\n\nProject Instructions:\n${customSystemPrompt}` : SYSTEM_PROMPT,
    input,
    model: model === 'perplexity/sonar-pro' ? 'perplexity/sonar' : model || 'perplexity/sonar',
  };
  if (model === 'perplexity/sonar-pro') {
    payload.effort = 'low';
  }

  const data = await requestJson(
    'https://api.perplexity.ai/v1/agent',
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify(payload),
    },
    'Perplexity AI',
    90000,
    signal
  );

  const reply = extractPerplexityTextAndCitations(data);
  if (!reply) {
    throw new ProviderError(
      502,
      'EMPTY_PROVIDER_RESPONSE',
      'Perplexity AI',
      'Perplexity AI returned an empty response.'
    );
  }

  return {
    provider: 'perplexity',
    providerLabel: 'Perplexity AI',
    model: data?.model || model,
    content: reply,
    usage: data?.usage || null,
  };
}

export async function streamPerplexityResponse({ apiKey, model, messages, supportsVision, customSystemPrompt = '', onDelta, signal }) {
  if (!model.startsWith('perplexity/')) {
    return streamOpenAICompatible({
      apiKey,
      baseURL: PERPLEXITY_BASE_URL,
      model: model || 'sonar',
      messages,
      supportsVision,
      providerId: 'perplexity',
      providerLabel: 'Perplexity AI',
      customSystemPrompt,
      onDelta,
      signal,
    });
  }

  const res = await generatePerplexityResponse({ apiKey, model, messages, supportsVision, customSystemPrompt, signal });
  if (res.content) {
    await onDelta?.({ text: res.content });
  }
  return res;
}

export async function testPerplexityConnection({ apiKey, model, signal }) {
  const targetModel = model && !model.startsWith('perplexity/') ? model : 'sonar';
  return testOpenAISdkConnection({
    apiKey,
    baseURL: PERPLEXITY_BASE_URL,
    model: targetModel,
    providerId: 'perplexity',
    providerLabel: 'Perplexity AI',
    useMinimalChat: true,
    signal,
  });
}
