import { useEffect } from 'react';
import { Link, Redirect } from 'wouter';
import { ArrowRight, FolderOpen, Layers3, ShieldCheck, Sparkles, Users } from 'lucide-react';
import { useSessionUser } from '@/auth/session';
import { basePath } from '@/auth/clerk-config';
import { isWorkspaceMode } from '@/lib/workspace-mode';
import '@/assets/styles/workspace-welcome/WorkspaceWelcome.css';

const favicon = `${import.meta.env.BASE_URL}favicon.ico`;

export function WorkspaceWelcomePage() {
  const user = useSessionUser();

  useEffect(() => {
    document.title = 'Welcome · IFRS Metrics Workspace';
  }, []);

  // Welcome page is only part of the X-Workspace-Mode=true experience.
  if (!isWorkspaceMode()) return <Redirect to="/workspace" />;
  if (user) return <Redirect to="/workspace" />;

  return (
    <div className="ww-page">
      <div className="ww-status">Your team workspace for IFRS projects, data, and shared review</div>

      <header className="ww-frame ww-header">
        <Link href="/ifrs" className="ww-brand">
          <img src={favicon} alt="" width={28} height={28} />
          IFRS <em>Metrics</em>
        </Link>
        <div className="ww-header-actions">
          <Link href="/sign-in" className="ww-link">Sign in</Link>
          <Link href="/sign-up" className="ww-btn ww-btn-primary">
            Get started <ArrowRight size={13} />
          </Link>
        </div>
      </header>

      <main className="ww-frame">
        <section className="ww-hero">
          <div>
            <p className="ww-eyebrow">IFRS Metrics Workspace</p>
            <h1>
              One place for your team to <span>work together</span>
            </h1>
            <p className="ww-lead">
              Create a workspace, invite collaborators, import project files, and keep IFRS analysis
              next to the data that produced it — built for finance teams that need clarity, not clutter.
            </p>
            <div className="ww-cta-row">
              <Link href="/sign-up" className="ww-btn ww-btn-primary">
                Get started <ArrowRight size={13} />
              </Link>
              <Link href="/sign-in" className="ww-btn ww-btn-secondary">
                Sign in to your workspace
              </Link>
            </div>
            <div className="ww-trust">
              <span><strong>Free to start</strong> · create an account in minutes</span>
              <span>Already invited? <Link href="/sign-in" className="ww-link" style={{ padding: 0 }}>Sign in</Link></span>
            </div>
          </div>

          <aside className="ww-panel" aria-label="Workspace preview">
            <div className="ww-panel-card">
              <p className="ww-panel-kicker">What you get</p>
              <h2 className="ww-panel-title">A workspace that stays with your team</h2>
              <ul className="ww-panel-list">
                <li>
                  <span className="icon"><Layers3 size={15} /></span>
                  <div>
                    <strong>Shared workspaces</strong>
                    <span>Keep projects, files, and review in one secure browser workspace.</span>
                  </div>
                </li>
                <li>
                  <span className="icon"><FolderOpen size={15} /></span>
                  <div>
                    <strong>Project files ready for analysis</strong>
                    <span>Import CSV, TSV, or Excel and map fields to your IFRS templates.</span>
                  </div>
                </li>
                <li>
                  <span className="icon"><Users size={15} /></span>
                  <div>
                    <strong>Invite collaborators</strong>
                    <span>Bring editors and viewers into the same projects without emailing files around.</span>
                  </div>
                </li>
                <li>
                  <span className="icon"><ShieldCheck size={15} /></span>
                  <div>
                    <strong>Access you control</strong>
                    <span>Role-aware permissions so the right people can upload, update, or only view.</span>
                  </div>
                </li>
              </ul>
            </div>
          </aside>
        </section>

        <section className="ww-features">
          <div className="ww-features-head">
            <p className="ww-eyebrow">Why teams choose it</p>
            <h2>Welcome your team. Start in one click.</h2>
            <p>
              Inspired by modern collaboration hubs — with an IFRS-first workflow for projects,
              evidence, and shared ownership.
            </p>
          </div>
          <div className="ww-grid">
            <article className="ww-feature">
              <div className="badge"><Sparkles size={11} /> Collaborate</div>
              <h3>Onboard in minutes</h3>
              <p>Create an account, open your workspace, and invite the people who need access today.</p>
            </article>
            <article className="ww-feature">
              <div className="badge"><FolderOpen size={11} /> Organize</div>
              <h3>Projects stay tidy</h3>
              <p>Group files by IFRS standard and keep imports, mappings, and results next to each other.</p>
            </article>
            <article className="ww-feature">
              <div className="badge"><ShieldCheck size={11} /> Trust</div>
              <h3>Built for careful work</h3>
              <p>Clear access scopes and a browser session that keeps your data visible to you and your team.</p>
            </article>
          </div>
        </section>

        <footer className="ww-footer">
          <span>IFRS Metrics Workspace · {basePath || '/'}</span>
          <span>
            <Link href="/sign-up" className="ww-link" style={{ padding: 0 }}>Get started</Link>
            {' · '}
            <Link href="/sign-in" className="ww-link" style={{ padding: 0 }}>Sign in</Link>
          </span>
        </footer>
      </main>
    </div>
  );
}
