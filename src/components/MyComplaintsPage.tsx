import { useEffect, useState } from 'react';
import { PlusCircle, Search } from 'lucide-react';
import { api } from '../api';
import type { AppView, Complaint, ComplaintStatus } from '../types';
import { ComplaintDetailModal } from './ComplaintDetailModal';
import { PriorityIndicator, StatusIndicator } from './StatusIndicator';

interface MyComplaintsPageProps {
  token: string;
  onNavigate: (view: AppView) => void;
}

const FILTER_TABS: Array<'All' | ComplaintStatus> = [
  'All',
  'Pending',
  'In Progress',
  'Resolved',
];

export function MyComplaintsPage({ token, onNavigate }: MyComplaintsPageProps) {
  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [statusFilter, setStatusFilter] = useState<'All' | ComplaintStatus>('All');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<Complaint | null>(null);

  async function loadComplaints() {
    setLoading(true);
    try {
      const res = await api.getMyComplaints(token, statusFilter, search);
      setComplaints(res.complaints);
    } catch {
      setComplaints([]);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const timer = setTimeout(() => {
      loadComplaints();
    }, 200);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, statusFilter, search]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-navy-950 sm:text-3xl">
            My Complaints
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Complete history of streetlight faults submitted from your account.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('report')}
          className="inline-flex items-center gap-2 rounded-lg bg-navy-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-navy-800 whitespace-nowrap shrink-0"
        >
          <PlusCircle className="h-4 w-4 text-amber-300" aria-hidden="true" />
          New Complaint
        </button>
      </div>

      {/* Filters & Search Bar */}
      <div className="mt-6 flex flex-col justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3 sm:flex-row sm:items-center">
        <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1">
          {FILTER_TABS.map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setStatusFilter(tab)}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                statusFilter === tab
                  ? 'bg-white text-navy-950 shadow-xs'
                  : 'text-slate-600 hover:text-navy-900'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>

        <div className="relative sm:w-72">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter by ID, pole, or location..."
            className="block w-full rounded-lg border border-slate-200 py-1.5 pr-3 pl-9 text-sm focus:border-navy-700 focus:outline-none"
          />
        </div>
      </div>

      {/* Table */}
      <div className="mt-5 overflow-hidden rounded-xl border border-slate-200 bg-white">
        {loading ? (
          <div className="space-y-3 p-6">
            <div className="h-10 animate-pulse rounded bg-slate-100" />
            <div className="h-10 animate-pulse rounded bg-slate-100" />
            <div className="h-10 animate-pulse rounded bg-slate-100" />
          </div>
        ) : complaints.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="text-base font-semibold text-navy-950">
              No complaints found
            </p>
            <p className="mt-1 text-sm text-slate-500">
              {statusFilter === 'All' && !search
                ? 'You have not registered any streetlight complaints yet.'
                : 'No complaints match your current filter or search term.'}
            </p>
            {statusFilter === 'All' && !search && (
              <button
                type="button"
                onClick={() => onNavigate('report')}
                className="mt-4 rounded-lg bg-amber-400 px-4 py-2 text-xs font-bold text-navy-950 hover:bg-amber-300"
              >
                Register Your First Complaint
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold text-slate-600">
                <tr>
                  <th className="px-4 py-3">Complaint ID</th>
                  <th className="px-4 py-3">Pole Number</th>
                  <th className="px-4 py-3">Complaint Date</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3">Priority</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {complaints.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50/80">
                    <td className="px-4 py-3 font-mono text-xs font-bold text-navy-900 whitespace-nowrap">
                      {c.complaintCode}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-800 whitespace-nowrap">
                      {c.poleNumber}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">
                      {new Date(c.createdAt).toLocaleDateString()}
                    </td>
                    <td className="px-4 py-3 text-slate-800">{c.category}</td>
                    <td className="px-4 py-3">
                      <PriorityIndicator priority={c.priority} />
                    </td>
                    <td className="px-4 py-3">
                      <StatusIndicator status={c.status} />
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => setSelected(c)}
                        className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-navy-900 hover:bg-slate-100 whitespace-nowrap shrink-0"
                      >
                        View Details
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {selected && (
        <ComplaintDetailModal
          complaint={selected}
          token={token}
          canSubmitFeedback={true}
          onClose={() => setSelected(null)}
          onFeedbackSaved={(updated) => {
            setSelected(updated);
            setComplaints((prev) =>
              prev.map((item) => (item.id === updated.id ? updated : item))
            );
          }}
        />
      )}
    </div>
  );
}
