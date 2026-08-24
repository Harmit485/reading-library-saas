import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../lib/api';
import Icon from '../components/Icon';

const schema = z
  .object({
    newPassword: z.string().min(8, 'At least 8 characters'),
    confirmPassword: z.string().min(1, 'Required'),
  })
  .refine((v) => v.newPassword === v.confirmPassword, {
    message: "Passwords don't match",
    path: ['confirmPassword'],
  });
type FormValues = z.infer<typeof schema>;

/**
 * Handles both "forgot password" and tenant-owner invite links — the backend token is the same
 * shape either way (see AuthController#resetPassword), so one page covers both.
 */
export default function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') ?? '';
  const navigate = useNavigate();
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({ resolver: zodResolver(schema) });
  const [serverError, setServerError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const onSubmit = async (values: FormValues) => {
    setServerError(null);
    try {
      await api.post('/api/auth/reset-password', { token, newPassword: values.newPassword });
      setDone(true);
      setTimeout(() => navigate('/login', { replace: true }), 2000);
    } catch (e) {
      const message =
        (e as { response?: { data?: { message?: string } } }).response?.data?.message ??
        'Could not reset password';
      setServerError(message);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center px-4">
      <div className="w-full max-w-sm animate-scale-in">
        <div className="mb-6 flex flex-col items-center text-center">
          <span className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-b from-indigo-500 to-indigo-600 text-white shadow-xl shadow-indigo-500/30">
            <Icon name="book" size={26} />
          </span>
          <h1 className="font-display text-3xl font-semibold tracking-tight text-slate-800 dark:text-slate-100">
            Set your password
          </h1>
        </div>

        <div className="glass-panel p-7">
          {!token ? (
            <p className="text-sm text-rose-600 dark:text-rose-400">
              This link is missing its token. Request a new one from the sign-in page.
            </p>
          ) : done ? (
            <p className="text-sm text-emerald-700 dark:text-emerald-300">
              Password set. Taking you to sign in…
            </p>
          ) : (
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
              <div>
                <label className="label">New password</label>
                <input
                  type="password"
                  className="glass-input"
                  autoComplete="new-password"
                  placeholder="••••••••"
                  {...register('newPassword')}
                />
                {errors.newPassword && <p className="field-error">{errors.newPassword.message}</p>}
              </div>
              <div>
                <label className="label">Confirm password</label>
                <input
                  type="password"
                  className="glass-input"
                  autoComplete="new-password"
                  placeholder="••••••••"
                  {...register('confirmPassword')}
                />
                {errors.confirmPassword && (
                  <p className="field-error">{errors.confirmPassword.message}</p>
                )}
              </div>

              {serverError && (
                <div className="rounded-xl border border-rose-200/60 bg-rose-50/70 px-3 py-2 text-sm text-rose-700 backdrop-blur dark:border-rose-500/20 dark:bg-rose-500/10 dark:text-rose-300">
                  {serverError}
                </div>
              )}

              <button type="submit" disabled={isSubmitting} className="btn-primary w-full">
                {isSubmitting ? 'Saving…' : 'Set password'}
              </button>
            </form>
          )}
        </div>

        <p className="mt-5 text-center text-sm text-slate-500 dark:text-slate-400">
          <Link to="/login" className="font-medium text-indigo-600 dark:text-indigo-400">
            Back to sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
