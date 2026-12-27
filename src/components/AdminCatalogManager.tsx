import React, { useRef, useState } from 'react';
import {
  Gamepad2,
  Image as ImageIcon,
  Pencil,
  Plus,
  Save,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { BANNERS, DEFAULT_GAMES } from '../data/catalog';
import type { CatalogGame, GameItem, HomeBanner } from '../types';
import { compressGalleryImage, isValidImageSrc } from '../utils/imageUpload';

interface AdminCatalogManagerProps {
  games: CatalogGame[];
  effectiveGames: GameItem[];
  banners: HomeBanner[];
  isProcessing: boolean;
  sectionMode?: 'all' | 'banners-only' | 'games-only';
  onSaveGame: (game: Omit<CatalogGame, 'updatedAt'>) => Promise<void>;
  onDeleteGame: (gameId: string) => Promise<void>;
  onSeedDefaultGames: () => Promise<void>;
  onSaveBanner: (banner: Omit<HomeBanner, 'updatedAt'>) => Promise<void>;
  onDeleteBanner: (bannerId: string) => Promise<void>;
  onSeedDefaultBanners: () => Promise<void>;
}

const COLOR_PRESETS: Array<{ label: string; from: string; to: string }> = [
  { label: 'Ocean Blue', from: '#1E88E5', to: '#0B4A93' },
  { label: 'Amber Gold', from: '#F59E0B', to: '#D97706' },
  { label: 'Indigo', from: '#6366F1', to: '#4338CA' },
  { label: 'Flame Orange', from: '#F97316', to: '#C2410C' },
  { label: 'Teal Mint', from: '#14B8A6', to: '#0F766E' },
  { label: 'Royal Navy', from: '#1472D6', to: '#0B2A4A' },
];

export const AdminCatalogManager: React.FC<AdminCatalogManagerProps> = ({
  games,
  effectiveGames,
  banners,
  isProcessing,
  sectionMode = 'all',
  onSaveGame,
  onDeleteGame,
  onSeedDefaultGames,
  onSaveBanner,
  onDeleteBanner,
  onSeedDefaultBanners,
}) => {
  // Game Form State
  const [editingGameId, setEditingGameId] = useState<string | null>(null);
  const [gameName, setGameName] = useState('');
  const [gameCategory, setGameCategory] = useState('Free Fire');
  const [gameShortCode, setGameShortCode] = useState('FF');
  const [inputLabel, setInputLabel] = useState('Free Fire Player ID (UID)');
  const [inputPlaceholder, setInputPlaceholder] = useState('Enter Player ID / UID');
  const [requiresUidCheck, setRequiresUidCheck] = useState(true);
  const [gradientFrom, setGradientFrom] = useState('#1E88E5');
  const [gradientTo, setGradientTo] = useState('#0B4A93');
  const [gameImageUrl, setGameImageUrl] = useState('');
  const gameImgFileRef = useRef<HTMLInputElement | null>(null);
  const [rules, setRules] = useState(
    'শুধুমাত্র বাংলাদেশ (BD) সার্ভারের সঠিক Player ID দিন। কোনো পাসওয়ার্ড লাগবে না।'
  );
  const [gameSortOrder, setGameSortOrder] = useState('70');

  // Banner Form State
  const [editingBannerId, setEditingBannerId] = useState<string | null>(null);
  const [bannerTitle, setBannerTitle] = useState('');
  const [bannerSubtitle, setBannerSubtitle] = useState('');
  const [bannerCta, setBannerCta] = useState('Order Now');
  const [bannerFrom, setBannerFrom] = useState('#1E88E5');
  const [bannerTo, setBannerTo] = useState('#0A3A73');
  const [bannerImageUrl, setBannerImageUrl] = useState('');
  const bannerImgFileRef = useRef<HTMLInputElement | null>(null);
  const [bannerTargetGameId, setBannerTargetGameId] = useState(
    effectiveGames[0]?.id || 'ff-uid-topup'
  );
  const [bannerCustomLink, setBannerCustomLink] = useState('');
  const [bannerSortOrder, setBannerSortOrder] = useState('40');

  const displayGames = games.length > 0 ? games : DEFAULT_GAMES;
  const displayBanners = banners.length > 0 ? banners : BANNERS;

  const existingCategories = Array.from(
    new Set(['Free Fire', 'Vouchers', ...displayGames.map((g) => g.category)])
  );

  const resetGameForm = () => {
    setEditingGameId(null);
    setGameName('');
    setGameCategory('Free Fire');
    setGameShortCode('FF');
    setInputLabel('Free Fire Player ID (UID)');
    setInputPlaceholder('Enter Player ID / UID');
    setRequiresUidCheck(true);
    setGradientFrom('#1E88E5');
    setGradientTo('#0B4A93');
    setGameImageUrl('');
    setRules('শুধুমাত্র বাংলাদেশ (BD) সার্ভারের সঠিক Player ID দিন। কোনো পাসওয়ার্ড লাগবে না।');
    setGameSortOrder(String((displayGames.length + 1) * 10));
  };

  const handleEditGame = (g: CatalogGame) => {
    setEditingGameId(g.id);
    setGameName(g.name);
    setGameCategory(g.category);
    setGameShortCode(g.shortCode);
    setInputLabel(g.inputLabel);
    setInputPlaceholder(g.inputPlaceholder);
    setRequiresUidCheck(g.requiresUidCheck);
    setGradientFrom(g.gradientFrom);
    setGradientTo(g.gradientTo);
    setGameImageUrl(g.imageUrl || '');
    setRules(g.rules);
    setGameSortOrder(String(g.sortOrder));
  };

  const handleSubmitGame = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = gameName.trim().slice(0, 80);
    const cleanCat = gameCategory.trim().slice(0, 48) || 'Free Fire';
    const cleanCode = gameShortCode.trim().toUpperCase().slice(0, 6) || 'GM';
    if (!cleanName) return;

    const id =
      editingGameId ||
      `game_${cleanName
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '_')
        .replace(/^_+|_+$/g, '')
        .slice(0, 24) || 'item'}_${Date.now().toString(36)}`;

    await onSaveGame({
      id,
      name: cleanName,
      category: cleanCat,
      shortCode: cleanCode,
      inputLabel: inputLabel.trim().slice(0, 80) || 'Player ID / UID',
      inputPlaceholder: inputPlaceholder.trim().slice(0, 100) || 'Enter ID',
      requiresUidCheck,
      gradientFrom: /^#[0-9A-Fa-f]{6}$/.test(gradientFrom) ? gradientFrom : '#1E88E5',
      gradientTo: /^#[0-9A-Fa-f]{6}$/.test(gradientTo) ? gradientTo : '#0B4A93',
      imageUrl: isValidImageSrc(gameImageUrl) ? gameImageUrl.trim() : '',
      rules: rules.trim().slice(0, 240),
      sortOrder: Math.min(10000, Math.max(0, Math.round(Number(gameSortOrder) || 100))),
    });
    resetGameForm();
  };

  const resetBannerForm = () => {
    setEditingBannerId(null);
    setBannerTitle('');
    setBannerSubtitle('');
    setBannerCta('Order Now');
    setBannerFrom('#1E88E5');
    setBannerTo('#0A3A73');
    setBannerImageUrl('');
    setBannerTargetGameId(effectiveGames[0]?.id || 'ff-uid-topup');
    setBannerCustomLink('');
    setBannerSortOrder(String((displayBanners.length + 1) * 10));
  };

  const handleEditBanner = (b: HomeBanner) => {
    setEditingBannerId(b.id);
    setBannerTitle(b.title);
    setBannerSubtitle(b.subtitle);
    setBannerCta(b.cta);
    setBannerFrom(b.from);
    setBannerTo(b.to);
    setBannerImageUrl(b.imageUrl || '');
    if (/^https?:\/\//i.test(b.targetGameId || '')) {
      setBannerTargetGameId('__custom_url__');
      setBannerCustomLink(b.targetGameId);
    } else {
      setBannerTargetGameId(b.targetGameId);
      setBannerCustomLink('');
    }
    setBannerSortOrder(String(b.sortOrder));
  };

  const handleSubmitBanner = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanImageUrl = isValidImageSrc(bannerImageUrl)
      ? bannerImageUrl.trim()
      : '';
    const cleanTitle =
      bannerTitle.trim().slice(0, 80) || (cleanImageUrl ? 'Banner' : '');
    if (!cleanTitle) return;

    const id = editingBannerId || `ban_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const customTrim = bannerCustomLink.trim().slice(0, 128);
    const resolvedTarget =
      bannerTargetGameId === '__custom_url__'
        ? /^https?:\/\//i.test(customTrim)
          ? customTrim
          : effectiveGames[0]?.id || 'ff-uid-topup'
        : (bannerTargetGameId || effectiveGames[0]?.id || 'ff-uid-topup').slice(0, 128);

    await onSaveBanner({
      id,
      title: cleanTitle,
      subtitle: cleanImageUrl ? '' : bannerSubtitle.trim().slice(0, 120),
      cta: bannerCta.trim().slice(0, 40) || 'Order Now',
      from: /^#[0-9A-Fa-f]{6}$/.test(bannerFrom) ? bannerFrom : '#1E88E5',
      to: /^#[0-9A-Fa-f]{6}$/.test(bannerTo) ? bannerTo : '#0A3A73',
      ...(cleanImageUrl ? { imageUrl: cleanImageUrl } : {}),
      targetGameId: resolvedTarget,
      sortOrder: Math.min(10000, Math.max(0, Math.round(Number(bannerSortOrder) || 10))),
    });
    resetBannerForm();
  };

  return (
    <div className="space-y-6">
      {/* SECTION A: HOME SLIDER BANNERS */}
      {sectionMode !== 'games-only' && (
      <div className="space-y-4">
        {banners.length === 0 && (
          <div className="bg-[#EEF6FE] border border-[#CFE3F9] rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <p className="text-sm font-bold text-[#0B2A4A]">
                হোম ব্যানারগুলো ডিফল্ট মোডে চলছে
              </p>
              <p className="text-xs text-[#526A84]">
                ব্যানার এডিট বা ডিলিট করতে ডিফল্ট ব্যানার ডাটাবেসে চালু করুন অথবা সরাসরি নতুন ব্যানার যোগ করুন।
              </p>
            </div>
            <button
              type="button"
              disabled={isProcessing}
              onClick={onSeedDefaultBanners}
              className="min-h-[40px] px-4 rounded-xl bg-[#1472D6] hover:bg-[#0E5CB5] text-white text-xs font-bold shrink-0 cursor-pointer"
            >
              ডিফল্ট ব্যানার চালু করুন
            </button>
          </div>
        )}

        <form
          onSubmit={handleSubmitBanner}
          className="bg-white border border-[#D9E8F7] rounded-2xl p-5 shadow-xs space-y-4"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-[#0B2A4A] flex items-center gap-2">
              <ImageIcon className="w-4 h-4 text-[#1472D6]" />
              {editingBannerId ? 'হোম ব্যানার এডিট করুন' : 'নতুন হোম ব্যানার যোগ করুন'}
            </h2>
            {editingBannerId && (
              <button
                type="button"
                onClick={resetBannerForm}
                className="text-xs font-bold text-[#526A84] hover:text-[#0B2A4A] cursor-pointer"
              >
                Cancel Edit
              </button>
            )}
          </div>

          <div className="rounded-xl bg-[#EEF6FE] border border-[#CFE3F9] px-3.5 py-2 text-[11px] text-[#0B4A93]">
            ছবি দিলে হোম পেজে শুধুই আপনার পরিষ্কার ছবিটি দেখাবে—উপরে কোনো আলাদা লেখা বা ঝাপসা লেয়ার বসবে না। (ছবি ছাড়া ব্যানার দিতে চাইলে নিচে Title লিখুন।)
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-[#0B2A4A] mb-1">
                ব্যানারের মূল শিরোনাম (Title — ছবি দিলে ঐচ্ছিক)
              </label>
              <input
                type="text"
                required={!isValidImageSrc(bannerImageUrl)}
                maxLength={80}
                value={bannerTitle}
                onChange={(e) => setBannerTitle(e.target.value)}
                placeholder="যেমন: Eid Mega Diamond Offer!"
                className="w-full min-h-[42px] px-3 rounded-xl bg-[#F5FAFF] border border-[#D9E8F7] text-xs font-bold text-[#0B2A4A]"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-[#0B2A4A] mb-1">
                সাব-টাইটেল (Subtitle — ছবি দিলে দেখাবে না)
              </label>
              <input
                type="text"
                maxLength={120}
                value={bannerSubtitle}
                onChange={(e) => setBannerSubtitle(e.target.value)}
                placeholder="যেমন: BD Server · Instant Manual TopUp"
                className="w-full min-h-[42px] px-3 rounded-xl bg-[#F5FAFF] border border-[#D9E8F7] text-xs font-bold text-[#0B2A4A]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#0B2A4A] mb-1">
                বাটন লেখা (CTA — ঐচ্ছিক)
              </label>
              <input
                type="text"
                required={!isValidImageSrc(bannerImageUrl)}
                maxLength={40}
                value={bannerCta}
                onChange={(e) => setBannerCta(e.target.value)}
                className="w-full min-h-[42px] px-3 rounded-xl bg-[#F5FAFF] border border-[#D9E8F7] text-xs font-bold text-[#0B2A4A]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#0B2A4A] mb-1">
                ক্লিক করলে যাবে (প্রোডাক্ট / গেম / লিংক)
              </label>
              <select
                value={bannerTargetGameId}
                onChange={(e) => setBannerTargetGameId(e.target.value)}
                className="w-full min-h-[42px] px-3 rounded-xl bg-[#F5FAFF] border border-[#D9E8F7] text-xs font-bold text-[#0B2A4A]"
              >
                <optgroup label="গেম / ক্যাটাগরি">
                  {effectiveGames.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name}
                    </option>
                  ))}
                </optgroup>
                <optgroup label="ধামাকা প্রোডাক্ট (সরাসরি)">
                  {effectiveGames.flatMap((g) =>
                    g.packages.map((p) => {
                      const val = `pkg:${g.id}::${p.id}`;
                      if (val.length > 128) return null;
                      return (
                        <option key={val} value={val}>
                          {p.name} — ৳{p.price}
                        </option>
                      );
                    })
                  )}
                </optgroup>
                <optgroup label="গিভঅ্যাওয়ে গেমস">
                  <option value="giveaway:main">লাকি স্পিন (Giveaway)</option>
                  <option value="giveaway:mystery_box">মিস্ট্রি বক্স (Giveaway)</option>
                  <option value="giveaway:scratch_card">স্ক্র্যাচ কার্ড (Giveaway)</option>
                </optgroup>
                <option value="__custom_url__">কাস্টম লিংক (https://...)</option>
              </select>
            </div>

            {bannerTargetGameId === '__custom_url__' && (
              <div className="sm:col-span-2 lg:col-span-4">
                <label className="block text-xs font-bold text-[#0B2A4A] mb-1">
                  কাস্টম অফার / প্রোডাক্ট লিংক (সর্বোচ্চ ১২৮ অক্ষর)
                </label>
                <input
                  type="url"
                  maxLength={128}
                  value={bannerCustomLink}
                  onChange={(e) => setBannerCustomLink(e.target.value)}
                  placeholder="https://example.com/offer"
                  className="w-full min-h-[42px] px-3 rounded-xl bg-[#F5FAFF] border border-[#D9E8F7] text-xs font-semibold text-[#0B2A4A]"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-bold text-[#0B2A4A] mb-1">
                ক্রম (Order)
              </label>
              <input
                type="number"
                min={0}
                max={10000}
                value={bannerSortOrder}
                onChange={(e) => setBannerSortOrder(e.target.value)}
                className="w-full min-h-[42px] px-3 rounded-xl bg-[#F5FAFF] border border-[#D9E8F7] font-mono-num text-xs font-bold text-[#0B2A4A]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#0B2A4A] mb-1">
                কালার থিম
              </label>
              <div className="flex items-center gap-1.5 flex-wrap pt-1">
                {COLOR_PRESETS.map((p) => (
                  <button
                    key={p.label}
                    type="button"
                    title={p.label}
                    onClick={() => {
                      setBannerFrom(p.from);
                      setBannerTo(p.to);
                    }}
                    className={`w-7 h-7 rounded-lg cursor-pointer border-2 ${
                      bannerFrom === p.from ? 'border-[#0B2A4A] scale-105' : 'border-white'
                    }`}
                    style={{ background: `linear-gradient(135deg, ${p.from}, ${p.to})` }}
                  />
                ))}
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <label className="block text-xs font-bold text-[#0B2A4A]">
              ধামাকা প্রোডাক্ট / ব্যানারের ছবি (গ্যালারি থেকে আপলোড বা ইমেজ লিংক)
            </label>
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={bannerImageUrl}
                onChange={(e) => setBannerImageUrl(e.target.value)}
                placeholder="https://... অথবা গ্যালারি থেকে ছবি আপলোড করুন"
                className="flex-1 min-h-[42px] px-3 rounded-xl bg-[#F5FAFF] border border-[#D9E8F7] text-xs font-semibold text-[#0B2A4A]"
              />
              <input
                ref={bannerImgFileRef}
                type="file"
                accept="image/*"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  try {
                    const compressed = await compressGalleryImage(file);
                    setBannerImageUrl(compressed);
                  } catch {
                    // ignore invalid file
                  } finally {
                    if (bannerImgFileRef.current) bannerImgFileRef.current.value = '';
                  }
                }}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => bannerImgFileRef.current?.click()}
                className="min-h-[42px] px-3 rounded-xl bg-[#EEF6FE] border border-[#CFE3F9] text-[#1472D6] text-xs font-bold inline-flex items-center gap-1 cursor-pointer shrink-0"
              >
                <Upload className="w-3.5 h-3.5" />
                গ্যালারি
              </button>
              {bannerImageUrl && (
                <button
                  type="button"
                  aria-label="Clear banner image"
                  onClick={() => setBannerImageUrl('')}
                  className="min-w-[40px] min-h-[42px] rounded-xl border border-red-200 text-red-600 flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            {isValidImageSrc(bannerImageUrl) && (
              <div className="h-24 w-full sm:w-64 rounded-xl overflow-hidden border border-[#D9E8F7] bg-[#F5FAFF]">
                <img
                  src={bannerImageUrl}
                  alt="Banner preview"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
            )}
          </div>

          <button
            type="submit"
            disabled={isProcessing}
            className="min-h-[42px] px-5 rounded-xl bg-[#1472D6] hover:bg-[#0E5CB5] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Save className="w-4 h-4" />
            {editingBannerId ? 'ব্যানার আপডেট করুন' : 'হোম ব্যানার যোগ করুন'}
          </button>
        </form>

        <div className="bg-white border border-[#D9E8F7] rounded-2xl shadow-xs overflow-hidden">
          <div className="px-4 py-3 border-b border-[#EEF6FE]">
            <h3 className="text-sm font-bold text-[#0B2A4A]">
              সক্রিয় হোম ব্যানার ({displayBanners.length})
            </h3>
          </div>
          <div className="divide-y divide-[#EEF6FE]">
            {displayBanners.map((b) => (
              <div
                key={b.id}
                className="p-3.5 sm:px-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className="w-16 h-11 rounded-xl shrink-0 overflow-hidden"
                    style={{ background: `linear-gradient(135deg, ${b.from}, ${b.to})` }}
                  >
                    {b.imageUrl && (
                      <img
                        src={b.imageUrl}
                        alt={b.title}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-[#0B2A4A] truncate">{b.title}</p>
                    <p className="text-xs text-[#526A84] truncate">
                      {b.subtitle} · বাটন: {b.cta}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleEditBanner(b)}
                    aria-label={`Edit banner ${b.title}`}
                    className="min-w-[34px] min-h-[34px] rounded-lg border border-[#D9E8F7] text-[#1472D6] hover:bg-[#EEF6FE] flex items-center justify-center cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  {banners.length > 0 && (
                    <button
                      type="button"
                      disabled={isProcessing}
                      onClick={() => onDeleteBanner(b.id)}
                      aria-label={`Delete banner ${b.title}`}
                      className="min-w-[34px] min-h-[34px] rounded-lg border border-red-200 text-red-600 hover:bg-red-50 flex items-center justify-center cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
      )}

      {/* SECTION B: GAMES & CATEGORIES MANAGER */}
      {sectionMode !== 'banners-only' && (
      <div className="space-y-4">
        {games.length === 0 && (
          <div className="bg-[#EEF6FE] border border-[#CFE3F9] rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <p className="text-sm font-bold text-[#0B2A4A]">
                ডিফল্ট গেম ও ক্যাটাগরি ডাটাবেসে চালু করুন
              </p>
              <p className="text-xs text-[#526A84]">
                পুরনো গেম/ক্যাটাগরির নাম, নিয়ম বা স্টাইল এডিট ও ডিলিট করতে একবার চালু করুন।
              </p>
            </div>
            <button
              type="button"
              disabled={isProcessing}
              onClick={onSeedDefaultGames}
              className="min-h-[40px] px-4 rounded-xl bg-[#1472D6] hover:bg-[#0E5CB5] text-white text-xs font-bold shrink-0 cursor-pointer"
            >
              ডিফল্ট গেম চালু করুন
            </button>
          </div>
        )}

        <form
          onSubmit={handleSubmitGame}
          className="bg-white border border-[#D9E8F7] rounded-2xl p-5 shadow-xs space-y-4"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-[#0B2A4A] flex items-center gap-2">
              <Gamepad2 className="w-4 h-4 text-[#1472D6]" />
              {editingGameId ? 'গেম / ক্যাটাগরি এডিট করুন' : 'নতুন গেম বা ক্যাটাগরি যোগ করুন'}
            </h2>
            {editingGameId && (
              <button
                type="button"
                onClick={resetGameForm}
                className="text-xs font-bold text-[#526A84] hover:text-[#0B2A4A] cursor-pointer"
              >
                Cancel Edit
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-bold text-[#0B2A4A] mb-1">
                গেম / সার্ভিসের নাম
              </label>
              <input
                type="text"
                required
                maxLength={80}
                value={gameName}
                onChange={(e) => setGameName(e.target.value)}
                placeholder="যেমন: FF Evo Gun Token"
                className="w-full min-h-[42px] px-3 rounded-xl bg-[#F5FAFF] border border-[#D9E8F7] text-xs font-bold text-[#0B2A4A]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#0B2A4A] mb-1">
                ক্যাটাগরি (লিখুন বা বাছাই করুন)
              </label>
              <input
                type="text"
                required
                maxLength={48}
                list="btu-category-list"
                value={gameCategory}
                onChange={(e) => setGameCategory(e.target.value)}
                placeholder="Free Fire / Vouchers / New"
                className="w-full min-h-[42px] px-3 rounded-xl bg-[#F5FAFF] border border-[#D9E8F7] text-xs font-bold text-[#0B2A4A]"
              />
              <datalist id="btu-category-list">
                {existingCategories.map((c) => (
                  <option key={c} value={c} />
                ))}
              </datalist>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#0B2A4A] mb-1">
                শর্ট কোড (২-৪ অক্ষর)
              </label>
              <input
                type="text"
                required
                maxLength={6}
                value={gameShortCode}
                onChange={(e) => setGameShortCode(e.target.value.toUpperCase())}
                placeholder="FF"
                className="w-full min-h-[42px] px-3 rounded-xl bg-[#F5FAFF] border border-[#D9E8F7] font-mono-num uppercase text-xs font-bold text-[#0B2A4A]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#0B2A4A] mb-1">
                ক্রম (Sort Order)
              </label>
              <input
                type="number"
                min={0}
                max={10000}
                value={gameSortOrder}
                onChange={(e) => setGameSortOrder(e.target.value)}
                className="w-full min-h-[42px] px-3 rounded-xl bg-[#F5FAFF] border border-[#D9E8F7] font-mono-num text-xs font-bold text-[#0B2A4A]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#0B2A4A] mb-1">
                ইনপুট লেবেল (UID / ID)
              </label>
              <input
                type="text"
                required
                maxLength={80}
                value={inputLabel}
                onChange={(e) => setInputLabel(e.target.value)}
                className="w-full min-h-[42px] px-3 rounded-xl bg-[#F5FAFF] border border-[#D9E8F7] text-xs font-bold text-[#0B2A4A]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#0B2A4A] mb-1">
                ইনপুট প্লেসহোল্ডার
              </label>
              <input
                type="text"
                required
                maxLength={100}
                value={inputPlaceholder}
                onChange={(e) => setInputPlaceholder(e.target.value)}
                className="w-full min-h-[42px] px-3 rounded-xl bg-[#F5FAFF] border border-[#D9E8F7] text-xs font-bold text-[#0B2A4A]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#0B2A4A] mb-1">
                UID নাম যাচাই বাটন
              </label>
              <button
                type="button"
                onClick={() => setRequiresUidCheck((v) => !v)}
                className={`w-full min-h-[42px] px-3 rounded-xl text-xs font-bold border cursor-pointer ${
                  requiresUidCheck
                    ? 'bg-emerald-50 border-emerald-200 text-[#0F8A4D]'
                    : 'bg-[#F5FAFF] border-[#D9E8F7] text-[#526A84]'
                }`}
              >
                {requiresUidCheck ? 'চালু (Player Check বাধ্যতামূলক)' : 'বন্ধ (শুধু আইডি/ফোন)'}
              </button>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#0B2A4A] mb-1">
                কার্ডের কালার থিম
              </label>
              <div className="flex items-center gap-1.5 flex-wrap pt-1">
                {COLOR_PRESETS.map((p) => (
                  <button
                    key={p.label}
                    type="button"
                    title={p.label}
                    onClick={() => {
                      setGradientFrom(p.from);
                      setGradientTo(p.to);
                    }}
                    className={`w-7 h-7 rounded-lg cursor-pointer border-2 ${
                      gradientFrom === p.from ? 'border-[#0B2A4A] scale-105' : 'border-white'
                    }`}
                    style={{ background: `linear-gradient(135deg, ${p.from}, ${p.to})` }}
                  />
                ))}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-[#0B2A4A] mb-1">
                সার্ভিস রুলস / নিয়মাবলী
              </label>
              <input
                type="text"
                maxLength={240}
                value={rules}
                onChange={(e) => setRules(e.target.value)}
                className="w-full min-h-[42px] px-3 rounded-xl bg-[#F5FAFF] border border-[#D9E8F7] text-xs font-semibold text-[#0B2A4A]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#0B2A4A] mb-1">
                গেম / ক্যাটাগরির ছবি (ঐচ্ছিক — গ্যালারি বা লিংক)
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={gameImageUrl}
                  onChange={(e) => setGameImageUrl(e.target.value)}
                  placeholder="https://... অথবা ছবি আপলোড করুন"
                  className="flex-1 min-h-[42px] px-3 rounded-xl bg-[#F5FAFF] border border-[#D9E8F7] text-xs font-semibold text-[#0B2A4A]"
                />
                <input
                  ref={gameImgFileRef}
                  type="file"
                  accept="image/*"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    try {
                      const compressed = await compressGalleryImage(file);
                      setGameImageUrl(compressed);
                    } catch {
                      // ignore invalid file
                    } finally {
                      if (gameImgFileRef.current) gameImgFileRef.current.value = '';
                    }
                  }}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => gameImgFileRef.current?.click()}
                  className="min-h-[42px] px-3 rounded-xl bg-[#EEF6FE] border border-[#CFE3F9] text-[#1472D6] text-xs font-bold inline-flex items-center gap-1 cursor-pointer shrink-0"
                >
                  <Upload className="w-3.5 h-3.5" />
                  গ্যালারি
                </button>
                {gameImageUrl && (
                  <button
                    type="button"
                    aria-label="Clear game image"
                    onClick={() => setGameImageUrl('')}
                    className="min-w-[40px] min-h-[42px] rounded-xl border border-red-200 text-red-600 flex items-center justify-center cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          </div>

          <button
            type="submit"
            disabled={isProcessing}
            className="min-h-[42px] px-5 rounded-xl bg-[#1472D6] hover:bg-[#0E5CB5] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            {editingGameId ? 'গেম / ক্যাটাগরি আপডেট করুন' : 'নতুন গেম / ক্যাটাগরি যোগ করুন'}
          </button>
        </form>

        <div className="bg-white border border-[#D9E8F7] rounded-2xl shadow-xs overflow-hidden">
          <div className="px-4 py-3 border-b border-[#EEF6FE]">
            <h3 className="text-sm font-bold text-[#0B2A4A]">
              সকল গেম ও ক্যাটাগরি ({displayGames.length})
            </h3>
          </div>
          <div className="divide-y divide-[#EEF6FE]">
            {displayGames.map((g) => (
              <div
                key={g.id}
                className="p-3.5 sm:px-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className="w-11 h-11 rounded-xl flex items-center justify-center text-white font-extrabold text-xs shrink-0 overflow-hidden"
                    style={{
                      background: `linear-gradient(135deg, ${g.gradientFrom}, ${g.gradientTo})`,
                    }}
                  >
                    {g.imageUrl ? (
                      <img
                        src={g.imageUrl}
                        alt={g.name}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      g.shortCode
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-[#0B2A4A] truncate">{g.name}</p>
                    <p className="text-xs text-[#526A84] truncate">
                      ক্যাটাগরি: <strong className="text-[#1472D6]">{g.category}</strong> ·{' '}
                      {g.requiresUidCheck ? 'UID Check চালু' : 'সরাসরি ইনপুট'}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleEditGame(g)}
                    aria-label={`Edit ${g.name}`}
                    className="min-w-[34px] min-h-[34px] rounded-lg border border-[#D9E8F7] text-[#1472D6] hover:bg-[#EEF6FE] flex items-center justify-center cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  {games.length > 0 && (
                    <button
                      type="button"
                      disabled={isProcessing}
                      onClick={() => onDeleteGame(g.id)}
                      aria-label={`Delete ${g.name}`}
                      className="min-w-[34px] min-h-[34px] rounded-lg border border-red-200 text-red-600 hover:bg-red-50 flex items-center justify-center cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
      )}
    </div>
  );
};
