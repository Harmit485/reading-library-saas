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
  const [adding, setAdding] = useState(false);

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

  const rooms = roomsQuery.data ?? [];
  const shifts = shiftsQuery.data ?? [];
  const roomName = (id: string | null) => rooms.find((r) => r.id === id)?.name ?? '—';
  const shiftName = (id: string | null) => shifts.find((s) => s.id === id)?.name ?? '—';
  const plans = plansQuery.data ?? [];

  return (
    <div className="flex flex-col lg:h-[calc(100vh-8rem)]">
      <div className="mb-5 flex shrink-0 flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-ochre">Library</p>
          <h1 className="page-title mt-1.5">Membership plans</h1>
          <p className="page-subtitle">Priced offerings members subscribe to — combine a room, a shift, and a duration.</p>
        </div>
        <button onClick={() => setAdding(true)} className="btn-primary shrink-0">
          <Icon name="plus" size={16} /> Add plan
        </button>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto pr-1">
      <div className="stagger grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {plansQuery.isLoading && <SkeletonCards count={3} />}
        {plans.map((p) => {
          const features = [
            p.joiningFee > 0 ? `Joining fee ₹${p.joiningFee.toLocaleString('en-IN')}` : 'No joining fee',
            p.securityDeposit > 0 ? `Security deposit ₹${p.securityDeposit.toLocaleString('en-IN')}` : 'No security deposit',
            `${p.durationDays}-day access`,
          ];
          return (
            <div key={p.id} className="glass-panel hover-lift group relative flex flex-col p-5">
              {!p.active && (
                <span className="absolute right-4 top-4 rounded-full bg-muted px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                  Inactive
                </span>
              )}
              <div className="font-display text-xl font-semibold text-foreground">{p.name}</div>
              <div className="mt-0.5 text-xs text-muted-foreground">
                {roomName(p.roomId)} · {shiftName(p.shiftId)} · {p.durationDays} days
              </div>
              <div className="mt-4 flex items-baseline gap-1">
                <span className="font-display tabular-nums text-[34px] font-semibold leading-none tracking-tight text-primary">
                  ₹{p.price.toLocaleString('en-IN')}
                </span>
                <span className="text-sm text-muted-foreground">/ {p.durationDays}d</span>
              </div>
              <div className="mt-4 flex flex-col gap-2">
                {features.map((f) => (
                  <div key={f} className="flex items-center gap-2 text-[13px] text-card-foreground">
                    <Icon name="check" size={15} className="shrink-0 text-success" />
                    {f}
                  </div>
                ))}
              </div>
              <div className="mb-4 mt-auto h-px bg-border" />
              <button
                onClick={() => setEditing(p)}
                className="ink-link inline-flex items-center gap-1.5 self-start text-[13px] font-semibold text-primary"
              >
                <Icon name="edit" size={14} /> Edit plan
              </button>
            </div>
          );
        })}
        {plans.length === 0 && !plansQuery.isLoading && (
          <div className="sm:col-span-2 lg:col-span-3">
            <EmptyState
              icon="plans"
              title="No plans yet"
              hint="Use “Add plan” to start taking subscriptions."
              action={
                <button onClick={() => setAdding(true)} className="btn-primary">
                  <Icon name="plus" size={16} /> Add plan
                </button>
              }
            />
          </div>
        )}
      </div>
      </div>

      {adding && (
        <AddPlanModal
          rooms={rooms}
          shifts={shifts}
          onClose={() => setAdding(false)}
          onCreated={() => {
            queryClient.invalidateQueries({ queryKey: ['plans'] });
            setAdding(false);
          }}
        />
      )}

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
          onDeleted={(id) => {
            queryClient.setQueryData<Plan[]>(['plans'], (old) => (old ?? []).filter((p) => p.id !== id));
            queryClient.invalidateQueries({ queryKey: ['plans'] });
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
  onDeleted,
}: {
  plan: Plan;
  rooms: Room[];
  shifts: Shift[];
  onClose: () => void;
  onSaved: (p: Plan) => void;
  onDeleted: (id: string) => void;
}) {
  const [serverError, setServerError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const del = useMutation({
    mutationFn: async () => api.delete(`/api/plans/${plan.id}`),
    onSuccess: () => onDeleted(plan.id),
    onError: (e) => {
      const body = (e as { response?: { data?: ApiErrorBody } }).response?.data;
      setServerError(body?.message ?? 'Could not delete this plan');
      setConfirmDelete(false);
    },
  });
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
          {confirmDelete ? (
            <div className="mr-auto flex items-center gap-2">
              <span className="text-xs text-muted-foreground">Delete this plan?</span>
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
        <label className="flex items-center gap-2 text-sm text-muted-foreground">
          <input type="checkbox" {...register('active')} /> Active
        </label>
        {serverError && <p className="field-error">{serverError}</p>}
      </form>
    </Modal>
  );
}

function AddPlanModal({
  rooms,
  shifts,
  onClose,
  onCreated,
}: {
  rooms: Room[];
  shifts: Shift[];
  onClose: () => void;
  onCreated: () => void;
}) {
  const [serverError, setServerError] = useState<string | null>(null);
  const { register, handleSubmit } = useForm<CreatePlanForm>({
    defaultValues: {
      name: '',
      roomId: rooms[0]?.id ?? '',
      shiftId: shifts[0]?.id ?? '',
      durationDays: 30,
      price: 1000,
      joiningFee: 0,
      securityDeposit: 0,
    },
  });

  const create = useMutation({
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
    onSuccess: onCreated,
    onError: (e) =>
      setServerError((e as { response?: { data?: { message?: string } } }).response?.data?.message ?? 'Could not create plan'),
  });

  return (
    <Modal
      title="Add a plan"
      onClose={onClose}
      footer={
        <>
          <button onClick={onClose} className="glass-btn">Cancel</button>
          <button form="add-plan" type="submit" disabled={create.isPending} className="btn-primary">
            {create.isPending ? 'Adding…' : 'Add plan'}
          </button>
        </>
      }
    >
      <form id="add-plan" onSubmit={handleSubmit((f) => { setServerError(null); create.mutate(f); })} className="space-y-3">
        <div>
          <label className="label">Name</label>
          <input className="glass-input" placeholder="Quarterly — Morning" autoFocus {...register('name', { required: true })} />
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
        {serverError && <p className="field-error">{serverError}</p>}
      </form>
    </Modal>
  );
}
