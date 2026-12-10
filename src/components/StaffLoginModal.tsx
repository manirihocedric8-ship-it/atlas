import React, { useState } from 'react';
import {
  X,
  Mail,
  Lock,
  User,
  Shield,
  UserCheck,
  KeyRound,
  LogOut,
  CheckCircle2,
  AlertCircle,
  Eye,
  EyeOff,
  ArrowRight,
  ExternalLink,
  Phone
} from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { Role } from '../types/index.ts';
import {
  signInUserWithEmail,
  signInWithGoogle,
  registerUserWithEmail,
  sendUserPasswordReset,
  signOutCurrentUser
} from '../services/authService.ts';

interface StaffLoginModalProps {
  onOpenDashboard: () => void;
}

type AuthTab = 'signin' | 'register' | 'forgot';

export const StaffLoginModal: React.FC<StaffLoginModalProps> = ({ onOpenDashboard }) => {
  const {
    isStaffModalOpen,
    setIsStaffModalOpen,
    currentUser,
    authToken,
    loginStaff,
    loginWithCredentials,
    logoutStaff,
    switchStaffRole
  } = useApp();

  const [activeTab, setActiveTab] = useState<AuthTab>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [loading, setLoading] = useState(false);
  const [showFirebaseConsoleHelp, setShowFirebaseConsoleHelp] = useState(false);

  if (!isStaffModalOpen) return null;

  // Customer Google Sign-In (Admin login uses Admin Username & Password)
  const handleGoogleSignIn = async () => {
    setError('');
    setSuccessMsg('');
    setShowFirebaseConsoleHelp(false);
    setLoading(true);

    try {
      const res = await signInWithGoogle();
      if (res.success && res.user) {
        const customerUser = { ...res.user, role: 'customer' as Role };
        loginStaff(customerUser, '');
        setSuccessMsg(`Welcome, ${customerUser.fullName || customerUser.email}!`);
        setTimeout(() => {
          setIsStaffModalOpen(false);
        }, 600);
        return;
      }

      if (res.isUnauthorizedDomain || res.error?.includes('unauthorized-domain') || res.error?.includes('Domain')) {
        setError('Google sign-in popup is not authorized on this preview domain. Please sign in with your username/email and password below.');
        return;
      }

      setError(res.error || 'Failed to sign in with Google.');
    } catch (err: any) {
      const msg = err?.message || String(err);
      if (msg.includes('unauthorized-domain')) {
        setError('Google sign-in popup is not authorized on this preview domain. Please sign in with your username/email and password below.');
      } else {
        setError(msg);
      }
    } finally {
      setLoading(false);
    }
  };

  // Handle Sign In with Username or Email & Password
  const handleEmailSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');
    setShowFirebaseConsoleHelp(false);
    setLoading(true);

    try {
      const cleanIdentifier = email.trim();

      // Try server credential verification first (supports admin username e.g. wamamaye + password)
      const serverRes = await loginWithCredentials(cleanIdentifier, password);
      if (serverRes.success && serverRes.user) {
        setSuccessMsg(`Welcome back, ${serverRes.user.fullName || serverRes.user.username}!`);
        setTimeout(() => {
          setIsStaffModalOpen(false);
          onOpenDashboard();
        }, 500);
        return;
      }

      if (cleanIdentifier.includes('@')) {
        const res = await signInUserWithEmail(cleanIdentifier.toLowerCase(), password);
        if (res.success && res.user) {
          const customerUser = { ...res.user, role: 'customer' as Role };
          loginStaff(customerUser, '');
          setSuccessMsg(`Welcome back, ${customerUser.fullName || customerUser.email}!`);
          setTimeout(() => {
            setIsStaffModalOpen(false);
          }, 600);
          return;
        }
        if (res.isFirebaseConsoleInstructionNeeded) {
          setShowFirebaseConsoleHelp(true);
        }
        setError(res.error || serverRes.error || 'Invalid credentials. Please check your username/email and password.');
      } else {
        setError(serverRes.error || 'Invalid username or password.');
      }
    } catch (err: any) {
      setError(err.message || 'An unexpected error occurred during sign in.');
    } finally {
      setLoading(false);
    }
  };

  // Handle Register with Email
  const handleEmailRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');
    setShowFirebaseConsoleHelp(false);

    if (!fullName.trim()) {
      setError('Please enter your full name');
      return;
    }
    if (!email.trim() || !email.includes('@')) {
      setError('Please enter a valid email address');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters');
      return;
    }

    try {
      setLoading(true);
      const res = await registerUserWithEmail(fullName, email, password, phone, 'customer');

      if (res.success && res.user) {
        loginStaff(res.user, '');
        setSuccessMsg(`Account created successfully! Welcome, ${res.user.fullName}`);
        setTimeout(() => {
          setIsStaffModalOpen(false);
        }, 1000);
        return;
      }

      if (res.isFirebaseConsoleInstructionNeeded) {
        setShowFirebaseConsoleHelp(true);
      }
      setError(res.error || 'Failed to register account with email.');
    } catch (err: any) {
      setError(err.message || 'Registration failed');
    } finally {
      setLoading(false);
    }
  };

  // Handle Forgot Password
  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');

    if (!email.trim() || !email.includes('@')) {
      setError('Please enter your registered email address.');
      return;
    }

    try {
      setLoading(true);
      const res = await sendUserPasswordReset(email);
      if (res.success) {
        setSuccessMsg(`Password reset instructions sent to ${email}. Please check your inbox.`);
      } else {
        setError(res.error || 'Unable to send password reset email.');
      }
    } catch (err: any) {
      setError(err.message || 'Failed to send reset email');
    } finally {
      setLoading(false);
    }
  };

  const handleQuickRole = async (role: Role) => {
    setError('');
    setLoading(true);
    const res = await switchStaffRole(role);
    setLoading(false);
    if (!res.success) {
      setError(res.error || 'Failed to switch role');
      return;
    }
    setIsStaffModalOpen(false);
    onOpenDashboard();
  };

  const handleSignOut = async () => {
    await signOutCurrentUser();
    logoutStaff();
  };

  const rolesList: { role: Role; title: string; email: string; desc: string }[] = [
    {
      role: 'manager',
      title: 'Store Manager',
      email: 'manager@atlasstore.rw',
      desc: 'Stock controls, sales orders & supplier PO approvals'
    },
    {
      role: 'salesperson',
      title: 'Cashier / Sales Staff',
      email: 'sales@atlasstore.rw',
      desc: 'In-store POS checkout and live product availability'
    },
    {
      role: 'stockkeeper',
      title: 'Stockkeeper / Warehouse',
      email: 'stock@atlasstore.rw',
      desc: 'Supplier receipts, warehouse counts & stock adjustments'
    },
    {
      role: 'wholesaler',
      title: 'Wholesale Partner',
      email: 'wholesale@atlasstore.rw',
      desc: 'Manage wholesale store stock and partner catalog'
    }
  ];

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
              <p className="text-[11px] text-slate-400">Admin, Staff & Customer Sign-In</p>
            </div>
          </div>
          <button
            onClick={() => setIsStaffModalOpen(false)}
            className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-[#16233B] transition-colors cursor-pointer"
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
              {currentUser.role === 'admin' && !authToken && (
                <button
                  onClick={() => {
                    setIsStaffModalOpen(false);
                    onOpenDashboard();
                  }}
                  className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs transition-colors flex items-center justify-center gap-2 cursor-pointer shadow-sm"
                >
                  <Shield className="w-4 h-4" />
                  <span>Sign In to Verify Admin Session</span>
                </button>
              )}

              <button
                onClick={() => {
                  setIsStaffModalOpen(false);
                  onOpenDashboard();
                }}
                className="w-full py-2.5 rounded-xl bg-[#FF5000] hover:bg-[#E04700] text-white font-bold text-xs transition-colors flex items-center justify-center gap-2 cursor-pointer shadow-sm"
              >
                <UserCheck className="w-4 h-4" />
                <span>{currentUser.role !== 'customer' ? 'Open Admin / Staff Dashboard' : 'Open Admin Login Page'}</span>
              </button>

              <button
                onClick={handleSignOut}
                className="w-full py-2.5 rounded-xl bg-[#16233B] hover:bg-[#1E2E48] text-rose-300 border border-[#2B3E60] font-semibold text-xs transition-colors flex items-center justify-center gap-2 cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                <span>Sign Out of Account</span>
              </button>
            </div>

            {/* Quick Switch Role */}
            <div className="pt-2 border-t border-[#1E2E48]">
              <span className="text-xs text-slate-400 block mb-2 font-medium">Switch Staff Role (Evaluation):</span>
              <div className="grid grid-cols-2 gap-2">
                {rolesList.map((r) => (
                  <button
                    key={r.role}
                    onClick={() => handleQuickRole(r.role)}
                    className={`p-2 rounded-lg text-left text-xs border transition-colors cursor-pointer ${
                      currentUser.role === r.role
                        ? 'border-[#FF5000] bg-[#16233B] text-white font-medium'
                        : 'border-[#1E2E48] bg-[#0A1220] text-slate-400 hover:text-white'
                    }`}
                  >
                    <div className="capitalize font-bold">{r.role}</div>
                    <div className="text-[10px] text-slate-400 truncate">{r.title}</div>
                  </button>
                ))}
              </div>
            </div>
          </div>
        ) : (
          /* Authentication Form */
          <div className="space-y-4">
            {/* 1-Click Sign in with Google / Gmail */}
            <div className="space-y-2">
              <button
                type="button"
                disabled={loading}
                onClick={handleGoogleSignIn}
                className="w-full py-2.5 px-4 rounded-xl bg-white hover:bg-slate-100 text-slate-900 font-extrabold text-xs transition-all flex items-center justify-center gap-2.5 shadow-md border border-slate-200 cursor-pointer disabled:opacity-50"
              >
                <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24">
                  <path
                    fill="#4285F4"
                    d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                  />
                </svg>
                <span>Continue with Google (Customer)</span>
              </button>
            </div>

            <div className="relative flex items-center justify-center my-2">
              <div className="border-t border-[#1E2E48] w-full" />
              <span className="bg-[#0D1524] px-3 text-[10px] text-slate-400 uppercase tracking-wider shrink-0 font-semibold">
                Or with Username, Email & Password
              </span>
            </div>

            {/* Tab Switcher: Sign In vs Register */}
            <div className="flex rounded-xl bg-[#080E1A] p-1 border border-[#1E2E48]">
              <button
                type="button"
                onClick={() => {
                  setActiveTab('signin');
                  setError('');
                  setSuccessMsg('');
                }}
                className={`flex-1 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  activeTab === 'signin'
                    ? 'bg-[#FF5000] text-white shadow-xs'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Sign In with Email
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveTab('register');
                  setError('');
                  setSuccessMsg('');
                }}
                className={`flex-1 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  activeTab === 'register'
                    ? 'bg-[#FF5000] text-white shadow-xs'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Create Account
              </button>
            </div>

            {/* Success message */}
            {successMsg && (
              <div className="p-3 rounded-xl bg-emerald-950/80 border border-emerald-700 text-emerald-200 text-xs flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>{successMsg}</span>
              </div>
            )}

            {/* Error message */}
            {error && (
              <div className="p-3 rounded-xl bg-rose-950/80 border border-rose-800 text-rose-200 text-xs flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            {/* Firebase Console Instruction Notice if Email/Password provider isn't enabled yet */}
            {showFirebaseConsoleHelp && (
              <div className="p-3.5 rounded-xl bg-amber-950/60 border border-amber-800/80 text-amber-200 text-xs space-y-2">
                <div className="font-bold text-amber-300 flex items-center gap-1.5">
                  <Shield className="w-4 h-4 text-amber-400" />
                  <span>Enable Email/Password in Firebase Console:</span>
                </div>
                <p className="text-[11px] leading-relaxed text-amber-200/90">
                  Firebase Authentication requires Email/Password to be toggled once in your project:
                </p>
                <ol className="list-decimal pl-4 space-y-1 text-[11px] text-amber-100">
                  <li>Go to <strong>Firebase Console &gt; Authentication &gt; Sign-in method</strong></li>
                  <li>Click on <strong>Email/Password</strong> and toggle <strong>Enable</strong></li>
                  <li>Click <strong>Save</strong></li>
                </ol>
                <a
                  href="https://console.firebase.google.com/project/atlasstore-6fcc0/authentication/providers"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-[11px] text-amber-300 underline font-bold mt-1"
                >
                  <span>Open Firebase Console Settings</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            )}

            {/* VIEW 1: SIGN IN WITH EMAIL */}
            {activeTab === 'signin' && (
              <form onSubmit={handleEmailSignIn} className="space-y-3.5 text-xs">
                <div>
                  <label className="block text-slate-300 font-semibold mb-1">Username or Email</label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-slate-500 absolute left-3 top-2.5" />
                    <input
                      type="text"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="Enter username or email"
                      className="w-full pl-9 pr-3 py-2 bg-[#080E1A] border border-[#233554] rounded-xl text-white placeholder-slate-500 focus:outline-none focus:border-[#FF5000]"
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-slate-300 font-semibold">Password</label>
                    <button
                      type="button"
                      onClick={() => setActiveTab('forgot')}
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
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter your password"
                      className="w-full pl-9 pr-10 py-2 bg-[#080E1A] border border-[#233554] rounded-xl text-white placeholder-slate-500 focus:outline-none focus:border-[#FF5000]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-2.5 text-slate-500 hover:text-white"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-2.5 rounded-xl bg-[#FF5000] hover:bg-[#E04700] text-white font-extrabold text-xs transition-all flex items-center justify-center gap-2 mt-4 cursor-pointer shadow-sm"
                >
                  <KeyRound className="w-4 h-4" />
                  <span>{loading ? 'Signing in...' : 'Sign In'}</span>
                </button>
              </form>
            )}

            {/* VIEW 2: REGISTER WITH EMAIL */}
            {activeTab === 'register' && (
              <form onSubmit={handleEmailRegister} className="space-y-3 text-xs">
                <div>
                  <label className="block text-slate-300 font-semibold mb-1">Full Name</label>
                  <div className="relative">
                    <User className="w-4 h-4 text-slate-500 absolute left-3 top-2.5" />
                    <input
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="e.g. Jean Damascene"
                      className="w-full pl-9 pr-3 py-2 bg-[#080E1A] border border-[#233554] rounded-xl text-white placeholder-slate-500 focus:outline-none focus:border-[#FF5000]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-slate-300 font-semibold mb-1">Email Address</label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-slate-500 absolute left-3 top-2.5" />
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="e.g. shopper@gmail.com"
                      className="w-full pl-9 pr-3 py-2 bg-[#080E1A] border border-[#233554] rounded-xl text-white placeholder-slate-500 focus:outline-none focus:border-[#FF5000]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-slate-300 font-semibold mb-1">Phone Number (MTN MoMo / Airtel)</label>
                  <div className="relative">
                    <Phone className="w-4 h-4 text-slate-500 absolute left-3 top-2.5" />
                    <input
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="e.g. 0788123456"
                      className="w-full pl-9 pr-3 py-2 bg-[#080E1A] border border-[#233554] rounded-xl text-white placeholder-slate-500 focus:outline-none focus:border-[#FF5000]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-slate-300 font-semibold mb-1">Password (min. 6 characters)</label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-500 absolute left-3 top-2.5" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      minLength={6}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Create a strong password"
                      className="w-full pl-9 pr-10 py-2 bg-[#080E1A] border border-[#233554] rounded-xl text-white placeholder-slate-500 focus:outline-none focus:border-[#FF5000]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-2.5 text-slate-500 hover:text-white"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-2.5 rounded-xl bg-[#FF5000] hover:bg-[#E04700] text-white font-extrabold text-xs transition-all flex items-center justify-center gap-2 mt-4 cursor-pointer shadow-sm"
                >
                  <UserCheck className="w-4 h-4" />
                  <span>{loading ? 'Creating Firebase Account...' : 'Sign Up with Email'}</span>
                </button>
              </form>
            )}

            {/* VIEW 3: FORGOT PASSWORD */}
            {activeTab === 'forgot' && (
              <form onSubmit={handleForgotPassword} className="space-y-3.5 text-xs">
                <p className="text-slate-400 leading-relaxed">
                  Enter your email address and we will send you a link to reset your password.
                </p>
                <div>
                  <label className="block text-slate-300 font-semibold mb-1">Registered Email</label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-slate-500 absolute left-3 top-2.5" />
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="e.g. shopper@gmail.com"
                      className="w-full pl-9 pr-3 py-2 bg-[#080E1A] border border-[#233554] rounded-xl text-white placeholder-slate-500 focus:outline-none focus:border-[#FF5000]"
                    />
                  </div>
                </div>

                <div className="flex gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setActiveTab('signin')}
                    className="flex-1 py-2 rounded-xl bg-[#16233B] text-slate-300 hover:text-white font-semibold text-xs transition-colors cursor-pointer"
                  >
                    Back to Sign In
                  </button>
                  <button
                    type="submit"
                    disabled={loading}
                    className="flex-1 py-2 rounded-xl bg-[#FF5000] hover:bg-[#E04700] text-white font-bold text-xs transition-colors cursor-pointer"
                  >
                    {loading ? 'Sending...' : 'Send Reset Link'}
                  </button>
                </div>
              </form>
            )}

            {/* Quick Demo Access Divider */}
            <div className="relative flex items-center justify-center my-3">
              <div className="border-t border-[#1E2E48] w-full" />
              <span className="bg-[#0D1524] px-3 text-[10px] text-slate-400 uppercase tracking-wider shrink-0 font-bold">
                Quick Role-Based Access
              </span>
            </div>

            {/* 1-Click Role Access & Direct Admin Page */}
            <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1 scrollbar-none">
              <button
                type="button"
                onClick={() => {
                  setIsStaffModalOpen(false);
                  onOpenDashboard();
                }}
                className="w-full p-2.5 rounded-lg bg-[#FF5000]/15 hover:bg-[#FF5000]/25 border border-[#FF5000]/40 text-left transition-all flex items-center justify-between group cursor-pointer"
              >
                <div>
                  <div className="text-xs font-bold text-white group-hover:text-[#FF5000] flex items-center gap-1.5">
                    <Shield className="w-3.5 h-3.5 text-[#FF5000]" />
                    <span>Open Admin Panel (Username & Password)</span>
                  </div>
                </div>
                <span className="text-[11px] text-[#FF5000] font-semibold flex items-center gap-0.5">
                  <span>Open</span>
                  <ArrowRight className="w-3 h-3" />
                </span>
              </button>
              {rolesList.map((r) => (
                <button
                  key={r.role}
                  type="button"
                  disabled={loading}
                  onClick={() => handleQuickRole(r.role)}
                  className="w-full p-2 rounded-lg bg-[#101A2C] hover:bg-[#16253E] border border-[#1E2E48] hover:border-[#304870] text-left transition-all flex items-center justify-between group cursor-pointer"
                >
                  <div>
                    <div className="text-xs font-semibold text-white group-hover:text-[#FF5000] flex items-center gap-1.5">
                      <span>{r.title}</span>
                      <span className="text-[10px] text-slate-400 font-mono font-normal">({r.email})</span>
                    </div>
                  </div>
                  <span className="text-[11px] text-[#FF5000] font-semibold opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-0.5">
                    <span>Enter</span>
                    <ArrowRight className="w-3 h-3" />
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
