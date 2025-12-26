import { generateHLS } from '../src/lib/hls';
import child_process from 'child_process';

jest.mock('child_process');

describe('HLS generation failure handling', () => {
  test('generateHLS rejects when ffmpeg errors', async () => {
    (child_process.exec as any).mockImplementation((_cmd: any, _opts: any, cb: any) => {
      // simulate async error
      setImmediate(() => cb(new Error('ffmpeg not found'), '', ''));
      return { stdout: null, stderr: null };
    });

    await expect(generateHLS('x', '/nonexistent/file.mp4')).rejects.toThrow(/ffmpeg not found/);
  });
});
