import { z } from 'zod';
import { IsoDateTime, ObjectId } from './common';

export const Role = z.enum(['customer', 'admin']);
export type Role = z.infer<typeof Role>;

// Trim and lowercase first, so "Ann@Mail.com " and "ann@mail.com" are one account.
const Email = z.string().trim().toLowerCase().pipe(z.email().max(254));

// bcrypt ignores everything after 72 bytes, so longer passwords would be silently cut.
// Count bytes, not characters: "é" is one character but two bytes.
const NewPassword = z
  .string()
  .min(8)
  .refine((value) => new TextEncoder().encode(value).length <= 72, 'Must be at most 72 bytes');

// Strict objects reject unknown keys. A client sending {"role": "admin"} gets a 400,
// so nobody can register themselves as an admin.
export const RegisterRequest = z.strictObject({
  email: Email,
  password: NewPassword,
  name: z.string().trim().min(1).max(100),
});
export type RegisterRequest = z.infer<typeof RegisterRequest>;

// Login doesn't re-check the password policy: the policy may change after users signed up.
export const LoginRequest = z.strictObject({
  email: Email,
  password: z.string().min(1).max(1024),
});
export type LoginRequest = z.infer<typeof LoginRequest>;

// The public view of a user. Response schemas use z.object, which drops unknown keys
// when parsed, so a field like passwordHash can't reach the client.
export const User = z.object({
  id: ObjectId,
  email: z.email(),
  name: z.string(),
  role: Role,
  createdAt: IsoDateTime,
});
export type User = z.infer<typeof User>;

export const AuthResponse = z.object({
  token: z.string(),
  user: User,
});
export type AuthResponse = z.infer<typeof AuthResponse>;
