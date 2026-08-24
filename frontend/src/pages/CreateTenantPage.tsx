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
    <div className="mx-auto max-w-3xl">
      <header className="mb-6 animate-rise">
        <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-ochre">Super-admin</p>
        <h1 className="page-title mt-1.5">Create a library tenant</h1>
        <p className="page-subtitle">Onboard a new reading library onto the platform.</p>
      </header>

      {created && (
        <div className="mb-6 animate-rise rounded-xl border border-success/25 bg-success/15 p-4 text-sm">
          <p className="font-medium text-success">Tenant created ✓</p>
          <p className="text-success">
            slug <code>{created.slug}</code> · tenantId <code>{created.tenantId}</code>
          </p>
          <p className="mt-1 text-success">
            An invite email was sent to the owner with a link to set their password.
          </p>
        </div>
      )}

      <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4">
        <section className="glass-panel animate-rise p-6">
          <div className="mb-5 flex items-center gap-3">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary/10 text-sm font-bold text-primary">
              1
            </span>
            <h3 className="font-display text-lg font-semibold text-foreground">Library</h3>
          </div>
          <div className="space-y-4">
            {field('name', 'Library name')}
            <div className="grid grid-cols-2 gap-4">
              {field('slug', 'Subdomain')}
              {field('libCode', 'Library code')}
            </div>
          </div>
        </section>

        <section className="glass-panel animate-rise p-6">
          <div className="mb-5 flex items-center gap-3">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary/10 text-sm font-bold text-primary">
              2
            </span>
            <h3 className="font-display text-lg font-semibold text-foreground">Owner</h3>
          </div>
          <div className="space-y-4">
            {field('ownerFullName', 'Owner name')}
            {field('ownerEmail', 'Owner email', 'email')}
          </div>
          <p className="mt-4 text-xs text-muted-foreground">
            Creates the library and seeds default field configs. The owner sets their own password —
            no password is entered here.
          </p>
        </section>

        {serverError && (
          <div className="rounded-xl border border-destructive/25 bg-destructive/15 px-3 py-2 text-sm text-destructive">
            {serverError}
          </div>
        )}

        <div className="flex justify-end">
          <button type="submit" disabled={isSubmitting} className="btn-primary">
            {isSubmitting ? 'Creating…' : 'Create tenant'}
          </button>
        </div>
      </form>
    </div>
  );
}
