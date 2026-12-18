import {useEffect, useRef, useState, type ReactNode, useCallback} from 'react';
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
import {
  clearSubscriptionStatus,
  refreshSubscriptionStatus,
} from '@/lib/subscription-status-store';
import {
  absoluteAppUrl,
  absoluteCheckoutUrlForTryPlan,
  checkoutPathForTryPlan,
  rememberTryPlan,
  resolveTryPlanId,
  seedTryPlanInCart,
} from '@/lib/try-plan';
import {
  buildInvitationUnsafeMetadata,
  readInvitationMember,
  readInvitationUnsafeMetadata,
  storeInvitationUnsafeMetadata,
} from '@/lib/workspace-members';
import '@/assets/styles/auth/SignUpPage.css';

function parseUnsafeMetadataParam(raw: string | null): Record<string, unknown> {
  if (!raw?.trim()) return {};
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    return parsed as Record<string, unknown>;
  } catch {
    return {};
  }
}

export function HomeRedirect() {
  // Only auto-route when a tryPlan checkout is pending; otherwise stay on home.
  const tryPlan = resolveTryPlanId();
  if (tryPlan) {
    return (
      <>
        <Show when="signed-in"><Redirect to={checkoutPathForTryPlan(tryPlan)} /></Show>
        <Show when="signed-out"><IfrsMetrics /></Show>
      </>
    );
  }
  return <IfrsMetrics />;
}

/** Absolute URL passed to Clerk (required after email OTP / verify links). */
function authRedirectUrl() {
  const params = new URLSearchParams(window.location.search);
  const returnTo = params.get('returnTo')?.trim() || '';
  if (returnTo === '/checkout' || returnTo === 'checkout') {
    const tryPlan = resolveTryPlanId();
    return tryPlan
      ? absoluteCheckoutUrlForTryPlan(tryPlan)
      : absoluteAppUrl('/checkout');
  }
  if (returnTo === '/sign-up-complete' || returnTo === 'sign-up-complete') {
    return absoluteAppUrl('/sign-up-complete');
  }
  const tryPlan = resolveTryPlanId();
  if (tryPlan) {
    seedTryPlanInCart(tryPlan);
    return absoluteCheckoutUrlForTryPlan(tryPlan);
  }
  return absoluteAppUrl('/workspace');
}

/** App path (no origin/basePath) for wouter Redirect after auth. */
function postAuthAppPath() {
  const tryPlan = resolveTryPlanId();
  if (tryPlan) {
    seedTryPlanInCart(tryPlan);
    return checkoutPathForTryPlan(tryPlan);
  }
  const params = new URLSearchParams(window.location.search);
  const returnTo = params.get('returnTo')?.trim() || '';
  if (returnTo === '/checkout' || returnTo === 'checkout') return '/checkout';
  if (returnTo === '/sign-up-complete' || returnTo === 'sign-up-complete') return '/sign-up-complete';
  return '/workspace';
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
      const ready = Boolean(token) || httpService.hasAuthToken;
      setTokenReady(ready);
      if (ready) void refreshSubscriptionStatus();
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
    return <Redirect to={postAuthAppPath()} />;
  }

  const tryPlanForSignUp = resolveTryPlanId();
  const signUpUrl = tryPlanForSignUp
    ? `${basePath}/sign-up?tryPlan=${encodeURIComponent(tryPlanForSignUp)}`
    : `${basePath}/sign-up`;

  return (
    <div className="su-page">
      <div className="su-atmosphere" aria-hidden="true" />
      <div className="su-layout su-layout-signin">
        <aside className="su-shot su-side-left" aria-label="Data safety">
          <div className="su-shot-chrome">
            <span className="su-shot-dots" />
            <span className="su-shot-title">Privacy</span>
          </div>
          <div className="su-shot-body">
            <span className="su-shot-chip">Your data is safe</span>
            <h2 className="su-shot-heading">Protected while you work</h2>
            <p className="su-shot-copy">
              Files and calculations stay in your workspace session — we don’t sell or share your data.
            </p>
            <ul className="su-shot-list">
              <li>Browser-bound workspace access</li>
              <li>Encrypted account authentication</li>
              <li>You control who you invite</li>
            </ul>
          </div>
        </aside>

        <div className="su-center">
          <SignIn
            routing="path"
            path={`${basePath}/sign-in`}
            signUpUrl={signUpUrl}
            forceRedirectUrl={redirect}
            fallbackRedirectUrl={redirect}
            signUpForceRedirectUrl={redirect}
          />
        </div>
      </div>
    </div>
  );
}

export function SignUpPage() {
  const search = useSearch();
  const { isLoaded, isSignedIn } = useAuth();
  const { signOut } = useClerk();
  const tryPlanId = resolveTryPlanId(search);
  const redirect = authRedirectUrl();
  const params = new URLSearchParams(search);
  const fromInvitation = params.get('fromInvitation') === '1';
  const tryPlan = tryPlanId
    ? pricingPlans.find((plan) => plan.id === tryPlanId) ?? null
    : null;
  const invitation = readInvitationMember();
  const emailFromQuery = params.get('email')?.trim() || '';
  const emailAddress = invitation?.email || emailFromQuery || undefined;

  // fromInvitation=1 → always set invitation unsafeMetadata for Clerk SignUp
  // (URL may only have fromInvitation + email after remounts).
  const queryUnsafeMetadata = parseUnsafeMetadataParam(params.get('unsafe_metadata'));
  const storedUnsafeMetadata = readInvitationUnsafeMetadata() || {};
  const invitationId = String(
    queryUnsafeMetadata.invitation_id
      || storedUnsafeMetadata.invitation_id
      || invitation?.invitationId
      || '',
  ).trim();
  const unsafeMetadata = fromInvitation
    ? {
        ...buildInvitationUnsafeMetadata(invitationId || undefined),
        ...storedUnsafeMetadata,
        ...queryUnsafeMetadata,
      }
    : {
        ...storedUnsafeMetadata,
        ...queryUnsafeMetadata,
      };
  const hasUnsafeMetadata = Object.keys(unsafeMetadata).length > 0;

  useEffect(() => {
    if (!tryPlanId) return;
    rememberTryPlan(tryPlanId);
    seedTryPlanInCart(tryPlanId);
  }, [tryPlanId]);

  useEffect(() => {
    if (!fromInvitation) return;
    storeInvitationUnsafeMetadata(unsafeMetadata);
  }, [fromInvitation, search]);

  useEffect(() => {
    if (!isLoaded || !fromInvitation || !isSignedIn) return;
    // Clerk refuses to render <SignUp /> while signed in and sends users to Home (/workspace).
    // Invitation accept needs a fresh sign-up for the invited email.
    const next = new URLSearchParams({ fromInvitation: '1' });
    if (emailAddress) next.set('email', emailAddress);
    const returnTo = params.get('returnTo')?.trim();
    if (returnTo) next.set('returnTo', returnTo);
    void signOutAndClearTokens(
      signOut,
      `${window.location.origin}${basePath}/sign-up?${next}`,
      { preserveInvitation: true },
    );
  }, [isLoaded, fromInvitation, isSignedIn, signOut, emailAddress, search]);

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
    return <Redirect to={postAuthAppPath()} />;
  }

  const signInUrl = tryPlanId
    ? `${basePath}/sign-in?tryPlan=${encodeURIComponent(tryPlanId)}`
    : `${basePath}/sign-in`;

  return (
    <div className="su-page">
      <div className="su-atmosphere" aria-hidden="true" />
      <div className="su-layout">
        <aside className="su-shot su-side-left" aria-label="Data safety">
          <div className="su-shot-chrome">
            <span className="su-shot-dots" />
            <span className="su-shot-title">Privacy</span>
          </div>
          <div className="su-shot-body">
            <span className="su-shot-chip">Your data is safe</span>
            <h2 className="su-shot-heading">Protected while you work</h2>
            <p className="su-shot-copy">
              Files and calculations stay in your workspace session — we don’t sell or share your data.
            </p>
            <ul className="su-shot-list">
              <li>Browser-bound workspace access</li>
              <li>Encrypted account authentication</li>
              <li>You control who you invite</li>
            </ul>
          </div>
        </aside>

        <div className="su-center">
          <SignUp
            key={`${emailAddress || tryPlanId || 'sign-up'}:${fromInvitation ? 'invite' : 'plain'}`}
            routing="path"
            path={`${basePath}/sign-up`}
            signInUrl={signInUrl}
            forceRedirectUrl={redirect}
            fallbackRedirectUrl={redirect}
            unsafeMetadata={fromInvitation || hasUnsafeMetadata ? unsafeMetadata : undefined}
            signInForceRedirectUrl={redirect}
            initialValues={emailAddress ? { emailAddress } : undefined}
          />
        </div>

        <aside className="su-shot su-side-right" aria-label="Create account">
          <div className="su-shot-chrome">
            <span className="su-shot-dots" />
            <span className="su-shot-title">Next step</span>
          </div>
          <div className="su-shot-body">
            <span className="su-shot-chip">Before you continue</span>
            <h2 className="su-shot-heading">Create your account</h2>
            <p className="su-shot-copy">
              Register first so we can save your workspace, plan, and checkout securely.
            </p>
            {tryPlan ? (
              <div className="su-shot-note">
                Continuing with {tryPlan.title}
                {typeof tryPlan.prices?.fortnight === 'number'
                  ? ` · from $${tryPlan.prices.fortnight.toFixed(2)}`
                  : ''}
              </div>
            ) : (
              <div className="su-shot-note">
                Once you’re signed up, you can pick a plan and open the lab.
              </div>
            )}
          </div>
        </aside>
      </div>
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
    httpService.setTokenGetter(() => getToken({template :'ifrs-metrics-dev'}));
    if (sessionId) httpService.setSessionId(sessionId);
  } else if (isLoaded && !isSignedIn && !isHttpAuthOpen()) {
    // While the auth dialog is open we may briefly be signed out; do not wipe tokens
    // that the dialog / retry flow is about to replace.
    httpService.clearAuthToken();
    clearSubscriptionStatus();
  }

    const getTemplateToken = useCallback(
        (options) => getToken({ ...options, template: 'ifrs-metrics-dev' }),
        [getToken]
    );

  useEffect(() => {
    if (!isLoaded) {
      setAuthReady(false);
      return;
    }
    if (!isSignedIn) {
      if (!isHttpAuthOpen()) {
        httpService.clearAuthToken();
      }
      clearSubscriptionStatus();
      setAuthReady(true);
      return;
    }

    let cancelled = false;
    // Only block first paint on token bind — keep the mounted tree during re-auth.
    if (!hasRenderedAppRef.current) {
      setAuthReady(false);
    }

    void bindHttpServiceAuth(getTemplateToken, { sessionId }).then((token) => {
      if (cancelled) return;
      const ready = Boolean(token) || httpService.hasAuthToken;
      setAuthReady(ready);
      if (ready) {
        void refreshSubscriptionStatus();
      }
    });

    return () => {
      cancelled = true;
    };
  }, [getToken, isLoaded, isSignedIn, sessionId, getTemplateToken]);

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
