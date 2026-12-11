import type { Response } from 'express';
import { z } from 'zod';

// Checks the body against its contract and strips unlisted fields (e.g. passwordHash).
export function sendJson<T extends z.ZodType>(
  res: Response,
  status: number,
  schema: T,
  body: z.input<T>,
): void {
  const result = schema.safeParse(body);
  if (!result.success) {
    // A contract mismatch is our bug: 500, not 400.
    throw new Error(`Response does not match its contract:\n${z.prettifyError(result.error)}`);
  }
  res.status(status).json(result.data);
}
