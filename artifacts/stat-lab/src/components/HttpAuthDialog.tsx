import { useEffect, useRef, useState } from 'react';
import { SignIn, useAuth, useClerk } from '@clerk/react';
import { Link } from 'wouter';
import { basePath } from '@/auth/clerk-config';
import { httpService } from '@/lib/http-service';
import { rejectHttpAuth, resolveHttpAuth, subscribeHttpAuth } from '@/lib/http-auth-store';

export function HttpAuthDialog() {
  const [open, setOpen] = useState(false);
  const [ready, setReady] = useState(false);
  const { isLoaded, isSignedIn, getToken } = useAuth();
  const { signOut } = useClerk();
  const isSignedInRef = useRef(isSignedIn);
  isSignedInRef.current = isSignedIn;
  const preparedForOpenRef = useRef(false);

  useEffect(() => {
    return subscribeHttpAuth(setOpen);
  }, []);

  // Prepare the Clerk form once per dialog open (do not re-run when isSignedIn flips after login).
  useEffect(() => {
    if (!open) {
      setReady(false);
      preparedForOpenRef.current = false;
      return;
    }
    if (!isLoaded || preparedForOpenRef.current) return;

    let cancelled = false;
    preparedForOpenRef.current = true;
    const redirectUrl = `${window.location.origin}${basePath}${window.location.pathname}${window.location.search}`
      || window.location.href;

    void (async () => {
      setReady(false);
      // Drop the failed bearer token so a stale session cannot silently "retry" forever.
      httpService.clearAuthToken();

      if (isSignedInRef.current) {
        try {
          // Clerk hides <SignIn /> while a session exists — clear it so the form can render.
          await signOut({ redirectUrl });
        } catch {
          // Still show the form.
        }
      }

      if (!cancelled) setReady(true);
    })();

    return () => {
      cancelled = true;
    };
  }, [open, isLoaded, signOut]);

  // After the user completes sign-in in the dialog, resume the waiting request.
  useEffect(() => {
    if (!open || !ready || !isLoaded || !isSignedIn) return;
    let cancelled = false;
    void (async () => {
      try {
        const token = await getToken();
        if (cancelled) return;
        if (token) {
          httpService.setAuthToken(token);
          resolveHttpAuth();
        }
      } catch {
        // Keep the form visible so the user can try again.
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [open, ready, isLoaded, isSignedIn, getToken]);

  // Block Escape / browser dismiss while auth is required.
  useEffect(() => {
    if (!open) return;
    const blockEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
      }
    };
    window.addEventListener('keydown', blockEscape, true);
    return () => window.removeEventListener('keydown', blockEscape, true);
  }, [open]);

  if (!open) return null;

  const stayPath = `${basePath}${window.location.pathname}${window.location.search}` || '/';

  const leaveWithoutSigningIn = () => {
    rejectHttpAuth(new Error('Authentication required.'));
  };

  return (
    <div
      className="fixed inset-0 z-[130] grid place-items-center bg-[#142a3d]/70 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="http-auth-title"
    >
      <div className="w-full max-w-[28rem] rounded-2xl bg-[#eef4f6] p-4 shadow-xl">
        <div className="mb-3">
          <p className="text-[10px] font-bold uppercase tracking-[.15em] text-[#147b69]">Authentication required</p>
          <h2 id="http-auth-title" className="mt-1 text-lg font-bold text-[#142a3d]">Sign in to continue</h2>
          <p className="mt-1 text-xs text-[#64748b]">
            Sign in or create an account to continue this request. This dialog cannot be dismissed.
          </p>
        </div>
        {!isLoaded || !ready ? (
          <div className="grid min-h-[12rem] place-items-center rounded-xl bg-white text-sm text-[#64748b]">
            Loading sign in…
          </div>
        ) : (
          <div className="rounded-xl bg-white p-2">
            <SignIn
              routing="hash"
              signUpUrl={`${basePath}/sign-up`}
              forceRedirectUrl={stayPath}
              fallbackRedirectUrl={stayPath}
              signUpForceRedirectUrl={stayPath}
              signUpFallbackRedirectUrl={stayPath}
            />
          </div>
        )}
        <div className="mt-3 flex justify-center border-t border-[#d2dfe3] pt-3">
          <Link
            href="/ifrs"
            onClick={leaveWithoutSigningIn}
            className="text-xs font-semibold text-[#64748b] underline-offset-2 hover:text-[#142a3d] hover:underline"
          >
            Leave without signing in
          </Link>
        </div>
      </div>
    </div>
  );
}
