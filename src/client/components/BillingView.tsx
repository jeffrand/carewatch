import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  CreditCard,
  ShieldCheck,
  Sparkles,
  FlaskConical,
  ArrowRight,
  X,
  Lock,
} from 'lucide-react';
import type { BillingStatusPayload, CheckoutResponsePayload } from '../../shared/types';
import type { PlanTier } from '../../shared/pricing';
import { apiRequest, ApiError } from '../lib/api';

interface BillingViewProps {
  onSubscriptionUpdated: () => Promise<void>;
}

export function BillingView({ onSubscriptionUpdated }: BillingViewProps) {
  const [billing, setBilling] = useState<BillingStatusPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [checkoutBusyTier, setCheckoutBusyTier] = useState<PlanTier | null>(null);
  const [sandboxModal, setSandboxModal] = useState<CheckoutResponsePayload | null>(null);
  const [confirmingSandbox, setConfirmingSandbox] = useState(false);

  async function loadBilling() {
    setLoading(true);
    setError(null);
    try {
      const data = await apiRequest<BillingStatusPayload>('billing/status');
      setBilling(data);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load billing status.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadBilling();
  }, []);

  async function handleSelectTier(tier: PlanTier) {
    setError(null);
    setSuccessMsg(null);
    setCheckoutBusyTier(tier);
    try {
      const res = await apiRequest<CheckoutResponsePayload>('billing/checkout', {
        method: 'POST',
        body: {
          tier,
          returnUrl: window.location.href,
        },
      });

      if (res.billingMode === 'live' && res.checkoutUrl) {
        window.location.href = res.checkoutUrl;
        return;
      }

      setSandboxModal(res);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to start checkout.');
    } finally {
      setCheckoutBusyTier(null);
    }
  }

  async function handleConfirmSandboxCheckout() {
    if (!sandboxModal) return;
    setConfirmingSandbox(true);
    setError(null);
    try {
      await apiRequest('billing/sandbox/complete', {
        method: 'POST',
        body: {
          tier: sandboxModal.tier.id,
          checkoutSessionId: sandboxModal.checkoutSessionId,
        },
      });
      const tierName = sandboxModal.tier.name;
      const limit = sandboxModal.tier.siteLimit;
      const price = sandboxModal.tier.monthlyPriceUsd;
      setSandboxModal(null);
      setSuccessMsg(
        `Activated CareWatch ${tierName} ($${price}/mo · ${limit} sites · $0 white-label fee) via Billing Sandbox.`,
      );
      await loadBilling();
      await onSubscriptionUpdated();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Sandbox checkout confirmation failed.');
    } finally {
      setConfirmingSandbox(false);
    }
  }

  if (loading || !billing) {
    return (
      <div className="cw-card cw-card-body">
        Loading flat-rate portfolio pricing &amp; billing status...
      </div>
    );
  }

  const currentTier = billing.tiers.find((t) => t.id === billing.subscription.planTier) ?? billing.tiers[0];

  return (
    <div>
      <header className="cw-page-header">
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
            <span className="cw-badge cw-badge-teal">
              <ShieldCheck size={12} /> 100% White-Label Included on Every Tier ($0 Add-On)
            </span>
            <span className={`cw-badge ${billing.stripeLiveConfigured ? 'cw-badge-up' : 'cw-badge-indigo'}`}>
              <FlaskConical size={12} />{' '}
              {billing.stripeLiveConfigured ? 'Stripe Live Mode' : 'Stripe Checkout + Billing Sandbox Mode'}
            </span>
          </div>
          <h1 className="cw-page-title">Flat-Rate Portfolio Pricing &amp; Billing</h1>
          <p className="cw-page-subtitle">
            Simple agency portfolio tiers with zero white-label tax. Upgrade seamlessly to live Stripe Checkout whenever <span className="mono">STRIPE_SECRET_KEY</span> is configured.
          </p>
        </div>
      </header>

      {error && (
        <div className="cw-error-box" role="alert">
          {error}
        </div>
      )}
      {successMsg && (
        <div className="cw-success-box" role="status">
          {successMsg}
        </div>
      )}

      {/* Active Subscription Status Banner */}
      <section className="cw-card" style={{ marginBottom: 22 }}>
        <div className="cw-card-body" style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 18 }}>
          <div>
            <div style={{ fontSize: 12, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em', color: 'var(--cw-text-muted)' }}>
              Active Agency Subscription
            </div>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, marginTop: 4 }}>
              <span style={{ fontSize: 22, fontWeight: 800 }}>CareWatch {currentTier.name}</span>
              <span className="tabular" style={{ fontSize: 18, fontWeight: 700, color: 'var(--cw-accent)' }}>
                ${currentTier.monthlyPriceUsd}/mo
              </span>
              <span className="cw-badge cw-badge-up">{billing.subscription.status.toUpperCase()}</span>
            </div>
            <div style={{ fontSize: 13, color: 'var(--cw-text-secondary)', marginTop: 4 }}>
              Includes <strong>{billing.usage.siteLimit} sites</strong> + custom logo, custom domain, DKIM email sender &amp; unbranded Care-Plan PDFs at <strong>$0 white-label fee</strong>.
            </div>
          </div>

          <div style={{ minWidth: 240 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5, marginBottom: 6 }}>
              <span style={{ fontWeight: 600 }}>Portfolio Quota Usage</span>
              <span className="tabular" style={{ fontWeight: 700 }}>
                {billing.usage.sitesUsed} / {billing.usage.siteLimit} sites ({billing.usage.utilizationPct}%)
              </span>
            </div>
            <div style={{ width: '100%', height: 9, borderRadius: 999, background: '#e2e8f0', overflow: 'hidden' }}>
              <div
                style={{
                  width: `${Math.max(4, billing.usage.utilizationPct)}%`,
                  height: '100%',
                  background: 'linear-gradient(90deg, #0d9488, #14b8a6)',
                }}
              />
            </div>
            <div className="mono" style={{ fontSize: 11, color: 'var(--cw-text-muted)', marginTop: 6 }}>
              Session: {billing.subscription.stripeCheckoutSessionId ?? 'Active'} · Mode: {billing.billingMode}
            </div>
          </div>
        </div>
      </section>

      {/* 3 Flat-Rate Pricing Cards */}
      <section className="cw-pricing-grid" aria-label="Flat-rate pricing plans">
        {billing.tiers.map((tier) => {
          const isCurrent = billing.subscription.planTier === tier.id;
          return (
            <article
              key={tier.id}
              className={`cw-tier-card ${tier.popular ? 'popular' : ''} ${isCurrent ? 'current' : ''}`}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                <h2 style={{ margin: 0, fontSize: 18, fontWeight: 800 }}>{tier.name}</h2>
                {isCurrent ? (
                  <span className="cw-badge cw-badge-up">Current Plan</span>
                ) : tier.popular ? (
                  <span className="cw-badge cw-badge-teal">
                    <Sparkles size={11} /> Most Popular
                  </span>
                ) : null}
              </div>

              <div style={{ fontSize: 13, color: 'var(--cw-text-secondary)', marginBottom: 14 }}>
                {tier.tagline}
              </div>

              <div className="tabular" style={{ display: 'flex', alignItems: 'baseline', gap: 4, marginBottom: 6 }}>
                <span style={{ fontSize: 36, fontWeight: 800, letterSpacing: '-0.03em' }}>
                  ${tier.monthlyPriceUsd}
                </span>
                <span style={{ color: 'var(--cw-text-muted)', fontWeight: 600 }}>/month</span>
              </div>

              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  padding: '8px 11px',
                  borderRadius: 8,
                  background: '#f0fdfa',
                  border: '1px solid #99f6e4',
                  fontSize: 12.5,
                  color: '#0f766e',
                  fontWeight: 700,
                  marginBottom: 16,
                }}
              >
                <span>{tier.siteLimit} client sites</span>
                <span>$0 white-label fee</span>
              </div>

              <ul style={{ listStyle: 'none', padding: 0, margin: '0 0 20px', display: 'grid', gap: 8, flex: 1 }}>
                {tier.features.map((feat) => (
                  <li key={feat} style={{ display: 'flex', gap: 8, alignItems: 'flex-start', fontSize: 13 }}>
                    <CheckCircle2 size={15} color="#0d9488" style={{ marginTop: 2, flexShrink: 0 }} />
                    <span>{feat}</span>
                  </li>
                ))}
              </ul>

              <div
                style={{
                  fontSize: 12,
                  color: 'var(--cw-text-secondary)',
                  background: '#f8fafc',
                  border: '1px solid var(--cw-border)',
                  borderRadius: 8,
                  padding: '9px 11px',
                  marginBottom: 14,
                }}
              >
                Save{' '}
                <strong className="tabular" style={{ color: '#047857' }}>
                  ${tier.competitorComparison.annualSavingsVsBetterStackMinUsd.toLocaleString()}–$
                  {tier.competitorComparison.annualSavingsVsBetterStackMaxUsd.toLocaleString()}/yr
                </strong>{' '}
                vs Better Stack (+$208–$250/mo white-label fee)
              </div>

              <button
                type="button"
                className={`cw-btn ${isCurrent ? 'cw-btn-secondary' : 'cw-btn-primary'}`}
                style={{ width: '100%', padding: '11px 14px' }}
                disabled={isCurrent || checkoutBusyTier !== null}
                onClick={() => handleSelectTier(tier.id)}
                data-testid={`select-tier-${tier.id}`}
              >
                {isCurrent ? (
                  'Active Plan'
                ) : checkoutBusyTier === tier.id ? (
                  'Opening Checkout...'
                ) : (
                  <>
                    <CreditCard size={15} />
                    Switch to {tier.name} (${tier.monthlyPriceUsd}/mo)
                    <ArrowRight size={14} />
                  </>
                )}
              </button>
            </article>
          );
        })}
      </section>

      {/* Explicit Competitor Savings Breakdown Table */}
      <section className="cw-card" aria-labelledby="savings-table-heading">
        <div className="cw-card-header">
          <div>
            <h2 id="savings-table-heading" className="cw-card-title">
              Why Agencies Switch: Zero White-Label Tax vs. Better Stack &amp; UptimeRobot
            </h2>
            <div style={{ fontSize: 12.5, color: 'var(--cw-text-muted)', marginTop: 2 }}>
              Transparent monthly &amp; annual agency comparison including custom domain, white-label branding, visual-breakage diffing, and client Care-Plan PDFs.
            </div>
          </div>
        </div>

        <div tabIndex={0} role="region" aria-labelledby="savings-table-heading" className="cw-table-wrapper">
          <table className="cw-table">
            <thead>
              <tr>
                <th scope="col">Portfolio Size</th>
                <th scope="col">CareWatch Flat-Rate</th>
                <th scope="col">Better Stack (+$208–$250/mo WL fee)</th>
                <th scope="col">UptimeRobot (Post-Hike)</th>
                <th scope="col">Annual Savings vs. Better Stack</th>
              </tr>
            </thead>
            <tbody>
              {billing.tiers.map((tier) => (
                <tr key={tier.id}>
                  <th scope="row">
                    <strong>{tier.name}</strong> ({tier.siteLimit} client sites)
                  </th>
                  <td>
                    <span className="tabular" style={{ fontWeight: 800, color: '#0f766e' }}>
                      ${tier.monthlyPriceUsd}/mo
                    </span>{' '}
                    <span className="cw-badge cw-badge-up">$0 WL fee</span>
                  </td>
                  <td className="tabular">
                    <strong>
                      ${tier.competitorComparison.betterStackTotalMinUsd}–${tier.competitorComparison.betterStackTotalMaxUsd}/mo
                    </strong>
                    <div style={{ fontSize: 11.5, color: 'var(--cw-text-muted)' }}>
                      (${tier.competitorComparison.betterStackBaseUsd} base + $208–$250 white-label add-on)
                    </div>
                  </td>
                  <td className="tabular">
                    <strong>~${tier.competitorComparison.uptimeRobotComparableUsd}/mo</strong>
                    <div style={{ fontSize: 11.5, color: 'var(--cw-text-muted)' }}>
                      No visual-breakage diff · No branded PDF reports
                    </div>
                  </td>
                  <td>
                    <span className="cw-badge cw-badge-up tabular">
                      Save ${tier.competitorComparison.annualSavingsVsBetterStackMinUsd.toLocaleString()}–$
                      {tier.competitorComparison.annualSavingsVsBetterStackMaxUsd.toLocaleString()}/yr
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Stripe Checkout Sandbox Modal */}
      {sandboxModal && (
        <div
          className="cw-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="sandbox-checkout-title"
          onClick={() => !confirmingSandbox && setSandboxModal(null)}
        >
          <div className="cw-modal" onClick={(e) => e.stopPropagation()}>
            <div className="cw-card-header" style={{ background: '#0f172a', color: '#ffffff' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <Lock size={16} color="#2dd4bf" />
                <div>
                  <h2 id="sandbox-checkout-title" style={{ margin: 0, fontSize: 16 }}>
                    Stripe Checkout — Billing Sandbox Mode
                  </h2>
                  <div className="mono" style={{ fontSize: 11, color: '#94a3b8' }}>
                    {sandboxModal.checkoutSessionId}
                  </div>
                </div>
              </div>
              <button
                type="button"
                className="cw-btn cw-btn-ghost-dark"
                style={{ padding: 6 }}
                onClick={() => setSandboxModal(null)}
                disabled={confirmingSandbox}
                aria-label="Close sandbox checkout"
              >
                <X size={15} />
              </button>
            </div>

            <div className="cw-card-body">
              <div
                style={{
                  background: '#eef2ff',
                  border: '1px solid #c7d2fe',
                  borderRadius: 9,
                  padding: '10px 12px',
                  fontSize: 12.5,
                  color: '#3730a3',
                  marginBottom: 16,
                }}
              >
                {sandboxModal.sandboxSummary?.message}
              </div>

              <div
                style={{
                  border: '1px solid var(--cw-border)',
                  borderRadius: 10,
                  padding: 14,
                  display: 'grid',
                  gap: 10,
                  marginBottom: 18,
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13.5 }}>
                  <span>
                    CareWatch <strong>{sandboxModal.tier.name}</strong> ({sandboxModal.tier.siteLimit} sites)
                  </span>
                  <strong className="tabular">{sandboxModal.sandboxSummary?.monthlyAmountFormatted}</strong>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}>
                  <span>100% White-Label Custom Branding &amp; Domain</span>
                  <span style={{ color: '#047857', fontWeight: 700 }}>
                    {sandboxModal.sandboxSummary?.whiteLabelFeeFormatted}
                  </span>
                </div>
                <div
                  style={{
                    borderTop: '1px solid var(--cw-border)',
                    paddingTop: 10,
                    display: 'flex',
                    justifyContent: 'space-between',
                    fontSize: 15,
                    fontWeight: 800,
                  }}
                >
                  <span>Total Due Today (Sandbox)</span>
                  <span className="tabular">{sandboxModal.sandboxSummary?.monthlyAmountFormatted}</span>
                </div>
              </div>

              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '10px 12px',
                  borderRadius: 8,
                  background: '#f8fafc',
                  border: '1px solid var(--cw-border)',
                  marginBottom: 20,
                  fontSize: 12.5,
                }}
              >
                <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <CreditCard size={15} color="#475569" />
                  <strong>{sandboxModal.sandboxSummary?.cardBrand}</strong>
                </span>
                <span className="mono">•••• •••• •••• {sandboxModal.sandboxSummary?.cardLast4}</span>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
                <button
                  type="button"
                  className="cw-btn cw-btn-secondary"
                  onClick={() => setSandboxModal(null)}
                  disabled={confirmingSandbox}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="cw-btn cw-btn-primary"
                  onClick={handleConfirmSandboxCheckout}
                  disabled={confirmingSandbox}
                  data-testid="confirm-sandbox-checkout-btn"
                >
                  {confirmingSandbox
                    ? 'Activating plan...'
                    : `Confirm & Activate ${sandboxModal.tier.name}`}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
