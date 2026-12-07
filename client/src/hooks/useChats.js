import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  clearConversationsRemote,
  createConversationRemote,
  deleteConversationRemote,
  fetchConversationsRemote,
  updateConversationRemote,
} from '../services/api';
import {
  clearLocalConversations,
  loadLocalConversations,
  saveLocalConversations,
} from '../services/storage';

function generateTitleFromMessage(text, attachmentCount = 0) {
  const cleaned = (text || '').trim().replace(/\s+/g, ' ');
  if (cleaned) {
    return cleaned.length > 44 ? `${cleaned.slice(0, 44)}...` : cleaned;
  }
  if (attachmentCount > 0) {
    return attachmentCount === 1 ? 'File Analysis' : `${attachmentCount} Files Analysis`;
  }
  return 'New Conversation';
}

function normalizeConversation(conv) {
  return {
    id: conv._id || conv.id,
    title: conv.title || 'New Conversation',
    selectedProvider: conv.selectedProvider || 'openai',
    selectedModel: conv.selectedModel || '',
    pinned: Boolean(conv.pinned),
    projectId: conv.projectId || null,
    messages: Array.isArray(conv.messages) ? conv.messages : [],
    createdAt: conv.createdAt || new Date().toISOString(),
    updatedAt: conv.updatedAt || new Date().toISOString(),
  };
}

export function useChats({ persistenceMode, selectedProviderId, activeModel }) {
  const [conversations, setConversations] = useState([]);
  const [activeChatId, setActiveChatId] = useState(null);
  const [loadingChats, setLoadingChats] = useState(true);

  const isRemote = persistenceMode === 'mongodb';

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoadingChats(true);
      if (isRemote) {
        try {
          const data = await fetchConversationsRemote();
          if (!cancelled) {
            const list = (data?.conversations || []).map(normalizeConversation);
            setConversations(list);
            setActiveChatId((prev) => prev || list[0]?.id || null);
          }
        } catch {
          if (!cancelled) {
            const localList = loadLocalConversations().map(normalizeConversation);
            setConversations(localList);
            setActiveChatId((prev) => prev || localList[0]?.id || null);
          }
        }
      } else {
        const localList = loadLocalConversations().map(normalizeConversation);
        if (!cancelled) {
          setConversations(localList);
          setActiveChatId((prev) => prev || localList[0]?.id || null);
        }
      }
      if (!cancelled) setLoadingChats(false);
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [isRemote]);

  useEffect(() => {
    if (!isRemote && !loadingChats) {
      saveLocalConversations(conversations);
    }
  }, [conversations, isRemote, loadingChats]);

  const activeChat = useMemo(
    () => conversations.find((c) => c.id === activeChatId) || null,
    [conversations, activeChatId]
  );

  const createNewChat = useCallback(
    async (providerId = selectedProviderId, modelId = activeModel, options = {}) => {
      const now = new Date().toISOString();
      const projectId = options.projectId || null;

      if (isRemote) {
        try {
          const res = await createConversationRemote({
            title: 'New Conversation',
            selectedProvider: providerId,
            selectedModel: modelId,
            pinned: false,
            projectId,
            messages: [],
          });
          const created = normalizeConversation(res.conversation);
          setConversations((prev) => [created, ...prev]);
          setActiveChatId(created.id);
          return created;
        } catch {
          // Fall through to local draft
        }
      }

      const localDraft = {
        id: crypto.randomUUID(),
        title: 'New Conversation',
        selectedProvider: providerId,
        selectedModel: modelId,
        pinned: false,
        projectId,
        messages: [],
        createdAt: now,
        updatedAt: now,
      };
      setConversations((prev) => [localDraft, ...prev]);
      setActiveChatId(localDraft.id);
      return localDraft;
    },
    [isRemote, selectedProviderId, activeModel]
  );

  const updateChat = useCallback(
    async (chatId, updater, { reorder = true } = {}) => {
      let updatedSnapshot = null;

      setConversations((prev) => {
        const next = prev.map((c) => {
          if (c.id !== chatId) return c;
          const patched = typeof updater === 'function' ? updater(c) : { ...c, ...updater };
          updatedSnapshot = {
            ...patched,
            updatedAt: reorder ? new Date().toISOString() : c.updatedAt,
          };
          return updatedSnapshot;
        });
        return reorder
          ? [...next].sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt))
          : next;
      });

      if (isRemote && updatedSnapshot) {
        try {
          await updateConversationRemote(chatId, {
            title: updatedSnapshot.title,
            selectedProvider: updatedSnapshot.selectedProvider,
            selectedModel: updatedSnapshot.selectedModel,
            pinned: updatedSnapshot.pinned,
            projectId: updatedSnapshot.projectId,
            messages: updatedSnapshot.messages,
          });
        } catch {
          // Ignore transient remote sync failure
        }
      }
    },
    [isRemote]
  );

  const renameChat = useCallback(
    async (chatId, newTitle) => {
      const trimmed = (newTitle || '').trim();
      if (!trimmed) return;
      await updateChat(chatId, { title: trimmed }, { reorder: false });
    },
    [updateChat]
  );

  const togglePinChat = useCallback(
    async (chatId) => {
      await updateChat(chatId, (c) => ({ ...c, pinned: !c.pinned }), { reorder: false });
    },
    [updateChat]
  );

  const assignChatToProject = useCallback(
    async (chatId, projectId) => {
      await updateChat(chatId, { projectId: projectId || null }, { reorder: false });
    },
    [updateChat]
  );

  const appendMessagesToChat = useCallback(
    async (chatId, newMessages, { providerId, modelId } = {}) => {
      let updatedConv = null;

      setConversations((prev) => {
        const next = prev.map((c) => {
          if (c.id !== chatId) return c;
          const mergedMessages = [...(c.messages || []), ...newMessages];
          const firstUserMsg = mergedMessages.find((m) => m.role === 'user');
          const shouldAutoTitle = !c.title || c.title === 'New Conversation';
          const attCount =
            (firstUserMsg?.attachments?.length || 0) + (firstUserMsg?.image ? 1 : 0);
          const title =
            shouldAutoTitle && firstUserMsg
              ? generateTitleFromMessage(firstUserMsg.content, attCount)
              : c.title;

          updatedConv = {
            ...c,
            title,
            selectedProvider: providerId || c.selectedProvider,
            selectedModel: modelId || c.selectedModel,
            messages: mergedMessages,
            updatedAt: new Date().toISOString(),
          };
          return updatedConv;
        });
        return [...next].sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
      });

      if (isRemote && updatedConv) {
        try {
          await updateConversationRemote(chatId, {
            title: updatedConv.title,
            selectedProvider: updatedConv.selectedProvider,
            selectedModel: updatedConv.selectedModel,
            pinned: updatedConv.pinned,
            projectId: updatedConv.projectId,
            messages: updatedConv.messages,
          });
        } catch {
          // Ignore sync failure
        }
      }
    },
    [isRemote]
  );

  const replaceChatMessages = useCallback(
    async (chatId, messages, { providerId, modelId } = {}) => {
      await updateChat(chatId, (c) => ({
        ...c,
        selectedProvider: providerId || c.selectedProvider,
        selectedModel: modelId || c.selectedModel,
        messages,
      }));
    },
    [updateChat]
  );

  const deleteChat = useCallback(
    async (chatId) => {
      setConversations((prev) => {
        const filtered = prev.filter((c) => c.id !== chatId);
        if (activeChatId === chatId) {
          setActiveChatId(filtered[0]?.id || null);
        }
        return filtered;
      });

      if (isRemote) {
        try {
          await deleteConversationRemote(chatId);
        } catch {
          // Ignore
        }
      }
    },
    [activeChatId, isRemote]
  );

  const clearCurrentChat = useCallback(
    async (chatId) => {
      if (!chatId) return;
      await updateChat(chatId, (c) => ({
        ...c,
        title: 'New Conversation',
        messages: [],
      }));
    },
    [updateChat]
  );

  const clearAllChats = useCallback(async () => {
    setConversations([]);
    setActiveChatId(null);
    if (isRemote) {
      try {
        await clearConversationsRemote();
      } catch {
        // Ignore
      }
    } else {
      clearLocalConversations();
    }
  }, [isRemote]);

  return {
    conversations,
    activeChat,
    activeChatId,
    loadingChats,
    setActiveChatId,
    createNewChat,
    updateChat,
    renameChat,
    togglePinChat,
    assignChatToProject,
    appendMessagesToChat,
    replaceChatMessages,
    deleteChat,
    clearCurrentChat,
    clearAllChats,
  };
}
