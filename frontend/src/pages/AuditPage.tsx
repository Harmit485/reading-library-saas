import { Fragment, useState } from 'react';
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
  PAYMENT_RECORDED: 'bg-success/15 text-success',
  REFUND_ISSUED: 'bg-destructive/15 text-destructive',
  SUBSCRIPTION_CANCELLED: 'bg-warning/15 text-warning',
  TENANT_CREATED: 'bg-primary/10 text-primary',
  USER_CREATED: 'bg-ochre/15 text-ochre',
};

const th = 'bg-muted/50 px-4 py-3 text-left text-[11px] font-semibold uppercase tracking-wider text-muted-foreground';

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
    <div className="flex flex-col lg:h-[calc(100vh-8rem)]">
      <div className="animate-rise shrink-0">
        <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-ochre">System</div>
        <h1 className="page-title mt-1.5">Audit log</h1>
        <p className="page-subtitle max-w-xl">
          Immutable, append-only trail of sensitive actions — who did what, when, and to which record.
        </p>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto pr-1">
      <div className="glass-panel animate-rise mt-6 overflow-hidden">
        <div className="flex flex-wrap items-center gap-3 border-b border-border px-4 py-3.5">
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
          <span className="text-xs text-muted-foreground tabular-nums">
            {query.data?.totalElements ?? 0} events
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] border-collapse">
            <thead>
              <tr>
                <th className={th}>Timestamp</th>
                <th className={th}>Actor</th>
                <th className={th}>Action</th>
                <th className={th}>Entity</th>
                <th className={th}>Details</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((e) => (
                <Fragment key={e.id}>
                  <tr
                    onClick={() => setOpen(open === e.id ? null : e.id)}
                    className="cursor-pointer border-t border-border transition-colors hover:bg-accent"
                  >
                    <td className="px-4 py-3 text-[13px] tabular-nums text-muted-foreground">
                      {new Date(e.at).toLocaleString()}
                    </td>
                    <td className="px-4 py-3 text-[13px]">
                      <div className="font-medium text-foreground">{e.actorRoles?.join(', ') || '—'}</div>
                      {e.actorUserId && (
                        <div className="text-xs text-muted-foreground tabular-nums">{e.actorUserId}</div>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded-md px-2 py-0.5 font-mono text-[11px] font-semibold ${TONE[e.action] ?? 'bg-muted text-muted-foreground'}`}
                      >
                        {e.action.replaceAll('_', ' ').toLowerCase()}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-[13px] tabular-nums text-foreground">
                      {e.targetType} · {e.targetId}
                    </td>
                    <td className="px-4 py-3 text-[13px] text-muted-foreground">{e.summary}</td>
                  </tr>
                  {open === e.id && (
                    <tr className="border-t border-border">
                      <td colSpan={5} className="bg-muted/40 px-4 py-4">
                        <div className="grid gap-4 text-xs text-muted-foreground sm:grid-cols-2">
                          <div>
                            <div className="label mb-1">Actor</div>
                            <div className="text-foreground">{e.actorRoles?.join(', ') || '—'}</div>
                            <div className="tabular-nums">{e.actorUserId ?? '—'}</div>
                            <div className="tabular-nums">IP {e.ip ?? '—'}</div>
                          </div>
                          <div>
                            <div className="label mb-1">
                              {e.targetType} · {e.targetId}
                            </div>
                            {e.before && (
                              <pre className="whitespace-pre-wrap break-all font-mono text-destructive">
                                - {JSON.stringify(e.before)}
                              </pre>
                            )}
                            {e.after && (
                              <pre className="whitespace-pre-wrap break-all font-mono text-success">
                                + {JSON.stringify(e.after)}
                              </pre>
                            )}
                          </div>
                        </div>
                      </td>
                    </tr>
                  )}
                </Fragment>
              ))}
              {rows.length === 0 && !query.isLoading && (
                <tr className="border-t border-border">
                  <td colSpan={5} className="px-4 py-6 text-center text-sm text-muted-foreground">
                    No audit events yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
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
          <span className="text-muted-foreground tabular-nums">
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
    </div>
  );
}
