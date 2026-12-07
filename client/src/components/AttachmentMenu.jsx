import { useEffect, useRef } from 'react';
import {
  Blocks,
  Camera,
  FileText,
  FolderOpen,
  FolderUp,
  ImagePlus,
  Plus,
} from 'lucide-react';

export function AttachmentMenu({
  isOpen,
  onToggle,
  onClose,
  disabled = false,
  visionSupported = true,
  onAddPhotos,
  onUploadFiles,
  onUploadFolder,
  onOpenConnectApps,
  onTakePhoto,
  onBrowseFiles,
}) {
  const menuRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return;
    function handleOutsideClick(e) {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        onClose();
      }
    }
    function handleEscape(e) {
      if (e.key === 'Escape') onClose();
    }
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [isOpen, onClose]);

  const items = [
    {
      id: 'photos',
      label: 'Add Photos & Images',
      subtitle: visionSupported ? 'JPG, PNG, WEBP, GIF' : 'Requires vision model',
      icon: ImagePlus,
      onClick: onAddPhotos,
      muted: !visionSupported,
    },
    {
      id: 'files',
      label: 'Upload Files',
      subtitle: 'PDF, DOCX, TXT, CSV, XLSX',
      icon: FileText,
      onClick: onUploadFiles,
    },
    {
      id: 'folder',
      label: 'Upload Folder',
      subtitle: 'Import directory contents',
      icon: FolderUp,
      onClick: onUploadFolder,
    },
    {
      id: 'apps',
      label: 'Connect Apps',
      subtitle: 'Google Drive, GitHub, OneDrive…',
      icon: Blocks,
      onClick: onOpenConnectApps,
      dividerBefore: true,
    },
    {
      id: 'camera',
      label: 'Take Photo using Camera',
      subtitle: visionSupported ? 'Capture image live' : 'Requires vision model',
      icon: Camera,
      onClick: onTakePhoto,
      muted: !visionSupported,
    },
    {
      id: 'browse',
      label: 'Browse Files',
      subtitle: 'Open system file explorer',
      icon: FolderOpen,
      onClick: onBrowseFiles,
    },
  ];

  return (
    <div ref={menuRef} className="relative">
      <button
        type="button"
        onClick={onToggle}
        disabled={disabled}
        aria-haspopup="menu"
        aria-expanded={isOpen}
        aria-label="Open attachment menu"
        title="Add files, photos, camera, or connected apps"
        className={`inline-flex h-9 w-9 items-center justify-center rounded-full border transition-all duration-150 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
          isOpen
            ? 'rotate-45 border-[var(--veltrix-border-strong)] bg-[var(--veltrix-btn-bg)] text-[var(--veltrix-btn-text)]'
            : 'border-[var(--veltrix-border)] bg-[var(--veltrix-bg)] text-[var(--veltrix-text)] hover:border-[var(--veltrix-border-strong)] hover:bg-[var(--veltrix-card-hover)]'
        }`}
      >
        <Plus className="h-4 w-4" />
      </button>

      {isOpen && (
        <div
          role="menu"
          aria-label="Attachment options"
          className="veltrix-pop absolute bottom-full left-0 z-50 mb-3 w-72 max-w-[calc(100vw-2rem)] overflow-hidden rounded-2xl border border-[var(--veltrix-border)] bg-[var(--veltrix-bg)] p-1.5 shadow-2xl"
        >
          <div className="px-3 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--veltrix-text-secondary)]">
            Attach &amp; Connect
          </div>
          <div className="space-y-0.5">
            {items.map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.id}>
                  {item.dividerBefore && (
                    <div className="my-1 border-t border-[var(--veltrix-border)]" />
                  )}
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      onClose();
                      item.onClick?.();
                    }}
                    className={`flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left transition-colors cursor-pointer ${
                      item.muted
                        ? 'text-[var(--veltrix-text-secondary)] hover:bg-[var(--veltrix-card)]'
                        : 'text-[var(--veltrix-text)] hover:bg-[var(--veltrix-card)]'
                    }`}
                  >
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--veltrix-border)] bg-[var(--veltrix-card)] text-[var(--veltrix-text)]">
                      <Icon className="h-4 w-4" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-medium leading-tight">
                        {item.label}
                      </div>
                      <div className="mt-0.5 text-[11px] text-[var(--veltrix-text-secondary)] truncate">
                        {item.subtitle}
                      </div>
                    </div>
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
