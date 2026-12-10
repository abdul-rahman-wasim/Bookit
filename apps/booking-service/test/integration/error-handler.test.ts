import { describe, expect, it, jest } from '@jest/globals';
import express from 'express';
import { pino } from 'pino';
import request from 'supertest';
import { AppError } from '../../src/lib/errors';
import { errorHandler } from '../../src/middleware/error-handler';

// A tiny app with routes that fail on purpose, wired to the real error handler.
function appWithFailingRoutes() {
  const logger = pino({ level: 'silent' });
  const logError = jest.spyOn(logger, 'error');

  const app = express();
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
  app.use(errorHandler(logger));

  return { app, logError };
}

describe('errorHandler', () => {
  it('maps an AppError to a problem with its status and detail', async () => {
    const { app, logError } = appWithFailingRoutes();
    const res = await request(app).get('/conflict');

    expect(res.status).toBe(409);
    expect(res.headers['content-type']).toMatch(/^application\/problem\+json/);
    expect(res.body).toEqual({
      type: 'about:blank',
      title: 'Conflict',
      status: 409,
      detail: 'Slot already booked',
    });
    expect(logError).not.toHaveBeenCalled(); // client errors are expected, not logged as errors
  });

  it('handles errors thrown from async handlers', async () => {
    const { app } = appWithFailingRoutes();
    const res = await request(app).get('/async-conflict');

    expect(res.status).toBe(409);
  });

  it('hides unknown errors behind a generic 500 and logs them', async () => {
    const { app, logError } = appWithFailingRoutes();
    const res = await request(app).get('/bug');

    expect(res.status).toBe(500);
    expect(res.body).toEqual({ type: 'about:blank', title: 'Internal Server Error', status: 500 });
    expect(JSON.stringify(res.body)).not.toContain('secret');
    expect(logError).toHaveBeenCalledTimes(1);
  });
});
