export type AppMode = 'couple' | 'guest' | 'lifafa' | 'sutradhar';

export type AuthRole = 'guest' | 'admin-couple' | 'admin-sutradhar';
export type AuthProviderKind = 'google' | 'password' | 'quick-guest';

export interface AuthSession {
  uid: string;
  role: AuthRole;
  displayName: string;
  email: string;
  phoneOrEmail?: string;
  photoURL?: string;
  familyBranch?: FamilyBranch;
  provider: AuthProviderKind;
  /** IDs of Shagun Lifafa passes created or unlocked by this user */
  myPassIds: string[];
  createdAt: string;
}

export type LifeChapter =
  | 'First Kitchen'
  | 'Cozy Home Sanctuary'
  | 'Honeymoon Escape'
  | 'Tech & Work Nest';

export type PriorityTag = 'Must-Have' | 'Dream Upgrade' | 'Group Wish';

export type FamilyBranch =
  | "Bride's Immediate Family"
  | "Bride's Mama Side"
  | "Bride's Bua / Chacha Side"
  | "Groom's Immediate Family"
  | "Groom's Cousins"
  | "Groom's College Friends"
  | "Bride's Friends"
  | 'Work & Colleagues'
  | 'Family Friends';

export interface PodContribution {
  id: string;
  guestName: string;
  familyBranch: FamilyBranch;
  amount: number;
  message: string;
  createdAt: string;
}

export interface CoBlessingPod {
  id: string;
  podName: string;
  hostName: string;
  familyBranch: FamilyBranch;
  targetMembers: number;
  contributions: PodContribution[];
  inviteCode: string;
  createdAt: string;
}

export interface ClaimLock {
  lockedBy: string;
  expiresAt: number; // epoch ms
}

export interface ManifestationItem {
  id: string;
  code: string;
  title: string;
  brand: string;
  sourceStore: 'Amazon' | 'Flipkart' | 'IKEA' | 'MakeMyTrip' | 'Fabindia' | 'Custom';
  productUrl: string;
  price: number;
  chapter: LifeChapter;
  priority: PriorityTag;
  storyNote: string;
  publishedToPatrika: boolean;
  allowGroupPod: boolean;
  accentIcon:
    | 'coffee'
    | 'utensils'
    | 'sparkles'
    | 'plane'
    | 'book'
    | 'bed'
    | 'washer'
    | 'speaker'
    | 'lamp'
    | 'camera';
  /** Online full claim */
  claimedOnlineBy?: string;
  claimedOnlineBranch?: FamilyBranch;
  claimedOnlineAmount?: number;
  claimedOnlineAt?: string;
  /** Secret Sutradhar offline fulfillment — locks Guest Patrika, hidden from Couple Mode 1 surprise */
  fulfilledOffline?: {
    giftedBy: string;
    familyBranch: FamilyBranch;
    estimatedValue: number;
    note: string;
    markedBy: string;
    markedAt: string;
  };
  /** Active 10-minute checkout lock */
  activeLock?: ClaimLock;
  /** Group gifting pods */
  pods: CoBlessingPod[];
  manifestedDate: string;
}

export interface ShagunLifafaPass {
  id: string;
  passCode: string;
  ownerUid?: string;
  guestOrPodName: string;
  isPod: boolean;
  familyBranch: FamilyBranch;
  amount: number;
  itemTitles: string[];
  itemCodes: string[];
  blessingMessage: string;
  noteFormat: 'voice' | 'video' | 'written';
  noteDurationSec: number;
  createdAt: string;
  upiRef: string;
}

export type VyavaharChannel = 'Online Claim' | 'Co-Blessing Pod' | 'Smart Split' | 'Offline Radar' | 'Mandap Lifafa';

export interface VyavaharEntry {
  id: string;
  createdByUid?: string;
  guestName: string;
  familyBranch: FamilyBranch;
  channel: VyavaharChannel;
  itemSummary: string;
  amount: number;
  date: string;
  notes?: string;
  passCode?: string;
}

export interface WeddingProfile {
  coupleNames: string;
  monogram: string;
  weddingDateISO: string;
  weddingDateDisplay: string;
  ceremonyVenue: string;
  receptionVenue: string;
  locationShort: string;
  deliveryPreference: string;
  weddingModeUnlocked: boolean;
  shareableSlug: string;
  sutradharName: string;
}

export interface SankalpaState {
  profile: WeddingProfile;
  items: ManifestationItem[];
  passes: ShagunLifafaPass[];
  vyavahar: VyavaharEntry[];
  activePassId: string;
}
