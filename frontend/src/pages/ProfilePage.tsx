import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../lib/api';
import { useAuth } from '../store/auth';
import { useTenant } from '../lib/useTenant';
import type { ComplianceSummary, UserProfile } from '../lib/types';
import AuthImage from '../components/AuthImage';
import Avatar from '../components/Avatar';

function errorMessage(e: unknown, fallback: string): string {
  return (e as { response?: { data?: { message?: string } } }).response?.data?.message ?? fallback;
}

export default function ProfilePage() {
  const hasRole = useAuth((s) => s.hasRole);
  const session = useAuth((s) => s.session);
  const isOwner = hasRole('ROLE_OWNER');

  const profile = useQuery({
    queryKey: ['users', 'me'],
    queryFn: async () => (await api.get<UserProfile>('/api/users/me')).data,
  });

  return (
    <div>
      <div className="animate-rise mb-6">
        <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-ochre">System</div>
        <h1 className="page-title mt-1.5">Profile &amp; settings</h1>
        <p className="page-subtitle">Your account details and, for owners, your library's own info.</p>
      </div>

      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
        <div className="flex flex-col gap-4">
          <div className="glass-panel animate-rise p-6">
            <h3 className="font-display text-lg font-semibold text-foreground">Owner profile</h3>
            <div className="mb-4 mt-4 flex items-center gap-4">
              <Avatar name={session?.fullName ?? '?'} size={52} />
              <div>
                <p className="text-base font-semibold text-foreground">{session?.fullName}</p>
                <p className="text-sm text-muted-foreground">{profile.data?.email}</p>
              </div>
            </div>
            {profile.isError && (
              <p className="field-error">Couldn't load your profile — try refreshing.</p>
            )}
            {profile.data && <PersonalInfoForm profile={profile.data} />}
          </div>

          <div className="glass-panel animate-rise p-6">
            <h3 className="font-display text-lg font-semibold text-foreground">Change password</h3>
            <p className="mt-1 mb-4 text-[12.5px] text-muted-foreground">
              Choose a phrase only you would recognise
            </p>
            <ChangePasswordForm />
          </div>
        </div>

        {isOwner && (
          <div className="flex flex-col gap-4">
            <div className="glass-panel animate-rise p-6">
              <h3 className="font-display text-lg font-semibold text-foreground">Library details</h3>
              <p className="mt-1 mb-4 text-[12.5px] text-muted-foreground">
                Shown on receipts, ID cards, and your public page
              </p>
              <LibraryDetailsForm />
            </div>

            <div className="glass-panel animate-rise p-6">
              <h3 className="font-display text-lg font-semibold text-foreground">Verification</h3>
              <p className="mt-1 mb-4 text-[12.5px] text-muted-foreground">
                Submit your ID and business documents for the platform to verify your library.
              </p>
              <VerificationForm />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

const personalSchema = z.object({
  fullName: z.string().min(1, 'Required'),
  phone: z.string().optional(),
});
type PersonalValues = z.infer<typeof personalSchema>;

function PersonalInfoForm({ profile }: { profile: UserProfile }) {
  const queryClient = useQueryClient();
  const [serverError, setServerError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<PersonalValues>({
    resolver: zodResolver(personalSchema),
    defaultValues: { fullName: profile.fullName, phone: profile.phone ?? '' },
  });

  const onSubmit = async (values: PersonalValues) => {
    setServerError(null);
    setSaved(false);
    try {
      await api.put('/api/users/me', values);
      await queryClient.invalidateQueries({ queryKey: ['users', 'me'] });
      setSaved(true);
    } catch (e) {
      setServerError(errorMessage(e, 'Could not save changes'));
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      <div>
        <label className="label">Full name</label>
        <input className="glass-input" {...register('fullName')} />
        {errors.fullName && <p className="field-error">{errors.fullName.message}</p>}
      </div>
      <div>
        <label className="label">Phone</label>
        <input className="glass-input" placeholder="+91 90000 00000" {...register('phone')} />
      </div>

      {serverError && <p className="field-error">{serverError}</p>}
      {saved && <p className="text-sm text-success">Saved.</p>}

      <button type="submit" disabled={isSubmitting} className="btn-primary">
        {isSubmitting ? 'Saving…' : 'Save changes'}
      </button>
    </form>
  );
}

const passwordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Required'),
    newPassword: z.string().min(8, 'At least 8 characters'),
    confirmPassword: z.string().min(1, 'Required'),
  })
  .refine((v) => v.newPassword === v.confirmPassword, {
    message: "Passwords don't match",
    path: ['confirmPassword'],
  });
type PasswordValues = z.infer<typeof passwordSchema>;

function ChangePasswordForm() {
  const [serverError, setServerError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<PasswordValues>({ resolver: zodResolver(passwordSchema) });

  const onSubmit = async (values: PasswordValues) => {
    setServerError(null);
    setSaved(false);
    try {
      await api.post('/api/users/me/change-password', {
        currentPassword: values.currentPassword,
        newPassword: values.newPassword,
      });
      reset();
      setSaved(true);
    } catch (e) {
      setServerError(errorMessage(e, 'Could not change password'));
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      <div>
        <label className="label">Current password</label>
        <input type="password" className="glass-input" autoComplete="current-password" {...register('currentPassword')} />
        {errors.currentPassword && <p className="field-error">{errors.currentPassword.message}</p>}
      </div>
      <div>
        <label className="label">New password</label>
        <input type="password" className="glass-input" autoComplete="new-password" {...register('newPassword')} />
        {errors.newPassword && <p className="field-error">{errors.newPassword.message}</p>}
      </div>
      <div>
        <label className="label">Confirm new password</label>
        <input type="password" className="glass-input" autoComplete="new-password" {...register('confirmPassword')} />
        {errors.confirmPassword && <p className="field-error">{errors.confirmPassword.message}</p>}
      </div>

      {serverError && <p className="field-error">{serverError}</p>}
      {saved && <p className="text-sm text-success">Password changed.</p>}

      <button type="submit" disabled={isSubmitting} className="btn-primary">
        {isSubmitting ? 'Saving…' : 'Change password'}
      </button>
    </form>
  );
}

const librarySchema = z.object({
  name: z.string().min(1, 'Required'),
  address: z.string().optional(),
  gstNumber: z.string().optional(),
});
type LibraryValues = z.infer<typeof librarySchema>;

function LibraryDetailsForm() {
  const queryClient = useQueryClient();
  const tenant = useTenant();
  const [serverError, setServerError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [logoError, setLogoError] = useState<string | null>(null);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<LibraryValues>({ resolver: zodResolver(librarySchema) });

  useEffect(() => {
    if (tenant.data) {
      reset({
        name: tenant.data.name,
        address: tenant.data.address ?? '',
        gstNumber: tenant.data.gstNumber ?? '',
      });
    }
  }, [tenant.data, reset]);

  const onSubmit = async (values: LibraryValues) => {
    setServerError(null);
    setSaved(false);
    try {
      await api.put('/api/tenant', values);
      await queryClient.invalidateQueries({ queryKey: ['tenant'] });
      setSaved(true);
    } catch (e) {
      setServerError(errorMessage(e, 'Could not save library details'));
    }
  };

  const onLogoSelected = async (file: File) => {
    setLogoError(null);
    setUploadingLogo(true);
    try {
      const form = new FormData();
      form.append('file', file);
      await api.post('/api/tenant/logo', form, { headers: { 'Content-Type': 'multipart/form-data' } });
      await queryClient.invalidateQueries({ queryKey: ['tenant'] });
    } catch (e) {
      setLogoError(errorMessage(e, 'Could not upload logo'));
    } finally {
      setUploadingLogo(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <p className="label mb-2">Logo</p>
        <div className="flex items-center gap-4">
          {tenant.data?.hasLogo ? (
            <AuthImage
              url="/api/tenant/logo"
              alt="Library logo"
              refreshKey={tenant.dataUpdatedAt}
              className="h-16 w-16 rounded-xl object-cover"
            />
          ) : (
            <div className="flex h-16 w-16 items-center justify-center rounded-xl bg-muted text-xs text-muted-foreground">
              no logo
            </div>
          )}
          <label className="glass-btn cursor-pointer">
            {uploadingLogo ? 'Uploading…' : 'Upload logo'}
            <input
              type="file"
              accept="image/*"
              className="hidden"
              disabled={uploadingLogo}
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) onLogoSelected(f);
                e.target.value = '';
              }}
            />
          </label>
        </div>
        {logoError && <p className="field-error mt-1">{logoError}</p>}
        <p className="mt-1.5 text-xs text-muted-foreground">
          Shown in your sidebar so the app feels like your own library.
        </p>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 border-t border-border pt-5">
        <div>
          <label className="label">Library name</label>
          <input className="glass-input" {...register('name')} />
          {errors.name && <p className="field-error">{errors.name.message}</p>}
        </div>
        <div>
          <label className="label">Address</label>
          <input className="glass-input" {...register('address')} />
        </div>
        <div>
          <label className="label">GST / Tax ID</label>
          <input className="glass-input" {...register('gstNumber')} />
        </div>

        {serverError && <p className="field-error">{serverError}</p>}
        {saved && <p className="text-sm text-success">Saved.</p>}

        <button type="submit" disabled={isSubmitting} className="btn-primary">
          {isSubmitting ? 'Saving…' : 'Save library details'}
        </button>
      </form>
    </div>
  );
}

const STATUS_STYLE: Record<ComplianceSummary['verificationStatus'], string> = {
  PENDING: 'border-warning/30 bg-warning/15 text-warning',
  VERIFIED: 'border-success/30 bg-success/15 text-success',
  REJECTED: 'border-destructive/30 bg-destructive/15 text-destructive',
};

const idProofSchema = z.object({ idProofNumber: z.string().min(4, 'At least 4 characters') });
type IdProofValues = z.infer<typeof idProofSchema>;

async function openBlob(url: string) {
  const res = await api.get(url, { responseType: 'blob' });
  window.open(URL.createObjectURL(res.data as Blob), '_blank');
}

function VerificationForm() {
  const queryClient = useQueryClient();
  const compliance = useQuery({
    queryKey: ['tenant', 'compliance'],
    queryFn: async () => (await api.get<ComplianceSummary>('/api/tenant/compliance')).data,
  });
  const [serverError, setServerError] = useState<string | null>(null);
  const [uploading, setUploading] = useState<'id-proof' | 'business-doc' | null>(null);
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<IdProofValues>({ resolver: zodResolver(idProofSchema) });

  const refresh = () => queryClient.invalidateQueries({ queryKey: ['tenant', 'compliance'] });

  const onSubmitIdProofNumber = async (values: IdProofValues) => {
    setServerError(null);
    try {
      await api.post('/api/tenant/compliance/id-proof-number', values);
      reset();
      await refresh();
    } catch (e) {
      setServerError(errorMessage(e, 'Could not save ID number'));
    }
  };

  const uploadFile = async (kind: 'id-proof' | 'business-doc', file: File) => {
    setServerError(null);
    setUploading(kind);
    try {
      const form = new FormData();
      form.append('file', file);
      const path = kind === 'id-proof' ? 'id-proof-file' : 'business-doc';
      await api.post(`/api/tenant/compliance/${path}`, form, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      await refresh();
    } catch (e) {
      setServerError(errorMessage(e, 'Could not upload document'));
    } finally {
      setUploading(null);
    }
  };

  if (compliance.isError) {
    return <p className="field-error">Couldn't load verification status — try refreshing.</p>;
  }
  if (!compliance.data) return null;
  const c = compliance.data;

  return (
    <div className="space-y-5">
      <span className={`inline-block rounded-full border px-2.5 py-1 text-xs font-medium ${STATUS_STYLE[c.verificationStatus]}`}>
        {c.verificationStatus === 'PENDING' ? 'Awaiting review' : c.verificationStatus === 'VERIFIED' ? 'Verified' : 'Rejected'}
      </span>
      {c.verificationNote && (
        <p className="text-sm text-muted-foreground">Note from reviewer: {c.verificationNote}</p>
      )}

      <form onSubmit={handleSubmit(onSubmitIdProofNumber)} className="space-y-2">
        <label className="label">ID proof number (Aadhaar / PAN)</label>
        <div className="flex gap-2">
          <input
            className="glass-input flex-1"
            placeholder={c.idProofNumberMasked ?? 'e.g. 1234 5678 9012'}
            {...register('idProofNumber')}
          />
          <button type="submit" disabled={isSubmitting} className="btn-primary shrink-0">
            {isSubmitting ? 'Saving…' : 'Save'}
          </button>
        </div>
        {errors.idProofNumber && <p className="field-error">{errors.idProofNumber.message}</p>}
        {c.idProofNumberMasked && (
          <p className="text-xs text-muted-foreground">On file: {c.idProofNumberMasked}</p>
        )}
      </form>

      <div className="flex flex-wrap gap-2">
        <label className="glass-btn cursor-pointer">
          {uploading === 'id-proof' ? 'Uploading…' : c.hasIdProofFile ? 'Replace ID scan' : 'Upload ID scan'}
          <input
            type="file"
            accept="image/*,application/pdf"
            className="hidden"
            disabled={uploading !== null}
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) uploadFile('id-proof', f);
              e.target.value = '';
            }}
          />
        </label>
        {c.hasIdProofFile && (
          <button type="button" className="glass-btn" onClick={() => openBlob('/api/tenant/compliance/id-proof-file')}>
            View ID scan
          </button>
        )}

        <label className="glass-btn cursor-pointer">
          {uploading === 'business-doc' ? 'Uploading…' : c.hasBusinessDoc ? 'Replace business doc' : 'Upload business doc'}
          <input
            type="file"
            accept="image/*,application/pdf"
            className="hidden"
            disabled={uploading !== null}
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) uploadFile('business-doc', f);
              e.target.value = '';
            }}
          />
        </label>
        {c.hasBusinessDoc && (
          <button type="button" className="glass-btn" onClick={() => openBlob('/api/tenant/compliance/business-doc')}>
            View business doc
          </button>
        )}
      </div>

      {serverError && <p className="field-error">{serverError}</p>}
    </div>
  );
}
