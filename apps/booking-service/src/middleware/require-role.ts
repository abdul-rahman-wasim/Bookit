import type { Role } from '@bookit/contracts/api';
import type { RequestHandler } from 'express';
import { AppError } from '../lib/errors';
import { currentUser } from './authenticate';

// Use after authenticate(): the role comes from the database user it loaded.
export function requireRole(...roles: Role[]): RequestHandler {
  return (req, _res, next) => {
    if (!roles.includes(currentUser(req).role)) {
      throw new AppError(403, 'Insufficient permissions');
    }
    next();
  };
}
