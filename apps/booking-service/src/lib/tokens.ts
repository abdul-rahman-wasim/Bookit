import { ObjectId } from '@bookit/contracts/api';
import jwt from 'jsonwebtoken';
import { z } from 'zod';

// Pin the algorithm on both sides. If verify accepted whatever the token's header says,
// an attacker could pick the algorithm, e.g. "none" (no signature at all).
const ALGORITHM = 'HS256';
const EXPIRES_IN = '1h';

// A JWT is signed, not encrypted: anyone holding it can read the payload. So it carries
// only an opaque user id and the user's token version. Role, email and name are read
// from the database on each request instead.
const Claims = z.object({ sub: ObjectId, ver: z.number().int().min(0) });

export type TokenSubject = { userId: string; tokenVersion: number };

export function signAccessToken({ userId, tokenVersion }: TokenSubject, secret: string): string {
  return jwt.sign({ ver: tokenVersion }, secret, {
    algorithm: ALGORITHM,
    subject: userId,
    expiresIn: EXPIRES_IN,
  });
}

// Throws if the token is forged, expired, uses another algorithm or has unexpected claims.
// Callers turn any throw into a 401.
export function verifyAccessToken(token: string, secret: string): TokenSubject {
  const claims = Claims.parse(jwt.verify(token, secret, { algorithms: [ALGORITHM] }));
  return { userId: claims.sub, tokenVersion: claims.ver };
}
