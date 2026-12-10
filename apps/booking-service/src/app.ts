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

type AppDeps = { config: Config; logger: Logger; db: Connection };

// Builds the app without starting a server, so tests can call it directly with Supertest.
export function createApp({ config, logger, db }: AppDeps): Express {
  const app = express();

  // Middleware runs in the order it is registered, for every request.
  app.use(requestLogger(logger)); // first, so every request gets an id and is timed
  app.use(helmet()); // security headers; also removes X-Powered-By: Express
  app.use(cors({ origin: config.CORS_ORIGINS })); // only these browser origins may call the API
  app.use(express.json({ limit: '100kb' })); // parse JSON bodies, reject oversized ones

  // Liveness: the process is up and serving requests. Says nothing about the database.
  app.get('/health/live', (_req, res) => {
    res.json({ status: 'ok' });
  });

  // Readiness: can this instance serve real traffic right now? False while the database
  // connection is down, so the load balancer stops sending requests here until it recovers.
  app.get('/health/ready', (_req, res) => {
    const ready = isConnected(db);
    res.status(ready ? 200 : 503).json({ status: ready ? 'ok' : 'unavailable' });
  });

  app.use('/api/v1/auth', authRouter(config));

  // Reached only when no route matched.
  app.use((req, _res, next) => {
    next(new AppError(404, `No route for ${req.method} ${req.path}`));
  });
  app.use(errorHandler); // must be registered last

  return app;
}
