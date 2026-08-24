import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '../lib/api';

interface AuditEvent {
  id: string;
  actorUserId: string | null;
  actorRoles: string[];
  action: string;
  targetType: string;
  targetId: string;
  before: Record<string, unknown> | null;
  after: Record<string, unknown> | null;
  summary: string;
  ip: string | null;
  at: string;
}

interface Page<T> {
  content: T[];
  totalElements: number;
  totalPages: number;
  number: number;
}

const ACTIONS = [
  '',
  'PAYMENT_RECORDED',
  'REFUND_ISSUED',
  'SUBSCRIPTION_CANCELLED',
  'TENANT_CREATED',
  'USER_CREATED',
];

const TONE: Record<string, string> = {
  PAYMENT_RECORDED: 'bg-emerald-100/70 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/20',
  REFUND_ISSUED: 'bg-rose-100/70 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/20',
  SUBSCRIPTION_CANCELLED: 'bg-amber-100/70 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/20',
  TENANT_CREATED: 'bg-indigo-100/70 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300 dark:border-indigo-500/20',
  USER_CREATED: 'bg-sky-100/70 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300',
};

export default function AuditPage() {
  const [action, setAction] = useState('');
  const [page, setPage] = useState(0);
  const [open, setOpen] = useState<string | null>(null);

  const query = useQuery({
    queryKey: ['audit', action, page],
    queryFn: async () => {
      const params = new URLSearchParams({ page: String(page), size: '50' });
      if (action) params.set('action', action);
      return (await api.get<Page<AuditEvent>>(`/api/audit?${params}`)).data;
    },
  });

  const rows = query.data?.content ?? [];

  return (
    <div>
      <h1 className="page-title">Audit log</h1>
      <p className="page-subtitle mb-5">
        Immutable, append-only trail of sensitive actions — who did what, when, and to which record.
      </p>

      <div className="mb-4 flex items-center gap-2">
        <select
          value={action}
          onChange={(e) => {
            setAction(e.target.value);
            setPage(0);
          }}
          className="glass-input py-1.5 text-sm"
        >
          {ACTIONS.map((a) => (
            <option key={a} value={a}>
              {a === '' ? 'All actions' : a.replaceAll('_', ' ').toLowerCase()}
            </option>
          ))}
        </select>
        <span className="text-xs text-slate-400 dark:text-slate-500">{query.data?.totalElements ?? 0} events</span>
      </div>

      <div className="glass-panel animate-rise divide-y divide-white/40 dark:divide-white/5 overflow-hidden">
        {rows.map((e) => (
          <div key={e.id} className="px-5 py-3">
            <button
              onClick={() => setOpen(open === e.id ? null : e.id)}
              className="flex w-full items-center justify-between text-left"
            >
              <div className="flex items-center gap-3">
                <span className={`rounded-md px-1.5 py-0.5 text-[11px] ${TONE[e.action] ?? 'bg-slate-200/60 text-slate-500 dark:bg-white/10 dark:text-slate-300'}`}>
                  {e.action.replaceAll('_', ' ').toLowerCase()}
                </span>
                <span className="text-sm text-slate-700 dark:text-slate-200">{e.summary}</span>
              </div>
              <span className="text-xs text-slate-400 dark:text-slate-500">{new Date(e.at).toLocaleString()}</span>
            </button>
            {open === e.id && (
              <div className="mt-3 grid gap-3 rounded-lg bg-white/40 dark:bg-white/[0.04] p-3 text-xs text-slate-600 dark:text-slate-300 sm:grid-cols-2">
                <div>
                  <div className="mb-1 font-medium text-slate-500 dark:text-slate-400">Actor</div>
                  <div>{e.actorRoles?.join(', ') || '—'}</div>
                  <div className="text-slate-400 dark:text-slate-500">{e.actorUserId}</div>
                  <div className="text-slate-400 dark:text-slate-500">IP {e.ip ?? '—'}</div>
                </div>
                <div>
                  <div className="mb-1 font-medium text-slate-500 dark:text-slate-400">
                    {e.targetType} · {e.targetId}
                  </div>
                  {e.before && (
                    <pre className="whitespace-pre-wrap break-all text-rose-600 dark:text-rose-400">- {JSON.stringify(e.before)}</pre>
                  )}
                  {e.after && (
                    <pre className="whitespace-pre-wrap break-all text-emerald-700 dark:text-emerald-400">+ {JSON.stringify(e.after)}</pre>
                  )}
                </div>
              </div>
            )}
          </div>
        ))}
        {rows.length === 0 && !query.isLoading && (
          <p className="px-5 py-4 text-sm text-slate-400 dark:text-slate-500">No audit events yet.</p>
        )}
      </div>

      {(query.data?.totalPages ?? 0) > 1 && (
        <div className="mt-4 flex items-center justify-center gap-3 text-sm">
          <button
            disabled={page === 0}
            onClick={() => setPage((p) => p - 1)}
            className="glass-btn py-1 disabled:opacity-40"
          >
            Prev
          </button>
          <span className="text-slate-500 dark:text-slate-400">
            {page + 1} / {query.data?.totalPages}
          </span>
          <button
            disabled={page + 1 >= (query.data?.totalPages ?? 1)}
            onClick={() => setPage((p) => p + 1)}
            className="glass-btn py-1 disabled:opacity-40"
          >
            Next
          </button>
        </div>
      )}
    </div>
  );
}
