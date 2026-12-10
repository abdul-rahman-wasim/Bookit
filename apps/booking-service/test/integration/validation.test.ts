import { describe, expect, it } from '@jest/globals';
import express from 'express';
import request from 'supertest';
import { z } from 'zod';
import { sendJson } from '../../src/lib/respond';
import { errorHandler } from '../../src/middleware/error-handler';

const Input = z.strictObject({ email: z.email(), age: z.number().int().min(18) });
const Output = z.object({ id: z.string() });

function appWithSchemas() {
  const app = express();
  app.use(express.json());
  app.post('/echo', (req, res) => {
    const input = Input.parse(req.body);
    res.json(input);
  });
  app.get('/broken', (_req, res) => {
    // Simulates a bug: the handler builds a body that doesn't match its contract.
    sendJson(res, 200, Output, { id: 42 } as unknown as z.input<typeof Output>);
  });
  app.use(errorHandler);
  return app;
}

describe('request and response validation', () => {
  it('rejects an invalid body with a 400 listing every invalid field', async () => {
    const res = await request(appWithSchemas())
      .post('/echo')
      .send({ email: 'nope', age: 12, role: 'admin' });

    expect(res.status).toBe(400);
    expect(res.headers['content-type']).toMatch(/^application\/problem\+json/);
    expect(res.body).toMatchObject({
      status: 400,
      detail: 'Request validation failed',
      errors: expect.arrayContaining([
        expect.objectContaining({ path: 'email' }),
        expect.objectContaining({ path: 'age' }),
        expect.objectContaining({ message: expect.stringContaining('role') }),
      ]),
    });
  });

  it('turns a response that breaks its contract into a 500, not a 400', async () => {
    const res = await request(appWithSchemas()).get('/broken');

    expect(res.status).toBe(500);
    expect(res.body).toEqual({ type: 'about:blank', title: 'Internal Server Error', status: 500 });
  });
});
