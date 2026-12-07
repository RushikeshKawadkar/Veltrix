import { useEffect, useState } from 'react';
import {
  Folder,
  FolderPlus,
  MessageSquare,
  Plus,
  Save,
  Trash2,
} from 'lucide-react';

export function ProjectsView({
  projects,
  activeProjectId,
  conversations,
  onSelectProject,
  onCreateProject,
  onUpdateProject,
  onDeleteProject,
  onNewChatInProject,
  onOpenChat,
}) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [instructions, setInstructions] = useState('');

  const activeProject = projects.find((p) => p.id === activeProjectId) || null;
  const [editInstructions, setEditInstructions] = useState(activeProject?.instructions || '');
  const [savedFlag, setSavedFlag] = useState(false);

  useEffect(() => {
    setEditInstructions(activeProject?.instructions || '');
  }, [activeProject?.id, activeProject?.instructions]);

  const projectChats = activeProject
    ? conversations.filter((c) => c.projectId === activeProject.id)
    : [];

  function handleCreate(e) {
    e.preventDefault();
    if (!name.trim()) return;
    const created = onCreateProject({ name, description, instructions });
    setName('');
    setDescription('');
    setInstructions('');
    if (created) {
      onSelectProject(created.id);
      setEditInstructions(created.instructions || '');
    }
  }

  function handleSaveInstructions() {
    if (!activeProject) return;
    onUpdateProject(activeProject.id, { instructions: editInstructions.trim() });
    setSavedFlag(true);
    setTimeout(() => setSavedFlag(false), 1800);
  }

  return (
    <main className="flex-1 overflow-y-auto bg-[var(--veltrix-bg)] px-4 py-6 sm:px-8">
      <div className="mx-auto max-w-5xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-heading text-2xl font-semibold text-[var(--veltrix-text)]">
              {activeProject ? activeProject.name : 'Projects'}
            </h1>
            <p className="mt-1 text-xs text-[var(--veltrix-text-secondary)]">
              {activeProject
                ? activeProject.description || 'Dedicated workspace with persistent custom instructions.'
                : 'Organize chats and set custom AI instructions per project.'}
            </p>
          </div>

          {activeProject && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onSelectProject(null)}
                className="rounded-xl border border-[var(--veltrix-border)] bg-[var(--veltrix-card)] px-3 py-2 text-xs font-medium text-[var(--veltrix-text-secondary)] hover:text-[var(--veltrix-text)] cursor-pointer"
              >
                All Projects
              </button>
              <button
                type="button"
                onClick={() => onNewChatInProject(activeProject.id)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--veltrix-btn-bg)] px-3.5 py-2 text-xs font-medium text-[var(--veltrix-btn-text)] hover:bg-[var(--veltrix-btn-hover)] cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>New Chat in Project</span>
              </button>
            </div>
          )}
        </div>

        {activeProject ? (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            {/* Project Instructions */}
            <section className="lg:col-span-1 rounded-2xl border border-[var(--veltrix-border)] bg-[var(--veltrix-card)] p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-heading text-xs font-semibold uppercase tracking-wider text-[var(--veltrix-text-secondary)]">
                  Project Instructions
                </h2>
                <button
                  type="button"
                  onClick={() => {
                    onDeleteProject(activeProject.id);
                    onSelectProject(null);
                  }}
                  className="rounded p-1 text-[var(--veltrix-text-secondary)] hover:text-[var(--veltrix-text)] cursor-pointer"
                  title="Delete project"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
              <textarea
                rows={7}
                value={editInstructions}
                onChange={(e) => setEditInstructions(e.target.value)}
                placeholder="Add custom system instructions for every conversation in this project (e.g., coding conventions, tone, domain context)…"
                className="w-full rounded-xl border border-[var(--veltrix-border)] bg-[var(--veltrix-bg)] p-3 text-xs leading-relaxed text-[var(--veltrix-text)] placeholder-[var(--veltrix-text-secondary)] focus:border-[var(--veltrix-border-strong)] focus:outline-none"
              />
              <button
                type="button"
                onClick={handleSaveInstructions}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-[var(--veltrix-btn-bg)] px-3 py-2 text-xs font-medium text-[var(--veltrix-btn-text)] hover:bg-[var(--veltrix-btn-hover)] cursor-pointer"
              >
                <Save className="h-3.5 w-3.5" />
                <span>{savedFlag ? 'Saved Instructions' : 'Save Instructions'}</span>
              </button>
            </section>

            {/* Project Chats */}
            <section className="lg:col-span-2 space-y-3">
              <h2 className="font-heading text-xs font-semibold uppercase tracking-wider text-[var(--veltrix-text-secondary)]">
                Conversations ({projectChats.length})
              </h2>

              {projectChats.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-[var(--veltrix-border)] bg-[var(--veltrix-card)]/40 p-10 text-center space-y-3">
                  <p className="text-xs text-[var(--veltrix-text-secondary)]">
                    No conversations in this project yet.
                  </p>
                  <button
                    type="button"
                    onClick={() => onNewChatInProject(activeProject.id)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--veltrix-btn-bg)] px-4 py-2 text-xs font-medium text-[var(--veltrix-btn-text)] cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Start Project Chat</span>
                  </button>
                </div>
              ) : (
                <div className="space-y-2">
                  {projectChats.map((chat) => (
                    <button
                      key={chat.id}
                      type="button"
                      onClick={() => onOpenChat(chat.id)}
                      className="flex w-full items-center justify-between gap-3 rounded-xl border border-[var(--veltrix-border)] bg-[var(--veltrix-card)] px-4 py-3 text-left transition-colors hover:border-[var(--veltrix-border-strong)] cursor-pointer"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <MessageSquare className="h-4 w-4 shrink-0 text-[var(--veltrix-text-secondary)]" />
                        <div className="min-w-0">
                          <div className="truncate text-xs font-semibold text-[var(--veltrix-text)]">
                            {chat.title || 'New Conversation'}
                          </div>
                          <div className="mt-0.5 text-[11px] text-[var(--veltrix-text-secondary)]">
                            {chat.messages?.length || 0} messages · {chat.selectedProvider}
                          </div>
                        </div>
                      </div>
                      <span className="text-[11px] text-[var(--veltrix-text-secondary)]">Open →</span>
                    </button>
                  ))}
                </div>
              )}
            </section>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            {/* Create Project Form */}
            <form
              onSubmit={handleCreate}
              className="rounded-2xl border border-[var(--veltrix-border)] bg-[var(--veltrix-card)] p-5 space-y-3.5"
            >
              <div className="flex items-center gap-2">
                <FolderPlus className="h-4 w-4 text-[var(--veltrix-text)]" />
                <h2 className="font-heading text-sm font-semibold text-[var(--veltrix-text)]">
                  Create Project
                </h2>
              </div>

              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Project name (e.g. API Architecture)"
                className="w-full rounded-xl border border-[var(--veltrix-border)] bg-[var(--veltrix-bg)] px-3 py-2 text-xs text-[var(--veltrix-text)] placeholder-[var(--veltrix-text-secondary)] focus:border-[var(--veltrix-border-strong)] focus:outline-none"
              />
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Short description (optional)"
                className="w-full rounded-xl border border-[var(--veltrix-border)] bg-[var(--veltrix-bg)] px-3 py-2 text-xs text-[var(--veltrix-text)] placeholder-[var(--veltrix-text-secondary)] focus:border-[var(--veltrix-border-strong)] focus:outline-none"
              />
              <textarea
                rows={4}
                value={instructions}
                onChange={(e) => setInstructions(e.target.value)}
                placeholder="Custom instructions for AI responses in this project (optional)"
                className="w-full rounded-xl border border-[var(--veltrix-border)] bg-[var(--veltrix-bg)] p-3 text-xs text-[var(--veltrix-text)] placeholder-[var(--veltrix-text-secondary)] focus:border-[var(--veltrix-border-strong)] focus:outline-none"
              />

              <button
                type="submit"
                disabled={!name.trim()}
                className="w-full rounded-xl bg-[var(--veltrix-btn-bg)] px-4 py-2 text-xs font-medium text-[var(--veltrix-btn-text)] hover:bg-[var(--veltrix-btn-hover)] cursor-pointer disabled:opacity-50"
              >
                Create Project
              </button>
            </form>

            {/* Projects List */}
            <div className="lg:col-span-2 grid grid-cols-1 gap-3 sm:grid-cols-2 content-start">
              {projects.length === 0 ? (
                <div className="sm:col-span-2 rounded-2xl border border-dashed border-[var(--veltrix-border)] bg-[var(--veltrix-card)]/40 p-12 text-center">
                  <Folder className="mx-auto h-6 w-6 text-[var(--veltrix-text-secondary)]" />
                  <p className="mt-2 text-xs text-[var(--veltrix-text-secondary)]">
                    Create your first VELTRIX project to group conversations and apply custom instructions.
                  </p>
                </div>
              ) : (
                projects.map((proj) => {
                  const count = conversations.filter((c) => c.projectId === proj.id).length;
                  return (
                    <button
                      key={proj.id}
                      type="button"
                      onClick={() => {
                        onSelectProject(proj.id);
                        setEditInstructions(proj.instructions || '');
                      }}
                      className="flex flex-col justify-between rounded-2xl border border-[var(--veltrix-border)] bg-[var(--veltrix-card)] p-4 text-left transition-colors hover:border-[var(--veltrix-border-strong)] cursor-pointer"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <Folder className="h-4 w-4 shrink-0 text-[var(--veltrix-text)]" />
                            <span className="truncate font-heading text-sm font-semibold text-[var(--veltrix-text)]">
                              {proj.name}
                            </span>
                          </div>
                          <span className="text-[11px] text-[var(--veltrix-text-secondary)]">
                            {count} chats
                          </span>
                        </div>
                        {proj.description && (
                          <p className="mt-2 line-clamp-2 text-xs text-[var(--veltrix-text-secondary)]">
                            {proj.description}
                          </p>
                        )}
                      </div>
                      <div className="mt-3 text-[11px] text-[var(--veltrix-text-secondary)]">
                        {proj.instructions ? 'Custom instructions active' : 'No custom instructions'}
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
