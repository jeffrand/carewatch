import crypto from 'node:crypto';
import type { DbInstance } from './client.js';
import { hashPassword } from '../lib/auth.js';
import type { RegionProbeResult, VisualSnapshot } from '../../shared/types.js';

export const DEMO_AGENCY_EMAIL = 'alex@meridiandigital.studio';
export const DEMO_AGENCY_PASSWORD = 'CareWatch2026!';
export const DEMO_AGENCY_SLUG = 'meridian-digital';

const MERIDIAN_LOGO_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 36 36" fill="none"><rect width="36" height="36" rx="9" fill="#0F172A"/><path d="M8 25V11l6.5 8.2L21 11v14" stroke="#2DD4BF" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/><circle cx="26.5" cy="13.5" r="2.5" fill="#F8FAFC"/></svg>`;

function daysAgoIso(days: number, offsetHours = 0): string {
  const ms = Date.now() - days * 86_400_000 - offsetHours * 3_600_000;
  return new Date(ms).toISOString();
}

function daysFromNowIso(days: number): string {
  return new Date(Date.now() + days * 86_400_000).toISOString();
}

function makeHealthyRegions(baseLatency: number, dayIndex: number): RegionProbeResult[] {
  const jitter = (dayIndex % 5) * 7;
  return [
    { region: 'us-east', label: 'US-East (Virginia)', ok: true, httpStatus: 200, latencyMs: baseLatency + jitter },
    { region: 'eu-west', label: 'EU-West (Dublin)', ok: true, httpStatus: 200, latencyMs: baseLatency + 34 + jitter },
    { region: 'us-west', label: 'US-West (Oregon)', ok: true, httpStatus: 200, latencyMs: baseLatency + 18 + jitter },
  ];
}

export function seedDatabase(db: DbInstance): void {
  const existing = db.prepare('SELECT id FROM agencies WHERE slug = ?').get(DEMO_AGENCY_SLUG) as
    | { id: string }
    | undefined;
  if (existing) {
    return;
  }

  const now = new Date().toISOString();
  const agencyId = 'ag_meridian_digital';
  const userId = 'usr_alex_rivera';
  const periodStart = daysAgoIso(12);
  const periodEnd = daysFromNowIso(18);

  const insertAgency = db.prepare(`
    INSERT INTO agencies (id, name, slug, plan_tier, site_limit, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);
  insertAgency.run(agencyId, 'Meridian Digital Studio', DEMO_AGENCY_SLUG, 'starter', 25, daysAgoIso(45), now);

  const insertUser = db.prepare(`
    INSERT INTO users (id, agency_id, email, name, password_hash, role, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);
  insertUser.run(
    userId,
    agencyId,
    DEMO_AGENCY_EMAIL,
    'Alex Rivera',
    hashPassword(DEMO_AGENCY_PASSWORD),
    'owner',
    daysAgoIso(45),
  );

  const insertBranding = db.prepare(`
    INSERT INTO branding_configs (
      id, agency_id, agency_display_name, logo_svg, logo_url, primary_color, accent_color,
      custom_domain, dkim_sender_email, dkim_selector, dkim_status, status_page_headline,
      report_footer_note, hide_carewatch_branding, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  insertBranding.run(
    'br_meridian_digital',
    agencyId,
    'Meridian Digital Studio',
    MERIDIAN_LOGO_SVG,
    null,
    '#0F172A',
    '#0D9488',
    'status.meridiandigital.studio',
    'care@meridiandigital.studio',
    'md2026',
    'verified',
    'Meridian Client Care-Plan Uptime & Security Monitor',
    'Managed under your Meridian Digital Studio Care-Plan SLA — 24/7 3-region monitoring & visual QA.',
    1,
    now,
  );

  const insertSub = db.prepare(`
    INSERT INTO subscriptions (
      id, agency_id, plan_tier, status, billing_mode, monthly_price_cents, site_limit,
      stripe_customer_id, stripe_subscription_id, stripe_checkout_session_id,
      current_period_start, current_period_end, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  insertSub.run(
    'sub_meridian_starter',
    agencyId,
    'starter',
    'active',
    process.env.STRIPE_SECRET_KEY ? 'live' : 'sandbox',
    2900,
    25,
    'cus_sandbox_meridian01',
    'sub_sandbox_meridian01',
    'cs_sandbox_seed_starter',
    periodStart,
    periodEnd,
    now,
  );

  interface SeedSiteDef {
    id: string;
    clientName: string;
    name: string;
    url: string;
    stack: 'webflow' | 'shopify' | 'nextjs';
    status: 'up' | 'degraded';
    uptime30d: number;
    p95LatencyMs: number;
    sslStatus: 'valid' | 'expiring';
    sslDays: number;
    sslIssuer: string;
    dnsStatus: 'ok';
    dnsRecords: { a: string[]; mx: string[] };
    dmarcStatus: 'ok' | 'warning';
    dmarcRecord: string;
    visualDiffStatus: 'ok' | 'warning';
    visualDiffSummary: string;
    visualBaseline: VisualSnapshot;
    visualLatest: VisualSnapshot;
    publicSlug: string;
    baseLatency: number;
  }

  const verveBaseline: VisualSnapshot = {
    capturedAt: daysAgoIso(4),
    title: 'Verve Architecture — Sustainable Commercial & Civic Spaces',
    bodyBytes: 148200,
    sectionCount: 8,
    headingCount: 14,
    ctaCount: 4,
    stylesheetCount: 3,
    brokenAssets: [],
    fingerprint: 'dom-v1-a8f4c12e',
  };
  const verveLatest: VisualSnapshot = {
    capturedAt: daysAgoIso(0, 1),
    title: 'Verve Architecture — Sustainable Commercial & Civic Spaces',
    bodyBytes: 91880,
    sectionCount: 6,
    headingCount: 11,
    ctaCount: 2,
    stylesheetCount: 2,
    brokenAssets: ['https://cdn.prod.website-files.com/verve-arch/css/hero-grid.min.css (HTTP 404)'],
    fingerprint: 'dom-v1-f29d04b7',
  };

  const makeCleanSnapshot = (title: string, bytes: number, sections: number, ctas: number, hash: string): VisualSnapshot => ({
    capturedAt: daysAgoIso(0, 1),
    title,
    bodyBytes: bytes,
    sectionCount: sections,
    headingCount: sections + 4,
    ctaCount: ctas,
    stylesheetCount: 3,
    brokenAssets: [],
    fingerprint: hash,
  });

  const seededSites: SeedSiteDef[] = [
    {
      id: 'site_solstice_roasters',
      clientName: 'Solstice Coffee Co.',
      name: 'Solstice Roasters Storefront',
      url: 'https://solsticeroasters.com',
      stack: 'shopify',
      status: 'up',
      uptime30d: 99.98,
      p95LatencyMs: 184,
      sslStatus: 'valid',
      sslDays: 214,
      sslIssuer: 'Google Trust Services WE1',
      dnsStatus: 'ok',
      dnsRecords: { a: ['23.227.38.65'], mx: ['aspmx.l.google.com', 'alt1.aspmx.l.google.com'] },
      dmarcStatus: 'ok',
      dmarcRecord: 'v=DMARC1; p=reject; rua=mailto:dmarc@solsticeroasters.com; adkim=s',
      visualDiffStatus: 'ok',
      visualDiffSummary: 'Layout fingerprint matches approved baseline (0 broken assets, 0.4% byte delta).',
      visualBaseline: makeCleanSnapshot('Solstice Roasters — Small-Batch Specialty Coffee', 194500, 9, 5, 'dom-v1-91bc2a01'),
      visualLatest: makeCleanSnapshot('Solstice Roasters — Small-Batch Specialty Coffee', 195120, 9, 5, 'dom-v1-91bc2a01'),
      publicSlug: 'solstice-roasters',
      baseLatency: 142,
    },
    {
      id: 'site_verve_architecture',
      clientName: 'Verve Architecture LLP',
      name: 'Verve Architecture Portfolio',
      url: 'https://vervearchitecture.co',
      stack: 'webflow',
      status: 'degraded',
      uptime30d: 99.95,
      p95LatencyMs: 218,
      sslStatus: 'valid',
      sslDays: 132,
      sslIssuer: "Let's Encrypt E6",
      dnsStatus: 'ok',
      dnsRecords: { a: ['75.2.70.75', '99.83.190.102'], mx: ['mx1.improvmx.com'] },
      dmarcStatus: 'ok',
      dmarcRecord: 'v=DMARC1; p=quarantine; pct=100; rua=mailto:ops@vervearchitecture.co',
      visualDiffStatus: 'warning',
      visualDiffSummary: 'Visual breakage warning after Webflow publish: hero-grid.min.css returned HTTP 404, CTA buttons dropped 4 -> 2, and DOM payload shrank -38%.',
      visualBaseline: verveBaseline,
      visualLatest: verveLatest,
      publicSlug: 'verve-architecture',
      baseLatency: 168,
    },
    {
      id: 'site_northstar_wealth',
      clientName: 'Northstar Wealth Partners',
      name: 'Northstar Advisory Portal',
      url: 'https://northstarwealth.io',
      stack: 'nextjs',
      status: 'up',
      uptime30d: 99.99,
      p95LatencyMs: 112,
      sslStatus: 'valid',
      sslDays: 168,
      sslIssuer: 'DigiCert Global G2 TLS',
      dnsStatus: 'ok',
      dnsRecords: { a: ['76.76.21.21'], mx: ['northstarwealth-io.mail.protection.outlook.com'] },
      dmarcStatus: 'ok',
      dmarcRecord: 'v=DMARC1; p=quarantine; rua=mailto:secops@northstarwealth.io',
      visualDiffStatus: 'ok',
      visualDiffSummary: 'All 7 layout sections and 3 critical CSS bundles verified intact.',
      visualBaseline: makeCleanSnapshot('Northstar Wealth Partners — Fiduciary Advisory', 112400, 7, 3, 'dom-v1-3e01bc8a'),
      visualLatest: makeCleanSnapshot('Northstar Wealth Partners — Fiduciary Advisory', 112680, 7, 3, 'dom-v1-3e01bc8a'),
      publicSlug: 'northstar-wealth',
      baseLatency: 84,
    },
    {
      id: 'site_kanso_skincare',
      clientName: 'Kanso Botanicals Inc.',
      name: 'Kanso Skincare DTC',
      url: 'https://kansoskincare.shop',
      stack: 'shopify',
      status: 'up',
      uptime30d: 99.94,
      p95LatencyMs: 226,
      sslStatus: 'valid',
      sslDays: 42,
      sslIssuer: 'Google Trust Services WE1',
      dnsStatus: 'ok',
      dnsRecords: { a: ['23.227.38.74'], mx: ['aspmx.l.google.com'] },
      dmarcStatus: 'ok',
      dmarcRecord: 'v=DMARC1; p=reject; rua=mailto:dmarc@kansoskincare.shop',
      visualDiffStatus: 'ok',
      visualDiffSummary: 'Post-incident storefront layout verified healthy across checkout and PDP templates.',
      visualBaseline: makeCleanSnapshot('Kanso Skincare — Minimalist Botanicals', 228900, 10, 6, 'dom-v1-7c491d02'),
      visualLatest: makeCleanSnapshot('Kanso Skincare — Minimalist Botanicals', 229110, 10, 6, 'dom-v1-7c491d02'),
      publicSlug: 'kanso-skincare',
      baseLatency: 175,
    },
    {
      id: 'site_harborline_logistics',
      clientName: 'Harborline Freight Group',
      name: 'Harborline Logistics Marketing',
      url: 'https://harborlinelogistics.com',
      stack: 'webflow',
      status: 'up',
      uptime30d: 99.97,
      p95LatencyMs: 195,
      sslStatus: 'expiring',
      sslDays: 19,
      sslIssuer: "Let's Encrypt R11",
      dnsStatus: 'ok',
      dnsRecords: { a: ['75.2.70.75', '99.83.190.102'], mx: ['mxa.mailgun.org', 'mxb.mailgun.org'] },
      dmarcStatus: 'warning',
      dmarcRecord: 'v=DMARC1; p=none; rua=mailto:it@harborlinelogistics.com',
      visualDiffStatus: 'ok',
      visualDiffSummary: 'Layout intact; recommend upgrading DMARC policy from p=none to p=quarantine and renewing SSL cert.',
      visualBaseline: makeCleanSnapshot('Harborline Logistics — Cold-Chain Freight', 136800, 8, 4, 'dom-v1-54aa98e1'),
      visualLatest: makeCleanSnapshot('Harborline Logistics — Cold-Chain Freight', 137020, 8, 4, 'dom-v1-54aa98e1'),
      publicSlug: 'harborline-logistics',
      baseLatency: 152,
    },
    {
      id: 'site_beacon_health',
      clientName: 'Beacon Health Network',
      name: 'Beacon Patient Booking App',
      url: 'https://beaconhealth.org',
      stack: 'nextjs',
      status: 'up',
      uptime30d: 100.0,
      p95LatencyMs: 94,
      sslStatus: 'valid',
      sslDays: 290,
      sslIssuer: 'DigiCert EV TLS RSA4096',
      dnsStatus: 'ok',
      dnsRecords: { a: ['76.76.21.98'], mx: ['beaconhealth-org.mail.protection.outlook.com'] },
      dmarcStatus: 'ok',
      dmarcRecord: 'v=DMARC1; p=reject; sp=reject; adkim=s; aspf=s',
      visualDiffStatus: 'ok',
      visualDiffSummary: '100% uptime; 1 single-region EU-West blip 5d ago filtered by 2-of-3 quorum with zero false alarm.',
      visualBaseline: makeCleanSnapshot('Beacon Health Clinic — Same-Day Care Booking', 104200, 6, 3, 'dom-v1-18ef6c20'),
      visualLatest: makeCleanSnapshot('Beacon Health Clinic — Same-Day Care Booking', 104350, 6, 3, 'dom-v1-18ef6c20'),
      publicSlug: 'beacon-health',
      baseLatency: 72,
    },
  ];

  const insertSite = db.prepare(`
    INSERT INTO sites (
      id, agency_id, client_name, name, url, stack, status, check_interval_sec,
      uptime_30d, p95_latency_ms, ssl_status, ssl_expires_at, ssl_issuer,
      dns_status, dns_records_json, dmarc_status, dmarc_record,
      visual_diff_status, visual_diff_summary, visual_baseline_json, visual_latest_json,
      public_slug, last_checked_at, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const insertCheck = db.prepare(`
    INSERT INTO check_runs (
      id, site_id, agency_id, checked_at, status, http_status, latency_ms,
      quorum_passed, quorum_up_count, regions_json, ssl_days_remaining,
      dns_ok, dmarc_ok, visual_diff_score, visual_diff_status, error_message
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  for (const site of seededSites) {
    insertSite.run(
      site.id,
      agencyId,
      site.clientName,
      site.name,
      site.url,
      site.stack,
      site.status,
      60,
      site.uptime30d,
      site.p95LatencyMs,
      site.sslStatus,
      daysFromNowIso(site.sslDays),
      site.sslIssuer,
      site.dnsStatus,
      JSON.stringify(site.dnsRecords),
      site.dmarcStatus,
      site.dmarcRecord,
      site.visualDiffStatus,
      site.visualDiffSummary,
      JSON.stringify(site.visualBaseline),
      JSON.stringify(site.visualLatest),
      site.publicSlug,
      daysAgoIso(0, 0.05),
      daysAgoIso(35),
      now,
    );

    // Seed 30 days of realistic 3-region check history per site
    for (let dayOffset = 29; dayOffset >= 0; dayOffset--) {
      const checkedAt = dayOffset === 0 ? daysAgoIso(0, 0.05) : daysAgoIso(dayOffset, 2);
      let regions = makeHealthyRegions(site.baseLatency, dayOffset);
      let status: 'up' | 'degraded' | 'down' = 'up';
      let httpStatus = 200;
      let quorumPassed = 1;
      let quorumUpCount = 3;
      let visualScore = 0.01;
      let visualStatus: 'ok' | 'warning' = 'ok';
      let errorMsg: string | null = null;

      // Kanso Skincare had a 2-of-3 quorum outage 2 days ago (resolved incident)
      if (site.id === 'site_kanso_skincare' && dayOffset === 2) {
        status = 'down';
        httpStatus = 504;
        quorumPassed = 0;
        quorumUpCount = 1;
        regions = [
          { region: 'us-east', label: 'US-East (Virginia)', ok: false, httpStatus: 504, latencyMs: 3980, error: '504 Gateway Timeout' },
          { region: 'eu-west', label: 'EU-West (Dublin)', ok: false, httpStatus: 504, latencyMs: 3940, error: '504 Gateway Timeout' },
          { region: 'us-west', label: 'US-West (Oregon)', ok: true, httpStatus: 200, latencyMs: 312 },
        ];
        errorMsg = '2-of-3 quorum failed (US-East & EU-West returned HTTP 504)';
      }

      // Beacon Health had a 1-of-3 single-region blip 5 days ago -> filtered by 2-of-3 quorum (stays UP!)
      if (site.id === 'site_beacon_health' && dayOffset === 5) {
        status = 'up';
        httpStatus = 200;
        quorumPassed = 1;
        quorumUpCount = 2;
        regions = [
          { region: 'us-east', label: 'US-East (Virginia)', ok: true, httpStatus: 200, latencyMs: 82 },
          { region: 'eu-west', label: 'EU-West (Dublin)', ok: false, httpStatus: 522, latencyMs: 3890, error: 'Transient EU-West edge reset' },
          { region: 'us-west', label: 'US-West (Oregon)', ok: true, httpStatus: 200, latencyMs: 91 },
        ];
        errorMsg = 'Filtered single-region EU-West blip (2/3 quorum passed; no false-positive alert)';
      }

      // Verve Architecture latest check has the visual-breakage diff warning
      if (site.id === 'site_verve_architecture' && dayOffset === 0) {
        status = 'degraded';
        visualScore = 0.38;
        visualStatus = 'warning';
        errorMsg = 'Visual-breakage warning: hero-grid.min.css 404 & CTA count dropped 4 -> 2';
      }

      const avgLatency = Math.round(regions.reduce((acc, r) => acc + r.latencyMs, 0) / regions.length);

      insertCheck.run(
        `chk_${site.id}_${30 - dayOffset}_${crypto.randomBytes(2).toString('hex')}`,
        site.id,
        agencyId,
        checkedAt,
        status,
        httpStatus,
        avgLatency,
        quorumPassed,
        quorumUpCount,
        JSON.stringify(regions),
        site.sslDays + dayOffset,
        1,
        site.dmarcStatus === 'ok' ? 1 : 0,
        visualScore,
        visualStatus,
        errorMsg,
      );
    }
  }

  // Seed 4 alert channels (Sandbox mode ready out-of-the-box)
  const insertChannel = db.prepare(`
    INSERT INTO alert_channels (
      id, agency_id, type, name, target, enabled, mode, config_json, last_delivered_at, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const incidentStartedAt = daysAgoIso(2, 5);
  const incidentAckAt = new Date(new Date(incidentStartedAt).getTime() + 134_000).toISOString();
  const incidentResolvedAt = new Date(new Date(incidentStartedAt).getTime() + 700_000).toISOString();

  insertChannel.run(
    'ch_meridian_slack',
    agencyId,
    'slack',
    'Slack #client-ops-alerts',
    '#client-ops-alerts',
    1,
    'sandbox',
    JSON.stringify({ webhookMasked: 'https://hooks.slack.com/services/T00/B00/SANDBOX' }),
    daysAgoIso(0, 1),
    daysAgoIso(40),
  );
  insertChannel.run(
    'ch_meridian_email',
    agencyId,
    'email',
    'Agency On-Call Email (DKIM)',
    'oncall@meridiandigital.studio',
    1,
    'sandbox',
    JSON.stringify({ from: 'care@meridiandigital.studio', dkimVerified: true }),
    incidentStartedAt,
    daysAgoIso(40),
  );
  insertChannel.run(
    'ch_meridian_webhook',
    agencyId,
    'webhook',
    'Meridian Ops Webhook',
    'https://ops.meridiandigital.studio/hooks/carewatch',
    1,
    'sandbox',
    JSON.stringify({ signingHeader: 'X-CareWatch-Signature' }),
    incidentResolvedAt,
    daysAgoIso(38),
  );
  insertChannel.run(
    'ch_meridian_voice',
    agencyId,
    'voice_sms',
    'Primary On-Call SMS / Voice',
    '+1 (415) 555-0192',
    1,
    'sandbox',
    JSON.stringify({ escalateAfterMinutes: 5 }),
    incidentStartedAt,
    daysAgoIso(35),
  );

  // Seed 1 resolved 2-of-3 quorum incident on Kanso Skincare
  const incidentId = 'inc_kanso_quorum_504';
  db.prepare(`
    INSERT INTO incidents (
      id, site_id, agency_id, title, severity, status, quorum_summary,
      regions_failed_json, started_at, acknowledged_at, resolved_at,
      acknowledged_by, root_cause, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    incidentId,
    'site_kanso_skincare',
    agencyId,
    'Shopify Checkout Edge Timeout (HTTP 504)',
    'critical',
    'resolved',
    '2-of-3 Quorum Failed (US-East 504, EU-West 504; US-West 200)',
    JSON.stringify(['us-east', 'eu-west']),
    incidentStartedAt,
    incidentAckAt,
    incidentResolvedAt,
    'Alex Rivera',
    'Upstream Shopify Markets edge cache misconfiguration rolled back by agency dev team.',
    incidentStartedAt,
  );

  const insertEvent = db.prepare(`
    INSERT INTO incident_events (
      id, incident_id, agency_id, event_type, actor, channel, message, metadata_json, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  insertEvent.run(
    'evt_kanso_1',
    incidentId,
    agencyId,
    'detected',
    'CareWatch 3-Region Quorum Engine',
    null,
    'Confirmed outage via 2-of-3 regional quorum: US-East (504, 3980ms) and EU-West (504, 3940ms) failed.',
    JSON.stringify({ quorumUpCount: 1, failedRegions: ['us-east', 'eu-west'] }),
    incidentStartedAt,
  );
  insertEvent.run(
    'evt_kanso_2',
    incidentId,
    agencyId,
    'alert_sent',
    'Sandbox Alert Dispatcher',
    'slack',
    'Delivered Slack alert to #client-ops-alerts (sandbox HTTP 200 simulated).',
    JSON.stringify({ mode: 'sandbox', target: '#client-ops-alerts', latencyMs: 118 }),
    new Date(new Date(incidentStartedAt).getTime() + 4_000).toISOString(),
  );
  insertEvent.run(
    'evt_kanso_3',
    incidentId,
    agencyId,
    'alert_sent',
    'Sandbox Alert Dispatcher',
    'email',
    'Delivered DKIM-signed email from care@meridiandigital.studio to oncall@meridiandigital.studio.',
    JSON.stringify({ mode: 'sandbox', from: 'care@meridiandigital.studio', dkim: 'pass' }),
    new Date(new Date(incidentStartedAt).getTime() + 6_000).toISOString(),
  );
  insertEvent.run(
    'evt_kanso_4',
    incidentId,
    agencyId,
    'alert_sent',
    'Sandbox Alert Dispatcher',
    'voice_sms',
    'Sent SMS escalation alert to +1 (415) 555-0192 (sandbox delivery receipt).',
    JSON.stringify({ mode: 'sandbox', target: '+1 (415) 555-0192', sid: 'SM_SANDBOX_9042' }),
    new Date(new Date(incidentStartedAt).getTime() + 8_000).toISOString(),
  );
  insertEvent.run(
    'evt_kanso_5',
    incidentId,
    agencyId,
    'acknowledged',
    'Alex Rivera',
    null,
    'Acknowledged in 2m 14s — investigating Shopify Markets edge script deployment.',
    JSON.stringify({ mttaSeconds: 134 }),
    incidentAckAt,
  );
  insertEvent.run(
    'evt_kanso_6',
    incidentId,
    agencyId,
    'resolved',
    'CareWatch 3-Region Quorum Engine',
    'webhook',
    'Recovered across 3-of-3 regions (US-East 168ms, EU-West 204ms, US-West 181ms). Total duration: 11m 40s. Webhook recovery payload delivered.',
    JSON.stringify({ mttrSeconds: 700, mode: 'sandbox', target: 'https://ops.meridiandigital.studio/hooks/carewatch' }),
    incidentResolvedAt,
  );
}
