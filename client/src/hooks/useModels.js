import { useCallback, useEffect, useMemo, useState } from 'react';
import { fetchHealth, fetchModels } from '../services/api';
import { loadPreferences, savePreferences } from '../services/storage';

const FALLBACK_PROVIDERS = [
  {
    id: 'openai',
    name: 'OpenAI',
    provider: 'OpenAI',
    defaultModel: 'gpt-4o',
    supportsVision: true,
    configured: false,
    status: 'not_configured',
    envKey: 'OPENAI_API_KEY',
    modelEnvKey: 'OPENAI_MODEL',
    availableModels: [
      { id: 'gpt-4o', label: 'GPT-4o', supportsVision: true },
      { id: 'gpt-4o-mini', label: 'GPT-4o Mini', supportsVision: true },
      { id: 'gpt-4.1', label: 'GPT-4.1', supportsVision: true },
    ],
  },
  {
    id: 'gemini',
    name: 'Gemini',
    provider: 'Google',
    defaultModel: 'gemini-2.5-flash',
    supportsVision: true,
    configured: false,
    status: 'not_configured',
    envKey: 'GEMINI_API_KEY',
    modelEnvKey: 'GEMINI_MODEL',
    availableModels: [
      { id: 'gemini-2.5-flash', label: 'Gemini 2.5 Flash', supportsVision: true },
      { id: 'gemini-2.5-pro', label: 'Gemini 2.5 Pro', supportsVision: true },
    ],
  },
  {
    id: 'anthropic',
    name: 'Claude',
    provider: 'Anthropic',
    defaultModel: 'claude-sonnet-4-5-20250929',
    supportsVision: true,
    configured: false,
    status: 'not_configured',
    envKey: 'ANTHROPIC_API_KEY',
    modelEnvKey: 'ANTHROPIC_MODEL',
    availableModels: [
      { id: 'claude-sonnet-4-5-20250929', label: 'Claude Sonnet 4.5', supportsVision: true },
      { id: 'claude-3-7-sonnet-latest', label: 'Claude 3.7 Sonnet', supportsVision: true },
    ],
  },
  {
    id: 'deepseek',
    name: 'DeepSeek',
    provider: 'DeepSeek',
    defaultModel: 'deepseek-chat',
    supportsVision: false,
    configured: false,
    status: 'not_configured',
    envKey: 'DEEPSEEK_API_KEY',
    modelEnvKey: 'DEEPSEEK_MODEL',
    availableModels: [
      { id: 'deepseek-chat', label: 'DeepSeek Chat', supportsVision: false },
      { id: 'deepseek-reasoner', label: 'DeepSeek Reasoner (R1)', supportsVision: false },
    ],
  },
  {
    id: 'grok',
    name: 'Grok',
    provider: 'xAI',
    defaultModel: 'grok-3',
    supportsVision: false,
    configured: false,
    status: 'not_configured',
    envKey: 'XAI_API_KEY',
    modelEnvKey: 'XAI_MODEL',
    availableModels: [
      { id: 'grok-3', label: 'Grok 3', supportsVision: false },
      { id: 'grok-2-vision-1212', label: 'Grok 2 Vision', supportsVision: true },
    ],
  },
  {
    id: 'perplexity',
    name: 'Perplexity',
    provider: 'Perplexity AI',
    defaultModel: 'sonar',
    supportsVision: false,
    configured: false,
    status: 'not_configured',
    envKey: 'PERPLEXITY_API_KEY',
    modelEnvKey: 'PERPLEXITY_MODEL',
    availableModels: [
      { id: 'sonar', label: 'Sonar', supportsVision: false },
      { id: 'sonar-pro', label: 'Sonar Pro', supportsVision: false },
    ],
  },
  {
    id: 'kimi',
    name: 'Kimi',
    provider: 'Moonshot AI',
    defaultModel: 'moonshot-v1-32k',
    supportsVision: false,
    configured: false,
    status: 'not_configured',
    envKey: 'MOONSHOT_API_KEY',
    modelEnvKey: 'MOONSHOT_MODEL',
    availableModels: [
      { id: 'kimi-k2-0711-preview', label: 'Kimi K2', supportsVision: false },
      { id: 'moonshot-v1-32k', label: 'Moonshot V1 32K', supportsVision: false },
    ],
  },
];

function computeVisionSupport(providerDef, modelId) {
  if (!providerDef) return false;
  const preset = providerDef.availableModels?.find((m) => m.id === modelId);
  if (preset) return Boolean(preset.supportsVision);

  const m = (modelId || '').toLowerCase();
  if (providerDef.id === 'perplexity') return false;
  if (providerDef.id === 'deepseek') return m.includes('vision') || m.includes('vl');
  if (providerDef.id === 'grok') return m.includes('vision') || m.includes('grok-4');
  if (providerDef.id === 'kimi') return m.includes('vision');
  if (providerDef.id === 'openai') return !m.startsWith('o1-mini') && !m.startsWith('o3-mini');
  return Boolean(providerDef.supportsVision);
}

function computeReasoningSupport(providerDef, modelId) {
  if (!providerDef) return false;
  const preset = providerDef.availableModels?.find((m) => m.id === modelId);
  if (preset && typeof preset.supportsReasoning === 'boolean') {
    return preset.supportsReasoning;
  }

  const m = (modelId || '').toLowerCase();
  if (providerDef.id === 'openai') {
    return m.startsWith('o1') || m.startsWith('o3') || m.startsWith('o4') || m.startsWith('gpt-5');
  }
  if (providerDef.id === 'gemini') return m.includes('2.5') || m.includes('thinking');
  if (providerDef.id === 'anthropic') {
    return !m.includes('haiku') && (m.includes('3-7') || m.includes('sonnet-4') || m.includes('opus-4'));
  }
  if (providerDef.id === 'deepseek') return m.includes('reasoner') || m.includes('r1');
  if (providerDef.id === 'grok') return m.includes('grok-3-mini');
  if (providerDef.id === 'perplexity') return m.includes('reasoning');
  return false;
}

export function useModels() {
  const initialPrefs = useMemo(() => loadPreferences(), []);
  const [providers, setProviders] = useState(FALLBACK_PROVIDERS);
  const [selectedProviderId, setSelectedProviderId] = useState(initialPrefs.selectedProvider || 'openai');
  const [modelOverrides, setModelOverrides] = useState(initialPrefs.modelOverrides || {});
  const [persistence, setPersistence] = useState({
    mode: 'local',
    dbConnected: false,
    label: 'Local Browser Storage (Fallback)',
    reason: 'Checking backend status...',
  });
  const [loadingModels, setLoadingModels] = useState(true);
  const [backendError, setBackendError] = useState('');

  const refreshModels = useCallback(async () => {
    setLoadingModels(true);
    setBackendError('');
    try {
      const [modelsData, healthData] = await Promise.all([fetchModels(), fetchHealth()]);
      if (Array.isArray(modelsData?.providers) && modelsData.providers.length > 0) {
        setProviders(modelsData.providers);
      }
      if (healthData?.persistence) {
        setPersistence(healthData.persistence);
      }
    } catch (err) {
      setBackendError(err.message || 'Unable to connect to VELTRIX backend server.');
    } finally {
      setLoadingModels(false);
    }
  }, []);

  useEffect(() => {
    refreshModels();
  }, [refreshModels]);

  const selectProvider = useCallback((providerId, explicitModelId) => {
    setSelectedProviderId(providerId);
    setModelOverrides((prev) => {
      const nextOverrides = explicitModelId
        ? { ...prev, [providerId]: explicitModelId }
        : prev;
      savePreferences({
        selectedProvider: providerId,
        modelOverrides: nextOverrides,
      });
      return nextOverrides;
    });
  }, []);

  const setProviderModelOverride = useCallback(
    (providerId, modelId) => {
      setModelOverrides((prev) => {
        const next = { ...prev };
        if (modelId && modelId.trim()) {
          next[providerId] = modelId.trim();
        } else {
          delete next[providerId];
        }
        savePreferences({
          selectedProvider: selectedProviderId,
          modelOverrides: next,
        });
        return next;
      });
    },
    [selectedProviderId]
  );

  const selectedProvider = useMemo(() => {
    const found = providers.find((p) => p.id === selectedProviderId) || providers[0];
    const activeModel = modelOverrides[found.id] || found.defaultModel;
    const activePreset = found.availableModels?.find((m) => m.id === activeModel);
    return {
      ...found,
      activeModel,
      activeModelLabel: activePreset?.label || activeModel,
      activeSupportsVision: computeVisionSupport(found, activeModel),
      activeSupportsReasoning: computeReasoningSupport(found, activeModel),
    };
  }, [providers, selectedProviderId, modelOverrides]);

  return {
    providers,
    selectedProvider,
    selectedProviderId,
    modelOverrides,
    persistence,
    loadingModels,
    backendError,
    refreshModels,
    selectProvider,
    setProviderModelOverride,
  };
}
