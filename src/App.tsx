import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { RotateCcw, Sparkles, X } from 'lucide-react';
import { AppMode } from './types';
import { SankalpaProvider, useSankalpa } from './context/SankalpaContext';
import { RoleSwitcherHeader } from './components/RoleSwitcherHeader';
import { AuthPages } from './components/AuthPages';
import { MarigoldConfetti } from './components/Motifs';
import { CoupleManifestationMode } from './modes/CoupleManifestationMode';
import { GuestPatrikaMode } from './modes/GuestPatrikaMode';
import { ShagunLifafaMode } from './modes/ShagunLifafaMode';
import { SutradharVaultMode } from './modes/SutradharVaultMode';

const THEME_STORAGE_KEY = 'sankalpa_color_scheme';

function applyColorScheme(dark: boolean) {
  const meta = document.querySelector('meta[name="color-scheme"]');
  if (meta) {
    meta.setAttribute('content', dark ? 'dark' : 'light');
  }
  document.documentElement.classList.toggle('dark', dark);
}

const SankalpaShell: React.FC = () => {
  const { state, auth, isAdmin, confettiTrigger, toast, dismissToast, resetDemoData } =
    useSankalpa();

  const [activeMode, setActiveMode] = useState<AppMode>('guest');
  const [isDark, setIsDark] = useState<boolean>(() => {
    try {
      return localStorage.getItem(THEME_STORAGE_KEY) === 'dark';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    applyColorScheme(isDark);
  }, [isDark]);

  // Set sensible default landing screen whenever login role changes
  useEffect(() => {
    if (!auth) return;
    if (auth.role === 'guest') {
      setActiveMode('guest');
    } else if (auth.role === 'admin-sutradhar') {
      setActiveMode('sutradhar');
    } else {
      setActiveMode('couple');
    }
  }, [auth?.role]);

  useEffect(() => {
    const handleStorage = (e: StorageEvent) => {
      if (e.key === THEME_STORAGE_KEY) {
        setIsDark(e.newValue === 'dark');
      }
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, []);

  const handleToggleTheme = () => {
    setIsDark((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(THEME_STORAGE_KEY, next ? 'dark' : 'light');
      } catch {
        // ignore
      }
      return next;
    });
  };

  const handleModeChange = (mode: AppMode) => {
    // Hard guard: normal guests cannot open admin routes
    if (!isAdmin && (mode === 'couple' || mode === 'sutradhar')) {
      setActiveMode('guest');
      return;
    }
    setActiveMode(mode);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  if (!auth) {
    return <AuthPages isDark={isDark} onToggleTheme={handleToggleTheme} />;
  }

  return (
    <div className="min-h-dvh flex flex-col mandala-bg-subtle">
      <MarigoldConfetti trigger={confettiTrigger} />

      <RoleSwitcherHeader
        activeMode={activeMode}
        onChangeMode={handleModeChange}
        isDark={isDark}
        onToggleTheme={handleToggleTheme}
      />

      <main className="flex-1 w-full max-w-6xl mx-auto px-3 sm:px-5 py-4 sm:py-6">
        <AnimatePresence mode="wait">
          <motion.div
            key={activeMode}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.2 }}
          >
            {activeMode === 'couple' && isAdmin && (
              <CoupleManifestationMode onGoToGuestPatrika={() => handleModeChange('guest')} />
            )}
            {activeMode === 'guest' && (
              <GuestPatrikaMode onViewStagePass={() => handleModeChange('lifafa')} />
            )}
            {activeMode === 'lifafa' && (
              <ShagunLifafaMode onGoToGuestPatrika={() => handleModeChange('guest')} />
            )}
            {activeMode === 'sutradhar' && isAdmin && <SutradharVaultMode />}
          </motion.div>
        </AnimatePresence>
      </main>

      {/* Compact Footer */}
      <footer className="mt-6 border-t border-[#D4AF37]/20 bg-[#FFFDF9]/75 dark:bg-[#191411]/85">
        <div className="max-w-6xl mx-auto px-4 py-4 flex flex-wrap items-center justify-between gap-3 text-xs text-[#625347] dark:text-[#C5B7A6]">
          <span className="font-medium">
            Sankalpa • {state.profile.coupleNames} ({state.profile.weddingDateDisplay})
          </span>

          {isAdmin && (
            <button
              type="button"
              onClick={resetDemoData}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border border-[#D4AF37]/35 hover:border-[#C83E2B] hover:text-[#C83E2B] transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              Reset Demo
            </button>
          )}
        </div>
      </footer>

      {/* Toast */}
      <AnimatePresence>
        {toast && (
          <motion.div
            key={toast.id}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 12 }}
            className="fixed bottom-4 right-4 z-50 max-w-xs glass-brass rounded-2xl px-4 py-3 shadow-xl border border-[#E59A24]/55 flex items-center gap-2.5"
          >
            <Sparkles className="w-4 h-4 text-[#E59A24] shrink-0" />
            <div className="min-w-0 flex-1">
              <div className="text-xs font-bold text-[#241C16] dark:text-[#F8F1E7]">
                {toast.title}
              </div>
              {toast.subtitle && (
                <div className="text-[11px] text-[#625347] dark:text-[#C5B7A6] truncate">
                  {toast.subtitle}
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={dismissToast}
              aria-label="Dismiss"
              className="text-[#625347] hover:text-[#241C16] dark:text-[#C5B7A6] cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export function App() {
  return (
    <SankalpaProvider>
      <SankalpaShell />
    </SankalpaProvider>
  );
}

export default App;
