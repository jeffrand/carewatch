import { Activity, Palette, CheckCircle2, ArrowRight } from 'lucide-react';
import type { BrandingSummary } from '../../shared/types';

interface StagePlaceholderViewProps {
  stage: 2 | 3;
  branding: BrandingSummary;
  onBackToPortfolio: () => void;
}

export function StagePlaceholderView({
  stage,
  branding,
  onBackToPortfolio,
}: StagePlaceholderViewProps) {
  if (stage === 2) {
    return (
      <div>
        <header className="cw-page-header">
          <div>
            <span className="cw-badge cw-badge-indigo" style={{ marginBottom: 6 }}>
              <Activity size={12} /> Living Plan — Stage 2 Module
            </span>
            <h1 className="cw-page-title">Live 3-Region Check Engine &amp; 60s UptimeRobot CSV Importer</h1>
            <p className="cw-page-subtitle">
              Database schema (`sites`, `check_runs`, `incidents`, `incident_events`, `alert_channels`) is ready in Stage 1; live execution &amp; bulk CSV migration land next in Stage 2.
            </p>
          </div>
          <button type="button" className="cw-btn cw-btn-secondary" onClick={onBackToPortfolio}>
            Back to Portfolio <ArrowRight size={14} />
          </button>
        </header>

        <div className="cw-card cw-card-body" style={{ display: 'grid', gap: 14 }}>
          <h2 style={{ margin: 0, fontSize: 16 }}>Planned Stage 2 Capabilities</h2>
          <ul style={{ margin: 0, paddingLeft: 20, display: 'grid', gap: 8, color: 'var(--cw-text-secondary)' }}>
            <li>Live HTTP/HTTPS fetch, TLS/X.509 SSL expiry inspection, DNS A/MX &amp; DMARC TXT lookups wrapped in a 3-region (US-East, EU-West, US-West) 2-of-3 quorum engine (&le;4s per probe).</li>
            <li>Deterministic 1-of-3 blip vs 2-of-3 outage simulator + zero-binary visual-breakage diff baseline capture and &ldquo;Accept Baseline&rdquo; action.</li>
            <li>60-second UptimeRobot CSV bulk importer with live preview validation and 1-click sample CSV demo loader.</li>
            <li>Interactive incident Acknowledge, Escalate &amp; Resolve timeline controls with Sandbox &amp; Live Slack/Webhook/Email/Voice-SMS alert dispatch.</li>
          </ul>
        </div>
      </div>
    );
  }

  return (
    <div>
      <header className="cw-page-header">
        <div>
          <span className="cw-badge cw-badge-teal" style={{ marginBottom: 6 }}>
            <Palette size={12} /> Living Plan — Stage 3 Module
          </span>
          <h1 className="cw-page-title">White-Label Branding Studio, Public Status Pages &amp; Care-Plan PDFs</h1>
          <p className="cw-page-subtitle">
            Your agency&apos;s white-label config is pre-seeded and persisted in SQLite (`branding_configs`) at $0 extra fee. Interactive branding editor, `/s/:slug` public pages &amp; binary `pdfkit` reports ship in Stage 3.
          </p>
        </div>
        <button type="button" className="cw-btn cw-btn-secondary" onClick={onBackToPortfolio}>
          Back to Portfolio <ArrowRight size={14} />
        </button>
      </header>

      <div className="cw-card cw-card-body" style={{ display: 'grid', gap: 14 }}>
        <h2 style={{ margin: 0, fontSize: 16 }}>Active Pre-Seeded White-Label Profile (Included at $0/mo)</h2>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 12 }}>
          <div style={{ padding: 12, borderRadius: 8, background: '#f8fafc', border: '1px solid var(--cw-border)' }}>
            <div style={{ fontSize: 11.5, color: 'var(--cw-text-muted)', fontWeight: 700 }}>AGENCY DISPLAY NAME</div>
            <div style={{ fontWeight: 700, marginTop: 4 }}>{branding.agencyDisplayName}</div>
          </div>
          <div style={{ padding: 12, borderRadius: 8, background: '#f8fafc', border: '1px solid var(--cw-border)' }}>
            <div style={{ fontSize: 11.5, color: 'var(--cw-text-muted)', fontWeight: 700 }}>CUSTOM STATUS DOMAIN</div>
            <div className="mono" style={{ fontWeight: 700, marginTop: 4 }}>{branding.customDomain ?? 'Not set'}</div>
          </div>
          <div style={{ padding: 12, borderRadius: 8, background: '#f8fafc', border: '1px solid var(--cw-border)' }}>
            <div style={{ fontSize: 11.5, color: 'var(--cw-text-muted)', fontWeight: 700 }}>DKIM SENDER EMAIL</div>
            <div className="mono" style={{ fontWeight: 700, marginTop: 4 }}>
              {branding.dkimSenderEmail ?? 'Not set'}{' '}
              <span className="cw-badge cw-badge-up" style={{ marginLeft: 4 }}>
                <CheckCircle2 size={10} /> {branding.dkimStatus}
              </span>
            </div>
          </div>
          <div style={{ padding: 12, borderRadius: 8, background: '#f8fafc', border: '1px solid var(--cw-border)' }}>
            <div style={{ fontSize: 11.5, color: 'var(--cw-text-muted)', fontWeight: 700 }}>WATERMARK REMOVAL</div>
            <div style={{ fontWeight: 700, marginTop: 4, color: '#047857' }}>
              {branding.hideCarewatchBranding ? 'Zero CareWatch Branding ($0 fee)' : 'Default'}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
