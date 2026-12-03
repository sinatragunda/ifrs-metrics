import { useEffect, useRef, useState } from 'react';
import { SignIn, useAuth, useSession } from '@clerk/react';
import { X } from 'lucide-react';
import { bindHttpServiceAuth } from '@/auth/bind-http-auth';
import { basePath } from '@/auth/clerk-config';
import { httpService } from '@/lib/http-service';
import { rejectHttpAuth, resolveHttpAuth, subscribeHttpAuth } from '@/lib/http-auth-store';

export function HttpAuthDialog() {
  const [open, setOpen] = useState(false);
  const [binding, setBinding] = useState(false);
  const [bindFailed, setBindFailed] = useState(false);
  const { isLoaded, isSignedIn, getToken } = useAuth();
  const { session } = useSession();
  const sessionId = session?.id ?? null;
  const getTokenRef = useRef(getToken);
  getTokenRef.current = getToken;

  useEffect(() => {
    return subscribeHttpAuth(setOpen);
  }, []);

  useEffect(() => {
    if (!open) {
      setBinding(false);
      setBindFailed(false);
      return;
    }
    if (!isLoaded || !isSignedIn) {
      setBinding(false);
      return;
    }

    let cancelled = false;
    setBinding(true);
    setBindFailed(false);
    void bindHttpServiceAuth(() => getTokenRef.current(), { sessionId })
      .then((token) => {
        if (cancelled) return;
        if (token || httpService.cachedAuthToken) {
          resolveHttpAuth();
          return;
        }
        setBindFailed(true);
      })
      .finally(() => {
        if (!cancelled) setBinding(false);
      });

    return () => {
      cancelled = true;
    };
    // Intentionally omit getToken — Clerk recreates it often and would restart binding forever.
  }, [open, isLoaded, isSignedIn, sessionId]);

  if (!open) return null;

  const stayPath = `${basePath}${window.location.pathname}${window.location.search}` || '/';

  return (
    <div className="fixed inset-0 z-[130] grid place-items-center bg-[#142a3d]/55 p-4" role="dialog" aria-modal="true" aria-labelledby="http-auth-title">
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
        {!isLoaded ? (
          <div className="grid min-h-[12rem] place-items-center rounded-xl bg-white text-sm text-[#64748b]">
            Loading sign in…
          </div>
        ) : isSignedIn && binding ? (
          <div className="grid min-h-[8rem] place-items-center rounded-xl bg-white text-sm text-[#64748b]">
            Preparing your session…
          </div>
        ) : isSignedIn && !bindFailed ? (
          <div className="grid min-h-[8rem] place-items-center rounded-xl bg-white text-sm text-[#64748b]">
            Signed in. Retrying request…
          </div>
        ) : (
          <div className="rounded-xl bg-white p-2">
            {bindFailed && (
              <p className="mb-2 px-2 text-xs text-[#922f27]">
                Could not refresh your session. Sign in again to continue.
              </p>
            )}
            <SignIn
              routing="hash"
              signUpUrl={`${basePath}/sign-up`}
              fallbackRedirectUrl={stayPath}
              signUpFallbackRedirectUrl={stayPath}
            />
          </div>
        )}
      </div>
    </div>
  );
}
