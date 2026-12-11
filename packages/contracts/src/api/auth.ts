import { z } from 'zod';
import { IsoDateTime, ObjectId } from './common';

export const Role = z.enum(['customer', 'admin']);
export type Role = z.infer<typeof Role>;

// Trim and lowercase first, so "Ann@Mail.com " and "ann@mail.com" are one account.
const Email = z.string().trim().toLowerCase().pipe(z.email().max(254));

// bcrypt ignores bytes past 72; count bytes, not characters.
const NewPassword = z
  .string()
  .min(8)
  .refine((value) => new TextEncoder().encode(value).length <= 72, 'Must be at most 72 bytes');

// Strict: unknown keys like "role" are rejected (no self-made admins).
export const RegisterRequest = z.strictObject({
  email: Email,
  password: NewPassword,
  name: z.string().trim().min(1).max(100),
});
export type RegisterRequest = z.infer<typeof RegisterRequest>;

// No policy check on login: the policy may change after sign-up.
export const LoginRequest = z.strictObject({
  email: Email,
  password: z.string().min(1).max(1024),
});
export type LoginRequest = z.infer<typeof LoginRequest>;

// z.object strips unknown keys on parse, so passwordHash can't leak.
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
