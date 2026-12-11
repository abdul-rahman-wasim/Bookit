import cors from 'cors';
import express, { type Express } from 'express';
import helmet from 'helmet';
import type { Connection } from 'mongoose';
import type { Logger } from 'pino';
import type { Config } from './config';
import { isConnected } from './db';
import { AppError } from './lib/errors';
import { errorHandler } from './middleware/error-handler';
import { requestLogger } from './middleware/request-logger';
import { authRouter } from './modules/auth/auth.routes';
import { servicesRouter } from './modules/services/service.routes';

type AppDeps = { config: Config; logger: Logger; db: Connection };

// No listen() here, so Supertest can call the app directly.
export function createApp({ config, logger, db }: AppDeps): Express {
  const app = express();

  // Middleware runs in registration order.
  app.use(requestLogger(logger)); // first: request id and timing
  app.use(helmet()); // security headers
  app.use(cors({ origin: config.CORS_ORIGINS })); // browser origin allow-list
  app.use(express.json({ limit: '100kb' })); // rejects bodies over 100 KB

  // Liveness: the process is up. Ignores the database.
  app.get('/health/live', (_req, res) => {
    res.json({ status: 'ok' });
  });

  // Readiness: 503 while the DB is down, so traffic skips this instance.
  app.get('/health/ready', (_req, res) => {
    const ready = isConnected(db);
    res.status(ready ? 200 : 503).json({ status: ready ? 'ok' : 'unavailable' });
  });

  app.use('/api/v1/auth', authRouter(config));
  app.use('/api/v1/services', servicesRouter(config));

  // No route matched.
  app.use((req, _res, next) => {
    next(new AppError(404, `No route for ${req.method} ${req.path}`));
  });
  app.use(errorHandler); // must be registered last

  return app;
}
