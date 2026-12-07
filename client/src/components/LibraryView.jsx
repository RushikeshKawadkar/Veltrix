import { useMemo, useState } from 'react';
import {
  FileCode2,
  FileSpreadsheet,
  FileText,
  Image as ImageIcon,
  Library,
  MessageSquare,
  Search,
  X,
} from 'lucide-react';

function CategoryIcon({ category }) {
  if (category === 'image') return <ImageIcon className="h-4 w-4" />;
  if (category === 'spreadsheet') return <FileSpreadsheet className="h-4 w-4" />;
  if (category === 'pdf' || category === 'document') return <FileText className="h-4 w-4" />;
  return <FileCode2 className="h-4 w-4" />;
}

export function LibraryView({ conversations, onOpenChat }) {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('all');
  const [previewItem, setPreviewItem] = useState(null);

  const items = useMemo(() => {
    const collected = [];
    for (const conv of conversations) {
      for (const msg of conv.messages || []) {
        const atts = Array.isArray(msg.attachments) ? msg.attachments : [];
        for (const att of atts) {
          collected.push({
            id: `${msg.id}-${att.id || att.name}`,
            name: att.name || 'Attachment',
            kind: att.kind || 'document',
            category: att.category || 'text',
            size: att.size || 0,
            summary: att.summary || '',
            dataUrl: att.dataUrl,
            extractedText: att.extractedText,
            chatId: conv.id,
            chatTitle: conv.title || 'New Conversation',
            createdAt: msg.createdAt || conv.updatedAt,
          });
        }
        if (msg.image?.dataUrl) {
          collected.push({
            id: `${msg.id}-legacy-img`,
            name: msg.image.name || 'Image',
            kind: 'image',
            category: 'image',
            size: 0,
            summary: 'Image',
            dataUrl: msg.image.dataUrl,
            chatId: conv.id,
            chatTitle: conv.title || 'New Conversation',
            createdAt: msg.createdAt || conv.updatedAt,
          });
        }
      }
    }
    return collected;
  }, [conversations]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((item) => {
      if (filter === 'images' && item.kind !== 'image') return false;
      if (filter === 'documents' && !['pdf', 'document'].includes(item.category)) return false;
      if (filter === 'spreadsheets' && item.category !== 'spreadsheet') return false;
      if (filter === 'code' && item.category !== 'text') return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.chatTitle.toLowerCase().includes(q) ||
        (item.extractedText || '').toLowerCase().includes(q)
      );
    });
  }, [items, filter, query]);

  const tabs = [
    { id: 'all', label: `All (${items.length})` },
    { id: 'documents', label: 'PDF & Docs' },
    { id: 'spreadsheets', label: 'CSV & Excel' },
    { id: 'code', label: 'Code & Text' },
    { id: 'images', label: 'Images' },
  ];

  return (
    <main className="flex-1 overflow-y-auto bg-[var(--veltrix-bg)] px-4 py-6 sm:px-8">
      <div className="mx-auto max-w-5xl space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="font-heading text-2xl font-semibold text-[var(--veltrix-text)]">
              Library
            </h1>
            <p className="mt-1 text-xs text-[var(--veltrix-text-secondary)]">
              All documents, spreadsheets, code files, and images shared across your VELTRIX chats.
            </p>
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--veltrix-text-secondary)]" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search files…"
              className="w-full rounded-xl border border-[var(--veltrix-border)] bg-[var(--veltrix-card)] py-2 pl-8 pr-3 text-xs text-[var(--veltrix-text)] placeholder-[var(--veltrix-text-secondary)] focus:border-[var(--veltrix-border-strong)] focus:outline-none"
            />
          </div>
        </div>

        {/* Filter Pills */}
        <div className="flex flex-wrap gap-1.5">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors cursor-pointer ${
                filter === tab.id
                  ? 'border-[var(--veltrix-text)] bg-[var(--veltrix-btn-bg)] text-[var(--veltrix-btn-text)]'
                  : 'border-[var(--veltrix-border)] bg-[var(--veltrix-card)] text-[var(--veltrix-text-secondary)] hover:text-[var(--veltrix-text)]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* File Grid */}
        {filtered.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[var(--veltrix-border)] bg-[var(--veltrix-card)]/40 p-12 text-center">
            <Library className="mx-auto h-6 w-6 text-[var(--veltrix-text-secondary)]" />
            <p className="mt-2 text-xs text-[var(--veltrix-text-secondary)]">
              {items.length === 0
                ? 'No files or images uploaded yet. Attach files in any chat to build your library.'
                : 'No files match the current filter.'}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((item) => (
              <div
                key={item.id}
                className="flex flex-col justify-between rounded-2xl border border-[var(--veltrix-border)] bg-[var(--veltrix-card)] p-4 space-y-3"
              >
                <div className="flex items-start gap-3">
                  {item.kind === 'image' && item.dataUrl ? (
                    <img
                      src={item.dataUrl}
                      alt={item.name}
                      className="h-11 w-11 shrink-0 rounded-lg border border-[var(--veltrix-border)] object-cover"
                    />
                  ) : (
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[var(--veltrix-border)] bg-[var(--veltrix-bg)] text-[var(--veltrix-text)]">
                      <CategoryIcon category={item.category} />
                    </span>
                  )}

                  <div className="min-w-0 flex-1">
                    <div className="truncate text-xs font-semibold text-[var(--veltrix-text)]">
                      {item.name}
                    </div>
                    <div className="mt-0.5 text-[11px] text-[var(--veltrix-text-secondary)]">
                      {item.summary || item.category}
                      {item.size ? ` · ${(item.size / 1024).toFixed(1)} KB` : ''}
                    </div>
                    <div className="mt-1 truncate text-[11px] text-[var(--veltrix-text-secondary)]">
                      From: {item.chatTitle}
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 border-t border-[var(--veltrix-border)] pt-2.5">
                  <button
                    type="button"
                    onClick={() => setPreviewItem(item)}
                    className="text-[11px] font-medium text-[var(--veltrix-text-secondary)] hover:text-[var(--veltrix-text)] cursor-pointer"
                  >
                    Preview
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenChat(item.chatId)}
                    className="inline-flex items-center gap-1 rounded-lg border border-[var(--veltrix-border)] bg-[var(--veltrix-bg)] px-2.5 py-1 text-[11px] font-medium text-[var(--veltrix-text)] hover:border-[var(--veltrix-border-strong)] cursor-pointer"
                  >
                    <MessageSquare className="h-3 w-3" />
                    <span>Open Chat</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Preview Modal */}
      {previewItem && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
          onClick={() => setPreviewItem(null)}
        >
          <div
            className="flex max-h-[82vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-[var(--veltrix-border)] bg-[var(--veltrix-bg)] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[var(--veltrix-border)] px-5 py-3.5">
              <div className="min-w-0">
                <div className="truncate font-heading text-sm font-semibold text-[var(--veltrix-text)]">
                  {previewItem.name}
                </div>
                <div className="text-[11px] text-[var(--veltrix-text-secondary)]">
                  {previewItem.summary} · {previewItem.chatTitle}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPreviewItem(null)}
                className="rounded-lg p-1.5 text-[var(--veltrix-text-secondary)] hover:bg-[var(--veltrix-card)] hover:text-[var(--veltrix-text)] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5">
              {previewItem.kind === 'image' && previewItem.dataUrl ? (
                <img
                  src={previewItem.dataUrl}
                  alt={previewItem.name}
                  className="mx-auto max-h-[60vh] rounded-xl border border-[var(--veltrix-border)] object-contain"
                />
              ) : (
                <pre className="whitespace-pre-wrap rounded-xl border border-[var(--veltrix-border)] bg-[var(--veltrix-card)] p-4 font-mono text-xs leading-relaxed text-[var(--veltrix-text)]">
                  {previewItem.extractedText || 'No extracted text preview available for this item.'}
                </pre>
              )}
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
