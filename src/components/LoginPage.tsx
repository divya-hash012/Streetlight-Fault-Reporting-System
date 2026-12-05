import { useState, type FormEvent } from 'react';
import { CheckCircle2, Eye, EyeOff, KeyRound, LogIn } from 'lucide-react';
import { api } from '../api';
import type { AppView, AuthUser } from '../types';

interface LoginPageProps {
  initialEmail?: string;
  initialBanner?: string | null;
  onNavigate: (view: AppView) => void;
  onLoginSuccess: (token: string, user: AuthUser) => void;
}

export function LoginPage({
  initialEmail = '',
  initialBanner = null,
  onNavigate,
  onLoginSuccess,
}: LoginPageProps) {
  const [email, setEmail] = useState(initialEmail);
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [banner, setBanner] = useState<string | null>(initialBanner);
  const [submitting, setSubmitting] = useState(false);

  // Forgot password state
  const [forgotOpen, setForgotOpen] = useState(false);
  const [forgotStep, setForgotStep] = useState<'verify' | 'reset'>('verify');
  const [fpEmail, setFpEmail] = useState(initialEmail);
  const [fpMobile, setFpMobile] = useState('');
  const [fpCode, setFpCode] = useState('');
  const [issuedCodeHint, setIssuedCodeHint] = useState<string | null>(null);
  const [fpNewPass, setFpNewPass] = useState('');
  const [fpConfirmPass, setFpConfirmPass] = useState('');
  const [fpMessage, setFpMessage] = useState<string | null>(null);
  const [fpError, setFpError] = useState<string | null>(null);
  const [fpLoading, setFpLoading] = useState(false);

  async function handleLogin(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setBanner(null);

    if (!email.trim() || !password) {
      setError('Please enter your registered email address and password.');
      return;
    }

    try {
      setSubmitting(true);
      const res = await api.loginUser({
        email: email.trim().toLowerCase(),
        password,
      });
      onLoginSuccess(res.token, res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign in failed.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleVerifyIdentity(e: FormEvent) {
    e.preventDefault();
    setFpError(null);
    setFpMessage(null);
    try {
      setFpLoading(true);
      const res = await api.forgotPassword({
        email: fpEmail.trim().toLowerCase(),
        mobile: fpMobile.trim(),
      });
      setIssuedCodeHint(res.resetCode);
      setFpCode(res.resetCode);
      setFpMessage(res.message);
      setForgotStep('reset');
    } catch (err) {
      setFpError(err instanceof Error ? err.message : 'Unable to verify account details.');
    } finally {
      setFpLoading(false);
    }
  }

  async function handleResetPassword(e: FormEvent) {
    e.preventDefault();
    setFpError(null);
    if (fpNewPass.length < 8) {
      setFpError('New password must be at least 8 characters.');
      return;
    }
    if (fpNewPass !== fpConfirmPass) {
      setFpError('Passwords do not match.');
      return;
    }

    try {
      setFpLoading(true);
      const res = await api.resetPassword({
        email: fpEmail.trim().toLowerCase(),
        code: fpCode.trim(),
        newPassword: fpNewPass,
        confirmPassword: fpConfirmPass,
      });
      setForgotOpen(false);
      setForgotStep('verify');
      setIssuedCodeHint(null);
      setFpNewPass('');
      setFpConfirmPass('');
      setEmail(fpEmail.trim().toLowerCase());
      setBanner(res.message);
    } catch (err) {
      setFpError(err instanceof Error ? err.message : 'Password reset failed.');
    } finally {
      setFpLoading(false);
    }
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="grid items-stretch overflow-hidden rounded-2xl border border-slate-200 bg-white lg:grid-cols-12">
        <div className="relative hidden flex-col justify-between bg-navy-900 p-8 text-white lg:col-span-5 lg:flex">
          <img
            src="/src/assets/images/about_civic_monitoring_1796448052111.jpg"
            alt="Illuminated urban crosswalk with overhead LED streetlights"
            referrerPolicy="no-referrer"
            className="absolute inset-0 h-full w-full object-cover opacity-35"
          />
          <div
            className="absolute inset-0 bg-gradient-to-t from-navy-950/95 via-navy-900/80 to-navy-950/60"
            aria-hidden="true"
          />
          <div className="relative">
            <p className="text-xs font-semibold uppercase tracking-widest text-amber-300">
              Citizen Portal
            </p>
            <h2 className="mt-3 text-2xl font-bold leading-snug text-white">
              Sign in to report faults and track municipal repairs
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-slate-300">
              Access your personal dashboard, inspect complaint timelines, and receive
              alerts when administrators update your tickets.
            </p>
          </div>
          <div className="relative space-y-2 border-t border-white/15 pt-5 text-xs text-slate-300">
            <div>
              New citizen?{' '}
              <button
                type="button"
                onClick={() => onNavigate('register')}
                className="font-semibold text-amber-300 underline underline-offset-4 hover:text-amber-200"
              >
                Create an account
              </button>
            </div>
            <div>
              Municipal administrator?{' '}
              <button
                type="button"
                onClick={() => onNavigate('admin-login')}
                className="font-semibold text-white underline underline-offset-4 hover:text-amber-200"
              >
                Open Admin Portal
              </button>
            </div>
          </div>
        </div>

        <div className="p-6 sm:p-10 lg:col-span-7">
          {!forgotOpen ? (
            <>
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-navy-900 text-amber-300">
                  <LogIn className="h-5 w-5" aria-hidden="true" />
                </span>
                <div>
                  <h1 className="text-2xl font-bold text-navy-950">Citizen Login</h1>
                  <p className="text-sm text-slate-600">
                    Sign in with your registered email and password.
                  </p>
                </div>
              </div>

              {banner && (
                <div
                  role="status"
                  className="mt-6 flex items-center gap-2.5 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800"
                >
                  <CheckCircle2
                    className="h-4.5 w-4.5 shrink-0 text-emerald-600"
                    aria-hidden="true"
                  />
                  <span>{banner}</span>
                </div>
              )}

              {error && (
                <div
                  role="alert"
                  className="mt-6 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-800"
                >
                  {error}
                </div>
              )}

              <form onSubmit={handleLogin} className="mt-6 space-y-4" noValidate>
                <div>
                  <label
                    htmlFor="login-email"
                    className="block text-sm font-medium text-slate-800"
                  >
                    Email Address
                  </label>
                  <input
                    id="login-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-navy-700 focus:outline-none focus:ring-2 focus:ring-navy-700/20"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between">
                    <label
                      htmlFor="login-password"
                      className="block text-sm font-medium text-slate-800"
                    >
                      Password
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setForgotOpen(true);
                        setFpEmail(email);
                        setFpError(null);
                        setFpMessage(null);
                      }}
                      className="text-xs font-semibold text-navy-800 hover:text-navy-600 underline underline-offset-4"
                    >
                      Forgot Password?
                    </button>
                  </div>
                  <div className="relative mt-1.5">
                    <input
                      id="login-password"
                      type={showPassword ? 'text' : 'password'}
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter your password"
                      className="block w-full rounded-lg border border-slate-300 bg-white py-2.5 pl-3.5 pr-10 text-sm text-slate-900 placeholder:text-slate-400 focus:border-navy-700 focus:outline-none focus:ring-2 focus:ring-navy-700/20"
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

                <div className="pt-2">
                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full rounded-lg bg-navy-900 px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-navy-800 disabled:opacity-60"
                  >
                    {submitting ? 'Signing In…' : 'Login'}
                  </button>
                </div>
              </form>

              <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-5 text-sm text-slate-600">
                <span>
                  No account yet?{' '}
                  <button
                    type="button"
                    onClick={() => onNavigate('register')}
                    className="font-semibold text-navy-800 underline underline-offset-4"
                  >
                    Register now
                  </button>
                </span>
                <button
                  type="button"
                  onClick={() => onNavigate('admin-login')}
                  className="font-semibold text-slate-700 hover:text-navy-900 underline underline-offset-4 lg:hidden"
                >
                  Admin Portal
                </button>
              </div>
            </>
          ) : (
            <div>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-amber-400 text-navy-950">
                    <KeyRound className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <div>
                    <h1 className="text-xl font-bold text-navy-950">Reset Password</h1>
                    <p className="text-sm text-slate-600">
                      Verify your registered email and mobile number.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setForgotOpen(false);
                    setForgotStep('verify');
                  }}
                  className="text-xs font-semibold text-slate-600 hover:text-navy-900 underline underline-offset-4"
                >
                  Back to Login
                </button>
              </div>

              {fpError && (
                <div
                  role="alert"
                  className="mt-5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-800"
                >
                  {fpError}
                </div>
              )}

              {fpMessage && (
                <div
                  role="status"
                  className="mt-5 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900"
                >
                  <p className="font-medium">{fpMessage}</p>
                  {issuedCodeHint && (
                    <p className="mt-1 font-mono text-sm font-bold text-navy-950">
                      Verification Code: {issuedCodeHint}
                    </p>
                  )}
                </div>
              )}

              {forgotStep === 'verify' ? (
                <form onSubmit={handleVerifyIdentity} className="mt-6 space-y-4">
                  <div>
                    <label
                      htmlFor="fp-email"
                      className="block text-sm font-medium text-slate-800"
                    >
                      Registered Email Address
                    </label>
                    <input
                      id="fp-email"
                      type="email"
                      required
                      value={fpEmail}
                      onChange={(e) => setFpEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="mt-1.5 block w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="fp-mobile"
                      className="block text-sm font-medium text-slate-800"
                    >
                      Registered Mobile Number
                    </label>
                    <input
                      id="fp-mobile"
                      type="tel"
                      required
                      value={fpMobile}
                      onChange={(e) => setFpMobile(e.target.value)}
                      placeholder="+1 555 234 5678"
                      className="mt-1.5 block w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={fpLoading}
                    className="w-full rounded-lg bg-navy-900 px-5 py-3 text-sm font-semibold text-white hover:bg-navy-800 disabled:opacity-60"
                  >
                    {fpLoading ? 'Verifying…' : 'Verify & Generate Reset Code'}
                  </button>
                </form>
              ) : (
                <form onSubmit={handleResetPassword} className="mt-6 space-y-4">
                  <div>
                    <label
                      htmlFor="fp-code"
                      className="block text-sm font-medium text-slate-800"
                    >
                      6-Digit Verification Code
                    </label>
                    <input
                      id="fp-code"
                      type="text"
                      required
                      value={fpCode}
                      onChange={(e) => setFpCode(e.target.value)}
                      className="mt-1.5 block w-full rounded-lg border border-slate-300 px-3.5 py-2.5 font-mono text-sm"
                    />
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="fp-new-pass"
                        className="block text-sm font-medium text-slate-800"
                      >
                        New Password
                      </label>
                      <input
                        id="fp-new-pass"
                        type="password"
                        required
                        minLength={8}
                        value={fpNewPass}
                        onChange={(e) => setFpNewPass(e.target.value)}
                        className="mt-1.5 block w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="fp-confirm-pass"
                        className="block text-sm font-medium text-slate-800"
                      >
                        Confirm New Password
                      </label>
                      <input
                        id="fp-confirm-pass"
                        type="password"
                        required
                        minLength={8}
                        value={fpConfirmPass}
                        onChange={(e) => setFpConfirmPass(e.target.value)}
                        className="mt-1.5 block w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm"
                      />
                    </div>
                  </div>
                  <button
                    type="submit"
                    disabled={fpLoading}
                    className="w-full rounded-lg bg-navy-900 px-5 py-3 text-sm font-semibold text-white hover:bg-navy-800 disabled:opacity-60"
                  >
                    {fpLoading ? 'Updating Password…' : 'Set New Password'}
                  </button>
                </form>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
