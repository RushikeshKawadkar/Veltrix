import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  Blocks,
  BookOpen,
  Cloud,
  ExternalLink,
  FolderGit2,
  HardDrive,
  RefreshCw,
  Unplug,
  X,
} from 'lucide-react';
import {
  disconnectIntegration,
  fetchIntegrations,
  startIntegrationOAuth,
} from '../services/api';

const APP_ICONS = {
  'google-drive': HardDrive,
  github: FolderGit2,
  onedrive: Cloud,
  dropbox: Cloud,
  notion: BookOpen,
};

export function ConnectApps({ isOpen, onClose }) {
  const [integrations, setIntegrations] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState('');

  const loadApps = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await fetchIntegrations();
      setIntegrations(Array.isArray(data?.integrations) ? data.integrations : []);
    } catch (err) {
      setError(err.message || 'Unable to load app integrations status.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isOpen) {
      loadApps();
    }
  }, [isOpen, loadApps]);

  if (!isOpen) return null;

  async function handleConnect(app) {
    setError('');
    setBusyId(app.id);
    try {
      const res = await startIntegrationOAuth(app.id);
      if (res?.authUrl) {
        window.location.href = res.authUrl;
      }
    } catch (err) {
      setError(err.message || `Failed to initiate ${app.name} OAuth.`);
    } finally {
      setBusyId('');
    }
  }

  async function handleDisconnect(app) {
    setError('');
    setBusyId(app.id);
    try {
      await disconnectIntegration(app.id);
      await loadApps();
    } catch (err) {
      setError(err.message || `Failed to disconnect ${app.name}.`);
    } finally {
      setBusyId('');
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="veltrix-pop flex max-h-[85vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-[var(--veltrix-border)] bg-[var(--veltrix-bg)] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="connect-apps-title"
      >
        <div className="flex items-center justify-between border-b border-[var(--veltrix-border)] px-5 py-4">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--veltrix-border)] bg-[var(--veltrix-card)]">
              <Blocks className="h-4 w-4 text-[var(--veltrix-text)]" />
            </span>
            <div>
              <h2
                id="connect-apps-title"
                className="font-heading text-base font-semibold text-[var(--veltrix-text)]"
              >
                Connect Apps
              </h2>
              <p className="text-xs text-[var(--veltrix-text-secondary)]">
                Secure OAuth integrations for external drives and repositories.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={loadApps}
              disabled={loading}
              className="rounded-lg p-1.5 text-[var(--veltrix-text-secondary)] hover:bg-[var(--veltrix-card)] hover:text-[var(--veltrix-text)] cursor-pointer"
              title="Refresh integration status"
              aria-label="Refresh integration status"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-[var(--veltrix-text-secondary)] hover:bg-[var(--veltrix-card)] hover:text-[var(--veltrix-text)] cursor-pointer"
              aria-label="Close Connect Apps"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-3">
          {error && (
            <div className="flex items-start gap-2 rounded-xl border border-[var(--veltrix-border)] bg-[var(--veltrix-card)] p-3 text-xs text-[var(--veltrix-text)]">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {loading && integrations.length === 0 ? (
            <div className="py-10 text-center text-xs text-[var(--veltrix-text-secondary)]">
              Checking integration OAuth configuration…
            </div>
          ) : (
            integrations.map((app) => {
              const Icon = APP_ICONS[app.id] || Blocks;
              const isBusy = busyId === app.id;

              return (
                <div
                  key={app.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-[var(--veltrix-border)] bg-[var(--veltrix-card)] p-4"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[var(--veltrix-border)] bg-[var(--veltrix-bg)] text-[var(--veltrix-text)]">
                      <Icon className="h-4 w-4" />
                    </span>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-heading text-sm font-semibold text-[var(--veltrix-text)]">
                          {app.name}
                        </span>
                        <span
                          className={`rounded border px-2 py-0.5 text-[10px] font-medium ${
                            app.status === 'connected'
                              ? 'border-[var(--veltrix-text)] bg-[var(--veltrix-btn-bg)] text-[var(--veltrix-btn-text)]'
                              : app.status === 'ready'
                              ? 'border-[var(--veltrix-border-strong)] bg-[var(--veltrix-bg)] text-[var(--veltrix-text)]'
                              : 'border-[var(--veltrix-border)] bg-[var(--veltrix-bg)] text-[var(--veltrix-text-secondary)]'
                          }`}
                        >
                          {app.status === 'connected'
                            ? 'Connected'
                            : app.status === 'ready'
                            ? 'OAuth Ready'
                            : 'Unavailable'}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-[var(--veltrix-text-secondary)]">
                        {app.description}
                      </p>
                      {!app.configured && (
                        <p className="mt-1.5 font-mono text-[10px] text-[var(--veltrix-text-secondary)]">
                          Requires {app.requiredEnvKeys.join(' & ')} in server/.env
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="shrink-0 flex justify-end">
                    {app.connected ? (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleDisconnect(app)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--veltrix-border)] bg-[var(--veltrix-bg)] px-3 py-1.5 text-xs font-medium text-[var(--veltrix-text)] hover:border-[var(--veltrix-border-strong)] cursor-pointer disabled:opacity-50"
                      >
                        <Unplug className="h-3.5 w-3.5" />
                        <span>Disconnect</span>
                      </button>
                    ) : app.configured ? (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleConnect(app)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--veltrix-btn-bg)] px-3.5 py-1.5 text-xs font-medium text-[var(--veltrix-btn-text)] hover:bg-[var(--veltrix-btn-hover)] cursor-pointer disabled:opacity-50"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                        <span>{isBusy ? 'Connecting…' : 'Connect'}</span>
                      </button>
                    ) : (
                      <span
                        className="inline-flex items-center rounded-lg border border-[var(--veltrix-border)] bg-[var(--veltrix-bg)] px-3 py-1.5 text-[11px] text-[var(--veltrix-text-secondary)]"
                        title={`Add ${app.requiredEnvKeys.join(', ')} to server/.env`}
                      >
                        OAuth Not Configured
                      </span>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
