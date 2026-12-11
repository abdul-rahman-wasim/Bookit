import { AuthResponse, LoginRequest, RegisterRequest, User } from '@bookit/contracts/api';
import { Router, type Response } from 'express';
import { rateLimit } from 'express-rate-limit';
import { mongo } from 'mongoose';
import type { Config } from '../../config';
import { AppError } from '../../lib/errors';
import { DUMMY_HASH, hashPassword, verifyPassword } from '../../lib/password';
import { sendJson } from '../../lib/respond';
import { signAccessToken } from '../../lib/tokens';
import { authenticate, currentUser } from '../../middleware/authenticate';
import { toUser, UserModel, type UserDocument } from '../users/user.model';

const DUPLICATE_KEY = 11000;

// Per IP, in memory: each instance counts separately. Multi-instance needs a shared store (Redis).
const loginLimiter = () =>
  rateLimit({
    windowMs: 15 * 60_000,
    limit: 10,
    skipSuccessfulRequests: true, // only failed attempts count
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: (_req, _res, next) =>
      next(new AppError(429, 'Too many failed logins, try again later')),
  });

export function authRouter(config: Pick<Config, 'JWT_SECRET'>): Router {
  const router = Router();

  const respondWithToken = (res: Response, status: number, user: UserDocument) =>
    sendJson(res, status, AuthResponse, {
      token: signAccessToken(
        { userId: user.id, tokenVersion: user.tokenVersion },
        config.JWT_SECRET,
      ),
      user: toUser(user),
    });

  // Always a customer: the strict schema rejects "role".
  router.post('/register', async (req, res) => {
    const { email, password, name } = RegisterRequest.parse(req.body);
    const passwordHash = await hashPassword(password);

    const user = await UserModel.create({ email, passwordHash, name }).catch((error: unknown) => {
      if (error instanceof mongo.MongoServerError && error.code === DUPLICATE_KEY) {
        throw new AppError(409, 'Email is already registered');
      }
      throw error;
    });

    respondWithToken(res, 201, user);
  });

  router.post('/login', loginLimiter(), async (req, res) => {
    const { email, password } = LoginRequest.parse(req.body);
    const user = await UserModel.findOne({ email });

    // Always run bcrypt and return one generic error, so accounts can't be discovered.
    const passwordMatches = await verifyPassword(password, user?.passwordHash ?? DUMMY_HASH);
    if (!user || !passwordMatches) {
      throw new AppError(401, 'Invalid email or password');
    }

    respondWithToken(res, 200, user);
  });

  router.get('/me', authenticate(config), (req, res) => {
    sendJson(res, 200, User, toUser(currentUser(req)));
  });

  return router;
}
