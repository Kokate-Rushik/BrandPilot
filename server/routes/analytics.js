import express from 'express';
import { db } from '../db.js';
import { requireRole } from '../auth.js';

export const METRIC_DEFINITIONS = {
  'Facebook Pages': {
    impressions: 'Total views of Page content (`page_impressions` in Meta Graph API).',
    engagement: 'Total post reactions, comments, and shares (`page_post_engagements`).',
    reach: 'Unique people who saw Page content (marked Unavailable if not returned by endpoint).'
  },
  'Instagram Business': {
    reach: 'Unique Instagram accounts that saw media (`reach` insight).',
    impressions: 'Total times media was displayed (`impressions` insight).',
    engagement: 'Interactions on media (marked Unavailable if not returned by endpoint).'
  },
  Sample: {
    reach: 'Simulated unique accounts reached (demo data only).',
    impressions: 'Simulated total impressions (demo data only).',
    engagement: 'Simulated interactions (demo data only).'
  }
};

function parseMetricRow(row) {
  let meta = {};
  try { meta = JSON.parse(row.metrics_json || '{}'); } catch { meta = {}; }
  const isLive = row.is_sample === 0 && row.metric_source === 'meta_graph_api';
  return {
    reach: isLive && 'reach' in meta ? meta.reach : row.reach,
    impressions: isLive && 'impressions' in meta ? meta.impressions : row.impressions,
    engagement: isLive && 'engagement' in meta ? meta.engagement : row.engagement
  };
}

function sumNullableMetrics(rows) {
  const acc = { reach: null, impressions: null, engagement: null };
  for (const r of rows) {
    const m = parseMetricRow(r);
    for (const k of ['reach', 'impressions', 'engagement']) {
      if (m[k] !== null && m[k] !== undefined) {
        acc[k] = (acc[k] ?? 0) + Number(m[k]);
      }
    }
  }
  return acc;
}

export function createAnalyticsRouter() {
  const router = express.Router();
  const allowCustomer = requireRole('business_customer', 'platform_admin');

  router.get('/customer/analytics', allowCustomer, (req, res) => {
    const uid = req.user.id;
    const source = req.query.source === 'live' ? 'live' : 'sample';
    const platform = req.query.platform && req.query.platform !== 'All' ? String(req.query.platform) : null;
    const startDate = req.query.startDate ? String(req.query.startDate) : null;
    const endDate = req.query.endDate ? String(req.query.endDate) : null;

    const where = ['c.customer_id = ?'];
    const params = [uid];

    if (source === 'live') {
      where.push("a.is_sample = 0 AND a.metric_source = 'meta_graph_api'");
    } else {
      where.push('a.is_sample = 1');
    }

    if (platform) {
      where.push('a.platform = ?');
      params.push(platform);
    }
    if (startDate) {
      where.push('a.snapshot_date >= ?');
      params.push(startDate);
    }
    if (endDate) {
      where.push('a.snapshot_date <= ?');
      params.push(endDate);
    }

    const snapshots = db.prepare(`
      SELECT a.id, a.campaign_id, a.snapshot_date, a.reach, a.impressions, a.engagement,
             a.is_sample, a.platform, a.metric_category, a.metric_source, a.metrics_json, a.synced_at,
             c.title AS campaign_title
      FROM analytics_snapshots a
      JOIN campaigns c ON c.id = a.campaign_id
      WHERE ${where.join(' AND ')}
      ORDER BY a.snapshot_date ASC, a.id ASC
    `).all(...params);

    const totals = sumNullableMetrics(snapshots);
    const normalizedSnapshots = snapshots.map(s => ({
      ...s,
      ...parseMetricRow(s)
    }));

    const lastSyncRow = db.prepare(`
      SELECT MAX(last_synced_at) AS last_synced_at
      FROM social_accounts
      WHERE customer_id = ? AND mode = 'live'
    `).get(uid);

    const postsPerformance = db.prepare(`
      SELECT id, target_platform, caption, status, mode, external_post_id, published_at
      FROM social_posts
      WHERE customer_id = ? AND mode = ? AND status = 'Published'
      ORDER BY id DESC LIMIT 20
    `).all(uid, source === 'live' ? 'live' : 'simulated');

    res.json({
      dataSource: source,
      lastSyncedAt: source === 'live' ? (lastSyncRow?.last_synced_at || null) : null,
      totals,
      snapshots: normalizedSnapshots,
      postsPerformance,
      metricDefinitions: METRIC_DEFINITIONS
    });
  });

  router.get('/customer/reports', allowCustomer, (req, res) => {
    const uid = req.user.id;
    const source = req.query.source === 'live' ? 'live' : 'sample';
    const platform = req.query.platform && req.query.platform !== 'All' ? String(req.query.platform) : null;
    const campaignId = req.query.campaignId && req.query.campaignId !== 'All' ? Number(req.query.campaignId) : null;
    const startDate = req.query.startDate ? String(req.query.startDate) : '';
    const endDate = req.query.endDate ? String(req.query.endDate) : '';

    const where = ['c.customer_id = ?'];
    const params = [uid];

    if (source === 'live') {
      where.push("a.is_sample = 0 AND a.metric_source = 'meta_graph_api'");
    } else {
      where.push('a.is_sample = 1');
    }
    if (platform) {
      where.push('a.platform = ?');
      params.push(platform);
    }
    if (campaignId) {
      where.push('a.campaign_id = ?');
      params.push(campaignId);
    }
    if (startDate) {
      where.push('a.snapshot_date >= ?');
      params.push(startDate);
    }
    if (endDate) {
      where.push('a.snapshot_date <= ?');
      params.push(endDate);
    }

    const rawSnapshots = db.prepare(`
      SELECT a.is_sample, a.metric_source, a.reach, a.impressions, a.engagement, a.metrics_json,
             COALESCE(NULLIF(a.platform, ''), 'Multi-Platform (Sample)') AS platform_label
      FROM analytics_snapshots a
      JOIN campaigns c ON c.id = a.campaign_id
      WHERE ${where.join(' AND ')}
    `).all(...params);

    const byPlatform = new Map();
    for (const row of rawSnapshots) {
      if (!byPlatform.has(row.platform_label)) byPlatform.set(row.platform_label, []);
      byPlatform.get(row.platform_label).push(row);
    }
    const platformBreakdown = [...byPlatform.entries()].map(([plat, rows]) => ({
      platform: plat,
      data_points: rows.length,
      ...sumNullableMetrics(rows)
    }));

    const campWhere = ['c.customer_id = ?'];
    const campParams = [uid];
    if (campaignId) {
      campWhere.push('c.id = ?');
      campParams.push(campaignId);
    }

    const campaignSummaries = db.prepare(`
      SELECT c.id, c.title, c.objective, c.status, c.start_date, c.end_date,
             (SELECT COUNT(*) FROM social_posts p WHERE p.campaign_id = c.id) AS total_posts,
             (SELECT COUNT(*) FROM social_posts p WHERE p.campaign_id = c.id AND p.status = 'Published') AS published_posts
      FROM campaigns c
      WHERE ${campWhere.join(' AND ')}
      ORDER BY c.id DESC
    `).all(...campParams);

    const totals = sumNullableMetrics(rawSnapshots);

    res.json({
      reportingPeriod: {
        startDate: startDate || 'All Time',
        endDate: endDate || 'Present'
      },
      dataSource: source === 'live' ? 'Live Meta Graph API' : 'Sample Demo Data (Simulated)',
      totals,
      platformBreakdown,
      campaignSummaries
    });
  });

  return router;
}
