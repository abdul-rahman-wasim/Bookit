import { ObjectId } from '@bookit/contracts/api';
import jwt from 'jsonwebtoken';
import { z } from 'zod';

// Pinned so a token can't choose its own algorithm (e.g. "none").
const ALGORITHM = 'HS256';
const EXPIRES_IN = '1h';

// JWTs are readable by anyone: carry only an opaque id and the token version.
const Claims = z.object({ sub: ObjectId, ver: z.number().int().min(0) });

export type TokenSubject = { userId: string; tokenVersion: number };

export function signAccessToken({ userId, tokenVersion }: TokenSubject, secret: string): string {
  return jwt.sign({ ver: tokenVersion }, secret, {
    algorithm: ALGORITHM,
    subject: userId,
    expiresIn: EXPIRES_IN,
  });
}

// Throws on any invalid token; callers map that to 401.
export function verifyAccessToken(token: string, secret: string): TokenSubject {
  const claims = Claims.parse(jwt.verify(token, secret, { algorithms: [ALGORITHM] }));
  return { userId: claims.sub, tokenVersion: claims.ver };
}
