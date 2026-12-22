import React, { useState, useEffect, useCallback } from 'react';
import {
  ShieldCheck,
  ShieldAlert,
  Lock,
  ArrowLeft,
  AlertCircle,
  CheckCircle2,
  LogOut,
  ExternalLink,
  User as UserIcon,
  Mail,
  Eye,
  EyeOff,
  KeyRound
} from 'lucide-react';
import { useApp } from '../../context/AppContext.tsx';
import {
  isAdminAuthorized,
  isRunningInIframe,
  signInWithGoogle,
  checkOAuthProviders,
  getOAuthAuthorizationUrl,
  getServerAdminAuthStatus,
  setupServerAdminCredentials,
  loginWithServerAdminCredentials,
  sendUserPasswordReset,
  OAuthProviderKey,
  OAuthProviderStatus,
  ServerAdminAuthStatus
} from '../../services/authService.ts';

interface AdminGmailGateProps {
  onBackToStore: () => void;
}

type LoginTab = 'username' | 'email';

const GoogleIcon = () => (
  <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
    <path
      fill="#4285F4"
      d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
    />
    <path
      fill="#34A853"
      d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
    />
    <path
      fill="#FBBC05"
      d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
    />
    <path
      fill="#EA4335"
      d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
    />
  </svg>
);

export const AdminGmailGate: React.FC<AdminGmailGateProps> = ({ onBackToStore }) => {
  const { currentUser, loginStaff, loginWithCredentials, logoutStaff } = useApp();

  const [inIframe] = useState<boolean>(() => isRunningInIframe());
  const [authStatus, setAuthStatus] = useState<ServerAdminAuthStatus | null>(null);
  const [tab, setTab] = useState<LoginTab>('username');

  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [providers, setProviders] = useState<OAuthProviderStatus | null>(null);
  const [oauthUrls, setOauthUrls] = useState<Partial<Record<OAuthProviderKey, string>>>({});
  const [activeProvider, setActiveProvider] = useState<OAuthProviderKey | null>(null);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  const loadProviderState = useCallback(async () => {
    const status = await checkOAuthProviders();
    setProviders(status);

    if (inIframe && status.google) {
      const url = await getOAuthAuthorizationUrl('google', { redirectToAdmin: true });
      setOauthUrls(url ? { google: url } : {});
    }
  }, [inIframe]);

  useEffect(() => {
    let active = true;
    getServerAdminAuthStatus().then((status) => {
      if (!active) return;
      setAuthStatus(status);
      if (status.source === 'unavailable') {
        setTab('email');
      }
    });
    loadProviderState();
    return () => {
      active = false;
    };
  }, [loadProviderState]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const searchParams = new URLSearchParams(window.location.search);
    const hashStr = window.location.hash.startsWith('#') ? window.location.hash.slice(1) : '';
    const hashQuery = hashStr.includes('?') ? hashStr.slice(hashStr.indexOf('?') + 1) : hashStr;
    const hashParams = new URLSearchParams(hashQuery);
    const oauthErr =
      searchParams.get('error_description') ||
      hashParams.get('error_description') ||
      searchParams.get('error') ||
      hashParams.get('error');
    if (oauthErr) {
      const decoded = decodeURIComponent(oauthErr.replace(/\+/g, ' '));
      const lower = decoded.toLowerCase();
      if (
        !lower.includes('not enabled') &&
        !lower.includes('unsupported provider') &&
        !lower.includes('validation_failed')
      ) {
        setError(decoded);
      }
      window.history.replaceState({}, '', `${window.location.pathname}#admin`);
    }
  }, []);

  const isUnauthorizedSignedInUser = Boolean(currentUser && !isAdminAuthorized(currentUser));
  const isFirstRunSetup = authStatus?.source === 'none';
  const serverApiUnavailable = authStatus?.source === 'unavailable';

  const handleUsernameFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setInfo('');

    const cleanUser = username.trim().toLowerCase();
    if (!cleanUser || !password) {
      setError('Please enter your admin username and password.');
      return;
    }

    setSubmitting(true);
    const res = isFirstRunSetup
      ? await setupServerAdminCredentials(cleanUser, password)
      : await loginWithServerAdminCredentials(cleanUser, password);
    setSubmitting(false);

    if (!res.success || !res.user || !res.token) {
      if (res.apiUnavailable) {
        setAuthStatus({ configured: false, source: 'unavailable' });
        setTab('email');
      } else if ('needsSetup' in res && res.needsSetup) {
        setAuthStatus({ configured: false, source: 'none' });
      }
      setError(res.error || 'Invalid username or password.');
      return;
    }

    setPassword('');
    loginStaff(res.user, res.token);
  };

  const handleEmailFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setInfo('');

    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes('@') || !password) {
      setError('Please enter your authorized admin email address and password.');
      return;
    }

    setSubmitting(true);
    const res = await loginWithCredentials(cleanEmail, password);
    setSubmitting(false);

    if (!res.success || !res.user) {
      setError(res.error || 'Invalid email or password.');
      return;
    }

    setPassword('');
    if (!isAdminAuthorized(res.user)) {
      setError('Access denied. This account is not authorized to access the Admin Dashboard.');
    }
  };

  const handleForgotPassword = async () => {
    setError('');
    setInfo('');
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      setError('Enter your registered admin email address first.');
      return;
    }
    setSubmitting(true);
    const res = await sendUserPasswordReset(cleanEmail, { redirectToAdmin: true });
    setSubmitting(false);
    if (res.success) {
      setInfo(`Password reset link sent to ${cleanEmail}. Check your inbox.`);
    } else {
      setError(res.error || 'Could not send password reset email.');
    }
  };

  const handleOAuthSignIn = async (provider: OAuthProviderKey) => {
    setError('');
    setInfo('');
    setActiveProvider(provider);
    const res = await signInWithGoogle({ redirectToAdmin: true });
    if (!res.success) {
      setActiveProvider(null);
      if (res.isIframeBlocked && res.oauthUrl) {
        setOauthUrls((prev) => ({ ...prev, [provider]: res.oauthUrl }));
      } else if (res.isSupabaseConsoleInstructionNeeded) {
        setProviders({ google: false });
      } else if (res.error) {
        setError(res.error);
      }
    }
  };

  const handleSignOut = async () => {
    setError('');
    setInfo('');
    setPassword('');
    await logoutStaff();
  };

  const renderProviderButton = (
    provider: OAuthProviderKey,
    label: string,
    connectingLabel: string,
    className: string,
    icon: React.ReactNode
  ) => {
    const enabled = Boolean(providers?.[provider]);
    const preparedUrl = oauthUrls[provider];

    if (inIframe && enabled && preparedUrl) {
      return (
        <a
          href={preparedUrl}
          target="_blank"
          rel="noopener noreferrer"
          className={className}
        >
          {icon}
          <span>{label}</span>
          <ExternalLink className="w-3.5 h-3.5 opacity-60" />
        </a>
      );
    }

    return (
      <button
        type="button"
        onClick={() => handleOAuthSignIn(provider)}
        disabled={activeProvider !== null || submitting}
        className={className}
      >
        {icon}
        <span>{activeProvider === provider ? connectingLabel : label}</span>
      </button>
    );
  };

  const hasEnabledOAuth = Boolean(providers?.google);

  return (
    <div className="min-h-screen bg-[#070D18] text-slate-100 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-[#0D1524] border border-[#233554] rounded-2xl shadow-2xl p-6 sm:p-8 space-y-6">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onBackToStore}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-300 hover:text-white bg-[#142033] hover:bg-[#1E2E48] px-3 py-1.5 rounded-lg transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Store</span>
          </button>

          <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-emerald-300 bg-emerald-950/60 border border-emerald-800 px-2.5 py-1 rounded-full">
            <Lock className="w-3 h-3" />
            <span>Protected Area</span>
          </span>
        </div>

        {/* Access Denied Screen for Normal Customers or Deactivated Accounts */}
        {isUnauthorizedSignedInUser && currentUser ? (
          <div className="space-y-5">
            <div className="text-center space-y-2.5">
              <div className="w-14 h-14 rounded-2xl bg-rose-500/15 border border-rose-500/30 text-rose-400 flex items-center justify-center mx-auto">
                <ShieldAlert className="w-7 h-7" />
              </div>
              <h2 className="text-xl font-extrabold text-white">Access Denied</h2>
              <p className="text-xs text-slate-400 leading-relaxed">
                This admin dashboard is restricted to authorized Atlas Store administrators only.
              </p>
            </div>

            <div className="p-4 rounded-xl bg-[#080E1A] border border-rose-900/60 text-xs space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-slate-400">Signed in as</span>
                <span className="uppercase font-mono text-[10px] px-2 py-0.5 rounded bg-rose-950 text-rose-300 border border-rose-800 font-bold">
                  {currentUser.isActive === false ? 'disabled' : currentUser.role}
                </span>
              </div>
              <div className="font-mono text-white truncate">{currentUser.email}</div>
            </div>

            <div className="space-y-2.5">
              <button
                type="button"
                onClick={handleSignOut}
                className="w-full py-2.5 px-4 rounded-xl bg-[#FF5000] hover:bg-[#E04700] text-white font-bold text-xs transition-colors flex items-center justify-center gap-2 cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                <span>Sign Out &amp; Switch Account</span>
              </button>
              <button
                type="button"
                onClick={onBackToStore}
                className="w-full py-2.5 px-4 rounded-xl bg-[#16233B] hover:bg-[#1E2E48] text-slate-200 font-semibold text-xs transition-colors cursor-pointer"
              >
                Return to Atlas Storefront
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-5">
            <div className="text-center space-y-2">
              <div className="w-14 h-14 rounded-2xl bg-[#FF5000]/15 border border-[#FF5000]/30 text-[#FF5000] flex items-center justify-center mx-auto">
                <ShieldCheck className="w-7 h-7" />
              </div>
              <h2 className="text-xl font-extrabold text-white">
                {tab === 'username' && isFirstRunSetup
                  ? 'Set Up Admin Login'
                  : 'Atlas Store Admin Login'}
              </h2>
              <p className="text-xs text-slate-400 leading-relaxed">
                {tab === 'username'
                  ? isFirstRunSetup
                    ? 'First-time setup: create your admin username and password now to unlock the dashboard.'
                    : 'Sign in with your admin username and password to manage Atlas Store.'
                  : 'Sign in with your authorized Supabase email and password to manage Atlas Store.'}
              </p>
            </div>

            {!serverApiUnavailable && authStatus !== null && (
              <div className="flex rounded-xl bg-[#080E1A] p-1 border border-[#1E2E48] text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setTab('username');
                    setError('');
                    setInfo('');
                  }}
                  className={`flex-1 py-1.5 rounded-lg font-bold transition-colors cursor-pointer ${
                    tab === 'username'
                      ? 'bg-[#FF5000] text-white'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {isFirstRunSetup ? 'Set Up Admin' : 'Username Login'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTab('email');
                    setError('');
                    setInfo('');
                  }}
                  className={`flex-1 py-1.5 rounded-lg font-bold transition-colors cursor-pointer ${
                    tab === 'email'
                      ? 'bg-[#FF5000] text-white'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Email Login
                </button>
              </div>
            )}

            {info && (
              <div className="p-3 rounded-xl bg-emerald-950/80 border border-emerald-700 text-emerald-200 text-xs flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                <span>{info}</span>
              </div>
            )}

            {error && (
              <div className="p-3 rounded-xl bg-rose-950/80 border border-rose-800 text-rose-200 text-xs flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            {tab === 'username' && !serverApiUnavailable ? (
              <form onSubmit={handleUsernameFormSubmit} className="space-y-4 text-xs">
                <div>
                  <label htmlFor="admin-username" className="block text-slate-300 font-semibold mb-1.5">
                    Admin Username
                  </label>
                  <div className="relative">
                    <UserIcon className="w-4 h-4 text-slate-500 absolute left-3 top-2.5" />
                    <input
                      id="admin-username"
                      type="text"
                      required
                      autoComplete="username"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder="wamamaye"
                      className="w-full pl-9 pr-3 py-2.5 bg-[#080E1A] border border-[#233554] rounded-xl text-white placeholder-slate-500 focus:outline-none focus:border-[#FF5000]"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="admin-password" className="block text-slate-300 font-semibold mb-1.5">
                    {isFirstRunSetup ? 'Create Admin Password' : 'Password'}
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-500 absolute left-3 top-2.5" />
                    <input
                      id="admin-password"
                      type={showPassword ? 'text' : 'password'}
                      required
                      autoComplete={isFirstRunSetup ? 'new-password' : 'current-password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder={isFirstRunSetup ? 'Choose a password' : 'Enter password'}
                      className="w-full pl-9 pr-10 py-2.5 bg-[#080E1A] border border-[#233554] rounded-xl text-white placeholder-slate-500 focus:outline-none focus:border-[#FF5000]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      className="absolute right-3 top-2.5 text-slate-500 hover:text-white cursor-pointer"
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submitting || authStatus === null}
                  className="w-full py-3 rounded-xl bg-[#FF5000] hover:bg-[#E04700] text-white font-extrabold text-xs transition-colors flex items-center justify-center gap-2 shadow-md cursor-pointer disabled:opacity-50"
                >
                  <KeyRound className="w-4 h-4" />
                  <span>
                    {submitting
                      ? isFirstRunSetup
                        ? 'Saving Admin Account...'
                        : 'Signing In...'
                      : authStatus === null
                      ? 'Checking...'
                      : isFirstRunSetup
                      ? 'Save & Open Admin Panel'
                      : 'Sign In to Admin Panel'}
                  </span>
                </button>
              </form>
            ) : (
              <form onSubmit={handleEmailFormSubmit} className="space-y-4 text-xs">
                <div>
                  <label htmlFor="admin-email" className="block text-slate-300 font-semibold mb-1.5">
                    Admin Email
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-slate-500 absolute left-3 top-2.5" />
                    <input
                      id="admin-email"
                      type="email"
                      required
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="atlasstoreltd@gmail.com"
                      className="w-full pl-9 pr-3 py-2.5 bg-[#080E1A] border border-[#233554] rounded-xl text-white placeholder-slate-500 focus:outline-none focus:border-[#FF5000]"
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label htmlFor="admin-email-password" className="text-slate-300 font-semibold">
                      Password
                    </label>
                    <button
                      type="button"
                      onClick={handleForgotPassword}
                      disabled={submitting}
                      className="text-[11px] text-[#FF5000] hover:underline cursor-pointer"
                    >
                      Forgot password?
                    </button>
                  </div>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-500 absolute left-3 top-2.5" />
                    <input
                      id="admin-email-password"
                      type={showPassword ? 'text' : 'password'}
                      required
                      autoComplete="current-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter password"
                      className="w-full pl-9 pr-10 py-2.5 bg-[#080E1A] border border-[#233554] rounded-xl text-white placeholder-slate-500 focus:outline-none focus:border-[#FF5000]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      className="absolute right-3 top-2.5 text-slate-500 hover:text-white cursor-pointer"
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-3 rounded-xl bg-[#FF5000] hover:bg-[#E04700] text-white font-extrabold text-xs transition-colors flex items-center justify-center gap-2 shadow-md cursor-pointer disabled:opacity-50"
                >
                  <KeyRound className="w-4 h-4" />
                  <span>{submitting ? 'Signing In...' : 'Sign In to Admin Panel'}</span>
                </button>
              </form>
            )}

            {hasEnabledOAuth && (
              <div className="space-y-3 pt-1">
                <div className="relative flex items-center">
                  <div className="flex-grow border-t border-[#1E2E48]" />
                  <span className="px-3 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                    Or Continue With
                  </span>
                  <div className="flex-grow border-t border-[#1E2E48]" />
                </div>

                <div className="space-y-2">
                  {providers?.google &&
                    renderProviderButton(
                      'google',
                      'Continue with Google (Gmail)',
                      'Connecting to Google...',
                      'w-full py-2.5 px-4 rounded-xl bg-white hover:bg-slate-100 text-slate-900 font-bold text-xs transition-colors flex items-center justify-center gap-2.5 shadow-sm cursor-pointer disabled:opacity-60',
                      <GoogleIcon />
                    )}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
