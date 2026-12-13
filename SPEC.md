# CareWatch — Technical Specification (V1)

## 1. Product Goal

**CareWatch** is a flat-rate, 100% white-label website uptime, SSL/DNS/DMARC, visual-breakage diff, and monthly branded client Care-Plan PDF portal built for Webflow, Shopify, Next.js, and multi-stack digital agencies.

### Flat-Rate Pricing & Positioning (Zero White-Label Tax)

All tiers include **100% white-label branding from Day 1** (custom agency name, SVG/URL logo, primary & accent colors, custom status domain, DKIM sender config, unbranded public Client Status Pages, and branded monthly Care-Plan PDFs with zero "Powered by CareWatch" watermark).

| Tier | Price | Included Sites | White-Label Fee | Key Highlights |
| --- | --- | --- | --- | --- |
| **Starter** | $29/mo | 25 sites | **$0** (Included) | 3-region 2-of-3 quorum checks, SSL/DNS/DMARC, visual-breakage diff, Slack/Webhook/Email/Voice-SMS sandbox & live alerts, white-label status pages & PDFs |
| **Growth** | $59/mo | 75 sites | **$0** (Included) | Everything in Starter + higher site portfolio capacity & priority escalation |
| **Scale** | $99/mo | 200 sites | **$0** (Included) | Everything in Growth + agency-wide portfolio capacity & concierge migration |

**Competitive Savings Highlighted In-App:**
- **vs. Better Stack**: Eliminates the +$208–$250/mo white-label custom branding/domain add-on ($2,496–$3,000/year saved on white-label fees alone).
- **vs. UptimeRobot**: Avoids tiered price hikes and missing agency deliverables (visual-breakage diffing + monthly white-labeled client Care-Plan PDFs included flat-rate).

---

## 2. Core V1 Capabilities & Architecture

### 2.1 Single-Process Full-Stack Runtime
- **Runtime**: Single-process Node.js (v22+/v23) + TypeScript application.
- **Backend**: Express serving REST API (`/api/*`), public status routes (`/s/:slug`), and compiled Vite static assets on a single `PORT` (bound to `127.0.0.1` by default for Mission Control preview compatibility).
- **Frontend**: Vite + React + TypeScript compiled into `dist/client/` and served by Express in production.
- **Persistence**: Embedded SQLite via Node's native `node:sqlite` (`DatabaseSync`) — zero external database server or C++ toolchain required. Auto-migrated and idempotently pre-seeded on boot (stored at `DATA_DIR/carewatch.db`, defaulting to `./data/carewatch.db`, or `:memory:` in tests).

### 2.2 Reverse-Proxy Subpath & Auth Contract (CRITICAL)
CareWatch MUST function identically both on direct localhost (`http://127.0.0.1:<port>/`) and behind Mission Control's reverse proxy subpath (`/preview/carewatch/`).

1. **Relative Assets & API Calls**:
   - Vite is configured with `base: './'` so built HTML references `./assets/...`.
   - Frontend never hardcodes root-only `/api/...` or `/assets/...` URLs. All API fetches and links resolve relative to the dynamically detected application base path (`./api/...`, `./s/...`).
   - Backend normalizes optional `/preview/carewatch` prefix if forwarded by a proxy, and serves `/assets/*` even when requested from nested SPA routes (`*/assets/:file`).
2. **Dual Session Auth (HttpOnly Cookie + `X-Session-Token`)**:
   - Because reverse proxies (including Mission Control) may strip `Cookie` and `Authorization` headers, login and signup set an `HttpOnly; SameSite=Lax` cookie **and** return a `sessionToken` stored in `localStorage`.
   - Every authenticated frontend request includes `X-Session-Token: <token>` alongside `credentials: 'same-origin'`.
   - Backend authentication middleware accepts either `X-Session-Token` or the `carewatch_session` cookie and validates the SHA-256 token hash against the `sessions` table.

### 2.3 Check Engine, Quorum & Visual Diff (Locked Design)
- **Live Probes + 3-Region 2-of-3 Quorum**: Real live HTTP/HTTPS fetch, TLS/X.509 SSL expiry inspection, DNS A/MX/TXT (`_dmarc`) lookups, and HTML/CSS retrieval for reachable public URLs, wrapped in a 3-region (`us-east`, `eu-west`, `us-west`) 2-of-3 quorum consensus engine with per-probe timeouts (`<= 4s`) so total check latency stays well under 10s.
- **Deterministic Simulation & Offline Fallback**: Supports simulating transient 1-of-3 single-region blips (filtered out — no false-positive incident) vs. 2-of-3 outages (opens incident), plus deterministic fallback for seeded demo targets.
- **Zero-Binary Visual-Breakage Diff Engine**: Structural DOM, critical CSS/JS/image reachability, and layout-fingerprint diff (baseline vs. latest snapshot: section/heading/CTA counts, body byte-size ratio, broken stylesheet/asset detection, white-screen detection) with side-by-side visual diff cards and an "Accept Baseline" action. No Playwright/Chromium binary dependency.

### 2.4 Branded PDFs, Sandbox Alerts & Billing
- **Monthly Branded Care-Plan PDFs** (Stage 3): Server-side binary PDF generation (`pdfkit`) at `GET ./api/clients/:id/report.pdf` stamped with the agency's custom branding (logo, name, accent color, 30-day uptime %, p95 latency, SSL/DNS/DMARC checklist, visual-diff status, resolved incidents, executive summary) with zero CareWatch watermark.
- **Sandbox-First Integrations**: Full in-app Sandbox Mode for Stripe Checkout and Slack/Webhook/Email (with DKIM sender preview)/Voice-SMS escalation alerts, seamlessly upgrading to Live Mode when environment variables (`STRIPE_SECRET_KEY`, live webhook URLs, etc.) are configured.

---

## 3. SQLite Database Schema

Auto-migrated on server startup in `src/server/db/schema.ts`:

1. `agencies` — Agency tenant record (`id`, `name`, `slug`, `plan_tier`, `site_limit`, timestamps)
2. `users` — Agency users with `scrypt` salted password hashes (`id`, `agency_id`, `email`, `name`, `password_hash`, `role`, `created_at`)
3. `sessions` — Active auth sessions keyed by SHA-256 token hash (`id`, `token_hash`, `user_id`, `agency_id`, `expires_at`, `created_at`)
4. `sites` — Monitored client sites (`id`, `agency_id`, `client_name`, `name`, `url`, `stack`, `status`, `check_interval_sec`, `uptime_30d`, `p95_latency_ms`, SSL/DNS/DMARC fields, visual diff baseline/latest JSON & status, `public_slug`, timestamps)
5. `check_runs` — Historical and live 3-region check results (`id`, `site_id`, `agency_id`, `checked_at`, `status`, `http_status`, `latency_ms`, `quorum_passed`, `quorum_up_count`, `regions_json`, `ssl_days_remaining`, `dns_ok`, `dmarc_ok`, `visual_diff_score`, `visual_diff_status`, `error_message`)
6. `incidents` — Quorum-verified incidents (`id`, `site_id`, `agency_id`, `title`, `severity`, `status`, `quorum_summary`, `regions_failed_json`, `started_at`, `acknowledged_at`, `resolved_at`, `acknowledged_by`, `root_cause`, `created_at`)
7. `incident_events` — Incident timeline & alert delivery audit log (`id`, `incident_id`, `agency_id`, `event_type`, `actor`, `channel`, `message`, `metadata_json`, `created_at`)
8. `alert_channels` — Agency notification channels (`id`, `agency_id`, `type`, `name`, `target`, `enabled`, `mode`, `config_json`, `last_delivered_at`, `created_at`)
9. `branding_configs` — White-label agency branding (`id`, `agency_id`, `agency_display_name`, `logo_svg`, `logo_url`, `primary_color`, `accent_color`, `custom_domain`, `dkim_sender_email`, `dkim_selector`, `dkim_status`, `status_page_headline`, `report_footer_note`, `hide_carewatch_branding`, `updated_at`)
10. `subscriptions` — Flat-rate plan subscription & Stripe/Sandbox metadata (`id`, `agency_id`, `plan_tier`, `status`, `billing_mode`, `monthly_price_cents`, `site_limit`, `stripe_customer_id`, `stripe_subscription_id`, `stripe_checkout_session_id`, `current_period_start`, `current_period_end`, `updated_at`)

---

## 4. Pre-Seeded Demo Agency ("Meridian Digital Studio")

On first boot, CareWatch idempotently seeds **Meridian Digital Studio** (`alex@meridiandigital.studio` / `CareWatch2026!`) on the **$29/mo Starter tier (25 sites, 100% white-label included)** managing **6 realistic multi-stack client sites**:

1. **Solstice Roasters** (`https://solsticeroasters.com`, Shopify) — Healthy, 99.98% 30d uptime, SSL valid 214d, DNS & DMARC `p=reject` passing.
2. **Verve Architecture** (`https://vervearchitecture.co`, Webflow) — **Visual-Breakage Diff Warning** (hero stylesheet 404, CTA count dropped 4 -> 2, -38% payload delta after publish).
3. **Northstar Wealth Partners** (`https://northstarwealth.io`, Next.js) — Healthy, 99.99% 30d uptime, 112ms p95, SSL valid 168d, DMARC `p=quarantine`.
4. **Kanso Skincare** (`https://kansoskincare.shop`, Shopify) — Healthy (99.94% 30d uptime) with **1 resolved 2-of-3 quorum incident** (US-East & EU-West checkout 504 timeout; acknowledged in 2m 14s, resolved in 11m 40s) + full alert delivery timeline.
5. **Harborline Logistics** (`https://harborlinelogistics.com`, Webflow) — Healthy, 99.97% 30d uptime, SSL expiring in 19 days & DMARC `p=none` advisory.
6. **Beacon Health Clinic** (`https://beaconhealth.org`, Next.js) — Healthy, 100.00% 30d uptime, 94ms p95, SSL valid 290d, DMARC `p=reject`, includes a filtered 1-of-3 single-region blip in check history demonstrating false-positive elimination.

---

## 5. Living Plan Stages & Scope Boundaries

- **Stage 1 (Current PR): Core foundation, auth, billing tiers & seeded portfolio**
  - `SPEC.md`, single-process Node + TS + Express + Vite + React scaffold, `.orchestrator/preview.json`.
  - Embedded SQLite schema (all 10 tables), auto-migration, and Meridian Digital Studio boot seed.
  - Subpath & dual-auth contract (`base: './'`, relative `./api/...`, dynamic base-path routing, HttpOnly cookie + `X-Session-Token`).
  - Agency signup/login/logout, demo quick-login, flat-rate billing tiers ($29/$59/$99), competitor savings calculator, Stripe Checkout + Billing Sandbox flow, and seeded portfolio overview UI.
- **Stage 2 (`3-region-quorum-check-6d7f`): 3-region quorum check engine, CSV importer & incident escalation**
  - Live HTTP/SSL/DNS/DMARC + zero-binary visual-breakage diff runner, 3-region 2-of-3 quorum & simulation triggers, "Accept Baseline", 60-second UptimeRobot CSV bulk importer with preview & sample CSV loader, and interactive incident ack/escalation timeline + sandbox/live alert dispatching.
- **Stage 3 (`white-label-branding-public-62fa`): White-label branding, public status pages & Care Plan PDFs**
  - White-label branding studio (logo, colors, custom domain, DKIM sender preview), unauthenticated branded public Client Status Pages (`/s/:slug`), and real `pdfkit` downloadable Monthly Care-Plan Health Report PDFs (`GET ./api/clients/:id/report.pdf`).
- **Stage 4 (`portal-ui-polish-subpath-d8b7`): Portal UI polish, subpath verification & end-to-end QA**
  - Visual polish, accessibility & responsive audit, subpath `/preview/carewatch/` proxy end-to-end verification, and full automated test suite hardening.
