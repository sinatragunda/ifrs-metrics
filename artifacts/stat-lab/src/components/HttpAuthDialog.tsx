import { useEffect, useState } from 'react';
import { SignUp, useAuth } from '@clerk/react';
import { X } from 'lucide-react';
import { basePath } from '@/auth/clerk-config';
import { rejectHttpAuth, resolveHttpAuth, subscribeHttpAuth } from '@/lib/http-auth-store';

export function HttpAuthDialog() {
  const [open, setOpen] = useState(false);
  const { isLoaded, isSignedIn } = useAuth();

  useEffect(() => subscribeHttpAuth(setOpen), []);

  useEffect(() => {
    if (!open || !isLoaded || !isSignedIn) return;
    resolveHttpAuth();
  }, [open, isLoaded, isSignedIn]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[80] grid place-items-center bg-[#142a3d]/55 p-4" role="dialog" aria-modal="true" aria-labelledby="http-auth-title">
      <div className="w-full max-w-[28rem] rounded-2xl bg-[#eef4f6] p-4 shadow-xl">
        <div className="mb-3 flex items-start justify-between gap-3">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[.15em] text-[#147b69]">Continue</p>
            <h2 id="http-auth-title" className="mt-1 text-lg font-bold text-[#142a3d]">Sign up to continue</h2>
            <p className="mt-1 text-xs text-[#64748b]">Your work stays on this page. After sign up, the request will retry automatically.</p>
          </div>
          <button type="button" onClick={() => rejectHttpAuth(new Error('Authentication cancelled.'))} aria-label="Close sign up" className="btn-icon !h-8 !w-8 !rounded-[3px]">
            <X size={16}/>
          </button>
        </div>
        {!isLoaded ? (
          <div className="grid min-h-[12rem] place-items-center rounded-xl bg-white text-sm text-[#64748b]">Loading sign up…</div>
        ) : (
          <div className="rounded-xl bg-white p-2">
            <SignUp
              routing="virtual"
              signInUrl={`${basePath}/sign-in`}
              forceRedirectUrl={`${window.location.origin}${basePath}${window.location.pathname}${window.location.search}`}
              signInForceRedirectUrl={`${window.location.origin}${basePath}${window.location.pathname}${window.location.search}`}
            />
          </div>
        )}
      </div>
    </div>
  );
}
