type Listener = (open: boolean) => void;

let isOpen = false;
let pendingPromise: Promise<void> | null = null;
let resolvePending: (() => void) | null = null;
let rejectPending: ((reason?: unknown) => void) | null = null;
const listeners = new Set<Listener>();

function emit() {
  for (const listener of listeners) listener(isOpen);
}

export function subscribeHttpAuth(listener: Listener) {
  listeners.add(listener);
  listener(isOpen);
  return () => {
    listeners.delete(listener);
  };
}

export function requestHttpAuth() {
  if (pendingPromise) return pendingPromise;
  isOpen = true;
  emit();
  pendingPromise = new Promise<void>((resolve, reject) => {
    resolvePending = resolve;
    rejectPending = reject;
  });
  return pendingPromise;
}

export function resolveHttpAuth() {
  if (!pendingPromise) return;
  isOpen = false;
  const resolve = resolvePending;
  pendingPromise = null;
  resolvePending = null;
  rejectPending = null;
  emit();
  resolve?.();
}

export function rejectHttpAuth(reason?: unknown) {
  if (!pendingPromise) return;
  isOpen = false;
  const reject = rejectPending;
  pendingPromise = null;
  resolvePending = null;
  rejectPending = null;
  emit();
  reject?.(reason);
}
