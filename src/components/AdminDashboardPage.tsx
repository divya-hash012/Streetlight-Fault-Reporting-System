import { useEffect, useState, type FormEvent } from 'react';
import {
  ArcElement,
  BarElement,
  CategoryScale,
  Chart as ChartJS,
  Legend,
  LinearScale,
  LineElement,
  PointElement,
  Tooltip,
} from 'chart.js';
import { Bar, Doughnut, Line } from 'react-chartjs-2';
import {
  ExternalLink,
  MapPin,
  RefreshCw,
  Search,
  SlidersHorizontal,
  Star,
  X,
} from 'lucide-react';
import { api } from '../api';
import {
  COMPLAINT_CATEGORIES,
  type AdminAnalytics,
  type AuthUser,
  type Complaint,
  type ComplaintPriority,
  type ComplaintStatus,
} from '../types';
import { AuthenticatedImage } from './AuthenticatedImage';
import { PriorityIndicator, ProgressStepper, StatusIndicator } from './StatusIndicator';

ChartJS.register(
  ArcElement,
  BarElement,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Tooltip,
  Legend
);

interface AdminDashboardPageProps {
  admin: AuthUser;
  token: string;
}

export function AdminDashboardPage({ admin, token }: AdminDashboardPageProps) {
  const [analytics, setAnalytics] = useState<AdminAnalytics | null>(null);
  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [loading, setLoading] = useState(true);

  const [statusFilter, setStatusFilter] = useState('All');
  const [priorityFilter, setPriorityFilter] = useState('All');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [search, setSearch] = useState('');

  // Active inspection & update modal
  const [activeComplaint, setActiveComplaint] = useState<Complaint | null>(null);
  const [editStatus, setEditStatus] = useState<ComplaintStatus>('Pending');
  const [editPriority, setEditPriority] = useState<ComplaintPriority>('Medium');
  const [editResponse, setEditResponse] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saveSuccess, setSaveSuccess] = useState<string | null>(null);

  async function fetchAll() {
    setLoading(true);
    try {
      const [analyticsRes, complaintsRes] = await Promise.all([
        api.getAdminAnalytics(token),
        api.getAdminComplaints(token, {
          status: statusFilter,
          priority: priorityFilter,
          category: categoryFilter,
          q: search,
        }),
      ]);
      setAnalytics(analyticsRes);
      setComplaints(complaintsRes.complaints);
    } catch {
      // handled gracefully
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchAll();
    }, 200);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, statusFilter, priorityFilter, categoryFilter, search]);

  function openComplaintModal(c: Complaint) {
    setActiveComplaint(c);
    setEditStatus(c.status);
    setEditPriority(c.priority);
    setEditResponse(c.adminResponse ?? '');
    setSaveError(null);
    setSaveSuccess(null);
  }

  async function handleUpdateComplaint(e: FormEvent) {
    e.preventDefault();
    if (!activeComplaint) return;
    setSaveError(null);
    setSaveSuccess(null);

    try {
      setSaving(true);
      const res = await api.updateAdminComplaint(token, activeComplaint.id, {
        status: editStatus,
        priority: editPriority,
        adminResponse: editResponse.trim(),
      });
      setActiveComplaint(res.complaint);
      setSaveSuccess('Complaint status updated and citizen notification sent.');
      await fetchAll();
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Unable to update complaint.');
    } finally {
      setSaving(false);
    }
  }

  const summary = analytics?.summary ?? {
    total: 0,
    pending: 0,
    inProgress: 0,
    resolved: 0,
    highPriority: 0,
    avgRating: null,
  };

  // Chart 1: Status Breakdown (Pending vs In Progress vs Resolved)
  const statusChartData = {
    labels: ['Pending', 'In Progress', 'Resolved'],
    datasets: [
      {
        data: [summary.pending, summary.inProgress, summary.resolved],
        backgroundColor: ['#DC2626', '#D97706', '#16A34A'],
        borderWidth: 0,
      },
    ],
  };

  // Chart 2: Complaints by Category
  const categoryLabels = COMPLAINT_CATEGORIES.map((c) => c);
  const categoryCounts = categoryLabels.map(
    (label) =>
      analytics?.byCategory.find((item) => item.category === label)?.count ?? 0
  );
  const categoryChartData = {
    labels: categoryLabels,
    datasets: [
      {
        label: 'Complaints',
        data: categoryCounts,
        backgroundColor: '#0B1D3A',
        borderRadius: 6,
      },
    ],
  };

  // Chart 3: Monthly Complaint Statistics
  const monthLabels =
    analytics && analytics.byMonth.length > 0
      ? analytics.byMonth.map((m) => m.month)
      : [new Date().toISOString().slice(0, 7)];
  const monthlyChartData = {
    labels: monthLabels,
    datasets: [
      {
        label: 'Total',
        data:
          analytics && analytics.byMonth.length > 0
            ? analytics.byMonth.map((m) => m.total)
            : [0],
        borderColor: '#0B1D3A',
        backgroundColor: 'rgba(11, 29, 58, 0.12)',
        tension: 0.3,
      },
      {
        label: 'Resolved',
        data:
          analytics && analytics.byMonth.length > 0
            ? analytics.byMonth.map((m) => m.resolved)
            : [0],
        borderColor: '#16A34A',
        backgroundColor: 'rgba(22, 163, 74, 0.12)',
        tension: 0.3,
      },
      {
        label: 'Pending',
        data:
          analytics && analytics.byMonth.length > 0
            ? analytics.byMonth.map((m) => m.pending)
            : [0],
        borderColor: '#DC2626',
        backgroundColor: 'rgba(220, 38, 38, 0.12)',
        tension: 0.3,
      },
    ],
  };

  // Chart 4: Resolved vs Pending & Priority Breakdown
  const priorityMap = new Map(
    (analytics?.byPriority ?? []).map((p) => [p.priority, p.count])
  );
  const comparisonChartData = {
    labels: ['Resolved', 'Pending', 'High Priority', 'Medium Priority', 'Low Priority'],
    datasets: [
      {
        label: 'Complaint Count',
        data: [
          summary.resolved,
          summary.pending,
          priorityMap.get('High') ?? 0,
          priorityMap.get('Medium') ?? 0,
          priorityMap.get('Low') ?? 0,
        ],
        backgroundColor: ['#16A34A', '#DC2626', '#991B1B', '#D97706', '#64748B'],
        borderRadius: 6,
      },
    ],
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-navy-700">
            Municipal Monitoring Console
          </p>
          <h1 className="mt-1 text-2xl font-bold text-navy-950 sm:text-3xl">
            Administrator Dashboard
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Signed in as <span className="font-semibold text-navy-900">{admin.fullName}</span> ({admin.email})
          </p>
        </div>

        <button
          type="button"
          onClick={fetchAll}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-navy-900 hover:bg-slate-50 whitespace-nowrap shrink-0"
        >
          <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
          Refresh Data
        </button>
      </div>

      {/* 4 Required Statistics Cards */}
      <section className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Total Complaints</p>
          <p className="mt-2 font-mono text-3xl font-bold text-navy-900 tabular-nums">
            {summary.total}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {summary.avgRating !== null
              ? `Avg rating ${summary.avgRating}/5`
              : 'All logged reports'}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Pending Complaints</p>
          <p className="mt-2 font-mono text-3xl font-bold text-red-600 tabular-nums">
            {summary.pending}
          </p>
          <p className="mt-1 text-xs text-slate-500">Awaiting initial triage</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">In Progress Complaints</p>
          <p className="mt-2 font-mono text-3xl font-bold text-amber-600 tabular-nums">
            {summary.inProgress}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {summary.highPriority} open high-priority
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Resolved Complaints</p>
          <p className="mt-2 font-mono text-3xl font-bold text-emerald-600 tabular-nums">
            {summary.resolved}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {summary.total > 0
              ? `${Math.round((summary.resolved / summary.total) * 100)}% resolution rate`
              : 'Verified complete'}
          </p>
        </div>
      </section>

      {/* Chart.js Analytics Grid */}
      <section className="mt-8 grid gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-6">
          <h2 className="text-sm font-bold text-navy-950">
            Total Complaints &amp; Status Distribution
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Live share across Pending, In Progress, and Resolved states
          </p>
          <div className="mt-4 flex h-64 items-center justify-center">
            {summary.total === 0 ? (
              <p className="text-xs text-slate-400">
                Chart updates automatically as complaints are registered.
              </p>
            ) : (
              <Doughnut
                data={statusChartData}
                options={{
                  responsive: true,
                  maintainAspectRatio: false,
                  plugins: { legend: { position: 'bottom' } },
                }}
              />
            )}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-6">
          <h2 className="text-sm font-bold text-navy-950">Complaint Categories</h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Volume of reports across the 5 streetlight fault types
          </p>
          <div className="mt-4 h-64">
            <Bar
              data={categoryChartData}
              options={{
                indexAxis: 'y',
                responsive: true,
                maintainAspectRatio: false,
                plugins: { legend: { display: false } },
                scales: {
                  x: { beginAtZero: true, ticks: { precision: 0 } },
                },
              }}
            />
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-6">
          <h2 className="text-sm font-bold text-navy-950">
            Monthly Complaint Statistics
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Total logged vs. resolved and pending trends by month
          </p>
          <div className="mt-4 h-64">
            <Line
              data={monthlyChartData}
              options={{
                responsive: true,
                maintainAspectRatio: false,
                plugins: { legend: { position: 'bottom' } },
                scales: {
                  y: { beginAtZero: true, ticks: { precision: 0 } },
                },
              }}
            />
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-6">
          <h2 className="text-sm font-bold text-navy-950">
            Resolved vs. Pending &amp; Priority Breakdown
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Operational comparison across resolution state and urgency levels
          </p>
          <div className="mt-4 h-64">
            <Bar
              data={comparisonChartData}
              options={{
                responsive: true,
                maintainAspectRatio: false,
                plugins: { legend: { display: false } },
                scales: {
                  y: { beginAtZero: true, ticks: { precision: 0 } },
                },
              }}
            />
          </div>
        </div>
      </section>

      {/* Complaint Management Table */}
      <section className="mt-8 rounded-2xl border border-slate-200 bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4">
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="h-4.5 w-4.5 text-navy-800" aria-hidden="true" />
            <h2 className="text-lg font-bold text-navy-950">
              Admin Complaint Management
            </h2>
          </div>
          <span className="font-mono text-xs text-slate-500 tabular-nums">
            Showing {complaints.length} record{complaints.length === 1 ? '' : 's'}
          </span>
        </div>

        {/* Filter Controls */}
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="relative">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search ID, citizen, pole, location..."
              className="block w-full rounded-lg border border-slate-300 py-2 pr-3 pl-9 text-sm focus:border-navy-700 focus:outline-none"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter by status"
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            <option value="All">All Statuses</option>
            <option value="Pending">Pending</option>
            <option value="In Progress">In Progress</option>
            <option value="Resolved">Resolved</option>
          </select>

          <select
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value)}
            aria-label="Filter by priority"
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            <option value="All">All Priorities</option>
            <option value="High">High Priority</option>
            <option value="Medium">Medium Priority</option>
            <option value="Low">Low Priority</option>
          </select>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            aria-label="Filter by category"
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            <option value="All">All Categories</option>
            {COMPLAINT_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>

        {/* Data Table */}
        <div className="mt-5 overflow-x-auto">
          {loading ? (
            <div className="space-y-3 py-6">
              <div className="h-10 animate-pulse rounded bg-slate-100" />
              <div className="h-10 animate-pulse rounded bg-slate-100" />
              <div className="h-10 animate-pulse rounded bg-slate-100" />
            </div>
          ) : complaints.length === 0 ? (
            <div className="py-12 text-center">
              <p className="text-base font-semibold text-navy-950">
                No complaints to display
              </p>
              <p className="mt-1 text-sm text-slate-500">
                Registered citizen fault reports will appear here for inspection,
                prioritization, and status updates.
              </p>
            </div>
          ) : (
            <table className="min-w-full divide-y divide-slate-200 text-left text-xs sm:text-sm">
              <thead className="bg-slate-50 text-xs font-semibold text-slate-600">
                <tr>
                  <th className="px-3 py-3">Complaint ID</th>
                  <th className="px-3 py-3">Citizen</th>
                  <th className="px-3 py-3">Pole</th>
                  <th className="px-3 py-3">Category</th>
                  <th className="px-3 py-3">Location</th>
                  <th className="px-3 py-3">Date</th>
                  <th className="px-3 py-3">Priority</th>
                  <th className="px-3 py-3">Status</th>
                  <th className="px-3 py-3 text-right">Manage</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {complaints.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50">
                    <td className="px-3 py-3 font-mono text-xs font-bold text-navy-900 whitespace-nowrap">
                      {c.complaintCode}
                    </td>
                    <td className="px-3 py-3">
                      <p className="font-semibold text-slate-900">{c.userName}</p>
                      <p className="text-xs text-slate-500">
                        {c.userEmail} · {c.userMobile}
                      </p>
                    </td>
                    <td className="px-3 py-3 font-mono text-xs text-slate-800 whitespace-nowrap">
                      {c.poleNumber}
                    </td>
                    <td className="px-3 py-3 text-slate-800">{c.category}</td>
                    <td className="max-w-[200px] truncate px-3 py-3 text-slate-700">
                      {c.location}
                    </td>
                    <td className="px-3 py-3 font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">
                      {new Date(c.createdAt).toLocaleDateString()}
                    </td>
                    <td className="px-3 py-3">
                      <PriorityIndicator priority={c.priority} />
                    </td>
                    <td className="px-3 py-3">
                      <StatusIndicator status={c.status} />
                    </td>
                    <td className="px-3 py-3 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => openComplaintModal(c)}
                          className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-100 whitespace-nowrap shrink-0"
                        >
                          View Details
                        </button>
                        <button
                          type="button"
                          onClick={() => openComplaintModal(c)}
                          className="rounded-md bg-navy-900 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-navy-800 whitespace-nowrap shrink-0"
                        >
                          Update Status
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </section>

      {/* Admin Inspection & Update Modal */}
      {activeComplaint && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/70 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="admin-modal-title"
        >
          <div className="max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-2xl">
            <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-200 bg-white px-6 py-4">
              <div>
                <p className="font-mono text-xs font-bold text-navy-700">
                  {activeComplaint.complaintCode}
                </p>
                <h2 id="admin-modal-title" className="text-lg font-bold text-navy-950">
                  Pole {activeComplaint.poleNumber} · {activeComplaint.category}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setActiveComplaint(null)}
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100"
                aria-label="Close modal"
              >
                <X className="h-4.5 w-4.5" />
              </button>
            </div>

            <div className="grid gap-6 p-6 lg:grid-cols-12">
              {/* Left Column: Citizen Details, Photo, Timeline */}
              <div className="space-y-5 lg:col-span-7">
                <ProgressStepper status={activeComplaint.status} />

                <div className="grid gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:grid-cols-2 text-xs">
                  <div>
                    <p className="font-medium text-slate-500">Citizen Name</p>
                    <p className="mt-0.5 text-sm font-semibold text-slate-900">
                      {activeComplaint.userName}
                    </p>
                  </div>
                  <div>
                    <p className="font-medium text-slate-500">Contact</p>
                    <p className="mt-0.5 text-slate-800">{activeComplaint.userEmail}</p>
                    <p className="font-mono text-slate-700">{activeComplaint.userMobile}</p>
                  </div>
                  <div className="sm:col-span-2">
                    <p className="font-medium text-slate-500">Reported Location</p>
                    <p className="mt-0.5 text-sm font-medium text-slate-900">
                      {activeComplaint.location}
                    </p>
                    {activeComplaint.latitude !== null &&
                      activeComplaint.longitude !== null && (
                        <div className="mt-1 flex items-center gap-2">
                          <span className="font-mono text-xs text-navy-800 tabular-nums">
                            {activeComplaint.latitude.toFixed(6)},{' '}
                            {activeComplaint.longitude.toFixed(6)}
                          </span>
                          <a
                            href={`https://www.openstreetmap.org/?mlat=${activeComplaint.latitude}&mlon=${activeComplaint.longitude}#map=18/${activeComplaint.latitude}/${activeComplaint.longitude}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 font-semibold text-navy-700 underline underline-offset-2"
                          >
                            <MapPin className="h-3 w-3" aria-hidden="true" />
                            Open Map
                            <ExternalLink className="h-3 w-3" aria-hidden="true" />
                          </a>
                        </div>
                      )}
                  </div>
                </div>

                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Problem Description
                  </h3>
                  <p className="mt-1.5 whitespace-pre-wrap text-sm leading-relaxed text-slate-800">
                    {activeComplaint.description}
                  </p>
                </div>

                {activeComplaint.imagePath && (
                  <div>
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                      Uploaded Streetlight Image
                    </h3>
                    <div className="mt-2 overflow-hidden rounded-xl border border-slate-200 bg-slate-900">
                      <AuthenticatedImage
                        filename={activeComplaint.imagePath}
                        token={token}
                        alt={`Uploaded fault photo for ${activeComplaint.complaintCode}`}
                        className="max-h-64 w-full object-contain"
                      />
                    </div>
                  </div>
                )}

                {activeComplaint.feedback && (
                  <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4">
                    <p className="text-xs font-bold text-emerald-900">Citizen Feedback</p>
                    <div className="mt-1 flex items-center gap-1 text-amber-500">
                      {[1, 2, 3, 4, 5].map((star) => (
                        <Star
                          key={star}
                          className={`h-4 w-4 ${
                            star <= activeComplaint.feedback!.rating
                              ? 'fill-amber-400'
                              : 'text-slate-300'
                          }`}
                        />
                      ))}
                      <span className="ml-1 font-mono text-xs font-semibold text-slate-700">
                        {activeComplaint.feedback.rating}/5
                      </span>
                    </div>
                    <p className="mt-1.5 text-sm text-slate-800">
                      {activeComplaint.feedback.comment}
                    </p>
                  </div>
                )}
              </div>

              {/* Right Column: Update Status, Priority & Response Form */}
              <div className="lg:col-span-5">
                <form
                  onSubmit={handleUpdateComplaint}
                  className="space-y-4 rounded-xl border border-slate-200 bg-slate-50 p-5"
                >
                  <h3 className="text-base font-bold text-navy-950">
                    Update Complaint Progress
                  </h3>

                  {saveError && (
                    <div
                      role="alert"
                      className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-800"
                    >
                      {saveError}
                    </div>
                  )}
                  {saveSuccess && (
                    <div
                      role="status"
                      className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800"
                    >
                      {saveSuccess}
                    </div>
                  )}

                  <div>
                    <label
                      htmlFor="admin-status"
                      className="block text-xs font-semibold text-slate-700"
                    >
                      Complaint Status
                    </label>
                    <select
                      id="admin-status"
                      value={editStatus}
                      onChange={(e) => setEditStatus(e.target.value as ComplaintStatus)}
                      className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium"
                    >
                      <option value="Pending">Pending</option>
                      <option value="In Progress">In Progress</option>
                      <option value="Resolved">Resolved</option>
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="admin-priority"
                      className="block text-xs font-semibold text-slate-700"
                    >
                      Priority Level
                    </label>
                    <select
                      id="admin-priority"
                      value={editPriority}
                      onChange={(e) =>
                        setEditPriority(e.target.value as ComplaintPriority)
                      }
                      className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium"
                    >
                      <option value="High">High</option>
                      <option value="Medium">Medium</option>
                      <option value="Low">Low</option>
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="admin-response"
                      className="block text-xs font-semibold text-slate-700"
                    >
                      Administrator Response / Progress Note
                    </label>
                    <textarea
                      id="admin-response"
                      rows={4}
                      value={editResponse}
                      onChange={(e) => setEditResponse(e.target.value)}
                      placeholder="e.g. Field crew dispatched to replace LED driver module and inspect pole fuse..."
                      className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={saving}
                    className="w-full rounded-lg bg-navy-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-navy-800 disabled:opacity-60"
                  >
                    {saving ? 'Saving Update…' : 'Save & Notify Citizen'}
                  </button>
                </form>

                {activeComplaint.updates && activeComplaint.updates.length > 0 && (
                  <div className="mt-5">
                    <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                      Update Log
                    </h4>
                    <div className="mt-2 max-h-56 space-y-2 overflow-y-auto">
                      {activeComplaint.updates.map((upd) => (
                        <div
                          key={upd.id}
                          className="rounded-lg border border-slate-200 bg-white p-3 text-xs"
                        >
                          <div className="flex items-center justify-between font-semibold text-navy-900">
                            <span>
                              {upd.status} · {upd.priority}
                            </span>
                            <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                              {new Date(upd.createdAt).toLocaleDateString()}
                            </span>
                          </div>
                          <p className="mt-1 text-slate-700">{upd.note}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
