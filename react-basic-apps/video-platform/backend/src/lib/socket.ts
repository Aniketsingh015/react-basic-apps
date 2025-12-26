import { Server as SocketIOServer } from 'socket.io';

let io: SocketIOServer | null = null;
export function setIO(server: SocketIOServer) { io = server; }
export function getIO() { if (!io) throw new Error('IO not initialized'); return io; }
