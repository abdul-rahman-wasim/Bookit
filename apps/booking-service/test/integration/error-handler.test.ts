import { describe, expect, it } from '@jest/globals';
import express from 'express';
import request from 'supertest';
import { AppError } from '../../src/lib/errors';
import { errorHandler } from '../../src/middleware/error-handler';
import { requestLogger } from '../../src/middleware/request-logger';
import { captureLogs } from '../helpers/logs';

// A tiny app with routes that fail on purpose, wired like the real one:
// request logger first, error handler last.
function appWithFailingRoutes() {
  const { logger, lines } = captureLogs();

  const app = express();
  app.use(requestLogger(logger));
  app.get('/conflict', () => {
    throw new AppError(409, 'Slot already booked');
  });
  // Express 5 forwards a rejected promise from an async handler to the error handler.
  app.get('/async-conflict', async () => {
    await Promise.resolve();
    throw new AppError(409, 'Slot already booked');
  });
  app.get('/bug', () => {
    throw new Error('connection string mongodb://admin:secret@db');
  });
  app.use(errorHandler);

  return { app, lines };
}

describe('errorHandler', () => {
  it('maps an AppError to a problem with its status and detail', async () => {
    const { app } = appWithFailingRoutes();
    const res = await request(app).get('/conflict');

    expect(res.status).toBe(409);
    expect(res.headers['content-type']).toMatch(/^application\/problem\+json/);
    expect(res.body).toEqual({
      type: 'about:blank',
      title: 'Conflict',
      status: 409,
      detail: 'Slot already booked',
    });
  });

  it('handles errors thrown from async handlers', async () => {
    const { app } = appWithFailingRoutes();
    const res = await request(app).get('/async-conflict');

    expect(res.status).toBe(409);
  });

  it('hides unknown errors from the client but logs them once with the request id', async () => {
    const { app, lines } = appWithFailingRoutes();
    const res = await request(app).get('/bug');

    expect(res.status).toBe(500);
    expect(res.body).toEqual({ type: 'about:blank', title: 'Internal Server Error', status: 500 });
    expect(JSON.stringify(res.body)).not.toContain('secret');

    expect(lines).toHaveLength(1);
    expect(lines[0]).toMatchObject({
      level: 50, // error
      msg: 'request errored',
      req: { id: res.headers['x-request-id'] },
      err: { message: 'connection string mongodb://admin:secret@db' },
    });
  });
});
