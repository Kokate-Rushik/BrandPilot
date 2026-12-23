import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import bcrypt from 'bcryptjs';
import { db } from './db.js';
import { seedDatabase } from './seed.js';
import { getActiveBrandConfig } from './brand.js';
import {
  attachSession,
  clearSessionCookie,
  createSession,
  requireAuth,
  requireCsrf,
  requireRole,
  setSessionCookie
} from './auth.js';
import { createCustomerRouter } from './routes/customer.js';
import { createCampaignsRouter } from './routes/campaigns.js';
import { createOperationsRouter } from './routes/operations.js';
import { createPostsRouter } from './routes/posts.js';
import { createMetaOAuthRouter } from './routes/metaOAuth.js';
import { createAnalyticsRouter } from './routes/analytics.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const MEDIA_DIR = process.env.MEDIA_DIR
  ? path.resolve(process.env.MEDIA_DIR)
  : path.join(ROOT_DIR, 'uploads', 'media');

export function createApp({ metaAdapter } = {}) {
  seedDatabase();

  const app = express();
  app.set('trust proxy', 1);
  app.use((req, res, next) => {
    const allowedOrigin = (process.env.FRONTEND_URL || '').trim().replace(/\/+$/, '');
    const reqOrigin = req.headers.origin;
    if (allowedOrigin && reqOrigin === allowedOrigin) {
      res.setHeader('Access-Control-Allow-Origin', allowedOrigin);
      res.setHeader('Access-Control-Allow-Credentials', 'true');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type, X-CSRF-Token');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PATCH, DELETE, OPTIONS');
      res.setHeader('Vary', 'Origin');
      if (req.method === 'OPTIONS') {
        return res.status(204).end();
      }
    }
    next();
  });
  app.use(express.json({ limit: '12mb' }));
  app.use('/demo-assets', express.static(path.join(ROOT_DIR, 'public', 'demo-assets')));
  app.use('/media', express.static(MEDIA_DIR, {
    setHeaders: (res) => {
      res.setHeader('X-Content-Type-Options', 'nosniff');
    }
  }));
  app.use(attachSession);

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'brandpilot-api' });
  });

  app.get('/api/brand', (_req, res) => {
    res.json(getActiveBrandConfig());
  });

  app.get('/api/auth/me', (req, res) => {
    if (!req.user) {
      return res.status(401).json({ authenticated: false });
    }
    res.json({
      authenticated: true,
      user: req.user,
      csrfToken: req.csrfToken
    });
  });

  app.post('/api/auth/login', (req, res) => {
    const { email, password } = req.body || {};
    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required.' });
    }

    const user = db.prepare(`
      SELECT id, email, password_hash, display_name, business_name, role
      FROM users WHERE email = ?
    `).get(String(email).trim().toLowerCase());

    if (!user || !bcrypt.compareSync(String(password), user.password_hash)) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const { sessionId, csrfToken } = createSession(user.id);
    setSessionCookie(res, sessionId);

    res.json({
      user: {
        id: user.id,
        email: user.email,
        displayName: user.display_name,
        businessName: user.business_name,
        role: user.role
      },
      csrfToken
    });
  });

  app.post('/api/auth/register', (req, res) => {
    const { email, password, displayName, businessName } = req.body || {};
    if (!email || !password || !displayName) {
      return res.status(400).json({ error: 'Email, password, and displayName are required.' });
    }
    if (String(password).length < 8) {
      return res.status(400).json({ error: 'Password must be at least 8 characters.' });
    }

    const normalizedEmail = String(email).trim().toLowerCase();
    const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(normalizedEmail);
    if (existing) {
      return res.status(409).json({ error: 'An account with this email already exists.' });
    }

    const hash = bcrypt.hashSync(String(password), 10);
    const result = db.prepare(`
      INSERT INTO users (email, password_hash, display_name, business_name, role)
      VALUES (?, ?, ?, ?, 'business_customer')
    `).run(normalizedEmail, hash, String(displayName).trim(), String(businessName || '').trim());

    const { sessionId, csrfToken } = createSession(result.lastInsertRowid);
    setSessionCookie(res, sessionId);

    res.status(201).json({
      user: {
        id: result.lastInsertRowid,
        email: normalizedEmail,
        displayName: String(displayName).trim(),
        businessName: String(businessName || '').trim(),
        role: 'business_customer'
      },
      csrfToken
    });
  });

  app.post('/api/auth/logout', requireAuth, requireCsrf, (req, res) => {
    db.prepare('DELETE FROM sessions WHERE id = ?').run(req.sessionId);
    clearSessionCookie(res);
    res.json({ ok: true });
  });

  // Role-protected verification endpoints for Milestone 1 RBAC checks
  app.get('/api/customer/summary', requireRole('business_customer', 'platform_admin'), (req, res) => {
    res.json({ ok: true, role: req.user.role, scope: 'customer' });
  });

  app.get('/api/internal/queue-preview', requireRole('internal_team', 'platform_admin'), (req, res) => {
    res.json({ ok: true, role: req.user.role, scope: 'internal_team' });
  });

  app.get('/api/admin/settings-preview', requireRole('platform_admin'), (req, res) => {
    res.json({ ok: true, role: req.user.role, scope: 'platform_admin' });
  });

  app.use('/api', createCustomerRouter());
  app.use('/api', createCampaignsRouter({ metaAdapter }));
  app.use('/api', createOperationsRouter());
  app.use('/api', createPostsRouter({ metaAdapter }));
  app.use('/api', createMetaOAuthRouter({ metaAdapter }));
  app.use('/api', createAnalyticsRouter());

  return app;
}

if (process.argv[1] && process.argv[1].endsWith('index.js')) {
  const port = Number(process.env.PORT || 3001);
  const host = process.env.HOST || '0.0.0.0';
  const app = createApp();
  app.listen(port, host, () => {
    console.log(`BrandPilot API server listening at http://${host}:${port}`);
  });
}
