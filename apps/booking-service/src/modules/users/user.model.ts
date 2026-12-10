import { Role } from '@bookit/contracts/api';
import { model, Schema, type InferSchemaType } from 'mongoose';

const userSchema = new Schema(
  {
    // The unique index is the real guard against duplicate accounts: two registrations
    // racing each other both pass a "does this email exist?" check, but only one insert wins.
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    name: { type: String, required: true, trim: true },
    role: { type: String, enum: Role.options, required: true, default: 'customer' },
  },
  { timestamps: true },
);

export type UserRecord = InferSchemaType<typeof userSchema>;
export const UserModel = model('User', userSchema);
