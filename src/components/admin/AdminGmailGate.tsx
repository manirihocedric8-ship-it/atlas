import React, { useState, useEffect } from 'react';
import {
  ShieldCheck,
  ShieldAlert,
  Lock,
  ArrowLeft,
  AlertCircle,
  LogOut,
  User as UserIcon,
  Eye,
  EyeOff,
  KeyRound,
  RefreshCw
} from 'lucide-react';
import { useApp } from '../../context/AppContext.tsx';
import {
  isAdminAuthorized,
  isStaticGithubPagesHost,
  getAdminApiBaseUrl,
  getServerAdminAuthStatus,
  setupServerAdminCredentials,
  loginWithServerAdminCredentials,
  type ServerAdminAuthStatus
} from '../../services/authService.ts';

interface AdminGmailGateProps {
  onBackToStore: () => void;
}

export const AdminGmailGate: React.FC<AdminGmailGateProps> = ({ onBackToStore }) => {
  const { currentUser, loginStaff, logoutStaff } = useApp();

  const [authStatus, setAuthStatus] = useState<ServerAdminAuthStatus | null>(null);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [retrying, setRetrying] = useState(false);
  const [error, setError] = useState('');

  const checkAuthStatus = async () => {
    setRetrying(true);
    setError('');
    const status = await getServerAdminAuthStatus();
    setAuthStatus(status);
    setRetrying(false);
  };

  useEffect(() => {
    let active = true;
    getServerAdminAuthStatus().then((status) => {
      if (active) setAuthStatus(status);
    });
    return () => {
      active = false;
    };
  }, []);

  const isUnauthorizedSignedInUser = Boolean(currentUser && !isAdminAuthorized(currentUser));
  const isFirstRunSetup = authStatus?.source === 'none';
  const apiUnavailable = authStatus?.source === 'unavailable';

  const handleSubmit = async (e: React.FormEvent) => {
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
        setAuthStatus({ configured: false, source: 'unavailable', reason: res.reason });
      } else if ('needsSetup' in res && res.needsSetup) {
        setAuthStatus({ configured: false, source: 'none' });
      }
      setError(res.error || 'Invalid username or password.');
      return;
    }

    setPassword('');
    loginStaff(res.user, res.token);
  };

  const handleSignOut = async () => {
    setError('');
    setPassword('');
    await logoutStaff();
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
              <div className="font-mono text-white truncate">{currentUser.username || currentUser.email}</div>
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
              <h2 className="text-[22px] sm:text-xl font-extrabold text-white">
                {!apiUnavailable && isFirstRunSetup
                  ? 'Set Up Admin Login'
                  : 'Atlas Store Admin Login'}
              </h2>
              <p className="text-[14px] sm:text-xs text-slate-400 leading-relaxed">
                {apiUnavailable
                  ? 'The admin login function is not reachable right now.'
                  : isFirstRunSetup
                  ? 'First-time setup: enter your admin username and password once to lock and unlock the dashboard.'
                  : 'Sign in with your admin username and password to manage Atlas Store.'}
              </p>
            </div>

            {error && (
              <div className="p-3 rounded-xl bg-rose-950/80 border border-rose-800 text-rose-200 text-xs flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            {apiUnavailable ? (
              <div className="space-y-3">
                <div className="p-4 rounded-xl bg-amber-950/50 border border-amber-700/70 text-amber-100 text-xs leading-relaxed space-y-1.5">
                  {authStatus?.reason === 'html_fallback' || authStatus?.reason === 'not_found' ? (
                    isStaticGithubPagesHost() && !getAdminApiBaseUrl() ? (
                      <>
                        <p>
                          GitHub Pages hosts static storefront files only, so admin login (<span className="font-mono">/api/admin/*</span>) is not running on this address.
                        </p>
                        <p className="text-amber-200/80">
                          Open the admin panel on your Vercel or Netlify deployment, or set <span className="font-mono">VITE_API_BASE_URL</span> in GitHub Actions secrets to connect this domain to it.
                        </p>
                      </>
                    ) : (
                      <>
                        <p>
                          This link is serving the site without the admin login API functions active yet.
                        </p>
                        <p className="text-amber-200/80">
                          Deploy the latest code (including <span className="font-mono">api/handler.ts</span> for Vercel or <span className="font-mono">netlify/functions</span> for Netlify), or retry after the deploy finishes.
                        </p>
                      </>
                    )
                  ) : authStatus?.reason === 'server_error' ? (
                    <>
                      <p>
                        The admin login function (<span className="font-mono">/api/admin/*</span>) returned a server error
                        {authStatus.statusCode ? ` (HTTP ${authStatus.statusCode})` : ''}.
                      </p>
                      <p className="text-amber-200/80">
                        Redeploy the latest code with your host&apos;s server functions updated, then press Retry Connection.
                      </p>
                    </>
                  ) : (
                    <p>
                      Could not connect to the admin login function (<span className="font-mono">/api/admin/*</span>). Check your internet connection or host settings and retry.
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={checkAuthStatus}
                  disabled={retrying}
                  className="w-full py-2.5 px-4 rounded-xl bg-[#FF5000] hover:bg-[#E04700] text-white font-bold text-xs transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  <RefreshCw className={`w-4 h-4 ${retrying ? 'animate-spin' : ''}`} />
                  <span>{retrying ? 'Checking Connection...' : 'Retry Connection'}</span>
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4 text-[14px] sm:text-xs">
                <div>
                  <label htmlFor="admin-username" className="block text-slate-300 font-semibold mb-1.5">
                    Admin Username
                  </label>
                  <div className="relative">
                    <UserIcon className="w-4 h-4 text-slate-500 absolute left-3 top-3 sm:top-2.5" />
                    <input
                      id="admin-username"
                      type="text"
                      required
                      autoComplete="username"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder="wamamaye"
                      className="w-full min-h-[44px] sm:min-h-0 pl-9 pr-3 py-2.5 bg-[#080E1A] border border-[#233554] rounded-xl text-base sm:text-xs text-white placeholder-slate-500 focus:outline-none focus:border-[#FF5000]"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="admin-password" className="block text-slate-300 font-semibold mb-1.5">
                    {isFirstRunSetup ? 'Create Admin Password' : 'Password'}
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-500 absolute left-3 top-3 sm:top-2.5" />
                    <input
                      id="admin-password"
                      type={showPassword ? 'text' : 'password'}
                      required
                      autoComplete={isFirstRunSetup ? 'new-password' : 'current-password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder={isFirstRunSetup ? 'Choose your admin password' : 'Enter password'}
                      className="w-full min-h-[44px] sm:min-h-0 pl-9 pr-11 sm:pr-10 py-2.5 bg-[#080E1A] border border-[#233554] rounded-xl text-base sm:text-xs text-white placeholder-slate-500 focus:outline-none focus:border-[#FF5000]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      className="absolute right-2 sm:right-3 top-1/2 -translate-y-1/2 p-1.5 sm:p-0 text-slate-500 hover:text-white cursor-pointer"
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submitting || authStatus === null}
                  className="w-full min-h-[48px] sm:min-h-0 py-3.5 sm:py-3 rounded-xl bg-[#FF5000] hover:bg-[#E04700] text-white font-extrabold text-[15px] sm:text-xs transition-colors flex items-center justify-center gap-2 shadow-md cursor-pointer disabled:opacity-50"
                >
                  <KeyRound className="w-4 h-4" />
                  <span>
                    {submitting
                      ? isFirstRunSetup
                        ? 'Saving Admin Login...'
                        : 'Signing In...'
                      : authStatus === null
                      ? 'Checking...'
                      : isFirstRunSetup
                      ? 'Save & Open Admin Panel'
                      : 'Sign In to Admin Panel'}
                  </span>
                </button>
              </form>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
