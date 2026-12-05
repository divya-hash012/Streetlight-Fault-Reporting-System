import { useState, type FormEvent } from 'react';
import { Calendar, ExternalLink, MapPin, Star, X } from 'lucide-react';
import { api } from '../api';
import type { Complaint } from '../types';
import { AuthenticatedImage } from './AuthenticatedImage';
import { PriorityIndicator, ProgressStepper, StatusIndicator } from './StatusIndicator';

interface ComplaintDetailModalProps {
  complaint: Complaint;
  token: string;
  canSubmitFeedback?: boolean;
  onClose: () => void;
  onFeedbackSaved?: (updated: Complaint) => void;
}

export function ComplaintDetailModal({
  complaint,
  token,
  canSubmitFeedback = false,
  onClose,
  onFeedbackSaved,
}: ComplaintDetailModalProps) {
  const [rating, setRating] = useState<number>(complaint.feedback?.rating ?? 5);
  const [comment, setComment] = useState<string>(complaint.feedback?.comment ?? '');
  const [submitting, setSubmitting] = useState(false);
  const [fbError, setFbError] = useState<string | null>(null);
  const [fbSaved, setFbSaved] = useState(false);

  async function handleFeedback(e: FormEvent) {
    e.preventDefault();
    setFbError(null);
    setFbSaved(false);
    try {
      setSubmitting(true);
      const res = await api.submitFeedback(token, complaint.id, { rating, comment });
      setFbSaved(true);
      if (onFeedbackSaved) {
        onFeedbackSaved({ ...complaint, feedback: res.feedback });
      }
    } catch (err) {
      setFbError(err instanceof Error ? err.message : 'Unable to submit feedback.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/65 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="complaint-modal-title"
    >
      <div className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-2xl">
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-200 bg-white px-6 py-4">
          <div>
            <p className="font-mono text-xs font-semibold text-navy-700">
              {complaint.complaintCode}
            </p>
            <h2 id="complaint-modal-title" className="text-lg font-bold text-navy-950">
              Pole {complaint.poleNumber}
              {complaint.streetlightName ? ` · ${complaint.streetlightName}` : ''}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 hover:text-slate-900"
            aria-label="Close complaint details"
          >
            <X className="h-4.5 w-4.5" />
          </button>
        </div>

        <div className="space-y-6 p-6">
          {/* Status & Priority Row */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div className="flex flex-wrap items-center gap-3">
              <StatusIndicator status={complaint.status} />
              <PriorityIndicator priority={complaint.priority} />
            </div>
            <div className="flex items-center gap-2 text-xs text-slate-500 font-mono tabular-nums">
              <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Reported: {new Date(complaint.createdAt).toLocaleString()}</span>
            </div>
          </div>

          <ProgressStepper status={complaint.status} />

          {/* Core Details Grid */}
          <div className="grid gap-4 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:grid-cols-2">
            <div>
              <p className="text-xs font-medium text-slate-500">Category</p>
              <p className="mt-1 text-sm font-semibold text-slate-900">
                {complaint.category}
              </p>
            </div>
            <div>
              <p className="text-xs font-medium text-slate-500">Location</p>
              <p className="mt-1 text-sm font-semibold text-slate-900">
                {complaint.location}
              </p>
            </div>
            <div>
              <p className="text-xs font-medium text-slate-500">GPS Coordinates</p>
              {complaint.latitude !== null && complaint.longitude !== null ? (
                <div className="mt-1 flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs font-semibold text-slate-800 tabular-nums">
                    {complaint.latitude.toFixed(6)}, {complaint.longitude.toFixed(6)}
                  </span>
                  <a
                    href={`https://www.openstreetmap.org/?mlat=${complaint.latitude}&mlon=${complaint.longitude}#map=18/${complaint.latitude}/${complaint.longitude}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-navy-700 underline underline-offset-2 hover:text-navy-900"
                  >
                    <MapPin className="h-3 w-3" aria-hidden="true" />
                    Map
                    <ExternalLink className="h-3 w-3" aria-hidden="true" />
                  </a>
                </div>
              ) : (
                <p className="mt-1 text-xs text-slate-500">Manual address only</p>
              )}
            </div>
            <div>
              <p className="text-xs font-medium text-slate-500">Incident Date &amp; Time</p>
              <p className="mt-1 font-mono text-xs font-medium text-slate-800 tabular-nums">
                {new Date(complaint.complaintDatetime).toLocaleString()}
              </p>
            </div>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Problem Description
            </h3>
            <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-slate-800">
              {complaint.description}
            </p>
          </div>

          {complaint.imagePath && (
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Uploaded Streetlight Photograph
              </h3>
              <div className="mt-2 overflow-hidden rounded-xl border border-slate-200 bg-slate-100">
                <AuthenticatedImage
                  filename={complaint.imagePath}
                  token={token}
                  alt={`Fault photo for pole ${complaint.poleNumber}`}
                  className="max-h-80 w-full object-contain bg-slate-900"
                />
              </div>
            </div>
          )}

          {complaint.adminResponse && (
            <div className="rounded-xl border border-navy-200 bg-navy-900/5 p-4">
              <p className="text-xs font-semibold text-navy-800">
                Latest Administrator Response
              </p>
              <p className="mt-1 text-sm text-slate-800">{complaint.adminResponse}</p>
            </div>
          )}

          {/* Timeline */}
          {complaint.updates && complaint.updates.length > 0 && (
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Status History
              </h3>
              <div className="mt-3 divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white">
                {complaint.updates.map((upd) => (
                  <div
                    key={upd.id}
                    className="flex flex-col gap-1 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div>
                      <div className="flex items-center gap-2 text-xs font-semibold text-navy-900">
                        <span>{upd.status}</span>
                        <span aria-hidden="true">·</span>
                        <span className="text-slate-600">{upd.priority} Priority</span>
                        <span aria-hidden="true">·</span>
                        <span className="text-slate-500">by {upd.updatedBy}</span>
                      </div>
                      <p className="mt-0.5 text-sm text-slate-700">{upd.note}</p>
                    </div>
                    <span className="font-mono text-xs text-slate-500 tabular-nums shrink-0">
                      {new Date(upd.createdAt).toLocaleString()}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Citizen Feedback Section */}
          {complaint.status === 'Resolved' && (
            <div className="border-t border-slate-200 pt-5">
              <h3 className="text-sm font-bold text-navy-950">
                Resolution Feedback &amp; Rating
              </h3>
              {complaint.feedback && !canSubmitFeedback ? (
                <div className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50/60 p-4">
                  <div className="flex items-center gap-1 text-amber-500">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <Star
                        key={star}
                        className={`h-4 w-4 ${
                          star <= complaint.feedback!.rating ? 'fill-amber-400' : 'text-slate-300'
                        }`}
                      />
                    ))}
                    <span className="ml-2 font-mono text-xs font-semibold text-slate-700">
                      {complaint.feedback.rating}/5
                    </span>
                  </div>
                  <p className="mt-2 text-sm text-slate-800">
                    {complaint.feedback.comment}
                  </p>
                </div>
              ) : canSubmitFeedback ? (
                <form onSubmit={handleFeedback} className="mt-3 space-y-3">
                  {fbError && (
                    <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
                      {fbError}
                    </p>
                  )}
                  {fbSaved && (
                    <p className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-700">
                      Thank you! Your feedback has been recorded.
                    </p>
                  )}
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-medium text-slate-600">Rating:</span>
                    <div className="flex items-center gap-1">
                      {[1, 2, 3, 4, 5].map((star) => (
                        <button
                          key={star}
                          type="button"
                          onClick={() => setRating(star)}
                          className="rounded p-1 hover:bg-amber-50"
                          aria-label={`Rate ${star} out of 5 stars`}
                        >
                          <Star
                            className={`h-5 w-5 ${
                              star <= rating
                                ? 'fill-amber-400 text-amber-500'
                                : 'text-slate-300'
                            }`}
                          />
                        </button>
                      ))}
                    </div>
                  </div>
                  <textarea
                    rows={2}
                    required
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                    placeholder="Share how satisfied you are with the streetlight repair..."
                    className="block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                  <button
                    type="submit"
                    disabled={submitting}
                    className="rounded-lg bg-navy-900 px-4 py-2 text-xs font-semibold text-white hover:bg-navy-800 disabled:opacity-60"
                  >
                    {submitting
                      ? 'Saving Feedback…'
                      : complaint.feedback
                        ? 'Update Feedback'
                        : 'Submit Feedback'}
                  </button>
                </form>
              ) : (
                <p className="mt-2 text-xs text-slate-500">
                  No citizen feedback submitted yet.
                </p>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
