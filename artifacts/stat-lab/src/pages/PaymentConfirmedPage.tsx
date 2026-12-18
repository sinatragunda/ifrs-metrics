import { useEffect, useMemo, useState } from 'react';
import { Link, useSearch } from 'wouter';
import { Show, SignIn, useAuth } from '@clerk/react';
import { CheckCircle2, AlertTriangle } from 'lucide-react';
import { basePath } from '@/auth/clerk-config';
import {
  confirmPayment,
  formatBillingDateTime,
  formatBillingMoney,
  formatPlanName,
  type PaymentIntentDetail,
} from '@/lib/billing';

function readPaymentSearchParams(search: string) {
  const params = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);
  return {
    productId: params.get('productId')?.trim() || '',
    paymentIntentId: params.get('paymentIntentId')?.trim() || '',
    buyerEmail: params.get('buyerEmail')?.trim() || '',
    orderId: params.get('orderId')?.trim() || '',
    upsells: params.get('upsells')?.trim() || '',
    redirectStatus: params.get('redirect_status')?.trim() || '',
  };
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-start justify-between gap-3 border-b border-[#e7edef] py-2.5 last:border-b-0">
      <span className="text-[11px] font-semibold uppercase tracking-[.08em] text-[#64748b]">{label}</span>
      <span className="max-w-[65%] break-all text-right text-sm font-semibold text-[#142a3d]">{value || '—'}</span>
    </div>
  );
}

export function PaymentConfirmedPage() {
  const search = useSearch();
  const { isLoaded, isSignedIn } = useAuth();
  const query = useMemo(() => readPaymentSearchParams(search), [search]);

  const [payment, setPayment] = useState<PaymentIntentDetail | null>(null);
  const [loading, setLoading] = useState(Boolean(query.paymentIntentId));
  const [error, setError] = useState('');

  useEffect(() => {
    if (!query.paymentIntentId) {
      setLoading(false);
      setPayment(null);
      setError('Missing payment intent id in the confirmation link.');
      return;
    }

    let cancelled = false;
    setLoading(true);
    setError('');

    const paymentDetails = {
        order_id : query.orderId ,
        payment_intent_id : query.paymentIntentId,
        subscription_id: query.productId
    };

    void confirmPayment(query.productId ,paymentDetails)
      .then((detail) => {
        if (cancelled) return;
        setPayment(detail);
        if (!detail) setError('Payment details were not found for this confirmation.');
      })
      .catch((err) => {
        if (cancelled) return;
        setPayment(null);
        setError(
          err instanceof Error
            ? err.message.replace(/^HTTP\s+/, '')
            : 'Could not load payment details.',
        );
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [query.paymentIntentId]);

  const succeeded = (payment?.status || query.redirectStatus || '').toLowerCase() === 'succeeded'
    || (payment?.status || '').toLowerCase() === 'paid'
    || (payment?.status || '').toLowerCase() === 'complete'
    || (payment?.status || '').toLowerCase() === 'completed';

  const amountLabel = payment
    ? formatBillingMoney(payment.amount, payment.currency)
    : null;
  const email = payment?.buyerEmail || query.buyerEmail;
  const orderId = payment?.orderId || query.orderId;
  const productId = payment?.productId || query.productId;
  const paymentIntentId = payment?.paymentIntentId || query.paymentIntentId;
  const statusLabel = payment?.status || query.redirectStatus || 'Pending';

  const workspaceUrl = `${window.location.origin}${basePath}/workspace`;
  const signUpUrl = `${basePath}/sign-up`;

  return (
    <main className="relative isolate min-h-[100dvh] overflow-x-hidden bg-[#eef4f6] text-[#142a3d]">
      <div
        className="pointer-events-none absolute inset-0 -z-10"
        aria-hidden="true"
        style={{
          background:
            'radial-gradient(820px 380px at 92% 10%, rgba(183, 210, 204, 0.5), transparent 60%), radial-gradient(640px 340px at 6% 78%, rgba(183, 210, 204, 0.26), transparent 58%), linear-gradient(180deg, #f4f8f8 0%, #eef4f6 50%, #e8f0f2 100%)',
        }}
      />

      <div className="mx-auto flex min-h-[100dvh] w-full max-w-[1200px] flex-col gap-6 px-4 py-8 md:px-8 lg:flex-row lg:items-stretch lg:gap-8 lg:py-10">
        <section className="flex min-w-0 flex-1 flex-col justify-center">
          <p className="mb-2 text-[10px] font-bold uppercase tracking-[.15em] text-[#147b69]">
            IFRS Metrics · Payment
          </p>
          <div className="mb-4 flex items-start gap-3">
            {succeeded ? (
              <CheckCircle2 className="mt-0.5 shrink-0 text-[#147b69]" size={28} aria-hidden="true" />
            ) : (
              <AlertTriangle className="mt-0.5 shrink-0 text-[#922f27]" size={28} aria-hidden="true" />
            )}
            <div>
              <h1 className="text-2xl font-bold tracking-[-.03em] md:text-[28px]">
                {succeeded ? 'Payment successful' : 'Payment confirmation'}
              </h1>
              <p className="mt-1.5 max-w-xl text-sm text-[#64748b]">
                {succeeded
                  ? 'Your payment went through. Sign in on the right to activate your subscription and open the workspace.'
                  : 'We received a payment callback. Review the details below, then sign in to continue.'}
              </p>
            </div>
          </div>

          <div className="rounded-2xl border border-[#d2dfe3] bg-white p-5 shadow-sm sm:p-6">
            {loading ? (
              <p className="text-sm text-[#64748b]">Loading payment details…</p>
            ) : (
              <>
                {error ? (
                  <div
                    className="mb-4 rounded-lg border border-[#e4b8b2] bg-[#fff3f1] px-3 py-2.5 text-[12px] text-[#922f27]"
                    role="alert"
                  >
                    {error}
                    <p className="mt-1 text-[#7a241f]">
                      Showing values from your confirmation link where available.
                    </p>
                  </div>
                ) : null}

                {amountLabel ? (
                  <div className="mb-4 rounded-xl border border-[#cfe3de] bg-[#f4faf8] px-4 py-4">
                    <p className="text-[10px] font-bold uppercase tracking-[.14em] text-[#147b69]">Amount paid</p>
                    <p className="mt-1 text-3xl font-bold tracking-[-.04em] text-[#095e55]">{amountLabel}</p>
                    {payment?.planName && payment.planName !== '—' ? (
                      <p className="mt-1 text-sm text-[#40596b]">{formatPlanName(payment.planName)}</p>
                    ) : null}
                  </div>
                ) : null}

                <div>
                  <DetailRow label="Status" value={statusLabel} />
                  <DetailRow label="Payment intent" value={paymentIntentId} />
                  <DetailRow label="Order" value={orderId} />
                  <DetailRow label="Product" value={productId} />
                  <DetailRow label="Buyer email" value={email} />
                  {payment?.method && payment.method !== '—' ? (
                    <DetailRow label="Method" value={payment.method} />
                  ) : null}
                  {payment?.paidAt ? (
                    <DetailRow label="Confirmed" value={formatBillingDateTime(payment.paidAt)} />
                  ) : null}
                </div>
              </>
            )}
          </div>

          <p className="mt-4 text-xs text-[#64748b]">
            Need an account?{' '}
            <Link href="/sign-up" className="font-semibold text-[#147b69] underline hover:no-underline">
              Sign up
            </Link>
            {' · '}
            <Link href="/workspace" className="font-semibold text-[#147b69] underline hover:no-underline">
              Open workspace
            </Link>
          </p>
        </section>

        <aside className="flex w-full shrink-0 flex-col justify-center lg:ml-auto lg:w-[min(100%,520px)] lg:max-w-[520px]">
          <div className="rounded-2xl border border-[#d2dfe3] bg-white p-4 shadow-sm sm:p-5">
            <p className="mb-1 text-[10px] font-bold uppercase tracking-[.15em] text-[#147b69]">Next step</p>
            <h2 className="text-lg font-bold text-[#142a3d]">Sign in to continue</h2>
            <p className="mt-1 mb-4 text-xs text-[#64748b]">
              Sign in to link this payment to your IFRS Metrics workspace.
            </p>

            {!isLoaded ? (
              <p className="py-8 text-center text-sm text-[#64748b]">Loading sign in…</p>
            ) : (
              <>
                <Show when="signed-in">
                  <div className="rounded-xl border border-[#cfe3de] bg-[#f4faf8] px-4 py-5 text-center">
                    <p className="text-sm font-semibold text-[#095e55]">You are already signed in.</p>
                    <p className="mt-1 text-xs text-[#64748b]">
                      Continue to your workspace to use your subscription.
                    </p>
                    <Link href="/workspace" className="btn-primary mt-4 inline-flex">
                      Go to workspace
                    </Link>
                  </div>
                </Show>
                <Show when="signed-out">
                  <SignIn
                    key={email || paymentIntentId || 'payment-sign-in'}
                    routing="hash"
                    signUpUrl={signUpUrl}
                    forceRedirectUrl={workspaceUrl}
                    fallbackRedirectUrl={workspaceUrl}
                    signUpForceRedirectUrl={workspaceUrl}
                    initialValues={email ? { emailAddress: email } : undefined}
                  />
                </Show>
              </>
            )}

            {isSignedIn ? null : (
              <p className="mt-3 text-center text-[11px] text-[#64748b]">
                New here?{' '}
                <Link href="/sign-up" className="font-semibold text-[#147b69] underline hover:no-underline">
                  Create an account
                </Link>
              </p>
            )}
          </div>
        </aside>
      </div>
    </main>
  );
}
