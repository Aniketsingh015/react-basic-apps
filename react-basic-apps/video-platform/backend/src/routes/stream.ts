import { Router } from 'express';
import { requireAuth } from '../middleware/auth';
import { Video } from '../models/video.model';
import fs from 'fs';
import path from 'path';

const router = Router();

// Basic streaming endpoint (supports Range headers)
router.get('/:id/stream', requireAuth, async (req, res) => {
  const video = await Video.findById(req.params.id);
  if (!video) return res.status(404).json({ message: 'Not found' });
  if (String(video.organization) !== String(req.user!.org)) return res.status(403).json({ message: 'Forbidden' });

  const filePath = path.join(process.cwd(), 'uploads', video.key);
  if (!fs.existsSync(filePath)) return res.status(404).json({ message: 'File not found' });

  const stat = fs.statSync(filePath);
  const fileSize = stat.size;
  const range = req.headers.range;
  if (range) {
    const parts = range.replace(/bytes=/, '').split('-');
    const start = parseInt(parts[0], 10);
    const end = parts[1] ? parseInt(parts[1], 10) : fileSize - 1;
    const chunkSize = (end - start) + 1;
    const stream = fs.createReadStream(filePath, { start, end });
    res.writeHead(206, {
      'Content-Range': `bytes ${start}-${end}/${fileSize}`,
      'Accept-Ranges': 'bytes',
      'Content-Length': chunkSize,
      'Content-Type': 'video/mp4'
    });
    stream.pipe(res);
  } else {
    res.writeHead(200, {
      'Content-Length': fileSize,
      'Content-Type': 'video/mp4'
    });
    fs.createReadStream(filePath).pipe(res);
  }
});

export default router;
