import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  AlertCircle,
  ArrowLeft,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Headphones,
  Heart,
  Gem,
  Info,
  Loader2,
  Lock,
  Maximize2,
  Search,
  Share2,
  ShieldCheck,
  ShoppingBag,
  User,
  UserCircle2,
  Wallet,
  X,
  Zap,
} from 'lucide-react';
import { formatTime12h, isStoreCurrentlyActive } from '../data/catalog';
import type {
  GameItem,
  PackageOption,
  PlayerLookupResult,
  StoreSettings,
} from '../types';
import { GameTileArt } from './GameArtwork';
import { useBackHandler } from '../utils/mobileBackHandler';

const FAVORITES_STORAGE_KEY = 'bluetopup_fav_products_v1';

function readSavedFavorites(): string[] {
  try {
    const raw = window.localStorage.getItem(FAVORITES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((x): x is string => typeof x === 'string')
      : [];
  } catch {
    return [];
  }
}

function writeSavedFavorites(ids: string[]) {
  try {
    window.localStorage.setItem(
      FAVORITES_STORAGE_KEY,
      JSON.stringify(ids.slice(0, 100))
    );
  } catch {
    // ignore storage quota errors
  }
}

interface TopUpViewProps {
  game: GameItem;
  initialPackageId?: string | null;
  balance: number;
  storeSettings: StoreSettings;
  isSignedIn: boolean;
  isSubmitting: boolean;
  onBack: () => void;
  onGoToAddMoney: () => void;
  onOpenAdminChat?: () => void;
  onRequireSignIn: () => void;
  onLookupPlayerUid: (uid: string, region: string) => Promise<PlayerLookupResult>;
  onSubmitOrder: (payload: {
    game: GameItem;
    pkg: PackageOption;
    playerUid: string;
    verifiedIgn: string;
  }) => Promise<boolean>;
}

const PackageThumbnail: React.FC<{
  src?: string;
  alt: string;
  outOfStock: boolean;
  size?: 'grid' | 'sheet';
}> = ({ src, alt, outOfStock, size = 'grid' }) => {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  const boxClass = size === 'sheet' ? 'w-12 h-12 rounded-xl' : 'w-11 h-11 rounded-xl';
  const iconClass = size === 'sheet' ? 'w-5 h-5' : 'w-4.5 h-4.5';

  if (src && !failed) {
    return (
      <img
        src={src}
        alt={alt}
        loading="lazy"
        decoding="async"
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className={`${boxClass} object-cover border border-[#E0ECFA] bg-[#F5FAFF] shrink-0`}
      />
    );
  }

  return (
    <div
      className={`${boxClass} flex items-center justify-center shrink-0 ${
        outOfStock
          ? 'bg-slate-100 text-[#94A3B8]'
          : 'bg-[#EEF6FE] text-[#1472D6]'
      }`}
    >
      <Gem className={iconClass} />
    </div>
  );
};

export const TopUpView: React.FC<TopUpViewProps> = ({
  game,
  initialPackageId,
  balance,
  storeSettings,
  isSignedIn,
  isSubmitting,
  onBack,
  onGoToAddMoney,
  onOpenAdminChat,
  onRequireSignIn,
  onLookupPlayerUid,
  onSubmitOrder,
}) => {
  const prefersReducedMotion = useReducedMotion();

  const [selectedPkg, setSelectedPkg] = useState<PackageOption | null>(() => {
    if (initialPackageId) {
      return game.packages.find((p) => p.id === initialPackageId) || null;
    }
    return null;
  });
  const [orderSheetOpen, setOrderSheetOpen] = useState(false);
  const [sheetStep, setSheetStep] = useState<'form' | 'review'>('form');
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [pkgSearch, setPkgSearch] = useState('');

  const [favorites, setFavorites] = useState<string[]>(() =>
    typeof window !== 'undefined' ? readSavedFavorites() : []
  );
  const [shareCopied, setShareCopied] = useState(false);
  const [heartAnimKey, setHeartAnimKey] = useState(0);

  const [playerUid, setPlayerUid] = useState('');
  const [playerName, setPlayerName] = useState('');
  const [playerRegion, setPlayerRegion] = useState('bd');
  const [checkingUid, setCheckingUid] = useState(false);
  const [verifiedIgn, setVerifiedIgn] = useState<string | null>(null);
  const [lookupMeta, setLookupMeta] = useState<{
    source?: PlayerLookupResult['source'];
    level?: number;
    region?: string;
  } | null>(null);
  const [uidFormatVerified, setUidFormatVerified] = useState(false);
  const [uidError, setUidError] = useState<string | null>(null);
  const [nameError, setNameError] = useState<string | null>(null);
  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const [selectedVariant, setSelectedVariant] = useState('');
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  const isDirectProductEntry = Boolean(
    initialPackageId && game.packages.some((p) => p.id === initialPackageId)
  );

  const closeOrderSheet = React.useCallback(() => {
    if (isSubmitting) return;
    setOrderSheetOpen(false);
    setSheetStep('form');
  }, [isSubmitting]);

  useBackHandler(lightboxOpen, () => setLightboxOpen(false), 55);
  useBackHandler(orderSheetOpen, closeOrderSheet, 45);
  useBackHandler(
    Boolean(selectedPkg && !isDirectProductEntry && !orderSheetOpen && !lightboxOpen),
    () => setSelectedPkg(null),
    40
  );

  useEffect(() => {
    setVerifiedIgn(null);
    setLookupMeta(null);
    setUidFormatVerified(false);
    setUidError(null);
    setNameError(null);
    setOrderSheetOpen(false);
    setLightboxOpen(false);
    setSheetStep('form');
    setActiveImageIdx(0);
    setHeroImgFailed(false);
    setPkgSearch('');

    if (initialPackageId) {
      const matched = game.packages.find((p) => p.id === initialPackageId);
      setSelectedPkg(matched || null);
      return;
    }
    setSelectedPkg(null);
  }, [game, initialPackageId]);

  const variantOptions = useMemo(() => {
    if (!selectedPkg?.variants) return [];
    return selectedPkg.variants
      .split(',')
      .map((v) => v.trim())
      .filter(Boolean);
  }, [selectedPkg?.variants]);

  useEffect(() => {
    setActiveImageIdx(0);
    setHeroImgFailed(false);
    setLightboxOpen(false);
    setSelectedVariant(variantOptions[0] || '');
  }, [selectedPkg?.id, variantOptions]);

  const toggleFavorite = (pkgId: string) => {
    setHeartAnimKey((k) => k + 1);
    setFavorites((prev) => {
      const key = `${game.id}:${pkgId}`;
      const exists = prev.includes(key);
      const next = exists ? prev.filter((id) => id !== key) : [key, ...prev];
      writeSavedFavorites(next);
      return next;
    });
  };

  const isPkgFavorite = (pkgId: string) =>
    favorites.includes(`${game.id}:${pkgId}`);

  const handleShareProduct = async () => {
    if (!selectedPkg) return;
    const shareUrl = `${window.location.origin}/?game=${encodeURIComponent(
      game.id
    )}&pkg=${encodeURIComponent(selectedPkg.id)}`;
    const shareText = `${selectedPkg.name} — ৳${selectedPkg.price} (BlueTopUp)`;
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: selectedPkg.name,
          text: shareText,
          url: shareUrl,
        });
        return;
      } catch {
        // User cancelled or share unsupported — fallback to clipboard
      }
    }
    try {
      await navigator.clipboard.writeText(`${shareText}\n${shareUrl}`);
      setShareCopied(true);
      window.setTimeout(() => setShareCopied(false), 1800);
    } catch {
      // ignore clipboard denial
    }
  };

  const runUidLookup = React.useCallback(
    async (
      targetUid: string,
      targetRegion: string
    ): Promise<PlayerLookupResult | null> => {
      const cleaned = targetUid.trim();
      if (!/^[0-9]{5,15}$/.test(cleaned)) return null;
      setUidError(null);
      setCheckingUid(true);
      try {
        const res = await onLookupPlayerUid(cleaned, targetRegion);
        if (res.found && res.nickname) {
          setVerifiedIgn(res.nickname);
          setPlayerName((prev) =>
            prev.trim().length > 0 ? prev : res.nickname || ''
          );
          setNameError(null);
          setLookupMeta({
            source: res.source,
            level: res.level,
            region: res.region,
          });
          setUidFormatVerified(false);
          setUidError(null);
        } else if (res.apiConfigured) {
          setVerifiedIgn(null);
          setLookupMeta(null);
          setUidFormatVerified(false);
          setUidError(
            res.error ||
              'এই UID-তে কোনো প্লেয়ার অ্যাকাউন্ট পাওয়া যায়নি। সঠিক UID চেক করে আবার দিন।'
          );
        } else {
          setVerifiedIgn(null);
          setLookupMeta({ region: targetRegion.toUpperCase() });
          setUidFormatVerified(true);
          setUidError(null);
        }
        return res;
      } finally {
        setCheckingUid(false);
      }
    },
    [onLookupPlayerUid]
  );

  useEffect(() => {
    if (!orderSheetOpen || !game.requiresUidCheck) return;
    const cleaned = playerUid.trim();
    if (!/^[0-9]{5,15}$/.test(cleaned)) return;

    const timer = window.setTimeout(() => {
      void runUidLookup(cleaned, playerRegion);
    }, 500);

    return () => window.clearTimeout(timer);
  }, [orderSheetOpen, playerUid, playerRegion, game.requiresUidCheck, runUidLookup]);

  const handleUidChange = (val: string) => {
    setPlayerUid(val);
    setVerifiedIgn(null);
    setLookupMeta(null);
    setUidFormatVerified(false);
    setUidError(null);
  };

  const handleCheckUid = () => {
    const cleaned = playerUid.trim();
    if (!/^[0-9]{5,15}$/.test(cleaned)) {
      setUidError('কমপক্ষে ৫–১৫ ডিজিটের সঠিক Player ID (UID) লিখুন।');
      return;
    }
    void runUidLookup(cleaned, playerRegion);
  };

  const handleOpenOrderForm = () => {
    if (!selectedPkg || selectedPkg.inStock === false) return;
    setSheetStep('form');
    setUidError(null);
    setNameError(null);
    setOrderSheetOpen(true);
  };

  const handleHeaderBack = () => {
    if (selectedPkg && !isDirectProductEntry) {
      setSelectedPkg(null);
      return;
    }
    onBack();
  };

  const cleanedUid = playerUid.trim();
  const cleanedPlayerName = (
    playerName.trim() ||
    verifiedIgn?.trim() ||
    ''
  ).slice(0, 60);
  const isUidValid = game.requiresUidCheck
    ? Boolean(
        (verifiedIgn || uidFormatVerified) && /^[0-9]{5,15}$/.test(cleanedUid)
      )
    : cleanedUid.length >= 5;
  const isNameValid = cleanedPlayerName.length >= 2;
  const isIdentityReady = isUidValid && isNameValid;

  const displayPackageName = selectedPkg
    ? selectedVariant
      ? `${selectedPkg.name} (${selectedVariant})`.slice(0, 80)
      : selectedPkg.name
    : '';

  const selectedOutOfStock = !selectedPkg || selectedPkg.inStock === false;
  const selectedPrice = selectedPkg?.price ?? 0;
  const insufficientBalance =
    isSignedIn && Boolean(selectedPkg) && !selectedOutOfStock && balance < selectedPrice;
  const storeActive = isStoreCurrentlyActive(storeSettings);

  const selectedImages = selectedPkg?.images?.filter(Boolean) || [];
  const activePreviewImage =
    selectedImages[activeImageIdx] || selectedImages[0] || '';
  const selectedHasDiscount = Boolean(
    selectedPkg &&
      typeof selectedPkg.originalPrice === 'number' &&
      selectedPkg.originalPrice > selectedPkg.price
  );
  const selectedSavings =
    selectedPkg && selectedHasDiscount
      ? Math.max(0, Math.round(selectedPkg.originalPrice! - selectedPkg.price))
      : 0;
  const selectedDiscountPct =
    selectedPkg && selectedHasDiscount
      ? Math.round(
          ((selectedPkg.originalPrice! - selectedPkg.price) /
            selectedPkg.originalPrice!) *
            100
        )
      : 0;

  const filteredPackages = useMemo(() => {
    const q = pkgSearch.trim().toLowerCase();
    if (!q) return game.packages;
    return game.packages.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        (p.englishName && p.englishName.toLowerCase().includes(q)) ||
        String(p.price).includes(q)
    );
  }, [game.packages, pkgSearch]);

  const siblingPackages = useMemo(() => {
    if (!selectedPkg) return [];
    return game.packages.filter((p) => p.id !== selectedPkg.id).slice(0, 8);
  }, [game.packages, selectedPkg]);

  const handleProceedToReview = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!selectedPkg || selectedPkg.inStock === false) return;

    if (!isSignedIn) {
      onRequireSignIn();
      return;
    }

    if (game.requiresUidCheck) {
      if (!/^[0-9]{5,15}$/.test(cleanedUid)) {
        setUidError('প্রথমে আপনার সঠিক ৫–১৫ ডিজিটের Player ID (UID) লিখুন।');
        return;
      }
      if (!verifiedIgn && !uidFormatVerified) {
        const res = await runUidLookup(cleanedUid, playerRegion);
        if (!res || (res.apiConfigured && !res.found)) return;
      }
    } else if (cleanedUid.length < 5) {
      setUidError(`অনুগ্রহ করে সঠিক ${game.inputLabel} দিন।`);
      return;
    }

    if (!isNameValid) {
      setNameError(
        game.requiresUidCheck
          ? 'কনফার্ম করার জন্য আপনার গেমের প্লেয়ারের নাম (IGN) লিখুন।'
          : 'অনুগ্রহ করে আপনার নাম / অ্যাকাউন্টের নাম লিখুন।'
      );
      return;
    }

    setNameError(null);
    setSheetStep('review');
  };

  const handleFinalSubmit = async () => {
    if (!selectedPkg || selectedPkg.inStock === false || !isIdentityReady) return;
    const ok = await onSubmitOrder({
      game,
      pkg: {
        ...selectedPkg,
        name: displayPackageName,
      },
      playerUid: cleanedUid,
      verifiedIgn: cleanedPlayerName,
    });
    if (ok) {
      setOrderSheetOpen(false);
      setSheetStep('form');
    }
  };

  const availableCount = game.packages.filter((p) => p.inStock !== false).length;

  return (
    <div className={`${selectedPkg ? 'pb-32 md:pb-28' : 'pb-12 md:pb-10'} space-y-5`}>
      {/* Clean Header Bar */}
      <motion.div
        initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: -6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
        className="flex items-center gap-3"
      >
        <motion.button
          type="button"
          whileTap={{ scale: 0.94 }}
          onClick={handleHeaderBack}
          aria-label="Go back"
          className="w-11 h-11 rounded-xl bg-white border border-[#DCEAF8] text-[#1472D6] flex items-center justify-center hover:bg-[#EEF6FE] transition-colors cursor-pointer shrink-0"
        >
          <ArrowLeft className="w-5 h-5" />
        </motion.button>

        <div className="w-10 h-10 rounded-xl overflow-hidden shrink-0 border border-[#DCEAF8] bg-white">
          <GameTileArt
            shortCode={game.shortCode}
            from={game.gradientFrom}
            to={game.gradientTo}
            imageUrl={game.imageUrl}
            size="sm"
          />
        </div>

        <div className="min-w-0 flex-1">
          <h1 className="text-base sm:text-xl font-extrabold text-[#0B2A4A] truncate">
            {selectedPkg ? selectedPkg.name : game.name}
          </h1>
          <p className="text-xs text-[#526A84] truncate">
            {selectedPkg ? `${game.name} · ` : ''}
            <span
              className={
                storeActive
                  ? 'text-[#0F8A4D] font-semibold'
                  : 'text-amber-700 font-semibold'
              }
            >
              {storeActive ? 'অ্যাডমিন অনলাইন' : 'শিডিউলে চালু'}
            </span>
            <span aria-hidden="true"> · </span>
            <span>
              {formatTime12h(storeSettings.activeStart)}–
              {formatTime12h(storeSettings.activeEnd)}
            </span>
          </p>
        </div>

        {selectedPkg && (
          <div className="flex items-center gap-1.5 shrink-0">
            <motion.button
              type="button"
              whileTap={{ scale: 0.9 }}
              onClick={() => toggleFavorite(selectedPkg.id)}
              aria-label="Save to favorites"
              className={`w-10 h-10 rounded-xl border flex items-center justify-center transition-colors cursor-pointer ${
                isPkgFavorite(selectedPkg.id)
                  ? 'bg-rose-50 border-rose-200 text-rose-500'
                  : 'bg-white border-[#DCEAF8] text-[#526A84] hover:text-rose-500'
              }`}
            >
              <Heart
                key={heartAnimKey}
                className={`w-4.5 h-4.5 ${
                  isPkgFavorite(selectedPkg.id)
                    ? 'fill-rose-500 btu-heart-pop'
                    : ''
                }`}
              />
            </motion.button>
            <motion.button
              type="button"
              whileTap={{ scale: 0.9 }}
              onClick={() => void handleShareProduct()}
              aria-label="Share product"
              className="w-10 h-10 rounded-xl bg-white border border-[#DCEAF8] text-[#526A84] hover:text-[#1472D6] hover:bg-[#EEF6FE] flex items-center justify-center transition-colors cursor-pointer"
            >
              {shareCopied ? (
                <Check className="w-4.5 h-4.5 text-[#0F8A4D]" />
              ) : (
                <Share2 className="w-4.5 h-4.5" />
              )}
            </motion.button>
          </div>
        )}
      </motion.div>

      {/* VIEW 1: Clean Organized Package Grid */}
      {!selectedPkg ? (
        <motion.section
          key="catalog-grid"
          initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
          className="space-y-5"
        >
          <div className="space-y-3.5">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2.5 px-0.5">
              <div>
                <h2 className="text-sm sm:text-base font-extrabold text-[#0B2A4A]">
                  প্যাকেজ বেছে নিন
                </h2>
                <p className="text-xs text-[#526A84] mt-0.5">
                  বিস্তারিত দেখতে যেকোনো প্যাকেজে ক্লিক করুন · {availableCount} টি চালু
                </p>
              </div>

              {game.packages.length > 6 && (
                <div className="relative w-full sm:w-60">
                  <Search className="w-4 h-4 text-[#7E93A9] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="search"
                    value={pkgSearch}
                    onChange={(e) => setPkgSearch(e.target.value)}
                    placeholder="প্যাকেজ বা দাম খুঁজুন..."
                    className="w-full min-h-[40px] pl-9 pr-3 rounded-xl bg-white border border-[#DCEAF8] text-xs font-medium text-[#0B2A4A] placeholder:text-[#8AA0B5] focus:outline-none focus:border-[#1472D6]"
                  />
                </div>
              )}
            </div>

            {filteredPackages.length === 0 ? (
              <div className="bg-white border border-[#DCEAF8] rounded-2xl p-10 text-center text-sm text-[#526A84]">
                কোনো প্যাকেজ পাওয়া যায়নি।
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5 sm:gap-3.5">
                {filteredPackages.map((pkg, idx) => {
                  const outOfStock = pkg.inStock === false;
                  const fav = isPkgFavorite(pkg.id);
                  const hasDiscount =
                    typeof pkg.originalPrice === 'number' &&
                    pkg.originalPrice > pkg.price;

                  return (
                    <motion.button
                      key={pkg.id}
                      type="button"
                      disabled={outOfStock}
                      initial={
                        prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: 12 }
                      }
                      animate={{ opacity: 1, y: 0 }}
                      transition={{
                        duration: 0.28,
                        delay: Math.min(idx * 0.025, 0.22),
                        ease: [0.22, 1, 0.36, 1],
                      }}
                      whileTap={outOfStock ? undefined : { scale: 0.97 }}
                      onClick={() => setSelectedPkg(pkg)}
                      className={`group text-left rounded-2xl p-3.5 sm:p-4 border flex flex-col justify-between min-h-[132px] ${
                        outOfStock
                          ? 'border-[#E5ECF4] bg-[#F8FAFC] opacity-60 cursor-not-allowed'
                          : 'btu-card-lift border-[#DCEAF8] bg-white hover:border-[#7CB8F2] cursor-pointer'
                      }`}
                    >
                      <div className="space-y-2.5">
                        <div className="flex items-start justify-between gap-2">
                          <PackageThumbnail
                            src={pkg.images?.[0]}
                            alt={pkg.name}
                            outOfStock={outOfStock}
                            size="grid"
                          />
                          <div className="flex flex-col items-end gap-1">
                            {fav && (
                              <Heart className="w-3.5 h-3.5 text-rose-500 fill-rose-500" />
                            )}
                            {!outOfStock && (pkg.offerBadge || pkg.isFlashSale) && (
                              <span className="text-[10px] font-bold text-[#0F8A4D] text-right leading-tight line-clamp-2 max-w-[78px]">
                                {pkg.offerBadge || 'স্পেশাল'}
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="min-w-0">
                          <span className="block text-[13px] sm:text-sm font-bold text-[#0B2A4A] leading-snug line-clamp-2">
                            {pkg.name}
                          </span>
                          {outOfStock ? (
                            <span className="block text-[11px] font-semibold text-red-600 mt-0.5">
                              স্টক শেষ
                            </span>
                          ) : typeof pkg.stockCount === 'number' &&
                            pkg.stockCount <= 5 ? (
                            <span className="block text-[11px] font-semibold text-amber-700 mt-0.5 tabular-nums">
                              মাত্র {pkg.stockCount} টি বাকি
                            </span>
                          ) : null}
                        </div>
                      </div>

                      <div className="mt-3 pt-2.5 border-t border-[#EDF3FA] flex items-center justify-between gap-1">
                        <div className="flex items-baseline gap-1.5 min-w-0">
                          <span
                            className={`font-mono-num text-sm sm:text-base font-extrabold tabular-nums ${
                              outOfStock
                                ? 'text-[#7E93A9] line-through'
                                : 'text-[#1472D6]'
                            }`}
                          >
                            ৳{pkg.price}
                          </span>
                          {hasDiscount && !outOfStock && (
                            <span className="font-mono-num text-[11px] text-[#8CA0B5] line-through tabular-nums">
                              ৳{pkg.originalPrice}
                            </span>
                          )}
                        </div>
                        {!outOfStock && (
                          <span className="inline-flex items-center text-[11px] font-bold text-[#1472D6] group-hover:translate-x-0.5 transition-transform shrink-0">
                            দেখুন
                            <ChevronRight className="w-3.5 h-3.5" />
                          </span>
                        )}
                      </div>
                    </motion.button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Calm Protection Strip */}
          <div className="bg-[#F4F9FF] border border-[#DCEAF8] rounded-2xl p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-xl bg-white border border-[#DCEAF8] text-[#0F8A4D] flex items-center justify-center shrink-0">
                <ShieldCheck className="w-4.5 h-4.5" />
              </div>
              <div className="min-w-0">
                <h3 className="text-xs sm:text-sm font-bold text-[#0B2A4A]">
                  {storeSettings.slaMinutes} মিনিট মানি-ব্যাক গ্যারান্টি
                </h3>
                <p className="text-xs text-[#526A84] leading-relaxed mt-0.5">
                  অর্ডার দিলে টাকা নিরাপদে হোল্ড থাকে। অ্যাডমিন কনফার্ম করলে চার্জ হয়, নাহলে সময় শেষে অটো ফেরত আসে।
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3 sm:border-l sm:border-[#DCEAF8] sm:pl-4">
              <div className="w-9 h-9 rounded-xl bg-white border border-[#DCEAF8] text-[#1472D6] flex items-center justify-center shrink-0">
                <Info className="w-4.5 h-4.5" />
              </div>
              <div className="min-w-0">
                <h3 className="text-xs sm:text-sm font-bold text-[#0B2A4A]">
                  অর্ডারের জরুরি নিয়ম
                </h3>
                <p className="text-xs text-[#526A84] leading-relaxed mt-0.5">
                  {game.rules}
                </p>
              </div>
            </div>
          </div>
        </motion.section>
      ) : (
        /* VIEW 2: Polished Product Detail Page (NO inline order form — only "অর্ডার করুন" button!) */
        <motion.section
          key={`product-detail-${selectedPkg.id}`}
          initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
          className="space-y-5"
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Left: Premium Interactive Image Gallery with Arrows + Zoom Lightbox */}
            <div className="lg:col-span-6 bg-white border border-[#DCEAF8] rounded-3xl p-3.5 sm:p-4 shadow-xs space-y-3">
              <div className="relative group w-full aspect-[4/3] sm:aspect-[16/11] rounded-2xl overflow-hidden bg-gradient-to-br from-[#F4F9FF] via-white to-[#EAF4FE] border border-[#E5EFFA] flex items-center justify-center">
                <AnimatePresence mode="wait">
                  <motion.div
                    key={`${selectedPkg.id}-img-${activeImageIdx}`}
                    initial={
                      prefersReducedMotion
                        ? { opacity: 1 }
                        : { opacity: 0, scale: 1.03 }
                    }
                    animate={{ opacity: 1, scale: 1 }}
                    exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0 }}
                    transition={{ duration: 0.22 }}
                    className="w-full h-full flex items-center justify-center"
                  >
                    {activePreviewImage && !heroImgFailed ? (
                      <img
                        src={activePreviewImage}
                        alt={selectedPkg.name}
                        loading="eager"
                        decoding="async"
                        fetchPriority="high"
                        referrerPolicy="no-referrer"
                        onError={() => setHeroImgFailed(true)}
                        onClick={() => setLightboxOpen(true)}
                        className="w-full h-full object-contain cursor-zoom-in"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center p-6">
                        <div className="btu-float w-32 h-32 sm:w-40 sm:h-40 rounded-3xl overflow-hidden shadow-lg ring-4 ring-white">
                          <GameTileArt
                            shortCode={game.shortCode}
                            from={game.gradientFrom}
                            to={game.gradientTo}
                            imageUrl={game.imageUrl}
                          />
                        </div>
                      </div>
                    )}
                  </motion.div>
                </AnimatePresence>

                {selectedImages.length > 1 && (
                  <>
                    <button
                      type="button"
                      aria-label="Previous image"
                      onClick={() => {
                        setHeroImgFailed(false);
                        setActiveImageIdx(
                          (prev) =>
                            (prev - 1 + selectedImages.length) %
                            selectedImages.length
                        );
                      }}
                      className="absolute left-2.5 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white/90 hover:bg-white border border-[#DCEAF8] text-[#0B2A4A] shadow-sm flex items-center justify-center cursor-pointer transition-transform active:scale-95"
                    >
                      <ChevronLeft className="w-4.5 h-4.5" />
                    </button>
                    <button
                      type="button"
                      aria-label="Next image"
                      onClick={() => {
                        setHeroImgFailed(false);
                        setActiveImageIdx(
                          (prev) => (prev + 1) % selectedImages.length
                        );
                      }}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white/90 hover:bg-white border border-[#DCEAF8] text-[#0B2A4A] shadow-sm flex items-center justify-center cursor-pointer transition-transform active:scale-95"
                    >
                      <ChevronRight className="w-4.5 h-4.5" />
                    </button>
                    <span className="absolute bottom-2.5 left-3 text-[11px] font-bold font-mono-num text-[#0B2A4A] bg-white/88 backdrop-blur-xs border border-[#DCEAF8] px-2 py-0.5 rounded-lg tabular-nums">
                      {activeImageIdx + 1} / {selectedImages.length}
                    </span>
                  </>
                )}

                {activePreviewImage && !heroImgFailed && (
                  <button
                    type="button"
                    aria-label="Zoom image"
                    onClick={() => setLightboxOpen(true)}
                    className="absolute bottom-2.5 right-3 w-8 h-8 rounded-lg bg-white/88 backdrop-blur-xs border border-[#DCEAF8] text-[#526A84] hover:text-[#1472D6] flex items-center justify-center cursor-pointer transition-colors"
                  >
                    <Maximize2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {selectedImages.length > 1 && (
                <div className="flex items-center gap-2 overflow-x-auto pb-0.5">
                  {selectedImages.map((imgSrc, idx) => (
                    <button
                      key={`${selectedPkg.id}-gallery-${idx}`}
                      type="button"
                      onClick={() => {
                        setActiveImageIdx(idx);
                        setHeroImgFailed(false);
                      }}
                      className={`w-16 h-16 rounded-xl overflow-hidden border-2 shrink-0 cursor-pointer bg-[#F5FAFF] transition-all ${
                        idx === activeImageIdx
                          ? 'border-[#1472D6] ring-2 ring-[#1472D6]/20 scale-[1.02]'
                          : 'border-[#DCEAF8] opacity-70 hover:opacity-100'
                      }`}
                    >
                      <img
                        src={imgSrc}
                        alt={`${selectedPkg.name} preview ${idx + 1}`}
                        loading="lazy"
                        decoding="async"
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Right: Crisp Product Details, Variants, Trust Strip & Shimmering "অর্ডার করুন" */}
            <div className="lg:col-span-6 space-y-4">
              <div className="bg-white border border-[#DCEAF8] rounded-3xl p-5 sm:p-6 shadow-xs space-y-5">
                <div className="space-y-1.5">
                  <p className="text-xs font-semibold text-[#607790]">
                    {game.name}
                    {game.category ? ` · ${game.category}` : ''}
                    {!selectedOutOfStock && (selectedPkg.offerBadge || selectedPkg.isFlashSale)
                      ? ` · ${selectedPkg.offerBadge || 'স্পেশাল অফার'}`
                      : ''}
                  </p>
                  <h2 className="text-xl sm:text-2xl font-extrabold text-[#0B2A4A] leading-snug tracking-tight">
                    {selectedPkg.name}
                  </h2>
                  {(selectedPkg.englishName || selectedPkg.sku) && (
                    <p className="text-xs text-[#607790] flex flex-wrap items-center gap-2">
                      {selectedPkg.englishName && (
                        <span>{selectedPkg.englishName}</span>
                      )}
                      {selectedPkg.sku && (
                        <span className="font-mono-num">SKU: {selectedPkg.sku}</span>
                      )}
                    </p>
                  )}
                </div>

                {/* Price + Savings Block */}
                <div className="flex flex-wrap items-baseline justify-between gap-2 pb-4 border-b border-[#EDF3FA]">
                  <div className="flex items-baseline gap-2.5">
                    <span className="font-mono-num text-3xl sm:text-4xl font-extrabold text-[#1472D6] tabular-nums tracking-tight">
                      ৳{selectedPkg.price}
                    </span>
                    {selectedHasDiscount && (
                      <span className="font-mono-num text-sm text-[#8CA0B5] line-through tabular-nums">
                        ৳{selectedPkg.originalPrice}
                      </span>
                    )}
                  </div>
                  {selectedHasDiscount && selectedSavings > 0 && (
                    <span className="text-xs font-bold text-[#0F8A4D] tabular-nums">
                      সাশ্রয় ৳{selectedSavings} (-{selectedDiscountPct}%)
                    </span>
                  )}
                </div>

                {/* Clean 3-Point Trust & Speed Strip (unboxed, hairline-separated) */}
                <div className="grid grid-cols-3 divide-x divide-[#EDF3FA] text-center">
                  <div className="px-2 space-y-1">
                    <Zap className="w-4 h-4 text-[#1472D6] mx-auto" />
                    <p className="text-[11px] font-bold text-[#0B2A4A]">
                      দ্রুত ডেলিভারি
                    </p>
                    <p className="text-[10px] text-[#607790] tabular-nums">
                      সর্বোচ্চ {storeSettings.slaMinutes} মি.
                    </p>
                  </div>
                  <div className="px-2 space-y-1">
                    <ShieldCheck className="w-4 h-4 text-[#0F8A4D] mx-auto" />
                    <p className="text-[11px] font-bold text-[#0B2A4A]">
                      নিরাপদ হোল্ড
                    </p>
                    <p className="text-[10px] text-[#607790]">অটো রিফান্ড</p>
                  </div>
                  <div className="px-2 space-y-1">
                    <Headphones className="w-4 h-4 text-[#1472D6] mx-auto" />
                    <p className="text-[11px] font-bold text-[#0B2A4A]">
                      ২৪/৭ সাপোর্ট
                    </p>
                    <p className="text-[10px] text-[#607790]">লাইভ ও AI</p>
                  </div>
                </div>

                {/* Meta Row */}
                {(selectedPkg.specLabel ||
                  typeof selectedPkg.stockCount === 'number' ||
                  selectedOutOfStock) && (
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#526A84] pt-3 border-t border-[#EDF3FA]">
                    {selectedPkg.specLabel && (
                      <span>
                        <strong className="text-[#0B2A4A]">ধরণ:</strong>{' '}
                        {selectedPkg.specLabel}
                      </span>
                    )}
                    {selectedOutOfStock ? (
                      <span className="font-bold text-red-600">স্টক শেষ</span>
                    ) : typeof selectedPkg.stockCount === 'number' ? (
                      <span className="font-mono-num tabular-nums">
                        <strong className="text-[#0B2A4A]">স্টক:</strong>{' '}
                        {selectedPkg.stockCount} টি
                      </span>
                    ) : (
                      <span className="font-semibold text-[#0F8A4D]">
                        স্টকে আছে
                      </span>
                    )}
                  </div>
                )}

                {/* Variant Selector */}
                {variantOptions.length > 0 && (
                  <div className="space-y-2 pt-3 border-t border-[#EDF3FA]">
                    <p className="text-xs font-bold text-[#0B2A4A]">
                      সাইজ / ভ্যারিয়েন্ট বেছে নিন
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {variantOptions.map((variant) => {
                        const active = selectedVariant === variant;
                        return (
                          <button
                            key={variant}
                            type="button"
                            onClick={() => setSelectedVariant(variant)}
                            className={`min-h-[42px] px-4 py-2 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                              active
                                ? 'border-[#1472D6] bg-[#EEF6FE] text-[#1472D6]'
                                : 'border-[#DCEAF8] bg-white text-[#526A84] hover:border-[#8CC0F2]'
                            }`}
                          >
                            {variant}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Description */}
                {selectedPkg.description && (
                  <div className="pt-3 border-t border-[#EDF3FA] space-y-1.5">
                    <h3 className="text-xs font-bold text-[#0B2A4A]">
                      বিস্তারিত বিবরণ
                    </h3>
                    <p className="text-xs sm:text-sm text-[#435C77] leading-relaxed whitespace-pre-line">
                      {selectedPkg.description}
                    </p>
                  </div>
                )}

                {/* Desktop Shimmering "অর্ডার করুন" Button */}
                <div className="hidden md:block pt-3 border-t border-[#EDF3FA]">
                  <motion.button
                    type="button"
                    whileTap={selectedOutOfStock ? undefined : { scale: 0.98 }}
                    disabled={selectedOutOfStock}
                    onClick={handleOpenOrderForm}
                    className={`${
                      selectedOutOfStock ? '' : 'btu-shimmer-cta'
                    } w-full min-h-[54px] rounded-2xl bg-gradient-to-r from-[#0F65C4] to-[#1E88E5] hover:from-[#0B53A6] hover:to-[#1472D6] disabled:from-[#B8CCE0] disabled:to-[#B8CCE0] disabled:cursor-not-allowed text-white font-extrabold text-base flex items-center justify-center gap-2 shadow-[0_8px_22px_rgba(20,114,214,0.28)] cursor-pointer transition-colors`}
                  >
                    <ShoppingBag className="w-5 h-5" />
                    {selectedOutOfStock
                      ? 'স্টক শেষ'
                      : `অর্ডার করুন · ৳${selectedPkg.price}`}
                  </motion.button>
                </div>
              </div>

              {/* Clean Game Rules Notice */}
              <div className="bg-[#F4F9FF] border border-[#DCEAF8] rounded-2xl p-4 flex items-start gap-2.5">
                <Info className="w-4 h-4 text-[#1472D6] shrink-0 mt-0.5" />
                <p className="text-xs text-[#35516E] leading-relaxed">
                  {game.rules}
                </p>
              </div>
            </div>
          </div>

          {/* Unlocked Feature: Quick Related Packages Switcher */}
          {siblingPackages.length > 0 && (
            <div className="space-y-2.5 pt-1">
              <div className="flex items-center justify-between gap-2 px-0.5">
                <h3 className="text-sm font-extrabold text-[#0B2A4A]">
                  এই গেমের আরও প্যাকেজ
                </h3>
                {!isDirectProductEntry && (
                  <button
                    type="button"
                    onClick={() => setSelectedPkg(null)}
                    className="text-xs font-bold text-[#1472D6] hover:underline cursor-pointer"
                  >
                    সব দেখুন
                  </button>
                )}
              </div>
              <div className="flex gap-2.5 overflow-x-auto pb-1.5 -mx-1 px-1">
                {siblingPackages.map((sib) => {
                  const sibOut = sib.inStock === false;
                  return (
                    <button
                      key={sib.id}
                      type="button"
                      disabled={sibOut}
                      onClick={() => {
                        setSelectedPkg(sib);
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                      className={`btu-card-lift shrink-0 w-40 text-left rounded-2xl p-3 border transition-colors ${
                        sibOut
                          ? 'bg-[#F8FAFC] border-[#E5ECF4] opacity-55 cursor-not-allowed'
                          : 'bg-white border-[#DCEAF8] hover:border-[#7CB8F2] cursor-pointer'
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <PackageThumbnail
                          src={sib.images?.[0]}
                          alt={sib.name}
                          outOfStock={sibOut}
                          size="grid"
                        />
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-[#0B2A4A] truncate">
                            {sib.name}
                          </p>
                          <p className="font-mono-num text-xs font-extrabold text-[#1472D6] tabular-nums mt-0.5">
                            ৳{sib.price}
                          </p>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </motion.section>
      )}

      {/* Always-Visible Fixed "অর্ডার করুন" Dock Bar (Portaled to body so transforms never break position:fixed) */}
      {typeof document !== 'undefined' &&
        selectedPkg &&
        !orderSheetOpen &&
        !lightboxOpen &&
        createPortal(
          <div className="fixed left-0 right-0 bottom-14 md:bottom-5 z-40 px-0 md:px-6 pointer-events-none">
            <div className="pointer-events-auto mx-auto w-full md:max-w-3xl bg-white/95 backdrop-blur-xl border-t md:border border-[#CFE3F9] md:rounded-2xl shadow-[0_-6px_26px_rgba(11,42,74,0.10)] md:shadow-[0_14px_38px_rgba(11,42,74,0.18)] px-3.5 sm:px-5 py-2.5 sm:py-3 flex items-center justify-between gap-3">
              {/* Price & Selected Package Summary */}
              <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                <div className="hidden sm:block shrink-0">
                  <PackageThumbnail
                    src={selectedPkg.images?.[0]}
                    alt={selectedPkg.name}
                    outOfStock={selectedOutOfStock}
                    size="grid"
                  />
                </div>
                <div className="min-w-0">
                  <span className="block text-[11px] sm:text-xs font-semibold text-[#526A84] truncate">
                    {displayPackageName}
                  </span>
                  <div className="flex items-baseline gap-1.5 sm:gap-2">
                    <span className="font-mono-num text-lg sm:text-xl font-extrabold text-[#1472D6] tabular-nums leading-tight">
                      ৳{selectedPkg.price}
                    </span>
                    {selectedHasDiscount && (
                      <>
                        <span className="hidden sm:inline font-mono-num text-xs text-[#8CA0B5] line-through tabular-nums">
                          ৳{selectedPkg.originalPrice}
                        </span>
                        <span className="text-[10px] sm:text-[11px] font-bold text-[#0F8A4D] tabular-nums">
                          -{selectedDiscountPct}%
                        </span>
                      </>
                    )}
                  </div>
                </div>
              </div>

              {/* Standout Designed "অর্ডার করুন" CTA Button */}
              <motion.button
                type="button"
                whileTap={selectedOutOfStock ? undefined : { scale: 0.96 }}
                disabled={selectedOutOfStock}
                onClick={handleOpenOrderForm}
                className={`${
                  selectedOutOfStock
                    ? 'bg-[#B8CCE0] cursor-not-allowed'
                    : 'btu-shimmer-cta bg-gradient-to-r from-[#0B4A93] via-[#1472D6] to-[#1E88E5] hover:from-[#093C78] hover:via-[#0F61BA] hover:to-[#1472D6] shadow-[0_8px_22px_rgba(20,114,214,0.38)] ring-1 ring-white/30 cursor-pointer'
                } shrink-0 min-w-[168px] sm:min-w-[215px] min-h-[48px] sm:min-h-[50px] px-4 sm:px-5 rounded-2xl text-white font-extrabold text-sm sm:text-[15px] flex items-center justify-between gap-2.5 transition-all`}
              >
                <span className="w-7 h-7 rounded-xl bg-white/20 flex items-center justify-center shrink-0">
                  <ShoppingBag className="w-4 h-4 text-white" />
                </span>
                <span className="flex-1 text-center tracking-wide whitespace-nowrap">
                  {selectedOutOfStock ? 'স্টক শেষ' : 'অর্ডার করুন'}
                </span>
                {!selectedOutOfStock && (
                  <ChevronRight className="w-4 h-4 text-white/90 btu-arrow-nudge shrink-0" />
                )}
              </motion.button>
            </div>
          </div>,
          document.body
        )}

      {/* Fullscreen Image Lightbox */}
      <AnimatePresence>
        {lightboxOpen && activePreviewImage && !heroImgFailed && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={() => setLightboxOpen(false)}
            className="fixed inset-0 z-50 bg-[#05182E]/92 backdrop-blur-sm flex items-center justify-center p-4"
          >
            <button
              type="button"
              aria-label="Close zoom"
              onClick={() => setLightboxOpen(false)}
              className="absolute top-4 right-4 w-11 h-11 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
            <motion.img
              initial={{ scale: 0.92, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.94, opacity: 0 }}
              transition={{ type: 'spring', stiffness: 320, damping: 28 }}
              src={activePreviewImage}
              alt={selectedPkg?.name || 'Product image'}
              onClick={(e) => e.stopPropagation()}
              className="max-w-full max-h-[85dvh] rounded-2xl object-contain shadow-2xl"
            />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Dedicated Order Form Sheet / Modal — Opens ONLY when user clicks "অর্ডার করুন" */}
      <AnimatePresence>
        {orderSheetOpen && selectedPkg && (
          <motion.div
            initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={closeOrderSheet}
            className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#0B2A4A]/50 backdrop-blur-xs p-0 sm:p-4"
          >
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-label="Order Form"
              initial={
                prefersReducedMotion
                  ? { opacity: 1 }
                  : { opacity: 0, y: 40, scale: 0.98 }
              }
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={
                prefersReducedMotion
                  ? { opacity: 0 }
                  : { opacity: 0, y: 36, scale: 0.98 }
              }
              transition={{ type: 'spring', stiffness: 360, damping: 32 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full sm:max-w-lg max-h-[92dvh] sm:max-h-[86dvh] bg-white rounded-t-3xl sm:rounded-3xl border border-[#DCEAF8] shadow-2xl flex flex-col overflow-hidden"
            >
              {/* Mobile drag indicator */}
              <div className="sm:hidden pt-2.5 pb-1 flex justify-center shrink-0">
                <span className="w-10 h-1 rounded-full bg-[#D1DFEE]" />
              </div>

              {/* Sheet Header */}
              <div className="shrink-0 px-4 sm:px-5 pt-2 pb-3.5 border-b border-[#E8F1FA] flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <PackageThumbnail
                    src={selectedPkg.images?.[0]}
                    alt={selectedPkg.name}
                    outOfStock={false}
                    size="sheet"
                  />
                  <div className="min-w-0">
                    <p className="text-[11px] font-semibold text-[#607790] truncate">
                      {sheetStep === 'review' ? 'চূড়ান্ত যাচাই' : 'অর্ডার ফর্ম'}
                      {' · '}
                      {game.name}
                    </p>
                    <h2 className="text-sm sm:text-base font-extrabold text-[#0B2A4A] truncate">
                      {displayPackageName}
                    </h2>
                    <span className="font-mono-num text-sm font-extrabold text-[#1472D6] tabular-nums">
                      ৳{selectedPkg.price}
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={closeOrderSheet}
                  aria-label="Close order form"
                  className="w-9 h-9 rounded-xl bg-[#F4F8FD] hover:bg-[#E7F1FC] text-[#526A84] flex items-center justify-center cursor-pointer shrink-0 transition-colors"
                >
                  <X className="w-4.5 h-4.5" />
                </button>
              </div>

              {/* Scrollable Sheet Body */}
              <div className="flex-1 overflow-y-auto px-4 sm:px-5 py-4 space-y-4 overscroll-y-contain">
                {sheetStep === 'form' ? (
                  <form
                    id="bluetopup-order-form"
                    onSubmit={handleProceedToReview}
                    className="space-y-4"
                  >
                    {/* Player ID Field */}
                    <div className="space-y-1.5">
                      <label className="block text-xs font-bold text-[#0B2A4A]">
                        {game.inputLabel} <span className="text-red-500">*</span>
                      </label>
                      <div className="flex gap-2">
                        <div className="relative flex-1 min-w-0">
                          <UserCircle2 className="w-5 h-5 text-[#4F9DE8] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                          <input
                            type={game.requiresUidCheck ? 'tel' : 'text'}
                            inputMode={game.requiresUidCheck ? 'numeric' : 'text'}
                            value={playerUid}
                            onChange={(e) => handleUidChange(e.target.value)}
                            placeholder={game.inputPlaceholder}
                            autoFocus
                            className="w-full min-h-[48px] pl-11 pr-3.5 rounded-xl bg-[#F5F9FE] border border-[#D4E4F5] font-mono-num text-sm font-semibold text-[#0B2A4A] placeholder:font-sans placeholder:font-normal placeholder:text-[#7E93A9] focus:outline-none focus:border-[#1472D6] focus:bg-white focus:ring-2 focus:ring-[#1472D6]/15 transition-all"
                          />
                        </div>

                        {game.requiresUidCheck && (
                          <select
                            aria-label="Server Region"
                            value={playerRegion}
                            onChange={(e) => {
                              setPlayerRegion(e.target.value);
                              setVerifiedIgn(null);
                              setLookupMeta(null);
                              setUidFormatVerified(false);
                              setUidError(null);
                            }}
                            className="min-h-[48px] px-2.5 rounded-xl bg-[#F5F9FE] border border-[#D4E4F5] text-xs font-bold text-[#0B2A4A] focus:outline-none focus:border-[#1472D6]"
                          >
                            <option value="bd">BD</option>
                            <option value="ind">IND</option>
                            <option value="sg">SG</option>
                            <option value="id">ID</option>
                            <option value="me">ME</option>
                          </select>
                        )}
                      </div>

                      {uidError && (
                        <p className="text-xs text-red-600 font-medium flex items-start gap-1.5 pt-0.5">
                          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                          <span>{uidError}</span>
                        </p>
                      )}

                      {game.requiresUidCheck &&
                        !verifiedIgn &&
                        !uidFormatVerified && (
                          <button
                            type="button"
                            onClick={handleCheckUid}
                            disabled={checkingUid}
                            className="w-full min-h-[40px] rounded-xl bg-[#EEF6FE] hover:bg-[#DFEEFD] text-[#0B4A93] font-bold text-xs flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-70"
                          >
                            {checkingUid ? (
                              <>
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                UID চেক হচ্ছে...
                              </>
                            ) : (
                              'UID যাচাই করুন'
                            )}
                          </button>
                        )}
                    </div>

                    {/* Required Player Name (IGN) Field */}
                    <div className="space-y-1.5">
                      <label className="block text-xs font-bold text-[#0B2A4A]">
                        {game.requiresUidCheck
                          ? 'প্লেয়ারের নাম (গেমের IGN)'
                          : 'আপনার নাম / অ্যাকাউন্টের নাম'}{' '}
                        <span className="text-red-500">*</span>
                      </label>
                      <div className="relative">
                        <User className="w-4.5 h-4.5 text-[#4F9DE8] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          type="text"
                          maxLength={60}
                          value={playerName}
                          onChange={(e) => {
                            setPlayerName(e.target.value);
                            if (nameError) setNameError(null);
                          }}
                          placeholder={
                            game.requiresUidCheck
                              ? 'যেমন: BD_KING_77'
                              : 'আপনার পুরো নাম লিখুন'
                          }
                          className="w-full min-h-[48px] pl-11 pr-3.5 rounded-xl bg-[#F5F9FE] border border-[#D4E4F5] text-sm font-semibold text-[#0B2A4A] placeholder:font-normal placeholder:text-[#7E93A9] focus:outline-none focus:border-[#1472D6] focus:bg-white focus:ring-2 focus:ring-[#1472D6]/15 transition-all"
                        />
                      </div>
                      {nameError && (
                        <p className="text-xs text-red-600 font-medium flex items-start gap-1.5 pt-0.5">
                          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                          <span>{nameError}</span>
                        </p>
                      )}
                      <p className="text-[11px] text-[#607790]">
                        সঠিক আইডি নিশ্চিত করতে আইডির সাথে প্লেয়ারের নামও লিখুন।
                      </p>
                    </div>

                    {/* Ready Preview */}
                    {isIdentityReady && (
                      <div className="px-3.5 py-2.5 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center gap-2.5">
                        <CheckCircle2 className="w-4.5 h-4.5 text-[#0F8A4D] shrink-0" />
                        <div className="min-w-0 text-xs">
                          <p className="font-bold text-[#0B2A4A] truncate">
                            {cleanedPlayerName}
                          </p>
                          <p className="text-[#0F8A4D] font-mono-num">
                            {cleanedUid}
                            {lookupMeta?.region ? ` · ${lookupMeta.region}` : ''}
                            {typeof lookupMeta?.level === 'number'
                              ? ` · Lvl ${lookupMeta.level}`
                              : ''}
                          </p>
                        </div>
                      </div>
                    )}

                    {/* Wallet Balance Summary */}
                    <div className="pt-2.5 border-t border-[#EDF3FA] flex items-center justify-between gap-2 text-xs">
                      <span className="text-[#526A84] inline-flex items-center gap-1.5">
                        <Wallet className="w-4 h-4 text-[#1472D6]" />
                        {isSignedIn ? (
                          <span>
                            ওয়ালেট ব্যালেন্স:{' '}
                            <strong className="font-mono-num text-[#0B2A4A] tabular-nums">
                              ৳{Math.round(balance)}
                            </strong>
                          </span>
                        ) : (
                          <span>অর্ডার দিতে লগ ইন প্রয়োজন হবে</span>
                        )}
                      </span>
                      {insufficientBalance && (
                        <span className="text-red-600 font-bold tabular-nums">
                          কম আছে ৳{selectedPrice - balance}
                        </span>
                      )}
                    </div>
                  </form>
                ) : (
                  <div className="space-y-4">
                    <div className="bg-[#F5F9FE] border border-[#DCEAF8] rounded-2xl p-4 space-y-3 text-xs sm:text-sm">
                      <div className="flex justify-between gap-3">
                        <span className="text-[#526A84]">প্যাকেজ</span>
                        <span className="font-bold text-[#0B2A4A] text-right">
                          {displayPackageName}
                        </span>
                      </div>
                      <div className="flex justify-between gap-3">
                        <span className="text-[#526A84]">{game.inputLabel}</span>
                        <span className="font-mono-num font-extrabold text-[#0B2A4A] tabular-nums">
                          {cleanedUid}
                        </span>
                      </div>
                      <div className="flex justify-between gap-3">
                        <span className="text-[#526A84]">
                          {game.requiresUidCheck ? 'প্লেয়ারের নাম' : 'গ্রাহকের নাম'}
                        </span>
                        <span className="font-bold text-[#0F8A4D] text-right">
                          {cleanedPlayerName}
                        </span>
                      </div>
                      <div className="flex justify-between items-baseline pt-3 border-t border-[#DCEAF8]">
                        <span className="font-bold text-[#0B2A4A]">
                          ওয়ালেট থেকে হোল্ড হবে
                        </span>
                        <span className="font-mono-num text-lg font-extrabold text-[#1472D6] tabular-nums">
                          ৳{selectedPrice}
                        </span>
                      </div>
                    </div>

                    <p className="text-xs text-[#526A84] leading-relaxed flex items-start gap-2 px-1">
                      <Clock className="w-4 h-4 text-[#1472D6] shrink-0 mt-0.5" />
                      <span>
                        আইডি ও নাম আরেকবার মিলিয়ে নিন। অ্যাডমিন কনফার্ম করলে এই আইডিতেই ডেলিভারি হবে। {storeSettings.slaMinutes} মিনিটের মধ্যে না হলে টাকা অটো ফেরত আসবে।
                      </span>
                    </p>
                  </div>
                )}
              </div>

              {/* Pinned Sheet Footer Action */}
              <div className="shrink-0 bg-white border-t border-[#E8F1FA] px-4 sm:px-5 py-3.5 pb-safe">
                {sheetStep === 'form' ? (
                  insufficientBalance ? (
                    <div className="space-y-2">
                      <button
                        type="button"
                        onClick={() => {
                          closeOrderSheet();
                          onGoToAddMoney();
                        }}
                        className="w-full min-h-[48px] rounded-xl bg-[#0B2A4A] hover:bg-[#0F355C] text-white font-bold text-sm flex items-center justify-center gap-2 cursor-pointer transition-colors"
                      >
                        <Wallet className="w-4 h-4" />
                        ওয়ালেটে টাকা যোগ করুন (৳{selectedPrice - balance})
                      </button>
                      <div className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-[11px] text-[#526A84]">
                        <span>নিজের বিকাশ/নগদ নেই? দোকান বা বন্ধুর TrxID দিয়েও পারবেন</span>
                        {onOpenAdminChat && (
                          <button
                            type="button"
                            onClick={() => {
                              closeOrderSheet();
                              onOpenAdminChat();
                            }}
                            className="font-bold text-[#1472D6] hover:underline cursor-pointer"
                          >
                            অ্যাডমিনের সাহায্য নিন
                          </button>
                        )}
                      </div>
                    </div>
                  ) : (
                    <button
                      type="submit"
                      form="bluetopup-order-form"
                      disabled={isSubmitting}
                      className="btu-shimmer-cta w-full min-h-[48px] rounded-xl bg-[#1472D6] hover:bg-[#0F5FB5] disabled:opacity-60 text-white font-bold text-sm flex items-center justify-center gap-2 shadow-sm cursor-pointer transition-colors"
                    >
                      {!isSignedIn ? (
                        <>
                          <Lock className="w-4 h-4" />
                          লগ ইন করে অর্ডার করুন · ৳{selectedPrice}
                        </>
                      ) : (
                        <>
                          <Check className="w-4 h-4" />
                          পরবর্তী ধাপ (যাচাই করুন) · ৳{selectedPrice}
                        </>
                      )}
                    </button>
                  )
                ) : (
                  <div className="grid grid-cols-5 gap-2.5">
                    <button
                      type="button"
                      disabled={isSubmitting}
                      onClick={() => setSheetStep('form')}
                      className="col-span-2 min-h-[48px] rounded-xl border border-[#DCEAF8] text-xs sm:text-sm font-bold text-[#526A84] hover:bg-[#F5F9FE] cursor-pointer disabled:opacity-50"
                    >
                      বদলান
                    </button>
                    <button
                      type="button"
                      disabled={isSubmitting}
                      onClick={handleFinalSubmit}
                      className="btu-shimmer-cta col-span-3 min-h-[48px] rounded-xl bg-[#1472D6] hover:bg-[#0F5FB5] disabled:opacity-60 text-white text-xs sm:text-sm font-extrabold flex items-center justify-center gap-2 shadow-sm cursor-pointer transition-colors"
                    >
                      {isSubmitting ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          অর্ডার হচ্ছে...
                        </>
                      ) : (
                        <>
                          <CheckCircle2 className="w-4 h-4" />
                          হ্যাঁ, অর্ডার দিন
                        </>
                      )}
                    </button>
                  </div>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
