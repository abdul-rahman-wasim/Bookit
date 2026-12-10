import { describe, expect, it } from '@jest/globals';
import express from 'express';
import type { Logger } from 'pino';
import { pino } from 'pino';
import request from 'supertest';
import { requestLogger } from '../../src/middleware/request-logger';
import { captureLogs } from '../helpers/logs';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

function appWith(logger: Logger) {
  const app = express();
  app.use(requestLogger(logger));
  app.get('/x', (_req, res) => {
    res.json({ ok: true });
  });
  return app;
}

describe('requestLogger', () => {
  it('reuses a safe incoming x-request-id and generates one otherwise', async () => {
    const app = appWith(pino({ level: 'silent' }));

    const reused = await request(app).get('/x').set('x-request-id', 'abc-123');
    const missing = await request(app).get('/x');
    const unsafe = await request(app).get('/x').set('x-request-id', '<script>alert(1)</script>');

    expect(reused.headers['x-request-id']).toBe('abc-123');
    expect(missing.headers['x-request-id']).toMatch(UUID);
    expect(unsafe.headers['x-request-id']).toMatch(UUID);
  });

  it('logs each request with its id and never logs credentials', async () => {
    const { logger, lines } = captureLogs();

    const res = await request(appWith(logger))
      .get('/x')
      .set('Authorization', 'Bearer secret-token')
      .set('Cookie', 'session=secret-cookie');

    expect(lines).toHaveLength(1);
    expect(lines[0]).toMatchObject({
      msg: 'request completed',
      req: { id: res.headers['x-request-id'], method: 'GET', url: '/x' },
    });
    expect(JSON.stringify(lines)).not.toContain('secret');
  });
});
