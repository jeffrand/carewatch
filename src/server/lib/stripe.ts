import crypto from 'node:crypto';
import type { DbInstance } from '../db/client.js';
import { PLAN_TIERS, type PlanTier } from '../../shared/pricing.js';
import type { BillingMode, CheckoutResponsePayload, SubscriptionSummary } from '../../shared/types.js';

export function isStripeLiveConfigured(): boolean {
  return Boolean(process.env.STRIPE_SECRET_KEY && process.env.STRIPE_SECRET_KEY.trim().startsWith('sk_'));
}

export function getBillingMode(): BillingMode {
  return isStripeLiveConfigured() ? 'live' : 'sandbox';
}

function getStripePriceIdForTier(tier: PlanTier): string | undefined {
  const map: Record<PlanTier, string | undefined> = {
    starter: process.env.STRIPE_PRICE_STARTER,
    growth: process.env.STRIPE_PRICE_GROWTH,
    scale: process.env.STRIPE_PRICE_SCALE,
  };
  return map[tier];
}

export async function initiateCheckoutSession(params: {
  db: DbInstance;
  agencyId: string;
  agencyName: string;
  userEmail: string;
  tier: PlanTier;
  returnUrlBase: string;
}): Promise<CheckoutResponsePayload> {
  const tierConfig = PLAN_TIERS[params.tier];
  const billingMode = getBillingMode();

  if (billingMode === 'live') {
    const secretKey = process.env.STRIPE_SECRET_KEY!.trim();
    const configuredPriceId = getStripePriceIdForTier(params.tier);

    const form = new URLSearchParams();
    form.set('mode', 'subscription');
    form.set('customer_email', params.userEmail);
    form.set('success_url', `${params.returnUrlBase}?billing=success&tier=${params.tier}&session_id={CHECKOUT_SESSION_ID}`);
    form.set('cancel_url', `${params.returnUrlBase}?billing=canceled`);
    form.set('metadata[agency_id]', params.agencyId);
    form.set('metadata[plan_tier]', params.tier);

    if (configuredPriceId) {
      form.set('line_items[0][price]', configuredPriceId);
      form.set('line_items[0][quantity]', '1');
    } else {
      form.set('line_items[0][price_data][currency]', 'usd');
      form.set('line_items[0][price_data][unit_amount]', String(tierConfig.monthlyPriceCents));
      form.set('line_items[0][price_data][recurring][interval]', 'month');
      form.set(
        'line_items[0][price_data][product_data][name]',
        `CareWatch ${tierConfig.name} (${tierConfig.siteLimit} sites — 100% White-Label Included)`,
      );
      form.set('line_items[0][quantity]', '1');
    }

    const response = await fetch('https://api.stripe.com/v1/checkout/sessions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${secretKey}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: form.toString(),
    });

    if (!response.ok) {
      const errBody = await response.text();
      throw new Error(`Stripe Checkout session error (${response.status}): ${errBody.slice(0, 200)}`);
    }

    const session = (await response.json()) as { id: string; url: string };
    params.db
      .prepare('UPDATE subscriptions SET stripe_checkout_session_id = ?, updated_at = ? WHERE agency_id = ?')
      .run(session.id, new Date().toISOString(), params.agencyId);

    return {
      billingMode: 'live',
      checkoutSessionId: session.id,
      tier: tierConfig,
      checkoutUrl: session.url,
    };
  }

  // Full in-app Billing Sandbox Mode (upgrades cleanly when STRIPE_SECRET_KEY is set)
  const sandboxSessionId = `cs_test_sandbox_${crypto.randomBytes(8).toString('hex')}`;
  params.db
    .prepare('UPDATE subscriptions SET stripe_checkout_session_id = ?, updated_at = ? WHERE agency_id = ?')
    .run(sandboxSessionId, new Date().toISOString(), params.agencyId);

  return {
    billingMode: 'sandbox',
    checkoutSessionId: sandboxSessionId,
    tier: tierConfig,
    checkoutUrl: null,
    sandboxSummary: {
      cardLast4: '4242',
      cardBrand: 'Visa (Stripe Test Sandbox)',
      monthlyAmountFormatted: `$${tierConfig.monthlyPriceUsd}.00 / mo`,
      whiteLabelFeeFormatted: '$0.00 / mo (Included)',
      message: `Sandbox Checkout ready for ${params.agencyName}. Confirm below to activate ${tierConfig.name} (${tierConfig.siteLimit} sites) immediately — zero live charge.`,
    },
  };
}

export function completeSandboxCheckout(
  db: DbInstance,
  agencyId: string,
  tier: PlanTier,
  checkoutSessionId?: string,
): SubscriptionSummary {
  const tierConfig = PLAN_TIERS[tier];
  const now = new Date();
  const periodStart = now.toISOString();
  const periodEnd = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000).toISOString();
  const sessionId = checkoutSessionId || `cs_test_sandbox_${crypto.randomBytes(6).toString('hex')}`;
  const subId = `sub_sandbox_${tier}_${crypto.randomBytes(4).toString('hex')}`;

  db.prepare(`
    UPDATE agencies
    SET plan_tier = ?, site_limit = ?, updated_at = ?
    WHERE id = ?
  `).run(tier, tierConfig.siteLimit, periodStart, agencyId);

  db.prepare(`
    UPDATE subscriptions
    SET plan_tier = ?,
        status = 'active',
        billing_mode = ?,
        monthly_price_cents = ?,
        site_limit = ?,
        stripe_subscription_id = ?,
        stripe_checkout_session_id = ?,
        current_period_start = ?,
        current_period_end = ?,
        updated_at = ?
    WHERE agency_id = ?
  `).run(
    tier,
    getBillingMode(),
    tierConfig.monthlyPriceCents,
    tierConfig.siteLimit,
    subId,
    sessionId,
    periodStart,
    periodEnd,
    periodStart,
    agencyId,
  );

  const row = db.prepare('SELECT * FROM subscriptions WHERE agency_id = ?').get(agencyId) as Record<string, unknown>;
  return {
    id: String(row.id),
    planTier: String(row.plan_tier) as PlanTier,
    status: String(row.status) as SubscriptionSummary['status'],
    billingMode: String(row.billing_mode) as BillingMode,
    monthlyPriceCents: Number(row.monthly_price_cents),
    siteLimit: Number(row.site_limit),
    stripeCustomerId: row.stripe_customer_id ? String(row.stripe_customer_id) : null,
    stripeSubscriptionId: row.stripe_subscription_id ? String(row.stripe_subscription_id) : null,
    stripeCheckoutSessionId: row.stripe_checkout_session_id ? String(row.stripe_checkout_session_id) : null,
    currentPeriodStart: String(row.current_period_start),
    currentPeriodEnd: String(row.current_period_end),
    updatedAt: String(row.updated_at),
  };
}
