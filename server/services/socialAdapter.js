import { db } from '../db.js';

export const PLATFORM_MATRIX = [
  { platform: 'Facebook Pages', mvpStatus: 'Simulated', note: 'Meta Graph API requires App Review for live publishing.' },
  { platform: 'Instagram Business', mvpStatus: 'Simulated', note: 'Requires linked Facebook Page & Meta App Review.' },
  { platform: 'LinkedIn', mvpStatus: 'Simulated', note: 'LinkedIn Marketing API requires partner approval.' },
  { platform: 'WhatsApp Business', mvpStatus: 'Planned', note: 'Requires Meta Business verification & template approval.' },
  { platform: 'YouTube', mvpStatus: 'Planned', note: 'Requires Google OAuth verification for public uploads.' },
  { platform: 'X (Twitter)', mvpStatus: 'Planned', note: 'Free tier is write-limited; paid tiers violate zero-budget policy.' },
  { platform: 'Pinterest', mvpStatus: 'Planned', note: 'Requires Pinterest API v5 app approval.' },
  { platform: 'TikTok', mvpStatus: 'Planned', note: 'Requires TikTok Content Posting API review.' }
];

export function isSimulatedPlatform(platform) {
  const found = PLATFORM_MATRIX.find(p => p.platform === platform);
  return Boolean(found && found.mvpStatus === 'Simulated');
}

export function seedSampleAnalyticsForCampaign(campaignId) {
  const stmt = db.prepare(`
    INSERT INTO analytics_snapshots (campaign_id, snapshot_date, reach, impressions, engagement, is_sample)
    VALUES (?, ?, ?, ?, ?, 1)
  `);
  const baseDate = new Date();
  for (let i = 4; i >= 0; i--) {
    const d = new Date(baseDate.getTime() - i * 86400000).toISOString().slice(0, 10);
    const step = 5 - i;
    stmt.run(campaignId, d, 900 * step, 1550 * step, 110 * step);
  }
}
