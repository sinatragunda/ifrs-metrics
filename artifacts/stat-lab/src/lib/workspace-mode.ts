const COOKIE_NAME = 'ifrs_workspace_mode';

declare global {
  interface Window {
    __IFRS_WORKSPACE_MODE__?: boolean;
  }
}

function readCookie(name: string): string | null {
  try {
    const match = document.cookie.match(new RegExp(`(?:^|; )${name}=([^;]*)`));
    return match ? decodeURIComponent(match[1]) : null;
  } catch {
    return null;
  }
}

/** Persist mode for client-side navigations after the gateway sets the header once. */
export function persistWorkspaceMode(enabled: boolean) {
  try {
    if (enabled) {
      document.cookie = `${COOKIE_NAME}=1; Path=/; SameSite=Lax`;
    } else {
      document.cookie = `${COOKIE_NAME}=0; Path=/; Max-Age=0; SameSite=Lax`;
    }
  } catch {
    // ignore
  }
  window.__IFRS_WORKSPACE_MODE__ = enabled;
}

/**
 * Workspace welcome mode is on when:
 * - edge/gateway sent `X-Workspace-Mode: true` (cookie / window flag), or
 * - local `VITE_WORKSPACE_MODE=true` (used when no cookie was set).
 * Explicit cookie false turns it off even if the env var is true.
 */
export function isWorkspaceMode(): boolean {
  const cookie = readCookie(COOKIE_NAME);
  if (cookie === '1' || cookie === 'true') return true;
  if (cookie === '0' || cookie === 'false') return false;

  if (typeof window !== 'undefined' && typeof window.__IFRS_WORKSPACE_MODE__ === 'boolean') {
    return window.__IFRS_WORKSPACE_MODE__;
  }

  const fromEnv = String(import.meta.env.VITE_WORKSPACE_MODE ?? '').trim().toLowerCase();
  return fromEnv === '1' || fromEnv === 'true';
}
