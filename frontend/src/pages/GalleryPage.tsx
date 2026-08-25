import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { api } from '../lib/api';
import { useAuth } from '../store/auth';
import type { ApiErrorBody, GalleryCandidate, SuccessStory } from '../lib/types';
import Modal from '../components/Modal';
import Icon from '../components/Icon';
import EmptyState from '../components/EmptyState';

export default function GalleryPage() {
  const queryClient = useQueryClient();
  const slug = useAuth((s) => s.session?.tenantSlug);
  const [form, setForm] = useState({ name: '', exam: '', rank: '', year: '2026', testimonial: '' });
  const [editing, setEditing] = useState<SuccessStory | null>(null);

  const stories = useQuery({
    queryKey: ['gallery'],
    queryFn: async () => (await api.get<SuccessStory[]>('/api/gallery')).data,
  });
  const candidates = useQuery({
    queryKey: ['gallery', 'candidates'],
    queryFn: async () => (await api.get<GalleryCandidate[]>('/api/gallery/candidates')).data,
  });

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['gallery'] });

  const add = useMutation({
    mutationFn: async () =>
      api.post('/api/gallery', { ...form, year: Number(form.year), ordering: (stories.data?.length ?? 0) + 1 }),
    onSuccess: () => {
      setForm({ name: '', exam: '', rank: '', year: '2026', testimonial: '' });
      invalidate();
    },
  });
  const consentThenPublish = useMutation({
    mutationFn: async (s: SuccessStory) => {
      await api.post(`/api/gallery/${s.id}/consent`, { consentName: s.name });
      return api.post(`/api/gallery/${s.id}/publish`, {});
    },
    onSuccess: invalidate,
  });
  const unpublish = useMutation({
    mutationFn: async (id: string) => api.post(`/api/gallery/${id}/unpublish`, {}),
    onSuccess: invalidate,
  });

  const list = stories.data ?? [];

  return (
    <div className="flex flex-col lg:h-[calc(100vh-8rem)]">
      <div className="mb-6 flex shrink-0 flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-ochre">Growth</p>
          <h1 className="page-title mt-1.5">Success gallery</h1>
          <p className="page-subtitle">
            Featured on your public page — publishing a story requires the member&apos;s consent.
          </p>
        </div>
        {slug && (
          <a
            href={`/p/${slug}`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 self-start rounded-lg border border-border bg-card px-3.5 py-2 text-sm font-semibold text-foreground transition hover:bg-accent"
          >
            <Icon name="eye" size={15} /> View public page
          </a>
        )}
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto pr-1">
      {candidates.data && candidates.data.length > 0 && (
        <div className="glass-panel mb-5 flex flex-wrap items-center gap-2 p-4">
          <span className="text-sm text-muted-foreground">Suggested from members with a target exam:</span>
          {candidates.data.map((c) => (
            <button
              key={c.memberId}
              onClick={() => setForm((f) => ({ ...f, name: c.fullName, exam: c.targetExam }))}
              className="inline-flex items-center gap-1 rounded-lg border border-border bg-card px-2.5 py-1 text-[12.5px] font-semibold text-muted-foreground transition hover:border-primary hover:bg-primary/5 hover:text-primary"
            >
              <Icon name="plus" size={13} /> {c.fullName} · {c.targetExam}
            </button>
          ))}
        </div>
      )}

      {list.length === 0 && !stories.isLoading ? (
        <EmptyState icon="gallery" title="No stories yet" hint="Add a success story below to feature it on your public page." />
      ) : (
        <div className="stagger grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {list.map((s) => (
            <div key={s.id} className="glass-panel hover-lift group flex flex-col p-5">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-display text-[17px] font-semibold leading-tight text-foreground">{s.name}</p>
                  {[s.exam, s.rank, s.year].filter(Boolean).length > 0 && (
                    <p className="mt-1 truncate text-xs text-muted-foreground">
                      {[s.exam, s.rank, s.year].filter(Boolean).join(' · ')}
                    </p>
                  )}
                </div>
                {s.published ? (
                  <span className="shrink-0 rounded-full bg-success/15 px-2 py-0.5 text-[10.5px] font-semibold uppercase tracking-wide text-success">
                    Published
                  </span>
                ) : (
                  <span className="shrink-0 rounded-full bg-muted px-2 py-0.5 text-[10.5px] font-semibold uppercase tracking-wide text-muted-foreground">
                    Draft
                  </span>
                )}
              </div>

              {s.testimonial && (
                <p className="mt-3 line-clamp-3 text-[13px] italic leading-relaxed text-muted-foreground">
                  &ldquo;{s.testimonial}&rdquo;
                </p>
              )}

              <div className="mt-auto flex items-center gap-2 pt-4">
                {s.published ? (
                  <button onClick={() => unpublish.mutate(s.id)} className="glass-btn flex-1 py-1.5 text-xs">
                    Unpublish
                  </button>
                ) : (
                  <button
                    onClick={() => consentThenPublish.mutate(s)}
                    disabled={consentThenPublish.isPending}
                    className="btn-primary flex-1 py-1.5 text-xs"
                  >
                    <Icon name="check" size={14} /> Consent &amp; publish
                  </button>
                )}
                <button
                  onClick={() => setEditing(s)}
                  title="Edit story"
                  className="rounded-lg border border-border p-1.5 text-muted-foreground transition hover:bg-accent hover:text-primary"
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
        className="glass-panel mt-5 space-y-3 p-5"
      >
        <div className="flex items-center gap-3">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <Icon name="plus" size={16} />
          </span>
          <h3 className="font-display text-lg font-semibold text-foreground">Add a story</h3>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Input label="Name" value={form.name} onChange={(v) => setForm({ ...form, name: v })} required />
          <Input label="Exam" value={form.exam} onChange={(v) => setForm({ ...form, exam: v })} />
          <Input label="Rank / AIR" value={form.rank} onChange={(v) => setForm({ ...form, rank: v })} />
          <Input label="Year" value={form.year} onChange={(v) => setForm({ ...form, year: v })} />
        </div>
        <div>
          <label className="label">Testimonial</label>
          <textarea
            className="glass-input"
            rows={2}
            value={form.testimonial}
            onChange={(e) => setForm({ ...form, testimonial: e.target.value })}
          />
        </div>
        <button type="submit" disabled={add.isPending} className="btn-primary">
          <Icon name="plus" size={16} /> Add story
        </button>
      </form>
      </div>

      {editing && (
        <StoryEditModal
          story={editing}
          onClose={() => setEditing(null)}
          onSaved={(updated) => {
            queryClient.setQueryData<SuccessStory[]>(['gallery'], (old) =>
              (old ?? []).map((s) => (s.id === updated.id ? updated : s)),
            );
            setEditing(null);
          }}
        />
      )}
    </div>
  );
}

function Input({ label, value, onChange, required }: { label: string; value: string; onChange: (v: string) => void; required?: boolean }) {
  return (
    <div>
      <label className="label">{label}</label>
      <input className="glass-input" value={value} onChange={(e) => onChange(e.target.value)} required={required} />
    </div>
  );
}

const storySchema = z.object({
  name: z.string().trim().min(1, 'Name is required'),
  exam: z.string(),
  rank: z.string(),
  year: z.coerce.number().int().min(1900, 'Enter a valid year'),
  testimonial: z.string(),
  videoUrl: z.string(),
  category: z.string(),
});
type StoryForm = z.infer<typeof storySchema>;

function StoryEditModal({ story, onClose, onSaved }: { story: SuccessStory; onClose: () => void; onSaved: (s: SuccessStory) => void }) {
  const [serverError, setServerError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isDirty },
  } = useForm<StoryForm>({
    resolver: zodResolver(storySchema),
    defaultValues: {
      name: story.name,
      exam: story.exam ?? '',
      rank: story.rank ?? '',
      year: story.year,
      testimonial: story.testimonial ?? '',
      videoUrl: story.videoUrl ?? '',
      category: story.category ?? '',
    },
  });

  const save = useMutation({
    mutationFn: async (form: StoryForm) => {
      const body = {
        name: form.name,
        exam: form.exam || null,
        rank: form.rank || null,
        year: Number(form.year),
        testimonial: form.testimonial || null,
        videoUrl: form.videoUrl || null,
        category: form.category || null,
      };
      return (await api.patch<SuccessStory>(`/api/gallery/${story.id}`, body)).data;
    },
    onSuccess: onSaved,
    onError: (e) => {
      const body = (e as { response?: { data?: ApiErrorBody } }).response?.data;
      if (body?.fieldErrors) {
        Object.entries(body.fieldErrors).forEach(([key, messages]) =>
          setError(key as keyof StoryForm, { message: messages.join(', ') }),
        );
      }
      setServerError(body?.message ?? 'Could not save');
    },
  });

  return (
    <Modal
      title={`Edit ${story.name}`}
      onClose={onClose}
      footer={
        <>
          <button onClick={onClose} className="glass-btn">Cancel</button>
          <button form="story-edit" type="submit" disabled={save.isPending || !isDirty} className="btn-primary">
            {save.isPending ? 'Saving…' : 'Save changes'}
          </button>
        </>
      }
    >
      <form
        id="story-edit"
        onSubmit={handleSubmit((f) => { setServerError(null); save.mutate(f); })}
        className="space-y-3"
      >
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label">Name</label>
            <input className="glass-input" {...register('name')} />
            {errors.name && <p className="field-error">{errors.name.message}</p>}
          </div>
          <div>
            <label className="label">Exam</label>
            <input className="glass-input" {...register('exam')} />
          </div>
          <div>
            <label className="label">Rank / AIR</label>
            <input className="glass-input" {...register('rank')} />
          </div>
          <div>
            <label className="label">Year</label>
            <input type="number" className="glass-input" {...register('year')} />
            {errors.year && <p className="field-error">{errors.year.message}</p>}
          </div>
          <div>
            <label className="label">Category</label>
            <input className="glass-input" {...register('category')} />
          </div>
          <div>
            <label className="label">Video URL</label>
            <input className="glass-input" {...register('videoUrl')} />
          </div>
        </div>
        <div>
          <label className="label">Testimonial</label>
          <textarea className="glass-input" rows={2} {...register('testimonial')} />
        </div>
        {serverError && <p className="field-error">{serverError}</p>}
      </form>
    </Modal>
  );
}
