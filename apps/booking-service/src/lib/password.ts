import bcrypt from 'bcryptjs';

// Cost 12 means 2^12 rounds: about 0.4 s per hash here. Slow on purpose, so an attacker
// with a stolen database can test only a few guesses per second per CPU core.
const COST = 12;

export function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, COST);
}

// The salt and cost are stored inside the hash, so compare needs nothing else.
export function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

// A real bcrypt hash of a random string nobody knows. Login compares against it when the
// email doesn't exist, so that path takes as long as a wrong password and response times
// don't reveal which emails are registered.
export const DUMMY_HASH = '$2b$12$CHPe7VIcC5cIPO.zWobfIeuPj9qnrflfJlw1M.LLOsvFAro9OkeAy';
