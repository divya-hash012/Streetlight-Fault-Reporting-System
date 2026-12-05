import { useEffect, useState, type FormEvent } from 'react';
import { Eye, EyeOff, ShieldAlert, ShieldCheck } from 'lucide-react';
import { api } from '../api';
import type { AppView, AuthUser } from '../types';

interface AdminLoginPageProps {
  onNavigate: (view: AppView) => void;
  onAdminLoginSuccess: (token: string, user: AuthUser) => void;
}

export function AdminLoginPage({
  onNavigate,
  onAdminLoginSuccess,
}: AdminLoginPageProps) {
  const [mode, setMode] = useState<'loading' | 'env' | 'claimed' | 'setup_required'>(
    'loading'
  );
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    api
      .getAdminAuthStatus()
      .then((res) => setMode(res.mode))
      .catch(() => setMode('env'));
  }, []);

  async function handleLogin(e: FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      setSubmitting(true);
      const res = await api.loginAdmin({
        email: email.trim().toLowerCase(),
        password,
      });
      onAdminLoginSuccess(res.token, res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Administrator sign in failed.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSetup(e: FormEvent) {
    e.preventDefault();
    setError(null);

    if (fullName.trim().length < 2) {
      setError('Administrator name must be at least 2 characters.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Please enter a valid administrator email address.');
      return;
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    try {
      setSubmitting(true);
      const res = await api.bootstrapAdmin({
        fullName: fullName.trim(),
        email: email.trim().toLowerCase(),
        password,
        confirmPassword,
      });
      onAdminLoginSuccess(res.token, res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to complete setup.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-lg px-4 py-14 sm:px-6">
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <div className="bg-navy-900 px-7 py-6 text-white">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-amber-400 text-navy-950">
              <ShieldCheck className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h1 className="text-xl font-bold text-white">
                {mode === 'setup_required'
                  ? 'First-Run Administrator Setup'
                  : 'Administrator Portal'}
              </h1>
              <p className="text-xs text-slate-300">
                Authorized municipal lighting operations access only
              </p>
            </div>
          </div>
        </div>

        <div className="p-7">
          {mode === 'loading' ? (
            <div className="space-y-3 py-4">
              <div className="h-10 animate-pulse rounded-lg bg-slate-100" />
              <div className="h-10 animate-pulse rounded-lg bg-slate-100" />
            </div>
          ) : mode === 'setup_required' ? (
            <>
              <div className="mb-5 flex items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50 p-3.5 text-xs leading-relaxed text-amber-900">
                <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />
                <span>
                  Server environment administrator credentials are not set yet. Claim the
                  primary administrator account below to secure the admin dashboard, or set{' '}
                  <code className="font-mono font-semibold">ADMIN_EMAIL</code> and{' '}
                  <code className="font-mono font-semibold">ADMIN_PASSWORD</code> in
                  Secrets.
                </span>
              </div>

              {error && (
                <div
                  role="alert"
                  className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-800"
                >
                  {error}
                </div>
              )}

              <form onSubmit={handleSetup} className="space-y-4">
                <div>
                  <label
                    htmlFor="admin-setup-name"
                    className="block text-sm font-medium text-slate-800"
                  >
                    Administrator Full Name
                  </label>
                  <input
                    id="admin-setup-name"
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g. Chief Lighting Engineer"
                    className="mt-1.5 block w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm"
                  />
                </div>
                <div>
                  <label
                    htmlFor="admin-setup-email"
                    className="block text-sm font-medium text-slate-800"
                  >
                    Administrator Email
                  </label>
                  <input
                    id="admin-setup-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="admin@municipality.gov"
                    className="mt-1.5 block w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm"
                  />
                </div>
                <div>
                  <label
                    htmlFor="admin-setup-pass"
                    className="block text-sm font-medium text-slate-800"
                  >
                    Password (min 8 characters)
                  </label>
                  <input
                    id="admin-setup-pass"
                    type="password"
                    required
                    minLength={8}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="mt-1.5 block w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm"
                  />
                </div>
                <div>
                  <label
                    htmlFor="admin-setup-confirm"
                    className="block text-sm font-medium text-slate-800"
                  >
                    Confirm Password
                  </label>
                  <input
                    id="admin-setup-confirm"
                    type="password"
                    required
                    minLength={8}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="mt-1.5 block w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm"
                  />
                </div>
                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full rounded-lg bg-navy-900 px-5 py-3 text-sm font-semibold text-white hover:bg-navy-800 disabled:opacity-60"
                >
                  {submitting ? 'Securing Account…' : 'Create & Sign In as Administrator'}
                </button>
              </form>
            </>
          ) : (
            <>
              {error && (
                <div
                  role="alert"
                  className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-800"
                >
                  {error}
                </div>
              )}

              <form onSubmit={handleLogin} className="space-y-4">
                <div>
                  <label
                    htmlFor="admin-email"
                    className="block text-sm font-medium text-slate-800"
                  >
                    Administrator Email
                  </label>
                  <input
                    id="admin-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="Enter administrator email"
                    className="mt-1.5 block w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-navy-700 focus:outline-none focus:ring-2 focus:ring-navy-700/20"
                  />
                </div>

                <div>
                  <label
                    htmlFor="admin-password"
                    className="block text-sm font-medium text-slate-800"
                  >
                    Password
                  </label>
                  <div className="relative mt-1.5">
                    <input
                      id="admin-password"
                      type={showPassword ? 'text' : 'password'}
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter administrator password"
                      className="block w-full rounded-lg border border-slate-300 py-2.5 pl-3.5 pr-10 text-sm focus:border-navy-700 focus:outline-none focus:ring-2 focus:ring-navy-700/20"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      className="absolute inset-y-0 right-0 flex items-center px-3 text-slate-500 hover:text-slate-800"
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                    >
                      {showPassword ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full rounded-lg bg-navy-900 px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-navy-800 disabled:opacity-60"
                >
                  {submitting ? 'Authenticating…' : 'Sign In to Admin Dashboard'}
                </button>
              </form>
            </>
          )}

          <div className="mt-6 border-t border-slate-200 pt-4 text-center text-xs text-slate-600">
            Looking for citizen complaint submission?{' '}
            <button
              type="button"
              onClick={() => onNavigate('login')}
              className="font-semibold text-navy-800 underline underline-offset-4"
            >
              Citizen Login
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
