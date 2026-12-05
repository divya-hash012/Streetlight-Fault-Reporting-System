import { useState } from 'react';
import { Lightbulb, LogOut, Menu, X } from 'lucide-react';
import type { AppView, AuthUser } from '../types';

interface NavbarProps {
  currentView: AppView;
  user: AuthUser | null;
  onNavigate: (view: AppView) => void;
  onLogout: () => void;
}

export function Navbar({ currentView, user, onNavigate, onLogout }: NavbarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems: Array<{ label: string; view: AppView }> =
    user?.role === 'admin'
      ? [
          { label: 'Overview', view: 'admin-dashboard' },
          { label: 'About', view: 'about' },
        ]
      : user?.role === 'user'
        ? [
            { label: 'Home', view: 'user-home' },
            { label: 'About', view: 'about' },
            { label: 'Report Fault', view: 'report' },
            { label: 'Track', view: 'track' },
            { label: 'My Complaints', view: 'my-complaints' },
          ]
        : [
            { label: 'About', view: 'about' },
            { label: 'Citizen Login', view: 'login' },
            { label: 'Register', view: 'register' },
            { label: 'Admin Portal', view: 'admin-login' },
          ];

  function handleNav(view: AppView) {
    setMobileOpen(false);
    onNavigate(view);
  }

  return (
    <header className="sticky top-0 z-40 border-b border-navy-800 bg-navy-900 text-white">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-8 px-4 sm:px-6 lg:px-8">
        {/* Zone 1: Single-line Brand Wordmark */}
        <button
          type="button"
          onClick={() =>
            handleNav(
              user?.role === 'admin'
                ? 'admin-dashboard'
                : user?.role === 'user'
                  ? 'user-home'
                  : 'about'
            )
          }
          className="flex items-center gap-2.5 text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-400 text-navy-950">
            <Lightbulb className="h-4.5 w-4.5" aria-hidden="true" />
          </span>
          <span>CivicLight</span>
        </button>

        {/* Zone 2: Clean single-line text navigation links */}
        <nav className="hidden md:flex items-center gap-6" aria-label="Primary navigation">
          {navItems.map((item) => {
            const active = currentView === item.view;
            return (
              <button
                key={item.view}
                type="button"
                onClick={() => handleNav(item.view)}
                className={`relative py-1 text-sm font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400 ${
                  active
                    ? 'text-amber-300'
                    : 'text-slate-200 hover:text-white'
                }`}
              >
                {item.label}
                {active && (
                  <span className="absolute inset-x-0 -bottom-0.5 h-0.5 bg-amber-400 rounded-full" />
                )}
              </button>
            );
          })}
          {user?.role === 'user' && (
            <button
              type="button"
              onClick={() => handleNav('profile')}
              className={`relative py-1 text-sm font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400 ${
                currentView === 'profile'
                  ? 'text-amber-300'
                  : 'text-slate-200 hover:text-white'
              }`}
            >
              Profile
              {currentView === 'profile' && (
                <span className="absolute inset-x-0 -bottom-0.5 h-0.5 bg-amber-400 rounded-full" />
              )}
            </button>
          )}
        </nav>

        {/* Zone 3: Single Primary Action */}
        <div className="flex items-center gap-3 shrink-0">
          {user ? (
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                onLogout();
              }}
              className="hidden md:inline-flex items-center gap-2 rounded-lg border border-navy-700 bg-navy-800 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-navy-700 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400"
            >
              <LogOut className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
              Logout
            </button>
          ) : (
            <button
              type="button"
              onClick={() => handleNav('login')}
              className="hidden md:inline-flex items-center rounded-lg bg-amber-400 px-4 py-2 text-xs font-bold text-navy-950 transition-colors hover:bg-amber-300 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400"
            >
              Report a Fault
            </button>
          )}

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-slate-200 hover:bg-navy-800 md:hidden focus-visible:outline-2 focus-visible:outline-amber-400"
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="border-t border-navy-800 bg-navy-950 px-4 py-3 md:hidden">
          <div className="flex flex-col gap-1">
            {navItems.map((item) => (
              <button
                key={item.view}
                type="button"
                onClick={() => handleNav(item.view)}
                className={`rounded-lg px-3 py-2.5 text-left text-sm font-medium ${
                  currentView === item.view
                    ? 'bg-navy-800 text-amber-300'
                    : 'text-slate-200 hover:bg-navy-900'
                }`}
              >
                {item.label}
              </button>
            ))}
            {user?.role === 'user' && (
              <button
                type="button"
                onClick={() => handleNav('profile')}
                className={`rounded-lg px-3 py-2.5 text-left text-sm font-medium ${
                  currentView === 'profile'
                    ? 'bg-navy-800 text-amber-300'
                    : 'text-slate-200 hover:bg-navy-900'
                }`}
              >
                Profile
              </button>
            )}
            <div className="mt-2 border-t border-navy-800 pt-2">
              {user ? (
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    onLogout();
                  }}
                  className="flex w-full items-center justify-center gap-2 rounded-lg bg-navy-800 px-4 py-2.5 text-sm font-semibold text-white"
                >
                  <LogOut className="h-4 w-4 text-amber-300" aria-hidden="true" />
                  Logout
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => handleNav('login')}
                  className="w-full rounded-lg bg-amber-400 px-4 py-2.5 text-sm font-bold text-navy-950"
                >
                  Report a Fault
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
