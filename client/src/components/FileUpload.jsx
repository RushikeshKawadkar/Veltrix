import { useEffect, useRef, useState } from 'react';
import {
  Camera,
  FileCode2,
  FileSpreadsheet,
  FileText,
  RefreshCw,
  X,
} from 'lucide-react';

export const MAX_ATTACHMENT_FILES = 10;
export const MAX_ATTACHMENT_BYTES = 15 * 1024 * 1024; // 15 MB

const IMAGE_EXTENSIONS = new Set(['jpg', 'jpeg', 'png', 'webp', 'gif']);
const SUPPORTED_DOC_EXTENSIONS = new Set([
  'pdf', 'docx', 'csv', 'tsv', 'xlsx', 'xls', 'txt', 'md', 'markdown',
  'json', 'jsonl', 'xml', 'yaml', 'yml', 'log', 'ini', 'conf', 'toml',
  'sql', 'html', 'htm', 'css', 'scss', 'js', 'jsx', 'mjs', 'cjs',
  'ts', 'tsx', 'py', 'java', 'c', 'cpp', 'h', 'hpp', 'cs', 'go', 'rs',
  'rb', 'php', 'sh', 'bash', 'ps1', 'r', 'swift', 'kt', 'vue', 'svelte',
]);

export function classifyAttachmentFile(file) {
  const mime = (file.type || '').toLowerCase();
  const ext = (file.name?.split('.').pop() || '').toLowerCase();

  if (mime.startsWith('image/') || IMAGE_EXTENSIONS.has(ext)) {
    const valid =
      IMAGE_EXTENSIONS.has(ext) ||
      ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/gif'].includes(mime);
    return { kind: 'image', category: 'image', valid };
  }
  if (ext === 'pdf' || mime === 'application/pdf') {
    return { kind: 'document', category: 'pdf', valid: true };
  }
  if (['csv', 'tsv', 'xlsx', 'xls'].includes(ext)) {
    return { kind: 'document', category: 'spreadsheet', valid: true };
  }
  if (
    ext === 'docx' ||
    mime === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  ) {
    return { kind: 'document', category: 'document', valid: true };
  }
  if (
    SUPPORTED_DOC_EXTENSIONS.has(ext) ||
    mime.startsWith('text/') ||
    mime === 'application/json'
  ) {
    return { kind: 'document', category: 'text', valid: true };
  }
  return { kind: 'unknown', category: 'unknown', valid: false };
}

export async function readDroppedEntries(dataTransfer) {
  const items = Array.from(dataTransfer?.items || []);
  const entries = items
    .map((item) => item.webkitGetAsEntry?.())
    .filter(Boolean);

  if (entries.length === 0) {
    return Array.from(dataTransfer?.files || []);
  }

  const collected = [];

  async function walkEntry(entry) {
    if (entry.isFile) {
      const file = await new Promise((resolve) =>
        entry.file(resolve, () => resolve(null))
      );
      if (file) collected.push(file);
    } else if (entry.isDirectory) {
      const reader = entry.createReader();
      let batch = [];
      do {
        batch = await new Promise((resolve) =>
          reader.readEntries(resolve, () => resolve([]))
        );
        for (const child of batch) {
          await walkEntry(child);
        }
      } while (batch.length > 0 && collected.length < MAX_ATTACHMENT_FILES * 2);
    }
  }

  for (const entry of entries) {
    await walkEntry(entry);
  }
  return collected;
}

function formatFileSize(bytes) {
  if (!bytes || bytes < 1024) return `${bytes || 0} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function AttachmentIcon({ category }) {
  if (category === 'spreadsheet') return <FileSpreadsheet className="h-4 w-4 shrink-0" />;
  if (category === 'pdf' || category === 'document') return <FileText className="h-4 w-4 shrink-0" />;
  return <FileCode2 className="h-4 w-4 shrink-0" />;
}

export function FileUpload({
  attachments,
  uploadProgress = null,
  onRemoveAttachment,
  onClearAll,
}) {
  if ((!attachments || attachments.length === 0) && uploadProgress === null) {
    return null;
  }

  return (
    <div className="border-b border-[var(--veltrix-border)] px-3.5 py-2.5 space-y-2">
      {uploadProgress !== null && (
        <div className="space-y-1">
          <div className="flex items-center justify-between text-[11px] text-[var(--veltrix-text-secondary)]">
            <span>Uploading attachments…</span>
            <span className="font-mono">{uploadProgress}%</span>
          </div>
          <div className="h-1 w-full overflow-hidden rounded-full bg-[var(--veltrix-bg)]">
            <div
              className="h-full rounded-full bg-[var(--veltrix-text)] transition-all duration-150"
              style={{ width: `${Math.min(100, Math.max(0, uploadProgress))}%` }}
            />
          </div>
        </div>
      )}

      {attachments.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          {attachments.map((att) => (
            <div
              key={att.id}
              className="relative flex items-center gap-2.5 rounded-xl border border-[var(--veltrix-border)] bg-[var(--veltrix-bg)] p-2 pr-7"
            >
              {att.kind === 'image' && att.dataUrl ? (
                <img
                  src={att.dataUrl}
                  alt={att.name}
                  className="h-10 w-10 rounded-lg border border-[var(--veltrix-border)] object-cover"
                />
              ) : (
                <span className="flex h-10 w-10 items-center justify-center rounded-lg border border-[var(--veltrix-border)] bg-[var(--veltrix-card)] text-[var(--veltrix-text)]">
                  <AttachmentIcon category={att.category} />
                </span>
              )}
              <div className="min-w-0">
                <div className="max-w-36 truncate text-xs font-medium text-[var(--veltrix-text)]">
                  {att.name}
                </div>
                <div className="mt-0.5 text-[10px] text-[var(--veltrix-text-secondary)]">
                  {att.summary} · {formatFileSize(att.size)}
                </div>
              </div>
              <button
                type="button"
                onClick={() => onRemoveAttachment(att.id)}
                className="absolute right-1.5 top-1.5 rounded-full border border-[var(--veltrix-border)] bg-[var(--veltrix-card)] p-0.5 text-[var(--veltrix-text-secondary)] hover:text-[var(--veltrix-text)] cursor-pointer"
                aria-label={`Remove ${att.name}`}
                title="Remove attachment"
              >
                <X className="h-3 w-3" />
              </button>
            </div>
          ))}

          {attachments.length > 1 && onClearAll && (
            <button
              type="button"
              onClick={onClearAll}
              className="rounded-lg border border-[var(--veltrix-border)] bg-[var(--veltrix-bg)] px-2.5 py-1.5 text-[11px] text-[var(--veltrix-text-secondary)] hover:text-[var(--veltrix-text)] cursor-pointer"
            >
              Clear all
            </button>
          )}
        </div>
      )}
    </div>
  );
}

export function CameraCaptureModal({ isOpen, onClose, onCaptureFile }) {
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const fallbackInputRef = useRef(null);
  const [capturedUrl, setCapturedUrl] = useState('');
  const [capturedBlob, setCapturedBlob] = useState(null);
  const [cameraError, setCameraError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    setCameraError('');
    setCapturedUrl('');
    setCapturedBlob(null);

    async function startCamera() {
      if (!navigator.mediaDevices?.getUserMedia) {
        setCameraError('Live camera preview is unavailable in this browser. Use device capture below.');
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'environment' },
          audio: false,
        });
        if (!active) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
      } catch (err) {
        setCameraError(
          err?.name === 'NotAllowedError'
            ? 'Camera permission was denied. Allow camera access in your browser settings or upload an image instead.'
            : 'Unable to access camera hardware. Use device capture or attach a photo file.'
        );
      }
    }

    startCamera();

    return () => {
      active = false;
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
    };
  }, [isOpen]);

  if (!isOpen) return null;

  function handleSnap() {
    const video = videoRef.current;
    if (!video || !video.videoWidth) return;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(video, 0, 0);
    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        setCapturedBlob(blob);
        setCapturedUrl(URL.createObjectURL(blob));
      },
      'image/jpeg',
      0.92
    );
  }

  function handleConfirm() {
    if (!capturedBlob) return;
    const file = new File([capturedBlob], `camera-${Date.now()}.jpg`, {
      type: 'image/jpeg',
    });
    onCaptureFile(file);
    onClose();
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg overflow-hidden rounded-2xl border border-[var(--veltrix-border)] bg-[var(--veltrix-bg)] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label="Take Photo using Camera"
      >
        <div className="flex items-center justify-between border-b border-[var(--veltrix-border)] px-5 py-3.5">
          <div className="flex items-center gap-2">
            <Camera className="h-4 w-4 text-[var(--veltrix-text)]" />
            <h2 className="font-heading text-sm font-semibold text-[var(--veltrix-text)]">
              Take Photo using Camera
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[var(--veltrix-text-secondary)] hover:bg-[var(--veltrix-card)] hover:text-[var(--veltrix-text)] cursor-pointer"
            aria-label="Close camera"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {cameraError ? (
            <div className="rounded-xl border border-[var(--veltrix-border)] bg-[var(--veltrix-card)] p-4 text-center space-y-3">
              <p className="text-xs text-[var(--veltrix-text-secondary)]">{cameraError}</p>
              <input
                ref={fallbackInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) {
                    onCaptureFile(file);
                    onClose();
                  }
                }}
              />
              <button
                type="button"
                onClick={() => fallbackInputRef.current?.click()}
                className="inline-flex items-center gap-2 rounded-lg bg-[var(--veltrix-btn-bg)] px-4 py-2 text-xs font-medium text-[var(--veltrix-btn-text)] cursor-pointer"
              >
                <Camera className="h-3.5 w-3.5" />
                <span>Choose / Capture Photo</span>
              </button>
            </div>
          ) : (
            <div className="overflow-hidden rounded-xl border border-[var(--veltrix-border)] bg-black">
              {capturedUrl ? (
                <img src={capturedUrl} alt="Captured preview" className="max-h-80 w-full object-contain" />
              ) : (
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  className="max-h-80 w-full object-cover"
                />
              )}
            </div>
          )}

          {!cameraError && (
            <div className="flex items-center justify-end gap-2">
              {capturedUrl ? (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setCapturedUrl('');
                      setCapturedBlob(null);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--veltrix-border)] bg-[var(--veltrix-card)] px-3 py-2 text-xs font-medium text-[var(--veltrix-text)] cursor-pointer"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    <span>Retake</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleConfirm}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--veltrix-btn-bg)] px-4 py-2 text-xs font-medium text-[var(--veltrix-btn-text)] cursor-pointer"
                  >
                    <span>Attach Photo</span>
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={handleSnap}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--veltrix-btn-bg)] px-4 py-2 text-xs font-medium text-[var(--veltrix-btn-text)] cursor-pointer"
                >
                  <Camera className="h-3.5 w-3.5" />
                  <span>Capture</span>
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
