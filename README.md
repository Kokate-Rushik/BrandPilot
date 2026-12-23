# BrandPilot

**Tagline:** One Platform to Manage, Launch and Track Your Marketing.

BrandPilot is a brand-neutral, white-label-ready social media marketing and campaign management MVP built for client demonstrations under a **$0.00** budget.

## Features

- **Customer Portal:** Overview & activity feed, Services Marketplace (`Self-Service`, `Managed`, `Automated`), Order & Intake Brief submission, Campaign Builder & lifecycle tracker, Simulated Connected Social Accounts (`Facebook Pages`, `Instagram Business`, `LinkedIn`), Sample Campaign Analytics, Simulated Billing & Invoices, and Business Profile.
- **Internal Operations Queue:** Staff assignment, order status updates (`Pending` → `In Progress` → `Delivered`), and local deliverable file uploads.
- **Admin Console:** Live white-label branding configuration (app name, tagline, primary color, logo) and Service Catalogue management without code modifications.

## Technology Stack

- **Frontend:** React.js (Vite)
- **Backend:** Node.js (`v26+`) + Express
- **Database:** SQLite (`node:sqlite`, zero credentials, stored in `./data/brandpilot.db`)
- **File Storage:** Local filesystem (`./uploads/`) + static demo assets (`./public/demo-assets/`)
- **Auth:** Session-based (`HTTP-only` cookies, `bcryptjs`, CSRF protection, server-side RBAC)

## Local Setup & Execution

```bash
# 1. Install dependencies
npm install
npm --prefix client install

# 2. Initialize SQLite database & generic fictional seed data
npm run db:init

# 3. Start backend API (http://127.0.0.1:3001)
npm run server

# 4. In a second terminal, start frontend dev server (http://localhost:5173)
npm run client
```

## Generic Demo Credentials

All demo accounts use password: `DemoUser123!`

| Role | Email |
|---|---|
| Business Customer | `customer@acme-demo.example` |
| Internal Team | `team@brandpilot-demo.example` |
| Platform Admin | `admin@brandpilot-demo.example` |

## White-Label Customization

1. Edit [brand.config.json](brand.config.json) (default brand name, tagline, primary color, logo path, support email), **or**
2. Sign in as **Platform Admin** and update branding live in the **Admin Console**.

## Database Backup & Restore

- **Backup:** Copy `./data/brandpilot.db` (while server is stopped or using SQLite `.backup`).
- **Restore:** Replace `./data/brandpilot.db` with your backup file, or delete it and run `npm run db:init` to reset to generic demo data.

## Verification

```bash
npm run test:m1
npm run test:m2
npm run test:m3
npm run test:m4
npm run build
```

## Known Limitations (MVP)

- **Simulated Mode:** Simulated social accounts, checkout, and sample analytics operate locally without external charges or live posts.
- **Live Instagram Unified Login & Facebook Pages:** Requires `META_APP_ID`, `META_APP_SECRET`, `META_CONFIG_ID` (for Instagram Unified Login), `META_REDIRECT_URI` (default `http://localhost:5173/api/oauth/meta/callback`), and `TOKEN_ENCRYPTION_KEY` in `.env` (loaded automatically by `npm run server`). Live Instagram publishing also requires a publicly reachable HTTPS JPEG URL.
- **Planned Platforms:** LinkedIn, WhatsApp Business, YouTube, X (Twitter), Pinterest, and TikTok are marked `Planned` for Post-MVP pending official API app review.

## Local HTTPS Development with Cloudflare Tunnel

Meta OAuth requires an HTTPS callback URL for live app configurations. Point Cloudflare Tunnel at Vite (`http://localhost:5173`) so both the React app and proxied `/api/*` routes share one public HTTPS origin and preserve the `bp_session` cookie:

1. Start the backend and frontend locally:
   - `npm run server` (port `3001`)
   - `npm run client` (port `5173`, proxies `/api` to `127.0.0.1:3001` and allows `*.trycloudflare.com`)
2. Start the Cloudflare Tunnel targeting Vite:
   - `cloudflared tunnel --url http://localhost:5173`
3. Update `.env` with your generated tunnel domain (do not commit `.env`):
   - `META_REDIRECT_URI=https://<your-tunnel-domain>/api/oauth/meta/callback`
   - `FRONTEND_URL=https://<your-tunnel-domain>`
   - `COOKIE_SECURE=true` (recommended over HTTPS)
4. Add `https://<your-tunnel-domain>/api/oauth/meta/callback` to **Valid OAuth Redirect URIs** in Meta Developer Dashboard, then restart `npm run server` and open BrandPilot via `https://<your-tunnel-domain>`.
