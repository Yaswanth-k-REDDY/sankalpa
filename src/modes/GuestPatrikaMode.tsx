import React, { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  MapPin,
  PackageCheck,
  Sparkles,
  Lock,
  Timer,
  Users,
  CheckCircle2,
  Share2,
  Wand2,
  PlusCircle,
  Mic,
  Video,
  MessageSquareHeart,
  QrCode,
  ArrowRight,
  IndianRupee,
  Copy,
  Check,
} from 'lucide-react';
import { useSankalpa } from '../context/SankalpaContext';
import { FAMILY_BRANCHES, LIFE_CHAPTERS } from '../data/seedData';
import { CoBlessingPod, FamilyBranch, LifeChapter, ManifestationItem } from '../types';
import {
  AUSPICIOUS_PRESETS,
  computeAuspiciousMatch,
  formatINR,
  getRemainingAmount,
  getTotalPodFunded,
  isActivelyLocked,
  isAuspicious,
  isGuestFulfilled,
  makeAuspicious,
} from '../utils/auspicious';
import { ItemIcon, MandalaWatermark } from '../components/Motifs';
import { NativeDialog } from '../components/NativeDialog';

interface GuestPatrikaModeProps {
  onViewStagePass: () => void;
}

type StatusFilter = 'All' | 'Available' | 'Pod Open' | 'Fulfilled';

type BlessingModalState =
  | null
  | { kind: 'claim'; item: ManifestationItem }
  | { kind: 'join-pod'; item: ManifestationItem; pod: CoBlessingPod }
  | { kind: 'new-pod'; item: ManifestationItem }
  | {
      kind: 'smart-split';
      totalAmount: number;
      allocations: { item: ManifestationItem; amount: number; mode: 'full-claim' | 'pod-contribution' }[];
    };

function formatCountdown(targetISO: string, nowMs: number) {
  const diff = Math.max(0, new Date(targetISO).getTime() - nowMs);
  return {
    days: Math.floor(diff / (1000 * 60 * 60 * 24)),
    hours: Math.floor((diff / (1000 * 60 * 60)) % 24),
    mins: Math.floor((diff / (1000 * 60)) % 60),
  };
}

function formatTimerMs(ms: number) {
  const clamped = Math.max(0, Math.floor(ms / 1000));
  return `${String(Math.floor(clamped / 60)).padStart(2, '0')}:${String(clamped % 60).padStart(2, '0')}`;
}

export const GuestPatrikaMode: React.FC<GuestPatrikaModeProps> = ({ onViewStagePass }) => {
  const {
    state,
    auth,
    isAdmin,
    toggleWeddingMode,
    acquireLock,
    releaseLock,
    completeOnlineClaim,
    contributeToPod,
    createNewPod,
    completeSmartSplit,
    showToast,
  } = useSankalpa();

  const [nowMs, setNowMs] = useState(Date.now());
  const [chapterFilter, setChapterFilter] = useState<LifeChapter | 'All'>('All');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('All');
  const [matcherInput, setMatcherInput] = useState('2101');
  const [modal, setModal] = useState<BlessingModalState>(null);

  const [guestName, setGuestName] = useState('');
  const [familyBranch, setFamilyBranch] = useState<FamilyBranch>("Bride's Friends");
  const [shagunAmount, setShagunAmount] = useState('2101');
  const [podName, setPodName] = useState('');
  const [podTargetMembers, setPodTargetMembers] = useState(5);
  const [blessingMessage, setBlessingMessage] = useState('');
  const [noteFormat, setNoteFormat] = useState<'voice' | 'video' | 'written'>('voice');
  const [modalError, setModalError] = useState('');
  const [completedPassCode, setCompletedPassCode] = useState<string | null>(null);
  const [createdPodInvite, setCreatedPodInvite] = useState<string | null>(null);
  const [copiedInviteId, setCopiedInviteId] = useState<string | null>(null);

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const countdown = useMemo(
    () => formatCountdown(state.profile.weddingDateISO, nowMs),
    [state.profile.weddingDateISO, nowMs]
  );

  const publishedItems = useMemo(
    () => state.items.filter((i) => i.publishedToPatrika),
    [state.items]
  );

  const parsedMatcherNum = Math.max(0, Number(matcherInput) || 0);
  const smartMatch = useMemo(() => {
    if (parsedMatcherNum < 101) return null;
    return computeAuspiciousMatch(parsedMatcherNum, publishedItems);
  }, [parsedMatcherNum, publishedItems]);

  const filteredItems = useMemo(() => {
    return publishedItems.filter((item) => {
      if (chapterFilter !== 'All' && item.chapter !== chapterFilter) return false;
      const fulfilled = isGuestFulfilled(item);
      if (statusFilter === 'Available' && fulfilled) return false;
      if (statusFilter === 'Pod Open' && (fulfilled || !item.allowGroupPod)) return false;
      if (statusFilter === 'Fulfilled' && !fulfilled) return false;
      return true;
    });
  }, [publishedItems, chapterFilter, statusFilter]);

  const defaultGuestDisplay =
    auth && auth.role === 'guest' && auth.displayName !== 'Wedding Guest' ? auth.displayName : '';

  const resetModalForm = (defaultAmount: number, defaultMessage: string) => {
    setGuestName(defaultGuestDisplay);
    setFamilyBranch("Bride's Friends");
    setShagunAmount(String(defaultAmount));
    setPodName('');
    setPodTargetMembers(5);
    setBlessingMessage(defaultMessage);
    setNoteFormat('voice');
    setModalError('');
    setCompletedPassCode(null);
    setCreatedPodInvite(null);
  };

  const openClaimModal = (item: ManifestationItem) => {
    acquireLock(item.id, 'Guest');
    resetModalForm(makeAuspicious(item.price), `Wishing you endless joy & love. Shubh Vivah!`);
    setModal({ kind: 'claim', item });
  };

  const openJoinPodModal = (item: ManifestationItem, pod: CoBlessingPod) => {
    resetModalForm(2101, `Happy to chip in with ${pod.podName}!`);
    setFamilyBranch(pod.familyBranch);
    setModal({ kind: 'join-pod', item, pod });
  };

  const openNewPodModal = (item: ManifestationItem) => {
    resetModalForm(2101, `Sending love & blessings from our squad!`);
    setPodName('Nandyal Cousins Squad');
    setModal({ kind: 'new-pod', item });
  };

  const openSmartSplitModal = () => {
    if (!smartMatch) return;
    resetModalForm(
      smartMatch.totalAmount,
      `Warmest Shagun of ${formatINR(smartMatch.totalAmount)} for your new home!`
    );
    setModal({
      kind: 'smart-split',
      totalAmount: smartMatch.totalAmount,
      allocations: smartMatch.allocations,
    });
  };

  const handleCloseModal = (keepLock = false) => {
    if (modal?.kind === 'claim' && !completedPassCode && !keepLock) {
      releaseLock(modal.item.id);
    }
    setModal(null);
    setCompletedPassCode(null);
    setCreatedPodInvite(null);
  };

  const handleCopyWhatsAppInvite = async (pod: CoBlessingPod, itemTitle: string) => {
    const shareText = `Join "${pod.podName}" to gift "${itemTitle}" for Aarav & Priya's wedding: ${state.profile.shareableSlug}?pod=${pod.inviteCode}`;
    try {
      await navigator.clipboard.writeText(shareText);
    } catch {
      // ignore
    }
    setCopiedInviteId(pod.id);
    showToast('Invite Copied');
    window.setTimeout(() => setCopiedInviteId(null), 2000);
  };

  const handleConfirmBlessing = (e: React.FormEvent) => {
    e.preventDefault();
    if (!modal) return;
    if (!guestName.trim()) {
      setModalError('Enter your name.');
      return;
    }
    if (!blessingMessage.trim()) {
      setModalError('Add a short blessing message.');
      return;
    }
    const numericAmount = Math.round(Number(shagunAmount) || 0);
    if (modal.kind !== 'smart-split' && numericAmount < 101) {
      setModalError('Minimum Shagun is ₹101.');
      return;
    }

    if (modal.kind === 'claim') {
      const pass = completeOnlineClaim({
        itemId: modal.item.id,
        guestName: guestName.trim(),
        familyBranch,
        amount: numericAmount,
        blessingMessage: blessingMessage.trim(),
        noteFormat,
      });
      if (pass) setCompletedPassCode(pass.passCode);
    } else if (modal.kind === 'join-pod') {
      const pass = contributeToPod({
        itemId: modal.item.id,
        podId: modal.pod.id,
        guestName: guestName.trim(),
        familyBranch,
        amount: numericAmount,
        blessingMessage: blessingMessage.trim(),
        noteFormat,
      });
      if (pass) setCompletedPassCode(pass.passCode);
    } else if (modal.kind === 'new-pod') {
      if (!podName.trim()) {
        setModalError('Enter a pod name.');
        return;
      }
      const res = createNewPod({
        itemId: modal.item.id,
        podName: podName.trim(),
        hostName: guestName.trim(),
        familyBranch,
        targetMembers: podTargetMembers,
        amount: numericAmount,
        blessingMessage: blessingMessage.trim(),
        noteFormat,
      });
      if (res) {
        setCompletedPassCode(res.pass.passCode);
        setCreatedPodInvite(
          `Join "${res.pod.podName}" for Aarav & Priya: ${state.profile.shareableSlug}?pod=${res.pod.inviteCode}`
        );
      }
    } else if (modal.kind === 'smart-split') {
      const pass = completeSmartSplit({
        allocations: modal.allocations.map((a) => ({
          itemId: a.item.id,
          amount: a.amount,
          mode: a.mode,
        })),
        guestName: guestName.trim(),
        familyBranch,
        blessingMessage: blessingMessage.trim(),
        noteFormat,
      });
      if (pass) setCompletedPassCode(pass.passCode);
    }
  };

  const liveClaimItem =
    modal?.kind === 'claim' ? state.items.find((i) => i.id === modal.item.id) : undefined;
  const lockRemainingMs =
    liveClaimItem?.activeLock && liveClaimItem.activeLock.expiresAt > nowMs
      ? liveClaimItem.activeLock.expiresAt - nowMs
      : 0;

  if (!state.profile.weddingModeUnlocked) {
    return (
      <section className="max-w-md mx-auto my-12 rounded-3xl silk-card p-8 text-center space-y-4">
        <Lock className="w-8 h-8 mx-auto text-[#C83E2B] dark:text-[#F6B93B]" />
        <h1 className="font-serif-display text-2xl font-bold">Patrika Coming Soon</h1>
        <p className="text-xs text-[#625347] dark:text-[#C5B7A6]">
          {state.profile.coupleNames} haven’t opened the public registry yet.
        </p>
        {isAdmin && (
          <button
            type="button"
            onClick={toggleWeddingMode}
            className="px-5 py-2.5 rounded-xl text-xs font-bold bg-gradient-to-r from-[#C83E2B] to-[#E59A24] text-white cursor-pointer"
          >
            Unlock Patrika Now
          </button>
        )}
      </section>
    );
  }

  return (
    <div className="space-y-6">
      {/* Compact Digital Patrika Hero */}
      <section className="relative overflow-hidden rounded-3xl silk-card p-5 sm:p-7 border border-[#D4AF37]/45">
        <MandalaWatermark className="w-64 h-64 text-[#D4AF37] absolute -right-20 -top-20 opacity-30" />

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-2 max-w-xl">
            <span className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#C83E2B] dark:text-[#F6B93B]">
              {state.profile.weddingDateDisplay} • {state.profile.locationShort}
            </span>
            <h1 className="font-serif-display text-3xl sm:text-4xl font-bold text-[#241C16] dark:text-[#F8F1E7]">
              {state.profile.coupleNames}
            </h1>
            <p className="font-editorial italic text-base sm:text-lg text-[#4E4137] dark:text-[#DFD3C3]">
              “Your presence is our greatest blessing. Help bring an everyday dream to life.”
            </p>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 pt-1 text-xs text-[#625347] dark:text-[#C5B7A6]">
              <span className="inline-flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5 text-[#C83E2B]" />
                Rajamahendravaram & Hyderabad
              </span>
              <span className="inline-flex items-center gap-1 text-[#1B5E63] dark:text-[#7CD7DC] font-medium">
                <PackageCheck className="w-3.5 h-3.5" />
                Shipped home post-honeymoon • Zero hall luggage
              </span>
            </div>
          </div>

          {/* Minimal Countdown */}
          <div className="grid grid-cols-3 gap-2 sm:w-56 shrink-0">
            {[
              { label: 'Days', val: countdown.days },
              { label: 'Hrs', val: countdown.hours },
              { label: 'Min', val: countdown.mins },
            ].map((u) => (
              <div
                key={u.label}
                className="rounded-2xl bg-[#FAF6F0] dark:bg-[#1E1916] border border-[#D4AF37]/30 py-2.5 text-center"
              >
                <div className="text-lg sm:text-xl font-extrabold tabular-nums text-[#241C16] dark:text-[#F8F1E7]">
                  {u.val}
                </div>
                <div className="text-[10px] font-semibold uppercase text-[#625347] dark:text-[#C5B7A6]">
                  {u.label}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Compact Auspicious Shagun Matcher */}
      <section className="rounded-2xl bg-gradient-to-r from-[#FFF8EA] via-[#FFFDF9] to-[#F3F8F8] dark:from-[#2A221B] dark:via-[#241E1A] dark:to-[#1B2526] border border-[#E59A24]/45 p-4 sm:p-5">
        <div className="flex flex-col lg:flex-row lg:items-center gap-4 justify-between">
          <div className="space-y-2.5 lg:max-w-sm">
            <div className="flex items-center gap-1.5 text-xs font-bold text-[#9C610C] dark:text-[#F6B93B]">
              <Wand2 className="w-3.5 h-3.5" />
              Auspicious Shagun Matcher
            </div>
            <div className="flex items-center gap-2">
              <div className="relative w-32">
                <IndianRupee className="w-3.5 h-3.5 text-[#E59A24] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="number"
                  min={101}
                  value={matcherInput}
                  onChange={(e) => setMatcherInput(e.target.value)}
                  aria-label="Auspicious amount"
                  className="w-full pl-8 pr-2.5 py-2 rounded-xl text-sm font-extrabold bg-[#FFFDF9] dark:bg-[#1E1916] border border-[#D4AF37]/45 focus:outline-none"
                />
              </div>
              <div className="flex flex-wrap gap-1">
                {AUSPICIOUS_PRESETS.map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => setMatcherInput(String(amt))}
                    className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold border cursor-pointer ${
                      parsedMatcherNum === amt
                        ? 'bg-[#C83E2B] text-white border-[#C83E2B]'
                        : 'bg-[#FFFDF9] dark:bg-[#1E1916] border-[#D4AF37]/30 text-[#625347] dark:text-[#C5B7A6]'
                    }`}
                  >
                    {formatINR(amt)}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {smartMatch && (
            <div className="flex-1 flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-2xl bg-[#FFFDF9]/95 dark:bg-[#1E1916]/85 border border-[#D4AF37]/35">
              <div className="min-w-0 space-y-1">
                <div className="text-[11px] font-bold uppercase tracking-wider text-[#1B5E63] dark:text-[#7CD7DC]">
                  {smartMatch.type === 'exact' ? 'Exact Match' : 'Smart Split'}
                </div>
                <div className="text-xs sm:text-sm font-bold text-[#241C16] dark:text-[#F8F1E7] truncate">
                  {smartMatch.allocations
                    .map((a) => `${a.item.title.split(' ').slice(0, 3).join(' ')} (${formatINR(a.amount)})`)
                    .join(' + ')}
                </div>
              </div>
              <button
                type="button"
                onClick={openSmartSplitModal}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-gradient-to-r from-[#C83E2B] to-[#E59A24] text-white shadow-sm shrink-0 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                Bless {formatINR(smartMatch.totalAmount)}
              </button>
            </div>
          )}
        </div>
      </section>

      {/* Simple Scrollable Filter Strip */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
          {(['All', ...LIFE_CHAPTERS.map((c) => c.id)] as const).map((chap) => (
            <button
              key={chap}
              type="button"
              onClick={() => setChapterFilter(chap)}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                chapterFilter === chap
                  ? 'bg-[#241C16] dark:bg-[#E59A24] text-white dark:text-[#1E1916]'
                  : 'silk-card text-[#625347] dark:text-[#C5B7A6]'
              }`}
            >
              {chap === 'All' ? 'All Chapters' : chap}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto">
          {(['All', 'Available', 'Pod Open', 'Fulfilled'] as StatusFilter[]).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-2.5 py-1 rounded-full text-[11px] font-bold whitespace-nowrap cursor-pointer ${
                statusFilter === st
                  ? 'bg-[#1B5E63] text-white'
                  : 'bg-[#FAF6F0] dark:bg-[#27201C] text-[#625347] dark:text-[#C5B7A6] border border-[#D4AF37]/25'
              }`}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      {/* Clean Responsive Dream Grid */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
        {filteredItems.map((item) => {
          const fulfilled = isGuestFulfilled(item);
          const locked = !fulfilled && isActivelyLocked(item, nowMs);
          const lockLeft = locked && item.activeLock ? item.activeLock.expiresAt - nowMs : 0;
          const podFunded = getTotalPodFunded(item);
          const remaining = getRemainingAmount(item);
          const pct = fulfilled ? 100 : Math.min(100, Math.round((podFunded / item.price) * 100));

          return (
            <motion.article
              key={item.id}
              layout
              className={`rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-4 transition-all ${
                fulfilled
                  ? 'bg-[#F5FAF6] dark:bg-[#1E2720] border border-[#3E6B48]/40 opacity-90'
                  : locked
                    ? 'silk-card border-2 border-[#C83E2B]/60'
                    : 'silk-card hover:border-[#E59A24]/70'
              }`}
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div
                      className={`w-9 h-9 rounded-xl flex items-center justify-center border ${
                        fulfilled
                          ? 'bg-[#3E6B48] text-white border-[#3E6B48]'
                          : 'bg-[#FAF6F0] dark:bg-[#1E1916] text-[#C83E2B] dark:text-[#F6B93B] border-[#D4AF37]/35'
                      }`}
                    >
                      <ItemIcon icon={item.accentIcon} className="w-4 h-4" />
                    </div>
                    <span className="text-lg font-extrabold text-[#241C16] dark:text-[#F8F1E7]">
                      {formatINR(item.price)}
                    </span>
                  </div>

                  {fulfilled ? (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#3E6B48] text-white">
                      <CheckCircle2 className="w-3 h-3" />
                      Blessed
                    </span>
                  ) : locked ? (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#C83E2B] text-white">
                      <Timer className="w-3 h-3" />
                      {formatTimerMs(lockLeft)}
                    </span>
                  ) : item.allowGroupPod ? (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#1B5E63]/15 text-[#1B5E63] dark:text-[#7CD7DC]">
                      <Users className="w-3 h-3" />
                      Group Pod
                    </span>
                  ) : (
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#E59A24]/15 text-[#9C610C] dark:text-[#F6B93B]">
                      Open
                    </span>
                  )}
                </div>

                <div>
                  <h3 className="font-serif-display text-base sm:text-lg font-bold text-[#241C16] dark:text-[#F8F1E7] leading-snug">
                    {item.title}
                  </h3>
                  <p className="text-xs italic text-[#625347] dark:text-[#C5B7A6] mt-1.5 line-clamp-2">
                    “{item.storyNote}”
                  </p>
                </div>

                {/* Fulfilled — Privacy Protected (hides who gave / exact offering) */}
                {fulfilled && (
                  <div className="text-xs font-semibold text-[#3E6B48] dark:text-[#8CD19B] bg-[#3E6B48]/10 px-3 py-2 rounded-xl">
                    Already fulfilled — protected from duplicates.
                  </div>
                )}

                {/* Open Group Pods (hides individual amounts, shows collective progress) */}
                {!fulfilled && item.allowGroupPod && (
                  <div className="space-y-2.5">
                    <div>
                      <div className="flex justify-between text-[11px] mb-1">
                        <span className="font-semibold text-[#1B5E63] dark:text-[#7CD7DC]">
                          {pct}% funded
                        </span>
                        <span className="text-[#625347] dark:text-[#C5B7A6]">
                          {formatINR(remaining)} left
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-[#E59A24]/15 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-[#1B5E63] to-[#E59A24]"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>

                    {item.pods.map((pod) => (
                      <div
                        key={pod.id}
                        className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-[#FAF6F0] dark:bg-[#1E1916] border border-[#D4AF37]/25"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-bold truncate text-[#241C16] dark:text-[#F8F1E7]">
                            {pod.podName}
                          </div>
                          <div className="text-[10px] text-[#1B5E63] dark:text-[#7CD7DC] font-semibold">
                            {pod.contributions.length}/{pod.targetMembers} joined
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleCopyWhatsAppInvite(pod, item.title)}
                            title="Copy invite"
                            className="p-1.5 rounded-lg bg-[#3E6B48]/15 text-[#3E6B48] dark:text-[#8CD19B] cursor-pointer"
                          >
                            {copiedInviteId === pod.id ? (
                              <Check className="w-3.5 h-3.5" />
                            ) : (
                              <Share2 className="w-3.5 h-3.5" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => openJoinPodModal(item, pod)}
                            className="px-2.5 py-1.5 rounded-lg text-[11px] font-bold bg-[#1B5E63] text-white cursor-pointer"
                          >
                            Join
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Action Buttons */}
              {!fulfilled && (
                <div className="space-y-2 pt-2 border-t border-[#D4AF37]/15">
                  {locked ? (
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => openClaimModal(item)}
                        className="flex-1 py-2 rounded-xl text-xs font-bold bg-[#C83E2B] text-white cursor-pointer"
                      >
                        Resume ({formatTimerMs(lockLeft)})
                      </button>
                      <button
                        type="button"
                        onClick={() => releaseLock(item.id)}
                        className="px-3 py-2 rounded-xl text-xs font-semibold border border-[#D4AF37]/40 cursor-pointer"
                      >
                        Release
                      </button>
                    </div>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => openClaimModal(item)}
                        className="w-full py-2.5 px-3 rounded-xl text-xs font-bold bg-gradient-to-r from-[#C83E2B] to-[#E59A24] text-white shadow-sm hover:brightness-105 cursor-pointer"
                      >
                        Claim & Bless • {formatINR(makeAuspicious(item.price))}
                      </button>
                      {item.allowGroupPod && (
                        <button
                          type="button"
                          onClick={() => openNewPodModal(item)}
                          className="w-full inline-flex items-center justify-center gap-1 py-1.5 rounded-xl text-xs font-bold text-[#1B5E63] dark:text-[#7CD7DC] hover:bg-[#1B5E63]/10 cursor-pointer"
                        >
                          <PlusCircle className="w-3.5 h-3.5" />
                          Start Co-Blessing Pod
                        </button>
                      )}
                    </>
                  )}
                </div>
              )}
            </motion.article>
          );
        })}
      </section>

      {/* Blessing Modal */}
      <NativeDialog
        open={Boolean(modal)}
        onClose={() => handleCloseModal(false)}
        titleId="blessing-modal-title"
        title={
          completedPassCode
            ? 'Lifafa Sealed!'
            : modal?.kind === 'claim'
              ? 'Claim & Bless'
              : modal?.kind === 'join-pod'
                ? `Join ${modal.pod.podName}`
                : modal?.kind === 'new-pod'
                  ? 'Start a Co-Blessing Pod'
                  : 'Confirm Auspicious Split'
        }
        subtitle={
          completedPassCode
            ? `Pass ${completedPassCode} ready for reception stage.`
            : modal?.kind === 'smart-split'
              ? `Total ${formatINR(modal.totalAmount)}`
              : modal?.item.title
        }
      >
        {completedPassCode ? (
          <div className="space-y-4 text-center py-2">
            <div className="w-14 h-14 mx-auto rounded-full bg-gradient-to-br from-[#E59A24] to-[#C83E2B] text-white flex items-center justify-center shadow-lg">
              <QrCode className="w-7 h-7" />
            </div>
            <div className="font-mono text-xs font-bold text-[#C83E2B] dark:text-[#F6B93B]">
              {completedPassCode}
            </div>
            {createdPodInvite && (
              <div className="p-3 rounded-xl bg-[#3E6B48]/10 border border-[#3E6B48]/30 text-left space-y-2">
                <p className="text-xs break-words">{createdPodInvite}</p>
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(createdPodInvite);
                    } catch {
                      // ignore
                    }
                    showToast('Invite Copied');
                  }}
                  className="inline-flex items-center gap-1 px-3 py-1 rounded-lg text-xs font-bold bg-[#3E6B48] text-white cursor-pointer"
                >
                  <Copy className="w-3 h-3" /> Copy WhatsApp Invite
                </button>
              </div>
            )}
            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={() => handleCloseModal(false)}
                className="flex-1 py-2.5 rounded-xl text-xs font-semibold border border-[#D4AF37]/35 cursor-pointer"
              >
                Done
              </button>
              <button
                type="button"
                onClick={() => {
                  handleCloseModal(false);
                  onViewStagePass();
                }}
                className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-xs font-bold bg-gradient-to-r from-[#C83E2B] to-[#E59A24] text-white cursor-pointer"
              >
                View My Lifafa <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleConfirmBlessing} className="space-y-3.5">
            {modal?.kind === 'claim' && (
              <div className="flex items-center justify-between px-3.5 py-2 rounded-xl bg-[#C83E2B]/10 text-xs font-bold text-[#C83E2B] dark:text-[#F6B93B]">
                <span className="inline-flex items-center gap-1.5">
                  <Timer className="w-3.5 h-3.5" /> Held exclusively for you
                </span>
                <span className="font-mono">{formatTimerMs(lockRemainingMs || 600000)}</span>
              </div>
            )}

            {modal?.kind === 'new-pod' && (
              <div className="grid grid-cols-3 gap-2.5">
                <div className="col-span-2">
                  <label className="block text-xs font-bold mb-1">Pod Name</label>
                  <input
                    type="text"
                    required
                    value={podName}
                    onChange={(e) => setPodName(e.target.value)}
                    placeholder="Nandyal Cousins"
                    className="w-full px-3 py-2 rounded-xl text-sm bg-[#FAF6F0] dark:bg-[#1E1916] border border-[#D4AF37]/35 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">Size</label>
                  <input
                    type="number"
                    min={2}
                    max={20}
                    value={podTargetMembers}
                    onChange={(e) => setPodTargetMembers(Number(e.target.value) || 5)}
                    className="w-full px-3 py-2 rounded-xl text-sm font-bold bg-[#FAF6F0] dark:bg-[#1E1916] border border-[#D4AF37]/35 focus:outline-none"
                  />
                </div>
              </div>
            )}

            <div className="grid sm:grid-cols-2 gap-2.5">
              <div>
                <label className="block text-xs font-bold mb-1">Your Name *</label>
                <input
                  type="text"
                  required
                  autoFocus
                  value={guestName}
                  onChange={(e) => setGuestName(e.target.value)}
                  placeholder="Sai Kiran & Swathi"
                  className="w-full px-3 py-2 rounded-xl text-sm bg-[#FAF6F0] dark:bg-[#1E1916] border border-[#D4AF37]/35 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">Family Branch</label>
                <select
                  value={familyBranch}
                  onChange={(e) => setFamilyBranch(e.target.value as FamilyBranch)}
                  className="w-full px-3 py-2 rounded-xl text-sm bg-[#FAF6F0] dark:bg-[#1E1916] border border-[#D4AF37]/35 focus:outline-none"
                >
                  {FAMILY_BRANCHES.map((b) => (
                    <option key={b} value={b}>
                      {b}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {modal?.kind !== 'smart-split' && (
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-bold">Shagun (₹)</label>
                  {!isAuspicious(Number(shagunAmount) || 0) && (
                    <button
                      type="button"
                      onClick={() =>
                        setShagunAmount(String(makeAuspicious(Number(shagunAmount) || 1101)))
                      }
                      className="text-[11px] font-bold text-[#C83E2B] underline cursor-pointer"
                    >
                      End in ₹1
                    </button>
                  )}
                </div>
                <div className="flex flex-wrap gap-1.5 items-center">
                  <input
                    type="number"
                    min={101}
                    required
                    value={shagunAmount}
                    onChange={(e) => setShagunAmount(e.target.value)}
                    className="w-32 px-3 py-2 rounded-xl text-sm font-extrabold bg-[#FAF6F0] dark:bg-[#1E1916] border border-[#D4AF37]/35 focus:outline-none"
                  />
                  {(modal?.kind === 'join-pod' || modal?.kind === 'new-pod') &&
                    [1101, 2101, 5101].map((amt) => (
                      <button
                        key={amt}
                        type="button"
                        onClick={() => setShagunAmount(String(amt))}
                        className={`px-2.5 py-1.5 rounded-lg text-xs font-bold border cursor-pointer ${
                          Number(shagunAmount) === amt
                            ? 'bg-[#E59A24] text-white border-[#E59A24]'
                            : 'bg-[#FAF6F0] dark:bg-[#1E1916] border-[#D4AF37]/30'
                        }`}
                      >
                        {formatINR(amt)}
                      </button>
                    ))}
                </div>
              </div>
            )}

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold">Blessing Note *</label>
                <div className="flex gap-1">
                  {(
                    [
                      { id: 'voice', label: 'Voice', icon: Mic },
                      { id: 'video', label: 'Video', icon: Video },
                      { id: 'written', label: 'Text', icon: MessageSquareHeart },
                    ] as const
                  ).map((opt) => {
                    const Icon = opt.icon;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setNoteFormat(opt.id)}
                        className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-semibold border cursor-pointer ${
                          noteFormat === opt.id
                            ? 'bg-[#1B5E63] text-white border-[#1B5E63]'
                            : 'border-[#D4AF37]/30 text-[#625347] dark:text-[#C5B7A6]'
                        }`}
                      >
                        <Icon className="w-3 h-3" />
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>
              <textarea
                rows={2}
                required
                value={blessingMessage}
                onChange={(e) => setBlessingMessage(e.target.value)}
                className="w-full px-3 py-2 rounded-xl text-sm bg-[#FAF6F0] dark:bg-[#1E1916] border border-[#D4AF37]/35 focus:outline-none"
              />
            </div>

            {modalError && <p className="text-xs font-semibold text-[#C83E2B]">{modalError}</p>}

            <div className="flex items-center justify-between gap-2 pt-2">
              {modal?.kind === 'claim' ? (
                <button
                  type="button"
                  onClick={() => handleCloseModal(true)}
                  className="text-xs font-semibold text-[#1B5E63] dark:text-[#7CD7DC] cursor-pointer"
                >
                  Hold 10m & browse
                </button>
              ) : (
                <span />
              )}
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => handleCloseModal(false)}
                  className="px-3.5 py-2 rounded-xl text-xs font-semibold text-[#625347] dark:text-[#C5B7A6] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl text-xs font-bold bg-gradient-to-r from-[#C83E2B] to-[#E59A24] text-white shadow-sm cursor-pointer"
                >
                  Confirm & Get Lifafa
                </button>
              </div>
            </div>
          </form>
        )}
      </NativeDialog>
    </div>
  );
};
