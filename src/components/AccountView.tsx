import React, { useState } from 'react';
import {
  ArrowUpFromLine,
  Check,
  ChevronRight,
  Coins,
  Gift,
  History,
  Loader2,
  Lock,
  LogOut,
  Pencil,
  Phone,
  ShieldCheck,
  ShoppingBag,
  UserCircle2,
  Wallet,
} from 'lucide-react';
import type { AppTab, UserProfile } from '../types';

interface AccountViewProps {
  profile: UserProfile | null;
  isSignedIn: boolean;
  requiresPhoneVerification?: boolean;
  isAdmin: boolean;
  onRequireSignIn: (mode?: 'login' | 'register') => void;
  onSignOut: () => Promise<void> | void;
  onUpdateDisplayName: (name: string) => Promise<void>;
  onNavigate: (tab: AppTab) => void;
}

export const AccountView: React.FC<AccountViewProps> = ({
  profile,
  isSignedIn,
  requiresPhoneVerification = false,
  isAdmin,
  onRequireSignIn,
  onSignOut,
  onUpdateDisplayName,
  onNavigate,
}) => {
  const [editing, setEditing] = useState(false);
  const [draftName, setDraftName] = useState(profile?.displayName || '');
  const [saving, setSaving] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  const handleSaveName = async () => {
    const trimmed = draftName.trim();
    if (trimmed.length < 1 || trimmed.length > 80) return;
    setSaving(true);
    try {
      await onUpdateDisplayName(trimmed);
      setEditing(false);
    } finally {
      setSaving(false);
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
                {requiresPhoneVerification
                  ? 'রেজিস্ট্রেশন সম্পূর্ণ করুন'
                  : 'GLOX TOPUP লগ ইন ও রেজিস্টার'}
              </h1>
              <p className="text-xs text-[#CBE4FF] mt-0.5">
                {requiresPhoneVerification
                  ? 'নাম, নাম্বার ও পাসওয়ার্ড দিয়ে অ্যাকাউন্ট সম্পন্ন করুন'
                  : 'নতুন অ্যাকাউন্ট খুলতে নাম, নাম্বার, পাসওয়ার্ড ও Google লাগবে'}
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

          {!requiresPhoneVerification ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-left">
              <div className="p-4 rounded-2xl bg-[#F5FAFF] border border-[#D9E8F7]">
                <p className="text-xs font-extrabold text-[#1472D6]">০১. তথ্য দিন</p>
                <p className="text-xs text-[#526A84] mt-1 leading-relaxed">
                  আপনার পূর্ণ নাম, সচল মোবাইল নাম্বার এবং নিরাপদ পাসওয়ার্ড লিখুন।
                </p>
              </div>
              <div className="p-4 rounded-2xl bg-[#F5FAFF] border border-[#D9E8F7]">
                <p className="text-xs font-extrabold text-[#1472D6]">০২. Google দিয়ে চালু</p>
                <p className="text-xs text-[#526A84] mt-1 leading-relaxed">
                  এরপর Google অ্যাকাউন্ট যুক্ত করলেই সাথে সাথে অ্যাকাউন্ট চালু হয়ে যাবে।
                </p>
              </div>
            </div>
          ) : (
            <p className="text-xs sm:text-sm text-[#526A84] leading-relaxed">
              আপনার Google অ্যাকাউন্ট যুক্ত আছে। এখন পূর্ণ নাম, মোবাইল নাম্বার ও পাসওয়ার্ড দিয়ে রেজিস্ট্রেশন সম্পন্ন করলে ওয়ালেট, অর্ডার ও সব সুবিধা আনলক হবে।
            </p>
          )}

          <div className="flex flex-col sm:flex-row items-center gap-3">
            <button
              type="button"
              onClick={() => onRequireSignIn('register')}
              className="w-full sm:flex-1 min-h-[48px] px-5 py-3 rounded-xl bg-[#1472D6] hover:bg-[#0E5CB5] text-white font-bold text-sm transition-colors shadow-xs cursor-pointer"
            >
              {requiresPhoneVerification
                ? 'রেজিস্ট্রেশন সম্পন্ন করুন'
                : 'নতুন অ্যাকাউন্ট রেজিস্টার করুন'}
            </button>

            {!requiresPhoneVerification ? (
              <button
                type="button"
                onClick={() => onRequireSignIn('login')}
                className="w-full sm:w-auto min-h-[48px] px-6 py-3 rounded-xl border border-[#CFE3F9] bg-[#F5FAFF] hover:bg-[#EEF6FE] text-[#0B2A4A] font-bold text-sm transition-colors cursor-pointer"
              >
                লগ ইন করুন
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void onSignOut()}
                className="w-full sm:w-auto min-h-[48px] px-5 py-3 rounded-xl border border-red-200 bg-red-50 text-red-700 font-bold text-xs cursor-pointer"
              >
                লগ আউট
              </button>
            )}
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

  return (
    <div className="space-y-4 max-w-2xl mx-auto pb-8">
      {/* Profile & KPI Card */}
      <div className="bg-white border border-[#D9E8F7] rounded-2xl p-6 text-center shadow-xs">
        <div className="w-20 h-20 rounded-full bg-[#EEF6FE] text-[#1472D6] mx-auto flex items-center justify-center mb-3">
          <UserCircle2 className="w-11 h-11" />
        </div>

        {editing ? (
          <div className="flex items-center justify-center gap-2 max-w-xs mx-auto mb-2">
            <input
              type="text"
              value={draftName}
              maxLength={80}
              onChange={(e) => setDraftName(e.target.value)}
              className="flex-1 min-h-[40px] px-3 py-1.5 rounded-xl bg-[#F5FAFF] border border-[#1472D6] text-sm font-bold text-[#0B2A4A] focus:outline-none"
            />
            <button
              type="button"
              disabled={saving}
              onClick={handleSaveName}
              aria-label="Save display name"
              className="min-w-[40px] min-h-[40px] rounded-xl bg-[#1472D6] text-white flex items-center justify-center cursor-pointer"
            >
              <Check className="w-4 h-4" />
            </button>
          </div>
        ) : (
          <div className="inline-flex items-center gap-2 justify-center mb-1">
            <h1 className="text-xl font-bold text-[#0B2A4A]">{profile.displayName}</h1>
            <button
              type="button"
              onClick={() => {
                setDraftName(profile.displayName);
                setEditing(true);
              }}
              aria-label="Edit display name"
              className="p-1.5 rounded-lg text-[#526A84] hover:bg-[#EEF6FE] hover:text-[#1472D6] cursor-pointer"
            >
              <Pencil className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        <p className="text-xs text-[#526A84] font-mono-num">{profile.email}</p>
        {profile.phoneNumber ? (
          <p className="mt-1.5 mb-5 inline-flex items-center justify-center gap-1.5 text-xs font-bold text-[#0F8A4D] font-mono-num">
            <Phone className="w-3.5 h-3.5 shrink-0" />
            <span>{profile.phoneNumber}</span>
            <span aria-hidden="true">·</span>
            <span>Verified Account</span>
          </p>
        ) : (
          <div className="mb-6" />
        )}

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="bg-[#EEF6FE] border border-[#CFE3F9] rounded-2xl p-3 flex flex-col items-center">
            <Wallet className="w-5 h-5 text-[#1472D6] mb-1.5" />
            <span className="text-[11px] font-semibold text-[#526A84]">Available</span>
            <span className="font-mono-num text-sm sm:text-base font-extrabold text-[#1472D6] mt-0.5">
              ৳{profile.balance.toLocaleString()}
            </span>
          </div>

          <div className="bg-amber-50 border border-amber-200 rounded-2xl p-3 flex flex-col items-center">
            <Lock className="w-5 h-5 text-[#B45309] mb-1.5" />
            <span className="text-[11px] font-semibold text-[#526A84]">Held</span>
            <span className="font-mono-num text-sm sm:text-base font-extrabold text-[#B45309] mt-0.5">
              ৳{(profile.heldBalance ?? 0).toLocaleString()}
            </span>
          </div>

          <div className="bg-[#F5FAFF] border border-[#D9E8F7] rounded-2xl p-3 flex flex-col items-center">
            <ShoppingBag className="w-5 h-5 text-[#0B4A93] mb-1.5" />
            <span className="text-[11px] font-semibold text-[#526A84]">Orders</span>
            <span className="font-mono-num text-sm sm:text-base font-extrabold text-[#0B2A4A] mt-0.5">
              {profile.totalOrders}
            </span>
          </div>

          <div className="bg-[#F5FAFF] border border-[#D9E8F7] rounded-2xl p-3 flex flex-col items-center">
            <Coins className="w-5 h-5 text-[#1E88E5] mb-1.5" />
            <span className="text-[11px] font-semibold text-[#526A84]">Spent</span>
            <span className="font-mono-num text-sm sm:text-base font-extrabold text-[#0B2A4A] mt-0.5">
              ৳{profile.totalSpent.toLocaleString()}
            </span>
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
