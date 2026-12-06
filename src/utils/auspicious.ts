import { LifeChapter, ManifestationItem, PriorityTag } from '../types';

export const AUSPICIOUS_PRESETS = [501, 1101, 2101, 5101] as const;

export function formatINR(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(Math.round(amount));
}

export function isAuspicious(amount: number): boolean {
  return amount >= 101 && Math.round(amount) % 10 === 1;
}

export function makeAuspicious(amount: number): number {
  const n = Math.max(101, Math.round(amount));
  if (n % 10 === 1) return n;
  const base = Math.floor(n / 10) * 10;
  return base + 1 > n ? base + 1 : base + 11;
}

export function getTotalPodFunded(item: ManifestationItem): number {
  return item.pods.reduce(
    (sum, pod) => sum + pod.contributions.reduce((s, c) => s + c.amount, 0),
    0
  );
}

/**
 * Guest-facing fulfillment status (includes secret Sutradhar offline locks so zero duplicates occur)
 */
export function isGuestFulfilled(item: ManifestationItem): boolean {
  if (item.claimedOnlineBy || item.fulfilledOffline) return true;
  if (item.allowGroupPod && getTotalPodFunded(item) >= item.price) return true;
  return false;
}

/**
 * Couple-facing fulfillment status (keeps Sutradhar offline gifts a surprise!)
 */
export function isCoupleVisibleFulfilled(item: ManifestationItem): boolean {
  if (item.claimedOnlineBy) return true;
  if (item.allowGroupPod && getTotalPodFunded(item) >= item.price) return true;
  return false;
}

export function getRemainingAmount(item: ManifestationItem): number {
  if (isGuestFulfilled(item)) return 0;
  const funded = getTotalPodFunded(item);
  return Math.max(0, item.price - funded);
}

export function isActivelyLocked(item: ManifestationItem, now: number = Date.now()): boolean {
  return Boolean(item.activeLock && item.activeLock.expiresAt > now);
}

/**
 * Suggested Future Reciprocity calculator for Karmic Vyavahar Vault.
 * Follows Indian wedding Shagun convention: reciprocate same auspicious tier or one tier higher, ending in ₹1.
 */
export function getSuggestedReciprocity(receivedAmount: number): {
  min: number;
  max: number;
  label: string;
} {
  if (receivedAmount <= 0) {
    return { min: 501, max: 1101, label: '₹501 – ₹1,101' };
  }
  const tiers = [501, 1101, 2101, 3101, 5101, 7101, 11001, 15101, 21001, 31001, 51001];
  let minTier = makeAuspicious(receivedAmount);
  for (const t of tiers) {
    if (t >= receivedAmount) {
      minTier = t;
      break;
    }
  }
  const nextTier =
    tiers.find((t) => t > minTier) ?? makeAuspicious(Math.round(minTier * 1.25));
  return {
    min: minTier,
    max: nextTier,
    label: `Reciprocate ${formatINR(minTier)} – ${formatINR(nextTier)}`,
  };
}

export interface SmartMatchResult {
  type: 'exact' | 'split' | 'single-pod-boost';
  totalAmount: number;
  headline: string;
  explanation: string;
  allocations: {
    item: ManifestationItem;
    amount: number;
    mode: 'full-claim' | 'pod-contribution';
  }[];
}

/**
 * Auspicious Smart Matcher Engine:
 * Given any guest budget (e.g. ₹2,101), recommends either an exact/near matching available item
 * OR splits the budget intelligently across two partially funded / group dreams.
 */
export function computeAuspiciousMatch(
  budget: number,
  items: ManifestationItem[]
): SmartMatchResult | null {
  const cleanBudget = Math.max(101, Math.round(budget));
  const publishedAvailable = items.filter(
    (item) => item.publishedToPatrika && !isGuestFulfilled(item) && !isActivelyLocked(item)
  );
  if (publishedAvailable.length === 0) return null;

  // 1. Check for exact or close full-item match (within ±12% or affordable standalone)
  const exactCandidate = publishedAvailable
    .filter((i) => !i.allowGroupPod || i.price <= cleanBudget * 1.15)
    .map((item) => ({ item, diff: Math.abs(item.price - cleanBudget) }))
    .sort((a, b) => a.diff - b.diff)[0];

  if (exactCandidate && exactCandidate.diff <= Math.max(350, cleanBudget * 0.14)) {
    return {
      type: 'exact',
      totalAmount: cleanBudget,
      headline: `Perfect Auspicious Match for ${formatINR(cleanBudget)}`,
      explanation: `"${exactCandidate.item.title}" aligns almost 1:1 with your auspicious Shagun — claiming it fulfills Aarav & Priya's dream completely.`,
      allocations: [
        {
          item: exactCandidate.item,
          amount: cleanBudget,
          mode: 'full-claim',
        },
      ],
    };
  }

  // 2. Split across two partially funded or group-eligible dreams
  const podEligible = publishedAvailable
    .filter((i) => i.allowGroupPod || getRemainingAmount(i) > cleanBudget)
    .sort((a, b) => getTotalPodFunded(b) - getTotalPodFunded(a));

  if (podEligible.length >= 2) {
    const first = podEligible[0];
    const second = podEligible[1];
    // Split roughly 65% / 35% with auspicious ending on the second leg so total equals cleanBudget
    const rawFirst = Math.round((cleanBudget * 0.65) / 100) * 100;
    const firstAmount = Math.max(100, Math.min(rawFirst, cleanBudget - 101));
    const secondAmount = cleanBudget - firstAmount;
    return {
      type: 'split',
      totalAmount: cleanBudget,
      headline: `Auspicious Dual-Dream Split (${formatINR(cleanBudget)})`,
      explanation: `No single item sits right at ${formatINR(cleanBudget)} — so Sankalpa splits your blessing across two high-impact dreams, accelerating both pods together.`,
      allocations: [
        { item: first, amount: firstAmount, mode: 'pod-contribution' },
        { item: second, amount: secondAmount, mode: 'pod-contribution' },
      ],
    };
  }

  // 3. Fallback: contribute toward the most funded open dream
  const target = podEligible[0] ?? publishedAvailable[0];
  return {
    type: 'single-pod-boost',
    totalAmount: cleanBudget,
    headline: `Blessing Boost toward ${target.title}`,
    explanation: `Contribute ${formatINR(cleanBudget)} toward this dream and receive your Holographic Stage QR Lifafa instantly.`,
    allocations: [
      {
        item: target,
        amount: cleanBudget,
        mode: target.price <= cleanBudget ? 'full-claim' : 'pod-contribution',
      },
    ],
  };
}

/**
 * Smart mock URL auto-fill for Amazon, Flipkart, IKEA, MakeMyTrip links
 */
export interface AutoFillSuggestion {
  title: string;
  brand: string;
  sourceStore: ManifestationItem['sourceStore'];
  price: number;
  chapter: LifeChapter;
  priority: PriorityTag;
  storyNote: string;
  allowGroupPod: boolean;
  accentIcon: ManifestationItem['accentIcon'];
}

export function smartParseProductUrl(url: string): AutoFillSuggestion | null {
  const lower = url.toLowerCase().trim();
  if (!lower) return null;

  if (lower.includes('amazon')) {
    return {
      title: 'DeLonghi Dedica Artisanal Espresso Maker',
      brand: 'DeLonghi',
      sourceStore: 'Amazon',
      price: 19999,
      chapter: 'First Kitchen',
      priority: 'Dream Upgrade',
      storyNote: 'For brewing frothy cappuccinos together on rainy Hyderabad Sunday mornings.',
      allowGroupPod: true,
      accentIcon: 'coffee',
    };
  }
  if (lower.includes('flipkart')) {
    return {
      title: 'Marshall Acton III Heritage Bluetooth Speaker',
      brand: 'Marshall',
      sourceStore: 'Flipkart',
      price: 27999,
      chapter: 'Cozy Home Sanctuary',
      priority: 'Group Wish',
      storyNote: 'To fill our living room with Ilaiyaraaja, A.R. Rahman & indie acoustics every evening.',
      allowGroupPod: true,
      accentIcon: 'speaker',
    };
  }
  if (lower.includes('ikea')) {
    return {
      title: 'IKEA STOCKHOLM Handwoven Brass Floor Lamp',
      brand: 'IKEA',
      sourceStore: 'IKEA',
      price: 7490,
      chapter: 'Cozy Home Sanctuary',
      priority: 'Must-Have',
      storyNote: 'A warm golden reading corner next to our bookshelf for winding down after work.',
      allowGroupPod: false,
      accentIcon: 'lamp',
    };
  }
  if (lower.includes('makemytrip') || lower.includes('mmt')) {
    return {
      title: 'Ubud Private Pool Villa — 2 Nights Honeymoon Stay',
      brand: 'MakeMyTrip Luxe',
      sourceStore: 'MakeMyTrip',
      price: 24500,
      chapter: 'Honeymoon Escape',
      priority: 'Group Wish',
      storyNote: 'Waking up to misty Bali rice terraces after the whirlwind of five wedding ceremonies.',
      allowGroupPod: true,
      accentIcon: 'plane',
    };
  }
  return {
    title: 'Handcrafted Kansa Thali & Brass Pooja Diya Set',
    brand: 'Fabindia Craft',
    sourceStore: 'Custom',
    price: 4101,
    chapter: 'First Kitchen',
    priority: 'Must-Have',
    storyNote: 'For hosting our very first Diwali & Ugadi festive dinners in our new home.',
    allowGroupPod: false,
    accentIcon: 'utensils',
  };
}
