import type { Role } from '@bookit/contracts/api';
import { signAccessToken } from '../../src/lib/tokens';
import { UserModel } from '../../src/modules/users/user.model';
import { TEST_ENV } from './config';

// Inserts a user directly (no bcrypt, fast) and returns a valid token for them.
export async function createUserWithToken(role: Role, email = `${role}@mail.test`) {
  const user = await UserModel.create({ email, passwordHash: 'unused', name: role, role });
  const token = signAccessToken({ userId: user.id, tokenVersion: 0 }, TEST_ENV.JWT_SECRET);
  return { user, token };
}
