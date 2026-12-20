import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Check,
  CheckCircle2,
  Clock,
  Gem,
  Info,
  Loader2,
  Lock,
  ShieldCheck,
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
  isSelected: boolean;
}> = ({ src, alt, outOfStock, isSelected }) => {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (src && !failed) {
    return (
      <img
        src={src}
        alt={alt}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className="w-9 h-9 rounded-lg object-cover border border-[#D9E8F7] bg-[#F5FAFF] shrink-0"
      />
    );
  }

  return (
    <Gem
      className={`w-4 h-4 shrink-0 mt-0.5 ${
        outOfStock
          ? 'text-[#94A3B8]'
          : isSelected
          ? 'text-[#1472D6]'
          : 'text-[#4F9DE8]'
      }`}
    />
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
  const [playerUid, setPlayerUid] = useState('');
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
  const [confirmModalOpen, setConfirmModalOpen] = useState(false);
  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const [selectedVariant, setSelectedVariant] = useState('');
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  const pickInitialPkg = (targetGame: GameItem, pkgId?: string | null) => {
    if (pkgId) {
      const matched = targetGame.packages.find((p) => p.id === pkgId);
      if (matched) return matched;
    }
    return (
      targetGame.packages.find((p) => p.inStock !== false) ||
      targetGame.packages[0] ||
      null
    );
  };

  const [selectedPkg, setSelectedPkg] = useState<PackageOption | null>(() =>
    pickInitialPkg(game, initialPackageId)
  );

  useEffect(() => {
    const nextPkg = pickInitialPkg(game, initialPackageId);
    setSelectedPkg(nextPkg);
    setVerifiedIgn(null);
    setLookupMeta(null);
    setUidFormatVerified(false);
    setUidError(null);
    setConfirmModalOpen(false);
    setActiveImageIdx(0);
    setHeroImgFailed(false);
  }, [game, initialPackageId]);

  const variantOptions = React.useMemo(() => {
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
    async (targetUid: string, targetRegion: string): Promise<PlayerLookupResult | null> => {
      const cleaned = targetUid.trim();
      if (!/^[0-9]{5,15}$/.test(cleaned)) {
        return null;
      }
      setUidError(null);
      setCheckingUid(true);
      try {
        const res = await onLookupPlayerUid(cleaned, targetRegion);
        if (res.found && res.nickname) {
          setVerifiedIgn(res.nickname);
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
          setLookupMeta({
            region: targetRegion.toUpperCase(),
          });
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

  // Automatic debounced UID -> Player Name lookup when valid 5–15 digit UID is entered
  useEffect(() => {
    if (!isSignedIn || !game.requiresUidCheck) return;
    const cleaned = playerUid.trim();
    if (!/^[0-9]{5,15}$/.test(cleaned)) return;

    const timer = window.setTimeout(() => {
      void runUidLookup(cleaned, playerRegion);
    }, 500);

    return () => window.clearTimeout(timer);
  }, [isSignedIn, playerUid, playerRegion, game.requiresUidCheck, runUidLookup]);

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
      setUidError('অবশ্যই সঠিক সংখ্যায় কমপক্ষে ৫–১৫ ডিজিটের Player ID (UID) লিখুন।');
      return;
    }
    void runUidLookup(cleaned, playerRegion);
  };

  const cleanedUid = playerUid.trim();
  const isUidReady = game.requiresUidCheck
    ? Boolean((verifiedIgn || uidFormatVerified) && /^[0-9]{5,15}$/.test(cleanedUid))
    : cleanedUid.length >= 5;

  const displayPackageName = selectedPkg
    ? selectedVariant
      ? `${selectedPkg.name} (${selectedVariant})`.slice(0, 80)
      : selectedPkg.name
    : 'None';

  const handleRequestConfirm = async () => {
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
        if (!res || (res.apiConfigured && !res.found)) {
          return;
        }
      }
    } else if (cleanedUid.length < 5) {
      setUidError(`অনুগ্রহ করে সঠিক ${game.inputLabel} দিন।`);
      return;
    }

    setConfirmModalOpen(true);
  };

  const handleFinalSubmit = async () => {
    if (!selectedPkg || selectedPkg.inStock === false || !isUidReady) return;
    const ignToSend = verifiedIgn || cleanedUid;
    const ok = await onSubmitOrder({
      game,
      pkg: {
        ...selectedPkg,
        name: displayPackageName,
      },
      playerUid: cleanedUid,
      verifiedIgn: ignToSend,
    });
    if (ok) {
      setConfirmModalOpen(false);
    }
  };

  const selectedOutOfStock = !selectedPkg || selectedPkg.inStock === false;
  const selectedPrice = selectedPkg?.price ?? 0;
  const insufficientBalance = isSignedIn && !selectedOutOfStock && balance < selectedPrice;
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
  const showProductDetailCard = Boolean(
    selectedPkg &&
      (selectedImages.length > 0 ||
        selectedPkg.description ||
        selectedPkg.englishName ||
        selectedPkg.sku ||
        selectedPkg.specLabel ||
        variantOptions.length > 0 ||
        selectedHasDiscount)
  );

  return (
    <div className="pb-36 md:pb-8">
      {/* Header row */}
      <div className="flex items-center gap-3 mb-4">
        <button
          type="button"
          onClick={onBack}
          aria-label="Back to home"
          className="min-w-[44px] min-h-[44px] rounded-xl bg-white border border-[#D9E8F7] text-[#1472D6] flex items-center justify-center shadow-xs hover:bg-[#EEF6FE] transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div className="min-w-0">
          <h1 className="text-lg sm:text-xl font-bold text-[#0B2A4A] truncate">
            {game.name}
          </h1>
          <p className="text-xs text-[#526A84]">
            {storeActive ? 'অ্যাডমিন অনলাইন' : 'অ্যাডমিন অফলাইন / শিডিউলে'} ·{' '}
            {formatTime12h(storeSettings.activeStart)} –{' '}
            {formatTime12h(storeSettings.activeEnd)} · {storeSettings.slaMinutes}m SLA
          </p>
        </div>
      </div>

      {/* Responsive 2-column layout on Desktop, Single-column on Mobile */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left Column: Game Card + Step 1 + Rules */}
        <div className="lg:col-span-5 min-w-0 space-y-4">
          <div className="bg-white border border-[#D9E8F7] rounded-2xl p-3.5 flex items-center gap-4 shadow-xs">
            <div className="w-16 h-16 rounded-xl overflow-hidden shrink-0">
              <GameTileArt
                shortCode={game.shortCode}
                from={game.gradientFrom}
                to={game.gradientTo}
                imageUrl={game.imageUrl}
                size="sm"
              />
            </div>
            <div className="min-w-0">
              <h2 className="font-bold text-base text-[#0B2A4A] truncate">
                {game.name} ({game.category})
              </h2>
              <p className="text-xs text-[#0F8A4D] font-semibold mt-0.5 flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                UID-Only · Escrow Protection
              </p>
            </div>
          </div>

          {/* Step 1: Mandatory Player ID / UID */}
          <div className="bg-white border border-[#D9E8F7] rounded-2xl p-4 shadow-xs">
            <div className="flex items-center justify-between gap-2 mb-3">
              <div className="flex items-center gap-2.5">
                <span className="w-6 h-6 rounded-full bg-[#1472D6] text-white text-xs font-bold flex items-center justify-center shrink-0">
                  1
                </span>
                <h3 className="font-bold text-sm sm:text-base text-[#0B2A4A]">
                  {game.inputLabel} <span className="text-red-500">*</span>
                </h3>
              </div>
              {isSignedIn && isUidReady && (
                <span className="text-[11px] font-bold text-[#0F8A4D] inline-flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Confirmed
                </span>
              )}
            </div>

            {!isSignedIn ? (
              <div className="p-4 rounded-xl bg-[#F5FAFF] border border-[#CFE3F9] space-y-3 text-center">
                <div className="w-10 h-10 rounded-xl bg-[#EEF6FE] text-[#1472D6] flex items-center justify-center mx-auto">
                  <Lock className="w-5 h-5" />
                </div>
                <div className="space-y-1">
                  <p className="text-xs sm:text-sm font-bold text-[#0B2A4A]">
                    অ্যাকাউন্ট ছাড়া শুধু প্রোডাক্ট দেখা যাবে
                  </p>
                  <p className="text-[11px] text-[#526A84] leading-relaxed">
                    Player ID যাচাই ও অর্ডার করতে প্রথমে নাম, নাম্বার, পাসওয়ার্ড ও Google দিয়ে অ্যাকাউন্ট খুলুন।
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onRequireSignIn}
                  className="w-full min-h-[42px] px-4 rounded-xl bg-[#1472D6] hover:bg-[#0E5CB5] text-white text-xs font-bold transition-colors cursor-pointer"
                >
                  অ্যাকাউন্ট খুলুন / লগ ইন
                </button>
              </div>
            ) : (
            <>
            <div className="flex gap-2 min-w-0">
              <div className="relative flex-1 min-w-0">
                <UserCircle2 className="w-5 h-5 text-[#4F9DE8] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type={game.requiresUidCheck ? 'tel' : 'text'}
                  inputMode={game.requiresUidCheck ? 'numeric' : 'text'}
                  value={playerUid}
                  onChange={(e) => handleUidChange(e.target.value)}
                  placeholder={game.inputPlaceholder}
                  className="w-full min-h-[48px] pl-11 pr-4 py-3 rounded-xl bg-[#F5FAFF] border border-[#D9E8F7] font-mono-num text-sm font-semibold text-[#0B2A4A] placeholder:font-sans placeholder:font-normal placeholder:text-[#7E93A9] focus:outline-none focus:border-[#1E88E5] focus:bg-white transition-colors"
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
                  className="min-h-[48px] px-2.5 rounded-xl bg-[#F5FAFF] border border-[#D9E8F7] text-xs font-bold text-[#0B2A4A] focus:outline-none focus:border-[#1E88E5]"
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
              <div className="mt-2.5 p-2.5 rounded-xl bg-red-50 border border-red-200 flex items-start gap-2 text-xs text-red-700 font-medium">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{uidError}</span>
              </div>
            )}

            {game.requiresUidCheck && verifiedIgn && (
              <div className="mt-3 p-3 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-full bg-[#0F8A4D] text-white font-bold text-sm flex items-center justify-center shrink-0">
                  {verifiedIgn.slice(0, 1).toUpperCase()}
                </div>
                <div className="min-w-0">
                  <p className="text-xs sm:text-sm font-extrabold text-[#0B2A4A] truncate">
                    {verifiedIgn}
                  </p>
                  <p className="text-[11px] font-semibold text-[#0F8A4D] flex flex-wrap items-center gap-1.5 font-mono-num">
                    <span>UID: {cleanedUid}</span>
                    {lookupMeta?.region && <span>· {lookupMeta.region}</span>}
                    {typeof lookupMeta?.level === 'number' && (
                      <span>· Lvl {lookupMeta.level}</span>
                    )}
                    <span>
                      ·{' '}
                      {lookupMeta?.source === 'live-api'
                        ? 'Auto Verified'
                        : 'Saved ID'}
                    </span>
                  </p>
                </div>
              </div>
            )}

            {game.requiresUidCheck && !verifiedIgn && uidFormatVerified && (
              <div className="mt-3 p-3 rounded-xl bg-[#EEF6FE] border border-[#CFE3F9] flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-[#1472D6] shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <p className="text-xs font-bold text-[#0B2A4A] font-mono-num">
                    UID প্রস্তুত: {cleanedUid}
                  </p>
                  <p className="text-[11px] text-[#1E4B7A] leading-relaxed mt-0.5">
                    সঠিক Player ID নিশ্চিত করে অর্ডার দিন (ডেলিভারির আগে সংখ্যাগুলো মিলিয়ে নিন)।
                  </p>
                </div>
              </div>
            )}

            {game.requiresUidCheck && !verifiedIgn && !uidFormatVerified && (
              <button
                type="button"
                onClick={handleCheckUid}
                disabled={checkingUid}
                className="mt-3 w-full min-h-[44px] rounded-xl bg-[#1472D6] hover:bg-[#0E5CB5] text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-70"
              >
                {checkingUid ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    UID থেকে প্লেয়ার নাম খোঁজা হচ্ছে...
                  </>
                ) : (
                  'Check Player Name & Verify ID'
                )}
              </button>
            )}

            {!isUidReady && (
              <p className="mt-2.5 text-[11px] text-[#526A84]">
                {game.requiresUidCheck
                  ? '৫–১৫ ডিজিটের সঠিক Player ID (UID) লিখলেই অটোমেটিক নাম ও আইডি যাচাই হবে।'
                  : 'সঠিক ডেলিভারি নম্বর/আইডি ছাড়া অর্ডার কনফার্ম হবে না।'}
              </p>
            )}
            </>
            )}
          </div>

          {/* Money-Back & Escrow Protection Box */}
          <div className="bg-[#EEF6FE] border border-[#CFE3F9] rounded-2xl p-4 space-y-2">
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4 text-[#1472D6] shrink-0" />
              <h3 className="font-bold text-xs sm:text-sm text-[#0B4A93]">
                {storeSettings.slaMinutes} মিনিট অটো মানি-ব্যাক গ্যারান্টি
              </h3>
            </div>
            <p className="text-xs text-[#1E4B7A] leading-relaxed">
              অর্ডার দিলে টাকা আপনার ওয়ালেটে নিরাপদে হোল্ড থাকবে। অ্যাডমিন ডেলিভারি কনফার্ম করলে তবেই টাকা কাটা হবে। কনফার্মের আগে অথবা {storeSettings.slaMinutes} মিনিট পেরিয়ে গেলে টাকা অটোমেটিক ওয়ালেটে ফেরত আসবে।
            </p>
            <div className="pt-2 border-t border-[#CFE3F9] flex items-start gap-2">
              <Info className="w-3.5 h-3.5 text-[#1472D6] shrink-0 mt-0.5" />
              <p className="text-xs text-[#1E4B7A] leading-relaxed">{game.rules}</p>
            </div>
          </div>
        </div>

        {/* Right Column: Step 2 Single-Product Showcase or Multi-Package Selector + Details + Desktop Checkout */}
        <div className="lg:col-span-7 min-w-0 space-y-4">
          {(() => {
            const isSingleProductPage = Boolean(initialPackageId && selectedPkg);
            const packagesToRender = isSingleProductPage && selectedPkg
              ? [selectedPkg]
              : game.packages;

            return (
              <div className="bg-white border border-[#D9E8F7] rounded-2xl p-4 shadow-xs">
                <div className="flex items-center justify-between gap-2 mb-4">
                  <div className="flex items-center gap-2.5">
                    <span className="w-6 h-6 rounded-full bg-[#1472D6] text-white text-xs font-bold flex items-center justify-center shrink-0">
                      2
                    </span>
                    <h3 className="font-bold text-sm sm:text-base text-[#0B2A4A]">
                      {isSingleProductPage
                        ? 'নির্বাচিত প্রোডাক্ট'
                        : 'প্যাকেজ / পণ্য বাছাই করুন'}
                    </h3>
                  </div>
                  {isSingleProductPage && selectedPkg && (
                    <span className="text-[11px] font-bold text-[#0F8A4D] bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-lg">
                      ১টি প্রোডাক্ট নির্ধারিত
                    </span>
                  )}
                </div>

                {packagesToRender.length === 0 ? (
                  <div className="p-8 text-center text-sm text-[#526A84]">
                    এই মুহূর্তে কোনো প্যাকেজ যুক্ত করা নেই।
                  </div>
                ) : (
                  <div
                    className={
                      isSingleProductPage
                        ? 'grid grid-cols-1 gap-3'
                        : 'grid grid-cols-2 sm:grid-cols-3 gap-2.5 sm:gap-3'
                    }
                  >
                    {packagesToRender.map((pkg) => {
                      const outOfStock = pkg.inStock === false;
                      const isSelected = !outOfStock && selectedPkg?.id === pkg.id;
                      const hasDiscount =
                        typeof pkg.originalPrice === 'number' &&
                        pkg.originalPrice > pkg.price;
                      return (
                        <button
                          key={pkg.id}
                          type="button"
                          disabled={outOfStock}
                          onClick={() => setSelectedPkg(pkg)}
                          className={`relative min-w-0 text-left rounded-xl p-2.5 sm:p-3 pt-3.5 min-h-[88px] border transition-all flex flex-col justify-between ${
                            outOfStock
                              ? 'border-[#E2EAF2] bg-[#F8FAFC] opacity-60 cursor-not-allowed'
                              : isSelected
                              ? 'border-[#1472D6] bg-[#EEF6FE] ring-2 ring-[#1E88E5]/20 cursor-pointer'
                              : 'border-[#D9E8F7] bg-white hover:border-[#8CC0F2] cursor-pointer'
                          }`}
                        >
                          {isSelected && (
                            <span className="absolute -top-2 -right-2 w-5 h-5 rounded-full bg-[#1472D6] text-white flex items-center justify-center border-2 border-white">
                              <Check className="w-3 h-3" />
                            </span>
                          )}

                          <div>
                            {(pkg.offerBadge || pkg.isFlashSale) && !outOfStock && (
                              <span className="block text-[10px] font-bold text-[#0F8A4D] uppercase tracking-wide mb-1 truncate">
                                {pkg.offerBadge || 'Flash Sale'}
                              </span>
                            )}
                            <div className="flex items-start gap-2.5">
                              <PackageThumbnail
                                src={pkg.images?.[0]}
                                alt={pkg.name}
                                outOfStock={outOfStock}
                                isSelected={isSelected}
                              />
                              <div className="min-w-0">
                                <span className="block text-xs sm:text-sm font-bold text-[#0B2A4A] leading-snug line-clamp-2">
                                  {pkg.name}
                                </span>
                                {isSingleProductPage && pkg.englishName && (
                                  <span className="block text-[11px] text-[#526A84] mt-0.5 truncate">
                                    {pkg.englishName}
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>

                          <div className="mt-2 flex items-baseline justify-between gap-1">
                            <span className="text-[10px] font-bold text-red-600 tabular-nums">
                              {outOfStock
                                ? 'Stock Out'
                                : typeof pkg.stockCount === 'number' && pkg.stockCount <= 5
                                ? `${pkg.stockCount} left`
                                : ''}
                            </span>
                            <div className="flex items-baseline gap-1.5">
                              {hasDiscount && (
                                <span className="font-mono-num text-[10px] text-[#7E93A9] line-through">
                                  ৳{pkg.originalPrice}
                                </span>
                              )}
                              <span
                                className={`font-mono-num text-xs sm:text-sm font-bold ${
                                  outOfStock
                                    ? 'text-[#7E93A9] line-through'
                                    : 'text-[#1472D6]'
                                }`}
                              >
                                ৳{pkg.price}
                              </span>
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })()}

          {/* Selected Product Details, Gallery Preview & Variants */}
          {showProductDetailCard && selectedPkg && (
            <div className="bg-white border border-[#D9E8F7] rounded-2xl p-4 sm:p-5 shadow-xs space-y-4">
              {selectedImages.length > 0 && (
                <div className="space-y-2.5">
                  <div className="w-full h-52 sm:h-64 rounded-xl overflow-hidden bg-[#F5FAFF] border border-[#D9E8F7] flex items-center justify-center">
                    {activePreviewImage && !heroImgFailed ? (
                      <img
                        src={activePreviewImage}
                        alt={selectedPkg.name}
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
                    <div className="flex items-center gap-2 overflow-x-auto pb-1">
                      {selectedImages.map((imgSrc, idx) => (
                        <button
                          key={`${selectedPkg.id}-img-${idx}`}
                          type="button"
                          onClick={() => {
                            setActiveImageIdx(idx);
                            setHeroImgFailed(false);
                          }}
                          className={`w-14 h-14 rounded-lg overflow-hidden border-2 shrink-0 cursor-pointer bg-[#F5FAFF] transition-all ${
                            idx === activeImageIdx
                              ? 'border-[#1472D6] ring-2 ring-[#1472D6]/20'
                              : 'border-[#D9E8F7] opacity-75 hover:opacity-100'
                          }`}
                        >
                          <img
                            src={imgSrc}
                            alt={`${selectedPkg.name} preview ${idx + 1}`}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                <div className="min-w-0">
                  <h4 className="text-base font-extrabold text-[#0B2A4A] leading-snug">
                    {selectedPkg.name}
                  </h4>
                  {(selectedPkg.englishName || selectedPkg.sku) && (
                    <p className="text-xs text-[#526A84] mt-0.5 flex flex-wrap items-center gap-2">
                      {selectedPkg.englishName && (
                        <span>{selectedPkg.englishName}</span>
                      )}
                      {selectedPkg.sku && (
                        <span className="font-mono-num text-[11px] text-[#7E93A9]">
                          SKU: {selectedPkg.sku}
                        </span>
                      )}
                    </p>
                  )}
                </div>

                <div className="flex items-baseline gap-2 shrink-0">
                  <span className="font-mono-num text-lg font-extrabold text-[#1472D6]">
                    ৳{selectedPkg.price}
                  </span>
                  {selectedHasDiscount && (
                    <>
                      <span className="font-mono-num text-xs text-[#7E93A9] line-through">
                        ৳{selectedPkg.originalPrice}
                      </span>
                      <span className="text-xs font-bold text-[#0F8A4D] font-mono-num">
                        -{selectedDiscountPct}%
                      </span>
                    </>
                  )}
                </div>
              </div>

              {(selectedPkg.specLabel || typeof selectedPkg.stockCount === 'number') && (
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#354E68] bg-[#F5FAFF] border border-[#E3EEF9] rounded-xl px-3.5 py-2.5">
                  {selectedPkg.specLabel && (
                    <span>
                      <strong className="text-[#0B2A4A]">ধরণ / মাধ্যম:</strong>{' '}
                      {selectedPkg.specLabel}
                    </span>
                  )}
                  {typeof selectedPkg.stockCount === 'number' && (
                    <span className="font-mono-num">
                      <strong className="text-[#0B2A4A]">স্টক:</strong>{' '}
                      {selectedPkg.stockCount} pcs
                    </span>
                  )}
                </div>
              )}

              {variantOptions.length > 0 && (
                <div className="space-y-2">
                  <p className="text-xs font-bold text-[#0B2A4A]">
                    সাইজ / ভ্যারিয়েন্ট বাছাই করুন
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {variantOptions.map((variant) => {
                      const active = selectedVariant === variant;
                      return (
                        <button
                          key={variant}
                          type="button"
                          onClick={() => setSelectedVariant(variant)}
                          className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                            active
                              ? 'border-[#1472D6] bg-[#EEF6FE] text-[#1472D6]'
                              : 'border-[#D9E8F7] bg-white text-[#526A84] hover:border-[#8CC0F2]'
                          }`}
                        >
                          {variant}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {selectedPkg.description && (
                <div className="pt-3 border-t border-[#EEF6FE]">
                  <p className="text-xs font-bold text-[#0B2A4A] mb-1">
                    বিস্তারিত বিবরণ
                  </p>
                  <p className="text-xs sm:text-sm text-[#354E68] leading-relaxed whitespace-pre-line">
                    {selectedPkg.description}
                  </p>
                </div>
              )}
            </div>
          )}

          {/* Desktop Purchase Summary Module */}
          <div className="hidden md:flex items-center justify-between gap-4 bg-white border border-[#D9E8F7] rounded-2xl p-4 shadow-xs">
            <div>
              <p className="text-xs text-[#526A84]">
                Selected:{' '}
                <span className="font-semibold text-[#0B2A4A]">
                  {displayPackageName}
                </span>
                {isUidReady && (
                  <span className="ml-2 text-[#0F8A4D] font-mono-num font-bold">
                    · UID: {cleanedUid}
                  </span>
                )}
              </p>
              <p className="text-xl font-extrabold text-[#0B2A4A] font-mono-num mt-0.5">
                Hold Amount:{' '}
                <span className="text-[#1472D6]">৳{selectedPrice}</span>
              </p>
            </div>

            <div className="flex items-center gap-3">
              {insufficientBalance ? (
                <button
                  type="button"
                  onClick={onGoToAddMoney}
                  className="min-h-[48px] px-4 py-2.5 rounded-xl border border-[#1472D6] text-[#1472D6] font-bold text-sm hover:bg-[#EEF6FE] transition-colors inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
                >
                  <Wallet className="w-4 h-4" />
                  Add Money (Need ৳{selectedPrice - balance})
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleRequestConfirm}
                  disabled={isSubmitting || selectedOutOfStock}
                  className={`min-h-[48px] px-6 py-3 rounded-xl text-white font-bold text-sm shadow-sm transition-colors inline-flex items-center gap-2 cursor-pointer whitespace-nowrap ${
                    isSignedIn && !isUidReady && !selectedOutOfStock
                      ? 'bg-[#64748B] hover:bg-[#475569]'
                      : 'bg-[#1472D6] hover:bg-[#0E5CB5] disabled:opacity-60'
                  }`}
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Placing Order...
                    </>
                  ) : selectedOutOfStock ? (
                    'Stock Out'
                  ) : !isSignedIn ? (
                    <>
                      <Lock className="w-4 h-4" />
                      অর্ডার করতে অ্যাকাউন্ট খুলুন
                    </>
                  ) : !isUidReady ? (
                    'প্রথমে Player ID দিন ও যাচাই করুন'
                  ) : (
                    <>
                      <Gem className="w-4 h-4" />
                      অর্ডার কনফার্ম করুন
                    </>
                  )}
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Mobile Sticky Bottom Total Bar */}
      <div className="md:hidden fixed left-0 right-0 bottom-14 z-30 bg-white/95 backdrop-blur-md border-t border-[#D9E8F7] px-4 py-2.5 flex items-center justify-between gap-3">
        <div className="min-w-0">
          <span className="block text-[11px] text-[#526A84] truncate">
            {displayPackageName}
          </span>
          <span className="text-base font-extrabold text-[#0B2A4A] font-mono-num">
            Total: <span className="text-[#1472D6]">৳{selectedPrice}</span>
          </span>
        </div>

        {insufficientBalance ? (
          <button
            type="button"
            onClick={onGoToAddMoney}
            className="flex-1 max-w-[200px] min-h-[44px] px-4 py-2.5 rounded-xl bg-[#0B2A4A] text-white font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Wallet className="w-4 h-4" />
            Add ৳{selectedPrice - balance}
          </button>
        ) : (
          <button
            type="button"
            onClick={handleRequestConfirm}
            disabled={isSubmitting || selectedOutOfStock}
            className={`flex-1 max-w-[220px] min-h-[44px] px-3 py-2.5 rounded-xl text-white font-bold text-xs flex items-center justify-center gap-1.5 shadow-sm cursor-pointer ${
              isSignedIn && !isUidReady && !selectedOutOfStock
                ? 'bg-[#64748B]'
                : 'bg-[#1472D6] hover:bg-[#0E5CB5] disabled:opacity-60'
            }`}
          >
            {isSubmitting ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : !isSignedIn ? (
              <Lock className="w-4 h-4 shrink-0" />
            ) : (
              <Gem className="w-4 h-4 shrink-0" />
            )}
            <span className="truncate">
              {selectedOutOfStock
                ? 'STOCK OUT'
                : !isSignedIn
                ? 'অ্যাকাউন্ট খুলুন'
                : !isUidReady
                ? 'ID যাচাই করুন'
                : 'অর্ডার কনফার্ম'}
            </span>
          </button>
        )}
      </div>

      {/* Mandatory Final Confirmation Modal (Only After ID Verification) */}
      {confirmModalOpen && selectedPkg && isUidReady && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#0B2A4A]/45 backdrop-blur-xs p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full sm:max-w-md bg-white border border-[#D9E8F7] rounded-t-3xl sm:rounded-2xl p-4 sm:p-6 shadow-xl space-y-4 max-h-[88dvh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-[#0B2A4A]">
                অর্ডার চূড়ান্ত কনফার্মেশন
              </h2>
              <button
                type="button"
                aria-label="Close confirmation"
                onClick={() => setConfirmModalOpen(false)}
                className="min-w-[36px] min-h-[36px] rounded-xl flex items-center justify-center text-[#526A84] hover:bg-[#EEF6FE] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="bg-[#F5FAFF] border border-[#D9E8F7] rounded-xl p-4 space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-[#526A84]">গেম / ক্যাটাগরি</span>
                <span className="font-bold text-[#0B2A4A]">{game.name}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#526A84] shrink-0">প্যাকেজ / পণ্য</span>
                <span className="font-bold text-[#0B2A4A] text-right">
                  {displayPackageName}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#526A84]">{game.inputLabel}</span>
                <span className="font-mono-num font-bold text-[#0B2A4A]">{cleanedUid}</span>
              </div>
              {verifiedIgn && verifiedIgn !== cleanedUid && (
                <div className="flex justify-between">
                  <span className="text-[#526A84]">প্লেয়ার নাম (Verified)</span>
                  <span className="font-bold text-[#0F8A4D]">{verifiedIgn}</span>
                </div>
              )}
              <div className="flex justify-between pt-2 border-t border-[#D9E8F7]">
                <span className="font-bold text-[#0B2A4A]">ওয়ালেট থেকে হোল্ড হবে</span>
                <span className="font-mono-num font-extrabold text-[#1472D6] text-sm">
                  ৳{selectedPkg.price}
                </span>
              </div>
            </div>

            <p className="text-xs text-[#526A84] leading-relaxed">
              আপনার দেওয়া Player ID সঠিক কি না আরেকবার দেখে নিন। অ্যাডমিন কনফার্ম করলে এই আইডিতেই ডায়মন্ড পাঠানো হবে।
            </p>

            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setConfirmModalOpen(false)}
                className="min-h-[44px] rounded-xl border border-[#D9E8F7] text-xs font-bold text-[#526A84] hover:bg-[#F5FAFF] cursor-pointer"
              >
                পরিবর্তন করুন
              </button>
              <button
                type="button"
                disabled={isSubmitting}
                onClick={handleFinalSubmit}
                className="min-h-[44px] rounded-xl bg-[#1472D6] hover:bg-[#0E5CB5] disabled:opacity-60 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                {isSubmitting ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <CheckCircle2 className="w-4 h-4" />
                )}
                হ্যাঁ, অর্ডার কনফার্ম করুন
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
