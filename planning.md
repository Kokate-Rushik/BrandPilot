# BrandPilot — Project Planning Specification (Revised Architecture)

**Working Name:** BrandPilot  
**Tagline:** One Platform to Manage, Launch and Track Your Marketing.  
**Product Type:** Social Media Management, Marketing Campaign & Analytics Platform  
**Pre-Planning Gate:** `CONDITIONAL GO` (User-Approved: `PRE-001`)  
**Estimated Monthly Operational Cost:** `$0.00` (Zero-Budget Policy)

---

## 1. Executive Summary & Revised Product Direction

BrandPilot is evolving from a basic social media post scheduler into a centralized, brand-neutral, white-label-ready marketing platform organized around **four core business capabilities**:
1. **Social Media Management** (organic post composition, calendar/list planning, multi-account publishing)
2. **Marketing Campaign Management** (business-objective campaigns grouping organic posts, paid ads, and managed services)
3. **Customer Engagement** *(Future Capability — social inbox, WhatsApp Business, lead tracking)*
4. **Marketing Analytics** (platform-specific organic & paid diagnostics + structured date-range reports)

**Current Baseline (Completed & Verified):** Milestones 1–5 are implemented and verified (Auth/RBAC/CSRF, White-Label Branding, Services Marketplace with detailed deliverables/revisions, Managed-Service Revision Loop, Internal Operations Queue, Simulated Billing, Simulated Campaigns/Social/Analytics, and Google Stitch UI).

**Approval Boundary:** This revision defines the target customer-facing architecture and phased roadmap. **No application code, migrations, or live ad/social connections will be implemented until explicitly approved.**

---

## 2. Revised Customer Navigation Hierarchy

| Nav Section | Subpages / Scope | Status |
|---|---|---|
| **1. Analytics** | Account & post-level performance, platform-specific metrics, organic vs. paid separation, sync timestamp | Milestone 7 (upgrades M3 Sample Analytics) |
| **2. Reports** | Date-range comparisons, organic & paid summaries, platform breakdowns, campaign reports (future export) | Milestone 7 (new) |
| **3. Planning** | **Calendar** (visual schedule) & **List** (searchable table) backed by the same `social_posts` records + **Unified Organic Post Composer** | Milestone 6 (replaces/evolves M3 Campaigns post list) |
| **4. Campaigns** | Business-objective Marketing Campaigns grouping organic `social_posts`, `ad_campaigns`, and performance summaries | Milestone 6 (evolves M3 `campaigns`) |
| **5. Ads** | Paid advertising (Meta Ads, Google Ads) — **Read-only / Simulated first**; no real ad spend without explicit approval | Milestone 8 (new, gated) |
| **6. Services & Orders** | **Services Marketplace** (Self-Service, Managed, Automated) & **My Orders** (deliverable review, revisions, timeline) | **Preserved from M2 & M5** |
| **7. Accounts & Settings** | **Social Accounts** (connect/disconnect, token expiry, reconnect) & **BrandPilot Account Settings** (profile, password, security/preferences) | Milestone 6–7 (evolves M2 Profile & M3 Social) |
| **8. Billing** | Invoices, payment history, service order billing (clearly labeled `Simulated` in MVP) | **Preserved from M2** |

*(Internal Team continues to use **Internal Operations Queue**, and Platform Admin continues to use **Admin Console** + view switcher.)*

---

## 3. Clear Distinction: Analytics vs. Reports vs. Planning vs. Campaigns vs. Ads

- **Analytics:** Diagnostic, interactive performance view answering *"How are my accounts, posts, campaigns, and ads performing?"* Displays platform-specific metrics with explicit definitions, separates `Live` vs. `Sample` and `Organic` vs. `Paid`, and shows `Last successful sync`.
- **Reports:** Structured, comparative summary view answering *"What happened across a selected date range or marketing campaign?"* Aggregates period-over-period comparisons, organic + paid rollups, and platform breakdowns for stakeholder sharing (future PDF/CSV export).
- **Planning (Calendar + List):** Operational workspace for **organic social media content** (`Draft`, `In Review`, `Approved`, `Scheduled`, `Published`, `Failed`). Both Calendar and List views query the same `social_posts` table.
- **Campaigns:** Strategic business-objective container (e.g., *"Pune Residential Project Launch"*) with start/end dates, target audience, and objective—grouping related `social_posts` and `ad_campaigns` into one reporting context.
- **Ads:** Dedicated paid media workspace (`Meta Ads`, `Google Ads`), strictly separated from organic Planning. Account connection and read-only performance analysis precede any campaign creation or budget changes.

---

## 4. Existing Functionality vs. New Functionality Comparison

| Area | Existing (Milestones 1–5) | Revised Target (Milestones 6–8 & Future) |
|---|---|---|
| **Campaigns** | Single `campaigns` table acting as both campaign & deliverable summary (`Simulated`) | `campaigns` = Business Objective container; `social_posts` = individual organic posts; `ad_campaigns` = paid ad campaigns |
| **Post Creation** | Campaign-level text `deliverables` only | **Unified Organic Post Composer** (multi-account selection, common + platform-specific inputs, per-destination previews, independent records & partial failure tracking) |
| **Social Accounts** | `Facebook Pages`, `Instagram Business`, `LinkedIn` (`Simulated Connected` only) | Dual-mode (`simulated` preserved + `live` Meta OAuth with token expiry/reconnect); LinkedIn/WhatsApp/YouTube on roadmap |
| **Analytics & Reports** | Single `AnalyticsTab` with sample daily bars | Separate **Analytics** (platform-specific live vs. sample diagnostics + sync time) and **Reports** (date-range comparisons & campaign rollups) |
| **Paid Ads** | None | Separate **Ads** section (`Simulated` / `Read-Only` Meta Ads & Google Ads first; no live spend without approval) |
| **Account Settings** | Basic `Business Profile` (name & business name) | **Accounts & Settings** (`Social Accounts` + `BrandPilot Account Settings` with password change & preferences) |
| **Services, Orders, Ops, Admin** | Complete in M1–M5 | **Preserved** and integrated cleanly into the revised navigation |

---

## 5. Essential Client-Ready Scope vs. Future Enhancements

- **Essential for Next Client-Ready Release (Milestones 6–7):**
  - Revised Customer Navigation + `Social Accounts` & `BrandPilot Account Settings` (password change).
  - Explicit Data Model Separation (`campaigns`, `social_posts`, `ad_campaigns`).
  - **Unified Organic Post Composer** + **Planning** (`Calendar` & `List` views).
  - **Facebook Pages & Instagram Professional** live publishing & metric sync architecture (preserving `simulated` mode separately).
  - **Analytics** (platform-specific metrics, sync timestamps, organic vs. sample separation) & **Reports** (date-range & campaign summaries).
- **Conditional / Gated (Milestone 8):**
  - **Ads** module (Simulated + Read-Only Meta Ads / Google Ads performance connection).
- **Future Enhancements (Post-MVP):**
  - **Customer Engagement:** Social Inbox, comment/DM management, WhatsApp Business messaging, lead capture & follow-ups.
  - **Additional Platforms:** LinkedIn (High priority), WhatsApp Business (Medium), YouTube (Low).
  - **Exports & Billing:** PDF/CSV report exports, live payment gateway (Stripe/Razorpay).

---

## 6. Supporting Documents

- [architecture.md](file:///d:/VV/Demo%20Projects/BrandPilot/architecture.md) — Revised ERD, Unified Post Composer architecture, API/adapter design, security, and platform feasibility assessment.
- [implementation-plan.md](file:///d:/VV/Demo%20Projects/BrandPilot/implementation-plan.md) — Completed Milestones 1–5 and proposed Milestones 6–8 + Post-MVP roadmap.
- [decision-register.md](file:///d:/VV/Demo%20Projects/BrandPilot/decision-register.md) — Synchronized register of approved M1–M5 decisions and pending architectural revision decisions (`REV-001`–`REV-005`).
