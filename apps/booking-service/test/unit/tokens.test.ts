import { describe, expect, it } from '@jest/globals';
import jwt from 'jsonwebtoken';
import { signAccessToken, verifyAccessToken } from '../../src/lib/tokens';

const secret = 'test-secret-that-is-at-least-32-chars';
const subject = { userId: '64b7f0c2a1b2c3d4e5f60718', tokenVersion: 0 };

const base64url = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url');

describe('access tokens', () => {
  it('round-trips the user id and token version, and nothing else', () => {
    const token = signAccessToken(subject, secret);

    expect(verifyAccessToken(token, secret)).toEqual(subject);
    // The payload is readable by anyone, so it must hold no personal data.
    expect(Object.keys(jwt.decode(token) as object).sort()).toEqual(['exp', 'iat', 'sub', 'ver']);
  });

  it('rejects a token signed with a different secret', () => {
    const token = signAccessToken(subject, 'another-secret-that-is-32-chars-long');
    expect(() => verifyAccessToken(token, secret)).toThrow();
  });

  it('rejects an unsigned "alg: none" token', () => {
    const payload = { sub: subject.userId, ver: 0 };
    const token = `${base64url({ alg: 'none', typ: 'JWT' })}.${base64url(payload)}.`;
    expect(() => verifyAccessToken(token, secret)).toThrow();
  });

  it('rejects an expired token', () => {
    const expired = jwt.sign({ ver: 0, exp: Math.floor(Date.now() / 1000) - 60 }, secret, {
      algorithm: 'HS256',
      subject: subject.userId,
    });
    expect(() => verifyAccessToken(expired, secret)).toThrow(/expired/);
  });
});
