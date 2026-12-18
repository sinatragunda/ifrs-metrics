import { useEffect, useRef, useState } from 'react';
import { SignIn, useAuth, useClerk, useSession } from '@clerk/react';
import { Link, useLocation } from 'wouter';
import { basePath } from '@/auth/clerk-config';
import { httpService } from '@/lib/http-service';
import { rejectHttpAuth, resolveHttpAuth, subscribeHttpAuth } from '@/lib/http-auth-store';
import { refreshSubscriptionStatus } from '@/lib/subscription-status-store';

export function HttpAuthDialog() {
  const [location] = useLocation();
  const onPaymentConfirmed = location.startsWith('/payment-confirmed');
  const [open, setOpen] = useState(false);
  const [ready, setReady] = useState(false);
  const { isLoaded, isSignedIn, getToken } = useAuth();
  const { session } = useSession();
  const { signOut } = useClerk();
  const isSignedInRef = useRef(isSignedIn);
  isSignedInRef.current = isSignedIn;
  const preparedForOpenRef = useRef(false);
  const completedRef = useRef(false);

  useEffect(() => {
    return subscribeHttpAuth(setOpen);
  }, []);

  useEffect(() => {
    if (!onPaymentConfirmed || !open) return;
    rejectHttpAuth(new Error('Sign in on this page to continue.'));
  }, [onPaymentConfirmed, open]);

  // Prepare the Clerk form once per dialog open (do not re-run when isSignedIn flips after login).
  useEffect(() => {
    if (!open) {
      setReady(false);
      preparedForOpenRef.current = false;
      completedRef.current = false;
      return;
    }
    if (!isLoaded || preparedForOpenRef.current) return;

    let cancelled = false;
    preparedForOpenRef.current = true;

    void (async () => {
      setReady(false);
      // Drop the failed bearer token so a stale session cannot silently "retry" forever.
      httpService.clearAuthToken();

      if (isSignedInRef.current) {
        try {
          // End the stale Clerk session without navigating — keep the active page mounted.
          await signOut({ redirectUrl: null as unknown as string });
        } catch {
          try {
            await signOut();
          } catch {
            // Still show the form.
          }
        }
      }

      if (!cancelled) setReady(true);
    })();

    return () => {
      cancelled = true;
    };
  }, [open, isLoaded, signOut]);

  // After sign-in: token only — set it, close popup, do not route anywhere.
  useEffect(() => {
    if (!open || !ready || !isLoaded || !isSignedIn || completedRef.current) return;
    let cancelled = false;
    void (async () => {
      try {
        const token = await getToken();
        if (cancelled || !token) return;
        completedRef.current = true;
        httpService.setAuthToken(token);
        httpService.setTokenGetter(() => getToken());
        if (session?.id) httpService.setSessionId(session.id);
        void refreshSubscriptionStatus();
        resolveHttpAuth();
      } catch {
        // Keep the form visible so the user can try again.
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [open, ready, isLoaded, isSignedIn, getToken, session?.id]);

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

  if (!open || onPaymentConfirmed) return null;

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
            Sign in to continue this request. You will stay on this page.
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
