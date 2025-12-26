import request from 'supertest';
import { app } from '../src/testApp';
import jwt from 'jsonwebtoken';
import fs from 'fs';
import path from 'path';
import * as VideoModel from '../src/models/video.model';

const JWT_SECRET = process.env.JWT_SECRET || 'changeme';

describe('HLS manifest auth and serving', () => {
  const id = 'hls-auth-test';
  const hlsDir = path.join(process.cwd(), 'uploads', 'hls', id);

  afterEach(() => {
    jest.restoreAllMocks();
    try { fs.rmSync(hlsDir, { recursive: true }); } catch (e) {}
  });

  test('returns 401 without token', async () => {
    await request(app).get(`/api/videos/${id}/hls/master.m3u8`).expect(401);
  });

  test('returns 404 when video not found', async () => {
    jest.spyOn(VideoModel.Video, 'findById').mockResolvedValue(null as any);
    const token = jwt.sign({ sub: 'u', org: 'org1', role: 'viewer' }, JWT_SECRET);
    await request(app).get(`/api/videos/${id}/hls/master.m3u8`).set('Authorization', `Bearer ${token}`).expect(404);
  });

  test('returns 403 when org mismatch', async () => {
    jest.spyOn(VideoModel.Video, 'findById').mockResolvedValue({ organization: 'otherorg' } as any);
    const token = jwt.sign({ sub: 'u', org: 'org1', role: 'viewer' }, JWT_SECRET);
    await request(app).get(`/api/videos/${id}/hls/master.m3u8`).set('Authorization', `Bearer ${token}`).expect(403);
  });

  test('returns 200 and correct content-type when master exists', async () => {
    jest.spyOn(VideoModel.Video, 'findById').mockResolvedValue({ organization: 'org1' } as any);
    fs.mkdirSync(hlsDir, { recursive: true });
    const masterPath = path.join(hlsDir, 'master.m3u8');
    fs.writeFileSync(masterPath, '#EXTM3U\n#MOCK');

    const token = jwt.sign({ sub: 'u', org: 'org1', role: 'viewer' }, JWT_SECRET);
    const res = await request(app).get(`/api/videos/${id}/hls/master.m3u8`).set('Authorization', `Bearer ${token}`).expect(200);
    expect(res.headers['content-type']).toMatch(/application\/vnd.apple.mpegurl/);
    expect(res.text).toContain('#EXTM3U');
  });
});
