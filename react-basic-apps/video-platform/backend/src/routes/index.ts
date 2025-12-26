import { Router } from 'express';
import uploadRouter from './upload';
import videosRouter from './videos';
import streamRouter from './stream';

const router = Router();
router.use('/videos', uploadRouter);
router.use('/videos', videosRouter);
router.use('/videos', streamRouter);
import progressRouter from './progress';
router.use('/videos', progressRouter);

export default router;
