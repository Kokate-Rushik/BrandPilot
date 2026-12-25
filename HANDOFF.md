# BrandPilot — Project Handoff Document

> **Continuously Maintained Handoff:** Read this document completely before modifying code, schemas, OAuth configurations, or deployment settings. Update Section 1 (*Latest Update*), Section 2 (*Current Project Status*), Section 3 (*Development History*), Section 8 (*Testing & Verification*), and Section 11 (*Pending Work & Roadmap*) whenever meaningful work is completed.

---

## 1. Latest Update

- **Date:** 2026-12-25
- **Current Milestone:** **Milestone FB-1 (Facebook Pages OAuth & Page Discovery)** — implemented and verified with automated tests; awaiting real-world Facebook Page connection verification and user approval before starting **FB-2**.
- **Latest Implemented Changes (uncommitted on `feature/facebook-publishing`):**
  - Added optional `META_FB_CONFIG_ID` support in [metaGraphAdapter.js](file:///d:/VV/Demo%20Projects/BrandPilot/server/services/metaGraphAdapter.js) (`isFacebookBusinessLoginConfigured()`, `buildMetaAuthUrl`), keeping `META_CONFIG_ID` strictly exclusive to Instagram Unified Login.
  - Updated `exchangeFacebookPagesCode()` to query `GET /me/accounts?fields=id,name,access_token,category,tasks` (isolated from Instagram accounts), enforce strict `CREATE_CONTENT` task eligibility (`MANAGE` alone is not accepted), and inspect Page Access Token metadata via `/debug_token`.
  - Updated [metaOAuth.js](file:///d:/VV/Demo%20Projects/BrandPilot/server/routes/metaOAuth.js) to expose `canPublish`, `tasks`, and `category` in `GET /api/oauth/meta/pending/:selectionId` and reject `POST /api/oauth/meta/connect` (`400`) for Pages lacking `CREATE_CONTENT`.
  - Updated [SocialAccountsTab.jsx](file:///d:/VV/Demo%20Projects/BrandPilot/client/src/components/SocialAccountsTab.jsx) to disable selection and display `Missing CREATE_CONTENT` for ineligible Pages, and updated [AdminPortal.jsx](file:///d:/VV/Demo%20Projects/BrandPilot/client/src/components/AdminPortal.jsx) Integration Diagnostics + [.env.example](file:///d:/VV/Demo%20Projects/BrandPilot/.env.example).
  - Created [test-fb-pages.js](file:///d:/VV/Demo%20Projects/BrandPilot/server/test-fb-pages.js).
- **Latest Test Results (run after FB-1 edits on 2026-12-25):**
  - `node server/test-fb-pages.js` — Passed (`META_FB_CONFIG_ID` isolation, `CREATE_CONTENT` validation, token lifecycle).
  - `node server/test-ig-container-polling.js` — Passed (`11/11` scenarios).
  - `node server/test-ig-transform.js` — Passed.
  - `npm run test:m1` through `npm run test:m7` — All passed.
  - `node server/test-qa-regressions.js` — Passed.
  - `npm run build` — Passed (`vite v6.4.6`, `38 modules transformed`).
- **Current Blockers / Manual Actions Required:**
  - `META_FB_CONFIG_ID` is not set in local `.env` (fallback to classic `FB_PAGE_SCOPES` is active when unset; if Meta Login for Business requires a Configuration ID under *Manage everything on your Page*, add `META_FB_CONFIG_ID` to `.env` without modifying `META_CONFIG_ID`).
  - Real-world Facebook Page OAuth connection test by the project owner has not yet been completed.
- **Immediate Next Action:** Complete real-world Facebook Page connection verification on `feature/facebook-publishing` (metadata-only DB verification, no live publishing), then await explicit user approval before starting **FB-2**.

---

## 2. Current Project Status

- **Project Overview & Purpose:** BrandPilot is a brand-neutral, white-label-ready social media marketing and campaign management SaaS platform supporting three user roles: Business Customer, Internal Team, and Platform Admin.
- **Current Git Branch:** `feature/facebook-publishing` (branched from `6165690`)
- **Latest Stable Commit:** `6165690` (`2026-12-25`, `feat: verify end-to-end Instagram publishing` on `main`)
- **Current Development Milestone:** Facebook Pages Integration — **FB-1** (OAuth & Discovery) implemented; **FB-2** (Facebook Page text/link/image publishing + `permalink_url`) and **FB-3** (live verification) pending approval.
- **Completed & Verified Features:**
  - **M1–M5 Core Platform:** White-label configuration (`brand.config.json` + `brand_settings`), session cookie auth + CSRF + RBAC, Services Marketplace with intake briefs and simulated checkout/invoices, Internal Ops fulfillment queue with versioned deliverables and revision loops, and simulated social profiles/campaigns/sample analytics.
  - **M6 Product Revision:** Separation of `campaigns` (business objectives) from `social_posts` (per-destination organic posts), Unified Organic Post Composer with media upload and platform previews, Weekly Time-Grid Calendar + List views, and BrandPilot account profile/password management.
  - **M7 Live Meta & Analytics/Reports Separation:** Instagram Unified Login (`config_id`), PKCE (`S256`), single-use OAuth `state`, encrypted token storage (`AES-256-GCM`), account selection modal, Analytics vs. Reports separation (`Sample Data` vs. `Live Meta`, null-safe `Unavailable` metrics, CSV export), and Google Stitch UI integrations (Sign-In, Overview, Marketplace, Social Accounts 3-column grid, Analytics, Reports).
  - **ImageKit DAM & Instagram Publishing (Live-Verified):** ImageKit folder routing (`/BrandPilot_Post_DAM/posts/`, `/campaigns/`, `/deliverables/`), `f-jpg,q-85` JPEG transformation (with `bg-FFFFFF` for transparent PNGs), `GET` JPEG signature validation, `content_publishing_limit` check, Instagram container status polling (`IN_PROGRESS` / `FINISHED` / `PUBLISHED` / `ERROR` / `EXPIRED`), and end-to-end live Instagram post publication.
- **Under Development (on `feature/facebook-publishing`):**
  - Facebook Pages OAuth & `CREATE_CONTENT` eligibility validation (**FB-1**; automated tests pass, live connection pending).
- **Pending / Planned Features:**
  - **FB-2 / FB-3:** Facebook Page publishing (`POST /{page-id}/feed`, `POST /{page-id}/photos`), `permalink_url` retrieval, and live Facebook Page verification.
  - **Milestone 8 / Future:** Paid Advertising (`Ads`), LinkedIn, WhatsApp Business, YouTube, X, Pinterest, TikTok, and Customer Engagement / Social Inbox.
- **Known Limitations:**
  - SQLite (`node:sqlite` at `./data/brandpilot.db`) on Render's free tier is ephemeral across restarts/redeploys unless a Persistent Disk (`DB_PATH`, `MEDIA_DIR`) or external DB is provisioned.
  - Meta App Review (Advanced Access) is required before external non-tester users can connect Instagram or Facebook Pages in production.
  - `Ads`, `LinkedIn`, `YouTube`, and `X` remain disabled (`Coming Soon` / `Planned`).

---

## 3. Development History (Newest First)

- **2026-12-25 — Milestone FB-1: Facebook Pages OAuth & `CREATE_CONTENT` Validation** *(Uncommitted on `feature/facebook-publishing`)*
  - Added optional `META_FB_CONFIG_ID` isolation (preserving `META_CONFIG_ID` for Instagram), `/me/accounts?fields=id,name,access_token,category,tasks`, strict `CREATE_CONTENT` task enforcement, `/debug_token` Page Access Token inspection, and `Missing CREATE_CONTENT` UI gating.
  - Key files: [metaGraphAdapter.js](file:///d:/VV/Demo%20Projects/BrandPilot/server/services/metaGraphAdapter.js), [metaOAuth.js](file:///d:/VV/Demo%20Projects/BrandPilot/server/routes/metaOAuth.js), [SocialAccountsTab.jsx](file:///d:/VV/Demo%20Projects/BrandPilot/client/src/components/SocialAccountsTab.jsx), [AdminPortal.jsx](file:///d:/VV/Demo%20Projects/BrandPilot/client/src/components/AdminPortal.jsx), [test-fb-pages.js](file:///d:/VV/Demo%20Projects/BrandPilot/server/test-fb-pages.js).
  - Status: Automated tests passed; real-world Facebook Page connection pending.

- **2026-12-25 — Instagram Publishing Audit, `content_publishing_limit`, Container Polling, & ImageKit DAM** *(Commit `6165690`: `feat: verify end-to-end Instagram publishing`)*
  - Added `@imagekit/nodejs` integration ([imagekitService.js](file:///d:/VV/Demo%20Projects/BrandPilot/server/services/imagekitService.js)) routing uploads to `/BrandPilot_Post_DAM/{posts,campaigns,deliverables}/`, persisting `media_assets` in SQLite, and exposing backend-only asset listing/deletion.
  - Added [mediaPreparation.js](file:///d:/VV/Demo%20Projects/BrandPilot/server/services/mediaPreparation.js) for Instagram-only ImageKit JPEG transformation (`f-jpg,q-85`, plus `bg-FFFFFF` when PNG transparency is detected) and `GET` validation (`200`, `image/jpeg`, `0xFF 0xD8 0xFF`, `<= 8 MB`, `ik-error` surfacing).
  - Fixed `IN_PROGRESS` container handling in [metaGraphAdapter.js](file:///d:/VV/Demo%20Projects/BrandPilot/server/services/metaGraphAdapter.js) & [posts.js](file:///d:/VV/Demo%20Projects/BrandPilot/server/routes/posts.js): persists `container_id` + `processing_state`, polls `GET /{containerId}?fields=status_code,status` (60s interval, 5m window), checks `GET /{igId}/content_publishing_limit`, and updates [PlanningView.jsx](file:///d:/VV/Demo%20Projects/BrandPilot/client/src/components/PlanningView.jsx) status UI.
  - Verified live end-to-end Instagram publishing against `@r.g13_9_06` (`17841447294483044`) and live ImageKit upload/retrieval/cleanup.

- **2026-12-23 — Login Cleanup & Demo Account Configuration** *(Commit `d89c4d4`)*
  - Removed Quick-Login buttons and displayed demo passwords from [App.jsx](file:///d:/VV/Demo%20Projects/BrandPilot/client/src/App.jsx); retained standard email/password sign-in and registration for the three seeded roles.

- **2026-12-23 — Stitch Analytics & Reports Redesign** *(Commit `507e41b`)*
  - Implemented Google Stitch designs in [AnalyticsView.jsx](file:///d:/VV/Demo%20Projects/BrandPilot/client/src/components/AnalyticsView.jsx), [ReportsView.jsx](file:///d:/VV/Demo%20Projects/BrandPilot/client/src/components/ReportsView.jsx), and [index.css](file:///d:/VV/Demo%20Projects/BrandPilot/client/src/index.css) with interactive SVG trend chart, channel comparison, executive KPIs, campaign completion bars, and CSV export.

- **2026-12-23 — Render + Netlify Deployment Prep & Social Accounts 3-Column Grid** *(Commits `edad9e3`, `997cd79`)*
  - Added [netlify.toml](file:///d:/VV/Demo%20Projects/BrandPilot/netlify.toml) proxying `/api/*`, `/demo-assets/*`, and `/media/*` to Render (`brandpilot-api-xwsc.onrender.com`), configured `0.0.0.0` binding, `trust proxy`, `FRONTEND_URL` CORS/callback redirects, and `engines.node >= 22.13.0` in [package.json](file:///d:/VV/Demo%20Projects/BrandPilot/package.json).
  - Refactored [SocialAccountsTab.jsx](file:///d:/VV/Demo%20Projects/BrandPilot/client/src/components/SocialAccountsTab.jsx) into a 3-column Metricool-inspired grid with fixed-height cards and compact OAuth account-selection modal.

- **Milestone 7 — Live Meta OAuth (Instagram Unified Login + Separate FB Pages) & Analytics/Reports Separation**
  - Implemented `config_id` Instagram Unified Login (`/me/assigned_instagram_accounts`), PKCE `S256`, `oauth_states`, `oauth_pending_connections`, `tokenCrypto.js` (`AES-256-GCM`), Meta Graph `v24.0` (upgraded from `v21.0` per decision `REV-004`), and separated [AnalyticsView.jsx](file:///d:/VV/Demo%20Projects/BrandPilot/client/src/components/AnalyticsView.jsx) / [ReportsView.jsx](file:///d:/VV/Demo%20Projects/BrandPilot/client/src/components/ReportsView.jsx).

- **Milestone 6 — Architecture Revision (Campaigns vs. Posts, Unified Composer, Weekly Calendar)**
  - Separated `campaigns` from `social_posts`, built [UnifiedPostComposer.jsx](file:///d:/VV/Demo%20Projects/BrandPilot/client/src/components/UnifiedPostComposer.jsx) and [PlanningView.jsx](file:///d:/VV/Demo%20Projects/BrandPilot/client/src/components/PlanningView.jsx) (Weekly Time-Grid Calendar + List), and reorganized Customer Portal navigation (`REV-001`–`REV-003`).

- **Milestones 1–5 — Core MVP Foundation & Stitch Frontend Integration**
  - Implemented auth/RBAC/CSRF ([auth.js](file:///d:/VV/Demo%20Projects/BrandPilot/server/auth.js)), white-label config ([brand.js](file:///d:/VV/Demo%20Projects/BrandPilot/server/brand.js)), SQLite schema ([db.js](file:///d:/VV/Demo%20Projects/BrandPilot/server/db.js)), Services Marketplace + simulated checkout ([customer.js](file:///d:/VV/Demo%20Projects/BrandPilot/server/routes/customer.js), [paymentAdapter.js](file:///d:/VV/Demo%20Projects/BrandPilot/server/services/paymentAdapter.js)), Internal Ops versioned deliverables & revision loop ([operations.js](file:///d:/VV/Demo%20Projects/BrandPilot/server/routes/operations.js)), and Stitch UI integration.

---

## 4. Technology Stack & Architecture

- **Frontend:** React `19.0.0` + Vite `6.2.0` (`client/`), custom CSS design system in [index.css](file:///d:/VV/Demo%20Projects/BrandPilot/client/src/index.css) (Terracotta `#A6533D`, warm off-white `#F7F5F2`, charcoal sidebar `#1C1917`, `Crimson Pro` / `Lato` / `Spline Sans Mono`).
- **Backend:** Node.js (`>=22.13.0`, ESM) + Express `5.1.0` modular monolith ([server/index.js](file:///d:/VV/Demo%20Projects/BrandPilot/server/index.js)).
- **Database:** Built-in `node:sqlite` (`DatabaseSync`) with additive `ensureColumn` migrations ([db.js](file:///d:/VV/Demo%20Projects/BrandPilot/server/db.js)) and idempotent seeding ([seed.js](file:///d:/VV/Demo%20Projects/BrandPilot/server/seed.js)).
- **Authentication & Roles:** Session-based HTTP-only cookies (`bp_session`), `bcryptjs` password hashing, `X-CSRF-Token` validation, and server-side RBAC for `business_customer`, `internal_team`, and `platform_admin`.
- **Media & File Storage:** ImageKit DAM (`@imagekit/nodejs` `7.15.0`) with local `./uploads/` and `./uploads/media/` fallback when ImageKit env vars are absent.
- **External APIs:** Meta Graph API `v24.0` (native `fetch`), ImageKit Upload/Assets/Folders/Files APIs.
- **Hosting:** Render (Express API) + Netlify (React/Vite SPA + `/api/*` reverse proxy via [netlify.toml](file:///d:/VV/Demo%20Projects/BrandPilot/netlify.toml)).
- **Major Data Flows:**
  1. Browser (`https://<NETLIFY_DOMAIN>` or `http://localhost:5173`) sends same-origin `/api/*` requests → Netlify/Vite proxies to Express (`:3001`), preserving `bp_session` cookie.
  2. OAuth: `/api/oauth/meta/start` → Meta Dialog → `/api/oauth/meta/callback` → `oauth_pending_connections` → `/?meta_select=...` → `POST /api/oauth/meta/connect` → encrypted `social_accounts`.
  3. Media & IG Publishing: `POST /api/customer/media` → ImageKit `/BrandPilot_Post_DAM/posts/` → `media_assets` → `POST /api/customer/posts/:id/publish` → `prepareMediaForPlatform` (`?tr=f-jpg,q-85`) → `checkContentPublishingLimit` → `POST /{igId}/media` → poll `GET /{containerId}` → `POST /{igId}/media_publish`.

---

## 5. Integrations

### Meta / Instagram (Live-Verified)
- **Configuration:** Instagram API with Unified Login (`META_CONFIG_ID` + `override_default_response_type=true`, no inline `scope`). Must NEVER share `META_CONFIG_ID` with Facebook Pages.
- **Permissions:** Granted on tested account `@r.g13_9_06` (`17841447294483044`): `instagram_basic`, `instagram_manage_comments`, `instagram_content_publish`, `instagram_manage_messages`.
- **Token Type & Storage:** Business Integration System User Access Token inspected via `/debug_token`, encrypted with `AES-256-GCM` in `social_accounts.token_encrypted`.
- **Publishing & Container Polling:** `prepareMediaForPlatform()` transforms non-JPEG ImageKit assets (`?tr=f-jpg,q-85`, adding `bg-FFFFFF` for transparent PNGs), verifies `GET` `200` + `image/jpeg` + JPEG magic bytes `0xFF 0xD8 0xFF` + `<= 8 MB`, checks `GET /{igId}/content_publishing_limit` (`100` posts / `86400s`), creates container (`POST /{igId}/media`), persists `container_id` & `processing_state`, polls `GET /{containerId}?fields=status_code,status` (every 60s up to 5m; handles `IN_PROGRESS`, `FINISHED`, `PUBLISHED`, `ERROR`, `EXPIRED`), and publishes via `POST /{igId}/media_publish`.
- **Live Status:** Verified end-to-end on `2026-12-25` (published to `@r.g13_9_06`, `externalPostId: 18619498099071771`).

### Meta / Facebook Pages (FB-1 Implemented, FB-2/FB-3 Pending)
- **Use Case:** Separate Meta Dashboard use case *Manage everything on your Page* (`pages_show_list`, `pages_read_engagement`, `pages_manage_posts`, currently **Ready for testing**).
- **Configuration:** Optional `META_FB_CONFIG_ID` for Facebook Login for Business (`flow=facebook`); falls back to `FB_PAGE_SCOPES` when `META_FB_CONFIG_ID` is unset. `META_FB_CONFIG_ID` is currently unset in `.env`.
- **FB-1 Implemented:** Page discovery via `GET /me/accounts?fields=id,name,access_token,category,tasks`, strict `CREATE_CONTENT` check (`MANAGE` is not treated as equivalent), Page Access Token inspection via `/debug_token`, UI gating (`Missing CREATE_CONTENT`), and `POST /api/oauth/meta/connect` enforcement.
- **Pending FB-2 / FB-3:** `POST /{page-id}/feed` (`message`, `link`), `POST /{page-id}/photos`, `GET /{post-id}?fields=id,permalink_url`, `permalink_url` persistence/UI display, and live Page connection + publishing tests.

### ImageKit (`@imagekit/nodejs` `7.15.0`)
- **Folders:** Existing root `/BrandPilot_Post_DAM` with required subfolders `/posts/`, `/campaigns/`, `/deliverables/` ([imagekitService.js](file:///d:/VV/Demo%20Projects/BrandPilot/server/services/imagekitService.js)). Do NOT create duplicate root folders or extra subfolders.
- **Workflows:** Uploads via `client.files.upload` (`useUniqueFileName: true`), verifies `filePath` starts with expected folder, persists `media_assets` in SQLite (DB-first retrieval via `GET /api/customer/media`), and provides backend-only `GET /api/internal/imagekit/assets` (paginated) & `DELETE` endpoints.
- **Limits & Validation:** `posts.js` enforces JPEG/PNG/WebP/MP4 and `8 MB` max; ImageKit upload failures return `502` without silently falling back to local disk when ImageKit is configured; DB persistence failures after upload return `500` with `fileId`.

### Other Integrations
- **Simulated Payments ([paymentAdapter.js](file:///d:/VV/Demo%20Projects/BrandPilot/server/services/paymentAdapter.js)):** Generates `Paid (Simulated)` invoices (`INV-DEMO-...`) with no real payment gateway.
- **Simulated Social & Planned Platforms ([socialAdapter.js](file:///d:/VV/Demo%20Projects/BrandPilot/server/services/socialAdapter.js)):** Simulated publishing/sample analytics remain strictly isolated (`mode = 'simulated'`, `is_sample = 1`) from live Meta (`mode = 'live'`, `is_sample = 0`).

---

## 6. Database & Storage

- **Engine & Path:** SQLite via `node:sqlite` (`DB_PATH`, default `./data/brandpilot.db`). Auto-initializes and seeds via `seedDatabase()` on app boot.
- **Core Tables ([db.js](file:///d:/VV/Demo%20Projects/BrandPilot/server/db.js)):**
  - `brand_settings`, `users`, `sessions`
  - `services`, `service_orders`, `order_deliverables` (includes `deliverable_url`, `imagekit_file_id`), `order_events`, `invoices`
  - `campaigns` (business objectives) & `social_posts` (per-destination organic posts; includes additive `idempotency_key`, `retry_count`, `last_attempt_at`, `container_id`, `processing_state`)
  - `social_accounts` (includes `mode`, `external_account_id`, `token_encrypted`, `token_expires_at`, `token_status`, `scopes_json`, `settings_json`, `last_synced_at`)
  - `analytics_snapshots` (includes `is_sample`, `platform`, `metric_category`, `metric_source`, `metrics_json`, `synced_at`)
  - `oauth_states` (`state`, `user_id`, `flow`, `code_verifier`, `expires_at`) & `oauth_pending_connections` (`selection_id`, `user_id`, `flow`, `accounts_encrypted`, `expires_at`)
  - `media_assets` (`customer_id`, `purpose`, `entity_id`, `storage_provider`, `imagekit_file_id`, `url`, `file_path`, `file_name`, `file_size`, `mime_type`)
- **Compatibility:** All schema additions use idempotent `ensureColumn()` or `CREATE TABLE IF NOT EXISTS` so existing databases upgrade without data loss.

---

## 7. Authentication, Security & Permissions

- **Auth & Sessions ([auth.js](file:///d:/VV/Demo%20Projects/BrandPilot/server/auth.js)):** `POST /api/auth/login` & `/api/auth/register` verify/hash passwords with `bcryptjs` (cost `10`), generate `32`-byte random `sessionId` and `24`-byte `csrfToken`, and set `bp_session` (`HttpOnly; Path=/; SameSite=Lax`, plus `; Secure` when `COOKIE_SECURE=true`).
- **RBAC & CSRF:** All mutations require `X-CSRF-Token` matching the session. Every customer endpoint enforces `customer_id = req.user.id` (or `platform_admin` where explicitly allowed); `internal_team` and `platform_admin` are gated via `requireRole(...)`.
- **OAuth Security ([metaOAuth.js](file:///d:/VV/Demo%20Projects/BrandPilot/server/routes/metaOAuth.js)):** Cryptographic `state` (single-use, 10m TTL, session-bound `row.user_id === req.user.id`), PKCE `S256` (`code_verifier` / `code_challenge`), strict `META_REDIRECT_URI` HTTP/HTTPS validation, encrypted `oauth_pending_connections` (single-use, 10m TTL), and best-effort `DELETE /me/permissions` revocation on disconnect.
- **Token Encryption ([tokenCrypto.js](file:///d:/VV/Demo%20Projects/BrandPilot/server/services/tokenCrypto.js)):** `AES-256-GCM` using SHA-256 of `TOKEN_ENCRYPTION_KEY` (minimum 16 chars). Tokens and `META_APP_SECRET` are never selected in `GET /api/customer/social-accounts` or exposed in responses/logs (`redactSecrets()`).
- **File Validation:** Media uploads validate MIME (`image/jpeg`, `image/png`, `image/webp`, `video/mp4`) and size (`<= 8 MB`); deliverables validate extension (`.txt`, `.md`, `.json`), size (`<= 64 KB`), and `path.resolve` traversal guards.

---

## 8. Testing & Verification

- **Available Commands:**
  - `npm run test:m1` – `npm run test:m7`: Milestone 1–7 integration & security suites.
  - `node server/test-qa-regressions.js`: QA regression checks.
  - `node server/test-fb-pages.js`: Facebook Pages FB-1 mocked OAuth, `META_FB_CONFIG_ID` isolation, `CREATE_CONTENT`, and token lifecycle tests.
  - `node server/test-ig-container-polling.js`: 11 mocked Instagram container polling & `content_publishing_limit` scenarios.
  - `node server/test-ig-transform.js`: Mocked ImageKit JPEG transformation, PNG transparency, `ik-error`, and size/Content-Type checks.
  - `node --env-file-if-exists=.env server/test-imagekit.js`: **Live** ImageKit folder discovery, upload, public GET, DB persistence, paginated listing, and cleanup test.
  - `npm run build`: Production Vite build (`client/dist`).
- **Mocked vs. Live-Verified Status:**
  - **Live-Verified:** ImageKit DAM (`/BrandPilot_Post_DAM/{posts,campaigns,deliverables}/`), Instagram Unified Login connection (`@r.g13_9_06`), `content_publishing_limit`, ImageKit JPEG transform delivery, and live Instagram post publishing (`6165690`).
  - **Mocked Only (Not Yet Live-Verified):** Facebook Pages OAuth with `META_FB_CONFIG_ID` / real Page selection, Facebook Page publishing (not yet implemented in FB-2), and Render + Netlify production OAuth callback end-to-end.

---

## 9. Environment & Development Setup

- **Runtime:** Node.js `>= 22.13.0` (verified on `v26.15.0`).
- **Install & DB Init:**
  ```powershell
  npm install
  npm --prefix client install
  npm run db:init
  ```
- **Run Locally:**
  - Backend (port `3001`, auto-loads `.env`): `npm run server`
  - Frontend (port `5173`, proxies `/api`, `/demo-assets`, `/media` to `127.0.0.1:3001`): `npm run client`
- **Environment Variables ([.env.example](file:///d:/VV/Demo%20Projects/BrandPilot/.env.example)):**
  - Core: `PORT`, `DB_PATH`, `SESSION_TTL_HOURS`, `COOKIE_SECURE`, `FRONTEND_URL`, `VITE_ALLOWED_HOSTS`
  - Meta OAuth: `META_APP_ID`, `META_APP_SECRET`, `META_CONFIG_ID` (Instagram only), `META_FB_CONFIG_ID` (optional, Facebook Pages only), `META_REDIRECT_URI`, `META_GRAPH_VERSION` (`v24.0`), `TOKEN_ENCRYPTION_KEY`
  - ImageKit: `IMAGEKIT_PUBLIC_KEY`, `IMAGEKIT_PRIVATE_KEY`, `IMAGEKIT_URL_ENDPOINT`

---

## 10. Deployment & Git Workflow

- **Production Architecture:**
  - **Backend (Render):** Start command `npm start` (`node server/index.js`), binds `0.0.0.0:$PORT`, health check `/api/health`, `trust proxy = 1`.
  - **Frontend (Netlify):** Configured via [netlify.toml](file:///d:/VV/Demo%20Projects/BrandPilot/netlify.toml) (`npm --prefix client ci && npm --prefix client run build`, publish `client/dist`), proxying `/api/*`, `/demo-assets/*`, and `/media/*` to `https://brandpilot-api-xwsc.onrender.com/...` (`status = 200`, `force = true`) so Netlify + API share one public origin.
- **Auto Deploy Status:** Project owner reported Auto Deploy is disabled on Render and automatic publishing is disabled on Netlify during `feature/facebook-publishing` work *(not directly verified in dashboards)*.
- **Git Workflow:**
  - Stable Instagram baseline on `main`: `6165690` (`feat: verify end-to-end Instagram publishing`).
  - Active feature work on `feature/facebook-publishing`. Never force-push or rewrite `main`.

---

## 11. Pending Work & Roadmap

### Required Work
1. **Verify Real-World Facebook Page Connection (FB-1):** Test connecting a real Facebook Page via BrandPilot (metadata-only verification; configure `META_FB_CONFIG_ID` if Meta Dashboard requires Business Login `config_id` for *Manage everything on your Page*).
2. **Implement Milestone FB-2 (Awaiting Approval):** Facebook Pages publishing (`POST /{page-id}/feed` for text/links, `POST /{page-id}/photos` for images using original ImageKit URLs, `GET /{post-id}?fields=id,permalink_url`, additive `permalink_url` column, and UI display).
3. **Implement Milestone FB-3 (Awaiting Approval):** Comprehensive Facebook publishing tests + live Page publish verification (with explicit authorization).
4. **Production Meta App Review & Persistent Storage:** Submit Meta App Review for Advanced Access and decide on Render Persistent Disk / PostgreSQL migration before customer rollout.

### Optional Future Enhancements (Post-MVP / M8+)
- Paid Advertising module (`Ads`: Meta Ads / Google Ads read-only first, `REV-005`).
- LinkedIn, WhatsApp Business, YouTube, X, Pinterest, TikTok integrations.
- Customer Engagement / Social Inbox.

---

## 12. Instructions for the Next Agent

1. **Read `HANDOFF.md`, `AGENTS.md`, `planning.md`, `architecture.md`, and `decision-register.md` before modifying any code.**
2. **Verify Git state first:** Run `git branch -a` and `git status --short`. Confirm you are on `feature/facebook-publishing` and do not modify commit `6165690` on `main`.
3. **Verify code directly:** Inspect actual source files rather than assuming documentation is current.
4. **Protect verified workflows:**
   - Do NOT alter Instagram Unified Login (`META_CONFIG_ID`), Instagram ImageKit JPEG transformation (`mediaPreparation.js`), or Instagram container polling unless fixing a verified bug.
   - Keep `META_FB_CONFIG_ID` separate from `META_CONFIG_ID`.
   - Preserve ImageKit's `/BrandPilot_Post_DAM/{posts,campaigns,deliverables}/` structure.
5. **Security & Privacy:** Never expose `.env` values, tokens, `META_APP_SECRET`, `TOKEN_ENCRYPTION_KEY`, or plaintext passwords in code, logs, or responses.
6. **Testing & Approvals:** Run all relevant regression tests (`test-fb-pages.js`, `test-ig-container-polling.js`, `test-ig-transform.js`, `test:m1`–`test:m7`, `test-qa-regressions.js`) and `npm run build` after changes. Do NOT deploy, push to production, or trigger real external publishing without explicit user authorization.
