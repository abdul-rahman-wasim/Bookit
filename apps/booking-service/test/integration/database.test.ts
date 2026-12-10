import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';
import { pino } from 'pino';
import request from 'supertest';
import { createApp } from '../../src/app';
import { loadConfig } from '../../src/config';
import { UserModel } from '../../src/modules/users/user.model';
import { startTestDb } from '../helpers/db';

let testDb: Awaited<ReturnType<typeof startTestDb>>;

// The first run downloads a MongoDB binary, which can take a while.
beforeAll(async () => {
  testDb = await startTestDb();
}, 120_000);

afterAll(async () => {
  await testDb.stop();
});

describe('with a real database', () => {
  it('GET /health/ready returns 200 while connected', async () => {
    const app = createApp({
      config: loadConfig({ MONGO_URI: 'mongodb://localhost:27017/bookit_test' }),
      logger: pino({ level: 'silent' }),
      db: testDb.db,
    });

    const res = await request(app).get('/health/ready');

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok' });
  });

  it('treats an operator in a filter value as a literal, not a query', async () => {
    await UserModel.create({ email: 'ann@mail.test', passwordHash: 'x', name: 'Ann' });

    // Without sanitizeFilter, { $ne: 'nobody' } would match Ann: the classic NoSQL login bypass.
    // With it, the object is a literal value, which can't be cast to a string email.
    await expect(UserModel.findOne({ email: { $ne: 'nobody' } })).rejects.toThrow(
      /Cast to string failed/,
    );
  });
});
