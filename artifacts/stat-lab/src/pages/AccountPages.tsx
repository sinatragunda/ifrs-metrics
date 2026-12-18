import { useEffect, useState } from 'react';
import { Show, useClerk, useUser } from '@clerk/react';
import { AlertTriangle, ArrowDownToLine, X } from 'lucide-react';
import { Link, Redirect } from 'wouter';
import { signOutAndClearTokens } from '@/auth/sign-out';
import {
  fetchAccount,
  type AccountPayload,
} from '@/lib/account';
import {
  fetchBillingHistory,
  formatBillingDate,
  formatBillingDateTime,
  formatBillingMoney,
  formatPlanName,
  type BillingHistoryRow,
} from '@/lib/billing';
import { latestProjectActivity } from '@/pages/WorkspaceHome';
import { type Project, type ProjectStore } from '@/lib/workspace-types';

function useBillingHistory() {
  const [rows, setRows] = useState<BillingHistoryRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError('');
    void fetchBillingHistory()
      .then((next) => {
        if (cancelled) return;
        setRows(next);
      })
      .catch((err) => {
        if (cancelled) return;
        setRows([]);
        setError(err instanceof Error ? err.message.replace(/^HTTP\s+/, '') : 'Could not load billing history.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return { rows, loading, error };
}

function BillingHistoryTable({
  rows,
  loading,
  error,
  compact = false,
}: {
  rows: BillingHistoryRow[];
  loading: boolean;
  error: string;
  compact?: boolean;
}) {
  return (
    <div className="overflow-x-auto">
      <table className={`w-full border-collapse text-[11px] tabular-nums ${compact ? 'min-w-[520px]' : 'min-w-[640px]'}`}>
        <thead>
          <tr>
            {['Invoice', 'Paid', 'Plan', 'Total amount', 'Currency', 'Status'].map((label, index) => (
              <th
                key={label}
                className={`whitespace-nowrap px-1.5 pb-2 pt-1 text-[8px] font-bold uppercase tracking-[.045em] text-[#718392] ${
                  index === 3 ? 'text-right' : 'text-left'
                }`}
              >
                {label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {loading && (
            <tr className="bg-[#f6f9f9]">
              <td colSpan={6} className="px-1.5 py-2.5 text-[#64748b]">Loading billing history…</td>
            </tr>
          )}
          {!loading && error && (
            <tr className="bg-[#fff3f1]">
              <td colSpan={6} className="px-1.5 py-2.5 text-[#922f27]">{error}</td>
            </tr>
          )}
          {!loading && !error && !rows.length && (
            <tr className="bg-[#f6f9f9]">
              <td colSpan={6} className="px-1.5 py-2.5 text-[#64748b]">No billing history yet.</td>
            </tr>
          )}
          {!loading && !error && rows.map((row, index) => {
            const border = index === rows.length - 1 ? '' : 'border-b border-[#e7edef]';
            return (
              <tr key={row.invoiceNumber} className={index === rows.length - 1 ? 'bg-[#f6f9f9]' : undefined}>
                <td className={`whitespace-nowrap px-1.5 py-2.5 text-left font-bold text-[#0f6556] ${border}`}>
                  <Link
                    href={`/account/billing/${encodeURIComponent(row.invoiceNumber)}`}
                    className="hover:underline"
                  >
                    {row.invoiceNumber}
                  </Link>
                </td>
                <td className={`whitespace-nowrap px-1.5 py-2.5 text-left ${border}`}>
                  {formatBillingDate(row.paidAt)}
                </td>
                <td className={`whitespace-nowrap px-1.5 py-2.5 text-left ${border}`}>
                  {formatPlanName(row.planName)}
                </td>
                <td className={`whitespace-nowrap px-1.5 py-2.5 text-right ${border}`}>
                  {formatBillingMoney(row.totalAmount, row.currency)}
                </td>
                <td className={`whitespace-nowrap px-1.5 py-2.5 text-left ${border}`}>
                  {row.currency}
                </td>
                <td className={`whitespace-nowrap px-1.5 py-2.5 text-left ${border}`}>
                  {row.status}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export function AccountProjectsPage() {
  const { user, isLoaded } = useUser();
  const { signOut } = useClerk();
  const [projects, setProjects] = useState<Project[]>([]);
  const [projectsExpanded, setProjectsExpanded] = useState(false);
  const [billingHistoryOpen, setBillingHistoryOpen] = useState(false);
  const [account, setAccount] = useState<AccountPayload | null>(null);
  const [accountLoading, setAccountLoading] = useState(true);
  const [accountError, setAccountError] = useState('');
  const { rows: billingRows, loading: billingLoading, error: billingError } = useBillingHistory();

  useEffect(() => {
    if (!user) return;
    try {
      const parsed = JSON.parse(localStorage.getItem('statlab-projects-v1') || '{}') as Partial<ProjectStore>;
      setProjects(Array.isArray(parsed.projects) ? parsed.projects.filter((project) => project.ownerId === user.id) : []);
    } catch { setProjects([]); }
  }, [user?.id]);

  useEffect(() => {
    let cancelled = false;
    setAccountLoading(true);
    setAccountError('');
    void fetchAccount()
      .then((payload) => {
        if (cancelled) return;
        setAccount(payload);
      })
      .catch((err) => {
        if (cancelled) return;
        setAccount(null);
        setAccountError(err instanceof Error ? err.message.replace(/^HTTP\s+/, '') : 'Could not load account.');
      })
      .finally(() => {
        if (!cancelled) setAccountLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!billingHistoryOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setBillingHistoryOpen(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [billingHistoryOpen]);

  if (!isLoaded) return <main className="grid min-h-screen place-items-center text-sm text-[#64748b]">Loading your account…</main>;

  const clerkName = user?.fullName || user?.primaryEmailAddress?.emailAddress || 'Your account';
  const clerkEmail = user?.primaryEmailAddress?.emailAddress || 'No email on this account';
  const owner = account?.userDetails.displayName
    || account?.userDetails.username
    || clerkName;
  const accountEmail = account?.userDetails.email || clerkEmail;
  const subscription = account?.subscription;
  const hasActiveSubscription = subscription?.hasActiveSubscription === true;
  const isDemoMode = !accountLoading && !accountError && subscription != null && !hasActiveSubscription;
  const planLabel = accountLoading
    ? 'Loading…'
    : hasActiveSubscription
      ? formatPlanName(subscription?.planName || 'Active plan')
      : (subscription?.planName && subscription.planName !== 'No active subscription'
        ? `${formatPlanName(subscription.planName)} · Demo`
        : 'Demo mode');
  const sortedProjects = projects.slice().sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const visibleProjects = projectsExpanded ? sortedProjects : sortedProjects.slice(0, 2);
  const hasMoreProjects = sortedProjects.length > 2;
  const totalFiles = sortedProjects.reduce((sum, project) => sum + project.files.length, 0);
  const previewRows = billingRows.slice(0, 3);

  return <main className="min-h-screen bg-[#eef4f6] px-4 py-7 text-[#142a3d] sm:px-8">
    <div className="mx-auto max-w-6xl">
      <nav aria-label="Breadcrumb" className="mb-4 flex items-center gap-2 text-[11px] text-[#737a77]">
        <Link href="/workspace" className="font-medium hover:text-[#147b69] hover:underline">Workspace</Link>
        <span>/</span><span className="font-semibold text-[#34434a]">Account</span>
      </nav>

      <div className="relative mr-3">
        <div className="absolute right-[-13px] top-[-13px] h-[80%] w-[88%] rounded-lg bg-[#d6e3e8]" aria-hidden="true" />
        <article className="relative rounded-[7px] border border-[#d2dfe3] bg-white p-[21px_21px_15px] shadow-[0_18px_40px_rgba(19,43,60,.07)]" aria-label="Account Details">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#d2dfe3] pb-4">
            <div>
              <span className="mb-1 block text-[9px] font-bold uppercase tracking-[.12em] text-[#147b69]">Account · IFRS Lab</span>
              <h1 className="m-0 text-[17px] font-bold leading-tight tracking-[-.03em]">Account schedule</h1>
            </div>
            <div className="flex items-center gap-1.5">
              {isDemoMode ? (
                <span className="inline-flex items-center gap-1 rounded-[3px] border border-[#e4b8b2] bg-[#fff3f1] px-1.5 py-1 text-[9px] font-bold uppercase tracking-[.06em] text-[#922f27]">
                  <AlertTriangle size={11} aria-hidden="true" />
                  Demo mode
                </span>
              ) : (
                <span className="rounded-[3px] border border-[#d2dfe3] px-1.5 py-1 text-[9px] font-bold uppercase tracking-[.06em] text-[#64748b]">
                  {hasActiveSubscription ? 'Subscribed' : 'Local session'}
                </span>
              )}
              <Link href="/workspace/app" className="btn-primary !px-2 !py-1 !text-[10px]">Workspace</Link>
              <button type="button" onClick={() => void signOutAndClearTokens(signOut)} className="btn-secondary !px-2 !py-1 !text-[10px]">Sign out</button>
            </div>
          </div>

          {isDemoMode && (
            <div
              className="mt-3.5 flex items-start gap-2.5 rounded-[5px] border border-[#e4b8b2] bg-[#fff3f1] px-3 py-2.5 text-[11px] text-[#922f27]"
              role="status"
            >
              <AlertTriangle size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
              <div>
                <strong className="font-bold">Demo mode</strong>
                <p className="mt-0.5 leading-relaxed">
                  You don’t have an active subscription. Workspace access is limited until you choose a plan.
                </p>
                <Link href="/ifrs#pricing" className="mt-1.5 inline-flex font-semibold text-[#7a241f] underline hover:no-underline">
                  Compare plans
                </Link>
              </div>
            </div>
          )}

          {accountError ? (
            <div className="mt-3.5 rounded-[5px] border border-[#e4b8b2] bg-[#fff3f1] px-3 py-2.5 text-[11px] text-[#922f27]" role="alert">
              {accountError}
            </div>
          ) : null}

          <div className="mt-3.5 mb-3.5 rounded-[5px] border border-[#d2dfe3] bg-[#f4f8f8] p-3.5" aria-label="Account assumptions">
            <div className="mb-2.5 flex flex-wrap items-baseline justify-between gap-2">
              <strong className="text-[11px]">Account assumptions</strong>
              <span className="text-[9px] text-[#64748b]">
                {accountLoading ? 'Loading account…' : 'Profile · subscription'}
              </span>
            </div>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              <div className="min-w-0">
                <div className="mb-1 text-[9px] font-bold text-[#64748b]">Name</div>
                <div className="truncate rounded border border-[#b9cbd1] bg-white px-2 py-2 text-[12px]">{owner}</div>
              </div>
              <div className="min-w-0">
                <div className="mb-1 text-[9px] font-bold text-[#64748b]">Email</div>
                <div className="truncate rounded border border-[#b9cbd1] bg-white px-2 py-2 text-[12px]">{accountEmail}</div>
              </div>
              <div className="min-w-0">
                <div className="mb-1 text-[9px] font-bold text-[#64748b]">Plan</div>
                <div className={`flex items-center gap-1.5 truncate rounded border px-2 py-2 text-[12px] ${
                  isDemoMode
                    ? 'border-[#e4b8b2] bg-[#fff8f6] text-[#922f27]'
                    : 'border-[#b9cbd1] bg-white'
                }`}>
                  {isDemoMode ? <AlertTriangle size={13} className="shrink-0" aria-hidden="true" /> : null}
                  <span className="truncate">{planLabel}</span>
                </div>
              </div>
            </div>
            {hasActiveSubscription && subscription ? (
              <div className="mt-2.5 grid gap-1.5 border-t border-[#d2dfe3] pt-2.5 text-[10px] text-[#64748b] sm:grid-cols-2 lg:grid-cols-3">
                <div>Status · <strong className="text-[#142a3d]">{subscription.status || 'ACTIVE'}</strong></div>
                <div>Type · <strong className="text-[#142a3d]">{subscription.planType || '—'}</strong></div>
                <div>Entitlement · <strong className="text-[#142a3d]">{subscription.entitlement || '—'}</strong></div>
                <div>Period start · <strong className="text-[#142a3d]">{formatBillingDateTime(subscription.periodStart)}</strong></div>
                <div>Period end · <strong className="text-[#142a3d]">{formatBillingDateTime(subscription.periodEnd)}</strong></div>
                <div>Grace until · <strong className="text-[#142a3d]">{formatBillingDateTime(subscription.graceUntil)}</strong></div>
              </div>
            ) : null}
            <div className="mt-2.5 flex items-center justify-between gap-2.5 border-t border-[#d2dfe3] pt-2.5 text-[10px] text-[#64748b]">
              <span>Active projects (opening balance)</span>
              <strong className="text-[12px] tabular-nums text-[#142a3d]">{sortedProjects.length}</strong>
            </div>
          </div>

          <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2 border-b border-[#d2dfe3] pb-3.5 text-[11px] text-[#64748b]">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-[3px] bg-[#e7f3ef] px-1.5 py-1 text-[10px] font-bold text-[#0f6556]">{totalFiles} files</span>
              <span>Project movement schedule · dates in local time</span>
            </div>
            {hasMoreProjects && (
              <button
                type="button"
                onClick={() => setProjectsExpanded((open) => !open)}
                className="btn-secondary !px-1.5 !py-0.5 !text-[10px]"
                aria-expanded={projectsExpanded}
              >
                {projectsExpanded ? 'Show less' : `Expand · ${sortedProjects.length - 2} more`}
              </button>
            )}
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[520px] border-collapse text-[11px] tabular-nums">
              <thead>
                <tr>
                  {['Line', 'Project', 'Standard', 'Files', 'Opened', 'Updated'].map((label, index) => (
                    <th key={label} className={`whitespace-nowrap px-1.5 pb-2 pt-2.5 text-[8px] font-bold uppercase tracking-[.045em] text-[#718392] ${index === 0 ? 'text-left' : 'text-right'}`}>{label}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {sortedProjects.length === 0 && (
                  <tr className="bg-[#f6f9f9]">
                    <td className="whitespace-nowrap px-1.5 py-2.5 text-left font-bold text-[#0f6556]">—</td>
                    <td colSpan={5} className="whitespace-nowrap px-1.5 py-2.5 text-right text-[#64748b]">
                      No projects yet. <Link href="/workspace/app" className="font-semibold text-[#147b69] hover:underline">Open workspace</Link>
                    </td>
                  </tr>
                )}
                {visibleProjects.map((project, index) => (
                  <tr key={project.id} className={index === visibleProjects.length - 1 ? 'bg-[#f6f9f9]' : undefined}>
                    <td className="whitespace-nowrap border-b border-[#e7edef] px-1.5 py-2.5 text-left font-bold text-[#0f6556]">{index + 1}</td>
                    <td className="whitespace-nowrap border-b border-[#e7edef] px-1.5 py-2.5 text-right">
                      <Link href="/workspace/app" className="font-semibold text-[#142a3d] hover:text-[#147b69] hover:underline">{project.name}</Link>
                    </td>
                    <td className="whitespace-nowrap border-b border-[#e7edef] px-1.5 py-2.5 text-right">{project.ifrsStandard?.value}</td>
                    <td className="whitespace-nowrap border-b border-[#e7edef] px-1.5 py-2.5 text-right">{project.files.length}</td>
                    <td className="whitespace-nowrap border-b border-[#e7edef] px-1.5 py-2.5 text-right">{new Date(project.createdAt).toLocaleDateString()}</td>
                    <td className={`whitespace-nowrap px-1.5 py-2.5 text-right ${index === visibleProjects.length - 1 ? '' : 'border-b border-[#e7edef]'}`}>{new Date(latestProjectActivity(project)).toLocaleDateString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="mt-3.5 overflow-x-auto border-t border-[#d2dfe3] pt-3.5">
            <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
              <strong className="text-[11px]">Billing history</strong>
              <div className="flex gap-1">
                <button type="button" onClick={() => setBillingHistoryOpen(true)} className="btn-secondary !px-1.5 !py-0.5 !text-[10px]">Expand</button>
                <Link href="/account/billing" className="btn-ghost !px-1.5 !py-0.5 !text-[10px]">Report</Link>
              </div>
            </div>
            <BillingHistoryTable
              rows={previewRows}
              loading={billingLoading}
              error={billingError}
              compact
            />
          </div>

          <p className="mt-3 border-t border-[#d2dfe3] pt-3 text-[10px] text-[#64748b]">
            <strong className="font-semibold text-[#142a3d]">Account schedule view.</strong> Projects are stored in this browser. Open an invoice id to view the receipt and print a PDF.
          </p>
        </article>
      </div>
    </div>

    {billingHistoryOpen && (
      <div
        className="fixed inset-0 z-50 grid place-items-center bg-[#152733]/55 p-4"
        role="dialog"
        aria-modal="true"
        aria-labelledby="billing-history-title"
        onClick={(event) => { if (event.target === event.currentTarget) setBillingHistoryOpen(false); }}
      >
        <section className="w-full max-w-3xl overflow-hidden rounded-[7px] border border-[#d2dfe3] bg-white p-4 shadow-xl">
          <div className="mb-3 flex items-start justify-between gap-3">
            <div>
              <span className="mb-1 block text-[9px] font-bold uppercase tracking-[.12em] text-[#147b69]">Billing</span>
              <h2 id="billing-history-title" className="m-0 text-[15px] font-bold">Billing history</h2>
            </div>
            <button type="button" onClick={() => setBillingHistoryOpen(false)} aria-label="Close billing history" className="rounded p-1 text-[#63716d] hover:bg-[#f4f8f8]"><X size={14}/></button>
          </div>
          <BillingHistoryTable rows={billingRows} loading={billingLoading} error={billingError} />
          <div className="mt-3 flex justify-end gap-1.5 border-t border-[#d2dfe3] pt-3">
            <Link href="/account/billing" className="btn-ghost !px-2 !py-1 !text-[10px]">Full report</Link>
            <button type="button" onClick={() => setBillingHistoryOpen(false)} className="btn-primary !px-2 !py-1 !text-[10px]">Close</button>
          </div>
        </section>
      </div>
    )}
  </main>;
}

export function AccountRoute() {
  return <><Show when="signed-in"><AccountProjectsPage/></Show><Show when="signed-out"><Redirect to="/"/></Show></>;
}

export function AccountBillingPage() {
  const { user, isLoaded } = useUser();
  const { rows, loading, error } = useBillingHistory();

  useEffect(() => {
    document.title = 'Billing · IFRS Metrics';
  }, []);

  if (!isLoaded) return <main className="grid min-h-screen place-items-center text-sm text-[#64748b]">Loading billing…</main>;

  const downloadCsv = () => {
    const fields = ['Invoice number', 'Paid at', 'Plan name', 'Total amount', 'Currency', 'Status'];
    const escape = (value: unknown) => {
      const text = String(value);
      return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
    };
    const body = rows.map((row) => [
      row.invoiceNumber,
      row.paidAt,
      row.planName,
      row.totalAmount.toFixed(2),
      row.currency,
      row.status,
    ]);
    const csv = `\uFEFF${[fields, ...body].map((row) => row.map(escape).join(',')).join('\r\n')}`;
    const fileUrl = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = fileUrl;
    link.download = 'ifrs-lab-billing-history.csv';
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(fileUrl), 1000);
  };

  const owner = user?.fullName || user?.primaryEmailAddress?.emailAddress || 'Your account';
  const totalCharge = rows.reduce((sum, row) => sum + row.totalAmount, 0);

  return <main className="min-h-screen bg-[#eef4f6] px-5 py-8 text-[#142a3d] sm:px-10">
    <div className="mx-auto max-w-6xl">
      <header className="border-b border-[#d2dfe3] pb-5">
        <nav aria-label="Breadcrumb" className="mb-3 flex items-center gap-2 text-xs text-[#737a77]">
          <Link href="/ifrs" className="font-medium hover:text-[#147b69] hover:underline">Home</Link><span>/</span>
          <Link href="/account" className="font-medium hover:text-[#147b69] hover:underline">Account</Link><span>/</span>
          <span className="font-semibold text-[#34434a]">Billing</span>
        </nav>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-[.16em] text-[#147b69]">IFRS Lab account · {owner}</p>
            <h1 className="mt-2 text-3xl font-bold">Billing statement</h1>
            <p className="mt-1 text-sm text-[#64748b]">Loaded from your billing history. Open an invoice for the receipt.</p>
          </div>
          <div className="flex flex-wrap gap-2 print:hidden">
            <button type="button" onClick={downloadCsv} disabled={!rows.length} className="btn-primary disabled:opacity-50">
              <ArrowDownToLine size={15}/> Download CSV
            </button>
            <button type="button" onClick={() => window.print()} className="btn-secondary">Print / Save PDF</button>
          </div>
        </div>
      </header>

      {error ? (
        <div className="mt-6 rounded-lg border border-[#e4b8b2] bg-[#fff3f1] p-4 text-sm text-[#922f27]" role="alert">
          {error}
        </div>
      ) : null}

      <section className="mt-5 overflow-hidden rounded-xl border border-[#cbd8cf] bg-white shadow-sm" aria-label="Billing history report">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#cbd8cf] bg-[#edf3ee] px-4 py-3 text-xs">
          <div>
            <p className="font-bold text-[#34434a]">Workbook · Billing history</p>
            <p className="mt-1 text-[#64716a]">
              {loading ? 'Loading…' : `${rows.length} invoice${rows.length === 1 ? '' : 's'}`}
            </p>
          </div>
          <span className="rounded border border-[#c8d6cb] bg-white px-2 py-1 font-semibold text-[#39765d]">
            {formatBillingMoney(totalCharge)} charged
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] border-collapse text-left text-xs tabular-nums">
            <thead>
              <tr className="bg-[#f1f4f1] text-[10px] uppercase tracking-wide text-[#68756d]">
                <th className="w-10 border border-[#d9e1db] px-2 py-2 text-center">#</th>
                {['Invoice number', 'Paid at', 'Plan name', 'Total amount', 'Currency', 'Status'].map((label) => (
                  <th key={label} className="border border-[#d9e1db] px-3 py-2 font-bold">{label}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading && (
                <tr>
                  <td colSpan={7} className="border border-[#e0e6e1] px-3 py-6 text-center text-[#64748b]">Loading billing history…</td>
                </tr>
              )}
              {!loading && !rows.length && !error && (
                <tr>
                  <td colSpan={7} className="border border-[#e0e6e1] px-3 py-6 text-center text-[#64748b]">No billing history yet.</td>
                </tr>
              )}
              {!loading && rows.map((row, index) => (
                <tr key={row.invoiceNumber} className="odd:bg-white even:bg-[#f8faf8] hover:bg-[#edf5ef]">
                  <td className="border border-[#e0e6e1] bg-[#f1f4f1] px-2 py-3 text-center text-[#78847c]">{index + 1}</td>
                  <td className="border border-[#e0e6e1] px-3 py-3 font-medium">
                    <Link
                      href={`/account/billing/${encodeURIComponent(row.invoiceNumber)}`}
                      className="text-[#147b69] hover:underline"
                    >
                      {row.invoiceNumber}
                    </Link>
                  </td>
                  <td className="border border-[#e0e6e1] px-3 py-3">{formatBillingDate(row.paidAt)}</td>
                  <td className="border border-[#e0e6e1] px-3 py-3">{formatPlanName(row.planName)}</td>
                  <td className="border border-[#e0e6e1] px-3 py-3 text-right">{formatBillingMoney(row.totalAmount, row.currency)}</td>
                  <td className="border border-[#e0e6e1] px-3 py-3">{row.currency}</td>
                  <td className="border border-[#e0e6e1] px-3 py-3">
                    <span className="rounded bg-[#e7f3ef] px-2 py-1 text-[10px] font-semibold text-[#0f6556]">{row.status}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-[#d9e1db] bg-[#f7f9f7] px-4 py-3 text-[11px] text-[#64716a]">
          <span>Click an invoice id to open the receipt and print a PDF.</span>
          <Link href="/account" className="font-semibold text-[#147b69] hover:underline print:hidden">Back to account</Link>
        </footer>
      </section>
    </div>
  </main>;
}

export function AccountBillingRoute() {
  return <><Show when="signed-in"><AccountBillingPage/></Show><Show when="signed-out"><Redirect to="/"/></Show></>;
}
