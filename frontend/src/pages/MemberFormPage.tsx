import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import type { FieldValues } from 'react-hook-form';
import { useNavigate } from 'react-router-dom';
import { api } from '../lib/api';
import type { ApiErrorBody, FieldDefinition } from '../lib/types';
import DynamicField from '../components/DynamicField';

export default function MemberFormPage() {
  const {
    data: fields,
    isLoading,
    isError,
  } = useQuery({
    queryKey: ['fields', 'student'],
    queryFn: async () => (await api.get<FieldDefinition[]>('/api/config/fields/student')).data,
  });

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<FieldValues>();
  const navigate = useNavigate();
  const [serverError, setServerError] = useState<string | null>(null);

  const onSubmit = async (values: FieldValues) => {
    setServerError(null);
    try {
      const res = await api.post<{ memberId: string; membershipId: string }>('/api/members', values);
      // Go to the new member's profile to add photo / ID scan.
      navigate(`/members/${res.data.memberId}`);
    } catch (e) {
      const body = (e as { response?: { data?: ApiErrorBody } }).response?.data;
      if (body?.fieldErrors) {
        // Map the backend's config-driven validation errors onto the form.
        Object.entries(body.fieldErrors).forEach(([key, messages]) =>
          setError(key, { message: messages.join(', ') }),
        );
      } else {
        setServerError(body?.message ?? 'Failed to register member');
      }
    }
  };

  if (isLoading) return <p className="text-sm text-slate-500">Loading form…</p>;
  if (isError || !fields)
    return <p className="text-sm text-red-600">Could not load field configuration.</p>;

  const visible = fields.filter((f) => f.visible);

  return (
    <div>
      <h1 className="mb-1 text-xl font-semibold">Register member</h1>
      <p className="mb-6 text-sm text-slate-500">
        Rendered dynamically from this tenant&apos;s <code>student</code> field configuration
        ({visible.length} fields). Validation is enforced by the backend.
      </p>

      <form onSubmit={handleSubmit(onSubmit)} className="glass-panel animate-rise space-y-5 p-6">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {visible.map((f) => (
            <DynamicField
              key={f.key}
              field={f}
              register={register}
              error={errors[f.key]?.message as string | undefined}
            />
          ))}
        </div>

        {serverError && (
          <div className="rounded-xl border border-rose-200/60 bg-rose-50/70 px-3 py-2 text-sm text-rose-700 backdrop-blur">
            {serverError}
          </div>
        )}

        <button type="submit" disabled={isSubmitting} className="btn-primary">
          {isSubmitting ? 'Registering…' : 'Register member'}
        </button>
      </form>
    </div>
  );
}
