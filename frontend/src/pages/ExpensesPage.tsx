import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { api } from '../lib/api';
import type { ApiErrorBody, CategoryTotal, Expense, ExpenseCategory } from '../lib/types';
import Modal from '../components/Modal';
import Icon from '../components/Icon';
import EmptyState from '../components/EmptyState';
import { SkeletonRows } from '../components/Skeleton';
import PeriodSelector, { computeRange, defaultPeriod, type PeriodState } from '../components/PeriodSelector';
import { useTenant } from '../lib/useTenant';

const inr = (n: number) => `₹${Math.round(n).toLocaleString('en-IN')}`;
const TH = 'bg-muted/50 px-4 py-3 text-left text-[11px] font-semibold uppercase tracking-wider text-muted-foreground';

export default function ExpensesPage() {
  const queryClient = useQueryClient();
  const [category, setCategory] = useState('');
  const [amount, setAmount] = useState('');
  const [requireApproval, setRequireApproval] = useState(false);
  const [editing, setEditing] = useState<Expense | null>(null);

  const [period, setPeriod] = useState<PeriodState>(defaultPeriod);
  const tenant = useTenant();
  const range = useMemo(() => computeRange(period, tenant.data?.createdAt), [period, tenant.data?.createdAt]);
  const [filterCategory, setFilterCategory] = useState('');
  const [filterStatus, setFilterStatus] = useState('');

  const categories = useQuery({
    queryKey: ['expense-categories'],
    queryFn: async () => (await api.get<ExpenseCategory[]>('/api/expense-categories')).data,
  });

  const filterQs = () => {
    const params = new URLSearchParams();
    if (range.from) params.set('from', range.from);
    if (range.to) params.set('to', range.to);
    if (filterCategory) params.set('category', filterCategory);
    if (filterStatus) params.set('status', filterStatus);
    return params.toString();
  };

  const expenses = useQuery({
    queryKey: ['expenses', range.from ?? null, range.to ?? null, filterCategory, filterStatus],
    queryFn: async () => {
      const qs = filterQs();
      return (await api.get<Expense[]>(`/api/expenses${qs ? `?${qs}` : ''}`)).data;
    },
  });
  const byCategory = useQuery({
    queryKey: ['expenses', 'by-category', range.from ?? null, range.to ?? null],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (range.from) params.set('from', range.from);
      if (range.to) params.set('to', range.to);
      const qs = params.toString();
      return (await api.get<CategoryTotal[]>(`/api/expenses/reports/by-category${qs ? `?${qs}` : ''}`)).data;
    },
  });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['expenses'] });
    queryClient.invalidateQueries({ queryKey: ['dashboard'] });
  };

  const add = useMutation({
    mutationFn: async () =>
      api.post('/api/expenses', {
        category: category || categories.data?.[0]?.name,
        amount: Number(amount),
        requireApproval,
      }),
    onSuccess: () => {
      setAmount('');
      invalidate();
    },
  });
  const approve = useMutation({
    mutationFn: async (id: string) => api.post(`/api/expenses/${id}/approve`, {}),
    onSuccess: invalidate,
  });

  const rows = expenses.data ?? [];
  const totalApproved = (byCategory.data ?? []).reduce((s, c) => s + c.total, 0);
  const topCategories = [...(byCategory.data ?? [])].sort((a, b) => b.total - a.total).slice(0, 3);

  return (
    <div className="flex flex-col lg:h-[calc(100vh-8rem)]">
      <div className="mb-6 flex shrink-0 flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-ochre">Money</p>
          <h1 className="page-title mt-1.5">Expenses</h1>
          <p className="page-subtitle">
            What it costs to keep the reading room open — staff entries can require owner approval.
          </p>
        </div>
        <PeriodSelector value={period} onChange={setPeriod} />
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto pr-1">
      {/* Summary tiles — approved totals for the period */}
      <div className="stagger mb-5 grid grid-cols-2 gap-4 sm:grid-cols-4">
        <Tile label={`Total · ${range.label}`} value={inr(totalApproved)} tone="primary" />
        {topCategories.map((c) => (
          <Tile key={c.category} label={c.category} value={inr(c.total)} />
        ))}
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[340px_1fr] lg:items-start">
        {/* Add an expense */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            add.mutate();
          }}
          className="glass-panel p-5"
        >
          <h3 className="font-display text-lg font-semibold text-foreground">Add an expense</h3>
          <p className="mb-4 text-xs text-muted-foreground">Log a cost against a category.</p>
          <label className="label">Category</label>
          <select className="glass-input mb-3.5" value={category} onChange={(e) => setCategory(e.target.value)}>
            {categories.data?.map((c) => (
              <option key={c.id} value={c.name}>
                {c.name}
              </option>
            ))}
          </select>
          <label className="label">Amount (₹)</label>
          <input
            type="number"
            min={1}
            className="glass-input mb-3.5"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            required
          />
          <label className="mb-4 flex items-center gap-2 text-sm text-foreground">
            <input type="checkbox" checked={requireApproval} onChange={(e) => setRequireApproval(e.target.checked)} />
            Needs owner approval
          </label>
          <button type="submit" disabled={add.isPending} className="btn-primary w-full">
            <Icon name="plus" size={16} /> {add.isPending ? 'Adding…' : 'Add expense'}
          </button>
        </form>

        {/* Ledger */}
        <div className="glass-panel overflow-hidden">
          <div className="flex flex-wrap items-center gap-2 border-b border-border p-4">
            <div className="flex flex-1 flex-wrap gap-1.5">
              <ExpChip active={filterCategory === ''} onClick={() => setFilterCategory('')}>
                All
              </ExpChip>
              {categories.data?.map((c) => (
                <ExpChip key={c.id} active={filterCategory === c.name} onClick={() => setFilterCategory(c.name)}>
                  {c.name}
                </ExpChip>
              ))}
            </div>
            <select
              className="glass-input w-auto py-1.5 text-sm"
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
            >
              <option value="">All statuses</option>
              <option value="PENDING">Pending</option>
              <option value="APPROVED">Approved</option>
            </select>
          </div>

          {expenses.isLoading ? (
            <div className="p-4">
              <SkeletonRows />
            </div>
          ) : rows.length === 0 ? (
            <div className="p-6">
              <EmptyState
                icon="expenses"
                title={filterCategory || filterStatus ? 'No matching expenses' : 'No expenses yet'}
                hint={
                  filterCategory || filterStatus
                    ? 'Try a different category, status, or period.'
                    : 'Record your first expense on the left.'
                }
              />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[560px] border-collapse">
                <thead>
                  <tr>
                    <th className={TH}>Date</th>
                    <th className={TH}>Category</th>
                    <th className={TH}>Note</th>
                    <th className={TH}>Status</th>
                    <th className={`${TH} text-right`}>Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((e) => (
                    <tr key={e.id} className="group border-t border-border">
                      <td className="px-4 py-3 text-[13px] tabular-nums text-muted-foreground">{e.recordedFor}</td>
                      <td className="px-4 py-3">
                        <span className="rounded-full bg-muted px-2.5 py-1 text-[11.5px] font-semibold text-muted-foreground">
                          {e.category}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-[13px] text-muted-foreground">{e.note || '—'}</td>
                      <td className="px-4 py-3">
                        {e.status === 'PENDING' ? (
                          <button
                            onClick={() => approve.mutate(e.id)}
                            className="rounded-full bg-warning/15 px-2.5 py-1 text-[11px] font-semibold text-warning transition hover:bg-warning/25"
                          >
                            Approve
                          </button>
                        ) : (
                          <span className="rounded-full bg-success/15 px-2.5 py-1 text-[11px] font-semibold text-success">Approved</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <span className="font-semibold tabular-nums text-foreground">{inr(e.amount)}</span>
                          <button
                            onClick={() => setEditing(e)}
                            title="Edit"
                            className="rounded-lg p-1 text-muted-foreground opacity-0 transition hover:bg-accent hover:text-primary group-hover:opacity-100"
                          >
                            <Icon name="edit" size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
      </div>

      {editing && (
        <ExpenseEditModal
          expense={editing}
          categories={categories.data ?? []}
          onClose={() => setEditing(null)}
          onSaved={(updated) => {
            queryClient.setQueryData<Expense[]>(['expenses'], (old) =>
              (old ?? []).map((e) => (e.id === updated.id ? updated : e)),
            );
            setEditing(null);
          }}
        />
      )}
    </div>
  );
}

function Tile({ label, value, tone }: { label: string; value: string; tone?: 'primary' }) {
  return (
    <div className="glass-panel hover-lift p-5">
      <p className="truncate text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{label}</p>
      <p className={`font-display mt-2 text-[28px] font-semibold leading-none tabular-nums ${tone === 'primary' ? 'text-primary' : 'text-foreground'}`}>
        {value}
      </p>
    </div>
  );
}

function ExpChip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      className={`rounded-lg border px-3 py-1.5 text-[12.5px] font-semibold transition ${
        active ? 'border-primary bg-primary/10 text-primary' : 'border-border bg-card text-muted-foreground hover:bg-accent'
      }`}
    >
      {children}
    </button>
  );
}

const expenseSchema = z.object({
  category: z.string().trim().min(1, 'Category is required'),
  amount: z.coerce.number().positive('Must be greater than 0'),
  note: z.string(),
});
type ExpenseForm = z.infer<typeof expenseSchema>;

function ExpenseEditModal({
  expense,
  categories,
  onClose,
  onSaved,
}: {
  expense: Expense;
  categories: ExpenseCategory[];
  onClose: () => void;
  onSaved: (e: Expense) => void;
}) {
  const [serverError, setServerError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isDirty },
  } = useForm<ExpenseForm>({
    resolver: zodResolver(expenseSchema),
    defaultValues: {
      category: expense.category,
      amount: expense.amount,
      note: expense.note ?? '',
    },
  });

  const save = useMutation({
    mutationFn: async (form: ExpenseForm) => {
      const body = {
        category: form.category,
        amount: Number(form.amount),
        note: form.note,
      };
      return (await api.patch<Expense>(`/api/expenses/${expense.id}`, body)).data;
    },
    onSuccess: onSaved,
    onError: (e) => {
      const body = (e as { response?: { data?: ApiErrorBody } }).response?.data;
      if (body?.fieldErrors) {
        Object.entries(body.fieldErrors).forEach(([key, messages]) =>
          setError(key as keyof ExpenseForm, { message: messages.join(', ') }),
        );
      }
      setServerError(body?.message ?? 'Could not save');
    },
  });

  // Ensure the current category is always selectable even if not in the list.
  const options = categories.some((c) => c.name === expense.category)
    ? categories
    : [{ id: expense.category, name: expense.category }, ...categories];

  return (
    <Modal
      title="Edit expense"
      onClose={onClose}
      footer={
        <>
          <button onClick={onClose} className="glass-btn">Cancel</button>
          <button form="expense-edit" type="submit" disabled={save.isPending || !isDirty} className="btn-primary">
            {save.isPending ? 'Saving…' : 'Save changes'}
          </button>
        </>
      }
    >
      <form
        id="expense-edit"
        onSubmit={handleSubmit((f) => { setServerError(null); save.mutate(f); })}
        className="space-y-3"
      >
        <div>
          <label className="label">Category</label>
          <select className="glass-input" {...register('category')}>
            {options.map((c) => (
              <option key={c.id} value={c.name}>
                {c.name}
              </option>
            ))}
          </select>
          {errors.category && <p className="field-error">{errors.category.message}</p>}
        </div>
        <div>
          <label className="label">Amount (₹)</label>
          <input type="number" min={1} className="glass-input" {...register('amount')} />
          {errors.amount && <p className="field-error">{errors.amount.message}</p>}
        </div>
        <div>
          <label className="label">Note</label>
          <input className="glass-input" {...register('note')} />
          {errors.note && <p className="field-error">{errors.note.message}</p>}
        </div>
        {serverError && <p className="field-error">{serverError}</p>}
      </form>
    </Modal>
  );
}
