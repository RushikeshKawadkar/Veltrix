import { Router } from 'express';
import crypto from 'crypto';
import { chatRateLimiter } from '../middleware/rateLimiter.js';
import { parseChatUpload, validateBase64ImagePayload } from '../middleware/uploadValidation.js';
import { dispatchStreamToProvider, dispatchToProvider } from '../providers/index.js';
import { ProviderError } from '../providers/baseAdapter.js';

const router = Router();

function parseJsonField(rawField, fallback = []) {
  if (!rawField) return fallback;
  if (typeof rawField !== 'string') return rawField;
  try {
    return JSON.parse(rawField);
  } catch {
    return fallback;
  }
}

function sanitizePublicAttachments(attachments) {
  return attachments.map((att) => ({
    id: att.id,
    kind: att.kind,
    category: att.category,
    name: att.name,
    mimeType: att.mimeType,
    size: att.size,
    summary: att.summary,
    dataUrl: att.kind === 'image' ? att.dataUrl : undefined,
    extractedText: att.kind === 'document' ? att.extractedText : undefined,
  }));
}

function prepareChatTurn(req) {
  const provider = (req.body?.provider || '').trim();
  const model = (req.body?.model || '').trim();
  const prompt = typeof req.body?.prompt === 'string' ? req.body.prompt.trim() : '';
  const thinkMode = req.body?.thinkMode === true || req.body?.thinkMode === 'true';
  const customSystemPrompt =
    typeof req.body?.systemInstruction === 'string'
      ? req.body.systemInstruction.trim().slice(0, 4000)
      : '';
  const rawHistory = parseJsonField(req.body?.messages, []);
  const history = Array.isArray(rawHistory) ? rawHistory : [];

  if (!provider) {
    throw new ProviderError(
      400,
      'MISSING_PROVIDER',
      'VELTRIX',
      'Please select an AI provider before sending a message.'
    );
  }

  let currentAttachments = Array.isArray(req.processedAttachments)
    ? [...req.processedAttachments]
    : [];

  // Also support JSON image/attachments payload (e.g., regenerate or edit message)
  if (currentAttachments.length === 0 && Array.isArray(req.body?.attachments)) {
    for (const att of req.body.attachments) {
      if (!att) continue;
      if (att.kind === 'image' || att.dataUrl) {
        currentAttachments.push(validateBase64ImagePayload(att));
      } else if (att.kind === 'document' && att.extractedText) {
        currentAttachments.push({
          id: att.id || crypto.randomUUID(),
          kind: 'document',
          category: att.category || 'text',
          name: att.name || 'document',
          mimeType: att.mimeType || 'text/plain',
          size: att.size || Buffer.byteLength(att.extractedText, 'utf8'),
          summary: att.summary || 'Document',
          extractedText: att.extractedText,
        });
      }
    }
  }

  if (currentAttachments.length === 0 && req.body?.image) {
    const rawImage =
      typeof req.body.image === 'string' ? JSON.parse(req.body.image) : req.body.image;
    const validated = validateBase64ImagePayload(rawImage);
    if (validated) currentAttachments.push(validated);
  }

  const hasCurrentImage = currentAttachments.some((a) => a.kind === 'image');

  const sanitizedHistory = history
    .filter((m) => m && (m.role === 'user' || m.role === 'assistant'))
    .slice(-30)
    .map((m) => ({
      role: m.role,
      content: typeof m.content === 'string' ? m.content : '',
      image: m.image || null,
      attachments: Array.isArray(m.attachments) ? m.attachments : [],
    }));

  if (!prompt && currentAttachments.length === 0) {
    throw new ProviderError(
      400,
      'EMPTY_MESSAGE',
      'VELTRIX',
      'Please enter a message or attach a file or image to send.'
    );
  }

  const turnMessages = [
    ...sanitizedHistory,
    {
      role: 'user',
      content: prompt,
      attachments: currentAttachments,
    },
  ];

  return {
    provider,
    model,
    thinkMode,
    customSystemPrompt,
    turnMessages,
    hasCurrentImage,
    publicAttachments: sanitizePublicAttachments(currentAttachments),
  };
}

router.post('/', chatRateLimiter, parseChatUpload, async (req, res, next) => {
  try {
    const { provider, model, thinkMode, customSystemPrompt, turnMessages, hasCurrentImage, publicAttachments } = prepareChatTurn(req);

    const result = await dispatchToProvider({
      providerId: provider,
      requestedModel: model,
      messages: turnMessages,
      hasCurrentImage,
      thinkMode,
      customSystemPrompt,
    });

    return res.json({
      message: {
        id: crypto.randomUUID(),
        role: 'assistant',
        content: result.content,
        reasoning: result.reasoning || '',
        provider: result.provider,
        providerLabel: result.providerLabel,
        model: result.model,
        createdAt: new Date().toISOString(),
      },
      attachments: publicAttachments,
      usage: result.usage,
    });
  } catch (err) {
    return next(err);
  }
});

router.post('/stream', chatRateLimiter, parseChatUpload, async (req, res, next) => {
  const abortController = new AbortController();
  let streamStarted = false;

  const handleClose = () => {
    if (!res.writableEnded) {
      abortController.abort();
    }
  };
  req.on('close', handleClose);

  function writeSse(event, data) {
    if (res.writableEnded) return;
    res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
  }

  try {
    const { provider, model, thinkMode, customSystemPrompt, turnMessages, hasCurrentImage, publicAttachments } = prepareChatTurn(req);

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();
    streamStarted = true;

    writeSse('meta', {
      provider,
      model,
      thinkMode,
      attachments: publicAttachments,
    });

    const result = await dispatchStreamToProvider({
      providerId: provider,
      requestedModel: model,
      messages: turnMessages,
      hasCurrentImage,
      thinkMode,
      customSystemPrompt,
      signal: abortController.signal,
      onDelta: async (delta) => {
        writeSse('delta', delta);
      },
    });

    if (!abortController.signal.aborted) {
      writeSse('done', {
        message: {
          id: crypto.randomUUID(),
          role: 'assistant',
          content: result.content,
          reasoning: result.reasoning || '',
          provider: result.provider,
          providerLabel: result.providerLabel,
          model: result.model,
          createdAt: new Date().toISOString(),
        },
        attachments: publicAttachments,
        usage: result.usage,
      });
    }
    res.end();
  } catch (err) {
    if (err.name === 'AbortError') {
      if (!res.writableEnded) res.end();
      return;
    }
    if (streamStarted && !res.writableEnded) {
      writeSse('error', {
        error: {
          code: err.code || 'STREAM_ERROR',
          provider: err.provider || undefined,
          message: err.message || 'Streaming failed.',
        },
      });
      res.end();
      return;
    }
    return next(err);
  } finally {
    req.off('close', handleClose);
  }
});

export default router;
