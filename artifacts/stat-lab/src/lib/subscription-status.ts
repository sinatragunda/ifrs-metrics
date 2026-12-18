import { httpService } from '@/lib/http-service';
import type { WorkspaceAccessScope, WorkspacePermission } from '@/lib/workspace-permissions';
import {
  denyReason as workspaceDenyReason,
  highestAccessScope,
  normalizeAccessScope,
  scopeAllowsPermission,
  workspaceHasPermission,
} from '@/lib/workspace-permissions';
import type { WorkspaceRecord } from '@/lib/workspace-types';

export type UserSubscriptionStatus = {
  hasActiveSubscription: boolean;
  entitlement: string;
  /** Product-level scopes from GET /account `permissions` / subscriptionDetails. */
  permissions: WorkspaceAccessScope[];
  status: string;
  planName: string;
  planType: string;
  periodStart: string;
  periodEnd: string;
  graceUntil: string;
};

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function pickString(record: Record<string, unknown>, keys: string[], fallback = '') {
  for (const key of keys) {
    const value = record[key];
    if (typeof value === 'string' && value.trim()) return value.trim();
    if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  }
  return fallback;
}

function pickBoolean(record: Record<string, unknown>, keys: string[], fallback = false) {
  for (const key of keys) {
    const value = record[key];
    if (typeof value === 'boolean') return value;
    if (typeof value === 'string') {
      const normalized = value.trim().toLowerCase();
      if (normalized === 'true' || normalized === '1' || normalized === 'yes') return true;
      if (normalized === 'false' || normalized === '0' || normalized === 'no') return false;
    }
    if (typeof value === 'number') {
      if (value === 1) return true;
      if (value === 0) return false;
    }
  }
  return fallback;
}

function pickPermissions(record: Record<string, unknown>): WorkspaceAccessScope[] {
  const raw = record.permissions ?? record.permission ?? record.scopes ?? record.access_scopes;
  const list = Array.isArray(raw)
    ? raw
    : typeof raw === 'string' && raw.trim()
      ? raw.split(/[,|]/).map((part) => part.trim()).filter(Boolean)
      : [];

  const scopes: WorkspaceAccessScope[] = [];
  for (const item of list) {
    const scope = normalizeAccessScope(item);
    if (scope && !scopes.includes(scope)) scopes.push(scope);
  }
  return scopes;
}

export function normalizeSubscriptionStatus(payload: unknown): UserSubscriptionStatus {
  const root = asRecord(payload) || {};
  const nested = asRecord(root.subscriptionDetails)
    || asRecord(root.subscription_details)
    || asRecord(root.subscription)
    || root;

  // Permissions may live on subscriptionDetails or the /account root.
  const permissions = pickPermissions(nested);
  const rootPermissions = pickPermissions(root);
  const mergedPermissions = permissions.length ? permissions : rootPermissions;

  return {
    hasActiveSubscription: pickBoolean(nested, [
      'hasActiveSubscription',
      'has_active_subscription',
    ], pickBoolean(root, ['hasActiveSubscription', 'has_active_subscription'], false)),
    entitlement: pickString(nested, ['entitlement'], pickString(root, ['entitlement'], 'none')).toLowerCase(),
    permissions: mergedPermissions,
    status: pickString(nested, ['status'], pickString(root, ['status'], 'inactive')),
    planName: pickString(nested, ['planName', 'plan_name', 'plan'], ''),
    planType: pickString(nested, ['planType', 'plan_type'], ''),
    periodStart: pickString(nested, ['periodStart', 'period_start']),
    periodEnd: pickString(nested, ['periodEnd', 'period_end']),
    graceUntil: pickString(nested, ['graceUntil', 'grace_until']),
  };
}

/** Loads subscription gates from GET /account (called right after login). */
export async function fetchSubscriptionStatus() {
  const payload = await httpService.get('/account', {
    auth: true,
    notifyError: false,
    showLoading: false,
  });
  return normalizeSubscriptionStatus(payload);
}

export function isDemoSubscription(status: UserSubscriptionStatus | null | undefined) {
  return Boolean(status) && status!.hasActiveSubscription === false;
}

/**
 * Effective product scope from subscription `permissions`.
 * Only meaningful when hasActiveSubscription is true and permissions is non-empty.
 */
export function subscriptionMaxScope(
  status: UserSubscriptionStatus | null | undefined,
): WorkspaceAccessScope {
  if (!status?.hasActiveSubscription || !status.permissions.length) return 'viewer';
  return highestAccessScope(status.permissions, 'viewer');
}

export function isReadOnlyEntitlement(status: UserSubscriptionStatus | null | undefined) {
  if (!status) return false;
  if (!status.hasActiveSubscription) return true;
  return !subscriptionAllowsPermission(status, 'run');
}

/** Write/create — active sub plus permissions that include at least editor-level access. */
export function canMutateWithSubscription(status: UserSubscriptionStatus | null | undefined) {
  if (!status) return true; // unknown yet — don't lock the UI before the first fetch
  return subscriptionAllowsPermission(status, 'run');
}

/**
 * Product gate from GET /account subscription details:
 * - hasActiveSubscription false → nothing allowed
 * - hasActiveSubscription true → enable by `permissions` (viewer | editor | read_write | admin)
 */
export function subscriptionAllowsPermission(
  status: UserSubscriptionStatus | null | undefined,
  permission: WorkspacePermission,
): boolean {
  if (!status) return true;
  if (!status.hasActiveSubscription) return false;
  if (!status.permissions.length) return false;
  return scopeAllowsPermission(highestAccessScope(status.permissions, 'viewer'), permission);
}

export function effectiveHasPermission(
  workspace: Pick<WorkspaceRecord, 'accessScope'> | null | undefined,
  permission: WorkspacePermission,
  status: UserSubscriptionStatus | null | undefined,
): boolean {
  if (!subscriptionAllowsPermission(status, permission)) return false;
  return workspaceHasPermission(workspace, permission);
}

export function effectiveDenyReason(
  permission: WorkspacePermission,
  status: UserSubscriptionStatus | null | undefined,
): string {
  if (status && !status.hasActiveSubscription) {
    return 'Your account is in demo mode with no active subscription. Choose a plan to unlock this action.';
  }
  if (status && status.hasActiveSubscription && !subscriptionAllowsPermission(status, permission)) {
    return 'Your subscription permissions do not include this action. Upgrade your plan or ask for a higher entitlement.';
  }
  return workspaceDenyReason(permission);
}
