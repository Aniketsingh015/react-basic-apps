import { Router } from 'express';
import { requireAuth } from '../middleware/auth';
import { Video } from '../models/video.model';
import asyncHandler from 'express-async-handler';
import path from 'path';
import fs from 'fs';

const router = Router();

// get specific video metadata
router.get('/:id', requireAuth, asyncHandler(async (req, res): Promise<void> => {
  const video = await Video.findById(req.params.id);
  if (!video) { res.status(404).json({ message: 'Not found' }); return; }
  if (String(video.organization) !== String(req.user!.org)) { res.status(403).json({ message: 'Forbidden' }); return; }
  res.json(video);
  return;
}));

// Serve HLS master/segments securely under /api/videos/:id/hls/*
router.get('/:id/hls/*', requireAuth, asyncHandler(async (req, res): Promise<void> => {
  const video = await Video.findById(req.params.id);
  if (!video) { res.status(404).json({ message: 'Not found' }); return; }
  if (String(video.organization) !== String(req.user!.org)) { res.status(403).json({ message: 'Forbidden' }); return; }

  const rest = req.params[0]; // wildcard path
  const filePath = path.join(process.cwd(), 'uploads', 'hls', req.params.id, rest);
  if (!fs.existsSync(filePath)) { res.status(404).json({ message: 'File not found' }); return; }

  const ext = path.extname(filePath);
  if (ext === '.m3u8') res.setHeader('Content-Type', 'application/vnd.apple.mpegurl');
  if (ext === '.ts') res.setHeader('Content-Type', 'video/MP2T');
  res.sendFile(filePath);
  return;
}));

export default router;