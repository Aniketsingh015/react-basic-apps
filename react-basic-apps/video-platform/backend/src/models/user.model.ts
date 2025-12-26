import { Schema, model, Types } from 'mongoose';

export type Role = 'viewer' | 'editor' | 'admin';

export interface IUser {
  email: string;
  password: string;
  name?: string;
  role: Role;
  organization: string | Types.ObjectId;
  createdAt?: Date;
}

const UserSchema = new Schema<IUser>({
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  password: { type: String, required: true },
  name: { type: String },
  role: { type: String, enum: ['viewer', 'editor', 'admin'], default: 'viewer' },
  organization: { type: Schema.Types.ObjectId as unknown as any, ref: 'Organization', required: true },
  createdAt: { type: Date, default: Date.now }
});

UserSchema.set('toJSON', { transform: (_doc, ret) => { delete ret.password; return ret; } });

export const User = model<IUser>('User', UserSchema);
