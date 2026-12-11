import type { Request, RequestHandler, Response } from 'express';
import type { Config } from '../config';
import { AppError } from '../lib/errors';
import { verifyAccessToken } from '../lib/tokens';
import { UserModel, type UserDocument } from '../modules/users/user.model';

function unauthorized(res: Response, detail: string): AppError {
  // RFC 6750 challenge.
  res.setHeader('WWW-Authenticate', 'Bearer');
  return new AppError(401, detail);
}

// Loads the user per request: revoked tokens fail at once and the role comes from the DB.
export function authenticate(config: Pick<Config, 'JWT_SECRET'>): RequestHandler {
  return async (req, res, next) => {
    const [scheme, token] = req.headers.authorization?.split(' ') ?? [];
    if (scheme !== 'Bearer' || !token) {
      throw unauthorized(res, 'Missing bearer token');
    }

    let subject;
    try {
      subject = verifyAccessToken(token, config.JWT_SECRET);
    } catch {
      throw unauthorized(res, 'Invalid or expired token');
    }

    const user = await UserModel.findById(subject.userId);
    if (!user || user.tokenVersion !== subject.tokenVersion) {
      throw unauthorized(res, 'Invalid or expired token');
    }

    req.user = user;
    next();
  };
}

// No user means the route lacks authenticate(): a bug, so 500.
export function currentUser(req: Request): UserDocument {
  if (!req.user) throw new Error('currentUser() called on a route without authenticate()');
  return req.user;
}
