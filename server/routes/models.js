import { Router } from 'express';
import { listProvidersPublic } from '../config/modelsRegistry.js';
import { testProviderConnection } from '../providers/index.js';

const router = Router();

router.get('/', (_req, res) => {
  res.json({
    providers: listProvidersPublic(),
  });
});

router.post('/:providerId/test', async (req, res, next) => {
  try {
    const { providerId } = req.params;
    const model = typeof req.body?.model === 'string' ? req.body.model.trim() : '';
    const result = await testProviderConnection({
      providerId,
      requestedModel: model,
    });
    res.json(result);
  } catch (err) {
    next(err);
  }
});

export default router;
