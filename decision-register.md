# BrandPilot — Assumption & Decision Register

Synchronized with [project-config.json](file:///d:/VV/Demo%20Projects/BrandPilot/project-config.json) and the Architecture Revision.

## Summary

- **Approved Baseline Decisions (M1–M5):** 10 (`PRE-001` through `AUTH-001`)
- **Proposed Architecture Revision Decisions (Pending Approval):** 5 (`REV-001` through `REV-005`)

---

## Approved Baseline Decisions (M1–M5)

| ID | Category | Decision | Mode | Classification | Status |
|---|---|---|---|---|---|
| `PRE-001` | Pre-Planning | Proceed as CONDITIONAL GO with simulated external APIs for MVP | Strict | User-Approved Decision | Approved |
| `BRD-001` | Branding | Centralized `brand.config.json` + neutral placeholder branding (no multi-tenancy in MVP) | Strict | User-Approved Decision | Approved |
| `ROL-001` | Users & Roles | Three MVP roles: Business Customer, Internal Team, Platform Administrator | Flexible | User-Approved Decision | Approved |
| `MVP-001` | MVP Scope | Include Services Marketplace, Campaign Builder, Internal Ops Queue, and Simulated Billing in MVP | Strict | User-Approved Decision | Approved |
| `INT-001` | Integrations | Mark all Social Media & Payment integrations as Simulated/Planned in MVP | Strict | User-Approved Decision | Approved |
| `ARC-001` | Architecture | Frontend: React.js (Vite) + Backend: Node.js (Express) monolith | Flexible | User-Approved Decision | Approved |
| `DB-001` | Database | Database: SQLite (Tier 1 — No Credentials) | Strict | User-Approved Decision | Approved |
| `STR-001` | Storage | File Storage: Local filesystem + Static demo assets (Tier 1) | Strict | User-Approved Decision | Approved |
| `DEP-001` | Deployment | Deployment: Localhost live demo + recorded walkthrough | Flexible | User-Approved Decision | Approved |
| `AUTH-001` | Security | Session-based auth (HTTP-only cookie, 1-2 day TTL, `bcrypt`, server RBAC, CSRF) | Strict | User-Approved Decision | Approved |

---

## Proposed Architecture Revision Decisions (Pending User Approval)

| ID | Category | Proposed Decision | Mode | Classification | Status | Risks / Notes |
|---|---|---|---|---|---|---|
| `REV-001` | Navigation | Restructure Customer Portal into Analytics, Reports, Planning (Calendar/List), Campaigns, Ads, Services & Orders, Accounts & Settings, Billing | Strict | User-Approved Decision | Approved | Preserves all M1–M5 features while aligning with Metricool-inspired IA. |
| `REV-002` | Data Model | Separate `campaigns` (business objective), `social_posts` (organic per-destination), and `ad_campaigns` (paid ads) | Strict | User-Approved Decision | Approved | `campaigns` & `social_posts` implemented in M6; `ad_campaigns` gated for M8. |
| `REV-003` | Composer | Implement Unified Organic Post Composer creating independent per-destination `social_posts` with partial-failure tracking | Strict | User-Approved Decision | Approved | Implemented in M6; `simulated` & `live` modes strictly separated. |
| `REV-004` | Live Social | Integrate Facebook Pages & Instagram Professional via Meta Graph API `v24.0` (`fetch` + AES-256-GCM encrypted tokens); defer LinkedIn/WhatsApp/YouTube | Strict | User-Approved Decision | Approved | Upgraded from v21.0 to v24.0 (supported to Feb 2028) in M7 hardening; requires Meta App credentials & App Review for live OAuth. |
| `REV-005` | Paid Ads | Keep Ads separate from Planning; implement Simulated + Read-Only ad metrics first; block live ad spend/creation | Strict | Pending Decision | Pending | Prevents unauthorized ad spend; requires Meta/Google Ads API approval. |
