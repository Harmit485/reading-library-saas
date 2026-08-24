import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { api } from '../lib/api';
import type { ApiErrorBody, Shift } from '../lib/types';
import Modal from '../components/Modal';
import Icon from '../components/Icon';
import EmptyState from '../components/EmptyState';
import { SkeletonRows } from '../components/Skeleton';

const toMinutes = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
};
const toHHMM = (mins: number) =>
  `${String(Math.floor(mins / 60)).padStart(2, '0')}:${String(mins % 60).padStart(2, '0')}`;
const durationLabel = (s: { startMinute: number; endMinute: number }) => {
  let d = s.endMinute - s.startMinute;
  if (d <= 0) d += 1440; // overnight shift
  return `${Math.round(d / 60)}h`;
};

interface CreateShiftResult {
  shift: Shift;
  overlapsWith: string[];
}

export default function ShiftsPage() {
  const queryClient = useQueryClient();
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<Shift | null>(null);

  const shiftsQuery = useQuery({
    queryKey: ['shifts'],
    queryFn: async () => (await api.get<Shift[]>('/api/shifts')).data,
  });

  const shifts = shiftsQuery.data ?? [];

  return (
    <div className="flex flex-col lg:h-[calc(100vh-8rem)]">
      <div className="mb-5 flex shrink-0 flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-ochre">Library</p>
          <h1 className="page-title mt-1.5">Shifts</h1>
          <p className="page-subtitle max-w-xl">
            Time windows members can book. A single seat can serve different members across shifts —
            overlaps are allowed (a full-day shift overlaps its sub-shifts) but flagged.
          </p>
        </div>
        <button onClick={() => setAdding(true)} className="btn-primary shrink-0">
          <Icon name="plus" size={16} /> Add shift
        </button>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto pr-1">
      <div className="stagger grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {shiftsQuery.isLoading && <SkeletonRows count={3} />}
        {shifts.map((s) => (
          <div key={s.id} className="glass-panel hover-lift flex flex-col p-5">
            <div className="mb-6 flex items-start justify-between">
              <span className="flex h-10 w-10 items-center justify-center rounded-[11px] bg-ochre/15 text-ochre">
                <Icon name="shifts" size={20} />
              </span>
              <span className="rounded-full bg-muted px-2.5 py-1 text-[11px] font-semibold tabular-nums text-muted-foreground">
                {durationLabel(s)}
              </span>
            </div>
            <div className="font-display text-[19px] font-semibold text-foreground">{s.name}</div>
            <div className="mt-1 text-sm tabular-nums text-muted-foreground">
              {toHHMM(s.startMinute)} – {toHHMM(s.endMinute)}
            </div>
            <div className="my-4 h-px bg-border" />
            <button
              onClick={() => setEditing(s)}
              className="ink-link inline-flex items-center gap-1.5 self-start text-[13px] font-semibold text-primary"
            >
              <Icon name="edit" size={14} /> Edit
            </button>
          </div>
        ))}
        {shifts.length === 0 && !shiftsQuery.isLoading && (
          <div className="sm:col-span-2 lg:col-span-3">
            <EmptyState
              icon="shifts"
              title="No shifts yet"
              hint="Use “Add shift” to define subscribable time bands."
              action={
                <button onClick={() => setAdding(true)} className="btn-primary">
                  <Icon name="plus" size={16} /> Add shift
                </button>
              }
            />
          </div>
        )}
      </div>
      </div>

      {adding && (
        <AddShiftModal
          onClose={() => setAdding(false)}
          onCreated={() => queryClient.invalidateQueries({ queryKey: ['shifts'] })}
        />
      )}

      {editing && (
        <ShiftEditModal
          shift={editing}
          onClose={() => setEditing(null)}
          onSaved={(updated) => {
            queryClient.setQueryData<Shift[]>(['shifts'], (old) =>
              (old ?? []).map((s) => (s.id === updated.id ? updated : s)),
            );
            setEditing(null);
          }}
          onDeleted={(id) => {
            queryClient.setQueryData<Shift[]>(['shifts'], (old) => (old ?? []).filter((s) => s.id !== id));
            queryClient.invalidateQueries({ queryKey: ['shifts'] });
            setEditing(null);
          }}
        />
      )}
    </div>
  );
}

const shiftSchema = z
  .object({
    name: z.string().trim().min(1, 'Name is required'),
    start: z.string().min(1),
    end: z.string().min(1),
  })
  .refine((v) => toMinutes(v.start) < toMinutes(v.end), {
    message: 'Start must be before end',
    path: ['end'],
  });
type ShiftForm = z.infer<typeof shiftSchema>;

function ShiftEditModal({
  shift,
  onClose,
  onSaved,
  onDeleted,
}: {
  shift: Shift;
  onClose: () => void;
  onSaved: (s: Shift) => void;
  onDeleted: (id: string) => void;
}) {
  const [serverError, setServerError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const del = useMutation({
    mutationFn: async () => api.delete(`/api/shifts/${shift.id}`),
    onSuccess: () => onDeleted(shift.id),
    onError: (e) => {
      const body = (e as { response?: { data?: ApiErrorBody } }).response?.data;
      setServerError(body?.message ?? 'Could not delete this shift');
      setConfirmDelete(false);
    },
  });
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isDirty },
  } = useForm<ShiftForm>({
    resolver: zodResolver(shiftSchema),
    defaultValues: {
      name: shift.name,
      start: toHHMM(shift.startMinute),
      end: toHHMM(shift.endMinute),
    },
  });

  const save = useMutation({
    mutationFn: async (form: ShiftForm) => {
      const body = {
        name: form.name,
        startMinute: toMinutes(form.start),
        endMinute: toMinutes(form.end),
      };
      return (await api.patch<Shift>(`/api/shifts/${shift.id}`, body)).data;
    },
    onSuccess: onSaved,
    onError: (e) => {
      const body = (e as { response?: { data?: ApiErrorBody } }).response?.data;
      if (body?.fieldErrors) {
        Object.entries(body.fieldErrors).forEach(([key, messages]) =>
          setError(key as keyof ShiftForm, { message: messages.join(', ') }),
        );
      }
      setServerError(body?.message ?? 'Could not save');
    },
  });

  return (
    <Modal
      title={`Edit ${shift.name}`}
      onClose={onClose}
      footer={
        <>
          {confirmDelete ? (
            <div className="mr-auto flex items-center gap-2">
              <span className="text-xs text-muted-foreground">Delete this shift?</span>
              <button onClick={() => del.mutate()} disabled={del.isPending} className="rounded-lg bg-destructive px-3 py-1.5 text-xs font-semibold text-destructive-foreground transition hover:bg-destructive/90">
                {del.isPending ? 'Deleting…' : 'Yes, delete'}
              </button>
              <button onClick={() => setConfirmDelete(false)} className="glass-btn py-1.5 text-xs">Cancel</button>
            </div>
          ) : (
            <button onClick={() => { setServerError(null); setConfirmDelete(true); }} className="mr-auto inline-flex items-center gap-1.5 text-sm font-semibold text-destructive transition hover:opacity-80">
              <Icon name="close" size={15} /> Delete
            </button>
          )}
          <button onClick={onClose} className="glass-btn">Cancel</button>
          <button form="shift-edit" type="submit" disabled={save.isPending || !isDirty} className="btn-primary">
            {save.isPending ? 'Saving…' : 'Save changes'}
          </button>
        </>
      }
    >
      <form
        id="shift-edit"
        onSubmit={handleSubmit((f) => { setServerError(null); save.mutate(f); })}
        className="space-y-3"
      >
        <div>
          <label className="label">Name</label>
          <input className="glass-input" {...register('name')} />
          {errors.name && <p className="field-error">{errors.name.message}</p>}
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label">Start</label>
            <input type="time" className="glass-input" {...register('start')} />
            {errors.start && <p className="field-error">{errors.start.message}</p>}
          </div>
          <div>
            <label className="label">End</label>
            <input type="time" className="glass-input" {...register('end')} />
            {errors.end && <p className="field-error">{errors.end.message}</p>}
          </div>
        </div>
        {serverError && <p className="field-error">{serverError}</p>}
      </form>
    </Modal>
  );
}

function AddShiftModal({ onClose, onCreated }: { onClose: () => void; onCreated: () => void }) {
  const [name, setName] = useState('');
  const [start, setStart] = useState('06:00');
  const [end, setEnd] = useState('14:00');
  const [overlaps, setOverlaps] = useState<string[] | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);

  const create = useMutation({
    mutationFn: async () =>
      (await api.post<CreateShiftResult>('/api/shifts', { name, startMinute: toMinutes(start), endMinute: toMinutes(end) })).data,
    onSuccess: (res) => {
      onCreated();
      setName('');
      setOverlaps(res.overlapsWith);
      if (!res.overlapsWith || res.overlapsWith.length === 0) onClose();
    },
    onError: (e) => {
      const body = (e as { response?: { data?: ApiErrorBody } }).response?.data;
      setServerError(body?.message ?? 'Could not add shift');
    },
  });

  return (
    <Modal
      title="Add a shift"
      onClose={onClose}
      footer={
        <>
          <button onClick={onClose} className="glass-btn">Close</button>
          <button form="add-shift" type="submit" disabled={create.isPending} className="btn-primary">
            {create.isPending ? 'Adding…' : 'Add shift'}
          </button>
        </>
      }
    >
      <form
        id="add-shift"
        onSubmit={(e) => {
          e.preventDefault();
          setServerError(null);
          create.mutate();
        }}
        className="space-y-3"
      >
        {overlaps && overlaps.length > 0 && (
          <div className="rounded-xl border border-warning/30 bg-warning/10 px-3 py-2 text-sm text-warning">
            Created, but overlaps with: {overlaps.join(', ')}. Add another or close.
          </div>
        )}
        <div>
          <label className="label">Name</label>
          <input className="glass-input" placeholder="Night" value={name} onChange={(e) => setName(e.target.value)} required autoFocus />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label">Start</label>
            <input type="time" className="glass-input" value={start} onChange={(e) => setStart(e.target.value)} />
          </div>
          <div>
            <label className="label">End</label>
            <input type="time" className="glass-input" value={end} onChange={(e) => setEnd(e.target.value)} />
          </div>
        </div>
        {serverError && <p className="field-error">{serverError}</p>}
      </form>
    </Modal>
  );
}
