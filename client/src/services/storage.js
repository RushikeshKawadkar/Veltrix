const CONVERSATIONS_KEY = 'veltrix_conversations_v1';
const PREFERENCES_KEY = 'veltrix_preferences_v1';
const USER_SESSION_KEY = 'veltrix_user_session_v1';
const THEME_KEY = 'veltrix_theme_v1';
const PROJECTS_KEY = 'veltrix_projects_v1';
const GENERATED_IMAGES_KEY = 'veltrix_generated_images_v1';
const SIDEBAR_COLLAPSED_KEY = 'veltrix_sidebar_collapsed_v1';

export function loadLocalConversations() {
  try {
    const raw = localStorage.getItem(CONVERSATIONS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveLocalConversations(conversations) {
  try {
    localStorage.setItem(CONVERSATIONS_KEY, JSON.stringify(conversations));
    return true;
  } catch (err) {
    if (err?.name === 'QuotaExceededError') {
      try {
        const trimmed = conversations.map((conv, idx) => {
          if (idx === 0) return conv;
          return {
            ...conv,
            messages: (conv.messages || []).map((msg) => ({
              ...msg,
              image: msg.image ? { name: msg.image.name, mimeType: msg.image.mimeType } : null,
              attachments: Array.isArray(msg.attachments)
                ? msg.attachments.map((att) => ({
                    id: att.id,
                    kind: att.kind,
                    category: att.category,
                    name: att.name,
                    mimeType: att.mimeType,
                    size: att.size,
                    summary: att.summary,
                  }))
                : [],
            })),
          };
        });
        localStorage.setItem(CONVERSATIONS_KEY, JSON.stringify(trimmed));
        return true;
      } catch {
        return false;
      }
    }
    return false;
  }
}

export function clearLocalConversations() {
  try {
    localStorage.removeItem(CONVERSATIONS_KEY);
  } catch {
    // ignore
  }
}

export function loadPreferences() {
  try {
    const raw = localStorage.getItem(PREFERENCES_KEY);
    if (!raw) {
      return {
        selectedProvider: 'openai',
        modelOverrides: {},
      };
    }
    const parsed = JSON.parse(raw);
    return {
      selectedProvider: parsed?.selectedProvider || 'openai',
      modelOverrides: parsed?.modelOverrides || {},
    };
  } catch {
    return {
      selectedProvider: 'openai',
      modelOverrides: {},
    };
  }
}

export function savePreferences(prefs) {
  try {
    localStorage.setItem(PREFERENCES_KEY, JSON.stringify(prefs));
  } catch {
    // ignore
  }
}

export function loadUserSession() {
  try {
    const raw = localStorage.getItem(USER_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && parsed.email ? parsed : null;
  } catch {
    return null;
  }
}

export function saveUserSession(user) {
  try {
    localStorage.setItem(USER_SESSION_KEY, JSON.stringify(user));
  } catch {
    // ignore
  }
}

export function clearUserSession() {
  try {
    localStorage.removeItem(USER_SESSION_KEY);
  } catch {
    // ignore
  }
}

export function loadTheme() {
  try {
    const t = localStorage.getItem(THEME_KEY);
    return t === 'light' ? 'light' : 'dark';
  } catch {
    return 'dark';
  }
}

export function saveTheme(theme) {
  try {
    localStorage.setItem(THEME_KEY, theme === 'light' ? 'light' : 'dark');
  } catch {
    // ignore
  }
}

export function loadProjects() {
  try {
    const raw = localStorage.getItem(PROJECTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveProjects(projects) {
  try {
    localStorage.setItem(PROJECTS_KEY, JSON.stringify(projects));
  } catch {
    // ignore
  }
}

export function loadGeneratedImages() {
  try {
    const raw = localStorage.getItem(GENERATED_IMAGES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveGeneratedImages(images) {
  try {
    localStorage.setItem(GENERATED_IMAGES_KEY, JSON.stringify(images.slice(0, 30)));
  } catch {
    // ignore
  }
}

export function loadSidebarCollapsed() {
  try {
    return localStorage.getItem(SIDEBAR_COLLAPSED_KEY) === 'true';
  } catch {
    return false;
  }
}

export function saveSidebarCollapsed(collapsed) {
  try {
    localStorage.setItem(SIDEBAR_COLLAPSED_KEY, String(Boolean(collapsed)));
  } catch {
    // ignore
  }
}
