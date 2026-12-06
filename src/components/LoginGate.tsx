import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Lock, User, ShieldCheck, ArrowRight, Sun, Moon, KeyRound } from 'lucide-react';
import { ADMIN_CREDENTIALS, useSankalpa } from '../context/SankalpaContext';
import { LotusEmblem, MandalaWatermark } from './Motifs';

interface LoginGateProps {
  isDark: boolean;
  onToggleTheme: () => void;
}

export const LoginGate: React.FC<LoginGateProps> = ({ isDark, onToggleTheme }) => {
  const { state, loginAsGuest, loginAsAdmin } = useSankalpa();
  const [tab, setTab] = useState<'guest' | 'admin'>('guest');

  // Guest form
  const [guestName, setGuestName] = useState('');
  const [guestPhone, setGuestPhone] = useState('');

  // Admin form
  const [adminType, setAdminType] = useState<'couple' | 'sutradhar'>('couple');
  const [adminPin, setAdminPin] = useState('');
  const [adminError, setAdminError] = useState('');

  const handleGuestSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    loginAsGuest(guestName || 'Wedding Guest', guestPhone);
  };

  const handleAdminSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setAdminError('');
    const res = loginAsAdmin(adminType, adminPin);
    if (!res.ok) {
      setAdminError(res.error || 'Invalid PIN');
    }
  };

  return (
    <div className="min-h-dvh flex flex-col items-center justify-center p-4 sm:p-6 mandala-bg-subtle relative overflow-hidden">
      <MandalaWatermark className="w-80 h-80 sm:w-[28rem] sm:h-[28rem] text-[#D4AF37] absolute -top-24 -right-24 opacity-30" />
      <MandalaWatermark className="w-72 h-72 text-[#C83E2B] absolute -bottom-24 -left-24 opacity-20" />

      {/* Top right theme toggle */}
      <div className="fixed top-4 right-4 z-20">
        <button
          type="button"
          onClick={onToggleTheme}
          aria-label="Toggle theme"
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold glass-brass text-[#241C16] dark:text-[#F8F1E7] cursor-pointer"
        >
          {isDark ? <Sun className="w-3.5 h-3.5 text-[#F6B93B]" /> : <Moon className="w-3.5 h-3.5 text-[#1B5E63]" />}
          <span className="hidden sm:inline">{isDark ? 'Ivory' : 'Evening'}</span>
        </button>
      </div>

      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        className="relative z-10 w-full max-w-md silk-card rounded-3xl p-6 sm:p-8 shadow-2xl space-y-6"
      >
        {/* Minimal Brand Header */}
        <div className="text-center space-y-2">
          <div className="w-12 h-12 mx-auto rounded-2xl bg-gradient-to-br from-[#E59A24] to-[#C83E2B] text-white flex items-center justify-center shadow-lg">
            <LotusEmblem className="w-7 h-7" />
          </div>
          <h1 className="font-serif-display text-3xl font-bold text-[#241C16] dark:text-[#F8F1E7]">
            Sankalpa
          </h1>
          <p className="text-xs font-semibold text-[#C83E2B] dark:text-[#F6B93B] tracking-wide">
            {state.profile.coupleNames} • {state.profile.weddingDateDisplay}
          </p>
        </div>

        {/* Separate Login Tabs: Guest vs Admin */}
        <div className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-[#FAF6F0] dark:bg-[#1E1916] border border-[#D4AF37]/30">
          <button
            type="button"
            onClick={() => {
              setTab('guest');
              setAdminError('');
            }}
            className={`flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer ${
              tab === 'guest'
                ? 'bg-gradient-to-r from-[#C83E2B] to-[#E59A24] text-white shadow-sm'
                : 'text-[#625347] dark:text-[#C5B7A6]'
            }`}
          >
            <User className="w-4 h-4" />
            Guest Login
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('admin');
              setAdminError('');
            }}
            className={`flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer ${
              tab === 'admin'
                ? 'bg-[#1B5E63] text-white shadow-sm'
                : 'text-[#625347] dark:text-[#C5B7A6]'
            }`}
          >
            <ShieldCheck className="w-4 h-4" />
            Admin Login
          </button>
        </div>

        {tab === 'guest' ? (
          <form onSubmit={handleGuestSubmit} className="space-y-4">
            <p className="text-xs text-center text-[#625347] dark:text-[#C5B7A6]">
              View the wedding Patrika & bless a dream. Private family offerings stay hidden.
            </p>

            <div>
              <label className="block text-xs font-bold text-[#625347] dark:text-[#C5B7A6] mb-1">
                Your Name
              </label>
              <input
                type="text"
                required
                value={guestName}
                onChange={(e) => setGuestName(e.target.value)}
                placeholder="e.g., Sai Kiran"
                className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-[#FAF6F0] dark:bg-[#1E1916] border border-[#D4AF37]/35 focus:border-[#E59A24] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#625347] dark:text-[#C5B7A6] mb-1">
                WhatsApp / Phone <span className="font-normal opacity-75">(optional)</span>
              </label>
              <input
                type="tel"
                value={guestPhone}
                onChange={(e) => setGuestPhone(e.target.value)}
                placeholder="+91 98765 43210"
                className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-[#FAF6F0] dark:bg-[#1E1916] border border-[#D4AF37]/35 focus:border-[#E59A24] focus:outline-none"
              />
            </div>

            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-2 py-3 rounded-xl text-sm font-bold bg-gradient-to-r from-[#C83E2B] to-[#E59A24] text-white shadow-md hover:brightness-105 cursor-pointer"
            >
              Enter Wedding Patrika
              <ArrowRight className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => loginAsGuest('Wedding Guest')}
              className="w-full text-xs font-semibold text-[#625347] dark:text-[#C5B7A6] hover:text-[#C83E2B] dark:hover:text-[#F6B93B] cursor-pointer"
            >
              Continue quickly without name →
            </button>
          </form>
        ) : (
          <form onSubmit={handleAdminSubmit} className="space-y-4">
            <p className="text-xs text-center text-[#625347] dark:text-[#C5B7A6]">
              Protected access for couple dreams, offline radar & offerings ledger.
            </p>

            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  { id: 'couple', label: 'Couple', sub: 'Dreams & Patrika' },
                  { id: 'sutradhar', label: 'Sutradhar', sub: 'Radar & Ledger' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    setAdminType(opt.id);
                    setAdminError('');
                  }}
                  className={`p-3 rounded-xl text-left border transition-all cursor-pointer ${
                    adminType === opt.id
                      ? 'border-[#1B5E63] bg-[#1B5E63]/10'
                      : 'border-[#D4AF37]/30 bg-[#FAF6F0] dark:bg-[#1E1916]'
                  }`}
                >
                  <div className="text-xs font-bold text-[#241C16] dark:text-[#F8F1E7]">
                    {opt.label}
                  </div>
                  <div className="text-[11px] text-[#625347] dark:text-[#C5B7A6]">{opt.sub}</div>
                </button>
              ))}
            </div>

            <div>
              <label className="block text-xs font-bold text-[#625347] dark:text-[#C5B7A6] mb-1">
                Admin PIN
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-[#625347] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  inputMode="numeric"
                  required
                  value={adminPin}
                  onChange={(e) => setAdminPin(e.target.value)}
                  placeholder="Enter 4-digit PIN"
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl text-sm tracking-widest bg-[#FAF6F0] dark:bg-[#1E1916] border border-[#D4AF37]/35 focus:border-[#1B5E63] focus:outline-none"
                />
              </div>
            </div>

            {adminError && (
              <p className="text-xs font-semibold text-[#C83E2B] bg-[#C83E2B]/10 px-3 py-2 rounded-xl">
                {adminError}
              </p>
            )}

            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-2 py-3 rounded-xl text-sm font-bold bg-[#1B5E63] hover:bg-[#154C50] text-white shadow-md cursor-pointer"
            >
              Unlock Admin Portal
              <ArrowRight className="w-4 h-4" />
            </button>

            {/* Quick demo PIN fill */}
            <div className="pt-2 border-t border-[#D4AF37]/20 flex items-center justify-between text-[11px] text-[#625347] dark:text-[#C5B7A6]">
              <span className="inline-flex items-center gap-1">
                <KeyRound className="w-3 h-3 text-[#E59A24]" />
                Demo PIN: <strong className="font-mono">{ADMIN_CREDENTIALS[adminType].pin}</strong>
              </span>
              <button
                type="button"
                onClick={() => setAdminPin(ADMIN_CREDENTIALS[adminType].pin)}
                className="font-bold text-[#1B5E63] dark:text-[#7CD7DC] hover:underline cursor-pointer"
              >
                Auto-fill PIN
              </button>
            </div>
          </form>
        )}
      </motion.div>
    </div>
  );
};
