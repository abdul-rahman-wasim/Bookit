import { describe, expect, it } from '@jest/globals';
import request from 'supertest';
import { createApp } from '../../src/app';
import { loadConfig } from '../../src/config';

const app = createApp(
  loadConfig({
    MONGO_URI: 'mongodb://localhost:27017/bookit_test',
    CORS_ORIGINS: 'http://allowed.test',
  }),
);

describe('app', () => {
  it('GET /health/live returns ok', async () => {
    const res = await request(app).get('/health/live');

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok' });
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
});
