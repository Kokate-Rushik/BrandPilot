# BrandPilot — Revised System Architecture

## 1. Architectural Principles

- **Modular Monolith Preserved:** React.js (Vite) frontend + Node.js (`v26+`) Express REST API + SQLite (`node:sqlite`) + Local Filesystem (`./uploads/`).
- **Zero-Budget & Minimal Dependencies:** No new paid services or unnecessary npm packages; Meta Graph API / Google Ads HTTP calls use Node's built-in `fetch` and `node:crypto` (AES-256-GCM).
- **Dual-Mode Isolation:** All `simulated` demo workflows remain intact and explicitly badged, operating independently from `live` OAuth integrations.
- **White-Label Readiness:** Centralized `brand.config.json` + `brand_settings` table remain the single source of truth for branding (`#A6533D`).

---

## 2. Revised Entity Relationship Proposal (SQLite)

### Core Separation: Marketing Campaign vs. Social Post vs. Advertising Campaign

#### Milestone 6 Migration & Data Preservation Strategy (Approved Scope)
1. **`campaigns` (Additive Columns — Zero Data Loss):** Existing `campaigns` rows (`Spring Roast Launch (Demo)`, etc.), IDs, and `analytics_snapshots(campaign_id)` foreign keys are preserved untouched. `initSchema()` uses idempotent `PRAGMA table_info` checks (`ensureColumn`) to add `description`, `objective`, `target_audience`, `start_date`, and `end_date` with safe `''` defaults.
2. **`social_posts` (New Table):** Created via `CREATE TABLE IF NOT EXISTS social_posts (...)` with nullable `campaign_id` (`ON DELETE SET NULL`) and `social_account_id` (`ON DELETE SET NULL`) so existing campaigns and accounts remain intact.
3. **Idempotent Demo Seed Backfill:** `seedDatabase()` seeds initial `social_posts` linked to existing Campaign #1 only when `social_posts` is empty, avoiding duplicate campaign creation.

1. **`campaigns` (Marketing Campaign — Business Objective Container):**
   - `id`, `customer_id`, `title`, `description`, `objective`, `target_audience`, `target_platforms` (JSON), `start_date`, `end_date`, `status` (`Draft` | `Active` | `Paused` | `Completed`), `mode` (`simulated` | `live`), `last_synced_at`, `created_at`.
   - *Note:* Replaces the M3 single-purpose `campaigns` fields via additive migration while keeping existing seeded/demo campaigns working.

2. **`social_posts` (Organic Social Post — Independent per Destination):**
   - `id`, `post_group_id` (UUID linking multi-account posts created together in the Unified Composer), `campaign_id` (nullable FK -> `campaigns.id`), `customer_id` (FK -> `users.id`), `social_account_id` (nullable FK -> `social_accounts.id`), `target_platform` (`Facebook Pages` | `Instagram Business` | `LinkedIn`), `caption`, `media_path`, `media_type`, `platform_options_json` (e.g., IG post type: Feed/Reel/Carousel, FB link/CTA), `planned_publish_at`, `status` (`Draft` | `In Review` | `Approved` | `Scheduled` | `Published` | `Failed`), `external_post_id`, `published_at`, `error_message`, `mode` (`simulated` | `live`), `created_at`.
   - *Why separate records per destination:* Enables independent validation, platform-specific previews, independent publishing status, and clean partial-failure handling (e.g., Facebook succeeds while Instagram fails).

3. **`ad_campaigns` (Advertising Campaign — Paid Media, Separate from Organic):**
   - `id`, `campaign_id` (nullable FK -> `campaigns.id`), `ad_account_id` (nullable FK -> `ad_accounts.id`), `customer_id` (FK -> `users.id`), `platform` (`Meta Ads` | `Google Ads`), `external_campaign_id`, `name`, `objective`, `budget_cents`, `spend_cents`, `impressions`, `clicks`, `leads`, `status`, `mode` (`simulated` | `live_readonly`), `last_synced_at`, `created_at`.

4. **`social_accounts` (Organic Connected Accounts — Extended):**
   - Existing: `id`, `customer_id`, `platform`, `handle`, `status`, `connected_at`.
   - Proposed additions: `mode` (`simulated` | `live`), `external_account_id`, `token_encrypted` (AES-256-GCM), `token_expires_at`, `settings_json`, `last_synced_at`.

5. **`ad_accounts` (Paid Advertising Accounts — Separate Table):**
   - `id`, `customer_id`, `platform` (`Meta Ads` | `Google Ads`), `external_account_id`, `account_name`, `currency`, `status`, `token_encrypted`, `token_expires_at`, `mode` (`simulated` | `live_readonly`), `last_synced_at`.

6. **`analytics_snapshots` (Platform-Specific Metrics — Extended):**
   - Existing: `id`, `campaign_id`, `snapshot_date`, `reach`, `impressions`, `engagement`, `is_sample`.
   - Proposed additions: `platform`, `social_post_id` (nullable), `metric_category` (`organic` | `paid`), `metric_source` (`sample` | `meta_graph_api` | `ads_api`), `metrics_json` (platform-specific fields without conflation), `synced_at`.

7. **Future Customer Engagement Boundary (Not Implemented in M6–M8):**
   - Future tables (`engagement_threads`, `engagement_messages`, `leads`) will reference `social_accounts.id` and optionally `campaigns.id`, kept strictly isolated from `social_posts` and `ad_campaigns`.

---

## 3. Screen & Component Inventory

| Screen / Route | Existing Component(s) | Proposed Component(s) / Updates |
|---|---|---|
| Sign In & Register | `App.jsx` | Preserved (Stitch split-screen UI) |
| Customer — **Analytics** | `AnalyticsTab.jsx` | Upgrade to `AnalyticsView.jsx` (organic vs. paid tabs, platform-specific metric definitions, `Live` vs. `Sample` badges, `last_synced_at`) |
| Customer — **Reports** | *New* | `ReportsView.jsx` (date-range selector, campaign & account summary, organic/paid breakdown, future export placeholder) |
| Customer — **Planning** | *New* (replaces post list in `CampaignsTab.jsx`) | `PlanningView.jsx` (`Calendar` + `List` sub-tabs sharing `social_posts` + `UnifiedPostComposer.jsx` with multi-account selection, common/platform fields, and live previews) |
| Customer — **Campaigns** | `CampaignsTab.jsx` | Refactor to business-objective `MarketingCampaignsView.jsx` (links `social_posts` & `ad_campaigns` under one campaign) |
| Customer — **Ads** | *New* | `AdsView.jsx` (connect read-only/simulated ad accounts, view ad campaigns & spend/clicks/leads; write actions gated) |
| Customer — **Services & Orders** | `CustomerPortal.jsx` (`marketplace`, `orders`) | **Preserved** from M2 & M5 |
| Customer — **Accounts & Settings** | `SocialAccountsTab.jsx` + `profile` tab | `AccountsSettingsView.jsx` (sub-tabs: `Social Accounts` with expiry/reconnect + `BrandPilot Account Settings` with password change) |
| Customer — **Billing** | `CustomerPortal.jsx` (`billing`) | **Preserved** from M2 |
| Internal Team & Admin | `InternalOpsPortal.jsx`, `AdminPortal.jsx` | **Preserved** from M4 & M5 (plus internal staff read-only inspection of `social_posts`) |

---

## 4. Proposed API & Service Architecture

- **Existing Routes Preserved:** `/api/auth/*`, `/api/brand`, `/api/services`, `/api/customer/overview`, `/api/customer/orders*`, `/api/customer/invoices`, `/api/internal/*`, `/api/admin/*`.
- **New / Extended Routes:**
  - `POST /api/customer/account/password` — Authenticated password change (`bcrypt` verify + hash, CSRF-protected).
  - `GET/POST/PATCH/DELETE /api/customer/posts` & `POST /api/customer/posts/:id/publish` — Unified Post Composer CRUD + per-destination publishing (and `GET /api/internal/posts` for authorized staff inspection).
  - `GET /api/customer/reports` — Date-range & campaign comparative aggregation.
  - `GET /api/customer/ads/accounts` & `GET /api/customer/ads/campaigns` — Simulated / read-only ad account & campaign inspection.
  - `GET /api/oauth/meta/start` & `GET /api/oauth/meta/callback` — Meta OAuth flow (only active when `META_APP_ID` / `META_APP_SECRET` are configured).
- **Modular Service Adapters:**
  - `server/services/socialAdapter.js` — Dispatches `simulated` vs. `live` (`metaGraphAdapter.js`).
  - `server/services/adsAdapter.js` — Read-only Meta Marketing API / Google Ads API + simulated fallback.
  - `server/services/tokenCrypto.js` — AES-256-GCM encrypt/decrypt using `TOKEN_ENCRYPTION_KEY` from `.env`.

---

## 5. Platform Integration Feasibility & Dependency Assessment

| Platform | Priority | Official API & Permissions | Approval & Eligibility | Token Lifecycle & Hosting Constraints |
|---|---|---|---|---|
| **Facebook Pages** | Initial Live | Meta Graph API (`pages_manage_posts`, `pages_read_engagement`, `pages_show_list`) | Requires Meta Developer App + App Review + Business Verification for public/non-admin pages. | Long-lived Page access tokens (~60 days or non-expiring via long-lived user token); requires HTTPS OAuth callback URL. |
| **Instagram Professional** | Initial Live | Instagram API with Unified Login (`config_id` via Facebook Login for Business) + `graph.facebook.com` (`/{ig-user-id}/media`, `/media_publish`, `/insights`) | Must be Business/Creator account shared via Unified Login asset chooser; does **not** require a linked Facebook Page. Requires Meta App Review for external customers. | Uses Business Integration System User Access Token (inspected via `/debug_token` for actual `expires_at`); **Critical constraint:** `media` container creation requires a **publicly reachable HTTPS JPEG URL**. |
| **LinkedIn** | High (Future) | LinkedIn Posts / Community Management API | Partner/App approval required for organization & member publishing; restricted access. | OAuth 2.0 access tokens (60 days) + refresh tokens; keep Simulated until approved. |
| **WhatsApp Business** | Medium (Future) | WhatsApp Cloud API (Meta) | Business Verification + registered phone number + pre-approved message templates. | System User token; belongs to **Customer Engagement**, not organic post planning. |
| **YouTube** | Low (Future) | YouTube Data API v3 (`youtube.upload`, `yt-analytics.readonly`) | Google Cloud OAuth verification required for public video uploads; 10,000 quota units/day. | OAuth 2.0 refresh tokens; large video uploads impractical on zero-budget local/free tiers. |
| **Meta Ads & Google Ads** | Gated (M8) | Meta Marketing API (`ads_read` first); Google Ads API (Developer Token) | Read-only (`ads_read` / Google Test/Basic token) requires review; write/budget (`ads_management`) requires strict compliance. | **MVP Rule:** Read-only connection & analytics only; **no real ad spend or campaign creation** without explicit approval. |

---

## 6. Security & Zero-Budget Considerations

- **Security:** Session cookies (`HttpOnly`, `SameSite=Lax`), server-side RBAC, CSRF tokens on all mutations, ownership checks on `social_posts`, `campaigns`, `ad_accounts`, and `order_deliverables`, plus encrypted OAuth tokens at rest (`TOKEN_ENCRYPTION_KEY`).
- **Zero-Budget ($0.00):** Local SQLite, Vite/Node, and Meta/Google developer test/sandbox accounts cost `$0`. Live Instagram media publishing will require either a free Tier-2 CDN (Cloudinary/ImageKit) or a free tunnel URL during live demonstrations.
