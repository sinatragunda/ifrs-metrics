import {
  planPriceForCadence,
  pricingPlans,
  type BillingCadence,
  type PricingCheckoutKey,
  type PricingPlan,
} from '@/lib/pricing-plans';
import type { LabCheckoutSelection } from '@/marketplace';
import {
  LAB_RETURN_PATH,
  mergeLabSelectionIntoCart,
  readMarketplaceCart,
  setCheckoutReturnPath,
  writeMarketplaceCart,
} from '@/marketplace/storage';
import { basePath } from '@/auth/clerk-config';

export const TRY_PLAN_STORAGE_KEY = 'ifrs-try-plan';

function defaultCadence(plan: PricingPlan): BillingCadence {
  if (planPriceForCadence(plan, 'fortnight') != null) return 'fortnight';
  if (planPriceForCadence(plan, 'monthly') != null) return 'monthly';
  return 'monthly';
}

/** localStorage survives email-OTP verification in another tab; sessionStorage does not. */
export function rememberTryPlan(planId: string | null | undefined) {
  const id = String(planId ?? '').trim();
  if (!id) return;
  try {
    localStorage.setItem(TRY_PLAN_STORAGE_KEY, id);
    sessionStorage.setItem(TRY_PLAN_STORAGE_KEY, id);
  } catch {
    // ignore storage failures
  }
}

export function readRememberedTryPlan(): string {
  try {
    return (
      localStorage.getItem(TRY_PLAN_STORAGE_KEY)?.trim()
      || sessionStorage.getItem(TRY_PLAN_STORAGE_KEY)?.trim()
      || ''
    );
  } catch {
    return '';
  }
}

export function clearRememberedTryPlan() {
  try {
    localStorage.removeItem(TRY_PLAN_STORAGE_KEY);
    sessionStorage.removeItem(TRY_PLAN_STORAGE_KEY);
  } catch {
    // ignore
  }
}

/** Prefer URL `tryPlan`, then storage (survives email verification). */
export function resolveTryPlanId(search = typeof window !== 'undefined' ? window.location.search : ''): string {
  const fromQuery = new URLSearchParams(search).get('tryPlan')?.trim() || '';
  if (fromQuery) {
    rememberTryPlan(fromQuery);
    return fromQuery;
  }
  return readRememberedTryPlan();
}

export function selectionFromTryPlan(planId: string): LabCheckoutSelection | null {
  const plan = pricingPlans.find((item) => item.id === planId);
  if (!plan?.checkoutKey) return null;
  return {
    selfSupport: null,
    lightSupport: null,
    dedicatedSupport: null,
    [plan.checkoutKey as PricingCheckoutKey]: defaultCadence(plan),
  };
}

/** Persist selected plan into the shared cart storage immediately. */
export function seedTryPlanInCart(planId: string | null | undefined) {
  const id = String(planId ?? '').trim();
  if (!id) return null;
  const selection = selectionFromTryPlan(id);
  if (!selection) return null;
  rememberTryPlan(id);
  writeMarketplaceCart(mergeLabSelectionIntoCart(readMarketplaceCart(), selection));
  setCheckoutReturnPath(LAB_RETURN_PATH);
  return selection;
}

export function checkoutPathForTryPlan(planId: string): string {
  return `/checkout?tryPlan=${encodeURIComponent(planId)}`;
}

/** Absolute URL for Clerk forceRedirectUrl after OTP / email verify. */
export function absoluteCheckoutUrlForTryPlan(planId: string): string {
  const path = checkoutPathForTryPlan(planId);
  const prefix = basePath || '';
  return `${window.location.origin}${prefix}${path}`;
}

export function absoluteAppUrl(appPath: string): string {
  const path = appPath.startsWith('/') ? appPath : `/${appPath}`;
  const prefix = basePath || '';
  return `${window.location.origin}${prefix}${path}`;
}
