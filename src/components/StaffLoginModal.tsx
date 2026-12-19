import React, { useState, useEffect, useCallback } from 'react';
import {
  X,
  Mail,
  Shield,
  LogOut,
  AlertCircle,
  ArrowRight,
  ExternalLink,
  Phone,
  Copy,
  Check,
  RefreshCw
} from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import {
  isAdminAuthorized,
  isRunningInIframe,
  signInWithGoogle,
  signInWithGitHub,
  checkOAuthProviders,
  getOAuthAuthorizationUrl,
  OAuthProviderKey,
  OAuthProviderStatus,
  SUPABASE_AUTH_PROVIDERS_URL,
  SUPABASE_AUTH_URL_CONFIG_URL,
  SUPABASE_OAUTH_CALLBACK_URL
} from '../services/authService.ts';

interface StaffLoginModalProps {
  onOpenDashboard: () => void;
}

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

const GitHubIcon = () => (
  <svg className="w-5 h-5 shrink-0 fill-current" viewBox="0 0 24 24" aria-hidden="true">
    <path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0 0 24 12c0-6.63-5.37-12-12-12Z" />
  </svg>
);

export const StaffLoginModal: React.FC<StaffLoginModalProps> = ({ onOpenDashboard }) => {
  const {
    isStaffModalOpen,
    setIsStaffModalOpen,
    currentUser,
    authToken,
    logoutStaff
  } = useApp();

  const [inIframe] = useState<boolean>(() => isRunningInIframe());
  const [providers, setProviders] = useState<OAuthProviderStatus | null>(null);
  const [oauthUrls, setOauthUrls] = useState<Partial<Record<OAuthProviderKey, string>>>({});
  const [checking, setChecking] = useState(false);
  const [activeProvider, setActiveProvider] = useState<OAuthProviderKey | null>(null);
  const [copiedCallback, setCopiedCallback] = useState(false);
  const [error, setError] = useState('');

  const loadProviderState = useCallback(async () => {
    const status = await checkOAuthProviders();
    setProviders(status);

    if (inIframe) {
      const nextUrls: Partial<Record<OAuthProviderKey, string>> = {};
      await Promise.all(
        (['google', 'github'] as OAuthProviderKey[]).map(async (p) => {
          if (status[p]) {
            const url = await getOAuthAuthorizationUrl(p, { redirectToAdmin: false });
            if (url) nextUrls[p] = url;
          }
        })
      );
      setOauthUrls(nextUrls);
    }

    return status;
  }, [inIframe]);

  const verifyProviders = useCallback(async () => {
    setChecking(true);
    await loadProviderState();
    setChecking(false);
  }, [loadProviderState]);

  useEffect(() => {
    if (!isStaffModalOpen) return;
    let active = true;
    loadProviderState().then((status) => {
      if (active) setProviders(status);
    });
    return () => {
      active = false;
    };
  }, [isStaffModalOpen, loadProviderState]);

  if (!isStaffModalOpen) return null;

  const handleOAuthSignIn = async (provider: OAuthProviderKey) => {
    setError('');
    setActiveProvider(provider);
    const res =
      provider === 'github'
        ? await signInWithGitHub({ redirectToAdmin: false })
        : await signInWithGoogle({ redirectToAdmin: false });
    if (!res.success) {
      setActiveProvider(null);
      if (res.isIframeBlocked && res.oauthUrl) {
        setOauthUrls((prev) => ({ ...prev, [provider]: res.oauthUrl }));
      } else if (res.isSupabaseConsoleInstructionNeeded) {
        setProviders((prev) => ({
          google: prev?.google ?? false,
          github: prev?.github ?? false,
          [provider]: false
        }));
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
    await logoutStaff();
    setError('');
  };

  const missingProviders: string[] = [];
  if (providers && !providers.google) missingProviders.push('Google');
  if (providers && !providers.github) missingProviders.push('GitHub');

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
        disabled={activeProvider !== null || checking || providers === null}
        className={className}
      >
        {icon}
        <span>
          {activeProvider === provider
            ? connectingLabel
            : providers === null
            ? 'Checking Sign-In...'
            : label}
        </span>
      </button>
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-xs overflow-y-auto">
      <div className="relative w-full max-w-md bg-[#0D1524] border border-[#233554] rounded-2xl shadow-2xl overflow-hidden p-6 text-white space-y-5 my-8">
        {/* Modal Top Bar */}
        <div className="flex items-center justify-between pb-3 border-b border-[#1E2E48]">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-[#FF5000]/20 border border-[#FF5000]/40 text-[#FF5000] flex items-center justify-center">
              <Mail className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-extrabold text-base leading-tight">Atlas Store Account</h3>
              <p className="text-[11px] text-slate-400">Sign in with Google or GitHub</p>
            </div>
          </div>
          <button
            onClick={() => setIsStaffModalOpen(false)}
            className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-[#16233B] transition-colors cursor-pointer"
            aria-label="Close sign-in modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {currentUser ? (
          /* Active Logged-In User Profile */
          <div className="space-y-4">
            <div className="p-4 rounded-xl bg-[#101C30] border border-[#1E2E48] space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs text-slate-400">Signed In</span>
                <span className="text-[10px] font-black uppercase tracking-wider text-[#FF5000] bg-[#FF5000]/10 px-2 py-0.5 rounded border border-[#FF5000]/30">
                  {currentUser.role}
                </span>
              </div>
              <div className="font-bold text-white text-base">{currentUser.fullName}</div>
              <div className="text-xs text-slate-400 font-mono flex items-center gap-1.5">
                <Mail className="w-3.5 h-3.5 text-slate-500" />
                <span>{currentUser.email}</span>
              </div>
              {currentUser.phone && (
                <div className="text-xs text-slate-400 font-mono flex items-center gap-1.5">
                  <Phone className="w-3.5 h-3.5 text-slate-500" />
                  <span>{currentUser.phone}</span>
                </div>
              )}
            </div>

            <div className="space-y-2">
              {isAdminAuthorized(currentUser) && authToken && (
                <button
                  onClick={() => {
                    setIsStaffModalOpen(false);
                    onOpenDashboard();
                  }}
                  className="w-full py-2.5 rounded-xl bg-[#FF5000] hover:bg-[#E04700] text-white font-bold text-xs transition-colors flex items-center justify-center gap-2 cursor-pointer shadow-sm"
                >
                  <Shield className="w-4 h-4" />
                  <span>Open Admin Dashboard</span>
                </button>
              )}

              <button
                onClick={handleSignOut}
                className="w-full py-2.5 rounded-xl bg-[#16233B] hover:bg-[#1E2E48] text-rose-300 border border-[#2B3E60] font-semibold text-xs transition-colors flex items-center justify-center gap-2 cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                <span>Sign Out of Account</span>
              </button>
            </div>
          </div>
        ) : (
          /* OAuth Sign-In (Google & GitHub) */
          <div className="space-y-4">
            <p className="text-xs text-slate-400 leading-relaxed text-center">
              Choose your Google (Gmail) or GitHub account to sign in securely to Atlas Store.
            </p>

            {error && (
              <div className="p-3 rounded-xl bg-rose-950/80 border border-rose-800 text-rose-200 text-xs flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <div className="space-y-2.5">
              {renderProviderButton(
                'google',
                'Continue with Google (Gmail)',
                'Connecting to Google...',
                'w-full py-3 px-4 rounded-xl bg-white hover:bg-slate-100 text-slate-900 font-bold text-sm transition-colors flex items-center justify-center gap-3 shadow-md cursor-pointer disabled:opacity-60',
                <GoogleIcon />
              )}

              {renderProviderButton(
                'github',
                'Continue with GitHub',
                'Connecting to GitHub...',
                'w-full py-3 px-4 rounded-xl bg-[#24292F] hover:bg-[#1B1F24] border border-[#3B434D] text-white font-bold text-sm transition-colors flex items-center justify-center gap-3 shadow-md cursor-pointer disabled:opacity-60',
                <GitHubIcon />
              )}
            </div>

            {inIframe && (providers?.google || providers?.github) && (
              <p className="text-center text-[11px] text-slate-400 leading-relaxed">
                Sign-in opens in a new browser tab because GitHub and Google block embedded preview frames.
              </p>
            )}

            {missingProviders.length > 0 && (
              <div className="p-3.5 rounded-xl bg-amber-950/50 border border-amber-700/70 text-amber-100 text-[11px] space-y-2 leading-relaxed">
                <div className="font-bold text-amber-300">
                  Enable {missingProviders.join(' & ')} in Supabase to activate login
                </div>
                <ol className="list-decimal list-inside space-y-1 text-amber-100/90">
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
                    and toggle <strong>{missingProviders.join(' & ')}</strong> ON.
                  </li>
                  <li>
                    Paste each provider&apos;s OAuth <strong>Client ID</strong> &amp;{' '}
                    <strong>Client Secret</strong>, and set this shared Callback URL:
                    <div className="mt-1 flex items-center gap-1.5 bg-[#080E1A] border border-amber-800/70 rounded-lg px-2 py-1">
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
                    Add <span className="font-mono">https://atlastore.netlify.app/</span> in{' '}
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
                  onClick={verifyProviders}
                  disabled={checking}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-600/60 text-amber-200 font-bold text-[11px] cursor-pointer disabled:opacity-60"
                >
                  <RefreshCw className={`w-3 h-3 ${checking ? 'animate-spin' : ''}`} />
                  <span>{checking ? 'Checking...' : 'I enabled it — Re-check now'}</span>
                </button>
              </div>
            )}

            <div className="pt-2 border-t border-[#1E2E48]">
              <button
                type="button"
                onClick={() => {
                  setIsStaffModalOpen(false);
                  onOpenDashboard();
                }}
                className="w-full p-2.5 rounded-lg bg-[#101A2C] hover:bg-[#16253E] border border-[#1E2E48] hover:border-[#FF5000]/40 text-left transition-all flex items-center justify-between group cursor-pointer"
              >
                <div className="text-xs font-semibold text-slate-300 group-hover:text-white flex items-center gap-1.5">
                  <Shield className="w-3.5 h-3.5 text-[#FF5000]" />
                  <span>Authorized Admin Login</span>
                </div>
                <ArrowRight className="w-3.5 h-3.5 text-[#FF5000]" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
