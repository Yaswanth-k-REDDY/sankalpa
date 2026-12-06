import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import {
  AuthSession,
  CoBlessingPod,
  FamilyBranch,
  LifeChapter,
  ManifestationItem,
  PriorityTag,
  SankalpaState,
  ShagunLifafaPass,
  VyavaharChannel,
  VyavaharEntry,
} from '../types';
import { createInitialSeedState } from '../data/seedData';
import { formatINR } from '../utils/auspicious';

const STORAGE_KEY = 'sankalpa_wedding_state_v1';
const AUTH_STORAGE_KEY = 'sankalpa_auth_v1';

export const ADMIN_CREDENTIALS = {
  couple: { pin: '2027', label: 'Aarav & Priya (Couple)' },
  sutradhar: { pin: '1101', label: 'Ananya (Sutradhar)' },
} as const;

interface NewManifestationInput {
  title: string;
  brand: string;
  sourceStore: ManifestationItem['sourceStore'];
  productUrl: string;
  price: number;
  chapter: LifeChapter;
  priority: PriorityTag;
  storyNote: string;
  publishedToPatrika: boolean;
  allowGroupPod: boolean;
  accentIcon: ManifestationItem['accentIcon'];
}

interface OnlineClaimInput {
  itemId: string;
  guestName: string;
  familyBranch: FamilyBranch;
  amount: number;
  blessingMessage: string;
  noteFormat: 'voice' | 'video' | 'written';
}

interface JoinPodInput {
  itemId: string;
  podId: string;
  guestName: string;
  familyBranch: FamilyBranch;
  amount: number;
  blessingMessage: string;
  noteFormat: 'voice' | 'video' | 'written';
}

interface CreatePodInput {
  itemId: string;
  podName: string;
  hostName: string;
  familyBranch: FamilyBranch;
  targetMembers: number;
  amount: number;
  blessingMessage: string;
  noteFormat: 'voice' | 'video' | 'written';
}

interface SmartSplitInput {
  allocations: { itemId: string; amount: number; mode: 'full-claim' | 'pod-contribution' }[];
  guestName: string;
  familyBranch: FamilyBranch;
  blessingMessage: string;
  noteFormat: 'voice' | 'video' | 'written';
}

interface OfflineFulfillInput {
  itemId: string;
  giftedBy: string;
  familyBranch: FamilyBranch;
  estimatedValue: number;
  note: string;
}

interface ManualVyavaharInput {
  guestName: string;
  familyBranch: FamilyBranch;
  channel: VyavaharChannel;
  itemSummary: string;
  amount: number;
  notes?: string;
}

interface ToastMessage {
  id: number;
  title: string;
  subtitle?: string;
}

interface SankalpaContextValue {
  state: SankalpaState;
  auth: AuthSession | null;
  isAdmin: boolean;
  confettiTrigger: number;
  toast: ToastMessage | null;
  dismissToast: () => void;
  showToast: (title: string, subtitle?: string) => void;
  loginAsGuest: (name: string, phone?: string) => void;
  loginAsAdmin: (type: 'couple' | 'sutradhar', pin: string) => { ok: boolean; error?: string };
  logout: () => void;
  unlockPassByCode: (code: string) => boolean;
  addManifestation: (input: NewManifestationInput) => void;
  togglePublishToPatrika: (itemId: string) => void;
  toggleWeddingMode: () => void;
  acquireLock: (itemId: string, lockerName?: string) => void;
  releaseLock: (itemId: string) => void;
  completeOnlineClaim: (input: OnlineClaimInput) => ShagunLifafaPass | null;
  contributeToPod: (input: JoinPodInput) => ShagunLifafaPass | null;
  createNewPod: (input: CreatePodInput) => { pass: ShagunLifafaPass; pod: CoBlessingPod } | null;
  completeSmartSplit: (input: SmartSplitInput) => ShagunLifafaPass | null;
  markFulfilledOffline: (input: OfflineFulfillInput) => void;
  undoFulfilledOffline: (itemId: string) => void;
  addManualVyavahar: (input: ManualVyavaharInput) => void;
  setActivePassId: (passId: string) => void;
  resetDemoData: () => void;
}

const SankalpaContext = createContext<SankalpaContextValue | null>(null);

function loadState(): SankalpaState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialSeedState();
    const parsed = JSON.parse(raw) as SankalpaState;
    if (!parsed || !Array.isArray(parsed.items) || !parsed.profile) {
      return createInitialSeedState();
    }
    return parsed;
  } catch {
    return createInitialSeedState();
  }
}

function loadAuth(): AuthSession | null {
  try {
    const raw = localStorage.getItem(AUTH_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AuthSession;
    if (!parsed || !parsed.role) return null;
    return parsed;
  } catch {
    return null;
  }
}

function generatePassCode(): string {
  const num = Math.floor(1000 + Math.random() * 9000);
  return `SNK-LIFAFA-${num}`;
}

function todayISO(): string {
  return new Date().toISOString().slice(0, 10);
}

export const SankalpaProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<SankalpaState>(loadState);
  const [auth, setAuth] = useState<AuthSession | null>(loadAuth);
  const [confettiTrigger, setConfettiTrigger] = useState(0);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const isAdmin = auth?.role === 'admin-couple' || auth?.role === 'admin-sutradhar';

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore
    }
  }, [state]);

  useEffect(() => {
    try {
      if (auth) {
        localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(auth));
      } else {
        localStorage.removeItem(AUTH_STORAGE_KEY);
      }
    } catch {
      // ignore
    }
  }, [auth]);

  const showToast = useCallback((title: string, subtitle?: string) => {
    setToast({ id: Date.now(), title, subtitle });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => {
      setToast((prev) => (prev && prev.id === toast.id ? null : prev));
    }, 3600);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const dismissToast = useCallback(() => setToast(null), []);
  const triggerConfetti = useCallback(() => setConfettiTrigger((c) => c + 1), []);

  const attachPassToGuestSession = useCallback((passId: string) => {
    setAuth((prev) => {
      if (!prev) return prev;
      if (prev.myPassIds.includes(passId)) return prev;
      return { ...prev, myPassIds: [passId, ...prev.myPassIds] };
    });
  }, []);

  const loginAsGuest = useCallback(
    (name: string, phone?: string) => {
      const cleanName = name.trim() || 'Wedding Guest';
      setAuth({
        role: 'guest',
        displayName: cleanName,
        phoneOrEmail: phone?.trim() || undefined,
        myPassIds: [],
      });
      showToast(`Namaste, ${cleanName}`, 'Welcome to Aarav & Priya’s Patrika.');
    },
    [showToast]
  );

  const loginAsAdmin = useCallback(
    (type: 'couple' | 'sutradhar', pin: string): { ok: boolean; error?: string } => {
      const expected = ADMIN_CREDENTIALS[type];
      if (pin.trim() !== expected.pin) {
        return { ok: false, error: 'Incorrect admin PIN. Try the demo PIN shown below.' };
      }
      setAuth({
        role: type === 'couple' ? 'admin-couple' : 'admin-sutradhar',
        displayName: expected.label,
        myPassIds: [],
      });
      showToast('Admin Signed In', `Logged in as ${expected.label}`);
      return { ok: true };
    },
    [showToast]
  );

  const logout = useCallback(() => {
    setAuth(null);
    showToast('Signed Out', 'Choose Guest or Admin to sign in again.');
  }, [showToast]);

  const unlockPassByCode = useCallback(
    (code: string): boolean => {
      const normalized = code.trim().toUpperCase();
      const match = state.passes.find((p) => p.passCode.toUpperCase() === normalized);
      if (!match) return false;
      attachPassToGuestSession(match.id);
      setState((prev) => ({ ...prev, activePassId: match.id }));
      showToast('Lifafa Unlocked', `Loaded pass ${match.passCode}`);
      return true;
    },
    [state.passes, attachPassToGuestSession, showToast]
  );

  const addManifestation = useCallback(
    (input: NewManifestationInput) => {
      const nextNum = 500 + state.items.length + 1;
      const newItem: ManifestationItem = {
        id: `item-${Date.now()}`,
        code: `SNK-2027-${nextNum}`,
        ...input,
        pods: [],
        manifestedDate: todayISO(),
      };
      setState((prev) => ({ ...prev, items: [newItem, ...prev.items] }));
      showToast('Dream Added', input.publishedToPatrika ? 'Live on Patrika.' : 'Saved privately.');
    },
    [state.items.length, showToast]
  );

  const togglePublishToPatrika = useCallback((itemId: string) => {
    setState((prev) => ({
      ...prev,
      items: prev.items.map((item) =>
        item.id === itemId ? { ...item, publishedToPatrika: !item.publishedToPatrika } : item
      ),
    }));
  }, []);

  const toggleWeddingMode = useCallback(() => {
    setState((prev) => {
      const nextUnlocked = !prev.profile.weddingModeUnlocked;
      showToast(nextUnlocked ? 'Patrika Live' : 'Patrika Paused');
      return {
        ...prev,
        profile: { ...prev.profile, weddingModeUnlocked: nextUnlocked },
      };
    });
  }, [showToast]);

  const acquireLock = useCallback((itemId: string, lockerName = 'Guest') => {
    const expiresAt = Date.now() + 10 * 60 * 1000;
    setState((prev) => ({
      ...prev,
      items: prev.items.map((item) =>
        item.id === itemId ? { ...item, activeLock: { lockedBy: lockerName, expiresAt } } : item
      ),
    }));
  }, []);

  const releaseLock = useCallback((itemId: string) => {
    setState((prev) => ({
      ...prev,
      items: prev.items.map((item) =>
        item.id === itemId ? { ...item, activeLock: undefined } : item
      ),
    }));
  }, []);

  const completeOnlineClaim = useCallback(
    (input: OnlineClaimInput): ShagunLifafaPass | null => {
      const target = state.items.find((i) => i.id === input.itemId);
      if (!target) return null;

      const passCode = generatePassCode();
      const nowISO = new Date().toISOString();
      const newPass: ShagunLifafaPass = {
        id: `pass-${Date.now()}`,
        passCode,
        guestOrPodName: input.guestName,
        isPod: false,
        familyBranch: input.familyBranch,
        amount: input.amount,
        itemTitles: [target.title],
        itemCodes: [target.code],
        blessingMessage: input.blessingMessage,
        noteFormat: input.noteFormat,
        noteDurationSec: 10,
        createdAt: nowISO,
        upiRef: `UPI/${todayISO().replace(/-/g, '')}/SHG${input.amount}`,
      };

      const newVyavahar: VyavaharEntry = {
        id: `vy-${Date.now()}`,
        guestName: input.guestName,
        familyBranch: input.familyBranch,
        channel: 'Online Claim',
        itemSummary: target.title,
        amount: input.amount,
        date: todayISO(),
        notes: `Pass ${passCode}`,
        passCode,
      };

      setState((prev) => ({
        ...prev,
        items: prev.items.map((item) =>
          item.id === input.itemId
            ? {
                ...item,
                claimedOnlineBy: input.guestName,
                claimedOnlineBranch: input.familyBranch,
                claimedOnlineAmount: input.amount,
                claimedOnlineAt: nowISO,
                activeLock: undefined,
              }
            : item
        ),
        passes: [newPass, ...prev.passes],
        vyavahar: [newVyavahar, ...prev.vyavahar],
        activePassId: newPass.id,
      }));

      attachPassToGuestSession(newPass.id);
      triggerConfetti();
      showToast('Blessing Confirmed!', `Lifafa ${passCode} is ready.`);
      return newPass;
    },
    [state.items, attachPassToGuestSession, triggerConfetti, showToast]
  );

  const contributeToPod = useCallback(
    (input: JoinPodInput): ShagunLifafaPass | null => {
      const target = state.items.find((i) => i.id === input.itemId);
      const pod = target?.pods.find((p) => p.id === input.podId);
      if (!target || !pod) return null;

      const passCode = generatePassCode();
      const nowISO = new Date().toISOString();
      const newPass: ShagunLifafaPass = {
        id: `pass-${Date.now()}`,
        passCode,
        guestOrPodName: `${input.guestName} • ${pod.podName}`,
        isPod: true,
        familyBranch: input.familyBranch,
        amount: input.amount,
        itemTitles: [target.title],
        itemCodes: [target.code],
        blessingMessage: input.blessingMessage,
        noteFormat: input.noteFormat,
        noteDurationSec: 10,
        createdAt: nowISO,
        upiRef: `UPI/${todayISO().replace(/-/g, '')}/POD${input.amount}`,
      };

      const newVyavahar: VyavaharEntry = {
        id: `vy-${Date.now()}`,
        guestName: `${input.guestName} (${pod.podName})`,
        familyBranch: input.familyBranch,
        channel: 'Co-Blessing Pod',
        itemSummary: `${target.title} (Pod Share)`,
        amount: input.amount,
        date: todayISO(),
        notes: `Joined "${pod.podName}" • ${passCode}`,
        passCode,
      };

      setState((prev) => ({
        ...prev,
        items: prev.items.map((item) =>
          item.id === input.itemId
            ? {
                ...item,
                pods: item.pods.map((p) =>
                  p.id === input.podId
                    ? {
                        ...p,
                        contributions: [
                          ...p.contributions,
                          {
                            id: `c-${Date.now()}`,
                            guestName: input.guestName,
                            familyBranch: input.familyBranch,
                            amount: input.amount,
                            message: input.blessingMessage,
                            createdAt: nowISO,
                          },
                        ],
                      }
                    : p
                ),
              }
            : item
        ),
        passes: [newPass, ...prev.passes],
        vyavahar: [newVyavahar, ...prev.vyavahar],
        activePassId: newPass.id,
      }));

      attachPassToGuestSession(newPass.id);
      triggerConfetti();
      showToast(`Joined ${pod.podName}!`, `${formatINR(input.amount)} added.`);
      return newPass;
    },
    [state.items, attachPassToGuestSession, triggerConfetti, showToast]
  );

  const createNewPod = useCallback(
    (input: CreatePodInput): { pass: ShagunLifafaPass; pod: CoBlessingPod } | null => {
      const target = state.items.find((i) => i.id === input.itemId);
      if (!target) return null;

      const passCode = generatePassCode();
      const nowISO = new Date().toISOString();
      const slugPrefix = input.podName
        .toUpperCase()
        .replace(/[^A-Z0-9]+/g, '-')
        .slice(0, 12);
      const newPod: CoBlessingPod = {
        id: `pod-${Date.now()}`,
        podName: input.podName,
        hostName: input.hostName,
        familyBranch: input.familyBranch,
        targetMembers: input.targetMembers,
        inviteCode: `${slugPrefix || 'POD'}-${Math.floor(10 + Math.random() * 89)}`,
        createdAt: nowISO,
        contributions: [
          {
            id: `c-${Date.now()}`,
            guestName: input.hostName,
            familyBranch: input.familyBranch,
            amount: input.amount,
            message: input.blessingMessage,
            createdAt: nowISO,
          },
        ],
      };

      const newPass: ShagunLifafaPass = {
        id: `pass-${Date.now()}`,
        passCode,
        guestOrPodName: `${input.podName} (${input.hostName})`,
        isPod: true,
        familyBranch: input.familyBranch,
        amount: input.amount,
        itemTitles: [target.title],
        itemCodes: [target.code],
        blessingMessage: input.blessingMessage,
        noteFormat: input.noteFormat,
        noteDurationSec: 10,
        createdAt: nowISO,
        upiRef: `UPI/${todayISO().replace(/-/g, '')}/NEWPOD${input.amount}`,
      };

      const newVyavahar: VyavaharEntry = {
        id: `vy-${Date.now()}`,
        guestName: `${input.hostName} (${input.podName})`,
        familyBranch: input.familyBranch,
        channel: 'Co-Blessing Pod',
        itemSummary: `${target.title} (Pod Host)`,
        amount: input.amount,
        date: todayISO(),
        notes: `Started "${input.podName}" • ${passCode}`,
        passCode,
      };

      setState((prev) => ({
        ...prev,
        items: prev.items.map((item) =>
          item.id === input.itemId
            ? { ...item, allowGroupPod: true, pods: [newPod, ...item.pods] }
            : item
        ),
        passes: [newPass, ...prev.passes],
        vyavahar: [newVyavahar, ...prev.vyavahar],
        activePassId: newPass.id,
      }));

      attachPassToGuestSession(newPass.id);
      triggerConfetti();
      showToast(`Pod "${input.podName}" Created!`);
      return { pass: newPass, pod: newPod };
    },
    [state.items, attachPassToGuestSession, triggerConfetti, showToast]
  );

  const completeSmartSplit = useCallback(
    (input: SmartSplitInput): ShagunLifafaPass | null => {
      const totalAmount = input.allocations.reduce((sum, a) => sum + a.amount, 0);
      const matchedItems = input.allocations
        .map((a) => ({ ...a, item: state.items.find((i) => i.id === a.itemId) }))
        .filter(
          (
            a
          ): a is {
            itemId: string;
            amount: number;
            mode: 'full-claim' | 'pod-contribution';
            item: ManifestationItem;
          } => Boolean(a.item)
        );

      if (matchedItems.length === 0) return null;

      const passCode = generatePassCode();
      const nowISO = new Date().toISOString();

      const newPass: ShagunLifafaPass = {
        id: `pass-${Date.now()}`,
        passCode,
        guestOrPodName: input.guestName,
        isPod: matchedItems.length > 1,
        familyBranch: input.familyBranch,
        amount: totalAmount,
        itemTitles: matchedItems.map((m) => `${m.item.title} (${formatINR(m.amount)})`),
        itemCodes: matchedItems.map((m) => m.item.code),
        blessingMessage: input.blessingMessage,
        noteFormat: input.noteFormat,
        noteDurationSec: 10,
        createdAt: nowISO,
        upiRef: `UPI/${todayISO().replace(/-/g, '')}/SPLIT${totalAmount}`,
      };

      const newVyavahar: VyavaharEntry = {
        id: `vy-${Date.now()}`,
        guestName: input.guestName,
        familyBranch: input.familyBranch,
        channel: matchedItems.length > 1 ? 'Smart Split' : 'Online Claim',
        itemSummary: matchedItems.map((m) => `${m.item.title} (${formatINR(m.amount)})`).join(' + '),
        amount: totalAmount,
        date: todayISO(),
        notes: `Smart Matcher • ${passCode}`,
        passCode,
      };

      setState((prev) => {
        const updatedItems = prev.items.map((item) => {
          const alloc = matchedItems.find((m) => m.itemId === item.id);
          if (!alloc) return item;

          if (alloc.mode === 'full-claim') {
            return {
              ...item,
              claimedOnlineBy: input.guestName,
              claimedOnlineBranch: input.familyBranch,
              claimedOnlineAmount: alloc.amount,
              claimedOnlineAt: nowISO,
              activeLock: undefined,
            };
          }

          const existingPod = item.pods[0];
          const newContrib = {
            id: `c-${Date.now()}-${item.id}`,
            guestName: input.guestName,
            familyBranch: input.familyBranch,
            amount: alloc.amount,
            message: input.blessingMessage,
            createdAt: nowISO,
          };

          if (existingPod) {
            return {
              ...item,
              pods: item.pods.map((p, idx) =>
                idx === 0 ? { ...p, contributions: [...p.contributions, newContrib] } : p
              ),
            };
          }

          return {
            ...item,
            allowGroupPod: true,
            pods: [
              {
                id: `pod-auto-${Date.now()}-${item.id}`,
                podName: 'Auspicious Shagun Pod',
                hostName: input.guestName,
                familyBranch: input.familyBranch,
                targetMembers: 4,
                inviteCode: `SHAGUN-${Math.floor(100 + Math.random() * 899)}`,
                createdAt: nowISO,
                contributions: [newContrib],
              },
            ],
          };
        });

        return {
          ...prev,
          items: updatedItems,
          passes: [newPass, ...prev.passes],
          vyavahar: [newVyavahar, ...prev.vyavahar],
          activePassId: newPass.id,
        };
      });

      attachPassToGuestSession(newPass.id);
      triggerConfetti();
      showToast('Shagun Confirmed!', `Lifafa ${passCode} unlocked.`);
      return newPass;
    },
    [state.items, attachPassToGuestSession, triggerConfetti, showToast]
  );

  const markFulfilledOffline = useCallback(
    (input: OfflineFulfillInput) => {
      const target = state.items.find((i) => i.id === input.itemId);
      if (!target) return;

      const nowISO = new Date().toISOString();
      const newVyavahar: VyavaharEntry = {
        id: `vy-off-${Date.now()}`,
        guestName: input.giftedBy,
        familyBranch: input.familyBranch,
        channel: 'Offline Radar',
        itemSummary: `${target.title} (Offline)`,
        amount: input.estimatedValue,
        date: todayISO(),
        notes: input.note || 'Logged via Sutradhar Radar',
      };

      setState((prev) => ({
        ...prev,
        items: prev.items.map((item) =>
          item.id === input.itemId
            ? {
                ...item,
                fulfilledOffline: {
                  giftedBy: input.giftedBy,
                  familyBranch: input.familyBranch,
                  estimatedValue: input.estimatedValue,
                  note: input.note,
                  markedBy: prev.profile.sutradharName,
                  markedAt: nowISO,
                },
                activeLock: undefined,
              }
            : item
        ),
        vyavahar: [newVyavahar, ...prev.vyavahar],
      }));

      showToast('Marked Offline', `Locked on Guest Patrika.`);
    },
    [state.items, showToast]
  );

  const undoFulfilledOffline = useCallback(
    (itemId: string) => {
      setState((prev) => ({
        ...prev,
        items: prev.items.map((item) =>
          item.id === itemId ? { ...item, fulfilledOffline: undefined } : item
        ),
      }));
      showToast('Offline Lock Released');
    },
    [showToast]
  );

  const addManualVyavahar = useCallback(
    (input: ManualVyavaharInput) => {
      const entry: VyavaharEntry = {
        id: `vy-man-${Date.now()}`,
        guestName: input.guestName,
        familyBranch: input.familyBranch,
        channel: input.channel,
        itemSummary: input.itemSummary,
        amount: input.amount,
        date: todayISO(),
        notes: input.notes,
      };
      setState((prev) => ({ ...prev, vyavahar: [entry, ...prev.vyavahar] }));
      showToast('Offering Logged', `${input.guestName} • ${formatINR(input.amount)}`);
    },
    [showToast]
  );

  const setActivePassId = useCallback((passId: string) => {
    setState((prev) => ({ ...prev, activePassId: passId }));
  }, []);

  const resetDemoData = useCallback(() => {
    const fresh = createInitialSeedState();
    setState(fresh);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(fresh));
    } catch {
      // ignore
    }
    showToast('Demo Reset');
  }, [showToast]);

  return (
    <SankalpaContext.Provider
      value={{
        state,
        auth,
        isAdmin,
        confettiTrigger,
        toast,
        dismissToast,
        showToast,
        loginAsGuest,
        loginAsAdmin,
        logout,
        unlockPassByCode,
        addManifestation,
        togglePublishToPatrika,
        toggleWeddingMode,
        acquireLock,
        releaseLock,
        completeOnlineClaim,
        contributeToPod,
        createNewPod,
        completeSmartSplit,
        markFulfilledOffline,
        undoFulfilledOffline,
        addManualVyavahar,
        setActivePassId,
        resetDemoData,
      }}
    >
      {children}
    </SankalpaContext.Provider>
  );
};

export function useSankalpa(): SankalpaContextValue {
  const ctx = useContext(SankalpaContext);
  if (!ctx) throw new Error('useSankalpa must be used inside SankalpaProvider');
  return ctx;
}
