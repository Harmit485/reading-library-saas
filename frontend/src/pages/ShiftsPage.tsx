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

interface CreateShiftResult {
  shift: Shift;
  overlapsWith: string[];
}

export default function ShiftsPage() {
  const queryClient = useQueryClient();
  const [name, setName] = useState('');
  const [start, setStart] = useState('06:00');
  const [end, setEnd] = useState('14:00');
  const [overlaps, setOverlaps] = useState<string[] | null>(null);
  const [editing, setEditing] = useState<Shift | null>(null);

  const shiftsQuery = useQuery({
    queryKey: ['shifts'],
    queryFn: async () => (await api.get<Shift[]>('/api/shifts')).data,
  });

  const createShift = useMutation({
    mutationFn: async () =>
      (
        await api.post<CreateShiftResult>('/api/shifts', {
          name,
          startMinute: toMinutes(start),
          endMinute: toMinutes(end),
        })
      ).data,
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['shifts'] });
      setName('');
      setOverlaps(res.overlapsWith);
    },
  });

  const shifts = shiftsQuery.data ?? [];

  return (
    <div>
      <h1 className="page-title">Shifts</h1>
      <p className="page-subtitle mb-5">
        Time bands members can subscribe to. Overlaps are allowed (a full-day shift overlaps its
        sub-shifts) but flagged.
      </p>

      <div className="stagger space-y-2">
        {shiftsQuery.isLoading && <SkeletonRows count={3} />}
        {shifts.map((s) => (
          <div key={s.id} className="glass-panel hover-lift group flex items-center justify-between gap-2 p-4">
            <span className="font-medium text-slate-800 dark:text-slate-100">{s.name}</span>
            <div className="flex items-center gap-2">
              <span className="rounded-md border border-white/60 bg-white/50 px-2 py-0.5 text-sm text-slate-600 dark:border-white/10 dark:bg-white/[0.06] dark:text-slate-300">
                {toHHMM(s.startMinute)} – {toHHMM(s.endMinute)}
              </span>
              <button
                onClick={() => setEditing(s)}
                title="Edit shift"
                className="rounded-lg p-1.5 text-slate-400 opacity-0 transition hover:bg-white/70 hover:text-indigo-600 focus:opacity-100 group-hover:opacity-100 dark:hover:bg-white/10 dark:hover:text-indigo-300"
              >
                <Icon name="edit" size={15} />
              </button>
            </div>
          </div>
        ))}
        {shifts.length === 0 && !shiftsQuery.isLoading && (
          <EmptyState icon="shifts" title="No shifts yet" hint="Add a shift below to define subscribable time bands." />
        )}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          createShift.mutate();
        }}
        className="glass-panel mt-5 space-y-3 p-5"
      >
        <p className="section-title">Add a shift</p>
        {overlaps && overlaps.length > 0 && (
          <div className="rounded-xl border border-amber-200/60 bg-amber-50/70 px-3 py-2 text-sm text-amber-800 backdrop-blur dark:border-amber-500/20 dark:bg-amber-500/10 dark:text-amber-300">
            Created, but overlaps with: {overlaps.join(', ')}
          </div>
        )}
        <div className="grid grid-cols-3 gap-3">
          <div className="col-span-1">
            <label className="label">Name</label>
            <input
              className="glass-input"
              placeholder="Night"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
          </div>
          <div>
            <label className="label">Start</label>
            <input
              type="time"
              className="glass-input"
              value={start}
              onChange={(e) => setStart(e.target.value)}
            />
          </div>
          <div>
            <label className="label">End</label>
            <input
              type="time"
              className="glass-input"
              value={end}
              onChange={(e) => setEnd(e.target.value)}
            />
          </div>
        </div>
        <button type="submit" disabled={createShift.isPending} className="btn-primary">
          {createShift.isPending ? 'Adding…' : 'Add shift'}
        </button>
      </form>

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

function ShiftEditModal({ shift, onClose, onSaved }: { shift: Shift; onClose: () => void; onSaved: (s: Shift) => void }) {
  const [serverError, setServerError] = useState<string | null>(null);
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
