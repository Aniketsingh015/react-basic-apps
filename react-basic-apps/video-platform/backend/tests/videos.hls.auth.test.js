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
const supertest_1 = __importDefault(require("supertest"));
const testApp_1 = require("../src/testApp");
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const fs_1 = __importDefault(require("fs"));
const path_1 = __importDefault(require("path"));
const VideoModel = __importStar(require("../src/models/video.model"));
const JWT_SECRET = process.env.JWT_SECRET || 'changeme';
describe('HLS manifest auth and serving', () => {
    const id = 'hls-auth-test';
    const hlsDir = path_1.default.join(process.cwd(), 'uploads', 'hls', id);
    afterEach(() => {
        jest.restoreAllMocks();
        try {
            fs_1.default.rmSync(hlsDir, { recursive: true });
        }
        catch (e) { }
    });
    test('returns 401 without token', async () => {
        await (0, supertest_1.default)(testApp_1.app).get(`/api/videos/${id}/hls/master.m3u8`).expect(401);
    });
    test('returns 404 when video not found', async () => {
        jest.spyOn(VideoModel.Video, 'findById').mockResolvedValue(null);
        const token = jsonwebtoken_1.default.sign({ sub: 'u', org: 'org1', role: 'viewer' }, JWT_SECRET);
        await (0, supertest_1.default)(testApp_1.app).get(`/api/videos/${id}/hls/master.m3u8`).set('Authorization', `Bearer ${token}`).expect(404);
    });
    test('returns 403 when org mismatch', async () => {
        jest.spyOn(VideoModel.Video, 'findById').mockResolvedValue({ organization: 'otherorg' });
        const token = jsonwebtoken_1.default.sign({ sub: 'u', org: 'org1', role: 'viewer' }, JWT_SECRET);
        await (0, supertest_1.default)(testApp_1.app).get(`/api/videos/${id}/hls/master.m3u8`).set('Authorization', `Bearer ${token}`).expect(403);
    });
    test('returns 200 and correct content-type when master exists', async () => {
        jest.spyOn(VideoModel.Video, 'findById').mockResolvedValue({ organization: 'org1' });
        fs_1.default.mkdirSync(hlsDir, { recursive: true });
        const masterPath = path_1.default.join(hlsDir, 'master.m3u8');
        fs_1.default.writeFileSync(masterPath, '#EXTM3U\n#MOCK');
        const token = jsonwebtoken_1.default.sign({ sub: 'u', org: 'org1', role: 'viewer' }, JWT_SECRET);
        const res = await (0, supertest_1.default)(testApp_1.app).get(`/api/videos/${id}/hls/master.m3u8`).set('Authorization', `Bearer ${token}`).expect(200);
        expect(res.headers['content-type']).toMatch(/application\/vnd.apple.mpegurl/);
        expect(res.text).toContain('#EXTM3U');
    });
});
