import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

const DB_PATH = process.env.DB_PATH
  ? path.resolve(ROOT_DIR, process.env.DB_PATH)
  : path.join(ROOT_DIR, 'data', 'brandpilot.db');

fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
fs.mkdirSync(path.join(ROOT_DIR, 'uploads'), { recursive: true });

export const db = new DatabaseSync(DB_PATH);

function ensureColumn(table, column, definition) {
  const cols = db.prepare(`PRAGMA table_info(${table})`).all();
  if (!cols.some(c => c.name === column)) {
    db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
  }
}

function migrateServiceOrdersIfNeeded() {
  const tableSql = db.prepare(`SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'service_orders'`).get()?.sql || '';
  if (!tableSql) return;

  // Rebuild service_orders once if it still uses the legacy M1-M4 CHECK constraint without 'In Review' / 'Completed'
  if (!tableSql.includes("'In Review'")) {
    db.exec(`
      PRAGMA foreign_keys = OFF;
      BEGIN;
      CREATE TABLE service_orders_new (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        customer_id INTEGER NOT NULL REFERENCES users(id),
        service_id INTEGER NOT NULL REFERENCES services(id),
        assigned_to INTEGER REFERENCES users(id),
        intake_brief TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'Pending' CHECK (status IN ('Pending', 'In Progress', 'In Review', 'Revision Requested', 'Completed')),
        deliverable_note TEXT NOT NULL DEFAULT '',
        deliverable_path TEXT NOT NULL DEFAULT '',
        revision_count INTEGER NOT NULL DEFAULT 0,
        max_revisions INTEGER NOT NULL DEFAULT 1,
        created_at TEXT NOT NULL DEFAULT (datetime('now'))
      );
      INSERT INTO service_orders_new (id, customer_id, service_id, assigned_to, intake_brief, status, deliverable_note, deliverable_path, created_at)
      SELECT id, customer_id, service_id, assigned_to, intake_brief,
             CASE WHEN status = 'Delivered' THEN 'Completed' ELSE status END,
             deliverable_note, deliverable_path, created_at
      FROM service_orders;
      DROP TABLE service_orders;
      ALTER TABLE service_orders_new RENAME TO service_orders;
      COMMIT;
      PRAGMA foreign_keys = ON;
    `);
  }
}

export function initSchema() {
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      display_name TEXT NOT NULL,
      business_name TEXT NOT NULL DEFAULT '',
      role TEXT NOT NULL CHECK (role IN ('business_customer', 'internal_team', 'platform_admin')),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS sessions (
      id TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      csrf_token TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS brand_settings (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      app_name TEXT NOT NULL,
      tagline TEXT NOT NULL,
      primary_color TEXT NOT NULL,
      logo_path TEXT NOT NULL,
      support_email TEXT NOT NULL,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS services (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      category TEXT NOT NULL,
      delivery_type TEXT NOT NULL CHECK (delivery_type IN ('Self-Service', 'Managed', 'Automated')),
      description TEXT NOT NULL,
      whats_included TEXT NOT NULL DEFAULT '',
      required_inputs TEXT NOT NULL DEFAULT '',
      deliverable_summary TEXT NOT NULL DEFAULT '',
      revision_allowance INTEGER NOT NULL DEFAULT 1,
      price_cents INTEGER NOT NULL,
      turnaround_days INTEGER NOT NULL DEFAULT 3,
      is_active INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS service_orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      customer_id INTEGER NOT NULL REFERENCES users(id),
      service_id INTEGER NOT NULL REFERENCES services(id),
      assigned_to INTEGER REFERENCES users(id),
      intake_brief TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'Pending' CHECK (status IN ('Pending', 'In Progress', 'In Review', 'Revision Requested', 'Completed')),
      deliverable_note TEXT NOT NULL DEFAULT '',
      deliverable_path TEXT NOT NULL DEFAULT '',
      revision_count INTEGER NOT NULL DEFAULT 0,
      max_revisions INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS order_deliverables (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER NOT NULL REFERENCES service_orders(id) ON DELETE CASCADE,
      version INTEGER NOT NULL,
      submitted_by INTEGER REFERENCES users(id),
      note TEXT NOT NULL DEFAULT '',
      file_path TEXT NOT NULL DEFAULT '',
      review_status TEXT NOT NULL DEFAULT 'Pending Review' CHECK (review_status IN ('Pending Review', 'Approved', 'Revision Requested')),
      review_comment TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      reviewed_at TEXT
    );

    CREATE TABLE IF NOT EXISTS order_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER NOT NULL REFERENCES service_orders(id) ON DELETE CASCADE,
      actor_id INTEGER REFERENCES users(id),
      event_type TEXT NOT NULL,
      summary TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS campaigns (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      customer_id INTEGER NOT NULL REFERENCES users(id),
      title TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      objective TEXT NOT NULL DEFAULT '',
      target_audience TEXT NOT NULL DEFAULT '',
      start_date TEXT NOT NULL DEFAULT '',
      end_date TEXT NOT NULL DEFAULT '',
      target_platforms TEXT NOT NULL,
      schedule_window TEXT NOT NULL,
      display_budget_cents INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'Draft' CHECK (status IN ('Draft', 'Scheduled', 'Active', 'Completed')),
      deliverables TEXT NOT NULL DEFAULT '',
      mode TEXT NOT NULL DEFAULT 'simulated',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS social_posts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      post_group_id TEXT NOT NULL,
      campaign_id INTEGER REFERENCES campaigns(id) ON DELETE SET NULL,
      customer_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      social_account_id INTEGER REFERENCES social_accounts(id) ON DELETE SET NULL,
      target_platform TEXT NOT NULL,
      caption TEXT NOT NULL,
      media_path TEXT NOT NULL DEFAULT '',
      media_type TEXT NOT NULL DEFAULT '',
      platform_options_json TEXT NOT NULL DEFAULT '{}',
      planned_publish_at TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'Draft' CHECK (status IN ('Draft', 'In Review', 'Approved', 'Scheduled', 'Published', 'Failed')),
      external_post_id TEXT NOT NULL DEFAULT '',
      published_at TEXT,
      error_message TEXT NOT NULL DEFAULT '',
      mode TEXT NOT NULL DEFAULT 'simulated' CHECK (mode IN ('simulated', 'live')),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS social_accounts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      customer_id INTEGER NOT NULL REFERENCES users(id),
      platform TEXT NOT NULL,
      handle TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'Simulated Connected',
      connected_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS invoices (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      customer_id INTEGER NOT NULL REFERENCES users(id),
      order_id INTEGER REFERENCES service_orders(id),
      invoice_number TEXT NOT NULL UNIQUE,
      amount_cents INTEGER NOT NULL,
      status TEXT NOT NULL DEFAULT 'Paid (Simulated)',
      mode TEXT NOT NULL DEFAULT 'simulated',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS analytics_snapshots (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      campaign_id INTEGER NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
      snapshot_date TEXT NOT NULL,
      reach INTEGER NOT NULL DEFAULT 0,
      impressions INTEGER NOT NULL DEFAULT 0,
      engagement INTEGER NOT NULL DEFAULT 0,
      is_sample INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS oauth_states (
      state TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      flow TEXT NOT NULL DEFAULT 'instagram',
      code_verifier TEXT NOT NULL DEFAULT '',
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS oauth_pending_connections (
      selection_id TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      flow TEXT NOT NULL,
      accounts_encrypted TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS media_assets (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      customer_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
      purpose TEXT NOT NULL CHECK (purpose IN ('posts', 'campaigns', 'deliverables')),
      entity_id INTEGER,
      storage_provider TEXT NOT NULL DEFAULT 'local' CHECK (storage_provider IN ('imagekit', 'local')),
      imagekit_file_id TEXT NOT NULL DEFAULT '',
      url TEXT NOT NULL,
      file_path TEXT NOT NULL DEFAULT '',
      file_name TEXT NOT NULL DEFAULT '',
      file_size INTEGER NOT NULL DEFAULT 0,
      mime_type TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  // Additive migrations for existing SQLite databases
  ensureColumn('services', 'whats_included', "TEXT NOT NULL DEFAULT ''");
  ensureColumn('services', 'required_inputs', "TEXT NOT NULL DEFAULT ''");
  ensureColumn('services', 'deliverable_summary', "TEXT NOT NULL DEFAULT ''");
  ensureColumn('services', 'revision_allowance', 'INTEGER NOT NULL DEFAULT 1');
  ensureColumn('campaigns', 'description', "TEXT NOT NULL DEFAULT ''");
  ensureColumn('campaigns', 'objective', "TEXT NOT NULL DEFAULT ''");
  ensureColumn('campaigns', 'target_audience', "TEXT NOT NULL DEFAULT ''");
  ensureColumn('campaigns', 'start_date', "TEXT NOT NULL DEFAULT ''");
  ensureColumn('campaigns', 'end_date', "TEXT NOT NULL DEFAULT ''");
  // M7 additive migrations
  ensureColumn('social_accounts', 'mode', "TEXT NOT NULL DEFAULT 'simulated'");
  ensureColumn('social_accounts', 'external_account_id', "TEXT NOT NULL DEFAULT ''");
  ensureColumn('social_accounts', 'token_encrypted', "TEXT NOT NULL DEFAULT ''");
  ensureColumn('social_accounts', 'token_expires_at', 'TEXT');
  ensureColumn('social_accounts', 'token_status', "TEXT NOT NULL DEFAULT 'active'");
  ensureColumn('social_accounts', 'scopes_json', "TEXT NOT NULL DEFAULT '[]'");
  ensureColumn('social_accounts', 'settings_json', "TEXT NOT NULL DEFAULT '{}'");
  ensureColumn('social_accounts', 'last_synced_at', 'TEXT');
  ensureColumn('social_posts', 'idempotency_key', "TEXT NOT NULL DEFAULT ''");
  ensureColumn('social_posts', 'retry_count', 'INTEGER NOT NULL DEFAULT 0');
  ensureColumn('social_posts', 'last_attempt_at', 'TEXT');
  ensureColumn('social_posts', 'container_id', "TEXT NOT NULL DEFAULT ''");
  ensureColumn('social_posts', 'processing_state', "TEXT NOT NULL DEFAULT ''");
  ensureColumn('analytics_snapshots', 'platform', "TEXT NOT NULL DEFAULT ''");
  ensureColumn('analytics_snapshots', 'social_post_id', 'INTEGER');
  ensureColumn('analytics_snapshots', 'metric_category', "TEXT NOT NULL DEFAULT 'organic'");
  ensureColumn('analytics_snapshots', 'metric_source', "TEXT NOT NULL DEFAULT 'sample'");
  ensureColumn('analytics_snapshots', 'metrics_json', "TEXT NOT NULL DEFAULT '{}'");
  ensureColumn('analytics_snapshots', 'synced_at', 'TEXT');
  ensureColumn('oauth_states', 'flow', "TEXT NOT NULL DEFAULT 'instagram'");
  ensureColumn('oauth_states', 'code_verifier', "TEXT NOT NULL DEFAULT ''");
  ensureColumn('order_deliverables', 'deliverable_url', "TEXT NOT NULL DEFAULT ''");
  ensureColumn('order_deliverables', 'imagekit_file_id', "TEXT NOT NULL DEFAULT ''");
  migrateServiceOrdersIfNeeded();
}
