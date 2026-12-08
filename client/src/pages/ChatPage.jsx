import { useEffect, useMemo, useRef, useState } from 'react';
import { AlertCircle } from 'lucide-react';
import { ChatArea } from '../components/ChatArea';
import { ChatComposer } from '../components/ChatComposer';
import { ConnectApps } from '../components/ConnectApps';
import { ImagesView } from '../components/ImagesView';
import { LibraryView } from '../components/LibraryView';
import { LoadingScreen } from '../components/LoadingScreen';
import { ProjectsView } from '../components/ProjectsView';
import { SearchModal } from '../components/SearchModal';
import { SettingsModal } from '../components/SettingsModal';
import { Sidebar } from '../components/Sidebar';
import { TopNav } from '../components/TopNav';
import { VoiceMode } from '../components/VoiceMode';
import { useChats } from '../hooks/useChats';
import { useModels } from '../hooks/useModels';
import { useProjects } from '../hooks/useProjects';
import { sendChatMessage, streamChatMessage } from '../services/api';
import { loadSidebarCollapsed, saveSidebarCollapsed } from '../services/storage';

function sanitizeHistoryForApi(messages) {
  return (messages || [])
    .filter((m) => m.role === 'user' || m.role === 'assistant')
    .map((m) => ({
      role: m.role,
      content: m.content || '',
      image: m.image
        ? {
            name: m.image.name,
            mimeType: m.image.mimeType,
            dataUrl: m.image.dataUrl,
          }
        : null,
      attachments: Array.isArray(m.attachments) ? m.attachments : [],
    }));
}

export function ChatPage({ userSession, onNavigate, onSignOut, theme, onToggleTheme }) {
  const {
    providers,
    selectedProvider,
    modelOverrides,
    persistence,
    loadingModels,
    backendError,
    refreshModels,
    selectProvider,
    setProviderModelOverride,
  } = useModels();

  const {
    conversations,
    activeChat,
    activeChatId,
    setActiveChatId,
    createNewChat,
    updateChat,
    renameChat,
    togglePinChat,
    appendMessagesToChat,
    replaceChatMessages,
    deleteChat,
    clearCurrentChat,
    clearAllChats,
  } = useChats({
    persistenceMode: persistence.mode,
    selectedProviderId: selectedProvider.id,
    activeModel: selectedProvider.activeModel,
  });

  const { projects, createProject, updateProject, deleteProject } = useProjects();

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(() => loadSidebarCollapsed());
  const [activeView, setActiveView] = useState('chat'); // chat | images | library | projects
  const [activeProjectId, setActiveProjectId] = useState(null);

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [connectAppsOpen, setConnectAppsOpen] = useState(false);
  const [voiceModeOpen, setVoiceModeOpen] = useState(false);

  const [isGenerating, setIsGenerating] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(null);
  const [thinkMode, setThinkMode] = useState(false);
  const [streamingMessage, setStreamingMessage] = useState(null);
  const [draftPrompt, setDraftPrompt] = useState('');

  const abortControllerRef = useRef(null);
  const streamingSnapshotRef = useRef(null);

  useEffect(() => {
    saveSidebarCollapsed(sidebarCollapsed);
  }, [sidebarCollapsed]);

  // Global Ctrl+K / Cmd+K shortcut for search
  useEffect(() => {
    function handleKeyDown(e) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((v) => !v);
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const activeChatProject = useMemo(() => {
    if (!activeChat?.projectId) return null;
    return projects.find((p) => p.id === activeChat.projectId) || null;
  }, [activeChat?.projectId, projects]);

  async function handleSelectProviderModel(providerId, modelId) {
    selectProvider(providerId, modelId);
    const target = providers.find((p) => p.id === providerId);
    const nextModel = modelId || modelOverrides[providerId] || target?.defaultModel || '';
    if (activeChatId) {
      await updateChat(
        activeChatId,
        {
          selectedProvider: providerId,
          selectedModel: nextModel,
        },
        { reorder: false }
      );
    }
  }

  async function handleSelectChat(chat) {
    setActiveView('chat');
    setActiveChatId(chat.id);
    if (chat.selectedProvider) {
      selectProvider(chat.selectedProvider, chat.selectedModel || undefined);
    }
  }

  function handleOpenChatById(chatId) {
    const target = conversations.find((c) => c.id === chatId);
    if (target) {
      handleSelectChat(target);
    } else {
      setActiveView('chat');
      setActiveChatId(chatId);
    }
  }

  async function handleNewChat(options = {}) {
    setActiveView('chat');
    await createNewChat(selectedProvider.id, selectedProvider.activeModel, options);
    setDraftPrompt('');
  }

  async function handleClearCurrentChat() {
    if (!activeChatId) return;
    await clearCurrentChat(activeChatId);
  }

  function handleStopGeneration() {
    abortControllerRef.current?.abort();
  }

  function handleExportConversations() {
    const payload = JSON.stringify(conversations, null, 2);
    const blob = new Blob([payload], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `veltrix-history-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function runStreamTurn({
    chatId,
    userMessageId,
    prompt,
    historyBeforeTurn,
    attachments,
    systemInstruction = '',
  }) {
    const controller = new AbortController();
    abortControllerRef.current = controller;

    const effectiveThinkMode = Boolean(thinkMode && selectedProvider.activeSupportsReasoning);

    const initialStreamMsg = {
      id: crypto.randomUUID(),
      role: 'assistant',
      provider: selectedProvider.id,
      providerLabel: selectedProvider.name,
      model: selectedProvider.activeModel,
      content: '',
      reasoning: '',
      createdAt: new Date().toISOString(),
    };
    streamingSnapshotRef.current = initialStreamMsg;
    setStreamingMessage(initialStreamMsg);
    setIsGenerating(true);

    try {
      let finalized = false;

      const donePayload = await streamChatMessage({
        provider: selectedProvider.id,
        model: selectedProvider.activeModel,
        prompt,
        messages: sanitizeHistoryForApi(historyBeforeTurn),
        attachments,
        thinkMode: effectiveThinkMode,
        systemInstruction,
        signal: controller.signal,
        onUploadProgress: (pct) => setUploadProgress(pct),
        onMeta: (meta) => {
          setUploadProgress(null);
          if (Array.isArray(meta?.attachments) && meta.attachments.length > 0 && userMessageId) {
            updateChat(
              chatId,
              (c) => ({
                ...c,
                messages: (c.messages || []).map((m) =>
                  m.id === userMessageId ? { ...m, attachments: meta.attachments } : m
                ),
              }),
              { reorder: false }
            );
          }
        },
        onDelta: (delta) => {
          setStreamingMessage((prev) => {
            if (!prev) return prev;
            const next = {
              ...prev,
              content: prev.content + (delta?.text || ''),
              reasoning: prev.reasoning + (delta?.reasoning || ''),
            };
            streamingSnapshotRef.current = next;
            return next;
          });
        },
        onDone: async (payload) => {
          finalized = true;
          if (payload?.message) {
            setStreamingMessage(null);
            streamingSnapshotRef.current = null;
            await appendMessagesToChat(chatId, [payload.message], {
              providerId: selectedProvider.id,
              modelId: payload.message.model || selectedProvider.activeModel,
            });
          }
        },
      });

      if (!finalized && donePayload?.message) {
        setStreamingMessage(null);
        streamingSnapshotRef.current = null;
        await appendMessagesToChat(chatId, [donePayload.message], {
          providerId: selectedProvider.id,
          modelId: donePayload.message.model || selectedProvider.activeModel,
        });
      }
    } catch (err) {
      if (err.name === 'AbortError') {
        const partial = streamingSnapshotRef.current;
        setStreamingMessage(null);
        streamingSnapshotRef.current = null;
        if (partial && (partial.content.trim() || partial.reasoning.trim())) {
          await appendMessagesToChat(
            chatId,
            [
              {
                ...partial,
                content: partial.content.trim() || '[Generation stopped]',
              },
            ],
            {
              providerId: selectedProvider.id,
              modelId: selectedProvider.activeModel,
            }
          );
        }
        return;
      }

      setStreamingMessage(null);
      streamingSnapshotRef.current = null;
      const errorMessage = {
        id: crypto.randomUUID(),
        role: 'error',
        provider: err.provider || selectedProvider.name,
        content: err.message || 'Failed to generate a response from the selected AI provider.',
        createdAt: new Date().toISOString(),
      };
      await appendMessagesToChat(chatId, [errorMessage], {
        providerId: selectedProvider.id,
        modelId: selectedProvider.activeModel,
      });
    } finally {
      abortControllerRef.current = null;
      setUploadProgress(null);
      setIsGenerating(false);
    }
  }

  async function handleSendMessage({ prompt, attachments = [] }) {
    if (isGenerating) return;

    let targetChatId = activeChatId;
    let priorMessages = activeChat?.messages || [];
    let projectInstructions = activeChatProject?.instructions || '';

    if (!targetChatId) {
      const created = await createNewChat(selectedProvider.id, selectedProvider.activeModel);
      targetChatId = created.id;
      priorMessages = [];
      projectInstructions = '';
    }

    const previewAttachments = attachments.map((att) => ({
      id: att.id,
      kind: att.kind,
      category: att.category,
      name: att.name,
      mimeType: att.mimeType,
      size: att.size,
      summary: att.summary,
      dataUrl: att.kind === 'image' ? att.dataUrl : undefined,
    }));

    const userMessage = {
      id: crypto.randomUUID(),
      role: 'user',
      content: prompt || '',
      attachments: previewAttachments,
      createdAt: new Date().toISOString(),
    };

    await appendMessagesToChat(targetChatId, [userMessage], {
      providerId: selectedProvider.id,
      modelId: selectedProvider.activeModel,
    });

    await runStreamTurn({
      chatId: targetChatId,
      userMessageId: userMessage.id,
      prompt,
      historyBeforeTurn: priorMessages,
      attachments,
      systemInstruction: projectInstructions,
    });
  }

  async function handleSendVoiceTurn(spokenPrompt) {
    let targetChatId = activeChatId;
    let priorMessages = activeChat?.messages || [];
    let projectInstructions = activeChatProject?.instructions || '';

    if (!targetChatId) {
      const created = await createNewChat(selectedProvider.id, selectedProvider.activeModel);
      targetChatId = created.id;
      priorMessages = [];
      projectInstructions = '';
    }

    const userMessage = {
      id: crypto.randomUUID(),
      role: 'user',
      content: spokenPrompt,
      attachments: [],
      createdAt: new Date().toISOString(),
    };

    await appendMessagesToChat(targetChatId, [userMessage], {
      providerId: selectedProvider.id,
      modelId: selectedProvider.activeModel,
    });

    const res = await sendChatMessage({
      provider: selectedProvider.id,
      model: selectedProvider.activeModel,
      prompt: spokenPrompt,
      messages: sanitizeHistoryForApi(priorMessages),
      systemInstruction: projectInstructions,
    });

    if (res?.message) {
      await appendMessagesToChat(targetChatId, [res.message], {
        providerId: selectedProvider.id,
        modelId: res.message.model || selectedProvider.activeModel,
      });
      return res.message.content;
    }
    return '';
  }

  async function handleRegenerateMessage(assistantMessageId) {
    if (isGenerating || !activeChatId) return;
    const msgs = activeChat?.messages || [];
    const targetIdx = msgs.findIndex((m) => m.id === assistantMessageId);
    if (targetIdx === -1) return;

    let userIdx = targetIdx - 1;
    while (userIdx >= 0 && msgs[userIdx].role !== 'user') {
      userIdx -= 1;
    }
    if (userIdx < 0) return;

    const userMsg = msgs[userIdx];
    const keptMessages = msgs.slice(0, userIdx + 1);
    const priorHistory = msgs.slice(0, userIdx);

    await replaceChatMessages(activeChatId, keptMessages, {
      providerId: selectedProvider.id,
      modelId: selectedProvider.activeModel,
    });

    const reusableAttachments = Array.isArray(userMsg.attachments)
      ? userMsg.attachments
      : userMsg.image
      ? [{ kind: 'image', ...userMsg.image }]
      : [];

    await runStreamTurn({
      chatId: activeChatId,
      userMessageId: userMsg.id,
      prompt: userMsg.content || '',
      historyBeforeTurn: priorHistory,
      attachments: reusableAttachments,
      systemInstruction: activeChatProject?.instructions || '',
    });
  }

  async function handleEditMessage(userMessageId, newContent) {
    if (isGenerating || !activeChatId) return;
    const msgs = activeChat?.messages || [];
    const userIdx = msgs.findIndex((m) => m.id === userMessageId);
    if (userIdx === -1) return;

    const originalUserMsg = msgs[userIdx];
    const updatedUserMsg = {
      ...originalUserMsg,
      content: newContent,
      updatedAt: new Date().toISOString(),
    };

    const keptMessages = [...msgs.slice(0, userIdx), updatedUserMsg];
    const priorHistory = msgs.slice(0, userIdx);

    await replaceChatMessages(activeChatId, keptMessages, {
      providerId: selectedProvider.id,
      modelId: selectedProvider.activeModel,
    });

    const reusableAttachments = Array.isArray(updatedUserMsg.attachments)
      ? updatedUserMsg.attachments
      : updatedUserMsg.image
      ? [{ kind: 'image', ...updatedUserMsg.image }]
      : [];

    await runStreamTurn({
      chatId: activeChatId,
      userMessageId: updatedUserMsg.id,
      prompt: newContent,
      historyBeforeTurn: priorHistory,
      attachments: reusableAttachments,
      systemInstruction: activeChatProject?.instructions || '',
    });
  }

  const currentMessages = activeChat?.messages || [];

  if (loadingModels) {
    return <LoadingScreen />;
  }

  return (
    <div className="flex h-dvh w-full overflow-hidden bg-[var(--veltrix-bg)] text-[var(--veltrix-text)]">
      <Sidebar
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        isCollapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((v) => !v)}
        activeView={activeView}
        onChangeView={(view) => {
          setActiveView(view);
          if (view !== 'projects') setActiveProjectId(null);
        }}
        conversations={conversations}
        activeChatId={activeChatId}
        projects={projects}
        activeProjectId={activeProjectId}
        onSelectProject={(projectId) => {
          setActiveProjectId(projectId);
          setActiveView('projects');
        }}
        onCreateProject={createProject}
        onSelectChat={handleSelectChat}
        onNewChat={() => handleNewChat()}
        onRenameChat={renameChat}
        onTogglePinChat={togglePinChat}
        onDeleteChat={deleteChat}
        onOpenSearch={() => setSearchOpen(true)}
        onOpenConnectApps={() => setConnectAppsOpen(true)}
        onOpenSettings={() => setSettingsOpen(true)}
        onExportConversations={handleExportConversations}
        persistence={persistence}
        userSession={userSession}
        onNavigate={onNavigate}
        onSignOut={onSignOut}
        theme={theme}
        onToggleTheme={onToggleTheme}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <TopNav
          onOpenSidebar={() => setSidebarOpen(true)}
          onGoHome={() => {
            setActiveView('chat');
            setActiveChatId(null);
          }}
          providers={providers}
          selectedProvider={selectedProvider}
          modelOverrides={modelOverrides}
          onSelectProviderModel={handleSelectProviderModel}
          activeChat={activeView === 'chat' ? activeChat : null}
          activeProject={activeView === 'chat' ? activeChatProject : null}
          onTogglePinActive={() => activeChat && togglePinChat(activeChat.id)}
          hasMessages={activeView === 'chat' && currentMessages.length > 0}
          onClearChat={handleClearCurrentChat}
          theme={theme}
          onToggleTheme={onToggleTheme}
        />

        {backendError && (
          <div className="flex items-center justify-between gap-3 border-b border-[var(--veltrix-border)] bg-[var(--veltrix-card)] px-4 py-2 text-xs text-[var(--veltrix-text-secondary)]">
            <div className="flex items-center gap-2">
              <AlertCircle className="h-3.5 w-3.5 shrink-0 text-[var(--veltrix-text)]" />
              <span>Backend unreachable: {backendError}</span>
            </div>
            <button
              type="button"
              onClick={refreshModels}
              className="rounded border border-[var(--veltrix-border)] px-2 py-0.5 text-[11px] text-[var(--veltrix-text)] hover:border-[var(--veltrix-border-strong)] cursor-pointer"
            >
              Retry
            </button>
          </div>
        )}

        {activeView === 'images' ? (
          <ImagesView
            conversations={conversations}
            onOpenChat={handleOpenChatById}
          />
        ) : activeView === 'library' ? (
          <LibraryView
            conversations={conversations}
            onOpenChat={handleOpenChatById}
          />
        ) : activeView === 'projects' ? (
          <ProjectsView
            projects={projects}
            activeProjectId={activeProjectId}
            conversations={conversations}
            onSelectProject={(pid) => setActiveProjectId(pid)}
            onCreateProject={createProject}
            onUpdateProject={updateProject}
            onDeleteProject={deleteProject}
            onNewChatInProject={(pid) => handleNewChat({ projectId: pid })}
            onOpenChat={handleOpenChatById}
          />
        ) : (
          <>
            <ChatArea
              messages={currentMessages}
              streamingMessage={streamingMessage}
              isGenerating={isGenerating}
              selectedProvider={selectedProvider}
              activeProject={activeChatProject}
              onSelectPrompt={(prompt) => setDraftPrompt(prompt)}
              onOpenImages={() => setActiveView('images')}
              onOpenSettings={() => setSettingsOpen(true)}
              onRegenerateMessage={handleRegenerateMessage}
              onEditMessage={handleEditMessage}
            />

            <ChatComposer
              selectedProvider={selectedProvider}
              isGenerating={isGenerating}
              uploadProgress={uploadProgress}
              thinkMode={thinkMode}
              onToggleThinkMode={() => setThinkMode((v) => !v)}
              onOpenVoiceMode={() => setVoiceModeOpen(true)}
              onOpenSettings={() => setSettingsOpen(true)}
              onSendMessage={handleSendMessage}
              onStopGeneration={handleStopGeneration}
              draftPrompt={draftPrompt}
              setDraftPrompt={setDraftPrompt}
            />
          </>
        )}
      </div>

      <SearchModal
        isOpen={searchOpen}
        onClose={() => setSearchOpen(false)}
        conversations={conversations}
        onSelectChat={handleSelectChat}
        onNewChat={() => handleNewChat()}
      />

      <ConnectApps
        isOpen={connectAppsOpen}
        onClose={() => setConnectAppsOpen(false)}
      />

      <VoiceMode
        isOpen={voiceModeOpen}
        onClose={() => setVoiceModeOpen(false)}
        selectedProvider={selectedProvider}
        onSendVoiceTurn={handleSendVoiceTurn}
      />

      <SettingsModal
        isOpen={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        providers={providers}
        modelOverrides={modelOverrides}
        onChangeModelOverride={setProviderModelOverride}
        persistence={persistence}
        onRefreshStatus={refreshModels}
        onClearAllChats={clearAllChats}
        theme={theme}
        onToggleTheme={onToggleTheme}
      />
    </div>
  );
}
