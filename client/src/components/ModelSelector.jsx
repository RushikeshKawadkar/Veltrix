import { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, Eye, EyeOff } from 'lucide-react';

export function ModelSelector({
  providers,
  selectedProvider,
  modelOverrides,
  onSelectProviderModel,
}) {
  const [open, setOpen] = useState(false);
  const [activeTab, setActiveTab] = useState(selectedProvider.id);
  const containerRef = useRef(null);

  useEffect(() => {
    if (open) {
      setActiveTab(selectedProvider.id);
    }
  }, [open, selectedProvider.id]);

  useEffect(() => {
    function handleClickOutside(e) {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    }
    function handleEscape(e) {
      if (e.key === 'Escape') setOpen(false);
    }
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, []);

  const inspectedProvider =
    providers.find((p) => p.id === activeTab) || selectedProvider;
  const inspectedModels = inspectedProvider.availableModels || [
    {
      id: inspectedProvider.defaultModel,
      label: inspectedProvider.defaultModel,
      supportsVision: inspectedProvider.supportsVision,
    },
  ];

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex items-center gap-2 rounded-lg border border-[var(--veltrix-border)] bg-[var(--veltrix-card)] px-3 py-1.5 text-left transition-colors hover:border-[var(--veltrix-border-strong)] cursor-pointer"
        aria-haspopup="listbox"
        aria-expanded={open}
      >
        <span
          className={`h-2 w-2 shrink-0 rounded-full ${
            selectedProvider.configured
              ? 'bg-[var(--veltrix-text)]'
              : 'border border-[var(--veltrix-text-secondary)] bg-transparent'
          }`}
          title={selectedProvider.configured ? 'Connected' : 'Not Configured'}
        />
        <div className="flex items-baseline gap-1.5 min-w-0">
          <span className="font-heading text-xs sm:text-sm font-semibold text-[var(--veltrix-text)] truncate">
            {selectedProvider.name}
          </span>
          <span className="hidden sm:inline font-mono text-[11px] text-[var(--veltrix-text-secondary)] truncate max-w-36">
            · {selectedProvider.activeModelLabel || selectedProvider.activeModel}
          </span>
        </div>
        <ChevronDown
          className={`h-3.5 w-3.5 text-[var(--veltrix-text-secondary)] transition-transform ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Provider and model selector"
          className="absolute left-0 top-full z-50 mt-2 w-[22rem] sm:w-[30rem] max-w-[calc(100vw-1.5rem)] overflow-hidden rounded-xl border border-[var(--veltrix-border)] bg-[var(--veltrix-bg)] shadow-2xl"
        >
          <div className="border-b border-[var(--veltrix-border)] px-3 py-2 text-[11px] font-medium uppercase tracking-wider text-[var(--veltrix-text-secondary)]">
            Select Provider &amp; Model
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-[11rem_1fr]">
            {/* Left: Providers */}
            <div className="border-b sm:border-b-0 sm:border-r border-[var(--veltrix-border)] bg-[var(--veltrix-card)]/40 p-1.5 space-y-0.5 max-h-60 sm:max-h-96 overflow-y-auto">
              {providers.map((p) => {
                const isTab = p.id === inspectedProvider.id;
                const isCurrent = p.id === selectedProvider.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setActiveTab(p.id)}
                    className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-xs transition-colors cursor-pointer ${
                      isTab
                        ? 'bg-[var(--veltrix-card)] text-[var(--veltrix-text)] border border-[var(--veltrix-border)]'
                        : 'border border-transparent text-[var(--veltrix-text-secondary)] hover:bg-[var(--veltrix-card)]/60 hover:text-[var(--veltrix-text)]'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                          p.configured
                            ? 'bg-[var(--veltrix-text)]'
                            : 'border border-[var(--veltrix-text-secondary)]'
                        }`}
                      />
                      <div className="min-w-0">
                        <div className="font-medium truncate">{p.name}</div>
                        <div className="text-[10px] text-[var(--veltrix-text-secondary)] truncate">
                          {p.provider}
                        </div>
                      </div>
                    </div>
                    {isCurrent && (
                      <span className="h-1.5 w-1.5 rounded-full bg-[var(--veltrix-text)] shrink-0" />
                    )}
                  </button>
                );
              })}
            </div>

            {/* Right: Models for selected provider */}
            <div className="p-2 max-h-80 sm:max-h-96 overflow-y-auto">
              <div className="mb-2 flex items-center justify-between px-1.5">
                <div>
                  <div className="font-heading text-xs font-semibold text-[var(--veltrix-text)]">
                    {inspectedProvider.name} Models
                  </div>
                  <div className="text-[10px] text-[var(--veltrix-text-secondary)]">
                    {inspectedProvider.provider} · {inspectedProvider.envKey}
                  </div>
                </div>
                <span
                  className={`rounded border px-2 py-0.5 text-[10px] font-medium ${
                    inspectedProvider.configured
                      ? 'border-[var(--veltrix-border)] bg-[var(--veltrix-card)] text-[var(--veltrix-text)]'
                      : 'border-[var(--veltrix-border)] bg-[var(--veltrix-bg)] text-[var(--veltrix-text-secondary)]'
                  }`}
                >
                  {inspectedProvider.configured ? 'Connected' : 'Not Configured'}
                </span>
              </div>

              {!inspectedProvider.configured && (
                <div className="mb-2 rounded-lg border border-[var(--veltrix-border)] bg-[var(--veltrix-card)] px-2.5 py-1.5 text-[10px] leading-relaxed text-[var(--veltrix-text-secondary)]">
                  Not Configured — Add{' '}
                  <code className="font-mono text-[var(--veltrix-text)]">{inspectedProvider.envKey}</code>{' '}
                  to <code className="font-mono text-[var(--veltrix-text)]">server/.env</code>.
                </div>
              )}

              <div className="space-y-1">
                {inspectedModels.map((modelItem) => {
                  const activeOverride =
                    modelOverrides?.[inspectedProvider.id] || inspectedProvider.defaultModel;
                  const isSelected =
                    selectedProvider.id === inspectedProvider.id &&
                    activeOverride === modelItem.id;

                  return (
                    <button
                      key={modelItem.id}
                      type="button"
                      onClick={() => {
                        onSelectProviderModel(inspectedProvider.id, modelItem.id);
                        setOpen(false);
                      }}
                      className={`flex w-full items-start justify-between gap-2 rounded-lg border px-2.5 py-2 text-left transition-colors cursor-pointer ${
                        isSelected
                          ? 'border-[var(--veltrix-border-strong)] bg-[var(--veltrix-card)] text-[var(--veltrix-text)]'
                          : 'border-transparent text-[var(--veltrix-text-secondary)] hover:border-[var(--veltrix-border)] hover:bg-[var(--veltrix-card)]/60 hover:text-[var(--veltrix-text)]'
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs font-medium text-[var(--veltrix-text)]">
                            {modelItem.label}
                          </span>
                          <span className="inline-flex items-center gap-0.5 rounded border border-[var(--veltrix-border)] bg-[var(--veltrix-bg)] px-1.5 py-0.5 text-[9px] text-[var(--veltrix-text-secondary)]">
                            {modelItem.supportsVision ? (
                              <>
                                <Eye className="h-2.5 w-2.5" />
                                <span>Vision</span>
                              </>
                            ) : (
                              <>
                                <EyeOff className="h-2.5 w-2.5" />
                                <span>Text</span>
                              </>
                            )}
                          </span>
                        </div>
                        <div className="mt-0.5 truncate font-mono text-[10px] text-[var(--veltrix-text-secondary)]">
                          {modelItem.id}
                        </div>
                        {modelItem.description && (
                          <div className="mt-0.5 text-[10px] text-[var(--veltrix-text-secondary)]">
                            {modelItem.description}
                          </div>
                        )}
                      </div>

                      {isSelected && (
                        <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--veltrix-text)]" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
