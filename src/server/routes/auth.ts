import crypto from 'node:crypto';
import { Router } from 'express';
import type { DbInstance } from '../db/client.js';
import { DEMO_AGENCY_EMAIL } from '../db/seed.js';
import { PLAN_TIERS, isPlanTier, type PlanTier } from '../../shared/pricing.js';
import {
  clearSessionCookie,
  createSession,
  extractSessionToken,
  hashPassword,
  loadAgencyContext,
  resolveRequestSession,
  revokeSessionByToken,
  setSessionCookie,
  verifyPassword,
} from '../lib/auth.js';
import { getBillingMode } from '../lib/stripe.js';

function slugifyAgencyName(name: string): string {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 36);
  return base || 'agency';
}

export function createAuthRouter(db: DbInstance): Router {
  const router = Router();

  router.get('/me', (req, res) => {
    const auth = resolveRequestSession(db, req);
    if (!auth) {
      res.status(401).json({ authenticated: false, error: 'Not signed in' });
      return;
    }
    res.json({
      authenticated: true,
      sessionToken: auth.sessionToken,
      user: auth.user,
      agency: auth.agency,
      branding: auth.branding,
      subscription: auth.subscription,
    });
  });

  router.post('/signup', (req, res) => {
    const { agencyName, name, email, password, planTier } = req.body ?? {};

    const cleanAgencyName = typeof agencyName === 'string' ? agencyName.trim() : '';
    const cleanName = typeof name === 'string' ? name.trim() : '';
    const cleanEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
    const cleanPassword = typeof password === 'string' ? password : '';
    const chosenTier: PlanTier = isPlanTier(planTier) ? planTier : 'starter';

    if (cleanAgencyName.length < 2) {
      res.status(400).json({ error: 'Agency name must be at least 2 characters.' });
      return;
    }
    if (cleanName.length < 2) {
      res.status(400).json({ error: 'Your full name is required.' });
      return;
    }
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      res.status(400).json({ error: 'Please enter a valid work email address.' });
      return;
    }
    if (cleanPassword.length < 8) {
      res.status(400).json({ error: 'Password must be at least 8 characters long.' });
      return;
    }

    const existingUser = db.prepare('SELECT id FROM users WHERE email = ?').get(cleanEmail);
    if (existingUser) {
      res.status(409).json({ error: 'An account with this email already exists. Try signing in instead.' });
      return;
    }

    const tierConfig = PLAN_TIERS[chosenTier];
    const now = new Date();
    const nowIso = now.toISOString();
    const periodEndIso = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000).toISOString();

    const agencyId = `ag_${crypto.randomBytes(8).toString('hex')}`;
    const userId = `usr_${crypto.randomBytes(8).toString('hex')}`;
    const baseSlug = slugifyAgencyName(cleanAgencyName);
    const slugConflict = db.prepare('SELECT id FROM agencies WHERE slug = ?').get(baseSlug);
    const slug = slugConflict ? `${baseSlug}-${crypto.randomBytes(2).toString('hex')}` : baseSlug;

    const initials = cleanAgencyName
      .split(/\s+/)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase() ?? '')
      .join('')
      .slice(0, 2) || 'CW';
    const defaultLogoSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 36 36" fill="none"><rect width="36" height="36" rx="9" fill="#0F172A"/><text x="18" y="23" text-anchor="middle" fill="#2DD4BF" font-family="system-ui,sans-serif" font-weight="700" font-size="14">${initials}</text></svg>`;

    db.prepare(`
      INSERT INTO agencies (id, name, slug, plan_tier, site_limit, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(agencyId, cleanAgencyName, slug, chosenTier, tierConfig.siteLimit, nowIso, nowIso);

    db.prepare(`
      INSERT INTO users (id, agency_id, email, name, password_hash, role, created_at)
      VALUES (?, ?, ?, ?, ?, 'owner', ?)
    `).run(userId, agencyId, cleanEmail, cleanName, hashPassword(cleanPassword), nowIso);

    db.prepare(`
      INSERT INTO branding_configs (
        id, agency_id, agency_display_name, logo_svg, logo_url, primary_color, accent_color,
        custom_domain, dkim_sender_email, dkim_selector, dkim_status, status_page_headline,
        report_footer_note, hide_carewatch_branding, updated_at
      ) VALUES (?, ?, ?, ?, NULL, '#0F172A', '#0D9488', ?, ?, 'cw2026', 'pending', ?, ?, 1, ?)
    `).run(
      `br_${crypto.randomBytes(6).toString('hex')}`,
      agencyId,
      cleanAgencyName,
      defaultLogoSvg,
      `status.${slug}.com`,
      `care@${slug}.com`,
      `${cleanAgencyName} — Client Care-Plan Uptime & Security Status`,
      `Prepared exclusively by ${cleanAgencyName} under your monthly Care-Plan retainer.`,
      nowIso,
    );

    db.prepare(`
      INSERT INTO subscriptions (
        id, agency_id, plan_tier, status, billing_mode, monthly_price_cents, site_limit,
        stripe_customer_id, stripe_subscription_id, stripe_checkout_session_id,
        current_period_start, current_period_end, updated_at
      ) VALUES (?, ?, ?, 'active', ?, ?, ?, ?, ?, NULL, ?, ?, ?)
    `).run(
      `sub_${crypto.randomBytes(6).toString('hex')}`,
      agencyId,
      chosenTier,
      getBillingMode(),
      tierConfig.monthlyPriceCents,
      tierConfig.siteLimit,
      `cus_sandbox_${crypto.randomBytes(4).toString('hex')}`,
      `sub_sandbox_${chosenTier}_${crypto.randomBytes(4).toString('hex')}`,
      nowIso,
      periodEndIso,
      nowIso,
    );

    // Seed two starter sandbox alert channels for the new agency
    db.prepare(`
      INSERT INTO alert_channels (id, agency_id, type, name, target, enabled, mode, config_json, last_delivered_at, created_at)
      VALUES (?, ?, 'email', 'Agency Owner Email', ?, 1, 'sandbox', '{}', NULL, ?)
    `).run(`ch_${crypto.randomBytes(6).toString('hex')}`, agencyId, cleanEmail, nowIso);

    db.prepare(`
      INSERT INTO alert_channels (id, agency_id, type, name, target, enabled, mode, config_json, last_delivered_at, created_at)
      VALUES (?, ?, 'slack', 'Slack #care-plan-alerts', '#care-plan-alerts', 1, 'sandbox', '{}', NULL, ?)
    `).run(`ch_${crypto.randomBytes(6).toString('hex')}`, agencyId, nowIso);

    const { token } = createSession(db, userId, agencyId);
    setSessionCookie(res, token);

    const ctx = loadAgencyContext(db, userId, agencyId, token);
    res.status(201).json({
      authenticated: true,
      sessionToken: token,
      user: ctx!.user,
      agency: ctx!.agency,
      branding: ctx!.branding,
      subscription: ctx!.subscription,
    });
  });

  router.post('/login', (req, res) => {
    const { email, password } = req.body ?? {};
    const cleanEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
    const cleanPassword = typeof password === 'string' ? password : '';

    if (!cleanEmail || !cleanPassword) {
      res.status(400).json({ error: 'Email and password are required.' });
      return;
    }

    const userRow = db
      .prepare('SELECT id, agency_id, password_hash FROM users WHERE email = ?')
      .get(cleanEmail) as { id: string; agency_id: string; password_hash: string } | undefined;

    if (!userRow || !verifyPassword(cleanPassword, userRow.password_hash)) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    const { token } = createSession(db, userRow.id, userRow.agency_id);
    setSessionCookie(res, token);

    const ctx = loadAgencyContext(db, userRow.id, userRow.agency_id, token);
    res.json({
      authenticated: true,
      sessionToken: token,
      user: ctx!.user,
      agency: ctx!.agency,
      branding: ctx!.branding,
      subscription: ctx!.subscription,
    });
  });

  router.post('/demo-login', (_req, res) => {
    const userRow = db
      .prepare('SELECT id, agency_id FROM users WHERE email = ?')
      .get(DEMO_AGENCY_EMAIL) as { id: string; agency_id: string } | undefined;

    if (!userRow) {
      res.status(500).json({ error: 'Demo agency seed is unavailable.' });
      return;
    }

    const { token } = createSession(db, userRow.id, userRow.agency_id);
    setSessionCookie(res, token);

    const ctx = loadAgencyContext(db, userRow.id, userRow.agency_id, token);
    res.json({
      authenticated: true,
      sessionToken: token,
      user: ctx!.user,
      agency: ctx!.agency,
      branding: ctx!.branding,
      subscription: ctx!.subscription,
    });
  });

  router.post('/logout', (req, res) => {
    const token = extractSessionToken(req);
    if (token) {
      revokeSessionByToken(db, token);
    }
    clearSessionCookie(res);
    res.json({ ok: true });
  });

  return router;
}
