import {
  AlertCircle,
  ArrowUpRight,
  Code2,
  FileText,
  Image as ImageIcon,
  Lightbulb,
} from 'lucide-react';
import { VeltrixLogo } from './VeltrixLogo';

const QUICK_ACTIONS = [
  {
    id: 'create-image',
    icon: ImageIcon,
    label: 'Create image',
    action: 'images',
  },
  {
    id: 'analyze-doc',
    icon: FileText,
    label: 'Summarize a file',
    prompt: 'Summarize the key takeaways, risks, and action items from the attached document.',
  },
  {
    id: 'write-code',
    icon: Code2,
    label: 'Write code',
    prompt: 'Build a clean TypeScript Express middleware for structured request validation and error formatting.',
  },
  {
    id: 'brainstorm',
    icon: Lightbulb,
    label: 'Brainstorm',
    prompt: 'Give me 5 high-impact product architecture improvements for a multi-model AI SaaS platform.',
  },
];

export function WelcomeScreen({
  selectedProvider,
  activeProject,
  onSelectPrompt,
  onOpenImages,
  onOpenSettings,
}) {
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col items-center justify-center px-4 py-10">
      <div className="mb-5">
        <VeltrixLogo variant="mark" size="xl" framed />
      </div>

      <h1 className="font-heading text-center text-2xl sm:text-3xl font-semibold tracking-tight text-[var(--veltrix-text)]">
        {activeProject ? activeProject.name : 'What can I help with?'}
      </h1>
      <p className="mt-2 text-center text-xs sm:text-sm font-normal text-[var(--veltrix-text-secondary)]">
        <span className="font-heading font-semibold tracking-[0.16em] text-[var(--veltrix-text)]">
          VELTRIX
        </span>{' '}
        · Intelligence Without Limits. Using{' '}
        <span className="font-medium text-[var(--veltrix-text)]">
          {selectedProvider.name} ({selectedProvider.activeModelLabel || selectedProvider.activeModel})
        </span>
      </p>

      {!selectedProvider.configured && (
        <div className="mt-6 flex w-full max-w-xl items-start gap-3 rounded-2xl border border-[var(--veltrix-border)] bg-[var(--veltrix-card)] p-4 text-left">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[var(--veltrix-text)]" />
          <div className="flex-1 text-xs leading-relaxed text-[var(--veltrix-text-secondary)]">
            <div className="font-medium text-[var(--veltrix-text)]">
              {selectedProvider.name} ({selectedProvider.provider}) API key is not configured
            </div>
            <p className="mt-1">
              Add{' '}
              <code className="rounded border border-[var(--veltrix-border)] bg-[var(--veltrix-bg)] px-1.5 py-0.5 font-mono text-[var(--veltrix-text)]">
                {selectedProvider.envKey}
              </code>{' '}
              to{' '}
              <code className="rounded border border-[var(--veltrix-border)] bg-[var(--veltrix-bg)] px-1.5 py-0.5 font-mono text-[var(--veltrix-text)]">
                server/.env
              </code>{' '}
              and restart the server, or select another configured provider above.
            </p>
            <button
              type="button"
              onClick={onOpenSettings}
              className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-[var(--veltrix-text)] underline underline-offset-4 hover:opacity-80 cursor-pointer"
            >
              <span>Manage providers &amp; models</span>
              <ArrowUpRight className="h-3 w-3" />
            </button>
          </div>
        </div>
      )}

      {/* Minimal ChatGPT-style quick pills */}
      <div className="mt-7 flex flex-wrap items-center justify-center gap-2 max-w-2xl">
        {QUICK_ACTIONS.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                if (item.action === 'images') {
                  onOpenImages?.();
                } else if (item.prompt) {
                  onSelectPrompt(item.prompt);
                }
              }}
              className="inline-flex items-center gap-2 rounded-full border border-[var(--veltrix-border)] bg-[var(--veltrix-card)] px-3.5 py-2 text-xs font-medium text-[var(--veltrix-text)] transition-colors hover:border-[var(--veltrix-border-strong)] hover:bg-[var(--veltrix-card-hover)] cursor-pointer"
            >
              <Icon className="h-3.5 w-3.5 text-[var(--veltrix-text-secondary)]" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
