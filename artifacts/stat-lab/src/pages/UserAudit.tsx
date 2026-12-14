import { useEffect, useMemo, useState } from 'react';
import { Show, useUser } from '@clerk/react';
import { ClipboardList, RefreshCw } from 'lucide-react';
import { Link, Redirect } from 'wouter';
import { UserAccountMenu } from '@/components/UserAccountMenu';
import { httpService } from '@/lib/http-service';

const SESSION_AUDITS_API_URL = 'users/session-audits';

export type UserSessionAuditRow = {
  id?: number | string;
  userId: number;
  username: string;
  email: string;
  displayName: string;
  clerkAuthId: string;
  loggedInAt: string;
  endTime: string | null;
};

type SessionAuditsResponse = {
  userAudits: UserSessionAuditRow[];
  inviteesAudits: UserSessionAuditRow[];
};

type AuditTab = 'own' | 'invitees';

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function pickString(record: Record<string, unknown>, keys: string[]) {
  for (const key of keys) {
    const value = record[key];
    if (typeof value === 'string') return value;
    if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  }
  return '';
}

function normalizeAuditRow(item: unknown, index: number): UserSessionAuditRow | null {
  const record = asRecord(item);
  if (!record) return null;
  const userIdRaw = record.userId ?? record.user_id;
  const userId = typeof userIdRaw === 'number'
    ? userIdRaw
    : Number.parseInt(String(userIdRaw ?? ''), 10);
  return {
    id: (record.id as number | string | undefined) ?? `audit-${index}`,
    userId: Number.isFinite(userId) ? userId : index,
    username: pickString(record, ['username', 'userName']),
    email: pickString(record, ['email']),
    displayName: pickString(record, ['displayName', 'display_name']),
    clerkAuthId: pickString(record, ['clerkAuthId', 'clerk_auth_id']),
    loggedInAt: pickString(record, ['loggedInAt', 'logged_in_at']),
    endTime: (() => {
      const value = record.endTime ?? record.end_time;
      if (value == null || value === '') return null;
      return String(value);
    })(),
  };
}

function normalizeAuditsResponse(payload: unknown): SessionAuditsResponse {
  const root = asRecord(payload) || {};
  const own = Array.isArray(root.userAudits) ? root.userAudits : [];
  const invitees = Array.isArray(root.inviteesAudits) ? root.inviteesAudits : [];
  return {
    userAudits: own
      .map((item, index) => normalizeAuditRow(item, index))
      .filter((row): row is UserSessionAuditRow => Boolean(row)),
    inviteesAudits: invitees
      .map((item, index) => normalizeAuditRow(item, index))
      .filter((row): row is UserSessionAuditRow => Boolean(row)),
  };
}

function formatWhen(value: string | null | undefined) {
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

function sessionStatus(endTime: string | null) {
  return endTime ? 'Ended' : 'Active';
}

function personLabel(row: UserSessionAuditRow) {
  return row.displayName || row.username || row.email || `User ${row.userId}`;
}

function AuditTable({ rows, emptyLabel }: { rows: UserSessionAuditRow[]; emptyLabel: string }) {
  if (!rows.length) {
    return (
      <div className="rounded-lg border border-dashed border-[#c9d7dd] bg-[#f7fafb] px-4 py-10 text-center text-sm text-[#64748b]">
        {emptyLabel}
      </div>
    );
  }

  return (
    <div className="overflow-x-auto rounded-xl border border-[#d2dfe3] bg-white shadow-sm">
      <table className="w-full min-w-[720px] border-collapse text-left text-xs">
        <thead>
          <tr className="bg-[#f4f8f8] text-[10px] uppercase tracking-[.08em] text-[#64748b]">
            {['User', 'Email', 'Logged in', 'Ended', 'Status'].map((label) => (
              <th key={label} className="whitespace-nowrap px-3 py-2.5 font-bold">
                {label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, index) => {
            const active = !row.endTime;
            return (
              <tr
                key={String(row.id ?? `${row.clerkAuthId}-${row.loggedInAt}-${index}`)}
                className="border-t border-[#e8eef1] odd:bg-white even:bg-[#fafcfc]"
              >
                <td className="px-3 py-3 align-top">
                  <div className="font-semibold text-[#142a3d]">{personLabel(row)}</div>
                  {row.username && row.displayName ? (
                    <div className="mt-0.5 text-[11px] text-[#64748b]">@{row.username}</div>
                  ) : null}
                </td>
                <td className="px-3 py-3 align-top text-[#40596b]">{row.email || '—'}</td>
                <td className="whitespace-nowrap px-3 py-3 align-top tabular-nums text-[#40596b]">
                  {formatWhen(row.loggedInAt)}
                </td>
                <td className="whitespace-nowrap px-3 py-3 align-top tabular-nums text-[#40596b]">
                  {formatWhen(row.endTime)}
                </td>
                <td className="px-3 py-3 align-top">
                  <span
                    className={`inline-flex rounded px-2 py-0.5 text-[10px] font-bold uppercase tracking-[.06em] ${
                      active
                        ? 'bg-[#e7f3ef] text-[#0f6556]'
                        : 'bg-[#eef2f5] text-[#52687a]'
                    }`}
                  >
                    {sessionStatus(row.endTime)}
                  </span>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export function UserAuditPage() {
  const { isLoaded } = useUser();
  const [tab, setTab] = useState<AuditTab>('own');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [payload, setPayload] = useState<SessionAuditsResponse>({
    userAudits: [],
    inviteesAudits: [],
  });

  const loadAudits = () => {
    setLoading(true);
    setError('');
    httpService
      .get(SESSION_AUDITS_API_URL, { notifyError: false, showLoading: false })
      .then((response) => {
        setPayload(normalizeAuditsResponse(response));
      })
      .catch((err: unknown) => {
        setPayload({ userAudits: [], inviteesAudits: [] });
        setError(err instanceof Error ? err.message.replace(/^HTTP\s+/, '') : 'Failed to load session audits.');
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    document.title = 'Session audit · IFRS Metrics';
    loadAudits();
  }, []);

  const rows = useMemo(
    () => (tab === 'own' ? payload.userAudits : payload.inviteesAudits),
    [payload, tab],
  );

  if (!isLoaded) {
    return (
      <main className="grid min-h-screen place-items-center text-sm text-[#64748b]">
        Loading audit…
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#eef4f6] text-[#142a3d]">
      <header className="border-b border-[#d2dfe3] bg-white">
        <div className="mx-auto flex w-full max-w-5xl items-center justify-between gap-4 px-4 py-4">
          <div>
            <nav aria-label="Breadcrumb" className="mb-1 flex items-center gap-2 text-[11px] text-[#737a77]">
              <Link href="/account" className="font-medium hover:text-[#147b69] hover:underline">
                Account
              </Link>
              <span>/</span>
              <span className="font-semibold text-[#34434a]">Audit</span>
            </nav>
            <p className="text-[10px] font-bold uppercase tracking-[.15em] text-[#147b69]">User audit</p>
            <h1 className="mt-1 text-xl font-bold tracking-tight">Session activity</h1>
          </div>
          <div className="flex items-center gap-2">
            <Link
              href="/workspace/app"
              className="rounded-md border border-[#d2dfe3] bg-white px-3 py-1.5 text-xs font-semibold text-[#40596b] hover:bg-[#f4f8f8]"
            >
              Workspace
            </Link>
            <UserAccountMenu />
          </div>
        </div>
      </header>

      <div className="mx-auto flex w-full max-w-5xl flex-col gap-5 px-4 py-6">
        <section className="rounded-xl border border-[#d2dfe3] bg-white p-4 shadow-sm">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex gap-3">
              <div className="grid h-10 w-10 place-items-center rounded-lg bg-[#dcece8] text-[#147b69]">
                <ClipboardList size={18} />
              </div>
              <div>
                <h2 className="text-sm font-bold">Login sessions</h2>
                <p className="mt-1 max-w-xl text-xs leading-relaxed text-[#64748b]">
                  Track your own sign-in windows and sessions for users you invited.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={loadAudits}
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#d2dfe3] bg-white px-3 py-1.5 text-xs font-semibold text-[#40596b] hover:bg-[#f4f8f8] disabled:opacity-50"
            >
              <RefreshCw size={13} className={loading ? 'animate-spin' : undefined} />
              Refresh
            </button>
          </div>
        </section>

        <div
          role="tablist"
          aria-label="Audit lists"
          className="inline-flex w-fit rounded-lg border border-[#d2dfe3] bg-white p-1 shadow-sm"
        >
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'own'}
            className={`rounded-md px-3 py-1.5 text-xs font-semibold transition ${
              tab === 'own'
                ? 'bg-[#147b69] text-white'
                : 'text-[#40596b] hover:bg-[#f4f8f8]'
            }`}
            onClick={() => setTab('own')}
          >
            Your sessions
            <span className="ml-1.5 tabular-nums opacity-80">({payload.userAudits.length})</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'invitees'}
            className={`rounded-md px-3 py-1.5 text-xs font-semibold transition ${
              tab === 'invitees'
                ? 'bg-[#147b69] text-white'
                : 'text-[#40596b] hover:bg-[#f4f8f8]'
            }`}
            onClick={() => setTab('invitees')}
          >
            Invitees
            <span className="ml-1.5 tabular-nums opacity-80">({payload.inviteesAudits.length})</span>
          </button>
        </div>

        {error ? (
          <div className="rounded-lg border border-[#e4b8b2] bg-[#fff3f1] px-4 py-3 text-sm text-[#922f27]" role="alert">
            {error}
          </div>
        ) : null}

        {loading ? (
          <div className="rounded-lg border border-[#d2dfe3] bg-white px-4 py-10 text-center text-sm text-[#64748b]">
            Loading session audits…
          </div>
        ) : (
          <AuditTable
            rows={rows}
            emptyLabel={
              tab === 'own'
                ? 'No session audits for your account yet.'
                : 'No session audits for invited users yet.'
            }
          />
        )}
      </div>
    </main>
  );
}

export function UserAuditRoute() {
  return (
    <>
      <Show when="signed-in">
        <UserAuditPage />
      </Show>
      <Show when="signed-out">
        <Redirect to="/sign-in" />
      </Show>
    </>
  );
}
