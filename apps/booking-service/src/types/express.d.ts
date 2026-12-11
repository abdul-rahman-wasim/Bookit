import type { UserDocument } from '../modules/users/user.model';

// Declaration merging: adds req.user (set by authenticate).
declare global {
  namespace Express {
    interface Request {
      user?: UserDocument;
    }
  }
}
