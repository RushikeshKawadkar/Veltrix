import { VeltrixLogo } from './VeltrixLogo';

export function LoadingScreen({ message = 'Initializing AI Workspace...' }) {
  return (
    <div
      className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[var(--veltrix-bg)] px-6 text-[var(--veltrix-text)]"
      role="status"
      aria-live="polite"
      aria-label="Loading VELTRIX"
    >
      <div className="flex flex-col items-center">
        <VeltrixLogo
          variant="stacked"
          size="xl"
          framed
          showTagline
          tagline="Intelligence Without Limits."
        />

        <div className="mt-8 h-1 w-48 overflow-hidden rounded-full border border-[var(--veltrix-border)] bg-[var(--veltrix-card)]">
          <div className="h-full w-1/2 rounded-full bg-[var(--veltrix-text)] animate-[loading-bar_1.2s_ease-in-out_infinite]" />
        </div>

        <p className="mt-4 text-xs font-normal tracking-wide text-[var(--veltrix-text-secondary)]">
          {message}
        </p>
      </div>
    </div>
  );
}
