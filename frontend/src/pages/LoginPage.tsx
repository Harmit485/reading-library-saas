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
  const [showPassword, setShowPassword] = useState(false);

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
    <div className="flex min-h-screen flex-col md:flex-row">
      {/* Left — editorial manifesto */}
      <div className="paper-grain relative flex flex-1 flex-col justify-between overflow-hidden bg-muted px-8 py-12 sm:px-12 md:py-16">
        <div className="relative flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-[10px] bg-primary text-primary-foreground">
            <Icon name="book" size={18} />
          </span>
          <span className="font-display text-lg font-semibold tracking-tight text-foreground">
            Reading Library
          </span>
        </div>

        <div className="relative max-w-md">
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-ochre">
            No. 07 · A quiet manifesto
          </p>
          <h1 className="font-display mt-5 text-4xl font-semibold leading-[1.08] tracking-tight text-foreground sm:text-5xl">
            Quiet spaces, <em className="font-medium italic text-primary">beautifully</em> managed.
          </h1>
          <p className="mt-6 max-w-sm text-[15px] leading-relaxed text-muted-foreground">
            Members, seats, shifts, plans, and dues — organised with the same care your readers give
            the pages in front of them. No noise. Just the work of running a fine reading room.
          </p>
        </div>

        <blockquote className="relative border-l-2 border-ochre pl-4">
          <p className="font-display text-sm italic text-muted-foreground">
            “A library is a hospital for the mind.”
          </p>
        </blockquote>
      </div>

      {/* Right — sign-in form */}
      <div className="flex flex-1 items-center justify-center px-4 py-12 sm:px-8">
        <div className="w-full max-w-sm animate-scale-in">
          <div className="mb-6">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground">
              Welcome back
            </p>
            <h2 className="font-display mt-1.5 text-3xl font-semibold tracking-tight text-foreground">
              Sign in to your library
            </h2>
            <p className="mt-1.5 text-sm text-muted-foreground">
              Manage your reading hall in one calm place.
            </p>
          </div>

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div>
              <label className="label">Email</label>
              <input className="glass-input" autoComplete="username" placeholder="you@library.in" {...register('email')} />
              {errors.email && <p className="field-error">{errors.email.message}</p>}
            </div>
            <div>
              <label className="label">Password</label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  className="glass-input pr-10"
                  autoComplete="current-password"
                  placeholder="••••••••"
                  {...register('password')}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((s) => !s)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-muted-foreground transition hover:text-foreground"
                >
                  <Icon name={showPassword ? 'eyeOff' : 'eye'} size={16} />
                </button>
              </div>
              {errors.password && <p className="field-error">{errors.password.message}</p>}
              <p className="mt-1.5 text-right">
                <Link to="/forgot-password" className="ink-link text-xs font-medium text-primary">
                  Forgot password?
                </Link>
              </p>
            </div>

            {serverError && (
              <div className="rounded-xl border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive backdrop-blur">
                {serverError}
              </div>
            )}

            <button type="submit" disabled={isSubmitting} className="btn-primary w-full">
              {isSubmitting ? 'Signing in…' : 'Sign in'}
            </button>
          </form>

          <p className="mt-5 text-center text-xs text-muted-foreground">
            Dev: <code>admin@libraryapp.com</code> / <code>changeme-superadmin</code>
          </p>
        </div>
      </div>
    </div>
  );
}
