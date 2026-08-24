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

const STRENGTH = [
  { label: '', bar: 'bg-muted' },
  { label: 'Too short', bar: 'bg-destructive' },
  { label: 'Weak', bar: 'bg-destructive' },
  { label: 'Fair', bar: 'bg-warning' },
  { label: 'Good', bar: 'bg-ochre' },
  { label: 'Strong', bar: 'bg-success' },
];

/** Length + case + digit + symbol → 0–5 (0 empty, 1 too-short, 2 weak … 5 strong). */
function scorePassword(pw: string): number {
  if (!pw) return 0;
  if (pw.length < 8) return 1;
  let s = 2;
  if (/[a-z]/.test(pw) && /[A-Z]/.test(pw)) s++;
  if (/\d/.test(pw)) s++;
  if (/[^A-Za-z0-9]/.test(pw)) s++;
  return Math.min(s, 5);
}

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
    watch,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({ resolver: zodResolver(schema) });
  const [serverError, setServerError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [show, setShow] = useState(false);

  const pw = watch('newPassword') ?? '';
  const score = scorePassword(pw);
  const filledBars = [0, 1, 1, 2, 3, 4][score];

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
          <span className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-paper-lg">
            <Icon name="book" size={26} />
          </span>
          <h1 className="font-display text-3xl font-semibold tracking-tight text-foreground">
            Set your password
          </h1>
        </div>

        <div className="glass-panel p-7">
          {!token ? (
            <p className="text-sm text-destructive">
              This link is missing its token. Request a new one from the sign-in page.
            </p>
          ) : done ? (
            <div className="flex flex-col items-center gap-3 py-2 text-center">
              <span className="flex h-11 w-11 items-center justify-center rounded-full bg-success/15 text-success">
                <Icon name="check" size={22} />
              </span>
              <p className="text-sm text-foreground">Password updated. Taking you to sign in…</p>
            </div>
          ) : (
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
              <div>
                <label className="label">New password</label>
                <div className="relative">
                  <input
                    type={show ? 'text' : 'password'}
                    className="glass-input pr-10"
                    autoComplete="new-password"
                    placeholder="••••••••"
                    {...register('newPassword')}
                  />
                  <button
                    type="button"
                    onClick={() => setShow((s) => !s)}
                    aria-label={show ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-muted-foreground transition hover:text-foreground"
                  >
                    <Icon name={show ? 'eyeOff' : 'eye'} size={16} />
                  </button>
                </div>
                {/* Live strength meter */}
                <div className="mt-2 flex items-center gap-2">
                  <div className="flex flex-1 gap-1">
                    {[1, 2, 3, 4].map((i) => (
                      <span
                        key={i}
                        className={`h-1 flex-1 rounded-full transition-colors ${
                          i <= filledBars ? STRENGTH[score].bar : 'bg-muted'
                        }`}
                      />
                    ))}
                  </div>
                  {STRENGTH[score].label && (
                    <span className="w-14 text-right text-[11px] font-medium text-muted-foreground">
                      {STRENGTH[score].label}
                    </span>
                  )}
                </div>
                {errors.newPassword && <p className="field-error">{errors.newPassword.message}</p>}
              </div>
              <div>
                <label className="label">Confirm password</label>
                <input
                  type={show ? 'text' : 'password'}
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
                <div className="rounded-xl border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive backdrop-blur">
                  {serverError}
                </div>
              )}

              <button type="submit" disabled={isSubmitting} className="btn-primary w-full">
                {isSubmitting ? 'Saving…' : 'Set password'}
              </button>
            </form>
          )}
        </div>

        <p className="mt-5 text-center text-sm text-muted-foreground">
          <Link to="/login" className="ink-link font-medium text-primary">
            Back to sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
