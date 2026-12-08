import { env } from './env.js';

const PROVIDER_DEFINITIONS = [
  {
    id: 'openai',
    name: 'OpenAI',
    provider: 'OpenAI',
    envKey: 'OPENAI_API_KEY',
    modelEnvKey: 'OPENAI_MODEL',
    getDefaultModel: () => env.models.openai,
    getApiKey: () => env.keys.openai,
    supportsStreaming: true,
    availableModels: [
      { id: 'gpt-4o', label: 'GPT-4o', supportsVision: true, supportsReasoning: false, description: 'Flagship multimodal GPT model' },
      { id: 'gpt-4o-mini', label: 'GPT-4o Mini', supportsVision: true, supportsReasoning: false, description: 'Fast, cost-efficient multimodal model' },
      { id: 'gpt-4.1', label: 'GPT-4.1', supportsVision: true, supportsReasoning: false, description: 'Advanced coding & instruction following' },
      { id: 'gpt-4.1-mini', label: 'GPT-4.1 Mini', supportsVision: true, supportsReasoning: false, description: 'Balanced speed & quality' },
      { id: 'o4-mini', label: 'o4-mini', supportsVision: true, supportsReasoning: true, description: 'Fast multimodal reasoning model' },
      { id: 'o3-mini', label: 'o3-mini', supportsVision: false, supportsReasoning: true, description: 'STEM & logical reasoning model' },
    ],
    supportsVisionForModel: (modelId) => {
      const m = (modelId || '').toLowerCase();
      return !m.startsWith('o1-mini') && !m.startsWith('o3-mini') && !m.includes('text-only');
    },
    supportsReasoningForModel: (modelId) => {
      const m = (modelId || '').toLowerCase();
      return m.startsWith('o1') || m.startsWith('o3') || m.startsWith('o4') || m.startsWith('gpt-5');
    },
    docsUrl: 'https://platform.openai.com/api-keys',
  },
  {
    id: 'gemini',
    name: 'Gemini',
    provider: 'Google',
    envKey: 'GEMINI_API_KEY',
    modelEnvKey: 'GEMINI_MODEL',
    getDefaultModel: () => env.models.gemini,
    getApiKey: () => env.keys.gemini,
    supportsStreaming: true,
    availableModels: [
      { id: 'gemini-2.5-flash', label: 'Gemini 2.5 Flash', supportsVision: true, supportsReasoning: true, description: 'Fast multimodal & thinking model' },
      { id: 'gemini-2.5-pro', label: 'Gemini 2.5 Pro', supportsVision: true, supportsReasoning: true, description: 'Deep coding & complex reasoning' },
      { id: 'gemini-2.0-flash', label: 'Gemini 2.0 Flash', supportsVision: true, supportsReasoning: false, description: 'High-throughput multimodal model' },
    ],
    supportsVisionForModel: () => true,
    supportsReasoningForModel: (modelId) => {
      const m = (modelId || '').toLowerCase();
      return m.includes('2.5') || m.includes('thinking') || m.includes('3.');
    },
    docsUrl: 'https://aistudio.google.com/apikey',
  },
  {
    id: 'anthropic',
    name: 'Claude',
    provider: 'Anthropic',
    envKey: 'ANTHROPIC_API_KEY',
    modelEnvKey: 'ANTHROPIC_MODEL',
    getDefaultModel: () => env.models.anthropic,
    getApiKey: () => env.keys.anthropic,
    supportsStreaming: true,
    availableModels: [
      { id: 'claude-sonnet-4-5-20250929', label: 'Claude Sonnet 4.5', supportsVision: true, supportsReasoning: true, description: 'Balanced intelligence & extended thinking' },
      { id: 'claude-3-7-sonnet-latest', label: 'Claude 3.7 Sonnet', supportsVision: true, supportsReasoning: true, description: 'Hybrid extended thinking & writing' },
      { id: 'claude-3-5-haiku-latest', label: 'Claude 3.5 Haiku', supportsVision: true, supportsReasoning: false, description: 'Ultra-fast responses' },
      { id: 'claude-opus-4-1-20250805', label: 'Claude Opus 4.1', supportsVision: true, supportsReasoning: true, description: 'Maximum depth & extended thinking' },
    ],
    supportsVisionForModel: () => true,
    supportsReasoningForModel: (modelId) => {
      const m = (modelId || '').toLowerCase();
      return !m.includes('haiku') && (m.includes('3-7') || m.includes('sonnet-4') || m.includes('opus-4') || m.includes('5-5'));
    },
    docsUrl: 'https://console.anthropic.com/',
  },
  {
    id: 'deepseek',
    name: 'DeepSeek',
    provider: 'DeepSeek',
    envKey: 'DEEPSEEK_API_KEY',
    modelEnvKey: 'DEEPSEEK_MODEL',
    getDefaultModel: () => env.models.deepseek,
    getApiKey: () => env.keys.deepseek,
    supportsStreaming: true,
    availableModels: [
      { id: 'deepseek-chat', label: 'DeepSeek Chat', supportsVision: false, supportsReasoning: false, description: 'General chat, coding & document analysis' },
      { id: 'deepseek-reasoner', label: 'DeepSeek Reasoner (R1)', supportsVision: false, supportsReasoning: true, description: 'Dedicated multi-step reasoning model' },
    ],
    supportsVisionForModel: (modelId) => {
      const m = (modelId || '').toLowerCase();
      return m.includes('vision') || m.includes('vl');
    },
    supportsReasoningForModel: (modelId) => {
      const m = (modelId || '').toLowerCase();
      return m.includes('reasoner') || m.includes('r1');
    },
    docsUrl: 'https://platform.deepseek.com/',
  },
  {
    id: 'grok',
    name: 'Grok',
    provider: 'xAI',
    envKey: 'XAI_API_KEY',
    modelEnvKey: 'XAI_MODEL',
    getDefaultModel: () => env.models.grok,
    getApiKey: () => env.keys.grok,
    supportsStreaming: true,
    availableModels: [
      { id: 'grok-3', label: 'Grok 3', supportsVision: false, supportsReasoning: false, description: 'Flagship xAI chat & analysis' },
      { id: 'grok-3-mini', label: 'Grok 3 Mini', supportsVision: false, supportsReasoning: true, description: 'Fast reasoning with effort control' },
      { id: 'grok-2-vision-1212', label: 'Grok 2 Vision', supportsVision: true, supportsReasoning: false, description: 'Multimodal image & text understanding' },
    ],
    supportsVisionForModel: (modelId) => {
      const m = (modelId || '').toLowerCase();
      return m.includes('vision') || m.includes('grok-4');
    },
    supportsReasoningForModel: (modelId) => {
      const m = (modelId || '').toLowerCase();
      return m.includes('grok-3-mini');
    },
    docsUrl: 'https://console.x.ai/',
  },
  {
    id: 'perplexity',
    name: 'Perplexity',
    provider: 'Perplexity AI',
    envKey: 'PERPLEXITY_API_KEY',
    modelEnvKey: 'PERPLEXITY_MODEL',
    getDefaultModel: () => env.models.perplexity,
    getApiKey: () => env.keys.perplexity,
    supportsStreaming: true,
    availableModels: [
      { id: 'sonar', label: 'Sonar', supportsVision: false, supportsReasoning: false, description: 'Live web search & citations' },
      { id: 'sonar-pro', label: 'Sonar Pro', supportsVision: false, supportsReasoning: false, description: 'Deep web search & multi-step citations' },
      { id: 'sonar-reasoning-pro', label: 'Sonar Reasoning Pro', supportsVision: false, supportsReasoning: true, description: 'Search-grounded deep reasoning' },
    ],
    supportsVisionForModel: () => false,
    supportsReasoningForModel: (modelId) => {
      const m = (modelId || '').toLowerCase();
      return m.includes('reasoning');
    },
    docsUrl: 'https://www.perplexity.ai/settings/api',
  },
  {
    id: 'kimi',
    name: 'Kimi',
    provider: 'Moonshot AI',
    envKey: 'MOONSHOT_API_KEY',
    modelEnvKey: 'MOONSHOT_MODEL',
    getDefaultModel: () => env.models.kimi,
    getApiKey: () => env.keys.kimi,
    supportsStreaming: true,
    availableModels: [
      { id: 'kimi-k2-0711-preview', label: 'Kimi K2', supportsVision: false, supportsReasoning: false, description: 'Long-context reasoning & coding' },
      { id: 'moonshot-v1-8k', label: 'Moonshot V1 8K', supportsVision: false, supportsReasoning: false, description: 'Fast standard context' },
      { id: 'moonshot-v1-32k', label: 'Moonshot V1 32K', supportsVision: false, supportsReasoning: false, description: 'Extended document context' },
      { id: 'moonshot-v1-128k', label: 'Moonshot V1 128K', supportsVision: false, supportsReasoning: false, description: 'Ultra-long document context' },
      { id: 'moonshot-v1-8k-vision-preview', label: 'Moonshot V1 Vision', supportsVision: true, supportsReasoning: false, description: 'Image & text analysis' },
    ],
    supportsVisionForModel: (modelId) => {
      const m = (modelId || '').toLowerCase();
      return m.includes('vision') || m.includes('k3') || m.includes('k2.6');
    },
    supportsReasoningForModel: () => false,
    docsUrl: 'https://platform.moonshot.ai/',
  },
];

export function getProviderDefinition(providerId) {
  return PROVIDER_DEFINITIONS.find((p) => p.id === providerId) || null;
}

export function listProvidersPublic() {
  return PROVIDER_DEFINITIONS.map((def) => {
    const defaultModel = def.getDefaultModel();
    const configured = Boolean(def.getApiKey());
    const models = [...def.availableModels];

    if (defaultModel && !models.some((m) => m.id === defaultModel)) {
      models.unshift({
        id: defaultModel,
        label: defaultModel,
        supportsVision: def.supportsVisionForModel(defaultModel),
        supportsReasoning: def.supportsReasoningForModel(defaultModel),
        description: 'Configured via server environment',
      });
    }

    return {
      id: def.id,
      name: def.name,
      provider: def.provider,
      envKey: def.envKey,
      modelEnvKey: def.modelEnvKey,
      defaultModel,
      availableModels: models,
      supportsVision: def.supportsVisionForModel(defaultModel),
      supportsReasoning: def.supportsReasoningForModel(defaultModel),
      supportsStreaming: Boolean(def.supportsStreaming),
      configured,
      status: configured ? 'connected' : 'not_configured',
      docsUrl: def.docsUrl,
    };
  });
}

export function resolveModelForProvider(providerId, requestedModel) {
  const def = getProviderDefinition(providerId);
  if (!def) return null;

  const modelId = requestedModel?.trim() || def.getDefaultModel();
  const configured = Boolean(def.getApiKey());
  const supportsVision = def.supportsVisionForModel(modelId);
  const supportsReasoning = def.supportsReasoningForModel(modelId);

  return {
    definition: def,
    modelId,
    configured,
    supportsVision,
    supportsReasoning,
  };
}
