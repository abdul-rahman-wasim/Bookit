import cors from 'cors';
import express, { type Express } from 'express';
import helmet from 'helmet';
import type { Config } from './config';

// Builds the app without starting a server, so tests can call it directly with Supertest.
export function createApp(config: Config): Express {
  const app = express();

  // Middleware runs in the order it is registered, for every request.
  app.use(helmet()); // security headers; also removes X-Powered-By: Express
  app.use(cors({ origin: config.CORS_ORIGINS })); // only these browser origins may call the API
  app.use(express.json({ limit: '100kb' })); // parse JSON bodies, reject oversized ones

  // Liveness: the process is up and serving requests. Says nothing about the database.
  app.get('/health/live', (_req, res) => {
    res.json({ status: 'ok' });
  });

  return app;
}
