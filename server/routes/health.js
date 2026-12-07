import { Router } from 'express';
import { getPersistenceStatus } from '../config/db.js';
import { listProvidersPublic } from '../config/modelsRegistry.js';

const router = Router();

router.get('/', (_req, res) => {
  const providers = listProvidersPublic();
  const configuredCount = providers.filter((p) => p.configured).length;

  res.json({
    status: 'ok',
    app: 'VELTRIX',
    tagline: 'Intelligence Without Limits.',
    timestamp: new Date().toISOString(),
    persistence: getPersistenceStatus(),
    providersSummary: {
      total: providers.length,
      configured: configuredCount,
    },
  });
});

export default router;
