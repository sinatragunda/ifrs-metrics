import {
  planPriceForCadence,
  pricingPlans,
  type BillingCadence,
  type PricingCheckoutKey,
  type PricingPlan,
} from "@/lib/pricing-plans";
import type { CartItem, LabCheckoutSelection } from "./types";

export const MARKETPLACE_CART_KEY = "ifrs-unified-cart-v1";
export const LEGACY_MARKETPLACE_CART_KEY = "ifrs-marketplace-cart-v1";
export const LEGACY_LAB_CHECKOUT_KEY = "ifrs-lab-checkout";
export const CHECKOUT_RETURN_KEY = "ifrs-checkout-return";
export const MARKETPLACE_RETURN_PATH = "/loans-deposits/marketplace?cart=open";
export const LAB_RETURN_PATH = "/ifrs#pricing";

/** Cart serviceId = pricing plan id (backend can look up the exact catalog item). */
export const LAB_SUBSCRIPTION_ID = "self-support";
export const LAB_LIGHT_SUPPORT_ID = "light-support";
export const LAB_DEDICATED_SUPPORT_ID = "dedicated-support";

const LEGACY_LAB_SERVICE_IDS: Record<string, string> = {
  "lab-subscription": LAB_SUBSCRIPTION_ID,
  "all-reports": LAB_SUBSCRIPTION_ID,
  "lab-light-support": LAB_LIGHT_SUPPORT_ID,
  "lab-dedicated-support": LAB_DEDICATED_SUPPORT_ID,
};

const LAB_SERVICE_IDS = new Set([
  LAB_SUBSCRIPTION_ID,
  LAB_LIGHT_SUPPORT_ID,
  LAB_DEDICATED_SUPPORT_ID,
  ...Object.keys(LEGACY_LAB_SERVICE_IDS),
]);

const CHECKOUT_KEY_BY_SERVICE_ID: Record<string, PricingCheckoutKey> = {
  [LAB_SUBSCRIPTION_ID]: "selfSupport",
  [LAB_LIGHT_SUPPORT_ID]: "lightSupport",
  [LAB_DEDICATED_SUPPORT_ID]: "dedicatedSupport",
};

function planByCheckoutKey(key: PricingCheckoutKey): PricingPlan | undefined {
  return pricingPlans.find((plan) => plan.checkoutKey === key);
}

function isCartItem(value: unknown): value is CartItem {
  if (!value || typeof value !== "object") return false;
  const item = value as CartItem;
  return (
    typeof item.serviceId === "string" &&
    typeof item.serviceName === "string" &&
    typeof item.tierName === "string" &&
    typeof item.price === "number" &&
    typeof item.period === "string" &&
    (item.source === "lab" || item.source === "marketplace" || item.source === undefined)
  );
}

function normalizeItem(item: CartItem): CartItem {
  const migratedId = LEGACY_LAB_SERVICE_IDS[item.serviceId] ?? item.serviceId;
  const isLab =
    item.source === "lab" ||
    LAB_SERVICE_IDS.has(item.serviceId) ||
    LAB_SERVICE_IDS.has(migratedId);
  return {
    ...item,
    serviceId: migratedId,
    source: item.source ?? (isLab ? "lab" : "marketplace"),
  };
}

function cartItemFromPlan(plan: PricingPlan, cadence: BillingCadence): CartItem | null {
  const price = planPriceForCadence(plan, cadence);
  if (price == null) return null;
  return {
    serviceId: plan.id,
    serviceName: `IFRS Lab · ${plan.title}`,
    tierName: cadence === "fortnight" ? "Fortnightly" : "Monthly",
    price,
    period: cadence === "fortnight" ? "/fortnight" : "/mo",
    source: "lab",
    detail: plan.taxExcluded
      ? `${plan.callout}`
      : `Renews ${cadence === "fortnight" ? "fortnightly" : "monthly"}`,
  };
}

export function labSelectionToCartItems(selection: LabCheckoutSelection): CartItem[] {
  const items: CartItem[] = [];

  if (selection.selfSupport) {
    const plan = planByCheckoutKey("selfSupport");
    const item = plan ? cartItemFromPlan(plan, selection.selfSupport) : null;
    if (item) items.push(item);
  } else if (selection.lightSupport) {
    const plan = planByCheckoutKey("lightSupport");
    const item = plan ? cartItemFromPlan(plan, selection.lightSupport) : null;
    if (item) items.push(item);
  } else if (selection.dedicatedSupport) {
    const plan = planByCheckoutKey("dedicatedSupport");
    const item = plan ? cartItemFromPlan(plan, selection.dedicatedSupport) : null;
    if (item) items.push(item);
  }

  return items;
}

function readLegacyLabItems(): CartItem[] {
  try {
    const value = JSON.parse(sessionStorage.getItem(LEGACY_LAB_CHECKOUT_KEY) || "null") as Partial<LabCheckoutSelection> & { plan?: unknown } | null;
    const cadence = (item: unknown): item is "fortnight" | "monthly" => item === "fortnight" || item === "monthly";
    const selfSupport = cadence(value?.selfSupport)
      ? value.selfSupport
      : cadence(value?.plan)
        ? value.plan
        : null;
    const lightSupport = cadence(value?.lightSupport) ? value.lightSupport : null;
    const dedicatedSupport = cadence(value?.dedicatedSupport) ? value.dedicatedSupport : null;
    if (!selfSupport && !lightSupport && !dedicatedSupport) return [];
    // Prefer a single option if legacy storage had multiple.
    if (selfSupport) return labSelectionToCartItems({ selfSupport, lightSupport: null, dedicatedSupport: null });
    if (lightSupport) return labSelectionToCartItems({ selfSupport: null, lightSupport, dedicatedSupport: null });
    return labSelectionToCartItems({ selfSupport: null, lightSupport: null, dedicatedSupport });
  } catch {
    return [];
  }
}

export function readMarketplaceCart(): CartItem[] | null {
  try {
    const raw =
      sessionStorage.getItem(MARKETPLACE_CART_KEY) ??
      sessionStorage.getItem(LEGACY_MARKETPLACE_CART_KEY);
    const parsed = JSON.parse(raw || "null") as unknown;
    const fromStorage = Array.isArray(parsed)
      ? parsed.filter(isCartItem).map(normalizeItem)
      : [];
    const labLegacy = readLegacyLabItems();
    const withoutLabIds = new Set([
      LAB_SUBSCRIPTION_ID,
      LAB_LIGHT_SUPPORT_ID,
      LAB_DEDICATED_SUPPORT_ID,
      ...Object.keys(LEGACY_LAB_SERVICE_IDS),
    ]);
    const merged = [
      ...fromStorage.filter((item) => !withoutLabIds.has(item.serviceId) || item.source === "lab"),
    ];
    // Prefer unified cart lab items; otherwise migrate legacy lab draft once.
    const hasLab = merged.some((item) => item.source === "lab");
    const items = hasLab ? merged : [...merged.filter((item) => item.source !== "lab"), ...labLegacy];
    return items.length ? items : null;
  } catch {
    return null;
  }
}

export function writeMarketplaceCart(items: CartItem[]) {
  sessionStorage.setItem(MARKETPLACE_CART_KEY, JSON.stringify(items));
  // Keep legacy keys in sync so older checkout readers stay coherent.
  sessionStorage.setItem(LEGACY_MARKETPLACE_CART_KEY, JSON.stringify(items.filter((item) => item.source === "marketplace")));
  const labSubscription = items.find((item) => item.serviceId === LAB_SUBSCRIPTION_ID);
  const light = items.find((item) => item.serviceId === LAB_LIGHT_SUPPORT_ID);
  const dedicated = items.find((item) => item.serviceId === LAB_DEDICATED_SUPPORT_ID);
  if (labSubscription || light || dedicated) {
    sessionStorage.setItem(
      LEGACY_LAB_CHECKOUT_KEY,
      JSON.stringify({
        selfSupport: labSubscription
          ? labSubscription.period.includes("fortnight")
            ? "fortnight"
            : "monthly"
          : null,
        lightSupport: light ? (light.period.includes("fortnight") ? "fortnight" : "monthly") : null,
        dedicatedSupport: dedicated
          ? dedicated.period.includes("fortnight")
            ? "fortnight"
            : "monthly"
          : null,
      }),
    );
  }
}

export function mergeLabSelectionIntoCart(
  existing: CartItem[] | null,
  selection: LabCheckoutSelection,
): CartItem[] {
  const current = existing ?? [];
  const withoutLab = current.filter((item) => item.source !== "lab");
  return [...withoutLab, ...labSelectionToCartItems(selection)];
}

export function setCheckoutReturnPath(path: string) {
  sessionStorage.setItem(CHECKOUT_RETURN_KEY, path);
}

export function readCheckoutReturnPath(fallback = LAB_RETURN_PATH) {
  try {
    return sessionStorage.getItem(CHECKOUT_RETURN_KEY) || fallback;
  } catch {
    return fallback;
  }
}

export function cartHasLabItems(items: CartItem[]) {
  return items.some((item) => item.source === "lab");
}

export function cartHasMarketplaceItems(items: CartItem[]) {
  return items.some((item) => item.source === "marketplace");
}

export function isLabServiceId(serviceId: string) {
  return LAB_SERVICE_IDS.has(serviceId) || Boolean(CHECKOUT_KEY_BY_SERVICE_ID[serviceId]);
}
