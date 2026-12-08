import { useRef, useState } from 'react';
import { AlertCircle, ArrowUp, AudioLines, Square } from 'lucide-react';
import { AttachmentMenu } from './AttachmentMenu';
import { ConnectApps } from './ConnectApps';
import {
  CameraCaptureModal,
  FileUpload,
  MAX_ATTACHMENT_BYTES,
  MAX_ATTACHMENT_FILES,
  classifyAttachmentFile,
  readDroppedEntries,
} from './FileUpload';
import { ThinkMode } from './ThinkMode';
import { VoiceInput } from './VoiceInput';

export function ChatComposer({
  selectedProvider,
  isGenerating,
  uploadProgress = null,
  thinkMode = false,
  onToggleThinkMode,
  onOpenVoiceMode,
  onOpenSettings,
  onSendMessage,
  onStopGeneration,
  draftPrompt,
  setDraftPrompt,
}) {
  const [attachments, setAttachments] = useState([]);
  const [menuOpen, setMenuOpen] = useState(false);
  const [appsModalOpen, setAppsModalOpen] = useState(false);
  const [cameraModalOpen, setCameraModalOpen] = useState(false);
  const [interimTranscript, setInterimTranscript] = useState('');
  const [inputNotice, setInputNotice] = useState('');
  const [isDragging, setIsDragging] = useState(false);

  const imageInputRef = useRef(null);
  const docInputRef = useRef(null);
  const browseInputRef = useRef(null);
  const folderInputRef = useRef(null);
  const textareaRef = useRef(null);

  const visionSupported = Boolean(selectedProvider.activeSupportsVision);
  const reasoningSupported = Boolean(selectedProvider.activeSupportsReasoning);
  const hasImageAttachment = attachments.some((a) => a.kind === 'image');

  function removeAttachment(id) {
    setAttachments((prev) => prev.filter((item) => item.id !== id));
    setInputNotice('');
  }

  function addFiles(fileList) {
    setInputNotice('');
    const incoming = Array.from(fileList || []);
    if (incoming.length === 0) return;

    const currentCount = attachments.length;
    if (currentCount >= MAX_ATTACHMENT_FILES) {
      setInputNotice(`Maximum ${MAX_ATTACHMENT_FILES} attachments allowed per message.`);
      return;
    }

    const errors = [];
    const availableSlots = MAX_ATTACHMENT_FILES - currentCount;
    const accepted = incoming.slice(0, availableSlots);

    if (incoming.length > availableSlots) {
      errors.push(`Only the first ${availableSlots} file(s) were added (max ${MAX_ATTACHMENT_FILES}).`);
    }

    for (const file of accepted) {
      if (file.name.startsWith('.') || file.webkitRelativePath?.includes('/.git/')) {
        continue;
      }

      if (file.size > MAX_ATTACHMENT_BYTES) {
        errors.push(`"${file.name}" exceeds the 15 MB limit.`);
        continue;
      }

      const info = classifyAttachmentFile(file);
      if (!info.valid) {
        errors.push(`"${file.name}" is an unsupported file format.`);
        continue;
      }

      const id = crypto.randomUUID();
      if (info.kind === 'image') {
        const reader = new FileReader();
        reader.onload = () => {
          setAttachments((prev) => [
            ...prev,
            {
              id,
              kind: 'image',
              category: 'image',
              file,
              name: file.webkitRelativePath || file.name,
              mimeType: file.type === 'image/jpg' ? 'image/jpeg' : file.type || 'image/png',
              size: file.size,
              dataUrl: reader.result,
              summary: 'Image',
            },
          ]);
        };
        reader.readAsDataURL(file);
      } else {
        setAttachments((prev) => [
          ...prev,
          {
            id,
            kind: 'document',
            category: info.category,
            file,
            name: file.webkitRelativePath || file.name,
            mimeType: file.type || 'text/plain',
            size: file.size,
            summary: info.category.toUpperCase(),
          },
        ]);
      }
    }

    if (errors.length > 0) {
      setInputNotice(errors.join(' '));
    }
  }

  function handlePaste(e) {
    const items = e.clipboardData?.items;
    if (!items) return;
    const pastedFiles = [];
    for (const item of items) {
      if (item.kind === 'file') {
        const file = item.getAsFile();
        if (file) pastedFiles.push(file);
      }
    }
    if (pastedFiles.length > 0) {
      e.preventDefault();
      addFiles(pastedFiles);
    }
  }

  async function handleDrop(e) {
    e.preventDefault();
    setIsDragging(false);
    const files = await readDroppedEntries(e.dataTransfer);
    if (files.length > 0) {
      addFiles(files);
    }
  }

  function adjustTextareaHeight(el) {
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 200)}px`;
  }

  function handleVoiceCommit(chunk) {
    setDraftPrompt((prev) => {
      const base = (prev || '').trimEnd();
      const next = base ? `${base} ${chunk}` : chunk;
      requestAnimationFrame(() => adjustTextareaHeight(textareaRef.current));
      return next;
    });
  }

  async function handleSubmit(e) {
    if (e) e.preventDefault();
    if (isGenerating) return;

    const trimmed = (draftPrompt || '').trim();
    if (!trimmed && attachments.length === 0) return;

    if (hasImageAttachment && !visionSupported) {
      setInputNotice(
        `Image vision is not supported by ${selectedProvider.name} (${selectedProvider.activeModel}). Remove the image(s) or switch to a vision-capable model (e.g. GPT-4o, Gemini, Claude, Grok 2 Vision).`
      );
      return;
    }

    const toSend = [...attachments];
    setInputNotice('');
    setInterimTranscript('');
    setDraftPrompt('');
    setAttachments([]);
    if (imageInputRef.current) imageInputRef.current.value = '';
    if (docInputRef.current) docInputRef.current.value = '';
    if (browseInputRef.current) browseInputRef.current.value = '';
    if (folderInputRef.current) folderInputRef.current.value = '';
    if (textareaRef.current) textareaRef.current.style.height = 'auto';

    await onSendMessage({
      prompt: trimmed,
      attachments: toSend,
    });
  }

  function handleKeyDown(e) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  }

  const canSend =
    !isGenerating &&
    (Boolean((draftPrompt || '').trim()) || attachments.length > 0) &&
    !(hasImageAttachment && !visionSupported);

  return (
    <>
      <div className="shrink-0 border-t border-[var(--veltrix-border)] bg-[var(--veltrix-bg)] px-3 pb-4 pt-3 sm:px-5">
        <div className="mx-auto w-full max-w-3xl">
          {!selectedProvider.configured && !inputNotice && !(hasImageAttachment && !visionSupported) && (
            <div className="mb-2.5 flex items-center justify-between gap-2 rounded-xl border border-[var(--veltrix-border)] bg-[var(--veltrix-card)] px-3.5 py-2 text-xs text-[var(--veltrix-text-secondary)]">
              <div className="flex items-center gap-2 min-w-0">
                <AlertCircle className="h-3.5 w-3.5 shrink-0 text-[var(--veltrix-text)]" />
                <span className="truncate">
                  <strong className="font-medium text-[var(--veltrix-text)]">
                    {selectedProvider.name}
                  </strong>{' '}
                  is Not Configured. Add{' '}
                  <code className="font-mono text-[var(--veltrix-text)]">{selectedProvider.envKey}</code>{' '}
                  to <code className="font-mono text-[var(--veltrix-text)]">server/.env</code>.
                </span>
              </div>
              {onOpenSettings && (
                <button
                  type="button"
                  onClick={onOpenSettings}
                  className="shrink-0 rounded-md border border-[var(--veltrix-border)] bg-[var(--veltrix-bg)] px-2 py-0.5 text-[11px] font-medium text-[var(--veltrix-text)] hover:border-[var(--veltrix-border-strong)] cursor-pointer"
                >
                  Settings
                </button>
              )}
            </div>
          )}

          {(inputNotice || (hasImageAttachment && !visionSupported)) && (
            <div className="mb-2.5 flex items-start justify-between gap-2 rounded-xl border border-[var(--veltrix-border)] bg-[var(--veltrix-card)] px-3.5 py-2 text-xs text-[var(--veltrix-text-secondary)]">
              <div className="flex items-start gap-2">
                <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--veltrix-text)]" />
                <span>
                  {inputNotice ||
                    `Image vision is unsupported by ${selectedProvider.name} (${selectedProvider.activeModel}). Remove image attachments or select a vision model.`}
                </span>
              </div>
              {inputNotice && (
                <button
                  type="button"
                  onClick={() => setInputNotice('')}
                  className="text-[11px] text-[var(--veltrix-text)] hover:opacity-80 cursor-pointer shrink-0"
                >
                  Dismiss
                </button>
              )}
            </div>
          )}

          {/* Hidden File Inputs */}
          <input
            ref={imageInputRef}
            type="file"
            multiple
            accept=".jpg,.jpeg,.png,.webp,.gif,image/*"
            onChange={(e) => {
              addFiles(e.target.files);
              e.target.value = '';
            }}
            className="hidden"
            aria-label="Add photos and images"
          />
          <input
            ref={docInputRef}
            type="file"
            multiple
            accept=".pdf,.docx,.txt,.md,.csv,.tsv,.xlsx,.xls,.json,.xml,.yaml,.yml,.log,.sql,.html,.css,.js,.jsx,.ts,.tsx,.py"
            onChange={(e) => {
              addFiles(e.target.files);
              e.target.value = '';
            }}
            className="hidden"
            aria-label="Upload documents"
          />
          <input
            ref={browseInputRef}
            type="file"
            multiple
            onChange={(e) => {
              addFiles(e.target.files);
              e.target.value = '';
            }}
            className="hidden"
            aria-label="Browse all supported files"
          />
          <input
            ref={folderInputRef}
            type="file"
            multiple
            webkitdirectory=""
            directory=""
            onChange={(e) => {
              addFiles(e.target.files);
              e.target.value = '';
            }}
            className="hidden"
            aria-label="Upload folder"
          />

          <form
            onSubmit={handleSubmit}
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            className={`rounded-3xl border bg-[var(--veltrix-card)] transition-colors ${
              isDragging
                ? 'border-[var(--veltrix-text)]'
                : 'border-[var(--veltrix-border)] focus-within:border-[var(--veltrix-border-strong)]'
            }`}
          >
            {/* Previews + Upload Progress */}
            <FileUpload
              attachments={attachments}
              uploadProgress={uploadProgress}
              onRemoveAttachment={removeAttachment}
              onClearAll={() => setAttachments([])}
            />

            {/* Live Voice Interim Transcript */}
            {interimTranscript && (
              <div className="border-b border-[var(--veltrix-border)] px-4 py-2 text-xs text-[var(--veltrix-text-secondary)]">
                <span className="font-medium text-[var(--veltrix-text)]">Listening: </span>
                <span className="italic">{interimTranscript}</span>
              </div>
            )}

            {/* Textarea */}
            <div className="px-4 pt-3.5">
              <textarea
                ref={textareaRef}
                rows={1}
                value={draftPrompt}
                onChange={(e) => {
                  setDraftPrompt(e.target.value);
                  adjustTextareaHeight(e.target);
                }}
                onKeyDown={handleKeyDown}
                onPaste={handlePaste}
                placeholder="Ask VELTRIX"
                className="max-h-52 min-h-[2.75rem] w-full resize-none bg-transparent text-sm leading-relaxed text-[var(--veltrix-text)] placeholder-[var(--veltrix-text-secondary)] focus:outline-none"
                disabled={isGenerating}
              />
            </div>

            {/* Bottom Controls Row */}
            <div className="flex items-center justify-between gap-2 px-3 pb-3 pt-1.5">
              {/* Left: Circular (+) Plus Button + Helper hint */}
              <div className="flex items-center gap-2.5">
                <AttachmentMenu
                  isOpen={menuOpen}
                  onToggle={() => setMenuOpen((v) => !v)}
                  onClose={() => setMenuOpen(false)}
                  disabled={isGenerating}
                  visionSupported={visionSupported}
                  onAddPhotos={() => {
                    if (!visionSupported) {
                      setInputNotice(
                        `${selectedProvider.name} (${selectedProvider.activeModel}) does not support image inputs. Switch to a vision model such as GPT-4o, Gemini, Claude, or Grok 2 Vision.`
                      );
                      return;
                    }
                    imageInputRef.current?.click();
                  }}
                  onUploadFiles={() => docInputRef.current?.click()}
                  onUploadFolder={() => folderInputRef.current?.click()}
                  onOpenConnectApps={() => setAppsModalOpen(true)}
                  onTakePhoto={() => {
                    if (!visionSupported) {
                      setInputNotice(
                        `${selectedProvider.name} (${selectedProvider.activeModel}) does not support image inputs. Switch to a vision model before capturing photos.`
                      );
                      return;
                    }
                    setCameraModalOpen(true);
                  }}
                  onBrowseFiles={() => browseInputRef.current?.click()}
                />

                <span className="hidden md:inline text-[11px] text-[var(--veltrix-text-secondary)]">
                  Drop files or folders · Enter to send · Shift+Enter for new line
                </span>
              </div>

              {/* Right: Think Mode + Voice Input + Send / Stop */}
              <div className="flex items-center gap-1.5">
                <ThinkMode
                  enabled={thinkMode}
                  supported={reasoningSupported}
                  modelName={selectedProvider.activeModelLabel || selectedProvider.activeModel}
                  disabled={isGenerating}
                  onToggle={onToggleThinkMode}
                  onUnsupportedClick={(msg) => setInputNotice(msg)}
                />

                <VoiceInput
                  disabled={isGenerating}
                  onTranscriptCommit={handleVoiceCommit}
                  onInterimChange={setInterimTranscript}
                  onError={(msg) => setInputNotice(msg)}
                />

                {onOpenVoiceMode && !isGenerating && (
                  <button
                    type="button"
                    onClick={onOpenVoiceMode}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[var(--veltrix-border)] bg-[var(--veltrix-bg)] text-[var(--veltrix-text)] transition-colors hover:border-[var(--veltrix-border-strong)] hover:bg-[var(--veltrix-card-hover)] cursor-pointer"
                    aria-label="Start Voice Mode"
                    title="Voice Mode (Interactive Voice Conversation)"
                  >
                    <AudioLines className="h-3.5 w-3.5" />
                  </button>
                )}

                {isGenerating ? (
                  <button
                    type="button"
                    onClick={onStopGeneration}
                    className="inline-flex h-8 items-center gap-1.5 rounded-full bg-[var(--veltrix-btn-bg)] px-3 text-xs font-medium text-[var(--veltrix-btn-text)] transition-colors hover:bg-[var(--veltrix-btn-hover)] cursor-pointer"
                    aria-label="Stop generation"
                    title="Stop generating"
                  >
                    <Square className="h-3 w-3 fill-current" />
                    <span>Stop</span>
                  </button>
                ) : (
                  <button
                    type="submit"
                    disabled={!canSend}
                    className={`inline-flex h-8 w-8 items-center justify-center rounded-full transition-colors ${
                      canSend
                        ? 'bg-[var(--veltrix-btn-bg)] text-[var(--veltrix-btn-text)] hover:bg-[var(--veltrix-btn-hover)] cursor-pointer'
                        : 'bg-[var(--veltrix-border)] text-[var(--veltrix-text-secondary)] cursor-not-allowed'
                    }`}
                    aria-label="Send message"
                    title="Send message"
                  >
                    <ArrowUp className="h-4 w-4" />
                  </button>
                )}
              </div>
            </div>
          </form>
        </div>
      </div>

      <ConnectApps
        isOpen={appsModalOpen}
        onClose={() => setAppsModalOpen(false)}
      />

      <CameraCaptureModal
        isOpen={cameraModalOpen}
        onClose={() => setCameraModalOpen(false)}
        onCaptureFile={(file) => addFiles([file])}
      />
    </>
  );
}
