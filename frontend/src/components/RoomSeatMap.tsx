import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { api } from '../lib/api';
import type { Room, Seat, SeatLedger, SeatOccupancy, SeatStatus } from '../lib/types';
import Icon from './Icon';
import ScrollArea from './ScrollArea';
import { Skeleton } from './Skeleton';

type SeatKind = 'FREE' | 'OCCUPIED' | 'MAINTENANCE' | 'INACTIVE';

const KIND_STYLE: Record<SeatKind, string> = {
  FREE: 'border-emerald-300/70 bg-emerald-100/70 text-emerald-800 hover:ring-2 hover:ring-emerald-300 dark:border-emerald-400/30 dark:bg-emerald-500/15 dark:text-emerald-200',
  OCCUPIED: 'border-transparent bg-indigo-600 text-white hover:ring-2 hover:ring-indigo-400 dark:bg-indigo-600 dark:text-white',
  MAINTENANCE: 'border-amber-300/70 bg-amber-100/70 text-amber-800 hover:ring-2 hover:ring-amber-300 dark:border-amber-400/30 dark:bg-amber-500/15 dark:text-amber-200',
  INACTIVE: 'border-slate-300/60 bg-slate-200/60 text-slate-400 hover:ring-2 hover:ring-slate-300 dark:border-white/10 dark:bg-white/[0.06] dark:text-slate-500',
};

function seatKind(seat: Seat | undefined, occupied: boolean): SeatKind {
  if (!seat) return 'FREE';
  if (seat.status === 'MAINTENANCE') return 'MAINTENANCE';
  if (seat.status === 'INACTIVE') return 'INACTIVE';
  return occupied ? 'OCCUPIED' : 'FREE';
}

/**
 * Room seat map: renders the room's layout grid, colours each seat by live
 * status (free / occupied / maintenance / inactive), shows the occupant on
 * hover, and lets the owner edit a seat's number and status inline via a
 * popover — persisted with an optimistic update.
 */
export default function RoomSeatMap({ room }: { room: Room }) {
  const qc = useQueryClient();
  const seatsKey = ['rooms', room.id, 'seats'];
  const occKey = ['rooms', room.id, 'occupancy'];

  const seatsQuery = useQuery({
    queryKey: seatsKey,
    queryFn: async () => (await api.get<Seat[]>(`/api/rooms/${room.id}/seats`)).data,
  });
  const occQuery = useQuery({
    queryKey: occKey,
    queryFn: async () => (await api.get<SeatOccupancy[]>(`/api/allocations/occupancy?roomId=${room.id}`)).data,
  });

  const seats = seatsQuery.data ?? [];
  // Reading order (row then column) — used for the counts and as a fallback when
  // a room has no layout grid recorded.
  const sortedSeats = useMemo(
    () => [...seats].sort((a, b) => a.row - b.row || a.col - b.col),
    [seats],
  );
  // Seats keyed by their position, so the map can mirror the room's real floor
  // plan — walkways and blocked cells included — instead of a flat wrapping list.
  const seatAt = useMemo(() => {
    const m = new Map<string, Seat>();
    for (const s of seats) m.set(`${s.row}:${s.col}`, s);
    return m;
  }, [seats]);
  const hasLayout = room.rows > 0 && room.cols > 0 && (room.layout?.length ?? 0) === room.rows;
  // Shrink the cells for a wide hall so the whole floor plan fits the panel
  // rather than forcing the owner to scroll sideways to see the far wall.
  const cellSize = !hasLayout || room.cols <= 6 ? '3.75rem' : room.cols <= 9 ? '3rem' : '2.5rem';
  const occBySeatId = useMemo(
    () => new Map((occQuery.data ?? []).map((o) => [o.seatId, o])),
    [occQuery.data],
  );

  // Floating state: hover tooltip and the click-to-edit popover.
  const [hover, setHover] = useState<{ rect: DOMRect; seat: Seat } | null>(null);
  const [editing, setEditing] = useState<{ rect: DOMRect; seat: Seat } | null>(null);

  if (seatsQuery.isLoading) {
    return (
      <div className="grid w-fit gap-2.5" style={{ gridTemplateColumns: 'repeat(5, 3.75rem)' }}>
        {Array.from({ length: 15 }).map((_, i) => (
          <Skeleton key={i} className="h-[3.75rem] w-[3.75rem]" />
        ))}
      </div>
    );
  }

  if (sortedSeats.length === 0) {
    return <p className="text-sm text-slate-400 dark:text-slate-500">This room has no seats.</p>;
  }

  const counts: Record<SeatKind, number> = { FREE: 0, OCCUPIED: 0, MAINTENANCE: 0, INACTIVE: 0 };
  for (const s of sortedSeats) {
    counts[seatKind(s, (occBySeatId.get(s.id)?.occupants.length ?? 0) > 0)]++;
  }

  return (
    <div className="flex flex-col gap-5">
      {/* Seat grid — mirrors the room's floor plan (walkways included). Scrolls
          both ways so a wide hall or a tall one both stay usable. */}
      <ScrollArea className="shrink-0" viewportClassName="max-h-[calc(100vh-340px)] min-h-[7rem] overflow-x-auto py-1 pr-2">
        <div
          className="grid w-fit gap-2.5"
          style={{ gridTemplateColumns: `repeat(${hasLayout ? room.cols : 5}, ${cellSize})` }}
        >
          {(hasLayout
            ? room.layout.flatMap((cells, r) => cells.map((cell, c) => ({ cell, r, c })))
            : sortedSeats.map((s) => ({ cell: 'SEAT' as const, r: s.row, c: s.col }))
          ).map(({ cell, r, c }) => {
            const seat = seatAt.get(`${r}:${c}`);

            // A walkway: keep the cell so the columns stay aligned, draw nothing.
            if (cell === 'AISLE' || !seat) {
              return <div key={`gap-${r}-${c}`} aria-hidden="true" style={{ width: cellSize, height: cellSize }} />;
            }
            if (cell === 'BLOCKED') {
              return (
                <div
                  key={`blk-${r}-${c}`}
                  aria-hidden="true"
                  style={{ width: cellSize, height: cellSize }}
                  className="flex items-center justify-center rounded-xl border border-dashed border-border text-muted-foreground/50"
                >
                  <Icon name="close" size={14} />
                </div>
              );
            }

            const occ = occBySeatId.get(seat.id);
            const occupied = (occ?.occupants.length ?? 0) > 0;
            const kind = seatKind(seat, occupied);
            const isEditing = editing?.seat.id === seat.id;
            return (
              <button
                key={seat.id}
                type="button"
                onClick={(e) => setEditing({ rect: e.currentTarget.getBoundingClientRect(), seat })}
                onMouseEnter={(e) => setHover({ rect: e.currentTarget.getBoundingClientRect(), seat })}
                onMouseLeave={() => setHover(null)}
                style={{ width: cellSize, height: cellSize }}
                className={`relative flex items-center justify-center rounded-xl border text-[13px] font-semibold backdrop-blur transition-all duration-150 hover:z-10 hover:scale-110 hover:shadow-lg ${KIND_STYLE[kind]} ${
                  isEditing ? 'ring-2 ring-indigo-400' : ''
                }`}
              >
                {seat.seatNumber}
                {occupied && (
                  <span className="animate-pulse-soft absolute -right-1 -top-1 h-2.5 w-2.5 rounded-full bg-ochre ring-2 ring-white dark:ring-slate-900" />
                )}
              </button>
            );
          })}
        </div>
      </ScrollArea>

      {/* Info rail — sits below the grid so it never gets clipped in a narrow panel. */}
      <div className="space-y-3 border-t border-border pt-4">
        <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm text-muted-foreground">
          <Legend className="bg-emerald-100/70 border-emerald-300/70 dark:bg-emerald-500/15" label="Free" count={counts.FREE} />
          <Legend className="bg-indigo-600 border-indigo-700" label="Occupied" count={counts.OCCUPIED} />
          <Legend className="bg-amber-100/70 border-amber-300/70 dark:bg-amber-500/15" label="Maintenance" count={counts.MAINTENANCE} />
          <Legend className="bg-slate-200/60 border-slate-300/60 dark:bg-white/[0.06]" label="Inactive" count={counts.INACTIVE} />
        </div>
        <p className="text-xs text-muted-foreground">
          Hover a seat to see its occupant. Click a seat to edit its number or status.
        </p>
      </div>

      {/* Hover tooltip (hidden while editing) — also portaled to escape the panel's backdrop-filter. */}
      {hover &&
        !editing &&
        createPortal(
          <FloatingCard rect={hover.rect} width={220}>
            <SeatTooltip seat={hover.seat} occ={occBySeatId.get(hover.seat.id)} />
          </FloatingCard>,
          document.body,
        )}

      {/* Edit popover — portaled to body so the panel's backdrop-filter doesn't
          become its containing block and shove it off-screen. */}
      {editing &&
        createPortal(
          <>
            <div className="fixed inset-0 z-30" onClick={() => setEditing(null)} />
            <FloatingCard rect={editing.rect} width={330} z={40}>
            <SeatEditor
              roomId={room.id}
              seat={editing.seat}
              occ={occBySeatId.get(editing.seat.id)}
              siblingNumbers={seats.filter((s) => s.id !== editing.seat.id).map((s) => s.seatNumber.toLowerCase())}
              onClose={() => setEditing(null)}
              onSaved={(updated) => {
                // Optimistic cache write; keep the popover's seat in sync.
                qc.setQueryData<Seat[]>(seatsKey, (old) =>
                  (old ?? []).map((s) => (s.id === updated.id ? updated : s)),
                );
                qc.invalidateQueries({ queryKey: occKey });
                setEditing(null);
              }}
            />
            </FloatingCard>
          </>,
          document.body,
        )}
    </div>
  );
}

function Legend({ className, label, count }: { className: string; label: string; count?: number }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className={`inline-block h-3.5 w-3.5 rounded border ${className}`} />
      <span>{label}</span>
      {count !== undefined && <span className="font-medium tabular-nums text-muted-foreground">{count}</span>}
    </span>
  );
}

/**
 * Fixed-position card anchored under (or above) an element's rect. Renders once
 * hidden, then measures its real size and clamps itself fully inside the
 * viewport (using clientWidth so it never spills past the right edge and creates
 * a horizontal scrollbar). Positions above the anchor when there isn't room below.
 */
function FloatingCard({
  rect,
  width,
  z = 30,
  children,
}: {
  rect: DOMRect;
  width: number;
  z?: number;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<React.CSSProperties>({ visibility: 'hidden', top: 0, left: 0 });

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const vw = document.documentElement.clientWidth;
    const vh = document.documentElement.clientHeight;
    const cw = el.offsetWidth;
    const ch = el.offsetHeight;
    const left = Math.min(Math.max(8, rect.left + rect.width / 2 - cw / 2), vw - cw - 8);
    const placeBelow = vh - rect.bottom > ch + 12;
    const top = placeBelow ? rect.bottom + 8 : Math.max(8, rect.top - ch - 8);
    setPos({ top, left, visibility: 'visible' });
  }, [rect]);

  return (
    <div
      ref={ref}
      className="fixed animate-scale-in break-words rounded-2xl border border-slate-200 bg-white p-3.5 shadow-2xl ring-1 ring-black/5 dark:border-white/10 dark:bg-slate-800 dark:ring-black/40"
      style={{ width, maxWidth: 'calc(100vw - 16px)', zIndex: z, ...pos }}
      onClick={(e) => e.stopPropagation()}
    >
      {children}
    </div>
  );
}

function SeatTooltip({ seat, occ }: { seat: Seat; occ?: SeatOccupancy }) {
  const occupants = occ?.occupants ?? [];
  return (
    <div className="text-xs">
      <div className="flex items-center justify-between">
        <span className="text-sm font-semibold text-slate-800 dark:text-slate-100">Seat {seat.seatNumber}</span>
        <StatusPill status={seat.status} occupied={occupants.length > 0} />
      </div>
      {occupants.length === 0 ? (
        <p className="mt-1 text-slate-400 dark:text-slate-500">
          {seat.status === 'ACTIVE' ? 'Available' : seat.status === 'MAINTENANCE' ? 'Under maintenance' : 'Inactive'}
        </p>
      ) : (
        <ul className="mt-1.5 space-y-1.5">
          {occupants.map((o) => (
            <li key={o.subscriptionId ?? o.memberId} className="text-slate-600 dark:text-slate-300">
              <span className="font-medium text-slate-800 dark:text-slate-100">{o.memberName}</span>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                {[o.shiftName, o.planName].filter(Boolean).join(' · ')}
                {o.endDate ? ` · till ${o.endDate}` : ''}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function StatusPill({ status, occupied }: { status: SeatStatus; occupied: boolean }) {
  const [cls, label] =
    status === 'MAINTENANCE'
      ? ['bg-amber-100/80 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300', 'maintenance']
      : status === 'INACTIVE'
        ? ['bg-slate-200/70 text-slate-500 dark:bg-white/10 dark:text-slate-300', 'inactive']
        : occupied
          ? ['bg-indigo-100/80 text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-300', 'occupied']
          : ['bg-emerald-100/80 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300', 'free'];
  return <span className={`rounded-md px-1.5 py-0.5 text-[10px] font-medium ${cls}`}>{label}</span>;
}

const seatSchema = z.object({
  seatNumber: z.string().trim().min(1, 'Required').max(12, 'Too long'),
  status: z.enum(['ACTIVE', 'MAINTENANCE', 'INACTIVE']),
  nearWindow: z.boolean(),
  plugPoint: z.boolean(),
  locker: z.boolean(),
});
type SeatForm = z.infer<typeof seatSchema>;

function SeatEditor({
  roomId,
  seat,
  occ,
  siblingNumbers,
  onClose,
  onSaved,
}: {
  roomId: string;
  seat: Seat;
  occ?: SeatOccupancy;
  siblingNumbers: string[];
  onClose: () => void;
  onSaved: (s: Seat) => void;
}) {
  const [serverError, setServerError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting, isDirty },
  } = useForm<SeatForm>({
    resolver: zodResolver(seatSchema),
    defaultValues: {
      seatNumber: seat.seatNumber,
      status: seat.status,
      nearWindow: seat.nearWindow,
      plugPoint: seat.plugPoint,
      locker: seat.locker,
    },
  });

  const save = useMutation({
    mutationFn: async (form: SeatForm) =>
      (await api.patch<Seat>(`/api/rooms/${roomId}/seats/${seat.id}`, form)).data,
    onSuccess: onSaved,
    onError: (e) => {
      const msg = (e as { response?: { data?: { message?: string } } }).response?.data?.message;
      setServerError(msg ?? 'Could not save the seat');
    },
  });

  const onSubmit = (form: SeatForm) => {
    setServerError(null);
    if (siblingNumbers.includes(form.seatNumber.trim().toLowerCase())) {
      setError('seatNumber', { message: 'Another seat already uses this number' });
      return;
    }
    save.mutate(form);
  };

  const occupied = (occ?.occupants.length ?? 0) > 0;

  // Focus the field without letting the browser scroll-into-view: this popover is
  // position:fixed near the screen edge, and a scrolling focus would shove the
  // whole page sideways.
  const { ref: registerRef, ...seatNumberField } = register('seatNumber');
  const inputRef = useRef<HTMLInputElement | null>(null);
  useEffect(() => {
    inputRef.current?.focus({ preventScroll: true });
  }, []);

  // Who has sat here and what the seat has earned — loaded lazily with the popover.
  const ledger = useQuery({
    queryKey: ['seat-ledger', seat.id],
    queryFn: async () => (await api.get<SeatLedger>(`/api/seats/${seat.id}/ledger`)).data,
  });

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="text-sm">
      <div className="mb-2 flex items-center justify-between">
        <span className="font-semibold text-slate-800 dark:text-slate-100">Edit seat</span>
        <button type="button" onClick={onClose} className="rounded-md p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200">
          <Icon name="close" size={16} />
        </button>
      </div>

      <label className="label">Seat number</label>
      <input
        className="glass-input"
        {...seatNumberField}
        ref={(el) => {
          registerRef(el);
          inputRef.current = el;
        }}
      />
      {errors.seatNumber && <p className="field-error">{errors.seatNumber.message}</p>}

      <label className="label mt-2">Status</label>
      <select className="glass-input" {...register('status')}>
        <option value="ACTIVE">Active</option>
        <option value="MAINTENANCE">Maintenance</option>
        <option value="INACTIVE">Inactive</option>
      </select>

      <div className="mt-2.5 flex flex-wrap gap-x-3 gap-y-1.5 text-xs text-slate-600 dark:text-slate-300">
        <label className="flex items-center gap-1.5"><input type="checkbox" {...register('nearWindow')} /> Window</label>
        <label className="flex items-center gap-1.5"><input type="checkbox" {...register('plugPoint')} /> Plug</label>
        <label className="flex items-center gap-1.5"><input type="checkbox" {...register('locker')} /> Locker</label>
      </div>

      {occupied && (
        <p className="mt-2 rounded-lg bg-indigo-50/70 px-2 py-1.5 text-[11px] text-indigo-700 dark:bg-indigo-500/10 dark:text-indigo-300">
          Occupied by {occ!.occupants.map((o) => o.memberName).join(', ')}. Marking it inactive won't end the allocation.
        </p>
      )}
      {serverError && <p className="field-error">{serverError}</p>}

      <div className="mt-3 flex justify-end gap-2">
        <button type="button" onClick={onClose} className="glass-btn py-1.5 text-xs">Cancel</button>
        <button type="submit" disabled={isSubmitting || !isDirty} className="btn-primary py-1.5 text-xs">
          {isSubmitting ? 'Saving…' : 'Save'}
        </button>
      </div>

      {/* What this seat has actually done for the business. */}
      <div className="mt-3 border-t border-border pt-3">
        <div className="mb-2 flex items-baseline justify-between">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Seat history
          </span>
          {ledger.data && (
            <span className="text-[11px] font-semibold tabular-nums text-success">
              ₹{Math.round(ledger.data.totalRevenue).toLocaleString('en-IN')} earned
            </span>
          )}
        </div>

        {ledger.isLoading ? (
          <p className="text-[11px] text-muted-foreground">Loading…</p>
        ) : !ledger.data || ledger.data.stints.length === 0 ? (
          <p className="text-[11px] text-muted-foreground">Nobody has sat here yet.</p>
        ) : (
          <>
            <p className="mb-2 text-[11px] text-muted-foreground">
              {ledger.data.distinctMembers} member{ledger.data.distinctMembers === 1 ? '' : 's'} ·{' '}
              {ledger.data.stintCount} stint{ledger.data.stintCount === 1 ? '' : 's'} ·{' '}
              {ledger.data.occupiedDays} occupied days
            </p>
            <ul className="max-h-40 space-y-1.5 overflow-y-auto pr-1">
              {ledger.data.stints.map((st) => (
                <li key={st.subscriptionId + st.from} className="flex items-start justify-between gap-2 text-[11px]">
                  <div className="min-w-0">
                    <div className="truncate font-medium text-foreground">
                      {st.memberName ?? 'Unknown'}
                      {st.current && <span className="ml-1 text-[10px] font-semibold text-primary">now</span>}
                    </div>
                    <div className="tabular-nums text-muted-foreground">
                      {shortDay(st.from)} → {st.to ? shortDay(st.to) : 'now'} · {st.days}d
                    </div>
                  </div>
                  <span className="shrink-0 tabular-nums text-muted-foreground">
                    ₹{Math.round(st.revenue).toLocaleString('en-IN')}
                  </span>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </form>
  );
}

const shortDay = (iso: string) =>
  new Date(iso).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: '2-digit' });
