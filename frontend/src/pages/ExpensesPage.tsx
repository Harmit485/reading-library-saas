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

  return (
    <div>
      <div className="mb-5 flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <h1 className="page-title">Expenses</h1>
          <p className="page-subtitle">
            Staff entries can require owner approval; only approved expenses count in reports.
          </p>
        </div>
        <PeriodSelector value={period} onChange={setPeriod} />
      </div>

      <div className="mb-5 flex flex-wrap items-center gap-2">
        <select
          className="glass-input w-auto min-w-40"
          value={filterCategory}
          onChange={(e) => setFilterCategory(e.target.value)}
        >
          <option value="">All categories</option>
          {categories.data?.map((c) => (
            <option key={c.id} value={c.name}>
              {c.name}
            </option>
          ))}
        </select>
        <select
          className="glass-input w-auto min-w-36"
          value={filterStatus}
          onChange={(e) => setFilterStatus(e.target.value)}
        >
          <option value="">All statuses</option>
          <option value="PENDING">Pending</option>
          <option value="APPROVED">Approved</option>
        </select>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          {expenses.isLoading ? (
            <SkeletonRows />
          ) : rows.length === 0 ? (
            <EmptyState
              icon="expenses"
              title={filterCategory || filterStatus ? 'No matching expenses' : 'No expenses yet'}
              hint={
                filterCategory || filterStatus
                  ? 'Try a different category, status, or period.'
                  : 'Record your first expense below.'
              }
            />
          ) : (
            <div className="glass-panel animate-rise divide-y divide-white/40 overflow-hidden dark:divide-white/5">
              {rows.map((e) => (
                <div key={e.id} className="group flex items-center justify-between px-5 py-3">
                  <div className="text-sm">
                    <span className="font-medium text-slate-800 dark:text-slate-100">{e.category}</span>
                    <span className="ml-2 text-xs text-slate-400 dark:text-slate-500">
                      {e.recordedFor}
                      {e.note ? ` · ${e.note}` : ''}
                    </span>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-sm font-medium text-slate-700 dark:text-slate-200">₹{e.amount}</span>
                    {e.status === 'PENDING' ? (
                      <button
                        onClick={() => approve.mutate(e.id)}
                        className="glass-btn py-1 text-xs text-emerald-700 dark:text-emerald-400"
                      >
                        Approve
                      </button>
                    ) : (
                      <span className="rounded-md border border-emerald-200/60 bg-emerald-50/70 px-1.5 py-0.5 text-[11px] text-emerald-700 dark:border-emerald-500/20 dark:bg-emerald-500/15 dark:text-emerald-300">
                        approved
                      </span>
                    )}
                    <button
                      onClick={() => setEditing(e)}
                      title="Edit expense"
                      className="rounded-lg p-1.5 text-slate-400 opacity-0 transition hover:bg-white/70 hover:text-indigo-600 focus:opacity-100 group-hover:opacity-100 dark:hover:bg-white/10 dark:hover:text-indigo-300"
                    >
                      <Icon name="edit" size={15} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              add.mutate();
            }}
            className="glass-panel mt-5 flex flex-wrap items-end gap-3 p-5"
          >
            <div>
              <label className="label">Category</label>
              <select className="glass-input min-w-40" value={category} onChange={(e) => setCategory(e.target.value)}>
                {categories.data?.map((c) => (
                  <option key={c.id} value={c.name}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label">Amount (₹)</label>
              <input
                type="number"
                min={1}
                className="glass-input w-32"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                required
              />
            </div>
            <label className="flex items-center gap-2 pb-2 text-sm text-slate-600 dark:text-slate-300">
              <input type="checkbox" checked={requireApproval} onChange={(e) => setRequireApproval(e.target.checked)} />
              Needs approval
            </label>
            <button type="submit" disabled={add.isPending} className="btn-primary">
              Add expense
            </button>
          </form>
        </div>

        <div className="glass-panel animate-rise h-fit p-5">
          <div className="mb-3 flex items-baseline justify-between">
            <p className="section-title">By category (approved) · {range.label}</p>
            <span className="text-sm font-semibold text-indigo-600 dark:text-indigo-400">₹{totalApproved}</span>
          </div>
          <div className="space-y-1.5 text-sm">
            {(byCategory.data ?? []).map((c) => (
              <div key={c.category} className="flex justify-between">
                <span className="text-slate-500 dark:text-slate-400">{c.category}</span>
                <span className="font-medium text-slate-700 dark:text-slate-200">₹{c.total}</span>
              </div>
            ))}
            {(byCategory.data ?? []).length === 0 && (
              <p className="text-slate-400 dark:text-slate-500">No approved expenses.</p>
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
