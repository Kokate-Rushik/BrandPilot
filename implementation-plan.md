# BrandPilot — Implementation Plan & Roadmap

## 1. Completed & Verified Milestones (Milestones 1–5)

- **Milestone 1 (Complete):** Project foundation, `brand.config.json` white-label theming (`#A6533D`), SQLite schema & generic seed data, session auth (`bcryptjs`, HTTP-only cookies, CSRF, RBAC).
- **Milestone 2 (Complete):** Customer Overview, Services Marketplace, Order & Intake Brief submission, Simulated Checkout & Invoices (`INV-DEMO-*`), Business Profile.
- **Milestone 3 (Complete):** Simulated Campaign lifecycle, Simulated Social Accounts (`Facebook Pages`, `Instagram Business`, `LinkedIn`), Planned platform roadmap, Sample Analytics.
- **Milestone 4 (Complete):** Internal Operations Queue, local deliverable upload/download with type/size/ownership validation, live Admin white-label branding & service management, Google Stitch UI integration, QA bug fixes.
- **Milestone 5 (Complete):** Detailed Marketplace Service Info (`whats_included`, `required_inputs`, `deliverable_summary`, `revision_allowance`), versioned `order_deliverables`, customer Approve / Request Revision loop, `order_events` timeline, Internal Ops status/assignee filters & brief viewer.
- **Milestone 6 (Complete):** Revised Customer Navigation, `campaigns` vs. `social_posts` separation, Unified Organic Post Composer, Planning (`Calendar` & `List`), and Account Password Change.
- **Milestone 7 (Complete — Hardened, Live Meta Credentials Optional):** AES-256-GCM token encryption (`tokenCrypto.js` with strict >=16-char key validation), Meta Graph API `v24.0` (centralized `getGraphVersion()`) supporting **Instagram Unified Login (`config_id` + System User token + `/me/assigned_instagram_accounts`)** separately from **Facebook Pages OAuth (`/me/accounts`)**, OAuth session-bound single-use state, idempotent live publishing & retry tracking, live insights sync preserving `null` for unavailable metrics, and separated `Analytics` vs. `Reports` views (`CSV` export).

---

## 2. Remaining Architecture Revision Roadmap (Pending User Approval)

> **Boundary Notice:** Milestones 6–8 are **Proposed — Pending Approval**. Do not modify application code or apply migrations until explicitly authorized.

### Milestone 6 — Customer Navigation Restructure, Data Model Separation & Unified Organic Post Composer
**Priority:** Essential Client-Ready  
- **Database Migrations:**
  - Extend `campaigns` as business-objective containers (`description`, `objective`, `target_audience`, `start_date`, `end_date`).
  - Create `social_posts` table (supporting `post_group_id`, `campaign_id`, `social_account_id`, `target_platform`, `caption`, `media_path`, `platform_options_json`, `planned_publish_at`, `status`: `Draft` | `In Review` | `Approved` | `Scheduled` | `Published` | `Failed`, `mode`: `simulated` | `live`).
- **Backend APIs:**
  - `GET/POST/PATCH/DELETE /api/customer/posts` + `POST /api/customer/posts/:id/publish` (simulated publishing + partial failure handling per destination) + `GET /api/internal/posts` (staff inspection).
  - `POST /api/customer/account/password` (password change in BrandPilot Account Settings).
- **Frontend UI:**
  - Reorganize Customer Portal navigation to: **Analytics**, **Reports**, **Planning** (`Calendar` & `List`), **Campaigns**, **Ads**, **Services & Orders**, **Accounts & Settings** (`Social Accounts` & `BrandPilot Account Settings`), **Billing**.
  - Build **Unified Organic Post Composer** (multi-account selection, common inputs, platform-specific inputs/validation, per-destination previews, independent post creation).
- **Verification:** `test-m6.js` verifying data model separation, multi-destination post creation, partial failure handling, Calendar/List shared state, password change, and `M1–M5` regression pass.

### Milestone 7 — Facebook Pages & Instagram Professional Live Adapter + Analytics vs. Reports
**Priority:** Essential Client-Ready (Live Meta publishing gated by Meta Developer App credentials)  
- **Database Migrations:**
  - Extend `social_accounts` (`mode`, `external_account_id`, `token_encrypted`, `token_expires_at`, `settings_json`, `last_synced_at`).
  - Extend `analytics_snapshots` (`platform`, `social_post_id`, `metric_category`, `metric_source`, `metrics_json`, `synced_at`).
- **Backend APIs & Services:**
  - `server/services/tokenCrypto.js` (AES-256-GCM encryption via `TOKEN_ENCRYPTION_KEY`).
  - `server/services/metaGraphAdapter.js` (OAuth start/callback, Page & IG Business publishing, metric sync; `simulated` mode preserved separately).
  - `GET /api/customer/reports` (date-range comparison & campaign rollup service).
- **Frontend UI:**
  - Upgrade `AnalyticsView.jsx` (platform-specific metric definitions, `Live` vs. `Sample` separation, `last_synced_at` display).
  - Build `ReportsView.jsx` (date-range comparisons, organic/paid/campaign summaries, future export placeholder).
  - Add token expiry & reconnect status in `Social Accounts`.
- **Verification:** `test-m7.js` (unit/mocked Meta Graph API adapter tests + simulated mode tests + report aggregation checks).

### Milestone 8 — Paid Advertising Module (`Ads`: Simulated + Read-Only Meta/Google Ads)
**Priority:** Conditional / Gated (Requires explicit approval; **no live ad spend or campaign creation**)  
- **Database Migrations:** Create `ad_accounts` and `ad_campaigns` (linked optionally to `campaigns.id`).
- **Backend & Frontend:** `adsAdapter.js` + `AdsView.jsx` supporting simulated ad performance and read-only ad account connection/metrics (`spend`, `impressions`, `clicks`, `leads`, `CPL`). Write/budget mutations remain disabled until verified API access and explicit user approval.

---

## 3. Post-MVP / Future Enhancements (Separate Approval Required)

1. **Customer Engagement Capability:** Social Inbox, comment/DM management, WhatsApp Business Cloud API, lead capture & follow-up tracking.
2. **Additional Organic Platforms:** LinkedIn (High priority, pending Community Management API approval), YouTube Data API v3 (Low priority).
3. **Report Exports & Live Billing:** PDF/CSV report downloads, Stripe/Razorpay live payment webhooks.
4. **Production Cloud Hosting & Multi-Tenancy:** Persistent cloud DB/storage migration and `tenant_id` scoping if demanded.
