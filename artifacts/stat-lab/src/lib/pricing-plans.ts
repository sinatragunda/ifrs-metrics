export type BillingCadence = 'fortnight' | 'monthly';

export type PricingCheckoutKey = 'selfSupport' | 'lightSupport' | 'dedicatedSupport';

export type PricingPlan = {
  id: string;
  title: string;
  copy: string;
  callout: string;
  calloutIcon: string;
  featured?: boolean;
  badge?: string;
  /** Cart field this plan writes; null for sales-led Enterprise. */
  checkoutKey: PricingCheckoutKey | null;
  /** Cadence prices; null means custom / contact sales. */
  prices: Partial<Record<BillingCadence, number>> | null;
  taxExcluded?: boolean;
  includesTitle: string;
  includes: string[];
  /** Shown under includes with a red cross marker. */
  excludes?: string[];
  ctaLabel: string;
  ctaHref?: string;
};

export const enterpriseInquiryHref = `mailto:sales@ifrsmetrics.com?subject=${encodeURIComponent('Enterprise coverage inquiry')}&body=${encodeURIComponent(
  'Hello IFRS Metrics team,\n\nI would like to discuss Enterprise coverage.\n\nContact name:\nOrganization:\nWork email:\nStandards or reports needed (IFRS 16, IFRS 9, IFRS 17):\nWhat problem or reporting workflow do you need help with?\nApproximate number of users:\nDesired timeline:\n\nThank you.',
)}`;

const currencyFormatter = new Intl.NumberFormat('en-US', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function formatPricingAmount(amount: number): string {
  return currencyFormatter.format(amount);
}

/** Lowest published cadence price, or null for custom plans. */
export function getPlanStartingPrice(plan: PricingPlan): number | null {
  if (!plan.prices) return null;
  const amounts = Object.values(plan.prices).filter(
    (value): value is number => typeof value === 'number' && Number.isFinite(value),
  );
  if (!amounts.length) return null;
  return Math.min(...amounts);
}

export function planPriceForCadence(plan: PricingPlan, cadence: BillingCadence): number | null {
  if (!plan.prices) return null;
  const amount = plan.prices[cadence];
  return typeof amount === 'number' && Number.isFinite(amount) ? amount : null;
}


const pricingPlansSource: PricingPlan[] = [
    {
        id: 'self-support',
        title: 'Self Support',
        copy: 'Access the complete IFRS computational and analytical platform. Process financial datasets,risk models,calculate financial metrics',
        callout: 'All three IFRS engines in one subscription — no separate module purchases.',
        calloutIcon: '◆',
        featured: true,
        badge: 'Most popular',
        checkoutKey: 'selfSupport',
        prices: { fortnight: 9.99, monthly: 14.99 },
        includesTitle: 'Included engines & capabilities',
        includes: [
            'IFRS 9 · Financial Instruments Engine',
            'IFRS 16 · Lease Calculation Engine',
            'IFRS 17 · Insurance Contracts Engine',
            'Financial risk metrics and model calculations',
        ],
        excludes:['Custom ETL Pipelines'],
        ctaLabel: 'Choose plan',
    },
    {
        id: 'light-support',
        title: 'On-demand Support',
        copy: 'Get expert technical and analytical assistance with specific calculations, financial models, dataset processing, or IFRS-related questions whenever you need additional guidance.',
        callout: 'Flexible, task-based assistance for occasional technical and analytical needs',
        calloutIcon: '◇',
        checkoutKey: 'lightSupport',
        prices: { fortnight: 80, monthly: 120 },
        includesTitle: "What's included",
        includes: [
            'Assistance with specific analytical tasks',
            'Guidance on IFRS methodologies and calculations',
            'Help with financial models and dataset analysis',
            'Response within business hours',
        ],
        excludes:['Custom ETL Pipelines'],
        ctaLabel: 'Choose plan',
    },
    {
        id: 'dedicated-support',
        title: 'Dedicated Support',
        copy: 'Ongoing technical and analytical assistance for organizations requiring a consistent partner across financial modelling, IFRS calculations, dataset processing, and complex analytical workflows.',
        callout: 'A dedicated technical partner for ongoing analytical and computational needs — tax excluded.',
        calloutIcon: '▣',
        checkoutKey: 'dedicatedSupport',
        prices: { fortnight: 180, monthly: 300 },
        includesTitle: 'Everything in On-demand Support, and:',
        includes: [
            'Dedicated technical assistance',
            'Priority response and issue resolution',
            'Guidance on complex financial models',
            'Support throughout analytical and reporting cycles',
            'Ongoing workflow assistance',
        ],
        excludes:['Custom ETL Pipelines'],
        ctaLabel: 'Choose plan',
    },
    {
        id: 'enterprise',
        title: 'Enterprise',
        copy: 'A tailored IFRS analytics and computational solution for larger organizations requiring customized workflows, institutional onboarding, advanced analytical capabilities, and dedicated technical support.',
        callout: 'Customized platform capabilities, deployment arrangements, and support for enterprise requirements.',
        calloutIcon: '⌂',
        checkoutKey: null,
        prices: null,
        includesTitle: 'Everything in Dedicated Support, and:',
        includes: [
            'Customized IFRS computational workflows',
            "Custom ETL Pipelines",
            'Institutional onboarding and implementation',
            'Tailored analytical and modelling capabilities',
            'Dedicated enterprise support contact',
            'Custom commercial and licensing terms',
        ],
        ctaLabel: 'Contact sales',
        ctaHref: enterpriseInquiryHref,
    },
];


function planSortValue(plan: PricingPlan): number {
  const start = getPlanStartingPrice(plan);
  return start == null ? Number.POSITIVE_INFINITY : start;
}

/** Single source of truth — always ordered lowest starting price first (`pricingPlans[0]`). */
export const pricingPlans: PricingPlan[] = [...pricingPlansSource].sort(
  (a, b) => planSortValue(a) - planSortValue(b),
);

export const starterPricingPlan = pricingPlans[0];
