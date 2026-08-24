import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../lib/api';
import type { MemberCategory, MemberDetail, Plan, Room, Seat, SeatAvailability, Shift } from '../lib/types';
import Icon from '../components/Icon';
import ScrollArea from '../components/ScrollArea';

type CellStatus = 'AVAILABLE' | 'OCCUPIED' | 'MAINTENANCE' | 'INACTIVE' | 'UNCHECKED';

interface SeatCell {
  seatId: string;
  seatNumber: string;
  row: number;
  col: number;
  status: CellStatus;
}

const STATUS_STYLE: Record<CellStatus, string> = {
  AVAILABLE:
    'border-emerald-300/70 bg-emerald-100/70 text-emerald-700 hover:ring-2 hover:ring-emerald-300 cursor-pointer dark:border-emerald-400/30 dark:bg-emerald-500/15 dark:text-emerald-200',
  OCCUPIED:
    'border-rose-300/60 bg-rose-100/70 text-rose-600 cursor-not-allowed dark:border-rose-400/30 dark:bg-rose-500/15 dark:text-rose-200',
  MAINTENANCE:
    'border-amber-300/60 bg-amber-100/60 text-amber-700 cursor-not-allowed dark:border-amber-400/30 dark:bg-amber-500/15 dark:text-amber-200',
  INACTIVE:
    'border-slate-300/60 bg-slate-200/50 text-slate-400 cursor-not-allowed dark:border-white/10 dark:bg-white/[0.06] dark:text-slate-500',
  UNCHECKED:
    'border-slate-200/60 bg-white/50 text-slate-400 cursor-not-allowed dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-500',
};

const GENDER_LABEL: Record<string, string> = { LADIES: 'Ladies only', GENTS: 'Gents only', ANY: 'Any gender' };

const CATEGORY_TONE: Record<MemberCategory, string> = {
  CURRENT: 'border-emerald-200/60 bg-emerald-50/70 text-emerald-700 dark:border-emerald-500/20 dark:bg-emerald-500/15 dark:text-emerald-300',
  WAITING: 'border-amber-200/60 bg-amber-50/70 text-amber-700 dark:border-amber-500/20 dark:bg-amber-500/15 dark:text-amber-300',
  PAST: 'border-slate-200/60 bg-slate-100/70 text-slate-600 dark:border-white/10 dark:bg-white/[0.06] dark:text-slate-400',
};

function matchesQuery(m: MemberDetail, query: string): boolean {
  const needle = query.trim().toLowerCase();
  if (!needle) return true;
  return (
    m.fullName.toLowerCase().includes(needle) ||
    m.membershipId.toLowerCase().includes(needle) ||
    (m.primaryMobile ?? '').toLowerCase().includes(needle)
  );
}

export default function AllocatePage() {
  const queryClient = useQueryClient();
  const [roomId, setRoomId] = useState('');
  const [shiftId, setShiftId] = useState('');
  const [seatId, setSeatId] = useState('');
  const [memberId, setMemberId] = useState('');
  const [planId, setPlanId] = useState('');
  const [search, setSearch] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const rooms = useQuery({ queryKey: ['rooms'], queryFn: async () => (await api.get<Room[]>('/api/rooms')).data });
  const shifts = useQuery({ queryKey: ['shifts'], queryFn: async () => (await api.get<Shift[]>('/api/shifts')).data });
  const plans = useQuery({ queryKey: ['plans'], queryFn: async () => (await api.get<Plan[]>('/api/plans')).data });
  const members = useQuery({
    queryKey: ['members'],
    queryFn: async () => (await api.get<MemberDetail[]>('/api/members')).data,
  });

  // Room's own seats — independent of shift, so the matrix is visible as soon as
  // a room is picked (backend seat status only, no occupancy yet).
  const roomSeats = useQuery({
    queryKey: ['rooms', roomId, 'seats'],
    queryFn: async () => (await api.get<Seat[]>(`/api/rooms/${roomId}/seats`)).data,
    enabled: !!roomId,
  });

  // Live occupancy for the chosen room+shift — only once both are picked.
  const availability = useQuery({
    queryKey: ['availability', roomId, shiftId],
    queryFn: async () =>
      (await api.get<SeatAvailability[]>(`/api/allocations/availability?roomId=${roomId}&shiftId=${shiftId}`))
        .data,
    enabled: !!roomId && !!shiftId,
  });

  const room = rooms.data?.find((r) => r.id === roomId) ?? null;
  const hasFreeSeat = (availability.data ?? []).some((s) => s.status === 'AVAILABLE');

  // Prefer live shift availability once it's loaded; otherwise fall back to the
  // room's own seats so the matrix still renders (seats just aren't bookable yet).
  const seatCells: SeatCell[] = useMemo(() => {
    if (shiftId && availability.data) {
      return availability.data.map((s) => ({ seatId: s.seatId, seatNumber: s.seatNumber, row: s.row, col: s.col, status: s.status as CellStatus }));
    }
    return (roomSeats.data ?? []).map((s) => ({
      seatId: s.id,
      seatNumber: s.seatNumber,
      row: s.row,
      col: s.col,
      status: s.status === 'MAINTENANCE' || s.status === 'INACTIVE' ? s.status : 'UNCHECKED',
    }));
  }, [shiftId, availability.data, roomSeats.data]);
  // Fixed reading-order grid (row then column) rather than trusting each seat's
  // raw row/col as CSS grid coordinates — a sparse layout (aisles, blocked cells)
  // can otherwise leave gaps or collapse everything into one column.
  const sortedSeatCells = useMemo(
    () => [...seatCells].sort((a, b) => a.row - b.row || a.col - b.col),
    [seatCells],
  );
  const selectedSeat = sortedSeatCells.find((s) => s.seatId === seatId) ?? null;

  const selectedMember = members.data?.find((m) => m.id === memberId) ?? null;
  const roomPlans = (plans.data ?? []).filter((p) => p.roomId === roomId);
  const effectivePlanId = roomPlans.some((p) => p.id === planId) ? planId : (roomPlans[0]?.id ?? '');

  // Members who already hold an active seat aren't allocation candidates here.
  const sortedMembers = useMemo(
    () =>
      [...(members.data ?? [])]
        .filter((m) => m.category !== 'CURRENT')
        .filter((m) => matchesQuery(m, search))
        .sort((a, b) => a.fullName.localeCompare(b.fullName)),
    [members.data, search],
  );

  const clearFeedback = () => {
    setError(null);
    setSuccess(null);
  };

  const selectRoom = (id: string) => {
    setRoomId(id);
    setSeatId('');
    setPlanId('');
    clearFeedback();
  };
  const selectShift = (id: string) => {
    setShiftId(id);
    setSeatId('');
    clearFeedback();
  };

  const allocate = useMutation({
    mutationFn: async () => api.post('/api/allocations', { memberId, planId: effectivePlanId, seatId }),
    onSuccess: () => {
      setSuccess(`Allocated seat ${selectedSeat?.seatNumber} to ${selectedMember?.fullName}.`);
      setSeatId('');
      setMemberId('');
      queryClient.invalidateQueries({ queryKey: ['availability', roomId, shiftId] });
      queryClient.invalidateQueries({ queryKey: ['rooms', roomId, 'seats'] });
      queryClient.invalidateQueries({ queryKey: ['members'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['rooms', roomId, 'occupancy'] });
    },
    onError: (e) => {
      const msg = (e as { response?: { data?: { message?: string } } }).response?.data?.message;
      setError(msg ?? 'Allocation failed');
    },
  });

  const enqueue = useMutation({
    mutationFn: async () => api.post('/api/waitlist', { memberId, roomId, shiftId }),
    onSuccess: () => {
      setSuccess(`Added ${selectedMember?.fullName} to the waitlist for ${room?.name}.`);
      setMemberId('');
      queryClient.invalidateQueries({ queryKey: ['members'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
    onError: (e) => {
      const msg = (e as { response?: { data?: { message?: string } } }).response?.data?.message;
      setError(msg ?? 'Could not add to the waitlist');
    },
  });

  return (
    <div>
      <h1 className="page-title">Allocate a seat</h1>
      <p className="page-subtitle mb-5">Pick a room and seat, choose a shift and member, then allocate.</p>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[360px_1.4fr_1fr]">
        {/* LEFT — room + seat matrix */}
        <div className="glass-panel p-5">
          <label className="label">Room</label>
          <select
            className="glass-input"
            value={roomId}
            disabled={rooms.isLoading}
            onChange={(e) => selectRoom(e.target.value)}
          >
            <option value="">{rooms.isLoading ? 'Loading rooms…' : 'Select room…'}</option>
            {rooms.data?.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name} ({r.genderPolicy})
              </option>
            ))}
          </select>

          {!roomId ? (
            <p className="mt-6 text-sm text-slate-400 dark:text-slate-500">Pick a room to see its seat matrix.</p>
          ) : roomSeats.isLoading ? (
            <p className="mt-6 text-sm text-slate-400 dark:text-slate-500">Loading seats…</p>
          ) : sortedSeatCells.length === 0 ? (
            <p className="mt-6 text-sm text-slate-400 dark:text-slate-500">This room has no seats.</p>
          ) : (
            <div className="mt-4">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <span className="text-sm font-medium text-slate-700 dark:text-slate-200">{room?.name}</span>
                {room && (
                  <span className="chip">
                    <Icon name="user" size={12} /> {GENDER_LABEL[room.genderPolicy] ?? room.genderPolicy}
                  </span>
                )}
              </div>

              {!shiftId && (
                <p className="mb-3 text-xs text-slate-400 dark:text-slate-500">
                  Pick a shift to check live availability — seats below just show maintenance/inactive status for now.
                </p>
              )}

              <ScrollArea viewportClassName="max-h-[calc(100vh-420px)] min-h-[7rem] py-1 pr-3">
                <div className="grid gap-1.5" style={{ gridTemplateColumns: 'repeat(5, 2.75rem)' }}>
                  {sortedSeatCells.map((seat) => (
                    <button
                      key={seat.seatId}
                      disabled={seat.status !== 'AVAILABLE'}
                      onClick={() => {
                        setSeatId(seat.seatId);
                        clearFeedback();
                      }}
                      title={`${seat.seatNumber} · ${seat.status}`}
                      className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border text-[11px] font-medium backdrop-blur transition-all duration-150 hover:z-10 hover:scale-110 ${
                        STATUS_STYLE[seat.status]
                      } ${seat.seatId === seatId ? 'ring-2 ring-indigo-400 dark:ring-indigo-300' : ''}`}
                    >
                      {seat.seatNumber}
                    </button>
                  ))}
                </div>
              </ScrollArea>

              <div className="mt-4 flex flex-nowrap items-center gap-2.5 text-[11px] text-slate-500 dark:text-slate-400">
                {shiftId ? (
                  <>
                    <Legend className="bg-emerald-100/70" label="Available" />
                    <Legend className="bg-rose-100/70" label="Occupied" />
                  </>
                ) : (
                  <Legend className="bg-white/50 border-slate-200/60" label="Not checked yet" />
                )}
                <Legend className="bg-amber-100/60" label="Maintenance" />
                <Legend className="bg-slate-200/50" label="Inactive" />
              </div>
            </div>
          )}
        </div>

        {/* MIDDLE — shift, plan, and the allocate/waitlist action */}
        <div className="glass-panel h-fit p-5">
          <label className="label">Shift</label>
          <select
            className="glass-input"
            value={shiftId}
            disabled={shifts.isLoading}
            onChange={(e) => selectShift(e.target.value)}
          >
            <option value="">{shifts.isLoading ? 'Loading shifts…' : 'Select shift…'}</option>
            {shifts.data?.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>

          {roomId && shiftId && (
            <div className="mt-4 space-y-4">
              {roomPlans.length > 0 ? (
                <div>
                  <label className="label">Plan</label>
                  <select className="glass-input" value={effectivePlanId} onChange={(e) => setPlanId(e.target.value)}>
                    {roomPlans.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} — ₹{p.price}
                      </option>
                    ))}
                  </select>
                </div>
              ) : (
                <p className="text-sm text-amber-600 dark:text-amber-400">
                  This room has no plans yet — add one on the Plans page before allocating.
                </p>
              )}

              <div className="space-y-1.5 rounded-xl border border-dashed border-slate-300/60 p-3 text-sm dark:border-white/15">
                <p className="text-slate-500 dark:text-slate-400">
                  Seat:{' '}
                  <span className="font-medium text-slate-700 dark:text-slate-200">
                    {selectedSeat ? selectedSeat.seatNumber : '— pick one on the left'}
                  </span>
                </p>
                <p className="text-slate-500 dark:text-slate-400">
                  Member:{' '}
                  <span className="font-medium text-slate-700 dark:text-slate-200">
                    {selectedMember ? selectedMember.fullName : '— pick one on the right'}
                  </span>
                </p>
              </div>

              {error && (
                <div className="rounded-xl border border-rose-200/60 bg-rose-50/70 px-3 py-2 text-sm text-rose-700 dark:border-rose-500/20 dark:bg-rose-500/10 dark:text-rose-300">
                  {error}
                </div>
              )}
              {success && (
                <div className="rounded-xl border border-emerald-200/60 bg-emerald-50/70 px-3 py-2 text-sm text-emerald-800 dark:border-emerald-500/20 dark:bg-emerald-500/10 dark:text-emerald-300">
                  {success}
                </div>
              )}

              {seatId ? (
                <button
                  onClick={() => {
                    clearFeedback();
                    allocate.mutate();
                  }}
                  disabled={!memberId || !effectivePlanId || allocate.isPending}
                  className="btn-primary w-full"
                >
                  {allocate.isPending ? 'Allocating…' : 'Allocate seat'}
                </button>
              ) : !availability.isLoading && !hasFreeSeat ? (
                <div>
                  <p className="mb-2 text-xs text-slate-500 dark:text-slate-400">
                    No free seats for this room &amp; shift — add the picked member to the waitlist instead.
                  </p>
                  <button
                    onClick={() => {
                      clearFeedback();
                      enqueue.mutate();
                    }}
                    disabled={!memberId || enqueue.isPending}
                    className="btn-primary w-full"
                  >
                    {enqueue.isPending ? 'Adding…' : 'Join waitlist instead'}
                  </button>
                </div>
              ) : (
                <p className="text-sm text-slate-400 dark:text-slate-500">Pick an available seat on the left.</p>
              )}
            </div>
          )}
        </div>

        {/* RIGHT — member list (already-active members aren't shown — they hold a seat) */}
        <div className="glass-panel flex flex-col p-5">
          <label className="label">Member</label>
          <input
            type="text"
            className="glass-input"
            placeholder="Search by name, ID, or mobile…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <ScrollArea className="mt-3" viewportClassName="max-h-[calc(100vh-320px)] min-h-[200px]">
            <div className="space-y-1 pr-2">
              {sortedMembers.map((m) => (
                <button
                  key={m.id}
                  onClick={() => {
                    setMemberId(m.id);
                    clearFeedback();
                  }}
                  className={`flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-sm transition ${
                    m.id === memberId
                      ? 'bg-indigo-50/80 ring-1 ring-indigo-300/60 dark:bg-indigo-500/15 dark:ring-indigo-400/40'
                      : 'hover:bg-white/60 dark:hover:bg-white/10'
                  }`}
                >
                  <span className="min-w-0 truncate text-slate-700 dark:text-slate-200">
                    {m.fullName} <span className="text-xs text-slate-400 dark:text-slate-500">— {m.membershipId}</span>
                  </span>
                  <span className={`shrink-0 rounded-md border px-1.5 py-0.5 text-[10px] ${CATEGORY_TONE[m.category]}`}>
                    {m.statusLabel}
                  </span>
                </button>
              ))}
              {sortedMembers.length === 0 && !members.isLoading && (
                <p className="px-3 py-2 text-sm text-slate-400 dark:text-slate-500">No members match.</p>
              )}
            </div>
          </ScrollArea>
        </div>
      </div>
    </div>
  );
}

function Legend({ className, label }: { className: string; label: string }) {
  return (
    <span className="flex shrink-0 items-center gap-1">
      <span className={`inline-block h-2.5 w-2.5 shrink-0 rounded border border-white/60 ${className}`} />
      {label}
    </span>
  );
}
