import type {
  CatalogGame,
  CatalogPackage,
  GameItem,
  HomeBanner,
  PackageOption,
  PaymentAccount,
  PaymentMethodName,
  SpinConfig,
  SpinConfigId,
  StoreSettings,
  TutorialGuide,
} from '../types';

export const PRODUCT_ARTWORK = {
  // Game / category covers (optimized WebP)
  diamondsPack: '/assets/products/ff_diamonds_pack.webp',
  evoCover: '/assets/products/ff_evo_access.webp',
  unipinCover: '/assets/products/unipin_voucher_card.webp',
  airdropCover: '/assets/products/special_airdrop_card.webp',

  // Individual FF UID Diamond Top-Up packages (all unique, optimized WebP!)
  diamonds25: '/assets/products/ff_25_diamond.webp',
  diamonds50: '/assets/products/ff_50_diamond.webp',
  diamonds115: '/assets/products/ff_115_diamond.webp',
  diamonds240: '/assets/products/ff_240_diamond.webp',
  diamonds610: '/assets/products/ff_610_diamond.webp',
  diamonds1240: '/assets/products/ff_1240_diamond.webp',
  diamonds2530: '/assets/products/ff_2530_diamond.webp',

  // Individual Weekly Membership packages (all unique, optimized WebP!)
  weeklyMembership: '/assets/products/ff_weekly_member.webp',
  weekly2x: '/assets/products/ff_2x_weekly.webp',
  weeklyLite: '/assets/products/ff_weekly_lite.webp',

  // Individual Level Up & Evo Access packages (all unique, optimized WebP!)
  levelUpEvo: '/assets/products/ff_level_up_evo.webp',
  evo3Days: '/assets/products/ff_evo_3d.webp',
  evo7Days: '/assets/products/ff_evo_7d.webp',
  evo30Days: '/assets/products/ff_evo_30d.webp',

  // Individual Monthly Membership packages (all unique, optimized WebP!)
  monthlyMembership: '/assets/products/ff_monthly_member.webp',
  monthlyCombo: '/assets/products/ff_monthly_combo.webp',

  // Individual UniPin Voucher packages (all unique, optimized WebP!)
  unipin100: '/assets/products/unipin_100.webp',
  unipin500: '/assets/products/unipin_500.webp',
  unipin1000: '/assets/products/unipin_1000.webp',

  // Individual Airdrop packages (all unique, optimized WebP!)
  airdrop90: '/assets/products/airdrop_90.webp',
  airdrop190: '/assets/products/airdrop_190.webp',
} as const;

export function getDefaultGameImage(gameId: string, category = '', name = ''): string {
  const key = `${gameId} ${category} ${name}`.toLowerCase();
  if (key.includes('weekly') && key.includes('lite')) return PRODUCT_ARTWORK.weeklyLite;
  if (key.includes('weekly') || key.includes('ff-weekly')) return PRODUCT_ARTWORK.weeklyMembership;
  if (key.includes('monthly')) return PRODUCT_ARTWORK.monthlyMembership;
  if (key.includes('level')) return PRODUCT_ARTWORK.levelUpEvo;
  if (key.includes('evo')) return PRODUCT_ARTWORK.evoCover;
  if (key.includes('unipin') || key.includes('voucher')) return PRODUCT_ARTWORK.unipinCover;
  if (key.includes('airdrop')) return PRODUCT_ARTWORK.airdropCover;
  return PRODUCT_ARTWORK.diamondsPack;
}

const EXACT_PACKAGE_IMAGE_MAP: Record<string, string> = {
  'pkg-ff-25': PRODUCT_ARTWORK.diamonds25,
  'pkg-ff-50': PRODUCT_ARTWORK.diamonds50,
  'pkg-ff-115': PRODUCT_ARTWORK.diamonds115,
  'pkg-ff-240': PRODUCT_ARTWORK.diamonds240,
  'pkg-ff-610': PRODUCT_ARTWORK.diamonds610,
  'pkg-ff-1240': PRODUCT_ARTWORK.diamonds1240,
  'pkg-ff-2530': PRODUCT_ARTWORK.diamonds2530,
  'pkg-wm-1': PRODUCT_ARTWORK.weeklyMembership,
  'pkg-wm-2': PRODUCT_ARTWORK.weekly2x,
  'pkg-wm-lite': PRODUCT_ARTWORK.weeklyLite,
  'pkg-lp-full': PRODUCT_ARTWORK.levelUpEvo,
  'pkg-lp-evo3': PRODUCT_ARTWORK.evo3Days,
  'pkg-lp-evo7': PRODUCT_ARTWORK.evo7Days,
  'pkg-lp-evo30': PRODUCT_ARTWORK.evo30Days,
  'pkg-mm-1': PRODUCT_ARTWORK.monthlyMembership,
  'pkg-mm-combo': PRODUCT_ARTWORK.monthlyCombo,
  'pkg-up-100': PRODUCT_ARTWORK.unipin100,
  'pkg-up-500': PRODUCT_ARTWORK.unipin500,
  'pkg-up-1000': PRODUCT_ARTWORK.unipin1000,
  'pkg-ad-90': PRODUCT_ARTWORK.airdrop90,
  'pkg-ad-190': PRODUCT_ARTWORK.airdrop190,
};

export function getDefaultPackageImage(
  pkg: Pick<CatalogPackage, 'id' | 'gameId' | 'name'>,
  game?: Pick<GameItem, 'id' | 'category' | 'name'>
): string {
  if (EXACT_PACKAGE_IMAGE_MAP[pkg.id]) return EXACT_PACKAGE_IMAGE_MAP[pkg.id];

  const name = pkg.name.toLowerCase();
  const text = `${pkg.id} ${pkg.gameId} ${name} ${game?.name || ''}`.toLowerCase();

  // Exact FF Diamond tiers
  if (/\b25\s*diamond/i.test(name)) return PRODUCT_ARTWORK.diamonds25;
  if (/\b50\s*diamond/i.test(name)) return PRODUCT_ARTWORK.diamonds50;
  if (/\b115\s*diamond/i.test(name)) return PRODUCT_ARTWORK.diamonds115;
  if (/\b240\s*diamond/i.test(name)) return PRODUCT_ARTWORK.diamonds240;
  if (/\b610\s*diamond/i.test(name)) return PRODUCT_ARTWORK.diamonds610;
  if (/\b1240\s*diamond/i.test(name)) return PRODUCT_ARTWORK.diamonds1240;
  if (/\b2530\s*diamond/i.test(name)) return PRODUCT_ARTWORK.diamonds2530;

  // Monthly & combo
  if (name.includes('monthly') && name.includes('weekly')) return PRODUCT_ARTWORK.monthlyCombo;
  if (name.includes('combo') && text.includes('monthly')) return PRODUCT_ARTWORK.monthlyCombo;
  if (text.includes('monthly')) return PRODUCT_ARTWORK.monthlyMembership;

  // Weekly variants
  if (name.includes('lite') && text.includes('weekly')) return PRODUCT_ARTWORK.weeklyLite;
  if (/\b2\s*x\b|\bdouble\b/i.test(name) && text.includes('weekly')) return PRODUCT_ARTWORK.weekly2x;
  if (text.includes('weekly')) return PRODUCT_ARTWORK.weeklyMembership;

  // Evo Access durations & Level Up Pass
  if (name.includes('evo')) {
    if (/\b30\b/.test(name)) return PRODUCT_ARTWORK.evo30Days;
    if (/\b7\b/.test(name)) return PRODUCT_ARTWORK.evo7Days;
    if (/\b3\b/.test(name)) return PRODUCT_ARTWORK.evo3Days;
    return PRODUCT_ARTWORK.evoCover;
  }
  if (text.includes('level')) return PRODUCT_ARTWORK.levelUpEvo;

  // UniPin Voucher tiers
  if (text.includes('unipin') || text.includes('voucher')) {
    if (/\b1000\b/.test(name)) return PRODUCT_ARTWORK.unipin1000;
    if (/\b500\b/.test(name)) return PRODUCT_ARTWORK.unipin500;
    if (/\b100\b/.test(name)) return PRODUCT_ARTWORK.unipin100;
    return PRODUCT_ARTWORK.unipinCover;
  }

  // Airdrop tiers
  if (text.includes('airdrop')) {
    if (name.includes('super') || /\b190\b/.test(name)) return PRODUCT_ARTWORK.airdrop190;
    if (/\b90\b/.test(name)) return PRODUCT_ARTWORK.airdrop90;
    return PRODUCT_ARTWORK.airdropCover;
  }

  return PRODUCT_ARTWORK.diamondsPack;
}

export const DEFAULT_PACKAGES: CatalogPackage[] = [
  // FF UID Topup (BD Server) — unique image per tier
  { id: 'pkg-ff-25', gameId: 'ff-uid-topup', name: '25 Diamond', offerBadge: '', price: 24, costPrice: 20, inStock: true, images: [PRODUCT_ARTWORK.diamonds25], sortOrder: 10 },
  { id: 'pkg-ff-50', gameId: 'ff-uid-topup', name: '50 Diamond', offerBadge: '', price: 46, costPrice: 39, inStock: true, images: [PRODUCT_ARTWORK.diamonds50], sortOrder: 20 },
  { id: 'pkg-ff-115', gameId: 'ff-uid-topup', name: '115 Diamond', offerBadge: 'Popular', price: 98, costPrice: 86, inStock: true, images: [PRODUCT_ARTWORK.diamonds115], sortOrder: 30 },
  { id: 'pkg-ff-240', gameId: 'ff-uid-topup', name: '240 Diamond', offerBadge: '', price: 198, costPrice: 174, inStock: true, images: [PRODUCT_ARTWORK.diamonds240], sortOrder: 40 },
  { id: 'pkg-ff-610', gameId: 'ff-uid-topup', name: '610 Diamond', offerBadge: 'Best Value', price: 495, costPrice: 445, inStock: true, images: [PRODUCT_ARTWORK.diamonds610], sortOrder: 50 },
  { id: 'pkg-ff-1240', gameId: 'ff-uid-topup', name: '1240 Diamond', offerBadge: '', price: 990, costPrice: 895, inStock: true, images: [PRODUCT_ARTWORK.diamonds1240], sortOrder: 60 },
  { id: 'pkg-ff-2530', gameId: 'ff-uid-topup', name: '2530 Diamond', offerBadge: 'Mega Offer', price: 1960, costPrice: 1790, inStock: true, images: [PRODUCT_ARTWORK.diamonds2530], sortOrder: 70 },

  // Weekly Membership — unique image per tier
  { id: 'pkg-wm-1', gameId: 'ff-weekly-membership', name: 'Weekly Membership', offerBadge: 'Hot', price: 158, costPrice: 140, inStock: true, images: [PRODUCT_ARTWORK.weeklyMembership], sortOrder: 80 },
  { id: 'pkg-wm-2', gameId: 'ff-weekly-membership', name: '2x Weekly Membership', offerBadge: '', price: 312, costPrice: 280, inStock: true, images: [PRODUCT_ARTWORK.weekly2x], sortOrder: 90 },
  { id: 'pkg-wm-lite', gameId: 'ff-weekly-membership', name: 'Weekly Lite', offerBadge: '', price: 48, costPrice: 40, inStock: true, images: [PRODUCT_ARTWORK.weeklyLite], sortOrder: 100 },

  // Level Up Pass & Evo Access — unique image per tier
  { id: 'pkg-lp-full', gameId: 'ff-level-up-pass', name: 'Level Up Pass', offerBadge: 'Save 10%', price: 195, costPrice: 172, inStock: true, images: [PRODUCT_ARTWORK.levelUpEvo], sortOrder: 110 },
  { id: 'pkg-lp-evo3', gameId: 'ff-level-up-pass', name: 'Evo Access (3 Days)', offerBadge: '', price: 75, costPrice: 64, inStock: true, images: [PRODUCT_ARTWORK.evo3Days], sortOrder: 120 },
  { id: 'pkg-lp-evo7', gameId: 'ff-level-up-pass', name: 'Evo Access (7 Days)', offerBadge: '', price: 145, costPrice: 125, inStock: true, images: [PRODUCT_ARTWORK.evo7Days], sortOrder: 130 },
  { id: 'pkg-lp-evo30', gameId: 'ff-level-up-pass', name: 'Evo Access (30 Days)', offerBadge: 'Popular', price: 360, costPrice: 320, inStock: true, images: [PRODUCT_ARTWORK.evo30Days], sortOrder: 140 },

  // Monthly Membership — unique image per tier
  { id: 'pkg-mm-1', gameId: 'monthly-membership', name: 'Monthly Membership', offerBadge: 'Best Value', price: 780, costPrice: 710, inStock: true, images: [PRODUCT_ARTWORK.monthlyMembership], sortOrder: 150 },
  { id: 'pkg-mm-combo', gameId: 'monthly-membership', name: 'Monthly + Weekly Combo', offerBadge: '', price: 935, costPrice: 850, inStock: true, images: [PRODUCT_ARTWORK.monthlyCombo], sortOrder: 160 },

  // UniPin Voucher — unique image per tier
  { id: 'pkg-up-100', gameId: 'unipin-voucher', name: 'UniPin 100 UC', offerBadge: '', price: 102, costPrice: 92, inStock: true, images: [PRODUCT_ARTWORK.unipin100], sortOrder: 170 },
  { id: 'pkg-up-500', gameId: 'unipin-voucher', name: 'UniPin 500 UC', offerBadge: '', price: 495, costPrice: 455, inStock: true, images: [PRODUCT_ARTWORK.unipin500], sortOrder: 180 },
  { id: 'pkg-up-1000', gameId: 'unipin-voucher', name: 'UniPin 1000 UC', offerBadge: '', price: 980, costPrice: 905, inStock: true, images: [PRODUCT_ARTWORK.unipin1000], sortOrder: 190 },

  // In-Game Airdrop — unique image per tier
  { id: 'pkg-ad-90', gameId: 'in-game-airdrop', name: 'Special Airdrop (৳90)', offerBadge: '', price: 92, costPrice: 80, inStock: true, images: [PRODUCT_ARTWORK.airdrop90], sortOrder: 200 },
  { id: 'pkg-ad-190', gameId: 'in-game-airdrop', name: 'Super Airdrop (৳190)', offerBadge: '', price: 192, costPrice: 170, inStock: true, images: [PRODUCT_ARTWORK.airdrop190], sortOrder: 210 },
];

export const GAMES_CATALOG: GameItem[] = [
  {
    id: 'ff-uid-topup',
    category: 'Free Fire',
    name: 'FF UID Topup',
    shortCode: 'FF',
    inputLabel: 'Free Fire Player ID (UID)',
    inputPlaceholder: 'Enter Player ID / UID (e.g. 214567890)',
    requiresUidCheck: true,
    gradientFrom: '#1E88E5',
    gradientTo: '#0B4A93',
    imageUrl: PRODUCT_ARTWORK.diamondsPack,
    rules: 'শুধুমাত্র বাংলাদেশ (BD) সার্ভারের সঠিক Player ID দিন। কোনো পাসওয়ার্ড লাগবে না।',
    sortOrder: 10,
    packages: DEFAULT_PACKAGES.filter((p) => p.gameId === 'ff-uid-topup'),
  },
  {
    id: 'ff-weekly-membership',
    category: 'Free Fire',
    name: 'Weekly Membership',
    shortCode: 'WM',
    inputLabel: 'Free Fire Player ID (UID)',
    inputPlaceholder: 'Enter Player ID / UID',
    requiresUidCheck: true,
    gradientFrom: '#F59E0B',
    gradientTo: '#D97706',
    imageUrl: PRODUCT_ARTWORK.weeklyMembership,
    rules: 'উইকলি মেম্বারশিপ অর্ডারের আগে নিশ্চিত করুন আপনার আইডিতে কোনো অ্যাক্টিভ সাবস্ক্রিপশন ব্লক নেই।',
    sortOrder: 20,
    packages: DEFAULT_PACKAGES.filter((p) => p.gameId === 'ff-weekly-membership'),
  },
  {
    id: 'ff-level-up-pass',
    category: 'Free Fire',
    name: 'Level Up & Evo Access',
    shortCode: 'LP',
    inputLabel: 'Free Fire Player ID (UID)',
    inputPlaceholder: 'Enter Player ID / UID',
    requiresUidCheck: true,
    gradientFrom: '#6366F1',
    gradientTo: '#4338CA',
    imageUrl: PRODUCT_ARTWORK.levelUpEvo,
    rules: 'লেভেল আপ পাস ও Evo Access অর্ডারের জন্য শুধুমাত্র আপনার BD সার্ভার UID দিন।',
    sortOrder: 30,
    packages: DEFAULT_PACKAGES.filter((p) => p.gameId === 'ff-level-up-pass'),
  },
  {
    id: 'monthly-membership',
    category: 'Free Fire',
    name: 'Monthly Membership',
    shortCode: 'MM',
    inputLabel: 'Free Fire Player ID (UID)',
    inputPlaceholder: 'Enter Player ID / UID',
    requiresUidCheck: true,
    gradientFrom: '#F97316',
    gradientTo: '#C2410C',
    imageUrl: PRODUCT_ARTWORK.monthlyMembership,
    rules: 'মান্থলি মেম্বারশিপ অর্ডারে দ্রুত ডেলিভারি পেতে সঠিক BD সার্ভার UID দিন।',
    sortOrder: 40,
    packages: DEFAULT_PACKAGES.filter((p) => p.gameId === 'monthly-membership'),
  },
  {
    id: 'unipin-voucher',
    category: 'Vouchers',
    name: 'UniPin Voucher',
    shortCode: 'UP',
    inputLabel: 'Delivery Phone / ID',
    inputPlaceholder: 'Enter Phone or Account ID',
    requiresUidCheck: false,
    gradientFrom: '#0EA5E9',
    gradientTo: '#0369A1',
    imageUrl: PRODUCT_ARTWORK.unipinCover,
    rules: 'ভাউচার অর্ডার করার পর আপনার অর্ডার হিস্ট্রিতে ভাউচার স্ট্যাটাস দেখতে পারবেন।',
    sortOrder: 50,
    packages: DEFAULT_PACKAGES.filter((p) => p.gameId === 'unipin-voucher'),
  },
  {
    id: 'in-game-airdrop',
    category: 'Vouchers',
    name: 'In-Game Airdrop',
    shortCode: 'AD',
    inputLabel: 'Free Fire Player ID (UID)',
    inputPlaceholder: 'Enter Player ID / UID',
    requiresUidCheck: true,
    gradientFrom: '#14B8A6',
    gradientTo: '#0F766E',
    imageUrl: PRODUCT_ARTWORK.airdropCover,
    rules: 'স্পেশাল এয়ারড্রপ অর্ডার করার আগে এয়ারড্রপের মেয়াদ কমপক্ষে ২ ঘণ্টা বাকি থাকতে হবে।',
    sortOrder: 60,
    packages: DEFAULT_PACKAGES.filter((p) => p.gameId === 'in-game-airdrop'),
  },
];

export const DEFAULT_GAMES: CatalogGame[] = GAMES_CATALOG.map((g, idx) => ({
  id: g.id,
  category: g.category,
  name: g.name,
  shortCode: g.shortCode,
  inputLabel: g.inputLabel,
  inputPlaceholder: g.inputPlaceholder,
  requiresUidCheck: g.requiresUidCheck,
  gradientFrom: g.gradientFrom,
  gradientTo: g.gradientTo,
  imageUrl: g.imageUrl,
  rules: g.rules,
  sortOrder: g.sortOrder ?? (idx + 1) * 10,
}));

export const DIRECT_STORE_GAME_ID = 'direct-store';

export const DIRECT_STORE_GAME: GameItem = {
  id: DIRECT_STORE_GAME_ID,
  category: 'Direct Store',
  name: 'হোম পেজ প্রোডাক্ট',
  shortCode: 'PR',
  inputLabel: 'ডেলিভারি নম্বর / Player ID (UID)',
  inputPlaceholder: 'আপনার ফোন নম্বর অথবা Game UID লিখুন',
  requiresUidCheck: false,
  gradientFrom: '#1472D6',
  gradientTo: '#0B2A4A',
  rules: 'সঠিক মোবাইল নম্বর বা Player ID দিন। অ্যাডমিন অর্ডার কনফার্ম করলে ওয়ালেট থেকে টাকা চার্জ হবে।',
  sortOrder: 9999,
  packages: [],
};

export function mergeGamesWithPackages(
  baseGames: GameItem[],
  firestorePackages: CatalogPackage[],
  firestoreGames: CatalogGame[] = [],
  packagesCustomMode = false
): GameItem[] {
  const sourceGames: GameItem[] =
    firestoreGames.length > 0
      ? firestoreGames
          .slice()
          .sort((a, b) => a.sortOrder - b.sortOrder)
          .map((g) => ({
            id: g.id,
            category: g.category,
            name: g.name,
            shortCode: g.shortCode,
            inputLabel: g.inputLabel,
            inputPlaceholder: g.inputPlaceholder,
            requiresUidCheck: g.requiresUidCheck,
            gradientFrom: g.gradientFrom,
            gradientTo: g.gradientTo,
            imageUrl: g.imageUrl?.trim() || getDefaultGameImage(g.id, g.category, g.name),
            rules: g.rules,
            sortOrder: g.sortOrder,
            packages: [],
          }))
      : baseGames;

  const pkgSource =
    firestorePackages.length > 0 || packagesCustomMode
      ? firestorePackages
      : DEFAULT_PACKAGES;

  const withFallbackImages = (pkg: CatalogPackage, game?: GameItem): PackageOption => {
    const hasCustomImage =
      Array.isArray(pkg.images) && pkg.images.some((url) => Boolean(url && url.trim()));
    if (hasCustomImage) return pkg as PackageOption;
    return {
      ...pkg,
      images: [getDefaultPackageImage(pkg, game)],
    } as PackageOption;
  };

  const knownIds = new Set(sourceGames.map((g) => g.id));
  const merged = sourceGames.map((game) => {
    const matched = pkgSource
      .filter((p) => p.gameId === game.id)
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map((p) => withFallbackImages(p, game));
    return {
      ...game,
      packages: matched,
    };
  });

  const directPackages = pkgSource
    .filter((p) => p.gameId === DIRECT_STORE_GAME_ID || !knownIds.has(p.gameId))
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((p) => withFallbackImages(p, DIRECT_STORE_GAME));

  if (directPackages.length > 0 && !knownIds.has(DIRECT_STORE_GAME_ID)) {
    merged.push({
      ...DIRECT_STORE_GAME,
      packages: directPackages,
    });
  }

  return merged;
}

export const BANNERS: HomeBanner[] = [
  {
    id: 'b1',
    title: 'ফ্রি ফায়ার UID টপ-আপ',
    subtitle: 'BD Server · Escrow Money-Back Guarantee',
    cta: 'Order Diamonds',
    from: '#1E88E5',
    to: '#0A3A73',
    targetGameId: 'ff-uid-topup',
    sortOrder: 10,
  },
  {
    id: 'b2',
    title: 'Weekly & Monthly Pass',
    subtitle: 'Best Rate in Bangladesh · No Password Needed',
    cta: 'Buy Membership',
    from: '#4F9DE8',
    to: '#0E5CB5',
    targetGameId: 'ff-weekly-membership',
    sortOrder: 20,
  },
  {
    id: 'b3',
    title: 'Level Up & Evo Access',
    subtitle: 'Safe Manual Delivery · 30 Min Guarantee',
    cta: 'View Packages',
    from: '#1472D6',
    to: '#0B2A4A',
    targetGameId: 'ff-level-up-pass',
    sortOrder: 30,
  },
];

export const PAYMENT_METHOD_META: Record<
  string,
  {
    accent: string;
    instruction: string;
  }
> = {
  bKash: {
    accent: '#E2136E',
    instruction: 'bKash App থেকে Send Money (Personal) করে সঠিক TrxID ও পরিমাণ জমা দিন।',
  },
  Nagad: {
    accent: '#F7941D',
    instruction: 'Nagad App থেকে Send Money (Personal) করে সঠিক TrxID ও পরিমাণ জমা দিন।',
  },
  Rocket: {
    accent: '#8C3494',
    instruction: 'Rocket App থেকে Send Money (Personal) করে সঠিক TrxID ও পরিমাণ জমা দিন।',
  },
  Upay: {
    accent: '#0066B3',
    instruction: 'Upay App থেকে Send Money করে সঠিক TrxID ও পরিমাণ জমা দিন।',
  },
  Cellfin: {
    accent: '#15803D',
    instruction: 'Cellfin / Islami Bank থেকে টাকা পাঠিয়ে TrxID ও পরিমাণ জমা দিন।',
  },
};

export function buildDefaultPaymentAccounts(settings: StoreSettings): PaymentAccount[] {
  return [
    {
      id: 'pay-bkash-1',
      method: 'bKash',
      label: 'bKash (Main)',
      number: settings.bkashNumber || DEFAULT_STORE_SETTINGS.bkashNumber,
      accountType: 'Send Money (Personal)',
      instruction: PAYMENT_METHOD_META.bKash.instruction,
      accentColor: '#E2136E',
      enabled: true,
      sortOrder: 10,
    },
    {
      id: 'pay-nagad-1',
      method: 'Nagad',
      label: 'Nagad (Main)',
      number: settings.nagadNumber || DEFAULT_STORE_SETTINGS.nagadNumber,
      accountType: 'Send Money (Personal)',
      instruction: PAYMENT_METHOD_META.Nagad.instruction,
      accentColor: '#F7941D',
      enabled: true,
      sortOrder: 20,
    },
    {
      id: 'pay-rocket-1',
      method: 'Rocket',
      label: 'Rocket (Main)',
      number: settings.rocketNumber || DEFAULT_STORE_SETTINGS.rocketNumber,
      accountType: 'Send Money (Personal)',
      instruction: PAYMENT_METHOD_META.Rocket.instruction,
      accentColor: '#8C3494',
      enabled: true,
      sortOrder: 30,
    },
  ];
}

export function getEffectivePaymentAccounts(
  accounts: PaymentAccount[],
  settings: StoreSettings
): PaymentAccount[] {
  if (accounts.length > 0) {
    return accounts.slice().sort((a, b) => a.sortOrder - b.sortOrder);
  }
  return buildDefaultPaymentAccounts(settings);
}

export function getPaymentAccountNumber(
  method: PaymentMethodName,
  settings: StoreSettings
): string {
  if (method === 'bKash') return settings.bkashNumber || DEFAULT_STORE_SETTINGS.bkashNumber;
  if (method === 'Nagad') return settings.nagadNumber || DEFAULT_STORE_SETTINGS.nagadNumber;
  return settings.rocketNumber || DEFAULT_STORE_SETTINGS.rocketNumber;
}

export const TUTORIAL_GUIDES: TutorialGuide[] = [
  {
    id: 'tut-topup',
    title: 'কিভাবে UID দিয়ে টপ-আপ করবেন',
    duration: '2:15 min',
    subtitle: 'গেম পাসওয়ার্ড ছাড়াই শুধু Player ID (UID) দিয়ে নিরাপদ ডায়মন্ড অর্ডার',
    gradientFrom: '#4F9DE8',
    gradientTo: '#0E5CB5',
    steps: [
      'হোম পেজ থেকে আপনার পছন্দের ক্যাটাগরি (যেমন: FF UID Topup) নির্বাচন করুন।',
      'সঠিক Free Fire Player ID (UID) লিখুন এবং "Check Player Name" বাটনে ট্যাপ করে নাম যাচাই করুন।',
      'আপনার পছন্দের ডায়মন্ড বা মেম্বারশিপ প্যাকেজ সিলেক্ট করুন।',
      '"PLACE ORDER (HOLD)" বাটনে ক্লিক করলে টাকা হোল্ড হবে। অ্যাডমিন ডেলিভারি কনফার্ম করলে চূড়ান্ত টাকা কাটবে।',
    ],
  },
  {
    id: 'tut-addmoney',
    title: 'কিভাবে Add Money ও Withdraw করবেন',
    duration: '1:45 min',
    subtitle: 'bKash, Nagad বা Rocket-এ ম্যানুয়াল ভেরিফাই ও মানি-ব্যাক উইথড্র',
    gradientFrom: '#1E88E5',
    gradientTo: '#0B4A93',
    steps: [
      'মেনু থেকে "Wallet" (+ বাটন) অপশনে যান এবং আপনার পছন্দের পেমেন্ট মাধ্যম ও নম্বর বাছাই করুন।',
      'প্রদর্শিত নম্বরে টাকা পাঠিয়ে ইউনিক Transaction ID (TrxID) ও টাকার পরিমাণ দিয়ে জমা দিন।',
      'অ্যাডমিন ট্রানজেকশন যাচাই করে অনুমোদন করলেই আপনার ওয়ালেটে ব্যালেন্স যুক্ত হবে।',
      'নির্ধারিত সময়ের মধ্যে ডেলিভারি না হলে অর্ডার ক্যানসেল করে টাকা ওয়ালেটে ফেরত নিতে ও উইথড্র করতে পারবেন।',
    ],
  },
];

export const SAMPLE_RECENT_ORDERS = [
  { id: 'sample-1', displayHandle: 'Rafi', packageSummary: '115 Diamond · ৳98', status: 'completed' as const },
  { id: 'sample-2', displayHandle: 'Sumon', packageSummary: 'Weekly Membership · ৳158', status: 'processing' as const },
  { id: 'sample-3', displayHandle: 'Nila', packageSummary: '240 Diamond · ৳198', status: 'completed' as const },
  { id: 'sample-4', displayHandle: 'Tanvir', packageSummary: '610 Diamond · ৳495', status: 'completed' as const },
  { id: 'sample-5', displayHandle: 'Siam', packageSummary: '50 Diamond · ৳46', status: 'completed' as const },
];

export const ADMIN_EMAIL = 'mdmahbubull1988@gmail.com';
export const ADMIN_EMAILS: readonly string[] = [
  'mdmahbubull1988@gmail.com',
  'ha7409757@gmail.com',
];

export function isAdminEmail(email?: string | null): boolean {
  if (!email) return false;
  const lower = email.trim().toLowerCase();
  return ADMIN_EMAILS.some((admin) => admin.toLowerCase() === lower);
}

export const INITIAL_SUB_ADMIN_EMAILS: readonly string[] = [
  'mdarmans1001@gmail.com',
];

export function isInitialSubAdminEmail(email?: string | null): boolean {
  if (!email) return false;
  const lower = email.trim().toLowerCase();
  return INITIAL_SUB_ADMIN_EMAILS.some((sub) => sub.toLowerCase() === lower);
}

export const DEFAULT_STORE_SETTINGS: StoreSettings = {
  id: 'storeConfig',
  activeStart: '10:00',
  activeEnd: '23:00',
  slaMinutes: 30,
  isManualOnline: true,
  noticeText:
    'স্বাগতম BlueTopUp-এ! ডেলিভারি না পেলে ৩০ মিনিটে অটো মানি-ব্যাক গ্যারান্টি। সঠিক UID ও TrxID দিয়ে অর্ডার করুন।',
  bkashNumber: '01700112233',
  nagadNumber: '01800445566',
  rocketNumber: '01900778899',
  whatsappNumber: '+8801700112233',
  telegramLink: 'https://t.me/bluetopup_bd',
  helplineNumber: '+8801700112233',
  androidAppUrl: '',
  androidAppTitle: 'BlueTopUp Android App',
  androidAppNote:
    'দ্রুত অর্ডার, ওয়ালেট ট্র্যাকিং ও লাইভ নোটিফিকেশন পেতে আমাদের অ্যান্ড্রয়েড অ্যাপ ব্যবহার করুন।',
  adEnabled: false,
  adTitle: '',
  adSubtitle: '',
  adImageUrl: '',
  adLinkUrl: '',
  adCtaText: 'Order Now',
  fbPixelId: '',
  googleTagId: '',
  minWithdrawAmount: 100,
  withdrawFee: 5,
  phoneLast3Fee: 2,
  autoDepositEnabled: true,
  autoApproveMax: 50000,
  autoDepositMethods: {
    bKash: true,
    Nagad: true,
    Rocket: true,
  },
};

export const DEFAULT_SPIN_CONFIG: SpinConfig = {
  id: 'main',
  enabled: true,
  title: 'BlueTopUp গিভঅ্যাওয়ে লাকি স্পিন',
  subtitle: 'মাত্র ৳5 দিয়ে স্পিন করুন — জিতলেই সাথে সাথে ওয়ালেটে টাকা যোগ হবে (৳50 জ্যাকপট)!',
  spinCost: 5,
  targetSpinsPerCycle: 50,
  prizes: [
    {
      id: 'jackpot_50',
      label: '৳50 ওয়ালেট জ্যাকপট',
      type: 'wallet',
      cashValue: 50,
      maxWinnersPerCycle: 1,
      color: '#D97706',
    },
    {
      id: 'try_again_1',
      label: 'আবার চেষ্টা করুন',
      type: 'empty',
      cashValue: 0,
      maxWinnersPerCycle: 17,
      color: '#334155',
    },
    {
      id: 'bonus_20',
      label: '৳20 ওয়ালেট বোনাস',
      type: 'wallet',
      cashValue: 20,
      maxWinnersPerCycle: 2,
      color: '#1472D6',
    },
    {
      id: 'bonus_5',
      label: '৳5 ফ্রি স্পিন ব্যাক',
      type: 'wallet',
      cashValue: 5,
      maxWinnersPerCycle: 7,
      color: '#0F8A4D',
    },
    {
      id: 'try_again_2',
      label: 'নেক্সট টাইম!',
      type: 'empty',
      cashValue: 0,
      maxWinnersPerCycle: 18,
      color: '#475569',
    },
    {
      id: 'bonus_10',
      label: '৳10 ওয়ালেট বোনাস',
      type: 'wallet',
      cashValue: 10,
      maxWinnersPerCycle: 5,
      color: '#0E5CB5',
    },
  ],
};

// Idea 2: Mystery Box — 70% Pool / 30% Profit (৳350 prize pool, ৳150 locked profit per 50 plays). Guaranteed ৳5–৳30 wallet cash!
export const DEFAULT_MYSTERY_BOX_CONFIG: SpinConfig = {
  id: 'mystery_box',
  enabled: true,
  title: 'লাকি মিস্ট্রি বক্স (নো-লস ক্যাশব্যাক)',
  subtitle: '৳10 দিয়ে ৩টি বক্সের যেকোনো ১টি খুলুন — প্রতিটি বক্সেই নিশ্চিত ৳5 থেকে ৳30 ওয়ালেট ক্যাশ!',
  spinCost: 10,
  targetSpinsPerCycle: 50,
  prizes: [
    {
      id: 'box_mega_30',
      label: 'মেগা বক্স: ৳30 ক্যাশ',
      type: 'wallet',
      cashValue: 30,
      maxWinnersPerCycle: 1,
      color: '#D97706',
    },
    {
      id: 'box_profit_15',
      label: '৳15 বোনাস বক্স',
      type: 'wallet',
      cashValue: 15,
      maxWinnersPerCycle: 3,
      color: '#1472D6',
    },
    {
      id: 'box_refund_10',
      label: '৳10 ফুল মানি-ব্যাক!',
      type: 'wallet',
      cashValue: 10,
      maxWinnersPerCycle: 9,
      color: '#0F8A4D',
    },
    {
      id: 'box_cashback_5',
      label: '৳5 সান্ত্বনা ক্যাশব্যাক',
      type: 'wallet',
      cashValue: 5,
      maxWinnersPerCycle: 37,
      color: '#0E5CB5',
    },
  ],
};

// Idea 3: Lucky Scratch Card — 70% Pool / 30% Profit (৳560 prize pool, ৳240 locked profit per 40 cards). Guaranteed ৳10–৳80 wallet cash!
export const DEFAULT_SCRATCH_CARD_CONFIG: SpinConfig = {
  id: 'scratch_card',
  enabled: true,
  title: 'লাকি স্ক্র্যাচ কার্ড (ঘষে জিতুন!)',
  subtitle: '৳20 দিয়ে কার্ড ঘষুন — প্রতি কার্ডে নিশ্চিত ৳10 থেকে ৳80 ওয়ালেট ক্যাশ জ্যাকপট!',
  spinCost: 20,
  targetSpinsPerCycle: 40,
  prizes: [
    {
      id: 'card_jackpot_100',
      label: '৳80 ক্যাশ জ্যাকপট',
      type: 'wallet',
      cashValue: 80,
      maxWinnersPerCycle: 1,
      color: '#D97706',
    },
    {
      id: 'card_double_40',
      label: '৳40 ডাবল বোনাস (2x)',
      type: 'wallet',
      cashValue: 40,
      maxWinnersPerCycle: 2,
      color: '#7C3AED',
    },
    {
      id: 'card_even_20',
      label: '৳20 ফুল এন্ট্রি ব্যাক!',
      type: 'wallet',
      cashValue: 20,
      maxWinnersPerCycle: 3,
      color: '#0F8A4D',
    },
    {
      id: 'card_cashback_10',
      label: '৳10 নিশ্চিত ক্যাশব্যাক',
      type: 'wallet',
      cashValue: 10,
      maxWinnersPerCycle: 34,
      color: '#1472D6',
    },
  ],
};

export const DEFAULT_SPIN_CONFIGS: Record<SpinConfigId, SpinConfig> = {
  main: DEFAULT_SPIN_CONFIG,
  mystery_box: DEFAULT_MYSTERY_BOX_CONFIG,
  scratch_card: DEFAULT_SCRATCH_CARD_CONFIG,
};

export const SPIN_MODE_META: Record<
  SpinConfigId,
  { name: string; shortTag: string; emptyHint: string }
> = {
  main: {
    name: 'লাকি স্পিন',
    shortTag: 'Spin Wheel',
    emptyHint: 'আবার চেষ্টা করুন',
  },
  mystery_box: {
    name: 'মিস্ট্রি বক্স',
    shortTag: '3 Boxes · No-Loss Cashback',
    emptyHint: 'সান্ত্বনা ক্যাশব্যাক',
  },
  scratch_card: {
    name: 'স্ক্র্যাচ কার্ড',
    shortTag: 'Scratch & Win',
    emptyHint: 'নিশ্চিত ক্যাশব্যাক',
  },
};

export function formatTime12h(hhmm: string): string {
  const [hStr, mStr] = hhmm.split(':');
  const h = Number(hStr);
  const m = Number(mStr);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return hhmm;
  const period = h >= 12 ? 'PM' : 'AM';
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${hour12}:${String(m).padStart(2, '0')} ${period}`;
}

export function isStoreCurrentlyActive(settings: {
  activeStart: string;
  activeEnd: string;
  isManualOnline: boolean;
}): boolean {
  if (!settings.isManualOnline) return false;
  const now = new Date();
  const currentMins = now.getHours() * 60 + now.getMinutes();
  const [sh, sm] = settings.activeStart.split(':').map(Number);
  const [eh, em] = settings.activeEnd.split(':').map(Number);
  const startMins = sh * 60 + sm;
  const endMins = eh * 60 + em;
  if (startMins <= endMins) {
    return currentMins >= startMins && currentMins <= endMins;
  }
  return currentMins >= startMins || currentMins <= endMins;
}

export function formatWhatsAppUrl(rawNumber: string): string {
  const digits = rawNumber.replace(/[^0-9]/g, '');
  if (!digits) return 'https://wa.me/8801700112233';
  const normalized = digits.startsWith('0') ? `88${digits}` : digits;
  return `https://wa.me/${normalized}`;
}
