type Listener = (open: boolean) => void;

let isOpen = false;
/** Blocks Clerk router redirects for the in-page login popup (including briefly after close). */
let blockClerkNavigation = false;
let unblockTimer: ReturnType<typeof setTimeout> | null = null;
let pendingPromise: Promise<void> | null = null;
let resolvePending: (() => void) | null = null;
let rejectPending: ((reason?: unknown) => void) | null = null;
const listeners = new Set<Listener>();

function emit() {
  for (const listener of listeners) listener(isOpen);
}

function clearUnblockTimer() {
  if (unblockTimer != null) {
    clearTimeout(unblockTimer);
    unblockTimer = null;
  }
}

export function isHttpAuthOpen() {
  return isOpen;
}

/** True while the login popup owns navigation (open, or just closed after a successful sign-in). */
export function shouldSuppressClerkNavigation() {
  return isOpen || blockClerkNavigation;
}

export function subscribeHttpAuth(listener: Listener) {
  listeners.add(listener);
  listener(isOpen);
  return () => {
    listeners.delete(listener);
  };
}

function isPaymentConfirmedPath() {
  try {
    const path = window.location.pathname || '';
    return path.includes('/payment-confirmed');
  } catch {
    return false;
  }
}

export function requestHttpAuth() {
  // Payment confirmation embeds its own sign-in — never open the global popup there.
  if (isPaymentConfirmedPath()) {
    return Promise.reject(new Error('Sign in on this page to continue.'));
  }
  if (pendingPromise) return pendingPromise;
  clearUnblockTimer();
  isOpen = true;
  blockClerkNavigation = true;
  emit();
  pendingPromise = new Promise<void>((resolve, reject) => {
    resolvePending = resolve;
    rejectPending = reject;
  });
  return pendingPromise;
}

export function resolveHttpAuth() {
  if (!pendingPromise) {
    isOpen = false;
    emit();
    return;
  }
  isOpen = false;
  // Keep blocking Clerk redirects until after the waiting request retries.
  blockClerkNavigation = true;
  clearUnblockTimer();
  unblockTimer = setTimeout(() => {
    blockClerkNavigation = false;
    unblockTimer = null;
  }, 2500);
  const resolve = resolvePending;
  pendingPromise = null;
  resolvePending = null;
  rejectPending = null;
  emit();
  resolve?.();
}

export function rejectHttpAuth(reason?: unknown) {
  if (!pendingPromise) {
    isOpen = false;
    blockClerkNavigation = false;
    clearUnblockTimer();
    emit();
    return;
  }
  isOpen = false;
  blockClerkNavigation = false;
  clearUnblockTimer();
  const reject = rejectPending;
  pendingPromise = null;
  resolvePending = null;
  rejectPending = null;
  emit();
  reject?.(reason);
}
