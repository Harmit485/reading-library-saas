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
          <span className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-b from-indigo-500 to-indigo-600 text-white shadow-xl shadow-indigo-500/30">
            <Icon name="book" size={26} />
          </span>
          <h1 className="font-display text-3xl font-semibold tracking-tight text-slate-800 dark:text-slate-100">
            Forgot password
          </h1>
          <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400">
            We'll email you a link to set a new one.
          </p>
        </div>

        <div className="glass-panel p-7">
          {sent ? (
            <div className="space-y-4 text-center">
              <p className="text-sm text-slate-600 dark:text-slate-300">
                If an account exists for that email, a reset link is on its way. Check your inbox.
              </p>
              <Link to="/login" className="btn-primary inline-block w-full">
                Back to sign in
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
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

        <p className="mt-5 text-center text-sm text-slate-500 dark:text-slate-400">
          <Link to="/login" className="font-medium text-indigo-600 dark:text-indigo-400">
            Back to sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
