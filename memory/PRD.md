# Diamond Booking — PRD

## Original Problem Statement
B2B SaaS multi-tenant appointment booking platform. Business owners subscribe monthly and get a
branded public booking page for their end-clients. A Super Admin has a god-mode platform dashboard.
Premium brand: navy #1a1f36 + gold #d4a843, Outfit (headings) + DM Sans (body).

## Architecture
- Frontend: React (CRA/craco) + Tailwind + shadcn/ui + Recharts + framer-motion + react-day-picker.
  - Light theme owner dashboard, dark theme (`.admin-dark` scope) super admin, branded public booking.
- Backend: FastAPI modular routers (auth, owner, public, billing, superadmin) + MongoDB (motor).
  - Auth: bcrypt email/password + Emergent Google OAuth, unified Bearer session tokens (`user_sessions`),
    frontend stores token in localStorage `db_token`. Super Admin seeded from env on startup.
  - Stripe (emergentintegrations checkout sessions) for plan upgrades; Resend for emails.

## User Personas
1. Platform Owner (SUPER_ADMIN) — manages all tenants, revenue, system health.
2. Business Owner (OWNER) — manages services, staff, bookings, clients, billing.
3. End-Client — books appointments on the public page (no login).

## Core Requirements (static)
Multi-tenant isolation, RBAC, scheduling/availability engine, subscriptions with plan limits,
audit logging, impersonation, maintenance mode, transactional + broadcast emails.

## Implemented (2026-06-19)
- Marketing landing page (hero, features, how-it-works, pricing w/ monthly-annual toggle, testimonials, FAQ, footer).
- Auth: register/login (email+password & Google), forgot/reset password, 4-step onboarding wizard.
- Owner dashboard: Overview, Calendar (day/week/month), Bookings (CRUD + status), Services CRUD,
  Staff CRUD, Clients (+CSV export), Settings (profile/hours/booking/page), Billing (plans, usage, Stripe).
- Public booking: 5-step wizard with availability engine (business+staff hours, conflicts, min-notice,
  advance window, "Any staff" auto-assign), .ics export, confirmation + owner-notification emails.
- Super Admin (dark): Overview (KPIs+charts), Businesses (+detail w/ suspend/plan/trial/impersonate/email/delete),
  Users (+detail), Subscriptions & Revenue, All Bookings, Email & Notifications (broadcast/history/templates),
  Audit Log (+CSV), Platform Settings (general/plans/maintenance/danger), System Health.
- Stripe subscription upgrade + webhook; plan-based feature gating (staff/services/bookings limits).
- Tested: backend 37/37 pytest green; frontend owner onboarding→dashboard→public booking, super admin,
  impersonation all verified.

## Implemented (later 2026-06-19) — Interactive Booking Checkout
- Redesigned public /book/{slug} into a TWO-COLUMN checkout: left sticky live Order Summary
  (line-item breakdown: base, quantity, add-ons, subtotal, optional tax, total) that updates
  dynamically; right side = service -> customize -> staff -> date/time -> details.
- Service pricing models (owner-configurable in Services editor): flat OR hourly with minimum hours,
  optional quantity unit (e.g. Rooms × unit price), and add-ons list (name + price).
- Optional business tax rate/label (Settings -> Booking).
- Online payment at booking via Stripe (PENDING_PAYMENT hold -> confirmed on payment). Pricing is
  computed server-side (authoritative) and matches the live client total exactly. Free bookings skip payment.
- Share booking link feature (QR + social preview + share buttons) on Overview & Settings.
- Verified: pricing math exact (3h deep clean + 2 rooms + add-on @8% tax = $453.60), Stripe session
  created, and the full interactive UI flow (live totals + single-click slot + Stripe redirect) passes.

## Backlog / Next
- P1: Add `data-testid` to public booking calendar day cells (automation only; human flow works).
- P1: Verify Resend domain `diamond-booking.com` to deliver to arbitrary inboxes (currently logs send errors).
- P2: Logo/cover image upload (currently URL fields); native Stripe recurring subscriptions; staff per-day availability UI; 24h reminder cron.
- P2: Broadcast email scheduling, open-rate tracking; danger-zone purge actions (currently disabled for safety).
