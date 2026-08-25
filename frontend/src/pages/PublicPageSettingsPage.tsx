import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../lib/api';
import { useAuth } from '../store/auth';
import type { FacilityPhoto, PublicProfile } from '../lib/types';
import AuthImage from '../components/AuthImage';
import Icon from '../components/Icon';

function errorMessage(e: unknown, fallback: string): string {
  return (e as { response?: { data?: { message?: string } } }).response?.data?.message ?? fallback;
}

export default function PublicPageSettingsPage() {
  const slug = useAuth((s) => s.session?.tenantSlug);

  return (
    <div>
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-ochre">Growth</p>
          <h1 className="page-title mt-1.5">Public page settings</h1>
          <p className="page-subtitle">What prospective members see when they visit your public page — make it feel like yours.</p>
        </div>
        {slug && (
          <a
            href={`/p/${slug}`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 self-start rounded-lg border border-border bg-card px-3.5 py-2 text-sm font-semibold text-foreground transition hover:bg-accent"
          >
            <Icon name="eye" size={15} /> View live page
          </a>
        )}
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2 lg:items-start">
        <div className="glass-panel animate-rise p-6">
          <h2 className="mb-4 font-display text-lg font-semibold text-foreground">Page content</h2>
          <PublicProfileForm />
        </div>

        <div className="glass-panel animate-rise p-6">
          <h2 className="font-display text-lg font-semibold text-foreground">Photo gallery</h2>
          <p className="mb-4 mt-1 text-xs text-muted-foreground">
            Shown as a carousel on the public page. Your logo lives in Profile → Library details.
          </p>
          <FacilityGalleryManager />
        </div>
      </div>
    </div>
  );
}

const profileSchema = z.object({
  tagline: z.string().optional(),
  about: z.string().optional(),
  amenities: z.string().optional(),
  timings: z.string().optional(),
  address: z.string().optional(),
  phone: z.string().optional(),
  email: z.string().optional(),
  mapsUrl: z.string().optional(),
});
type ProfileValues = z.infer<typeof profileSchema>;

function PublicProfileForm() {
  const queryClient = useQueryClient();
  const [serverError, setServerError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const profile = useQuery({
    queryKey: ['public-profile'],
    queryFn: async () => (await api.get<PublicProfile>('/api/public-profile')).data,
  });
  const {
    register,
    handleSubmit,
    reset,
    formState: { isSubmitting },
  } = useForm<ProfileValues>({ resolver: zodResolver(profileSchema) });

  useEffect(() => {
    if (profile.data) {
      reset({
        tagline: profile.data.tagline ?? '',
        about: profile.data.about ?? '',
        amenities: profile.data.amenities.join(', '),
        timings: profile.data.timings ?? '',
        address: profile.data.address ?? '',
        phone: profile.data.phone ?? '',
        email: profile.data.email ?? '',
        mapsUrl: profile.data.mapsUrl ?? '',
      });
    }
  }, [profile.data, reset]);

  const onSubmit = async (values: ProfileValues) => {
    setServerError(null);
    setSaved(false);
    try {
      await api.put('/api/public-profile', {
        tagline: values.tagline || null,
        about: values.about || null,
        amenities: (values.amenities ?? '')
          .split(',')
          .map((a) => a.trim())
          .filter(Boolean),
        timings: values.timings || null,
        address: values.address || null,
        phone: values.phone || null,
        email: values.email || null,
        mapsUrl: values.mapsUrl || null,
      });
      await queryClient.invalidateQueries({ queryKey: ['public-profile'] });
      setSaved(true);
    } catch (e) {
      setServerError(errorMessage(e, 'Could not save'));
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      {profile.isError && (
        <p className="field-error">Couldn't load your page content — try refreshing.</p>
      )}
      <div>
        <label className="label">Tagline</label>
        <input className="glass-input" placeholder="Your reading partner" {...register('tagline')} />
      </div>
      <div>
        <label className="label">About</label>
        <textarea className="glass-input" rows={3} {...register('about')} />
      </div>
      <div>
        <label className="label">Amenities (comma-separated)</label>
        <input className="glass-input" placeholder="WiFi, AC, Lockers, 24/7 access" {...register('amenities')} />
      </div>
      <div>
        <label className="label">Timings</label>
        <input className="glass-input" placeholder="6 AM – 11 PM, all days" {...register('timings')} />
      </div>
      <div>
        <label className="label">Address</label>
        <input className="glass-input" {...register('address')} />
      </div>
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="label">Phone</label>
          <input className="glass-input" {...register('phone')} />
        </div>
        <div>
          <label className="label">Email</label>
          <input className="glass-input" {...register('email')} />
        </div>
      </div>
      <div>
        <label className="label">Google Maps link</label>
        <input className="glass-input" placeholder="https://maps.google.com/..." {...register('mapsUrl')} />
      </div>

      {serverError && <p className="field-error">{serverError}</p>}
      {saved && (
        <p className="flex items-center gap-1.5 text-sm font-medium text-success">
          <Icon name="check" size={15} /> Saved.
        </p>
      )}

      <button type="submit" disabled={isSubmitting} className="btn-primary">
        {isSubmitting ? 'Saving…' : 'Save page content'}
      </button>
    </form>
  );
}

function FacilityGalleryManager() {
  const queryClient = useQueryClient();
  const [uploading, setUploading] = useState(false);
  const [caption, setCaption] = useState('');
  const [error, setError] = useState<string | null>(null);

  const photos = useQuery({
    queryKey: ['facility-gallery'],
    queryFn: async () => (await api.get<FacilityPhoto[]>('/api/facility-gallery')).data,
  });

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['facility-gallery'] });

  const remove = useMutation({
    mutationFn: async (id: string) => api.delete(`/api/facility-gallery/${id}`),
    onSuccess: invalidate,
  });

  const onFileSelected = async (file: File) => {
    setError(null);
    setUploading(true);
    try {
      const form = new FormData();
      form.append('file', file);
      if (caption) form.append('caption', caption);
      form.append('ordering', String(photos.data?.length ?? 0));
      await api.post('/api/facility-gallery', form, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setCaption('');
      invalidate();
    } catch (e) {
      setError(errorMessage(e, 'Could not upload photo'));
    } finally {
      setUploading(false);
    }
  };

  return (
    <div>
      <div className="mb-4 grid grid-cols-2 gap-4 sm:grid-cols-3">
        {(photos.data ?? []).map((p) => (
          <div key={p.id} className="group relative overflow-hidden rounded-xl border border-border">
            <AuthImage
              url={`/api/facility-gallery/${p.id}/photo`}
              alt={p.caption ?? 'Facility photo'}
              className="h-24 w-full object-cover"
            />
            <button
              onClick={() => remove.mutate(p.id)}
              title="Remove photo"
              className="absolute right-1 top-1 rounded-lg bg-black/50 p-1 text-white opacity-0 transition group-hover:opacity-100"
            >
              <Icon name="close" size={13} />
            </button>
          </div>
        ))}
        {photos.isError && (
          <p className="col-span-full text-sm text-destructive">Couldn't load photos — try refreshing.</p>
        )}
        {!photos.isError && (photos.data ?? []).length === 0 && (
          <p className="col-span-full text-sm text-muted-foreground">No photos yet.</p>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <input
          className="glass-input max-w-[160px]"
          placeholder="Caption (optional)"
          value={caption}
          onChange={(e) => setCaption(e.target.value)}
        />
        <label className="glass-btn cursor-pointer">
          {uploading ? 'Uploading…' : 'Add photo'}
          <input
            type="file"
            accept="image/*"
            className="hidden"
            disabled={uploading}
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) onFileSelected(f);
              e.target.value = '';
            }}
          />
        </label>
      </div>
      {error && <p className="field-error mt-2">{error}</p>}
    </div>
  );
}
