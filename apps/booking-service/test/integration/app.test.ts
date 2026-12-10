import { describe, expect, it } from '@jest/globals';
import mongoose from 'mongoose';
import { pino } from 'pino';
import request from 'supertest';
import { createApp } from '../../src/app';
import { loadConfig } from '../../src/config';

const app = createApp({
  config: loadConfig({
    MONGO_URI: 'mongodb://localhost:27017/bookit_test',
    CORS_ORIGINS: 'http://allowed.test',
  }),
  logger: pino({ level: 'silent' }),
  db: mongoose.createConnection(), // never opened, so it reports "disconnected"
});

describe('app', () => {
  it('GET /health/live returns ok', async () => {
    const res = await request(app).get('/health/live');

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok' });
  });

  it('GET /health/ready returns 503 while the database is disconnected', async () => {
    const res = await request(app).get('/health/ready');

    expect(res.status).toBe(503);
    expect(res.body).toEqual({ status: 'unavailable' });
  });

  it('sets security headers and hides the framework', async () => {
    const res = await request(app).get('/health/live');

    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-powered-by']).toBeUndefined();
  });

  it('allows CORS only for configured origins', async () => {
    const allowed = await request(app).get('/health/live').set('Origin', 'http://allowed.test');
    const blocked = await request(app).get('/health/live').set('Origin', 'http://evil.test');

    expect(allowed.headers['access-control-allow-origin']).toBe('http://allowed.test');
    expect(blocked.headers['access-control-allow-origin']).toBeUndefined();
  });

  it('returns a 404 problem for unknown routes', async () => {
    const res = await request(app).get('/nope');

    expect(res.status).toBe(404);
    expect(res.headers['content-type']).toMatch(/^application\/problem\+json/);
    expect(res.body).toEqual({
      type: 'about:blank',
      title: 'Not Found',
      status: 404,
      detail: 'No route for GET /nope',
    });
  });

  it('returns a 400 problem for malformed JSON', async () => {
    const res = await request(app)
      .post('/anything')
      .set('Content-Type', 'application/json')
      .send('{"broken":');

    expect(res.status).toBe(400);
    expect(res.body).toMatchObject({ title: 'Bad Request', status: 400 });
  });

  it('returns a 413 problem for bodies over the limit', async () => {
    const res = await request(app)
      .post('/anything')
      .send({ text: 'x'.repeat(200_000) });

    expect(res.status).toBe(413);
    expect(res.body).toMatchObject({ title: 'Payload Too Large', status: 413 });
  });
});
