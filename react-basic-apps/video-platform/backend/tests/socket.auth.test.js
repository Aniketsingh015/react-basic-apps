"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const http_1 = require("http");
const socket_io_1 = require("socket.io");
const socket_io_client_1 = require("socket.io-client");
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const VideoModel = __importStar(require("../src/models/video.model"));
const JWT_SECRET = process.env.JWT_SECRET || 'changeme';
describe('Socket.IO auth middleware', () => {
    let httpServer;
    let io;
    let port;
    beforeAll((done) => {
        httpServer = (0, http_1.createServer)();
        io = new socket_io_1.Server(httpServer, { cors: { origin: '*' } });
        // attach the same auth middleware
        io.use((socket, next) => {
            try {
                const token = socket.handshake.auth?.token || (socket.handshake.headers?.authorization || '').split(' ')[1];
                if (!token)
                    return next(new Error('unauthorized'));
                const payload = jsonwebtoken_1.default.verify(token, JWT_SECRET);
                socket.data.user = { id: payload.sub, org: payload.org, role: payload.role };
                return next();
            }
            catch (err) {
                return next(new Error('unauthorized'));
            }
        });
        io.on('connection', (socket) => {
            socket.on('join', async (room) => {
                if (room.startsWith('video:')) {
                    const id = room.split(':')[1];
                    const video = await VideoModel.Video.findById(id);
                    if (!video)
                        return socket.emit('error', 'video not found');
                    if (String(video.organization) !== String(socket.data.user.org))
                        return socket.emit('error', 'forbidden');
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
        const client = (0, socket_io_client_1.io)(`http://localhost:${port}`, { transports: ['websocket'] });
        client.on('connect_error', (err) => {
            expect(err.message).toMatch(/unauthorized/i);
            client.close();
            done();
        });
    });
    test('allows join for valid token and org match', (done) => {
        const videoId = 'vid123';
        jest.spyOn(VideoModel.Video, 'findById').mockResolvedValue({ organization: 'org1' });
        const token = jsonwebtoken_1.default.sign({ sub: 'u1', org: 'org1', role: 'viewer' }, JWT_SECRET);
        const client = (0, socket_io_client_1.io)(`http://localhost:${port}`, { transports: ['websocket'], auth: { token } });
        client.on('connect', () => {
            client.emit('join', `video:${videoId}`);
        });
        client.on('joined', (room) => {
            expect(room).toBe(`video:${videoId}`);
            client.close();
            jest.restoreAllMocks();
            done();
        });
        client.on('error', (e) => {
            client.close();
            jest.restoreAllMocks();
            done.fail(e);
        });
    });
    test('forbids join if org mismatch', (done) => {
        const videoId = 'vid123';
        jest.spyOn(VideoModel.Video, 'findById').mockResolvedValue({ organization: 'otherorg' });
        const token = jsonwebtoken_1.default.sign({ sub: 'u1', org: 'org1', role: 'viewer' }, JWT_SECRET);
        const client = (0, socket_io_client_1.io)(`http://localhost:${port}`, { transports: ['websocket'], auth: { token } });
        client.on('connect', () => client.emit('join', `video:${videoId}`));
        client.on('error', (msg) => {
            expect(msg).toBe('forbidden');
            client.close();
            jest.restoreAllMocks();
            done();
        });
    });
});
