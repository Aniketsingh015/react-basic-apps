import request from 'supertest';
import { app } from '../src/testApp';
import fs from 'fs';
import path from 'path';

describe('HLS manifest endpoint', () => {
  const id = 'testvideo';
  const hlsDir = path.join(process.cwd(), 'uploads', 'hls', id);

  beforeAll(() => {
    fs.mkdirSync(hlsDir, { recursive: true });
    fs.writeFileSync(path.join(hlsDir, 'master.m3u8'), '#EXTM3U\n#TEST');
  });

  afterAll(() => {
    try { fs.rmSync(hlsDir, { recursive: true }); } catch (e) {}
  });

  it('returns 401 without token', async () => {
    await request(app).get(`/api/videos/${id}/hls/master.m3u8`).expect(401);
  });
});
