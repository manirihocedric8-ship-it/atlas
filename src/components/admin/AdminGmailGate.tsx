import React, { useState, useEffect, useCallback } from 'react';
import {
  ShieldCheck,
  ShieldAlert,
  Lock,
  ArrowLeft,
  AlertCircle,
  LogOut,
  ExternalLink,
  User as UserIcon,
  Eye,
  EyeOff,
  KeyRound,
  Copy,
  Check,
  RefreshCw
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
  OAuthProviderKey,
  OAuthProviderStatus,
  ServerAdminAuthStatus,
  SUPABASE_AUTH_PROVIDERS_URL,
  SUPABASE_AUTH_URL_CONFIG_URL,
  SUPABASE_OAUTH_CALLBACK_URL
} from '../../services/authService.ts';

interface AdminGmailGateProps {
  onBackToStore: () => void;
}

type LoginTab = 'username' | 'gmail';

const GoogleIcon = () => (
  <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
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
  const { currentUser, loginStaff, logoutStaff } = useApp();

  const [inIframe] = useState<boolean>(() => isRunningInIframe());
  const [authStatus, setAuthStatus] = useState<ServerAdminAuthStatus | null>(null);
  const [tab, setTab] = useState<LoginTab>('username');

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [providers, setProviders] = useState<OAuthProviderStatus | null>(null);
  const [oauthUrls, setOauthUrls] = useState<Partial<Record<OAuthProviderKey, string>>>({});
  const [checkingGoogle, setCheckingGoogle] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [copiedCallback, setCopiedCallback] = useState(false);
  const [error, setError] = useState('');

  const loadProviderState = useCallback(async () => {
    const status = await checkOAuthProviders();
    setProviders(status);

    if (inIframe && status.google) {
      const url = await getOAuthAuthorizationUrl('google', { redirectToAdmin: true });
      setOauthUrls(url ? { google: url } : {});
    }
    return status;
  }, [inIframe]);

  const verifyGoogleProvider = useCallback(async () => {
    setCheckingGoogle(true);
    await loadProviderState();
    setCheckingGoogle(false);
  }, [loadProviderState]);

  useEffect(() => {
    let active = true;
    getServerAdminAuthStatus().then((status) => {
      if (!active) return;
      setAuthStatus(status);
      if (status.source === 'unavailable') {
        setTab('gmail');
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
        setTab('gmail');
      } else if ('needsSetup' in res && res.needsSetup) {
        setAuthStatus({ configured: false, source: 'none' });
      }
      setError(res.error || 'Invalid username or password.');
      return;
    }

    setPassword('');
    loginStaff(res.user, res.token);
  };

  const handleGmailSignIn = async () => {
    setError('');
    setGoogleLoading(true);
    const res = await signInWithGoogle({ redirectToAdmin: true });
    if (!res.success) {
      setGoogleLoading(false);
      if (res.isIframeBlocked && res.oauthUrl) {
        setOauthUrls({ google: res.oauthUrl });
      } else if (res.isSupabaseConsoleInstructionNeeded) {
        setProviders({ google: false });
      } else if (res.error) {
        setError(res.error);
      }
    }
  };

  const handleCopyCallback = async () => {
    try {
      await navigator.clipboard.writeText(SUPABASE_OAUTH_CALLBACK_URL);
      setCopiedCallback(true);
      setTimeout(() => setCopiedCallback(false), 2000);
    } catch {
      // Clipboard blocked in iframe — user can still select manually
    }
  };

  const handleSignOut = async () => {
    setError('');
    setPassword('');
    await logoutStaff();
  };

  const renderGmailButton = () => {
    const enabled = Boolean(providers?.google);
    const preparedUrl = oauthUrls.google;
    const className =
      'w-full py-3 px-4 rounded-xl bg-white hover:bg-slate-100 text-slate-900 font-bold text-sm transition-colors flex items-center justify-center gap-3 shadow-md cursor-pointer disabled:opacity-60';

    if (inIframe && enabled && preparedUrl) {
      return (
        <a
          href={preparedUrl}
          target="_blank"
          rel="noopener noreferrer"
          className={className}
        >
          <GoogleIcon />
          <span>Continue with Gmail (Google)</span>
          <ExternalLink className="w-3.5 h-3.5 opacity-60" />
        </a>
      );
    }

    return (
      <button
        type="button"
        onClick={handleGmailSignIn}
        disabled={googleLoading || checkingGoogle || providers === null}
        className={className}
      >
        <GoogleIcon />
        <span>
          {googleLoading
            ? 'Connecting to Gmail...'
            : providers === null
            ? 'Checking Gmail Sign-In...'
            : 'Continue with Gmail (Google)'}
        </span>
      </button>
    );
  };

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
                  : 'Sign in with your authorized Gmail (Google) account to manage Atlas Store.'}
              </p>
            </div>

            {!serverApiUnavailable && authStatus !== null && (
              <div className="flex rounded-xl bg-[#080E1A] p-1 border border-[#1E2E48] text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setTab('username');
                    setError('');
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
                    setTab('gmail');
                    setError('');
                  }}
                  className={`flex-1 py-1.5 rounded-lg font-bold transition-colors cursor-pointer ${
                    tab === 'gmail'
                      ? 'bg-[#FF5000] text-white'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Gmail Login
                </button>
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
              <div className="space-y-4">
                {renderGmailButton()}

                {inIframe && providers?.google && (
                  <p className="text-center text-[11px] text-slate-400 leading-relaxed">
                    Gmail sign-in opens in a new browser tab because Google blocks embedded preview frames.
                  </p>
                )}

                {providers?.google === false && (
                  <div className="p-4 rounded-xl bg-amber-950/50 border border-amber-700/70 text-amber-100 text-[11px] space-y-2.5 leading-relaxed">
                    <div className="font-bold text-amber-300 text-xs">
                      Turn on Google (Gmail) Sign-In in Supabase
                    </div>
                    <ol className="list-decimal list-inside space-y-1.5 text-amber-100/90">
                      <li>
                        Open{' '}
                        <a
                          href={SUPABASE_AUTH_PROVIDERS_URL}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-bold text-amber-300 underline inline-flex items-center gap-0.5"
                        >
                          Supabase Providers
                          <ExternalLink className="w-3 h-3" />
                        </a>{' '}
                        and toggle <strong>Google</strong> ON.
                      </li>
                      <li>
                        Paste your Google Cloud OAuth <strong>Client ID</strong> &amp;{' '}
                        <strong>Client Secret</strong>, and add this Callback URL in Google Cloud:
                        <div className="mt-1 flex items-center gap-1.5 bg-[#080E1A] border border-amber-800/70 rounded-lg px-2 py-1.5">
                          <code className="font-mono text-[10px] text-amber-200 truncate flex-1">
                            {SUPABASE_OAUTH_CALLBACK_URL}
                          </code>
                          <button
                            type="button"
                            onClick={handleCopyCallback}
                            className="shrink-0 text-amber-300 hover:text-white cursor-pointer"
                            aria-label="Copy callback URL"
                          >
                            {copiedCallback ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                          </button>
                        </div>
                      </li>
                      <li>
                        Add <span className="font-mono">https://atlastore.netlify.app/</span> and{' '}
                        <span className="font-mono">https://atlastore.netlify.app/?view=admin</span> in{' '}
                        <a
                          href={SUPABASE_AUTH_URL_CONFIG_URL}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-bold text-amber-300 underline inline-flex items-center gap-0.5"
                        >
                          URL Configuration
                          <ExternalLink className="w-3 h-3" />
                        </a>
                        .
                      </li>
                    </ol>
                    <button
                      type="button"
                      onClick={verifyGoogleProvider}
                      disabled={checkingGoogle}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-600/60 text-amber-200 font-bold text-[11px] cursor-pointer disabled:opacity-60"
                    >
                      <RefreshCw className={`w-3 h-3 ${checkingGoogle ? 'animate-spin' : ''}`} />
                      <span>{checkingGoogle ? 'Checking...' : 'I enabled it — Re-check now'}</span>
                    </button>
                  </div>
                )}

                <p className="text-center text-[11px] text-slate-500">
                  Only authorized admin Gmail accounts can access the Atlas Store dashboard.
                </p>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
