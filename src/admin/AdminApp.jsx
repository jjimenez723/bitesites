// Admin console root.
//
// Loaded lazily from main.jsx so none of this — Firebase Auth, the console
// stylesheet, the charts — reaches a visitor to the marketing site.
//
// The gate below mirrors the role-specific shell for full admins, outbound
// managers, and focused outbound reps. Firestore rules and callables remain the
// security boundary; hiding a route is only a usability affordance.

import './legacy-styles';
import React, { useEffect, useState } from 'react';
import { Link, NavLink, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import {
  watchSession, signIn, signInWithGoogle, completeRedirectSignIn,
  signOutUser, resetPassword, friendlyAuthError
} from '../lib/auth';
import Overview from './Overview';
import Performance from './Performance';
import Finance from './Finance';
import Billing from './Billing';
import Leads from './Leads';
import Crm from './Crm';
import Conversations from './Conversations';
import Users from './Users';
import EmailStudio from './EmailStudio';
import OutboundCalls from './OutboundCalls';
import AppointmentCalendar from './outbound/AppointmentCalendar';
import OutboundExperiencePreview from './outbound/OutboundExperiencePreview';
import { FINANCE_OWNER_EMAILS } from './finance-seed';
import adminLogo from '../assets/bitesites-admin-logo.svg';
import './admin.css';
import './glass.css';

const Icon = ({ d }) => (
  <svg className="admin-nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor"
       strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={d} />
  </svg>
);

// The supplied BiteSites logo stays on a solid surface for dependable contrast
// throughout the dark console.
const AdminLogo = () => (
  <span className="admin-logo" aria-hidden="true">
    <img src={adminLogo} alt="" />
  </span>
);

const NAV = [
  { to: '/admin', end: true, label: 'Overview', icon: 'M3 13h4v8H3zM10 3h4v18h-4zM17 9h4v12h-4z' },
  { to: '/admin/performance', label: 'Performance', icon: 'M3 18l5-6 4 3 8-10M16 5h4v4' },
  { to: '/admin/finance', label: 'Finance', icon: 'M4 18V8m6 10V4m6 14v-6m4 6H2M17 5.5c0-1-1-1.5-2-1.5s-2 .5-2 1.5 1 1.5 2 1.5 2 .5 2 1.5S16 9 15 9s-2-.5-2-1.5' },
  { to: '/admin/billing', label: 'Billing', icon: 'M6 2h9l5 5v15H6zM15 2v5h5M9 12h8M9 16h8M9 8h3' },
  { to: '/admin/leads', label: 'Leads', icon: 'M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z' },
  { to: '/admin/crm', label: 'Fine Line CRM', icon: 'M3 4h18v4H3zM3 10h12v4H3zM3 16h8v4H3z' },
  { to: '/admin/conversations', label: 'Conversations', icon: 'M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z' },
  { to: '/admin/calendar', label: 'Calendar', icon: 'M8 2v4M16 2v4M3 10h18M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z' },
  { to: '/admin/outbound', label: 'Outbound Calls', icon: 'M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8.1 9.8a16 16 0 0 0 6 6l1.3-1.2a2 2 0 0 1 2.1-.5c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.8 2.1z' },
  { to: '/admin/email', label: 'Email', icon: 'M3 5h18v14H3zM3 6l9 7 9-7' },
  { to: '/admin/users', label: 'Users', icon: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75' }
];

// The official mark, inlined. An <img> to a Google CDN would be a third-party
// request on the login screen and the one asset whose failure to load is most
// likely to make the button look broken.
const GoogleMark = () => (
  <svg className="admin-google-mark" viewBox="0 0 18 18" aria-hidden="true">
    <path fill="#4285F4" d="M17.64 9.2c0-.64-.06-1.25-.16-1.84H9v3.48h4.84a4.14 4.14 0 0 1-1.8 2.72v2.26h2.91c1.7-1.57 2.69-3.88 2.69-6.62z" />
    <path fill="#34A853" d="M9 18c2.43 0 4.47-.8 5.96-2.18l-2.91-2.26c-.81.54-1.84.86-3.05.86-2.35 0-4.33-1.58-5.04-3.71H.96v2.33A9 9 0 0 0 9 18z" />
    <path fill="#FBBC05" d="M3.96 10.71a5.41 5.41 0 0 1 0-3.42V4.96H.96a9 9 0 0 0 0 8.08l3-2.33z" />
    <path fill="#EA4335" d="M9 3.58c1.32 0 2.51.45 3.44 1.35l2.58-2.59C13.46.89 11.43 0 9 0A9 9 0 0 0 .96 4.96l3 2.33C4.67 5.16 6.65 3.58 9 3.58z" />
  </svg>
);

// The soft colour fields the glass panels blur. Purely decorative.
const GlassBackdrop = () => (
  <div className="admin-backdrop" aria-hidden="true"><i /><i /><i /><i /></div>
);

function SignIn() {
  const [status, setStatus] = useState({ text: '', kind: '' });
  const [busy, setBusy] = useState(false);

  // Only fires on the redirect fallback. A failure there would otherwise drop
  // the user back here with no idea why nothing happened.
  useEffect(() => {
    completeRedirectSignIn().catch(error =>
      setStatus({ text: friendlyAuthError(error), kind: 'error' }));
  }, []);

  const submit = async event => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setStatus({ text: '', kind: '' });
    try {
      await signIn(form.get('email'), form.get('password'));
      // watchSession takes over from here and swaps this screen out.
    } catch (error) {
      setStatus({ text: friendlyAuthError(error), kind: 'error' });
      setBusy(false);
    }
  };

  const google = async () => {
    setBusy(true);
    setStatus({ text: '', kind: '' });
    try {
      await signInWithGoogle();
      // Popup: watchSession swaps this screen out. Redirect: we never get here.
    } catch (error) {
      setStatus({ text: friendlyAuthError(error), kind: 'error' });
      setBusy(false);
    }
  };

  const forgot = event => {
    const email = event.currentTarget.form?.email?.value;
    if (!email) return setStatus({ text: 'Enter your email first, then choose reset.', kind: 'error' });
    resetPassword(email)
      .then(result => setStatus({ text: result?.message || 'If that address has an account, a reset link is on its way.', kind: 'success' }))
      .catch(error => setStatus({ text: friendlyAuthError(error), kind: 'error' }));
  };

  return (
    <div className="bs-admin">
      <GlassBackdrop />
      <div className="admin-auth">
        <div className="admin-auth-card">
          <AdminLogo />
          <h1>Console</h1>
          <p>Sign in to see leads, conversations and site activity.</p>

          <button className="admin-google-btn" type="button" onClick={google} disabled={busy}>
            <GoogleMark />
            Continue with Google
          </button>
          <div className="admin-auth-or"><span>or</span></div>

          <form onSubmit={submit}>
            <label className="admin-field">
              <span>Email</span>
              <input name="email" type="email" required autoComplete="email" autoFocus />
            </label>
            <label className="admin-field">
              <span>Password</span>
              <input name="password" type="password" required autoComplete="current-password" />
            </label>
            <button className="admin-auth-submit" type="submit" disabled={busy}>
              {busy ? 'Signing in…' : 'Sign in'}
            </button>
            <button className="admin-auth-link" type="button" onClick={forgot}>
              Forgot your password?
            </button>
            <p className={`admin-auth-msg ${status.kind}`} aria-live="polite">{status.text}</p>
          </form>
          <Link className="admin-auth-back" to="/">← Back to homepage</Link>
        </div>
      </div>
    </div>
  );
}

function Denied() {
  return (
    <div className="bs-admin">
      <GlassBackdrop />
      <div className="admin-auth">
        <div className="admin-auth-card admin-denied">
          <AdminLogo />
          <p>
            Ooops! Maybe you're not supposed to be here, but if you are contact the
            administrator or try again from a different account. Thank you!
          </p>
          <button className="btn-admin" type="button" onClick={signOutUser}>Sign out</button>
        </div>
      </div>
    </div>
  );
}

function AuthenticatedAdminApp() {
  const [session, setSession] = useState({ user: null, role: '', profile: null, loading: true });

  useEffect(() => watchSession(setSession), []);

  if (session.loading) return <div className="admin-boot">Checking your session…</div>;
  if (!session.user) return <SignIn />;
  const staffRoles = ['admin', 'outbound_rep', 'outbound_manager'];
  if (!staffRoles.includes(session.role)) return <Denied />;
  return <AdminShell session={session} />;
}

function AdminShell({ session }) {
  const location = useLocation();
  const email = session.user.email || '';
  const name = session.profile?.displayName || session.user.displayName || email.split('@')[0];
  const initials = name.slice(0, 2).toUpperCase();
  const isAdminUser = session.role === 'admin';
  const canWriteFinance = isAdminUser && FINANCE_OWNER_EMAILS.includes(email.toLowerCase());
  const visibleNav = isAdminUser ? NAV : NAV.filter(item => item.to === '/admin/outbound');
  const roleLabel = session.role === 'outbound_manager' ? 'Outbound manager'
    : session.role === 'outbound_rep' ? 'Outbound rep' : 'Console';

  return (
    <div className="bs-admin">
      <GlassBackdrop />
      <a className="admin-skip" href="#admin-main">Skip to content</a>
      <div className="admin-shell">
        <aside className="admin-sidebar">
          <div className="admin-brand">
            <AdminLogo />
            <div>
              <strong>BiteSites</strong>
              <span>{roleLabel}</span>
            </div>
          </div>

          <nav className="admin-nav" aria-label="Workspace">
            <div className="admin-nav-label" aria-hidden="true">Workspace</div>
            {visibleNav.map(item => (
              <NavLink key={item.label} to={item.to} end={item.end}>
                <Icon d={item.icon} />
                {item.label}
              </NavLink>
            ))}
          </nav>

          <div className="admin-sidebar-foot">
            <div className="admin-account">
              <div className="admin-avatar">{initials}</div>
              <div className="admin-account-id">
                <strong>{name}</strong>
                <span title={email}>{email}</span>
              </div>
            </div>
            <button className="btn-admin admin-signout" type="button" onClick={signOutUser}>
              Sign out
            </button>
          </div>
        </aside>

        <main className="admin-main" id="admin-main" tabIndex={-1}>
          {/* Keyed by path so each page plays the fade-in when you switch. */}
          <div className="admin-page" key={location.pathname}>
          <Routes>
            {isAdminUser && <Route index element={<Overview />} />}
            {isAdminUser && <Route path="performance" element={<Performance />} />}
            {isAdminUser && <Route path="finance" element={<Finance canWrite={canWriteFinance} />} />}
            {isAdminUser && <Route path="billing" element={<Billing />} />}
            {isAdminUser && <Route path="leads" element={<Leads />} />}
            {isAdminUser && <Route path="crm" element={<Crm />} />}
            {isAdminUser && <Route path="conversations" element={<Conversations />} />}
            {isAdminUser && <Route path="calendar" element={<AppointmentCalendar canManage />} />}
            <Route path="outbound" element={<OutboundCalls role={session.role} currentUid={session.user.uid} />} />
            {isAdminUser && <Route path="email" element={<EmailStudio />} />}
            {isAdminUser && <Route path="users" element={<Users />} />}
            <Route path="*" element={<Navigate to={isAdminUser ? '/admin' : '/admin/outbound'} replace />} />
          </Routes>
          </div>
        </main>
      </div>
    </div>
  );
}

// Dev server only: open /admin?glass-preview (or ?glass-preview=rep) to see the console shell without
// signing in. Pages that read Firestore show their error or empty states.
// import.meta.env.DEV is false in production builds, so this never ships.
function devGlassPreview() {
  if (!import.meta.env.DEV) return false;
  try {
    const value = new URLSearchParams(window.location.search).get('glass-preview');
    if (value !== null) sessionStorage.setItem('bs-glass-preview', value === 'rep' ? 'rep' : '1');
    return sessionStorage.getItem('bs-glass-preview') || false;
  } catch { return false; }
}

export default function AdminApp() {
  if (import.meta.env.DEV && window.location.pathname === '/admin/outbound-preview') {
    return <OutboundExperiencePreview />;
  }
  const preview = import.meta.env.DEV && devGlassPreview();
  if (preview) {
    // ?glass-preview=rep shows the console as a sales rep sees it.
    return <AdminShell session={{ user: { uid: 'preview', email: 'preview@localhost' }, role: preview === 'rep' ? 'outbound_rep' : 'admin', profile: { displayName: 'Jon Arroyo' } }} />;
  }
  return <AuthenticatedAdminApp />;
}
