import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { api } from '../lib/api';
import type { ApiErrorBody, Lead } from '../lib/types';
import Modal from './Modal';
import Icon from './Icon';
import EmptyState from './EmptyState';

const NEXT: Record<string, string | null> = { NEW: 'CONTACTED', CONTACTED: 'CONVERTED', CONVERTED: null };
const TONE: Record<string, string> = {
  NEW: 'bg-indigo-100/70 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300',
  CONTACTED: 'bg-amber-100/70 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300',
  CONVERTED: 'bg-emerald-100/70 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300',
};

/** People who filled the "interested in joining" form on the public page, not
 *  yet registered as members. Advance them (new → contacted → converted) as
 *  you follow up; converting in practice means registering them as a member. */
export default function EnquiriesTab() {
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState<Lead | null>(null);
  const leads = useQuery({
    queryKey: ['leads'],
    queryFn: async () => (await api.get<Lead[]>('/api/leads')).data,
  });
  const advance = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: string }) =>
      api.post(`/api/leads/${id}/status`, { status }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['leads'] }),
  });

  const rows = leads.data ?? [];

  return (
    <div>
      {rows.length === 0 && !leads.isLoading ? (
        <EmptyState icon="leads" title="No enquiries yet" hint="Enquiries submitted from your public page will appear here." />
      ) : (
        <div className="glass-panel animate-rise divide-y divide-white/40 overflow-hidden dark:divide-white/5">
          {rows.map((l) => {
            const next = NEXT[l.status];
            return (
              <div key={l.id} className="group flex items-center justify-between px-5 py-3">
                <div className="text-sm">
                  <span className="font-medium text-slate-800 dark:text-slate-100">{l.name}</span>
                  <span className="ml-2 text-xs text-slate-400 dark:text-slate-500">{l.mobile}</span>
                  {l.message && <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{l.message}</p>}
                </div>
                <div className="flex items-center gap-2">
                  <span className={`rounded-md px-1.5 py-0.5 text-[11px] ${TONE[l.status] ?? 'bg-slate-200/60 text-slate-500 dark:bg-white/[0.06] dark:text-slate-400'}`}>
                    {l.status}
                  </span>
                  {next && (
                    <button
                      onClick={() => advance.mutate({ id: l.id, status: next })}
                      className="glass-btn py-1 text-xs"
                    >
                      Mark {next.toLowerCase()}
                    </button>
                  )}
                  <button
                    onClick={() => setEditing(l)}
                    title="Edit enquiry"
                    className="rounded-lg p-1.5 text-slate-400 opacity-0 transition hover:bg-white/70 hover:text-indigo-600 focus:opacity-100 group-hover:opacity-100 dark:hover:bg-white/10 dark:hover:text-indigo-300"
                  >
                    <Icon name="edit" size={15} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {editing && (
        <LeadEditModal
          lead={editing}
          onClose={() => setEditing(null)}
          onSaved={(updated) => {
            queryClient.setQueryData<Lead[]>(['leads'], (old) =>
              (old ?? []).map((l) => (l.id === updated.id ? updated : l)),
            );
            setEditing(null);
          }}
        />
      )}
    </div>
  );
}

const leadSchema = z.object({
  name: z.string().trim().min(1, 'Name is required'),
  mobile: z.string().trim().min(1, 'Mobile is required'),
  email: z.string(),
  message: z.string(),
});
type LeadForm = z.infer<typeof leadSchema>;

function LeadEditModal({ lead, onClose, onSaved }: { lead: Lead; onClose: () => void; onSaved: (l: Lead) => void }) {
  const [serverError, setServerError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isDirty },
  } = useForm<LeadForm>({
    resolver: zodResolver(leadSchema),
    defaultValues: {
      name: lead.name,
      mobile: lead.mobile,
      email: lead.email ?? '',
      message: lead.message ?? '',
    },
  });

  const save = useMutation({
    mutationFn: async (form: LeadForm) => {
      const body = {
        name: form.name,
        mobile: form.mobile,
        email: form.email || null,
        message: form.message || null,
      };
      return (await api.patch<Lead>(`/api/leads/${lead.id}`, body)).data;
    },
    onSuccess: onSaved,
    onError: (e) => {
      const body = (e as { response?: { data?: ApiErrorBody } }).response?.data;
      if (body?.fieldErrors) {
        Object.entries(body.fieldErrors).forEach(([key, messages]) =>
          setError(key as keyof LeadForm, { message: messages.join(', ') }),
        );
      }
      setServerError(body?.message ?? 'Could not save');
    },
  });

  return (
    <Modal
      title={`Edit ${lead.name}`}
      onClose={onClose}
      footer={
        <>
          <button onClick={onClose} className="glass-btn">Cancel</button>
          <button form="lead-edit" type="submit" disabled={save.isPending || !isDirty} className="btn-primary">
            {save.isPending ? 'Saving…' : 'Save changes'}
          </button>
        </>
      }
    >
      <form
        id="lead-edit"
        onSubmit={handleSubmit((f) => { setServerError(null); save.mutate(f); })}
        className="space-y-3"
      >
        <div>
          <label className="label">Name</label>
          <input className="glass-input" {...register('name')} />
          {errors.name && <p className="field-error">{errors.name.message}</p>}
        </div>
        <div>
          <label className="label">Mobile</label>
          <input className="glass-input" {...register('mobile')} />
          {errors.mobile && <p className="field-error">{errors.mobile.message}</p>}
        </div>
        <div>
          <label className="label">Email</label>
          <input className="glass-input" {...register('email')} />
        </div>
        <div>
          <label className="label">Message</label>
          <textarea className="glass-input" rows={2} {...register('message')} />
        </div>
        {serverError && <p className="field-error">{serverError}</p>}
      </form>
    </Modal>
  );
}
