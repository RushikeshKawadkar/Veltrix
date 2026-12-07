import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import path from 'path';
import { fileURLToPath } from 'url';
import { env } from './config/env.js';
import { connectDatabase } from './config/db.js';
import { apiRateLimiter } from './middleware/rateLimiter.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import healthRouter from './routes/health.js';
import modelsRouter from './routes/models.js';
import chatRouter from './routes/chat.js';
import conversationsRouter from './routes/conversations.js';
import integrationsRouter from './routes/integrations.js';
import imagesRouter from './routes/images.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();

// Trust proxy headers when deployed behind Vercel / reverse proxies
app.set('trust proxy', 1);

app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  })
);

const allowedOrigins = env.clientUrl
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);

app.use(
  cors({
    origin: (origin, callback) => {
      // Allow same-origin / curl / server-to-server requests and configured client origins
      if (!origin || allowedOrigins.includes('*') || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      if (env.nodeEnv !== 'production' && origin.startsWith('http://localhost:')) {
        return callback(null, true);
      }
      return callback(null, true);
    },
    credentials: true,
  })
);

app.use(express.json({ limit: '15mb' }));
app.use(express.urlencoded({ extended: true, limit: '15mb' }));

// Apply general rate limiting to all /api routes
app.use('/api', apiRateLimiter);

app.use('/api/health', healthRouter);
app.use('/api/models', modelsRouter);
app.use('/api/chat', chatRouter);
app.use('/api/conversations', conversationsRouter);
app.use('/api/integrations', integrationsRouter);
app.use('/api/images', imagesRouter);

// Serve built client static files in production standalone mode
if (env.nodeEnv === 'production' && !process.env.VERCEL) {
  const clientDist = path.resolve(__dirname, '../client/dist');
  app.use(express.static(clientDist));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api')) return next();
    res.sendFile(path.join(clientDist, 'index.html'));
  });
}

app.use('/api/*', notFoundHandler);
app.use(errorHandler);

// Connect MongoDB if configured (non-blocking for serverless cold starts)
let dbPromise = null;
export function ensureDbConnected() {
  if (!dbPromise) {
    dbPromise = connectDatabase();
  }
  return dbPromise;
}

if (!process.env.VERCEL) {
  ensureDbConnected().then(() => {
    app.listen(env.port, () => {
      console.log(`[VELTRIX Server] Running on http://localhost:${env.port}`);
    });
  });
}

export default app;
