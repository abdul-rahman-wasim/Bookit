import { afterAll, afterEach, beforeAll, describe, expect, it } from '@jest/globals';
import { pino } from 'pino';
import request from 'supertest';
import { createApp } from '../../src/app';
import { ServiceModel } from '../../src/modules/services/service.model';
import { UserModel } from '../../src/modules/users/user.model';
import { createUserWithToken } from '../helpers/auth';
import { testConfig } from '../helpers/config';
import { startTestDb } from '../helpers/db';

let testDb: Awaited<ReturnType<typeof startTestDb>>;
let app: ReturnType<typeof createApp>;

beforeAll(async () => {
  testDb = await startTestDb();
  app = createApp({ config: testConfig(), logger: pino({ level: 'silent' }), db: testDb.db });
}, 120_000);

afterEach(() => testDb.clear());
afterAll(() => testDb.stop());

const haircut = { name: 'Haircut', durationMinutes: 30, priceCents: 2500 };
const create = (token: string, body: object = haircut) =>
  request(app).post('/api/v1/services').set('Authorization', `Bearer ${token}`).send(body);
const update = (token: string, id: string, body: object) =>
  request(app).patch(`/api/v1/services/${id}`).set('Authorization', `Bearer ${token}`).send(body);

describe('POST /api/v1/services', () => {
  it('lets an admin create a service, with defaults applied', async () => {
    const { token } = await createUserWithToken('admin');
    const res = await create(token);

    expect(res.status).toBe(201);
    expect(res.body).toEqual({ id: expect.any(String), ...haircut, description: '', active: true });
  });

  it('rejects anonymous users with 401 and customers with 403', async () => {
    const { token } = await createUserWithToken('customer');

    expect((await request(app).post('/api/v1/services').send(haircut)).status).toBe(401);
    expect((await create(token)).status).toBe(403);
    expect(await ServiceModel.countDocuments()).toBe(0);
  });

  it('rejects an admin demoted in the database, even with an old token', async () => {
    const { user, token } = await createUserWithToken('admin');
    await UserModel.updateOne({ _id: user._id }, { $set: { role: 'customer' } });

    expect((await create(token)).status).toBe(403);
  });
});

describe('PATCH /api/v1/services/:id', () => {
  it('changes only the fields sent', async () => {
    const { token } = await createUserWithToken('admin');
    const created = await create(token, { ...haircut, description: 'Wash and cut' });
    const id = (created.body as { id: string }).id;

    const res = await update(token, id, { priceCents: 3000 });

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ priceCents: 3000, description: 'Wash and cut' });
  });

  it('rejects an empty body with 400 and an unknown id with 404', async () => {
    const { token } = await createUserWithToken('admin');
    const created = await create(token);
    const id = (created.body as { id: string }).id;

    expect((await update(token, id, {})).status).toBe(400);
    expect((await update(token, '64b7f0c2a1b2c3d4e5f60718', { active: false })).status).toBe(404);
  });
});

describe('GET /api/v1/services', () => {
  const service = (name: string, active = true) => ({ ...haircut, name, active });

  it('lists active services by name, without a token', async () => {
    await ServiceModel.create([service('Shave'), service('Beard trim'), service('Perm', false)]);

    const res = await request(app).get('/api/v1/services');

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ page: 1, limit: 20, total: 2 });
    expect((res.body as { data: { name: string }[] }).data.map((s) => s.name)).toEqual([
      'Beard trim',
      'Shave',
    ]);
  });

  it('returns the requested page', async () => {
    await ServiceModel.create([service('A'), service('B'), service('C')]);

    const res = await request(app).get('/api/v1/services?page=2&limit=2');

    expect(res.body).toMatchObject({ page: 2, limit: 2, total: 3, data: [{ name: 'C' }] });
  });

  it('rejects a limit above 100', async () => {
    const res = await request(app).get('/api/v1/services?limit=101');

    expect(res.status).toBe(400);
  });
});
