const API_BASE = import.meta.env.VITE_API_URL
  ? `${import.meta.env.VITE_API_URL.replace(/\/+$/, '')}/api`
  : '/api';

async function handleResponse(response) {
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    const error = new Error(
      data?.error?.message || `Request failed with status ${response.status}`
    );
    error.code = data?.error?.code || 'REQUEST_FAILED';
    error.provider = data?.error?.provider;
    error.status = response.status;
    throw error;
  }
  return data;
}

export async function fetchHealth() {
  const res = await fetch(`${API_BASE}/health`);
  return handleResponse(res);
}

export async function fetchModels() {
  const res = await fetch(`${API_BASE}/models`);
  return handleResponse(res);
}

export async function testProviderConnectionRemote({ providerId, model }) {
  const res = await fetch(`${API_BASE}/models/${encodeURIComponent(providerId)}/test`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ model: model || '' }),
  });
  return handleResponse(res);
}

export async function fetchImageProviders() {
  const res = await fetch(`${API_BASE}/images/providers`);
  return handleResponse(res);
}

export async function generateImageRemote({ provider, prompt, size = '1024x1024' }) {
  const res = await fetch(`${API_BASE}/images/generate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ provider, prompt, size }),
  });
  return handleResponse(res);
}

export async function fetchIntegrations() {
  const res = await fetch(`${API_BASE}/integrations`, { credentials: 'include' });
  return handleResponse(res);
}

export async function startIntegrationOAuth(integrationId) {
  const res = await fetch(
    `${API_BASE}/integrations/${encodeURIComponent(integrationId)}/auth`,
    { credentials: 'include' }
  );
  return handleResponse(res);
}

export async function disconnectIntegration(integrationId) {
  const res = await fetch(
    `${API_BASE}/integrations/${encodeURIComponent(integrationId)}/disconnect`,
    { method: 'POST', credentials: 'include' }
  );
  return handleResponse(res);
}

function buildFormData({ provider, model, prompt, messages, attachments, thinkMode, systemInstruction }) {
  const formData = new FormData();
  formData.append('provider', provider);
  if (model) formData.append('model', model);
  formData.append('prompt', prompt || '');
  formData.append('thinkMode', String(Boolean(thinkMode)));
  if (systemInstruction) formData.append('systemInstruction', systemInstruction);
  formData.append('messages', JSON.stringify(messages || []));
  for (const att of attachments) {
    if (att?.file instanceof File) {
      formData.append('files', att.file);
    }
  }
  return formData;
}

function createSseLineProcessor({ onMeta, onDelta, onDone, setFinalData }) {
  let buffer = '';
  let currentEvent = 'message';

  return function processChunk(chunkText) {
    if (!chunkText) return;
    buffer += chunkText;
    const lines = buffer.split(/\r?\n/);
    buffer = lines.pop() || '';

    for (const rawLine of lines) {
      const line = rawLine.trimEnd();
      if (!line) {
        currentEvent = 'message';
        continue;
      }
      if (line.startsWith('event:')) {
        currentEvent = line.slice(6).trim();
        continue;
      }
      if (line.startsWith('data:')) {
        const jsonText = line.slice(5).trim();
        if (!jsonText) continue;
        let parsed = null;
        try {
          parsed = JSON.parse(jsonText);
        } catch {
          continue;
        }

        if (currentEvent === 'meta') {
          onMeta?.(parsed);
        } else if (currentEvent === 'delta') {
          onDelta?.(parsed);
        } else if (currentEvent === 'done') {
          setFinalData?.(parsed);
          onDone?.(parsed);
        } else if (currentEvent === 'error') {
          const err = new Error(parsed?.error?.message || 'Streaming failed.');
          err.code = parsed?.error?.code || 'STREAM_ERROR';
          err.provider = parsed?.error?.provider;
          throw err;
        }
      }
    }
  };
}

function streamMultipartWithProgress({
  url,
  formData,
  signal,
  onUploadProgress,
  onMeta,
  onDelta,
  onDone,
}) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', url, true);

    let lastIndex = 0;
    let finalData = null;
    let settled = false;

    const processChunk = createSseLineProcessor({
      onMeta,
      onDelta,
      onDone,
      setFinalData: (d) => {
        finalData = d;
      },
    });

    const onAbort = () => {
      if (!settled) {
        settled = true;
        xhr.abort();
        const abortErr = new Error('Generation stopped by user.');
        abortErr.name = 'AbortError';
        reject(abortErr);
      }
    };

    if (signal) {
      if (signal.aborted) {
        onAbort();
        return;
      }
      signal.addEventListener('abort', onAbort, { once: true });
    }

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && event.total > 0) {
        const pct = Math.round((event.loaded / event.total) * 100);
        onUploadProgress?.(pct);
      }
    };

    xhr.upload.onload = () => {
      onUploadProgress?.(100);
    };

    xhr.onprogress = () => {
      if (xhr.status >= 400) return;
      const newText = xhr.responseText.slice(lastIndex);
      lastIndex = xhr.responseText.length;
      try {
        processChunk(newText);
      } catch (err) {
        if (!settled) {
          settled = true;
          xhr.abort();
          reject(err);
        }
      }
    };

    xhr.onload = () => {
      onUploadProgress?.(null);
      if (signal) signal.removeEventListener('abort', onAbort);
      if (settled) return;

      if (xhr.status >= 400) {
        let parsed = null;
        try {
          parsed = JSON.parse(xhr.responseText);
        } catch {
          parsed = null;
        }
        const error = new Error(
          parsed?.error?.message || `Request failed with status ${xhr.status}`
        );
        error.code = parsed?.error?.code || 'REQUEST_FAILED';
        error.provider = parsed?.error?.provider;
        error.status = xhr.status;
        settled = true;
        reject(error);
        return;
      }

      const remaining = xhr.responseText.slice(lastIndex);
      try {
        processChunk(remaining);
      } catch (err) {
        settled = true;
        reject(err);
        return;
      }
      settled = true;
      resolve(finalData);
    };

    xhr.onerror = () => {
      onUploadProgress?.(null);
      if (signal) signal.removeEventListener('abort', onAbort);
      if (!settled) {
        settled = true;
        reject(new Error('Network error while uploading files.'));
      }
    };

    xhr.send(formData);
  });
}

export async function sendChatMessage({
  provider,
  model,
  prompt,
  messages,
  attachments,
  thinkMode = false,
  systemInstruction = '',
  signal,
}) {
  const rawFiles = (attachments || []).filter((a) => a?.file instanceof File);
  const init =
    rawFiles.length > 0
      ? {
          method: 'POST',
          body: buildFormData({
            provider,
            model,
            prompt,
            messages,
            attachments: rawFiles,
            thinkMode,
            systemInstruction,
          }),
          signal,
        }
      : {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            provider,
            model,
            prompt: prompt || '',
            thinkMode: Boolean(thinkMode),
            systemInstruction: systemInstruction || undefined,
            messages: messages || [],
            attachments: attachments || [],
          }),
          signal,
        };

  const res = await fetch(`${API_BASE}/chat`, init);
  return handleResponse(res);
}

export async function streamChatMessage({
  provider,
  model,
  prompt,
  messages,
  attachments,
  thinkMode = false,
  systemInstruction = '',
  signal,
  onUploadProgress,
  onMeta,
  onDelta,
  onDone,
}) {
  const rawFiles = (attachments || []).filter((a) => a?.file instanceof File);

  if (rawFiles.length > 0) {
    onUploadProgress?.(0);
    return streamMultipartWithProgress({
      url: `${API_BASE}/chat/stream`,
      formData: buildFormData({
        provider,
        model,
        prompt,
        messages,
        attachments: rawFiles,
        thinkMode,
        systemInstruction,
      }),
      signal,
      onUploadProgress,
      onMeta,
      onDelta,
      onDone,
    });
  }

  const res = await fetch(`${API_BASE}/chat/stream`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      provider,
      model,
      prompt: prompt || '',
      thinkMode: Boolean(thinkMode),
      systemInstruction: systemInstruction || undefined,
      messages: messages || [],
      attachments: attachments || [],
    }),
    signal,
  });

  if (!res.ok) {
    await handleResponse(res);
  }

  if (!res.body) {
    throw new Error('Streaming response body unavailable.');
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let finalData = null;

  const processChunk = createSseLineProcessor({
    onMeta,
    onDelta,
    onDone,
    setFinalData: (d) => {
      finalData = d;
    },
  });

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    processChunk(decoder.decode(value, { stream: true }));
  }

  return finalData;
}

export async function fetchConversationsRemote() {
  const res = await fetch(`${API_BASE}/conversations`);
  return handleResponse(res);
}

export async function createConversationRemote(payload) {
  const res = await fetch(`${API_BASE}/conversations`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return handleResponse(res);
}

export async function updateConversationRemote(id, payload) {
  const res = await fetch(`${API_BASE}/conversations/${encodeURIComponent(id)}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return handleResponse(res);
}

export async function deleteConversationRemote(id) {
  const res = await fetch(`${API_BASE}/conversations/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
  return handleResponse(res);
}

export async function clearConversationsRemote() {
  const res = await fetch(`${API_BASE}/conversations`, {
    method: 'DELETE',
  });
  return handleResponse(res);
}
