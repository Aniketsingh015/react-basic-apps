import { Router } from 'express';
import path from 'path';
import fs from 'fs';

const router = Router();

router.get('/*', (req, res) => {
  const rel = (req.params as any)[0] as string;
  const filePath = path.join(process.cwd(), 'uploads', rel);
  if (!fs.existsSync(filePath)) return res.status(404).send('Not found');
  // simple mime detection
  const ext = path.extname(filePath).toLowerCase();
  if (ext === '.m3u8') res.setHeader('Content-Type', 'application/vnd.apple.mpegurl');
  if (ext === '.ts') res.setHeader('Content-Type', 'video/MP2T');
  if (ext === '.png') res.setHeader('Content-Type', 'image/png');
  if (ext === '.mp4') res.setHeader('Content-Type', 'video/mp4');
  res.sendFile(filePath);
});

export default router;
