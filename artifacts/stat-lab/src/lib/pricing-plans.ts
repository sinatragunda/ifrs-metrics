export type BillingCadence = 'fortnight' | 'monthly';

export type PricingCheckoutKey = 'plan' | 'lightSupport' | 'dedicatedSupport';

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
    id: 'all-reports',
    title: 'All reports',
    copy: 'Full access to the planned IFRS 16, IFRS 9, and IFRS 17 report workflows in one subscription.',
    callout: 'Includes all three standards in one plan — no per-report add-ons.',
    calloutIcon: '◆',
    featured: true,
    badge: 'Most popular',
    checkoutKey: 'plan',
    prices: { fortnight: 3.99, monthly: 6.99 },
    includesTitle: "What's included",
    includes: [
      'IFRS 16 · Leases',
      'IFRS 9 · Financial instruments',
      'IFRS 17 · Insurance contracts',
      'Workspace Lab access',
    ],
    ctaLabel: 'Choose plan',
  },
  {
    id: 'light-support',
    title: 'Light support',
    copy: 'Task-based help when you need a hand with a specific report or review question.',
    callout: 'Best for occasional guidance on scoped requests — tax excluded.',
    calloutIcon: '◇',
    checkoutKey: 'lightSupport',
    prices: { fortnight: 80, monthly: 120 },
    taxExcluded: true,
    includesTitle: "What's included",
    includes: [
      'Help with specific requested tasks',
      'Async guidance on report questions',
      'Response within business hours',
    ],
    ctaLabel: 'Choose plan',
  },
  {
    id: 'dedicated-support',
    title: 'Dedicated support',
    copy: 'Ongoing technical assistance for teams that need a steady partner through reporting cycles.',
    callout: 'Dedicated technical assistance for deeper workflows — tax excluded.',
    calloutIcon: '▣',
    checkoutKey: 'dedicatedSupport',
    prices: { fortnight: 180, monthly: 300 },
    taxExcluded: true,
    includesTitle: 'Everything in Light, and:',
    includes: [
      'Dedicated technical assistance',
      'Priority response',
      'Support through reporting cycles',
    ],
    ctaLabel: 'Choose plan',
  },
  {
    id: 'enterprise',
    title: 'Enterprise',
    copy: 'Tailored reporting coverage, onboarding, and support for larger organizations.',
    callout: 'Custom coverage for multi-team reporting, onboarding, and support needs.',
    calloutIcon: '⌂',
    checkoutKey: null,
    prices: null,
    includesTitle: 'Everything in Dedicated, and:',
    includes: [
      'Tailored reporting scope',
      'Guided onboarding',
      'Named support contact',
      'Custom commercial terms',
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
