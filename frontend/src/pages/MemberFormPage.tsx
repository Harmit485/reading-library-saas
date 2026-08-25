import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import type { FieldValues } from 'react-hook-form';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../lib/api';
import type { ApiErrorBody, FieldDefinition } from '../lib/types';
import DynamicField from '../components/DynamicField';
import Icon from '../components/Icon';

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

  if (isLoading) return <p className="text-sm text-muted-foreground">Loading form…</p>;
  if (isError || !fields) return <p className="text-sm text-destructive">Could not load field configuration.</p>;

  const visible = fields.filter((f) => f.visible);

  return (
    <form onSubmit={handleSubmit(onSubmit)}>
      <div className="mx-auto max-w-3xl pb-6">
        <Link to="/members" className="mb-4 inline-flex items-center gap-1 text-sm font-medium text-muted-foreground transition hover:text-foreground">
          <Icon name="chevronLeft" size={15} /> Members
        </Link>

        <div className="mb-6">
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-ochre">People</p>
          <h1 className="page-title mt-1.5">Register a member</h1>
          <p className="page-subtitle">
            A few details to get a reader seated — fields come from this tenant&apos;s student configuration and are
            validated server-side.
          </p>
        </div>

        <div className="glass-panel p-6">
          <div className="mb-5 flex items-center gap-3">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary/10 text-sm font-bold text-primary">1</span>
            <h3 className="font-display text-lg font-semibold text-foreground">Member details</h3>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {visible.map((f) => (
              <DynamicField key={f.key} field={f} register={register} error={errors[f.key]?.message as string | undefined} />
            ))}
          </div>
          {serverError && (
            <div className="mt-4 rounded-xl border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
              {serverError}
            </div>
          )}
        </div>
      </div>

      {/* Sticky save bar */}
      <div className="sticky bottom-0 z-20 -mx-5 border-t border-border bg-card/90 px-5 py-3 backdrop-blur sm:-mx-8 sm:px-8">
        <div className="mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-3">
          <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <Icon name="audit" size={14} /> Photo &amp; ID proof are added on the member&apos;s profile after registering.
          </span>
          <div className="flex gap-2">
            <button type="button" onClick={() => navigate('/members')} className="glass-btn">
              Cancel
            </button>
            <button type="submit" disabled={isSubmitting} className="btn-primary">
              <Icon name="check" size={16} /> {isSubmitting ? 'Registering…' : 'Register member'}
            </button>
          </div>
        </div>
      </div>
    </form>
  );
}
