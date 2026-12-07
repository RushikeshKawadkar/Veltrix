import { useMemo, useState } from 'react';
import {
  Blocks,
  Check,
  ChevronDown,
  ChevronRight,
  Database,
  Download,
  Folder,
  FolderPlus,
  HardDrive,
  Image as ImageIcon,
  Library,
  LogIn,
  LogOut,
  MessageSquare,
  Moon,
  MoreHorizontal,
  PanelLeftClose,
  PanelLeftOpen,
  Pencil,
  Pin,
  PinOff,
  Search,
  Settings,
  SquarePen,
  Sun,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import { VeltrixLogo } from './VeltrixLogo';

function getDateBucket(isoString) {
  if (!isoString) return 'Older';
  const date = new Date(isoString);
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startOfYesterday = startOfToday - 86400000;
  const startOfWeek = startOfToday - 6 * 86400000;
  const ts = date.getTime();

  if (ts >= startOfToday) return 'Today';
  if (ts >= startOfYesterday) return 'Yesterday';
  if (ts >= startOfWeek) return 'Previous 7 Days';
  return 'Older';
}

export function Sidebar({
  isOpen,
  onClose,
  isCollapsed,
  onToggleCollapse,
  activeView,
  onChangeView,
  conversations,
  activeChatId,
  projects,
  activeProjectId,
  onSelectProject,
  onCreateProject,
  onSelectChat,
  onNewChat,
  onRenameChat,
  onTogglePinChat,
  onDeleteChat,
  onOpenSearch,
  onOpenConnectApps,
  onOpenSettings,
  onExportConversations,
  persistence,
  userSession,
  onNavigate,
  onSignOut,
  theme,
  onToggleTheme,
}) {
  const [editingChatId, setEditingChatId] = useState(null);
  const [editingTitle, setEditingTitle] = useState('');
  const [moreOpen, setMoreOpen] = useState(false);
  const [creatingProject, setCreatingProject] = useState(false);
  const [newProjectName, setNewProjectName] = useState('');

  const pinnedChats = useMemo(
    () => conversations.filter((c) => c.pinned),
    [conversations]
  );

  const groupedRecent = useMemo(() => {
    const order = ['Today', 'Yesterday', 'Previous 7 Days', 'Older'];
    const map = new Map(order.map((k) => [k, []]));
    for (const chat of conversations) {
      if (chat.pinned) continue;
      const bucket = getDateBucket(chat.updatedAt);
      map.get(bucket).push(chat);
    }
    return order
      .map((label) => ({ label, items: map.get(label) }))
      .filter((group) => group.items.length > 0);
  }, [conversations]);

  function startRenaming(chat, e) {
    e?.stopPropagation();
    setEditingChatId(chat.id);
    setEditingTitle(chat.title || 'New Conversation');
  }

  async function commitRename(chatId) {
    const trimmed = editingTitle.trim();
    setEditingChatId(null);
    if (trimmed) {
      await onRenameChat?.(chatId, trimmed);
    }
  }

  function handleCreateProjectSubmit(e) {
    e.preventDefault();
    const trimmed = newProjectName.trim();
    if (!trimmed) return;
    const created = onCreateProject?.({ name: trimmed });
    setNewProjectName('');
    setCreatingProject(false);
    if (created) {
      onSelectProject?.(created.id);
      onClose();
    }
  }

  function renderChatRow(chat) {
    const isActive = activeView === 'chat' && chat.id === activeChatId;
    const isEditing = editingChatId === chat.id;

    return (
      <li key={chat.id} className="group relative">
        {isEditing ? (
          <div className="flex items-center gap-1 rounded-lg border border-[var(--veltrix-border-strong)] bg-[var(--veltrix-card)] px-2 py-1.5">
            <input
              type="text"
              autoFocus
              value={editingTitle}
              onChange={(e) => setEditingTitle(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') commitRename(chat.id);
                if (e.key === 'Escape') setEditingChatId(null);
              }}
              onBlur={() => commitRename(chat.id)}
              className="min-w-0 flex-1 bg-transparent text-xs text-[var(--veltrix-text)] focus:outline-none"
              aria-label="Rename conversation"
            />
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => commitRename(chat.id)}
              className="rounded p-1 text-[var(--veltrix-text-secondary)] hover:text-[var(--veltrix-text)] cursor-pointer"
              aria-label="Save name"
            >
              <Check className="h-3.5 w-3.5" />
            </button>
          </div>
        ) : (
          <>
            <button
              type="button"
              onClick={() => {
                onSelectChat(chat);
                onClose();
              }}
              onDoubleClick={(e) => startRenaming(chat, e)}
              className={`flex w-full items-center gap-2 rounded-lg px-2.5 py-2 pr-16 text-left transition-colors cursor-pointer ${
                isActive
                  ? 'border border-[var(--veltrix-border)] bg-[var(--veltrix-card)] text-[var(--veltrix-text)]'
                  : 'border border-transparent text-[var(--veltrix-text-secondary)] hover:bg-[var(--veltrix-card)]/70 hover:text-[var(--veltrix-text)]'
              }`}
            >
              {chat.pinned ? (
                <Pin className="h-3.5 w-3.5 shrink-0 text-[var(--veltrix-text)]" />
              ) : (
                <MessageSquare className="h-3.5 w-3.5 shrink-0" />
              )}
              <span className="truncate text-xs font-medium leading-snug">
                {chat.title || 'New Conversation'}
              </span>
            </button>

            <div className="absolute right-1 top-1/2 -translate-y-1/2 flex items-center gap-0.5 opacity-100 transition-opacity sm:opacity-0 sm:group-hover:opacity-100 focus-within:opacity-100">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onTogglePinChat?.(chat.id);
                }}
                className="rounded p-1 text-[var(--veltrix-text-secondary)] hover:bg-[var(--veltrix-border)] hover:text-[var(--veltrix-text)] cursor-pointer"
                aria-label={chat.pinned ? 'Unpin conversation' : 'Pin conversation'}
                title={chat.pinned ? 'Unpin' : 'Pin'}
              >
                {chat.pinned ? <PinOff className="h-3 w-3" /> : <Pin className="h-3 w-3" />}
              </button>
              <button
                type="button"
                onClick={(e) => startRenaming(chat, e)}
                className="rounded p-1 text-[var(--veltrix-text-secondary)] hover:bg-[var(--veltrix-border)] hover:text-[var(--veltrix-text)] cursor-pointer"
                aria-label={`Rename ${chat.title || 'conversation'}`}
                title="Rename"
              >
                <Pencil className="h-3 w-3" />
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onDeleteChat(chat.id);
                }}
                className="rounded p-1 text-[var(--veltrix-text-secondary)] hover:bg-[var(--veltrix-border)] hover:text-[var(--veltrix-text)] cursor-pointer"
                aria-label={`Delete ${chat.title || 'conversation'}`}
                title="Delete"
              >
                <Trash2 className="h-3 w-3" />
              </button>
            </div>
          </>
        )}
      </li>
    );
  }

  const navButtons = [
    {
      id: 'new-chat',
      label: 'New Chat',
      icon: SquarePen,
      active: false,
      onClick: () => {
        onNewChat();
        onClose();
      },
    },
    {
      id: 'search',
      label: 'Search chats',
      shortcut: 'Ctrl+K',
      icon: Search,
      active: false,
      onClick: () => {
        onOpenSearch?.();
        onClose();
      },
    },
    {
      id: 'images',
      label: 'Images',
      icon: ImageIcon,
      active: activeView === 'images',
      onClick: () => {
        onChangeView?.('images');
        onClose();
      },
    },
    {
      id: 'library',
      label: 'Library',
      icon: Library,
      active: activeView === 'library',
      onClick: () => {
        onChangeView?.('library');
        onClose();
      },
    },
    {
      id: 'apps',
      label: 'Connect Apps',
      icon: Blocks,
      active: false,
      onClick: () => {
        onOpenConnectApps?.();
        onClose();
      },
    },
  ];

  return (
    <>
      {isOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/70 backdrop-blur-xs lg:hidden"
          onClick={onClose}
          aria-hidden="true"
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-40 flex flex-col border-r border-[var(--veltrix-border)] bg-[var(--veltrix-bg)] transition-all duration-200 ease-out lg:static lg:translate-x-0 ${
          isOpen ? 'translate-x-0' : '-translate-x-full'
        } ${isCollapsed ? 'w-72 lg:w-[64px]' : 'w-72'}`}
      >
        {/* Top Brand + Collapse */}
        <div
          className={`flex h-14 items-center border-b border-[var(--veltrix-border)] ${
            isCollapsed ? 'justify-between px-3 lg:justify-center lg:px-2' : 'justify-between px-4'
          }`}
        >
          {!isCollapsed && (
            <button
              type="button"
              onClick={() => {
                onChangeView?.('chat');
                onNewChat?.();
                onClose();
              }}
              className="text-left cursor-pointer"
            >
              <VeltrixLogo
                variant="wordmark"
                size="sm"
                framed
                showTagline
                tagline="Intelligence Without Limits."
              />
            </button>
          )}

          {isCollapsed && (
            <button
              type="button"
              onClick={onToggleCollapse}
              className="hidden lg:inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--veltrix-border)] bg-[var(--veltrix-card)] text-[var(--veltrix-text)] hover:border-[var(--veltrix-border-strong)] cursor-pointer"
              aria-label="Expand sidebar"
              title="Expand sidebar"
            >
              <PanelLeftOpen className="h-4 w-4" />
            </button>
          )}

          <div className="flex items-center gap-1">
            {!isCollapsed && (
              <button
                type="button"
                onClick={onToggleCollapse}
                className="hidden lg:inline-flex rounded-lg p-1.5 text-[var(--veltrix-text-secondary)] hover:bg-[var(--veltrix-card)] hover:text-[var(--veltrix-text)] cursor-pointer"
                aria-label="Collapse sidebar"
                title="Collapse sidebar"
              >
                <PanelLeftClose className="h-4 w-4" />
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="rounded-md p-1.5 text-[var(--veltrix-text-secondary)] hover:bg-[var(--veltrix-card)] hover:text-[var(--veltrix-text)] lg:hidden cursor-pointer"
              aria-label="Close sidebar"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Desktop Collapsed Icon Rail */}
        {isCollapsed ? (
          <div className="hidden lg:flex flex-1 flex-col items-center justify-between py-3">
            <div className="flex flex-col items-center gap-1.5">
              {navButtons.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={item.onClick}
                    title={item.label}
                    aria-label={item.label}
                    className={`flex h-10 w-10 items-center justify-center rounded-xl border transition-colors cursor-pointer ${
                      item.active
                        ? 'border-[var(--veltrix-border-strong)] bg-[var(--veltrix-card)] text-[var(--veltrix-text)]'
                        : 'border-transparent text-[var(--veltrix-text-secondary)] hover:bg-[var(--veltrix-card)] hover:text-[var(--veltrix-text)]'
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                  </button>
                );
              })}

              <button
                type="button"
                onClick={() => {
                  onChangeView?.('projects');
                  onClose();
                }}
                title="Projects"
                aria-label="Projects"
                className={`flex h-10 w-10 items-center justify-center rounded-xl border transition-colors cursor-pointer ${
                  activeView === 'projects'
                    ? 'border-[var(--veltrix-border-strong)] bg-[var(--veltrix-card)] text-[var(--veltrix-text)]'
                    : 'border-transparent text-[var(--veltrix-text-secondary)] hover:bg-[var(--veltrix-card)] hover:text-[var(--veltrix-text)]'
                }`}
              >
                <Folder className="h-4 w-4" />
              </button>
            </div>

            <div className="flex flex-col items-center gap-1.5">
              <button
                type="button"
                onClick={onToggleTheme}
                title={`Switch to ${theme === 'dark' ? 'Light' : 'Dark'} theme`}
                aria-label="Toggle theme"
                className="flex h-10 w-10 items-center justify-center rounded-xl text-[var(--veltrix-text-secondary)] hover:bg-[var(--veltrix-card)] hover:text-[var(--veltrix-text)] cursor-pointer"
              >
                {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
              </button>
              <button
                type="button"
                onClick={onOpenSettings}
                title="Settings"
                aria-label="Settings"
                className="flex h-10 w-10 items-center justify-center rounded-xl text-[var(--veltrix-text-secondary)] hover:bg-[var(--veltrix-card)] hover:text-[var(--veltrix-text)] cursor-pointer"
              >
                <Settings className="h-4 w-4" />
              </button>
            </div>
          </div>
        ) : null}

        {/* Full Sidebar Content */}
        <div className={`flex flex-1 flex-col overflow-hidden ${isCollapsed ? 'lg:hidden' : 'flex'}`}>
          {/* ChatGPT-style Primary Navigation */}
          <div className="p-2.5 space-y-0.5 border-b border-[var(--veltrix-border)]">
            {navButtons.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={item.onClick}
                  className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-xs font-medium transition-colors cursor-pointer ${
                    item.active
                      ? 'border border-[var(--veltrix-border)] bg-[var(--veltrix-card)] text-[var(--veltrix-text)]'
                      : 'border border-transparent text-[var(--veltrix-text)] hover:bg-[var(--veltrix-card)]'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <Icon className="h-4 w-4 text-[var(--veltrix-text-secondary)]" />
                    <span>{item.label}</span>
                  </div>
                  {item.shortcut && (
                    <span className="rounded border border-[var(--veltrix-border)] bg-[var(--veltrix-card)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--veltrix-text-secondary)]">
                      {item.shortcut}
                    </span>
                  )}
                </button>
              );
            })}

            {/* More Dropdown */}
            <div>
              <button
                type="button"
                onClick={() => setMoreOpen((v) => !v)}
                className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-xs font-medium text-[var(--veltrix-text-secondary)] transition-colors hover:bg-[var(--veltrix-card)] hover:text-[var(--veltrix-text)] cursor-pointer"
              >
                <div className="flex items-center gap-2.5">
                  <MoreHorizontal className="h-4 w-4" />
                  <span>More</span>
                </div>
                {moreOpen ? (
                  <ChevronDown className="h-3.5 w-3.5" />
                ) : (
                  <ChevronRight className="h-3.5 w-3.5" />
                )}
              </button>

              {moreOpen && (
                <div className="mt-0.5 ml-3 space-y-0.5 border-l border-[var(--veltrix-border)] pl-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      onExportConversations?.();
                      onClose();
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-[11px] text-[var(--veltrix-text-secondary)] hover:bg-[var(--veltrix-card)] hover:text-[var(--veltrix-text)] cursor-pointer"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>Export History (JSON)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onChangeView?.('projects');
                      onClose();
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-[11px] text-[var(--veltrix-text-secondary)] hover:bg-[var(--veltrix-card)] hover:text-[var(--veltrix-text)] cursor-pointer"
                  >
                    <Folder className="h-3.5 w-3.5" />
                    <span>All Projects ({projects.length})</span>
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Scrollable Projects + Pinned + Recent Chats */}
          <nav className="flex-1 overflow-y-auto px-2.5 py-3 space-y-5" aria-label="Workspace navigation">
            {/* Projects Section */}
            <section>
              <div className="mb-1.5 flex items-center justify-between px-2">
                <button
                  type="button"
                  onClick={() => {
                    onChangeView?.('projects');
                    onClose();
                  }}
                  className="text-[10px] font-semibold uppercase tracking-wider text-[var(--veltrix-text-secondary)] hover:text-[var(--veltrix-text)] cursor-pointer"
                >
                  Projects
                </button>
                <button
                  type="button"
                  onClick={() => setCreatingProject((v) => !v)}
                  className="rounded p-1 text-[var(--veltrix-text-secondary)] hover:bg-[var(--veltrix-card)] hover:text-[var(--veltrix-text)] cursor-pointer"
                  title="New project"
                  aria-label="New project"
                >
                  <FolderPlus className="h-3.5 w-3.5" />
                </button>
              </div>

              {creatingProject && (
                <form onSubmit={handleCreateProjectSubmit} className="mb-2 flex items-center gap-1 px-1">
                  <input
                    type="text"
                    autoFocus
                    value={newProjectName}
                    onChange={(e) => setNewProjectName(e.target.value)}
                    placeholder="Project name…"
                    className="min-w-0 flex-1 rounded-lg border border-[var(--veltrix-border)] bg-[var(--veltrix-card)] px-2.5 py-1 text-xs text-[var(--veltrix-text)] placeholder-[var(--veltrix-text-secondary)] focus:border-[var(--veltrix-border-strong)] focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="rounded-lg bg-[var(--veltrix-btn-bg)] px-2 py-1 text-[11px] font-medium text-[var(--veltrix-btn-text)] cursor-pointer"
                  >
                    Add
                  </button>
                </form>
              )}

              {projects.length === 0 ? (
                <button
                  type="button"
                  onClick={() => setCreatingProject(true)}
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs text-[var(--veltrix-text-secondary)] hover:bg-[var(--veltrix-card)] hover:text-[var(--veltrix-text)] cursor-pointer"
                >
                  <FolderPlus className="h-3.5 w-3.5" />
                  <span>Create a project</span>
                </button>
              ) : (
                <ul className="space-y-0.5">
                  {projects.map((proj) => {
                    const isActiveProj = activeView === 'projects' && activeProjectId === proj.id;
                    const projChatsCount = conversations.filter((c) => c.projectId === proj.id).length;
                    return (
                      <li key={proj.id}>
                        <button
                          type="button"
                          onClick={() => {
                            onSelectProject?.(proj.id);
                            onClose();
                          }}
                          className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs transition-colors cursor-pointer ${
                            isActiveProj
                              ? 'border border-[var(--veltrix-border)] bg-[var(--veltrix-card)] text-[var(--veltrix-text)]'
                              : 'border border-transparent text-[var(--veltrix-text-secondary)] hover:bg-[var(--veltrix-card)]/70 hover:text-[var(--veltrix-text)]'
                          }`}
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <Folder className="h-3.5 w-3.5 shrink-0" />
                            <span className="truncate font-medium">{proj.name}</span>
                          </div>
                          <span className="text-[10px] opacity-70">{projChatsCount}</span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>

            {/* Pinned Conversations */}
            {pinnedChats.length > 0 && (
              <section>
                <div className="px-2 pb-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--veltrix-text-secondary)]">
                  Pinned
                </div>
                <ul className="space-y-0.5">{pinnedChats.map(renderChatRow)}</ul>
              </section>
            )}

            {/* Recent Chat History */}
            <section>
              {conversations.length === 0 ? (
                <div className="rounded-xl border border-dashed border-[var(--veltrix-border)] bg-[var(--veltrix-card)]/40 px-3 py-5 text-center text-xs text-[var(--veltrix-text-secondary)]">
                  No conversations yet.
                </div>
              ) : (
                <div className="space-y-4">
                  {groupedRecent.map((group) => (
                    <div key={group.label}>
                      <div className="px-2 pb-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--veltrix-text-secondary)]">
                        {group.label}
                      </div>
                      <ul className="space-y-0.5">{group.items.map(renderChatRow)}</ul>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </nav>

          {/* Footer: Storage, Theme, Settings & User Profile */}
          <div className="border-t border-[var(--veltrix-border)] p-3 space-y-2">
            <div
              className="flex items-center justify-between gap-2 rounded-md border border-[var(--veltrix-border)] bg-[var(--veltrix-card)] px-2.5 py-1.5 text-[11px] text-[var(--veltrix-text-secondary)]"
              title={persistence?.reason || ''}
            >
              <div className="flex items-center gap-2 min-w-0">
                {persistence?.mode === 'mongodb' ? (
                  <Database className="h-3.5 w-3.5 shrink-0 text-[var(--veltrix-text)]" />
                ) : (
                  <HardDrive className="h-3.5 w-3.5 shrink-0 text-[var(--veltrix-text-secondary)]" />
                )}
                <span className="truncate">
                  {persistence?.mode === 'mongodb' ? 'MongoDB Storage' : 'Local Storage'}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => {
                  onOpenSettings();
                  onClose();
                }}
                className="flex items-center justify-center gap-1.5 rounded-lg border border-[var(--veltrix-border)] bg-[var(--veltrix-bg)] px-2.5 py-1.5 text-xs font-medium text-[var(--veltrix-text-secondary)] transition-colors hover:border-[var(--veltrix-border-strong)] hover:bg-[var(--veltrix-card)] hover:text-[var(--veltrix-text)] cursor-pointer"
              >
                <Settings className="h-3.5 w-3.5" />
                <span>Settings</span>
              </button>

              <button
                type="button"
                onClick={onToggleTheme}
                className="flex items-center justify-center gap-1.5 rounded-lg border border-[var(--veltrix-border)] bg-[var(--veltrix-bg)] px-2.5 py-1.5 text-xs font-medium text-[var(--veltrix-text-secondary)] transition-colors hover:border-[var(--veltrix-border-strong)] hover:bg-[var(--veltrix-card)] hover:text-[var(--veltrix-text)] cursor-pointer"
                title={`Switch to ${theme === 'dark' ? 'Light' : 'Dark'} theme`}
              >
                {theme === 'dark' ? (
                  <>
                    <Sun className="h-3.5 w-3.5" />
                    <span>Light</span>
                  </>
                ) : (
                  <>
                    <Moon className="h-3.5 w-3.5" />
                    <span>Dark</span>
                  </>
                )}
              </button>
            </div>

            {userSession ? (
              <div className="flex items-center justify-between gap-2 rounded-lg border border-[var(--veltrix-border)] bg-[var(--veltrix-card)] px-2.5 py-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-[var(--veltrix-border)] bg-[var(--veltrix-bg)] font-heading text-xs font-semibold uppercase text-[var(--veltrix-text)]">
                    {(userSession.name || userSession.email || 'V').slice(0, 1)}
                  </span>
                  <div className="min-w-0">
                    <div className="truncate text-xs font-medium text-[var(--veltrix-text)]">
                      {userSession.name || 'VELTRIX User'}
                    </div>
                    <div className="truncate text-[11px] text-[var(--veltrix-text-secondary)]">
                      {userSession.email}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onSignOut}
                  className="rounded-md p-1.5 text-[var(--veltrix-text-secondary)] transition-colors hover:bg-[var(--veltrix-border)] hover:text-[var(--veltrix-text)] cursor-pointer"
                  title="Sign out"
                  aria-label="Sign out"
                >
                  <LogOut className="h-3.5 w-3.5" />
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onNavigate?.('/login');
                  }}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[var(--veltrix-border)] bg-[var(--veltrix-card)] px-2.5 py-1.5 text-xs font-medium text-[var(--veltrix-text)] transition-colors hover:border-[var(--veltrix-border-strong)] cursor-pointer"
                >
                  <LogIn className="h-3.5 w-3.5 text-[var(--veltrix-text-secondary)]" />
                  <span>Sign In</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onNavigate?.('/signup');
                  }}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[var(--veltrix-border)] bg-[var(--veltrix-bg)] px-2.5 py-1.5 text-xs font-medium text-[var(--veltrix-text-secondary)] transition-colors hover:border-[var(--veltrix-border-strong)] hover:bg-[var(--veltrix-card)] hover:text-[var(--veltrix-text)] cursor-pointer"
                >
                  <UserPlus className="h-3.5 w-3.5" />
                  <span>Sign Up</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </aside>
    </>
  );
}
