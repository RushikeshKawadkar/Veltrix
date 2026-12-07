import { Eye, EyeOff, Folder, Menu, Moon, Pin, PinOff, RotateCcw, Sun } from 'lucide-react';
import { ModelSelector } from './ModelSelector';
import { VeltrixLogo } from './VeltrixLogo';

export function TopNav({
  onOpenSidebar,
  onGoHome,
  providers,
  selectedProvider,
  modelOverrides,
  onSelectProviderModel,
  activeChat,
  activeProject,
  onTogglePinActive,
  hasMessages,
  onClearChat,
  theme,
  onToggleTheme,
}) {
  return (
    <header className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-[var(--veltrix-border)] bg-[var(--veltrix-bg)] px-3 sm:px-5">
      <div className="flex items-center gap-2.5 min-w-0">
        <button
          type="button"
          onClick={onOpenSidebar}
          className="rounded-lg border border-[var(--veltrix-border)] bg-[var(--veltrix-card)] p-2 text-[var(--veltrix-text-secondary)] transition-colors hover:border-[var(--veltrix-border-strong)] hover:text-[var(--veltrix-text)] lg:hidden cursor-pointer"
          aria-label="Open sidebar"
        >
          <Menu className="h-4 w-4" />
        </button>

        <button
          type="button"
          onClick={onGoHome}
          className="flex items-center gap-2 rounded-lg px-1 py-1 text-[var(--veltrix-text)] transition-opacity hover:opacity-80 cursor-pointer shrink-0"
          aria-label="VELTRIX Home"
          title="VELTRIX"
        >
          <VeltrixLogo variant="mark" size="sm" />
          <span className="hidden sm:inline lg:hidden font-heading text-xs font-semibold uppercase tracking-[0.2em] text-[var(--veltrix-text)]">
            VELTRIX
          </span>
        </button>

        <span className="h-4 w-px bg-[var(--veltrix-border)] shrink-0" aria-hidden="true" />

        <ModelSelector
          providers={providers}
          selectedProvider={selectedProvider}
          modelOverrides={modelOverrides}
          onSelectProviderModel={onSelectProviderModel}
        />

        {activeProject && (
          <span className="hidden md:inline-flex items-center gap-1.5 rounded-full border border-[var(--veltrix-border)] bg-[var(--veltrix-card)] px-2.5 py-1 text-[11px] font-medium text-[var(--veltrix-text)]">
            <Folder className="h-3 w-3 text-[var(--veltrix-text-secondary)]" />
            <span className="max-w-28 truncate">{activeProject.name}</span>
          </span>
        )}

        {/* Active Capability Tag */}
        <div className="hidden xl:flex items-center gap-2 text-xs text-[var(--veltrix-text-secondary)]">
          <span
            className="inline-flex items-center gap-1 rounded border border-[var(--veltrix-border)] bg-[var(--veltrix-card)] px-2 py-1 text-[11px] text-[var(--veltrix-text-secondary)]"
            title={
              selectedProvider.activeSupportsVision
                ? 'Supports documents, code, CSV/Excel, PDF, and image vision'
                : 'Supports documents, code, CSV/Excel, PDF, and text'
            }
          >
            {selectedProvider.activeSupportsVision ? (
              <>
                <Eye className="h-3 w-3 text-[var(--veltrix-text)]" />
                <span>Files + Vision</span>
              </>
            ) : (
              <>
                <EyeOff className="h-3 w-3 text-[var(--veltrix-text-secondary)]" />
                <span>Text + Files</span>
              </>
            )}
          </span>
        </div>
      </div>

      {/* Right Status, Pin, Theme Toggle & Clear Chat */}
      <div className="flex items-center gap-2 shrink-0">
        <div
          className={`hidden sm:inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium ${
            selectedProvider.configured
              ? 'border-[var(--veltrix-border)] bg-[var(--veltrix-card)] text-[var(--veltrix-text)]'
              : 'border-[var(--veltrix-border)] bg-[var(--veltrix-bg)] text-[var(--veltrix-text-secondary)]'
          }`}
        >
          <span
            className={`h-1.5 w-1.5 rounded-full ${
              selectedProvider.configured
                ? 'bg-[var(--veltrix-text)]'
                : 'border border-[var(--veltrix-text-secondary)]'
            }`}
          />
          <span>{selectedProvider.configured ? 'API Ready' : 'API Key Missing'}</span>
        </div>

        {activeChat && (
          <button
            type="button"
            onClick={onTogglePinActive}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--veltrix-border)] bg-[var(--veltrix-card)] text-[var(--veltrix-text-secondary)] transition-colors hover:border-[var(--veltrix-border-strong)] hover:text-[var(--veltrix-text)] cursor-pointer"
            title={activeChat.pinned ? 'Unpin conversation' : 'Pin conversation'}
            aria-label={activeChat.pinned ? 'Unpin conversation' : 'Pin conversation'}
          >
            {activeChat.pinned ? (
              <PinOff className="h-3.5 w-3.5 text-[var(--veltrix-text)]" />
            ) : (
              <Pin className="h-3.5 w-3.5" />
            )}
          </button>
        )}

        <button
          type="button"
          onClick={onToggleTheme}
          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--veltrix-border)] bg-[var(--veltrix-card)] text-[var(--veltrix-text-secondary)] transition-colors hover:border-[var(--veltrix-border-strong)] hover:text-[var(--veltrix-text)] cursor-pointer"
          title={`Switch to ${theme === 'dark' ? 'Light' : 'Dark'} theme`}
          aria-label="Toggle theme"
        >
          {theme === 'dark' ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
        </button>

        {hasMessages && (
          <button
            type="button"
            onClick={onClearChat}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--veltrix-border)] bg-[var(--veltrix-card)] px-2.5 py-1.5 text-xs font-medium text-[var(--veltrix-text-secondary)] transition-colors hover:border-[var(--veltrix-border-strong)] hover:text-[var(--veltrix-text)] cursor-pointer"
            title="Clear current conversation"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Clear</span>
          </button>
        )}
      </div>
    </header>
  );
}
