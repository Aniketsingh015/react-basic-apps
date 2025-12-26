import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import asyncHandler from 'express-async-handler';
import { User } from '../models/user.model';
import { Organization } from '../models/organization.model';

const router = Router();

// Register: create org + admin or join existing org
router.post('/register', asyncHandler(async (req, res): Promise<void> => {
  const { email, password, name, orgName, role } = req.body;
  // token created below
  if (!email || !password || !orgName) { res.status(400).json({ message: 'email, password and orgName required' }); return; }

  let org = await Organization.findOne({ name: orgName });
  if (!org) org = await Organization.create({ name: orgName });

  const existing = await User.findOne({ email });
  if (existing) { res.status(409).json({ message: 'User exists' }); return; }

  const salt = await bcrypt.genSalt(10);
  const hashed = await bcrypt.hash(password, salt);
  const user = await User.create({ email, password: hashed, name, role: role || 'admin', organization: org._id });

  const token = jwt.sign({ sub: user._id, org: org._id, role: user.role }, process.env.JWT_SECRET || 'changeme', { expiresIn: '7d' });
  res.json({ token, user: user.toJSON() });
  return;
}));

// Login
router.post('/login', asyncHandler(async (req, res): Promise<void> => {
  const { email, password } = req.body;
  // token created below
  if (!email || !password) { res.status(400).json({ message: 'email and password required' }); return; }

  const user = await User.findOne({ email });
  if (!user) { res.status(401).json({ message: 'Invalid credentials' }); return; }

  const ok = await bcrypt.compare(password, user.password);
  if (!ok) { res.status(401).json({ message: 'Invalid credentials' }); return; }

  const token = jwt.sign({ sub: user._id, org: user.organization, role: user.role }, process.env.JWT_SECRET || 'changeme', { expiresIn: '7d' });
  res.json({ token, user: user.toJSON() });
  return;
}));

export default router;
