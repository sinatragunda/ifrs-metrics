import { basePath } from '@/auth/clerk-config';
import { clearClientStores, type ClearClientStoresOptions } from '@/auth/clear-client-stores';
import { httpService } from '@/lib/http-service';

type SignOutFn = (options?: { redirectUrl?: string }) => Promise<unknown> | unknown;

export function defaultSignOutRedirectUrl() {
  return `${window.location.origin}${basePath}/sign-in`;
}

const LOGOUT_URL = 'auth/logout';

/** Notifies backend logout, clears all client stores, then runs Clerk sign-out. */
export async function signOutAndClearTokens(
  signOut: SignOutFn,
  redirectUrl: string = defaultSignOutRedirectUrl(),
  clearOptions?: ClearClientStoresOptions,
) {
  const sessionId = httpService.currentSessionId;
  if (sessionId) {
    try {
      await httpService.post(
        LOGOUT_URL,
        { session_id: sessionId },
        { notifyError: false, showLoading: false },
      );
    } catch {
      // Still sign out locally even if backend logout fails.
    }
  }

  clearClientStores(clearOptions);
  await signOut({ redirectUrl });
}
