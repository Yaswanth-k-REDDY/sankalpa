import React, { useEffect, useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  QrCode,
  Download,
  Copy,
  Check,
  Play,
  Pause,
  Mic,
  Video,
  MessageSquareHeart,
  MailOpen,
  Mail,
  ArrowRight,
  KeyRound,
} from 'lucide-react';
import { useSankalpa } from '../context/SankalpaContext';
import { formatINR } from '../utils/auspicious';
import { DynamicQrSvg, LotusEmblem, MandalaWatermark } from '../components/Motifs';

interface ShagunLifafaModeProps {
  onGoToGuestPatrika: () => void;
}

export const ShagunLifafaMode: React.FC<ShagunLifafaModeProps> = ({ onGoToGuestPatrika }) => {
  const { state, auth, isAdmin, setActivePassId, unlockPassByCode, showToast } = useSankalpa();

  // Privacy guard: Normal guests only see their own created/unlocked Lifafas; Admin sees all.
  const visiblePasses = useMemo(() => {
    if (isAdmin) return state.passes;
    const allowed = new Set(auth?.myPassIds ?? []);
    return state.passes.filter((p) => allowed.has(p.id));
  }, [state.passes, isAdmin, auth?.myPassIds]);

  const activePass =
    visiblePasses.find((p) => p.id === state.activePassId) ?? visiblePasses[0];

  const [isUnfolded, setIsUnfolded] = useState(true);
  const [isPlayingNote, setIsPlayingNote] = useState(false);
  const [playProgress, setPlayProgress] = useState(0);
  const [copiedPass, setCopiedPass] = useState(false);
  const [lookupCode, setLookupCode] = useState('');
  const [lookupError, setLookupError] = useState('');

  useEffect(() => {
    setIsPlayingNote(false);
    setPlayProgress(0);
    setIsUnfolded(true);
  }, [activePass?.id]);

  useEffect(() => {
    if (!isPlayingNote || !activePass) return;
    const duration = activePass.noteDurationSec || 10;
    const interval = window.setInterval(() => {
      setPlayProgress((prev) => {
        if (prev >= duration) {
          setIsPlayingNote(false);
          return 0;
        }
        return +(prev + 0.1).toFixed(1);
      });
    }, 100);
    return () => window.clearInterval(interval);
  }, [isPlayingNote, activePass]);

  const handleLookupSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setLookupError('');
    if (!unlockPassByCode(lookupCode)) {
      setLookupError('Pass code not found.');
    } else {
      setLookupCode('');
    }
  };

  if (!activePass) {
    return (
      <div className="max-w-md mx-auto my-8 rounded-3xl silk-card p-6 sm:p-8 text-center space-y-5">
        <div className="w-12 h-12 mx-auto rounded-2xl bg-[#E59A24]/15 text-[#C83E2B] dark:text-[#F6B93B] flex items-center justify-center">
          <QrCode className="w-6 h-6" />
        </div>
        <div className="space-y-1">
          <h1 className="font-serif-display text-2xl font-bold text-[#241C16] dark:text-[#F8F1E7]">
            Your Stage Lifafa
          </h1>
          <p className="text-xs text-[#625347] dark:text-[#C5B7A6]">
            Bless a dream on the Patrika to generate your private QR Stage Pass.
          </p>
        </div>

        <button
          type="button"
          onClick={onGoToGuestPatrika}
          className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-xl text-xs font-bold bg-gradient-to-r from-[#C83E2B] to-[#E59A24] text-white shadow-sm cursor-pointer"
        >
          Browse Patrika <ArrowRight className="w-3.5 h-3.5" />
        </button>

        <form onSubmit={handleLookupSubmit} className="pt-4 border-t border-[#D4AF37]/20 space-y-2 text-left">
          <label className="text-[11px] font-bold text-[#625347] dark:text-[#C5B7A6] flex items-center gap-1">
            <KeyRound className="w-3 h-3 text-[#E59A24]" />
            Already have a pass code?
          </label>
          <div className="flex gap-2">
            <input
              type="text"
              value={lookupCode}
              onChange={(e) => setLookupCode(e.target.value)}
              placeholder="SNK-LIFAFA-8041"
              className="flex-1 px-3 py-2 rounded-xl text-xs font-mono uppercase bg-[#FAF6F0] dark:bg-[#1E1916] border border-[#D4AF37]/35 focus:outline-none"
            />
            <button
              type="submit"
              className="px-3.5 py-2 rounded-xl text-xs font-bold bg-[#1B5E63] text-white cursor-pointer"
            >
              Open
            </button>
          </div>
          {lookupError && <p className="text-[11px] font-semibold text-[#C83E2B]">{lookupError}</p>}
        </form>
      </div>
    );
  }

  const handleCopyPassDetails = async () => {
    const text = `Sankalpa Stage Pass • ${state.profile.coupleNames}\n${activePass.guestOrPodName} (${activePass.familyBranch})\n${formatINR(activePass.amount)} • Code: ${activePass.passCode}`;
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // ignore
    }
    setCopiedPass(true);
    showToast('Pass Copied');
    window.setTimeout(() => setCopiedPass(false), 2000);
  };

  const handleDownloadLifafaSvg = () => {
    const qrEl = document.getElementById('active-lifafa-qr');
    const qrInner = qrEl ? qrEl.innerHTML : '';
    const safeName = activePass.guestOrPodName.replace(/&/g, '&amp;').replace(/</g, '&lt;');
    const safeBranch = activePass.familyBranch.replace(/&/g, '&amp;').replace(/</g, '&lt;');
    const safeItem = (activePass.itemTitles[0] || 'Wedding Blessing')
      .slice(0, 52)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;');

    const cardSvg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="840" height="480" viewBox="0 0 840 480">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#2B1F16"/>
      <stop offset="100%" stop-color="#1A130E"/>
    </linearGradient>
  </defs>
  <rect width="840" height="480" rx="28" fill="url(#bg)"/>
  <rect x="18" y="18" width="804" height="444" rx="20" fill="none" stroke="#E59A24" stroke-width="2" stroke-opacity="0.7"/>
  <text x="52" y="74" fill="#F6B93B" font-family="Georgia, serif" font-size="14" letter-spacing="3">SANKALPA • SHAGUN LIFAFA</text>
  <text x="52" y="124" fill="#FFFDF9" font-family="Georgia, serif" font-size="38" font-weight="bold">A &amp; P  •  ${state.profile.coupleNames}</text>
  <text x="52" y="156" fill="#D5C5B2" font-family="sans-serif" font-size="14">${state.profile.weddingDateDisplay} • ${state.profile.locationShort}</text>
  <text x="52" y="232" fill="#FFFDF9" font-family="Georgia, serif" font-size="24" font-weight="bold">${safeName}</text>
  <text x="52" y="260" fill="#8BE0E5" font-family="sans-serif" font-size="14">${safeBranch}</text>
  <text x="52" y="330" fill="#F9DE8A" font-family="sans-serif" font-size="34" font-weight="bold">${formatINR(activePass.amount)}</text>
  <text x="52" y="362" fill="#E8DCCB" font-family="sans-serif" font-size="14">${safeItem}</text>
  <text x="52" y="424" fill="#C5B7A6" font-family="monospace" font-size="13">${activePass.passCode}</text>
  <g transform="translate(590, 120) scale(7)">${qrInner}</g>
</svg>`;

    const blob = new Blob([cardSvg], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activePass.passCode.toLowerCase()}.svg`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Lifafa Downloaded');
  };

  return (
    <div className="space-y-5">
      {/* Compact Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-serif-display text-2xl sm:text-3xl font-bold text-[#241C16] dark:text-[#F8F1E7]">
            {isAdmin ? 'All Shagun Lifafas' : 'My Shagun Lifafa'}
          </h1>
          <p className="text-xs text-[#625347] dark:text-[#C5B7A6]">
            Present this QR pass on the reception stage.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setIsUnfolded((u) => !u)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border border-[#D4AF37]/40 bg-[#FAF6F0] dark:bg-[#27201C] cursor-pointer"
          >
            {isUnfolded ? <Mail className="w-3.5 h-3.5 text-[#E59A24]" /> : <MailOpen className="w-3.5 h-3.5 text-[#E59A24]" />}
            {isUnfolded ? 'Seal' : 'Unfold'}
          </button>
          <button
            type="button"
            onClick={handleDownloadLifafaSvg}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-gradient-to-r from-[#C83E2B] to-[#E59A24] text-white shadow-sm cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Download
          </button>
        </div>
      </div>

      {/* Main Grid */}
      <div className={`grid gap-5 items-start ${visiblePasses.length > 1 ? 'lg:grid-cols-12' : 'max-w-3xl mx-auto'}`}>
        <div className={visiblePasses.length > 1 ? 'lg:col-span-8' : 'w-full'}>
          <AnimatePresence mode="wait">
            {!isUnfolded ? (
              <motion.div
                key="sealed"
                initial={{ opacity: 0, scale: 0.97 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.97 }}
                onClick={() => setIsUnfolded(true)}
                className="relative cursor-pointer overflow-hidden rounded-3xl bg-gradient-to-br from-[#3A2718] via-[#2A1D13] to-[#1A130E] border-2 border-[#E59A24]/70 p-10 text-center shadow-2xl marigold-glow"
              >
                <div className="absolute inset-0 holo-foil pointer-events-none" />
                <div className="relative z-10 py-6 space-y-4">
                  <div className="w-20 h-20 mx-auto rounded-full bg-gradient-to-br from-[#F9DE8A] to-[#B06C0C] p-0.5">
                    <div className="w-full h-full rounded-full bg-[#241911] flex flex-col items-center justify-center">
                      <LotusEmblem className="w-5 h-5 text-[#F6B93B]" />
                      <span className="font-serif-display text-base font-bold text-[#F9DE8A]">
                        {state.profile.monogram}
                      </span>
                    </div>
                  </div>
                  <h2 className="font-serif-display text-2xl font-bold text-white">
                    {activePass.guestOrPodName}
                  </h2>
                  <span className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#E59A24]/20 border border-[#F6B93B]/50 text-xs font-bold text-[#F9DE8A]">
                    <MailOpen className="w-3.5 h-3.5" /> Tap to Unfold
                  </span>
                </div>
              </motion.div>
            ) : (
              <motion.div
                key={activePass.id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#2B1F16] via-[#342419] to-[#1A130F] border-2 border-[#E59A24]/75 text-[#FFFDF9] shadow-2xl marigold-glow"
              >
                <div className="absolute inset-0 holo-foil pointer-events-none" />
                <MandalaWatermark className="w-64 h-64 text-[#E59A24] absolute -right-14 -top-14 opacity-20" />

                <div className="relative z-10 m-3 rounded-2xl border border-[#F6B93B]/30 p-4 sm:p-6 space-y-5">
                  {/* Card Top */}
                  <div className="flex items-center justify-between gap-3 pb-3.5 border-b border-[#F6B93B]/20">
                    <div className="flex items-center gap-3">
                      <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-[#F9DE8A] to-[#B06C0C] p-0.5 shrink-0">
                        <div className="w-full h-full rounded-[10px] bg-[#241911] flex flex-col items-center justify-center">
                          <span className="font-serif-display text-xs font-bold text-[#F9DE8A]">
                            {state.profile.monogram}
                          </span>
                        </div>
                      </div>
                      <div>
                        <div className="font-serif-display text-xl sm:text-2xl font-bold leading-none">
                          {state.profile.coupleNames}
                        </div>
                        <div className="text-[11px] text-[#D8C7B2] mt-1">
                          {state.profile.weddingDateDisplay} • {activePass.passCode}
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={handleCopyPassDetails}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-white/10 text-[#F9DE8A] cursor-pointer"
                    >
                      {copiedPass ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                      {copiedPass ? 'Copied' : 'Copy'}
                    </button>
                  </div>

                  {/* Middle: Details + QR */}
                  <div className="grid sm:grid-cols-12 gap-5 items-center">
                    <div className="sm:col-span-7 space-y-3">
                      <div>
                        <div className="font-serif-display text-xl sm:text-2xl font-bold">
                          {activePass.guestOrPodName}
                        </div>
                        <span className="inline-block mt-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#1B5E63]/55 text-[#AEECEF]">
                          {activePass.familyBranch}
                        </span>
                      </div>

                      <div className="flex items-baseline gap-3">
                        <span className="text-2xl sm:text-3xl font-extrabold text-[#F9DE8A]">
                          {formatINR(activePass.amount)}
                        </span>
                        <span className="font-mono text-[11px] text-[#C5B7A6]">
                          {activePass.itemCodes.join(', ')}
                        </span>
                      </div>

                      <p className="text-xs text-[#E8DCCB] leading-relaxed">
                        {activePass.itemTitles.join(' • ')}
                      </p>
                    </div>

                    <div className="sm:col-span-5 flex flex-col items-center">
                      <div className="p-2.5 rounded-2xl bg-[#FFFDF9] border-2 border-[#E59A24]">
                        <DynamicQrSvg
                          id="active-lifafa-qr"
                          value={`${activePass.passCode}|${activePass.amount}|${activePass.guestOrPodName}`}
                          size={148}
                        />
                      </div>
                      <span className="text-[10px] uppercase tracking-widest text-[#F9DE8A] font-bold mt-2">
                        Stage QR Pass
                      </span>
                    </div>
                  </div>

                  {/* 10s Note Player */}
                  <div className="rounded-xl bg-black/30 border border-[#F6B93B]/25 p-3.5 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#F9DE8A]">
                        {activePass.noteFormat === 'video' ? (
                          <Video className="w-3.5 h-3.5" />
                        ) : activePass.noteFormat === 'voice' ? (
                          <Mic className="w-3.5 h-3.5" />
                        ) : (
                          <MessageSquareHeart className="w-3.5 h-3.5" />
                        )}
                        10s Blessing Note
                      </span>
                      <button
                        type="button"
                        onClick={() => setIsPlayingNote((p) => !p)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-[#E59A24] text-[#1E1916] cursor-pointer"
                      >
                        {isPlayingNote ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                        {isPlayingNote ? 'Pause' : 'Play'}
                      </button>
                    </div>

                    <div className="flex items-center gap-2">
                      <div className="flex items-end gap-0.5 h-5 flex-1">
                        {Array.from({ length: 28 }).map((_, i) => {
                          const active = playProgress > (i / 28) * (activePass.noteDurationSec || 10);
                          return (
                            <span
                              key={i}
                              className={`flex-1 rounded-full ${
                                active ? 'bg-[#F9DE8A]' : 'bg-[#E59A24]/30'
                              }`}
                              style={{ height: `${30 + ((i * 29) % 70)}%` }}
                            />
                          );
                        })}
                      </div>
                      <span className="font-mono text-[11px] text-[#F6B93B] tabular-nums">
                        00:{String(Math.floor(playProgress)).padStart(2, '0')}
                      </span>
                    </div>

                    <p className="font-editorial italic text-sm sm:text-base text-[#FFF7EA]">
                      “{activePass.blessingMessage}”
                    </p>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Pass Switcher (shown only when >1 pass is visible to this user) */}
        {visiblePasses.length > 1 && (
          <aside className="lg:col-span-4 rounded-2xl silk-card p-4 space-y-2.5">
            <div className="text-xs font-bold uppercase tracking-wider text-[#625347] dark:text-[#C5B7A6]">
              Passes ({visiblePasses.length})
            </div>
            <div className="space-y-2 max-h-[380px] overflow-y-auto">
              {visiblePasses.map((pass) => (
                <button
                  key={pass.id}
                  type="button"
                  onClick={() => setActivePassId(pass.id)}
                  className={`w-full text-left p-3 rounded-xl border transition-all cursor-pointer ${
                    pass.id === activePass.id
                      ? 'bg-[#E59A24]/15 border-[#E59A24]'
                      : 'bg-[#FAF6F0]/70 dark:bg-[#1E1916]/70 border-[#D4AF37]/20'
                  }`}
                >
                  <div className="flex justify-between text-xs font-bold">
                    <span className="truncate pr-2 text-[#241C16] dark:text-[#F8F1E7]">
                      {pass.guestOrPodName}
                    </span>
                    <span className="text-[#C83E2B] dark:text-[#F6B93B] shrink-0">
                      {formatINR(pass.amount)}
                    </span>
                  </div>
                  <div className="text-[11px] text-[#625347] dark:text-[#C5B7A6] font-mono mt-0.5">
                    {pass.passCode}
                  </div>
                </button>
              ))}
            </div>
          </aside>
        )}
      </div>
    </div>
  );
};
