import React, { useState, useEffect } from 'react';
import {
  X,
  Lock,
  User,
  Shield,
  KeyRound,
  LogOut,
  AlertCircle,
  Eye,
  EyeOff,
  RefreshCw
} from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import {
  isAdminAuthorized,
  isStaticGithubPagesHost,
  getAdminApiBaseUrl,
  getServerAdminAuthStatus,
  setupServerAdminCredentials,
  loginWithServerAdminCredentials,
  type ServerAdminAuthStatus
} from '../services/authService.ts';

interface StaffLoginModalProps {
  onOpenDashboard: () => void;
}

export const StaffLoginModal: React.FC<StaffLoginModalProps> = ({ onOpenDashboard }) => {
  const {
    isStaffModalOpen,
    setIsStaffModalOpen,
    currentUser,
    authToken,
    loginStaff,
    logoutStaff
  } = useApp();

  const [authStatus, setAuthStatus] = useState<ServerAdminAuthStatus | null>(null);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [retrying, setRetrying] = useState(false);

  const checkAuthStatus = async () => {
    setRetrying(true);
    setError('');
    const status = await getServerAdminAuthStatus();
    setAuthStatus(status);
    setRetrying(false);
  };

  useEffect(() => {
    if (!isStaffModalOpen) return;
    let active = true;
    getServerAdminAuthStatus().then((status) => {
      if (active) setAuthStatus(status);
    });
    return () => {
      active = false;
    };
  }, [isStaffModalOpen]);

  if (!isStaffModalOpen) return null;

  const isFirstRunSetup = authStatus?.source === 'none';
  const apiUnavailable = authStatus?.source === 'unavailable';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const cleanUser = username.trim().toLowerCase();
    if (!cleanUser || !password) {
      setError('Please enter your username and password.');
      return;
    }

    setLoading(true);
    const res = isFirstRunSetup
      ? await setupServerAdminCredentials(cleanUser, password)
      : await loginWithServerAdminCredentials(cleanUser, password);
    setLoading(false);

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
    setIsStaffModalOpen(false);
    if (isAdminAuthorized(res.user)) {
      onOpenDashboard();
    }
  };

  const handleSignOut = async () => {
    await logoutStaff();
    setPassword('');
    setError('');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start sm:items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-xs overflow-y-auto">
      <div className="relative w-full max-w-md bg-[#111111] border border-[#2A2A2A] rounded-2xl shadow-2xl overflow-hidden p-5 sm:p-6 text-white space-y-5 my-4 sm:my-8">
        <div className="flex items-center justify-between pb-3 border-b border-[#262626]">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-[#DC2626]/20 border border-[#DC2626]/40 text-[#DC2626] flex items-center justify-center">
              <Shield className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-extrabold text-base leading-tight">
                {!apiUnavailable && isFirstRunSetup ? 'Set Up Admin Login' : 'Admin Sign-In'}
              </h3>
              <p className="text-[11px] text-slate-400">Username &amp; password</p>
            </div>
          </div>
          <button
            onClick={() => setIsStaffModalOpen(false)}
            className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-[#1C1C1C] transition-colors cursor-pointer"
            aria-label="Close sign-in modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {currentUser ? (
          <div className="space-y-4">
            <div className="p-4 rounded-xl bg-[#171717] border border-[#262626] space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs text-slate-400">Signed In</span>
                <span className="text-[10px] font-black uppercase tracking-wider text-[#DC2626] bg-[#DC2626]/10 px-2 py-0.5 rounded border border-[#DC2626]/30">
                  {currentUser.role}
                </span>
              </div>
              <div className="font-bold text-white text-base">{currentUser.fullName}</div>
              <div className="text-xs text-slate-400 font-mono flex items-center gap-1.5">
                <User className="w-3.5 h-3.5 text-slate-500" />
                <span>{currentUser.username || currentUser.email}</span>
              </div>
            </div>

            <div className="space-y-2">
              {isAdminAuthorized(currentUser) && authToken && (
                <button
                  onClick={() => {
                    setIsStaffModalOpen(false);
                    onOpenDashboard();
                  }}
                  className="w-full py-2.5 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white font-bold text-xs transition-colors flex items-center justify-center gap-2 cursor-pointer shadow-sm"
                >
                  <Shield className="w-4 h-4" />
                  <span>Open Admin Dashboard</span>
                </button>
              )}

              <button
                onClick={handleSignOut}
                className="w-full py-2.5 rounded-xl bg-[#1C1C1C] hover:bg-[#262626] text-rose-300 border border-[#333333] font-semibold text-xs transition-colors flex items-center justify-center gap-2 cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                <span>Sign Out</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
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
                  className="w-full py-2.5 px-4 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white font-bold text-xs transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  <RefreshCw className={`w-4 h-4 ${retrying ? 'animate-spin' : ''}`} />
                  <span>{retrying ? 'Checking Connection...' : 'Retry Connection'}</span>
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4 sm:space-y-3.5 text-[14px] sm:text-xs">
                <div>
                  <label htmlFor="modal-admin-username" className="block text-slate-300 font-semibold mb-1.5 sm:mb-1">
                    Username
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-slate-500 absolute left-3 top-3 sm:top-2.5" />
                    <input
                      id="modal-admin-username"
                      type="text"
                      required
                      autoComplete="username"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder="wamamaye"
                      className="w-full min-h-[44px] sm:min-h-0 pl-9 pr-3 py-2.5 bg-[#0A0A0A] border border-[#2A2A2A] rounded-xl text-base sm:text-xs text-white placeholder-slate-500 focus:outline-none focus:border-[#DC2626]"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="modal-admin-password" className="block text-slate-300 font-semibold mb-1.5 sm:mb-1">
                    {isFirstRunSetup ? 'Create Password' : 'Password'}
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-500 absolute left-3 top-3 sm:top-2.5" />
                    <input
                      id="modal-admin-password"
                      type={showPassword ? 'text' : 'password'}
                      required
                      autoComplete={isFirstRunSetup ? 'new-password' : 'current-password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder={isFirstRunSetup ? 'Choose your admin password' : 'Enter password'}
                      className="w-full min-h-[44px] sm:min-h-0 pl-9 pr-11 sm:pr-10 py-2.5 bg-[#0A0A0A] border border-[#2A2A2A] rounded-xl text-base sm:text-xs text-white placeholder-slate-500 focus:outline-none focus:border-[#DC2626]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-2 sm:right-3 top-1/2 -translate-y-1/2 p-1.5 sm:p-0 text-slate-500 hover:text-white cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading || authStatus === null}
                  className="w-full min-h-[48px] sm:min-h-0 py-3 sm:py-2.5 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white font-extrabold text-[15px] sm:text-xs transition-all flex items-center justify-center gap-2 mt-2 cursor-pointer shadow-sm disabled:opacity-50"
                >
                  <KeyRound className="w-4 h-4" />
                  <span>
                    {loading
                      ? isFirstRunSetup
                        ? 'Saving...'
                        : 'Signing in...'
                      : authStatus === null
                      ? 'Checking...'
                      : isFirstRunSetup
                      ? 'Save & Open Admin Panel'
                      : 'Sign In'}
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
