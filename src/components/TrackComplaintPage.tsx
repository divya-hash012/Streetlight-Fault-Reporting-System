import { useEffect, useState, type FormEvent } from 'react';
import { MapPin, Search } from 'lucide-react';
import { api } from '../api';
import type { Complaint } from '../types';
import { AuthenticatedImage } from './AuthenticatedImage';
import { PriorityIndicator, ProgressStepper, StatusIndicator } from './StatusIndicator';

interface TrackComplaintPageProps {
  token: string;
  initialQuery?: string;
}

export function TrackComplaintPage({
  token,
  initialQuery = '',
}: TrackComplaintPageProps) {
  const [query, setQuery] = useState(initialQuery);
  const [results, setResults] = useState<Complaint[]>([]);
  const [searched, setSearched] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function runSearch(searchTerm: string) {
    const trimmed = searchTerm.trim();
    if (!trimmed) {
      setError('Enter a Complaint ID, Streetlight Pole Number, or Streetlight Name.');
      return;
    }
    setError(null);
    setLoading(true);
    setSearched(true);
    try {
      const res = await api.trackComplaints(token, trimmed);
      setResults(res.complaints);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to track complaint.');
      setResults([]);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (initialQuery.trim()) {
      setQuery(initialQuery);
      runSearch(initialQuery);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialQuery]);

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    runSearch(query);
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
      <div>
        <h1 className="text-2xl font-bold text-navy-950 sm:text-3xl">
          Track Complaint Status
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Search your submitted complaints by Complaint ID, Streetlight Pole Number, or
          Streetlight Name.
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="mt-6 flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:flex-row"
      >
        <div className="relative flex-1">
          <Search
            className="pointer-events-none absolute top-1/2 left-3.5 h-4.5 w-4.5 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="e.g. SL-2026-0001, PL-402, or Oak Avenue"
            className="block w-full rounded-lg border border-slate-300 py-2.5 pr-3.5 pl-10 text-sm focus:border-navy-700 focus:outline-none focus:ring-2 focus:ring-navy-700/20"
            aria-label="Search by Complaint ID, Pole Number, or Streetlight Name"
          />
        </div>
        <button
          type="submit"
          disabled={loading}
          className="rounded-lg bg-navy-900 px-6 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-navy-800 disabled:opacity-60 whitespace-nowrap shrink-0"
        >
          {loading ? 'Searching…' : 'Track Complaint'}
        </button>
      </form>

      {error && (
        <div
          role="alert"
          className="mt-5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-800"
        >
          {error}
        </div>
      )}

      {searched && !loading && !error && results.length === 0 && (
        <div className="mt-6 rounded-xl border border-slate-200 bg-white p-8 text-center">
          <p className="text-base font-semibold text-navy-950">
            No matching complaints found in your account
          </p>
          <p className="mt-1 text-sm text-slate-500">
            Verify the Complaint ID, Pole Number, or Streetlight Name. For privacy, only
            complaints registered under your account are accessible here.
          </p>
        </div>
      )}

      <div className="mt-6 space-y-6">
        {results.map((c) => {
          const latestUpdate = c.updates && c.updates.length > 0 ? c.updates[0] : null;
          return (
            <article
              key={c.id}
              className="overflow-hidden rounded-2xl border border-slate-200 bg-white p-6"
            >
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    <span className="font-mono text-sm font-bold text-navy-900">
                      {c.complaintCode}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>Pole {c.poleNumber}</span>
                    {c.streetlightName && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{c.streetlightName}</span>
                      </>
                    )}
                  </div>
                  <h2 className="mt-1 text-lg font-bold text-navy-950">{c.category}</h2>
                </div>
                <div className="flex items-center gap-2">
                  <PriorityIndicator priority={c.priority} />
                  <StatusIndicator status={c.status} />
                </div>
              </div>

              <div className="mt-5">
                <ProgressStepper status={c.status} />
              </div>

              <div className="mt-5 grid gap-4 sm:grid-cols-2">
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5">
                  <p className="text-xs font-medium text-slate-500">Location</p>
                  <p className="mt-1 flex items-start gap-1.5 text-sm font-medium text-slate-900">
                    <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-navy-700" aria-hidden="true" />
                    <span>{c.location}</span>
                  </p>
                </div>
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5">
                  <p className="text-xs font-medium text-slate-500">Registration Date</p>
                  <p className="mt-1 font-mono text-sm font-medium text-slate-900 tabular-nums">
                    {new Date(c.createdAt).toLocaleString()}
                  </p>
                </div>
              </div>

              <div className="mt-4">
                <p className="text-xs font-medium text-slate-500">Complaint Description</p>
                <p className="mt-1 text-sm leading-relaxed text-slate-700">
                  {c.description}
                </p>
              </div>

              {latestUpdate && (
                <div className="mt-4 rounded-xl border border-navy-200 bg-navy-900/5 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-bold text-navy-900">
                      Latest Status Update
                    </p>
                    <span className="font-mono text-xs text-slate-500 tabular-nums">
                      {new Date(latestUpdate.createdAt).toLocaleString()}
                    </span>
                  </div>
                  <p className="mt-1 text-sm text-slate-800">{latestUpdate.note}</p>
                </div>
              )}

              {c.imagePath && (
                <div className="mt-4">
                  <AuthenticatedImage
                    filename={c.imagePath}
                    token={token}
                    alt={`Streetlight photo for ${c.complaintCode}`}
                    className="max-h-64 w-full rounded-lg object-contain bg-slate-900"
                  />
                </div>
              )}
            </article>
          );
        })}
      </div>
    </div>
  );
}
