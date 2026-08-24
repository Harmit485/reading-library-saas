import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { api } from '../lib/api';
import type { ApiErrorBody, Plan, Room, Shift } from '../lib/types';
import Modal from '../components/Modal';
import Icon from '../components/Icon';
import EmptyState from '../components/EmptyState';
import { SkeletonCards } from '../components/Skeleton';

interface CreatePlanForm {
  name: string;
  roomId: string;
  shiftId: string;
  durationDays: number;
  price: number;
  joiningFee: number;
  securityDeposit: number;
}

export default function PlansPage() {
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState<Plan | null>(null);

  const plansQuery = useQuery({
    queryKey: ['plans'],
    queryFn: async () => (await api.get<Plan[]>('/api/plans')).data,
  });
  const roomsQuery = useQuery({
    queryKey: ['rooms'],
    queryFn: async () => (await api.get<Room[]>('/api/rooms')).data,
  });
  const shiftsQuery = useQuery({
    queryKey: ['shifts'],
    queryFn: async () => (await api.get<Shift[]>('/api/shifts')).data,
  });

  const { register, handleSubmit, reset } = useForm<CreatePlanForm>({
    defaultValues: { durationDays: 30, price: 1000, joiningFee: 0, securityDeposit: 0 },
  });

  const createPlan = useMutation({
    mutationFn: async (form: CreatePlanForm) => {
      const body = {
        ...form,
        durationDays: Number(form.durationDays),
        price: Number(form.price),
        joiningFee: Number(form.joiningFee),
        securityDeposit: Number(form.securityDeposit),
        allocationMode: 'DEDICATED',
      };
      return (await api.post<Plan>('/api/plans', body)).data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['plans'] });
      reset();
    },
  });

  const rooms = roomsQuery.data ?? [];
  const shifts = shiftsQuery.data ?? [];
  const roomName = (id: string | null) => rooms.find((r) => r.id === id)?.name ?? '—';
  const shiftName = (id: string | null) => shifts.find((s) => s.id === id)?.name ?? '—';
  const plans = plansQuery.data ?? [];

  return (
    <div>
      <h1 className="page-title">Plans</h1>
      <p className="page-subtitle mb-5">
        Priced offerings — a room, a shift, and a duration.
      </p>

      <div className="stagger grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {plansQuery.isLoading && <SkeletonCards count={3} />}
        {plans.map((p) => (
          <div key={p.id} className="glass-panel hover-lift group p-5">
            <div className="flex items-baseline justify-between gap-2">
              <span className="min-w-0 flex-1 truncate font-medium text-slate-800 dark:text-slate-100">
                {p.name}
              </span>
              <div className="flex shrink-0 items-center gap-2">
                <span className="text-lg font-semibold text-indigo-600 dark:text-indigo-400">₹{p.price}</span>
                <button
                  onClick={() => setEditing(p)}
                  title="Edit plan"
                  className="rounded-lg p-1.5 text-slate-400 opacity-0 transition hover:bg-white/70 hover:text-indigo-600 focus:opacity-100 group-hover:opacity-100 dark:hover:bg-white/10 dark:hover:text-indigo-300"
                >
                  <Icon name="edit" size={15} />
                </button>
              </div>
            </div>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {roomName(p.roomId)} · {shiftName(p.shiftId)} · {p.durationDays} days
            </p>
            <div className="mt-3 flex flex-wrap gap-1.5">
              <span className="chip">Join ₹{p.joiningFee}</span>
              <span className="chip">Deposit ₹{p.securityDeposit}</span>
              {!p.active && <span className="chip">Inactive</span>}
            </div>
          </div>
        ))}
        {plans.length === 0 && !plansQuery.isLoading && (
          <div className="sm:col-span-2 lg:col-span-3">
            <EmptyState icon="plans" title="No plans yet" hint="Create your first plan below to start taking subscriptions." />
          </div>
        )}
      </div>

      <form
        onSubmit={handleSubmit((f) => createPlan.mutate(f))}
        className="glass-panel mt-6 space-y-3 p-5"
      >
        <p className="section-title">Add a plan</p>
        <div>
          <label className="label">Name</label>
          <input
            className="glass-input"
            placeholder="Quarterly — Morning"
            {...register('name', { required: true })}
          />
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          <div>
            <label className="label">Room</label>
            <select className="glass-input" {...register('roomId')}>
              {rooms.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">Shift</label>
            <select className="glass-input" {...register('shiftId')}>
              {shifts.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">Duration (days)</label>
            <input type="number" min={1} className="glass-input" {...register('durationDays')} />
          </div>
          <div>
            <label className="label">Price (₹)</label>
            <input type="number" min={0} className="glass-input" {...register('price')} />
          </div>
          <div>
            <label className="label">Joining fee (₹)</label>
            <input type="number" min={0} className="glass-input" {...register('joiningFee')} />
          </div>
          <div>
            <label className="label">Security deposit (₹)</label>
            <input type="number" min={0} className="glass-input" {...register('securityDeposit')} />
          </div>
        </div>
        <button type="submit" disabled={createPlan.isPending} className="btn-primary">
          {createPlan.isPending ? 'Adding…' : 'Add plan'}
        </button>
      </form>

      {editing && (
        <PlanEditModal
          plan={editing}
          rooms={rooms}
          shifts={shifts}
          onClose={() => setEditing(null)}
          onSaved={(updated) => {
            queryClient.setQueryData<Plan[]>(['plans'], (old) =>
              (old ?? []).map((p) => (p.id === updated.id ? updated : p)),
            );
            setEditing(null);
          }}
        />
      )}
    </div>
  );
}

const planSchema = z.object({
  name: z.string().trim().min(1, 'Name is required'),
  roomId: z.string(),
  shiftId: z.string(),
  durationDays: z.coerce.number().int().positive('Must be greater than 0'),
  price: z.coerce.number().min(0, 'Must be 0 or more'),
  joiningFee: z.coerce.number().min(0, 'Must be 0 or more'),
  securityDeposit: z.coerce.number().min(0, 'Must be 0 or more'),
  active: z.boolean(),
});
type PlanForm = z.infer<typeof planSchema>;

function PlanEditModal({
  plan,
  rooms,
  shifts,
  onClose,
  onSaved,
}: {
  plan: Plan;
  rooms: Room[];
  shifts: Shift[];
  onClose: () => void;
  onSaved: (p: Plan) => void;
}) {
  const [serverError, setServerError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isDirty },
  } = useForm<PlanForm>({
    resolver: zodResolver(planSchema),
    defaultValues: {
      name: plan.name,
      roomId: plan.roomId ?? '',
      shiftId: plan.shiftId ?? '',
      durationDays: plan.durationDays,
      price: plan.price,
      joiningFee: plan.joiningFee,
      securityDeposit: plan.securityDeposit,
      active: plan.active,
    },
  });

  const save = useMutation({
    mutationFn: async (form: PlanForm) => {
      const body = {
        name: form.name,
        roomId: form.roomId || null,
        shiftId: form.shiftId || null,
        durationDays: Number(form.durationDays),
        price: Number(form.price),
        joiningFee: Number(form.joiningFee),
        securityDeposit: Number(form.securityDeposit),
        active: form.active,
      };
      return (await api.patch<Plan>(`/api/plans/${plan.id}`, body)).data;
    },
    onSuccess: onSaved,
    onError: (e) => {
      const body = (e as { response?: { data?: ApiErrorBody } }).response?.data;
      if (body?.fieldErrors) {
        Object.entries(body.fieldErrors).forEach(([key, messages]) =>
          setError(key as keyof PlanForm, { message: messages.join(', ') }),
        );
      }
      setServerError(body?.message ?? 'Could not save');
    },
  });

  return (
    <Modal
      title={`Edit ${plan.name}`}
      onClose={onClose}
      footer={
        <>
          <button onClick={onClose} className="glass-btn">Cancel</button>
          <button form="plan-edit" type="submit" disabled={save.isPending || !isDirty} className="btn-primary">
            {save.isPending ? 'Saving…' : 'Save changes'}
          </button>
        </>
      }
    >
      <form
        id="plan-edit"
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
            <label className="label">Room</label>
            <select className="glass-input" {...register('roomId')}>
              <option value="">—</option>
              {rooms.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">Shift</label>
            <select className="glass-input" {...register('shiftId')}>
              <option value="">—</option>
              {shifts.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">Duration (days)</label>
            <input type="number" min={1} className="glass-input" {...register('durationDays')} />
            {errors.durationDays && <p className="field-error">{errors.durationDays.message}</p>}
          </div>
          <div>
            <label className="label">Price (₹)</label>
            <input type="number" min={0} className="glass-input" {...register('price')} />
            {errors.price && <p className="field-error">{errors.price.message}</p>}
          </div>
          <div>
            <label className="label">Joining fee (₹)</label>
            <input type="number" min={0} className="glass-input" {...register('joiningFee')} />
            {errors.joiningFee && <p className="field-error">{errors.joiningFee.message}</p>}
          </div>
          <div>
            <label className="label">Security deposit (₹)</label>
            <input type="number" min={0} className="glass-input" {...register('securityDeposit')} />
            {errors.securityDeposit && <p className="field-error">{errors.securityDeposit.message}</p>}
          </div>
        </div>
        <label className="flex items-center gap-2 text-sm text-slate-600 dark:text-slate-300">
          <input type="checkbox" {...register('active')} /> Active
        </label>
        {serverError && <p className="field-error">{serverError}</p>}
      </form>
    </Modal>
  );
}
