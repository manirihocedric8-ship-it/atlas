import React, { useState } from 'react';
import { X, Shield, UserCheck, KeyRound, LogOut, Check } from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { Role } from '../types/index.ts';

interface StaffLoginModalProps {
  onOpenDashboard: () => void;
}

export const StaffLoginModal: React.FC<StaffLoginModalProps> = ({ onOpenDashboard }) => {
  const {
    isStaffModalOpen,
    setIsStaffModalOpen,
    currentUser,
    loginStaff,
    logoutStaff,
    switchStaffRole
  } = useApp();

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  if (!isStaffModalOpen) return null;

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password })
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Login failed');
      }

      loginStaff(data.user, data.token);
      setIsStaffModalOpen(false);
      onOpenDashboard();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleQuickRole = async (role: Role) => {
    setLoading(true);
    await switchStaffRole(role);
    setLoading(false);
    setIsStaffModalOpen(false);
    onOpenDashboard();
  };

  const rolesList: { role: Role; title: string; desc: string; email: string }[] = [
    {
      role: 'admin',
      title: 'Owner / Administrator',
      desc: 'Full business management, financial reports, settings & audit logs',
      email: 'admin@atlasstore.rw'
    },
    {
      role: 'manager',
      title: 'Store Manager',
      desc: 'Stock controls, purchasing, sales orders, suppliers & customer CRM',
      email: 'manager@atlasstore.rw'
    },
    {
      role: 'salesperson',
      title: 'Salesperson / Cashier',
      desc: 'Point-of-sale checkout, customer orders & live inventory lookup',
      email: 'sales@atlasstore.rw'
    },
    {
      role: 'stockkeeper',
      title: 'Stockkeeper / Logistics',
      desc: 'Goods receipt from suppliers, warehouse audits & stock adjustments',
      email: 'stock@atlasstore.rw'
    },
    {
      role: 'wholesaler',
      title: 'Wholesale Partner / Importer',
      desc: 'Manage wholesale store products, supplier supplies & inventory dropship',
      email: 'wholesale@atlasstore.rw'
    }
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
      <div className="relative w-full max-w-md bg-[#0D1524] border border-[#233554] rounded-2xl shadow-2xl overflow-hidden p-6 text-white space-y-6">
        <div className="flex items-center justify-between pb-3 border-b border-[#1E2E48]">
          <div className="flex items-center gap-2">
            <Shield className="w-5 h-5 text-[#E5890A]" />
            <h3 className="font-bold text-base">Authorized Staff Portal</h3>
          </div>
          <button
            onClick={() => setIsStaffModalOpen(false)}
            className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-[#16233B] transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {currentUser ? (
          /* Active Account State */
          <div className="space-y-4">
            <div className="p-4 rounded-xl bg-[#101C30] border border-[#1E2E48] space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs text-slate-400">Signed In As</span>
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#E5890A] bg-[#E5890A]/10 px-2 py-0.5 rounded">
                  {currentUser.role}
                </span>
              </div>
              <div className="font-semibold text-white text-sm">{currentUser.fullName}</div>
              <div className="text-xs text-slate-400 font-mono">{currentUser.email}</div>
            </div>

            <div className="space-y-2">
              <button
                onClick={() => {
                  setIsStaffModalOpen(false);
                  onOpenDashboard();
                }}
                className="w-full py-2.5 rounded-xl bg-[#E5890A] hover:bg-[#F59E0B] text-slate-950 font-semibold text-xs transition-colors flex items-center justify-center gap-2"
              >
                <UserCheck className="w-4 h-4" />
                <span>Go to Staff Dashboard</span>
              </button>

              <button
                onClick={() => logoutStaff()}
                className="w-full py-2.5 rounded-xl bg-[#16233B] hover:bg-[#1E2E48] text-rose-300 border border-[#2B3E60] font-medium text-xs transition-colors flex items-center justify-center gap-2"
              >
                <LogOut className="w-4 h-4" />
                <span>Sign Out</span>
              </button>
            </div>

            {/* Quick Switch Role within modal */}
            <div className="pt-2 border-t border-[#1E2E48]">
              <span className="text-xs text-slate-400 block mb-2 font-medium">Switch Active Role:</span>
              <div className="grid grid-cols-2 gap-2">
                {rolesList.map((r) => (
                  <button
                    key={r.role}
                    onClick={() => handleQuickRole(r.role)}
                    className={`p-2 rounded-lg text-left text-xs border transition-colors ${
                      currentUser.role === r.role
                        ? 'border-[#E5890A] bg-[#16233B] text-white font-medium'
                        : 'border-[#1E2E48] bg-[#0A1220] text-slate-400 hover:text-white'
                    }`}
                  >
                    <div className="capitalize font-semibold">{r.role}</div>
                    <div className="text-[10px] text-slate-400 truncate">{r.title}</div>
                  </button>
                ))}
              </div>
            </div>
          </div>
        ) : (
          /* Sign In Form with Quick Demo Access */
          <div className="space-y-5">
            {error && (
              <div className="p-3 rounded-lg bg-rose-950/80 border border-rose-800 text-rose-200 text-xs">
                {error}
              </div>
            )}

            {/* 1-Click Role Access for Evaluation */}
            <div>
              <span className="text-xs text-slate-400 block mb-2 font-medium">
                Quick Role-Based Access:
              </span>
              <div className="space-y-2">
                {rolesList.map((r) => (
                  <button
                    key={r.role}
                    type="button"
                    disabled={loading}
                    onClick={() => handleQuickRole(r.role)}
                    className="w-full p-2.5 rounded-xl bg-[#101A2C] hover:bg-[#16253E] border border-[#1E2E48] hover:border-[#304870] text-left transition-all flex items-center justify-between group"
                  >
                    <div>
                      <div className="text-xs font-semibold text-white group-hover:text-[#E5890A] flex items-center gap-1.5">
                        <span>{r.title}</span>
                      </div>
                      <div className="text-[11px] text-slate-400 line-clamp-1">{r.desc}</div>
                    </div>
                    <span className="text-xs text-[#E5890A] font-semibold opacity-0 group-hover:opacity-100 transition-opacity">
                      Enter →
                    </span>
                  </button>
                ))}
              </div>
            </div>

            <div className="relative flex items-center justify-center my-3">
              <div className="border-t border-[#1E2E48] w-full" />
              <span className="bg-[#0D1524] px-3 text-[11px] text-slate-400 uppercase tracking-wider shrink-0">
                Or Sign In with Credentials
              </span>
            </div>

            <form onSubmit={handleLogin} className="space-y-3 text-xs">
              <div>
                <label className="block text-slate-300 font-medium mb-1">Username or Email</label>
                <input
                  type="text"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="admin or admin@atlasstore.rw"
                  className="w-full px-3 py-2 bg-[#080E1A] border border-[#233554] rounded-lg text-white placeholder-slate-500 focus:outline-none focus:border-[#E5890A]"
                />
              </div>

              <div>
                <label className="block text-slate-300 font-medium mb-1">Password</label>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Password (optional for seeded demo accounts)"
                  className="w-full px-3 py-2 bg-[#080E1A] border border-[#233554] rounded-lg text-white placeholder-slate-500 focus:outline-none focus:border-[#E5890A]"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 rounded-xl bg-[#E5890A] hover:bg-[#F59E0B] text-slate-950 font-semibold text-xs transition-colors flex items-center justify-center gap-2 mt-4"
              >
                <KeyRound className="w-4 h-4" />
                <span>{loading ? 'Authenticating...' : 'Sign In as Staff'}</span>
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
};
