import { createServer } from 'http';
import { Server as IOServer } from 'socket.io';
import { io as Client } from 'socket.io-client';
import jwt from 'jsonwebtoken';
import * as VideoModel from '../src/models/video.model';

const JWT_SECRET = process.env.JWT_SECRET || 'changeme';

describe('Socket.IO auth middleware', () => {
  let httpServer: any;
  let io: any;
  let port: number;

  beforeAll((done) => {
    httpServer = createServer();
    io = new IOServer(httpServer, { cors: { origin: '*' } });
    // attach the same auth middleware
    io.use((socket: any, next: any) => {
      try {
        const token = socket.handshake.auth?.token || (socket.handshake.headers?.authorization || '').split(' ')[1];
        if (!token) return next(new Error('unauthorized'));
        const payload = jwt.verify(token, JWT_SECRET) as any;
        socket.data.user = { id: payload.sub, org: payload.org, role: payload.role };
        return next();
      } catch (err) {
        return next(new Error('unauthorized'));
      }
    });

    io.on('connection', (socket: any) => {
      socket.on('join', async (room: string) => {
        if (room.startsWith('video:')) {
          const id = room.split(':')[1];
          const video = await (VideoModel as any).Video.findById(id);
          if (!video) return socket.emit('error', 'video not found');
          if (String(video.organization) !== String(socket.data.user.org)) return socket.emit('error', 'forbidden');
          socket.join(room);
          socket.emit('joined', room);
        }
      });
    });

    httpServer.listen(() => {
      // @ts-ignore
      port = httpServer.address().port;
      done();
    });
  });

  afterAll((done) => {
    io.close();
    httpServer.close(done);
  });

  test('rejects connection without token', (done) => {
    const client = Client(`http://localhost:${port}`, { transports: ['websocket'] });
    client.on('connect_error', (err: any) => {
      expect(err.message).toMatch(/unauthorized/i);
      client.close();
      done();
    });
  });

  test('allows join for valid token and org match', (done) => {
    const videoId = 'vid123';
    jest.spyOn(VideoModel.Video, 'findById').mockResolvedValue({ organization: 'org1' } as any);
    const token = jwt.sign({ sub: 'u1', org: 'org1', role: 'viewer' }, JWT_SECRET);
    const client = Client(`http://localhost:${port}`, { transports: ['websocket'], auth: { token } });
    client.on('connect', () => {
      client.emit('join', `video:${videoId}`);
    });
    client.on('joined', (room: string) => {
      expect(room).toBe(`video:${videoId}`);
      client.close();
      jest.restoreAllMocks();
      done();
    });
    client.on('error', (e: any) => {
      client.close();
      jest.restoreAllMocks();
      done.fail(e);
    });
  });

  test('forbids join if org mismatch', (done) => {
    const videoId = 'vid123';
    jest.spyOn(VideoModel.Video, 'findById').mockResolvedValue({ organization: 'otherorg' } as any);
    const token = jwt.sign({ sub: 'u1', org: 'org1', role: 'viewer' }, JWT_SECRET);
    const client = Client(`http://localhost:${port}`, { transports: ['websocket'], auth: { token } });
    client.on('connect', () => client.emit('join', `video:${videoId}`));
    client.on('error', (msg: any) => {
      expect(msg).toBe('forbidden');
      client.close();
      jest.restoreAllMocks();
      done();
    });
  });
});
