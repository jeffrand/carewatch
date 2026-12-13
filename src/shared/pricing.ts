export type PlanTier = 'starter' | 'growth' | 'scale';

export interface PricingTierConfig {
  id: PlanTier;
  name: string;
  tagline: string;
  monthlyPriceCents: number;
  monthlyPriceUsd: number;
  siteLimit: number;
  whiteLabelFeeUsd: 0;
  popular?: boolean;
  features: string[];
  competitorComparison: {
    betterStackBaseUsd: number;
    betterStackWhiteLabelMinUsd: number;
    betterStackWhiteLabelMaxUsd: number;
    betterStackTotalMinUsd: number;
    betterStackTotalMaxUsd: number;
    uptimeRobotComparableUsd: number;
    annualSavingsVsBetterStackMinUsd: number;
    annualSavingsVsBetterStackMaxUsd: number;
  };
}

export const PLAN_TIERS: Record<PlanTier, PricingTierConfig> = {
  starter: {
    id: 'starter',
    name: 'Starter',
    tagline: 'Boutique Webflow & Shopify studios',
    monthlyPriceCents: 2900,
    monthlyPriceUsd: 29,
    siteLimit: 25,
    whiteLabelFeeUsd: 0,
    features: [
      'Up to 25 monitored client sites',
      '100% white-label branding included ($0 fee)',
      '3-region 2-of-3 quorum uptime checks',
      'SSL expiry, DNS A/MX & DMARC monitoring',
      'Zero-binary visual-breakage diff detection',
      'Branded monthly Care-Plan PDF reports',
      'Slack, Webhook, Email & Voice/SMS alerts',
    ],
    competitorComparison: {
      betterStackBaseUsd: 29,
      betterStackWhiteLabelMinUsd: 208,
      betterStackWhiteLabelMaxUsd: 250,
      betterStackTotalMinUsd: 237,
      betterStackTotalMaxUsd: 279,
      uptimeRobotComparableUsd: 54,
      annualSavingsVsBetterStackMinUsd: (237 - 29) * 12,
      annualSavingsVsBetterStackMaxUsd: (279 - 29) * 12,
    },
  },
  growth: {
    id: 'growth',
    name: 'Growth',
    tagline: 'Scaling multi-stack retainer agencies',
    monthlyPriceCents: 5900,
    monthlyPriceUsd: 59,
    siteLimit: 75,
    whiteLabelFeeUsd: 0,
    popular: true,
    features: [
      'Up to 75 monitored client sites',
      '100% white-label branding included ($0 fee)',
      'Custom status domain + DKIM email sender',
      'Unlimited unbranded public client status pages',
      '3-region 2-of-3 quorum + visual-breakage diffs',
      'Automated monthly client Care-Plan PDFs',
      'Priority Voice/SMS escalation routing',
    ],
    competitorComparison: {
      betterStackBaseUsd: 58,
      betterStackWhiteLabelMinUsd: 208,
      betterStackWhiteLabelMaxUsd: 250,
      betterStackTotalMinUsd: 266,
      betterStackTotalMaxUsd: 308,
      uptimeRobotComparableUsd: 78,
      annualSavingsVsBetterStackMinUsd: (266 - 59) * 12,
      annualSavingsVsBetterStackMaxUsd: (308 - 59) * 12,
    },
  },
  scale: {
    id: 'scale',
    name: 'Scale',
    tagline: 'High-volume care-plan & enterprise agencies',
    monthlyPriceCents: 9900,
    monthlyPriceUsd: 99,
    siteLimit: 200,
    whiteLabelFeeUsd: 0,
    features: [
      'Up to 200 monitored client sites',
      '100% white-label branding included ($0 fee)',
      '60-second UptimeRobot CSV bulk migration',
      'Unlimited branded status pages & Care-Plan PDFs',
      'Multi-region quorum + visual-breakage baselines',
      'Custom webhook, Slack, Email & Voice/SMS routing',
      'Concierge agency migration & priority support',
    ],
    competitorComparison: {
      betterStackBaseUsd: 116,
      betterStackWhiteLabelMinUsd: 208,
      betterStackWhiteLabelMaxUsd: 250,
      betterStackTotalMinUsd: 324,
      betterStackTotalMaxUsd: 366,
      uptimeRobotComparableUsd: 129,
      annualSavingsVsBetterStackMinUsd: (324 - 99) * 12,
      annualSavingsVsBetterStackMaxUsd: (366 - 99) * 12,
    },
  },
};

export const PLAN_TIER_LIST: PricingTierConfig[] = [
  PLAN_TIERS.starter,
  PLAN_TIERS.growth,
  PLAN_TIERS.scale,
];

export function isPlanTier(value: unknown): value is PlanTier {
  return value === 'starter' || value === 'growth' || value === 'scale';
}
