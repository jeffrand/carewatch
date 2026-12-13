import {
  LayoutGrid,
  BellRing,
  CreditCard,
  Activity,
  Palette,
  LogOut,
  ShieldCheck,
} from 'lucide-react';
import type { AgencySummary, BrandingSummary, SubscriptionSummary, UserSummary } from '../../shared/types';
import type { AppRoute } from '../lib/paths';

interface SidebarProps {
  route: AppRoute;
  onNavigate: (route: AppRoute) => void;
  user: UserSummary;
  agency: AgencySummary;
  branding: BrandingSummary;
  subscription: SubscriptionSummary;
  sitesCount: number;
  visualWarningsCount: number;
  onLogout: () => void;
}

export function Sidebar({
  route,
  onNavigate,
  user,
  agency,
  branding,
  subscription,
  sitesCount,
  visualWarningsCount,
  onLogout,
}: SidebarProps) {
  const utilizationPct = Math.min(100, Math.round((sitesCount / subscription.siteLimit) * 100));
  const tierLabel = subscription.planTier.charAt(0).toUpperCase() + subscription.planTier.slice(1);
  const monthlyUsd = Math.round(subscription.monthlyPriceCents / 100);

  return (
    <aside className="cw-sidebar" aria-label="Agency portal navigation">
      <div className="cw-brand-card">
        <div
          className="cw-brand-logo"
          style={{ background: branding.primaryColor }}
          aria-hidden="true"
        >
          {branding.logoSvg ? (
            <span dangerouslySetInnerHTML={{ __html: branding.logoSvg }} />
          ) : (
            <ShieldCheck size={20} color="#2dd4bf" />
          )}
        </div>
        <div style={{ minWidth: 0 }}>
          <div className="cw-brand-name" title={branding.agencyDisplayName}>
            {branding.agencyDisplayName}
          </div>
          <div className="cw-brand-badge">
            <ShieldCheck size={12} /> 100% White-Label ($0 fee)
          </div>
        </div>
      </div>

      <nav aria-label="Primary sections">
        <div className="cw-nav-group-label">Care-Plan Portal</div>

        <button
          type="button"
          className={`cw-nav-btn ${route === 'portfolio' ? 'active' : ''}`}
          aria-current={route === 'portfolio' ? 'page' : undefined}
          onClick={() => onNavigate('portfolio')}
        >
          <span className="cw-nav-btn-left">
            <LayoutGrid size={16} />
            <span>Client Portfolio</span>
          </span>
          <span className={`cw-nav-pill ${visualWarningsCount > 0 ? 'warn' : ''}`}>
            {sitesCount}
          </span>
        </button>

        <button
          type="button"
          className={`cw-nav-btn ${route === 'incidents' ? 'active' : ''}`}
          aria-current={route === 'incidents' ? 'page' : undefined}
          onClick={() => onNavigate('incidents')}
        >
          <span className="cw-nav-btn-left">
            <BellRing size={16} />
            <span>Incidents &amp; Alerts</span>
          </span>
          <span className="cw-nav-pill">Quorum</span>
        </button>

        <button
          type="button"
          className={`cw-nav-btn ${route === 'billing' ? 'active' : ''}`}
          aria-current={route === 'billing' ? 'page' : undefined}
          onClick={() => onNavigate('billing')}
        >
          <span className="cw-nav-btn-left">
            <CreditCard size={16} />
            <span>Billing &amp; Tiers</span>
          </span>
          <span className="cw-nav-pill">${monthlyUsd}/mo</span>
        </button>

        <div className="cw-nav-group-label">Upcoming Modules</div>

        <button
          type="button"
          className={`cw-nav-btn ${route === 'checks' ? 'active' : ''}`}
          aria-current={route === 'checks' ? 'page' : undefined}
          onClick={() => onNavigate('checks')}
        >
          <span className="cw-nav-btn-left">
            <Activity size={16} />
            <span>Checks &amp; CSV Import</span>
          </span>
          <span className="cw-nav-pill">Stage 2</span>
        </button>

        <button
          type="button"
          className={`cw-nav-btn ${route === 'branding' ? 'active' : ''}`}
          aria-current={route === 'branding' ? 'page' : undefined}
          onClick={() => onNavigate('branding')}
        >
          <span className="cw-nav-btn-left">
            <Palette size={16} />
            <span>Branding &amp; PDFs</span>
          </span>
          <span className="cw-nav-pill">Stage 3</span>
        </button>
      </nav>

      <div className="cw-sidebar-footer">
        <div className="cw-plan-meter">
          <div className="cw-plan-meter-top">
            <span style={{ fontWeight: 700, color: '#f8fafc' }}>{tierLabel} Plan</span>
            <span className="tabular" style={{ color: '#5eead4', fontWeight: 600 }}>
              {sitesCount} / {subscription.siteLimit} sites
            </span>
          </div>
          <div className="cw-progress-track" aria-hidden="true">
            <div className="cw-progress-fill" style={{ width: `${Math.max(4, utilizationPct)}%` }} />
          </div>
          <div style={{ fontSize: 11, color: '#94a3b8', marginTop: 7, display: 'flex', justifyContent: 'space-between' }}>
            <span>{subscription.billingMode === 'live' ? 'Stripe Live' : 'Billing Sandbox'}</span>
            <button
              type="button"
              onClick={() => onNavigate('billing')}
              style={{
                border: 'none',
                background: 'transparent',
                color: '#5eead4',
                fontSize: 11,
                fontWeight: 600,
                cursor: 'pointer',
                padding: 0,
              }}
            >
              Manage tier &rarr;
            </button>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: 13, fontWeight: 600, color: '#f8fafc', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {user.name}
            </div>
            <div style={{ fontSize: 11, color: '#94a3b8', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {agency.slug} · {user.email}
            </div>
          </div>
          <button
            type="button"
            className="cw-btn cw-btn-ghost-dark"
            style={{ padding: '7px 10px' }}
            onClick={onLogout}
            title="Sign out"
            aria-label="Sign out"
          >
            <LogOut size={14} />
          </button>
        </div>
      </div>
    </aside>
  );
}
