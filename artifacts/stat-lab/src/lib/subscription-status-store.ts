import { useSyncExternalStore } from 'react';
import {
  fetchSubscriptionStatus,
  type UserSubscriptionStatus,
} from '@/lib/subscription-status';

type Snapshot = {
  status: UserSubscriptionStatus | null;
  loading: boolean;
  error: string;
  loaded: boolean;
};

let snapshot: Snapshot = {
  status: null,
  loading: false,
  error: '',
  loaded: false,
};

const listeners = new Set<() => void>();
let inFlight: Promise<UserSubscriptionStatus | null> | null = null;

function emit() {
  for (const listener of listeners) listener();
}

function setSnapshot( partial: Partial<Snapshot>) {
  snapshot = { ...snapshot, ...partial };
  emit();
}

export function getSubscriptionStatusSnapshot() {
  return snapshot;
}

export function subscribeSubscriptionStatus(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function clearSubscriptionStatus() {
  inFlight = null;
  setSnapshot({
    status: null,
    loading: false,
    error: '',
    loaded: false,
  });
}

export async function refreshSubscriptionStatus() {
  if (inFlight) return inFlight;

  setSnapshot({ loading: true, error: '' });
  inFlight = fetchSubscriptionStatus()
    .then((status) => {
      setSnapshot({
        status,
        loading: false,
        error: '',
        loaded: true,
      });
      return status;
    })
    .catch((err) => {
      const message = err instanceof Error
        ? err.message.replace(/^HTTP\s+/, '')
        : 'Could not load subscription status.';
      setSnapshot({
        status: null,
        loading: false,
        error: message,
        loaded: true,
      });
      return null;
    })
    .finally(() => {
      inFlight = null;
    });

  return inFlight;
}

export function useSubscriptionStatus() {
  return useSyncExternalStore(
    subscribeSubscriptionStatus,
    getSubscriptionStatusSnapshot,
    getSubscriptionStatusSnapshot,
  );
}
