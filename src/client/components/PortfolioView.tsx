import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Eye,
  Globe,
  Lock,
  Plus,
  ShieldAlert,
  ShieldCheck,
  X,
  Bell,
  Server,
} from 'lucide-react';
import type { PortfolioOverviewPayload, SiteStack, SiteSummary } from '../../shared/types';
import { apiRequest, ApiError } from '../lib/api';

interface PortfolioViewProps {
  portfolio: PortfolioOverviewPayload;
  onRefresh: () => Promise<void>;
  onNavigateBilling: () => void;
}

const STACK_LABELS: Record<SiteStack, string> = {
  webflow: 'Webflow',
  shopify: 'Shopify',
  nextjs: 'Next.js',
  wordpress: 'WordPress',
  custom: 'Custom',
};

function formatShortDate(iso: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

function formatDateTime(iso: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  return d.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatKb(bytes: number): string {
  return `${(bytes / 1024).toFixed(1)} KB`;
}

export function PortfolioView({ portfolio, onRefresh, onNavigateBilling }: PortfolioViewProps) {
  const [selectedSite, setSelectedSite] = useState<SiteSummary | null>(null);
  const [stackFilter, setStackFilter] = useState<'all' | SiteStack>('all');
  const [showAddModal, setShowAddModal] = useState(false);

  // Add site form state
  const [clientName, setClientName] = useState('');
  const [siteName, setSiteName] = useState('');
  const [siteUrl, setSiteUrl] = useState('');
  const [siteStack, setSiteStack] = useState<SiteStack>('webflow');
  const [addError, setAddError] = useState<string | null>(null);
  const [addLoading, setAddLoading] = useState(false);

  const { stats, sites, incidents, alertChannels, recentAlertLogs } = portfolio;

  const filteredSites =
    stackFilter === 'all' ? sites : sites.filter((s) => s.stack === stackFilter);

  const visualWarningSite = sites.find((s) => s.visualDiffStatus !== 'ok');

  async function handleAddSite(e: React.FormEvent) {
    e.preventDefault();
    setAddError(null);
    setAddLoading(true);
    try {
      await apiRequest('sites', {
        method: 'POST',
        body: {
          clientName,
          name: siteName,
          url: siteUrl,
          stack: siteStack,
        },
      });
      setClientName('');
      setSiteName('');
      setSiteUrl('');
      setShowAddModal(false);
      await onRefresh();
    } catch (err) {
      setAddError(err instanceof ApiError ? err.message : 'Unable to add client site.');
    } finally {
      setAddLoading(false);
    }
  }

  return (
    <div>
      <header className="cw-page-header">
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
            <span className="cw-badge cw-badge-teal">
              <ShieldCheck size={12} /> 3-Region 2-of-3 Quorum Active
            </span>
            <span className="cw-badge cw-badge-neutral">
              {portfolio.branding.customDomain ?? 'Custom domain ready'}
            </span>
          </div>
          <h1 className="cw-page-title">{portfolio.agency.name} — Client Portfolio</h1>
          <p className="cw-page-subtitle">
            Real-time 30-day uptime, SSL/DNS/DMARC hygiene, and zero-binary visual-breakage diffs across your client retainers.
          </p>
        </div>

        <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
          <button
            type="button"
            className="cw-btn cw-btn-secondary"
            onClick={onNavigateBilling}
          >
            {stats.totalSites} / {stats.siteLimit} Plan Sites
          </button>
          <button
            type="button"
            className="cw-btn cw-btn-primary"
            onClick={() => {
              setAddError(null);
              setShowAddModal(true);
            }}
          >
            <Plus size={15} /> Add Client Site
          </button>
        </div>
      </header>

      {/* Top KPI Strip */}
      <section className="cw-kpi-grid" aria-label="Portfolio health summary">
        <div className="cw-kpi-card">
          <div className="cw-kpi-label">
            <span>Monitored Sites</span>
            <Globe size={15} color="#0d9488" />
          </div>
          <div className="cw-kpi-value tabular">
            {stats.totalSites}{' '}
            <span style={{ fontSize: 15, fontWeight: 600, color: 'var(--cw-text-muted)' }}>
              / {stats.siteLimit}
            </span>
          </div>
          <div className="cw-kpi-meta">
            {stats.sitesUp} healthy · {stats.sitesDegraded} warning · {stats.sitesDown} down
          </div>
        </div>

        <div className="cw-kpi-card">
          <div className="cw-kpi-label">
            <span>30-Day Avg Uptime</span>
            <CheckCircle2 size={15} color="#10b981" />
          </div>
          <div className="cw-kpi-value tabular">{stats.avgUptime30d.toFixed(2)}%</div>
          <div className="cw-kpi-meta">
            Avg p95 latency: <strong className="tabular">{stats.avgP95LatencyMs} ms</strong>
          </div>
        </div>

        <div className="cw-kpi-card">
          <div className="cw-kpi-label">
            <span>Visual-Breakage &amp; TLS</span>
            <Eye size={15} color={stats.visualWarningsCount > 0 ? '#d97706' : '#10b981'} />
          </div>
          <div className="cw-kpi-value tabular">
            {stats.visualWarningsCount}{' '}
            <span style={{ fontSize: 14, fontWeight: 600, color: 'var(--cw-text-secondary)' }}>
              visual alert{stats.visualWarningsCount === 1 ? '' : 's'}
            </span>
          </div>
          <div className="cw-kpi-meta">
            {stats.sslExpiringCount} SSL expiring &lt;30d · {stats.dmarcWarningsCount} DMARC advisory
          </div>
        </div>

        <div className="cw-kpi-card">
          <div className="cw-kpi-label">
            <span>Quorum Protection</span>
            <ShieldCheck size={15} color="#4f46e5" />
          </div>
          <div className="cw-kpi-value tabular">
            {stats.falsePositivesBlocked30d}{' '}
            <span style={{ fontSize: 14, fontWeight: 600, color: 'var(--cw-text-secondary)' }}>
              false alarms blocked
            </span>
          </div>
          <div className="cw-kpi-meta">
            {stats.openIncidentsCount} open · {stats.resolvedIncidentsCount} resolved quorum incident
          </div>
        </div>
      </section>

      {/* Visual-Breakage Diff Warning Callout */}
      {visualWarningSite && (
        <section className="cw-alert-banner" aria-label="Visual breakage warning">
          <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start', maxWidth: 820 }}>
            <AlertTriangle size={20} color="#b45309" style={{ marginTop: 2, flexShrink: 0 }} />
            <div>
              <div style={{ fontWeight: 700, color: '#92400e', fontSize: 14 }}>
                Visual-Breakage Diff Warning detected on {visualWarningSite.name} ({STACK_LABELS[visualWarningSite.stack]})
              </div>
              <div style={{ color: '#78350f', fontSize: 13, marginTop: 3 }}>
                {visualWarningSite.visualDiffSummary}
              </div>
            </div>
          </div>
          <button
            type="button"
            className="cw-btn cw-btn-dark"
            onClick={() => setSelectedSite(visualWarningSite)}
          >
            <Eye size={14} /> Inspect Baseline vs Latest Diff
          </button>
        </section>
      )}

      {/* Main Client Sites Table */}
      <section className="cw-card" aria-labelledby="portfolio-sites-heading">
        <div className="cw-card-header">
          <div>
            <h2 id="portfolio-sites-heading" className="cw-card-title">
              Client Sites &amp; 30-Day Telemetry
            </h2>
            <div style={{ fontSize: 12.5, color: 'var(--cw-text-muted)', marginTop: 2 }}>
              Hover 30-day bars for regional quorum latency; click any site to inspect DOM diff, DNS, and DMARC records.
            </div>
          </div>

          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }} role="group" aria-label="Filter by stack">
            {(['all', 'webflow', 'shopify', 'nextjs'] as const).map((stack) => (
              <button
                key={stack}
                type="button"
                className={`cw-btn ${stackFilter === stack ? 'cw-btn-dark' : 'cw-btn-secondary'}`}
                style={{ padding: '6px 11px', fontSize: 12 }}
                onClick={() => setStackFilter(stack)}
              >
                {stack === 'all' ? `All (${sites.length})` : STACK_LABELS[stack]}
              </button>
            ))}
          </div>
        </div>

        <div
          tabIndex={0}
          role="region"
          aria-labelledby="portfolio-sites-heading"
          className="cw-table-wrapper"
        >
          <table className="cw-table">
            <thead>
              <tr>
                <th scope="col">Client Site</th>
                <th scope="col">Stack</th>
                <th scope="col">Status &amp; 30d Uptime</th>
                <th scope="col">SSL / DNS / DMARC</th>
                <th scope="col">Visual Diff</th>
                <th scope="col">Inspect</th>
              </tr>
            </thead>
            <tbody>
              {filteredSites.length === 0 ? (
                <tr>
                  <td colSpan={6} style={{ textAlign: 'center', padding: 32, color: 'var(--cw-text-muted)' }}>
                    No client sites match this stack filter yet. Click &ldquo;Add Client Site&rdquo; to monitor a domain.
                  </td>
                </tr>
              ) : (
                filteredSites.map((site) => (
                  <tr key={site.id}>
                    <th scope="row">
                      <div style={{ fontWeight: 700, color: 'var(--cw-text)' }}>{site.name}</div>
                      <div style={{ fontSize: 12, color: 'var(--cw-text-muted)' }}>
                        {site.clientName} · <span className="mono">{site.url.replace(/^https?:\/\//, '')}</span>
                      </div>
                    </th>

                    <td>
                      <span className="cw-badge cw-badge-neutral">{STACK_LABELS[site.stack]}</span>
                    </td>

                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <span
                          className={`cw-badge ${
                            site.status === 'up'
                              ? 'cw-badge-up'
                              : site.status === 'degraded'
                                ? 'cw-badge-warn'
                                : 'cw-badge-down'
                          }`}
                        >
                          <span
                            className={`cw-dot ${
                              site.status === 'up'
                                ? 'cw-dot-up'
                                : site.status === 'degraded'
                                  ? 'cw-dot-warn'
                                  : 'cw-dot-down'
                            }`}
                          />
                          {site.status === 'up' ? 'Healthy' : site.status === 'degraded' ? 'Warning' : 'Down'}
                        </span>
                        <span className="tabular" style={{ fontWeight: 700, fontSize: 13 }}>
                          {site.uptime30d.toFixed(2)}%
                        </span>
                        <span className="tabular" style={{ fontSize: 12, color: 'var(--cw-text-muted)' }}>
                          p95 {site.p95LatencyMs}ms
                        </span>
                      </div>

                      <div className="cw-uptime-bars" aria-label={`30 day uptime history for ${site.name}`}>
                        {site.history30d.map((h, idx) => {
                          const barClass =
                            h.status === 'down'
                              ? 'down'
                              : h.status === 'degraded'
                                ? 'degraded'
                                : h.quorumUpCount === 2
                                  ? 'blip'
                                  : '';
                          const title = `${formatShortDate(h.checkedAt)} — ${h.status.toUpperCase()} (${h.quorumUpCount}/3 regions, ${h.latencyMs}ms)${
                            h.quorumUpCount === 2 ? ' · 1-region blip filtered by 2/3 quorum' : ''
                          }`;
                          return <span key={idx} className={`cw-uptime-bar ${barClass}`} title={title} />;
                        })}
                      </div>
                    </td>

                    <td>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
                        <span
                          className={`cw-badge ${
                            site.sslStatus === 'valid' ? 'cw-badge-up' : 'cw-badge-warn'
                          }`}
                          title={site.sslIssuer ?? undefined}
                        >
                          <Lock size={11} /> SSL {site.sslDaysRemaining ?? '—'}d
                        </span>
                        <span className="cw-badge cw-badge-up">DNS OK</span>
                        <span
                          className={`cw-badge ${
                            site.dmarcStatus === 'ok' ? 'cw-badge-up' : 'cw-badge-warn'
                          }`}
                          title={site.dmarcRecord ?? 'No DMARC TXT record'}
                        >
                          DMARC {site.dmarcStatus === 'ok' ? 'Enforced' : 'p=none'}
                        </span>
                      </div>
                    </td>

                    <td>
                      {site.visualDiffStatus === 'ok' ? (
                        <span className="cw-badge cw-badge-up">
                          <CheckCircle2 size={12} /> Baseline Match
                        </span>
                      ) : (
                        <span className="cw-badge cw-badge-warn">
                          <AlertTriangle size={12} /> Diff Warning
                        </span>
                      )}
                    </td>

                    <td>
                      <button
                        type="button"
                        className="cw-btn cw-btn-secondary"
                        style={{ padding: '6px 11px', fontSize: 12 }}
                        onClick={() => setSelectedSite(site)}
                      >
                        Details
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Bottom Operational Row: Quorum Incident + Alert Channels & Logs */}
      <div className="cw-two-col">
        <section className="cw-card" aria-label="Recent 2-of-3 quorum incidents">
          <div className="cw-card-header">
            <h2 className="cw-card-title">Recent 2-of-3 Quorum Incidents</h2>
            <span className="cw-badge cw-badge-indigo">Zero Single-Region Noise</span>
          </div>
          <div className="cw-card-body">
            {incidents.length === 0 ? (
              <div style={{ color: 'var(--cw-text-muted)', fontSize: 13 }}>
                No incidents recorded yet for this agency portfolio.
              </div>
            ) : (
              incidents.map((inc) => (
                <div key={inc.id}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10, marginBottom: 8 }}>
                    <div>
                      <div style={{ fontWeight: 700, fontSize: 14 }}>{inc.title}</div>
                      <div style={{ fontSize: 12.5, color: 'var(--cw-text-secondary)' }}>
                        {inc.siteName} ({inc.clientName}) · {inc.quorumSummary}
                      </div>
                    </div>
                    <span className={`cw-badge ${inc.status === 'resolved' ? 'cw-badge-up' : 'cw-badge-down'}`}>
                      {inc.status.toUpperCase()}
                    </span>
                  </div>

                  {inc.rootCause && (
                    <div
                      style={{
                        background: '#f8fafc',
                        border: '1px solid var(--cw-border)',
                        borderRadius: 8,
                        padding: '8px 11px',
                        fontSize: 12.5,
                        color: 'var(--cw-text-secondary)',
                        marginBottom: 14,
                      }}
                    >
                      <strong>Root cause:</strong> {inc.rootCause}
                    </div>
                  )}

                  <ul className="cw-timeline">
                    {inc.events.map((ev) => (
                      <li key={ev.id} className="cw-timeline-item">
                        <span
                          className={`cw-timeline-dot ${
                            ev.eventType === 'detected'
                              ? 'critical'
                              : ev.eventType === 'resolved'
                                ? 'resolved'
                                : ev.eventType === 'alert_sent'
                                  ? 'alert'
                                  : ''
                          }`}
                        />
                        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, fontSize: 12 }}>
                          <strong>{ev.actor}</strong>
                          <span className="tabular" style={{ color: 'var(--cw-text-muted)' }}>
                            {formatDateTime(ev.createdAt)}
                          </span>
                        </div>
                        <div style={{ fontSize: 12.5, color: 'var(--cw-text-secondary)', marginTop: 2 }}>
                          {ev.message}
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              ))
            )}
          </div>
        </section>

        <section className="cw-card" aria-label="Alert channels and delivery logs">
          <div className="cw-card-header">
            <h2 className="cw-card-title">Alert Channels &amp; Delivery Log</h2>
            <span className="cw-badge cw-badge-teal">Sandbox Ready</span>
          </div>
          <div className="cw-card-body">
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 10, marginBottom: 18 }}>
              {alertChannels.map((ch) => (
                <div
                  key={ch.id}
                  style={{
                    border: '1px solid var(--cw-border)',
                    borderRadius: 9,
                    padding: '10px 12px',
                    background: '#f8fafc',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                    <span style={{ fontWeight: 700, fontSize: 12.5 }}>{ch.name}</span>
                    <span className="cw-badge cw-badge-neutral" style={{ fontSize: 10.5 }}>
                      {ch.mode}
                    </span>
                  </div>
                  <div className="mono" style={{ fontSize: 11.5, color: 'var(--cw-text-muted)', marginTop: 4, overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {ch.target}
                  </div>
                </div>
              ))}
            </div>

            <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--cw-text-muted)', textTransform: 'uppercase', letterSpacing: '0.04em', marginBottom: 10 }}>
              Recent Alert Delivery Receipts
            </div>

            {recentAlertLogs.length === 0 ? (
              <div style={{ fontSize: 13, color: 'var(--cw-text-muted)' }}>
                No alerts dispatched yet.
              </div>
            ) : (
              <div style={{ display: 'grid', gap: 10 }}>
                {recentAlertLogs.map((log) => (
                  <div
                    key={log.id}
                    style={{
                      display: 'flex',
                      gap: 10,
                      alignItems: 'flex-start',
                      padding: '10px 12px',
                      border: '1px solid var(--cw-border)',
                      borderRadius: 9,
                    }}
                  >
                    <Bell size={15} color="#0d9488" style={{ marginTop: 2, flexShrink: 0 }} />
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, fontSize: 12 }}>
                        <span style={{ fontWeight: 700 }}>
                          {log.channel?.toUpperCase() ?? 'ALERT'} · {log.siteName}
                        </span>
                        <span className="tabular" style={{ color: 'var(--cw-text-muted)' }}>
                          {formatDateTime(log.createdAt)}
                        </span>
                      </div>
                      <div style={{ fontSize: 12.5, color: 'var(--cw-text-secondary)', marginTop: 2 }}>
                        {log.message}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      </div>

      {/* Site Detail Inspector Drawer */}
      {selectedSite && (
        <div
          className="cw-drawer-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="drawer-site-title"
          onClick={() => setSelectedSite(null)}
        >
          <div className="cw-drawer" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, marginBottom: 18 }}>
              <div>
                <div style={{ display: 'flex', gap: 6, marginBottom: 6 }}>
                  <span className="cw-badge cw-badge-neutral">{STACK_LABELS[selectedSite.stack]}</span>
                  <span className={`cw-badge ${selectedSite.status === 'up' ? 'cw-badge-up' : 'cw-badge-warn'}`}>
                    {selectedSite.status === 'up' ? 'Healthy' : 'Visual Warning'}
                  </span>
                </div>
                <h2 id="drawer-site-title" style={{ margin: 0, fontSize: 20 }}>
                  {selectedSite.name}
                </h2>
                <div className="mono" style={{ fontSize: 12.5, color: 'var(--cw-text-muted)', marginTop: 2 }}>
                  {selectedSite.url} · Public status slug: /s/{selectedSite.publicSlug}
                </div>
              </div>
              <button
                type="button"
                className="cw-btn cw-btn-secondary"
                style={{ padding: 7 }}
                onClick={() => setSelectedSite(null)}
                aria-label="Close site inspector"
              >
                <X size={16} />
              </button>
            </div>

            {/* Visual-Breakage Diff Comparison */}
            <div className="cw-card" style={{ marginBottom: 16 }}>
              <div className="cw-card-header">
                <h3 className="cw-card-title" style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                  <Eye size={16} /> Zero-Binary Visual-Breakage Diff
                </h3>
                <span className={`cw-badge ${selectedSite.visualDiffStatus === 'ok' ? 'cw-badge-up' : 'cw-badge-warn'}`}>
                  {selectedSite.visualDiffStatus === 'ok' ? 'Matches Baseline' : 'Diff Warning'}
                </span>
              </div>
              <div className="cw-card-body">
                <p style={{ margin: '0 0 12px', fontSize: 13, color: 'var(--cw-text-secondary)' }}>
                  {selectedSite.visualDiffSummary}
                </p>
                {selectedSite.visualBaseline && selectedSite.visualLatest ? (
                  <div className="cw-diff-compare">
                    <div className="cw-diff-card">
                      <div style={{ fontSize: 11.5, fontWeight: 700, textTransform: 'uppercase', color: 'var(--cw-text-muted)', marginBottom: 8 }}>
                        Approved Baseline ({formatShortDate(selectedSite.visualBaseline.capturedAt)})
                      </div>
                      <div className="tabular" style={{ fontSize: 12.5, display: 'grid', gap: 4 }}>
                        <div>DOM Payload: <strong>{formatKb(selectedSite.visualBaseline.bodyBytes)}</strong></div>
                        <div>Sections / Headings: <strong>{selectedSite.visualBaseline.sectionCount} / {selectedSite.visualBaseline.headingCount}</strong></div>
                        <div>Primary CTAs: <strong>{selectedSite.visualBaseline.ctaCount}</strong></div>
                        <div>Stylesheets Loaded: <strong>{selectedSite.visualBaseline.stylesheetCount}</strong></div>
                        <div>Broken Assets: <strong>{selectedSite.visualBaseline.brokenAssets.length}</strong></div>
                        <div className="mono" style={{ fontSize: 11, color: 'var(--cw-text-muted)' }}>
                          {selectedSite.visualBaseline.fingerprint}
                        </div>
                      </div>
                    </div>

                    <div className={`cw-diff-card ${selectedSite.visualDiffStatus !== 'ok' ? 'warn' : ''}`}>
                      <div style={{ fontSize: 11.5, fontWeight: 700, textTransform: 'uppercase', color: 'var(--cw-text-muted)', marginBottom: 8 }}>
                        Latest Snapshot ({formatShortDate(selectedSite.visualLatest.capturedAt)})
                      </div>
                      <div className="tabular" style={{ fontSize: 12.5, display: 'grid', gap: 4 }}>
                        <div>DOM Payload: <strong>{formatKb(selectedSite.visualLatest.bodyBytes)}</strong></div>
                        <div>Sections / Headings: <strong>{selectedSite.visualLatest.sectionCount} / {selectedSite.visualLatest.headingCount}</strong></div>
                        <div>Primary CTAs: <strong>{selectedSite.visualLatest.ctaCount}</strong></div>
                        <div>Stylesheets Loaded: <strong>{selectedSite.visualLatest.stylesheetCount}</strong></div>
                        <div>Broken Assets: <strong>{selectedSite.visualLatest.brokenAssets.length}</strong></div>
                        <div className="mono" style={{ fontSize: 11, color: 'var(--cw-text-muted)' }}>
                          {selectedSite.visualLatest.fingerprint}
                        </div>
                      </div>
                      {selectedSite.visualLatest.brokenAssets.length > 0 && (
                        <div style={{ marginTop: 8, paddingTop: 8, borderTop: '1px solid #fde68a', fontSize: 11.5, color: '#92400e' }}>
                          <strong>Failed critical asset:</strong>
                          <div className="mono" style={{ wordBreak: 'break-all', marginTop: 2 }}>
                            {selectedSite.visualLatest.brokenAssets[0]}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                ) : (
                  <div style={{ fontSize: 12.5, color: 'var(--cw-text-muted)' }}>
                    Baseline capture runs automatically during Stage 2 live check execution.
                  </div>
                )}
              </div>
            </div>

            {/* SSL / DNS / DMARC Telemetry */}
            <div className="cw-card" style={{ marginBottom: 16 }}>
              <div className="cw-card-header">
                <h3 className="cw-card-title" style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                  <Server size={16} /> SSL, DNS &amp; DMARC Hygiene
                </h3>
              </div>
              <div className="cw-card-body" style={{ display: 'grid', gap: 12, fontSize: 13 }}>
                <div>
                  <div style={{ fontWeight: 700, marginBottom: 2 }}>TLS / SSL Certificate</div>
                  <div style={{ color: 'var(--cw-text-secondary)' }}>
                    Issuer: <strong>{selectedSite.sslIssuer ?? 'Pending'}</strong> · Expires in{' '}
                    <strong className="tabular">{selectedSite.sslDaysRemaining ?? '—'} days</strong> ({formatShortDate(selectedSite.sslExpiresAt)})
                  </div>
                </div>
                <div>
                  <div style={{ fontWeight: 700, marginBottom: 2 }}>DNS Records (A / MX)</div>
                  <div className="mono" style={{ fontSize: 12, color: 'var(--cw-text-secondary)' }}>
                    A: {selectedSite.dnsRecords.a.join(', ') || 'Pending live lookup'}
                  </div>
                  <div className="mono" style={{ fontSize: 12, color: 'var(--cw-text-secondary)' }}>
                    MX: {selectedSite.dnsRecords.mx.join(', ') || 'Pending live lookup'}
                  </div>
                </div>
                <div>
                  <div style={{ fontWeight: 700, marginBottom: 2, display: 'flex', alignItems: 'center', gap: 6 }}>
                    DMARC TXT Record
                    {selectedSite.dmarcStatus !== 'ok' && <ShieldAlert size={14} color="#d97706" />}
                  </div>
                  <div
                    className="mono"
                    style={{
                      fontSize: 11.5,
                      background: '#f8fafc',
                      border: '1px solid var(--cw-border)',
                      borderRadius: 6,
                      padding: '8px 10px',
                      wordBreak: 'break-all',
                    }}
                  >
                    {selectedSite.dmarcRecord ?? 'No DMARC TXT record detected yet.'}
                  </div>
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12, color: 'var(--cw-text-muted)' }}>
              <Clock size={14} /> Live on-demand 3-region check trigger &amp; &ldquo;Accept Baseline&rdquo; action arrive in Stage 2.
            </div>
          </div>
        </div>
      )}

      {/* Add Client Site Modal */}
      {showAddModal && (
        <div
          className="cw-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="add-site-title"
          onClick={() => setShowAddModal(false)}
        >
          <div className="cw-modal" onClick={(e) => e.stopPropagation()}>
            <div className="cw-card-header">
              <h2 id="add-site-title" className="cw-card-title">
                Add Client Site to Portfolio ({stats.totalSites} / {stats.siteLimit})
              </h2>
              <button
                type="button"
                className="cw-btn cw-btn-secondary"
                style={{ padding: 6 }}
                onClick={() => setShowAddModal(false)}
                aria-label="Close modal"
              >
                <X size={15} />
              </button>
            </div>
            <div className="cw-card-body">
              {addError && (
                <div className="cw-error-box" role="alert">
                  {addError}
                </div>
              )}
              <form onSubmit={handleAddSite}>
                <div className="cw-field">
                  <label htmlFor="add-client-name" className="cw-label">
                    Client Company Name
                  </label>
                  <input
                    id="add-client-name"
                    type="text"
                    className="cw-input"
                    placeholder="e.g. Summit Dental Group"
                    value={clientName}
                    onChange={(e) => setClientName(e.target.value)}
                    required
                  />
                </div>
                <div className="cw-field">
                  <label htmlFor="add-site-name" className="cw-label">
                    Monitor Label
                  </label>
                  <input
                    id="add-site-name"
                    type="text"
                    className="cw-input"
                    placeholder="e.g. Summit Dental Marketing Site"
                    value={siteName}
                    onChange={(e) => setSiteName(e.target.value)}
                    required
                  />
                </div>
                <div className="cw-field">
                  <label htmlFor="add-site-url" className="cw-label">
                    Production URL
                  </label>
                  <input
                    id="add-site-url"
                    type="url"
                    className="cw-input"
                    placeholder="https://example.com"
                    value={siteUrl}
                    onChange={(e) => setSiteUrl(e.target.value)}
                    required
                  />
                </div>
                <div className="cw-field">
                  <label htmlFor="add-site-stack" className="cw-label">
                    Site Stack
                  </label>
                  <select
                    id="add-site-stack"
                    className="cw-select"
                    value={siteStack}
                    onChange={(e) => setSiteStack(e.target.value as SiteStack)}
                  >
                    <option value="webflow">Webflow</option>
                    <option value="shopify">Shopify</option>
                    <option value="nextjs">Next.js</option>
                    <option value="wordpress">WordPress</option>
                    <option value="custom">Custom / Multi-Stack</option>
                  </select>
                </div>
                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 18 }}>
                  <button
                    type="button"
                    className="cw-btn cw-btn-secondary"
                    onClick={() => setShowAddModal(false)}
                  >
                    Cancel
                  </button>
                  <button type="submit" className="cw-btn cw-btn-primary" disabled={addLoading}>
                    {addLoading ? 'Adding site...' : 'Add Client Site'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
