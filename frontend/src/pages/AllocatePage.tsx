import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../lib/api';
import type {
  MemberCategory,
  MemberDetail,
  Plan,
  Room,
  Seat,
  SeatAvailability,
  Shift,
  Subscription,
} from '../lib/types';
import Avatar from '../components/Avatar';
import Icon, { type IconName } from '../components/Icon';

type CellStatus = 'AVAILABLE' | 'OCCUPIED' | 'MAINTENANCE' | 'INACTIVE' | 'UNCHECKED';

interface SeatCell {
  seatId: string;
  seatNumber: string;
  row: number;
  col: number;
  status: CellStatus;
}

const STATUS_STYLE: Record<CellStatus, string> = {
  AVAILABLE: 'cursor-pointer border-success/40 bg-success/10 text-success hover:bg-success/20',
  OCCUPIED: 'cursor-not-allowed border-destructive/25 bg-destructive/10 text-destructive',
  MAINTENANCE: 'cursor-not-allowed border-warning/40 bg-warning/12 text-warning',
  INACTIVE: 'cursor-not-allowed border-border bg-muted text-muted-foreground',
  UNCHECKED: 'cursor-not-allowed border-dashed border-border bg-background text-muted-foreground',
};

const SEAT_ICON: Record<CellStatus, IconName> = {
  AVAILABLE: 'allocate',
  OCCUPIED: 'user',
  MAINTENANCE: 'alertCircle',
  INACTIVE: 'close',
  UNCHECKED: 'allocate',
};

const CATEGORY_TONE: Record<MemberCategory, string> = {
  CURRENT: 'bg-success/15 text-success',
  WAITING: 'bg-ochre/15 text-ochre',
  PAST: 'bg-muted text-muted-foreground',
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

function StatPill({ dot, label, value }: { dot: string; label: string; value: number }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-2.5 py-1 text-[12px] font-semibold text-muted-foreground">
      <span className={`h-2 w-2 rounded-full ${dot}`} /> {value} {label}
    </span>
  );
}

/** What the owner is doing: seating someone new, or moving someone already seated. */
type Mode = 'allocate' | 'transfer';

/** The seat a transfer is moving away from, plus the subscription that holds it. */
interface TransferOrigin {
  subscriptionId: string;
  seatId: string;
  seatNumber: string | null;
  roomId: string;
  shiftId: string;
}

export default function AllocatePage() {
  const queryClient = useQueryClient();
  const [mode, setMode] = useState<Mode>('allocate');
  const [roomId, setRoomId] = useState('');
  const [shiftId, setShiftId] = useState('');
  const [seatId, setSeatId] = useState('');
  const [memberId, setMemberId] = useState('');
  const [planId, setPlanId] = useState('');
  const [search, setSearch] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [origin, setOrigin] = useState<TransferOrigin | null>(null);
  const transferring = mode === 'transfer';

  const rooms = useQuery({ queryKey: ['rooms'], queryFn: async () => (await api.get<Room[]>('/api/rooms')).data });
  const shifts = useQuery({ queryKey: ['shifts'], queryFn: async () => (await api.get<Shift[]>('/api/shifts')).data });
  const plans = useQuery({ queryKey: ['plans'], queryFn: async () => (await api.get<Plan[]>('/api/plans')).data });
  const members = useQuery({
    queryKey: ['members'],
    queryFn: async () => (await api.get<MemberDetail[]>('/api/members')).data,
  });

  const roomSeats = useQuery({
    queryKey: ['rooms', roomId, 'seats'],
    queryFn: async () => (await api.get<Seat[]>(`/api/rooms/${roomId}/seats`)).data,
    enabled: !!roomId,
  });

  const availability = useQuery({
    queryKey: ['availability', roomId, shiftId],
    queryFn: async () =>
      (await api.get<SeatAvailability[]>(`/api/allocations/availability?roomId=${roomId}&shiftId=${shiftId}`)).data,
    enabled: !!roomId && !!shiftId,
  });

  const room = rooms.data?.find((r) => r.id === roomId) ?? null;
  const hasFreeSeat = (availability.data ?? []).some((s) => s.status === 'AVAILABLE');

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
  const sortedSeatCells = useMemo(() => [...seatCells].sort((a, b) => a.row - b.row || a.col - b.col), [seatCells]);
  const selectedSeat = sortedSeatCells.find((s) => s.seatId === seatId) ?? null;

  const selectedMember = members.data?.find((m) => m.id === memberId) ?? null;
  const roomPlans = (plans.data ?? []).filter((p) => p.roomId === roomId);
  const effectivePlanId = roomPlans.some((p) => p.id === planId) ? planId : (roomPlans[0]?.id ?? '');
  const effectivePlan = roomPlans.find((p) => p.id === effectivePlanId) ?? null;
  const shiftName = shifts.data?.find((s) => s.id === shiftId)?.name ?? null;

  // Allocating seats someone new; moving one shows only members who already hold a seat.
  const sortedMembers = useMemo(
    () =>
      [...(members.data ?? [])]
        .filter((m) => (transferring ? m.category === 'CURRENT' : m.category !== 'CURRENT'))
        .filter((m) => matchesQuery(m, search))
        .sort((a, b) => a.fullName.localeCompare(b.fullName)),
    [members.data, search, transferring],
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

  /** Switching mode starts from a clean slate — the two flows share the map and member list. */
  const switchMode = (next: Mode) => {
    setMode(next);
    setMemberId('');
    setSeatId('');
    setOrigin(null);
    setSearch('');
    clearFeedback();
    if (next === 'allocate') {
      setRoomId('');
      setShiftId('');
    }
  };

  /**
   * Picking a seated member for a move: look up their live subscription so we know
   * which seat to free and which room/shift the map should show. The room and shift
   * are fixed by that subscription — a transfer only changes the seat.
   */
  const pickForTransfer = useMutation({
    mutationFn: async (m: MemberDetail) => {
      const subs = (await api.get<Subscription[]>(`/api/subscriptions?memberId=${m.id}`)).data;
      const active = subs.find((s) => s.status === 'ACTIVE');
      if (!active) throw new Error('This member has no active subscription to move.');
      return { member: m, active };
    },
    onSuccess: ({ member, active }) => {
      setMemberId(member.id);
      setOrigin({
        subscriptionId: active.id,
        seatId: active.seatId,
        seatNumber: active.seatNumber,
        roomId: active.roomId,
        shiftId: active.shiftId,
      });
      setRoomId(active.roomId);
      setShiftId(active.shiftId);
      setSeatId('');
      clearFeedback();
    },
    onError: (e) => {
      setMemberId('');
      setOrigin(null);
      setError(e instanceof Error ? e.message : 'Could not load this member’s seat.');
    },
  });

  const transfer = useMutation({
    mutationFn: async () => api.post(`/api/subscriptions/${origin!.subscriptionId}/transfer`, { seatId }),
    onSuccess: () => {
      setSuccess(
        `Moved ${selectedMember?.fullName} from seat ${origin?.seatNumber ?? '—'} to ${selectedSeat?.seatNumber}.`,
      );
      setSeatId('');
      setMemberId('');
      setOrigin(null);
      queryClient.invalidateQueries({ queryKey: ['availability', roomId, shiftId] });
      queryClient.invalidateQueries({ queryKey: ['rooms', roomId, 'seats'] });
      queryClient.invalidateQueries({ queryKey: ['rooms', roomId, 'occupancy'] });
      queryClient.invalidateQueries({ queryKey: ['members'] });
      queryClient.invalidateQueries({ queryKey: ['subscriptions'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
    onError: (e) => {
      const msg = (e as { response?: { data?: { message?: string } } }).response?.data?.message;
      setError(msg ?? 'Could not move the seat');
    },
  });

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

  const counts = sortedSeatCells.reduce(
    (acc, s) => {
      acc[s.status] = (acc[s.status] ?? 0) + 1;
      return acc;
    },
    {} as Record<CellStatus, number>,
  );
  const total = sortedSeatCells.length;
  const filledPct = total ? Math.round(((counts.OCCUPIED ?? 0) / total) * 100) : 0;
  const full = !!roomId && !!shiftId && !availability.isLoading && !hasFreeSeat;

  const allocateHint = !roomId
    ? 'Pick a room to begin.'
    : !shiftId
      ? 'Pick a shift to check live availability.'
      : selectedSeat
        ? selectedMember
          ? 'Ready to allocate.'
          : 'Pick a member on the right.'
        : full
          ? 'This room & shift is full — join the waitlist.'
          : 'Pick a free seat on the left.';

  // Moving a seat runs the other way round: member first, then a free seat in their room.
  const transferHint = !origin
    ? 'Pick a seated member on the right.'
    : selectedSeat
      ? 'Ready to move.'
      : full
        ? `${room?.name ?? 'This room'} has no free seat on this shift.`
        : 'Pick the new seat on the left.';

  const hint = transferring ? transferHint : allocateHint;

  return (
    <div className="flex flex-col gap-4 lg:h-[calc(100vh-8rem)]">
      {/* Header */}
      <div className="flex shrink-0 flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-ochre">People</p>
          <h1 className="page-title mt-1">{transferring ? 'Change seat' : 'Seat allocation'}</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-[10px] border border-border bg-card p-0.5">
            {([
              { key: 'allocate' as const, label: 'Allocate', icon: 'allocate' as IconName },
              { key: 'transfer' as const, label: 'Change seat', icon: 'shifts' as IconName },
            ]).map((t) => (
              <button
                key={t.key}
                onClick={() => switchMode(t.key)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[12.5px] font-semibold transition ${
                  mode === t.key ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-accent'
                }`}
              >
                <Icon name={t.icon} size={14} /> {t.label}
              </button>
            ))}
          </div>
          {roomId && shiftId && (
            <>
              <StatPill dot="bg-success" label="Open" value={counts.AVAILABLE ?? 0} />
              <StatPill dot="bg-destructive" label="Occupied" value={counts.OCCUPIED ?? 0} />
              {(counts.MAINTENANCE ?? 0) > 0 && <StatPill dot="bg-warning" label="Hold" value={counts.MAINTENANCE ?? 0} />}
            </>
          )}
        </div>
      </div>

      {/* Top selectors — room · shift · plan */}
      <div className="glass-panel grid shrink-0 grid-cols-1 gap-4 p-4 sm:grid-cols-3">
        <FilterField label="Room">
          <select
            className="glass-input py-1.5"
            value={roomId}
            disabled={rooms.isLoading || transferring}
            onChange={(e) => selectRoom(e.target.value)}
          >
            <option value="">{rooms.isLoading ? 'Loading…' : transferring ? 'Set by the member' : 'Select room…'}</option>
            {rooms.data?.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
              </option>
            ))}
          </select>
        </FilterField>
        <FilterField label="Shift">
          <select
            className="glass-input py-1.5"
            value={shiftId}
            disabled={shifts.isLoading || !roomId || transferring}
            onChange={(e) => selectShift(e.target.value)}
          >
            <option value="">{shifts.isLoading ? 'Loading…' : transferring ? 'Set by the member' : 'Select shift…'}</option>
            {shifts.data?.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </FilterField>
        {transferring ? (
          // A move keeps the plan and the money untouched — only the seat changes.
          <FilterField label="Current seat">
            <div className="flex h-[34px] items-center gap-2 rounded-[10px] border border-input bg-background px-3 text-sm">
              {origin ? (
                <>
                  <Icon name="allocate" size={14} className="shrink-0 text-ochre" />
                  <span className="font-semibold tabular-nums text-foreground">{origin.seatNumber ?? '—'}</span>
                  <span className="truncate text-xs text-muted-foreground">· plan unchanged</span>
                </>
              ) : (
                <span className="text-muted-foreground">Pick a member…</span>
              )}
            </div>
          </FilterField>
        ) : (
          <FilterField label="Plan">
            <select
              className="glass-input py-1.5"
              value={effectivePlanId}
              disabled={!roomId || roomPlans.length === 0}
              onChange={(e) => setPlanId(e.target.value)}
            >
              {roomPlans.length === 0 ? (
                <option value="">{roomId ? 'No plans for this room' : 'Select a room first'}</option>
              ) : (
                roomPlans.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} — ₹{p.price}
                  </option>
                ))
              )}
            </select>
          </FilterField>
        )}
      </div>

      {/* Body — room map | members (50/50, each scrolls internally) */}
      <div className="grid min-h-0 flex-1 grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Room map */}
        <div className="glass-panel flex min-h-0 flex-col p-5">
          <div className="mb-3 flex shrink-0 flex-wrap items-center justify-between gap-x-4 gap-y-2">
            <div>
              <h3 className="font-display text-base font-semibold text-foreground">{room ? room.name : 'Room map'}</h3>
              {roomId && total > 0 && (
                <p className="text-xs text-muted-foreground">
                  {total} seats{shiftId ? ` · ${filledPct}% filled` : ''}
                </p>
              )}
            </div>
            <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
              <Legend className="border-success/40 bg-success/15" label="Open" />
              <Legend className="border-destructive/25 bg-destructive/15" label="Occupied" />
              <Legend className="border-warning/40 bg-warning/15" label="Hold" />
              {transferring && <Legend className="border-dashed border-ochre bg-ochre/10" label="Current" />}
              <Legend className="border-ochre bg-ochre/25" label="Selected" />
            </div>
          </div>

          {!roomId ? (
            <div className="grid flex-1 place-items-center px-6 text-center text-sm text-muted-foreground">
              {transferring ? 'Pick a seated member to see their room and free seats.' : 'Pick a room to see its seat map.'}
            </div>
          ) : roomSeats.isLoading ? (
            <div className="grid flex-1 place-items-center text-sm text-muted-foreground">Loading seats…</div>
          ) : sortedSeatCells.length === 0 ? (
            <div className="grid flex-1 place-items-center text-sm text-muted-foreground">This room has no seats.</div>
          ) : (
            <>
              <div className="mx-auto mb-4 w-max shrink-0 rounded-full border border-border bg-muted/60 px-5 py-1 text-[10.5px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">
                Entrance
              </div>
              {!shiftId && (
                <p className="mb-3 shrink-0 text-center text-xs text-muted-foreground">Pick a shift above to check live availability.</p>
              )}
              <div className="min-h-0 flex-1 overflow-y-auto pr-1">
                <div className="grid gap-2" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(60px, 1fr))' }}>
                  {sortedSeatCells.map((seat) => {
                    const selected = seat.seatId === seatId;
                    // The seat the member is being moved off — shown, but not a target.
                    const isOrigin = transferring && origin?.seatId === seat.seatId;
                    return (
                      <button
                        key={seat.seatId}
                        disabled={seat.status !== 'AVAILABLE' || isOrigin}
                        onClick={() => {
                          setSeatId(seat.seatId);
                          clearFeedback();
                        }}
                        title={isOrigin ? `${seat.seatNumber} · current seat` : `${seat.seatNumber} · ${seat.status}`}
                        className={`relative flex min-h-[62px] flex-col items-center justify-center rounded-xl border transition ${
                          isOrigin
                            ? 'cursor-not-allowed border-2 border-dashed border-ochre bg-ochre/10 text-ochre'
                            : selected
                              ? 'border-2 border-ochre bg-ochre/15 text-ochre ring-2 ring-ochre/25'
                              : STATUS_STYLE[seat.status]
                        }`}
                      >
                        <span className="absolute left-2 top-1.5 text-[10px] font-semibold tabular-nums opacity-80">
                          {seat.seatNumber}
                        </span>
                        {isOrigin ? (
                          <span className="mt-1 text-[10px] font-bold uppercase tracking-wide">Now</span>
                        ) : seat.status === 'MAINTENANCE' ? (
                          <span className="mt-1 text-[10px] font-bold uppercase tracking-wide">Hold</span>
                        ) : seat.status === 'INACTIVE' ? (
                          <span className="mt-1 text-[10px] font-bold uppercase tracking-wide">Off</span>
                        ) : (
                          <Icon name={selected ? 'check' : SEAT_ICON[seat.status]} size={19} className="mt-1" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            </>
          )}
        </div>

        {/* Member queue */}
        <div className="glass-panel flex min-h-0 flex-col p-5">
          <div className="mb-1 flex shrink-0 items-center justify-between">
            <h3 className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              {transferring ? 'Seated members' : 'Waiting queue'}
            </h3>
            <span className="text-[11px] font-semibold text-muted-foreground">{sortedMembers.length} members</span>
          </div>
          <p className="mb-3 shrink-0 text-xs text-muted-foreground">
            {transferring ? 'Members holding a seat right now — pick one to move.' : 'Waiting or past candidates to allocate.'}
          </p>
          <label className="mb-3 flex h-10 shrink-0 items-center gap-2 rounded-[10px] border border-input bg-background px-3">
            <Icon name="search" size={15} className="shrink-0 text-muted-foreground" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search members…"
              className="w-full bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground"
            />
          </label>
          <div className="-mr-1 min-h-0 flex-1 space-y-1 overflow-y-auto pr-1">
            {sortedMembers.map((m) => {
              const picked = m.id === memberId;
              return (
                <div
                  key={m.id}
                  className={`flex items-center gap-2.5 rounded-xl border px-2.5 py-2 transition ${
                    picked ? 'border-primary/40 bg-primary/10' : 'border-transparent hover:bg-accent'
                  }`}
                >
                  <Avatar
                    name={m.fullName}
                    size={32}
                    photoUrl={m.photoKey ? `/api/members/${m.id}/photo` : null}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[13px] font-medium text-foreground">{m.fullName}</div>
                    <div className="flex items-center gap-1.5">
                      <span className="truncate text-[11.5px] tabular-nums text-muted-foreground">{m.membershipId}</span>
                      {transferring && m.currentSeat ? (
                        <span className="shrink-0 rounded-full bg-ochre/15 px-1.5 py-0.5 text-[9.5px] font-semibold tabular-nums text-ochre">
                          {m.currentSeat}
                        </span>
                      ) : (
                        <span className={`shrink-0 rounded-full px-1.5 py-0.5 text-[9.5px] font-semibold ${CATEGORY_TONE[m.category]}`}>
                          {m.statusLabel}
                        </span>
                      )}
                    </div>
                  </div>
                  <button
                    disabled={transferring && pickForTransfer.isPending}
                    onClick={() => {
                      clearFeedback();
                      if (picked) {
                        setMemberId('');
                        setOrigin(null);
                        setSeatId('');
                        return;
                      }
                      if (transferring) pickForTransfer.mutate(m);
                      else setMemberId(m.id);
                    }}
                    className={`inline-flex shrink-0 items-center gap-1 rounded-lg px-2.5 py-1 text-[12px] font-semibold transition disabled:opacity-50 ${
                      picked
                        ? 'bg-primary text-primary-foreground'
                        : 'border border-border bg-card text-foreground hover:bg-accent'
                    }`}
                  >
                    {picked ? (
                      <>
                        <Icon name="check" size={13} /> Picked
                      </>
                    ) : (
                      <>
                        <Icon name="user" size={13} /> {transferring ? 'Move' : 'Pick'}
                      </>
                    )}
                  </button>
                </div>
              );
            })}
            {sortedMembers.length === 0 && !members.isLoading && (
              <p className="px-2 py-2 text-sm text-muted-foreground">No members match.</p>
            )}
          </div>
        </div>
      </div>

      {/* Confirmation bar — seat · shift · plan · member · allocate (equispaced) */}
      <div className="glass-panel flex shrink-0 flex-col gap-3 p-3 xl:flex-row xl:items-center">
        <div className="grid flex-1 grid-cols-2 divide-border sm:grid-cols-4 sm:divide-x">
          {transferring ? (
            <>
              <BarCell
                icon="user"
                label="Member"
                value={selectedMember ? selectedMember.fullName : 'Pick a member'}
                muted={!selectedMember}
              />
              <BarCell icon="allocate" label="From seat" value={origin?.seatNumber ?? '—'} muted={!origin} />
              <BarCell
                icon="check"
                label="To seat"
                value={selectedSeat ? selectedSeat.seatNumber : '—'}
                muted={!selectedSeat}
              />
              <BarCell icon="shifts" label="Shift" value={shiftName ?? '—'} muted={!shiftName} />
            </>
          ) : (
            <>
              <BarCell icon="allocate" label="Seat" value={selectedSeat ? selectedSeat.seatNumber : '—'} muted={!selectedSeat} />
              <BarCell icon="shifts" label="Shift" value={shiftName ?? '—'} muted={!shiftName} />
              <BarCell
                icon="plans"
                label="Plan"
                value={effectivePlan ? `${effectivePlan.name} · ₹${effectivePlan.price}` : '—'}
                muted={!effectivePlan}
              />
              <BarCell
                icon="user"
                label="Member"
                value={selectedMember ? selectedMember.fullName : 'Pick a member'}
                muted={!selectedMember}
              />
            </>
          )}
        </div>

        <div className="flex shrink-0 items-center justify-between gap-3 border-t border-border pt-3 xl:justify-end xl:border-l xl:border-t-0 xl:pl-4 xl:pt-0">
          <span className={`text-xs ${error ? 'text-destructive' : success ? 'text-success' : 'text-muted-foreground'}`}>
            {error ?? success ?? hint}
          </span>
          {transferring ? (
            <button
              onClick={() => {
                clearFeedback();
                transfer.mutate();
              }}
              disabled={!origin || !seatId || transfer.isPending}
              className="btn-primary shrink-0"
            >
              <Icon name="check" size={16} /> {transfer.isPending ? 'Moving…' : 'Move seat'}
            </button>
          ) : full && !selectedSeat ? (
            <button
              onClick={() => {
                clearFeedback();
                enqueue.mutate();
              }}
              disabled={!memberId || enqueue.isPending}
              className="btn-primary shrink-0"
            >
              <Icon name="shifts" size={16} /> {enqueue.isPending ? 'Adding…' : 'Join waitlist'}
            </button>
          ) : (
            <button
              onClick={() => {
                clearFeedback();
                allocate.mutate();
              }}
              disabled={!seatId || !memberId || !effectivePlanId || allocate.isPending}
              className="btn-primary shrink-0"
            >
              <Icon name="check" size={16} /> {allocate.isPending ? 'Allocating…' : 'Allocate seat'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

function Legend({ className, label }: { className: string; label: string }) {
  return (
    <span className="flex items-center gap-1.5">
      <span className={`inline-block h-3 w-3 rounded-[4px] border ${className}`} />
      {label}
    </span>
  );
}

function FilterField({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="mb-1.5 block text-[10.5px] font-semibold uppercase tracking-wider text-muted-foreground">{label}</label>
      {children}
    </div>
  );
}

function BarCell({ icon, label, value, muted }: { icon: IconName; label: string; value: string; muted?: boolean }) {
  return (
    <div className="flex min-w-0 items-center gap-2.5 px-3 py-1 sm:px-4">
      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
        <Icon name={icon} size={16} />
      </span>
      <div className="min-w-0">
        <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">{label}</div>
        <div className={`truncate text-[13px] font-semibold ${muted ? 'text-muted-foreground' : 'text-foreground'}`}>{value}</div>
      </div>
    </div>
  );
}
