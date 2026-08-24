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
// The real lead lifecycle has three states (no "Lost"), so the board has three columns.
const COLUMNS = [
  { key: 'NEW', label: 'New', dot: 'bg-muted-foreground' },
  { key: 'CONTACTED', label: 'Contacted', dot: 'bg-ochre' },
  { key: 'CONVERTED', label: 'Converted', dot: 'bg-success' },
];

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
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {COLUMNS.map((col) => {
            const items = rows.filter((l) => l.status === col.key);
            return (
              <div key={col.key} className="rounded-2xl border border-border bg-muted/40 p-3">
                <div className="mb-2.5 flex items-center justify-between px-1.5">
                  <span className="flex items-center gap-2 text-sm font-medium text-foreground">
                    <span className={`h-2 w-2 rounded-full ${col.dot}`} />
                    {col.label}
                  </span>
                  <span className="text-xs text-muted-foreground">{items.length}</span>
                </div>
                <div className="stagger space-y-2">
                  {items.map((l) => {
                    const next = NEXT[l.status];
                    return (
                      <div key={l.id} className="group glass-panel p-3">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium text-foreground">{l.name}</p>
                            <p className="text-xs text-muted-foreground">{l.mobile}</p>
                          </div>
                          <button
                            onClick={() => setEditing(l)}
                            title="Edit enquiry"
                            className="rounded-lg p-1 text-muted-foreground opacity-0 transition hover:bg-accent hover:text-primary focus:opacity-100 group-hover:opacity-100"
                          >
                            <Icon name="edit" size={14} />
                          </button>
                        </div>
                        {l.message && <p className="mt-1.5 text-xs italic text-muted-foreground">{l.message}</p>}
                        {next && (
                          <button
                            onClick={() => advance.mutate({ id: l.id, status: next })}
                            className="glass-btn mt-2.5 w-full py-1 text-xs"
                          >
                            Mark {next.toLowerCase()} →
                          </button>
                        )}
                      </div>
                    );
                  })}
                  {items.length === 0 && (
                    <p className="px-1 py-6 text-center text-xs text-muted-foreground">Nothing here</p>
                  )}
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
