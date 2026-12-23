# BrandPilot — Independent QA & Functional Test Report

**Test date:** 2026-12-22  
**Application:** `http://localhost:5173/` (Vite proxy to API on `127.0.0.1:3001`)  
**Result:** Partial pass with data integrity and scope gaps. No application files or database records were changed during this review.

## 1. Executive Summary

The running demo supports customer, internal team, and admin sign-in. Customer overview, marketplace filtering and intake form, campaign list, simulated social accounts and planned-platform labels, sample analytics, internal queue, admin service list, and logout were exercised in the browser. Demo mode is clearly stated for simulated billing, social accounts, campaigns, and analytics.

The main observed defect is repeated demo content: the marketplace and admin service list contain three identical “Monthly Reels Strategy” entries, and the campaign list contains four identical “Autumn Espresso Promo” entries. Customer counts show 9 orders and 9 invoices, while the internal queue shows 9 managed orders. These records are in the existing database; they were not added or reset during this test. Repeated milestone scripts appear capable of adding such data, but that cause was not verified.

Full end-to-end order, campaign transition, fulfilment/upload, admin write, and cross-customer security scenarios were not completed because they would persist changes in the shared SQLite database. Existing automated milestone tests also write to the configured database (including service/order/campaign records and a registered user), so they were not run. The report therefore does not claim full feature coverage.

## 2. Environment and Testing Conditions

- Read the requested workspace instructions, planning documents, configuration, README, route/UI source, and milestone scripts.
- Used the existing local app through a browser. Demo credentials were entered through the documented role quick-login buttons.
- No source, configuration, seed data, database, uploads, or dependencies were modified.
- Existing DB was already populated beyond the one-record seed described in `server/seed.js`.
- Browser console inspection returned no error or warning entries at the observed point. Failed network requests were not independently captured.
- Responsive viewport override was attempted, but returned viewport measurements did not reflect requested dimensions. Responsive validation is therefore incomplete.
- Automated milestone scripts were inspected but not executed because they target the shared DB and can persist mutations.

## 3. Features Tested

- Customer sign-in, overview, marketplace filter and order form validation, campaign list, social accounts, sample analytics, logout.
- Internal team sign-in and operations queue read view.
- Platform admin sign-in and admin console read view.
- Display of simulated and planned integrations.
- Desktop layout observation and attempted mobile/tablet viewport checks.
- Source review of server-side role checks, CSRF middleware placement, customer-scoped queries, and deliverable validation/download authorization.

## 4. Passed Test Cases

| ID | Case | Result / Evidence |
|---|---|---|
| P-01 | Customer demo sign-in | Pass. Customer landed on overview as `business_customer` / Maya Lin. |
| P-02 | Overview renders customer metrics and activity | Pass. Active campaigns, open orders, simulated spend, social count, and recent activity appeared. |
| P-03 | Marketplace filter | Pass. Selecting Managed reduced the visible cards to managed services. |
| P-04 | Order intake required field | Pass. Submitting an empty goal kept the form open and focused the required goal field; no checkout occurred. |
| P-05 | Campaign list displays lifecycle and simulation label | Pass for visible records. Status and “Simulated” labels appeared with next-step buttons on non-completed campaigns. Transition was not submitted. |
| P-06 | Social account mode labels | Pass. Existing accounts showed “Simulated Connected”; future platforms showed “Planned” with approval notes. |
| P-07 | Analytics labeling | Pass. “Sample / Simulated Metrics (Not Live Platform Data)” and sample metric labels appeared. |
| P-08 | Internal team sign-in and queue read | Pass. Jordan Rivera saw the internal queue with customer/service/status rows and Manage controls. |
| P-09 | Platform admin sign-in and console read | Pass. Admin saw branding form and service catalogue. No changes were submitted. |
| P-10 | Logout | Pass. Sign Out returned the app to Sign In; subsequent role sign-in succeeded. |
| P-11 | Browser console | Pass with limitation. No captured browser error/warning entries at the sampled time. |

## 5. Failed Test Cases and Bugs

### BUG-01 — Repeated demo marketplace and campaign records

- **Severity:** Medium
- **Affected pages:** Customer Services Marketplace, Customer Campaigns, Admin Console service catalogue, overview/order counts, Internal Operations Queue.
- **Expected:** Generic demo seed data should provide a stable, coherent set of sample records. Running a demo or test workflow should not leave confusing duplicates in the active app data.
- **Actual:** Marketplace displays three identical “Monthly Reels Strategy” entries (#4–#6); campaigns displays four identical “Autumn Espresso Promo” entries. UI reports 9 orders/invoices and the operations queue has 9 orders, well beyond the single seed order declared by `server/seed.js`.
- **Reproduction:** Sign in as Customer → Services Marketplace / Campaigns; sign in as Platform Admin → Admin Console; sign in as Internal Team → queue. Repeated entries are visible without any test action.
- **Evidence:** Browser snapshots showed service IDs #4, #5, #6 with identical title/type/price and four matching campaign rows; navigation showed counts `Campaigns (6)`, `My Orders (9)`, `Billing & Invoices (9)`.
- **Note:** Existing tests `server/test-m2.js`, `test-m3.js`, and `test-m4.js` add records to the configured DB and do not clean them up. This is a credible source of pollution, not a proven history of how this DB reached its present state.

### BUG-02 — Admin settings and order fulfilment error feedback is not surfaced

- **Severity:** Low (source review; runtime failure not induced)
- **Affected pages:** Admin Console and Internal Operations.
- **Expected:** Failed save/update requests should show a useful error so users know the action did not succeed.
- **Actual:** `AdminPortal` only updates the notice on success and has no `else` error path for branding/service submissions. `InternalOpsPortal` similarly only handles successful PATCH responses. A failed request can leave the UI without an error message.
- **Evidence:** Reviewed `client/src/components/AdminPortal.jsx` and `client/src/components/InternalOpsPortal.jsx`.

## 6. Security Findings

- **No confirmed exploitable vulnerability from browser testing.** The source includes role middleware for customer/internal/admin routes, customer ID scoping for customer data and deliverable downloads, CSRF token checks on protected mutations, and allowlisted deliverable extensions with a 64 KB cap and authenticated downloads.
- **Not verified end-to-end:** unauthenticated API denial, customer-to-admin/internal denial, cross-customer data isolation, CSRF rejection, stale session behavior, unauthorized deliverable download, file type/size rejection, and direct static file access. These require API/browser requests and some scenarios require a second account or a created deliverable. The user asked not to alter shared data; no such records were created.
- **Security hardening observation (Low / informational):** login route has no visible throttling or lockout in reviewed code. No brute-force test was attempted.
- No secrets or sensitive customer data were observed in the rendered sample UI. Only fictional demo names/emails appeared.

## 7. UI/UX and Responsiveness Findings

- Simulation labeling is prominent and repeated where relevant, reducing the chance that demo metrics or payments are mistaken for live integrations.
- Marketplace cards, tables, and admin forms are clear at the observed desktop size.
- Duplicate services and campaigns make the catalogue and analytics selector confusing.
- Order history and billing are exposed through navigation but were not opened during this pass; their end-to-end interactions are unverified.
- Tablet/mobile layout could not be validated: browser viewport overrides did not provide reliable measurements. Source CSS wraps tabs and uses horizontally scrollable table wrappers, but that is not a substitute for visual verification.
- No console error/warning was captured; network failure instrumentation was unavailable in this pass.

## 8. Untested or Blocked Scenarios

- Successful checkout → order/invoice creation → billing/history confirmation (would add persistent order/invoice records).
- Customer profile update (would change seeded customer data).
- Campaign create/status transition and social account connect/disconnect (persistent mutations).
- Internal assignment/status update, deliverable upload/download, file validation, and cross-customer download authorization (would mutate orders/files or require a new account).
- Admin branding and service create/update (persistent mutations).
- Invalid login, registration edge cases, session expiry, direct API role denial, CSRF rejection, and cross-customer access.
- Mobile/tablet visual layout and failed network request capture.
- Automated milestone tests; inspected scripts can mutate the shared SQLite DB and M4 registers a user and creates service/order records without cleanup.

## 9. Recommended Fixes (Prioritized)

1. **Medium — Make automated milestone tests isolated and repeatable.** Use a temporary test DB and clean up any temporary files/users so tests cannot pollute the live demo DB. Confirm/reset existing duplicate demo records through an explicitly approved data maintenance step.
2. **Low — Add visible failure notices to admin and internal update forms.** Show API validation/network errors and retain entered form state.
3. **Low — Complete focused security and responsive verification** in an isolated test database/account fixture, then confirm cross-role/cross-customer denial, CSRF behavior, upload/download controls, mobile/tablet layouts, and failed requests.

## Overall QA Status

**Partial pass.** Core read paths and role entry points were exercised successfully, but end-to-end state-changing flows and key security cases remain unverified. The duplicate demo records are the confirmed user-facing defect. No fixes were applied.
