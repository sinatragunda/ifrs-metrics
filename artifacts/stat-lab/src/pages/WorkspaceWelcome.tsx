import { useEffect } from 'react';
import { Link, Redirect } from 'wouter';
import { ArrowRight } from 'lucide-react';
import { useSessionUser } from '@/auth/session';
import { basePath } from '@/auth/clerk-config';
import {
  formatPricingAmount,
  getPlanStartingPrice,
  pricingPlans,
} from '@/lib/pricing-plans';
import { rememberTryPlan, seedTryPlanInCart } from '@/lib/try-plan';
import { isWorkspaceMode } from '@/lib/workspace-mode';
import '@/assets/styles/workspace-welcome/WorkspaceWelcome.css';

const asset = (name: string) => `${import.meta.env.BASE_URL}${name}`;
const pricingSectionHref = `${basePath}/ifrs#pricing`;

export function WorkspaceWelcomePage() {
  const user = useSessionUser();
  const starter = pricingPlans[0];
  const starterPrice = starter ? getPlanStartingPrice(starter) : null;

  useEffect(() => {
    document.title = 'Welcome · IFRS Metrics Workspace';
  }, []);

  if (!isWorkspaceMode()) return <Redirect to="/ifrs" />;
  // Signed-in users can open the app deliberately; don't auto-bounce off welcome.
  if (user) return <Redirect to="/workspace/app" />;

  return (
    <div className="ww-page">
      <header className="ww-top">
        <div className="ww-frame ww-header">
          <Link href="/ifrs" className="ww-brand" aria-label="IFRS Metrics home">
            <img src={asset('favicon.ico')} alt="" width={28} height={28} />
            <span>IFRS <em>Metrics</em></span>
          </Link>
          <div className="ww-header-actions">
            <Link href="/sign-in" className="ww-link">Sign in</Link>
            <Link href="/sign-up" className="ww-btn ww-btn-primary">
              Get started <ArrowRight size={13} />
            </Link>
          </div>
        </div>
      </header>

      <section className="ww-hero-bleed" aria-labelledby="ww-title">
        <div className="ww-hero-media" aria-hidden="true">
          <img
            className="ww-hero-photo"
            src={asset('workspace-welcome-hero.jpg')}
            alt=""
            width={1600}
            height={900}
          />
          <div className="ww-hero-shade" />
          <p className="ww-hero-caption">
            <span>Insurance</span>
            <span className="ww-hero-caption-sep">·</span>
            <span>Financial services</span>
          </p>
        </div>

        <div className="ww-frame ww-hero-stage">
          <div className="ww-hero-copy">
            <p className="ww-kicker ww-rise">Workspace for IFRS teams</p>
            <h1 id="ww-title" className="ww-rise ww-rise-2">
              IFRS <em>Metrics</em>
            </h1>
            <p className="ww-lead ww-rise ww-rise-3">
              Your team’s shared home for projects, files, and review — start free in minutes.
            </p>
            <div className="ww-cta-row ww-rise ww-rise-4">
              <Link href="/sign-up" className="ww-btn ww-btn-primary ww-btn-lg">
                Get started <ArrowRight size={15} />
              </Link>
              <Link href="/sign-in" className="ww-btn ww-btn-ghost">
                Sign in
              </Link>
            </div>
          </div>

          {starter && starterPrice != null && (
            <aside className="ww-offer ww-rise ww-rise-3" aria-label={`${starter.title} starting price`}>
              <p className="ww-offer-eyebrow">Begin with {starter.title}</p>
              <p className="ww-offer-price">
                <span className="ww-offer-from">Starting at</span>
                <span className="ww-offer-amount">${formatPricingAmount(starterPrice)}</span>
              </p>
              <p className="ww-offer-copy">{starter.callout}</p>
              <ul className="ww-offer-list">
                {starter.includes.slice(0, 3).map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
              <Link
                href={`/sign-up?tryPlan=${encodeURIComponent(starter.id)}`}
                className="ww-offer-cta"
                onClick={() => {
                  rememberTryPlan(starter.id);
                  seedTryPlanInCart(starter.id);
                }}
              >
                Try this plan <ArrowRight size={14} />
              </Link>
              <a href={pricingSectionHref} className="ww-offer-more">
                Compare all plans
              </a>
            </aside>
          )}
        </div>
      </section>
    </div>
  );
}
