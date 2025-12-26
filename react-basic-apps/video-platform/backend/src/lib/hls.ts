import path from 'path';
import fs from 'fs';
import { exec } from 'child_process';

export async function generateHLS(videoId: string, filePath: string, outRoot?: string) {
  const hlsDir = path.join(outRoot || process.cwd(), 'uploads', 'hls', String(videoId));
  fs.mkdirSync(hlsDir, { recursive: true });

  const cmd = `ffmpeg -y -i "${filePath}" -preset fast -g 48 -sc_threshold 0 ` +
    `-map v:0 -map a:0 -s:v:0 1280x720 -b:v:0 3000k -map v:0 -map a:0 -s:v:1 854x480 -b:v:1 1500k -map v:0 -map a:0 -s:v:2 640x360 -b:v:2 800k ` +
    `-var_stream_map "v:0,a:0 v:1,a:0 v:2,a:0" ` +
    `-master_pl_name master.m3u8 -f hls -hls_time 6 -hls_list_size 0 -hls_segment_filename "${path.join(hlsDir, '%v','segment_%03d.ts')}" "${path.join(hlsDir, '%v','stream.m3u8')}"`;

  return new Promise<{ masterPath: string; variants: Array<any> }>((resolve, reject) => {
    const cp = exec(cmd, { maxBuffer: 1024 * 1024 * 50 }, (err) => {
      if (err) return reject(err);
      try {
        const masterPath = `/uploads/hls/${videoId}/master.m3u8`;
        const masterContent = fs.readFileSync(path.join(hlsDir, 'master.m3u8'), 'utf-8');
        const variants: any[] = [];
        const lines = masterContent.split('\n');
        for (let i = 0; i < lines.length; i++) {
          const line = lines[i];
          if (line.startsWith('#EXT-X-STREAM-INF')) {
            const attrs = line.substring('#EXT-X-STREAM-INF:'.length);
            const bwMatch = attrs.match(/BANDWIDTH=(\d+)/);
            const resMatch = attrs.match(/RESOLUTION=(\d+x\d+)/);
            const uri = lines[i + 1] || '';
            variants.push({ bandwidth: bwMatch ? Number(bwMatch[1]) : undefined, resolution: resMatch ? resMatch[1] : undefined, uri });
          }
        }
        resolve({ masterPath, variants });
      } catch (e) {
        reject(e);
      }
    });
    cp.stdout?.pipe(process.stdout);
    cp.stderr?.pipe(process.stderr);
  });
}
