import { httpService } from '@/lib/http-service';

export type AccountUserDetails = {
  active: boolean;
  clerkUserId: string;
  displayName: string;
  email: string;
  userType: string;
  username: string;
};

export type AccountSubscriptionDetails = {
  hasActiveSubscription: boolean;
  status: string;
  entitlement: string;
  permissions: string[];
  planName: string;
  planType: string;
  periodStart: string;
  periodEnd: string;
  graceUntil: string;
  subscriptionId: string;
  planId: string;
  durationDays: number;
};

export type AccountPayload = {
  userDetails: AccountUserDetails;
  subscription: AccountSubscriptionDetails;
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

function pickNumber(record: Record<string, unknown>, keys: string[], fallback = 0) {
  for (const key of keys) {
    const value = record[key];
    if (typeof value === 'number' && Number.isFinite(value)) return value;
    if (typeof value === 'string' && value.trim()) {
      const parsed = Number.parseFloat(value);
      if (Number.isFinite(parsed)) return parsed;
    }
  }
  return fallback;
}

function normalizeUserDetails(value: unknown): AccountUserDetails {
  const record = asRecord(value) || {};
  return {
    active: pickBoolean(record, ['active'], false),
    clerkUserId: pickString(record, ['clerk_user_id', 'clerkUserId', 'clerkAuthId']),
    displayName: pickString(record, ['display_name', 'displayName', 'name', 'full_name', 'fullName']),
    email: pickString(record, ['email', 'primaryEmail', 'primary_email']),
    userType: pickString(record, ['user_type', 'userType']),
    username: pickString(record, ['username', 'user_name']),
  };
}

function normalizeSubscriptionDetails(value: unknown): AccountSubscriptionDetails {
  const record = asRecord(value) || {};
  const nestedSubscription = asRecord(record.subscription);
  const nestedPlan = asRecord(record.plan);

  const planName = pickString(record, ['planName', 'plan_name'], '')
    || (nestedPlan ? pickString(nestedPlan, ['name'], '') : '')
    || 'No active subscription';

  const planType = pickString(record, ['planType', 'plan_type'], '')
    || (nestedPlan ? pickString(nestedPlan, ['type'], '') : '');

  const status = pickString(record, ['status'], '')
    || (nestedSubscription ? pickString(nestedSubscription, ['status'], '') : '')
    || 'inactive';

  const permissionsRaw = record.permissions ?? record.permission ?? record.scopes;
  const permissions = Array.isArray(permissionsRaw)
    ? permissionsRaw.map((item) => String(item).trim()).filter(Boolean)
    : typeof permissionsRaw === 'string' && permissionsRaw.trim()
      ? permissionsRaw.split(/[,|]/).map((part) => part.trim()).filter(Boolean)
      : [];

  return {
    hasActiveSubscription: pickBoolean(record, [
      'hasActiveSubscription',
      'has_active_subscription',
    ], false),
    status,
    entitlement: pickString(record, ['entitlement'], '—'),
    permissions,
    planName,
    planType,
    periodStart: pickString(record, ['periodStart', 'period_start'], '')
      || (nestedSubscription ? pickString(nestedSubscription, ['period_start', 'periodStart']) : ''),
    periodEnd: pickString(record, ['periodEnd', 'period_end'], '')
      || (nestedSubscription ? pickString(nestedSubscription, ['period_end', 'periodEnd']) : ''),
    graceUntil: pickString(record, ['graceUntil', 'grace_until'], '')
      || (nestedSubscription ? pickString(nestedSubscription, ['grace_until', 'graceUntil']) : ''),
    subscriptionId: nestedSubscription ? pickString(nestedSubscription, ['id']) : '',
    planId: nestedPlan ? pickString(nestedPlan, ['id']) : '',
    durationDays: nestedPlan ? pickNumber(nestedPlan, ['duration_days', 'durationDays']) : 0,
  };
}

export function normalizeAccountPayload(payload: unknown): AccountPayload {
  const root = asRecord(payload) || {};
  return {
    userDetails: normalizeUserDetails(root.userDetails ?? root.user_details ?? root.user),
    subscription: normalizeSubscriptionDetails(
      root.subscriptionDetails
        ?? root.subscription_details
        ?? root.subscription
        ?? root.subscriptions,
    ),
  };
}

export async function fetchAccount() {
  const payload = await httpService.get('/account', {
    notifyError: true,
    showLoading: false,
  });
  return normalizeAccountPayload(payload);
}
