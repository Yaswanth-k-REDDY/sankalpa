import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Mail,
  Lock,
  User,
  ShieldCheck,
  ArrowRight,
  Sun,
  Moon,
  Eye,
  EyeOff,
  KeyRound,
  Cloud,
  HardDrive,
  CheckCircle2,
  Loader2,
  ArrowLeft,
} from 'lucide-react';
import { useSankalpa } from '../context/SankalpaContext';
import { FAMILY_BRANCHES } from '../data/seedData';
import { FamilyBranch } from '../types';
import {
  ADMIN_INVITE_CODES,
  DEMO_GOOGLE_ACCOUNTS,
  evaluatePasswordStrength,
  type GoogleAccountProfile,
} from '../services/backend';
import { LotusEmblem, MandalaWatermark } from './Motifs';
import { NativeDialog } from './NativeDialog';

interface AuthPagesProps {
  isDark: boolean;
  onToggleTheme: () => void;
}

const GoogleIcon: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
    <path
      fill="#4285F4"
      d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.3h6.44a5.5 5.5 0 0 1-2.39 3.61v3h3.87c2.26-2.08 3.57-5.15 3.57-8.64Z"
    />
    <path
      fill="#34A853"
      d="M12 24c3.24 0 5.95-1.07 7.93-2.91l-3.87-3a7.17 7.17 0 0 1-10.67-3.77H1.4v3.09A12 12 0 0 0 12 24Z"
    />
    <path
      fill="#FBBC05"
      d="M5.39 14.32a7.18 7.18 0 0 1 0-4.64V6.59H1.4a12 12 0 0 0 0 10.82l3.99-3.09Z"
    />
    <path
      fill="#EA4335"
      d="M12 4.75c1.76 0 3.34.61 4.59 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.4 6.59l3.99 3.09A7.16 7.16 0 0 1 12 4.75Z"
    />
  </svg>
);

export const AuthPages: React.FC<AuthPagesProps> = ({ isDark, onToggleTheme }) => {
  const {
    state,
    isCloudBackend,
    registerWithEmail,
    loginWithEmail,
    loginWithAdminPin,
    loginWithGoogle,
    loginQuickGuest,
    requestPasswordReset,
  } = useSankalpa();

  const [view, setView] = useState<'login' | 'register' | 'reset'>('login');
  const [portal, setPortal] = useState<'guest' | 'admin'>('guest');
  const [adminRole, setAdminRole] = useState<'couple' | 'sutradhar'>('couple');

  // Shared form fields
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [familyBranch, setFamilyBranch] = useState<FamilyBranch>("Bride's Friends");
  const [adminCode, setAdminCode] = useState('');
  const [showPass, setShowPass] = useState(false);

  // Status
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [infoMsg, setInfoMsg] = useState('');

  // Local Google Picker fallback dialog (shown when Firebase keys are not set yet)
  const [googlePickerOpen, setGooglePickerOpen] = useState(false);
  const [customGoogleEmail, setCustomGoogleEmail] = useState('');
  const [customGoogleName, setCustomGoogleName] = useState('');

  const strength = evaluatePasswordStrength(password);

  const clearFeedback = () => {
    setErrorMsg('');
    setInfoMsg('');
  };

  const handleSignInSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    clearFeedback();
    setSubmitting(true);
    try {
      // Allow quick Admin PIN login when admin leaves email empty and enters PIN
      if (portal === 'admin' && !email.trim() && adminCode.trim()) {
        const res = await loginWithAdminPin(adminRole, adminCode);
        if (!res.ok) setErrorMsg(res.error || 'Invalid PIN');
        return;
      }

      const res = await loginWithEmail(email, password, portal);
      if (!res.ok) setErrorMsg(res.error || 'Sign in failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    clearFeedback();
    if (password !== confirmPassword) {
      setErrorMsg('Passwords do not match.');
      return;
    }
    setSubmitting(true);
    try {
      const accountType =
        portal === 'guest'
          ? 'guest'
          : adminRole === 'couple'
            ? 'admin-couple'
            : 'admin-sutradhar';
      const res = await registerWithEmail({
        displayName: fullName,
        email,
        password,
        familyBranch: portal === 'guest' ? familyBranch : undefined,
        accountType,
        adminInviteCode: portal === 'admin' ? adminCode : undefined,
      });
      if (!res.ok) setErrorMsg(res.error || 'Registration failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    clearFeedback();
    setSubmitting(true);
    try {
      const res = await requestPasswordReset(email);
      if (res.ok) setInfoMsg(res.message);
      else setErrorMsg(res.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleClick = async () => {
    clearFeedback();
    setSubmitting(true);
    try {
      const res = await loginWithGoogle(
        portal,
        portal === 'admin' ? adminRole : undefined,
        portal === 'admin' ? adminCode : undefined
      );
      if (res.needsGooglePicker) {
        setGooglePickerOpen(true);
      } else if (!res.ok) {
        setErrorMsg(res.error || 'Google sign-in failed.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handlePickLocalGoogleAccount = async (acc: GoogleAccountProfile) => {
    setGooglePickerOpen(false);
    clearFeedback();
    setSubmitting(true);
    try {
      const res = await loginWithGoogle(
        portal,
        portal === 'admin' ? adminRole : undefined,
        portal === 'admin' ? adminCode : undefined,
        acc
      );
      if (!res.ok) setErrorMsg(res.error || 'Google sign-in failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCustomGoogleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customGoogleEmail.trim()) return;
    await handlePickLocalGoogleAccount({
      email: customGoogleEmail.trim(),
      displayName: customGoogleName.trim() || customGoogleEmail.split('@')[0],
    });
  };

  const pickerAccounts =
    portal === 'admin'
      ? DEMO_GOOGLE_ACCOUNTS.filter((a) => a.email.includes('sankalpa.wed'))
      : DEMO_GOOGLE_ACCOUNTS.filter((a) => !a.email.includes('sankalpa.wed'));

  return (
    <div className="min-h-dvh flex flex-col items-center justify-center p-4 sm:p-6 mandala-bg-subtle relative overflow-hidden">
      <MandalaWatermark className="w-80 h-80 sm:w-[28rem] sm:h-[28rem] text-[#D4AF37] absolute -top-24 -right-24 opacity-30" />
      <MandalaWatermark className="w-72 h-72 text-[#C83E2B] absolute -bottom-24 -left-24 opacity-20" />

      {/* Top Controls: Backend Indicator + Theme */}
      <div className="fixed top-3.5 left-4 right-4 z-20 flex items-center justify-between pointer-events-none">
        <span className="pointer-events-auto inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold glass-brass text-[#625347] dark:text-[#C5B7A6]">
          {isCloudBackend ? (
            <>
              <Cloud className="w-3.5 h-3.5 text-[#3E6B48]" /> Firebase Cloud
            </>
          ) : (
            <>
              <HardDrive className="w-3.5 h-3.5 text-[#E59A24]" /> Local Vault
            </>
          )}
        </span>

        <button
          type="button"
          onClick={onToggleTheme}
          aria-label="Toggle theme"
          className="pointer-events-auto inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold glass-brass text-[#241C16] dark:text-[#F8F1E7] cursor-pointer"
        >
          {isDark ? (
            <Sun className="w-3.5 h-3.5 text-[#F6B93B]" />
          ) : (
            <Moon className="w-3.5 h-3.5 text-[#1B5E63]" />
          )}
          <span className="hidden sm:inline">{isDark ? 'Ivory' : 'Evening'}</span>
        </button>
      </div>

      {/* Centered Auth Card */}
      <motion.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        className="relative z-10 w-full max-w-md silk-card rounded-3xl p-6 sm:p-8 shadow-2xl space-y-5 mt-8 sm:mt-0"
      >
        {/* Brand Header */}
        <div className="text-center space-y-1.5">
          <div className="w-11 h-11 mx-auto rounded-2xl bg-gradient-to-br from-[#E59A24] to-[#C83E2B] text-white flex items-center justify-center shadow-md">
            <LotusEmblem className="w-6 h-6" />
          </div>
          <h1 className="font-serif-display text-2xl sm:text-3xl font-bold text-[#241C16] dark:text-[#F8F1E7]">
            {view === 'login' ? 'Sign In' : view === 'register' ? 'Create Account' : 'Reset Password'}
          </h1>
          <p className="text-xs font-semibold text-[#C83E2B] dark:text-[#F6B93B]">
            Sankalpa • {state.profile.coupleNames} ({state.profile.weddingDateDisplay})
          </p>
        </div>

        {/* Separate Guest vs Admin Portal Switcher */}
        {view !== 'reset' && (
          <div className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-[#FAF6F0] dark:bg-[#1E1916] border border-[#D4AF37]/30">
            <button
              type="button"
              onClick={() => {
                setPortal('guest');
                clearFeedback();
              }}
              className={`flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                portal === 'guest'
                  ? 'bg-gradient-to-r from-[#C83E2B] to-[#E59A24] text-white shadow-sm'
                  : 'text-[#625347] dark:text-[#C5B7A6]'
              }`}
            >
              <User className="w-3.5 h-3.5" />
              Guest
            </button>
            <button
              type="button"
              onClick={() => {
                setPortal('admin');
                clearFeedback();
              }}
              className={`flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                portal === 'admin'
                  ? 'bg-[#1B5E63] text-white shadow-sm'
                  : 'text-[#625347] dark:text-[#C5B7A6]'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              Admin
            </button>
          </div>
        )}

        {/* Admin Role Picker (Couple vs Sutradhar) */}
        {portal === 'admin' && view !== 'reset' && (
          <div className="grid grid-cols-2 gap-2">
            {(
              [
                { id: 'couple', label: 'Couple', code: ADMIN_INVITE_CODES.couple },
                { id: 'sutradhar', label: 'Sutradhar', code: ADMIN_INVITE_CODES.sutradhar },
              ] as const
            ).map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => {
                  setAdminRole(r.id);
                  clearFeedback();
                }}
                className={`px-3 py-2 rounded-xl text-left border transition-all cursor-pointer ${
                  adminRole === r.id
                    ? 'border-[#1B5E63] bg-[#1B5E63]/10'
                    : 'border-[#D4AF37]/25 bg-[#FAF6F0] dark:bg-[#1E1916]'
                }`}
              >
                <div className="text-xs font-bold text-[#241C16] dark:text-[#F8F1E7]">{r.label}</div>
                <div className="text-[10px] text-[#625347] dark:text-[#C5B7A6]">
                  PIN: <span className="font-mono font-bold">{r.code}</span>
                </div>
              </button>
            ))}
          </div>
        )}

        {/* Google Sign-In / Sign-Up Button */}
        {view !== 'reset' && (
          <div className="space-y-3">
            <button
              type="button"
              disabled={submitting}
              onClick={handleGoogleClick}
              className="w-full inline-flex items-center justify-center gap-2.5 py-2.5 px-4 rounded-xl text-sm font-bold bg-white dark:bg-[#2F2722] text-[#241C16] dark:text-[#F8F1E7] border border-[#D4AF37]/40 hover:border-[#E59A24] shadow-sm transition-all cursor-pointer disabled:opacity-60"
            >
              {submitting ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <GoogleIcon className="w-4 h-4" />
              )}
              <span>
                {view === 'login' ? 'Continue with Google' : 'Sign up with Google'}
              </span>
            </button>

            <div className="flex items-center gap-3 text-[11px] uppercase tracking-wider text-[#625347] dark:text-[#C5B7A6]">
              <span className="h-px flex-1 bg-[#D4AF37]/25" />
              <span>or with email</span>
              <span className="h-px flex-1 bg-[#D4AF37]/25" />
            </div>
          </div>
        )}

        {/* Animated Form Body */}
        <AnimatePresence mode="wait">
          {view === 'login' && (
            <motion.form
              key="login-form"
              initial={{ opacity: 0, x: -8 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 8 }}
              transition={{ duration: 0.18 }}
              onSubmit={handleSignInSubmit}
              className="space-y-3"
            >
              <div className="relative">
                <Mail className="w-4 h-4 text-[#625347] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  required={portal === 'guest' || !adminCode.trim()}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={
                    portal === 'admin'
                      ? adminRole === 'couple'
                        ? 'aarav.priya@sankalpa.wed'
                        : 'ananya.sutradhar@sankalpa.wed'
                      : 'Email address'
                  }
                  className="w-full pl-10 pr-3.5 py-2.5 rounded-xl text-sm bg-[#FAF6F0] dark:bg-[#1E1916] border border-[#D4AF37]/35 focus:border-[#E59A24] focus:outline-none"
                />
              </div>

              <div className="relative">
                <Lock className="w-4 h-4 text-[#625347] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type={showPass ? 'text' : 'password'}
                  required={portal === 'guest' || !adminCode.trim()}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Password"
                  className="w-full pl-10 pr-10 py-2.5 rounded-xl text-sm bg-[#FAF6F0] dark:bg-[#1E1916] border border-[#D4AF37]/35 focus:border-[#E59A24] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPass((s) => !s)}
                  aria-label="Toggle password visibility"
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#625347] hover:text-[#241C16] dark:text-[#C5B7A6] cursor-pointer"
                >
                  {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>

              {portal === 'admin' && (
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-[#1B5E63] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="password"
                    inputMode="numeric"
                    value={adminCode}
                    onChange={(e) => setAdminCode(e.target.value)}
                    placeholder={`Or quick Admin PIN (${ADMIN_INVITE_CODES[adminRole]})`}
                    className="w-full pl-10 pr-24 py-2.5 rounded-xl text-sm bg-[#FAF6F0] dark:bg-[#1E1916] border border-[#1B5E63]/35 focus:border-[#1B5E63] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setAdminCode(ADMIN_INVITE_CODES[adminRole])}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 px-2 py-1 rounded-lg text-[11px] font-bold bg-[#1B5E63]/15 text-[#1B5E63] dark:text-[#7CD7DC] cursor-pointer"
                  >
                    Fill PIN
                  </button>
                </div>
              )}

              <div className="flex items-center justify-between text-xs">
                <button
                  type="button"
                  onClick={() => {
                    clearFeedback();
                    setView('reset');
                  }}
                  className="font-semibold text-[#625347] dark:text-[#C5B7A6] hover:text-[#C83E2B] cursor-pointer"
                >
                  Forgot password?
                </button>
                {portal === 'guest' && (
                  <button
                    type="button"
                    onClick={() => loginQuickGuest()}
                    className="font-bold text-[#1B5E63] dark:text-[#7CD7DC] hover:underline cursor-pointer"
                  >
                    Quick Guest Entry →
                  </button>
                )}
              </div>

              {errorMsg && (
                <p className="text-xs font-semibold text-[#C83E2B] bg-[#C83E2B]/10 px-3 py-2 rounded-xl">
                  {errorMsg}
                </p>
              )}

              <button
                type="submit"
                disabled={submitting}
                className={`w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-bold text-white shadow-md cursor-pointer disabled:opacity-60 ${
                  portal === 'admin'
                    ? 'bg-[#1B5E63] hover:bg-[#154C50]'
                    : 'bg-gradient-to-r from-[#C83E2B] to-[#E59A24] hover:brightness-105'
                }`}
              >
                {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                {portal === 'admin' ? 'Sign In as Admin' : 'Sign In to Patrika'}
                <ArrowRight className="w-4 h-4" />
              </button>
            </motion.form>
          )}

          {view === 'register' && (
            <motion.form
              key="register-form"
              initial={{ opacity: 0, x: 8 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -8 }}
              transition={{ duration: 0.18 }}
              onSubmit={handleRegisterSubmit}
              className="space-y-3"
            >
              <div className="relative">
                <User className="w-4 h-4 text-[#625347] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Full Name"
                  className="w-full pl-10 pr-3.5 py-2.5 rounded-xl text-sm bg-[#FAF6F0] dark:bg-[#1E1916] border border-[#D4AF37]/35 focus:border-[#E59A24] focus:outline-none"
                />
              </div>

              <div className="relative">
                <Mail className="w-4 h-4 text-[#625347] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Email address"
                  className="w-full pl-10 pr-3.5 py-2.5 rounded-xl text-sm bg-[#FAF6F0] dark:bg-[#1E1916] border border-[#D4AF37]/35 focus:border-[#E59A24] focus:outline-none"
                />
              </div>

              {portal === 'guest' ? (
                <select
                  aria-label="Family Branch"
                  value={familyBranch}
                  onChange={(e) => setFamilyBranch(e.target.value as FamilyBranch)}
                  className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-[#FAF6F0] dark:bg-[#1E1916] border border-[#D4AF37]/35 focus:outline-none"
                >
                  {FAMILY_BRANCHES.map((b) => (
                    <option key={b} value={b}>
                      {b}
                    </option>
                  ))}
                </select>
              ) : (
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-[#1B5E63] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="password"
                    required
                    value={adminCode}
                    onChange={(e) => setAdminCode(e.target.value)}
                    placeholder={`Admin Invite Code (${ADMIN_INVITE_CODES[adminRole]})`}
                    className="w-full pl-10 pr-3.5 py-2.5 rounded-xl text-sm bg-[#FAF6F0] dark:bg-[#1E1916] border border-[#1B5E63]/35 focus:outline-none"
                  />
                </div>
              )}

              <div className="space-y-1.5">
                <div className="relative">
                  <Lock className="w-4 h-4 text-[#625347] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type={showPass ? 'text' : 'password'}
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Create password (6+ chars)"
                    className="w-full pl-10 pr-10 py-2.5 rounded-xl text-sm bg-[#FAF6F0] dark:bg-[#1E1916] border border-[#D4AF37]/35 focus:border-[#E59A24] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPass((s) => !s)}
                    aria-label="Toggle password visibility"
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#625347] cursor-pointer"
                  >
                    {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>

                {password.length > 0 && (
                  <div className="flex items-center gap-2 px-1">
                    <div className="flex gap-1 flex-1">
                      {[1, 2, 3].map((step) => (
                        <span
                          key={step}
                          className="h-1 flex-1 rounded-full transition-colors"
                          style={{
                            backgroundColor:
                              strength.score >= step ? strength.color : 'rgba(212,175,55,0.2)',
                          }}
                        />
                      ))}
                    </div>
                    <span className="text-[10px] font-bold" style={{ color: strength.color }}>
                      {strength.label}
                    </span>
                  </div>
                )}
              </div>

              <div className="relative">
                <Lock className="w-4 h-4 text-[#625347] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type={showPass ? 'text' : 'password'}
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Confirm password"
                  className="w-full pl-10 pr-3.5 py-2.5 rounded-xl text-sm bg-[#FAF6F0] dark:bg-[#1E1916] border border-[#D4AF37]/35 focus:border-[#E59A24] focus:outline-none"
                />
              </div>

              {errorMsg && (
                <p className="text-xs font-semibold text-[#C83E2B] bg-[#C83E2B]/10 px-3 py-2 rounded-xl">
                  {errorMsg}
                </p>
              )}

              <button
                type="submit"
                disabled={submitting}
                className={`w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-bold text-white shadow-md cursor-pointer disabled:opacity-60 ${
                  portal === 'admin'
                    ? 'bg-[#1B5E63] hover:bg-[#154C50]'
                    : 'bg-gradient-to-r from-[#C83E2B] to-[#E59A24] hover:brightness-105'
                }`}
              >
                {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                Create {portal === 'admin' ? 'Admin' : 'Guest'} Account
                <ArrowRight className="w-4 h-4" />
              </button>
            </motion.form>
          )}

          {view === 'reset' && (
            <motion.form
              key="reset-form"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              onSubmit={handleResetSubmit}
              className="space-y-3"
            >
              <p className="text-xs text-center text-[#625347] dark:text-[#C5B7A6]">
                Enter your email to receive a password reset link.
              </p>
              <div className="relative">
                <Mail className="w-4 h-4 text-[#625347] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Email address"
                  className="w-full pl-10 pr-3.5 py-2.5 rounded-xl text-sm bg-[#FAF6F0] dark:bg-[#1E1916] border border-[#D4AF37]/35 focus:outline-none"
                />
              </div>
              {errorMsg && (
                <p className="text-xs font-semibold text-[#C83E2B] bg-[#C83E2B]/10 px-3 py-2 rounded-xl">
                  {errorMsg}
                </p>
              )}
              {infoMsg && (
                <p className="text-xs font-semibold text-[#3E6B48] dark:text-[#8CD19B] bg-[#3E6B48]/12 px-3 py-2 rounded-xl flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  {infoMsg}
                </p>
              )}
              <button
                type="submit"
                disabled={submitting}
                className="w-full py-2.5 rounded-xl text-sm font-bold bg-gradient-to-r from-[#C83E2B] to-[#E59A24] text-white shadow-md cursor-pointer"
              >
                Send Reset Link
              </button>
              <button
                type="button"
                onClick={() => {
                  clearFeedback();
                  setView('login');
                }}
                className="w-full inline-flex items-center justify-center gap-1 text-xs font-semibold text-[#625347] dark:text-[#C5B7A6] cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" /> Back to Sign In
              </button>
            </motion.form>
          )}
        </AnimatePresence>

        {/* Bottom Mode Switcher: Sign In <-> Register */}
        {view !== 'reset' && (
          <div className="pt-3 border-t border-[#D4AF37]/20 text-center text-xs text-[#625347] dark:text-[#C5B7A6]">
            {view === 'login' ? (
              <>
                New to Sankalpa?{' '}
                <button
                  type="button"
                  onClick={() => {
                    clearFeedback();
                    setView('register');
                  }}
                  className="font-bold text-[#C83E2B] dark:text-[#F6B93B] hover:underline cursor-pointer"
                >
                  Create an account
                </button>
              </>
            ) : (
              <>
                Already have an account?{' '}
                <button
                  type="button"
                  onClick={() => {
                    clearFeedback();
                    setView('login');
                  }}
                  className="font-bold text-[#C83E2B] dark:text-[#F6B93B] hover:underline cursor-pointer"
                >
                  Sign in
                </button>
              </>
            )}
          </div>
        )}
      </motion.div>

      {/* Google Account Picker Dialog (Local Vault Mode fallback when Firebase keys aren't set yet) */}
      <NativeDialog
        open={googlePickerOpen}
        onClose={() => setGooglePickerOpen(false)}
        titleId="google-picker-title"
        title="Choose a Google Account"
        subtitle="Select an account to continue to Sankalpa (connect .env.local for live Google OAuth)"
        maxWidthClass="w-[min(92vw,26rem)]"
      >
        <div className="space-y-3">
          <div className="space-y-2">
            {pickerAccounts.map((acc) => (
              <button
                key={acc.email}
                type="button"
                onClick={() => handlePickLocalGoogleAccount(acc)}
                className="w-full flex items-center gap-3 p-3 rounded-2xl bg-[#FAF6F0] dark:bg-[#1E1916] border border-[#D4AF37]/30 hover:border-[#E59A24] text-left transition-all cursor-pointer"
              >
                <div className="w-9 h-9 rounded-full bg-gradient-to-br from-[#C83E2B] to-[#E59A24] text-white font-bold text-sm flex items-center justify-center shrink-0">
                  {acc.displayName[0]}
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-bold text-[#241C16] dark:text-[#F8F1E7] truncate">
                    {acc.displayName}
                  </div>
                  <div className="text-xs text-[#625347] dark:text-[#C5B7A6] truncate">
                    {acc.email}
                  </div>
                </div>
              </button>
            ))}
          </div>

          <form
            onSubmit={handleCustomGoogleSubmit}
            className="pt-3 border-t border-[#D4AF37]/20 space-y-2"
          >
            <div className="text-[11px] font-bold text-[#625347] dark:text-[#C5B7A6]">
              Or use another Google email:
            </div>
            <input
              type="text"
              value={customGoogleName}
              onChange={(e) => setCustomGoogleName(e.target.value)}
              placeholder="Your Name"
              className="w-full px-3 py-2 rounded-xl text-xs bg-[#FAF6F0] dark:bg-[#1E1916] border border-[#D4AF37]/35 focus:outline-none"
            />
            <div className="flex gap-2">
              <input
                type="email"
                required
                value={customGoogleEmail}
                onChange={(e) => setCustomGoogleEmail(e.target.value)}
                placeholder="you@gmail.com"
                className="flex-1 px-3 py-2 rounded-xl text-xs bg-[#FAF6F0] dark:bg-[#1E1916] border border-[#D4AF37]/35 focus:outline-none"
              />
              <button
                type="submit"
                className="px-3.5 py-2 rounded-xl text-xs font-bold bg-[#1B5E63] text-white cursor-pointer"
              >
                Continue
              </button>
            </div>
          </form>
        </div>
      </NativeDialog>
    </div>
  );
};
