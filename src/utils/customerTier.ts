export type CustomerTierId =
  | 'new'
  | 'bronze'
  | 'silver'
  | 'gold'
  | 'platinum'
  | 'diamond';

export interface CustomerTierDefinition {
  id: CustomerTierId;
  level: number;
  titleBn: string;
  shortLabel: string;
  minSpent: number;
  perksBn: string;
  bannerClass: string;
  ringClass: string;
  badgeClass: string;
  barClass: string;
  accentTextClass: string;
  dotColor: string;
}

export const CUSTOMER_TIERS: CustomerTierDefinition[] = [
  {
    id: 'new',
    level: 1,
    titleBn: 'নিউ মেম্বার',
    shortLabel: 'New',
    minSpent: 0,
    perksBn: 'BlueTopUp ভেরিফাইড কাস্টমার',
    bannerClass: 'from-[#0B2A4A] via-[#104E8E] to-[#1472D6]',
    ringClass: 'ring-[#7FC0FF] bg-white',
    badgeClass: 'bg-[#EEF6FE] text-[#1472D6] border-[#CFE3F9]',
    barClass: 'from-[#4F9DE8] to-[#1472D6]',
    accentTextClass: 'text-[#1472D6]',
    dotColor: '#4F9DE8',
  },
  {
    id: 'bronze',
    level: 2,
    titleBn: 'ব্রোঞ্জ গেমার',
    shortLabel: 'Bronze',
    minSpent: 500,
    perksBn: 'রেগুলার টপ-আপ মেম্বার ব্যাজ',
    bannerClass: 'from-[#3B2314] via-[#7C4724] to-[#B46934]',
    ringClass: 'ring-[#F2B880] bg-white',
    badgeClass: 'bg-orange-50 text-[#9A4E1C] border-orange-200',
    barClass: 'from-[#D98245] to-[#9A4E1C]',
    accentTextClass: 'text-[#9A4E1C]',
    dotColor: '#C26D32',
  },
  {
    id: 'silver',
    level: 3,
    titleBn: 'সিলভার গেমার',
    shortLabel: 'Silver',
    minSpent: 2000,
    perksBn: 'বিশ্বস্ত সিলভার কাস্টমার ব্যাজ',
    bannerClass: 'from-[#1E293B] via-[#475569] to-[#64748B]',
    ringClass: 'ring-[#CBD5E1] bg-white',
    badgeClass: 'bg-slate-100 text-slate-700 border-slate-300',
    barClass: 'from-[#94A3B8] to-[#475569]',
    accentTextClass: 'text-slate-700',
    dotColor: '#64748B',
  },
  {
    id: 'gold',
    level: 4,
    titleBn: 'গোল্ড ভিআইপি',
    shortLabel: 'Gold VIP',
    minSpent: 5000,
    perksBn: 'প্রায়োরিটি সাপোর্ট ও গোল্ড ভিআইপি ব্যাজ',
    bannerClass: 'from-[#422006] via-[#A16207] to-[#D97706]',
    ringClass: 'ring-[#FDE047] bg-white',
    badgeClass: 'bg-amber-50 text-[#92400E] border-amber-300',
    barClass: 'from-[#FBBF24] to-[#B45309]',
    accentTextClass: 'text-[#B45309]',
    dotColor: '#D97706',
  },
  {
    id: 'platinum',
    level: 5,
    titleBn: 'প্লাটিনাম প্রো',
    shortLabel: 'Platinum',
    minSpent: 15000,
    perksBn: 'ফাস্ট প্রসেসিং ও প্লাটিনাম প্রো ফ্রেম',
    bannerClass: 'from-[#0C2D48] via-[#0E7490] to-[#0284C7]',
    ringClass: 'ring-[#67E8F9] bg-white',
    badgeClass: 'bg-cyan-50 text-[#0E7490] border-cyan-300',
    barClass: 'from-[#22D3EE] to-[#0369A1]',
    accentTextClass: 'text-[#0E7490]',
    dotColor: '#06B6D4',
  },
  {
    id: 'diamond',
    level: 6,
    titleBn: 'ডায়মন্ড লিজেন্ড',
    shortLabel: 'Diamond',
    minSpent: 40000,
    perksBn: 'সর্বোচ্চ এলিট ভিআইপি ও ডায়মন্ড ফ্রেম',
    bannerClass: 'from-[#172554] via-[#1D4ED8] to-[#0891B2]',
    ringClass: 'ring-[#7DD3FC] bg-white',
    badgeClass: 'bg-sky-50 text-[#075985] border-sky-300',
    barClass: 'from-[#38BDF8] via-[#2563EB] to-[#0EA5E9]',
    accentTextClass: 'text-[#0369A1]',
    dotColor: '#0EA5E9',
  },
];

export interface CustomerTierStatus {
  current: CustomerTierDefinition;
  next: CustomerTierDefinition | null;
  totalSpent: number;
  progressPercent: number;
  remainingToNext: number;
}

export function getCustomerTierStatus(totalSpentRaw: number): CustomerTierStatus {
  const totalSpent = Math.max(0, Math.round(Number(totalSpentRaw) || 0));
  let currentIndex = 0;
  for (let i = 0; i < CUSTOMER_TIERS.length; i += 1) {
    if (totalSpent >= CUSTOMER_TIERS[i].minSpent) {
      currentIndex = i;
    }
  }
  const current = CUSTOMER_TIERS[currentIndex];
  const next = CUSTOMER_TIERS[currentIndex + 1] ?? null;

  if (!next) {
    return {
      current,
      next: null,
      totalSpent,
      progressPercent: 100,
      remainingToNext: 0,
    };
  }

  const span = Math.max(1, next.minSpent - current.minSpent);
  const earnedInTier = Math.max(0, totalSpent - current.minSpent);
  const progressPercent = Math.min(100, Math.max(4, Math.round((earnedInTier / span) * 100)));
  const remainingToNext = Math.max(0, next.minSpent - totalSpent);

  return {
    current,
    next,
    totalSpent,
    progressPercent,
    remainingToNext,
  };
}

// --- Phone Number & Password Auth Helpers ---

export const PHONE_AUTH_EMAIL_DOMAIN = 'phone.bluetopup.app';
const BD_PHONE_DIGITS_REGEX = /^8801[3-9][0-9]{8}$/;
const PHONE_AUTH_EMAIL_REGEX = /^8801[3-9][0-9]{8}@phone\.bluetopup\.app$/i;

export function normalizeBdPhone(raw: string): string | null {
  const digits = raw.replace(/\D+/g, '');
  let normalized = '';
  if (digits.length === 11 && digits.startsWith('01')) {
    normalized = `88${digits}`;
  } else if (digits.length === 13 && digits.startsWith('8801')) {
    normalized = digits;
  } else if (digits.length === 10 && digits.startsWith('1')) {
    normalized = `880${digits}`;
  } else {
    return null;
  }

  if (!BD_PHONE_DIGITS_REGEX.test(normalized)) {
    return null;
  }
  return `+${normalized}`;
}

export function formatBdPhoneLocal(phone?: string): string {
  if (!phone) return '';
  const digits = phone.replace(/\D+/g, '');
  if (digits.startsWith('880') && digits.length === 13) {
    return digits.slice(2);
  }
  return phone;
}

export function phoneToAuthEmail(rawPhone: string): string | null {
  const normalized = normalizeBdPhone(rawPhone);
  if (!normalized) return null;
  return `${normalized.slice(1)}@${PHONE_AUTH_EMAIL_DOMAIN}`;
}

export function isPhoneAuthEmail(email?: string | null): boolean {
  if (!email) return false;
  return PHONE_AUTH_EMAIL_REGEX.test(email.trim());
}

export function extractPhoneFromAuthEmail(email?: string | null): string | null {
  if (!email || !isPhoneAuthEmail(email)) return null;
  const digits = email.trim().split('@')[0];
  return `+${digits}`;
}

export function isAuthorizedFirebaseUser(
  user: { email?: string | null; emailVerified?: boolean } | null | undefined
): boolean {
  if (!user) return false;
  return Boolean(user.emailVerified === true || isPhoneAuthEmail(user.email));
}
