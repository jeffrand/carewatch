import { BellRing, CheckCircle2, Mail, MessageSquare, PhoneCall, Webhook } from 'lucide-react';
import type { PortfolioOverviewPayload } from '../../shared/types';

interface IncidentsAlertsViewProps {
  portfolio: PortfolioOverviewPayload;
}

function formatDateTime(iso: string | null): string {
  if (!iso) return '—';
  return new Date(iso).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function channelIcon(type: string) {
  switch (type) {
    case 'slack':
      return <MessageSquare size={16} color="#0d9488" />;
    case 'email':
      return <Mail size={16} color="#4f46e5" />;
    case 'voice_sms':
      return <PhoneCall size={16} color="#d97706" />;
    default:
      return <Webhook size={16} color="#0f172a" />;
  }
}

export function IncidentsAlertsView({ portfolio }: IncidentsAlertsViewProps) {
  const { incidents, alertChannels, recentAlertLogs } = portfolio;

  return (
    <div>
      <header className="cw-page-header">
        <div>
          <span className="cw-badge cw-badge-indigo" style={{ marginBottom: 6 }}>
            <BellRing size={12} /> 2-of-3 Quorum Incident Ledger &amp; Sandbox Alert Channels
          </span>
          <h1 className="cw-page-title">Incidents &amp; Alert Delivery History</h1>
          <p className="cw-page-subtitle">
            Review quorum-verified incident timelines and configured agency escalation channels. Interactive acknowledge/escalate mutations &amp; live test triggers ship in Stage 2.
          </p>
        </div>
      </header>

      <section className="cw-card" style={{ marginBottom: 20 }}>
        <div className="cw-card-header">
          <h2 className="cw-card-title">Configured Agency Alert Channels ({alertChannels.length})</h2>
          <span className="cw-badge cw-badge-teal">Sandbox Mode Active</span>
        </div>
        <div className="cw-card-body" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))', gap: 14 }}>
          {alertChannels.map((ch) => (
            <div
              key={ch.id}
              style={{
                border: '1px solid var(--cw-border)',
                borderRadius: 10,
                padding: 14,
                background: '#f8fafc',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                <span style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700 }}>
                  {channelIcon(ch.type)}
                  {ch.name}
                </span>
                <span className="cw-badge cw-badge-up">{ch.enabled ? 'Enabled' : 'Paused'}</span>
              </div>
              <div className="mono" style={{ fontSize: 12, color: 'var(--cw-text-secondary)', wordBreak: 'break-all' }}>
                {ch.target}
              </div>
              <div style={{ fontSize: 11.5, color: 'var(--cw-text-muted)', marginTop: 8 }}>
                Mode: <strong>{ch.mode}</strong> · Last delivered: {formatDateTime(ch.lastDeliveredAt)}
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="cw-card" style={{ marginBottom: 20 }}>
        <div className="cw-card-header">
          <h2 className="cw-card-title">Quorum Incident Timelines</h2>
          <span className="cw-badge cw-badge-up">
            <CheckCircle2 size={12} /> {incidents.length} recorded
          </span>
        </div>
        <div className="cw-card-body">
          {incidents.length === 0 ? (
            <div style={{ color: 'var(--cw-text-muted)' }}>No incidents recorded for this agency.</div>
          ) : (
            incidents.map((inc) => (
              <div key={inc.id}>
                <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 10, marginBottom: 12 }}>
                  <div>
                    <h3 style={{ margin: 0, fontSize: 16 }}>{inc.title}</h3>
                    <div style={{ fontSize: 13, color: 'var(--cw-text-secondary)', marginTop: 2 }}>
                      <strong>{inc.siteName}</strong> ({inc.clientName}) — {inc.quorumSummary}
                    </div>
                  </div>
                  <span className={`cw-badge ${inc.status === 'resolved' ? 'cw-badge-up' : 'cw-badge-down'}`}>
                    {inc.status.toUpperCase()}
                  </span>
                </div>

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
                      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, fontSize: 12.5 }}>
                        <strong>
                          {ev.actor}
                          {ev.channel ? ` · ${ev.channel.toUpperCase()}` : ''}
                        </strong>
                        <span className="tabular" style={{ color: 'var(--cw-text-muted)' }}>
                          {formatDateTime(ev.createdAt)}
                        </span>
                      </div>
                      <div style={{ fontSize: 13, color: 'var(--cw-text-secondary)', marginTop: 2 }}>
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

      <section className="cw-card">
        <div className="cw-card-header">
          <h2 className="cw-card-title">Recent Alert Delivery Receipts ({recentAlertLogs.length})</h2>
        </div>
        <div className="cw-card-body">
          {recentAlertLogs.length === 0 ? (
            <div style={{ color: 'var(--cw-text-muted)' }}>No alert delivery receipts yet.</div>
          ) : (
            <div style={{ display: 'grid', gap: 10 }}>
              {recentAlertLogs.map((log) => (
                <div
                  key={log.id}
                  style={{
                    border: '1px solid var(--cw-border)',
                    borderRadius: 8,
                    padding: '10px 14px',
                    display: 'flex',
                    justifyContent: 'space-between',
                    gap: 12,
                    flexWrap: 'wrap',
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 700, fontSize: 13 }}>
                      [{log.channel?.toUpperCase() ?? 'EVENT'}] {log.siteName} — {log.incidentTitle}
                    </div>
                    <div style={{ fontSize: 12.5, color: 'var(--cw-text-secondary)', marginTop: 2 }}>
                      {log.message}
                    </div>
                  </div>
                  <div className="tabular" style={{ fontSize: 12, color: 'var(--cw-text-muted)' }}>
                    {formatDateTime(log.createdAt)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
