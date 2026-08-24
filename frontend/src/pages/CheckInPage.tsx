import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../lib/api';
import type { AttendanceSession, CheckInCandidate } from '../lib/types';

export default function CheckInPage() {
  const queryClient = useQueryClient();
  const [q, setQ] = useState('');

  const results = useQuery({
    queryKey: ['attendance', 'search', q],
    queryFn: async () =>
      (await api.get<CheckInCandidate[]>(`/api/attendance/search?q=${encodeURIComponent(q)}`)).data,
    enabled: q.trim().length > 0,
  });

  const live = useQuery({
    queryKey: ['attendance', 'live'],
    queryFn: async () => (await api.get<AttendanceSession[]>('/api/attendance/live')).data,
    refetchInterval: 10_000,
  });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['attendance', 'search'] });
    queryClient.invalidateQueries({ queryKey: ['attendance', 'live'] });
  };

  const checkIn = useMutation({
    mutationFn: async (memberId: string) =>
      api.post('/api/attendance/checkin', { memberId, source: 'MANUAL' }),
    onSuccess: invalidate,
  });
  const checkOut = useMutation({
    mutationFn: async (memberId: string) => api.post('/api/attendance/checkout', { memberId }),
    onSuccess: invalidate,
  });

  const actionError =
    (checkIn.error as { response?: { data?: { message?: string } } })?.response?.data?.message ??
    (checkOut.error as { response?: { data?: { message?: string } } })?.response?.data?.message ??
    null;

  return (
    <div>
      <h1 className="page-title">Reception — check in</h1>
      <p className="page-subtitle mb-5">
        Search by name, mobile, or membership ID (or scan a QR into the box).
      </p>

      {actionError && (
        <div className="mb-4 rounded-xl border border-rose-200/60 bg-rose-50/70 px-3 py-2 text-sm text-rose-700 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/20">
          {actionError}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div>
          <input
            className="glass-input"
            placeholder="Search or scan…"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            autoFocus
          />
          <div className="mt-3 space-y-2">
            {(results.data ?? []).map((c) => (
              <div key={c.memberId} className="glass-panel flex items-center justify-between p-4">
                <div>
                  <span className="font-medium text-slate-800 dark:text-slate-100">{c.fullName}</span>
                  <span className="ml-2 text-xs text-slate-400 dark:text-slate-500">
                    {c.membershipId} · {c.primaryMobile}
                  </span>
                </div>
                {c.checkedIn ? (
                  <button
                    onClick={() => checkOut.mutate(c.memberId)}
                    className="glass-btn py-1 text-xs text-rose-600 dark:text-rose-400"
                  >
                    Check out
                  </button>
                ) : (
                  <button onClick={() => checkIn.mutate(c.memberId)} className="btn-primary py-1 text-xs">
                    Check in
                  </button>
                )}
              </div>
            ))}
            {q.trim() && results.data?.length === 0 && !results.isLoading && (
              <p className="text-sm text-slate-400 dark:text-slate-500">No match.</p>
            )}
          </div>
        </div>

        <div className="glass-panel p-5">
          <div className="mb-3 flex items-baseline justify-between">
            <p className="section-title">Currently in</p>
            <span className="text-sm text-slate-500 dark:text-slate-400">{live.data?.length ?? 0}</span>
          </div>
          <div className="space-y-2">
            {(live.data ?? []).map((s) => (
              <div key={s.id} className="flex items-center justify-between glass-tile px-4 py-2.5">
                <div className="text-sm">
                  <span className="font-medium text-slate-800 dark:text-slate-100">{s.fullName}</span>
                  <span className="ml-2 text-xs text-slate-400 dark:text-slate-500">
                    since {new Date(s.checkInAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    {' · '}
                    {s.source}
                  </span>
                </div>
                <button
                  onClick={() => checkOut.mutate(s.memberId)}
                  className="glass-btn py-1 text-xs text-rose-600 dark:text-rose-400"
                >
                  Check out
                </button>
              </div>
            ))}
            {(live.data ?? []).length === 0 && (
              <p className="text-sm text-slate-400 dark:text-slate-500">No one checked in.</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
