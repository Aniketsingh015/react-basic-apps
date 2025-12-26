import axios from 'axios';
import ffmpeg from 'fluent-ffmpeg';
import path from 'path';
import fs from 'fs';
import mongoose from 'mongoose';
import dotenv from 'dotenv';
import { Video } from '../src/models/video.model';
import sharp from 'sharp';

dotenv.config();

const API_URL = process.env.WORKER_API_URL || 'http://localhost:4000';
const TOKEN = process.env.WORKER_TOKEN || '';

async function claimVideo() {
  // find an uploaded video and mark as processing
  const vid = await Video.findOneAndUpdate({ status: 'uploaded' }, { status: 'processing' }, { new: true });
  return vid;
}

async function processVideo(videoId: string, filePath: string) {
  const outDir = path.join(process.cwd(), 'uploads', 'processed');
  fs.mkdirSync(outDir, { recursive: true });
  const outPath = path.join(outDir, `${videoId}.mp4`);

  return new Promise<void>((resolve, reject) => {
    ffmpeg(filePath)
      .outputOptions('-movflags faststart')
      .size('1280x?')
      .on('progress', (prog) => {
        const percent = Math.min(99, Math.round((prog.percent || 0)));
        axios.patch(`${API_URL}/api/videos/${videoId}/progress`, { percent }, { headers: { Authorization: `Bearer ${TOKEN}` } }).catch(() => {});
      })
      .on('end', async () => {
        // extract thumbnail
        const thumbDir = path.join(process.cwd(), 'uploads', 'thumbnails');
        fs.mkdirSync(thumbDir, { recursive: true });
        const thumbPath = path.join(thumbDir, `${videoId}.png`);
        try {
          await new Promise<void>((resThumb, rejThumb) => {
            ffmpeg(outPath)
              .screenshots({ count: 1, timestamps: ['10%'], filename: `${videoId}.png`, folder: thumbDir })
              .on('end', () => resThumb())
              .on('error', (e) => rejThumb(e));
          });

          // compute simple brightness heuristic using sharp
          const buf = await sharp(thumbPath).resize(1, 1).raw().toBuffer();
          const [r, g, b] = [buf[0], buf[1], buf[2]];
          const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b;
          const safety = luminance < 60 ? 'flagged' : 'safe';

          // update video metadata (url, thumbnail, safety)
          const publicUrl = `/uploads/processed/${videoId}.mp4`;
          await axios.patch(`${API_URL}/api/videos/${videoId}/progress`, { percent: 100, status: 'processed', safety, thumbnail: `/uploads/thumbnails/${videoId}.png`, url: publicUrl }, { headers: { Authorization: `Bearer ${TOKEN}` } }).catch(() => {});
        } catch (thumbErr) {
          // still mark as processed but without thumbnail
          await axios.patch(`${API_URL}/api/videos/${videoId}/progress`, { percent: 100, status: 'processed', safety: 'unknown' }, { headers: { Authorization: `Bearer ${TOKEN}` } }).catch(() => {});
        }
        resolve();
      })
      .on('error', async (err) => {
        await axios.patch(`${API_URL}/api/videos/${videoId}/progress`, { status: 'failed' }, { headers: { Authorization: `Bearer ${TOKEN}` } }).catch(() => {});
        reject(err);
      })
      .save(outPath);
  });
}

async function run() {
  await mongoose.connect(process.env.MONGO_URI || 'mongodb://localhost:27017/video_platform');
  console.log('Worker connected to DB');

  while (true) {
    const vid = await claimVideo();
    if (!vid) {
      await new Promise((r) => setTimeout(r, 3000));
      continue;
    }

    const filePath = path.join(process.cwd(), 'uploads', vid.key);
    if (!fs.existsSync(filePath)) {
      // mark failed
      await axios.patch(`${API_URL}/api/videos/${vid._id}/progress`, { status: 'failed' }, { headers: { Authorization: `Bearer ${TOKEN}` } }).catch(() => {});
      continue;
    }

    try {
      console.log('Processing', vid._id);
      await axios.patch(`${API_URL}/api/videos/${vid._id}/progress`, { status: 'processing', percent: 0 }, { headers: { Authorization: `Bearer ${TOKEN}` } }).catch(() => {});
      await processVideo(String(vid._id), filePath);
      // generate HLS variants via the helper (with simple retry)
      const { generateHLS } = require('../src/lib/hls');
      let attempts = 0;
      let resHls: any = null;
      while (attempts < 2 && !resHls) {
        attempts += 1;
        try {
          resHls = await generateHLS(String(vid._id), filePath);
        } catch (e) {
          console.warn('HLS generation attempt failed', attempts, e);
          if (attempts >= 2) {
            // cleanup partial output if exists
            try { fs.rmSync(path.join(process.cwd(), 'uploads', 'hls', String(vid._id)), { recursive: true }); } catch (e) {}
            await axios.patch(`${API_URL}/api/videos/${vid._id}/progress`, { status: 'failed' }, { headers: { Authorization: `Bearer ${TOKEN}` } }).catch(() => {});
          }
        }
      }
      if (resHls) {
        await axios.patch(`${API_URL}/api/videos/${vid._id}/progress`, { hls: resHls }, { headers: { Authorization: `Bearer ${TOKEN}` } }).catch(() => {});
      }
      console.log('Done', vid._id);
    } catch (err) {
      console.error('Processing failed', err);
    }
  }
}

run().catch((err) => { console.error(err); process.exit(1); });
