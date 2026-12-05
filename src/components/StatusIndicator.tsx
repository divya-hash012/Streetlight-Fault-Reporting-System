import { AlertCircle, CheckCircle2, Clock, Flag } from 'lucide-react';
import type { ComplaintPriority, ComplaintStatus } from '../types';

export function StatusIndicator({ status }: { status: ComplaintStatus }) {
  if (status === 'Resolved') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 whitespace-nowrap shrink-0">
        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
        Resolved
      </span>
    );
  }
  if (status === 'In Progress') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-md border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-700 whitespace-nowrap shrink-0">
        <Clock className="h-3.5 w-3.5 text-amber-600" aria-hidden="true" />
        In Progress
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 rounded-md border border-red-200 bg-red-50 px-2.5 py-1 text-xs font-semibold text-red-700 whitespace-nowrap shrink-0">
      <AlertCircle className="h-3.5 w-3.5 text-red-600" aria-hidden="true" />
      Pending
    </span>
  );
}

export function PriorityIndicator({ priority }: { priority: ComplaintPriority }) {
  if (priority === 'High') {
    return (
      <span className="inline-flex items-center gap-1 rounded-md border border-red-200 bg-red-50/70 px-2 py-0.5 text-xs font-medium text-red-700 whitespace-nowrap shrink-0">
        <Flag className="h-3 w-3 text-red-600" aria-hidden="true" />
        High
      </span>
    );
  }
  if (priority === 'Low') {
    return (
      <span className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700 whitespace-nowrap shrink-0">
        <Flag className="h-3 w-3 text-slate-500" aria-hidden="true" />
        Low
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-md border border-amber-200 bg-amber-50/70 px-2 py-0.5 text-xs font-medium text-amber-800 whitespace-nowrap shrink-0">
      <Flag className="h-3 w-3 text-amber-600" aria-hidden="true" />
      Medium
    </span>
  );
}

export function ProgressStepper({ status }: { status: ComplaintStatus }) {
  const stepIndex = status === 'Pending' ? 0 : status === 'In Progress' ? 1 : 2;
  const steps = [
    {
      label: 'Pending',
      desc: 'Registered & awaiting dispatch',
    },
    {
      label: 'In Progress',
      desc: 'Inspection & repair crew active',
    },
    {
      label: 'Resolved',
      desc: 'Fault verified & closed',
    },
  ];

  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
      {steps.map((step, idx) => {
        const isCurrent = idx === stepIndex;
        const isDone = idx < stepIndex || (status === 'Resolved' && idx === 2);
        let borderClass = 'border-slate-200 bg-white';
        let labelColor = 'text-slate-500';
        let badgeColor = 'bg-slate-100 text-slate-500';

        if (isDone) {
          borderClass = 'border-emerald-300 bg-emerald-50/60';
          labelColor = 'text-emerald-800';
          badgeColor = 'bg-emerald-600 text-white';
        } else if (isCurrent && status === 'In Progress') {
          borderClass = 'border-amber-300 bg-amber-50/70';
          labelColor = 'text-amber-900';
          badgeColor = 'bg-amber-600 text-white';
        } else if (isCurrent && status === 'Pending') {
          borderClass = 'border-red-300 bg-red-50/70';
          labelColor = 'text-red-900';
          badgeColor = 'bg-red-600 text-white';
        }

        return (
          <div
            key={step.label}
            className={`rounded-lg border p-3.5 transition-colors ${borderClass}`}
          >
            <div className="flex items-center gap-2.5">
              <span
                className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-xs font-mono font-semibold ${badgeColor}`}
              >
                {idx + 1}
              </span>
              <span className={`text-sm font-semibold ${labelColor}`}>
                {step.label}
              </span>
            </div>
            <p className="mt-1.5 text-xs text-slate-600">{step.desc}</p>
          </div>
        );
      })}
    </div>
  );
}
