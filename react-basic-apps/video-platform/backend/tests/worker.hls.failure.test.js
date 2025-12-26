"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const hls_1 = require("../src/lib/hls");
const child_process_1 = __importDefault(require("child_process"));
jest.mock('child_process');
describe('HLS generation failure handling', () => {
    test('generateHLS rejects when ffmpeg errors', async () => {
        child_process_1.default.exec.mockImplementation((_cmd, _opts, cb) => {
            // simulate async error
            setImmediate(() => cb(new Error('ffmpeg not found'), '', ''));
            return { stdout: null, stderr: null };
        });
        await expect((0, hls_1.generateHLS)('x', '/nonexistent/file.mp4')).rejects.toThrow(/ffmpeg not found/);
    });
});
