import { isValidElement, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import rehypeHighlight from 'rehype-highlight';
import {
  AlertCircle,
  Check,
  ChevronDown,
  ChevronRight,
  Copy,
  FileCode2,
  FileSpreadsheet,
  FileText,
  Pencil,
  RotateCw,
  User,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { VeltrixLogo } from './VeltrixLogo';

function extractTextFromChildren(node) {
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(extractTextFromChildren).join('');
  if (isValidElement(node)) return extractTextFromChildren(node.props?.children);
  return '';
}

function CodeBlock({ children, className }) {
  const [copied, setCopied] = useState(false);
  const match = /language-(\w+)/.exec(className || '');
  const language = match ? match[1] : 'code';
  const codeText = extractTextFromChildren(children).replace(/\n$/, '');

  async function handleCopyCode() {
    try {
      await navigator.clipboard.writeText(codeText);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore
    }
  }

  return (
    <div className="my-3 overflow-hidden rounded-lg border border-[var(--veltrix-border)] bg-[var(--veltrix-code-bg)]">
      <div className="flex items-center justify-between border-b border-[var(--veltrix-border)] bg-[var(--veltrix-card)] px-3 py-1.5 text-[11px] text-[var(--veltrix-text-secondary)]">
        <span className="font-mono uppercase tracking-wider">{language}</span>
        <button
          type="button"
          onClick={handleCopyCode}
          className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[var(--veltrix-text-secondary)] transition-colors hover:bg-[var(--veltrix-border)] hover:text-[var(--veltrix-text)] cursor-pointer"
        >
          {copied ? (
            <>
              <Check className="h-3 w-3 text-[var(--veltrix-text)]" />
              <span className="text-[var(--veltrix-text)]">Copied</span>
            </>
          ) : (
            <>
              <Copy className="h-3 w-3" />
              <span>Copy code</span>
            </>
          )}
        </button>
      </div>
      <pre className="overflow-x-auto p-3.5 text-xs leading-relaxed">
        <code className={`font-mono ${className || ''}`}>{children}</code>
      </pre>
    </div>
  );
}

function AttachmentIcon({ category }) {
  if (category === 'spreadsheet') return <FileSpreadsheet className="h-3.5 w-3.5 shrink-0" />;
  if (category === 'pdf' || category === 'document') return <FileText className="h-3.5 w-3.5 shrink-0" />;
  return <FileCode2 className="h-3.5 w-3.5 shrink-0" />;
}

export function MessageBubble({
  message,
  isStreaming = false,
  isGenerating = false,
  onRegenerate,
  onEditMessage,
}) {
  const [copied, setCopied] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editDraft, setEditDraft] = useState(message.content || '');
  const [showReasoning, setShowReasoning] = useState(false);

  function handleToggleSpeak() {
    if (typeof window === 'undefined' || !window.speechSynthesis) return;
    if (speaking) {
      window.speechSynthesis.cancel();
      setSpeaking(false);
      return;
    }
    window.speechSynthesis.cancel();
    const cleaned = (message.content || '')
      .replace(/```[\s\S]*?```/g, ' Code block. ')
      .replace(/[`#>*_~-]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (!cleaned) return;
    const utt = new SpeechSynthesisUtterance(cleaned.slice(0, 1800));
    utt.onend = () => setSpeaking(false);
    utt.onerror = () => setSpeaking(false);
    setSpeaking(true);
    window.speechSynthesis.speak(utt);
  }

  async function handleCopyResponse() {
    try {
      await navigator.clipboard.writeText(message.content || '');
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore
    }
  }

  function handleSaveEdit() {
    const trimmed = editDraft.trim();
    if (!trimmed && (!message.attachments || message.attachments.length === 0) && !message.image) {
      return;
    }
    setIsEditing(false);
    onEditMessage?.(message.id, trimmed);
  }

  if (message.role === 'error') {
    return (
      <div className="mx-auto w-full max-w-3xl px-4 py-2">
        <div className="flex items-start gap-3 rounded-xl border border-[var(--veltrix-border)] bg-[var(--veltrix-card)] p-4">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[var(--veltrix-text)]" />
          <div className="min-w-0 flex-1 text-sm">
            <div className="font-heading font-semibold text-[var(--veltrix-text)]">
              {message.provider ? `${message.provider} Error` : 'Request Failed'}
            </div>
            <p className="mt-1 text-xs leading-relaxed text-[var(--veltrix-text-secondary)]">
              {message.content}
            </p>
          </div>
        </div>
      </div>
    );
  }

  if (message.role === 'user') {
    const attachments = Array.isArray(message.attachments) ? message.attachments : [];
    const imageAttachments = attachments.filter((a) => a.kind === 'image' && a.dataUrl);
    const docAttachments = attachments.filter((a) => a.kind !== 'image');

    return (
      <div className="group mx-auto w-full max-w-3xl px-4 py-3">
        <div className="flex justify-end">
          <div className="flex max-w-[88%] sm:max-w-[78%] flex-col items-end gap-2">
            <div className="w-full rounded-2xl border border-[var(--veltrix-border)] bg-[var(--veltrix-card)] px-4 py-3 text-sm text-[var(--veltrix-text)]">
              {/* Legacy single image */}
              {imageAttachments.length === 0 && message.image?.dataUrl && (
                <div className="mb-2.5 overflow-hidden rounded-lg border border-[var(--veltrix-border)] bg-[var(--veltrix-bg)]">
                  <img
                    src={message.image.dataUrl}
                    alt={message.image.name || 'Uploaded image'}
                    className="max-h-72 w-auto object-contain"
                  />
                </div>
              )}

              {/* Multi-image previews */}
              {imageAttachments.length > 0 && (
                <div className="mb-2.5 flex flex-wrap gap-2">
                  {imageAttachments.map((img, idx) => (
                    <div
                      key={img.id || idx}
                      className="overflow-hidden rounded-lg border border-[var(--veltrix-border)] bg-[var(--veltrix-bg)]"
                    >
                      <img
                        src={img.dataUrl}
                        alt={img.name || 'Uploaded image'}
                        className="max-h-60 w-auto object-contain"
                      />
                    </div>
                  ))}
                </div>
              )}

              {/* Document attachment chips */}
              {docAttachments.length > 0 && (
                <div className="mb-2.5 flex flex-wrap gap-1.5">
                  {docAttachments.map((doc, idx) => (
                    <div
                      key={doc.id || idx}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--veltrix-border)] bg-[var(--veltrix-bg)] px-2.5 py-1.5 text-xs text-[var(--veltrix-text)]"
                    >
                      <AttachmentIcon category={doc.category} />
                      <span className="max-w-44 truncate font-medium">{doc.name}</span>
                      {doc.summary && (
                        <span className="text-[10px] text-[var(--veltrix-text-secondary)]">
                          · {doc.summary}
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {isEditing ? (
                <div className="space-y-2.5">
                  <textarea
                    value={editDraft}
                    onChange={(e) => setEditDraft(e.target.value)}
                    rows={3}
                    autoFocus
                    className="w-full resize-y rounded-lg border border-[var(--veltrix-border-strong)] bg-[var(--veltrix-bg)] p-2.5 text-sm text-[var(--veltrix-text)] focus:outline-none"
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        handleSaveEdit();
                      }
                      if (e.key === 'Escape') {
                        setIsEditing(false);
                        setEditDraft(message.content || '');
                      }
                    }}
                  />
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setIsEditing(false);
                        setEditDraft(message.content || '');
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border border-[var(--veltrix-border)] bg-[var(--veltrix-bg)] px-2.5 py-1 text-xs text-[var(--veltrix-text-secondary)] hover:text-[var(--veltrix-text)] cursor-pointer"
                    >
                      <X className="h-3 w-3" />
                      <span>Cancel</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleSaveEdit}
                      className="inline-flex items-center gap-1 rounded-lg bg-[var(--veltrix-btn-bg)] px-3 py-1 text-xs font-medium text-[var(--veltrix-btn-text)] hover:bg-[var(--veltrix-btn-hover)] cursor-pointer"
                    >
                      <Check className="h-3 w-3" />
                      <span>Save &amp; Send</span>
                    </button>
                  </div>
                </div>
              ) : (
                message.content && (
                  <p className="whitespace-pre-wrap leading-relaxed">{message.content}</p>
                )
              )}
            </div>

            <div className="flex items-center gap-2 px-1 text-[11px] text-[var(--veltrix-text-secondary)]">
              {!isEditing && !isGenerating && onEditMessage && (
                <button
                  type="button"
                  onClick={() => {
                    setEditDraft(message.content || '');
                    setIsEditing(true);
                  }}
                  className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 opacity-100 transition-opacity hover:bg-[var(--veltrix-card)] hover:text-[var(--veltrix-text)] sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100 cursor-pointer"
                  title="Edit message"
                >
                  <Pencil className="h-3 w-3" />
                  <span>Edit</span>
                </button>
              )}
              <span className="inline-flex items-center gap-1">
                <User className="h-3 w-3" />
                <span>You</span>
              </span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="group mx-auto w-full max-w-3xl px-4 py-4">
      <div className="flex items-start gap-3.5">
        <div className="mt-0.5 shrink-0">
          <VeltrixLogo variant="mark" size="xs" framed />
        </div>

        <div className="min-w-0 flex-1">
          {/* Assistant Header */}
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="font-heading font-semibold text-[var(--veltrix-text)] capitalize">
                {message.providerLabel || message.provider || 'VELTRIX'}
              </span>
              {message.model && (
                <span className="rounded border border-[var(--veltrix-border)] bg-[var(--veltrix-card)] px-1.5 py-0.5 font-mono text-[11px] text-[var(--veltrix-text-secondary)]">
                  {message.model}
                </span>
              )}
              {isStreaming && (
                <span className="text-[11px] text-[var(--veltrix-text-secondary)]">
                  Streaming…
                </span>
              )}
            </div>

            {!isStreaming && (
              <div className="flex items-center gap-1.5">
                {typeof window !== 'undefined' && 'speechSynthesis' in window && (
                  <button
                    type="button"
                    onClick={handleToggleSpeak}
                    className="inline-flex items-center gap-1 rounded-md border border-[var(--veltrix-border)] bg-[var(--veltrix-card)] px-2 py-1 text-[11px] text-[var(--veltrix-text-secondary)] transition-colors hover:border-[var(--veltrix-border-strong)] hover:text-[var(--veltrix-text)] cursor-pointer"
                    title={speaking ? 'Stop reading' : 'Read aloud'}
                  >
                    {speaking ? <VolumeX className="h-3 w-3" /> : <Volume2 className="h-3 w-3" />}
                  </button>
                )}

                {onRegenerate && !isGenerating && (
                  <button
                    type="button"
                    onClick={() => onRegenerate(message.id)}
                    className="inline-flex items-center gap-1 rounded-md border border-[var(--veltrix-border)] bg-[var(--veltrix-card)] px-2 py-1 text-[11px] text-[var(--veltrix-text-secondary)] transition-colors hover:border-[var(--veltrix-border-strong)] hover:text-[var(--veltrix-text)] cursor-pointer"
                    title="Regenerate response"
                  >
                    <RotateCw className="h-3 w-3" />
                    <span className="hidden sm:inline">Regenerate</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={handleCopyResponse}
                  className="inline-flex items-center gap-1 rounded-md border border-[var(--veltrix-border)] bg-[var(--veltrix-card)] px-2 py-1 text-[11px] text-[var(--veltrix-text-secondary)] transition-colors hover:border-[var(--veltrix-border-strong)] hover:text-[var(--veltrix-text)] cursor-pointer"
                  title="Copy response"
                >
                  {copied ? (
                    <>
                      <Check className="h-3 w-3 text-[var(--veltrix-text)]" />
                      <span className="text-[var(--veltrix-text)]">Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3 w-3" />
                      <span>Copy</span>
                    </>
                  )}
                </button>
              </div>
            )}
          </div>

          {/* Reasoning block (DeepSeek Reasoner etc.) */}
          {message.reasoning && (
            <div className="mb-3 rounded-lg border border-[var(--veltrix-border)] bg-[var(--veltrix-card)]/70">
              <button
                type="button"
                onClick={() => setShowReasoning((v) => !v)}
                className="flex w-full items-center gap-1.5 px-3 py-2 text-left text-xs font-medium text-[var(--veltrix-text-secondary)] hover:text-[var(--veltrix-text)] cursor-pointer"
              >
                {showReasoning ? (
                  <ChevronDown className="h-3.5 w-3.5" />
                ) : (
                  <ChevronRight className="h-3.5 w-3.5" />
                )}
                <span>Reasoning Process</span>
              </button>
              {showReasoning && (
                <div className="border-t border-[var(--veltrix-border)] px-3 py-2.5 text-xs leading-relaxed whitespace-pre-wrap text-[var(--veltrix-text-secondary)]">
                  {message.reasoning}
                </div>
              )}
            </div>
          )}

          {/* Markdown Body */}
          <div className="markdown-body">
            {message.content ? (
              <ReactMarkdown
                remarkPlugins={[remarkGfm]}
                rehypePlugins={[rehypeHighlight]}
                components={{
                  pre({ children }) {
                    return <>{children}</>;
                  },
                  table({ children }) {
                    return (
                      <div className="table-wrapper">
                        <table>{children}</table>
                      </div>
                    );
                  },
                  code({ className, children, ...props }) {
                    const text = extractTextFromChildren(children);
                    const isBlock = Boolean(className) || text.includes('\n');
                    if (isBlock) {
                      return <CodeBlock className={className}>{children}</CodeBlock>;
                    }
                    return (
                      <code className={className} {...props}>
                        {children}
                      </code>
                    );
                  },
                }}
              >
                {message.content}
              </ReactMarkdown>
            ) : isStreaming ? (
              <div className="flex items-center gap-1.5 py-1.5" aria-label="Generating response">
                <span className="loading-dot h-2 w-2 rounded-full bg-[var(--veltrix-text)]" />
                <span className="loading-dot h-2 w-2 rounded-full bg-[var(--veltrix-text)]" />
                <span className="loading-dot h-2 w-2 rounded-full bg-[var(--veltrix-text)]" />
              </div>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}
