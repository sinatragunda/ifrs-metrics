import { useEffect } from 'react';
import { Link, Redirect } from 'wouter';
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
  const tryPlanHref = starter
    ? `/sign-up?tryPlan=${encodeURIComponent(starter.id)}`
    : '/sign-up';

  useEffect(() => {
    document.title = 'Welcome · IFRS Metrics Workspace';
  }, []);

  if (!isWorkspaceMode()) return <Redirect to="/ifrs" />;
  if (user) return <Redirect to="/workspace/app" />;

  const startWithPlan = () => {
    if (!starter) return;
    rememberTryPlan(starter.id);
    seedTryPlanInCart(starter.id);
  };

  return (
    <div className="ww-page">
      <div className="ww-atmosphere" aria-hidden="true">
        <img
          className="ww-atmosphere-photo"
          src={asset('workspace-welcome-bg.jpg')}
          alt=""
          width={1920}
          height={1080}
        />
      </div>

      <header className="ww-top">
        <div className="ww-frame ww-header">
          <Link href="/ifrs" className="ww-brand" aria-label="IFRS Metrics home">
            <img src={asset('favicon.ico')} alt="" width={28} height={28} />
            <span>IFRS Metrics</span>
          </Link>
          <div className="ww-header-actions">
            <Link href="/sign-in" className="ww-link">Sign in</Link>
            <Link href="/sign-up" className="ww-btn ww-btn-primary">
              Create an account
            </Link>
          </div>
        </div>
      </header>

      <main>
        <section className="ww-hero" aria-labelledby="ww-title">
          <div className="ww-frame ww-hero-grid">
            <div className="ww-hero-copy">
              <p className="ww-eyebrow">Workspace for IFRS teams</p>
              <h1 id="ww-title" className="ww-title">
                IFRS Metrics
              </h1>
              <p className="ww-lead">
                Keep projects, files, workflows, and review in one shared place —
                from raw datasets to clear schedules.
              </p>
              <div className="ww-cta-row">
                <Link href="/sign-up" className="ww-btn ww-btn-primary ww-btn-lg">
                  Create an account
                </Link>
                <a href={pricingSectionHref} className="ww-text-link">
                  Compare plans
                </a>
              </div>

              {starter && (
                <aside className="ww-try-box" aria-label="Try plan">
                  <div className="ww-try-box-top">
                    <span className="ww-try-label">Try plan</span>
                    {starter.badge ? (
                      <span className="ww-try-badge">{starter.badge}</span>
                    ) : null}
                  </div>
                  <div className="ww-try-box-body">
                    <div>
                      <p className="ww-try-title">{starter.title}</p>
                      {starterPrice != null ? (
                        <p className="ww-try-price">
                          ${formatPricingAmount(starterPrice)}
                          <span className="ww-try-cadence"> to start</span>
                        </p>
                      ) : null}
                      <p className="ww-try-copy">
                        Full platform access — IFRS 9, 16, and 17 in one subscription.
                      </p>
                    </div>
                    <Link
                      href={tryPlanHref}
                      className="ww-btn ww-btn-primary"
                      onClick={startWithPlan}
                    >
                      Start with {starter.title}
                    </Link>
                  </div>
                </aside>
              )}
            </div>

            <div className="ww-hero-visual" aria-hidden="true">
              <div className="ww-shot ww-shot-main ww-rise">
                <div className="ww-shot-chrome">
                  <span className="ww-shot-dots" />
                  <span className="ww-shot-title">IFRS Metrics Lab · File Explorer</span>
                </div>
                <div className="ww-shot-body">
                  <aside className="ww-shot-rail">
                    <div className="ww-shot-rail-brand">Workspace</div>
                    <div className="ww-shot-rail-item is-active">Projects</div>
                    <div className="ww-shot-rail-item">Workflow</div>
                    <div className="ww-shot-rail-item">Results</div>
                    <div className="ww-shot-folder">
                      <span>Q4 IFRS 16</span>
                      <small>leases_portfolio.csv</small>
                      <small>discount_curve.csv</small>
                    </div>
                  </aside>
                  <div className="ww-shot-pane">
                    <div className="ww-shot-tabs">
                      <span className="is-active">Data</span>
                      <span>Workflow</span>
                      <span>Results</span>
                    </div>
                    <div className="ww-shot-table">
                      <div className="ww-shot-tr ww-shot-th">
                        <span>Contract</span>
                        <span>Asset</span>
                        <span>Term</span>
                        <span>Rate</span>
                      </div>
                      <div className="ww-shot-tr"><span>L-1042</span><span>Office A</span><span>60 mo</span><span>4.25%</span></div>
                      <div className="ww-shot-tr"><span>L-1088</span><span>Fleet van</span><span>36 mo</span><span>5.10%</span></div>
                      <div className="ww-shot-tr"><span>L-1114</span><span>Warehouse</span><span>84 mo</span><span>3.90%</span></div>
                      <div className="ww-shot-tr"><span>L-1170</span><span>Retail unit</span><span>48 mo</span><span>4.80%</span></div>
                      <div className="ww-shot-tr"><span>L-1198</span><span>Plant B</span><span>72 mo</span><span>4.05%</span></div>
                    </div>
                  </div>
                </div>
              </div>

              <div className="ww-shot ww-shot-workflow ww-float">
                <div className="ww-shot-chrome">
                  <span className="ww-shot-dots" />
                  <span className="ww-shot-title">Workflow · IFRS 16</span>
                </div>
                <div className="ww-shot-canvas">
                  <div className="ww-shot-lane">
                    <div className="ww-shot-block">
                      <strong>Input</strong>
                      <span>leases.csv</span>
                    </div>
                    <div className="ww-shot-block">
                      <strong>Curve</strong>
                      <span>rates.csv</span>
                    </div>
                  </div>
                  <div className="ww-shot-lane-arrow" />
                  <div className="ww-shot-block is-accent ww-shot-block-wide">
                    <strong>Transform</strong>
                    <span>Map · Schedule</span>
                  </div>
                  <div className="ww-shot-lane-arrow" />
                  <div className="ww-shot-block">
                    <strong>Output</strong>
                    <span>Report</span>
                  </div>
                </div>
                <div className="ww-shot-note">128 contracts · presentation ready</div>
              </div>

              <div className="ww-shot ww-shot-mini ww-shot-results ww-float-delay">
                <div className="ww-shot-chrome">
                  <span className="ww-shot-dots" />
                  <span className="ww-shot-title">Results</span>
                </div>
                <div className="ww-shot-mini-body">
                  <div className="ww-shot-stat">
                    <span>Liability</span>
                    <strong>$4.2M</strong>
                  </div>
                  <div className="ww-shot-stat">
                    <span>ROU asset</span>
                    <strong>$3.9M</strong>
                  </div>
                  <div className="ww-shot-bars">
                    <i style={{ height: '42%' }} />
                    <i style={{ height: '68%' }} />
                    <i style={{ height: '54%' }} />
                    <i style={{ height: '86%' }} />
                    <i style={{ height: '61%' }} />
                  </div>
                </div>
              </div>

              <div className="ww-shot ww-shot-mini ww-shot-review ww-float-slow">
                <div className="ww-shot-chrome">
                  <span className="ww-shot-dots" />
                  <span className="ww-shot-title">Review</span>
                </div>
                <div className="ww-shot-mini-body">
                  <div className="ww-shot-chip">Ready for sign-off</div>
                  <p className="ww-shot-quote">
                    Curve mapped · outliers flagged · schedule exported.
                  </p>
                  <div className="ww-shot-avatars">
                    <span>AM</span>
                    <span>JK</span>
                    <span>+2</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="ww-strip" aria-label="Product highlights">
          <div className="ww-frame ww-strip-grid">
            <article className="ww-strip-card">
              <h2>File explorer</h2>
              <p>Projects and datasets stay organized beside the work you run.</p>
            </article>
            <article className="ww-strip-card">
              <h2>Workflow canvas</h2>
              <p>Map inputs, schedule transforms, and present outputs in one path.</p>
            </article>
            <article className="ww-strip-card">
              <h2>Shared review</h2>
              <p>Keep notes and sign-off close to the numbers your team ships.</p>
            </article>
          </div>
        </section>
      </main>
    </div>
  );
}
