import express from 'express';
import cors from 'cors';
import http from 'http';
import { Server as SocketIOServer } from 'socket.io';
import jwt from 'jsonwebtoken';
import { Video } from './models/video.model';
import healthRouter from './routes/health';
import assetsRouter from './routes/assets';
import authRouter from './routes/auth';
// uploadRouter, videosRouter, streamRouter are mounted via the consolidated `apiRouter`
import { connectDB } from './config/db';

// load env
import dotenv from 'dotenv';
dotenv.config();

const app = express();
const server = http.createServer(app);
const io = new SocketIOServer(server, { cors: { origin: '*' } });
// Socket auth: verify JWT on handshake and attach user info to socket.data
io.use((socket, next) => {
  try {
    const token = socket.handshake.auth?.token || (socket.handshake.headers?.authorization || '').split(' ')[1];
    if (!token) return next(new Error('unauthorized'));
    const payload = jwt.verify(token, process.env.JWT_SECRET || 'changeme') as any;
    socket.data.user = { id: payload.sub, org: payload.org, role: payload.role };
    return next();
    } catch {
      return next(new Error('unauthorized'));
    }
});
import { setIO } from './lib/socket';
setIO(io);

app.use(cors());
app.use(express.json());

app.use('/api/health', healthRouter);
app.use('/uploads', assetsRouter);
app.use('/api/auth', authRouter);
import apiRouter from './routes';
app.use('/api', apiRouter);

// connect DB
connectDB(process.env.MONGO_URI || 'mongodb://localhost:27017/video_platform').then(() => {
  console.log('MongoDB connected');
}).catch((_err) => console.error('MongoDB connection error', _err));

io.on('connection', (socket) => {
  console.log('socket connected', socket.id, 'user=', socket.data.user?.id);

  socket.on('join', async (room: string) => {
    // Only allow joining video rooms of the form 'video:<id>' and if the user belongs to same org and has access
    try {
      if (!room || typeof room !== 'string') return socket.emit('error', 'invalid room');
      if (room.startsWith('video:')) {
        const parts = room.split(':');
        const id = parts[1];
        const video = await Video.findById(id);
        if (!video) return socket.emit('error', 'video not found');
        if (String(video.organization) !== String(socket.data.user?.org)) return socket.emit('error', 'forbidden');
        // viewers, editors, admins can join
        if (!['viewer', 'editor', 'admin'].includes(socket.data.user?.role)) return socket.emit('error', 'forbidden');
        socket.join(room);
        socket.emit('joined', room);
        console.log('socket joined', room, 'user=', socket.data.user?.id);
        return;
      }
      socket.emit('error', 'unsupported room');
      } catch {
        socket.emit('error', 'join error');
      }
  });

  socket.on('disconnect', () => console.log('socket disconnected', socket.id));
});

const PORT = process.env.PORT || 4000;
server.listen(PORT, () => {
  console.log(`Server listening on port ${PORT}`);
});
