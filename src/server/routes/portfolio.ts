import crypto from 'node:crypto';
import { Router } from 'express';
import type { DbInstance } from '../db/client.js';
import { createRequireAuth } from '../lib/auth.js';
import type {
  AlertChannelSummary,
  CheckRunSummary,
  IncidentEventSummary,
  IncidentSummary,
  PortfolioOverviewPayload,
  RegionProbeResult,
  SiteStack,
  SiteSummary,
  VisualDiffStatus,
  VisualSnapshot,
} from '../../shared/types.js';

function safeJsonParse<T>(raw: unknown, fallback: T): T {
  if (typeof raw !== 'string' || !raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function daysUntil(iso: string | null): number | null {
  if (!iso) return null;
  const diff = new Date(iso).getTime() - Date.now();
  return Math.max(0, Math.round(diff / 86_400_000));
}

function mapSiteRow(db: DbInstance, row: Record<string, unknown>): SiteSummary {
  const siteId = String(row.id);
  const runs = db
    .prepare(`
      SELECT checked_at, status, latency_ms, quorum_up_count, visual_diff_status
      FROM check_runs
      WHERE site_id = ?
      ORDER BY checked_at DESC
      LIMIT 30
    `)
    .all(siteId) as Array<Record<string, unknown>>;

  const sslExpiresAt = row.ssl_expires_at ? String(row.ssl_expires_at) : null;

  return {
    id: siteId,
    clientName: String(row.client_name),
    name: String(row.name),
    url: String(row.url),
    stack: String(row.stack) as SiteStack,
    status: String(row.status) as SiteSummary['status'],
    checkIntervalSec: Number(row.check_interval_sec),
    uptime30d: Number(row.uptime_30d),
    p95LatencyMs: Number(row.p95_latency_ms),
    sslStatus: String(row.ssl_status) as SiteSummary['sslStatus'],
    sslExpiresAt,
    sslDaysRemaining: daysUntil(sslExpiresAt),
    sslIssuer: row.ssl_issuer ? String(row.ssl_issuer) : null,
    dnsStatus: String(row.dns_status) as SiteSummary['dnsStatus'],
    dnsRecords: safeJsonParse(row.dns_records_json, { a: [], mx: [] }),
    dmarcStatus: String(row.dmarc_status) as SiteSummary['dmarcStatus'],
    dmarcRecord: row.dmarc_record ? String(row.dmarc_record) : null,
    visualDiffStatus: String(row.visual_diff_status) as VisualDiffStatus,
    visualDiffSummary: row.visual_diff_summary ? String(row.visual_diff_summary) : null,
    visualBaseline: safeJsonParse<VisualSnapshot | null>(row.visual_baseline_json, null),
    visualLatest: safeJsonParse<VisualSnapshot | null>(row.visual_latest_json, null),
    publicSlug: String(row.public_slug),
    lastCheckedAt: row.last_checked_at ? String(row.last_checked_at) : null,
    history30d: runs.reverse().map((r) => ({
      checkedAt: String(r.checked_at),
      status: String(r.status) as 'up' | 'degraded' | 'down',
      latencyMs: Number(r.latency_ms),
      quorumUpCount: Number(r.quorum_up_count),
      visualDiffStatus: String(r.visual_diff_status) as VisualDiffStatus,
    })),
  };
}

function loadAgencyIncidents(db: DbInstance, agencyId: string): IncidentSummary[] {
  const incidentRows = db
    .prepare(`
      SELECT i.*, s.name AS site_name, s.client_name AS client_name
      FROM incidents i
      JOIN sites s ON s.id = i.site_id
      WHERE i.agency_id = ?
      ORDER BY i.started_at DESC
      LIMIT 25
    `)
    .all(agencyId) as Array<Record<string, unknown>>;

  return incidentRows.map((row) => {
    const incidentId = String(row.id);
    const eventRows = db
      .prepare(`
        SELECT * FROM incident_events
        WHERE incident_id = ?
        ORDER BY created_at ASC
      `)
      .all(incidentId) as Array<Record<string, unknown>>;

    const events: IncidentEventSummary[] = eventRows.map((ev) => ({
      id: String(ev.id),
      incidentId,
      eventType: String(ev.event_type) as IncidentEventSummary['eventType'],
      actor: String(ev.actor),
      channel: ev.channel ? String(ev.channel) : null,
      message: String(ev.message),
      metadata: safeJsonParse<Record<string, unknown>>(ev.metadata_json, {}),
      createdAt: String(ev.created_at),
    }));

    return {
      id: incidentId,
      siteId: String(row.site_id),
      siteName: String(row.site_name),
      clientName: String(row.client_name),
      title: String(row.title),
      severity: String(row.severity) as IncidentSummary['severity'],
      status: String(row.status) as IncidentSummary['status'],
      quorumSummary: String(row.quorum_summary),
      regionsFailed: safeJsonParse<string[]>(row.regions_failed_json, []),
      startedAt: String(row.started_at),
      acknowledgedAt: row.acknowledged_at ? String(row.acknowledged_at) : null,
      resolvedAt: row.resolved_at ? String(row.resolved_at) : null,
      acknowledgedBy: row.acknowledged_by ? String(row.acknowledged_by) : null,
      rootCause: row.root_cause ? String(row.root_cause) : null,
      events,
    };
  });
}

function loadAlertChannels(db: DbInstance, agencyId: string): AlertChannelSummary[] {
  const rows = db
    .prepare('SELECT * FROM alert_channels WHERE agency_id = ? ORDER BY created_at ASC')
    .all(agencyId) as Array<Record<string, unknown>>;

  return rows.map((row) => ({
    id: String(row.id),
    type: String(row.type) as AlertChannelSummary['type'],
    name: String(row.name),
    target: String(row.target),
    enabled: Number(row.enabled) === 1,
    mode: String(row.mode) as AlertChannelSummary['mode'],
    lastDeliveredAt: row.last_delivered_at ? String(row.last_delivered_at) : null,
  }));
}

export function createPortfolioRouter(db: DbInstance): Router {
  const router = Router();
  const requireAuth = createRequireAuth(db);

  router.get('/portfolio', requireAuth, (req, res) => {
    const { agency, branding, subscription } = req.auth!;
    const siteRows = db
      .prepare('SELECT * FROM sites WHERE agency_id = ? ORDER BY created_at ASC')
      .all(agency.id) as Array<Record<string, unknown>>;

    const sites = siteRows.map((row) => mapSiteRow(db, row));
    const incidents = loadAgencyIncidents(db, agency.id);
    const alertChannels = loadAlertChannels(db, agency.id);

    const falsePositiveRow = db
      .prepare(`
        SELECT COUNT(*) as total
        FROM check_runs
        WHERE agency_id = ? AND quorum_passed = 1 AND quorum_up_count = 2
      `)
      .get(agency.id) as { total: number };

    const recentAlertRows = db
      .prepare(`
        SELECT e.*, i.title AS incident_title, s.name AS site_name
        FROM incident_events e
        JOIN incidents i ON i.id = e.incident_id
        JOIN sites s ON s.id = i.site_id
        WHERE e.agency_id = ? AND (e.event_type = 'alert_sent' OR e.channel IS NOT NULL)
        ORDER BY e.created_at DESC
        LIMIT 12
      `)
      .all(agency.id) as Array<Record<string, unknown>>;

    const recentAlertLogs = recentAlertRows.map((ev) => ({
      id: String(ev.id),
      incidentId: String(ev.incident_id),
      eventType: String(ev.event_type) as IncidentEventSummary['eventType'],
      actor: String(ev.actor),
      channel: ev.channel ? String(ev.channel) : null,
      message: String(ev.message),
      metadata: safeJsonParse<Record<string, unknown>>(ev.metadata_json, {}),
      createdAt: String(ev.created_at),
      siteName: String(ev.site_name),
      incidentTitle: String(ev.incident_title),
    }));

    const totalSites = sites.length;
    const avgUptime30d =
      totalSites > 0
        ? Number((sites.reduce((sum, s) => sum + s.uptime30d, 0) / totalSites).toFixed(2))
        : 100;
    const avgP95LatencyMs =
      totalSites > 0
        ? Math.round(sites.reduce((sum, s) => sum + s.p95LatencyMs, 0) / totalSites)
        : 0;

    const payload: PortfolioOverviewPayload = {
      agency,
      branding,
      subscription,
      stats: {
        totalSites,
        siteLimit: subscription.siteLimit,
        sitesUp: sites.filter((s) => s.status === 'up').length,
        sitesDegraded: sites.filter((s) => s.status === 'degraded').length,
        sitesDown: sites.filter((s) => s.status === 'down').length,
        avgUptime30d,
        avgP95LatencyMs,
        visualWarningsCount: sites.filter((s) => s.visualDiffStatus !== 'ok').length,
        sslExpiringCount: sites.filter((s) => s.sslStatus === 'expiring' || s.sslStatus === 'expired').length,
        dmarcWarningsCount: sites.filter((s) => s.dmarcStatus !== 'ok').length,
        openIncidentsCount: incidents.filter((i) => i.status !== 'resolved').length,
        resolvedIncidentsCount: incidents.filter((i) => i.status === 'resolved').length,
        falsePositivesBlocked30d: Number(falsePositiveRow.total),
      },
      sites,
      incidents,
      alertChannels,
      recentAlertLogs,
    };

    res.json(payload);
  });

  router.get('/sites', requireAuth, (req, res) => {
    const { agency } = req.auth!;
    const rows = db
      .prepare('SELECT * FROM sites WHERE agency_id = ? ORDER BY created_at ASC')
      .all(agency.id) as Array<Record<string, unknown>>;
    res.json({ sites: rows.map((row) => mapSiteRow(db, row)) });
  });

  router.get('/sites/:id', requireAuth, (req, res) => {
    const { agency } = req.auth!;
    const row = db
      .prepare('SELECT * FROM sites WHERE id = ? AND agency_id = ?')
      .get(req.params.id, agency.id) as Record<string, unknown> | undefined;

    if (!row) {
      res.status(404).json({ error: 'Site not found.' });
      return;
    }

    const checkRows = db
      .prepare('SELECT * FROM check_runs WHERE site_id = ? ORDER BY checked_at DESC LIMIT 30')
      .all(req.params.id) as Array<Record<string, unknown>>;

    const checkRuns: CheckRunSummary[] = checkRows.map((c) => ({
      id: String(c.id),
      siteId: String(c.site_id),
      checkedAt: String(c.checked_at),
      status: String(c.status) as CheckRunSummary['status'],
      httpStatus: Number(c.http_status),
      latencyMs: Number(c.latency_ms),
      quorumPassed: Number(c.quorum_passed) === 1,
      quorumUpCount: Number(c.quorum_up_count),
      regions: safeJsonParse<RegionProbeResult[]>(c.regions_json, []),
      sslDaysRemaining: c.ssl_days_remaining !== null ? Number(c.ssl_days_remaining) : null,
      dnsOk: Number(c.dns_ok) === 1,
      dmarcOk: Number(c.dmarc_ok) === 1,
      visualDiffScore: Number(c.visual_diff_score),
      visualDiffStatus: String(c.visual_diff_status) as VisualDiffStatus,
      errorMessage: c.error_message ? String(c.error_message) : null,
    }));

    res.json({ site: mapSiteRow(db, row), checkRuns });
  });

  router.post('/sites', requireAuth, (req, res) => {
    const { agency, subscription } = req.auth!;
    const { clientName, name, url, stack } = req.body ?? {};

    const cleanClient = typeof clientName === 'string' ? clientName.trim() : '';
    const cleanName = typeof name === 'string' ? name.trim() : '';
    const cleanUrl = typeof url === 'string' ? url.trim() : '';
    const validStacks: SiteStack[] = ['webflow', 'shopify', 'nextjs', 'wordpress', 'custom'];
    const cleanStack: SiteStack = validStacks.includes(stack) ? stack : 'custom';

    if (!cleanClient || !cleanName || !cleanUrl) {
      res.status(400).json({ error: 'Client name, site name, and URL are required.' });
      return;
    }

    let parsedUrl: URL;
    try {
      parsedUrl = new URL(cleanUrl.startsWith('http') ? cleanUrl : `https://${cleanUrl}`);
    } catch {
      res.status(400).json({ error: 'Please provide a valid http(s) URL.' });
      return;
    }

    const currentCount = db
      .prepare('SELECT COUNT(*) as total FROM sites WHERE agency_id = ?')
      .get(agency.id) as { total: number };
    if (Number(currentCount.total) >= subscription.siteLimit) {
      res.status(402).json({
        error: `Plan limit reached (${subscription.siteLimit} sites). Upgrade your flat-rate plan in Billing to monitor more client sites.`,
      });
      return;
    }

    const id = `site_${crypto.randomBytes(6).toString('hex')}`;
    const slugBase = cleanName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 32);
    const publicSlug = `${slugBase || 'client-site'}-${crypto.randomBytes(2).toString('hex')}`;
    const nowIso = new Date().toISOString();

    db.prepare(`
      INSERT INTO sites (
        id, agency_id, client_name, name, url, stack, status, check_interval_sec,
        uptime_30d, p95_latency_ms, ssl_status, ssl_expires_at, ssl_issuer,
        dns_status, dns_records_json, dmarc_status, dmarc_record,
        visual_diff_status, visual_diff_summary, public_slug, last_checked_at, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, 'up', 60, 100.0, 140, 'valid', ?, 'Pending live probe (Stage 2)', 'ok', '{"a":[],"mx":[]}', 'ok', NULL, 'ok', 'Awaiting initial live 3-region check run.', ?, ?, ?, ?)
    `).run(
      id,
      agency.id,
      cleanClient,
      cleanName,
      parsedUrl.toString().replace(/\/$/, ''),
      cleanStack,
      new Date(Date.now() + 90 * 86_400_000).toISOString(),
      publicSlug,
      nowIso,
      nowIso,
      nowIso,
    );

    const createdRow = db.prepare('SELECT * FROM sites WHERE id = ?').get(id) as Record<string, unknown>;
    res.status(201).json({ site: mapSiteRow(db, createdRow) });
  });

  router.get('/incidents', requireAuth, (req, res) => {
    const { agency } = req.auth!;
    res.json({ incidents: loadAgencyIncidents(db, agency.id) });
  });

  router.get('/alerts', requireAuth, (req, res) => {
    const { agency } = req.auth!;
    res.json({ channels: loadAlertChannels(db, agency.id) });
  });

  return router;
}
