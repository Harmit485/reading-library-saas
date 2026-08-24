import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { api } from '../lib/api';
import type { AllocationMode, CellType, GenderPolicy, Room, SeatOccupancy } from '../lib/types';
import RoomSeatMap from '../components/RoomSeatMap';
import ScrollArea from '../components/ScrollArea';
import Modal from '../components/Modal';
import Icon from '../components/Icon';
import EmptyState from '../components/EmptyState';
import { SkeletonCards } from '../components/Skeleton';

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

export default function RoomsPage() {
  const queryClient = useQueryClient();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [editing, setEditing] = useState<Room | null>(null);
  const [adding, setAdding] = useState(false);

  const roomsQuery = useQuery({
    queryKey: ['rooms'],
    queryFn: async () => (await api.get<Room[]>('/api/rooms')).data,
  });

  const rooms = roomsQuery.data ?? [];
  const selectedRoom = rooms.find((r) => r.id === selectedId) ?? null;

  return (
    <div>
      <div className="mb-5 flex items-start justify-between gap-3">
        <div>
          <h1 className="page-title">Rooms</h1>
          <p className="page-subtitle">Pick a room to view its live seat map.</p>
        </div>
        <button onClick={() => setAdding(true)} className="btn-primary shrink-0">
          <Icon name="plus" size={16} /> Add room
        </button>
      </div>

      <div className="flex flex-col gap-8 lg:flex-row lg:items-start">
        {/* Room list */}
        <div className="w-full lg:w-[380px] lg:shrink-0">
          <ScrollArea viewportClassName="max-h-[calc(100vh-200px)] py-1 pl-0.5 pr-5">
            <div className="stagger space-y-3">
              {roomsQuery.isLoading && <SkeletonCards count={3} />}
              {rooms.map((room) => (
                <div
                  key={room.id}
                  className={`glass-panel hover-lift group flex items-center justify-between gap-2 p-5 hover:bg-white/70 dark:hover:bg-white/[0.08] ${
                    selectedId === room.id ? 'ring-2 ring-indigo-300/60 dark:ring-indigo-400/40' : ''
                  }`}
                >
                  <button onClick={() => setSelectedId(room.id)} className="min-w-0 flex-1 text-left">
                    <div className="flex items-center gap-2">
                      <span className="text-[15px] font-semibold text-slate-800 dark:text-slate-100">{room.name}</span>
                      <span className="text-xs text-slate-500 dark:text-slate-400">{seatCount(room)} seats</span>
                    </div>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      <span className="chip">{room.genderPolicy}</span>
                      <span className="chip">{room.allocationMode}</span>
                      <span className="chip">{room.ac ? 'AC' : 'Non-AC'}</span>
                    </div>
                  </button>
                  <button
                    onClick={() => setEditing(room)}
                    title="Edit room"
                    className="shrink-0 rounded-lg p-2 text-slate-400 opacity-0 transition hover:bg-white/70 hover:text-indigo-600 focus:opacity-100 group-hover:opacity-100 dark:hover:bg-white/10 dark:hover:text-indigo-300"
                  >
                    <Icon name="edit" size={16} />
                  </button>
                </div>
              ))}
              {rooms.length === 0 && !roomsQuery.isLoading && (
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
              )}
            </div>
          </ScrollArea>
        </div>

        {/* Seat map */}
        <div className="min-w-0 flex-1">
          {selectedRoom ? (
            <div className="glass-panel w-full max-w-2xl p-6">
              <div className="mb-4 flex items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="font-display text-lg font-semibold text-slate-800 dark:text-slate-100">
                      {selectedRoom.name}
                    </h2>
                    <button
                      onClick={() => setEditing(selectedRoom)}
                      title="Edit room"
                      className="rounded-lg p-1.5 text-slate-400 transition hover:bg-white/70 hover:text-indigo-600 dark:hover:bg-white/10 dark:hover:text-indigo-300"
                    >
                      <Icon name="edit" size={15} />
                    </button>
                  </div>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    {seatCount(selectedRoom)} seats · {selectedRoom.genderPolicy} · {selectedRoom.allocationMode} ·{' '}
                    {selectedRoom.ac ? 'AC' : 'Non-AC'}
                  </p>
                </div>
              </div>
              <RoomSeatMap room={selectedRoom} />
            </div>
          ) : (
            <div className="glass-soft flex min-h-[280px] w-full max-w-2xl items-center justify-center p-6">
              <EmptyState icon="rooms" title="Select a room" hint="Pick a room on the left to view its live seat map." />
            </div>
          )}
        </div>
      </div>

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
            <p className="mt-1 text-xs text-slate-400 dark:text-slate-500">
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
        <label className="flex items-center gap-2 text-sm text-slate-600 dark:text-slate-300">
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
            className="glass-btn mr-auto text-rose-600 hover:bg-rose-50/80 dark:text-rose-400 dark:hover:bg-rose-500/10"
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
          <p className="mt-1 text-xs text-slate-400 dark:text-slate-500">Comma-separated.</p>
        </div>
        <label className="flex items-center gap-2 text-sm text-slate-600 dark:text-slate-300">
          <input type="checkbox" {...register('ac')} /> Air-conditioned
        </label>
        <p className="text-xs text-slate-400 dark:text-slate-500">
          Seat count is fixed after creation — edit individual seats on the map.
        </p>
        {serverError && <p className="field-error">{serverError}</p>}
      </form>
    </Modal>
  );
}
