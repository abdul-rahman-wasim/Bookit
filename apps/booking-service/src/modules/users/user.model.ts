import { Role, type User } from '@bookit/contracts/api';
import { model, Schema, type HydratedDocument, type InferSchemaType } from 'mongoose';

const userSchema = new Schema(
  {
    // The unique index, not a lookup, stops racing duplicate sign-ups.
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    name: { type: String, required: true, trim: true },
    role: { type: String, enum: Role.options, required: true, default: 'customer' },
    // Bump to revoke all of the user's tokens.
    tokenVersion: { type: Number, required: true, default: 0 },
  },
  { timestamps: true },
);

export type UserRecord = InferSchemaType<typeof userSchema>;
export type UserDocument = HydratedDocument<UserRecord>;
export const UserModel = model('User', userSchema);

// Allow-list of public fields.
export function toUser(user: UserDocument): User {
  return {
    id: user._id.toString(),
    email: user.email,
    name: user.name,
    role: user.role,
    createdAt: user.createdAt.toISOString(),
  };
}
