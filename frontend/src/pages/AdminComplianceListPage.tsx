import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { api } from '../lib/api';
import type { ComplianceSummary } from '../lib/types';

const STATUS_STYLE: Record<ComplianceSummary['verificationStatus'], string> = {
  PENDING:
    'border-amber-200/60 bg-amber-50/70 text-amber-700 dark:border-amber-500/20 dark:bg-amber-500/10 dark:text-amber-300',
  VERIFIED:
    'border-emerald-200/60 bg-emerald-50/70 text-emerald-700 dark:border-emerald-500/20 dark:bg-emerald-500/10 dark:text-emerald-300',
  REJECTED:
    'border-rose-200/60 bg-rose-50/70 text-rose-700 dark:border-rose-500/20 dark:bg-rose-500/10 dark:text-rose-300',
};

export default function AdminComplianceListPage() {
  const list = useQuery({
    queryKey: ['admin', 'compliance'],
    queryFn: async () => (await api.get<ComplianceSummary[]>('/api/admin/tenants/compliance')).data,
  });

  return (
    <div>
      <h1 className="page-title">Library verification</h1>
      <p className="page-subtitle mb-5">
        Review the identity and business documents each library owner submitted.
      </p>

      <div className="glass-panel animate-rise divide-y divide-white/40 overflow-hidden dark:divide-white/5">
        {(list.data ?? []).map((c) => (
          <Link
            key={c.tenantId}
            to={`/admin/compliance/${c.tenantId}`}
            className="flex items-center justify-between gap-4 px-5 py-3 hover:bg-white/40 dark:hover:bg-white/5"
          >
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-slate-800 dark:text-slate-100">{c.name}</p>
              <p className="truncate text-xs text-slate-400 dark:text-slate-500">{c.slug}</p>
            </div>
            <span
              className={`shrink-0 rounded-full border px-2.5 py-1 text-xs font-medium ${STATUS_STYLE[c.verificationStatus]}`}
            >
              {c.verificationStatus}
            </span>
          </Link>
        ))}
        {list.isError && (
          <p className="px-5 py-4 text-sm text-rose-600 dark:text-rose-400">
            Couldn't load libraries — try refreshing.
          </p>
        )}
        {!list.isError && list.data?.length === 0 && (
          <p className="px-5 py-4 text-sm text-slate-400 dark:text-slate-500">No libraries yet.</p>
        )}
      </div>
    </div>
  );
}
