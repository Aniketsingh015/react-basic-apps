import fs from 'fs';
import path from 'path';

export interface UploadResult {
  key: string;
  url: string;
}

// Simple local adapter — will be swapped for S3 adapter when enabled.
export async function saveLocal(file: Express.Multer.File, destDir = 'uploads') {
  await fs.promises.mkdir(destDir, { recursive: true });
  const dest = path.join(destDir, file.originalname);
  await fs.promises.rename(file.path, dest);
  return { key: path.basename(dest), url: `/uploads/${path.basename(dest)}` } as UploadResult;
}
