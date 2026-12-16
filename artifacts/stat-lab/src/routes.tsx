import { ClerkProvider } from '@clerk/react';
import { Route, Switch, useLocation } from 'wouter';
import { HttpAuthDialog } from '@/components/HttpAuthDialog';
import NotFound from '@/pages/not-found';
import IfrsMetrics from '@/pages/IfrsMetrics';
import LoansDepositsLanding from '@/pages/LoansDepositsLanding';
import { MarketplacePage } from '@/marketplace';
import { ClerkSessionBridge, ClerkSetupPage, HomeRedirect, SignInPage, SignUpPage } from '@/auth/AuthPages';
import { basePath, clerkAppearance, clerkProxyUrl, clerkPubKey } from '@/auth/clerk-config';
import { SessionUserContext } from '@/auth/session';
import { shouldSuppressClerkNavigation } from '@/lib/http-auth-store';
import { AccountBillingRoute, AccountRoute } from '@/pages/AccountPages';
import { AccountBillingInvoiceRoute } from '@/pages/BillingInvoicePage';
import { CheckoutReviewPage } from '@/pages/CheckoutReviewPage';
import { ConfirmInvitationPage } from '@/pages/ConfirmInvitation';
import { PaymentConfirmedPage } from '@/pages/PaymentConfirmedPage';
import { PaymentsForwardPage } from '@/pages/PaymentsForwardPage';
import { SoftwareVersionsPage } from '@/pages/SoftwareVersions';
import { UserAuditRoute } from '@/pages/UserAudit';
import { WorkspaceAppRoute } from '@/pages/Workspace';
import { WorkspaceWelcomePage } from '@/pages/WorkspaceWelcome';
import  {SignUpComplete} from  '@/pages/SignupComplete';

export function LocalRoutes() {
  return (
    <SessionUserContext.Provider value={null}>
      <Switch>
        <Route path="/" component={IfrsMetrics}/>
        <Route path="/ifrs" component={IfrsMetrics}/>
        <Route path="/loans-deposits/marketplace" component={MarketplacePage}/>
        <Route path="/loans-deposits" component={LoansDepositsLanding}/>
        <Route path="/workspace/welcome" component={WorkspaceWelcomePage}/>
        <Route path="/workspace/*?" component={WorkspaceAppRoute}/>
        <Route path="/confirm_invitation" component={ConfirmInvitationPage}/>
        <Route path="/payments" component={PaymentsForwardPage}/>
        <Route path="/payment-confirmed" component={ClerkSetupPage}/>
        <Route path="/software_versions" component={SoftwareVersionsPage}/>
        <Route path="/account/billing/:invoiceId" component={ClerkSetupPage}/>
        <Route path="/account/billing" component={ClerkSetupPage}/>
        <Route path="/account/audit" component={ClerkSetupPage}/>
        <Route path="/account" component={ClerkSetupPage}/>
        <Route path="/checkout" component={ClerkSetupPage}/>
        <Route path="/sign-in/*?" component={ClerkSetupPage}/>
        <Route path="/sign-up/*?" component={ClerkSetupPage}/>
        <Route path="/sign-up-complete" component={SignUpComplete}/>
        <Route component={NotFound}/>
      </Switch>
    </SessionUserContext.Provider>
  );
}

export function ClerkRoutes() {
  const [location, setLocation] = useLocation();
  const stripBase = (path: string) => {
    try {
      // Clerk may pass absolute URLs (e.g. after dialog sign-in).
      if (path.startsWith('http://') || path.startsWith('https://')) {
        const url = new URL(path);
        path = `${url.pathname}${url.search}${url.hash}`;
      }
    } catch {
      // keep path as-is
    }
    return basePath && path.startsWith(basePath) ? path.slice(basePath.length) || '/' : path;
  };
  const navigateIfNeeded = (to: string, replace = false) => {
    // Login popup: never follow Clerk redirects (e.g. to /workspace) — token + close only.
    if (shouldSuppressClerkNavigation()) return;
    const next = stripBase(to);
    const current = `${location}${window.location.search}${window.location.hash}`;
    if (next === location || next === current || next === `${location}${window.location.search}`) return;
    // After OTP, Clerk may try /workspace — keep tryPlan users on checkout instead.
    const onAuthRoute = location.startsWith('/sign-in') || location.startsWith('/sign-up');
    const onPaymentConfirmed = location.startsWith('/payment-confirmed');
    const toCheckout = next === '/checkout' || next.startsWith('/checkout?');
    if (toCheckout) {
      if (replace) setLocation(next, { replace: true });
      else setLocation(next);
      return;
    }
    const toWorkspace = next === '/workspace' || next.startsWith('/workspace?') || next.startsWith('/workspace/');
    // Allow post-login handoff from auth routes and payment confirmation.
    if (!onAuthRoute && !onPaymentConfirmed && toWorkspace && !next.startsWith('/workspace/welcome')) return;
    if (replace) setLocation(next, { replace: true });
    else setLocation(next);
  };
  return <ClerkProvider
    publishableKey={clerkPubKey}
    proxyUrl={clerkProxyUrl}
    appearance={clerkAppearance}
    signInUrl={`${basePath}/sign-in`}
    signUpUrl={`${basePath}/sign-up`}
    localization={{signIn:{start:{title:'Welcome back',subtitle:'Sign in to access your IFRS Metrics Workspace'}},signUp:{start:{title:'Create your account',subtitle:'Save and track your IFRS Metrics Workspace projects'}}}}
    routerPush={(to) => navigateIfNeeded(to, false)}
    routerReplace={(to) => navigateIfNeeded(to, true)}
  >
    <ClerkSessionBridge>
      <HttpAuthDialog />
      <Switch>
        <Route path="/" component={HomeRedirect}/>
        <Route path="/ifrs" component={IfrsMetrics}/>
        <Route path="/loans-deposits/marketplace" component={MarketplacePage}/>
        <Route path="/loans-deposits" component={LoansDepositsLanding}/>
        <Route path="/workspace/welcome" component={WorkspaceWelcomePage}/>
        <Route path="/workspace/*?" component={WorkspaceAppRoute}/>
        <Route path="/confirm_invitation" component={ConfirmInvitationPage}/>
        <Route path="/payments" component={PaymentsForwardPage}/>
        <Route path="/payment-confirmed" component={PaymentConfirmedPage}/>
        <Route path="/software_versions" component={SoftwareVersionsPage}/>
        <Route path="/account/billing/:invoiceId" component={AccountBillingInvoiceRoute}/>
        <Route path="/account/billing" component={AccountBillingRoute}/>
        <Route path="/account/audit" component={UserAuditRoute}/>
        <Route path="/account" component={AccountRoute}/>
        <Route path="/checkout" component={CheckoutReviewPage}/>
        <Route path="/sign-in/*?" component={SignInPage}/>
        <Route path="/sign-up/*?" component={SignUpPage}/>
        <Route path="/sign-up-complete" component={SignUpComplete}/>
        <Route component={NotFound}/>
      </Switch>
    </ClerkSessionBridge>
  </ClerkProvider>;
}
