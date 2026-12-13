import crypto from 'node:crypto';
import type { Request, Response, NextFunction } from 'express';
import type { DbInstance } from '../db/client.js';
import type {
  AgencySummary,
  BrandingSummary,
  SubscriptionSummary,
  UserSummary,
} from '../../shared/types.js';
import type { PlanTier } from '../../shared/pricing.js';

export const SESSION_COOKIE_NAME = 'carewatch_session';
export const SESSION_HEADER_NAME = 'x-session-token';
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const [salt, expectedHex] = storedHash.split(':');
  if (!salt || !expectedHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHex, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

export function hashSessionToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export function parseCookieHeader(cookieHeader: string | undefined): Record<string, string> {
  if (!cookieHeader) return {};
  const result: Record<string, string> = {};
  for (const part of cookieHeader.split(';')) {
    const eqIndex = part.indexOf('=');
    if (eqIndex <= 0) continue;
    const key = part.slice(0, eqIndex).trim();
    const val = part.slice(eqIndex + 1).trim();
    if (key) {
      result[key] = decodeURIComponent(val);
    }
  }
  return result;
}

export function extractSessionToken(req: Request): string | null {
  const headerVal = req.headers[SESSION_HEADER_NAME];
  if (typeof headerVal === 'string' && headerVal.trim().length > 0) {
    return headerVal.trim();
  }
  if (Array.isArray(headerVal) && headerVal[0]?.trim()) {
    return headerVal[0].trim();
  }
  const cookies = parseCookieHeader(req.headers.cookie);
  if (cookies[SESSION_COOKIE_NAME]) {
    return cookies[SESSION_COOKIE_NAME];
  }
  return null;
}

export function setSessionCookie(res: Response, token: string): void {
  const maxAgeSec = Math.floor(SESSION_TTL_MS / 1000);
  const securePart = process.env.COOKIE_SECURE === 'true' ? '; Secure' : '';
  res.setHeader(
    'Set-Cookie',
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${maxAgeSec}${securePart}`,
  );
}

export function clearSessionCookie(res: Response): void {
  res.setHeader(
    'Set-Cookie',
    `${SESSION_COOKIE_NAME}=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0`,
  );
}

export function createSession(db: DbInstance, userId: string, agencyId: string): { token: string; expiresAt: string } {
  const token = crypto.randomBytes(32).toString('hex');
  const tokenHash = hashSessionToken(token);
  const now = new Date();
  const expiresAt = new Date(now.getTime() + SESSION_TTL_MS).toISOString();
  const id = `ses_${crypto.randomBytes(12).toString('hex')}`;

  db.prepare(`
    INSERT INTO sessions (id, token_hash, user_id, agency_id, expires_at, created_at)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(id, tokenHash, userId, agencyId, expiresAt, now.toISOString());

  return { token, expiresAt };
}

export function revokeSessionByToken(db: DbInstance, token: string): void {
  const tokenHash = hashSessionToken(token);
  db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(tokenHash);
}

export interface AuthenticatedContext {
  user: UserSummary;
  agency: AgencySummary;
  branding: BrandingSummary;
  subscription: SubscriptionSummary;
  sessionToken: string;
}

export function loadAgencyContext(
  db: DbInstance,
  userId: string,
  agencyId: string,
  sessionToken: string,
): AuthenticatedContext | null {
  const userRow = db
    .prepare('SELECT id, email, name, role FROM users WHERE id = ? AND agency_id = ?')
    .get(userId, agencyId) as
    | { id: string; email: string; name: string; role: 'owner' | 'admin' | 'member' }
    | undefined;

  const agencyRow = db
    .prepare('SELECT id, name, slug, plan_tier, site_limit, created_at FROM agencies WHERE id = ?')
    .get(agencyId) as
    | { id: string; name: string; slug: string; plan_tier: PlanTier; site_limit: number; created_at: string }
    | undefined;

  const brandingRow = db
    .prepare('SELECT * FROM branding_configs WHERE agency_id = ?')
    .get(agencyId) as Record<string, unknown> | undefined;

  const subRow = db
    .prepare('SELECT * FROM subscriptions WHERE agency_id = ?')
    .get(agencyId) as Record<string, unknown> | undefined;

  if (!userRow || !agencyRow || !brandingRow || !subRow) {
    return null;
  }

  return {
    sessionToken,
    user: {
      id: userRow.id,
      email: userRow.email,
      name: userRow.name,
      role: userRow.role,
    },
    agency: {
      id: agencyRow.id,
      name: agencyRow.name,
      slug: agencyRow.slug,
      planTier: agencyRow.plan_tier,
      siteLimit: agencyRow.site_limit,
      createdAt: agencyRow.created_at,
    },
    branding: {
      id: String(brandingRow.id),
      agencyDisplayName: String(brandingRow.agency_display_name),
      logoSvg: brandingRow.logo_svg ? String(brandingRow.logo_svg) : null,
      logoUrl: brandingRow.logo_url ? String(brandingRow.logo_url) : null,
      primaryColor: String(brandingRow.primary_color),
      accentColor: String(brandingRow.accent_color),
      customDomain: brandingRow.custom_domain ? String(brandingRow.custom_domain) : null,
      dkimSenderEmail: brandingRow.dkim_sender_email ? String(brandingRow.dkim_sender_email) : null,
      dkimSelector: brandingRow.dkim_selector ? String(brandingRow.dkim_selector) : null,
      dkimStatus: String(brandingRow.dkim_status) as BrandingSummary['dkimStatus'],
      statusPageHeadline: String(brandingRow.status_page_headline),
      reportFooterNote: String(brandingRow.report_footer_note),
      hideCarewatchBranding: Number(brandingRow.hide_carewatch_branding) === 1,
    },
    subscription: {
      id: String(subRow.id),
      planTier: String(subRow.plan_tier) as PlanTier,
      status: String(subRow.status) as SubscriptionSummary['status'],
      billingMode: String(subRow.billing_mode) as SubscriptionSummary['billingMode'],
      monthlyPriceCents: Number(subRow.monthly_price_cents),
      siteLimit: Number(subRow.site_limit),
      stripeCustomerId: subRow.stripe_customer_id ? String(subRow.stripe_customer_id) : null,
      stripeSubscriptionId: subRow.stripe_subscription_id ? String(subRow.stripe_subscription_id) : null,
      stripeCheckoutSessionId: subRow.stripe_checkout_session_id ? String(subRow.stripe_checkout_session_id) : null,
      currentPeriodStart: String(subRow.current_period_start),
      currentPeriodEnd: String(subRow.current_period_end),
      updatedAt: String(subRow.updated_at),
    },
  };
}

export function resolveRequestSession(db: DbInstance, req: Request): AuthenticatedContext | null {
  const token = extractSessionToken(req);
  if (!token) return null;

  const tokenHash = hashSessionToken(token);
  const sessionRow = db
    .prepare('SELECT user_id, agency_id, expires_at FROM sessions WHERE token_hash = ?')
    .get(tokenHash) as { user_id: string; agency_id: string; expires_at: string } | undefined;

  if (!sessionRow) return null;
  if (new Date(sessionRow.expires_at).getTime() <= Date.now()) {
    db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(tokenHash);
    return null;
  }

  return loadAgencyContext(db, sessionRow.user_id, sessionRow.agency_id, token);
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      auth?: AuthenticatedContext;
    }
  }
}

export function createRequireAuth(db: DbInstance) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const auth = resolveRequestSession(db, req);
    if (!auth) {
      res.status(401).json({ error: 'Authentication required. Please sign in.' });
      return;
    }
    req.auth = auth;
    next();
  };
}
