import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Link } from 'react-router-dom';
import { api } from '../lib/api';
import Icon from '../components/Icon';

const schema = z.object({
  email: z.string().min(1, 'Email is required').email('Invalid email'),
});
type FormValues = z.infer<typeof schema>;

export default function ForgotPasswordPage() {
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({ resolver: zodResolver(schema) });
  const [sent, setSent] = useState(false);

  const onSubmit = async (values: FormValues) => {
    // Always show the same confirmation, whether or not the email exists — the
    // backend responds identically either way to avoid leaking which emails are registered.
    await api.post('/api/auth/forgot-password', values).catch(() => {});
    setSent(true);
  };

  return (
    <div className="flex min-h-screen items-center justify-center px-4">
      <div className="w-full max-w-sm animate-scale-in">
        <div className="mb-6 flex flex-col items-center text-center">
          <span className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-paper-lg">
            <Icon name="book" size={26} />
          </span>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-ochre">
            Reading Room
          </p>
          <h1 className="font-display mt-1.5 text-3xl font-semibold tracking-tight text-foreground">
            Reset your password
          </h1>
        </div>

        <div className="glass-panel p-7">
          {sent ? (
            <div className="flex flex-col items-center gap-3 py-2 text-center">
              <span className="flex h-14 w-14 items-center justify-center rounded-full bg-success/15 text-success">
                <Icon name="check" size={26} />
              </span>
              <h2 className="font-display text-xl font-semibold tracking-tight text-foreground">
                Check your inbox
              </h2>
              <p className="text-sm leading-relaxed text-muted-foreground">
                If an account exists for that email, a reset link is on its way. It expires in 30
                minutes.
              </p>
              <button
                type="button"
                onClick={() => {
                  reset();
                  setSent(false);
                }}
                className="ink-link mt-1 text-sm font-medium text-muted-foreground"
              >
                Use a different email
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
              <p className="text-sm leading-relaxed text-muted-foreground">
                Enter the email tied to your library and we'll send a secure link to set a new
                password.
              </p>
              <div>
                <label className="label">Email</label>
                <input
                  className="glass-input"
                  autoComplete="username"
                  placeholder="you@library.in"
                  {...register('email')}
                />
                {errors.email && <p className="field-error">{errors.email.message}</p>}
              </div>

              <button type="submit" disabled={isSubmitting} className="btn-primary w-full">
                {isSubmitting ? 'Sending…' : 'Send reset link'}
              </button>
            </form>
          )}
        </div>

        <p className="mt-5 text-center text-sm text-muted-foreground">
          <Link to="/login" className="ink-link font-medium text-primary">
            ← Back to sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
