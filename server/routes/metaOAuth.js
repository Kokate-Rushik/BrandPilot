import crypto from 'node:crypto';
import express from 'express';
import { db } from '../db.js';
import { requireAuth, requireCsrf, requireRole } from '../auth.js';
import { decryptToken, encryptToken, isEncryptionConfigured } from '../services/tokenCrypto.js';
import {
  buildMetaAuthUrl,
  createMetaGraphAdapter,
  getMetaConfig,
  isMetaConfigured,
  isUnifiedLoginConfigured,
  isValidRedirectUri
} from '../services/metaGraphAdapter.js';

export function createMetaOAuthRouter({ metaAdapter = createMetaGraphAdapter() } = {}) {
  const router = express.Router();
  const allowCustomer = requireRole('business_customer', 'platform_admin');

  router.get('/oauth/meta/status', requireAuth, (_req, res) => {
    const cfg = getMetaConfig();
    res.json({
      configured: cfg.configured,
      unifiedLoginConfigured: cfg.unifiedLoginConfigured,
      fbBusinessLoginConfigured: cfg.fbBusinessLoginConfigured,
      appIdPresent: Boolean(cfg.appId),
      appSecretPresent: Boolean(process.env.META_APP_SECRET),
      configIdPresent: cfg.configIdPresent,
      fbConfigIdPresent: cfg.fbConfigIdPresent,
      encryptionConfigured: isEncryptionConfigured(),
      redirectUri: cfg.redirectUri,
      redirectUriValid: cfg.redirectUriValid,
      graphVersion: cfg.graphVersion,
      fbPagePermissions: cfg.fbPagePermissions,
      requiredEnv: ['META_APP_ID', 'META_APP_SECRET', 'META_CONFIG_ID', 'TOKEN_ENCRYPTION_KEY']
    });
  });

  router.get('/oauth/meta/start', allowCustomer, (req, res) => {
    const flow = req.query.flow === 'facebook' ? 'facebook' : 'instagram';
    const cfg = getMetaConfig();

    if (!isEncryptionConfigured()) {
      return res.status(503).json({
        error: 'Server token encryption is not configured (TOKEN_ENCRYPTION_KEY min 16 chars).'
      });
    }
    if (flow === 'instagram' && !isUnifiedLoginConfigured()) {
      return res.status(503).json({
        error: 'Instagram Unified Login is not configured (requires META_APP_ID, META_APP_SECRET, and META_CONFIG_ID).'
      });
    }
    if (flow === 'facebook' && !isMetaConfigured()) {
      return res.status(503).json({
        error: 'Facebook Pages OAuth is not configured (requires META_APP_ID and META_APP_SECRET).'
      });
    }
    if (!isValidRedirectUri(cfg.redirectUri)) {
      return res.status(500).json({ error: 'Invalid META_REDIRECT_URI configuration.' });
    }

    const state = crypto.randomBytes(24).toString('hex');
    const codeVerifier = crypto.randomBytes(32).toString('base64url');
    const codeChallenge = crypto.createHash('sha256').update(codeVerifier).digest('base64url');
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();
    db.prepare(`INSERT INTO oauth_states (state, user_id, flow, code_verifier, expires_at) VALUES (?, ?, ?, ?, ?)`)
      .run(state, req.user.id, flow, codeVerifier, expiresAt);

    const authUrl = buildMetaAuthUrl({ state, flow, codeChallenge });
    res.json({ authUrl, flow });
  });

  function getFrontendBaseUrl(req) {
    if (process.env.FRONTEND_URL && process.env.FRONTEND_URL.trim()) {
      return process.env.FRONTEND_URL.trim().replace(/\/+$/, '');
    }
    const forwardedHost = req && typeof req.get === 'function' ? req.get('x-forwarded-host') : '';
    if (forwardedHost) {
      const proto = req.get('x-forwarded-proto') || req.protocol || 'https';
      return `${proto}://${forwardedHost.split(',')[0].trim()}`;
    }
    const host = (req && typeof req.get === 'function' ? req.get('host') : '') || '';
    if (process.env.NODE_ENV !== 'production' && /:(3001)$/.test(host)) {
      const hostname = host.replace(/:3001$/, '');
      return `http://${hostname}:5173`;
    }
    return '';
  }

  function sendOAuthCallbackError(req, res, statusCode, message) {
    if (String(req.headers?.accept || '').includes('text/html')) {
      const base = getFrontendBaseUrl(req);
      return res.redirect(`${base}/?meta_error=${encodeURIComponent(message)}`);
    }
    return res.status(statusCode).send(message);
  }

  router.get('/oauth/meta/callback', async (req, res) => {
    const frontendBase = getFrontendBaseUrl(req);
    const { code, state, error: oauthError, error_description: oauthDesc } = req.query || {};
    if (oauthError) {
      if (state) {
        db.prepare(`DELETE FROM oauth_states WHERE state = ?`).run(String(state));
      }
      return res.redirect(`${frontendBase}/?meta_error=${encodeURIComponent(String(oauthDesc || oauthError))}`);
    }
    if (!code || !state) {
      return sendOAuthCallbackError(req, res, 400, 'Missing OAuth code or state.');
    }
    if (!req.user) {
      return sendOAuthCallbackError(req, res, 401, 'Authentication session required to complete Meta OAuth callback.');
    }

    const row = db.prepare(`SELECT state, user_id, flow, code_verifier, expires_at FROM oauth_states WHERE state = ?`).get(String(state));
    if (row) {
      db.prepare(`DELETE FROM oauth_states WHERE state = ?`).run(String(state));
    }
    if (!row || new Date(row.expires_at).getTime() <= Date.now()) {
      return sendOAuthCallbackError(req, res, 400, 'Invalid or expired OAuth state.');
    }
    if (row.user_id !== req.user.id) {
      return sendOAuthCallbackError(req, res, 403, 'OAuth state does not match the authenticated session.');
    }

    try {
      const accounts = row.flow === 'facebook'
        ? await metaAdapter.exchangeFacebookPagesCode({ code: String(code), codeVerifier: row.code_verifier || '' })
        : await metaAdapter.exchangeUnifiedInstagramCode({ code: String(code), codeVerifier: row.code_verifier || '' });

      const selectionId = crypto.randomBytes(24).toString('hex');
      const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();
      const accountsEncrypted = encryptToken(JSON.stringify(accounts));

      db.prepare(`
        INSERT INTO oauth_pending_connections (selection_id, user_id, flow, accounts_encrypted, expires_at)
        VALUES (?, ?, ?, ?, ?)
      `).run(selectionId, row.user_id, row.flow, accountsEncrypted, expiresAt);

      res.redirect(`${frontendBase}/?meta_select=${encodeURIComponent(selectionId)}&flow=${encodeURIComponent(row.flow)}`);
    } catch (err) {
      res.redirect(`${frontendBase}/?meta_error=${encodeURIComponent(`Authorization failed: ${err.message}`)}`);
    }
  });

  router.get('/oauth/meta/pending/:selectionId', allowCustomer, (req, res) => {
    const selectionId = String(req.params.selectionId || '');
    const row = db.prepare(`
      SELECT selection_id, user_id, flow, accounts_encrypted, expires_at
      FROM oauth_pending_connections WHERE selection_id = ?
    `).get(selectionId);

    if (!row) {
      return res.status(404).json({ error: 'Pending OAuth selection not found or already completed.' });
    }
    if (row.user_id !== req.user.id) {
      return res.status(403).json({ error: 'Forbidden.' });
    }
    if (new Date(row.expires_at).getTime() <= Date.now()) {
      db.prepare(`DELETE FROM oauth_pending_connections WHERE selection_id = ?`).run(selectionId);
      return res.status(400).json({ error: 'Pending OAuth selection expired. Please reconnect.' });
    }

    const parsed = JSON.parse(decryptToken(row.accounts_encrypted) || '[]');
    res.json({
      selectionId: row.selection_id,
      flow: row.flow,
      accounts: parsed.map(acc => ({
        externalAccountId: acc.externalAccountId,
        platform: acc.platform,
        accountType: acc.accountType || acc.platform,
        handle: acc.handle,
        category: acc.category || '',
        tasks: Array.isArray(acc.tasks) ? acc.tasks : [],
        canPublish: acc.canPublish !== false,
        scopes: acc.scopes || [],
        expiresAt: acc.expiresAt || null
      }))
    });
  });

  router.post('/oauth/meta/connect', allowCustomer, requireCsrf, (req, res) => {
    const { selectionId, selectedExternalIds } = req.body || {};
    if (!selectionId || !Array.isArray(selectedExternalIds) || selectedExternalIds.length === 0) {
      return res.status(400).json({ error: 'Select at least one account or page to connect.' });
    }

    const row = db.prepare(`
      SELECT selection_id, user_id, flow, accounts_encrypted, expires_at
      FROM oauth_pending_connections WHERE selection_id = ?
    `).get(String(selectionId));

    if (!row) {
      return res.status(404).json({ error: 'Pending OAuth selection not found or already completed.' });
    }
    if (row.user_id !== req.user.id) {
      return res.status(403).json({ error: 'Forbidden.' });
    }

    if (new Date(row.expires_at).getTime() <= Date.now()) {
      db.prepare(`DELETE FROM oauth_pending_connections WHERE selection_id = ?`).run(String(selectionId));
      return res.status(400).json({ error: 'Pending OAuth selection expired. Please reconnect.' });
    }

    const discovered = JSON.parse(decryptToken(row.accounts_encrypted) || '[]');
    const selectedSet = new Set(selectedExternalIds.map(String));
    const chosen = discovered.filter(acc => selectedSet.has(String(acc.externalAccountId)));
    if (chosen.length === 0) {
      return res.status(400).json({ error: 'No matching eligible accounts were selected.' });
    }

    const ineligible = chosen.find(acc => acc.platform === 'Facebook Pages' && acc.canPublish === false);
    if (ineligible) {
      return res.status(400).json({
        error: `Page "${ineligible.handle}" does not have CREATE_CONTENT permission and is not eligible for publishing.`
      });
    }

    db.prepare(`DELETE FROM oauth_pending_connections WHERE selection_id = ?`).run(String(selectionId));

    const existingStmt = db.prepare(`
      SELECT id FROM social_accounts
      WHERE customer_id = ? AND platform = ? AND external_account_id = ?
    `);
    const insertStmt = db.prepare(`
      INSERT INTO social_accounts (
        customer_id, platform, handle, status, mode, external_account_id,
        token_encrypted, token_expires_at, token_status, scopes_json, settings_json
      )
      VALUES (?, ?, ?, 'Live Connected', 'live', ?, ?, ?, 'active', ?, ?)
    `);
    const updateStmt = db.prepare(`
      UPDATE social_accounts
      SET handle = ?, status = 'Live Connected', mode = 'live',
          token_encrypted = ?, token_expires_at = ?, token_status = 'active', scopes_json = ?, settings_json = ?
      WHERE id = ?
    `);

    const connected = [];
    for (const acc of chosen) {
      const encrypted = encryptToken(acc.accessToken);
      const scopesJson = JSON.stringify(acc.scopes || []);
      const settingsJson = JSON.stringify({
        category: acc.category || '',
        tasks: Array.isArray(acc.tasks) ? acc.tasks : [],
        canPublish: acc.canPublish !== false
      });
      const existing = existingStmt.get(row.user_id, acc.platform, acc.externalAccountId);
      let accountId;
      if (existing) {
        updateStmt.run(acc.handle, encrypted, acc.expiresAt || null, scopesJson, settingsJson, existing.id);
        accountId = existing.id;
      } else {
        const info = insertStmt.run(
          row.user_id,
          acc.platform,
          acc.handle,
          acc.externalAccountId,
          encrypted,
          acc.expiresAt || null,
          scopesJson,
          settingsJson
        );
        accountId = Number(info.lastInsertRowid);
      }
      connected.push({
        id: accountId,
        platform: acc.platform,
        accountType: acc.accountType || acc.platform,
        handle: acc.handle,
        externalAccountId: acc.externalAccountId
      });
    }

    res.status(201).json({ ok: true, connectedCount: connected.length, accounts: connected });
  });

  router.post('/customer/social-accounts/:id/sync', allowCustomer, requireCsrf, async (req, res) => {
    const accountId = Number(req.params.id);
    const acc = db.prepare(`
      SELECT id, customer_id, platform, mode, external_account_id, token_encrypted, token_expires_at
      FROM social_accounts WHERE id = ?
    `).get(accountId);

    if (!acc) {
      return res.status(404).json({ error: 'Social account not found.' });
    }
    if (acc.customer_id !== req.user.id && req.user.role !== 'platform_admin') {
      return res.status(403).json({ error: 'Forbidden.' });
    }
    if (acc.mode !== 'live') {
      return res.status(400).json({ error: 'Simulated accounts cannot sync live Meta insights.' });
    }
    if (!acc.token_encrypted || !acc.external_account_id) {
      return res.status(400).json({ error: 'Live account is missing encrypted token or external ID. Reconnect via Meta OAuth.' });
    }
    if (acc.token_expires_at && new Date(acc.token_expires_at).getTime() <= Date.now()) {
      db.prepare(`UPDATE social_accounts SET token_status = 'expired' WHERE id = ?`).run(acc.id);
      return res.status(401).json({ error: 'Access token has expired. Please reconnect your account.', reauthRequired: true });
    }

    try {
      const token = decryptToken(acc.token_encrypted);
      const insights = await metaAdapter.fetchLiveAccountInsights({
        platform: acc.platform,
        externalAccountId: acc.external_account_id,
        accessToken: token
      });

      const camp = db.prepare(`SELECT id FROM campaigns WHERE customer_id = ? ORDER BY id ASC LIMIT 1`).get(acc.customer_id);
      const syncedAt = new Date().toISOString();
      const today = syncedAt.slice(0, 10);

      if (camp) {
        db.prepare(`
          INSERT INTO analytics_snapshots (
            campaign_id, snapshot_date, reach, impressions, engagement,
            is_sample, platform, metric_category, metric_source, metrics_json, synced_at
          )
          VALUES (?, ?, ?, ?, ?, 0, ?, 'organic', 'meta_graph_api', ?, ?)
        `).run(
          camp.id,
          today,
          insights.reach ?? 0,
          insights.impressions ?? 0,
          insights.engagement ?? 0,
          acc.platform,
          JSON.stringify({
            reach: insights.reach ?? null,
            impressions: insights.impressions ?? null,
            engagement: insights.engagement ?? null,
            rawMetrics: insights.rawMetrics || {}
          }),
          syncedAt
        );
      }

      db.prepare(`UPDATE social_accounts SET last_synced_at = ?, token_status = 'active' WHERE id = ?`).run(syncedAt, acc.id);
      res.json({ ok: true, syncedAt, insights });
    } catch (err) {
      if (err.isTokenError) {
        db.prepare(`UPDATE social_accounts SET token_status = 'reauth_required' WHERE id = ?`).run(acc.id);
      }
      res.status(502).json({ error: err.message, reauthRequired: Boolean(err.isTokenError) });
    }
  });

  return router;
}
