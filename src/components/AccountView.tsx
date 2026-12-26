import React, { useRef, useState } from 'react';
import {
  ArrowUpFromLine,
  Award,
  Camera,
  Check,
  ChevronRight,
  Coins,
  Crown,
  Gem,
  Gift,
  History,
  Loader2,
  Lock,
  LogOut,
  Pencil,
  Phone,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Star,
  Trash2,
  UserCircle2,
  Wallet,
  X,
} from 'lucide-react';
import type { AppTab, UserProfile } from '../types';
import {
  CUSTOMER_TIERS,
  formatBdPhoneLocal,
  getCustomerTierStatus,
  isPhoneAuthEmail,
  type CustomerTierId,
} from '../utils/customerTier';
import { compressAvatarImage } from '../utils/imageUpload';

interface AccountViewProps {
  profile: UserProfile | null;
  isSignedIn: boolean;
  requiresPhoneVerification?: boolean;
  isAdmin: boolean;
  onRequireSignIn: (mode?: 'login' | 'register') => void;
  onSignOut: () => Promise<void> | void;
  onUpdateDisplayName: (name: string) => Promise<void>;
  onUpdateProfilePhoto: (photoUrl: string) => Promise<void>;
  onNavigate: (tab: AppTab) => void;
}

const TierIcon: React.FC<{ tierId: CustomerTierId; className?: string }> = ({
  tierId,
  className = 'w-4 h-4',
}) => {
  switch (tierId) {
    case 'diamond':
      return <Gem className={className} />;
    case 'platinum':
      return <Sparkles className={className} />;
    case 'gold':
      return <Crown className={className} />;
    case 'silver':
      return <Award className={className} />;
    case 'bronze':
      return <Star className={className} />;
    default:
      return <ShieldCheck className={className} />;
  }
};

export const AccountView: React.FC<AccountViewProps> = ({
  profile,
  isSignedIn,
  isAdmin,
  onRequireSignIn,
  onSignOut,
  onUpdateDisplayName,
  onUpdateProfilePhoto,
  onNavigate,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [editing, setEditing] = useState(false);
  const [draftName, setDraftName] = useState(profile?.displayName || '');
  const [savingName, setSavingName] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [imgFailed, setImgFailed] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  const handleSaveName = async () => {
    const trimmed = draftName.trim();
    if (trimmed.length < 1 || trimmed.length > 80) return;
    setSavingName(true);
    try {
      await onUpdateDisplayName(trimmed);
      setEditing(false);
    } finally {
      setSavingName(false);
    }
  };

  const handlePhotoFileChange = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setPhotoError(null);
    setUploadingPhoto(true);
    try {
      const compressed = await compressAvatarImage(file);
      setImgFailed(false);
      await onUpdateProfilePhoto(compressed);
    } catch (err) {
      setPhotoError(
        err instanceof Error ? err.message : 'ছবি আপলোড করা যায়নি।'
      );
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleRemovePhoto = async () => {
    setPhotoError(null);
    setUploadingPhoto(true);
    try {
      await onUpdateProfilePhoto('');
      setImgFailed(false);
    } catch (err) {
      setPhotoError(
        err instanceof Error ? err.message : 'ছবি সরানো যায়নি।'
      );
    } finally {
      setUploadingPhoto(false);
    }
  };

  if (!isSignedIn || !profile) {
    return (
      <div className="bg-white border border-[#CFE3F9] rounded-3xl overflow-hidden shadow-sm max-w-xl mx-auto">
        <div className="bg-gradient-to-br from-[#0B2A4A] via-[#0F4C8C] to-[#1472D6] p-6 sm:p-7 text-white">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-white/15 border border-white/25 flex items-center justify-center shrink-0">
              <UserCircle2 className="w-7 h-7 text-white" />
            </div>
            <div>
              <h1 className="text-xl font-extrabold tracking-tight text-white">
                BlueTopUp অ্যাকাউন্ট
              </h1>
              <p className="text-xs text-[#CBE4FF] mt-0.5">
                মোবাইল নম্বর ও পাসওয়ার্ড অথবা Google দিয়ে প্রবেশ করুন
              </p>
            </div>
          </div>
        </div>

        <div className="p-6 sm:p-7 space-y-5">
          {isAdmin && (
            <button
              type="button"
              onClick={() => onNavigate('admin')}
              className="w-full min-h-[50px] px-4 py-3 rounded-2xl bg-[#EEF6FE] border border-[#CFE3F9] hover:bg-[#E1EFFD] text-[#1472D6] font-bold text-sm flex items-center justify-between transition-colors cursor-pointer"
            >
              <span className="flex items-center gap-2.5">
                <span className="w-8 h-8 rounded-xl bg-[#1472D6] text-white flex items-center justify-center shrink-0">
                  <ShieldCheck className="w-4 h-4" />
                </span>
                <span>Admin Control Panel খুলুন</span>
              </span>
              <ChevronRight className="w-4 h-4 shrink-0" />
            </button>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-left">
            <div className="p-4 rounded-2xl bg-[#F5FAFF] border border-[#D9E8F7]">
              <p className="text-xs font-extrabold text-[#1472D6]">
                ০১. নম্বর অথবা Google
              </p>
              <p className="text-xs text-[#526A84] mt-1 leading-relaxed">
                মোবাইল নম্বর ও পাসওয়ার্ড দিয়ে অ্যাকাউন্ট খুলুন অথবা ১ ক্লিকে Google দিয়ে লগ ইন করুন।
              </p>
            </div>
            <div className="p-4 rounded-2xl bg-[#F5FAFF] border border-[#D9E8F7]">
              <p className="text-xs font-extrabold text-[#1472D6]">
                ০২. VIP র‍্যাংক ও ছবি
              </p>
              <p className="text-xs text-[#526A84] mt-1 leading-relaxed">
                নিজের ছবি ও নাম পরিবর্তন করুন এবং বেশি টপ-আপ করে ব্রোঞ্জ থেকে ডায়মন্ড লিজেন্ড ব্যাজ অর্জন করুন।
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => onRequireSignIn('login')}
              className="w-full min-h-[48px] px-4 py-3 rounded-xl bg-[#1472D6] hover:bg-[#0E5CB5] text-white font-bold text-sm transition-colors shadow-xs cursor-pointer"
            >
              লগ ইন করুন
            </button>
            <button
              type="button"
              onClick={() => onRequireSignIn('register')}
              className="w-full min-h-[48px] px-4 py-3 rounded-xl bg-[#EEF6FE] hover:bg-[#E1EFFD] border border-[#CFE3F9] text-[#1472D6] font-bold text-sm transition-colors cursor-pointer"
            >
              নতুন অ্যাকাউন্ট খুলুন
            </button>
          </div>

          {!isAdmin && (
            <div className="pt-3 border-t border-[#EEF6FE] flex justify-center">
              <button
                type="button"
                onClick={() => onNavigate('admin')}
                className="min-h-[36px] px-3 text-xs font-bold text-[#6C8199] hover:text-[#1472D6] inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>অ্যাডমিন প্যানেল লগইন (Admin Portal)</span>
              </button>
            </div>
          )}
        </div>
      </div>
    );
  }

  const tierStatus = getCustomerTierStatus(profile.totalSpent);
  const { current: tier, next: nextTier, progressPercent, remainingToNext } = tierStatus;
  const activePhotoUrl = !imgFailed && profile.photoUrl ? profile.photoUrl : '';
  const initials = (profile.displayName || 'P').trim().charAt(0).toUpperCase();
  const isPhoneAccount =
    profile.authMethod === 'phone' || isPhoneAuthEmail(profile.email);
  const displayContact = isPhoneAccount
    ? formatBdPhoneLocal(profile.phoneNumber) || profile.phoneNumber || 'Phone Account'
    : profile.email;

  return (
    <div className="space-y-4 max-w-2xl mx-auto pb-8">
      {/* Dynamic VIP Prestige Profile Card */}
      <div className="bg-white border border-[#CFE3F9] rounded-3xl overflow-hidden shadow-sm">
        {/* Tier-Colored Header Banner */}
        <div
          className={`relative bg-gradient-to-br ${tier.bannerClass} px-5 pt-5 pb-14 text-white overflow-hidden`}
        >
          {/* Decorative diamond geometry */}
          <div className="pointer-events-none absolute -right-8 -top-8 w-36 h-36 rounded-full bg-white/10" />
          <div className="pointer-events-none absolute right-6 bottom-3 w-12 h-12 rotate-45 rounded-lg border border-white/20 bg-white/5" />
          <div className="pointer-events-none absolute -left-6 bottom-0 w-24 h-24 rounded-full bg-white/5" />

          <div className="relative z-10 flex items-start justify-between gap-3">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 border border-white/25 backdrop-blur-xs text-[11px] font-extrabold tracking-wide">
              <TierIcon tierId={tier.id} className="w-3.5 h-3.5" />
              <span>
                লেভেল {tier.level} · {tier.titleBn}
              </span>
            </div>

            <div className="text-right shrink-0">
              <p className="text-[10px] font-semibold text-white/75">মোট টপ-আপ</p>
              <p className="font-mono-num text-sm sm:text-base font-extrabold text-white">
                ৳{profile.totalSpent.toLocaleString()}
              </p>
            </div>
          </div>
        </div>

        {/* Profile Avatar + Name + Contact */}
        <div className="px-5 sm:px-6 pb-6 -mt-12 relative z-10 text-center">
          <div className="relative inline-block">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={uploadingPhoto}
              aria-label="প্রোফাইল ছবি পরিবর্তন করুন"
              className={`w-24 h-24 rounded-full ring-4 ${tier.ringClass} shadow-lg overflow-hidden flex items-center justify-center relative group cursor-pointer bg-[#EEF6FE] text-[#1472D6]`}
            >
              {activePhotoUrl ? (
                <img
                  src={activePhotoUrl}
                  alt={profile.displayName}
                  onError={() => setImgFailed(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <span className="text-3xl font-black text-[#1472D6]">
                  {initials}
                </span>
              )}

              <span className="absolute inset-0 bg-[#0B2A4A]/45 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white">
                {uploadingPhoto ? (
                  <Loader2 className="w-6 h-6 animate-spin" />
                ) : (
                  <Camera className="w-6 h-6" />
                )}
              </span>
            </button>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={uploadingPhoto}
              aria-label="ছবি আপলোড করুন"
              className="absolute -bottom-0.5 -right-0.5 w-8 h-8 rounded-full bg-[#1472D6] hover:bg-[#0E5CB5] text-white border-2 border-white shadow-md flex items-center justify-center cursor-pointer transition-colors"
            >
              {uploadingPhoto ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Camera className="w-3.5 h-3.5" />
              )}
            </button>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/*"
              onChange={handlePhotoFileChange}
              className="hidden"
            />
          </div>

          <div className="mt-2 flex items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={uploadingPhoto}
              className="text-[11px] font-bold text-[#1472D6] hover:underline cursor-pointer"
            >
              {uploadingPhoto
                ? 'ছবি সেভ হচ্ছে...'
                : activePhotoUrl
                ? 'ছবি পরিবর্তন'
                : 'ছবি যোগ করুন'}
            </button>
            {activePhotoUrl && !uploadingPhoto && (
              <button
                type="button"
                onClick={handleRemovePhoto}
                className="text-[11px] font-bold text-red-500 hover:underline inline-flex items-center gap-1 cursor-pointer"
              >
                <Trash2 className="w-3 h-3" />
                <span>মুছুন</span>
              </button>
            )}
          </div>

          {photoError && (
            <p className="mt-1.5 text-[11px] font-semibold text-red-600">
              {photoError}
            </p>
          )}

          {/* Editable Display Name */}
          <div className="mt-3">
            {editing ? (
              <div className="flex items-center justify-center gap-1.5 max-w-xs mx-auto">
                <input
                  type="text"
                  value={draftName}
                  maxLength={80}
                  onChange={(e) => setDraftName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') void handleSaveName();
                    if (e.key === 'Escape') setEditing(false);
                  }}
                  placeholder="আপনার নাম লিখুন"
                  autoFocus
                  className="flex-1 min-h-[42px] px-3.5 py-1.5 rounded-xl bg-[#F5FAFF] border border-[#1472D6] text-sm font-bold text-[#0B2A4A] focus:outline-none"
                />
                <button
                  type="button"
                  disabled={savingName || draftName.trim().length < 1}
                  onClick={() => void handleSaveName()}
                  aria-label="Save display name"
                  className="min-w-[42px] min-h-[42px] rounded-xl bg-[#1472D6] hover:bg-[#0E5CB5] disabled:opacity-60 text-white flex items-center justify-center cursor-pointer"
                >
                  {savingName ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Check className="w-4 h-4" />
                  )}
                </button>
                <button
                  type="button"
                  disabled={savingName}
                  onClick={() => setEditing(false)}
                  aria-label="Cancel name edit"
                  className="min-w-[42px] min-h-[42px] rounded-xl bg-[#EEF6FE] text-[#526A84] flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <div className="inline-flex items-center gap-1.5 justify-center">
                <h1 className="text-xl font-extrabold text-[#0B2A4A] tracking-tight">
                  {profile.displayName}
                </h1>
                <button
                  type="button"
                  onClick={() => {
                    setDraftName(profile.displayName);
                    setEditing(true);
                  }}
                  aria-label="Edit display name"
                  className="p-1.5 rounded-lg text-[#526A84] hover:bg-[#EEF6FE] hover:text-[#1472D6] cursor-pointer transition-colors"
                >
                  <Pencil className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>

          {/* Account Contact & Verified Badge */}
          <div className="mt-1 flex flex-wrap items-center justify-center gap-2 text-xs text-[#526A84]">
            <span className="inline-flex items-center gap-1 font-mono-num font-semibold">
              {isPhoneAccount && <Phone className="w-3.5 h-3.5 text-[#0F8A4D]" />}
              {displayContact}
            </span>
            <span
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[11px] font-bold ${tier.badgeClass}`}
            >
              <TierIcon tierId={tier.id} className="w-3 h-3" />
              {tier.shortLabel}
            </span>
          </div>

          {/* VIP Top-Up Progress Panel */}
          <div className="mt-5 p-4 rounded-2xl bg-[#F5FAFF] border border-[#D9E8F7] text-left space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className={`text-xs font-extrabold flex items-center gap-1.5 ${tier.accentTextClass}`}>
                  <TierIcon tierId={tier.id} className="w-4 h-4 shrink-0" />
                  <span className="truncate">{tier.titleBn} স্ট্যাটাস</span>
                </p>
                <p className="text-[11px] text-[#526A84] mt-0.5">{tier.perksBn}</p>
              </div>
              <span className="font-mono-num text-xs font-extrabold text-[#0B2A4A] bg-white px-2.5 py-1 rounded-lg border border-[#D9E8F7] shrink-0">
                {progressPercent}%
              </span>
            </div>

            <div className="w-full h-2.5 rounded-full bg-white border border-[#D9E8F7] overflow-hidden">
              <div
                className={`h-full rounded-full bg-gradient-to-r ${tier.barClass} transition-all duration-500`}
                style={{ width: `${progressPercent}%` }}
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-1 text-[11px] font-semibold">
              <span className="text-[#526A84] font-mono-num">
                টপ-আপ: ৳{profile.totalSpent.toLocaleString()}
              </span>
              {nextTier ? (
                <span className="text-[#0B2A4A]">
                  আর{' '}
                  <strong className="font-mono-num text-[#1472D6]">
                    ৳{remainingToNext.toLocaleString()}
                  </strong>{' '}
                  টপ-আপ করলে <strong>{nextTier.titleBn}</strong>
                </span>
              ) : (
                <span className="text-[#0369A1] font-extrabold">
                  সর্বোচ্চ ডায়মন্ড লিজেন্ড র‍্যাংক আনলকড!
                </span>
              )}
            </div>

            {/* 6-Tier Visual Milestone Dots */}
            <div className="pt-2 border-t border-[#E3EFFC] grid grid-cols-6 gap-1">
              {CUSTOMER_TIERS.map((step) => {
                const unlocked = profile.totalSpent >= step.minSpent;
                const isCurrent = step.id === tier.id;
                return (
                  <div
                    key={step.id}
                    className={`flex flex-col items-center gap-0.5 ${
                      unlocked ? 'opacity-100' : 'opacity-45'
                    }`}
                  >
                    <div
                      className={`w-6 h-6 rounded-full flex items-center justify-center border ${
                        isCurrent
                          ? `${step.badgeClass} ring-2 ring-offset-1 ring-[#1472D6]/40 scale-105`
                          : unlocked
                          ? step.badgeClass
                          : 'bg-white border-[#D9E8F7] text-[#7E93A9]'
                      }`}
                    >
                      <TierIcon tierId={step.id} className="w-3 h-3" />
                    </div>
                    <span className="text-[9px] font-bold text-[#526A84] leading-none truncate max-w-full">
                      {step.shortLabel}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* 4-Card KPI Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 mt-4">
            <div className="bg-[#EEF6FE] border border-[#CFE3F9] rounded-2xl p-3 flex flex-col items-center">
              <Wallet className="w-5 h-5 text-[#1472D6] mb-1" />
              <span className="text-[11px] font-semibold text-[#526A84]">ওয়ালেট</span>
              <span className="font-mono-num text-sm sm:text-base font-extrabold text-[#1472D6] mt-0.5">
                ৳{profile.balance.toLocaleString()}
              </span>
            </div>

            <div className="bg-amber-50 border border-amber-200 rounded-2xl p-3 flex flex-col items-center">
              <Lock className="w-5 h-5 text-[#B45309] mb-1" />
              <span className="text-[11px] font-semibold text-[#526A84]">হোল্ড</span>
              <span className="font-mono-num text-sm sm:text-base font-extrabold text-[#B45309] mt-0.5">
                ৳{(profile.heldBalance ?? 0).toLocaleString()}
              </span>
            </div>

            <div className="bg-[#F5FAFF] border border-[#D9E8F7] rounded-2xl p-3 flex flex-col items-center">
              <ShoppingBag className="w-5 h-5 text-[#0B4A93] mb-1" />
              <span className="text-[11px] font-semibold text-[#526A84]">মোট অর্ডার</span>
              <span className="font-mono-num text-sm sm:text-base font-extrabold text-[#0B2A4A] mt-0.5">
                {profile.totalOrders}
              </span>
            </div>

            <div className="bg-[#F5FAFF] border border-[#D9E8F7] rounded-2xl p-3 flex flex-col items-center">
              <Coins className="w-5 h-5 text-[#1E88E5] mb-1" />
              <span className="text-[11px] font-semibold text-[#526A84]">মোট টপ-আপ</span>
              <span className="font-mono-num text-sm sm:text-base font-extrabold text-[#0B2A4A] mt-0.5">
                ৳{profile.totalSpent.toLocaleString()}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Action Menu */}
      <div className="bg-white border border-[#D9E8F7] rounded-2xl overflow-hidden divide-y divide-[#EEF6FE] shadow-xs">
        {isAdmin && (
          <button
            type="button"
            onClick={() => onNavigate('admin')}
            className="w-full min-h-[56px] px-4 py-3 flex items-center justify-between bg-[#F5FAFF] hover:bg-[#EEF6FE] transition-colors cursor-pointer"
          >
            <span className="flex items-center gap-3">
              <span className="w-9 h-9 rounded-xl bg-[#1472D6] text-white flex items-center justify-center">
                <ShieldCheck className="w-4 h-4" />
              </span>
              <span className="text-sm font-bold text-[#1472D6]">
                Admin Control Panel (Schedule &amp; Orders)
              </span>
            </span>
            <ChevronRight className="w-4 h-4 text-[#1472D6]" />
          </button>
        )}

        <button
          type="button"
          onClick={() => onNavigate('spin')}
          className="w-full min-h-[56px] px-4 py-3 flex items-center justify-between hover:bg-[#F5FAFF] transition-colors cursor-pointer"
        >
          <span className="flex items-center gap-3">
            <span className="w-9 h-9 rounded-xl bg-amber-50 text-[#D97706] flex items-center justify-center">
              <Gift className="w-4 h-4" />
            </span>
            <span className="text-sm font-semibold text-[#0B2A4A]">
              লাকি স্পিন (Giveaway Spin)
            </span>
          </span>
          <ChevronRight className="w-4 h-4 text-[#7E93A9]" />
        </button>

        <button
          type="button"
          onClick={() => onNavigate('history')}
          className="w-full min-h-[56px] px-4 py-3 flex items-center justify-between hover:bg-[#F5FAFF] transition-colors cursor-pointer"
        >
          <span className="flex items-center gap-3">
            <span className="w-9 h-9 rounded-xl bg-[#EEF6FE] text-[#1472D6] flex items-center justify-center">
              <History className="w-4 h-4" />
            </span>
            <span className="text-sm font-semibold text-[#0B2A4A]">
              Order History &amp; Cancel / Refund
            </span>
          </span>
          <ChevronRight className="w-4 h-4 text-[#7E93A9]" />
        </button>

        <button
          type="button"
          onClick={() => onNavigate('addmoney')}
          className="w-full min-h-[56px] px-4 py-3 flex items-center justify-between hover:bg-[#F5FAFF] transition-colors cursor-pointer"
        >
          <span className="flex items-center gap-3">
            <span className="w-9 h-9 rounded-xl bg-emerald-50 text-[#0F8A4D] flex items-center justify-center">
              <ArrowUpFromLine className="w-4 h-4" />
            </span>
            <span className="text-sm font-semibold text-[#0B2A4A]">
              Add Money &amp; Withdraw Wallet
            </span>
          </span>
          <ChevronRight className="w-4 h-4 text-[#7E93A9]" />
        </button>

        <button
          type="button"
          disabled={signingOut}
          onClick={async () => {
            setSigningOut(true);
            try {
              await onSignOut();
            } finally {
              setSigningOut(false);
            }
          }}
          className="w-full min-h-[56px] px-4 py-3 flex items-center justify-between hover:bg-red-50 disabled:opacity-60 text-red-600 transition-colors cursor-pointer"
        >
          <span className="flex items-center gap-3">
            <span className="w-9 h-9 rounded-xl bg-red-50 flex items-center justify-center">
              {signingOut ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <LogOut className="w-4 h-4" />
              )}
            </span>
            <span className="text-sm font-bold">
              {signingOut ? 'লগ আউট হচ্ছে...' : 'Log Out (লগ আউট)'}
            </span>
          </span>
        </button>
      </div>

      {!isAdmin && (
        <div className="flex justify-center pt-1">
          <button
            type="button"
            onClick={() => onNavigate('admin')}
            className="min-h-[36px] px-3 text-xs font-bold text-[#6C8199] hover:text-[#1472D6] inline-flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>অ্যাডমিন প্যানেল লগইন (Admin Portal)</span>
          </button>
        </div>
      )}
    </div>
  );
};
