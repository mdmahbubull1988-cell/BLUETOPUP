import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  ChevronRight,
  Clock,
  Download,
  ExternalLink,
  Gift,
  Megaphone,
  Package,
  PhoneCall,
  Search,
  Smartphone,
  Sparkles,
  Trophy,
} from 'lucide-react';
import {
  BANNERS,
  DEFAULT_SPIN_CONFIGS,
  DIRECT_STORE_GAME_ID,
  SAMPLE_RECENT_ORDERS,
  SPIN_MODE_META,
  formatTime12h,
  formatWhatsAppUrl,
  isStoreCurrentlyActive,
} from '../data/catalog';
import type {
  CustomerReview,
  GameItem,
  HomeBanner,
  RecentOrderSummary,
  SpinConfig,
  SpinConfigId,
  StoreSettings,
} from '../types';
import { CustomerReviewsSection } from './CustomerReviewsSection';
import {
  AndroidAppIcon,
  BrandWordmark,
  GameTileArt,
  TelegramIcon,
  WhatsAppIcon,
} from './GameArtwork';
import { Product3DCard } from './Product3DCard';

interface HomeViewProps {
  games: GameItem[];
  banners: HomeBanner[];
  recentOrders: RecentOrderSummary[];
  reviews: CustomerReview[];
  currentUserId?: string;
  isAccountComplete: boolean;
  isSubmittingReview: boolean;
  storeSettings: StoreSettings;
  spinConfigs: Record<SpinConfigId, SpinConfig>;
  onSelectGame: (game: GameItem, packageId?: string) => void;
  onOpenSpin: (mode?: SpinConfigId) => void;
  onOpenSupportModal: () => void;
  onOpenInstallModal: () => void;
  onRequireSignIn: () => void;
  onSubmitReview: (payload: {
    rating: number;
    gameName: string;
    comment: string;
  }) => Promise<boolean>;
  onDeleteOwnReview: (reviewId: string) => Promise<void>;
  isAppInstallable?: boolean;
  isAppInstalled?: boolean;
}

function safeExternalUrl(raw?: string): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return null;
}

const ProductCoverImage: React.FC<{
  src?: string;
  alt: string;
  shortCode: string;
  from: string;
  to: string;
  priority?: boolean;
}> = ({ src, alt, shortCode, from, to, priority = false }) => {
  const [failed, setFailed] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const imgRef = useRef<HTMLImageElement | null>(null);

  useEffect(() => {
    setFailed(false);
    // If browser already cached this image, mark loaded immediately to avoid any fade flicker
    const el = imgRef.current;
    setLoaded(Boolean(el && el.complete && el.naturalWidth > 0));
  }, [src]);

  if (src && !failed) {
    return (
      <div className="relative w-full h-full overflow-hidden bg-[#E8F2FC]">
        {!loaded && (
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-br from-[#EAF3FD] via-[#F4F9FF] to-[#E1EEFC] animate-pulse"
          />
        )}
        <img
          ref={imgRef}
          src={src}
          alt={alt}
          width={480}
          height={358}
          loading={priority ? 'eager' : 'lazy'}
          decoding="async"
          fetchPriority={priority ? 'high' : 'low'}
          referrerPolicy="no-referrer"
          onLoad={() => setLoaded(true)}
          onError={() => setFailed(true)}
          className={`w-full h-full object-cover transition-[opacity,transform] duration-200 group-hover:scale-[1.03] ${
            loaded ? 'opacity-100' : 'opacity-0'
          }`}
        />
      </div>
    );
  }

  return (
    <GameTileArt
      shortCode={shortCode}
      from={from}
      to={to}
      size="sm"
    />
  );
};

export const HomeView: React.FC<HomeViewProps> = ({
  games,
  banners,
  recentOrders,
  reviews,
  currentUserId,
  isAccountComplete,
  isSubmittingReview,
  storeSettings,
  spinConfigs,
  onSelectGame,
  onOpenSpin,
  onOpenSupportModal,
  onOpenInstallModal,
  onRequireSignIn,
  onSubmitReview,
  onDeleteOwnReview,
  isAppInstallable = false,
  isAppInstalled = false,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [bannerIndex, setBannerIndex] = useState(0);
  const [bannerDragOffset, setBannerDragOffset] = useState(0);
  const [isBannerDragging, setIsBannerDragging] = useState(false);
  const bannerDragStartXRef = React.useRef<number | null>(null);
  const bannerMovedRef = React.useRef(false);
  const [adImgFailed, setAdImgFailed] = useState(false);
  const [failedBannerIds, setFailedBannerIds] = useState<Record<string, boolean>>({});

  useEffect(() => {
    setAdImgFailed(false);
  }, [storeSettings.adImageUrl]);

  const activeBanners = useMemo(
    () => (banners.length > 0 ? banners : BANNERS),
    [banners]
  );

  useEffect(() => {
    if (activeBanners.length <= 1 || isBannerDragging) return;
    const timer = window.setInterval(() => {
      setBannerIndex((prev) => (prev + 1) % activeBanners.length);
    }, 3800);
    return () => window.clearInterval(timer);
  }, [activeBanners.length, isBannerDragging]);

  const safeBannerIndex =
    activeBanners.length > 0 ? bannerIndex % activeBanners.length : 0;

  const handleBannerPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activeBanners.length <= 1) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    bannerDragStartXRef.current = e.clientX;
    bannerMovedRef.current = false;
    setIsBannerDragging(true);
    setBannerDragOffset(0);
  };

  const handleBannerPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (bannerDragStartXRef.current === null) return;
    const dx = e.clientX - bannerDragStartXRef.current;
    if (Math.abs(dx) > 6) bannerMovedRef.current = true;
    const atStart = safeBannerIndex === 0 && dx > 0;
    const atEnd = safeBannerIndex === activeBanners.length - 1 && dx < 0;
    // Elastic rubber-band pull feel at slider edges
    const damped = atStart || atEnd ? dx * 0.35 : dx;
    setBannerDragOffset(damped);
  };

  const handleBannerPointerEnd = () => {
    if (bannerDragStartXRef.current === null) return;
    const dx = bannerDragOffset;
    bannerDragStartXRef.current = null;
    setIsBannerDragging(false);
    setBannerDragOffset(0);

    if (dx <= -48 && safeBannerIndex < activeBanners.length - 1) {
      setBannerIndex(safeBannerIndex + 1);
    } else if (dx >= 48 && safeBannerIndex > 0) {
      setBannerIndex(safeBannerIndex - 1);
    } else if (dx <= -48 && safeBannerIndex === activeBanners.length - 1) {
      setBannerIndex(0);
    } else if (dx >= 48 && safeBannerIndex === 0) {
      setBannerIndex(activeBanners.length - 1);
    }
  };

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const categoryGames = useMemo(
    () => games.filter((g) => g.id !== DIRECT_STORE_GAME_ID),
    [games]
  );

  const categories = useMemo(
    () => Array.from(new Set(categoryGames.map((g) => g.category).filter(Boolean))),
    [categoryGames]
  );

  // Quietly warm small WebP product images into browser/SW cache after initial paint
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const conn = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
    if (conn?.saveData) return;

    const urls = Array.from(
      new Set(
        games.flatMap((g) => [
          g.imageUrl,
          ...g.packages.map((p) => p.images?.[0]),
        ])
      )
    ).filter((u): u is string => Boolean(u && u.startsWith('/assets/products/')));

    if (urls.length === 0) return;

    let cancelled = false;
    const warmUp = () => {
      if (cancelled) return;
      urls.forEach((url, i) => {
        window.setTimeout(() => {
          if (cancelled) return;
          const img = new Image();
          img.decoding = 'async';
          img.src = url;
        }, i * 35);
      });
    };

    const ric = (window as Window & { requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number; cancelIdleCallback?: (id: number) => void }).requestIdleCallback;
    const cic = (window as Window & { cancelIdleCallback?: (id: number) => void }).cancelIdleCallback;

    if (typeof ric === 'function') {
      const id = ric(warmUp, { timeout: 1800 });
      return () => {
        cancelled = true;
        cic?.(id);
      };
    }
    const timer = window.setTimeout(warmUp, 700);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [games]);

  const filteredCategories = categories
    .map((category) => ({
      category,
      items: categoryGames.filter(
        (item) =>
          item.category === category &&
          (normalizedQuery === '' ||
            item.name.toLowerCase().includes(normalizedQuery) ||
            item.category.toLowerCase().includes(normalizedQuery) ||
            item.shortCode.toLowerCase().includes(normalizedQuery) ||
            item.packages.some(
              (p) =>
                p.name.toLowerCase().includes(normalizedQuery) ||
                (p.englishName || '').toLowerCase().includes(normalizedQuery) ||
                (p.sku || '').toLowerCase().includes(normalizedQuery)
            ))
      ),
    }))
    .filter((group) => group.items.length > 0);

  // Every saved & in-stock product appears directly on the Home Page
  const allStoreProducts = useMemo(() => {
    const items = games.flatMap((game) =>
      game.packages
        .filter((pkg) => {
          if (pkg.inStock === false) return false;
          if (!normalizedQuery) return true;
          return (
            pkg.name.toLowerCase().includes(normalizedQuery) ||
            (pkg.englishName || '').toLowerCase().includes(normalizedQuery) ||
            (pkg.sku || '').toLowerCase().includes(normalizedQuery) ||
            (pkg.description || '').toLowerCase().includes(normalizedQuery) ||
            game.name.toLowerCase().includes(normalizedQuery) ||
            game.category.toLowerCase().includes(normalizedQuery)
          );
        })
        .map((pkg) => ({ game, pkg }))
    );

    return items.sort((a, b) => {
      const pkgOrderA = typeof a.pkg.sortOrder === 'number' ? a.pkg.sortOrder : 10000;
      const pkgOrderB = typeof b.pkg.sortOrder === 'number' ? b.pkg.sortOrder : 10000;
      if (pkgOrderA !== pkgOrderB) return pkgOrderA - pkgOrderB;
      const gameOrderA = typeof a.game.sortOrder === 'number' ? a.game.sortOrder : 10000;
      const gameOrderB = typeof b.game.sortOrder === 'number' ? b.game.sortOrder : 10000;
      if (gameOrderA !== gameOrderB) return gameOrderA - gameOrderB;
      return a.pkg.id.localeCompare(b.pkg.id);
    });
  }, [games, normalizedQuery]);

  const displayedOrders =
    recentOrders.length > 0 ? recentOrders.slice(0, 5) : SAMPLE_RECENT_ORDERS;

  const storeActive = isStoreCurrentlyActive(storeSettings);
  const waUrl = formatWhatsAppUrl(storeSettings.whatsappNumber);
  const telegramUrl = safeExternalUrl(storeSettings.telegramLink);
  const androidApkUrl = safeExternalUrl(storeSettings.androidAppUrl);
  const adExternalUrl = safeExternalUrl(storeSettings.adLinkUrl);
  const helplinePhone = (storeSettings.helplineNumber || '').trim();
  const hasActiveAd = Boolean(
    storeSettings.adEnabled &&
      (storeSettings.adTitle?.trim() ||
        storeSettings.adSubtitle?.trim() ||
        storeSettings.adImageUrl?.trim())
  );

  const handleBannerAction = (targetValue: string) => {
    const clean = (targetValue || '').trim();
    if (/^https?:\/\//i.test(clean)) {
      const a = document.createElement('a');
      a.href = clean;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      a.click();
      return;
    }
    if (clean.startsWith('giveaway:')) {
      const mode = clean.slice('giveaway:'.length);
      if (mode === 'mystery_box' || mode === 'scratch_card' || mode === 'main') {
        onOpenSpin(mode);
        return;
      }
      onOpenSpin('main');
      return;
    }
    if (clean.startsWith('pkg:')) {
      const rest = clean.slice(4);
      const sepIdx = rest.indexOf('::');
      if (sepIdx > 0) {
        const gId = rest.slice(0, sepIdx);
        const pId = rest.slice(sepIdx + 2);
        const game = games.find((g) => g.id === gId);
        if (game) {
          onSelectGame(game, pId);
          return;
        }
      }
    }
    const target = games.find((g) => g.id === clean) || games[0];
    if (target) onSelectGame(target);
  };

  return (
    <div className="space-y-3 sm:space-y-4 pb-8">
      {/* Hero + Banner Split on Desktop, Stacked on Mobile */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-3 lg:gap-4 items-stretch">
        <div className="lg:col-span-5 min-w-0 relative overflow-hidden flex flex-col justify-between rounded-2xl px-3 py-2.5 sm:px-4 sm:py-3.5 bg-gradient-to-b from-[#E3F0FC]/80 via-[#EEF6FD]/55 to-transparent backdrop-blur-md text-center lg:text-left">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-10 left-1/2 -translate-x-1/2 lg:left-8 lg:translate-x-0 w-44 h-24 rounded-full bg-[#8CC0F2]/25 blur-2xl"
          />
          <div className="relative z-10">
            <h1 className="text-[18px] sm:text-[22px] font-bold text-[#0B2A4A] leading-snug [text-wrap:balance]">
              গেমিং টপ-আপ ও প্রোডাক্ট এখন আরও সহজ!
            </h1>
            <p className="mt-1 text-[11.5px] sm:text-xs text-[#4D6178] leading-snug line-clamp-1">
              ছবি ও বিবরণ দেখে পছন্দের প্রোডাক্ট বা গেমিং ডায়মন্ড অর্ডার করুন · ৩০ মিনিট মানি-ব্যাক।
            </p>
            <div className="mt-1.5 flex flex-wrap items-center justify-center lg:justify-start gap-1.5 text-[11px] font-semibold">
              <span className="relative flex w-2 h-2 items-center justify-center shrink-0">
                {storeActive && (
                  <span
                    aria-hidden="true"
                    className="live-dot-ring absolute inset-0 rounded-full bg-[#0F8A4D]"
                  />
                )}
                <span
                  className={`relative w-1.5 h-1.5 rounded-full ${
                    storeActive ? 'bg-[#0F8A4D]' : 'bg-[#D97706]'
                  }`}
                />
              </span>
              <span className={storeActive ? 'text-[#0F8A4D]' : 'text-[#B45309]'}>
                {storeActive ? 'অ্যাডমিন অনলাইন' : 'অ্যাডমিন অফলাইন / শিডিউলে'}
              </span>
              <span className="text-[#7E93A9]">·</span>
              <span className="text-[#1472D6] font-mono-num">
                {formatTime12h(storeSettings.activeStart)}–
                {formatTime12h(storeSettings.activeEnd)} ({storeSettings.slaMinutes}m)
              </span>
            </div>
          </div>

          <div className="relative z-10 mt-2.5">
            <Search className="w-4 h-4 text-[#7E93A9] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="প্রোডাক্ট, গেম বা SKU খুঁজুন..."
              aria-label="Search top-up services and products"
              className="w-full min-h-[38px] pl-9 pr-3.5 py-1.5 rounded-xl border border-[#CFE3F9]/85 bg-white/85 backdrop-blur-md text-xs sm:text-sm text-[#0B2A4A] placeholder:text-[#7E93A9] shadow-[0_4px_14px_rgba(20,114,214,0.08)] focus:outline-none focus:border-[#1E88E5] focus:bg-white focus:ring-2 focus:ring-[#1E88E5]/15 transition-all"
            />
          </div>
        </div>

        {/* Dynamic Banner Slider (Swipeable with Thumb Pull & Elastic Edge Feel) */}
        <div
          onPointerDown={handleBannerPointerDown}
          onPointerMove={handleBannerPointerMove}
          onPointerUp={handleBannerPointerEnd}
          onPointerCancel={handleBannerPointerEnd}
          onPointerLeave={handleBannerPointerEnd}
          className="lg:col-span-7 min-w-0 relative rounded-2xl overflow-hidden border border-[#CFE3F9] shadow-sm min-h-[150px] sm:min-h-[185px] bg-[#0B4A93] touch-pan-y select-none"
        >
          <div
            className={`flex h-full w-full will-change-transform ${
              isBannerDragging
                ? 'transition-none'
                : 'transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]'
            }`}
            style={{
              transform: `translate3d(calc(-${safeBannerIndex * 100}% + ${bannerDragOffset}px), 0, 0)`,
            }}
          >
            {activeBanners.map((banner) => {
              const showBannerImg =
                Boolean(banner.imageUrl?.trim()) && !failedBannerIds[banner.id];
              return (
                <div
                  key={banner.id}
                  role="button"
                  tabIndex={0}
                  aria-label={banner.title || 'Banner'}
                  onClick={() => {
                    if (bannerMovedRef.current) return;
                    handleBannerAction(banner.targetGameId);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      handleBannerAction(banner.targetGameId);
                    }
                  }}
                  className={
                    showBannerImg
                      ? 'w-full h-full shrink-0 relative overflow-hidden cursor-pointer bg-[#EEF6FE]'
                      : 'w-full h-full shrink-0 p-3.5 sm:p-5 flex flex-col justify-between relative overflow-hidden cursor-pointer'
                  }
                  style={
                    showBannerImg
                      ? undefined
                      : {
                          background: `linear-gradient(135deg, ${banner.from}, ${banner.to})`,
                        }
                  }
                >
                  {showBannerImg ? (
                    <img
                      src={banner.imageUrl}
                      alt={banner.title || 'BlueTopUp Banner'}
                      loading={banner.id === activeBanners[0]?.id ? 'eager' : 'lazy'}
                      decoding="async"
                      fetchPriority={banner.id === activeBanners[0]?.id ? 'high' : 'low'}
                      referrerPolicy="no-referrer"
                      onError={() =>
                        setFailedBannerIds((prev) => ({
                          ...prev,
                          [banner.id]: true,
                        }))
                      }
                      className="w-full h-full object-cover object-center block"
                    />
                  ) : (
                    <>
                      <div className="relative z-10 max-w-md">
                        <p className="text-[10px] sm:text-[11px] font-semibold text-[#CBE4FF] mb-0.5 sm:mb-1 drop-shadow-xs line-clamp-1">
                          {banner.subtitle}
                        </p>
                        <h2 className="text-base sm:text-2xl font-bold text-white leading-tight [text-wrap:balance] drop-shadow-xs line-clamp-2">
                          {banner.title}
                        </h2>
                      </div>
                      <div className="relative z-10 mt-2.5 sm:mt-3">
                        <span className="inline-flex items-center gap-1.5 min-h-[32px] sm:min-h-[36px] px-3 sm:px-4 py-1 sm:py-1.5 rounded-xl bg-white text-[#0B4A93] font-bold text-[11px] sm:text-xs hover:bg-[#EEF6FE] transition-colors shadow-sm">
                          <Sparkles className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-[#1472D6]" />
                          {banner.cta}
                        </span>
                      </div>
                    </>
                  )}
                </div>
              );
            })}
          </div>

          {activeBanners.length > 1 && (
            <div className="absolute bottom-3 right-4 flex items-center gap-1.5 z-10">
              {activeBanners.map((banner, idx) => (
                <button
                  key={banner.id}
                  type="button"
                  aria-label={`Show banner ${idx + 1}`}
                  onClick={() => setBannerIndex(idx)}
                  className={`h-2 rounded-full transition-all cursor-pointer ${
                    idx === safeBannerIndex
                      ? 'w-6 bg-white'
                      : 'w-2 bg-white/45 hover:bg-white/75'
                  }`}
                />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Support & Android App Quick Action Strip */}
      <section className="section-reveal grid grid-cols-3 gap-1.5 sm:gap-3" style={{ animationDelay: '60ms' }}>
        <a
          href={waUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="touch-press min-w-0 flex items-center gap-1.5 sm:gap-2.5 bg-white border border-[#D9E8F7] rounded-xl p-2 sm:p-2.5 shadow-xs hover:border-[#8CC0F2] text-left min-h-[46px]"
        >
          <div className="w-7 h-7 sm:w-9 sm:h-9 rounded-lg bg-[#EEF6FE] flex items-center justify-center shrink-0">
            <WhatsAppIcon className="w-4 h-4 sm:w-5 sm:h-5" />
          </div>
          <div className="min-w-0">
            <span className="block text-[10px] font-bold text-[#1472D6] truncate">
              WhatsApp
            </span>
            <span className="block text-[11px] sm:text-xs font-bold text-[#0B2A4A] truncate">
              Support
            </span>
          </div>
        </a>

        <button
          type="button"
          onClick={onOpenSupportModal}
          className="touch-press min-w-0 flex items-center gap-1.5 sm:gap-2.5 bg-white border border-[#D9E8F7] rounded-xl p-2 sm:p-2.5 shadow-xs hover:border-[#8CC0F2] text-left min-h-[46px] cursor-pointer"
        >
          <div className="w-7 h-7 sm:w-9 sm:h-9 rounded-lg bg-[#EEF6FE] flex items-center justify-center shrink-0">
            <TelegramIcon className="w-4 h-4 sm:w-5 sm:h-5" />
          </div>
          <div className="min-w-0">
            <span className="block text-[10px] font-bold text-[#1472D6] truncate">
              HelpLine
            </span>
            <span className="block text-[11px] sm:text-xs font-bold text-[#0B2A4A] truncate">
              Details
            </span>
          </div>
        </button>

        <button
          type="button"
          onClick={onOpenInstallModal}
          className="touch-press min-w-0 flex items-center gap-1.5 sm:gap-2.5 bg-white border border-[#D9E8F7] rounded-xl p-2 sm:p-2.5 shadow-xs hover:border-[#8CC0F2] text-left min-h-[46px] cursor-pointer"
        >
          <div className="w-7 h-7 sm:w-9 sm:h-9 rounded-lg bg-emerald-50 flex items-center justify-center shrink-0">
            <AndroidAppIcon className="w-4 h-4 sm:w-5 sm:h-5" />
          </div>
          <div className="min-w-0">
            <span className="block text-[10px] font-bold text-[#0F8A4D] truncate">
              {isAppInstalled ? 'App Active' : 'Mobile App'}
            </span>
            <span className="block text-[11px] sm:text-xs font-bold text-[#0B2A4A] truncate">
              {isAppInstalled
                ? 'Installed'
                : isAppInstallable
                  ? 'Install App'
                  : androidApkUrl
                    ? 'Download'
                    : 'Get App'}
            </span>
          </div>
        </button>
      </section>

      {/* Compact Home Page Android App Download Strip */}
      <section className="bg-gradient-to-r from-[#0B2A4A] via-[#103E73] to-[#1472D6] text-white rounded-xl px-3 py-2 sm:px-4 sm:py-2.5 shadow-xs flex items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-white/15 flex items-center justify-center shrink-0">
            <AndroidAppIcon className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <p className="text-[11px] sm:text-xs font-extrabold truncate">
              {storeSettings.androidAppTitle || 'BlueTopUp Android App'}
            </p>
            <p className="text-[10px] sm:text-[11px] text-[#CBE4FF] truncate">
              {storeSettings.androidAppNote ||
                'মোবাইল থেকে এক ক্লিকে অর্ডার করতে অ্যাপ ইনস্টল করুন'}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          {androidApkUrl ? (
            <a
              href={androidApkUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[34px] px-3 rounded-lg bg-[#0F8A4D] hover:bg-[#0B6F3D] text-white text-[11px] font-bold inline-flex items-center gap-1 shadow-xs transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              APK
            </a>
          ) : null}
          {isAppInstalled ? (
            <span className="min-h-[34px] px-3 rounded-lg bg-white/15 border border-white/25 text-white text-[11px] font-bold inline-flex items-center gap-1">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-300" />
              Installed
            </span>
          ) : (
            <button
              type="button"
              onClick={onOpenInstallModal}
              className="min-h-[34px] px-3 rounded-lg bg-white text-[#0B2A4A] hover:bg-[#EEF6FE] text-[11px] font-extrabold inline-flex items-center gap-1 cursor-pointer transition-colors"
            >
              {isAppInstallable ? (
                <Download className="w-3.5 h-3.5 text-[#0F8A4D]" />
              ) : (
                <Smartphone className="w-3.5 h-3.5 text-[#1472D6]" />
              )}
              {isAppInstallable ? 'Install Now' : androidApkUrl ? 'Guide' : 'Get App'}
            </button>
          )}
        </div>
      </section>

      {/* Big Eye-Catching Giveaway & Mini-Games Arena Showcase */}
      {(() => {
        const modeIds: SpinConfigId[] = ['main', 'mystery_box', 'scratch_card'];
        const liveModes = modeIds.filter((id) => spinConfigs[id]?.enabled);
        const primaryLaunchMode: SpinConfigId = liveModes[0] || 'main';

        const cardHighlights: Record<
          SpinConfigId,
          { badge: string; perk: string; cta: string; accent: string; badgeText: string }
        > = {
          main: {
            badge: 'SPIN & WIN',
            perk: 'মাত্র ৳৫ থেকে চাকা ঘুরিয়ে ডায়মন্ড ও বোনাস জিতুন',
            cta: 'স্পিন করুন',
            accent: 'from-[#1E88E5] to-[#0E5CB5] text-white',
            badgeText: 'text-[#1472D6]',
          },
          mystery_box: {
            badge: 'NO-LOSS BOX',
            perk: '১০০% ক্যাশব্যাক — প্রতিটি বক্সেই সর্বনিম্ন ৳৫ থেকে ৳৩০+',
            cta: 'বক্স খুলুন',
            accent: 'from-[#0F8A4D] to-[#059669] text-white',
            badgeText: 'text-[#0F8A4D]',
          },
          scratch_card: {
            badge: 'INSTANT CARD',
            perk: 'ঘষে জিতুন! কমপক্ষে ৳১০ ক্যাশব্যাক ও ১০০ ডায়মন্ড জ্যাকপট',
            cta: 'কার্ড ঘষুন',
            accent: 'from-[#0284C7] to-[#1D4ED8] text-white',
            badgeText: 'text-[#0284C7]',
          },
        };

        return (
          <section className="relative overflow-hidden bg-gradient-to-br from-[#EAF3FE] via-[#F7FBFF] to-[#DDECFD] text-[#0B2A4A] border border-[#B8D7F8] rounded-2xl sm:rounded-3xl p-3 sm:p-6 shadow-[0_14px_34px_rgba(20,114,214,0.12)]">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-20 -right-16 w-64 h-64 rounded-full bg-[#60A5FA]/20 blur-2xl"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -bottom-24 -left-16 w-64 h-64 rounded-full bg-[#1472D6]/15 blur-2xl"
            />

            {/* Header Row — keeps desktop horizontal layout on mobile (proportionally scaled) */}
            <div className="relative z-10 flex items-center justify-between gap-2 sm:gap-4">
              <div className="flex items-center gap-2 sm:gap-3.5 min-w-0">
                <div className="w-9 h-9 sm:w-14 sm:h-14 rounded-xl sm:rounded-2xl bg-gradient-to-br from-[#1E88E5] to-[#0E5CB5] text-white flex items-center justify-center shrink-0 shadow-[0_6px_14px_rgba(20,114,214,0.25)]">
                  <Trophy className="w-4.5 h-4.5 sm:w-7 sm:h-7" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 sm:gap-2 mb-0.5">
                    <span className="inline-flex items-center gap-1 text-[9px] sm:text-[11px] font-extrabold uppercase tracking-wider text-[#1472D6] truncate">
                      <Sparkles className="w-2.5 h-2.5 sm:w-3.5 sm:h-3.5 text-[#1E88E5] shrink-0" />
                      <span className="truncate">Giveaway Arena</span>
                    </span>
                    {liveModes.length > 0 && (
                      <span className="text-[9px] sm:text-[11px] font-extrabold text-[#0F8A4D] shrink-0">
                        · {liveModes.length}টি LIVE
                      </span>
                    )}
                  </div>
                  <h2 className="text-[12.5px] sm:text-2xl font-extrabold text-[#0B2A4A] leading-tight line-clamp-1 sm:line-clamp-none">
                    স্পিন, মিস্ট্রি বক্স ও স্ক্র্যাচ কার্ডে গিভঅ্যাওয়ে!
                  </h2>
                  <p className="text-[10px] sm:text-sm text-[#4D6178] mt-0.5 leading-snug line-clamp-1 sm:line-clamp-none">
                    লগ ইন ছাড়াই ফ্রি ডেমো খেলুন — জিতলে আসল টাকা সাথে সাথে ওয়ালেটে!
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => onOpenSpin(primaryLaunchMode)}
                className="touch-press light-sheen-btn min-h-[34px] sm:min-h-[46px] px-2.5 sm:px-6 rounded-xl sm:rounded-2xl bg-gradient-to-r from-[#1E88E5] to-[#1472D6] hover:from-[#1472D6] hover:to-[#0E5CB5] text-white text-[10px] sm:text-sm font-extrabold inline-flex items-center justify-center gap-1 sm:gap-2 shrink-0 shadow-[0_6px_16px_rgba(20,114,214,0.25)] cursor-pointer whitespace-nowrap"
              >
                <Gift className="w-3 h-3 sm:w-4 sm:h-4 shrink-0 giveaway-float-slow" />
                <span>{liveModes.length > 0 ? 'ফ্রি ডেমো / খেলুন' : 'দেখুন'}</span>
                <ChevronRight className="w-3 h-3 sm:w-4 sm:h-4 shrink-0" />
              </button>
            </div>

            {/* 3-Column Card Grid — stays 3-up on mobile exactly like desktop */}
            <div className="relative z-10 grid grid-cols-3 gap-1.5 sm:gap-3 mt-3 sm:mt-5">
              {modeIds.map((mode) => {
                const cfg = spinConfigs[mode] || DEFAULT_SPIN_CONFIGS[mode];
                const meta = SPIN_MODE_META[mode];
                const ui = cardHighlights[mode];
                const topPrize = [...cfg.prizes]
                  .filter((p) => p.type !== 'empty' && p.cashValue > 0)
                  .sort((a, b) => b.cashValue - a.cashValue)[0];

                return (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => onOpenSpin(mode)}
                    className="touch-press group min-w-0 text-left rounded-xl sm:rounded-2xl bg-white/95 hover:bg-white border border-[#CFE3F9] hover:border-[#1472D6] p-2 sm:p-4 flex flex-col justify-between gap-1.5 sm:gap-3 shadow-[0_4px_14px_rgba(20,114,214,0.06)] hover:shadow-[0_10px_24px_rgba(20,114,214,0.14)] cursor-pointer"
                  >
                    <div className="space-y-1 sm:space-y-2 min-w-0">
                      <div className="flex items-center justify-between gap-1">
                        <span className={`text-[8px] sm:text-[10px] font-extrabold tracking-wide uppercase truncate ${ui.badgeText}`}>
                          {ui.badge}
                        </span>
                        <span
                          className={`text-[8px] sm:text-[10px] font-extrabold shrink-0 ${
                            cfg.enabled ? 'text-[#0F8A4D]' : 'text-[#526A84]'
                          }`}
                        >
                          {cfg.enabled ? 'LIVE' : 'বন্ধ'}
                        </span>
                      </div>

                      <div className="flex items-center gap-1.5 sm:gap-2.5 min-w-0">
                        <div
                          className={`w-7 h-7 sm:w-10 sm:h-10 rounded-lg sm:rounded-xl bg-gradient-to-br ${ui.accent} flex items-center justify-center shrink-0 shadow-xs`}
                        >
                          {mode === 'mystery_box' ? (
                            <Package className="w-3.5 h-3.5 sm:w-5 sm:h-5" />
                          ) : mode === 'scratch_card' ? (
                            <Sparkles className="w-3.5 h-3.5 sm:w-5 sm:h-5" />
                          ) : (
                            <Gift className="w-3.5 h-3.5 sm:w-5 sm:h-5" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <h3 className="text-[10.5px] sm:text-base font-extrabold text-[#0B2A4A] truncate leading-tight">
                            {meta.name}
                          </h3>
                          <p className="text-[9.5px] sm:text-xs font-mono-num font-bold text-[#1472D6] truncate">
                            ৳{cfg.spinCost}
                          </p>
                        </div>
                      </div>

                      <p className="text-[9px] sm:text-xs text-[#4D6178] leading-snug line-clamp-2">
                        {ui.perk}
                      </p>
                    </div>

                    <div className="pt-1.5 sm:pt-2.5 border-t border-[#E6F0FB] flex items-center justify-between gap-1 text-[9.5px] sm:text-xs">
                      <span className="text-[#526A84] truncate">
                        {topPrize ? topPrize.label : 'দারুণ প্রাইজ'}
                      </span>
                      <span className="inline-flex items-center gap-0.5 font-extrabold text-[#1472D6] group-hover:translate-x-0.5 transition-transform shrink-0">
                        <span className="hidden sm:inline">{cfg.enabled ? ui.cta : 'দেখুন'}</span>
                        <ChevronRight className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        );
      })()}

      {/* Admin Promotional / Sponsored Ad Slot (When Enabled from Admin Ads Panel) */}
      {hasActiveAd && (
        <section className="bg-white border border-[#CFE3F9] rounded-2xl overflow-hidden shadow-xs">
          <div className="grid grid-cols-1 md:grid-cols-12 items-center">
            {storeSettings.adImageUrl && !adImgFailed && (
              <div className="md:col-span-5 h-44 md:h-52 bg-[#EEF6FE] overflow-hidden">
                <img
                  src={storeSettings.adImageUrl}
                  alt={storeSettings.adTitle || 'Sponsored promotion'}
                  loading="lazy"
                  decoding="async"
                  referrerPolicy="no-referrer"
                  onError={() => setAdImgFailed(true)}
                  className="w-full h-full object-cover"
                />
              </div>
            )}
            <div
              className={`${
                storeSettings.adImageUrl && !adImgFailed
                  ? 'md:col-span-7'
                  : 'md:col-span-12'
              } min-w-0 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4`}
            >
              <div className="min-w-0 space-y-1">
                <p className="text-[11px] font-bold text-[#1472D6] flex items-center gap-1.5">
                  <Megaphone className="w-3.5 h-3.5" />
                  <span>Sponsored · বিশেষ বিজ্ঞাপন</span>
                </p>
                {storeSettings.adTitle && (
                  <h2 className="text-base sm:text-lg font-extrabold text-[#0B2A4A] leading-snug">
                    {storeSettings.adTitle}
                  </h2>
                )}
                {storeSettings.adSubtitle && (
                  <p className="text-xs sm:text-sm text-[#526A84] leading-relaxed">
                    {storeSettings.adSubtitle}
                  </p>
                )}
              </div>

              {adExternalUrl ? (
                <a
                  href={adExternalUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[44px] px-5 rounded-xl bg-[#1472D6] hover:bg-[#0E5CB5] text-white text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 shrink-0 shadow-xs transition-colors"
                >
                  <span>{storeSettings.adCtaText || 'দেখুন / অর্ডার করুন'}</span>
                  <ExternalLink className="w-4 h-4" />
                </a>
              ) : allStoreProducts[0] ? (
                <button
                  type="button"
                  onClick={() =>
                    onSelectGame(allStoreProducts[0].game, allStoreProducts[0].pkg.id)
                  }
                  className="min-h-[44px] px-5 rounded-xl bg-[#1472D6] hover:bg-[#0E5CB5] text-white text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 shrink-0 shadow-xs transition-colors cursor-pointer"
                >
                  <span>{storeSettings.adCtaText || 'অর্ডার করুন'}</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              ) : null}
            </div>
          </div>
        </section>
      )}

      {/* Every Saved Product Directly on Home Page (No Category Required) */}
      {allStoreProducts.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-baseline justify-between">
            <h2 className="text-base sm:text-lg font-bold text-[#0B2A4A]">
              সকল প্রোডাক্ট ও টপ-আপ অফার
            </h2>
            <span className="text-xs text-[#526A84] tabular-nums">
              {allStoreProducts.length}টি প্রোডাক্ট
            </span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5 sm:gap-4">
            {allStoreProducts.map(({ game, pkg }, idx) => {
              const hasDiscount =
                typeof pkg.originalPrice === 'number' && pkg.originalPrice > pkg.price;
              const discountPct = hasDiscount
                ? Math.round(
                    ((pkg.originalPrice! - pkg.price) / pkg.originalPrice!) * 100
                  )
                : 0;
              return (
                <Product3DCard key={`${game.id}-${pkg.id}`} index={idx}>
                  <button
                    type="button"
                    onClick={() => onSelectGame(game, pkg.id)}
                    className="group w-full h-full min-w-0 bg-white border border-[#D9E8F7] rounded-2xl overflow-hidden text-left shadow-xs hover:border-[#4F9DE8] hover:shadow-[0_14px_28px_rgba(20,114,214,0.14)] transition-all cursor-pointer flex flex-col"
                  >
                    <div className="relative w-full aspect-[4/3] bg-[#EEF6FE] overflow-hidden">
                      <ProductCoverImage
                        src={pkg.images?.[0] || game.imageUrl}
                        alt={pkg.name}
                        shortCode={game.shortCode}
                        from={game.gradientFrom}
                        to={game.gradientTo}
                        priority={idx < 4}
                      />
                      {discountPct > 0 && (
                        <span className="absolute top-2 right-2 px-2 py-0.5 rounded-lg bg-[#0F8A4D] text-white font-mono-num text-[11px] font-bold shadow-xs">
                          -{discountPct}%
                        </span>
                      )}
                    </div>
                    <div className="p-2.5 sm:p-3 flex-1 flex flex-col justify-between gap-2">
                      <div>
                        {(pkg.isFlashSale || pkg.offerBadge) && (
                          <p className="text-[11px] font-semibold text-[#1472D6] truncate">
                            {pkg.isFlashSale
                              ? 'Flash Sale'
                              : pkg.offerBadge}
                          </p>
                        )}
                        <h3 className="text-xs sm:text-sm font-bold text-[#0B2A4A] leading-snug line-clamp-2 mt-0.5">
                          {pkg.name}
                        </h3>
                        {(pkg.description || pkg.englishName || pkg.specLabel) && (
                          <p className="text-[11px] text-[#526A84] line-clamp-1 mt-0.5">
                            {pkg.specLabel || pkg.englishName || pkg.description}
                          </p>
                        )}
                      </div>
                      <div className="flex items-baseline justify-between gap-2 pt-1 border-t border-[#F0F6FC]">
                        <div className="flex items-baseline gap-1.5">
                          <span className="font-mono-num text-sm font-extrabold text-[#1472D6]">
                            ৳{pkg.price}
                          </span>
                          {hasDiscount && (
                            <span className="font-mono-num text-[11px] text-[#7E93A9] line-through">
                              ৳{pkg.originalPrice}
                            </span>
                          )}
                        </div>
                        {typeof pkg.stockCount === 'number' && pkg.stockCount <= 5 && (
                          <span className="text-[10px] font-bold text-[#B45309] tabular-nums">
                            {pkg.stockCount} left
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                </Product3DCard>
              );
            })}
          </div>
        </section>
      )}

      {/* Categorized Games Catalog (Optional Services) */}
      <section className="space-y-6">
        {filteredCategories.length === 0 && allStoreProducts.length === 0 ? (
          <div className="bg-white border border-[#D9E8F7] rounded-2xl p-8 text-center">
            <p className="text-sm font-semibold text-[#0B2A4A]">
              No matching products found for &ldquo;{searchQuery}&rdquo;
            </p>
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="mt-3 text-xs font-bold text-[#1472D6] hover:underline cursor-pointer"
            >
              Clear Search
            </button>
          </div>
        ) : (
          filteredCategories.map(({ category, items }) => (
            <div key={category}>
              <div className="flex items-baseline justify-between mb-3">
                <h2 className="text-base sm:text-lg font-bold text-[#0B2A4A]">
                  {category}
                </h2>
                <span className="text-xs text-[#526A84] tabular-nums">
                  {items.length} services
                </span>
              </div>
              <div className="grid grid-cols-3 sm:grid-cols-3 lg:grid-cols-6 gap-2 sm:gap-4">
                {items.map((game, idx) => (
                  <Product3DCard key={game.id} index={idx}>
                    <button
                      type="button"
                      onClick={() => onSelectGame(game)}
                      className="group w-full h-full min-w-0 bg-white border border-[#D9E8F7] rounded-2xl p-2 sm:p-2.5 text-center shadow-xs hover:border-[#4F9DE8] hover:shadow-[0_14px_28px_rgba(20,114,214,0.14)] transition-all cursor-pointer flex flex-col items-center"
                    >
                      <div className="w-full aspect-square rounded-xl overflow-hidden bg-[#EEF6FE]">
                        <GameTileArt
                          shortCode={game.shortCode}
                          from={game.gradientFrom}
                          to={game.gradientTo}
                          imageUrl={game.imageUrl}
                        />
                      </div>
                      <span className="mt-2 text-xs sm:text-[13px] font-bold text-[#0B2A4A] leading-snug line-clamp-2">
                        {game.name}
                      </span>
                    </button>
                  </Product3DCard>
                ))}
              </div>
            </div>
          ))
        )}
      </section>

      {/* Dedicated Android App Showcase Card */}
      <section className="bg-white border border-[#D9E8F7] rounded-2xl p-5 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-start sm:items-center gap-3.5 min-w-0">
          <div className="w-13 h-13 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center justify-center shrink-0">
            <AndroidAppIcon className="w-8 h-8" />
          </div>
          <div className="min-w-0">
            <h2 className="text-base font-extrabold text-[#0B2A4A]">
              {storeSettings.androidAppTitle || 'BlueTopUp Android App'}
            </h2>
            <p className="text-xs sm:text-sm text-[#526A84] mt-0.5 leading-relaxed">
              {storeSettings.androidAppNote ||
                'দ্রুত অর্ডার, ওয়ালেট ট্র্যাকিং ও লাইভ নোটিফিকেশন পেতে আমাদের অ্যান্ড্রয়েড অ্যাপ ব্যবহার করুন।'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {androidApkUrl && (
            <a
              href={androidApkUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#0F8A4D] hover:bg-[#0B6F3D] text-white font-bold text-xs sm:text-sm inline-flex items-center gap-2 shadow-xs transition-colors"
            >
              <Download className="w-4 h-4" />
              Download Android App
            </a>
          )}
          {isAppInstalled ? (
            <span className="min-h-[44px] px-4 py-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-[#0F8A4D] font-bold text-xs sm:text-sm inline-flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4" />
              অ্যাপ ইনস্টল করা আছে
            </span>
          ) : (
            <button
              type="button"
              onClick={onOpenInstallModal}
              className={`min-h-[44px] px-4 py-2.5 rounded-xl font-bold text-xs sm:text-sm inline-flex items-center gap-2 transition-colors cursor-pointer ${
                androidApkUrl
                  ? 'bg-[#EEF6FE] border border-[#CFE3F9] text-[#1472D6] hover:bg-[#E1EFFD]'
                  : 'bg-[#1472D6] hover:bg-[#0E5CB5] text-white shadow-xs'
              }`}
            >
              {isAppInstallable ? (
                <Download className="w-4 h-4" />
              ) : (
                <Smartphone className="w-4 h-4" />
              )}
              {isAppInstallable
                ? 'Install BlueTopUp App'
                : androidApkUrl
                  ? 'Add to Home Screen'
                  : 'Install Android App'}
            </button>
          )}
        </div>
      </section>

      {/* Customer Reviews from Firebase */}
      <CustomerReviewsSection
        reviews={reviews}
        games={games}
        currentUserId={currentUserId}
        isAccountComplete={isAccountComplete}
        isSubmitting={isSubmittingReview}
        onRequireSignIn={onRequireSignIn}
        onSubmitReview={onSubmitReview}
        onDeleteOwnReview={onDeleteOwnReview}
      />

      {/* Latest Orders + Storefront Notice & Contact */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-6 items-start">
        <div className="lg:col-span-6 min-w-0">
          <h2 className="text-base sm:text-lg font-bold text-[#0B2A4A] mb-3">
            Latest 5 Orders
          </h2>
          <div className="bg-white border border-[#D9E8F7] rounded-2xl divide-y divide-[#EEF6FE] shadow-xs">
            {displayedOrders.map((order) => {
              const isDone = order.status === 'completed';
              return (
                <div
                  key={order.id}
                  className="px-4 py-3.5 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-full bg-gradient-to-br from-[#4F9DE8] to-[#1472D6] text-white font-bold text-sm flex items-center justify-center shrink-0">
                      {order.displayHandle.slice(0, 1).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-[#0B2A4A] truncate">
                        {order.displayHandle}
                      </p>
                      <p className="text-xs text-[#526A84] truncate tabular-nums">
                        {order.packageSummary}
                      </p>
                    </div>
                  </div>
                  <div
                    className={`inline-flex items-center gap-1.5 text-xs font-bold shrink-0 ${
                      isDone ? 'text-[#0F8A4D]' : 'text-[#B45309]'
                    }`}
                  >
                    {isDone ? (
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                    ) : (
                      <Clock className="w-4 h-4 shrink-0" />
                    )}
                    <span className="capitalize">{order.status}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Storefront Info & HelpLine */}
        <div className="lg:col-span-6 min-w-0 bg-white border border-[#D9E8F7] rounded-2xl p-4 sm:p-5 shadow-xs">
          <div className="text-center mb-4">
            <div className="flex justify-center mb-2">
              <BrandWordmark />
            </div>
            <p className="text-xs sm:text-sm text-[#526A84] leading-relaxed">
              Free Fire BD Server TopUp · Escrow Money-Back Wallet
            </p>
          </div>

          <p className="text-xs text-center text-[#526A84] mb-5 leading-relaxed bg-[#F5FAFF] rounded-xl p-3 border border-[#E3EEF9]">
            <strong className="text-[#0B2A4A]">নিরাপত্তা নীতি:</strong> আমরা কখনোই গেমের পাসওয়ার্ড চাই না। নির্ধারিত {storeSettings.slaMinutes} মিনিটের মধ্যে ডেলিভারি না হলে অটোমেটিক মানি-ব্যাক পাবেন।
          </p>

          <h3 className="text-sm font-bold text-[#0B2A4A] mb-3">Contact HelpLine</h3>
          <div className="space-y-2.5">
            <a
              href={waUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full min-h-[48px] px-3 sm:px-3.5 py-2.5 rounded-xl bg-[#F5FAFF] border border-[#D9E8F7] hover:bg-[#EEF6FE] flex items-center justify-between gap-2 transition-colors"
            >
              <span className="flex items-center gap-2 min-w-0 text-xs sm:text-sm font-semibold text-[#0B2A4A]">
                <WhatsAppIcon className="w-5 h-5 shrink-0" />
                <span className="truncate">WhatsApp HelpLine</span>
              </span>
              <span className="flex items-center gap-1 text-xs text-[#526A84] font-mono-num min-w-0 shrink-0 max-w-[48%]">
                <span className="truncate">{storeSettings.whatsappNumber}</span>
                <ChevronRight className="w-4 h-4 shrink-0" />
              </span>
            </a>

            {telegramUrl && (
              <a
                href={telegramUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full min-h-[48px] px-3 sm:px-3.5 py-2.5 rounded-xl bg-[#F5FAFF] border border-[#D9E8F7] hover:bg-[#EEF6FE] flex items-center justify-between gap-2 transition-colors"
              >
                <span className="flex items-center gap-2 min-w-0 text-xs sm:text-sm font-semibold text-[#0B2A4A]">
                  <TelegramIcon className="w-5 h-5 shrink-0" />
                  <span className="truncate">Telegram Support</span>
                </span>
                <span className="flex items-center gap-1 text-xs text-[#1472D6] font-semibold shrink-0">
                  Open Channel
                  <ChevronRight className="w-4 h-4 shrink-0" />
                </span>
              </a>
            )}

            <button
              type="button"
              onClick={onOpenSupportModal}
              className="w-full min-h-[48px] px-3 sm:px-3.5 py-2.5 rounded-xl bg-[#F5FAFF] border border-[#D9E8F7] hover:bg-[#EEF6FE] flex items-center justify-between gap-2 transition-colors cursor-pointer"
            >
              <span className="flex items-center gap-2 min-w-0 text-xs sm:text-sm font-semibold text-[#0B2A4A]">
                <PhoneCall className="w-5 h-5 text-[#1472D6] shrink-0" />
                <span className="truncate">Payment Numbers &amp; Helpline</span>
              </span>
              <span className="flex items-center gap-1 text-xs text-[#526A84] font-mono-num min-w-0 shrink-0 max-w-[46%]">
                <span className="truncate">
                  {helplinePhone ||
                    `${formatTime12h(storeSettings.activeStart)} – ${formatTime12h(storeSettings.activeEnd)}`}
                </span>
                <ChevronRight className="w-4 h-4 shrink-0" />
              </span>
            </button>
          </div>

          <div className="mt-5 pt-4 border-t border-[#E3EEF9] text-center text-xs text-[#526A84]">
            © 2026 BlueTopUp · All Rights Reserved
          </div>
        </div>
      </section>
    </div>
  );
};
