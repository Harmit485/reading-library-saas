import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { api } from '../lib/api';

const schema = z.object({
  slug: z
    .string()
    .regex(/^[a-z0-9](?:[a-z0-9-]{1,38}[a-z0-9])$/, 'lowercase letters, digits, hyphens'),
  name: z.string().min(1, 'Required'),
  libCode: z.string().min(1, 'Required'),
  ownerEmail: z.string().email('Invalid email'),
  ownerFullName: z.string().min(1, 'Required'),
});
type FormValues = z.infer<typeof schema>;

interface CreateTenantResponse {
  tenantId: string;
  slug: string;
  ownerUserId: string;
}

export default function CreateTenantPage() {
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({ resolver: zodResolver(schema) });
  const [created, setCreated] = useState<CreateTenantResponse | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);

  const onSubmit = async (values: FormValues) => {
    setServerError(null);
    setCreated(null);
    try {
      const res = await api.post<CreateTenantResponse>('/api/admin/tenants', values);
      setCreated(res.data);
      reset();
    } catch (e) {
      const message =
        (e as { response?: { data?: { message?: string } } }).response?.data?.message ??
        'Failed to create tenant';
      setServerError(message);
    }
  };

  const field = (name: keyof FormValues, label: string, type = 'text') => (
    <div>
      <label className="label">{label}</label>
      <input type={type} className="glass-input" {...register(name)} />
      {errors[name] && <p className="field-error">{errors[name]?.message}</p>}
    </div>
  );

  return (
    <div>
      <h1 className="mb-1 text-xl font-semibold dark:text-slate-100">Onboard a tenant</h1>
      <p className="mb-6 text-sm text-slate-500 dark:text-slate-400">
        Creates the library and seeds default field configs. The owner sets their own password —
        no password is entered here.
      </p>

      {created && (
        <div className="mb-6 rounded-xl border border-emerald-200/60 bg-emerald-50/70 p-4 text-sm backdrop-blur dark:bg-emerald-500/15 dark:border-emerald-500/20">
          <p className="font-medium text-emerald-800 dark:text-emerald-300">Tenant created ✓</p>
          <p className="text-emerald-700 dark:text-emerald-300">
            slug <code>{created.slug}</code> · tenantId <code>{created.tenantId}</code>
          </p>
          <p className="mt-1 text-emerald-700 dark:text-emerald-300">
            An invite email was sent to the owner with a link to set their password.
          </p>
        </div>
      )}

      <form onSubmit={handleSubmit(onSubmit)} className="glass-panel animate-rise space-y-4 p-6">
        <div className="grid grid-cols-2 gap-4">
          {field('slug', 'Slug (subdomain)')}
          {field('libCode', 'Library code')}
        </div>
        {field('name', 'Library name')}
        <div className="border-t border-white/50 dark:border-white/10 pt-4">
          <p className="mb-3 section-title">Owner account</p>
          <div className="space-y-4">
            {field('ownerFullName', 'Owner name')}
            {field('ownerEmail', 'Owner email', 'email')}
          </div>
        </div>

        {serverError && (
          <div className="rounded-xl border border-rose-200/60 bg-rose-50/70 px-3 py-2 text-sm text-rose-700 backdrop-blur dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/20">
            {serverError}
          </div>
        )}

        <button type="submit" disabled={isSubmitting} className="btn-primary">
          {isSubmitting ? 'Creating…' : 'Create tenant'}
        </button>
      </form>
    </div>
  );
}
