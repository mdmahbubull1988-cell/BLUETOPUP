import React, { useEffect, useState } from 'react';
import {
  BarChart2,
  ExternalLink,
  Image as ImageIcon,
  Loader2,
  Megaphone,
  Save,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import type { GameItem, StoreSettings } from '../types';
import {
  compressGalleryImage,
  isValidImageSrc,
  PRESET_PRODUCT_IMAGES,
} from '../utils/imageUpload';

interface AdminAdsPanelProps {
  settings: StoreSettings;
  effectiveGames: GameItem[];
  isProcessing: boolean;
  onSaveSettings: (next: Omit<StoreSettings, 'id' | 'updatedAt'>) => Promise<void>;
}

export const AdminAdsPanel: React.FC<AdminAdsPanelProps> = ({
  settings,
  effectiveGames,
  isProcessing,
  onSaveSettings,
}) => {
  const [adEnabled, setAdEnabled] = useState(Boolean(settings.adEnabled));
  const [adTitle, setAdTitle] = useState(settings.adTitle || '');
  const [adSubtitle, setAdSubtitle] = useState(settings.adSubtitle || '');
  const [adImageUrl, setAdImageUrl] = useState(settings.adImageUrl || '');
  const [adLinkUrl, setAdLinkUrl] = useState(settings.adLinkUrl || '');
  const [adCtaText, setAdCtaText] = useState(settings.adCtaText || 'অফারটি দেখুন');
  const [fbPixelId, setFbPixelId] = useState(settings.fbPixelId || '');
  const [googleTagId, setGoogleTagId] = useState(settings.googleTagId || '');

  const [showUrlInput, setShowUrlInput] = useState(false);
  const [imageUploading, setImageUploading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setAdEnabled(Boolean(settings.adEnabled));
    setAdTitle(settings.adTitle || '');
    setAdSubtitle(settings.adSubtitle || '');
    setAdImageUrl(settings.adImageUrl || '');
    setAdLinkUrl(settings.adLinkUrl || '');
    setAdCtaText(settings.adCtaText || 'অফারটি দেখুন');
    setFbPixelId(settings.fbPixelId || '');
    setGoogleTagId(settings.googleTagId || '');
  }, [settings]);

  const handleUploadAdImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setErrorMsg(null);
    setImageUploading(true);
    try {
      const dataUrl = await compressGalleryImage(file);
      setAdImageUrl(dataUrl);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'ছবি আপলোড করা যায়নি।');
    } finally {
      setImageUploading(false);
    }
  };

  const handleSaveAds = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const cleanImage = adImageUrl.trim();
    if (cleanImage && !isValidImageSrc(cleanImage)) {
      setErrorMsg('সঠিক অ্যাড ব্যানার ছবি অথবা HTTPS লিংক দিন।');
      return;
    }

    const cleanFb = fbPixelId.trim();
    if (cleanFb && !/^[0-9]{8,22}$/.test(cleanFb)) {
      setErrorMsg('Meta / Facebook Pixel ID শুধুমাত্র সংখ্যা হতে হবে (যেমন: 123456789012345)।');
      return;
    }

    const cleanGtag = googleTagId.trim().toUpperCase();
    if (cleanGtag && !/^(G|AW|GT)-[A-Z0-9]{4,18}$/.test(cleanGtag)) {
      setErrorMsg('Google Tag ID সঠিক ফরম্যাটে দিন (যেমন: AW-123456789 বা G-XXXXXXXXXX)।');
      return;
    }

    setSaving(true);
    try {
      await onSaveSettings({
        activeStart: settings.activeStart,
        activeEnd: settings.activeEnd,
        slaMinutes: settings.slaMinutes,
        isManualOnline: settings.isManualOnline,
        noticeText: settings.noticeText,
        bkashNumber: settings.bkashNumber,
        nagadNumber: settings.nagadNumber,
        rocketNumber: settings.rocketNumber,
        whatsappNumber: settings.whatsappNumber,
        telegramLink: settings.telegramLink || '',
        helplineNumber: settings.helplineNumber || settings.whatsappNumber,
        androidAppUrl: settings.androidAppUrl || '',
        androidAppTitle: settings.androidAppTitle || 'BlueTopUp Android App',
        androidAppNote: settings.androidAppNote || '',
        minWithdrawAmount: settings.minWithdrawAmount,
        withdrawFee: settings.withdrawFee,
        phoneLast3Fee: settings.phoneLast3Fee ?? 2,
        adEnabled,
        adTitle: adTitle.trim().slice(0, 100),
        adSubtitle: adSubtitle.trim().slice(0, 200),
        adImageUrl: cleanImage.slice(0, 85000),
        adLinkUrl: adLinkUrl.trim().slice(0, 240),
        adCtaText: adCtaText.trim().slice(0, 40) || 'অফারটি দেখুন',
        fbPixelId: cleanFb.slice(0, 32),
        googleTagId: cleanGtag.slice(0, 32),
        autoDepositEnabled: settings.autoDepositEnabled !== false,
        autoApproveMax: settings.autoApproveMax ?? 50000,
        autoDepositMethods: settings.autoDepositMethods ?? {
          bKash: true,
          Nagad: true,
          Rocket: true,
        },
      });
    } finally {
      setSaving(false);
    }
  };

  const quickTargetGames = effectiveGames.filter((g) => g.packages.length > 0).slice(0, 4);

  return (
    <div className="space-y-5 max-w-4xl">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-[#0B2A4A] to-[#1472D6] rounded-2xl p-5 text-white flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 shadow-sm">
        <div className="flex items-start gap-3">
          <div className="w-11 h-11 rounded-2xl bg-white/15 flex items-center justify-center shrink-0">
            <Megaphone className="w-6 h-6 text-[#CBE4FF]" />
          </div>
          <div>
            <h2 className="text-base sm:text-lg font-extrabold">
              বিজ্ঞাপন ও এড রান ম্যানেজার (Ads Manager)
            </h2>
            <p className="text-xs text-[#CBE4FF] mt-0.5 leading-relaxed">
              হোম পেজে স্পন্সরড এড ব্যানার চালান এবং Facebook Pixel / Google Ads ট্যাগ যুক্ত করুন।
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setAdEnabled((v) => !v)}
          className={`min-h-[42px] px-4 rounded-xl text-xs font-extrabold transition-colors cursor-pointer shrink-0 ${
            adEnabled
              ? 'bg-[#0F8A4D] text-white shadow-sm'
              : 'bg-white/15 text-white border border-white/25'
          }`}
        >
          {adEnabled ? 'হোম পেজ এড: চালু (ON)' : 'হোম পেজ এড: বন্ধ (OFF)'}
        </button>
      </div>

      {errorMsg && (
        <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs font-bold text-red-700">
          {errorMsg}
        </div>
      )}

      <form
        onSubmit={handleSaveAds}
        className="bg-white border border-[#D9E8F7] rounded-2xl p-5 shadow-xs space-y-5"
      >
        {/* Ad Image Upload */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <label className="text-xs font-extrabold text-[#0B2A4A] flex items-center gap-1.5">
              <ImageIcon className="w-4 h-4 text-[#1472D6]" />
              এড ব্যানার ছবি (Home Page Ad Banner)
            </label>
            <button
              type="button"
              onClick={() => setShowUrlInput((v) => !v)}
              className="text-[11px] font-bold text-[#1472D6] hover:underline cursor-pointer"
            >
              {showUrlInput ? 'লিংক বক্স লুকান' : 'ছবির লিংক বা প্রিসেট ব্যবহার করুন'}
            </button>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center gap-3 p-4 rounded-2xl border-2 border-dashed border-[#CFE3F9] bg-[#F5FAFF]">
            {adImageUrl && isValidImageSrc(adImageUrl) ? (
              <div className="relative w-full sm:w-44 h-24 rounded-xl overflow-hidden border border-[#D9E8F7] bg-white shrink-0">
                <img
                  src={adImageUrl}
                  alt="Ad Banner Preview"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
                <button
                  type="button"
                  onClick={() => setAdImageUrl('')}
                  aria-label="Remove ad image"
                  className="absolute top-1.5 right-1.5 w-7 h-7 rounded-lg bg-red-600 text-white flex items-center justify-center shadow cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ) : (
              <div className="w-full sm:w-44 h-24 rounded-xl bg-white border border-[#D9E8F7] flex flex-col items-center justify-center text-[#7E93A9] shrink-0">
                <ImageIcon className="w-6 h-6 mb-1" />
                <span className="text-[11px] font-semibold">কোনো ছবি নেই</span>
              </div>
            )}

            <div className="flex-1 space-y-2">
              <p className="text-xs font-bold text-[#0B2A4A]">
                ফোন বা কম্পিউটারের গ্যালারি থেকে প্রমোশনাল ছবি দিন
              </p>
              <p className="text-[11px] text-[#526A84]">
                JPG, PNG বা WEBP ছবি সিলেক্ট করলে অটোমেটিক কমপ্রেস হয়ে সেভ হবে।
              </p>
              <label className="inline-flex min-h-[42px] px-4 rounded-xl bg-[#1472D6] hover:bg-[#0E5CB5] text-white text-xs font-bold items-center gap-2 cursor-pointer">
                {imageUploading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Upload className="w-4 h-4" />
                )}
                গ্যালারি থেকে ছবি বাছুন
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleUploadAdImage}
                  className="sr-only"
                />
              </label>
            </div>
          </div>

          {showUrlInput && (
            <div className="space-y-2 p-3 rounded-xl bg-[#F8FBFF] border border-[#D9E8F7]">
              <input
                type="text"
                value={adImageUrl}
                onChange={(e) => setAdImageUrl(e.target.value)}
                placeholder="https://example.com/promo-banner.jpg"
                className="w-full min-h-[42px] px-3 rounded-xl bg-white border border-[#D9E8F7] text-xs font-semibold text-[#0B2A4A]"
              />
              <div className="flex flex-wrap gap-1.5">
                {PRESET_PRODUCT_IMAGES.slice(0, 4).map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => setAdImageUrl(preset.url)}
                    className="px-2.5 py-1.5 rounded-lg bg-white border border-[#D9E8F7] text-[11px] font-bold text-[#1472D6] hover:bg-[#EEF6FE] cursor-pointer"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Copy & CTA */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-bold text-[#0B2A4A] mb-1.5">
              এড হেডলাইন (Ad Title)
            </label>
            <input
              type="text"
              maxLength={100}
              value={adTitle}
              onChange={(e) => setAdTitle(e.target.value)}
              placeholder="যেমন: আজকের বিশেষ ডায়মন্ড ডিসকাউন্ট!"
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#F5FAFF] border border-[#D9E8F7] text-sm font-bold text-[#0B2A4A]"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-[#0B2A4A] mb-1.5">
              বাটনের লেখা (CTA Button Text)
            </label>
            <input
              type="text"
              maxLength={40}
              value={adCtaText}
              onChange={(e) => setAdCtaText(e.target.value)}
              placeholder="অফারটি দেখুন / এখনই কিনুন"
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#F5FAFF] border border-[#D9E8F7] text-sm font-bold text-[#0B2A4A]"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold text-[#0B2A4A] mb-1.5">
            বিস্তারিত অফার টেক্সট (Ad Subtitle)
          </label>
          <input
            type="text"
            maxLength={200}
            value={adSubtitle}
            onChange={(e) => setAdSubtitle(e.target.value)}
            placeholder="যেমন: বিকাশ ও নগদ পেমেন্টে সব প্যাকেজে স্পেশাল অফার ও ৩০ মিনিট গ্যারান্টি।"
            className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#F5FAFF] border border-[#D9E8F7] text-xs font-semibold text-[#0B2A4A]"
          />
        </div>

        <div>
          <label className="block text-xs font-bold text-[#0B2A4A] mb-1.5">
            লিংক (Destination URL — ক্লিক করলে কোথায় যাবে)
          </label>
          <input
            type="text"
            maxLength={240}
            value={adLinkUrl}
            onChange={(e) => setAdLinkUrl(e.target.value)}
            placeholder="https://... (খালি রাখলে সরাসরি হোম প্রোডাক্টে নিয়ে যাবে)"
            className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#F5FAFF] border border-[#D9E8F7] text-xs font-semibold text-[#0B2A4A]"
          />
          {quickTargetGames.length > 0 && (
            <p className="text-[11px] text-[#526A84] mt-1.5">
              টিপস: Facebook পেজ, Telegram চ্যানেল বা যেকোনো প্রমোশন লিংক দিতে পারেন।
            </p>
          )}
        </div>

        {/* Live Ad Preview */}
        {(adTitle.trim() || adSubtitle.trim() || adImageUrl.trim()) && (
          <div className="pt-2 border-t border-[#EEF6FE] space-y-2">
            <span className="text-[11px] font-bold text-[#526A84] flex items-center gap-1">
              <Sparkles className="w-3.5 h-3.5 text-[#1472D6]" />
              হোম পেজ এড প্রিভিউ
            </span>
            <div className="bg-gradient-to-r from-[#EEF6FE] to-[#F8FBFF] border border-[#CFE3F9] rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3.5 min-w-0">
                {adImageUrl && isValidImageSrc(adImageUrl) && (
                  <img
                    src={adImageUrl}
                    alt="Preview"
                    referrerPolicy="no-referrer"
                    className="w-16 h-16 rounded-xl object-cover border border-[#D9E8F7] shrink-0"
                  />
                )}
                <div className="min-w-0">
                  <span className="inline-block text-[10px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded bg-[#1472D6] text-white mb-1">
                    Sponsored Ad
                  </span>
                  <p className="text-sm font-extrabold text-[#0B2A4A] truncate">
                    {adTitle || 'আপনার এড শিরোনাম'}
                  </p>
                  {adSubtitle && (
                    <p className="text-xs text-[#526A84] line-clamp-2">{adSubtitle}</p>
                  )}
                </div>
              </div>
              <span className="min-h-[38px] px-4 rounded-xl bg-[#1472D6] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 shrink-0">
                {adCtaText || 'অফারটি দেখুন'}
                <ExternalLink className="w-3.5 h-3.5" />
              </span>
            </div>
          </div>
        )}

        {/* Meta Pixel & Google Ads Tag */}
        <div className="pt-4 border-t border-[#EEF6FE] space-y-3">
          <div className="flex items-center gap-2">
            <BarChart2 className="w-4 h-4 text-[#1472D6]" />
            <h3 className="text-sm font-extrabold text-[#0B2A4A]">
              Facebook / Meta Pixel ও Google Ads Tracking (ঐচ্ছিক)
            </h3>
          </div>
          <p className="text-xs text-[#526A84] leading-relaxed">
            Facebook বা Google Ads ক্যাম্পেইন রান করতে চাইলে আপনার Pixel ID ও Google Tag ID এখানে বসান — সাইটে ভিজিট করলে অটোমেটিক ট্র্যাকিং চালু হবে।
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-[#0B2A4A] mb-1.5">
                Facebook / Meta Pixel ID
              </label>
              <input
                type="text"
                maxLength={32}
                value={fbPixelId}
                onChange={(e) => setFbPixelId(e.target.value)}
                placeholder="যেমন: 123456789012345"
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#F5FAFF] border border-[#D9E8F7] font-mono-num text-xs font-bold text-[#0B2A4A]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#0B2A4A] mb-1.5">
                Google Ads / Analytics Tag ID
              </label>
              <input
                type="text"
                maxLength={32}
                value={googleTagId}
                onChange={(e) => setGoogleTagId(e.target.value)}
                placeholder="যেমন: AW-123456789 বা G-XXXXXXXXXX"
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#F5FAFF] border border-[#D9E8F7] font-mono-num text-xs font-bold text-[#0B2A4A]"
              />
            </div>
          </div>
        </div>

        <button
          type="submit"
          disabled={saving || isProcessing || imageUploading}
          className="w-full sm:w-auto min-h-[48px] px-6 rounded-xl bg-[#1472D6] hover:bg-[#0E5CB5] disabled:opacity-60 text-white text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
        >
          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
          বিজ্ঞাপন ও ট্যাগ সেভ করুন
        </button>
      </form>
    </div>
  );
};
