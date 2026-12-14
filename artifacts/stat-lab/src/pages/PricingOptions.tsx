import { useState } from "react";
import { useLocation } from "wouter";
import { useMarketplaceCart } from "@/marketplace";
import { LAB_RETURN_PATH, setCheckoutReturnPath } from "@/marketplace/storage";
import {
  formatPricingAmount,
  planPriceForCadence,
  pricingPlans,
  type BillingCadence,
  type PricingCheckoutKey,
  type PricingPlan,
} from "@/lib/pricing-plans";

function CheckIcon() {
  return (
    <svg className="pricing-check" viewBox="0 0 20 20" aria-hidden="true">
      <path d="M4.5 10.5 8 14l7.5-8" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function CrossIcon() {
  return (
    <svg className="pricing-cross" viewBox="0 0 20 20" aria-hidden="true">
      <path d="M5.5 5.5 14.5 14.5M14.5 5.5 5.5 14.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

function Arrow() {
  return (
    <svg viewBox="0 0 20 20" aria-hidden="true">
      <path d="M3.5 10h12m-5-5 5 5-5 5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function CadenceBlock({
  value,
  onChange,
  label,
}: {
  value: BillingCadence;
  onChange: (next: BillingCadence) => void;
  label: string;
}) {
  return (
    <div className="pricing-cadence" role="radiogroup" aria-label={label}>
      <button
        type="button"
        className={`pricing-cadence-option${value === "fortnight" ? " is-selected" : ""}`}
        role="radio"
        aria-checked={value === "fortnight"}
        onClick={() => onChange("fortnight")}
      >
        <span className="pricing-cadence-mark" aria-hidden="true" />
        Pay fortnightly
      </button>
      <button
        type="button"
        className={`pricing-cadence-option${value === "monthly" ? " is-selected" : ""}`}
        role="radio"
        aria-checked={value === "monthly"}
        onClick={() => onChange("monthly")}
      >
        <span className="pricing-cadence-mark" aria-hidden="true" />
        Pay monthly
      </button>
    </div>
  );
}

function emptyCheckoutSelection(): Record<PricingCheckoutKey, BillingCadence | null> {
  return { selfSupport: null, lightSupport: null, dedicatedSupport: null };
}

function defaultCadence(plan: PricingPlan): BillingCadence {
  if (plan.prices?.fortnight != null) return "fortnight";
  if (plan.prices?.monthly != null) return "monthly";
  return "monthly";
}

export function PricingOptions() {
  const [, setLocation] = useLocation();
  const { upsertLabSelection } = useMarketplaceCart();
  const [cadences, setCadences] = useState<Record<string, BillingCadence>>(() =>
    Object.fromEntries(
      pricingPlans
        .filter((plan) => plan.prices)
        .map((plan) => [plan.id, defaultCadence(plan)]),
    ),
  );

  const goCheckout = (selection: {
    selfSupport: BillingCadence | null;
    lightSupport: BillingCadence | null;
    dedicatedSupport: BillingCadence | null;
  }) => {
    upsertLabSelection(selection);
    setCheckoutReturnPath(LAB_RETURN_PATH);
    setLocation("/checkout");
  };

  const choosePlan = (plan: PricingPlan) => {
    if (!plan.checkoutKey) return;
    const cadence = cadences[plan.id] ?? defaultCadence(plan);
    const selection = emptyCheckoutSelection();
    selection[plan.checkoutKey] = cadence;
    goCheckout(selection);
  };

  return (
    <section className="pricing-section" id="pricing" aria-labelledby="pricing-title">
      <div className="frame">
        <div className="section-head">
          <div>
            <p className="section-index">Pricing</p>
            <h3 className="section-title" id="pricing-title">Choose the essential plan for your business</h3>
          </div>
        </div>

        <div className="pricing-grid">
          {pricingPlans.map((plan) => {
            const cadence = cadences[plan.id] ?? defaultCadence(plan);
            const price = planPriceForCadence(plan, cadence);
            const isCustom = price == null;

            return (
              <article
                key={plan.id}
                className={`pricing-card${plan.featured ? " is-featured" : ""}`}
              >
                <div className="pricing-card-top">
                  <h3 className="pricing-card-title">{plan.title}</h3>
                  {plan.badge ? <span className="pricing-badge">{plan.badge}</span> : null}
                </div>
                <p className="pricing-card-copy">{plan.copy}</p>
                <div className="pricing-callout">
                  <span className="pricing-callout-icon" aria-hidden="true">{plan.calloutIcon}</span>
                  <p>{plan.callout}</p>
                </div>
                {!isCustom && (
                  <CadenceBlock
                    value={cadence}
                    onChange={(next) => setCadences((old) => ({ ...old, [plan.id]: next }))}
                    label={`${plan.title} billing cycle`}
                  />
                )}
                <div className="pricing-cost">
                  <div>
                    <p className="pricing-cost-label">Cost</p>
                    <p className="pricing-cost-hint">
                      {isCustom
                        ? "Requires sales"
                        : `Per ${cadence === "fortnight" ? "fortnight" : "month"}${plan.taxExcluded ? " · tax excluded" : ""}`}
                    </p>
                  </div>
                  {isCustom ? (
                    <p className="pricing-cost-value pricing-cost-value-text">Custom</p>
                  ) : (
                    <p className="pricing-cost-value">${formatPricingAmount(price)}</p>
                  )}
                </div>
                {plan.ctaHref ? (
                  <a className="button pricing-card-cta" href={plan.ctaHref}>
                    {plan.ctaLabel} <Arrow />
                  </a>
                ) : (
                  <button
                    className="button pricing-card-cta"
                    type="button"
                    onClick={() => choosePlan(plan)}
                  >
                    {plan.ctaLabel} <Arrow />
                  </button>
                )}
                <div className="pricing-includes">
                  <p className="pricing-includes-title">{plan.includesTitle}</p>
                  <ul>
                    {plan.includes.map((item) => (
                      <li key={item}><CheckIcon /> {item}</li>
                    ))}
                    {(plan.excludes ?? []).map((item) => (
                      <li key={`exclude-${item}`} className="is-excluded"><CrossIcon /> {item}</li>
                    ))}
                  </ul>
                </div>
              </article>
            );
          })}
        </div>

        <p className="pricing-note">
          All prices are exclusive of tax. Different taxes are applied in different regions
        </p>
      </div>
    </section>
  );
}
