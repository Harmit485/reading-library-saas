import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { api } from '../lib/api';
import type { AllocationMode, CellType, GenderPolicy, Room, SeatOccupancy } from '../lib/types';
import RoomSeatMap from '../components/RoomSeatMap';
import Modal from '../components/Modal';
import Icon from '../components/Icon';
import EmptyState from '../components/EmptyState';

/** Fixed column count used to materialise + number seats (A1…A5, B1…) — matches
 *  the 5-per-row seat map so labels line up with the grid. */
const SEAT_GRID_COLS = 5;

/** Count the SEAT cells in a room's layout (works for old grid rooms too). */
function seatCount(room: Room): number {
  return room.layout.reduce((n, row) => n + row.filter((c) => c === 'SEAT').length, 0);
}

/** Turn a plain seat count into a rows × SEAT_GRID_COLS layout with exactly `seats` seats. */
function buildLayout(seats: number): CellType[][] {
  const rows = Math.ceil(seats / SEAT_GRID_COLS);
  return Array.from({ length: rows }, (_, r) =>
    Array.from({ length: SEAT_GRID_COLS }, (_, c) => (r * SEAT_GRID_COLS + c < seats ? 'SEAT' : 'AISLE')),
  );
}

const GENDER_LABEL: Record<string, string> = { ANY: 'Any', LADIES: 'Ladies', GENTS: 'Gents' };
const ALLOC_LABEL: Record<string, string> = {
  DEDICATED: 'Dedicated',
  FLOATING: 'Floating',
  SHIFT_BASED_DEDICATED: 'Shift-based',
};
const genderChipClass = (g: string) =>
  g === 'LADIES' ? 'bg-ochre/15 text-ochre' : g === 'GENTS' ? 'bg-chart-5/15 text-chart-5' : 'bg-primary/10 text-primary';

export default function RoomsPage() {
  const queryClient = useQueryClient();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [editing, setEditing] = useState<Room | null>(null);
  const [adding, setAdding] = useState(false);

  const [seatsToAdd, setSeatsToAdd] = useState('5');
  const [addSeatsError, setAddSeatsError] = useState<string | null>(null);

  const roomsQuery = useQuery({
    queryKey: ['rooms'],
    queryFn: async () => (await api.get<Room[]>('/api/rooms')).data,
  });

  const rooms = roomsQuery.data ?? [];
  // Default the right-hand seat matrix to the first room until one is explicitly picked.
  const activeId = selectedId ?? rooms[0]?.id ?? null;
  const activeRoom = rooms.find((r) => r.id === activeId) ?? null;

  const addSeats = useMutation({
    mutationFn: async () => (await api.post<unknown>(`/api/rooms/${activeId}/seats`, { count: Number(seatsToAdd) })).data,
    onSuccess: () => {
      setAddSeatsError(null);
      queryClient.invalidateQueries({ queryKey: ['rooms'] });
      queryClient.invalidateQueries({ queryKey: ['rooms', activeId, 'seats'] });
      queryClient.invalidateQueries({ queryKey: ['rooms', activeId, 'occupancy'] });
    },
    onError: (e) =>
      setAddSeatsError((e as { response?: { data?: { message?: string } } }).response?.data?.message ?? 'Could not add seats'),
  });

  const roomMeta = (room: Room) =>
    `${seatCount(room)} seats · ${ALLOC_LABEL[room.allocationMode] ?? room.allocationMode} · ${room.ac ? 'AC' : 'Non-AC'}`;

  return (
    <div className="flex flex-col lg:h-[calc(100vh-8rem)]">
      <div className="mb-5 flex shrink-0 flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-ochre">Library</p>
          <h1 className="page-title mt-1.5">Rooms &amp; seats</h1>
          <p className="page-subtitle">Pick a room on the left to view and edit its seat map.</p>
        </div>
        <button onClick={() => setAdding(true)} className="btn-primary shrink-0">
          <Icon name="plus" size={16} /> Add room
        </button>
      </div>

      {roomsQuery.isLoading ? (
        <div className="glass-panel grid flex-1 place-items-center text-sm text-muted-foreground">Loading rooms…</div>
      ) : rooms.length === 0 ? (
        <div className="grid flex-1 place-items-center">
          <EmptyState
            icon="rooms"
            title="No rooms yet"
            hint="Add your first room to generate its seats."
            action={
              <button onClick={() => setAdding(true)} className="btn-primary">
                <Icon name="plus" size={16} /> Add room
              </button>
            }
          />
        </div>
      ) : (
        <div className="grid min-h-0 flex-1 grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.9fr)]">
          {/* LEFT — scrollable room list */}
          <div className="glass-panel flex min-h-0 flex-col p-4">
            <div className="mb-3 flex shrink-0 items-center justify-between">
              <h3 className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Rooms</h3>
              <span className="text-[11px] font-semibold text-muted-foreground">{rooms.length}</span>
            </div>
            <div className="min-h-0 flex-1 space-y-1.5 overflow-y-auto pr-1">
              {rooms.map((room) => {
                const active = room.id === activeId;
                return (
                  <button
                    key={room.id}
                    onClick={() => {
                      setSelectedId(room.id);
                      setAddSeatsError(null);
                    }}
                    className={`flex w-full items-center gap-3 rounded-xl border px-3 py-2.5 text-left transition ${
                      active ? 'border-primary/40 bg-primary/10' : 'border-border bg-card hover:bg-accent'
                    }`}
                  >
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-accent text-primary">
                      <Icon name="rooms" size={18} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-[13.5px] font-semibold text-foreground">{room.name}</div>
                      <div className="truncate text-xs text-muted-foreground">{roomMeta(room)}</div>
                    </div>
                    <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10.5px] font-semibold ${genderChipClass(room.genderPolicy)}`}>
                      {GENDER_LABEL[room.genderPolicy] ?? room.genderPolicy}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* RIGHT — seat matrix of the active room */}
          <div className="glass-panel flex min-h-0 flex-col p-5">
            {activeRoom ? (
              <>
                <div className="mb-4 flex shrink-0 flex-wrap items-start justify-between gap-3">
                  <div>
                    <h3 className="font-display text-lg font-semibold text-foreground">{activeRoom.name}</h3>
                    <p className="text-xs text-muted-foreground">
                      {seatCount(activeRoom)} seats · {GENDER_LABEL[activeRoom.genderPolicy] ?? activeRoom.genderPolicy} ·{' '}
                      {ALLOC_LABEL[activeRoom.allocationMode] ?? activeRoom.allocationMode} · {activeRoom.ac ? 'AC' : 'Non-AC'}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="flex items-center gap-1.5 rounded-[11px] border border-border bg-card px-2 py-1">
                      <input
                        type="number"
                        min={1}
                        max={200}
                        value={seatsToAdd}
                        onChange={(e) => setSeatsToAdd(e.target.value)}
                        aria-label="Seats to add"
                        className="w-12 bg-transparent px-1 text-sm tabular-nums text-foreground outline-none"
                      />
                      <button
                        onClick={() => {
                          setAddSeatsError(null);
                          if (Number(seatsToAdd) > 0) addSeats.mutate();
                        }}
                        disabled={addSeats.isPending || !(Number(seatsToAdd) > 0)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-2.5 py-1.5 text-[12.5px] font-semibold text-primary-foreground transition hover:bg-primary/90 disabled:opacity-50"
                      >
                        <Icon name="plus" size={14} /> {addSeats.isPending ? 'Adding…' : 'Add seats'}
                      </button>
                    </div>
                    <button onClick={() => setEditing(activeRoom)} className="glass-btn">
                      <Icon name="edit" size={15} /> Edit
                    </button>
                  </div>
                </div>
                {addSeatsError && (
                  <div className="mb-3 shrink-0 rounded-xl border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
                    {addSeatsError}
                  </div>
                )}
                <div className="min-h-0 flex-1 overflow-y-auto pr-1">
                  <RoomSeatMap room={activeRoom} />
                </div>
              </>
            ) : (
              <div className="grid flex-1 place-items-center text-sm text-muted-foreground">Select a room to see its seat map.</div>
            )}
          </div>
        </div>
      )}

      {adding && (
        <AddRoomModal
          onClose={() => setAdding(false)}
          onCreated={(room) => {
            queryClient.invalidateQueries({ queryKey: ['rooms'] });
            setSelectedId(room.id);
            setAdding(false);
          }}
        />
      )}

      {editing && (
        <RoomEditModal
          room={editing}
          onClose={() => setEditing(null)}
          onSaved={(updated) => {
            queryClient.setQueryData<Room[]>(['rooms'], (old) =>
              (old ?? []).map((r) => (r.id === updated.id ? updated : r)),
            );
            setEditing(null);
          }}
          onDeleted={(deletedId) => {
            queryClient.setQueryData<Room[]>(['rooms'], (old) => (old ?? []).filter((r) => r.id !== deletedId));
            if (selectedId === deletedId) setSelectedId(null);
            setEditing(null);
          }}
        />
      )}
    </div>
  );
}

const addRoomSchema = z.object({
  name: z.string().trim().min(1, 'Name is required'),
  seats: z.coerce.number().int('Whole number').min(1, 'At least 1 seat').max(300, 'Max 300 seats per room'),
  genderPolicy: z.enum(['ANY', 'LADIES', 'GENTS']),
  allocationMode: z.enum(['DEDICATED', 'FLOATING', 'SHIFT_BASED_DEDICATED']),
  ac: z.boolean(),
});
type AddRoomForm = z.infer<typeof addRoomSchema>;

function AddRoomModal({ onClose, onCreated }: { onClose: () => void; onCreated: (r: Room) => void }) {
  const [serverError, setServerError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<AddRoomForm>({
    resolver: zodResolver(addRoomSchema),
    defaultValues: { name: '', seats: 20, genderPolicy: 'ANY', allocationMode: 'DEDICATED', ac: false },
  });

  const create = useMutation({
    mutationFn: async (form: AddRoomForm) => {
      const layout = buildLayout(form.seats);
      const body = {
        name: form.name,
        genderPolicy: form.genderPolicy,
        allocationMode: form.allocationMode,
        ac: form.ac,
        rows: layout.length,
        cols: SEAT_GRID_COLS,
        layout,
      };
      return (await api.post<Room>('/api/rooms', body)).data;
    },
    onSuccess: onCreated,
    onError: (e) =>
      setServerError((e as { response?: { data?: { message?: string } } }).response?.data?.message ?? 'Could not create room'),
  });

  return (
    <Modal
      title="Add a room"
      onClose={onClose}
      footer={
        <>
          <button onClick={onClose} className="glass-btn">Cancel</button>
          <button form="add-room" type="submit" disabled={create.isPending} className="btn-primary">
            {create.isPending ? 'Creating…' : 'Create room'}
          </button>
        </>
      }
    >
      <form id="add-room" onSubmit={handleSubmit((f) => { setServerError(null); create.mutate(f); })} className="space-y-3">
        <div>
          <label className="label">Name</label>
          <input className="glass-input" placeholder="Hall B" autoFocus {...register('name')} />
          {errors.name && <p className="field-error">{errors.name.message}</p>}
        </div>
        <div>
          <label className="label">Number of seats</label>
          <input type="number" min={1} max={300} className="glass-input" {...register('seats')} />
          {errors.seats ? (
            <p className="field-error">{errors.seats.message}</p>
          ) : (
            <p className="mt-1 text-xs text-muted-foreground">
              Seats are laid out automatically and numbered 1, 2, 3… on a scrollable map.
            </p>
          )}
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label">Gender policy</label>
            <select className="glass-input" {...register('genderPolicy')}>
              <option value="ANY">Any</option>
              <option value="LADIES">Ladies</option>
              <option value="GENTS">Gents</option>
            </select>
          </div>
          <div>
            <label className="label">Allocation</label>
            <select className="glass-input" {...register('allocationMode')}>
              <option value="DEDICATED">Dedicated</option>
              <option value="FLOATING">Floating</option>
              <option value="SHIFT_BASED_DEDICATED">Shift-based</option>
            </select>
          </div>
        </div>
        <label className="flex items-center gap-2 text-sm text-muted-foreground">
          <input type="checkbox" {...register('ac')} /> Air-conditioned
        </label>
        {serverError && <p className="field-error">{serverError}</p>}
      </form>
    </Modal>
  );
}

const roomSchema = z.object({
  name: z.string().trim().min(1, 'Name is required'),
  genderPolicy: z.enum(['ANY', 'LADIES', 'GENTS']),
  allocationMode: z.enum(['DEDICATED', 'FLOATING', 'SHIFT_BASED_DEDICATED']),
  ac: z.boolean(),
  amenities: z.string(),
});
type RoomForm = z.infer<typeof roomSchema>;

function RoomEditModal({
  room,
  onClose,
  onSaved,
  onDeleted,
}: {
  room: Room;
  onClose: () => void;
  onSaved: (r: Room) => void;
  onDeleted: (id: string) => void;
}) {
  const [serverError, setServerError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const {
    register,
    handleSubmit,
    formState: { errors, isDirty },
  } = useForm<RoomForm>({
    resolver: zodResolver(roomSchema),
    defaultValues: {
      name: room.name,
      genderPolicy: room.genderPolicy as GenderPolicy,
      allocationMode: room.allocationMode as AllocationMode,
      ac: room.ac,
      amenities: (room.amenities ?? []).join(', '),
    },
  });

  const save = useMutation({
    mutationFn: async (form: RoomForm) => {
      const body = {
        name: form.name,
        genderPolicy: form.genderPolicy,
        allocationMode: form.allocationMode,
        ac: form.ac,
        amenities: form.amenities.split(',').map((a) => a.trim()).filter(Boolean),
      };
      return (await api.patch<Room>(`/api/rooms/${room.id}`, body)).data;
    },
    onSuccess: onSaved,
    onError: (e) =>
      setServerError((e as { response?: { data?: { message?: string } } }).response?.data?.message ?? 'Could not save'),
  });

  const handleDelete = async () => {
    setServerError(null);
    setDeleting(true);
    try {
      // Guard: don't delete a room that still has people allocated to its seats.
      const occ = (await api.get<SeatOccupancy[]>(`/api/allocations/occupancy?roomId=${room.id}`)).data;
      const occupied = occ.reduce((n, s) => n + s.occupants.length, 0);
      if (occupied > 0) {
        setServerError(`This room has ${occupied} active allocation${occupied > 1 ? 's' : ''} — cancel them before deleting.`);
        return;
      }
      if (!window.confirm(`Delete "${room.name}" and its ${seatCount(room)} seats? This cannot be undone.`)) {
        return;
      }
      await api.delete(`/api/rooms/${room.id}`);
      onDeleted(room.id);
    } catch (e) {
      setServerError((e as { response?: { data?: { message?: string } } }).response?.data?.message ?? 'Could not delete room');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <Modal
      title={`Edit ${room.name}`}
      onClose={onClose}
      footer={
        <>
          <button
            onClick={handleDelete}
            disabled={deleting}
            className="glass-btn mr-auto text-destructive hover:bg-destructive/10"
          >
            {deleting ? 'Deleting…' : 'Delete room'}
          </button>
          <button onClick={onClose} className="glass-btn">Cancel</button>
          <button
            form="room-edit"
            type="submit"
            disabled={save.isPending || !isDirty}
            className="btn-primary"
          >
            {save.isPending ? 'Saving…' : 'Save changes'}
          </button>
        </>
      }
    >
      <form id="room-edit" onSubmit={handleSubmit((f) => { setServerError(null); save.mutate(f); })} className="space-y-3">
        <div>
          <label className="label">Name</label>
          <input className="glass-input" {...register('name')} />
          {errors.name && <p className="field-error">{errors.name.message}</p>}
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label">Gender policy</label>
            <select className="glass-input" {...register('genderPolicy')}>
              <option value="ANY">Any</option>
              <option value="LADIES">Ladies</option>
              <option value="GENTS">Gents</option>
            </select>
          </div>
          <div>
            <label className="label">Allocation</label>
            <select className="glass-input" {...register('allocationMode')}>
              <option value="DEDICATED">Dedicated</option>
              <option value="FLOATING">Floating</option>
              <option value="SHIFT_BASED_DEDICATED">Shift-based</option>
            </select>
          </div>
        </div>
        <div>
          <label className="label">Amenities</label>
          <input className="glass-input" placeholder="Wifi, Locker, Water" {...register('amenities')} />
          <p className="mt-1 text-xs text-muted-foreground">Comma-separated.</p>
        </div>
        <label className="flex items-center gap-2 text-sm text-muted-foreground">
          <input type="checkbox" {...register('ac')} /> Air-conditioned
        </label>
        <p className="text-xs text-muted-foreground">
          Add more seats any time from the seat-map view; edit individual seats on the map.
        </p>
        {serverError && <p className="field-error">{serverError}</p>}
      </form>
    </Modal>
  );
}
