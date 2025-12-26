import { Router } from 'express';
import multer from 'multer';
import { requireAuth, requireRole } from '../middleware/auth';
import { saveLocal } from '../utils/storage';
import { Video } from '../models/video.model';
import asyncHandler from 'express-async-handler';

const router = Router();

const upload = multer({
  dest: 'tmp/',
  limits: { fileSize: 1024 * 1024 * 1024 }, // 1GB
  fileFilter: (_req, file, cb) => {
    const allowed = ['video/mp4', 'video/webm', 'video/ogg', 'video/mov'];
    cb(null, allowed.includes(file.mimetype));
  }
});
export default router;
router.post('/', requireAuth, requireRole('editor','admin'), upload.single('file'), asyncHandler(async (req, res): Promise<void> => {
  const file = req.file;
  if (!file) { res.status(400).json({ message: 'No file uploaded or unsupported type' }); return; }
  // move to storage
  const saved = await saveLocal(file, 'uploads');
  const video = await Video.create({
    title: req.body.title || file.originalname,
    filename: file.originalname,
    key: saved.key,
    url: saved.url,
    owner: req.user!.id,
    organization: req.user!.org,
    status: 'uploaded',
    size: file.size
  });
  // return video plus where the frontend can subscribe to progress
  res.json({ ...video.toJSON(), progress: (video as any).progress, thumbnail: (video as any).thumbnail });
  return;
}));

// List videos for user's org with optional filters
router.get('/', requireAuth, asyncHandler(async (req, res) => {
  const org = req.user!.org;
  const { status } = req.query;
  const q: any = { organization: org };
  if (status) q.status = status;
  const videos = await Video.find(q).sort({ createdAt: -1 }).limit(100);
  res.json(videos);
}));

export default router;