import bcrypt from 'bcryptjs';
import { db, initSchema } from './db.js';
import { loadFileBrandConfig } from './brand.js';

export function seedDatabase() {
  initSchema();

  const brand = loadFileBrandConfig();
  db.prepare(`
    INSERT INTO brand_settings (id, app_name, tagline, primary_color, logo_path, support_email)
    VALUES (1, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO NOTHING
  `).run(brand.appName, brand.tagline, brand.primaryColor, brand.logoPath, brand.supportEmail);

  const userCount = db.prepare('SELECT COUNT(*) AS count FROM users').get().count;
  if (userCount > 0) {
    // Backfill M5 service metadata on existing seeded services if empty
    db.prepare(`UPDATE services SET whats_included = '14-day content calendar template + simulated scheduling', required_inputs = 'Campaign goal, target platforms', deliverable_summary = '1 Content Calendar', revision_allowance = 0 WHERE id = 1 AND whats_included = ''`).run();
    db.prepare(`UPDATE services SET whats_included = '4 custom social post concepts, copywriting & creative direction', required_inputs = 'Campaign goal, target audience, brand tone', deliverable_summary = '4 Post Concepts + Copy Deck', revision_allowance = 2 WHERE id = 2 AND whats_included = ''`).run();
    db.prepare(`UPDATE services SET whats_included = 'Weekly sample engagement & reach digest summary', required_inputs = 'Active campaign selection', deliverable_summary = 'Weekly Digest Report', revision_allowance = 0 WHERE id = 3 AND whats_included = ''`).run();

    // Backfill M6 marketing campaign fields & initial organic social_posts if empty
    db.prepare(`UPDATE campaigns SET objective = 'Product Launch & Awareness', description = 'Seasonal single-origin roast launch across organic channels.', target_audience = 'Specialty coffee drinkers 22-45', start_date = '2026-03-01', end_date = '2026-03-14' WHERE id = 1 AND objective = ''`).run();
    const postCount = db.prepare('SELECT COUNT(*) AS count FROM social_posts').get().count;
    if (postCount === 0) {
      const cust = db.prepare(`SELECT id FROM users WHERE role = 'business_customer' ORDER BY id ASC LIMIT 1`).get();
      const camp = db.prepare(`SELECT id FROM campaigns ORDER BY id ASC LIMIT 1`).get();
      const accs = db.prepare(`SELECT id, platform FROM social_accounts ORDER BY id ASC`).all();
      if (cust && accs.length > 0) {
        const insPost = db.prepare(`
          INSERT INTO social_posts (post_group_id, campaign_id, customer_id, social_account_id, target_platform, caption, planned_publish_at, status, mode)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'simulated')
        `);
        insPost.run('grp-demo-1', camp ? camp.id : null, cust.id, accs[0].id, accs[0].platform, 'Fresh Spring Roast drops this Friday — tasting notes of bergamot and honey.', '2026-12-26T10:00', 'Scheduled');
        if (accs[1]) {
          insPost.run('grp-demo-1', camp ? camp.id : null, cust.id, accs[1].id, accs[1].platform, 'Fresh Spring Roast drops this Friday! Swipe for brew ratios. #SpecialtyCoffee', '2026-12-26T10:00', 'Published');
        }
      }
    }
    return { seeded: false, message: 'Database already seeded.' };
  }

  const demoPasswordHash = bcrypt.hashSync('DemoUser123!', 10);

  const insertUser = db.prepare(`
    INSERT INTO users (email, password_hash, display_name, business_name, role)
    VALUES (?, ?, ?, ?, ?)
  `);

  const customerId = insertUser.run(
    'customer@acme-demo.example',
    demoPasswordHash,
    'Maya Lin',
    'Acme Roasters Demo Co.',
    'business_customer'
  ).lastInsertRowid;

  const teamId = insertUser.run(
    'team@brandpilot-demo.example',
    demoPasswordHash,
    'Jordan Rivera',
    'Fulfillment Operations',
    'internal_team'
  ).lastInsertRowid;

  insertUser.run(
    'admin@brandpilot-demo.example',
    demoPasswordHash,
    'Alex Morgan',
    'Platform Operations',
    'platform_admin'
  );

  const insertService = db.prepare(`
    INSERT INTO services (title, category, delivery_type, description, whats_included, required_inputs, deliverable_summary, revision_allowance, price_cents, turnaround_days)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  insertService.run(
    'Multi-Platform Content Calendar',
    'Content & Scheduling',
    'Self-Service',
    'Configure and schedule simulated posts across connected social profiles.',
    '14-day content calendar template + simulated scheduling',
    'Campaign goal, target platforms',
    '1 Content Calendar',
    0,
    4900,
    1
  );

  const s2 = insertService.run(
    'Managed Social Growth Package',
    'Managed Campaigns',
    'Managed',
    'Dedicated account manager designs, schedules, and tracks weekly campaign deliverables.',
    '4 custom social post concepts, copywriting & creative direction',
    'Campaign goal, target audience, brand tone',
    '4 Post Concepts + Copy Deck',
    2,
    29900,
    5
  ).lastInsertRowid;

  insertService.run(
    'Automated Engagement Digest',
    'Analytics & Reporting',
    'Automated',
    'Simulated weekly performance digest and reach summary across active channels.',
    'Weekly sample engagement & reach digest summary',
    'Active campaign selection',
    'Weekly Digest Report',
    0,
    7900,
    2
  );

  const orderId = db.prepare(`
    INSERT INTO service_orders (customer_id, service_id, assigned_to, intake_brief, status, deliverable_note, max_revisions)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(
    customerId,
    s2,
    teamId,
    JSON.stringify({ goal: 'Promote Q1 seasonal coffee blend', audience: 'Local coffee enthusiasts', tone: 'Warm & artisanal' }),
    'In Progress',
    'Drafted 4 Instagram carousel concepts for review.',
    2
  ).lastInsertRowid;

  db.prepare(`
    INSERT INTO order_events (order_id, actor_id, event_type, summary)
    VALUES (?, ?, 'order_created', 'Order submitted with intake brief and assigned to fulfillment team.')
  `).run(orderId, customerId);

  db.prepare(`
    INSERT INTO invoices (customer_id, order_id, invoice_number, amount_cents, status, mode)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(customerId, orderId, 'INV-DEMO-1001', 29900, 'Paid (Simulated)', 'simulated');

  const campaignId = db.prepare(`
    INSERT INTO campaigns (customer_id, title, target_platforms, schedule_window, display_budget_cents, status, deliverables, mode)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    customerId,
    'Spring Roast Launch (Demo)',
    JSON.stringify(['Facebook Pages', 'Instagram Business', 'LinkedIn']),
    '2026-03-01 to 2026-03-14',
    50000,
    'Active',
    '6 scheduled posts, 2 story frames (Simulated)',
    'simulated'
  ).lastInsertRowid;

  const insertSocial = db.prepare(`
    INSERT INTO social_accounts (customer_id, platform, handle, status)
    VALUES (?, ?, ?, ?)
  `);
  insertSocial.run(customerId, 'Facebook Pages', '@AcmeRoastersDemo', 'Simulated Connected');
  insertSocial.run(customerId, 'Instagram Business', '@acmeroasters.demo', 'Simulated Connected');
  insertSocial.run(customerId, 'LinkedIn', 'Acme Roasters Demo Co.', 'Simulated Connected');

  const insertMetric = db.prepare(`
    INSERT INTO analytics_snapshots (campaign_id, snapshot_date, reach, impressions, engagement, is_sample)
    VALUES (?, ?, ?, ?, ?, 1)
  `);
  insertMetric.run(campaignId, '2026-03-01', 1240, 2100, 145);
  insertMetric.run(campaignId, '2026-03-02', 1680, 2890, 210);
  insertMetric.run(campaignId, '2026-03-03', 2150, 3640, 298);

  return { seeded: true, message: 'Database initialized with generic demo data.' };
}

// Allow running directly via `node server/seed.js`
if (process.argv[1] && process.argv[1].endsWith('seed.js')) {
  const result = seedDatabase();
  console.log(result.message);
}
