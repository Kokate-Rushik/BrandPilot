import crypto from 'node:crypto';
import { db } from './db.js';

const SESSION_COOKIE = 'bp_session';
const SESSION_TTL_HOURS = Number(process.env.SESSION_TTL_HOURS || 48);

export function parseCookies(cookieHeader = '') {
  const out = {};
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = decodeURIComponent(part.slice(idx + 1).trim());
    if (key) out[key] = val;
  }
  return out;
}

export function createSession(userId) {
  const sessionId = crypto.randomBytes(32).toString('hex');
  const csrfToken = crypto.randomBytes(24).toString('hex');
  const expiresAt = new Date(Date.now() + SESSION_TTL_HOURS * 3600 * 1000).toISOString();

  db.prepare(`
    INSERT INTO sessions (id, user_id, csrf_token, expires_at)
    VALUES (?, ?, ?, ?)
  `).run(sessionId, userId, csrfToken, expiresAt);

  return { sessionId, csrfToken, expiresAt };
}

export function setSessionCookie(res, sessionId) {
  const secure = process.env.COOKIE_SECURE === 'true' ? '; Secure' : '';
  const maxAge = SESSION_TTL_HOURS * 3600;
  res.setHeader(
    'Set-Cookie',
    `${SESSION_COOKIE}=${encodeURIComponent(sessionId)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure}`
  );
}

export function clearSessionCookie(res) {
  res.setHeader('Set-Cookie', `${SESSION_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`);
}

export function attachSession(req, _res, next) {
  const cookies = parseCookies(req.headers.cookie);
  const sid = cookies[SESSION_COOKIE];
  req.user = null;
  req.csrfToken = null;
  req.sessionId = null;

  if (!sid) return next();

  const row = db.prepare(`
    SELECT s.id AS session_id, s.csrf_token, s.expires_at,
           u.id, u.email, u.display_name, u.business_name, u.role
    FROM sessions s
    JOIN users u ON u.id = s.user_id
    WHERE s.id = ?
  `).get(sid);

  if (!row || new Date(row.expires_at).getTime() <= Date.now()) {
    if (row) db.prepare('DELETE FROM sessions WHERE id = ?').run(sid);
    return next();
  }

  req.sessionId = row.session_id;
  req.csrfToken = row.csrf_token;
  req.user = {
    id: row.id,
    email: row.email,
    displayName: row.display_name,
    businessName: row.business_name,
    role: row.role
  };
  next();
}

export function requireAuth(req, res, next) {
  if (!req.user) {
    return res.status(401).json({ error: 'Authentication required.' });
  }
  next();
}

export function requireCsrf(req, res, next) {
  const method = req.method.toUpperCase();
  if (['GET', 'HEAD', 'OPTIONS'].includes(method)) return next();
  if (!req.sessionId) return next(); // Unauthenticated login/register do not have a session yet
  const sent = req.headers['x-csrf-token'];
  if (!sent || sent !== req.csrfToken) {
    return res.status(403).json({ error: 'Invalid or missing CSRF token.' });
  }
  next();
}

export function requireRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Authentication required.' });
    }
    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({ error: 'Forbidden: insufficient role permissions.' });
    }
    next();
  };
}
