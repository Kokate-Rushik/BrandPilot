import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { db } from '../db.js';
import { requireCsrf, requireRole } from '../auth.js';
import { isSimulatedPlatform } from '../services/socialAdapter.js';
import { decryptToken } from '../services/tokenCrypto.js';
import { createMetaGraphAdapter } from '../services/metaGraphAdapter.js';
import {
  deleteImageKitFile,
  ensureDamFolders,
  isImageKitConfigured,
  listFolderAssets,
  uploadToImageKit
} from '../services/imagekitService.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const MEDIA_DIR = process.env.MEDIA_DIR
  ? path.resolve(process.env.MEDIA_DIR)
  : path.resolve(__dirname, '..', '..', 'uploads', 'media');

const ALLOWED_MEDIA_TYPES = new Map([
  ['image/jpeg', '.jpg'],
  ['image/png', '.png'],
  ['image/webp', '.webp'],
  ['video/mp4', '.mp4']
]);
const MAX_MEDIA_BYTES = 8 * 1024 * 1024; // 8 MB

const VALID_POST_STATUSES = ['Draft', 'In Review', 'Approved', 'Scheduled', 'Published', 'Failed'];
const inFlightPublishes = new Set();

export function createPostsRouter({ metaAdapter = createMetaGraphAdapter() } = {}) {
  const router = express.Router();
  const allowCustomer = requireRole('business_customer', 'platform_admin');
  const allowInternal = requireRole('internal_team', 'platform_admin');

  // Shared query builder for organic social posts
  function queryPosts({ customerId = null, campaignId, platform, accountId, status, q }) {
    const where = [];
    const params = [];

    if (customerId !== null) {
      where.push('p.customer_id = ?');
      params.push(customerId);
    }
    if (campaignId && campaignId !== 'All') {
      where.push('p.campaign_id = ?');
      params.push(Number(campaignId));
    }
    if (platform && platform !== 'All') {
      where.push('p.target_platform = ?');
      params.push(String(platform));
    }
    if (accountId && accountId !== 'All') {
      where.push('p.social_account_id = ?');
      params.push(Number(accountId));
    }
    if (status && status !== 'All') {
      where.push('p.status = ?');
      params.push(String(status));
    }
    if (q && String(q).trim()) {
      where.push('(p.caption LIKE ? OR COALESCE(c.title, \'\') LIKE ?)');
      const term = `%${String(q).trim()}%`;
      params.push(term, term);
    }

    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const rows = db.prepare(`
      SELECT p.*, c.title AS campaign_title, a.handle AS account_handle
      FROM social_posts p
      LEFT JOIN campaigns c ON c.id = p.campaign_id
      LEFT JOIN social_accounts a ON a.id = p.social_account_id
      ${whereSql}
      ORDER BY COALESCE(NULLIF(p.planned_publish_at, ''), p.created_at) DESC, p.id DESC
    `).all(...params);

    return rows.map(r => ({
      ...r,
      platformOptions: JSON.parse(r.platform_options_json || '{}')
    }));
  }

  router.get('/customer/posts', allowCustomer, (req, res) => {
    const posts = queryPosts({
      customerId: req.user.id,
      campaignId: req.query.campaignId,
      platform: req.query.platform,
      accountId: req.query.accountId,
      status: req.query.status,
      q: req.query.q
    });
    res.json({ posts });
  });

  // Authorized internal staff can inspect organic campaign posts (read-only)
  router.get('/internal/posts', allowInternal, (req, res) => {
    const posts = queryPosts({
      customerId: null,
      campaignId: req.query.campaignId,
      platform: req.query.platform,
      accountId: req.query.accountId,
      status: req.query.status,
      q: req.query.q
    });
    res.json({ posts });
  });

  router.post('/customer/media', allowCustomer, requireCsrf, async (req, res) => {
    const { mimeType, dataBase64, fileName, purpose, campaignId } = req.body || {};
    const cleanMime = String(mimeType || '').toLowerCase();
    const ext = ALLOWED_MEDIA_TYPES.get(cleanMime);
    if (!ext) {
      return res.status(400).json({ error: 'Unsupported media type. Allowed: JPEG, PNG, WebP, MP4.' });
    }
    if (!dataBase64 || typeof dataBase64 !== 'string') {
      return res.status(400).json({ error: 'Media data is required.' });
    }
    const cleanB64 = dataBase64.replace(/^data:[^;]+;base64,/, '');
    const buf = Buffer.from(cleanB64, 'base64');
    if (buf.length === 0 || buf.length > MAX_MEDIA_BYTES) {
      return res.status(413).json({ error: 'Media file must be between 1 byte and 8 MB.' });
    }

    const validPurpose = purpose === 'campaigns' ? 'campaigns' : 'posts';
    const mediaType = cleanMime.startsWith('video/') ? 'video' : 'image';
    const safeOrigName = path.basename(String(fileName || `post-${req.user.id}-${Date.now()}${ext}`)).replace(/[^a-zA-Z0-9._-]/g, '_');
    const uploadFileName = safeOrigName.endsWith(ext) ? safeOrigName : `${safeOrigName}${ext}`;

    if (isImageKitConfigured()) {
      let uploaded;
      try {
        uploaded = await uploadToImageKit({
          buffer: buf,
          fileName: uploadFileName,
          mimeType: cleanMime,
          purpose: validPurpose
        });
      } catch (err) {
        return res.status(502).json({
          error: `ImageKit upload failed: ${err.message}`,
          purpose: validPurpose
        });
      }

      try {
        const info = db.prepare(`
          INSERT INTO media_assets (
            customer_id, purpose, entity_id, storage_provider, imagekit_file_id,
            url, file_path, file_name, file_size, mime_type
          )
          VALUES (?, ?, ?, 'imagekit', ?, ?, ?, ?, ?, ?)
        `).run(
          req.user.id,
          validPurpose,
          campaignId ? Number(campaignId) : null,
          uploaded.fileId,
          uploaded.url,
          uploaded.filePath,
          uploaded.name,
          uploaded.size,
          cleanMime
        );
        const assetRecord = db.prepare(`SELECT * FROM media_assets WHERE id = ?`).get(Number(info.lastInsertRowid));
        const diagnostics = {
          originalFileName: uploadFileName,
          mimeType: cleanMime,
          fileSize: uploaded.size,
          purpose: validPurpose,
          expectedFolder: uploaded.expectedFolder,
          fileId: uploaded.fileId,
          filePath: uploaded.filePath,
          url: uploaded.url,
          dbSaved: true
        };
        console.info('[ImageKit Upload]', JSON.stringify(diagnostics));
        return res.status(201).json({
          mediaPath: assetRecord.url,
          mediaType,
          asset: assetRecord,
          diagnostics
        });
      } catch (dbErr) {
        return res.status(500).json({
          error: `File uploaded to ImageKit, but database persistence failed: ${dbErr.message}`,
          fileId: uploaded.fileId,
          filePath: uploaded.filePath,
          url: uploaded.url
        });
      }
    }

    // Local fallback only when ImageKit is not configured
    try {
      fs.mkdirSync(MEDIA_DIR, { recursive: true });
      const filename = `post-${req.user.id}-${Date.now()}-${crypto.randomBytes(4).toString('hex')}${ext}`;
      fs.writeFileSync(path.join(MEDIA_DIR, filename), buf);
      const localUrl = `/media/${filename}`;
      const info = db.prepare(`
        INSERT INTO media_assets (
          customer_id, purpose, entity_id, storage_provider, imagekit_file_id,
          url, file_path, file_name, file_size, mime_type
        )
        VALUES (?, ?, ?, 'local', '', ?, ?, ?, ?, ?)
      `).run(
        req.user.id,
        validPurpose,
        campaignId ? Number(campaignId) : null,
        localUrl,
        localUrl,
        filename,
        buf.length,
        cleanMime
      );
      const assetRecord = db.prepare(`SELECT * FROM media_assets WHERE id = ?`).get(Number(info.lastInsertRowid));
      return res.status(201).json({
        mediaPath: assetRecord.url,
        mediaType,
        asset: assetRecord
      });
    } catch (err) {
      return res.status(500).json({ error: `Media upload failed: ${err.message}` });
    }
  });

  // Application media retrieval (primary source: BrandPilot database)
  router.get('/customer/media', allowCustomer, (req, res) => {
    const { purpose } = req.query || {};
    const where = ['customer_id = ?'];
    const params = [req.user.id];
    if (purpose && ['posts', 'campaigns', 'deliverables'].includes(String(purpose))) {
      where.push('purpose = ?');
      params.push(String(purpose));
    }
    const assets = db.prepare(`
      SELECT id, customer_id, purpose, entity_id, storage_provider, imagekit_file_id,
             url, file_path, file_name, file_size, mime_type, created_at
      FROM media_assets
      WHERE ${where.join(' AND ')}
      ORDER BY id DESC
    `).all(...params);
    res.json({ assets });
  });

  router.delete('/customer/media/:id', allowCustomer, requireCsrf, async (req, res) => {
    const assetId = Number(req.params.id);
    const asset = db.prepare(`SELECT * FROM media_assets WHERE id = ? AND customer_id = ?`).get(assetId, req.user.id);
    if (!asset) {
      return res.status(404).json({ error: 'Media asset not found.' });
    }
    if (asset.storage_provider === 'imagekit' && asset.imagekit_file_id && isImageKitConfigured()) {
      try {
        await deleteImageKitFile(asset.imagekit_file_id);
      } catch (err) {
        return res.status(502).json({ error: `ImageKit deletion failed: ${err.message}` });
      }
    }
    db.prepare(`DELETE FROM media_assets WHERE id = ? AND customer_id = ?`).run(assetId, req.user.id);
    res.json({ ok: true, deletedId: assetId, fileId: asset.imagekit_file_id || null });
  });

  // Backend-only ImageKit Media Library endpoints (internal staff / admin)
  router.post('/internal/imagekit/init-folders', requireRole('platform_admin'), requireCsrf, async (_req, res) => {
    if (!isImageKitConfigured()) {
      return res.status(503).json({ error: 'ImageKit is not configured.' });
    }
    try {
      const result = await ensureDamFolders();
      res.json({ ok: true, ...result });
    } catch (err) {
      res.status(502).json({ error: err.message });
    }
  });

  router.get('/internal/imagekit/assets', allowInternal, async (req, res) => {
    if (!isImageKitConfigured()) {
      return res.status(503).json({ error: 'ImageKit is not configured.' });
    }
    try {
      const purpose = ['posts', 'campaigns', 'deliverables'].includes(String(req.query.purpose))
        ? String(req.query.purpose)
        : 'posts';
      const limit = Number(req.query.limit || 20);
      const skip = Number(req.query.skip || 0);
      const files = await listFolderAssets({ purpose, limit, skip });
      res.json({ purpose, limit, skip, files });
    } catch (err) {
      res.status(502).json({ error: err.message });
    }
  });

  router.delete('/internal/imagekit/assets/:fileId', allowInternal, requireCsrf, async (req, res) => {
    if (!isImageKitConfigured()) {
      return res.status(503).json({ error: 'ImageKit is not configured.' });
    }
    try {
      const result = await deleteImageKitFile(req.params.fileId);
      db.prepare(`DELETE FROM media_assets WHERE imagekit_file_id = ?`).run(String(req.params.fileId));
      res.json({ ok: true, ...result });
    } catch (err) {
      res.status(502).json({ error: err.message });
    }
  });

  router.post('/customer/posts', allowCustomer, requireCsrf, (req, res) => {
    const {
      caption,
      mediaPath,
      mediaType,
      plannedPublishAt,
      campaignId,
      action,
      destinations
    } = req.body || {};

    if (!caption || !String(caption).trim()) {
      return res.status(400).json({ error: 'Post caption is required.' });
    }
    if (!Array.isArray(destinations) || destinations.length === 0) {
      return res.status(400).json({ error: 'Select at least one social destination.' });
    }

    let validCampaignId = null;
    if (campaignId) {
      const camp = db.prepare(`SELECT id FROM campaigns WHERE id = ? AND customer_id = ?`).get(Number(campaignId), req.user.id);
      if (!camp) {
        return res.status(404).json({ error: 'Associated marketing campaign not found.' });
      }
      validCampaignId = camp.id;
    }

    const statusMap = {
      draft: 'Draft',
      review: 'In Review',
      schedule: 'Scheduled'
    };
    const initialStatus = statusMap[action] || 'Draft';
    if (initialStatus === 'Scheduled' && !String(plannedPublishAt || '').trim()) {
      return res.status(400).json({ error: 'Planned publish date/time is required when scheduling.' });
    }

    const postGroupId = `grp-${crypto.randomBytes(6).toString('hex')}`;
    const cleanCaption = String(caption).trim();

    // Validate all destinations before inserting
    const validatedDestinations = [];
    for (const dest of destinations) {
      let targetPlatform = dest.targetPlatform;
      let accountId = dest.socialAccountId ? Number(dest.socialAccountId) : null;
      const destCaption = dest.caption && String(dest.caption).trim() ? String(dest.caption).trim() : cleanCaption;

      if (accountId) {
        const acc = db.prepare(`SELECT id, platform FROM social_accounts WHERE id = ? AND customer_id = ?`).get(accountId, req.user.id);
        if (!acc) {
          return res.status(404).json({ error: `Social account #${accountId} not found.` });
        }
        targetPlatform = acc.platform;
      }

      if (!isSimulatedPlatform(targetPlatform)) {
        return res.status(400).json({ error: `"${targetPlatform}" is not enabled for MVP publishing.` });
      }
      if (targetPlatform === 'Instagram Business' && destCaption.length > 2200) {
        return res.status(400).json({ error: 'Instagram Business captions cannot exceed 2,200 characters.' });
      }

      validatedDestinations.push({
        accountId,
        targetPlatform,
        caption: destCaption,
        platformOptions: dest.platformOptions && typeof dest.platformOptions === 'object' ? dest.platformOptions : {}
      });
    }

    const created = [];
    db.exec('BEGIN');
    try {
      const stmt = db.prepare(`
        INSERT INTO social_posts (
          post_group_id, campaign_id, customer_id, social_account_id,
          target_platform, caption, media_path, media_type,
          platform_options_json, planned_publish_at, status, mode
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'simulated')
      `);

      for (const d of validatedDestinations) {
        const info = stmt.run(
          postGroupId,
          validCampaignId,
          req.user.id,
          d.accountId,
          d.targetPlatform,
          d.caption,
          String(mediaPath || '').trim(),
          String(mediaType || '').trim(),
          JSON.stringify(d.platformOptions),
          String(plannedPublishAt || '').trim(),
          initialStatus
        );
        created.push({
          id: Number(info.lastInsertRowid),
          postGroupId,
          targetPlatform: d.targetPlatform,
          socialAccountId: d.accountId,
          status: initialStatus,
          mode: 'simulated'
        });
      }
      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      return res.status(500).json({ error: 'Failed to create organic posts.', details: err.message });
    }

    res.status(201).json({ postGroupId, posts: created });
  });

  router.patch('/customer/posts/:id', allowCustomer, requireCsrf, (req, res) => {
    const postId = Number(req.params.id);
    const existing = db.prepare(`SELECT * FROM social_posts WHERE id = ?`).get(postId);
    if (!existing) {
      return res.status(404).json({ error: 'Post not found.' });
    }
    if (existing.customer_id !== req.user.id && req.user.role !== 'platform_admin') {
      return res.status(403).json({ error: 'Forbidden.' });
    }

    const { status, caption, plannedPublishAt, platformOptions } = req.body || {};
    const nextStatus = status !== undefined ? status : existing.status;
    if (!VALID_POST_STATUSES.includes(nextStatus)) {
      return res.status(400).json({ error: `Invalid status. Must be one of: ${VALID_POST_STATUSES.join(', ')}` });
    }

    const nextCaption = caption !== undefined ? String(caption).trim() : existing.caption;
    if (!nextCaption) {
      return res.status(400).json({ error: 'Caption cannot be empty.' });
    }

    const nextPlanned = plannedPublishAt !== undefined ? String(plannedPublishAt).trim() : existing.planned_publish_at;
    const nextOpts = platformOptions !== undefined ? JSON.stringify(platformOptions) : existing.platform_options_json;

    db.prepare(`
      UPDATE social_posts
      SET status = ?, caption = ?, planned_publish_at = ?, platform_options_json = ?
      WHERE id = ?
    `).run(nextStatus, nextCaption, nextPlanned, nextOpts, postId);

    res.json({ ok: true, id: postId, status: nextStatus });
  });

  // Simulated & Live publishing per individual destination (with idempotency & retries)
  router.post('/customer/posts/:id/publish', allowCustomer, requireCsrf, async (req, res) => {
    const postId = Number(req.params.id);
    const existing = db.prepare(`SELECT * FROM social_posts WHERE id = ?`).get(postId);
    if (!existing) {
      return res.status(404).json({ error: 'Post not found.' });
    }
    if (existing.customer_id !== req.user.id && req.user.role !== 'platform_admin') {
      return res.status(403).json({ error: 'Forbidden.' });
    }

    const { simulateFailure, idempotencyKey } = req.body || {};
    if (existing.status === 'Published') {
      return res.json({
        ok: true,
        id: postId,
        status: 'Published',
        externalPostId: existing.external_post_id,
        idempotentReplay: true,
        mode: existing.mode
      });
    }
    if (inFlightPublishes.has(postId)) {
      return res.status(409).json({ error: 'Publish already in progress for this post.' });
    }
    inFlightPublishes.add(postId);

    try {
      const nextRetry = Number(existing.retry_count || 0) + 1;
      const keyToSave = idempotencyKey ? String(idempotencyKey) : existing.idempotency_key;

      // Check if linked account is live
      const account = existing.social_account_id
        ? db.prepare(`SELECT id, mode, external_account_id, token_encrypted, token_expires_at FROM social_accounts WHERE id = ?`).get(existing.social_account_id)
        : null;
      const isLive = existing.mode === 'live' || (account && account.mode === 'live');

      if (isLive) {
        if (!account || !account.token_encrypted || !account.external_account_id) {
          const msg = 'Live social account token is missing. Reconnect via Meta OAuth.';
          db.prepare(`UPDATE social_posts SET status = 'Failed', error_message = ?, retry_count = ?, last_attempt_at = datetime('now') WHERE id = ?`)
            .run(msg, nextRetry, postId);
          return res.status(400).json({ ok: false, id: postId, status: 'Failed', errorMessage: msg, mode: 'live' });
        }
        if (account.token_expires_at && new Date(account.token_expires_at).getTime() <= Date.now()) {
          db.prepare(`UPDATE social_accounts SET token_status = 'expired' WHERE id = ?`).run(account.id);
          const msg = 'Access token has expired. Please reconnect your account.';
          db.prepare(`UPDATE social_posts SET status = 'Failed', error_message = ?, retry_count = ?, last_attempt_at = datetime('now') WHERE id = ?`)
            .run(msg, nextRetry, postId);
          return res.status(401).json({ ok: false, id: postId, status: 'Failed', errorMessage: msg, reauthRequired: true, mode: 'live' });
        }
        try {
          const accessToken = decryptToken(account.token_encrypted);
          const pubRes = await metaAdapter.publishLivePost({
            platform: existing.target_platform,
            externalAccountId: account.external_account_id,
            accessToken,
            caption: existing.caption,
            mediaUrl: existing.media_path,
            existingContainerId: existing.container_id || '',
            onContainerCreated: async (containerId) => {
              db.prepare(`
                UPDATE social_posts
                SET container_id = ?, processing_state = 'PROCESSING', mode = 'live'
                WHERE id = ?
              `).run(containerId, postId);
            }
          });

          if (pubRes.outcome === 'processing_timeout') {
            const nextStatus = existing.status === 'Failed' ? 'Scheduled' : existing.status;
            db.prepare(`
              UPDATE social_posts
              SET status = ?, mode = 'live', container_id = ?, processing_state = 'PROCESSING_TIMEOUT',
                  idempotency_key = ?, retry_count = ?, last_attempt_at = datetime('now'), error_message = ''
              WHERE id = ?
            `).run(nextStatus, pubRes.containerId || existing.container_id || '', keyToSave, nextRetry, postId);

            return res.status(202).json({
              ok: false,
              processing: true,
              id: postId,
              status: nextStatus,
              processingState: 'PROCESSING_TIMEOUT',
              containerId: pubRes.containerId,
              mode: 'live',
              message: 'Instagram is taking longer than expected to process your media. Check status again shortly.'
            });
          }

          db.prepare(`
            UPDATE social_posts
            SET status = 'Published', mode = 'live', external_post_id = ?, container_id = ?,
                processing_state = 'PUBLISHED', idempotency_key = ?,
                retry_count = ?, last_attempt_at = datetime('now'), published_at = datetime('now'), error_message = ''
            WHERE id = ?
          `).run(
            pubRes.externalPostId,
            pubRes.containerId || existing.container_id || '',
            keyToSave,
            nextRetry,
            postId
          );

          return res.json({
            ok: true,
            id: postId,
            status: 'Published',
            processingState: 'PUBLISHED',
            externalPostId: pubRes.externalPostId,
            containerId: pubRes.containerId || existing.container_id || '',
            mode: 'live'
          });
        } catch (err) {
          if (err.isTokenError) {
            db.prepare(`UPDATE social_accounts SET token_status = 'reauth_required' WHERE id = ?`).run(account.id);
          }
          const clearContainer = err.containerOutcome === 'ERROR' || err.containerOutcome === 'EXPIRED';
          const nextState = err.containerOutcome || (err.isTransient ? 'PROCESSING' : 'ERROR');
          const nextStatus = err.isTransient ? (existing.status === 'Failed' ? 'Scheduled' : existing.status) : 'Failed';

          db.prepare(`
            UPDATE social_posts
            SET status = ?, mode = 'live', error_message = ?,
                container_id = CASE WHEN ? THEN '' ELSE container_id END,
                processing_state = ?, idempotency_key = ?,
                retry_count = ?, last_attempt_at = datetime('now')
            WHERE id = ?
          `).run(nextStatus, err.message, clearContainer ? 1 : 0, nextState, keyToSave, nextRetry, postId);

          if (err.isTransient) {
            return res.status(504).json({
              ok: false,
              processing: true,
              id: postId,
              status: nextStatus,
              processingState: nextState,
              errorMessage: err.message,
              mode: 'live'
            });
          }

          return res.status(502).json({
            ok: false,
            id: postId,
            status: 'Failed',
            processingState: nextState,
            errorMessage: err.message,
            mode: 'live'
          });
        }
      }

      if (simulateFailure) {
        const errMsg = `Simulated ${existing.target_platform} publishing error (demo partial-failure check).`;
        db.prepare(`
          UPDATE social_posts SET status = 'Failed', error_message = ?, idempotency_key = ?, retry_count = ?, last_attempt_at = datetime('now') WHERE id = ?
        `).run(errMsg, keyToSave, nextRetry, postId);
        return res.json({ ok: false, id: postId, status: 'Failed', errorMessage: errMsg, mode: 'simulated' });
      }

      const extId = `sim_${existing.target_platform.toLowerCase().replace(/[^a-z]/g, '')}_${postId}_${Date.now().toString().slice(-4)}`;
      db.prepare(`
        UPDATE social_posts
        SET status = 'Published', external_post_id = ?, idempotency_key = ?, retry_count = ?,
            last_attempt_at = datetime('now'), published_at = datetime('now'), error_message = ''
        WHERE id = ?
      `).run(extId, keyToSave, nextRetry, postId);

      return res.json({ ok: true, id: postId, status: 'Published', externalPostId: extId, mode: 'simulated' });
    } finally {
      inFlightPublishes.delete(postId);
    }
  });

  router.delete('/customer/posts/:id', allowCustomer, requireCsrf, (req, res) => {
    const postId = Number(req.params.id);
    const existing = db.prepare(`SELECT customer_id FROM social_posts WHERE id = ?`).get(postId);
    if (!existing) {
      return res.status(404).json({ error: 'Post not found.' });
    }
    if (existing.customer_id !== req.user.id && req.user.role !== 'platform_admin') {
      return res.status(403).json({ error: 'Forbidden.' });
    }
    db.prepare(`DELETE FROM social_posts WHERE id = ?`).run(postId);
    res.json({ ok: true });
  });

  return router;
}
