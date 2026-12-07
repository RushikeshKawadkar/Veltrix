import { Brain } from 'lucide-react';

export function ThinkMode({
  enabled,
  supported,
  modelName,
  disabled = false,
  onToggle,
  onUnsupportedClick,
}) {
  function handleClick() {
    if (!supported) {
      onUnsupportedClick?.(
        `Think mode is not supported by ${modelName}. Switch to o3-mini, o4-mini, Gemini 2.5, Claude Sonnet 4.5 / 3.7, DeepSeek Reasoner, Grok 3 Mini, or Sonar Reasoning Pro.`
      );
      return;
    }
    onToggle?.();
  }

  const isActive = Boolean(enabled && supported);

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={disabled}
      aria-pressed={isActive}
      title={
        supported
          ? isActive
            ? 'Think mode ON — using provider reasoning capabilities'
            : 'Enable Think mode (provider reasoning)'
          : `Think mode unsupported by ${modelName}`
      }
      className={`inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-xs font-medium transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
        isActive
          ? 'border-[var(--veltrix-text)] bg-[var(--veltrix-btn-bg)] text-[var(--veltrix-btn-text)]'
          : supported
          ? 'border-[var(--veltrix-border)] bg-[var(--veltrix-bg)] text-[var(--veltrix-text-secondary)] hover:border-[var(--veltrix-border-strong)] hover:text-[var(--veltrix-text)]'
          : 'border-[var(--veltrix-border)] bg-[var(--veltrix-bg)] text-[var(--veltrix-text-secondary)] opacity-60 hover:opacity-90'
      }`}
    >
      <Brain className="h-3.5 w-3.5" />
      <span>Think</span>
      {!supported && (
        <span className="hidden sm:inline text-[10px] opacity-75">· Unsupported</span>
      )}
    </button>
  );
}
