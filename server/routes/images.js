import crypto from 'crypto';
import { Router } from 'express';
import { chatRateLimiter } from '../middleware/rateLimiter.js';
import { generateImageWithProvider, listImageProviders } from '../providers/imageGen.js';

const router = Router();

router.get('/providers', (_req, res) => {
  res.json({ providers: listImageProviders() });
});

router.post('/generate', chatRateLimiter, async (req, res, next) => {
  try {
    const provider = (req.body?.provider || 'openai').trim();
    const prompt = typeof req.body?.prompt === 'string' ? req.body.prompt.trim() : '';
    const size = typeof req.body?.size === 'string' ? req.body.size.trim() : '1024x1024';

    if (!prompt) {
      return res.status(400).json({
        error: {
          code: 'MISSING_PROMPT',
          message: 'Please enter a prompt describing the image you want to generate.',
        },
      });
    }

    const result = await generateImageWithProvider({
      providerId: provider,
      prompt,
      size,
    });

    return res.json({
      image: {
        id: crypto.randomUUID(),
        prompt,
        revisedPrompt: result.revisedPrompt,
        provider: result.provider,
        providerLabel: result.providerLabel,
        model: result.model,
        dataUrl: result.dataUrl,
        size,
        createdAt: new Date().toISOString(),
      },
    });
  } catch (err) {
    return next(err);
  }
});

export default router;
