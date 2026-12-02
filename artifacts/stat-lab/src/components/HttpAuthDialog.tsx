import { useEffect, useState } from 'react';
import { SignIn, useAuth, useSession } from '@clerk/react';
import { X } from 'lucide-react';
import { bindHttpServiceAuth } from '@/auth/bind-http-auth';
import { basePath } from '@/auth/clerk-config';
import { httpService } from '@/lib/http-service';
import { rejectHttpAuth, resolveHttpAuth, subscribeHttpAuth } from '@/lib/http-auth-store';

export function HttpAuthDialog() {
  const [open, setOpen] = useState(false);
  const [binding, setBinding] = useState(false);
  const { isLoaded, isSignedIn, getToken } = useAuth();
  const { session } = useSession();
  const sessionId = session?.id ?? null;

  useEffect(() => subscribeHttpAuth(setOpen), []);

  useEffect(() => {
    if (!open || !isLoaded || !isSignedIn) return;
    let cancelled = false;
    setBinding(true);
    void bindHttpServiceAuth(getToken, { sessionId })
      .then((token) => {
        if (cancelled) return;
        if (token || httpService.hasAuthToken) {
          resolveHttpAuth();
        }
      })
      .finally(() => {
        if (!cancelled) setBinding(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open, isLoaded, isSignedIn, getToken, sessionId]);

  if (!open) return null;

  const stayUrl = `${window.location.origin}${basePath}${window.location.pathname}${window.location.search}`;

  return (
    <div className="fixed inset-0 z-[80] grid place-items-center bg-[#142a3d]/55 p-4" role="dialog" aria-modal="true" aria-labelledby="http-auth-title">
      <div className="w-full max-w-[28rem] rounded-2xl bg-[#eef4f6] p-4 shadow-xl">
        <div className="mb-3 flex items-start justify-between gap-3">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[.15em] text-[#147b69]">Authentication required</p>
            <h2 id="http-auth-title" className="mt-1 text-lg font-bold text-[#142a3d]">Sign in to continue</h2>
            <p className="mt-1 text-xs text-[#64748b]">Your work stays on this page. After sign in, the request will retry automatically.</p>
          </div>
          <button type="button" onClick={() => rejectHttpAuth(new Error('Authentication cancelled.'))} aria-label="Close sign in" className="btn-icon !h-8 !w-8 !rounded-[3px]">
            <X size={16}/>
          </button>
        </div>
        {!isLoaded || binding ? (
          <div className="grid min-h-[12rem] place-items-center rounded-xl bg-white text-sm text-[#64748b]">
            {binding ? 'Preparing your session…' : 'Loading sign in…'}
          </div>
        ) : isSignedIn ? (
          <div className="grid min-h-[8rem] place-items-center rounded-xl bg-white text-sm text-[#64748b]">
            Signed in. Retrying request…
          </div>
        ) : (
          <div className="rounded-xl bg-white p-2">
            <SignIn
              routing="virtual"
              signUpUrl={`${basePath}/sign-up`}
              forceRedirectUrl={stayUrl}
              signUpForceRedirectUrl={stayUrl}
            />
          </div>
        )}
      </div>
    </div>
  );
}
