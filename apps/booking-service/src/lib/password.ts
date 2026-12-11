import bcrypt from 'bcryptjs';

// Cost 12 ≈ 0.4 s per hash: slow on purpose to resist brute force.
const COST = 12;

export function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, COST);
}

// Salt and cost are stored in the hash.
export function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

// Hash of a random secret, compared when the email is unknown so timing doesn't reveal accounts.
export const DUMMY_HASH = '$2b$12$CHPe7VIcC5cIPO.zWobfIeuPj9qnrflfJlw1M.LLOsvFAro9OkeAy';
