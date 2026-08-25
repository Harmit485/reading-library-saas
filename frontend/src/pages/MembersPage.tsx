import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../lib/api';
import type { ImportSummary, MemberCategory, MemberDetail } from '../lib/types';
import Avatar from '../components/Avatar';
import Icon from '../components/Icon';

type TabKey = 'waiting' | 'current' | 'past';

const TABS: { key: TabKey; label: string }[] = [
  { key: 'current', label: 'Current' },
  { key: 'waiting', label: 'Waiting list' },
  { key: 'past', label: 'Past clients' },
];

const CATEGORY_BY_TAB: Record<TabKey, MemberCategory> = {
  waiting: 'WAITING',
  current: 'CURRENT',
  past: 'PAST',
};

// Status pill tone by the member's real category (dot + soft tint), per the handoff.
const CAT_TONE: Record<MemberCategory, { pill: string; dot: string }> = {
  CURRENT: { pill: 'bg-success/15 text-success', dot: 'bg-success' },
  WAITING: { pill: 'bg-ochre/15 text-ochre', dot: 'bg-ochre' },
  PAST: { pill: 'bg-muted text-muted-foreground', dot: 'bg-muted-foreground' },
};

const emailOf = (m: MemberDetail) => (typeof m.customFields?.email === 'string' ? m.customFields.email : '');

/** Search matches name, membership ID, mobile, and email (when the tenant collects it). */
function matchesSearch(m: MemberDetail, query: string): boolean {
  const needle = query.trim().toLowerCase();
  if (!needle) return true;
  return (
    m.fullName.toLowerCase().includes(needle) ||
    m.membershipId.toLowerCase().includes(needle) ||
    (m.primaryMobile ?? '').toLowerCase().includes(needle) ||
    emailOf(m).toLowerCase().includes(needle)
  );
}

const TH = 'sticky top-0 z-10 bg-muted px-4 py-3 text-left text-[11px] font-semibold uppercase tracking-wider text-muted-foreground';

export default function MembersPage() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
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
  const withDues = members.filter((m) => m.category === 'WAITING').length;

  // Client-side pagination over the filtered rows.
  const PAGE_SIZE = 12;
  const [page, setPage] = useState(1);
  const totalPages = Math.max(1, Math.ceil(visibleMembers.length / PAGE_SIZE));
  const clampedPage = Math.min(page, totalPages);
  const pageRows = visibleMembers.slice((clampedPage - 1) * PAGE_SIZE, clampedPage * PAGE_SIZE);
  const selectTab = (t: TabKey) => {
    setTab(t);
    setPage(1);
  };
  const onSearch = (v: string) => {
    setSearch(v);
    setPage(1);
  };

  return (
    <div className="flex flex-col lg:h-[calc(100vh-8rem)]">
      <div className="mb-5 flex shrink-0 flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-ochre">People</p>
          <h1 className="page-title mt-1.5">Members</h1>
          <p className="page-subtitle">
            {members.length} registered · {withDues} waitlisted
          </p>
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
            <Icon name="plus" size={16} /> Register member
          </Link>
        </div>
      </div>

      {summary && (
        <div className="glass-panel mb-5 shrink-0 p-4 text-sm">
          <p className="font-medium text-foreground">
            Import: {summary.created} created, {summary.failed} failed (of {summary.total})
          </p>
          {summary.failed > 0 && (
            <ul className="mt-2 space-y-1 text-destructive">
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

      <div className="glass-panel animate-rise flex min-h-0 flex-1 flex-col overflow-hidden">
        {/* Toolbar: search + category filter chips */}
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-border p-4">
          <label className="flex h-10 min-w-[220px] max-w-sm flex-1 items-center gap-2 rounded-[10px] border border-input bg-background px-3">
            <Icon name="search" size={16} className="shrink-0 text-muted-foreground" />
            <input
              type="text"
              value={search}
              onChange={(e) => onSearch(e.target.value)}
              placeholder="Search by name, ID, mobile, or email…"
              className="w-full bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground"
            />
          </label>
          <div className="flex flex-wrap gap-1.5">
            {TABS.map((t) => (
              <button
                key={t.key}
                type="button"
                onClick={() => selectTab(t.key)}
                className={`rounded-lg border px-3 py-1.5 text-[12.5px] font-semibold transition ${
                  tab === t.key
                    ? 'border-primary bg-primary/10 text-primary'
                    : 'border-border bg-card text-muted-foreground hover:bg-accent'
                }`}
              >
                {t.label} <span className="opacity-70">{counts[t.key]}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Table (scrolls within the fixed page) */}
        <div className="min-h-0 flex-1 overflow-auto">
          <table className="w-full min-w-[820px] border-collapse">
            <thead>
              <tr>
                <th className={TH}>Member</th>
                <th className={TH}>Plan</th>
                <th className={TH}>Seat</th>
                <th className={TH}>Status</th>
                <th className={`${TH} text-right`}>Mobile</th>
              </tr>
            </thead>
            <tbody>
              {pageRows.map((m) => {
                const tone = CAT_TONE[m.category];
                const email = emailOf(m);
                return (
                  <tr
                    key={m.id}
                    onClick={() => navigate(`/members/${m.id}`)}
                    className="cursor-pointer border-t border-border transition hover:bg-accent"
                  >
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <Avatar
                          name={m.fullName}
                          size={36}
                          photoUrl={m.photoKey ? `/api/members/${m.id}/photo` : null}
                        />
                        <div className="min-w-0">
                          <div className="text-[13.5px] font-semibold text-foreground">{m.fullName}</div>
                          <div className="truncate text-xs text-muted-foreground">
                            {m.membershipId}
                            {email ? ` · ${email}` : ''}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-[13px] text-foreground">
                      {m.planName ?? <span className="text-muted-foreground">—</span>}
                      {m.subscriptionEndDate && (
                        <span className="block text-xs text-muted-foreground">until {m.subscriptionEndDate}</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      {m.currentSeat ? (
                        <span className="inline-flex items-center gap-1.5 rounded-lg bg-primary/10 px-2.5 py-1 text-[12px] font-semibold tabular-nums text-primary">
                          <Icon name="allocate" size={13} /> {m.currentSeat}
                        </span>
                      ) : (
                        <span className="text-[13px] text-muted-foreground">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[12px] font-semibold ${tone.pill}`}>
                          <span className={`h-1.5 w-1.5 rounded-full ${tone.dot}`} />
                          {m.statusLabel}
                        </span>
                        {m.idProofVerifiedPendingUpload ? (
                          <span className="rounded-full bg-ochre/15 px-2 py-0.5 text-[11px] font-medium text-ochre">ID pending</span>
                        ) : (
                          <span className="rounded-full bg-success/15 px-2 py-0.5 text-[11px] font-medium text-success">ID on file</span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right text-[13px] tabular-nums text-muted-foreground">
                      {m.primaryMobile ?? '—'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {visibleMembers.length === 0 && !membersQuery.isLoading && (
            <div className="px-4 py-16 text-center">
              <span className="mb-3 inline-flex h-12 w-12 items-center justify-center rounded-full bg-muted text-muted-foreground">
                <Icon name="search" size={22} />
              </span>
              <p className="font-display text-lg font-semibold text-foreground">No members found</p>
              <p className="mt-1 text-sm text-muted-foreground">
                {search ? 'Try a different search or filter.' : 'Nothing in this list yet.'}
              </p>
            </div>
          )}
        </div>

        {/* Pagination footer */}
        <div className="flex shrink-0 items-center justify-between gap-3 border-t border-border px-4 py-3 text-xs text-muted-foreground">
          <span>
            Showing {visibleMembers.length === 0 ? 0 : (clampedPage - 1) * PAGE_SIZE + 1}–
            {(clampedPage - 1) * PAGE_SIZE + pageRows.length} of {visibleMembers.length}
          </span>
          {totalPages > 1 && (
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={clampedPage <= 1}
                className="inline-flex items-center gap-1 rounded-lg border border-border bg-card px-2.5 py-1.5 font-semibold text-foreground transition hover:bg-accent disabled:opacity-40"
              >
                <Icon name="chevronLeft" size={14} /> Prev
              </button>
              <span className="px-1 tabular-nums">
                Page {clampedPage} of {totalPages}
              </span>
              <button
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={clampedPage >= totalPages}
                className="inline-flex items-center gap-1 rounded-lg border border-border bg-card px-2.5 py-1.5 font-semibold text-foreground transition hover:bg-accent disabled:opacity-40"
              >
                Next <Icon name="chevronRight" size={14} />
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
