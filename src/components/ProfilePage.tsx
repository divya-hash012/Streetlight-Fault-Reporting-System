import { useState, type FormEvent } from 'react';
import { CheckCircle2, User } from 'lucide-react';
import { api } from '../api';
import type { AuthUser } from '../types';

interface ProfilePageProps {
  user: AuthUser;
  token: string;
  onProfileUpdated: (token: string, user: AuthUser) => void;
}

export function ProfilePage({ user, token, onProfileUpdated }: ProfilePageProps) {
  const [fullName, setFullName] = useState(user.fullName);
  const [mobile, setMobile] = useState(user.mobile ?? '');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    try {
      setSaving(true);
      const res = await api.updateProfile(token, {
        fullName: fullName.trim(),
        mobile: mobile.trim(),
        ...(newPassword ? { currentPassword, newPassword } : {}),
      });
      onProfileUpdated(res.token, res.user);
      setCurrentPassword('');
      setNewPassword('');
      setSuccess('Profile details updated successfully.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update profile.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-10 sm:px-6">
      <div className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8">
        <div className="flex items-center gap-3 border-b border-slate-100 pb-5">
          <span className="flex h-11 w-11 items-center justify-center rounded-lg bg-navy-900 text-amber-300">
            <User className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <h1 className="text-xl font-bold text-navy-950">Citizen Profile</h1>
            <p className="text-xs text-slate-500">
              Registered account details for {user.email}
            </p>
          </div>
        </div>

        {error && (
          <div
            role="alert"
            className="mt-5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-800"
          >
            {error}
          </div>
        )}
        {success && (
          <div
            role="status"
            className="mt-5 flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800"
          >
            <CheckCircle2 className="h-4 w-4 text-emerald-600" aria-hidden="true" />
            <span>{success}</span>
          </div>
        )}

        <form onSubmit={handleSave} className="mt-6 space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-800">
              Email Address
            </label>
            <input
              type="email"
              disabled
              value={user.email}
              className="mt-1.5 block w-full rounded-lg border border-slate-200 bg-slate-100 px-3.5 py-2.5 text-sm text-slate-500"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="prof-name"
                className="block text-sm font-medium text-slate-800"
              >
                Full Name
              </label>
              <input
                id="prof-name"
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="mt-1.5 block w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm"
              />
            </div>

            <div>
              <label
                htmlFor="prof-mobile"
                className="block text-sm font-medium text-slate-800"
              >
                Mobile Number
              </label>
              <input
                id="prof-mobile"
                type="tel"
                required
                value={mobile}
                onChange={(e) => setMobile(e.target.value)}
                className="mt-1.5 block w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm"
              />
            </div>
          </div>

          <div className="border-t border-slate-200 pt-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Optional Password Change
            </p>
            <div className="mt-3 grid gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="prof-cur-pass"
                  className="block text-xs font-medium text-slate-700"
                >
                  Current Password
                </label>
                <input
                  id="prof-cur-pass"
                  type="password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  className="mt-1 block w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm"
                />
              </div>
              <div>
                <label
                  htmlFor="prof-new-pass"
                  className="block text-xs font-medium text-slate-700"
                >
                  New Password (min 8 chars)
                </label>
                <input
                  id="prof-new-pass"
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="mt-1 block w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm"
                />
              </div>
            </div>
          </div>

          <div className="pt-2">
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-navy-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-navy-800 disabled:opacity-60"
            >
              {saving ? 'Saving…' : 'Save Profile Changes'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
