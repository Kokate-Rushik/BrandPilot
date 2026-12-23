import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { db } from './db.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const BRAND_CONFIG_PATH = path.resolve(__dirname, '..', 'brand.config.json');

export function loadFileBrandConfig() {
  const raw = fs.readFileSync(BRAND_CONFIG_PATH, 'utf8');
  return JSON.parse(raw);
}

export function getActiveBrandConfig() {
  const base = loadFileBrandConfig();
  const row = db.prepare('SELECT app_name, tagline, primary_color, logo_path, support_email FROM brand_settings WHERE id = 1').get();
  if (!row) return base;
  return {
    appName: row.app_name || base.appName,
    tagline: row.tagline || base.tagline,
    primaryColor: row.primary_color || base.primaryColor,
    logoPath: row.logo_path || base.logoPath,
    supportEmail: row.support_email || base.supportEmail
  };
}
