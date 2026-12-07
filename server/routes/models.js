import { Router } from 'express';
import { listProvidersPublic } from '../config/modelsRegistry.js';

const router = Router();

router.get('/', (_req, res) => {
  res.json({
    providers: listProvidersPublic(),
  });
});

export default router;
