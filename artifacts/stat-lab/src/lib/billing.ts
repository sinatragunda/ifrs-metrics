import { httpService } from '@/lib/http-service';

export type BillingHistoryRow = {
  id: string;
  invoiceNumber: string;
  totalAmount: number;
  currency: string;
  status: string;
  paidAt: string;
  planName: string;
};

export type BillingInvoiceLine = {
  id: string;
  description: string;
  quantity: number;
  unitPrice: number;
  amount: number;
  taxId: string;
  subscriptionId: string;
};

export type BillingSubscription = {
  id: string;
  status: string;
  periodStart: string;
  periodEnd: string;
  graceUntil: string;
  canceledAt: string;
  externalSubscriptionId: string;
  eventId: string;
  planId: string;
};

export type BillingPlan = {
  id: string;
  name: string;
  type: string;
  durationDays: number;
};

export type BillingPayment = {
  id: string;
  amount: number;
  status: string;
  method: string;
  providerRef: string;
  failureReason: string;
  attemptedAt: string;
};

export type BillingInvoiceDetail = {
  id: string;
  invoiceNumber: string;
  checkoutId: string;
  totalAmount: number;
  tax: number;
  currency: string;
  status: string;
  issuedOn: string;
  dueOn: string;
  planName: string;
  planType: string;
  subscriptionStatus: string;
  paymentStatus: string;
  paidAt: string;
  lines: BillingInvoiceLine[];
  subscriptions: BillingSubscription[];
  plans: BillingPlan[];
  payments: BillingPayment[];
};

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function asList(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

function pickString(record: Record<string, unknown>, keys: string[], fallback = '') {
  for (const key of keys) {
    const value = record[key];
    if (typeof value === 'string' && value.trim()) return value.trim();
    if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  }
  return fallback;
}

function pickNumber(record: Record<string, unknown>, keys: string[], fallback = 0) {
  for (const key of keys) {
    const value = record[key];
    if (typeof value === 'number' && Number.isFinite(value)) return value;
    if (typeof value === 'string' && value.trim()) {
      const parsed = Number.parseFloat(value.replace(/[^0-9.-]/g, ''));
      if (Number.isFinite(parsed)) return parsed;
    }
  }
  return fallback;
}

function listFromPayload(payload: unknown): unknown[] {
  if (Array.isArray(payload)) return payload;
  const root = asRecord(payload);
  if (!root) return [];
  for (const key of ['history', 'invoices', 'items', 'data', 'results', 'billingHistory', 'billing_history']) {
    const value = root[key];
    if (Array.isArray(value)) return value;
  }
  return [];
}

export function formatBillingMoney(amount: number, currency = 'USD') {
  try {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: currency || 'USD',
    }).format(amount);
  } catch {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
    }).format(amount);
  }
}

export function formatBillingDate(value: string | null | undefined) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export function formatBillingDateTime(value: string | null | undefined) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatPlanName(value: string | null | undefined) {
  if (!value) return '—';
  return value
    .replace(/[_-]+/g, ' ')
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

export function normalizeBillingHistoryRow(item: unknown, index: number): BillingHistoryRow | null {
  const record = asRecord(item);
  if (!record) return null;

  const invoiceNumber = pickString(record, [
    'invoiceNumber',
    'invoice_number',
  ]);
  if (!invoiceNumber) return null;

  return {
    id: pickString(record, ['id'], String(index + 1)),
    invoiceNumber,
    totalAmount: pickNumber(record, ['amount', 'totalAmount', 'total_amount', 'total']),
    currency: pickString(record, ['currency', 'currencyCode', 'currency_code'], 'USD'),
    status: pickString(record, ['status'], 'Recorded'),
    paidAt: pickString(record, ['paidAt', 'paid_at', 'issuedOn', 'issued_on']),
    planName: pickString(record, ['planName', 'plan_name', 'plan'], '—'),
  };
}

export function normalizeBillingHistory(payload: unknown): BillingHistoryRow[] {
  return listFromPayload(payload)
    .map((item, index) => normalizeBillingHistoryRow(item, index))
    .filter((row): row is BillingHistoryRow => Boolean(row));
}

function normalizeDetailLines(raw: unknown[]): BillingInvoiceLine[] {
  return raw
    .map((item, index) => {
      const line = asRecord(item);
      if (!line) return null;
      const quantity = pickNumber(line, ['quantity'], 1);
      const unitPrice = pickNumber(line, ['unit_price', 'unitPrice', 'amount', 'price']);
      const amount = pickNumber(line, ['amount', 'total'], quantity * unitPrice);
      return {
        id: pickString(line, ['id'], `line-${index + 1}`),
        description: pickString(line, ['description', 'name', 'planName', 'plan_name'], `Line ${index + 1}`),
        quantity,
        unitPrice,
        amount,
        taxId: pickString(line, ['tax_id', 'taxId']),
        subscriptionId: pickString(line, ['subscription', 'subscription_id', 'subscriptionId']),
      } satisfies BillingInvoiceLine;
    })
    .filter((line): line is BillingInvoiceLine => Boolean(line));
}

function normalizeSubscriptions(raw: unknown[]): BillingSubscription[] {
  return raw
    .map((item, index) => {
      const row = asRecord(item);
      if (!row) return null;
      return {
        id: pickString(row, ['id'], `sub-${index + 1}`),
        status: pickString(row, ['status'], '—'),
        periodStart: pickString(row, ['period_start', 'periodStart']),
        periodEnd: pickString(row, ['period_end', 'periodEnd']),
        graceUntil: pickString(row, ['grace_until', 'graceUntil']),
        canceledAt: pickString(row, ['canceled_at', 'canceledAt']),
        externalSubscriptionId: pickString(row, ['external_subscription_id', 'externalSubscriptionId']),
        eventId: pickString(row, ['event_id', 'eventId']),
        planId: pickString(row, ['plan', 'plan_id', 'planId']),
      } satisfies BillingSubscription;
    })
    .filter((row): row is BillingSubscription => Boolean(row));
}

function normalizePlans(raw: unknown[]): BillingPlan[] {
  return raw
    .map((item, index) => {
      const row = asRecord(item);
      if (!row) return null;
      return {
        id: pickString(row, ['id'], `plan-${index + 1}`),
        name: pickString(row, ['name'], '—'),
        type: pickString(row, ['type'], '—'),
        durationDays: pickNumber(row, ['duration_days', 'durationDays']),
      } satisfies BillingPlan;
    })
    .filter((row): row is BillingPlan => Boolean(row));
}

function normalizePayments(raw: unknown[]): BillingPayment[] {
  return raw
    .map((item, index) => {
      const row = asRecord(item);
      if (!row) return null;
      return {
        id: pickString(row, ['id'], `pay-${index + 1}`),
        amount: pickNumber(row, ['amount']),
        status: pickString(row, ['status'], '—'),
        method: pickString(row, ['method'], '—'),
        providerRef: pickString(row, ['provider_ref', 'providerRef']),
        failureReason: pickString(row, ['failure_reason', 'failureReason']),
        attemptedAt: pickString(row, ['attempted_at', 'attemptedAt', 'created_at', 'createdAt']),
      } satisfies BillingPayment;
    })
    .filter((row): row is BillingPayment => Boolean(row));
}

export function normalizeBillingInvoice(payload: unknown, invoiceNumberParam: string): BillingInvoiceDetail | null {
  const root = asRecord(payload);
  if (!root) return null;

  const nestedInvoice = asRecord(root.invoice);
  const lines = normalizeDetailLines(asList(root.lines));
  const subscriptions = normalizeSubscriptions(asList(root.subscriptions));
  const plans = normalizePlans(asList(root.plans));
  const payments = normalizePayments(asList(root.payments));

  const invoiceNumber = pickString(root, ['invoiceNumber', 'invoice_number'], '')
    || (nestedInvoice ? pickString(nestedInvoice, ['number', 'invoiceNumber', 'invoice_number'], '') : '')
    || invoiceNumberParam;

  const planName = plans[0]?.name
    || pickString(root, ['planName', 'plan_name'], '')
    || lines[0]?.description
    || '—';

  const paidAt = payments[0]?.attemptedAt
    || pickString(root, ['paidAt', 'paid_at', 'issuedOn', 'issued_on']);

  return {
    id: pickString(root, ['id'], nestedInvoice ? pickString(nestedInvoice, ['id']) : ''),
    invoiceNumber,
    checkoutId: pickString(root, ['checkoutId', 'checkout_id'], nestedInvoice ? pickString(nestedInvoice, ['checkout_id', 'checkoutId']) : ''),
    totalAmount: pickNumber(root, ['amount', 'totalAmount', 'total_amount'], nestedInvoice ? pickNumber(nestedInvoice, ['amount']) : 0),
    tax: pickNumber(root, ['tax'], nestedInvoice ? pickNumber(nestedInvoice, ['tax']) : 0),
    currency: pickString(root, ['currency'], nestedInvoice ? pickString(nestedInvoice, ['currency'], 'USD') : 'USD'),
    status: pickString(root, ['status'], nestedInvoice ? pickString(nestedInvoice, ['status'], 'Recorded') : 'Recorded'),
    issuedOn: pickString(root, ['issuedOn', 'issued_on'], nestedInvoice ? pickString(nestedInvoice, ['issued_on', 'issuedOn']) : ''),
    dueOn: pickString(root, ['dueOn', 'due_on'], nestedInvoice ? pickString(nestedInvoice, ['due_on', 'dueOn']) : ''),
    planName,
    planType: plans[0]?.type || pickString(root, ['planType', 'plan_type'], '—'),
    subscriptionStatus: subscriptions[0]?.status || pickString(root, ['subscriptionStatus', 'subscription_status'], '—'),
    paymentStatus: payments[0]?.status || pickString(root, ['paymentStatus', 'payment_status'], '—'),
    paidAt,
    lines,
    subscriptions,
    plans,
    payments,
  };
}

export async function fetchBillingHistory() {
  const payload = await httpService.get('/billing/history', {
    notifyError: true,
    showLoading: false,
  });
  return normalizeBillingHistory(payload);
}

/** Fetches invoice detail by invoice number: GET /billing/history/{invoiceNumber} */
export async function fetchBillingInvoice(invoiceNumber: string) {
  const payload = await httpService.get(`/billing/history/${encodeURIComponent(invoiceNumber)}`, {
    notifyError: true,
    showLoading: false,
  });
  return normalizeBillingInvoice(payload, invoiceNumber);
}

export type PaymentIntentDetail = {
  paymentIntentId: string;
  orderId: string;
  productId: string;
  buyerEmail: string;
  amount: number;
  currency: string;
  status: string;
  method: string;
  planName: string;
  paidAt: string;
  providerRef: string;
};

export function normalizePaymentIntent(
  payload: unknown,
  paymentIntentIdFallback = '',
): PaymentIntentDetail | null {
  const root = asRecord(payload);
  if (!root) return null;

  const nested = asRecord(root.payment)
    || asRecord(root.paymentIntent)
    || asRecord(root.payment_intent)
    || asRecord(root.data)
    || root;

  const paymentIntentId = pickString(nested, [
    'paymentIntentId',
    'payment_intent_id',
    'paymentIntent',
    'id',
    'provider_ref',
    'providerRef',
  ], paymentIntentIdFallback);

  return {
    paymentIntentId,
    orderId: pickString(nested, ['orderId', 'order_id', 'order']),
    productId: pickString(nested, ['productId', 'product_id', 'product']),
    buyerEmail: pickString(nested, ['buyerEmail', 'buyer_email', 'email', 'customerEmail', 'customer_email']),
    amount: pickNumber(nested, ['amount', 'totalAmount', 'total_amount', 'total', 'paidAmount', 'paid_amount']),
    currency: pickString(nested, ['currency', 'currencyCode', 'currency_code'], 'USD'),
    status: pickString(nested, ['status', 'paymentStatus', 'payment_status', 'redirect_status'], 'succeeded'),
    method: pickString(nested, ['method', 'paymentMethod', 'payment_method'], '—'),
    planName: pickString(nested, ['planName', 'plan_name', 'plan', 'productName', 'product_name'], '—'),
    paidAt: pickString(nested, [
      'paidAt',
      'paid_at',
      'attemptedAt',
      'attempted_at',
      'createdAt',
      'created_at',
      'confirmedAt',
      'confirmed_at',
    ]),
    providerRef: pickString(nested, ['providerRef', 'provider_ref'], paymentIntentId),
  };
}

/** GET /billing/payments/{payment_intent_id} — public payment confirmation lookup. */
export async function confirmPayment(referenceId: string ,payment_details : any) {
  const payload = await httpService.post(
    `/billing/confirm-payment/${encodeURIComponent(referenceId)}`,
    {
      auth: false,
      notifyError: false,
      showLoading: false,
      ...payment_details,
    },
  );
  return normalizePaymentIntent(payload, referenceId);
}
