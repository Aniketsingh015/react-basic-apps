import { Router } from 'express';
import { requireAuth } from '../middleware/auth';
import asyncHandler from 'express-async-handler';
import { Video } from '../models/video.model';
import { getIO } from '../lib/socket';

const router = Router();

// Worker posts progress updates to this endpoint
router.patch('/:id/progress', requireAuth, asyncHandler(async (req, res): Promise<void> => {
  const { percent, status, safety } = req.body;
  const video = await Video.findById(req.params.id);
  if (!video) { res.status(404).json({ message: 'Not found' }); return; }
  if (String(video.organization) !== String(req.user!.org)) { res.status(403).json({ message: 'Forbidden' }); return; }

  if (typeof percent === 'number') (video as any).progress = Math.max(0, Math.min(100, percent));
  if (status) video.status = status;
  if (safety) (video as any).safety = safety;
  if ((req.body as any).thumbnail) video.thumbnail = (req.body as any).thumbnail;
  if ((req.body as any).url) video.url = (req.body as any).url;
  await video.save();

  // emit to socket room for this video
  try { const io = getIO(); io.to(`video:${video._id}`).emit('video:progress', { id: video._id, progress: (video as any).progress, status: video.status, safety: (video as any).safety }); } catch { /* ignore */ }

  res.json({ ok: true, video });
  return;
}));

export default router;
