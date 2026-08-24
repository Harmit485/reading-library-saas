import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { api } from '../lib/api';
import type { ImportSummary, MemberCategory, MemberDetail } from '../lib/types';
import ScrollArea from '../components/ScrollArea';

type TabKey = 'waiting' | 'current' | 'past';

const TABS: { key: TabKey; label: string }[] = [
  { key: 'waiting', label: 'Waiting List' },
  { key: 'current', label: 'Current Members' },
  { key: 'past', label: 'Past Clients' },
];

const CATEGORY_BY_TAB: Record<TabKey, MemberCategory> = {
  waiting: 'WAITING',
  current: 'CURRENT',
  past: 'PAST',
};

const STATUS_TONE: Record<MemberCategory, string> = {
  CURRENT: 'border-emerald-200/60 bg-emerald-50/70 text-emerald-700 dark:border-emerald-500/20 dark:bg-emerald-500/15 dark:text-emerald-300',
  WAITING: 'border-amber-200/60 bg-amber-50/70 text-amber-700 dark:border-amber-500/20 dark:bg-amber-500/15 dark:text-amber-300',
  PAST: 'border-slate-200/60 bg-slate-100/70 text-slate-600 dark:border-white/10 dark:bg-white/[0.06] dark:text-slate-400',
};

/** Search matches name, membership ID, mobile, and email (when the tenant collects it). */
function matchesSearch(m: MemberDetail, query: string): boolean {
  const needle = query.trim().toLowerCase();
  if (!needle) return true;
  const email = typeof m.customFields?.email === 'string' ? m.customFields.email : '';
  return (
    m.fullName.toLowerCase().includes(needle) ||
    m.membershipId.toLowerCase().includes(needle) ||
    (m.primaryMobile ?? '').toLowerCase().includes(needle) ||
    email.toLowerCase().includes(needle)
  );
}

export default function MembersPage() {
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<TabKey>('current');
  const [summary, setSummary] = useState<ImportSummary | null>(null);
  const [search, setSearch] = useState('');

  const membersQuery = useQuery({
    queryKey: ['members'],
    queryFn: async () => (await api.get<MemberDetail[]>('/api/members')).data,
  });

  const importCsv = useMutation({
    mutationFn: async (file: File) => {
      const form = new FormData();
      form.append('file', file);
      return (await api.post<ImportSummary>('/api/members/import', form)).data;
    },
    onSuccess: (result) => {
      setSummary(result);
      queryClient.invalidateQueries({ queryKey: ['members'] });
    },
  });

  const members = membersQuery.data ?? [];
  const sortedMembers = useMemo(
    () => [...members].sort((a, b) => a.fullName.localeCompare(b.fullName)),
    [members],
  );
  const counts: Record<TabKey, number> = {
    waiting: members.filter((m) => m.category === 'WAITING').length,
    current: members.filter((m) => m.category === 'CURRENT').length,
    past: members.filter((m) => m.category === 'PAST').length,
  };
  const visibleMembers = sortedMembers.filter(
    (m) => m.category === CATEGORY_BY_TAB[tab] && matchesSearch(m, search),
  );

  return (
    <div>
      <div className="mb-5 flex items-end justify-between">
        <div>
          <h1 className="page-title">Members</h1>
          <p className="page-subtitle">{members.length} registered</p>
        </div>
        <div className="flex items-center gap-2">
          <label className="glass-btn cursor-pointer">
            {importCsv.isPending ? 'Importing…' : 'Import CSV'}
            <input
              type="file"
              accept=".csv,text/csv"
              className="hidden"
              disabled={importCsv.isPending}
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) importCsv.mutate(f);
                e.target.value = '';
              }}
            />
          </label>
          <Link to="/members/new" className="btn-primary">
            Register member
          </Link>
        </div>
      </div>

      {summary && (
        <div className="glass-panel mb-5 p-4 text-sm">
          <p className="font-medium text-slate-700 dark:text-slate-200">
            Import: {summary.created} created, {summary.failed} failed (of {summary.total})
          </p>
          {summary.failed > 0 && (
            <ul className="mt-2 space-y-1 text-rose-600 dark:text-rose-400">
              {summary.rows
                .filter((r) => r.status === 'ERROR')
                .map((r) => (
                  <li key={r.row}>
                    Row {r.row}: {r.error}
                  </li>
                ))}
            </ul>
          )}
        </div>
      )}

      <div className="glass-panel mb-5 grid grid-cols-3 gap-1 rounded-xl bg-white/40 p-1 dark:bg-white/5">
        {TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTab(t.key)}
            className={`flex items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition ${
              tab === t.key
                ? 'bg-white/90 text-slate-900 shadow-sm dark:bg-white/15 dark:text-white'
                : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-100'
            }`}
          >
            {t.label} <span className="text-xs opacity-70">{counts[t.key]}</span>
          </button>
        ))}
      </div>

      <div className="mb-4">
        <input
          type="text"
          className="glass-input max-w-sm"
          placeholder="Search by name, ID, mobile, or email…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      <div className="glass-panel animate-rise overflow-hidden">
        <ScrollArea viewportClassName="max-h-[calc(100vh-380px)]">
          <div className="divide-y divide-white/40 dark:divide-white/5">
            {visibleMembers.map((m) => (
              <Link
                key={m.id}
                to={`/members/${m.id}`}
                className="flex items-center justify-between px-5 py-3 transition hover:bg-white/50 dark:hover:bg-white/[0.06]"
              >
                <div>
                  <span className="font-medium text-slate-800 dark:text-slate-100">{m.fullName}</span>
                  <span className="ml-3 text-xs text-slate-400 dark:text-slate-500">{m.membershipId}</span>
                  {m.planName && (
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                      {m.planName}
                      {m.subscriptionEndDate ? ` · until ${m.subscriptionEndDate}` : ''}
                    </p>
                  )}
                </div>
                <div className="flex items-center gap-3 text-xs">
                  <span className="text-slate-500 dark:text-slate-400">{m.primaryMobile}</span>
                  <span className={`rounded-md border px-1.5 py-0.5 ${STATUS_TONE[m.category]}`}>{m.statusLabel}</span>
                  {m.idProofVerifiedPendingUpload ? (
                    <span className="rounded-md border border-amber-200/60 bg-amber-50/70 px-1.5 py-0.5 text-amber-700 dark:border-amber-500/20 dark:bg-amber-500/15 dark:text-amber-300">
                      ID pending
                    </span>
                  ) : (
                    <span className="rounded-md border border-emerald-200/60 bg-emerald-50/70 px-1.5 py-0.5 text-emerald-700 dark:border-emerald-500/20 dark:bg-emerald-500/15 dark:text-emerald-300">
                      ID on file
                    </span>
                  )}
                </div>
              </Link>
            ))}
            {visibleMembers.length === 0 && !membersQuery.isLoading && (
              <p className="px-5 py-4 text-sm text-slate-400 dark:text-slate-500">
                {search ? 'No members match your search.' : 'Nothing here yet.'}
              </p>
            )}
          </div>
        </ScrollArea>
      </div>
    </div>
  );
}
