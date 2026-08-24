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

  return (
    <div>
      <div className="mb-5 flex items-end justify-between">
        <div>
          <h1 className="page-title">Success gallery</h1>
          <p className="page-subtitle">Publishing requires the member's consent.</p>
        </div>
        {slug && (
          <a href={`/p/${slug}`} target="_blank" rel="noreferrer" className="glass-btn">
            View public page ↗
          </a>
        )}
      </div>

      {candidates.data && candidates.data.length > 0 && (
        <div className="glass-panel mb-4 p-4 text-sm">
          <span className="text-slate-500 dark:text-slate-400">Suggested from members with a target exam: </span>
          {candidates.data.map((c) => (
            <button
              key={c.memberId}
              onClick={() => setForm((f) => ({ ...f, name: c.fullName, exam: c.targetExam }))}
              className="ml-1 rounded-md border border-white/60 bg-white/50 px-2 py-0.5 text-slate-600 hover:bg-white/80 dark:border-white/10 dark:bg-white/[0.06] dark:text-slate-300 dark:hover:bg-white/10"
            >
              {c.fullName} · {c.targetExam}
            </button>
          ))}
        </div>
      )}

      {(stories.data ?? []).length === 0 && !stories.isLoading ? (
        <EmptyState icon="gallery" title="No stories yet" hint="Add a success story below to feature it on your public page." />
      ) : (
        <div className="glass-panel animate-rise divide-y divide-white/40 overflow-hidden dark:divide-white/5">
          {(stories.data ?? []).map((s) => (
            <div key={s.id} className="group flex items-center justify-between px-5 py-3">
              <div className="text-sm">
                <span className="font-medium text-slate-800 dark:text-slate-100">{s.name}</span>
                <span className="ml-2 text-xs text-slate-400 dark:text-slate-500">
                  {[s.exam, s.rank, s.year].filter(Boolean).join(' · ')}
                </span>
              </div>
              <div className="flex items-center gap-2">
                {s.published ? (
                  <>
                    <span className="rounded-md border border-emerald-200/60 bg-emerald-50/70 px-1.5 py-0.5 text-[11px] text-emerald-700 dark:border-emerald-500/20 dark:bg-emerald-500/15 dark:text-emerald-300">
                      published
                    </span>
                    <button onClick={() => unpublish.mutate(s.id)} className="glass-btn py-1 text-xs">
                      Unpublish
                    </button>
                  </>
                ) : (
                  <button
                    onClick={() => consentThenPublish.mutate(s)}
                    className="glass-btn py-1 text-xs text-emerald-700 dark:text-emerald-400"
                  >
                    Consent &amp; publish
                  </button>
                )}
                <button
                  onClick={() => setEditing(s)}
                  title="Edit story"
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
        className="glass-panel mt-5 space-y-3 p-5"
      >
        <p className="section-title">Add a story</p>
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
          Add story
        </button>
      </form>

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
