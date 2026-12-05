import { useState } from 'react';
import { AboutPage } from './components/AboutPage';
import { AdminDashboardPage } from './components/AdminDashboardPage';
import { AdminLoginPage } from './components/AdminLoginPage';
import { LoginPage } from './components/LoginPage';
import { MyComplaintsPage } from './components/MyComplaintsPage';
import { Navbar } from './components/Navbar';
import { ProfilePage } from './components/ProfilePage';
import { RegisterPage } from './components/RegisterPage';
import { ReportComplaintPage } from './components/ReportComplaintPage';
import { TrackComplaintPage } from './components/TrackComplaintPage';
import { UserHomePage } from './components/UserHomePage';
import type { AppView, AuthUser } from './types';

export default function App() {
  // Keep auth token & session strictly in React memory (never localStorage/sessionStorage)
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [view, setView] = useState<AppView>('about');

  // Contextual navigation helpers
  const [loginPrefillEmail, setLoginPrefillEmail] = useState('');
  const [loginBanner, setLoginBanner] = useState<string | null>(null);
  const [trackInitialQuery, setTrackInitialQuery] = useState('');

  function handleNavigate(nextView: AppView) {
    // Enforce access boundaries client-side (backend enforces strictly on every API call)
    if (
      (nextView === 'user-home' ||
        nextView === 'report' ||
        nextView === 'track' ||
        nextView === 'my-complaints' ||
        nextView === 'profile') &&
      user?.role !== 'user'
    ) {
      setView('login');
      return;
    }
    if (nextView === 'admin-dashboard' && user?.role !== 'admin') {
      setView('admin-login');
      return;
    }
    if (nextView !== 'login') {
      setLoginBanner(null);
    }
    setView(nextView);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function handleLogout() {
    setToken(null);
    setUser(null);
    setTrackInitialQuery('');
    setLoginBanner(null);
    setView('about');
  }

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900">
      <Navbar
        currentView={view}
        user={user}
        onNavigate={handleNavigate}
        onLogout={handleLogout}
      />

      <main className="flex-1">
        {view === 'about' && <AboutPage user={user} onNavigate={handleNavigate} />}

        {view === 'register' && (
          <RegisterPage
            onNavigate={handleNavigate}
            onRegistered={(email, message) => {
              setLoginPrefillEmail(email);
              setLoginBanner(message);
              setView('login');
            }}
          />
        )}

        {view === 'login' && (
          <LoginPage
            initialEmail={loginPrefillEmail}
            initialBanner={loginBanner}
            onNavigate={handleNavigate}
            onLoginSuccess={(nextToken, nextUser) => {
              setToken(nextToken);
              setUser(nextUser);
              setLoginBanner(null);
              setView('user-home');
            }}
          />
        )}

        {view === 'admin-login' && (
          <AdminLoginPage
            onNavigate={handleNavigate}
            onAdminLoginSuccess={(nextToken, nextAdmin) => {
              setToken(nextToken);
              setUser(nextAdmin);
              setView('admin-dashboard');
            }}
          />
        )}

        {view === 'user-home' && user?.role === 'user' && token && (
          <UserHomePage user={user} token={token} onNavigate={handleNavigate} />
        )}

        {view === 'report' && user?.role === 'user' && token && (
          <ReportComplaintPage
            token={token}
            onNavigate={handleNavigate}
            onTrackCreated={(code) => {
              setTrackInitialQuery(code);
              setView('track');
            }}
          />
        )}

        {view === 'track' && user?.role === 'user' && token && (
          <TrackComplaintPage token={token} initialQuery={trackInitialQuery} />
        )}

        {view === 'my-complaints' && user?.role === 'user' && token && (
          <MyComplaintsPage token={token} onNavigate={handleNavigate} />
        )}

        {view === 'profile' && user?.role === 'user' && token && (
          <ProfilePage
            user={user}
            token={token}
            onProfileUpdated={(nextToken, nextUser) => {
              setToken(nextToken);
              setUser(nextUser);
            }}
          />
        )}

        {view === 'admin-dashboard' && user?.role === 'admin' && token && (
          <AdminDashboardPage admin={user} token={token} />
        )}
      </main>

      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-4 py-6 text-xs text-slate-500 sm:flex-row sm:px-6 lg:px-8">
          <p>
            CivicLight · Smart Streetlight Fault Reporting &amp; Monitoring System
          </p>
          <div className="flex items-center gap-5">
            <button
              type="button"
              onClick={() => handleNavigate('about')}
              className="hover:text-navy-900"
            >
              About System
            </button>
            {!user && (
              <>
                <button
                  type="button"
                  onClick={() => handleNavigate('login')}
                  className="hover:text-navy-900"
                >
                  Citizen Login
                </button>
                <button
                  type="button"
                  onClick={() => handleNavigate('admin-login')}
                  className="hover:text-navy-900"
                >
                  Admin Portal
                </button>
              </>
            )}
          </div>
        </div>
      </footer>
    </div>
  );
}
