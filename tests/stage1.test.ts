import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { createApp } from '../src/server/app.js';
import { DEMO_AGENCY_EMAIL, DEMO_AGENCY_PASSWORD } from '../src/server/db/seed.js';
import type { DbInstance } from '../src/server/db/client.js';

describe('CareWatch Stage 1 — Foundation, Dual Auth, Billing Tiers, Seeded Portfolio & Subpath', () => {
  let server: Server;
  let db: DbInstance;
  let baseUrl: string;

  before(async () => {
    const bundle = createApp({ dbPath: ':memory:' });
    db = bundle.db;
    server = await new Promise<Server>((resolve) => {
      const s = bundle.app.listen(0, '127.0.0.1', () => resolve(s));
    });
    const { port } = server.address() as AddressInfo;
    baseUrl = `http://127.0.0.1:${port}`;
  });

  after(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    db.close();
  });

  it('auto-migrates all 10 required SQLite tables and seeds Meridian Digital Studio', () => {
    const rows = db
      .prepare("SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name ASC")
      .all() as Array<{ name: string }>;
    const tableNames = rows.map((r) => r.name);

    const requiredTables = [
      'agencies',
      'users',
      'sessions',
      'sites',
      'check_runs',
      'incidents',
      'incident_events',
      'alert_channels',
      'branding_configs',
      'subscriptions',
    ];

    for (const table of requiredTables) {
      assert.ok(tableNames.includes(table), `Missing required SQLite table: ${table}`);
    }

    const siteCount = db.prepare('SELECT COUNT(*) as c FROM sites').get() as { c: number };
    const checkCount = db.prepare('SELECT COUNT(*) as c FROM check_runs').get() as { c: number };
    const incidentCount = db.prepare('SELECT COUNT(*) as c FROM incidents').get() as { c: number };
    const channelCount = db.prepare('SELECT COUNT(*) as c FROM alert_channels').get() as { c: number };

    assert.equal(siteCount.c, 6);
    assert.equal(checkCount.c, 180);
    assert.equal(incidentCount.c, 1);
    assert.equal(channelCount.c, 4);
  });

  it('serves health endpoint at both root and /preview/carewatch subpath', async () => {
    const rootRes = await fetch(`${baseUrl}/api/health`);
    assert.equal(rootRes.status, 200);
    const rootJson = (await rootRes.json()) as Record<string, unknown>;
    assert.equal(rootJson.ok, true);
    assert.equal(rootJson.stage, 1);

    const subpathRes = await fetch(`${baseUrl}/preview/carewatch/api/health`);
    assert.equal(subpathRes.status, 200);
    const subpathJson = (await subpathRes.json()) as Record<string, unknown>;
    assert.equal(subpathJson.ok, true);
  });

  it('supports BOTH HttpOnly session cookie AND preview-safe X-Session-Token header fallback', async () => {
    const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: DEMO_AGENCY_EMAIL,
        password: DEMO_AGENCY_PASSWORD,
      }),
    });
    assert.equal(loginRes.status, 200);

    const setCookie = loginRes.headers.get('set-cookie') ?? '';
    assert.match(setCookie, /carewatch_session=/);
    assert.match(setCookie, /HttpOnly/i);
    const cookiePair = setCookie.split(';')[0];

    const body = (await loginRes.json()) as {
      authenticated: boolean;
      sessionToken: string;
      agency: { name: string; planTier: string; siteLimit: number };
    };
    assert.equal(body.authenticated, true);
    assert.ok(body.sessionToken.length >= 32);
    assert.equal(body.agency.name, 'Meridian Digital Studio');
    assert.equal(body.agency.planTier, 'starter');
    assert.equal(body.agency.siteLimit, 25);

    // 1) Authenticate with Cookie ONLY
    const cookieMe = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Cookie: cookiePair },
    });
    assert.equal(cookieMe.status, 200);

    // 2) Authenticate with X-Session-Token ONLY (no Cookie — simulates Mission Control stripping Cookie/Authorization)
    const tokenMe = await fetch(`${baseUrl}/preview/carewatch/api/auth/me`, {
      headers: { 'X-Session-Token': body.sessionToken },
    });
    assert.equal(tokenMe.status, 200);

    // 3) Unauthenticated request returns 401
    const unauth = await fetch(`${baseUrl}/api/portfolio`);
    assert.equal(unauth.status, 401);

    // 4) Logout revokes token
    const logoutRes = await fetch(`${baseUrl}/api/auth/logout`, {
      method: 'POST',
      headers: { 'X-Session-Token': body.sessionToken },
    });
    assert.equal(logoutRes.status, 200);

    const afterLogout = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { 'X-Session-Token': body.sessionToken },
    });
    assert.equal(afterLogout.status, 401);
  });

  it('returns rich seeded Meridian Digital Studio portfolio with visual warning, resolved quorum incident & alert logs', async () => {
    const demoRes = await fetch(`${baseUrl}/api/auth/demo-login`, { method: 'POST' });
    assert.equal(demoRes.status, 200);
    const { sessionToken } = (await demoRes.json()) as { sessionToken: string };

    const portRes = await fetch(`${baseUrl}/preview/carewatch/api/portfolio`, {
      headers: { 'X-Session-Token': sessionToken },
    });
    assert.equal(portRes.status, 200);
    const portfolio = (await portRes.json()) as {
      stats: {
        totalSites: number;
        visualWarningsCount: number;
        resolvedIncidentsCount: number;
        falsePositivesBlocked30d: number;
      };
      sites: Array<{
        name: string;
        stack: string;
        visualDiffStatus: string;
        history30d: unknown[];
      }>;
      incidents: Array<{ status: string; events: unknown[] }>;
      alertChannels: unknown[];
      recentAlertLogs: unknown[];
    };

    assert.equal(portfolio.stats.totalSites, 6);
    assert.equal(portfolio.stats.visualWarningsCount, 1);
    assert.equal(portfolio.stats.resolvedIncidentsCount, 1);
    assert.equal(portfolio.stats.falsePositivesBlocked30d, 1);

    const stacks = new Set(portfolio.sites.map((s) => s.stack));
    assert.ok(stacks.has('webflow'));
    assert.ok(stacks.has('shopify'));
    assert.ok(stacks.has('nextjs'));
    assert.ok(portfolio.sites.every((s) => s.history30d.length === 30));

    assert.equal(portfolio.incidents.length, 1);
    assert.equal(portfolio.incidents[0].status, 'resolved');
    assert.ok(portfolio.incidents[0].events.length >= 5);
    assert.equal(portfolio.alertChannels.length, 4);
    assert.ok(portfolio.recentAlertLogs.length >= 3);
  });

  it('supports agency signup, $29/$59/$99 flat-rate tiers, and Stripe Sandbox Checkout upgrades', async () => {
    const signupRes = await fetch(`${baseUrl}/api/auth/signup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        agencyName: 'Summit Pixel Agency',
        name: 'Jordan Lee',
        email: 'jordan@summitpixel.test',
        password: 'StrongPassword2026!',
        planTier: 'starter',
      }),
    });
    assert.equal(signupRes.status, 201);
    const signupBody = (await signupRes.json()) as {
      sessionToken: string;
      agency: { name: string; planTier: string; siteLimit: number };
    };
    assert.equal(signupBody.agency.name, 'Summit Pixel Agency');
    assert.equal(signupBody.agency.planTier, 'starter');
    assert.equal(signupBody.agency.siteLimit, 25);

    // Check billing status & tiers
    const statusRes = await fetch(`${baseUrl}/api/billing/status`, {
      headers: { 'X-Session-Token': signupBody.sessionToken },
    });
    assert.equal(statusRes.status, 200);
    const status = (await statusRes.json()) as {
      billingMode: string;
      tiers: Array<{ id: string; monthlyPriceUsd: number; siteLimit: number; whiteLabelFeeUsd: number }>;
    };
    assert.equal(status.billingMode, 'sandbox');
    assert.deepEqual(
      status.tiers.map((t) => [t.id, t.monthlyPriceUsd, t.siteLimit, t.whiteLabelFeeUsd]),
      [
        ['starter', 29, 25, 0],
        ['growth', 59, 75, 0],
        ['scale', 99, 200, 0],
      ],
    );

    // Initiate sandbox checkout for Scale ($99/mo, 200 sites)
    const checkoutRes = await fetch(`${baseUrl}/api/billing/checkout`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Session-Token': signupBody.sessionToken,
      },
      body: JSON.stringify({ tier: 'scale' }),
    });
    assert.equal(checkoutRes.status, 200);
    const checkout = (await checkoutRes.json()) as {
      billingMode: string;
      checkoutSessionId: string;
    };
    assert.equal(checkout.billingMode, 'sandbox');
    assert.match(checkout.checkoutSessionId, /^cs_test_sandbox_/);

    // Complete sandbox checkout
    const completeRes = await fetch(`${baseUrl}/api/billing/sandbox/complete`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Session-Token': signupBody.sessionToken,
      },
      body: JSON.stringify({
        tier: 'scale',
        checkoutSessionId: checkout.checkoutSessionId,
      }),
    });
    assert.equal(completeRes.status, 200);
    const complete = (await completeRes.json()) as {
      subscription: { planTier: string; siteLimit: number; monthlyPriceCents: number };
      agency: { planTier: string; siteLimit: number };
    };
    assert.equal(complete.subscription.planTier, 'scale');
    assert.equal(complete.subscription.siteLimit, 200);
    assert.equal(complete.subscription.monthlyPriceCents, 9900);
    assert.equal(complete.agency.siteLimit, 200);
  });

  it('builds subpath-safe production HTML with relative ./assets paths (no root-only /assets/)', () => {
    const indexHtmlPath = path.resolve(process.cwd(), 'dist', 'client', 'index.html');
    if (fs.existsSync(indexHtmlPath)) {
      const html = fs.readFileSync(indexHtmlPath, 'utf8');
      assert.match(html, /\.\/assets\//, 'Built index.html must reference relative ./assets/ paths');
      assert.doesNotMatch(html, /["']\/assets\//, 'Built index.html must NOT hardcode root-only /assets/ paths');
    }
  });
});
