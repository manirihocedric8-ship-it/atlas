import React, { useState } from 'react';
import { ShieldCheck, Mail, Lock, ArrowLeft, AlertCircle, Eye, EyeOff, KeyRound } from 'lucide-react';
import { useApp } from '../../context/AppContext.tsx';
import { signInWithGoogle, sendUserPasswordReset } from '../../services/authService.ts';

interface AdminGmailGateProps {
  onBackToStore: () => void;
}

export const AdminGmailGate: React.FC<AdminGmailGateProps> = ({ onBackToStore }) => {
  const { currentUser, loginStaff, loginWithCredentials, logoutStaff } = useApp();

  const [email, setEmail] = useState(
    currentUser?.role === 'admin' && currentUser?.email ? currentUser.email : ''
  );
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  const handleAdminSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setInfo('');
    const cleanEmail = email.trim().toLowerCase();
    const cleanPass = password;

    if (!cleanEmail || !cleanEmail.includes('@') || !cleanPass) {
      setError('Please enter your administrator email address and password.');
      return;
    }

    setLoading(true);
    const res = await loginWithCredentials(cleanEmail, cleanPass);
    setLoading(false);

    if (!res.success) {
      setError(res.error || 'Invalid administrator email or password.');
      return;
    }

    if (res.user?.role !== 'admin') {
      setError('This Firebase account does not have Administrator privileges in Firestore.');
    }
  };

  const handleGoogleAdminSignIn = async () => {
    setError('');
    setInfo('');
    setLoading(true);
    const res = await signInWithGoogle();
    setLoading(false);

    if (!res.success || !res.user) {
      setError(res.error || 'Google sign-in failed.');
      return;
    }

    loginStaff(res.user, res.token || '');
    if (res.user.role !== 'admin') {
      setError(`Signed in as ${res.user.email} (${res.user.role}). Administrator privileges are required to open this dashboard.`);
    }
  };

  const handleReset = async () => {
    setError('');
    setInfo('');
    if (!email.trim() || !email.includes('@')) {
      setError('Enter your admin email address first to send a password reset link.');
      return;
    }
    setLoading(true);
    const res = await sendUserPasswordReset(email.trim());
    setLoading(false);
    if (res.success) {
      setInfo(`Password reset link sent to ${email.trim()}.`);
    } else {
      setError(res.error || 'Could not send password reset email.');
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
            <span>Firebase Admin</span>
          </span>
        </div>

        <div className="text-center space-y-2">
          <div className="w-14 h-14 rounded-2xl bg-[#FF5000]/15 border border-[#FF5000]/30 text-[#FF5000] flex items-center justify-center mx-auto">
            <ShieldCheck className="w-7 h-7" />
          </div>
          <h2 className="text-xl font-extrabold text-white">Atlas Store Ltd Admin Login</h2>
          <p className="text-xs text-slate-400 leading-relaxed">
            Sign in with your authorized administrator <strong className="text-white">Firebase Email or Google account</strong> to manage products, orders, inventory, deliveries, and store settings.
          </p>
        </div>

        {currentUser && currentUser.role !== 'admin' && (
          <div className="p-3 rounded-xl bg-amber-950/60 border border-amber-800 text-amber-200 text-xs flex items-center justify-between gap-2">
            <span>
              Currently signed in as <strong>{currentUser.role}</strong> ({currentUser.email}). Administrator privileges are required.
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

        {info && (
          <div className="p-3 rounded-xl bg-emerald-950/80 border border-emerald-700 text-emerald-200 text-xs">
            {info}
          </div>
        )}

        {error && (
          <div className="p-3 rounded-xl bg-rose-950/80 border border-rose-800 text-rose-200 text-xs flex items-start gap-2">
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        <button
          type="button"
          disabled={loading}
          onClick={handleGoogleAdminSignIn}
          className="w-full py-2.5 px-4 rounded-xl bg-white hover:bg-slate-100 text-slate-900 font-extrabold text-xs transition-all flex items-center justify-center gap-2.5 shadow-md border border-slate-200 cursor-pointer disabled:opacity-50"
        >
          <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24">
            <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
            <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
            <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
            <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
          </svg>
          <span>Continue with Authorized Google Account</span>
        </button>

        <div className="relative flex items-center justify-center">
          <div className="border-t border-[#1E2E48] w-full" />
          <span className="bg-[#0D1524] px-3 text-[10px] text-slate-400 uppercase tracking-wider shrink-0 font-semibold">
            Or Email &amp; Password
          </span>
        </div>

        <form onSubmit={handleAdminSubmit} className="space-y-4 text-xs">
          <div>
            <label className="block text-slate-300 font-semibold mb-1.5">Admin Email</label>
            <div className="relative">
              <Mail className="w-4 h-4 text-slate-500 absolute left-3 top-2.5" />
              <input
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
              <label className="text-slate-300 font-semibold">Password</label>
              <button
                type="button"
                onClick={handleReset}
                className="text-[11px] text-[#FF5000] hover:underline cursor-pointer"
              >
                Forgot password?
              </button>
            </div>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-500 absolute left-3 top-2.5" />
              <input
                type={showPassword ? 'text' : 'password'}
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter admin password"
                className="w-full pl-9 pr-10 py-2.5 bg-[#080E1A] border border-[#233554] rounded-xl text-white placeholder-slate-500 focus:outline-none focus:border-[#FF5000]"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-2.5 text-slate-500 hover:text-white cursor-pointer"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 rounded-xl bg-[#FF5000] hover:bg-[#E04700] text-white font-extrabold text-xs transition-colors flex items-center justify-center gap-2 shadow-md cursor-pointer disabled:opacity-50"
          >
            <KeyRound className="w-4 h-4" />
            <span>{loading ? 'Signing in...' : 'Sign In to Admin Panel'}</span>
          </button>
        </form>
      </div>
    </div>
  );
};
