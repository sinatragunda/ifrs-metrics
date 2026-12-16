import { clearHttpError } from '@/lib/http-error-store';
import { rejectHttpAuth } from '@/lib/http-auth-store';
import { clearProjectFileCache } from '@/lib/project-file-cache';
import { clearStatusPopup } from '@/lib/status-popup-store';
import { clearSubscriptionStatus } from '@/lib/subscription-status-store';
import { httpService } from '@/lib/http-service';
import { INVITES_STORAGE_KEY } from '@/lib/project-access';
import { clearInvitationMember } from '@/lib/workspace-members';
import {
  CHECKOUT_RETURN_KEY,
  LEGACY_LAB_CHECKOUT_KEY,
  LEGACY_MARKETPLACE_CART_KEY,
  MARKETPLACE_CART_KEY,
} from '@/marketplace/storage';

const LOCAL_STORAGE_KEYS = [
  'statlab-projects-v1',
  'statlab-workspace-v1',
  'ifrs-lab-sidebar-collapsed',
  INVITES_STORAGE_KEY,
] as const;

const SESSION_STORAGE_KEYS = [
  MARKETPLACE_CART_KEY,
  LEGACY_MARKETPLACE_CART_KEY,
  LEGACY_LAB_CHECKOUT_KEY,
  CHECKOUT_RETURN_KEY,
] as const;

function removeKeys(storage: Storage, keys: readonly string[]) {
  for (const key of keys) {
    try {
      storage.removeItem(key);
    } catch {
      // Ignore quota / privacy-mode failures; best-effort wipe.
    }
  }
}

export type ClearClientStoresOptions = {
  /** Keep invitation accept payload (used when signing out to create an invited account). */
  preserveInvitation?: boolean;
};

/** Wipes persisted and in-memory client state so the next user starts clean. */
export function clearClientStores(options: ClearClientStoresOptions = {}) {
  removeKeys(localStorage, LOCAL_STORAGE_KEYS);
  removeKeys(sessionStorage, SESSION_STORAGE_KEYS);
  if (!options.preserveInvitation) {
    clearInvitationMember();
  }
  httpService.clearAuthToken();
  clearSubscriptionStatus();
  clearHttpError();
  clearStatusPopup();
  rejectHttpAuth(new Error('Signed out'));
  void clearProjectFileCache();
}
