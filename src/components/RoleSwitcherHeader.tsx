import React from 'react';
import { motion } from 'framer-motion';
import {
  Sparkles,
  ScrollText,
  QrCode,
  ShieldCheck,
  Sun,
  Moon,
  LogOut,
} from 'lucide-react';
import { AppMode } from '../types';
import { LotusEmblem } from './Motifs';
import { useSankalpa } from '../context/SankalpaContext';

interface RoleSwitcherHeaderProps {
  activeMode: AppMode;
  onChangeMode: (mode: AppMode) => void;
  isDark: boolean;
  onToggleTheme: () => void;
}

interface NavItem {
  id: AppMode;
  label: string;
  shortLabel: string;
  icon: React.FC<{ className?: string }>;
}

const GUEST_MODES: NavItem[] = [
  { id: 'guest', label: 'Patrika', shortLabel: 'Patrika', icon: ScrollText },
  { id: 'lifafa', label: 'My Lifafa', shortLabel: 'Lifafa', icon: QrCode },
];

const ADMIN_MODES: NavItem[] = [
  { id: 'couple', label: 'Dreams', shortLabel: 'Dreams', icon: Sparkles },
  { id: 'sutradhar', label: 'Offerings', shortLabel: 'Ledger', icon: ShieldCheck },
  { id: 'guest', label: 'Patrika', shortLabel: 'Patrika', icon: ScrollText },
  { id: 'lifafa', label: 'Lifafas', shortLabel: 'Passes', icon: QrCode },
];

export const RoleSwitcherHeader: React.FC<RoleSwitcherHeaderProps> = ({
  activeMode,
  onChangeMode,
  isDark,
  onToggleTheme,
}) => {
  const { state, auth, isAdmin, isCloudBackend, logout } = useSankalpa();
  const visiblePassCount = isAdmin ? state.passes.length : auth?.myPassIds.length ?? 0;

  return (
    <header className="sticky top-0 z-40 px-3 sm:px-5 pt-2.5 pb-1.5">
      <div className="max-w-6xl mx-auto glass-brass rounded-2xl px-3 sm:px-4 py-2 shadow-md">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          {/* Brand */}
          <button
            type="button"
            onClick={() => onChangeMode(isAdmin ? 'couple' : 'guest')}
            className="flex items-center gap-2 text-left cursor-pointer"
          >
            <div className="w-8 h-8 rounded-full bg-gradient-to-br from-[#E59A24] to-[#C83E2B] flex items-center justify-center text-white shadow-sm">
              <LotusEmblem className="w-4 h-4" />
            </div>
            <div className="leading-tight">
              <span className="font-serif-display font-bold text-base sm:text-lg text-[#241C16] dark:text-[#F8F1E7]">
                Sankalpa
              </span>
              <span className="ml-2 text-[11px] font-semibold text-[#C83E2B] dark:text-[#F6B93B] hidden sm:inline">
                {state.profile.coupleNames}
              </span>
            </div>
          </button>

          {/* Role-Gated Navigation */}
          <nav
            aria-label="Primary navigation"
            className="order-3 md:order-2 w-full md:w-auto flex items-center justify-center gap-1 p-1 rounded-xl bg-[#FAF6F0]/85 dark:bg-[#1E1916]/85 border border-[#D4AF37]/25"
          >
            {(isAdmin ? ADMIN_MODES : GUEST_MODES).map((m) => {
              const Icon = m.icon;
              const isActive = activeMode === m.id;
              const { label, shortLabel } = m;

              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => onChangeMode(m.id)}
                  className={`relative flex-1 md:flex-initial flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs sm:text-[13px] font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                    isActive
                      ? 'text-white'
                      : 'text-[#625347] dark:text-[#C5B7A6] hover:text-[#241C16] dark:hover:text-white'
                  }`}
                >
                  {isActive && (
                    <motion.span
                      layoutId="activeNavPill"
                      transition={{ type: 'spring', stiffness: 450, damping: 34 }}
                      className={`absolute inset-0 rounded-lg shadow-sm ${
                        isAdmin
                          ? 'bg-[#1B5E63]'
                          : 'bg-gradient-to-r from-[#C83E2B] to-[#E59A24]'
                      }`}
                    />
                  )}
                  <span className="relative z-10 flex items-center gap-1.5">
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    <span className="hidden sm:inline">{label}</span>
                    <span className="sm:hidden">{shortLabel}</span>
                    {m.id === 'lifafa' && visiblePassCount > 0 && (
                      <span
                        className={`px-1.5 rounded-full text-[10px] font-bold ${
                          isActive
                            ? 'bg-white/25 text-white'
                            : 'bg-[#E59A24]/20 text-[#9A600A] dark:text-[#F6B93B]'
                        }`}
                      >
                        {visiblePassCount}
                      </span>
                    )}
                  </span>
                </button>
              );
            })}
          </nav>

          {/* Right Controls: User Avatar/Badge, Theme, Sign Out */}
          <div className="order-2 md:order-3 flex items-center gap-1.5">
            {auth && (
              <span
                title={`${auth.displayName}${auth.email ? ` (${auth.email})` : ''} • ${isCloudBackend ? 'Firebase Cloud' : 'Local Vault'}`}
                className={`hidden sm:inline-flex items-center gap-1.5 pl-1 pr-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                  isAdmin
                    ? 'bg-[#1B5E63]/12 border-[#1B5E63]/30 text-[#1B5E63] dark:text-[#7CD7DC]'
                    : 'bg-[#E59A24]/12 border-[#D4AF37]/30 text-[#8F590A] dark:text-[#F6B93B]'
                }`}
              >
                {auth.photoURL ? (
                  <img
                    src={auth.photoURL}
                    alt={auth.displayName}
                    className="w-5 h-5 rounded-full object-cover"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <span className="w-5 h-5 rounded-full bg-gradient-to-br from-[#C83E2B] to-[#E59A24] text-white text-[10px] flex items-center justify-center font-bold">
                    {auth.displayName[0]?.toUpperCase() || 'U'}
                  </span>
                )}
                <span>{isAdmin ? 'Admin' : auth.displayName.split(' ')[0]}</span>
              </span>
            )}

            <button
              type="button"
              onClick={onToggleTheme}
              aria-label="Toggle color theme"
              className="p-2 rounded-full border border-[#D4AF37]/35 bg-[#FFFDF9]/80 dark:bg-[#27201C] hover:border-[#E59A24] transition-colors cursor-pointer"
            >
              {isDark ? (
                <Sun className="w-3.5 h-3.5 text-[#F6B93B]" />
              ) : (
                <Moon className="w-3.5 h-3.5 text-[#1B5E63]" />
              )}
            </button>

            <button
              type="button"
              onClick={logout}
              title="Sign out / Switch login"
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full text-xs font-semibold border border-[#D4AF37]/35 bg-[#FFFDF9]/80 dark:bg-[#27201C] text-[#625347] dark:text-[#C5B7A6] hover:border-[#C83E2B] hover:text-[#C83E2B] transition-colors cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Sign Out</span>
            </button>
          </div>
        </div>
      </div>
    </header>
  );
};
