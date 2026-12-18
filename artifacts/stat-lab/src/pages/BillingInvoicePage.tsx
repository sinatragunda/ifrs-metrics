import { useEffect, useState } from 'react';
import { Show, useUser } from '@clerk/react';
import { Printer } from 'lucide-react';
import { Link, Redirect, useParams } from 'wouter';
import {
  fetchBillingInvoice,
  formatBillingDate,
  formatBillingDateTime,
  formatBillingMoney,
  formatPlanName,
  type BillingInvoiceDetail,
} from '@/lib/billing';

function BillingInvoiceView() {
  const params = useParams<{ invoiceId?: string }>();
  const invoiceNumber = decodeURIComponent(params.invoiceId || '').trim();
  const { user, isLoaded } = useUser();
  const [detail, setDetail] = useState<BillingInvoiceDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    document.title = invoiceNumber
      ? `Invoice ${invoiceNumber} · IFRS Metrics`
      : 'Invoice · IFRS Metrics';
  }, [invoiceNumber]);

  useEffect(() => {
    if (!invoiceNumber) {
      setLoading(false);
      setError('Missing invoice number.');
      return;
    }

    let cancelled = false;
    setLoading(true);
    setError('');
    void fetchBillingInvoice(invoiceNumber)
      .then((next) => {
        if (cancelled) return;
        if (!next) {
          setDetail(null);
          setError('Invoice not found.');
          return;
        }
        setDetail(next);
      })
      .catch((err) => {
        if (cancelled) return;
        setDetail(null);
        setError(err instanceof Error ? err.message.replace(/^HTTP\s+/, '') : 'Could not load invoice.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [invoiceNumber]);

  if (!isLoaded || loading) {
    return (
      <main className="grid min-h-screen place-items-center bg-[#eef4f6] text-sm text-[#64748b]">
        Loading invoice…
      </main>
    );
  }

  const owner = user?.fullName || user?.primaryEmailAddress?.emailAddress || 'Account holder';
  const email = user?.primaryEmailAddress?.emailAddress || '—';
  const currency = detail?.currency || 'USD';
  const lines = detail?.lines ?? [];
  const payments = detail?.payments ?? [];
  const subscriptions = detail?.subscriptions ?? [];
  const plans = detail?.plans ?? [];
  const lineTotal = lines.reduce((sum, line) => sum + line.amount, 0);
  const totalAmount = detail?.totalAmount || lineTotal;

  return (
    <main className="min-h-screen bg-[#eef4f6] px-4 py-7 text-[#142a3d] sm:px-8">
      <div className="mx-auto max-w-4xl">
        <nav aria-label="Breadcrumb" className="mb-4 flex flex-wrap items-center gap-2 text-[11px] text-[#737a77] print:hidden">
          <Link href="/workspace" className="font-medium hover:text-[#147b69] hover:underline">Workspace</Link>
          <span>/</span>
          <Link href="/account" className="font-medium hover:text-[#147b69] hover:underline">Account</Link>
          <span>/</span>
          <Link href="/account/billing" className="font-medium hover:text-[#147b69] hover:underline">Billing</Link>
          <span>/</span>
          <span className="font-semibold text-[#34434a]">{detail?.invoiceNumber || invoiceNumber || 'Invoice'}</span>
        </nav>

        <div className="mb-4 flex flex-wrap items-end justify-between gap-3 print:hidden">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[.14em] text-[#147b69]">Billing receipt</p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight">Invoice detail</h1>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => window.print()} className="btn-primary">
              <Printer size={15} /> Print PDF receipt
            </button>
            <Link href="/account/billing" className="btn-secondary">Back to billing</Link>
          </div>
        </div>

        {error ? (
          <div className="rounded-xl border border-[#e4b8b2] bg-[#fff3f1] px-4 py-3 text-sm text-[#922f27]" role="alert">
            {error}
          </div>
        ) : null}

        {detail ? (
          <article
            className="billing-receipt space-y-4 rounded-[10px] border border-[#d2dfe3] bg-white p-5 shadow-[0_18px_40px_rgba(19,43,60,.07)] sm:p-7"
            aria-label={`Invoice ${detail.invoiceNumber}`}
          >
            <header className="flex flex-wrap items-start justify-between gap-4 border-b border-[#d2dfe3] pb-4">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[.12em] text-[#147b69]">IFRS Metrics</p>
                <h2 className="mt-1 text-xl font-bold">Payment receipt</h2>
                <p className="mt-1 text-xs text-[#64748b]">Invoice {detail.invoiceNumber}</p>
                <p className="mt-0.5 text-xs text-[#64748b]">Checkout {detail.checkoutId || '—'}</p>
              </div>
              <div className="text-right text-xs text-[#52687a]">
                <div><span className="text-[#64748b]">Paid · </span>{formatBillingDateTime(detail.paidAt)}</div>
                <div className="mt-1">
                  <span className="text-[#64748b]">Status · </span>
                  <span className="rounded bg-[#e7f3ef] px-1.5 py-0.5 font-semibold text-[#0f6556]">{detail.status}</span>
                </div>
              </div>
            </header>

            <section className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-lg border border-[#d2dfe3] bg-[#f4f8f8] p-3">
                <p className="text-[9px] font-bold uppercase tracking-[.08em] text-[#64748b]">Billed to</p>
                <p className="mt-1 text-sm font-semibold">{owner}</p>
                <p className="mt-0.5 text-xs text-[#52687a]">{email}</p>
              </div>
              <div className="rounded-lg border border-[#d2dfe3] bg-[#f4f8f8] p-3">
                <p className="text-[9px] font-bold uppercase tracking-[.08em] text-[#64748b]">Invoice summary</p>
                <dl className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 text-xs">
                  <dt className="text-[#64748b]">Plan</dt>
                  <dd className="text-right font-semibold">{formatPlanName(detail.planName)}</dd>
                  <dt className="text-[#64748b]">Plan type</dt>
                  <dd className="text-right font-semibold">{detail.planType || '—'}</dd>
                  <dt className="text-[#64748b]">Total amount</dt>
                  <dd className="text-right font-semibold tabular-nums text-[#0f6556]">
                    {formatBillingMoney(detail.totalAmount, currency)}
                  </dd>
                  <dt className="text-[#64748b]">Tax</dt>
                  <dd className="text-right font-semibold tabular-nums">{formatBillingMoney(detail.tax, currency)}</dd>
                  <dt className="text-[#64748b]">Currency</dt>
                  <dd className="text-right font-semibold">{detail.currency}</dd>
                  <dt className="text-[#64748b]">Issued</dt>
                  <dd className="text-right font-semibold">{formatBillingDateTime(detail.issuedOn)}</dd>
                  <dt className="text-[#64748b]">Due</dt>
                  <dd className="text-right font-semibold">{formatBillingDate(detail.dueOn)}</dd>
                </dl>
              </div>
            </section>

            <section aria-label="Invoice lines">
              <h3 className="mb-2 text-[10px] font-bold uppercase tracking-[.1em] text-[#64748b]">Line items</h3>
              <div className="overflow-x-auto rounded-lg border border-[#d9e1db]">
                <table className="w-full min-w-[560px] border-collapse text-left text-xs tabular-nums">
                  <thead>
                    <tr className="bg-[#f1f4f1] text-[10px] uppercase tracking-wide text-[#68756d]">
                      <th className="border-b border-[#d9e1db] px-3 py-2">Description</th>
                      <th className="border-b border-[#d9e1db] px-3 py-2 text-right">Qty</th>
                      <th className="border-b border-[#d9e1db] px-3 py-2 text-right">Unit price</th>
                      <th className="border-b border-[#d9e1db] px-3 py-2 text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    {!lines.length ? (
                      <tr>
                        <td colSpan={4} className="px-3 py-4 text-center text-[#64748b]">No line items on this invoice.</td>
                      </tr>
                    ) : (
                      lines.map((line) => (
                        <tr key={line.id} className="odd:bg-white even:bg-[#f8faf8]">
                          <td className="border-b border-[#e0e6e1] px-3 py-3 font-medium">{formatPlanName(line.description)}</td>
                          <td className="border-b border-[#e0e6e1] px-3 py-3 text-right">{line.quantity}</td>
                          <td className="border-b border-[#e0e6e1] px-3 py-3 text-right">{formatBillingMoney(line.unitPrice, currency)}</td>
                          <td className="border-b border-[#e0e6e1] px-3 py-3 text-right">{formatBillingMoney(line.amount, currency)}</td>
                        </tr>
                      ))
                    )}
                    <tr className="bg-[#edf4ee] font-bold">
                      <td colSpan={3} className="px-3 py-3">Total amount</td>
                      <td className="px-3 py-3 text-right text-[#286b52]">{formatBillingMoney(totalAmount, currency)}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </section>

            <section aria-label="Payments">
              <h3 className="mb-2 text-[10px] font-bold uppercase tracking-[.1em] text-[#64748b]">Payments</h3>
              <div className="overflow-x-auto rounded-lg border border-[#d9e1db]">
                <table className="w-full min-w-[560px] border-collapse text-left text-xs tabular-nums">
                  <thead>
                    <tr className="bg-[#f1f4f1] text-[10px] uppercase tracking-wide text-[#68756d]">
                      <th className="border-b border-[#d9e1db] px-3 py-2">Status</th>
                      <th className="border-b border-[#d9e1db] px-3 py-2">Method</th>
                      <th className="border-b border-[#d9e1db] px-3 py-2">Attempted</th>
                      <th className="border-b border-[#d9e1db] px-3 py-2">Provider ref</th>
                      <th className="border-b border-[#d9e1db] px-3 py-2 text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    {!payments.length ? (
                      <tr>
                        <td colSpan={5} className="px-3 py-4 text-center text-[#64748b]">No payments recorded.</td>
                      </tr>
                    ) : (
                      payments.map((payment) => (
                        <tr key={payment.id} className="odd:bg-white even:bg-[#f8faf8]">
                          <td className="border-b border-[#e0e6e1] px-3 py-3">
                            <span className="rounded bg-[#e7f3ef] px-1.5 py-0.5 font-semibold text-[#0f6556]">{payment.status}</span>
                          </td>
                          <td className="border-b border-[#e0e6e1] px-3 py-3">{payment.method}</td>
                          <td className="border-b border-[#e0e6e1] px-3 py-3">{formatBillingDateTime(payment.attemptedAt)}</td>
                          <td className="border-b border-[#e0e6e1] px-3 py-3 font-mono text-[10px]">{payment.providerRef || '—'}</td>
                          <td className="border-b border-[#e0e6e1] px-3 py-3 text-right">{formatBillingMoney(payment.amount, currency)}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </section>

            <section className="grid gap-4 lg:grid-cols-2" aria-label="Subscription and plan">
              <div>
                <h3 className="mb-2 text-[10px] font-bold uppercase tracking-[.1em] text-[#64748b]">Subscriptions</h3>
                <div className="space-y-2">
                  {!subscriptions.length ? (
                    <p className="rounded-lg border border-[#d2dfe3] bg-[#f7f9f7] px-3 py-3 text-xs text-[#64748b]">No subscription on this invoice.</p>
                  ) : (
                    subscriptions.map((subscription) => (
                      <div key={subscription.id} className="rounded-lg border border-[#d2dfe3] bg-[#f7f9f7] p-3 text-xs">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <strong className="text-[#142a3d]">Subscription {subscription.id}</strong>
                          <span className="rounded bg-[#e7f3ef] px-1.5 py-0.5 font-semibold text-[#0f6556]">{subscription.status}</span>
                        </div>
                        <dl className="mt-2 grid gap-1 text-[#52687a]">
                          <div>Period · <strong className="text-[#142a3d]">{formatBillingDateTime(subscription.periodStart)} → {formatBillingDateTime(subscription.periodEnd)}</strong></div>
                          <div>Grace until · <strong className="text-[#142a3d]">{formatBillingDateTime(subscription.graceUntil)}</strong></div>
                          <div>External id · <strong className="font-mono text-[10px] text-[#142a3d]">{subscription.externalSubscriptionId || '—'}</strong></div>
                        </dl>
                      </div>
                    ))
                  )}
                </div>
              </div>

              <div>
                <h3 className="mb-2 text-[10px] font-bold uppercase tracking-[.1em] text-[#64748b]">Plans</h3>
                <div className="space-y-2">
                  {!plans.length ? (
                    <p className="rounded-lg border border-[#d2dfe3] bg-[#f7f9f7] px-3 py-3 text-xs text-[#64748b]">No plan details on this invoice.</p>
                  ) : (
                    plans.map((plan) => (
                      <div key={plan.id} className="rounded-lg border border-[#d2dfe3] bg-[#f7f9f7] p-3 text-xs">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <strong className="text-[#142a3d]">{formatPlanName(plan.name)}</strong>
                          <span className="rounded border border-[#c8d6cb] bg-white px-1.5 py-0.5 font-semibold text-[#39765d]">{plan.type}</span>
                        </div>
                        <p className="mt-2 text-[#52687a]">
                          Duration · <strong className="text-[#142a3d]">{plan.durationDays ? `${plan.durationDays} days` : '—'}</strong>
                        </p>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </section>

            <footer className="border-t border-[#d2dfe3] pt-3 text-[11px] text-[#64748b]">
              Use your browser print dialog and choose “Save as PDF” for a PDF receipt.
            </footer>
          </article>
        ) : null}
      </div>

      <style>{`
        @media print {
          body { background: white !important; }
          .print\\:hidden { display: none !important; }
          .billing-receipt {
            box-shadow: none !important;
            border-color: #cbd5e1 !important;
          }
        }
      `}</style>
    </main>
  );
}

export function AccountBillingInvoiceRoute() {
  return (
    <>
      <Show when="signed-in"><BillingInvoiceView /></Show>
      <Show when="signed-out"><Redirect to="/" /></Show>
    </>
  );
}
