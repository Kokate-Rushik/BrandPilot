import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'brandpilot-test-'));
process.env.DB_PATH = path.join(tempDir, 'brandpilot-test.db');
process.env.UPLOADS_DIR = path.join(tempDir, 'uploads');
process.env.MEDIA_DIR = path.join(tempDir, 'media');

export function cleanupTestEnv() {
  try {
    fs.rmSync(tempDir, { recursive: true, force: true });
  } catch {
    // On Windows, SQLite WAL handle may remain open until process exit
  }
}
