# BrandPilot — UI/UX Design Brief for Google Stitch

**Product Name (Default Placeholder):** BrandPilot  
**Tagline (Default Placeholder):** One Platform to Manage, Launch and Track Your Marketing.  
**Product Type:** Brand-Neutral, White-Label-Ready Social Media Marketing & Campaign Management MVP  
**Primary Brand Accent:** Terracotta `#A6533D` (configurable via `brand.config.json` and Admin Console)  
**Target Environment:** Desktop, Tablet, and Mobile Web Application (React.js + Vite SPA)

---

## 1. Product Overview

### What BrandPilot Is
BrandPilot is a unified, brand-neutral web portal where businesses can discover, purchase, configure, and track social media marketing services and campaigns from a single interface. It bridges two service delivery modes in one platform:
1. **Self-Service & Automated (Simulated):** Customers configure campaigns, connect simulated social profiles, and view sample performance metrics directly.
2. **Managed Services:** Customers purchase service packages with an intake brief, and an internal fulfillment team manages assignment, status progression, and deliverable uploads.

### Target Users & Purpose
- **Primary Audience:** Small and medium businesses (SMBs) seeking a single portal to buy and track marketing services, paired with an agency/provider's internal team fulfilling managed orders.
- **Core Value Proposition:** Eliminates fragmented spreadsheets, email threads, and disconnected billing tools by combining a **Services Marketplace**, **Campaign Builder**, **Internal Operations Queue**, **Simulated Billing**, and **White-Label Branding Configuration** into one cohesive workflow.
- **White-Label / Brand-Neutral Mandate:** Visual identity (`appName`, `tagline`, `primaryColor`, `logoPath`, `supportEmail`) is centralized in `brand.config.json` and the `brand_settings` database table. No agency-specific or Vista Ventures branding may be hardcoded into layouts, copy, or assets.

---

## 2. User Roles & Permissions

BrandPilot enforces three server-side RBAC roles (`business_customer`, `internal_team`, `platform_admin`):

| Role | Label in UI | Responsibilities & Screen Access | Restrictions |
|---|---|---|---|
| `business_customer` | **Business Customer** | Signs in or registers; views Overview KPIs & Activity Feed; browses & filters Services Marketplace; submits Service Orders & Intake Briefs with Simulated Checkout; creates & advances Campaigns (`Draft` → `Scheduled` → `Active` → `Completed`); connects/disconnects Simulated Social Accounts; views Sample Analytics; views Orders, Deliverables, and Simulated Invoices; edits Business Profile. | Cannot access Internal Operations Queue or Admin Console; can only view/download deliverables for their own orders. |
| `internal_team` | **Internal Team** | Signs in; accesses **Internal Operations Queue**; views all customer service orders, customer details, and intake briefs; assigns orders to staff (`internal_team` / `platform_admin`); updates order status (`Pending` → `In Progress` → `Delivered`); adds customer-visible deliverable notes and attaches `.txt`/`.md`/`.json` deliverable summaries (max 64 KB). | Cannot access Admin Console (white-label branding or service catalogue creation) or Customer Portal. |
| `platform_admin` | **Platform Admin** | Full access via a top-level **View Switcher** (`Admin Console` \| `Internal Operations` \| `Customer View`). In **Admin Console**, updates white-label branding live (`appName`, `tagline`, `primaryColor`, `logoPath`, `supportEmail`) and creates/manages Services Marketplace offerings. | All admin mutations require valid session + CSRF token. |

---

## 3. Application Structure & Navigation

### Global Shell (`App.jsx`)
- **Top Bar (`topbar`):**
  - Left: Brand Lockup — Logo image (`36×36px`, `8px` radius, default `/demo-assets/brand-logo.svg`), Application Name (`16px` bold), and Tagline (`12px` muted).
  - Right (when authenticated): Role pill badge (`user.role`), User Display Name (`13px`), and `Sign Out` button.
- **Main Container (`container`):** Centered max-width `980px` (can be expanded cleanly to `1120px`–`1200px` for dense tables while preserving clean margins), `20px` horizontal padding.

### Role-Based Entry Views
1. **Unauthenticated:** Sign In / Create Business Account card + Demo Quick-Login grid.
2. **Business Customer (`CustomerPortal`):**
   - Persistent `Simulated Demo Mode` warning banner at the top.
   - Horizontal scrollable/wrapping **8-tab navigation**:
     1. `Overview`
     2. `Services Marketplace`
     3. `Campaigns (N)`
     4. `Social Accounts (N)`
     5. `Sample Analytics`
     6. `My Orders (N)`
     7. `Billing & Invoices (N)`
     8. `Business Profile`
3. **Internal Team (`InternalOpsPortal`):**
   - Single-focus **Internal Operations Queue** table + inline/card **Manage Order** editor panel.
4. **Platform Admin (`AdminPortal` + Role Switcher):**
   - Top-level 3-tab View Switcher: `Admin Console` | `Internal Operations` | `Customer View`.
   - `Admin Console` contains two stacked cards: **White-Label Branding Configuration** and **Add Marketplace Service + Service Catalogue Table**.

---

## 4. Functional Requirements by Screen

### 4.1 Sign In & Registration Screen
- **Displays:** Mode toggle (`Sign In` vs. `Create Business Account`), error banner (`error-box`) on failure, form fields (`Email`, `Password`, plus `Your Name` and `Business Name` in Register mode), primary submit button, secondary mode-switch button, divider, and **Demo Quick-Login** section showing the 3 fictional roles (`Business Customer`, `Internal Team`, `Platform Admin`) with note `password: DemoUser123!`.
- **Actions:** Authenticate existing user, register a new `business_customer`, or one-click sign in via any Demo Quick-Login button.

### 4.2 Customer — Overview Tab
- **Displays:**
  - 4 KPI Cards: `Active Campaigns`, `Open Service Orders`, `Simulated Spend` (`$XX.XX`), `Social Accounts (Simulated)`.
  - `Recent Activity` list combining latest service orders and simulated invoices, each row showing item kind pill (`order` / `invoice`), title/invoice number, and status pill.

### 4.3 Customer — Services Marketplace Tab
- **Displays:**
  - Delivery-model filter pills/buttons: `All`, `Self-Service`, `Managed`, `Automated`.
  - Responsive card grid of active services. Each card shows: delivery type pill, turnaround days (`Xd turnaround`), service title, description, formatted price (`$XX.XX`), and `Order & Brief` primary button.
  - Conditional **Configure Order** panel (appears when a service is selected): shows selected service title + price (`— Simulated`), form fields for `Campaign / Service Goal *` (required), `Target Audience`, `Brand Tone / Notes`, `Confirm Simulated Checkout` primary button, and `Cancel` button.

### 4.4 Customer — Campaigns Tab
- **Displays:**
  - **Launch New Campaign (Simulated)** form card: `Campaign Title *` (required), `Target Platforms (Simulated)` checkboxes (`Facebook Pages`, `Instagram Business`, `LinkedIn`), `Schedule Window`, `Display Budget (USD, Demo Only)`, `Deliverables`, and `Create Simulated Campaign` primary button.
  - **Campaign Lifecycle & Deliverables** table: columns `Campaign` (title + deliverables subtitle), `Platforms`, `Schedule`, `Status` (status pill + `Simulated` pill), and `Action` (one-click advancement button: `Move to Scheduled`, `Move to Active`, `Move to Completed`, or `Completed` label).

### 4.5 Customer — Social Accounts Tab
- **Displays:**
  - **Connect Simulated Social Profile** form card: `Platform (Simulated MVP)` dropdown (`Facebook Pages`, `Instagram Business`, `LinkedIn`), `Profile / Page Handle` input, `Connect (Simulated)` primary button.
  - **Connected Accounts** table: `Platform`, `Handle`, `Status` (`Simulated Connected` pill), `Action` (`Disconnect` button).
  - **Post-MVP Platform Roadmap (Planned)** table: lists `WhatsApp Business`, `YouTube`, `X (Twitter)`, `Pinterest`, `TikTok` with `Planned` pill and official API/approval requirement notes.

### 4.6 Customer — Sample Analytics Tab
- **Displays:**
  - Header card with title `Sample Campaign Performance`, explicit badge `Sample / Simulated Metrics (Not Live Platform Data)`, and Campaign selector dropdown.
  - 3 KPI Cards: `Sample Reach`, `Sample Impressions`, `Sample Engagement`.
  - `Daily Impressions & Engagement (Sample)` horizontal bar chart list showing date, proportional progress bar filled with `--brand-primary`, and numeric impressions/engagement counts.
  - Empty state if no campaigns exist: `"Create a campaign first to view sample performance analytics."`

### 4.7 Customer — My Orders Tab
- **Displays:** `Service Orders` table with columns: `ID` (`#N`), `Service`, `Delivery Model` pill, `Status` pill (`Pending`, `In Progress`, `Delivered`), and `Deliverable / Notes` (shows `deliverable_note` or `"Awaiting fulfillment update"` + deliverable download link/action when a deliverable file is attached).

### 4.8 Customer — Billing & Invoices Tab
- **Displays:** `Billing & Simulated Invoices` table with columns: `Invoice #` (monospace `INV-DEMO-*`), `Service`, `Amount` (`$XX.XX`), `Status` (`Paid (Simulated)` pill), and `Date`.

### 4.9 Customer — Business Profile Tab
- **Displays:** Max-width `520px` card with `Contact Name` (required), `Business Name`, and `Save Profile` primary button.

### 4.10 Internal Team — Internal Operations Queue
- **Displays:**
  - Success notice (`notice-box`) and error banner (`error-box`) for update feedback.
  - `Internal Operations Queue` table: `Order` (`#N`), `Customer` (business/name + email), `Service` (title + delivery type pill), `Assigned` (staff name or `Unassigned`), `Status` pill, `Action` (`Manage` button).
  - Conditional **Manage Order #N** card: `Status` dropdown (`Pending`, `In Progress`, `Delivered`), `Assigned Staff` dropdown, `Deliverable Note (Visible to Customer)` input, `Attach Local Deliverable Summary (Optional .txt)` textarea (64 KB max, `.txt`/`.md`/`.json`), `Save Update` primary button, and `Cancel` button.

### 4.11 Platform Admin — Admin Console
- **Displays:**
  - Success notice (`notice-box`) and error banner (`error-box`) for branding/service feedback.
  - **White-Label Branding Configuration** card: `Application Name` (required), `Primary Accent Color` (required, hex e.g. `#A6533D`), `Tagline`, and `Apply Branding Live` primary button (updates CSS `--brand-primary`, header, and document title immediately).
  - **Add Marketplace Service** card: `Title *` (required), `Delivery Type` dropdown (`Self-Service`, `Managed`, `Automated`), `Price (USD)`, `Description`, `Add Service` primary button, followed by the full Services Catalogue table (`ID`, `Title`, `Type`, `Price`).

---

## 5. Design System

### Color Palette & Tokens
All brand-accented elements **must** reference `--brand-primary` so white-label rebranding works without CSS rewrites:
- **Brand Primary (`--brand-primary`):** `#A6533D` (Warm Terracotta) — used for primary buttons, active tab pills, analytics bars, and focused/active card borders.
- **Primary Hover/Pressed:** `brightness(0.92)` or darkened `#8F4531`.
- **Canvas Background (`--bg`):** `#F6F7F9` (Cool Light Slate).
- **Surface (`--surface`):** `#FFFFFF` (Pure White cards & topbar).
- **Border (`--border`):** `#E2E8F0` (Subtle hairline dividers).
- **Text Primary (`--text`):** `#0F172A` (Deep Slate Ink).
- **Text Muted (`--text-muted`):** `#475569` (Secondary copy & table headers).
- **Semantic Status Tokens:**
  - **Success / Notice:** Background `#DCFCE7`, Text `#166534`, Border `#BBF7D0`.
  - **Error / Danger:** Background `#FEE2E2`, Text `#991B1B`, Border `#FECACA`.
  - **Simulated / Warning Banner:** Background `#FEF3C7`, Text `#78350F`, Border `#FDE68A`.
  - **Neutral Pill:** Background `#F1F5F9`, Text `#334155`.

### Typography
- **Font Stack:** `-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Inter, sans-serif` (clean system sans-serif; monospace for invoice numbers and order IDs).
- **Scale:**
  - Page / Card Headings (`h2`, `h3`): `18px–22px`, weight `700`, tight line-height `1.25`.
  - KPI Values: `24px`, weight `700`, tabular numerals (`font-variant-numeric: tabular-nums`).
  - Body / Table Cells: `13px–14px`, weight `400–500`, line-height `1.5`.
  - Labels / Table Headers / Pills: `11px–12px`, weight `600–700`, uppercase tracking `0.03em` on table headers.

### Spacing, Radius & Elevation
- **Radius:** `10px` on cards, `8px` on buttons, inputs, tabs, and alert banners, `999px` on status pills.
- **Shadows:** Minimal subtle elevation `0 1px 3px rgba(15, 23, 42, 0.06)` paired with `1px solid #E2E8F0` borders (crisp editorial/SaaS feel rather than heavy drop shadows).
- **Spacing Rhythm:** `24px` card padding, `14px–18px` vertical/grid gaps, `10px 12px` table cell padding.

---

## 6. Screen-by-Screen Specifications & States

For every screen, Stitch should design:
1. **Default / Populated State:** Clean data hierarchy, scannable KPIs, aligned tabular numbers, clear primary CTA per view.
2. **Empty State:** Helpful, concise guidance (e.g., `"No recent activity yet."`, `"Create a campaign first to view sample performance analytics."`).
3. **Interactive / Form Active State:** Highlighted active card border (`--brand-primary`), clear required field indicators (`*`), inline `Cancel` escape hatch.
4. **Feedback States:** Distinct `notice-box` (green) for confirmed saves/orders/transitions and `error-box` (red) for validation/API/network failures, retaining user-entered form values on error.
5. **Simulation Disclosure State:** Persistent amber `sim-banner` in Customer Portal plus `Simulated` / `Planned` pills on simulated campaigns, invoices, social accounts, and sample analytics.

---

## 7. Key User Flows

1. **Sign-In / Demo Quick-Login Flow:** User opens app → sees Sign In card + 3 Demo Quick-Login buttons → clicks a role button (or submits credentials) → session cookie + CSRF token issued → topbar updates with role pill and user name → lands on role-appropriate workspace.
2. **Service Discovery & Simulated Order Flow:** Customer opens `Services Marketplace` → filters by `Managed` → clicks `Order & Brief` → enters Goal, Audience, Tone → clicks `Confirm Simulated Checkout` → order created (`Pending`, auto-assigned to `internal_team`) + simulated invoice (`Paid (Simulated)`) generated → redirects to `My Orders` with confirmation banner.
3. **Campaign Creation & Lifecycle Flow:** Customer opens `Campaigns` → fills Campaign Title, selects simulated platforms, sets schedule & display budget → clicks `Create Simulated Campaign` → campaign appears as `Draft` + `Simulated` → clicks `Move to Scheduled` → `Move to Active` → `Move to Completed`.
4. **Simulated Social Account Flow:** Customer opens `Social Accounts` → selects `Facebook Pages`, `Instagram Business`, or `LinkedIn` + enters handle → clicks `Connect (Simulated)` → appears in Connected Accounts; Planned platforms remain read-only in the Roadmap table.
5. **Hybrid Order Fulfillment & Deliverable Download Flow:** Internal Team signs in → views `Internal Operations Queue` → clicks `Manage` on a `Pending` Managed order → sets status `Delivered`, assigns staff, enters Deliverable Note and optional `.txt` deliverable summary → clicks `Save Update` → Customer views updated `Delivered` status and note in `My Orders` and can download the deliverable (protected by ownership check).
6. **White-Label Rebranding Flow:** Platform Admin signs in → opens `Admin Console` → changes `Application Name` and `Primary Accent Color` → clicks `Apply Branding Live` → topbar title, CSS `--brand-primary`, active tabs, and primary buttons update immediately across the UI.

---

## 8. Responsive Design Breakpoints

- **Desktop (`>= 1024px`):** Full topbar with horizontal brand lockup + user controls; 4-column KPI grid; 3-column Services Marketplace grid; full-width data tables without horizontal scroll.
- **Tablet (`640px – 1023px`):** 2-column KPI and Services grids; wrapping tab bar; horizontally scrollable `.table-wrap` containers for wide tables (`Campaigns`, `Internal Operations Queue`).
- **Mobile (`< 640px`):** Topbar stacks brand lockup above user/sign-out row cleanly; single-column KPI, Services, and Demo Quick-Login grids; full-width form buttons; horizontal scroll on tables with preserved padding and readable `13px` cells.

---

## 9. Visual Direction

- **Aesthetic:** Editorial-grade, calm, modern B2B SaaS. Warm terracotta (`#A6533D`) against crisp `#FFFFFF` cards and `#F6F7F9` slate canvas creates a distinctive, grounded identity without feeling flashy or generic.
- **Anti-Patterns to Avoid:**
  - Do **not** use generic neon/purple-blue gradients, dark-mode glassmorphism, or decorative 3D illustrations.
  - Do **not** clutter KPI cards with fake sparklines or unrequested widgets.
  - Do **not** invent unrequested sidebars, chat widgets, or notification bells that have no backend functionality.
- **Brand Neutrality:** All copy, logos, and sample data must remain generic and agency-agnostic (`BrandPilot` / `Acme Roasters Demo Co.`), ready for one-config white-label customization.

---

## 10. Functional Boundaries (Implemented vs. Simulated vs. Planned)

Google Stitch **must** respect these boundaries visually so no unavailable capability is portrayed as live:

| Capability | Status in MVP | Visual Treatment Required |
|---|---|---|
| Session Auth, Registration, RBAC, CSRF | **Implemented (Working Local)** | Standard secure login/register & role-scoped navigation. |
| Services Marketplace & Order Intake Briefs | **Implemented (Working Local)** | Full interactive catalogue, filters, and order creation. |
| Internal Operations Queue & `.txt`/`.md`/`.json` Deliverables | **Implemented (Working Local)** | Real status updates, staff assignment, and local deliverable attachment/download. |
| Live White-Label Branding & Service Catalogue Admin | **Implemented (Working Local)** | Live theme/name updates and service creation. |
| Checkout, Invoices & Transaction History | **Simulated** | Must display `Simulated` / `Paid (Simulated)` badges and Demo Mode banner. |
| Facebook Pages, Instagram Business, LinkedIn Connections & Campaigns | **Simulated** | Must display `Simulated` / `Simulated Connected` badges; no live OAuth popups or real ad spend. |
| Campaign Performance & Engagement Analytics | **Simulated (Sample Data)** | Must display `Sample / Simulated Metrics (Not Live Platform Data)` label. |
| WhatsApp Business, YouTube, X (Twitter), Pinterest, TikTok | **Planned (Post-MVP)** | Read-only roadmap table with `Planned` pills and API approval notes; no connect buttons. |
| Live Payment Gateways (Stripe/Razorpay) & Multi-Tenancy | **Planned / Future** | Not present in MVP UI. |
