import type { Response } from 'express';
import { z } from 'zod';

// Send a JSON body only after checking it against its contract schema. Parsing also drops
// keys the schema doesn't list, so internal fields (e.g. passwordHash) never leave the server.
export function sendJson<T extends z.ZodType>(
  res: Response,
  status: number,
  schema: T,
  body: z.input<T>,
): void {
  const result = schema.safeParse(body);
  if (!result.success) {
    // A response that breaks its contract is our bug, not the client's: surface it as a 500.
    throw new Error(`Response does not match its contract:\n${z.prettifyError(result.error)}`);
  }
  res.status(status).json(result.data);
}
