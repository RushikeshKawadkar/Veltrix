import { useState } from 'react';
import {
  Activity,
  AlertCircle,
  CheckCircle2,
  Database,
  HardDrive,
  Loader2,
  MinusCircle,
  Moon,
  RefreshCw,
  Sun,
  Trash2,
  X,
} from 'lucide-react';
import { testProviderConnectionRemote } from '../services/api';
import { VeltrixLogo } from './VeltrixLogo';

export function SettingsModal({
  isOpen,
  onClose,
  providers,
  modelOverrides,
  onChangeModelOverride,
  persistence,
  onRefreshStatus,
  onClearAllChats,
  theme,
  onToggleTheme,
}) {
  const [testingMap, setTestingMap] = useState({});
  const [testResults, setTestResults] = useState({});
  const [testingAll, setTestingAll] = useState(false);

  if (!isOpen) return null;

  async function handleTestProvider(providerItem) {
    const currentModel = modelOverrides[providerItem.id] || providerItem.defaultModel;
    setTestingMap((prev) => ({ ...prev, [providerItem.id]: true }));

    try {
      const result = await testProviderConnectionRemote({
        providerId: providerItem.id,
        model: currentModel,
      });
      setTestResults((prev) => ({
        ...prev,
        [providerItem.id]: result,
      }));
    } catch (err) {
      setTestResults((prev) => ({
        ...prev,
        [providerItem.id]: {
          ok: false,
          status: 'error',
          provider: providerItem.id,
          providerName: providerItem.name,
          model: currentModel,
          latencyMs: null,
          message: err?.message || `Failed to test ${providerItem.name} connection.`,
        },
      }));
    } finally {
      setTestingMap((prev) => ({ ...prev, [providerItem.id]: false }));
    }
  }

  async function handleTestAllProviders() {
    if (testingAll) return;
    setTestingAll(true);
    try {
      await Promise.all(providers.map((p) => handleTestProvider(p)));
    } finally {
      setTestingAll(false);
    }
  }

  const connectedCount = providers.filter((p) => p.configured).length;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-[var(--veltrix-border)] bg-[var(--veltrix-bg)] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="settings-title"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[var(--veltrix-border)] px-5 py-4">
          <div className="flex items-center gap-3">
            <VeltrixLogo variant="mark" size="sm" framed />
            <div>
              <h2 id="settings-title" className="font-heading text-base font-semibold text-[var(--veltrix-text)]">
                VELTRIX Settings &amp; Provider Configuration
              </h2>
              <p className="mt-0.5 text-xs text-[var(--veltrix-text-secondary)]">
                API keys are kept exclusively on the backend in{' '}
                <code className="font-mono text-[var(--veltrix-text)]">server/.env</code>.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[var(--veltrix-text-secondary)] hover:bg-[var(--veltrix-card)] hover:text-[var(--veltrix-text)] cursor-pointer"
            aria-label="Close settings"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-6">
          {/* Appearance */}
          <section className="flex items-center justify-between rounded-xl border border-[var(--veltrix-border)] bg-[var(--veltrix-card)] p-4">
            <div>
              <div className="text-xs font-medium text-[var(--veltrix-text)]">
                Interface Theme
              </div>
              <div className="mt-0.5 text-[11px] text-[var(--veltrix-text-secondary)]">
                Currently using {theme === 'dark' ? 'Dark (#000000)' : 'Light (#FFFFFF)'} mode.
              </div>
            </div>
            <button
              type="button"
              onClick={onToggleTheme}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--veltrix-border)] bg-[var(--veltrix-bg)] px-3 py-1.5 text-xs font-medium text-[var(--veltrix-text)] hover:border-[var(--veltrix-border-strong)] cursor-pointer"
            >
              {theme === 'dark' ? (
                <>
                  <Sun className="h-3.5 w-3.5" />
                  <span>Switch to Light</span>
                </>
              ) : (
                <>
                  <Moon className="h-3.5 w-3.5" />
                  <span>Switch to Dark</span>
                </>
              )}
            </button>
          </section>

          {/* Persistence Mode */}
          <section className="rounded-xl border border-[var(--veltrix-border)] bg-[var(--veltrix-card)] p-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                {persistence?.mode === 'mongodb' ? (
                  <Database className="h-4 w-4 text-[var(--veltrix-text)]" />
                ) : (
                  <HardDrive className="h-4 w-4 text-[var(--veltrix-text-secondary)]" />
                )}
                <div>
                  <div className="text-xs font-medium text-[var(--veltrix-text)]">
                    Chat Persistence: {persistence?.label || 'Local Browser Storage (Fallback)'}
                  </div>
                  <div className="mt-0.5 text-[11px] text-[var(--veltrix-text-secondary)]">
                    {persistence?.reason}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={onRefreshStatus}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--veltrix-border)] bg-[var(--veltrix-bg)] px-2.5 py-1.5 text-xs font-medium text-[var(--veltrix-text-secondary)] hover:border-[var(--veltrix-border-strong)] hover:text-[var(--veltrix-text)] cursor-pointer"
              >
                <RefreshCw className="h-3 w-3" />
                <span>Refresh</span>
              </button>
            </div>
          </section>

          {/* AI Providers & Configurable Model IDs */}
          <section>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-heading text-xs font-semibold uppercase tracking-wider text-[var(--veltrix-text-secondary)]">
                  AI Providers ({providers.length})
                </h3>
                <span className="text-[11px] text-[var(--veltrix-text-secondary)]">
                  {connectedCount} / {providers.length} connected
                </span>
              </div>

              <button
                type="button"
                onClick={handleTestAllProviders}
                disabled={testingAll}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--veltrix-border)] bg-[var(--veltrix-card)] px-3 py-1.5 text-xs font-medium text-[var(--veltrix-text)] hover:border-[var(--veltrix-border-strong)] disabled:opacity-50 cursor-pointer"
              >
                {testingAll ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Activity className="h-3.5 w-3.5" />
                )}
                <span>{testingAll ? 'Testing All…' : 'Test All Connections'}</span>
              </button>
            </div>

            <div className="space-y-2.5">
              {providers.map((p) => {
                const currentModel = modelOverrides[p.id] || p.defaultModel;
                const isTesting = Boolean(testingMap[p.id]);
                const testResult = testResults[p.id];

                return (
                  <div
                    key={p.id}
                    className="rounded-xl border border-[var(--veltrix-border)] bg-[var(--veltrix-card)] p-3.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        {p.configured ? (
                          <CheckCircle2 className="h-4 w-4 text-[var(--veltrix-text)]" />
                        ) : (
                          <MinusCircle className="h-4 w-4 text-[var(--veltrix-text-secondary)]" />
                        )}
                        <span className="text-sm font-medium text-[var(--veltrix-text)]">{p.name}</span>
                        <span className="text-xs text-[var(--veltrix-text-secondary)]">· {p.provider}</span>
                      </div>

                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[11px] text-[var(--veltrix-text-secondary)]">
                          {p.envKey}
                        </span>
                        <span
                          className={`rounded border px-2 py-0.5 text-[10px] font-medium ${
                            p.configured
                              ? 'border-[var(--veltrix-border)] bg-[var(--veltrix-bg)] text-[var(--veltrix-text)]'
                              : 'border-[var(--veltrix-border)] bg-[var(--veltrix-bg)] text-[var(--veltrix-text-secondary)]'
                          }`}
                        >
                          {p.configured ? 'Connected' : 'Not Configured'}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleTestProvider(p)}
                          disabled={isTesting}
                          className="inline-flex items-center gap-1 rounded-md border border-[var(--veltrix-border)] bg-[var(--veltrix-bg)] px-2 py-0.5 text-[11px] font-medium text-[var(--veltrix-text)] hover:border-[var(--veltrix-border-strong)] disabled:opacity-50 cursor-pointer"
                        >
                          {isTesting ? (
                            <>
                              <Loader2 className="h-3 w-3 animate-spin" />
                              <span>Testing…</span>
                            </>
                          ) : (
                            <>
                              <Activity className="h-3 w-3" />
                              <span>Test</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>

                    {!p.configured && !testResult && (
                      <div className="mt-2 text-[11px] text-[var(--veltrix-text-secondary)]">
                        Not Configured — Add{' '}
                        <code className="font-mono text-[var(--veltrix-text)]">{p.envKey}</code> to{' '}
                        <code className="font-mono text-[var(--veltrix-text)]">server/.env</code> and restart the server.
                      </div>
                    )}

                    {testResult && (
                      <div className="mt-2.5 flex items-start gap-2 rounded-lg border border-[var(--veltrix-border)] bg-[var(--veltrix-bg)] px-2.5 py-2 text-[11px] text-[var(--veltrix-text-secondary)]">
                        {testResult.ok ? (
                          <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--veltrix-text)]" />
                        ) : testResult.status === 'not_configured' ? (
                          <MinusCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--veltrix-text-secondary)]" />
                        ) : (
                          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--veltrix-text)]" />
                        )}
                        <div className="min-w-0 flex-1">
                          <span className="font-medium text-[var(--veltrix-text)]">
                            {testResult.ok
                              ? `Connected${typeof testResult.latencyMs === 'number' ? ` (${testResult.latencyMs} ms)` : ''}`
                              : testResult.status === 'not_configured'
                              ? 'Not Configured'
                              : 'Connection Failed'}
                          </span>
                          <span className="mx-1.5">·</span>
                          <span>{testResult.message}</span>
                        </div>
                      </div>
                    )}

                    <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center">
                      <label className="text-[11px] text-[var(--veltrix-text-secondary)] shrink-0">
                        Model ID:
                      </label>
                      <select
                        value={
                          p.availableModels?.some((m) => m.id === currentModel)
                            ? currentModel
                            : '__custom__'
                        }
                        onChange={(e) => {
                          if (e.target.value !== '__custom__') {
                            onChangeModelOverride(p.id, e.target.value);
                          }
                        }}
                        className="rounded-lg border border-[var(--veltrix-border)] bg-[var(--veltrix-bg)] px-2.5 py-1.5 text-xs text-[var(--veltrix-text)] focus:border-[var(--veltrix-border-strong)] focus:outline-none"
                      >
                        {(p.availableModels || []).map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.label} ({m.id})
                          </option>
                        ))}
                        <option value="__custom__">Custom Model ID</option>
                      </select>

                      <input
                        type="text"
                        value={currentModel}
                        onChange={(e) => onChangeModelOverride(p.id, e.target.value)}
                        placeholder={p.defaultModel}
                        className="flex-1 rounded-lg border border-[var(--veltrix-border)] bg-[var(--veltrix-bg)] px-2.5 py-1.5 font-mono text-xs text-[var(--veltrix-text)] placeholder-[var(--veltrix-text-secondary)] focus:border-[var(--veltrix-border-strong)] focus:outline-none"
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Danger Zone */}
          <section className="flex items-center justify-between rounded-xl border border-[var(--veltrix-border)] bg-[var(--veltrix-card)] p-4">
            <div>
              <div className="text-xs font-medium text-[var(--veltrix-text)]">
                Clear All Chat History
              </div>
              <div className="mt-0.5 text-[11px] text-[var(--veltrix-text-secondary)]">
                Permanently remove all saved conversations from{' '}
                {persistence?.mode === 'mongodb' ? 'MongoDB' : 'local browser storage'}.
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                onClearAllChats();
                onClose();
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--veltrix-border)] bg-[var(--veltrix-bg)] px-3 py-1.5 text-xs font-medium text-[var(--veltrix-text)] transition-colors hover:border-[var(--veltrix-border-strong)] cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Clear All</span>
            </button>
          </section>
        </div>
      </div>
    </div>
  );
}
