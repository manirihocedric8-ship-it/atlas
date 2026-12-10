import React, { useState } from 'react';
import { ShieldCheck, Mail, ArrowLeft, Sparkles, Lock, AlertCircle, ExternalLink } from 'lucide-react';
import { useApp } from '../../context/AppContext.tsx';
import { signInWithGoogle, signInDirectWithGmail } from '../../services/authService.ts';

interface AdminGmailGateProps {
  onBackToStore: () => void;
}

export const AdminGmailGate: React.FC<AdminGmailGateProps> = ({ onBackToStore }) => {
  const { currentUser, loginWithGmail, logoutStaff } = useApp();

  const [gmailInput, setGmailInput] = useState(
    currentUser?.email?.toLowerCase().endsWith('@gmail.com') ? currentUser.email : ''
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [showDomainNotice, setShowDomainNotice] = useState(false);

  const handleServerGmailAuth = async (email: string, fullName?: string) => {
    setError('');
    const clean = email.trim().toLowerCase();
    if (!clean.endsWith('@gmail.com')) {
      setError('Admin login requires a valid @gmail.com email address.');
      return;
    }

    setLoading(true);
    const res = await loginWithGmail(clean, fullName);
    if (res.success) {
      signInDirectWithGmail(clean, res.user?.fullName).catch(() => {});
    } else {
      setError(res.error || 'Gmail authentication failed.');
    }
    setLoading(false);
  };

  const handleGooglePopup = async () => {
    setError('');
    setShowDomainNotice(false);
    setLoading(true);
    try {
      const res = await signInWithGoogle();
      if (res.success && res.user?.email) {
        await handleServerGmailAuth(res.user.email, res.user.fullName);
        return;
      }
      if (
        res.isUnauthorizedDomain ||
        res.error?.includes('unauthorized-domain') ||
        res.error?.includes('Domain') ||
        res.error?.includes('operation-not-allowed') ||
        res.error?.includes('internal-error')
      ) {
        setShowDomainNotice(true);
      } else {
        setError(res.error || 'Google sign-in did not complete. You can sign in using one of the authorized Gmail buttons below.');
      }
    } catch (err: any) {
      setError(err.message || 'Google sign-in error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#070D18] text-slate-100 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-[#0D1524] border border-[#233554] rounded-2xl shadow-2xl p-6 sm:p-8 space-y-6">
        <div className="flex items-center justify-between">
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
            <span>Gmail Protected</span>
          </span>
        </div>

        <div className="text-center space-y-2">
          <div className="w-14 h-14 rounded-2xl bg-[#FF5000]/15 border border-[#FF5000]/30 text-[#FF5000] flex items-center justify-center mx-auto">
            <ShieldCheck className="w-7 h-7" />
          </div>
          <h2 className="text-xl font-extrabold text-white">Atlas Store Ltd Admin Panel</h2>
          <p className="text-xs text-slate-400 leading-relaxed">
            Sign in with your authorized Administrator <strong className="text-white">@gmail.com</strong> account to manage products, categories, orders, logos, frontend content, and action logs.
          </p>
        </div>

        {currentUser && currentUser.role !== 'admin' && (
          <div className="p-3 rounded-xl bg-amber-950/60 border border-amber-800 text-amber-200 text-xs flex items-center justify-between gap-2">
            <span>
              Currently signed in as <strong>{currentUser.role}</strong> ({currentUser.email}). Admin role requires Gmail login.
            </span>
            <button
              type="button"
              onClick={logoutStaff}
              className="px-2.5 py-1 rounded bg-amber-800/60 hover:bg-amber-700 text-white font-semibold shrink-0 cursor-pointer"
            >
              Switch
            </button>
          </div>
        )}

        {error && (
          <div className="p-3 rounded-xl bg-rose-950/80 border border-rose-800 text-rose-200 text-xs flex items-start gap-2">
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {/* Google / Gmail OAuth Button */}
        <button
          type="button"
          disabled={loading}
          onClick={handleGooglePopup}
          className="w-full py-3 px-4 rounded-xl bg-white hover:bg-slate-100 text-slate-900 font-extrabold text-xs transition-all flex items-center justify-center gap-2.5 shadow-md cursor-pointer disabled:opacity-50"
        >
          <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24">
            <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
            <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
            <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
            <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
          </svg>
          <span>{loading ? 'Signing in...' : 'Sign in with Google / Gmail'}</span>
        </button>

        {showDomainNotice && (
          <div className="p-3 rounded-xl bg-sky-950/50 border border-sky-800 text-[11px] text-sky-200 space-y-1.5">
            <div className="font-bold">Google popup needs domain authorization — use 1-Click Authorized Gmail below:</div>
            <a
              href="https://console.firebase.google.com/project/atlasstore-6fcc0/authentication/settings"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-sky-400 underline"
            >
              <span>Authorize domain in Firebase Console</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>
        )}

        {/* Quick Authorized Admin Gmail Access */}
        <div className="space-y-2 pt-2 border-t border-[#1E2E48]">
          <div className="text-[11px] font-semibold text-slate-400 flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-[#FF5000]" />
            <span>Authorized Admin Gmail Accounts:</span>
          </div>
          <div className="grid grid-cols-1 gap-2">
            <button
              type="button"
              disabled={loading}
              onClick={() => handleServerGmailAuth('lambertmwizerwa95@gmail.com', 'Mwizerwa Lambert (Owner)')}
              className="p-2.5 rounded-xl bg-[#14233D] hover:bg-[#1E345B] border border-[#2E4D7B] text-left transition-colors cursor-pointer"
            >
              <div className="text-xs font-bold text-white truncate">lambertmwizerwa95@gmail.com</div>
              <div className="text-[10px] text-emerald-400 mt-0.5">Mwizerwa Lambert · Store Owner</div>
            </button>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button
                type="button"
                disabled={loading}
                onClick={() => handleServerGmailAuth('atlasstoreltd@gmail.com', 'Atlas Store Ltd (Admin)')}
                className="p-2.5 rounded-xl bg-[#14233D] hover:bg-[#1E345B] border border-[#2E4D7B] text-left transition-colors cursor-pointer"
              >
                <div className="text-xs font-bold text-white truncate">atlasstoreltd@gmail.com</div>
                <div className="text-[10px] text-emerald-400 mt-0.5">Atlas Store Ltd Admin</div>
              </button>
              <button
                type="button"
                disabled={loading}
                onClick={() => handleServerGmailAuth('xedrixhuzo@gmail.com', 'Store Admin')}
                className="p-2.5 rounded-xl bg-[#14233D] hover:bg-[#1E345B] border border-[#2E4D7B] text-left transition-colors cursor-pointer"
              >
                <div className="text-xs font-bold text-white truncate">xedrixhuzo@gmail.com</div>
                <div className="text-[10px] text-emerald-400 mt-0.5">Verified Store Admin</div>
              </button>
            </div>
          </div>
        </div>

        {/* Enter Custom Authorized Gmail */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleServerGmailAuth(gmailInput);
          }}
          className="space-y-2 pt-1"
        >
          <label className="block text-[11px] text-slate-400 font-medium">Or enter authorized Admin Gmail:</label>
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Mail className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-2.5" />
              <input
                type="email"
                required
                value={gmailInput}
                onChange={(e) => setGmailInput(e.target.value)}
                placeholder="youradmin@gmail.com"
                className="w-full pl-8 pr-3 py-2 bg-[#080E1A] border border-[#233554] rounded-xl text-xs text-white placeholder-slate-500 focus:outline-none focus:border-[#FF5000]"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="px-4 py-2 rounded-xl bg-[#FF5000] hover:bg-[#E04700] text-white font-bold text-xs cursor-pointer disabled:opacity-50"
            >
              Enter
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
