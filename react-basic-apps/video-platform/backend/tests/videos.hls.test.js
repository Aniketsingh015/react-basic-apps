"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const supertest_1 = __importDefault(require("supertest"));
const testApp_1 = require("../src/testApp");
const fs_1 = __importDefault(require("fs"));
const path_1 = __importDefault(require("path"));
describe('HLS manifest endpoint', () => {
    const id = 'testvideo';
    const hlsDir = path_1.default.join(process.cwd(), 'uploads', 'hls', id);
    beforeAll(() => {
        fs_1.default.mkdirSync(hlsDir, { recursive: true });
        fs_1.default.writeFileSync(path_1.default.join(hlsDir, 'master.m3u8'), '#EXTM3U\n#TEST');
    });
    afterAll(() => {
        try {
            fs_1.default.rmSync(hlsDir, { recursive: true });
        }
        catch (e) { }
    });
    it('returns 401 without token', async () => {
        await (0, supertest_1.default)(testApp_1.app).get(`/api/videos/${id}/hls/master.m3u8`).expect(401);
    });
});
