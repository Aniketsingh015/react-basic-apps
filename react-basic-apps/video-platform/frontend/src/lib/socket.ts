import { io, Socket } from 'socket.io-client';

let socket: Socket | null = null;

export function initSocket() {
  if (!socket) {
    const token = localStorage.getItem('token');
    socket = io('/', { transports: ['websocket'], auth: { token } });
  }
  return socket;
}

export function getSocket() { return socket; }
