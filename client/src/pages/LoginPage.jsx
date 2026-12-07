import { useState } from 'react';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { VeltrixLogo } from '../components/VeltrixLogo';

export function LoginPage({ onNavigate, onAuthSuccess }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  function handleSubmit(e) {
    e.preventDefault();
    setError('');

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      setError('Please enter a valid email address.');
      return;
    }
    if (!password || password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    const derivedName = trimmedEmail.split('@')[0];
    onAuthSuccess({
      name: derivedName,
      email: trimmedEmail,
      signedInAt: new Date().toISOString(),
    });
    onNavigate('/');
  }

  return (
    <div className="flex min-h-dvh flex-col bg-[var(--veltrix-bg)] text-[var(--veltrix-text)]">
      <header className="flex h-14 items-center justify-between border-b border-[var(--veltrix-border)] px-4 sm:px-6">
        <button
          type="button"
          onClick={() => onNavigate('/')}
          className="cursor-pointer transition-opacity hover:opacity-80"
          aria-label="VELTRIX Dashboard"
        >
          <VeltrixLogo variant="wordmark" size="sm" framed />
        </button>

        <button
          type="button"
          onClick={() => onNavigate('/')}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--veltrix-border)] bg-[var(--veltrix-card)] px-3 py-1.5 text-xs font-medium text-[var(--veltrix-text-secondary)] transition-colors hover:border-[var(--veltrix-border-strong)] hover:text-[var(--veltrix-text)] cursor-pointer"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Dashboard</span>
        </button>
      </header>

      <main className="flex flex-1 items-center justify-center px-4 py-10">
        <div className="w-full max-w-md rounded-2xl border border-[var(--veltrix-border)] bg-[var(--veltrix-card)] p-6 sm:p-8">
          <div className="flex flex-col items-center text-center">
            <VeltrixLogo variant="wordmark" size="lg" framed />
            <h1 className="font-heading mt-6 text-xl font-semibold tracking-tight text-[var(--veltrix-text)]">
              Sign in to VELTRIX
            </h1>
            <p className="mt-1.5 text-xs font-normal text-[var(--veltrix-text-secondary)]">
              Intelligence Without Limits. Access your AI workspace.
            </p>
          </div>

          {error && (
            <div
              role="alert"
              className="mt-5 rounded-lg border border-[var(--veltrix-border)] bg-[var(--veltrix-bg)] px-3.5 py-2.5 text-xs text-[var(--veltrix-text)]"
            >
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label
                htmlFor="login-email"
                className="block text-xs font-medium text-[var(--veltrix-text-secondary)]"
              >
                Email Address
              </label>
              <input
                id="login-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@company.com"
                className="mt-1.5 w-full rounded-lg border border-[var(--veltrix-border)] bg-[var(--veltrix-bg)] px-3.5 py-2.5 text-sm text-[var(--veltrix-text)] placeholder-neutral-500 transition-colors focus:border-[var(--veltrix-border-strong)] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="login-password"
                className="block text-xs font-medium text-[var(--veltrix-text-secondary)]"
              >
                Password
              </label>
              <input
                id="login-password"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="mt-1.5 w-full rounded-lg border border-[var(--veltrix-border)] bg-[var(--veltrix-bg)] px-3.5 py-2.5 text-sm text-[var(--veltrix-text)] placeholder-neutral-500 transition-colors focus:border-[var(--veltrix-border-strong)] focus:outline-none"
              />
            </div>

            <button
              type="submit"
              className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[var(--veltrix-btn-bg)] px-4 py-2.5 text-sm font-medium text-[var(--veltrix-btn-text)] transition-colors hover:bg-[var(--veltrix-btn-hover)] cursor-pointer"
            >
              <span>Sign In</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>

          <div className="mt-6 border-t border-[var(--veltrix-border)] pt-5 text-center text-xs text-[var(--veltrix-text-secondary)]">
            Don&apos;t have an account?{' '}
            <button
              type="button"
              onClick={() => onNavigate('/signup')}
              className="font-medium text-[var(--veltrix-text)] underline underline-offset-4 hover:opacity-80 cursor-pointer"
            >
              Create one
            </button>
          </div>
        </div>
      </main>
    </div>
  );
}
