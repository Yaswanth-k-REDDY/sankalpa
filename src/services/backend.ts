import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut as firebaseSignOut,
  updateProfile,
  sendPasswordResetEmail,
  onAuthStateChanged,
  type User,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  setDoc,
  updateDoc,
  onSnapshot,
  query,
  where,
  runTransaction,
} from 'firebase/firestore';
import {
  AuthRole,
  AuthSession,
  FamilyBranch,
  ManifestationItem,
  SankalpaState,
  ShagunLifafaPass,
  VyavaharEntry,
  WeddingProfile,
} from '../types';
import {
  firebaseAuth,
  firestoreDb,
  googleProvider,
  isFirebaseConfigured,
  WEDDING_DOC_ID,
} from './firebase';

const USERS_DB_KEY = 'sankalpa_users_db_v2';
const AUTH_SESSION_KEY = 'sankalpa_auth_v2';
const REALTIME_CHANNEL = 'sankalpa_realtime_sync_v2';

export const ADMIN_INVITE_CODES = {
  couple: '2027',
  sutradhar: '1101',
} as const;

export interface LocalUserRecord {
  uid: string;
  email: string;
  displayName: string;
  phone?: string;
  photoURL?: string;
  familyBranch?: FamilyBranch;
  role: AuthRole;
  provider: 'google' | 'password';
  passwordSalt?: string;
  passwordHash?: string;
  myPassIds: string[];
  createdAt: string;
}

export interface AuthResult {
  ok: boolean;
  session?: AuthSession;
  error?: string;
  needsGooglePicker?: boolean;
}

export interface RegisterPayload {
  displayName: string;
  email: string;
  password: string;
  phone?: string;
  familyBranch?: FamilyBranch;
  accountType: 'guest' | 'admin-couple' | 'admin-sutradhar';
  adminInviteCode?: string;
}

export interface GoogleAccountProfile {
  email: string;
  displayName: string;
  photoURL?: string;
}

export const DEMO_GOOGLE_ACCOUNTS: GoogleAccountProfile[] = [
  {
    email: 'sai.kiran@gmail.com',
    displayName: 'Sai Kiran Reddy',
    photoURL: '',
  },
  {
    email: 'meghana.sharma@gmail.com',
    displayName: 'Meghana Sharma',
    photoURL: '',
  },
  {
    email: 'aarav.priya@sankalpa.wed',
    displayName: 'Aarav & Priya (Couple)',
    photoURL: '',
  },
  {
    email: 'ananya.sutradhar@sankalpa.wed',
    displayName: 'Ananya (Sutradhar)',
    photoURL: '',
  },
];

function getEnvAdminEmails(key: 'couple' | 'sutradhar'): string[] {
  const raw =
    key === 'couple'
      ? import.meta.env.VITE_ADMIN_COUPLE_EMAILS || 'aarav.priya@sankalpa.wed'
      : import.meta.env.VITE_ADMIN_SUTRADHAR_EMAILS || 'ananya.sutradhar@sankalpa.wed';
  return String(raw)
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
}

export function evaluatePasswordStrength(password: string): {
  score: 0 | 1 | 2 | 3;
  label: string;
  color: string;
} {
  if (!password) return { score: 0, label: '', color: 'transparent' };
  let pts = 0;
  if (password.length >= 6) pts++;
  if (password.length >= 10 || /[A-Z]/.test(password)) pts++;
  if (/[0-9]/.test(password) && /[^A-Za-z0-9]/.test(password)) pts++;
  if (pts <= 1) return { score: 1, label: 'Weak', color: '#C83E2B' };
  if (pts === 2) return { score: 2, label: 'Fair', color: '#E59A24' };
  return { score: 3, label: 'Strong', color: '#3E6B48' };
}

async function hashPassword(password: string, salt: string): Promise<string> {
  const data = new TextEncoder().encode(`${salt}:${password}`);
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const buf = await crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(buf))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  // Fallback deterministic hash for non-secure contexts
  let h = 2166136261;
  for (let i = 0; i < data.length; i++) {
    h ^= data[i];
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16);
}

function randomSalt(): string {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
}

function loadLocalUsers(): LocalUserRecord[] {
  try {
    const raw = localStorage.getItem(USERS_DB_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as LocalUserRecord[];
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {
    // ignore
  }
  return [];
}

function saveLocalUsers(users: LocalUserRecord[]) {
  try {
    localStorage.setItem(USERS_DB_KEY, JSON.stringify(users));
  } catch {
    // ignore
  }
}

async function ensureSeededLocalUsers(): Promise<LocalUserRecord[]> {
  const existing = loadLocalUsers();
  if (existing.length > 0) return existing;

  const salt1 = 'seed-couple-2027';
  const salt2 = 'seed-sutra-1101';
  const salt3 = 'seed-guest-2027';

  const seeded: LocalUserRecord[] = [
    {
      uid: 'uid-admin-couple',
      email: 'aarav.priya@sankalpa.wed',
      displayName: 'Aarav & Priya',
      role: 'admin-couple',
      provider: 'password',
      passwordSalt: salt1,
      passwordHash: await hashPassword('sankalpa2027', salt1),
      myPassIds: [],
      createdAt: '2026-10-01T10:00:00Z',
    },
    {
      uid: 'uid-admin-sutradhar',
      email: 'ananya.sutradhar@sankalpa.wed',
      displayName: 'Ananya (Sutradhar)',
      role: 'admin-sutradhar',
      provider: 'password',
      passwordSalt: salt2,
      passwordHash: await hashPassword('sutradhar1101', salt2),
      myPassIds: [],
      createdAt: '2026-10-01T10:05:00Z',
    },
    {
      uid: 'uid-guest-demo',
      email: 'guest@sankalpa.wed',
      displayName: 'Sai Kiran',
      familyBranch: "Bride's Friends",
      role: 'guest',
      provider: 'password',
      passwordSalt: salt3,
      passwordHash: await hashPassword('guest1234', salt3),
      myPassIds: [],
      createdAt: '2026-10-05T12:00:00Z',
    },
  ];
  saveLocalUsers(seeded);
  return seeded;
}

function recordToSession(rec: LocalUserRecord): AuthSession {
  return {
    uid: rec.uid,
    role: rec.role,
    displayName: rec.displayName,
    email: rec.email,
    phoneOrEmail: rec.phone || rec.email,
    photoURL: rec.photoURL,
    familyBranch: rec.familyBranch,
    provider: rec.provider,
    myPassIds: rec.myPassIds || [],
    createdAt: rec.createdAt,
  };
}

export function loadStoredSession(): AuthSession | null {
  try {
    const raw = localStorage.getItem(AUTH_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AuthSession;
    return parsed?.uid && parsed?.role ? parsed : null;
  } catch {
    return null;
  }
}

export function saveStoredSession(session: AuthSession | null) {
  try {
    if (session) {
      localStorage.setItem(AUTH_SESSION_KEY, JSON.stringify(session));
    } else {
      localStorage.removeItem(AUTH_SESSION_KEY);
    }
  } catch {
    // ignore
  }
}

function mapFirebaseError(code: string): string {
  switch (code) {
    case 'auth/email-already-in-use':
      return 'An account with this email already exists. Please sign in instead.';
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/weak-password':
      return 'Password should be at least 6 characters.';
    case 'auth/user-not-found':
    case 'auth/wrong-password':
    case 'auth/invalid-credential':
      return 'Invalid email or password.';
    case 'auth/popup-closed-by-user':
      return 'Google sign-in popup was closed before completing.';
    case 'auth/unauthorized-domain':
      return 'Add this domain to Firebase Console → Authentication → Settings → Authorized domains.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Please wait a moment and try again.';
    default:
      return 'Authentication failed. Please try again.';
  }
}

function resolveRoleForEmail(
  email: string,
  requestedType?: 'guest' | 'admin-couple' | 'admin-sutradhar',
  adminInviteCode?: string
): AuthRole {
  const lower = email.toLowerCase();
  if (getEnvAdminEmails('couple').includes(lower)) return 'admin-couple';
  if (getEnvAdminEmails('sutradhar').includes(lower)) return 'admin-sutradhar';
  if (requestedType === 'admin-couple' && adminInviteCode?.trim() === ADMIN_INVITE_CODES.couple) {
    return 'admin-couple';
  }
  if (
    requestedType === 'admin-sutradhar' &&
    adminInviteCode?.trim() === ADMIN_INVITE_CODES.sutradhar
  ) {
    return 'admin-sutradhar';
  }
  return 'guest';
}

async function syncFirebaseUserProfile(
  fbUser: User,
  overrides?: Partial<AuthSession>
): Promise<AuthSession> {
  const email = fbUser.email || '';
  const fallbackSession: AuthSession = {
    uid: fbUser.uid,
    role: overrides?.role || resolveRoleForEmail(email),
    displayName: overrides?.displayName || fbUser.displayName || email.split('@')[0] || 'Guest',
    email,
    phoneOrEmail: overrides?.phoneOrEmail || email,
    photoURL: fbUser.photoURL || undefined,
    familyBranch: overrides?.familyBranch,
    provider: fbUser.providerData.some((p) => p.providerId === 'google.com')
      ? 'google'
      : 'password',
    myPassIds: overrides?.myPassIds || [],
    createdAt: new Date().toISOString(),
  };

  if (!firestoreDb) return fallbackSession;

  try {
    const userRef = doc(firestoreDb, 'users', fbUser.uid);
    const snap = await getDoc(userRef);
    if (snap.exists()) {
      const data = snap.data() as Partial<AuthSession>;
      return {
        ...fallbackSession,
        ...data,
        uid: fbUser.uid,
        role: (data.role as AuthRole) || fallbackSession.role,
        myPassIds: Array.isArray(data.myPassIds) ? data.myPassIds : [],
      };
    }

    // Create new Firestore user doc (guests always start as 'guest' per Firestore rules)
    const docPayload = {
      uid: fbUser.uid,
      displayName: fallbackSession.displayName,
      email: fallbackSession.email,
      phone: overrides?.phoneOrEmail || '',
      photoURL: fallbackSession.photoURL || '',
      role: 'guest' as AuthRole,
      familyBranch: overrides?.familyBranch || '',
      provider: fallbackSession.provider,
      myPassIds: [],
      createdAt: fallbackSession.createdAt,
    };
    await setDoc(userRef, docPayload);
    return fallbackSession;
  } catch {
    return fallbackSession;
  }
}

export const authBackend = {
  isCloudMode: isFirebaseConfigured,

  subscribeAuth(onSession: (session: AuthSession | null) => void): () => void {
    if (isFirebaseConfigured && firebaseAuth) {
      return onAuthStateChanged(firebaseAuth, async (fbUser) => {
        if (!fbUser) {
          saveStoredSession(null);
          onSession(null);
          return;
        }
        const session = await syncFirebaseUserProfile(fbUser);
        saveStoredSession(session);
        onSession(session);
      });
    }
    return () => {};
  },

  async registerWithEmail(payload: RegisterPayload): Promise<AuthResult> {
    const email = payload.email.trim().toLowerCase();
    const displayName = payload.displayName.trim();
    if (!displayName) return { ok: false, error: 'Please enter your full name.' };
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return { ok: false, error: 'Please enter a valid email address.' };
    }
    if (payload.password.length < 6) {
      return { ok: false, error: 'Password must be at least 6 characters.' };
    }

    if (payload.accountType === 'admin-couple') {
      if (payload.adminInviteCode?.trim() !== ADMIN_INVITE_CODES.couple) {
        return { ok: false, error: 'Invalid Couple Admin Invite Code (Demo: 2027).' };
      }
    }
    if (payload.accountType === 'admin-sutradhar') {
      if (payload.adminInviteCode?.trim() !== ADMIN_INVITE_CODES.sutradhar) {
        return { ok: false, error: 'Invalid Sutradhar Invite Code (Demo: 1101).' };
      }
    }

    if (isFirebaseConfigured && firebaseAuth) {
      try {
        const cred = await createUserWithEmailAndPassword(firebaseAuth, email, payload.password);
        await updateProfile(cred.user, { displayName });
        const role = resolveRoleForEmail(email, payload.accountType, payload.adminInviteCode);
        const session = await syncFirebaseUserProfile(cred.user, {
          displayName,
          phoneOrEmail: payload.phone || email,
          familyBranch: payload.familyBranch,
          role,
        });
        saveStoredSession(session);
        return { ok: true, session };
      } catch (err: unknown) {
        const code = (err as { code?: string })?.code || '';
        return { ok: false, error: mapFirebaseError(code) };
      }
    }

    // Local Backend Mode (Web Crypto salted SHA-256)
    const users = await ensureSeededLocalUsers();
    if (users.some((u) => u.email.toLowerCase() === email)) {
      return { ok: false, error: 'This email is already registered. Please sign in.' };
    }

    const salt = randomSalt();
    const passwordHash = await hashPassword(payload.password, salt);
    const role: AuthRole =
      payload.accountType === 'admin-couple'
        ? 'admin-couple'
        : payload.accountType === 'admin-sutradhar'
          ? 'admin-sutradhar'
          : 'guest';

    const newRecord: LocalUserRecord = {
      uid: `uid-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      email,
      displayName,
      phone: payload.phone?.trim() || undefined,
      familyBranch: payload.familyBranch,
      role,
      provider: 'password',
      passwordSalt: salt,
      passwordHash,
      myPassIds: [],
      createdAt: new Date().toISOString(),
    };
    saveLocalUsers([newRecord, ...users]);
    const session = recordToSession(newRecord);
    saveStoredSession(session);
    return { ok: true, session };
  },

  async loginWithEmail(
    emailInput: string,
    password: string,
    expectedPortal?: 'guest' | 'admin'
  ): Promise<AuthResult> {
    const email = emailInput.trim().toLowerCase();
    if (!email || !password) {
      return { ok: false, error: 'Please enter both email and password.' };
    }

    if (isFirebaseConfigured && firebaseAuth) {
      try {
        const cred = await signInWithEmailAndPassword(firebaseAuth, email, password);
        const session = await syncFirebaseUserProfile(cred.user);
        if (expectedPortal === 'admin' && session.role === 'guest') {
          await firebaseSignOut(firebaseAuth);
          return { ok: false, error: 'This account is a Guest account. Use Guest Login.' };
        }
        saveStoredSession(session);
        return { ok: true, session };
      } catch (err: unknown) {
        const code = (err as { code?: string })?.code || '';
        return { ok: false, error: mapFirebaseError(code) };
      }
    }

    const users = await ensureSeededLocalUsers();
    const user = users.find((u) => u.email.toLowerCase() === email);
    if (!user || !user.passwordHash || !user.passwordSalt) {
      return { ok: false, error: 'No password account found for this email. Try Register or Google.' };
    }
    const candidateHash = await hashPassword(password, user.passwordSalt);
    if (candidateHash !== user.passwordHash) {
      return { ok: false, error: 'Incorrect password. Please try again.' };
    }
    if (expectedPortal === 'admin' && user.role === 'guest') {
      return { ok: false, error: 'This account does not have Admin access. Use Guest Sign In.' };
    }

    const session = recordToSession(user);
    saveStoredSession(session);
    return { ok: true, session };
  },

  async loginWithAdminPin(type: 'couple' | 'sutradhar', pin: string): Promise<AuthResult> {
    if (pin.trim() !== ADMIN_INVITE_CODES[type]) {
      return { ok: false, error: `Incorrect PIN. Demo PIN is ${ADMIN_INVITE_CODES[type]}.` };
    }
    const users = await ensureSeededLocalUsers();
    const targetEmail =
      type === 'couple' ? 'aarav.priya@sankalpa.wed' : 'ananya.sutradhar@sankalpa.wed';
    const user = users.find((u) => u.email === targetEmail);
    const session: AuthSession = user
      ? recordToSession(user)
      : {
          uid: `uid-admin-${type}`,
          role: type === 'couple' ? 'admin-couple' : 'admin-sutradhar',
          displayName: type === 'couple' ? 'Aarav & Priya' : 'Ananya (Sutradhar)',
          email: targetEmail,
          provider: 'password',
          myPassIds: [],
          createdAt: new Date().toISOString(),
        };
    saveStoredSession(session);
    return { ok: true, session };
  },

  async loginWithGoogle(
    requestedPortal: 'guest' | 'admin',
    adminRoleType?: 'couple' | 'sutradhar',
    adminInviteCode?: string,
    localSelectedAccount?: GoogleAccountProfile
  ): Promise<AuthResult> {
    if (requestedPortal === 'admin' && adminRoleType) {
      const expected = ADMIN_INVITE_CODES[adminRoleType];
      const emailCheck = localSelectedAccount?.email?.toLowerCase() || '';
      const isWhitelisted = getEnvAdminEmails(adminRoleType).includes(emailCheck);
      if (!isWhitelisted && adminInviteCode?.trim() !== expected) {
        return {
          ok: false,
          error: `Enter the ${adminRoleType === 'couple' ? 'Couple' : 'Sutradhar'} Admin PIN (${expected}) to continue with Google as Admin.`,
        };
      }
    }

    // Real Firebase Google OAuth popup
    if (isFirebaseConfigured && firebaseAuth && googleProvider) {
      try {
        const result = await signInWithPopup(firebaseAuth, googleProvider);
        const role = resolveRoleForEmail(
          result.user.email || '',
          requestedPortal === 'admin'
            ? adminRoleType === 'sutradhar'
              ? 'admin-sutradhar'
              : 'admin-couple'
            : 'guest',
          adminInviteCode
        );
        if (requestedPortal === 'admin' && role === 'guest') {
          await firebaseSignOut(firebaseAuth);
          return {
            ok: false,
            error: 'Google account is not authorized as Admin. Verify Admin PIN or sign in as Guest.',
          };
        }
        const session = await syncFirebaseUserProfile(result.user, { role });
        saveStoredSession(session);
        return { ok: true, session };
      } catch (err: unknown) {
        const code = (err as { code?: string })?.code || '';
        return { ok: false, error: mapFirebaseError(code) };
      }
    }

    // Local Backend Mode: prompt sleek Google Account Picker if none chosen yet
    if (!localSelectedAccount) {
      return { ok: false, needsGooglePicker: true };
    }

    const users = await ensureSeededLocalUsers();
    const email = localSelectedAccount.email.trim().toLowerCase();
    const role = resolveRoleForEmail(
      email,
      requestedPortal === 'admin'
        ? adminRoleType === 'sutradhar'
          ? 'admin-sutradhar'
          : 'admin-couple'
        : 'guest',
      adminInviteCode
    );

    if (requestedPortal === 'admin' && role === 'guest') {
      return {
        ok: false,
        error: 'This Google account is a Guest account. Enter Admin PIN or choose an Admin Google account.',
      };
    }

    const existing = users.find((u) => u.email.toLowerCase() === email);
    let finalRecord: LocalUserRecord;

    if (existing) {
      finalRecord = {
        ...existing,
        displayName: localSelectedAccount.displayName || existing.displayName,
        photoURL: localSelectedAccount.photoURL || existing.photoURL,
        role: requestedPortal === 'admin' ? role : existing.role === 'guest' ? 'guest' : role,
      };
      saveLocalUsers(users.map((u) => (u.uid === existing.uid ? finalRecord : u)));
    } else {
      finalRecord = {
        uid: `uid-google-${Date.now()}`,
        email,
        displayName: localSelectedAccount.displayName || email.split('@')[0],
        photoURL: localSelectedAccount.photoURL,
        role: requestedPortal === 'guest' ? 'guest' : role,
        provider: 'google',
        myPassIds: [],
        createdAt: new Date().toISOString(),
      };
      saveLocalUsers([finalRecord, ...users]);
    }

    const session = recordToSession(finalRecord);
    saveStoredSession(session);
    return { ok: true, session };
  },

  async requestPasswordReset(emailInput: string): Promise<{ ok: boolean; message: string }> {
    const email = emailInput.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return { ok: false, message: 'Enter a valid email address.' };
    }
    if (isFirebaseConfigured && firebaseAuth) {
      try {
        await sendPasswordResetEmail(firebaseAuth, email);
        return { ok: true, message: `Password reset link sent to ${email}.` };
      } catch (err: unknown) {
        const code = (err as { code?: string })?.code || '';
        return { ok: false, message: mapFirebaseError(code) };
      }
    }
    const users = await ensureSeededLocalUsers();
    const exists = users.some((u) => u.email.toLowerCase() === email);
    return {
      ok: true,
      message: exists
        ? `Reset instructions queued for ${email} (Local Demo Mode).`
        : `If an account exists for ${email}, reset instructions have been queued.`,
    };
  },

  async persistGuestPassLink(uid: string, passId: string): Promise<void> {
    if (isFirebaseConfigured && firestoreDb) {
      try {
        const ref = doc(firestoreDb, 'users', uid);
        const snap = await getDoc(ref);
        if (snap.exists()) {
          const cur = (snap.data().myPassIds as string[]) || [];
          if (!cur.includes(passId)) {
            await updateDoc(ref, { myPassIds: [passId, ...cur] });
          }
        }
      } catch {
        // fallback silently
      }
      return;
    }

    const users = loadLocalUsers();
    const updated = users.map((u) =>
      u.uid === uid && !u.myPassIds.includes(passId)
        ? { ...u, myPassIds: [passId, ...u.myPassIds] }
        : u
    );
    saveLocalUsers(updated);
  },

  async signOut(): Promise<void> {
    saveStoredSession(null);
    if (isFirebaseConfigured && firebaseAuth) {
      try {
        await firebaseSignOut(firebaseAuth);
      } catch {
        // ignore
      }
    }
  },
};

/**
 * Registry Backend Service:
 * - Real-time Firestore sync + atomic claim transactions when Firebase is configured
 * - Instant BroadcastChannel multi-tab sync in Local Vault Mode
 */
export const registryBackend = {
  isCloudMode: isFirebaseConfigured,

  broadcastLocalChange(state: SankalpaState) {
    try {
      if (typeof BroadcastChannel !== 'undefined') {
        const ch = new BroadcastChannel(REALTIME_CHANNEL);
        ch.postMessage({ type: 'STATE_SYNC', state });
        ch.close();
      }
    } catch {
      // ignore
    }
  },

  subscribeLocalRealtime(onState: (state: SankalpaState) => void): () => void {
    if (typeof BroadcastChannel === 'undefined') return () => {};
    try {
      const ch = new BroadcastChannel(REALTIME_CHANNEL);
      ch.onmessage = (ev) => {
        if (ev.data?.type === 'STATE_SYNC' && ev.data?.state) {
          onState(ev.data.state as SankalpaState);
        }
      };
      return () => ch.close();
    } catch {
      return () => {};
    }
  },

  subscribeCloudState(
    auth: AuthSession,
    onPatch: (patch: Partial<SankalpaState>) => void
  ): () => void {
    if (!isFirebaseConfigured || !firestoreDb) return () => {};
    const db = firestoreDb;
    const unsubs: (() => void)[] = [];
    const isAdmin = auth.role === 'admin-couple' || auth.role === 'admin-sutradhar';

    // 1. Wedding profile
    unsubs.push(
      onSnapshot(
        doc(db, 'weddings', WEDDING_DOC_ID),
        (snap) => {
          if (snap.exists()) {
            onPatch({ profile: snap.data() as WeddingProfile });
          }
        },
        () => {}
      )
    );

    // 2. Manifestation items (guests query only publishedToPatrika == true per Firestore rules)
    const itemsRef = collection(db, 'weddings', WEDDING_DOC_ID, 'items');
    const itemsQuery = isAdmin ? itemsRef : query(itemsRef, where('publishedToPatrika', '==', true));
    unsubs.push(
      onSnapshot(
        itemsQuery,
        (snap) => {
          if (!snap.empty) {
            onPatch({
              items: snap.docs.map((d) => ({ ...(d.data() as ManifestationItem), id: d.id })),
            });
          }
        },
        () => {}
      )
    );

    // 3. Shagun Lifafa passes (guests query ONLY their own passes; admins see all)
    const passesRef = collection(db, 'weddings', WEDDING_DOC_ID, 'passes');
    const passesQuery = isAdmin ? passesRef : query(passesRef, where('ownerUid', '==', auth.uid));
    unsubs.push(
      onSnapshot(
        passesQuery,
        (snap) => {
          if (!snap.empty) {
            onPatch({
              passes: snap.docs.map((d) => ({ ...(d.data() as ShagunLifafaPass), id: d.id })),
            });
          }
        },
        () => {}
      )
    );

    // 4. Vyavahar Offerings Ledger (STRICTLY Admin-only subscription)
    if (isAdmin) {
      const vyRef = collection(db, 'weddings', WEDDING_DOC_ID, 'vyavahar');
      unsubs.push(
        onSnapshot(
          vyRef,
          (snap) => {
            if (!snap.empty) {
              onPatch({
                vyavahar: snap.docs.map((d) => ({ ...(d.data() as VyavaharEntry), id: d.id })),
              });
            }
          },
          () => {}
        )
      );
    }

    return () => unsubs.forEach((u) => u());
  },

  async syncProfile(profile: WeddingProfile) {
    if (!isFirebaseConfigured || !firestoreDb) return;
    try {
      await setDoc(doc(firestoreDb, 'weddings', WEDDING_DOC_ID), profile, { merge: true });
    } catch {
      // ignore if offline
    }
  },

  async syncItem(item: ManifestationItem) {
    if (!isFirebaseConfigured || !firestoreDb) return;
    try {
      await setDoc(doc(firestoreDb, 'weddings', WEDDING_DOC_ID, 'items', item.id), item, {
        merge: true,
      });
    } catch {
      // ignore
    }
  },

  async atomicClaimItem(
    itemId: string,
    claimPatch: Partial<ManifestationItem>
  ): Promise<{ ok: boolean; error?: string }> {
    if (!isFirebaseConfigured || !firestoreDb) return { ok: true };
    const db = firestoreDb;
    const ref = doc(db, 'weddings', WEDDING_DOC_ID, 'items', itemId);
    try {
      await runTransaction(db, async (tx) => {
        const snap = await tx.get(ref);
        if (!snap.exists()) return;
        const current = snap.data() as ManifestationItem;
        if (current.claimedOnlineBy || current.fulfilledOffline) {
          throw new Error('ALREADY_CLAIMED');
        }
        tx.update(ref, claimPatch);
      });
      return { ok: true };
    } catch (err: unknown) {
      if (err instanceof Error && err.message === 'ALREADY_CLAIMED') {
        return { ok: false, error: 'Someone just blessed this dream a moment ago!' };
      }
      return { ok: true };
    }
  },

  async syncPass(pass: ShagunLifafaPass) {
    if (!isFirebaseConfigured || !firestoreDb) return;
    try {
      await setDoc(doc(firestoreDb, 'weddings', WEDDING_DOC_ID, 'passes', pass.id), pass);
    } catch {
      // ignore
    }
  },

  async syncVyavahar(entry: VyavaharEntry) {
    if (!isFirebaseConfigured || !firestoreDb) return;
    try {
      await setDoc(doc(firestoreDb, 'weddings', WEDDING_DOC_ID, 'vyavahar', entry.id), entry);
    } catch {
      // ignore
    }
  },
};
