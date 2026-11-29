import { useState } from "react";
import { useLocation } from "wouter";
import { useMarketplaceCart } from "@/marketplace";
import { LAB_RETURN_PATH, setCheckoutReturnPath } from "@/marketplace/storage";

type BillingCadence = "fortnight" | "monthly";

const currencyFormatter = new Intl.NumberFormat("en-US", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

function formatAmount(amount: number): string {
  return currencyFormatter.format(amount);
}

function CheckIcon() {
  return (
    <svg className="pricing-check" viewBox="0 0 20 20" aria-hidden="true">
      <path d="M4.5 10.5 8 14l7.5-8" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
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

const enterpriseInquiryHref = `mailto:sales@ifrsmetrics.com?subject=${encodeURIComponent("Enterprise coverage inquiry")}&body=${encodeURIComponent(
  "Hello IFRS Metrics team,\n\nI would like to discuss Enterprise coverage.\n\nContact name:\nOrganization:\nWork email:\nStandards or reports needed (IFRS 16, IFRS 9, IFRS 17):\nWhat problem or reporting workflow do you need help with?\nApproximate number of users:\nDesired timeline:\n\nThank you.",
)}`;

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

export function PricingOptions() {
  const [, setLocation] = useLocation();
  const { upsertLabSelection } = useMarketplaceCart();
  const [subscriptionCadence, setSubscriptionCadence] = useState<BillingCadence>("fortnight");
  const [lightSupportCadence, setLightSupportCadence] = useState<BillingCadence>("monthly");
  const [dedicatedSupportCadence, setDedicatedSupportCadence] = useState<BillingCadence>("monthly");

  const subscriptionPrice = subscriptionCadence === "fortnight" ? 3.99 : 6.99;
  const lightPrice = lightSupportCadence === "fortnight" ? 80 : 120;
  const dedicatedPrice = dedicatedSupportCadence === "fortnight" ? 180 : 300;

  const goCheckout = (selection: {
    plan: BillingCadence | null;
    lightSupport: BillingCadence | null;
    dedicatedSupport: BillingCadence | null;
  }) => {
    upsertLabSelection(selection);
    setCheckoutReturnPath(LAB_RETURN_PATH);
    setLocation("/checkout");
  };

  return (
    <section className="pricing-section" id="pricing" aria-labelledby="pricing-title">
      <div className="frame">
        <div className="section-head">
          <div>
            <p className="section-index">Pricing</p>
            <h2 className="section-title" id="pricing-title">Choose the coverage you need.</h2>
          </div>
          <p className="section-description">
            Every subscription includes all three planned reports: IFRS 16, IFRS 9, and IFRS 17.
          </p>
        </div>

        <div className="pricing-grid">
          <article className="pricing-card is-featured">
            <div className="pricing-card-top">
              <h3 className="pricing-card-title">All reports</h3>
              <span className="pricing-badge">Most popular</span>
            </div>
            <p className="pricing-card-copy">
              Full access to the planned IFRS 16, IFRS 9, and IFRS 17 report workflows in one subscription.
            </p>
            <div className="pricing-callout">
              <span className="pricing-callout-icon" aria-hidden="true">◆</span>
              <p>Includes all three standards in one plan — no per-report add-ons.</p>
            </div>
            <CadenceBlock
              value={subscriptionCadence}
              onChange={setSubscriptionCadence}
              label="Subscription billing cycle"
            />
            <div className="pricing-cost">
              <div>
                <p className="pricing-cost-label">Cost</p>
                <p className="pricing-cost-hint">
                  Per {subscriptionCadence === "fortnight" ? "fortnight" : "month"}
                </p>
              </div>
              <p className="pricing-cost-value">${formatAmount(subscriptionPrice)}</p>
            </div>
            <button
              className="button pricing-card-cta"
              type="button"
              onClick={() =>
                goCheckout({ plan: subscriptionCadence, lightSupport: null, dedicatedSupport: null })
              }
            >
              Choose plan <Arrow />
            </button>
            <div className="pricing-includes">
              <p className="pricing-includes-title">What&apos;s included</p>
              <ul>
                <li><CheckIcon /> IFRS 16 · Leases</li>
                <li><CheckIcon /> IFRS 9 · Financial instruments</li>
                <li><CheckIcon /> IFRS 17 · Insurance contracts</li>
                <li><CheckIcon /> Workspace Lab access</li>
              </ul>
            </div>
          </article>

          <article className="pricing-card">
            <div className="pricing-card-top">
              <h3 className="pricing-card-title">Light support</h3>
            </div>
            <p className="pricing-card-copy">
              Task-based help when you need a hand with a specific report or review question.
            </p>
            <div className="pricing-callout">
              <span className="pricing-callout-icon" aria-hidden="true">◇</span>
              <p>Best for occasional guidance on scoped requests — tax excluded.</p>
            </div>
            <CadenceBlock
              value={lightSupportCadence}
              onChange={setLightSupportCadence}
              label="Light support billing cycle"
            />
            <div className="pricing-cost">
              <div>
                <p className="pricing-cost-label">Cost</p>
                <p className="pricing-cost-hint">
                  Per {lightSupportCadence === "fortnight" ? "fortnight" : "month"} · tax excluded
                </p>
              </div>
              <p className="pricing-cost-value">${formatAmount(lightPrice)}</p>
            </div>
            <button
              className="button pricing-card-cta"
              type="button"
              onClick={() =>
                goCheckout({ plan: null, lightSupport: lightSupportCadence, dedicatedSupport: null })
              }
            >
              Choose plan <Arrow />
            </button>
            <div className="pricing-includes">
              <p className="pricing-includes-title">What&apos;s included</p>
              <ul>
                <li><CheckIcon /> Help with specific requested tasks</li>
                <li><CheckIcon /> Async guidance on report questions</li>
                <li><CheckIcon /> Response within business hours</li>
              </ul>
            </div>
          </article>

          <article className="pricing-card">
            <div className="pricing-card-top">
              <h3 className="pricing-card-title">Dedicated support</h3>
            </div>
            <p className="pricing-card-copy">
              Ongoing technical assistance for teams that need a steady partner through reporting cycles.
            </p>
            <div className="pricing-callout">
              <span className="pricing-callout-icon" aria-hidden="true">▣</span>
              <p>Dedicated technical assistance for deeper workflows — tax excluded.</p>
            </div>
            <CadenceBlock
              value={dedicatedSupportCadence}
              onChange={setDedicatedSupportCadence}
              label="Dedicated support billing cycle"
            />
            <div className="pricing-cost">
              <div>
                <p className="pricing-cost-label">Cost</p>
                <p className="pricing-cost-hint">
                  Per {dedicatedSupportCadence === "fortnight" ? "fortnight" : "month"} · tax excluded
                </p>
              </div>
              <p className="pricing-cost-value">${formatAmount(dedicatedPrice)}</p>
            </div>
            <button
              className="button pricing-card-cta"
              type="button"
              onClick={() =>
                goCheckout({ plan: null, lightSupport: null, dedicatedSupport: dedicatedSupportCadence })
              }
            >
              Choose plan <Arrow />
            </button>
            <div className="pricing-includes">
              <p className="pricing-includes-title">Everything in Light, and:</p>
              <ul>
                <li><CheckIcon /> Dedicated technical assistance</li>
                <li><CheckIcon /> Priority response</li>
                <li><CheckIcon /> Support through reporting cycles</li>
              </ul>
            </div>
          </article>

          <article className="pricing-card">
            <div className="pricing-card-top">
              <h3 className="pricing-card-title">Enterprise</h3>
            </div>
            <p className="pricing-card-copy">
              Tailored reporting coverage, onboarding, and support for larger organizations.
            </p>
            <div className="pricing-callout">
              <span className="pricing-callout-icon" aria-hidden="true">⌂</span>
              <p>Custom coverage for multi-team reporting, onboarding, and support needs.</p>
            </div>
            <div className="pricing-cost">
              <div>
                <p className="pricing-cost-label">Cost</p>
                <p className="pricing-cost-hint">Requires sales</p>
              </div>
              <p className="pricing-cost-value pricing-cost-value-text">Custom</p>
            </div>
            <a className="button pricing-card-cta" href={enterpriseInquiryHref}>
              Contact sales <Arrow />
            </a>
            <div className="pricing-includes">
              <p className="pricing-includes-title">Everything in Dedicated, and:</p>
              <ul>
                <li><CheckIcon /> Tailored reporting scope</li>
                <li><CheckIcon /> Guided onboarding</li>
                <li><CheckIcon /> Named support contact</li>
                <li><CheckIcon /> Custom commercial terms</li>
              </ul>
            </div>
          </article>
        </div>

        <p className="pricing-note">
          Support prices exclude tax. Choosing a plan adds it to the shared cart with Loans & Deposits and opens checkout review — it does not start a subscription or take payment.
        </p>
      </div>
    </section>
  );
}
