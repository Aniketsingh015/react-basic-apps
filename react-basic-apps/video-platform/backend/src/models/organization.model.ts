import { Schema, model } from 'mongoose';

export interface IOrganization {
  name: string;
  createdAt?: Date;
}

const OrganizationSchema = new Schema<IOrganization>({
  name: { type: String, required: true, unique: true },
  createdAt: { type: Date, default: Date.now }
});

export const Organization = model<IOrganization>('Organization', OrganizationSchema);
