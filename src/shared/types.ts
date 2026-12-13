import type { PlanTier, PricingTierConfig } from './pricing.js';

export type SiteStack = 'webflow' | 'shopify' | 'nextjs' | 'wordpress' | 'custom';
export type SiteStatus = 'up' | 'degraded' | 'down' | 'paused';
export type VisualDiffStatus = 'ok' | 'warning' | 'broken';
export type BillingMode = 'sandbox' | 'live';

export interface RegionProbeResult {
  region: 'us-east' | 'eu-west' | 'us-west';
  label: string;
  ok: boolean;
  httpStatus: number;
  latencyMs: number;
  error?: string;
}

export interface VisualSnapshot {
  capturedAt: string;
  title: string;
  bodyBytes: number;
  sectionCount: number;
  headingCount: number;
  ctaCount: number;
  stylesheetCount: number;
  brokenAssets: string[];
  fingerprint: string;
}

export interface AgencySummary {
  id: string;
  name: string;
  slug: string;
  planTier: PlanTier;
  siteLimit: number;
  createdAt: string;
}

export interface UserSummary {
  id: string;
  email: string;
  name: string;
  role: 'owner' | 'admin' | 'member';
}

export interface BrandingSummary {
  id: string;
  agencyDisplayName: string;
  logoSvg: string | null;
  logoUrl: string | null;
  primaryColor: string;
  accentColor: string;
  customDomain: string | null;
  dkimSenderEmail: string | null;
  dkimSelector: string | null;
  dkimStatus: 'verified' | 'pending' | 'unconfigured';
  statusPageHeadline: string;
  reportFooterNote: string;
  hideCarewatchBranding: boolean;
}

export interface SubscriptionSummary {
  id: string;
  planTier: PlanTier;
  status: 'active' | 'trialing' | 'past_due' | 'canceled';
  billingMode: BillingMode;
  monthlyPriceCents: number;
  siteLimit: number;
  stripeCustomerId: string | null;
  stripeSubscriptionId: string | null;
  stripeCheckoutSessionId: string | null;
  currentPeriodStart: string;
  currentPeriodEnd: string;
  updatedAt: string;
}

export interface AuthSessionPayload {
  authenticated: true;
  sessionToken?: string;
  user: UserSummary;
  agency: AgencySummary;
  branding: BrandingSummary;
  subscription: SubscriptionSummary;
}

export interface CheckRunSummary {
  id: string;
  siteId: string;
  checkedAt: string;
  status: 'up' | 'degraded' | 'down';
  httpStatus: number;
  latencyMs: number;
  quorumPassed: boolean;
  quorumUpCount: number;
  regions: RegionProbeResult[];
  sslDaysRemaining: number | null;
  dnsOk: boolean;
  dmarcOk: boolean;
  visualDiffScore: number;
  visualDiffStatus: VisualDiffStatus;
  errorMessage: string | null;
}

export interface SiteSummary {
  id: string;
  clientName: string;
  name: string;
  url: string;
  stack: SiteStack;
  status: SiteStatus;
  checkIntervalSec: number;
  uptime30d: number;
  p95LatencyMs: number;
  sslStatus: 'valid' | 'expiring' | 'expired' | 'error';
  sslExpiresAt: string | null;
  sslDaysRemaining: number | null;
  sslIssuer: string | null;
  dnsStatus: 'ok' | 'warning' | 'error';
  dnsRecords: { a: string[]; mx: string[] };
  dmarcStatus: 'ok' | 'warning' | 'missing';
  dmarcRecord: string | null;
  visualDiffStatus: VisualDiffStatus;
  visualDiffSummary: string | null;
  visualBaseline: VisualSnapshot | null;
  visualLatest: VisualSnapshot | null;
  publicSlug: string;
  lastCheckedAt: string | null;
  history30d: Array<{
    checkedAt: string;
    status: 'up' | 'degraded' | 'down';
    latencyMs: number;
    quorumUpCount: number;
    visualDiffStatus: VisualDiffStatus;
  }>;
}

export interface IncidentEventSummary {
  id: string;
  incidentId: string;
  eventType: 'detected' | 'alert_sent' | 'acknowledged' | 'escalated' | 'resolved' | 'note';
  actor: string;
  channel: string | null;
  message: string;
  metadata: Record<string, unknown>;
  createdAt: string;
}

export interface IncidentSummary {
  id: string;
  siteId: string;
  siteName: string;
  clientName: string;
  title: string;
  severity: 'critical' | 'warning';
  status: 'open' | 'acknowledged' | 'resolved';
  quorumSummary: string;
  regionsFailed: string[];
  startedAt: string;
  acknowledgedAt: string | null;
  resolvedAt: string | null;
  acknowledgedBy: string | null;
  rootCause: string | null;
  events: IncidentEventSummary[];
}

export interface AlertChannelSummary {
  id: string;
  type: 'slack' | 'webhook' | 'email' | 'voice_sms';
  name: string;
  target: string;
  enabled: boolean;
  mode: 'sandbox' | 'live';
  lastDeliveredAt: string | null;
}

export interface PortfolioOverviewPayload {
  agency: AgencySummary;
  branding: BrandingSummary;
  subscription: SubscriptionSummary;
  stats: {
    totalSites: number;
    siteLimit: number;
    sitesUp: number;
    sitesDegraded: number;
    sitesDown: number;
    avgUptime30d: number;
    avgP95LatencyMs: number;
    visualWarningsCount: number;
    sslExpiringCount: number;
    dmarcWarningsCount: number;
    openIncidentsCount: number;
    resolvedIncidentsCount: number;
    falsePositivesBlocked30d: number;
  };
  sites: SiteSummary[];
  incidents: IncidentSummary[];
  alertChannels: AlertChannelSummary[];
  recentAlertLogs: Array<IncidentEventSummary & { siteName: string; incidentTitle: string }>;
}

export interface BillingStatusPayload {
  billingMode: BillingMode;
  stripeLiveConfigured: boolean;
  subscription: SubscriptionSummary;
  usage: {
    sitesUsed: number;
    siteLimit: number;
    utilizationPct: number;
  };
  tiers: PricingTierConfig[];
}

export interface CheckoutResponsePayload {
  billingMode: BillingMode;
  checkoutSessionId: string;
  tier: PricingTierConfig;
  checkoutUrl: string | null;
  sandboxSummary?: {
    cardLast4: string;
    cardBrand: string;
    monthlyAmountFormatted: string;
    whiteLabelFeeFormatted: string;
    message: string;
  };
}
