import React, { createContext, useContext, useEffect, useState, useCallback, useRef } from 'react';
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
import {
  authBackend,
  registryBackend,
  loadStoredSession,
  saveStoredSession,
  type AuthResult,
  type GoogleAccountProfile,
  type RegisterPayload,
} from '../services/backend';

const STORAGE_KEY = 'sankalpa_wedding_state_v1';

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
  isCloudBackend: boolean;
  confettiTrigger: number;
  toast: ToastMessage | null;
  dismissToast: () => void;
  showToast: (title: string, subtitle?: string) => void;
  registerWithEmail: (payload: RegisterPayload) => Promise<AuthResult>;
  loginWithEmail: (email: string, password: string, portal?: 'guest' | 'admin') => Promise<AuthResult>;
  loginWithAdminPin: (type: 'couple' | 'sutradhar', pin: string) => Promise<AuthResult>;
  loginWithGoogle: (
    portal: 'guest' | 'admin',
    adminRoleType?: 'couple' | 'sutradhar',
    adminInviteCode?: string,
    localSelectedAccount?: GoogleAccountProfile
  ) => Promise<AuthResult>;
  loginQuickGuest: (name?: string) => void;
  requestPasswordReset: (email: string) => Promise<{ ok: boolean; message: string }>;
  logout: () => Promise<void>;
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

function generatePassCode(): string {
  return `SNK-LIFAFA-${Math.floor(1000 + Math.random() * 9000)}`;
}

function todayISO(): string {
  return new Date().toISOString().slice(0, 10);
}

export const SankalpaProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<SankalpaState>(loadState);
  const [auth, setAuth] = useState<AuthSession | null>(loadStoredSession);
  const [confettiTrigger, setConfettiTrigger] = useState(0);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const ignoreNextBroadcast = useRef(false);

  const isAdmin = auth?.role === 'admin-couple' || auth?.role === 'admin-sutradhar';

  // Persist local state + multi-tab BroadcastChannel sync
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore
    }
    if (!ignoreNextBroadcast.current) {
      registryBackend.broadcastLocalChange(state);
    }
    ignoreNextBroadcast.current = false;
  }, [state]);

  // Listen for real-time updates from sibling tabs (Local Backend Mode)
  useEffect(() => {
    return registryBackend.subscribeLocalRealtime((incoming) => {
      ignoreNextBroadcast.current = true;
      setState(incoming);
    });
  }, []);

  // Observe Firebase Auth state when Cloud Mode is enabled
  useEffect(() => {
    return authBackend.subscribeAuth((session) => {
      setAuth(session);
    });
  }, []);

  // Subscribe to real-time Cloud Firestore snapshots when signed in + Cloud Mode enabled
  useEffect(() => {
    if (!auth || !registryBackend.isCloudMode) return;
    return registryBackend.subscribeCloudState(auth, (patch) => {
      ignoreNextBroadcast.current = true;
      setState((prev) => ({ ...prev, ...patch }));
    });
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

  const attachPassToUser = useCallback((passId: string) => {
    setAuth((prev) => {
      if (!prev) return prev;
      if (prev.myPassIds.includes(passId)) return prev;
      const updated = { ...prev, myPassIds: [passId, ...prev.myPassIds] };
      saveStoredSession(updated);
      void authBackend.persistGuestPassLink(prev.uid, passId);
      return updated;
    });
  }, []);

  const registerWithEmail = useCallback(
    async (payload: RegisterPayload): Promise<AuthResult> => {
      const res = await authBackend.registerWithEmail(payload);
      if (res.ok && res.session) {
        setAuth(res.session);
        showToast(`Welcome, ${res.session.displayName}!`, 'Account created successfully.');
      }
      return res;
    },
    [showToast]
  );

  const loginWithEmail = useCallback(
    async (email: string, password: string, portal?: 'guest' | 'admin'): Promise<AuthResult> => {
      const res = await authBackend.loginWithEmail(email, password, portal);
      if (res.ok && res.session) {
        setAuth(res.session);
        showToast(`Welcome back, ${res.session.displayName}`);
      }
      return res;
    },
    [showToast]
  );

  const loginWithAdminPin = useCallback(
    async (type: 'couple' | 'sutradhar', pin: string): Promise<AuthResult> => {
      const res = await authBackend.loginWithAdminPin(type, pin);
      if (res.ok && res.session) {
        setAuth(res.session);
        showToast('Admin Portal Unlocked', res.session.displayName);
      }
      return res;
    },
    [showToast]
  );

  const loginWithGoogle = useCallback(
    async (
      portal: 'guest' | 'admin',
      adminRoleType?: 'couple' | 'sutradhar',
      adminInviteCode?: string,
      localSelectedAccount?: GoogleAccountProfile
    ): Promise<AuthResult> => {
      const res = await authBackend.loginWithGoogle(
        portal,
        adminRoleType,
        adminInviteCode,
        localSelectedAccount
      );
      if (res.ok && res.session) {
        setAuth(res.session);
        showToast(`Signed in with Google`, res.session.displayName);
      }
      return res;
    },
    [showToast]
  );

  const loginQuickGuest = useCallback(
    (name?: string) => {
      const cleanName = name?.trim() || 'Wedding Guest';
      const session: AuthSession = {
        uid: `uid-quick-${Date.now()}`,
        role: 'guest',
        displayName: cleanName,
        email: '',
        provider: 'quick-guest',
        myPassIds: [],
        createdAt: new Date().toISOString(),
      };
      saveStoredSession(session);
      setAuth(session);
      showToast(`Namaste, ${cleanName}`, 'Welcome to Aarav & Priya’s Patrika.');
    },
    [showToast]
  );

  const requestPasswordReset = useCallback(async (email: string) => {
    return authBackend.requestPasswordReset(email);
  }, []);

  const logout = useCallback(async () => {
    await authBackend.signOut();
    setAuth(null);
    showToast('Signed Out');
  }, [showToast]);

  const unlockPassByCode = useCallback(
    (code: string): boolean => {
      const normalized = code.trim().toUpperCase();
      const match = state.passes.find((p) => p.passCode.toUpperCase() === normalized);
      if (!match) return false;
      attachPassToUser(match.id);
      setState((prev) => ({ ...prev, activePassId: match.id }));
      showToast('Lifafa Unlocked', match.passCode);
      return true;
    },
    [state.passes, attachPassToUser, showToast]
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
      void registryBackend.syncItem(newItem);
      showToast('Dream Added', input.publishedToPatrika ? 'Live on Patrika.' : 'Saved privately.');
    },
    [state.items.length, showToast]
  );

  const togglePublishToPatrika = useCallback((itemId: string) => {
    setState((prev) => {
      const items = prev.items.map((item) => {
        if (item.id !== itemId) return item;
        const updated = { ...item, publishedToPatrika: !item.publishedToPatrika };
        void registryBackend.syncItem(updated);
        return updated;
      });
      return { ...prev, items };
    });
  }, []);

  const toggleWeddingMode = useCallback(() => {
    setState((prev) => {
      const nextProfile = {
        ...prev.profile,
        weddingModeUnlocked: !prev.profile.weddingModeUnlocked,
      };
      void registryBackend.syncProfile(nextProfile);
      showToast(nextProfile.weddingModeUnlocked ? 'Patrika Live' : 'Patrika Paused');
      return { ...prev, profile: nextProfile };
    });
  }, [showToast]);

  const acquireLock = useCallback((itemId: string, lockerName = 'Guest') => {
    const expiresAt = Date.now() + 10 * 60 * 1000;
    setState((prev) => {
      const items = prev.items.map((item) => {
        if (item.id !== itemId) return item;
        const updated = { ...item, activeLock: { lockedBy: lockerName, expiresAt } };
        void registryBackend.syncItem(updated);
        return updated;
      });
      return { ...prev, items };
    });
  }, []);

  const releaseLock = useCallback((itemId: string) => {
    setState((prev) => {
      const items = prev.items.map((item) => {
        if (item.id !== itemId) return item;
        const updated = { ...item, activeLock: undefined };
        void registryBackend.syncItem(updated);
        return updated;
      });
      return { ...prev, items };
    });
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
        ownerUid: auth?.uid,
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
        createdByUid: auth?.uid,
        guestName: input.guestName,
        familyBranch: input.familyBranch,
        channel: 'Online Claim',
        itemSummary: target.title,
        amount: input.amount,
        date: todayISO(),
        notes: `Pass ${passCode}`,
        passCode,
      };

      const claimPatch = {
        claimedOnlineBy: input.guestName,
        claimedOnlineBranch: input.familyBranch,
        claimedOnlineAmount: input.amount,
        claimedOnlineAt: nowISO,
        activeLock: undefined,
      };

      setState((prev) => ({
        ...prev,
        items: prev.items.map((item) =>
          item.id === input.itemId ? { ...item, ...claimPatch } : item
        ),
        passes: [newPass, ...prev.passes],
        vyavahar: [newVyavahar, ...prev.vyavahar],
        activePassId: newPass.id,
      }));

      void registryBackend.atomicClaimItem(input.itemId, claimPatch);
      void registryBackend.syncPass(newPass);
      void registryBackend.syncVyavahar(newVyavahar);

      attachPassToUser(newPass.id);
      triggerConfetti();
      showToast('Blessing Confirmed!', `Lifafa ${passCode} is ready.`);
      return newPass;
    },
    [state.items, auth?.uid, attachPassToUser, triggerConfetti, showToast]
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
        ownerUid: auth?.uid,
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
        createdByUid: auth?.uid,
        guestName: `${input.guestName} (${pod.podName})`,
        familyBranch: input.familyBranch,
        channel: 'Co-Blessing Pod',
        itemSummary: `${target.title} (Pod Share)`,
        amount: input.amount,
        date: todayISO(),
        notes: `Joined "${pod.podName}" • ${passCode}`,
        passCode,
      };

      setState((prev) => {
        const items = prev.items.map((item) => {
          if (item.id !== input.itemId) return item;
          const updated = {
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
          };
          void registryBackend.syncItem(updated);
          return updated;
        });
        return {
          ...prev,
          items,
          passes: [newPass, ...prev.passes],
          vyavahar: [newVyavahar, ...prev.vyavahar],
          activePassId: newPass.id,
        };
      });

      void registryBackend.syncPass(newPass);
      void registryBackend.syncVyavahar(newVyavahar);
      attachPassToUser(newPass.id);
      triggerConfetti();
      showToast(`Joined ${pod.podName}!`, `${formatINR(input.amount)} added.`);
      return newPass;
    },
    [state.items, auth?.uid, attachPassToUser, triggerConfetti, showToast]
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
        ownerUid: auth?.uid,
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
        createdByUid: auth?.uid,
        guestName: `${input.hostName} (${input.podName})`,
        familyBranch: input.familyBranch,
        channel: 'Co-Blessing Pod',
        itemSummary: `${target.title} (Pod Host)`,
        amount: input.amount,
        date: todayISO(),
        notes: `Started "${input.podName}" • ${passCode}`,
        passCode,
      };

      setState((prev) => {
        const items = prev.items.map((item) => {
          if (item.id !== input.itemId) return item;
          const updated = { ...item, allowGroupPod: true, pods: [newPod, ...item.pods] };
          void registryBackend.syncItem(updated);
          return updated;
        });
        return {
          ...prev,
          items,
          passes: [newPass, ...prev.passes],
          vyavahar: [newVyavahar, ...prev.vyavahar],
          activePassId: newPass.id,
        };
      });

      void registryBackend.syncPass(newPass);
      void registryBackend.syncVyavahar(newVyavahar);
      attachPassToUser(newPass.id);
      triggerConfetti();
      showToast(`Pod "${input.podName}" Created!`);
      return { pass: newPass, pod: newPod };
    },
    [state.items, auth?.uid, attachPassToUser, triggerConfetti, showToast]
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
        ownerUid: auth?.uid,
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
        createdByUid: auth?.uid,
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
            const next = {
              ...item,
              claimedOnlineBy: input.guestName,
              claimedOnlineBranch: input.familyBranch,
              claimedOnlineAmount: alloc.amount,
              claimedOnlineAt: nowISO,
              activeLock: undefined,
            };
            void registryBackend.syncItem(next);
            return next;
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

          const next = existingPod
            ? {
                ...item,
                pods: item.pods.map((p, idx) =>
                  idx === 0 ? { ...p, contributions: [...p.contributions, newContrib] } : p
                ),
              }
            : {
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
          void registryBackend.syncItem(next);
          return next;
        });

        return {
          ...prev,
          items: updatedItems,
          passes: [newPass, ...prev.passes],
          vyavahar: [newVyavahar, ...prev.vyavahar],
          activePassId: newPass.id,
        };
      });

      void registryBackend.syncPass(newPass);
      void registryBackend.syncVyavahar(newVyavahar);
      attachPassToUser(newPass.id);
      triggerConfetti();
      showToast('Shagun Confirmed!', `Lifafa ${passCode} unlocked.`);
      return newPass;
    },
    [state.items, auth?.uid, attachPassToUser, triggerConfetti, showToast]
  );

  const markFulfilledOffline = useCallback(
    (input: OfflineFulfillInput) => {
      const target = state.items.find((i) => i.id === input.itemId);
      if (!target) return;

      const nowISO = new Date().toISOString();
      const newVyavahar: VyavaharEntry = {
        id: `vy-off-${Date.now()}`,
        createdByUid: auth?.uid,
        guestName: input.giftedBy,
        familyBranch: input.familyBranch,
        channel: 'Offline Radar',
        itemSummary: `${target.title} (Offline)`,
        amount: input.estimatedValue,
        date: todayISO(),
        notes: input.note || 'Logged via Sutradhar Radar',
      };

      setState((prev) => {
        const items = prev.items.map((item) => {
          if (item.id !== input.itemId) return item;
          const updated = {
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
          };
          void registryBackend.syncItem(updated);
          return updated;
        });
        return { ...prev, items, vyavahar: [newVyavahar, ...prev.vyavahar] };
      });

      void registryBackend.syncVyavahar(newVyavahar);
      showToast('Marked Offline', 'Locked on Guest Patrika.');
    },
    [state.items, auth?.uid, showToast]
  );

  const undoFulfilledOffline = useCallback(
    (itemId: string) => {
      setState((prev) => {
        const items = prev.items.map((item) => {
          if (item.id !== itemId) return item;
          const updated = { ...item, fulfilledOffline: undefined };
          void registryBackend.syncItem(updated);
          return updated;
        });
        return { ...prev, items };
      });
      showToast('Offline Lock Released');
    },
    [showToast]
  );

  const addManualVyavahar = useCallback(
    (input: ManualVyavaharInput) => {
      const entry: VyavaharEntry = {
        id: `vy-man-${Date.now()}`,
        createdByUid: auth?.uid,
        guestName: input.guestName,
        familyBranch: input.familyBranch,
        channel: input.channel,
        itemSummary: input.itemSummary,
        amount: input.amount,
        date: todayISO(),
        notes: input.notes,
      };
      setState((prev) => ({ ...prev, vyavahar: [entry, ...prev.vyavahar] }));
      void registryBackend.syncVyavahar(entry);
      showToast('Offering Logged', `${input.guestName} • ${formatINR(input.amount)}`);
    },
    [auth?.uid, showToast]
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
        isCloudBackend: registryBackend.isCloudMode,
        confettiTrigger,
        toast,
        dismissToast,
        showToast,
        registerWithEmail,
        loginWithEmail,
        loginWithAdminPin,
        loginWithGoogle,
        loginQuickGuest,
        requestPasswordReset,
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
