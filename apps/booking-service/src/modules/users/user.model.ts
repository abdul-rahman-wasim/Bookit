import { Role, type User } from '@bookit/contracts/api';
import { model, Schema, type HydratedDocument, type InferSchemaType } from 'mongoose';

const userSchema = new Schema(
  {
    // The unique index is the real guard against duplicate accounts: two registrations
    // racing each other both pass a "does this email exist?" check, but only one insert wins.
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    name: { type: String, required: true, trim: true },
    role: { type: String, enum: Role.options, required: true, default: 'customer' },
    // Copied into every access token. Incrementing it revokes all of the user's tokens
    // (logout everywhere, password change) without a server-side session store.
    tokenVersion: { type: Number, required: true, default: 0 },
  },
  { timestamps: true },
);

export type UserRecord = InferSchemaType<typeof userSchema>;
export type UserDocument = HydratedDocument<UserRecord>;
export const UserModel = model('User', userSchema);

// The public view of a user. Lists fields explicitly, so new internal fields stay internal.
export function toUser(user: UserDocument): User {
  return {
    id: user._id.toString(),
    email: user.email,
    name: user.name,
    role: user.role,
    createdAt: user.createdAt.toISOString(),
  };
}
