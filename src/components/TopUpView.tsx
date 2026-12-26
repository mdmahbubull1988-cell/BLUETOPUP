import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  AlertCircle,
  ArrowLeft,
  Check,
  CheckCircle2,
  ChevronRight,
  Clock,
  Gem,
  Info,
  Loader2,
  Lock,
  ShieldCheck,
  ShoppingBag,
  User,
  UserCircle2,
  Wallet,
  X,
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

interface TopUpViewProps {
  game: GameItem;
  initialPackageId?: string | null;
  balance: number;
  storeSettings: StoreSettings;
  isSignedIn: boolean;
  isSubmitting: boolean;
  onBack: () => void;
  onGoToAddMoney: () => void;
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

  useBackHandler(orderSheetOpen, closeOrderSheet, 45);
  useBackHandler(
    Boolean(selectedPkg && !isDirectProductEntry && !orderSheetOpen),
    () => setSelectedPkg(null),
    40
  );

  // Sync product when switching games or direct product link
  useEffect(() => {
    setVerifiedIgn(null);
    setLookupMeta(null);
    setUidFormatVerified(false);
    setUidError(null);
    setNameError(null);
    setOrderSheetOpen(false);
    setSheetStep('form');
    setActiveImageIdx(0);
    setHeroImgFailed(false);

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
    setSelectedVariant(variantOptions[0] || '');
  }, [selectedPkg?.id, variantOptions]);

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

  // Auto lookup UID only when the Order Form Sheet is open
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
  const selectedDiscountPct =
    selectedPkg && selectedHasDiscount
      ? Math.round(
          ((selectedPkg.originalPrice! - selectedPkg.price) /
            selectedPkg.originalPrice!) *
            100
        )
      : 0;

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
    <div className={`${selectedPkg ? 'pb-32 md:pb-10' : 'pb-12 md:pb-10'} space-y-5`}>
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
      </motion.div>

      {/* VIEW 1: Clean Organized Package Grid (when browsing a game category) */}
      {!selectedPkg ? (
        <motion.section
          key="catalog-grid"
          initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
          className="space-y-5"
        >
          <div className="space-y-3.5">
            <div className="flex items-end justify-between gap-2 px-0.5">
              <div>
                <h2 className="text-sm sm:text-base font-extrabold text-[#0B2A4A]">
                  প্যাকেজ বেছে নিন
                </h2>
                <p className="text-xs text-[#526A84] mt-0.5">
                  বিস্তারিত দেখতে যেকোনো প্যাকেজে ক্লিক করুন
                </p>
              </div>
              <span className="text-xs text-[#526A84] font-medium tabular-nums shrink-0">
                {availableCount} টি চালু
              </span>
            </div>

            {game.packages.length === 0 ? (
              <div className="bg-white border border-[#DCEAF8] rounded-2xl p-10 text-center text-sm text-[#526A84]">
                এই মুহূর্তে কোনো প্যাকেজ যুক্ত করা নেই।
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5 sm:gap-3.5">
                {game.packages.map((pkg, idx) => {
                  const outOfStock = pkg.inStock === false;
                  const hasDiscount =
                    typeof pkg.originalPrice === 'number' &&
                    pkg.originalPrice > pkg.price;

                  return (
                    <motion.button
                      key={pkg.id}
                      type="button"
                      disabled={outOfStock}
                      initial={
                        prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: 10 }
                      }
                      animate={{ opacity: 1, y: 0 }}
                      transition={{
                        duration: 0.24,
                        delay: Math.min(idx * 0.02, 0.18),
                        ease: [0.22, 1, 0.36, 1],
                      }}
                      whileTap={outOfStock ? undefined : { scale: 0.97 }}
                      onClick={() => setSelectedPkg(pkg)}
                      className={`group text-left rounded-2xl p-3.5 sm:p-4 border transition-all flex flex-col justify-between min-h-[126px] ${
                        outOfStock
                          ? 'border-[#E5ECF4] bg-[#F8FAFC] opacity-60 cursor-not-allowed'
                          : 'border-[#DCEAF8] bg-white hover:border-[#7CB8F2] hover:shadow-[0_6px_20px_rgba(20,114,214,0.09)] cursor-pointer'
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
                          {!outOfStock && (pkg.offerBadge || pkg.isFlashSale) && (
                            <span className="text-[10px] font-bold text-[#0F8A4D] text-right leading-tight line-clamp-2 max-w-[82px]">
                              {pkg.offerBadge || 'স্পেশাল'}
                            </span>
                          )}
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
        /* VIEW 2: Clean Product Detail Page (NO inline order form — only "অর্ডার করুন" button!) */
        <motion.section
          key={`product-detail-${selectedPkg.id}`}
          initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
          className="space-y-4"
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Left: Crisp Product Image Gallery */}
            <div className="lg:col-span-6 bg-white border border-[#DCEAF8] rounded-2xl p-3.5 sm:p-4 space-y-3">
              <div className="w-full aspect-[4/3] sm:aspect-[16/11] rounded-xl overflow-hidden bg-[#F5FAFF] border border-[#E6F0FB] flex items-center justify-center">
                {activePreviewImage && !heroImgFailed ? (
                  <img
                    src={activePreviewImage}
                    alt={selectedPkg.name}
                    loading="eager"
                    decoding="async"
                    fetchPriority="high"
                    referrerPolicy="no-referrer"
                    onError={() => setHeroImgFailed(true)}
                    className="w-full h-full object-contain"
                  />
                ) : (
                  <GameTileArt
                    shortCode={game.shortCode}
                    from={game.gradientFrom}
                    to={game.gradientTo}
                    imageUrl={game.imageUrl}
                  />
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
                          ? 'border-[#1472D6] ring-2 ring-[#1472D6]/15'
                          : 'border-[#DCEAF8] opacity-75 hover:opacity-100'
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

            {/* Right: Clean Product Info + Variants + Prominent "অর্ডার করুন" Button */}
            <div className="lg:col-span-6 space-y-4">
              <div className="bg-white border border-[#DCEAF8] rounded-2xl p-4 sm:p-6 space-y-4">
                <div className="space-y-1.5">
                  <p className="text-xs font-semibold text-[#607790]">
                    {game.name}
                    {game.category ? ` · ${game.category}` : ''}
                    {!selectedOutOfStock && (selectedPkg.offerBadge || selectedPkg.isFlashSale)
                      ? ` · ${selectedPkg.offerBadge || 'স্পেশাল অফার'}`
                      : ''}
                  </p>
                  <h2 className="text-lg sm:text-2xl font-extrabold text-[#0B2A4A] leading-snug">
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

                {/* Price Block */}
                <div className="flex items-baseline gap-2.5 pt-1">
                  <span className="font-mono-num text-2xl sm:text-3xl font-extrabold text-[#1472D6] tabular-nums">
                    ৳{selectedPkg.price}
                  </span>
                  {selectedHasDiscount && (
                    <>
                      <span className="font-mono-num text-sm text-[#8CA0B5] line-through tabular-nums">
                        ৳{selectedPkg.originalPrice}
                      </span>
                      <span className="text-xs font-bold text-[#0F8A4D] tabular-nums">
                        -{selectedDiscountPct}% ছাড়
                      </span>
                    </>
                  )}
                </div>

                {/* Clean Meta Row */}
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

                {/* Variant Selector (if applicable) */}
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

                {/* Desktop Primary "অর্ডার করুন" Button */}
                <div className="hidden md:block pt-3 border-t border-[#EDF3FA]">
                  <motion.button
                    type="button"
                    whileTap={selectedOutOfStock ? undefined : { scale: 0.98 }}
                    disabled={selectedOutOfStock}
                    onClick={handleOpenOrderForm}
                    className="w-full min-h-[52px] rounded-xl bg-[#1472D6] hover:bg-[#0F5FB5] disabled:bg-[#B8CCE0] disabled:cursor-not-allowed text-white font-extrabold text-base flex items-center justify-center gap-2 shadow-sm cursor-pointer transition-colors"
                  >
                    <ShoppingBag className="w-5 h-5" />
                    {selectedOutOfStock
                      ? 'স্টক শেষ'
                      : `অর্ডার করুন · ৳${selectedPkg.price}`}
                  </motion.button>
                </div>
              </div>

              {/* Clean Protection & Rules Box */}
              <div className="bg-[#F4F9FF] border border-[#DCEAF8] rounded-2xl p-4 space-y-3">
                <div className="flex items-start gap-2.5">
                  <ShieldCheck className="w-4.5 h-4.5 text-[#0F8A4D] shrink-0 mt-0.5" />
                  <p className="text-xs text-[#35516E] leading-relaxed">
                    <strong className="text-[#0B2A4A]">
                      {storeSettings.slaMinutes} মিনিট মানি-ব্যাক গ্যারান্টি:
                    </strong>{' '}
                    অর্ডার দিলে টাকা নিরাপদে হোল্ড থাকে। অ্যাডমিন কনফার্ম করলে তবেই চার্জ হয়; বাতিল হলে বা সময় পেরোলে অটো ফেরত আসে।
                  </p>
                </div>
                <div className="pt-2.5 border-t border-[#DCEAF8] flex items-start gap-2.5">
                  <Info className="w-4 h-4 text-[#1472D6] shrink-0 mt-0.5" />
                  <p className="text-xs text-[#35516E] leading-relaxed">
                    {game.rules}
                  </p>
                </div>
              </div>

              {/* Switch back to other packages of the same game if browsing */}
              {!isDirectProductEntry && game.packages.length > 1 && (
                <button
                  type="button"
                  onClick={() => setSelectedPkg(null)}
                  className="text-xs font-bold text-[#1472D6] hover:underline px-1 cursor-pointer inline-flex items-center gap-1"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  অন্যান্য প্যাকেজ দেখুন
                </button>
              )}
            </div>
          </div>
        </motion.section>
      )}

      {/* Mobile Sticky "অর্ডার করুন" Bar (ONLY shown on Product Detail View when form is closed) */}
      {selectedPkg && !orderSheetOpen && (
        <div className="md:hidden fixed left-0 right-0 bottom-14 z-30 bg-white/95 backdrop-blur-md border-t border-[#DCEAF8] px-4 py-2.5 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <span className="block text-[11px] text-[#526A84] truncate">
              {displayPackageName}
            </span>
            <span className="font-mono-num text-base font-extrabold text-[#1472D6] tabular-nums">
              ৳{selectedPkg.price}
            </span>
          </div>

          <motion.button
            type="button"
            whileTap={selectedOutOfStock ? undefined : { scale: 0.96 }}
            disabled={selectedOutOfStock}
            onClick={handleOpenOrderForm}
            className="flex-1 max-w-[200px] min-h-[46px] px-4 rounded-xl bg-[#1472D6] hover:bg-[#0F5FB5] disabled:bg-[#B8CCE0] text-white font-extrabold text-sm flex items-center justify-center gap-2 shadow-sm cursor-pointer transition-colors"
          >
            <ShoppingBag className="w-4 h-4 shrink-0" />
            <span>{selectedOutOfStock ? 'স্টক শেষ' : 'অর্ডার করুন'}</span>
          </motion.button>
        </div>
      )}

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
                  ) : (
                    <button
                      type="submit"
                      form="bluetopup-order-form"
                      disabled={isSubmitting}
                      className="w-full min-h-[48px] rounded-xl bg-[#1472D6] hover:bg-[#0F5FB5] disabled:opacity-60 text-white font-bold text-sm flex items-center justify-center gap-2 shadow-sm cursor-pointer transition-colors"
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
                      className="col-span-3 min-h-[48px] rounded-xl bg-[#1472D6] hover:bg-[#0F5FB5] disabled:opacity-60 text-white text-xs sm:text-sm font-extrabold flex items-center justify-center gap-2 shadow-sm cursor-pointer transition-colors"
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
