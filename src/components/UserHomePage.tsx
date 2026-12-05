import { useEffect, useState } from 'react';
import {
  ArrowRight,
  Bell,
  Check,
  ClipboardList,
  Info,
  PlusCircle,
  Search,
  User,
} from 'lucide-react';
import { api } from '../api';
import type { AppView, AuthUser, Complaint, NotificationItem } from '../types';
import { ComplaintDetailModal } from './ComplaintDetailModal';
import { StatusIndicator } from './StatusIndicator';

interface UserHomePageProps {
  user: AuthUser;
  token: string;
  onNavigate: (view: AppView) => void;
}

export function UserHomePage({ user, token, onNavigate }: UserHomePageProps) {
  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedComplaint, setSelectedComplaint] = useState<Complaint | null>(null);

  async function loadDashboard() {
    try {
      setLoading(true);
      const [compRes, notifRes] = await Promise.all([
        api.getMyComplaints(token),
        api.getNotifications(token),
      ]);
      setComplaints(compRes.complaints);
      setNotifications(notifRes.notifications);
    } catch {
      // handled cleanly by empty state
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadDashboard();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  async function handleMarkRead(id: number) {
    await api.markNotificationRead(token, id).catch(() => {});
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, isRead: true } : n))
    );
  }

  async function handleMarkAllRead() {
    await api.markAllNotificationsRead(token).catch(() => {});
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
  }

  const pendingCount = complaints.filter((c) => c.status === 'Pending').length;
  const inProgressCount = complaints.filter((c) => c.status === 'In Progress').length;
  const resolvedCount = complaints.filter((c) => c.status === 'Resolved').length;
  const unreadCount = notifications.filter((n) => !n.isRead).length;

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Welcome Banner */}
      <section className="flex flex-col justify-between gap-6 rounded-2xl bg-navy-900 p-7 text-white sm:flex-row sm:items-center sm:p-8">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-amber-300">
            Citizen Dashboard
          </p>
          <h1 className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">
            Welcome back, {user.fullName}
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-slate-300">
            Report malfunctioning streetlights in your area, track municipal repair
            progress, and review updates on your active complaints.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('report')}
          className="inline-flex items-center gap-2 rounded-lg bg-amber-400 px-5 py-3 text-sm font-bold text-navy-950 transition-colors hover:bg-amber-300 whitespace-nowrap shrink-0"
        >
          <PlusCircle className="h-4.5 w-4.5" aria-hidden="true" />
          Register New Complaint
        </button>
      </section>

      {/* Personal Complaint KPI Strip */}
      <section className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Total Submitted</p>
          <p className="mt-2 font-mono text-3xl font-bold text-navy-900 tabular-nums">
            {loading ? '—' : complaints.length}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Pending</p>
          <p className="mt-2 font-mono text-3xl font-bold text-red-600 tabular-nums">
            {loading ? '—' : pendingCount}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">In Progress</p>
          <p className="mt-2 font-mono text-3xl font-bold text-amber-600 tabular-nums">
            {loading ? '—' : inProgressCount}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Resolved</p>
          <p className="mt-2 font-mono text-3xl font-bold text-emerald-600 tabular-nums">
            {loading ? '—' : resolvedCount}
          </p>
        </div>
      </section>

      {/* Quick Action Cards */}
      <section className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <button
          type="button"
          onClick={() => onNavigate('report')}
          className="group flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 text-left transition-colors hover:border-navy-700"
        >
          <div>
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-navy-900 text-amber-300">
              <PlusCircle className="h-5 w-5" aria-hidden="true" />
            </span>
            <h2 className="mt-4 text-base font-bold text-navy-950">
              Register Complaint
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-slate-600">
              Submit pole details, GPS location, and fault photographs.
            </p>
          </div>
          <span className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-navy-800 group-hover:translate-x-0.5 transition-transform">
            Open Form <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </span>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('track')}
          className="group flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 text-left transition-colors hover:border-navy-700"
        >
          <div>
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-navy-900 text-amber-300">
              <Search className="h-5 w-5" aria-hidden="true" />
            </span>
            <h2 className="mt-4 text-base font-bold text-navy-950">Track Complaint</h2>
            <p className="mt-1 text-xs leading-relaxed text-slate-600">
              Search by Complaint ID, Pole Number, or Streetlight Name.
            </p>
          </div>
          <span className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-navy-800 group-hover:translate-x-0.5 transition-transform">
            Track Status <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </span>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('my-complaints')}
          className="group flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 text-left transition-colors hover:border-navy-700"
        >
          <div>
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-navy-900 text-amber-300">
              <ClipboardList className="h-5 w-5" aria-hidden="true" />
            </span>
            <h2 className="mt-4 text-base font-bold text-navy-950">My Complaints</h2>
            <p className="mt-1 text-xs leading-relaxed text-slate-600">
              Review all past and active tickets and submit repair feedback.
            </p>
          </div>
          <span className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-navy-800 group-hover:translate-x-0.5 transition-transform">
            View History <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </span>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('profile')}
          className="group flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 text-left transition-colors hover:border-navy-700"
        >
          <div>
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-navy-900 text-amber-300">
              <User className="h-5 w-5" aria-hidden="true" />
            </span>
            <h2 className="mt-4 text-base font-bold text-navy-950">Profile &amp; About</h2>
            <p className="mt-1 text-xs leading-relaxed text-slate-600">
              Manage your contact details or review system documentation.
            </p>
          </div>
          <span className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-navy-800 group-hover:translate-x-0.5 transition-transform">
            Manage Profile <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </span>
        </button>
      </section>

      {/* Notifications + Reporting Guide */}
      <section className="mt-8 grid gap-6 lg:grid-cols-12">
        {/* Notifications Feed */}
        <div className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-7">
          <div className="flex items-center justify-between border-b border-slate-100 pb-4">
            <div className="flex items-center gap-2.5">
              <Bell className="h-4.5 w-4.5 text-navy-800" aria-hidden="true" />
              <h2 className="text-base font-bold text-navy-950">
                Status Notifications
              </h2>
              {unreadCount > 0 && (
                <span className="font-mono text-xs font-semibold text-amber-700">
                  ({unreadCount} unread)
                </span>
              )}
            </div>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={handleMarkAllRead}
                className="text-xs font-semibold text-navy-700 hover:text-navy-950 underline underline-offset-2"
              >
                Mark all read
              </button>
            )}
          </div>

          {notifications.length === 0 ? (
            <div className="py-10 text-center text-sm text-slate-500">
              You have no status updates yet. Notifications appear here whenever an
              administrator updates one of your complaints.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {notifications.slice(0, 6).map((n) => (
                <div
                  key={n.id}
                  className={`flex items-start justify-between gap-4 py-3.5 ${
                    n.isRead ? 'opacity-75' : ''
                  }`}
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold text-navy-800">
                        {n.complaintCode}
                      </span>
                      <span className="text-xs font-semibold text-slate-900">
                        {n.title}
                      </span>
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-slate-600">
                      {n.message}
                    </p>
                    <p className="mt-1 font-mono text-[11px] text-slate-400 tabular-nums">
                      {new Date(n.createdAt).toLocaleString()}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {!n.isRead && (
                      <button
                        type="button"
                        onClick={() => handleMarkRead(n.id)}
                        className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                      >
                        <Check className="h-3 w-3" aria-hidden="true" />
                        Read
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        const match = complaints.find((c) => c.id === n.complaintId);
                        if (match) setSelectedComplaint(match);
                      }}
                      className="rounded-md bg-navy-900 px-2.5 py-1 text-xs font-semibold text-white hover:bg-navy-800"
                    >
                      Inspect
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Recent Complaints Preview */}
          {complaints.length > 0 && (
            <div className="mt-6 border-t border-slate-200 pt-5">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-navy-950">
                  Recent Submissions
                </h3>
                <button
                  type="button"
                  onClick={() => onNavigate('my-complaints')}
                  className="text-xs font-semibold text-navy-800 underline underline-offset-2"
                >
                  View all
                </button>
              </div>
              <div className="mt-3 divide-y divide-slate-100">
                {complaints.slice(0, 3).map((c) => (
                  <div
                    key={c.id}
                    className="flex items-center justify-between gap-3 py-3"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 text-xs">
                        <span className="font-mono font-bold text-navy-800">
                          {c.complaintCode}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="truncate font-medium text-slate-700">
                          Pole {c.poleNumber}
                        </span>
                      </div>
                      <p className="mt-0.5 truncate text-xs text-slate-500">
                        {c.category} · {c.location}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <StatusIndicator status={c.status} />
                      <button
                        type="button"
                        onClick={() => setSelectedComplaint(c)}
                        className="rounded-md border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        Details
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* How to Report Guide */}
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white lg:col-span-5">
          <img
            src="/src/assets/images/citizen_reporting_guide_1796448053123.jpg"
            alt="Close-up of smart LED streetlight luminaire glowing against dark evening sky"
            referrerPolicy="no-referrer"
            className="h-48 w-full object-cover"
          />
          <div className="p-6">
            <h2 className="text-base font-bold text-navy-950">
              How to Report a Streetlight Problem
            </h2>
            <ol className="mt-4 space-y-3 text-sm text-slate-600">
              <li className="flex gap-3">
                <span className="font-mono text-xs font-bold text-navy-800">01.</span>
                <span>
                  Locate the alphanumeric identification tag painted or stamped on the
                  streetlight pole.
                </span>
              </li>
              <li className="flex gap-3">
                <span className="font-mono text-xs font-bold text-navy-800">02.</span>
                <span>
                  Click <strong>Detect My Current Location</strong> to capture exact GPS
                  coordinates or type the nearest street landmark.
                </span>
              </li>
              <li className="flex gap-3">
                <span className="font-mono text-xs font-bold text-navy-800">03.</span>
                <span>
                  Select the fault category, add a short description, and attach a clear
                  photograph of the pole or fixture.
                </span>
              </li>
              <li className="flex gap-3">
                <span className="font-mono text-xs font-bold text-navy-800">04.</span>
                <span>
                  Submit to receive your unique Complaint ID and track repair updates
                  anytime.
                </span>
              </li>
            </ol>
            <button
              type="button"
              onClick={() => onNavigate('about')}
              className="mt-5 inline-flex items-center gap-1.5 text-xs font-semibold text-navy-800 underline underline-offset-4 hover:text-navy-950"
            >
              <Info className="h-3.5 w-3.5" aria-hidden="true" />
              Read full system guide on About page
            </button>
          </div>
        </div>
      </section>

      {selectedComplaint && (
        <ComplaintDetailModal
          complaint={selectedComplaint}
          token={token}
          canSubmitFeedback={true}
          onClose={() => setSelectedComplaint(null)}
          onFeedbackSaved={(updated) => {
            setSelectedComplaint(updated);
            setComplaints((prev) =>
              prev.map((item) => (item.id === updated.id ? updated : item))
            );
          }}
        />
      )}
    </div>
  );
}
