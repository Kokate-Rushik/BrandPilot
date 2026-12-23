import express from 'express';
import { db } from '../db.js';
import { requireCsrf, requireRole } from '../auth.js';
import { decryptToken } from '../services/tokenCrypto.js';
import { createMetaGraphAdapter } from '../services/metaGraphAdapter.js';
import {
  isSimulatedPlatform,
  PLATFORM_MATRIX,
  seedSampleAnalyticsForCampaign
} from '../services/socialAdapter.js';

const VALID_STATUSES = ['Draft', 'Scheduled', 'Active', 'Completed'];

export function createCampaignsRouter({ metaAdapter = createMetaGraphAdapter() } = {}) {
  const router = express.Router();
  const allowCustomer = requireRole('business_customer', 'platform_admin');

  router.get('/customer/campaigns', allowCustomer, (req, res) => {
    const rows = db.prepare(`
      SELECT c.id, c.title, c.description, c.objective, c.target_audience, c.start_date, c.end_date,
             c.target_platforms, c.schedule_window, c.display_budget_cents, c.status, c.deliverables, c.mode, c.created_at,
             (SELECT COUNT(*) FROM social_posts p WHERE p.campaign_id = c.id) AS post_count
      FROM campaigns c
      WHERE c.customer_id = ?
      ORDER BY c.id DESC
    `).all(req.user.id);

    const campaigns = rows.map(r => ({
      ...r,
      targetPlatforms: JSON.parse(r.target_platforms || '[]')
    }));
    res.json({ campaigns });
  });

  router.post('/customer/campaigns', allowCustomer, requireCsrf, (req, res) => {
    const {
      title, description, objective, targetAudience, startDate, endDate,
      targetPlatforms, scheduleWindow, displayBudgetCents, deliverables, status
    } = req.body || {};
    if (!title || !String(title).trim()) {
      return res.status(400).json({ error: 'Campaign title is required.' });
    }
    const platforms = Array.isArray(targetPlatforms) && targetPlatforms.length > 0
      ? targetPlatforms
      : ['Instagram Business'];
    const initialStatus = VALID_STATUSES.includes(status) ? status : 'Draft';
    const cleanSchedule = String(scheduleWindow || (startDate && endDate ? `${startDate} to ${endDate}` : 'Next 14 days')).trim();

    const result = db.prepare(`
      INSERT INTO campaigns (
        customer_id, title, description, objective, target_audience, start_date, end_date,
        target_platforms, schedule_window, display_budget_cents, status, deliverables, mode
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'simulated')
    `).run(
      req.user.id,
      String(title).trim(),
      String(description || '').trim(),
      String(objective || '').trim(),
      String(targetAudience || '').trim(),
      String(startDate || '').trim(),
      String(endDate || '').trim(),
      JSON.stringify(platforms),
      cleanSchedule,
      Number(displayBudgetCents || 0),
      initialStatus,
      String(deliverables || 'Simulated scheduled posts').trim()
    );

    const campaignId = Number(result.lastInsertRowid);
    seedSampleAnalyticsForCampaign(campaignId);

    res.status(201).json({
      campaign: {
        id: campaignId,
        title: String(title).trim(),
        description: String(description || '').trim(),
        objective: String(objective || '').trim(),
        target_audience: String(targetAudience || '').trim(),
        start_date: String(startDate || '').trim(),
        end_date: String(endDate || '').trim(),
        targetPlatforms: platforms,
        schedule_window: cleanSchedule,
        display_budget_cents: Number(displayBudgetCents || 0),
        status: initialStatus,
        deliverables: String(deliverables || 'Simulated scheduled posts').trim(),
        mode: 'simulated'
      }
    });
  });

  router.patch('/customer/campaigns/:id/status', allowCustomer, requireCsrf, (req, res) => {
    const { status } = req.body || {};
    if (!VALID_STATUSES.includes(status)) {
      return res.status(400).json({ error: `Invalid status. Must be one of: ${VALID_STATUSES.join(', ')}` });
    }
    const campaign = db.prepare(`SELECT id FROM campaigns WHERE id = ? AND customer_id = ?`)
      .get(Number(req.params.id), req.user.id);
    if (!campaign) {
      return res.status(404).json({ error: 'Campaign not found.' });
    }

    db.prepare(`UPDATE campaigns SET status = ? WHERE id = ?`).run(status, campaign.id);
    res.json({ ok: true, id: campaign.id, status });
  });

  router.get('/customer/campaigns/:id/analytics', allowCustomer, (req, res) => {
    const campaign = db.prepare(`SELECT id, title, status, mode FROM campaigns WHERE id = ? AND customer_id = ?`)
      .get(Number(req.params.id), req.user.id);
    if (!campaign) {
      return res.status(404).json({ error: 'Campaign not found.' });
    }

    const snapshots = db.prepare(`
      SELECT snapshot_date, reach, impressions, engagement, is_sample
      FROM analytics_snapshots
      WHERE campaign_id = ?
      ORDER BY snapshot_date ASC
    `).all(campaign.id);

    const totals = snapshots.reduce(
      (acc, s) => ({
        reach: acc.reach + s.reach,
        impressions: acc.impressions + s.impressions,
        engagement: acc.engagement + s.engagement
      }),
      { reach: 0, impressions: 0, engagement: 0 }
    );

    res.json({ campaign, totals, snapshots, isSample: true });
  });

  router.get('/customer/social-accounts', allowCustomer, (req, res) => {
    // Never select or return token_encrypted
    const accounts = db.prepare(`
      SELECT id, platform, handle, status, mode, external_account_id,
             token_expires_at, token_status, scopes_json, last_synced_at, connected_at
      FROM social_accounts
      WHERE customer_id = ?
      ORDER BY id DESC
    `).all(req.user.id);

    res.json({ accounts, platformMatrix: PLATFORM_MATRIX });
  });

  router.post('/customer/social-accounts', allowCustomer, requireCsrf, (req, res) => {
    const { platform, handle } = req.body || {};
    if (!platform || !handle || !String(handle).trim()) {
      return res.status(400).json({ error: 'Platform and handle are required.' });
    }
    if (!isSimulatedPlatform(platform)) {
      return res.status(400).json({
        error: `"${platform}" is marked as Planned for Post-MVP and cannot be connected in the MVP.`
      });
    }

    const resInsert = db.prepare(`
      INSERT INTO social_accounts (customer_id, platform, handle, status)
      VALUES (?, ?, ?, 'Simulated Connected')
    `).run(req.user.id, platform, String(handle).trim());

    res.status(201).json({
      account: {
        id: Number(resInsert.lastInsertRowid),
        platform,
        handle: String(handle).trim(),
        status: 'Simulated Connected'
      }
    });
  });

  router.delete('/customer/social-accounts/:id', allowCustomer, requireCsrf, async (req, res) => {
    const accountId = Number(req.params.id);
    const acc = db.prepare(`
      SELECT id, customer_id, mode, token_encrypted
      FROM social_accounts
      WHERE id = ? AND customer_id = ?
    `).get(accountId, req.user.id);

    if (!acc) {
      return res.status(404).json({ error: 'Social account not found.' });
    }

    let revokedRemotely = false;
    if (acc.mode === 'live' && acc.token_encrypted) {
      try {
        const token = decryptToken(acc.token_encrypted);
        const result = await metaAdapter.revokeAccess({ accessToken: token });
        revokedRemotely = Boolean(result?.revoked);
      } catch {
        // Local disconnect still succeeds if remote revocation fails or key is rotated
      }
    }

    db.prepare(`DELETE FROM social_accounts WHERE id = ? AND customer_id = ?`)
      .run(accountId, req.user.id);
    res.json({ ok: true, revokedRemotely });
  });

  return router;
}
