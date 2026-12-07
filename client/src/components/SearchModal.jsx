import { useEffect, useMemo, useRef, useState } from 'react';
import { MessageSquare, Pin, Search, SquarePen, X } from 'lucide-react';

export function SearchModal({
  isOpen,
  onClose,
  conversations,
  onSelectChat,
  onNewChat,
}) {
  const [query, setQuery] = useState('');
  const inputRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return;
    setQuery('');
    requestAnimationFrame(() => inputRef.current?.focus());

    function handleKey(e) {
      if (e.key === 'Escape') onClose();
    }
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return conversations.slice(0, 12);
    return conversations
      .map((chat) => {
        const titleMatch = (chat.title || '').toLowerCase().includes(q);
        const matchedMsg = (chat.messages || []).find((m) =>
          (m.content || '').toLowerCase().includes(q)
        );
        if (!titleMatch && !matchedMsg) return null;
        return {
          chat,
          snippet: matchedMsg?.content
            ? matchedMsg.content.slice(0, 110).replace(/\s+/g, ' ')
            : '',
        };
      })
      .filter(Boolean);
  }, [conversations, query]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/75 px-4 pt-16 sm:pt-24 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="veltrix-pop flex max-h-[75vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-[var(--veltrix-border)] bg-[var(--veltrix-bg)] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label="Search conversations"
      >
        <div className="flex items-center gap-3 border-b border-[var(--veltrix-border)] px-4 py-3">
          <Search className="h-4 w-4 shrink-0 text-[var(--veltrix-text-secondary)]" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search conversations and messages…"
            className="min-w-0 flex-1 bg-transparent text-sm text-[var(--veltrix-text)] placeholder-[var(--veltrix-text-secondary)] focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-[var(--veltrix-text-secondary)] hover:bg-[var(--veltrix-card)] hover:text-[var(--veltrix-text)] cursor-pointer"
            aria-label="Close search"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-2 space-y-1">
          <button
            type="button"
            onClick={() => {
              onNewChat();
              onClose();
            }}
            className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-xs font-medium text-[var(--veltrix-text)] transition-colors hover:bg-[var(--veltrix-card)] cursor-pointer"
          >
            <SquarePen className="h-4 w-4 text-[var(--veltrix-text-secondary)]" />
            <span>Start a new chat</span>
          </button>

          <div className="px-3 pt-2 pb-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--veltrix-text-secondary)]">
            {query.trim() ? `Results (${results.length})` : 'Recent Conversations'}
          </div>

          {results.length === 0 ? (
            <div className="px-3 py-8 text-center text-xs text-[var(--veltrix-text-secondary)]">
              No conversations found matching &ldquo;{query}&rdquo;.
            </div>
          ) : (
            results.map((entry) => {
              const chat = entry.chat || entry;
              const snippet = entry.snippet || '';
              return (
                <button
                  key={chat.id}
                  type="button"
                  onClick={() => {
                    onSelectChat(chat);
                    onClose();
                  }}
                  className="flex w-full items-start gap-3 rounded-xl px-3 py-2.5 text-left transition-colors hover:bg-[var(--veltrix-card)] cursor-pointer"
                >
                  {chat.pinned ? (
                    <Pin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--veltrix-text)]" />
                  ) : (
                    <MessageSquare className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--veltrix-text-secondary)]" />
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-xs font-medium text-[var(--veltrix-text)]">
                      {chat.title || 'New Conversation'}
                    </div>
                    {snippet && (
                      <div className="mt-0.5 truncate text-[11px] text-[var(--veltrix-text-secondary)]">
                        {snippet}
                      </div>
                    )}
                  </div>
                  <span className="shrink-0 text-[10px] capitalize text-[var(--veltrix-text-secondary)]">
                    {chat.selectedProvider || 'openai'}
                  </span>
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
