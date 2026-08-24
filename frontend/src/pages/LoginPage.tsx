import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../lib/api';
import { useAuth } from '../store/auth';
import type { LoginResponse } from '../lib/types';
import Icon from '../components/Icon';

const schema = z.object({
  email: z.string().min(1, 'Email is required'),
  password: z.string().min(1, 'Password is required'),
});
type FormValues = z.infer<typeof schema>;

export default function LoginPage() {
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({ resolver: zodResolver(schema) });
  const setSession = useAuth((s) => s.setSession);
  const navigate = useNavigate();
  const [serverError, setServerError] = useState<string | null>(null);

  const onSubmit = async (values: FormValues) => {
    setServerError(null);
    try {
      const res = await api.post<LoginResponse>('/api/auth/login', values);
      setSession(res.data);
      navigate('/', { replace: true });
    } catch (e) {
      const message =
        (e as { response?: { data?: { message?: string } } }).response?.data?.message ??
        'Login failed';
      setServerError(message);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center px-4">
      <div className="w-full max-w-sm animate-scale-in">
        {/* Brand mark */}
        <div className="mb-6 flex flex-col items-center text-center">
          <span className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-b from-indigo-500 to-indigo-600 text-white shadow-xl shadow-indigo-500/30">
            <Icon name="book" size={26} />
          </span>
          <h1 className="font-display text-3xl font-semibold tracking-tight text-slate-800 dark:text-slate-100">
            Reading Library
          </h1>
          <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400">
            Quiet spaces, beautifully managed.
          </p>
        </div>

        <div className="glass-panel p-7">
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div>
              <label className="label">Email</label>
              <input className="glass-input" autoComplete="username" placeholder="you@library.in" {...register('email')} />
              {errors.email && <p className="field-error">{errors.email.message}</p>}
            </div>
            <div>
              <label className="label">Password</label>
              <input
                type="password"
                className="glass-input"
                autoComplete="current-password"
                placeholder="••••••••"
                {...register('password')}
              />
              {errors.password && <p className="field-error">{errors.password.message}</p>}
              <p className="mt-1.5 text-right">
                <Link
                  to="/forgot-password"
                  className="text-xs font-medium text-indigo-600 dark:text-indigo-400"
                >
                  Forgot password?
                </Link>
              </p>
            </div>

            {serverError && (
              <div className="rounded-xl border border-rose-200/60 bg-rose-50/70 px-3 py-2 text-sm text-rose-700 backdrop-blur dark:border-rose-500/20 dark:bg-rose-500/10 dark:text-rose-300">
                {serverError}
              </div>
            )}

            <button type="submit" disabled={isSubmitting} className="btn-primary w-full">
              {isSubmitting ? 'Signing in…' : 'Sign in'}
            </button>
          </form>
        </div>

        <p className="mt-5 text-center text-xs text-slate-400 dark:text-slate-500">
          Dev: <code>admin@libraryapp.com</code> / <code>changeme-superadmin</code>
        </p>
      </div>
    </div>
  );
}
