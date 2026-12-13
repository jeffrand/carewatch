import React, { useState } from 'react';
import { ShieldCheck, CheckCircle2, Sparkles, ArrowRight, Globe, FileText, Eye } from 'lucide-react';
import { PLAN_TIER_LIST, type PlanTier } from '../../shared/pricing';
import type { AuthSessionPayload } from '../../shared/types';
import { apiRequest, ApiError } from '../lib/api';

interface AuthViewProps {
  onAuthenticated: (payload: AuthSessionPayload) => void;
}

export function AuthView({ onAuthenticated }: AuthViewProps) {
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [name, setName] = useState('');
  const [agencyName, setAgencyName] = useState('');
  const [planTier, setPlanTier] = useState<PlanTier>('starter');
  const [loading, setLoading] = useState(false);
  const [demoLoading, setDemoLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      if (mode === 'login') {
        const payload = await apiRequest<AuthSessionPayload>('auth/login', {
          method: 'POST',
          body: { email, password },
        });
        onAuthenticated(payload);
      } else {
        const payload = await apiRequest<AuthSessionPayload>('auth/signup', {
          method: 'POST',
          body: { agencyName, name, email, password, planTier },
        });
        onAuthenticated(payload);
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to authenticate right now.');
    } finally {
      setLoading(false);
    }
  }

  async function handleDemoLogin() {
    setError(null);
    setDemoLoading(true);
    try {
      const payload = await apiRequest<AuthSessionPayload>('auth/demo-login', { method: 'POST' });
      onAuthenticated(payload);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Demo login failed.');
    } finally {
      setDemoLoading(false);
    }
  }

  return (
    <div className="cw-auth-page">
      <section className="cw-auth-hero" aria-label="CareWatch Overview">
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 32 }}>
            <div
              style={{
                width: 38,
                height: 38,
                borderRadius: 10,
                background: 'linear-gradient(135deg, #0d9488, #2dd4bf)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#042f2e',
              }}
            >
              <ShieldCheck size={22} strokeWidth={2.5} />
            </div>
            <div>
              <div style={{ fontSize: 18, fontWeight: 800, letterSpacing: '-0.02em' }}>CareWatch</div>
              <div style={{ fontSize: 12, color: '#99f6e4' }}>100% White-Label Agency Care-Plan Portal</div>
            </div>
          </div>

          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              padding: '5px 12px',
              borderRadius: 999,
              background: 'rgba(45, 212, 191, 0.14)',
              border: '1px solid rgba(45, 212, 191, 0.35)',
              color: '#5eead4',
              fontSize: 12,
              fontWeight: 600,
              marginBottom: 18,
            }}
          >
            <Sparkles size={14} /> Zero White-Label Tax — Save $2,496–$3,000/yr vs Better Stack
          </div>

          <h1
            style={{
              fontSize: 34,
              lineHeight: 1.16,
              letterSpacing: '-0.03em',
              margin: '0 0 16px',
              fontWeight: 800,
            }}
          >
            Flat-rate uptime, visual diffing &amp; branded Care-Plan PDFs for multi-stack agencies.
          </h1>
          <p style={{ color: '#cbd5e1', fontSize: 15, maxWidth: 520, margin: '0 0 28px' }}>
            Built for Webflow, Shopify, and Next.js studios. Monitor 25, 75, or 200 client sites under your
            agency&apos;s own logo, domain, and DKIM email sender — included from Day 1.
          </p>

          <div style={{ display: 'grid', gap: 14, maxWidth: 520 }}>
            <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
              <Globe size={18} color="#2dd4bf" style={{ marginTop: 2, flexShrink: 0 }} />
              <div>
                <strong style={{ color: '#fff' }}>3-Region 2-of-3 Quorum Verification</strong>
                <div style={{ color: '#94a3b8', fontSize: 13 }}>
                  US-East, EU-West &amp; US-West consensus eliminates 3 AM single-region false alarms.
                </div>
              </div>
            </div>
            <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
              <Eye size={18} color="#2dd4bf" style={{ marginTop: 2, flexShrink: 0 }} />
              <div>
                <strong style={{ color: '#fff' }}>Zero-Binary Visual-Breakage Diff + SSL/DNS/DMARC</strong>
                <div style={{ color: '#94a3b8', fontSize: 13 }}>
                  Catch broken Webflow CSS publishes, dropped CTAs, expiring SSL certs &amp; weak DMARC before clients notice.
                </div>
              </div>
            </div>
            <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
              <FileText size={18} color="#2dd4bf" style={{ marginTop: 2, flexShrink: 0 }} />
              <div>
                <strong style={{ color: '#fff' }}>Unbranded Status Pages &amp; Monthly Care-Plan PDFs</strong>
                <div style={{ color: '#94a3b8', fontSize: 13 }}>
                  Zero &ldquo;Powered by CareWatch&rdquo; watermarks — flat $29 / $59 / $99 tiers with $0 white-label add-on.
                </div>
              </div>
            </div>
          </div>
        </div>

        <div
          style={{
            marginTop: 32,
            paddingTop: 20,
            borderTop: '1px solid rgba(255,255,255,0.1)',
            display: 'grid',
            gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
            gap: 12,
          }}
        >
          {PLAN_TIER_LIST.map((tier) => (
            <div
              key={tier.id}
              style={{
                background: 'rgba(255,255,255,0.05)',
                border: '1px solid rgba(255,255,255,0.1)',
                borderRadius: 10,
                padding: '12px 14px',
              }}
            >
              <div style={{ fontSize: 12, color: '#94a3b8', fontWeight: 600 }}>{tier.name}</div>
              <div className="tabular" style={{ fontSize: 22, fontWeight: 800, color: '#fff' }}>
                ${tier.monthlyPriceUsd}
                <span style={{ fontSize: 12, fontWeight: 500, color: '#94a3b8' }}>/mo</span>
              </div>
              <div style={{ fontSize: 12, color: '#5eead4' }}>{tier.siteLimit} sites · $0 WL fee</div>
            </div>
          ))}
        </div>
      </section>

      <main className="cw-auth-form-pane">
        <div className="cw-auth-box">
          <div
            style={{
              background: '#f0fdfa',
              border: '1px solid #99f6e4',
              borderRadius: 10,
              padding: '14px 16px',
              marginBottom: 20,
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
              <div>
                <div style={{ fontSize: 12.5, fontWeight: 700, color: '#0f766e' }}>
                  Pre-Seeded Agency Demo Ready
                </div>
                <div style={{ fontSize: 12, color: '#115e59', marginTop: 2 }}>
                  <strong>Meridian Digital Studio</strong> · 6 Webflow, Shopify &amp; Next.js sites
                </div>
              </div>
              <button
                type="button"
                className="cw-btn cw-btn-primary"
                onClick={handleDemoLogin}
                disabled={demoLoading}
                data-testid="demo-login-btn"
              >
                {demoLoading ? 'Signing in...' : 'Open Demo'}
                <ArrowRight size={14} />
              </button>
            </div>
            <div className="mono" style={{ fontSize: 11, color: '#0f766e', marginTop: 8 }}>
              alex@meridiandigital.studio / CareWatch2026!
            </div>
          </div>

          <div
            role="tablist"
            aria-label="Authentication mode"
            style={{
              display: 'grid',
              gridTemplateColumns: '1fr 1fr',
              background: '#f1f5f9',
              padding: 4,
              borderRadius: 9,
              marginBottom: 20,
            }}
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'login'}
              onClick={() => {
                setMode('login');
                setError(null);
              }}
              style={{
                border: 'none',
                borderRadius: 7,
                padding: '8px 10px',
                fontWeight: 600,
                fontSize: 13,
                cursor: 'pointer',
                background: mode === 'login' ? '#ffffff' : 'transparent',
                color: mode === 'login' ? '#0f172a' : '#64748b',
                boxShadow: mode === 'login' ? '0 1px 2px rgba(15,23,42,0.08)' : 'none',
              }}
            >
              Sign In
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'signup'}
              onClick={() => {
                setMode('signup');
                setError(null);
              }}
              style={{
                border: 'none',
                borderRadius: 7,
                padding: '8px 10px',
                fontWeight: 600,
                fontSize: 13,
                cursor: 'pointer',
                background: mode === 'signup' ? '#ffffff' : 'transparent',
                color: mode === 'signup' ? '#0f172a' : '#64748b',
                boxShadow: mode === 'signup' ? '0 1px 2px rgba(15,23,42,0.08)' : 'none',
              }}
            >
              Create Agency Account
            </button>
          </div>

          {error && (
            <div className="cw-error-box" role="alert">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit}>
            {mode === 'signup' && (
              <>
                <div className="cw-field">
                  <label htmlFor="agency-name" className="cw-label">
                    Agency Name
                  </label>
                  <input
                    id="agency-name"
                    name="organization"
                    type="text"
                    className="cw-input"
                    autoComplete="organization"
                    enterKeyHint="next"
                    placeholder="e.g. Northbound Web Studio"
                    value={agencyName}
                    onChange={(e) => setAgencyName(e.target.value)}
                    required
                  />
                </div>

                <div className="cw-field">
                  <label htmlFor="full-name" className="cw-label">
                    Your Full Name
                  </label>
                  <input
                    id="full-name"
                    name="name"
                    type="text"
                    className="cw-input"
                    autoComplete="name"
                    enterKeyHint="next"
                    placeholder="Alex Rivera"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                  />
                </div>
              </>
            )}

            <div className="cw-field">
              <label htmlFor="auth-email" className="cw-label">
                Work Email
              </label>
              <input
                id="auth-email"
                name="email"
                type="email"
                className="cw-input"
                autoComplete="username"
                spellCheck={false}
                enterKeyHint="next"
                placeholder="you@youragency.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>

            <div className="cw-field">
              <label htmlFor="auth-password" className="cw-label">
                Password
              </label>
              <div className="cw-password-wrap">
                <input
                  id="auth-password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  className="cw-input"
                  autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                  minLength={mode === 'signup' ? 8 : 1}
                  enterKeyHint={mode === 'signup' ? 'next' : 'done'}
                  placeholder={mode === 'signup' ? 'Minimum 8 characters' : 'Enter your password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
                <button
                  type="button"
                  className="cw-password-toggle"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? 'Hide' : 'Show'}
                </button>
              </div>
            </div>

            {mode === 'signup' && (
              <div className="cw-field">
                <label htmlFor="signup-tier" className="cw-label">
                  Starting Flat-Rate Plan (100% White-Label Included)
                </label>
                <select
                  id="signup-tier"
                  name="planTier"
                  className="cw-select"
                  value={planTier}
                  onChange={(e) => setPlanTier(e.target.value as PlanTier)}
                >
                  {PLAN_TIER_LIST.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name} — ${t.monthlyPriceUsd}/mo ({t.siteLimit} sites · $0 white-label fee)
                    </option>
                  ))}
                </select>
              </div>
            )}

            <button
              type="submit"
              className="cw-btn cw-btn-dark"
              style={{ width: '100%', padding: '11px 16px', marginTop: 6 }}
              disabled={loading}
            >
              {loading
                ? mode === 'login'
                  ? 'Signing in...'
                  : 'Creating agency portal...'
                : mode === 'login'
                  ? 'Sign In to Portal'
                  : 'Create Agency Account'}
            </button>
          </form>

          <div
            style={{
              marginTop: 16,
              paddingTop: 14,
              borderTop: '1px solid var(--cw-border)',
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              fontSize: 12,
              color: 'var(--cw-text-muted)',
            }}
          >
            <CheckCircle2 size={14} color="#0d9488" style={{ flexShrink: 0 }} />
            <span>Dual session auth (HttpOnly cookie + preview-safe header token).</span>
          </div>
        </div>
      </main>
    </div>
  );
}
