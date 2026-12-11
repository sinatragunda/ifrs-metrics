import { useEffect, useRef, useState, type ReactNode } from 'react';
import { SignIn, SignUp, useAuth, useClerk, useSession, useUser } from '@clerk/react';
import { Show } from '@clerk/react';
import { Link, Redirect, useSearch } from 'wouter';
import IfrsMetrics from '@/pages/IfrsMetrics';
import { bindHttpServiceAuth } from '@/auth/bind-http-auth';
import { basePath } from '@/auth/clerk-config';
import { SessionUserContext, type SessionUser } from '@/auth/session';
import { signOutAndClearTokens } from '@/auth/sign-out';
import { httpService } from '@/lib/http-service';
import { isHttpAuthOpen } from '@/lib/http-auth-store';
import { pricingPlans } from '@/lib/pricing-plans';
import { readInvitationMember } from '@/lib/workspace-members';

export function HomeRedirect() {
  return <><Show when="signed-in"><Redirect to="/workspace"/></Show><Show when="signed-out"><IfrsMetrics/></Show></>;
}

function authRedirectUrl() {
  const returnTo = new URLSearchParams(window.location.search).get('returnTo');
  if (returnTo === '/checkout') return `${basePath}/checkout`;
  return `${basePath}/workspace`;
}

function workspaceRedirectPath() {
  const redirect = authRedirectUrl();
  return redirect.startsWith(basePath) ? redirect.slice(basePath.length) || '/workspace' : redirect;
}

export function SignInPage() {
  const redirect = authRedirectUrl();
  const { isLoaded, isSignedIn, getToken } = useAuth();
  const { session } = useSession();
  const sessionId = session?.id ?? null;
  const [tokenReady, setTokenReady] = useState(false);

  useEffect(() => {
    if (!isLoaded || !isSignedIn) {
      setTokenReady(false);
      return;
    }
    let cancelled = false;
    void bindHttpServiceAuth(getToken, { sessionId }).then((token) => {
      if (cancelled) return;
      setTokenReady(Boolean(token) || httpService.hasAuthToken);
    });
    return () => {
      cancelled = true;
    };
  }, [isLoaded, isSignedIn, getToken, sessionId]);

  if (!isLoaded) {
    return (
      <div className="flex min-h-[100dvh] items-center justify-center bg-[#eef4f6] px-4">
        <p className="text-sm text-[#64748b]">Loading…</p>
      </div>
    );
  }

  if (isSignedIn) {
    if (!tokenReady) {
      return (
        <div className="flex min-h-[100dvh] items-center justify-center bg-[#eef4f6] px-4">
          <p className="text-sm text-[#64748b]">Preparing your session…</p>
        </div>
      );
    }
    return <Redirect to={workspaceRedirectPath()} />;
  }

  return (
    <div className="flex min-h-[100dvh] items-center justify-center bg-[#eef4f6] px-4">
      <SignIn
        routing="path"
        path={`${basePath}/sign-in`}
        signUpUrl={`${basePath}/sign-up`}
        forceRedirectUrl={redirect}
        signUpForceRedirectUrl={redirect}
      />
    </div>
  );
}

export function SignUpPage() {
  const search = useSearch();
  const { isLoaded, isSignedIn } = useAuth();
  const { signOut } = useClerk();
  const redirect = authRedirectUrl();
  const params = new URLSearchParams(search);
  const unsafeParams = params.get('unsafe_metadata');
  const unsafeMetadata: SignUpUnsafeMetadata = unsafeParams ? JSON.parse(unsafeParams) : {};
  const fromInvitation = params.get('fromInvitation') === '1';
  const tryPlanId = params.get('tryPlan')?.trim() || '';
  const tryPlan = tryPlanId
    ? pricingPlans.find((plan) => plan.id === tryPlanId) ?? null
    : null;
  const invitation = readInvitationMember();
  const emailFromQuery = params.get('email')?.trim() || '';
  const emailAddress = invitation?.email || emailFromQuery || undefined;

  useEffect(() => {
    if (!isLoaded || !fromInvitation || !isSignedIn) return;
    // Clerk refuses to render <SignUp /> while signed in and sends users to Home (/workspace).
    // Invitation accept needs a fresh sign-up for the invited email.
    const next = new URLSearchParams({ fromInvitation: '1' });
    if (emailAddress) next.set('email', emailAddress);
    alert("is there any unsafe data ? "+JSON.stringify(unsafeMetadata));
    void signOutAndClearTokens(
      signOut,
      `${window.location.origin}${basePath}/sign-up?${next}`,
      { preserveInvitation: true },
    );
  }, [isLoaded, fromInvitation, isSignedIn, signOut, emailAddress]);

  if (!isLoaded || (fromInvitation && isSignedIn)) {
    return (
      <div className="flex min-h-[100dvh] items-center justify-center bg-[#eef4f6] px-4">
        <p className="text-sm text-[#64748b]">
          {fromInvitation && isSignedIn ? 'Signing out so you can create the invited account…' : 'Loading…'}
        </p>
      </div>
    );
  }

  if (isSignedIn) {
    return <Redirect to="/workspace" />;
  }

  return (
    <div className="flex min-h-[100dvh] flex-col items-center justify-center gap-4 bg-[#eef4f6] px-4 py-8">
      {(tryPlanId || tryPlan) && (
        <div
          className="w-full max-w-[440px] rounded-xl border border-[#9bbeb7] bg-[#dcece8] px-4 py-3 text-center"
          role="status"
        >
          <p className="text-[10px] font-bold uppercase tracking-[.14em] text-[#095e55]">
            {tryPlan ? tryPlan.title : 'Selected plan'}
          </p>
          <p className="mt-1 text-sm font-semibold text-[#142a3d]">
            Register first to proceed further
          </p>
          <p className="mt-1 text-xs text-[#52687a]">
            Create your account to continue with this plan.
          </p>
        </div>
      )}
      <SignUp
        key={emailAddress || tryPlanId || 'sign-up'}
        routing="path"
        path={`${basePath}/sign-up`}
        signInUrl={`${basePath}/sign-in`}
        forceRedirectUrl={redirect}
        unsafeMetadata={ unsafeMetadata }
        signInForceRedirectUrl={redirect}
        initialValues={emailAddress ? { emailAddress } : undefined}
      />
    </div>
  );
}

export function ClerkSessionBridge({ children }: { children: ReactNode }) {
  const { user } = useUser();
  const { getToken, isLoaded, isSignedIn } = useAuth();
  const { session } = useSession();
  const sessionId = session?.id ?? null;
  const [authReady, setAuthReady] = useState(false);
  // Once the app has rendered, never swap it for a loading screen — the login popup
  // must keep the active page mounted so the user can continue after signing in.
  const hasRenderedAppRef = useRef(false);

  // Bind synchronously so child effects that fire API calls already see a getter.
  if (isLoaded && isSignedIn) {
    httpService.setTokenGetter(() => getToken());
    if (sessionId) httpService.setSessionId(sessionId);
  } else if (isLoaded && !isSignedIn && !isHttpAuthOpen()) {
    // While the auth dialog is open we may briefly be signed out; do not wipe tokens
    // that the dialog / retry flow is about to replace.
    httpService.clearAuthToken();
  }

  useEffect(() => {
    if (!isLoaded) {
      setAuthReady(false);
      return;
    }
    if (!isSignedIn) {
      if (!isHttpAuthOpen()) {
        httpService.clearAuthToken();
      }
      setAuthReady(true);
      return;
    }

    let cancelled = false;
    // Only block first paint on token bind — keep the mounted tree during re-auth.
    if (!hasRenderedAppRef.current) {
      setAuthReady(false);
    }
    void bindHttpServiceAuth(getToken, { sessionId }).then((token) => {
      if (cancelled) return;
      setAuthReady(Boolean(token) || httpService.hasAuthToken);
    });

    return () => {
      cancelled = true;
    };
  }, [getToken, isLoaded, isSignedIn, sessionId]);

  const sessionUser: SessionUser = user
    ? {
        id: user.id,
        fullName: user.fullName,
        primaryEmailAddress: user.primaryEmailAddress
          ? { emailAddress: user.primaryEmailAddress.emailAddress }
          : null,
      }
    : null;

  const showBootLoader = !isLoaded || (isSignedIn && !authReady && !hasRenderedAppRef.current);
  if (!showBootLoader) {
    hasRenderedAppRef.current = true;
  }

  if (showBootLoader) {
    return (
      <SessionUserContext.Provider value={sessionUser}>
        <div className="grid min-h-[100dvh] place-items-center bg-[#eef4f6] px-4 text-sm text-[#64748b]">
          {isLoaded ? 'Preparing your session…' : 'Loading…'}
        </div>
      </SessionUserContext.Provider>
    );
  }

  return <SessionUserContext.Provider value={sessionUser}>{children}</SessionUserContext.Provider>;
}

export function ClerkSetupPage() {
  return (
    <main className="grid min-h-[100dvh] place-items-center bg-[#eef4f6] px-4">
      <div className="max-w-md rounded-xl bg-white p-7 text-center shadow-sm">
        <h1 className="text-2xl font-bold text-[#142a3d]">Clerk keys required</h1>
        <p className="mt-2 text-sm text-[#64748b]">
          Add a real <code>pk_test_...</code> publishable key and matching secret key to the package <code>.env</code> files, then restart the apps.
        </p>
        <Link href="/" className="mt-5 inline-flex rounded-md bg-[#147b69] px-4 py-2 text-sm font-semibold text-white">Back to home</Link>
      </div>
    </main>
  );
}
