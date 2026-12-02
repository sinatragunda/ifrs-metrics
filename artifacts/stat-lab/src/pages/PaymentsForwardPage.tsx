import { useEffect, useMemo, useState } from 'react';
import { useSearch } from 'wouter';
import { httpService } from '@/lib/http-service';

function searchParamsToPayload(search: string): Record<string, string> {
  const params = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);
  const payload: Record<string, string> = {};
  params.forEach((value, key) => {
    payload[key] = value;
  });
  return payload;
}

export function PaymentsForwardPage() {
  const search = useSearch();
  const payload = useMemo(() => searchParamsToPayload(search), [search]);
  const hasParams = Object.keys(payload).length > 0;
  const [status, setStatus] = useState<'idle' | 'pending' | 'success' | 'error'>(
    hasParams ? 'pending' : 'idle',
  );
  const [message, setMessage] = useState(
    hasParams ? 'Forwarding payment details…' : 'Waiting for payment parameters.',
  );

  useEffect(() => {
    if (!hasParams) {
      setStatus('idle');
      setMessage('Waiting for payment parameters.');
      return;
    }

    let cancelled = false;
    setStatus('pending');
    setMessage('Forwarding payment details…');

    void httpService
      .post('/billing/confirm-payment', payload, { notifyError: true, showLoading: false })
      .then(() => {
        if (cancelled) return;
        setStatus('success');
        setMessage('Payment details forwarded.');
      })
      .catch((error) => {
        if (cancelled) return;
        setStatus('error');
        setMessage(error instanceof Error ? error.message.replace(/^HTTP\s+/, '') : 'Could not forward payment details.');
      });

    return () => {
      cancelled = true;
    };
  }, [hasParams, payload]);

  return (
    <main className="grid min-h-[100dvh] place-items-center bg-[#eef4f6] px-4">
      <div className="w-full max-w-md rounded-xl border border-[#d2dfe3] bg-white p-6 text-center shadow-sm">
        <p className="text-[10px] font-bold uppercase tracking-[.15em] text-[#147b69]">Payments</p>
        <h1 className="mt-2 text-xl font-bold text-[#142a3d]">Payment callback</h1>
        <p
          className={`mt-3 text-sm ${
            status === 'error' ? 'text-[#922f27]' : status === 'success' ? 'text-[#095e55]' : 'text-[#64748b]'
          }`}
        >
          {message}
        </p>
      </div>
    </main>
  );
}
