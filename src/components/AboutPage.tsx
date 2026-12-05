import { useEffect, useState } from 'react';
import {
  ArrowRight,
  Camera,
  CheckCircle2,
  ClipboardCheck,
  MapPin,
  ShieldCheck,
  Zap,
} from 'lucide-react';
import { api } from '../api';
import type { AppView, AuthUser, PublicSummary } from '../types';

interface AboutPageProps {
  user: AuthUser | null;
  onNavigate: (view: AppView) => void;
}

export function AboutPage({ user, onNavigate }: AboutPageProps) {
  const [summary, setSummary] = useState<PublicSummary | null>(null);

  useEffect(() => {
    api
      .getPublicSummary()
      .then(setSummary)
      .catch(() => setSummary(null));
  }, []);

  const primaryCta =
    user?.role === 'user'
      ? { label: 'Register a Streetlight Complaint', view: 'report' as AppView }
      : user?.role === 'admin'
        ? { label: 'Open Admin Monitoring Console', view: 'admin-dashboard' as AppView }
        : { label: 'Report a Fault Now', view: 'register' as AppView };

  return (
    <div className="bg-white text-slate-900">
      {/* Hero Banner */}
      <section className="relative overflow-hidden bg-navy-950 text-white">
        <img
          src="/src/assets/images/hero_smart_streetlight_1796448052808.jpg"
          alt="Illuminated modern city avenue with smart LED streetlights at dusk"
          referrerPolicy="no-referrer"
          className="absolute inset-0 h-full w-full object-cover opacity-45"
        />
        <div
          className="absolute inset-0 bg-gradient-to-r from-navy-950/95 via-navy-950/80 to-navy-900/50"
          aria-hidden="true"
        />
        <div className="relative mx-auto max-w-7xl px-4 py-20 sm:px-6 sm:py-28 lg:px-8">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-widest text-amber-300">
              Municipal Infrastructure &amp; Public Safety
            </p>
            <h1
              className="mt-3 text-4xl font-bold tracking-tight text-white sm:text-5xl"
              style={{ textWrap: 'balance' }}
            >
              Smart Streetlight Fault Reporting &amp; Monitoring System
            </h1>
            <p className="mt-5 text-base leading-relaxed text-slate-200 sm:text-lg">
              A civic reporting platform connecting residents directly with municipal
              maintenance teams. Pinpoint faulty poles via GPS, attach field photographs,
              and track every repair from registration to resolution.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={() => onNavigate(primaryCta.view)}
                className="inline-flex items-center gap-2 rounded-lg bg-amber-400 px-6 py-3 text-sm font-bold text-navy-950 transition-colors hover:bg-amber-300 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400"
              >
                {primaryCta.label}
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
              {!user && (
                <button
                  type="button"
                  onClick={() => onNavigate('login')}
                  className="inline-flex items-center rounded-lg border border-white/25 bg-white/10 px-5 py-3 text-sm font-semibold text-white backdrop-blur-sm transition-colors hover:bg-white/20 whitespace-nowrap shrink-0"
                >
                  Citizen Sign In
                </button>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Live Aggregate Civic Metrics Strip */}
      <section className="border-b border-slate-200 bg-slate-50">
        <div className="mx-auto grid max-w-7xl grid-cols-2 divide-y divide-slate-200 sm:grid-cols-4 sm:divide-x sm:divide-y-0 px-4 sm:px-6 lg:px-8">
          <div className="py-6 sm:pr-6">
            <p className="text-xs font-medium text-slate-500">Total Reports Logged</p>
            <p className="mt-1 font-mono text-3xl font-bold text-navy-900 tabular-nums">
              {summary ? summary.total : '—'}
            </p>
          </div>
          <div className="py-6 sm:px-6">
            <p className="text-xs font-medium text-slate-500">Pending Inspection</p>
            <p className="mt-1 font-mono text-3xl font-bold text-red-600 tabular-nums">
              {summary ? summary.pending : '—'}
            </p>
          </div>
          <div className="py-6 sm:px-6">
            <p className="text-xs font-medium text-slate-500">Repairs In Progress</p>
            <p className="mt-1 font-mono text-3xl font-bold text-amber-600 tabular-nums">
              {summary ? summary.inProgress : '—'}
            </p>
          </div>
          <div className="py-6 sm:pl-6">
            <p className="text-xs font-medium text-slate-500">Faults Resolved</p>
            <p className="mt-1 font-mono text-3xl font-bold text-emerald-600 tabular-nums">
              {summary ? summary.resolved : '—'}
            </p>
          </div>
        </div>
      </section>

      {/* 01 & 02: What is it & Why it is needed */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
        <div className="grid items-stretch gap-10 lg:grid-cols-12">
          <div className="flex flex-col justify-center lg:col-span-6">
            <p className="text-xs font-semibold text-navy-700">01. System Overview</p>
            <h2
              className="mt-2 text-2xl font-bold tracking-tight text-navy-950 sm:text-3xl"
              style={{ textWrap: 'balance' }}
            >
              What is the Streetlight Fault Reporting System?
            </h2>
            <p className="mt-4 text-base leading-relaxed text-slate-600">
              CivicLight is an integrated web platform built for neighborhoods, campuses,
              and municipal electrical divisions. Instead of relying on unlogged phone
              calls or paper registers, citizens submit structured fault tickets linked to
              pole identifiers, GPS coordinates, and on-site photographs.
            </p>

            <div className="mt-8 border-t border-slate-200 pt-8">
              <p className="text-xs font-semibold text-navy-700">02. Why This System Is Needed</p>
              <h3 className="mt-2 text-xl font-bold text-navy-950">
                Eliminating blind spots, delayed repairs, and duplicate dispatches
              </h3>
              <p className="mt-3 text-sm leading-relaxed text-slate-600">
                Dark intersections and flickering poles elevate accident risks, deter evening
                pedestrian activity, and create safety hazards. Traditional reporting channels
                lack exact coordinates and live status visibility—leaving residents unsure if
                anyone is responding and forcing crews to waste hours locating faults.
              </p>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="h-full overflow-hidden rounded-xl border border-slate-200 bg-slate-100">
              <img
                src="/src/assets/images/fault_example_pole_1796448052509.jpg"
                alt="Streetlight pole inspection showing maintenance panel alongside city roadway"
                referrerPolicy="no-referrer"
                className="h-full min-h-[320px] w-full object-cover"
              />
            </div>
          </div>
        </div>
      </section>

      {/* 03: How the System Works */}
      <section className="border-y border-slate-200 bg-slate-50 py-16 lg:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid items-stretch gap-10 lg:grid-cols-12">
            <div className="order-2 lg:order-1 lg:col-span-5">
              <div className="h-full overflow-hidden rounded-xl border border-slate-200 bg-navy-900">
                <img
                  src="/src/assets/images/about_civic_monitoring_1796448052111.jpg"
                  alt="Well-lit urban neighborhood crosswalk illuminated by overhead LED streetlamps"
                  referrerPolicy="no-referrer"
                  className="h-full min-h-[320px] w-full object-cover"
                />
              </div>
            </div>

            <div className="order-1 lg:order-2 lg:col-span-7">
              <p className="text-xs font-semibold text-navy-700">03. Workflow Architecture</p>
              <h2 className="mt-2 text-2xl font-bold tracking-tight text-navy-950 sm:text-3xl">
                How the System Works
              </h2>
              <div className="mt-8 grid gap-5 sm:grid-cols-2">
                <div className="rounded-xl border border-slate-200 bg-white p-5">
                  <div className="flex items-center gap-3">
                    <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-navy-900 text-amber-300">
                      <MapPin className="h-4.5 w-4.5" aria-hidden="true" />
                    </span>
                    <h3 className="text-base font-bold text-navy-950">
                      1. Capture GPS &amp; Pole ID
                    </h3>
                  </div>
                  <p className="mt-3 text-sm leading-relaxed text-slate-600">
                    Citizens enter the pole number and click Detect My Current Location to
                    attach exact latitude and longitude via browser geolocation.
                  </p>
                </div>

                <div className="rounded-xl border border-slate-200 bg-white p-5">
                  <div className="flex items-center gap-3">
                    <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-navy-900 text-amber-300">
                      <Camera className="h-4.5 w-4.5" aria-hidden="true" />
                    </span>
                    <h3 className="text-base font-bold text-navy-950">
                      2. Photo &amp; Duplicate Check
                    </h3>
                  </div>
                  <p className="mt-3 text-sm leading-relaxed text-slate-600">
                    Upload evidence of damaged fixtures or flickering lamps while automatic
                    checks warn if an active complaint already exists for that pole.
                  </p>
                </div>

                <div className="rounded-xl border border-slate-200 bg-white p-5">
                  <div className="flex items-center gap-3">
                    <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-navy-900 text-amber-300">
                      <Zap className="h-4.5 w-4.5" aria-hidden="true" />
                    </span>
                    <h3 className="text-base font-bold text-navy-950">
                      3. Admin Triage &amp; Priority
                    </h3>
                  </div>
                  <p className="mt-3 text-sm leading-relaxed text-slate-600">
                    Administrators review submitted imagery and coordinates, assign High,
                    Medium, or Low priority, and dispatch field technicians.
                  </p>
                </div>

                <div className="rounded-xl border border-slate-200 bg-white p-5">
                  <div className="flex items-center gap-3">
                    <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-navy-900 text-amber-300">
                      <ClipboardCheck className="h-4.5 w-4.5" aria-hidden="true" />
                    </span>
                    <h3 className="text-base font-bold text-navy-950">
                      4. Live Tracking &amp; Feedback
                    </h3>
                  </div>
                  <p className="mt-3 text-sm leading-relaxed text-slate-600">
                    Residents receive instant status notifications as tickets move from
                    Pending to In Progress to Resolved, then submit service ratings.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 04 & 05: Objectives & Benefits */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
        <div className="grid gap-10 lg:grid-cols-2">
          <div className="rounded-xl border border-slate-200 bg-white p-7 sm:p-8">
            <p className="text-xs font-semibold text-navy-700">04. Project Objectives</p>
            <h2 className="mt-2 text-2xl font-bold text-navy-950">
              Core Engineering Objectives
            </h2>
            <ul className="mt-6 space-y-3.5 text-sm leading-relaxed text-slate-700">
              <li className="flex items-start gap-3">
                <CheckCircle2 className="mt-0.5 h-4.5 w-4.5 shrink-0 text-emerald-600" aria-hidden="true" />
                <span>
                  Provide a structured, mobile-responsive portal for submitting streetlight
                  fault reports with unique auto-generated complaint IDs.
                </span>
              </li>
              <li className="flex items-start gap-3">
                <CheckCircle2 className="mt-0.5 h-4.5 w-4.5 shrink-0 text-emerald-600" aria-hidden="true" />
                <span>
                  Enforce strict user authentication, password hashing, and role-based access
                  so citizens only view their own private complaint records.
                </span>
              </li>
              <li className="flex items-start gap-3">
                <CheckCircle2 className="mt-0.5 h-4.5 w-4.5 shrink-0 text-emerald-600" aria-hidden="true" />
                <span>
                  Eliminate location ambiguity with browser GPS capture and uploaded fault
                  photographs verified securely on the server.
                </span>
              </li>
              <li className="flex items-start gap-3">
                <CheckCircle2 className="mt-0.5 h-4.5 w-4.5 shrink-0 text-emerald-600" aria-hidden="true" />
                <span>
                  Deliver real-time Chart.js analytics to help municipal authorities identify
                  recurring failure zones and track resolution performance.
                </span>
              </li>
            </ul>
          </div>

          <div className="rounded-xl border border-navy-800 bg-navy-900 p-7 text-white sm:p-8">
            <p className="text-xs font-semibold text-amber-300">05. Mutual Impact</p>
            <h2 className="mt-2 text-2xl font-bold text-white">
              Benefits for Citizens &amp; Local Authorities
            </h2>
            <div className="mt-6 space-y-6">
              <div>
                <h3 className="flex items-center gap-2 text-sm font-bold text-amber-300">
                  <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                  For Citizens &amp; Communities
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-300">
                  Safer illuminated streets and crosswalks at night, zero guesswork with
                  24/7 complaint tracking, transparent official updates, and direct feedback
                  once repairs conclude.
                </p>
              </div>
              <div className="border-t border-navy-800 pt-5">
                <h3 className="flex items-center gap-2 text-sm font-bold text-amber-300">
                  <Zap className="h-4 w-4" aria-hidden="true" />
                  For Municipal Authorities
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-300">
                  Faster crew dispatch using exact pole IDs and GPS coordinates, reduced
                  duplicate tickets, priority-driven triage, and clear monthly analytics for
                  infrastructure budgeting.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
