import mongoose from 'mongoose';
import dotenv from 'dotenv';
import { Organization } from '../src/models/organization.model';
import { User } from '../src/models/user.model';
import bcrypt from 'bcryptjs';

dotenv.config();

async function seed() {
  await mongoose.connect(process.env.MONGO_URI || 'mongodb://localhost:27017/video_platform');
  console.log('Connected');

  const orgName = 'DemoOrg';
  let org = await Organization.findOne({ name: orgName });
  if (!org) org = await Organization.create({ name: orgName });

  const adminEmail = 'admin@demo.local';
  const existing = await User.findOne({ email: adminEmail });
  if (!existing) {
    const hashed = await bcrypt.hash('password', 10);
    const admin = await User.create({ email: adminEmail, password: hashed, name: 'Admin', role: 'admin', organization: org._id });
    console.log('Created admin', admin.email);
  } else {
    console.log('Admin user exists');
  }

  mongoose.disconnect();
}

seed().catch((err) => { console.error(err); process.exit(1); });
