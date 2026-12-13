import { Router } from 'express';
import type { DbInstance } from '../db/client.js';
import { PLAN_TIER_LIST, isPlanTier } from '../../shared/pricing.js';
import { createRequireAuth } from '../lib/auth.js';
import {
  completeSandboxCheckout,
  getBillingMode,
  initiateCheckoutSession,
  isStripeLiveConfigured,
} from '../lib/stripe.js';
import type { BillingStatusPayload } from '../../shared/types.js';

export function createBillingRouter(db: DbInstance): Router {
  const router = Router();
  const requireAuth = createRequireAuth(db);

  router.get('/plans', (_req, res) => {
    res.json({
      billingMode: getBillingMode(),
      stripeLiveConfigured: isStripeLiveConfigured(),
      tiers: PLAN_TIER_LIST,
    });
  });

  router.get('/status', requireAuth, (req, res) => {
    const { agency, subscription } = req.auth!;
    const countRow = db
      .prepare('SELECT COUNT(*) as total FROM sites WHERE agency_id = ?')
      .get(agency.id) as { total: number };
    const sitesUsed = Number(countRow.total);
    const utilizationPct = Math.min(100, Math.round((sitesUsed / subscription.siteLimit) * 100));

    const payload: BillingStatusPayload = {
      billingMode: getBillingMode(),
      stripeLiveConfigured: isStripeLiveConfigured(),
      subscription,
      usage: {
        sitesUsed,
        siteLimit: subscription.siteLimit,
        utilizationPct,
      },
      tiers: PLAN_TIER_LIST,
    };

    res.json(payload);
  });

  router.post('/checkout', requireAuth, async (req, res) => {
    const { tier, returnUrl } = req.body ?? {};
    if (!isPlanTier(tier)) {
      res.status(400).json({ error: 'Invalid plan tier. Choose starter, growth, or scale.' });
      return;
    }

    const { agency, user } = req.auth!;
    const safeReturnUrl =
      typeof returnUrl === 'string' && returnUrl.startsWith('http')
        ? returnUrl
        : `${req.protocol}://${req.get('host') ?? '127.0.0.1:3000'}/`;

    try {
      const checkout = await initiateCheckoutSession({
        db,
        agencyId: agency.id,
        agencyName: agency.name,
        userEmail: user.email,
        tier,
        returnUrlBase: safeReturnUrl,
      });
      res.json(checkout);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to start checkout session.';
      res.status(502).json({ error: message });
    }
  });

  router.post('/sandbox/complete', requireAuth, (req, res) => {
    const { tier, checkoutSessionId } = req.body ?? {};
    if (!isPlanTier(tier)) {
      res.status(400).json({ error: 'Invalid plan tier.' });
      return;
    }

    const { agency } = req.auth!;
    const updatedSubscription = completeSandboxCheckout(
      db,
      agency.id,
      tier,
      typeof checkoutSessionId === 'string' ? checkoutSessionId : undefined,
    );

    const updatedAgency = db
      .prepare('SELECT id, name, slug, plan_tier, site_limit, created_at FROM agencies WHERE id = ?')
      .get(agency.id) as {
      id: string;
      name: string;
      slug: string;
      plan_tier: string;
      site_limit: number;
      created_at: string;
    };

    res.json({
      ok: true,
      subscription: updatedSubscription,
      agency: {
        id: updatedAgency.id,
        name: updatedAgency.name,
        slug: updatedAgency.slug,
        planTier: updatedAgency.plan_tier,
        siteLimit: updatedAgency.site_limit,
        createdAt: updatedAgency.created_at,
      },
    });
  });

  return router;
}
