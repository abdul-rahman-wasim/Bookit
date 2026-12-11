import { afterAll, afterEach, beforeAll, describe, expect, it } from '@jest/globals';
import request from 'supertest';
import { createApp } from '../../src/app';
import { UserModel } from '../../src/modules/users/user.model';
import { testConfig } from '../helpers/config';
import { startTestDb } from '../helpers/db';
import { captureLogs } from '../helpers/logs';

let testDb: Awaited<ReturnType<typeof startTestDb>>;
let app: ReturnType<typeof createApp>;
const { logger, lines } = captureLogs();

beforeAll(async () => {
  testDb = await startTestDb();
  app = createApp({ config: testConfig(), logger, db: testDb.db });
}, 120_000);

afterEach(() => testDb.clear());
afterAll(() => testDb.stop());

const ann = { email: 'ann@mail.test', password: 'correct horse', name: 'Ann' };
const register = (body: object) => request(app).post('/api/v1/auth/register').send(body);
const login = (body: object) => request(app).post('/api/v1/auth/login').send(body);

describe('POST /api/v1/auth/register', () => {
  it('creates a customer, stores only a bcrypt hash and never returns it', async () => {
    const res = await register({ ...ann, email: ' Ann@Mail.TEST ' });

    expect(res.status).toBe(201);
    expect(res.body).toEqual({
      token: expect.any(String),
      user: {
        id: expect.any(String),
        email: 'ann@mail.test',
        name: 'Ann',
        role: 'customer',
        createdAt: expect.any(String),
      },
    });

    const stored = await UserModel.findOne({ email: 'ann@mail.test' });
    expect(stored?.passwordHash).toMatch(/^\$2[aby]\$12\$/);
    expect(stored?.passwordHash).not.toContain(ann.password);
  });

  it('rejects an attempt to register as an admin', async () => {
    const res = await register({ ...ann, role: 'admin' });

    expect(res.status).toBe(400);
    expect(await UserModel.countDocuments()).toBe(0);
  });

  it('rejects a duplicate email with a 409', async () => {
    await register(ann);
    const res = await register({ ...ann, name: 'Someone else' });

    expect(res.status).toBe(409);
  });
});

describe('POST /api/v1/auth/login', () => {
  it('returns a token for the right password', async () => {
    await register(ann);
    const res = await login({ email: ann.email, password: ann.password });

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ token: expect.any(String) });
  });

  it('gives the same 401 for a wrong password and an unknown email', async () => {
    await register(ann);
    const wrongPassword = await login({ email: ann.email, password: 'wrong password' });
    const unknownEmail = await login({ email: 'nobody@mail.test', password: 'wrong password' });

    expect(wrongPassword.status).toBe(401);
    expect(unknownEmail.status).toBe(401);
    expect(unknownEmail.body).toEqual(wrongPassword.body);
  });

  it('rejects a query operator in place of the email', async () => {
    await register(ann);
    const res = await login({ email: { $ne: 'nobody' }, password: ann.password });

    expect(res.status).toBe(400);
  });
});

describe('GET /api/v1/auth/me', () => {
  const registerAnn = async () => {
    const res = await register(ann);
    return (res.body as { token: string }).token;
  };
  const me = (token?: string) => {
    const req = request(app).get('/api/v1/auth/me');
    return token ? req.set('Authorization', `Bearer ${token}`) : req;
  };

  it('returns the current user, with the role read from the database', async () => {
    const token = await registerAnn();
    await UserModel.updateOne({ email: ann.email }, { $set: { role: 'admin' } });

    const res = await me(token);

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ email: ann.email, role: 'admin' });
  });

  it('rejects a missing or malformed token with a 401 and a Bearer challenge', async () => {
    const missing = await me();
    const malformed = await me('not-a-jwt');

    expect(missing.status).toBe(401);
    expect(missing.headers['www-authenticate']).toBe('Bearer');
    expect(malformed.status).toBe(401);
  });

  it('rejects a token after the user’s token version is bumped', async () => {
    const token = await registerAnn();
    await UserModel.updateOne({ email: ann.email }, { $inc: { tokenVersion: 1 } });

    const res = await me(token);

    expect(res.status).toBe(401);
  });

  it('logs who made the request, but not the token', async () => {
    const token = await registerAnn();
    const res = await me(token);

    const line = lines.find(
      (entry) => (entry.req as { id?: string }).id === res.headers['x-request-id'],
    );
    expect(line).toMatchObject({ userId: (res.body as { id: string }).id });
    expect(JSON.stringify(line)).not.toContain(token);
  });
});

describe('login rate limit', () => {
  it('blocks an IP after 10 failed logins', async () => {
    // Fresh app, so failures from other tests don't count.
    const freshApp = createApp({ config: testConfig(), logger, db: testDb.db });
    const attempt = () =>
      request(freshApp).post('/api/v1/auth/login').send({ email: ann.email, password: 'wrong' });

    for (let i = 0; i < 10; i++) {
      expect((await attempt()).status).toBe(401);
    }
    const blocked = await attempt();

    expect(blocked.status).toBe(429);
    expect(blocked.headers['content-type']).toMatch(/^application\/problem\+json/);
    expect(blocked.headers['retry-after']).toBeDefined();
  }, 30_000);
});
