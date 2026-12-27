import React from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Copy,
  Gem,
  Gift,
  Headphones,
  History,
  Home,
  Lock,
  Mail,
  MessageCircle,
  Play,
  ShieldCheck,
  ShoppingBag,
  Smartphone,
  Sparkles,
  Trophy,
  User,
  Video,
  Wallet,
  X,
} from 'lucide-react';
import type { AppTab } from '../types';

export type GuideCategory = 'login' | 'addmoney' | 'order' | 'giveaway';

export interface GuideScreenSpec {
  id: string;
  numberBn: string;
  title: string;
  subtitle: string;
  fileSlug: string;
  category: GuideCategory;
  targetAction?: 'auth' | AppTab;
  actionLabel?: string;
  render: (phoneLast3Fee: number) => React.ReactNode;
}

/* Shared authentic BlueTopUp phone chrome */
const PhoneShell: React.FC<{
  children: React.ReactNode;
  bg?: string;
}> = ({ children, bg = '#F5FAFF' }) => (
  <div
    className="w-full h-full flex flex-col overflow-hidden text-[#0B2A4A] relative"
    style={{ backgroundColor: bg }}
  >
    {children}
  </div>
);

const MiniTopBar: React.FC<{
  balance?: string;
  signedIn?: boolean;
  rightText?: string;
}> = ({ balance = '৳0', signedIn = false, rightText }) => (
  <div className="px-2.5 py-2 bg-white border-b border-[#E3EEF9] flex items-center justify-between gap-1 shrink-0">
    <div className="flex items-center gap-1 min-w-0">
      <div className="w-4 h-4 rounded-md bg-[#1472D6] flex items-center justify-center text-white text-[8px] font-black shrink-0">
        B
      </div>
      <span className="text-[10px] font-extrabold text-[#0B2A4A] tracking-tight truncate">
        BlueTopUp
      </span>
    </div>
    <div className="flex items-center gap-1 shrink-0">
      <span className="px-1.5 py-0.5 rounded-md bg-[#EEF6FE] border border-[#CFE3F9] text-[8px] font-bold text-[#1472D6] font-mono-num">
        {balance}
      </span>
      {signedIn ? (
        <span className="w-4 h-4 rounded-full bg-[#1472D6] text-white text-[7px] font-bold flex items-center justify-center">
          R
        </span>
      ) : (
        <span className="px-1.5 py-0.5 rounded-md bg-[#1472D6] text-white text-[7.5px] font-bold">
          {rightText || 'লগইন'}
        </span>
      )}
    </div>
  </div>
);

const MiniBottomNav: React.FC<{
  active?: 'home' | 'tutorial' | 'addmoney' | 'orders' | 'account';
}> = ({ active = 'home' }) => {
  const itemCls = (k: string) =>
    `flex flex-col items-center justify-center gap-0.5 text-[6.5px] font-bold ${
      active === k ? 'text-[#1472D6]' : 'text-[#7E93A9]'
    }`;
  return (
    <div className="mt-auto px-1.5 py-1.5 bg-white border-t border-[#E3EEF9] grid grid-cols-5 items-center shrink-0">
      <div className={itemCls('home')}>
        <Home className="w-3 h-3" />
        <span>Home</span>
      </div>
      <div className={itemCls('tutorial')}>
        <Video className="w-3 h-3" />
        <span>Guide</span>
      </div>
      <div className="flex justify-center">
        <div className="w-6 h-5 rounded-md bg-[#1472D6] text-white flex items-center justify-center shadow-xs">
          <Wallet className="w-3 h-3" />
        </div>
      </div>
      <div className={itemCls('orders')}>
        <History className="w-3 h-3" />
        <span>Orders</span>
      </div>
      <div className={itemCls('account')}>
        <User className="w-3 h-3" />
        <span>Account</span>
      </div>
    </div>
  );
};

/* ---------------- 12 FULL-LENGTH MOBILE APP SCREENS ---------------- */

const Screen1Home: React.FC = () => (
  <PhoneShell>
    <MiniTopBar balance="৳0" />
    <div className="p-2 space-y-2 flex-1 overflow-hidden">
      {/* Hero Banner */}
      <div
        className="rounded-xl p-2.5 text-white flex items-center justify-between gap-2 shadow-xs"
        style={{
          background: 'linear-gradient(135deg, #0E5CB5 0%, #1E88E5 100%)',
        }}
      >
        <div className="w-9 h-9 rounded-lg bg-white/15 flex items-center justify-center shrink-0">
          <Gem className="w-5 h-5 text-[#CBE4FF]" />
        </div>
        <div className="min-w-0 text-right">
          <p className="text-[10px] font-black leading-tight">দ্রুত ডায়মন্ড</p>
          <p className="text-[10px] font-black leading-tight">টপ-আপ</p>
          <p className="text-[6.5px] text-[#DCEEFF] mt-0.5">BD Server Instant</p>
        </div>
      </div>

      {/* Support Strip */}
      <div className="grid grid-cols-3 gap-1 text-[6.5px] font-bold">
        <div className="rounded-lg bg-white border border-[#D9E8F7] py-1.5 flex flex-col items-center gap-0.5 text-[#0F8A4D]">
          <MessageCircle className="w-3 h-3" />
          WhatsApp
        </div>
        <div className="rounded-lg bg-white border border-[#D9E8F7] py-1.5 flex flex-col items-center gap-0.5 text-[#1472D6]">
          <Headphones className="w-3 h-3" />
          Helpline
        </div>
        <div className="rounded-lg bg-white border border-[#D9E8F7] py-1.5 flex flex-col items-center gap-0.5 text-[#0B2A4A]">
          <Smartphone className="w-3 h-3" />
          Mobile App
        </div>
      </div>

      {/* Giveaway Arena */}
      <div
        className="rounded-xl p-2 space-y-1.5"
        style={{
          background: 'linear-gradient(135deg, #0B4A93 0%, #1472D6 100%)',
        }}
      >
        <p className="text-[8px] font-extrabold text-white">Giveaway Arena</p>
        <div className="grid grid-cols-3 gap-1 text-[6.5px] font-bold text-center text-[#0B2A4A]">
          <div className="rounded-lg bg-white py-1.5 px-0.5">
            <Sparkles className="w-3 h-3 text-[#1472D6] mx-auto mb-0.5" />
            Spin
          </div>
          <div className="rounded-lg bg-white py-1.5 px-0.5">
            <Gift className="w-3 h-3 text-amber-500 mx-auto mb-0.5" />
            Box
          </div>
          <div className="rounded-lg bg-white py-1.5 px-0.5">
            <Trophy className="w-3 h-3 text-[#0F8A4D] mx-auto mb-0.5" />
            Scratch
          </div>
        </div>
      </div>

      {/* Top Up Grid */}
      <div className="grid grid-cols-2 gap-1.5">
        {['FREE FIRE', 'FF WEEKLY', 'LEVEL UP', 'MEMBERSHIP'].map((lbl) => (
          <div
            key={lbl}
            className="rounded-lg bg-white border border-[#D9E8F7] p-2 text-center shadow-2xs"
          >
            <div className="h-5 rounded-md bg-[#0B2A4A] text-white text-[6.5px] font-black flex items-center justify-center tracking-wide">
              {lbl}
            </div>
            <p className="text-[6.5px] font-bold text-[#1472D6] mt-1">BD TopUp</p>
          </div>
        ))}
      </div>
    </div>
    <MiniBottomNav active="home" />
  </PhoneShell>
);

const Screen2TopUpUid: React.FC = () => (
  <PhoneShell bg="#FFFFFF">
    <MiniTopBar balance="৳500" signedIn />
    <div className="p-2.5 space-y-2 flex-1 overflow-hidden">
      <div className="flex items-center gap-1.5">
        <span className="w-4 h-4 rounded-full bg-[#1472D6] text-white text-[7.5px] font-bold flex items-center justify-center">
          1
        </span>
        <span className="text-[8.5px] font-extrabold text-[#0B2A4A]">
          Player ID (UID) ও নাম
        </span>
      </div>

      <div className="rounded-lg border border-[#D4E4F5] bg-[#F5F9FE] px-2 py-1.5 flex items-center justify-between text-[8px] font-mono-num font-bold">
        <span>1234567890</span>
        <span className="px-1.5 py-0.5 rounded bg-white text-[#1472D6] border border-[#DCEAF8] text-[6.5px]">
          BD
        </span>
      </div>

      <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-2 py-1.5 flex items-center gap-1.5">
        <CheckCircle2 className="w-3.5 h-3.5 text-[#0F8A4D] shrink-0" />
        <div className="min-w-0">
          <p className="text-[8px] font-extrabold text-[#0B2A4A] truncate">
            RAFID_PRO_BD
          </p>
          <p className="text-[6.5px] text-[#0F8A4D] font-bold">ID যাচাই হয়েছে</p>
        </div>
      </div>

      <div className="flex items-center gap-1.5 pt-0.5">
        <span className="w-4 h-4 rounded-full bg-[#1472D6] text-white text-[7.5px] font-bold flex items-center justify-center">
          2
        </span>
        <span className="text-[8.5px] font-extrabold text-[#0B2A4A]">
          Select Package
        </span>
      </div>

      <div className="grid grid-cols-2 gap-1.5 text-[7px] font-bold">
        <div className="rounded-lg border border-[#D9E8F7] bg-[#F5FAFF] p-1.5 text-center">
          25 Diamond · ৳22
        </div>
        <div className="rounded-lg border border-[#1472D6] bg-[#EEF6FE] p-1.5 text-center text-[#1472D6]">
          115 Diamond · ৳85
        </div>
        <div className="rounded-lg border border-[#D9E8F7] bg-[#F5FAFF] p-1.5 text-center">
          240 Diamond · ৳170
        </div>
        <div className="rounded-lg border border-[#D9E8F7] bg-[#F5FAFF] p-1.5 text-center">
          Weekly · ৳155
        </div>
      </div>

      <div className="rounded-lg bg-[#EEF6FE] border border-[#CFE3F9] p-1.5 text-[6.5px] text-[#0B4A93] flex items-center gap-1">
        <ShieldCheck className="w-3 h-3 shrink-0" />
        <span>৩০ মিনিটে না পেলে অটো রিফান্ড</span>
      </div>

      <div
        className="rounded-lg py-1.5 px-2 text-white text-[8px] font-extrabold flex items-center justify-between shadow-xs"
        style={{
          background: 'linear-gradient(90deg, #0E5CB5 0%, #1E88E5 100%)',
        }}
      >
        <span className="flex items-center gap-1">
          <ShoppingBag className="w-3 h-3" />
          অর্ডার করুন
        </span>
        <span className="font-mono-num">৳85</span>
      </div>
    </div>
    <MiniBottomNav active="home" />
  </PhoneShell>
);

const Screen3GoogleLoginSheet: React.FC = () => (
  <PhoneShell bg="#0B2A4A">
    {/* Dimmed backdrop */}
    <div className="p-3 opacity-25 space-y-2">
      <div className="h-5 rounded bg-white/30" />
      <div className="h-16 rounded-xl bg-white/25" />
      <div className="grid grid-cols-2 gap-1.5">
        <div className="h-10 rounded-lg bg-white/25" />
        <div className="h-10 rounded-lg bg-white/25" />
      </div>
    </div>

    {/* Auth Sheet */}
    <div className="mt-auto bg-white rounded-t-2xl p-3 space-y-2 shadow-xl">
      <div className="w-8 h-1 rounded-full bg-[#D9E8F7] mx-auto" />
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5">
          <div className="w-5 h-5 rounded-md bg-[#1472D6] text-white text-[9px] font-black flex items-center justify-center">
            B
          </div>
          <span className="text-[10px] font-extrabold text-[#0B2A4A]">BlueTopUp</span>
        </div>
        <X className="w-3.5 h-3.5 text-[#7E93A9]" />
      </div>

      <div className="text-center space-y-0.5 py-1">
        <p className="text-[10.5px] font-black text-[#0B2A4A]">
          ১ ক্লিকে অ্যাকাউন্ট চালু করুন
        </p>
        <p className="text-[7px] text-[#526A84]">
          Google অথবা মোবাইল নম্বর দিয়ে নিরাপদে লগইন
        </p>
      </div>

      <div className="rounded-xl bg-[#1472D6] text-white py-2 px-2.5 flex items-center justify-center gap-1.5 text-[8.5px] font-bold shadow-xs">
        <span className="w-4 h-4 rounded-full bg-white text-[#1472D6] text-[8px] font-black flex items-center justify-center">
          G
        </span>
        Google দিয়ে প্রবেশ করুন
      </div>

      <div className="text-center text-[7px] text-[#7E93A9] py-0.5">
        অথবা মোবাইল নম্বর / ইমেইল দিয়ে
      </div>

      <div className="rounded-lg border border-[#D9E8F7] bg-[#F5FAFF] py-1.5 text-center text-[7.5px] font-bold text-[#0B4A93]">
        নতুন অ্যাকাউন্ট খুলুন
      </div>
    </div>
  </PhoneShell>
);

const Screen4GooglePicker: React.FC = () => (
  <PhoneShell bg="#E9F2FC">
    <div className="p-2.5 opacity-35 space-y-2">
      <div className="h-5 rounded bg-[#1472D6]/20" />
      <div className="grid grid-cols-3 gap-1.5">
        <div className="h-10 rounded-lg bg-white" />
        <div className="h-10 rounded-lg bg-white" />
        <div className="h-10 rounded-lg bg-white" />
      </div>
    </div>

    <div className="absolute inset-x-2.5 top-1/2 -translate-y-1/2 bg-white rounded-2xl border border-[#DCEAF8] shadow-lg p-3 space-y-2">
      <div className="text-center space-y-0.5">
        <span className="w-6 h-6 rounded-full bg-[#EEF6FE] text-[#1472D6] font-black text-[11px] inline-flex items-center justify-center">
          G
        </span>
        <p className="text-[9.5px] font-extrabold text-[#0B2A4A]">
          Choose an account
        </p>
        <p className="text-[6.5px] text-[#526A84]">to continue to BlueTopUp</p>
      </div>

      <div className="space-y-1.5">
        <div className="rounded-lg border border-[#1472D6] bg-[#F5FAFF] p-1.5 flex items-center gap-1.5">
          <span className="w-5 h-5 rounded-full bg-[#1472D6] text-white text-[8px] font-bold flex items-center justify-center shrink-0">
            R
          </span>
          <div className="min-w-0">
            <p className="text-[8px] font-bold text-[#0B2A4A] truncate">Rafid Ahmed</p>
            <p className="text-[6px] text-[#526A84] truncate">rafid@gmail.com</p>
          </div>
        </div>
        <div className="rounded-lg border border-[#E3EEF9] p-1.5 flex items-center gap-1.5">
          <span className="w-5 h-5 rounded-full bg-[#0F8A4D] text-white text-[8px] font-bold flex items-center justify-center shrink-0">
            S
          </span>
          <div className="min-w-0">
            <p className="text-[8px] font-bold text-[#0B2A4A] truncate">Sakib Hasan</p>
            <p className="text-[6px] text-[#526A84] truncate">sakib@gmail.com</p>
          </div>
        </div>
        <div className="rounded-lg border border-[#E3EEF9] p-1.5 flex items-center gap-1.5 text-[7px] font-semibold text-[#526A84]">
          <User className="w-3.5 h-3.5" />
          Use another account
        </div>
      </div>
    </div>
  </PhoneShell>
);

const Screen5LoggedInHome: React.FC = () => (
  <PhoneShell>
    <MiniTopBar balance="৳500" signedIn />
    <div className="p-2 space-y-2 flex-1 overflow-hidden">
      <div className="rounded-lg bg-[#EEF6FE] border border-[#CFE3F9] px-2 py-1 text-[6.5px] font-bold text-[#0B4A93] truncate">
        স্বাগতম Rafid! আজকের মেগা ডায়মন্ড অফার চলছে
      </div>

      <div
        className="rounded-xl p-2.5 text-white flex items-center justify-between gap-2"
        style={{
          background: 'linear-gradient(135deg, #0B4A93 0%, #1472D6 60%, #0F8A4D 100%)',
        }}
      >
        <div>
          <p className="text-[10px] font-black leading-tight">বড় গেম</p>
          <p className="text-[8px] font-bold text-[#DCEEFF]">টপ-আপ অফার</p>
        </div>
        <Gift className="w-7 h-7 text-amber-300 shrink-0" />
      </div>

      <div className="rounded-xl bg-white border border-[#D9E8F7] p-2 space-y-1.5">
        <p className="text-[8px] font-extrabold text-[#0B2A4A]">Giveaway Arena</p>
        <div className="space-y-1 text-[7px] font-bold">
          <div className="flex items-center justify-between bg-[#F5FAFF] rounded-md px-2 py-1">
            <span className="flex items-center gap-1">
              <Sparkles className="w-3 h-3 text-[#1472D6]" /> Lucky Spin
            </span>
            <span className="text-[#1472D6]">খেলুন</span>
          </div>
          <div className="flex items-center justify-between bg-[#F5FAFF] rounded-md px-2 py-1">
            <span className="flex items-center gap-1">
              <Gift className="w-3 h-3 text-amber-500" /> Mystery Box
            </span>
            <span className="text-[#1472D6]">খেলুন</span>
          </div>
          <div className="flex items-center justify-between bg-[#F5FAFF] rounded-md px-2 py-1">
            <span className="flex items-center gap-1">
              <Trophy className="w-3 h-3 text-[#0F8A4D]" /> Scratch Card
            </span>
            <span className="text-[#1472D6]">খেলুন</span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-1.5">
        <div className="rounded-lg bg-[#0B2A4A] text-white p-2 text-center">
          <p className="text-[7px] font-bold text-[#9CC9FF]">115 Diamond</p>
          <p className="text-[9px] font-black font-mono-num">৳85</p>
        </div>
        <div className="rounded-lg bg-[#1472D6] text-white p-2 text-center">
          <p className="text-[7px] font-bold text-[#DCEEFF]">Weekly Pass</p>
          <p className="text-[9px] font-black font-mono-num">৳155</p>
        </div>
      </div>
    </div>
    <MiniBottomNav active="home" />
  </PhoneShell>
);

const Screen6EmailPassword: React.FC = () => (
  <PhoneShell bg="#0B2A4A">
    <div className="p-3 opacity-20">
      <div className="h-5 rounded bg-white/30" />
    </div>
    <div className="mt-auto bg-white rounded-t-2xl overflow-hidden shadow-xl">
      <div className="bg-[#1472D6] px-3 py-2.5 text-white flex items-center justify-between">
        <span className="text-[9.5px] font-extrabold">BlueTopUp</span>
        <X className="w-3.5 h-3.5 opacity-80" />
      </div>
      <div className="p-3 space-y-2">
        <p className="text-[9px] font-black text-center text-[#0B2A4A]">
          ইমেইল / নম্বর দিয়ে প্রবেশ করুন
        </p>
        <div className="rounded-lg bg-[#1472D6] text-white py-1.5 text-center text-[7.5px] font-bold">
          Google দিয়ে ১-ক্লিক লগইন
        </div>
        <div className="text-[6.5px] text-center text-[#7E93A9]">
          অথবা নম্বর / ইমেইল ও পাসওয়ার্ড
        </div>
        <div className="rounded-lg border border-[#D4E4F5] bg-[#F5F9FE] px-2 py-1.5 flex items-center gap-1.5 text-[7.5px] text-[#526A84]">
          <Mail className="w-3 h-3 text-[#4F9DE8]" />
          017XXXXXXXX / email
        </div>
        <div className="rounded-lg border border-[#D4E4F5] bg-[#F5F9FE] px-2 py-1.5 flex items-center gap-1.5 text-[7.5px] text-[#526A84]">
          <Lock className="w-3 h-3 text-[#4F9DE8]" />
          ••••••••
        </div>
        <div className="rounded-lg bg-[#0B2A4A] text-white py-2 text-center text-[8px] font-bold">
          লগইন / রেজিস্টার করুন
        </div>
      </div>
    </div>
  </PhoneShell>
);

const Screen7AddMoney: React.FC<{ phoneLast3Fee: number }> = ({ phoneLast3Fee }) => (
  <PhoneShell>
    <MiniTopBar balance="৳500" signedIn />
    <div className="p-2 space-y-1.5 flex-1 overflow-hidden">
      <div
        className="rounded-xl p-2 text-white"
        style={{
          background: 'linear-gradient(135deg, #0B2A4A 0%, #1472D6 100%)',
        }}
      >
        <p className="text-[6.5px] text-[#CBE4FF]">Current Balance</p>
        <p className="text-xs font-black font-mono-num">Available: ৳500</p>
      </div>

      <div className="grid grid-cols-3 bg-[#E6F0FB] p-0.5 rounded-lg text-[6.5px] font-bold text-center">
        <div className="py-1 rounded bg-white text-[#1472D6]">Add Money</div>
        <div className="py-1 text-[#526A84]">Withdraw</div>
        <div className="py-1 text-[#526A84]">Ledger</div>
      </div>

      <div className="grid grid-cols-3 gap-1 text-[6.5px] font-bold text-center">
        <div className="py-1 rounded-lg border border-[#1472D6] bg-[#EEF6FE] text-[#1472D6]">
          bKash
        </div>
        <div className="py-1 rounded-lg border border-[#D9E8F7] bg-white text-[#526A84]">
          Nagad
        </div>
        <div className="py-1 rounded-lg border border-[#D9E8F7] bg-white text-[#526A84]">
          Rocket
        </div>
      </div>

      <div className="rounded-lg bg-white border border-[#D9E8F7] px-2 py-1.5 flex items-center justify-between gap-1">
        <span className="font-mono-num text-[8px] font-extrabold">017XX-XXXXXX</span>
        <span className="px-1.5 py-0.5 rounded bg-[#1472D6] text-white text-[6.5px] font-bold flex items-center gap-0.5">
          <Copy className="w-2.5 h-2.5" /> Copy
        </span>
      </div>

      <div className="rounded-lg bg-white border border-[#D9E8F7] p-1.5 space-y-1">
        <div className="flex justify-between text-[6.5px] font-bold text-[#526A84]">
          <span>Amount</span>
          <span className="font-mono-num text-[#0B2A4A]">৳200</span>
        </div>
        <div className="grid grid-cols-2 bg-[#E6F0FB] p-0.5 rounded text-[6px] font-bold text-center">
          <div className="py-0.5 rounded bg-white text-[#1472D6]">TrxID (ফ্রি)</div>
          <div className="py-0.5 text-[#526A84]">
            শেষ ৩ ডিজিট {phoneLast3Fee > 0 ? `(-৳${phoneLast3Fee})` : ''}
          </div>
        </div>
        <div className="rounded bg-[#F5FAFF] border border-[#D9E8F7] px-1.5 py-1 text-[6.5px] font-mono-num font-bold text-[#0B2A4A]">
          9K7A2M8P4Q
        </div>
      </div>

      <div className="rounded-lg bg-[#1472D6] text-white py-1.5 text-center text-[7.5px] font-bold">
        Submit Deposit Request
      </div>
    </div>
    <MiniBottomNav active="addmoney" />
  </PhoneShell>
);

const Screen8LuckySpin: React.FC = () => (
  <PhoneShell bg="#F5FAFF">
    <MiniTopBar balance="৳500" signedIn />
    <div className="p-2.5 space-y-2 flex-1 overflow-hidden text-center">
      <div
        className="rounded-xl p-2 text-white flex items-center justify-center gap-2"
        style={{
          background: 'linear-gradient(135deg, #0E5CB5 0%, #1E88E5 100%)',
        }}
      >
        <Trophy className="w-5 h-5 text-amber-300" />
        <div className="text-left">
          <p className="text-[7px] text-[#DCEEFF]">জ্যাকপট পুরস্কার</p>
          <p className="text-[11px] font-black font-mono-num">৳50+</p>
        </div>
      </div>

      <div className="grid grid-cols-3 bg-[#E6F0FB] p-0.5 rounded-lg text-[6px] font-bold">
        <div className="py-1 rounded bg-white text-[#1472D6]">Lucky Spin</div>
        <div className="py-1 text-[#526A84]">Mystery</div>
        <div className="py-1 text-[#526A84]">Scratch</div>
      </div>

      {/* Crisp Conic-Gradient Spin Wheel */}
      <div className="flex justify-center py-1">
        <div className="relative">
          <div className="absolute -top-1.5 left-1/2 -translate-x-1/2 w-0 h-0 border-l-[5px] border-r-[5px] border-t-[8px] border-l-transparent border-r-transparent border-t-amber-500 z-10" />
          <div
            className="w-24 h-24 rounded-full border-4 border-[#0B2A4A] shadow-md flex items-center justify-center"
            style={{
              background:
                'conic-gradient(#1472D6 0deg 60deg, #F59E0B 60deg 120deg, #0B4A93 120deg 180deg, #E6F0FB 180deg 240deg, #0F8A4D 240deg 300deg, #1E88E5 300deg 360deg)',
            }}
          >
            <div className="w-7 h-7 rounded-full bg-white border-2 border-[#0B2A4A] text-[#1472D6] text-[7px] font-black flex items-center justify-center">
              SPIN
            </div>
          </div>
        </div>
      </div>

      <div className="rounded-lg bg-amber-400 text-[#0B2A4A] py-1.5 text-[8px] font-black shadow-xs">
        স্পিন করুন (৳5)
      </div>
      <div className="rounded-lg bg-white border border-[#D9E8F7] px-2 py-1 text-[6.5px] font-bold text-[#0F8A4D]">
        Rafid জিতেছেন ৳20 · অটো পেমেন্ট!
      </div>
    </div>
    <MiniBottomNav active="home" />
  </PhoneShell>
);

const Screen9MysteryBox: React.FC = () => (
  <PhoneShell bg="#FFFFFF">
    <MiniTopBar balance="৳500" signedIn />
    <div className="p-2.5 space-y-2.5 flex-1 overflow-hidden">
      <div className="grid grid-cols-3 bg-[#E6F0FB] p-0.5 rounded-lg text-[6px] font-bold text-center">
        <div className="py-1 text-[#526A84]">Lucky Spin</div>
        <div className="py-1 rounded bg-white text-[#1472D6]">Mystery Box</div>
        <div className="py-1 text-[#526A84]">Scratch</div>
      </div>

      <div className="rounded-2xl bg-[#EEF6FE] border border-[#CFE3F9] p-3 text-center space-y-1.5">
        <div className="flex items-center justify-center gap-2">
          <div className="w-9 h-9 rounded-xl bg-[#1472D6] text-white flex items-center justify-center shadow-xs">
            <Gift className="w-5 h-5" />
          </div>
          <div className="w-11 h-11 rounded-xl bg-amber-400 text-[#0B2A4A] flex items-center justify-center shadow-sm">
            <Gift className="w-6 h-6" />
          </div>
          <div className="w-9 h-9 rounded-xl bg-[#0B4A93] text-white flex items-center justify-center shadow-xs">
            <Gift className="w-5 h-5" />
          </div>
        </div>
        <p className="text-[8px] font-black text-[#0B2A4A]">মিস্ট্রি বক্স ওপেন করুন</p>
        <p className="text-[6.5px] text-[#526A84]">সর্বোচ্চ ৳100 পর্যন্ত বোনাস!</p>
      </div>

      <div
        className="rounded-2xl p-3 text-center border border-amber-300 shadow-xs space-y-1"
        style={{
          background: 'linear-gradient(135deg, #0B4A93 0%, #1472D6 100%)',
        }}
      >
        <p className="text-[7px] font-bold text-[#DCEEFF]">Scratch Card</p>
        <div className="rounded-xl bg-amber-300 text-[#0B2A4A] py-2 font-mono-num text-sm font-black">
          ৳80
        </div>
        <p className="text-[6.5px] text-emerald-200 font-bold">
          জিতলেই সাথে সাথে ওয়ালেটে যোগ!
        </p>
      </div>

      <div className="rounded-lg bg-[#1472D6] text-white py-1.5 text-center text-[7.5px] font-bold">
        বক্স / কার্ড খুলুন
      </div>
    </div>
    <MiniBottomNav active="home" />
  </PhoneShell>
);

const Screen10Orders: React.FC = () => (
  <PhoneShell>
    <MiniTopBar balance="৳500" signedIn />
    <div className="p-2.5 space-y-2 flex-1 overflow-hidden">
      <div className="grid grid-cols-2 bg-[#E6F0FB] p-0.5 rounded-lg text-[7px] font-bold text-center">
        <div className="py-1 rounded bg-white text-[#1472D6]">Orders</div>
        <div className="py-1 text-[#526A84]">Transactions</div>
      </div>

      <div className="rounded-lg bg-[#EEF6FE] border border-[#CFE3F9] px-2 py-1 text-[6.5px] font-bold text-[#0B4A93] text-center">
        ৩০ মিনিটে ডেলিভারি গ্যারান্টি
      </div>

      {[
        { pkg: '115 Diamonds · Free Fire', uid: '1234567890', price: '৳85', done: true },
        { pkg: 'Weekly Membership', uid: '1234567890', price: '৳155', done: false },
        { pkg: '240 Diamonds · Free Fire', uid: '1234567890', price: '৳170', done: true },
      ].map((row) => (
        <div
          key={row.pkg}
          className="rounded-xl bg-white border border-[#D9E8F7] p-2 space-y-1 shadow-2xs"
        >
          <div className="flex items-center justify-between gap-1">
            <span className="text-[7.5px] font-extrabold text-[#0B2A4A] truncate">
              {row.pkg}
            </span>
            <span
              className={`px-1.5 py-0.5 rounded text-[6px] font-bold shrink-0 ${
                row.done
                  ? 'bg-emerald-50 text-[#0F8A4D]'
                  : 'bg-amber-50 text-amber-700'
              }`}
            >
              {row.done ? 'Completed' : 'Pending'}
            </span>
          </div>
          <div className="flex items-center justify-between text-[6.5px] text-[#526A84] font-mono-num">
            <span>UID: {row.uid}</span>
            <span className="font-extrabold text-[#1472D6]">{row.price}</span>
          </div>
        </div>
      ))}
    </div>
    <MiniBottomNav active="orders" />
  </PhoneShell>
);

const Screen11TutorialVideos: React.FC = () => (
  <PhoneShell>
    <MiniTopBar balance="৳500" signedIn />
    <div className="p-2.5 space-y-2 flex-1 overflow-hidden">
      <p className="text-[10px] font-black text-[#0B2A4A]">টিউটোরিয়াল ভিডিও ও গাইড</p>

      <div
        className="rounded-xl p-3 text-white text-center space-y-1.5"
        style={{
          background: 'linear-gradient(135deg, #0B2A4A 0%, #1472D6 100%)',
        }}
      >
        <div className="w-8 h-8 rounded-full bg-white text-[#1472D6] flex items-center justify-center mx-auto shadow-md">
          <Play className="w-4 h-4 fill-[#1472D6] ml-0.5" />
        </div>
        <p className="text-[8.5px] font-extrabold leading-snug">
          ১ ক্লিকে Google লগইন ও রেজিস্টার গাইড
        </p>
      </div>

      {[
        'কীভাবে বিকাশ/নগদে Add Money করবেন',
        'Free Fire UID দিয়ে সহজে অর্ডার',
      ].map((t) => (
        <div
          key={t}
          className="rounded-lg bg-white border border-[#D9E8F7] p-1.5 flex items-center gap-2"
        >
          <div className="w-9 h-7 rounded-md bg-[#0B2A4A] text-white flex items-center justify-center shrink-0">
            <Play className="w-3 h-3 fill-white" />
          </div>
          <span className="text-[7px] font-bold text-[#0B2A4A] leading-snug">
            {t}
          </span>
        </div>
      ))}

      <div className="rounded-lg bg-[#EEF6FE] border border-[#CFE3F9] py-1.5 text-center text-[7px] font-bold text-[#1472D6]">
        Step 1 · Step 2 · Step 3 · ছবিসহ গাইড
      </div>
    </div>
    <MiniBottomNav active="tutorial" />
  </PhoneShell>
);

const Screen12Profile: React.FC = () => (
  <PhoneShell>
    <MiniTopBar balance="৳500" signedIn />
    <div className="p-2.5 space-y-2 flex-1 overflow-hidden">
      <div
        className="rounded-xl p-2.5 text-white text-center space-y-1"
        style={{
          background: 'linear-gradient(135deg, #0B2A4A 0%, #1472D6 100%)',
        }}
      >
        <div className="w-8 h-8 rounded-full bg-white text-[#1472D6] text-xs font-black flex items-center justify-center mx-auto">
          R
        </div>
        <p className="text-[9.5px] font-extrabold">Rafid Ahmed</p>
        <p className="text-[6.5px] text-[#CBE4FF]">rafid@gmail.com</p>
      </div>

      <div className="grid grid-cols-2 gap-1.5 text-center">
        {[
          { k: 'Balance', v: '৳500' },
          { k: 'Held', v: '৳0' },
          { k: 'Orders', v: '12' },
          { k: 'Total Spent', v: '৳2,150' },
        ].map((st) => (
          <div
            key={st.k}
            className="rounded-lg bg-white border border-[#D9E8F7] py-1.5 px-1"
          >
            <p className="text-[6px] text-[#526A84] font-semibold">{st.k}</p>
            <p className="text-[9px] font-black text-[#0B2A4A] font-mono-num">
              {st.v}
            </p>
          </div>
        ))}
      </div>

      <div className="rounded-xl bg-white border border-[#D9E8F7] divide-y divide-[#EEF6FE] text-[7.5px] font-bold">
        <div className="px-2.5 py-1.5 flex items-center justify-between">
          <span>Add Money</span>
          <Wallet className="w-3 h-3 text-[#1472D6]" />
        </div>
        <div className="px-2.5 py-1.5 flex items-center justify-between">
          <span>Order History</span>
          <History className="w-3 h-3 text-[#1472D6]" />
        </div>
        <div className="px-2.5 py-1.5 flex items-center justify-between">
          <span>Giveaway Spins</span>
          <Gift className="w-3 h-3 text-[#1472D6]" />
        </div>
        <div className="px-2.5 py-1.5 flex items-center justify-between text-red-600">
          <span>Sign Out</span>
          <ArrowLeft className="w-3 h-3" />
        </div>
      </div>
    </div>
    <MiniBottomNav active="account" />
  </PhoneShell>
);

export const APP_GUIDE_SCREENS: GuideScreenSpec[] = [
  {
    id: 'home-screen',
    numberBn: '১',
    title: 'Home Screen',
    subtitle: 'হিরো ব্যানার, সাপোর্ট, Giveaway Arena ও বটম নেভিগেশন',
    fileSlug: '01-home-screen',
    category: 'order',
    targetAction: 'home',
    actionLabel: 'হোম পেজে যান',
    render: () => <Screen1Home />,
  },
  {
    id: 'topup-uid-check',
    numberBn: '২',
    title: 'Free Fire Top-Up ও UID চেক',
    subtitle: 'প্লেয়ার আইডি/নাম, লাইভ UID যাচাই ও প্যাকেজ লিস্ট',
    fileSlug: '02-topup-uid-check',
    category: 'order',
    targetAction: 'home',
    actionLabel: 'টপ-আপ করতে যান',
    render: () => <Screen2TopUpUid />,
  },
  {
    id: 'google-login-sheet',
    numberBn: '৩',
    title: '১-ক্লিক Google লগইন শিট',
    subtitle: 'লগইন বাটনে ক্লিক করেই ১ ক্লিকে রেজিস্ট্রেশন বা লগইন',
    fileSlug: '03-google-login-sheet',
    category: 'login',
    targetAction: 'auth',
    actionLabel: 'লগইন শিট খুলুন',
    render: () => <Screen3GoogleLoginSheet />,
  },
  {
    id: 'google-account-picker',
    numberBn: '৪',
    title: 'Google Account Picker',
    subtitle: 'পছন্দের Gmail সিলেক্ট করার সহজ স্ক্রিন',
    fileSlug: '04-google-account-picker',
    category: 'login',
    targetAction: 'auth',
    actionLabel: 'Google দিয়ে ঢুকুন',
    render: () => <Screen4GooglePicker />,
  },
  {
    id: 'login-success-home',
    numberBn: '৫',
    title: 'লগইন সফল (Home)',
    subtitle: 'ওয়ালেট ব্যালেন্স ও প্রোফাইল সহ হোম স্ক্রিন',
    fileSlug: '05-login-success-home',
    category: 'login',
    targetAction: 'home',
    actionLabel: 'হোম দেখুন',
    render: () => <Screen5LoggedInHome />,
  },
  {
    id: 'email-password-login',
    numberBn: '৬',
    title: 'Email / Number & Password',
    subtitle: 'নম্বর বা ইমেইল ও পাসওয়ার্ড দিয়ে লগইন (ঐচ্ছিক)',
    fileSlug: '06-email-password-login',
    category: 'login',
    targetAction: 'auth',
    actionLabel: 'লগইন করুন',
    render: () => <Screen6EmailPassword />,
  },
  {
    id: 'add-money-wallet',
    numberBn: '৭',
    title: 'Add Money ও ওয়ালেট',
    subtitle: 'bKash/Nagad/Rocket কপি ও TrxID বা শেষ ৩ ডিজিট ফর্ম',
    fileSlug: '07-add-money-wallet',
    category: 'addmoney',
    targetAction: 'addmoney',
    actionLabel: 'টাকা অ্যাড করুন',
    render: (fee) => <Screen7AddMoney phoneLast3Fee={fee} />,
  },
  {
    id: 'lucky-spin-giveaway',
    numberBn: '৮',
    title: 'Lucky Spin গিভঅ্যাওয়ে',
    subtitle: 'লাকি স্পিন হুইল ও লাইভ উইনার অটো পেমেন্ট',
    fileSlug: '08-lucky-spin-giveaway',
    category: 'giveaway',
    targetAction: 'spin',
    actionLabel: 'স্পিন খেলুন',
    render: () => <Screen8LuckySpin />,
  },
  {
    id: 'mystery-box-scratch',
    numberBn: '৯',
    title: 'Mystery Box ও Scratch Card',
    subtitle: 'বক্স ওপেন ও স্ক্র্যাচ কার্ড জ্যাকপট জিতুন',
    fileSlug: '09-mystery-box-scratch',
    category: 'giveaway',
    targetAction: 'spin',
    actionLabel: 'গিভওয়ে দেখুন',
    render: () => <Screen9MysteryBox />,
  },
  {
    id: 'orders-history',
    numberBn: '১০',
    title: 'Orders ও History',
    subtitle: 'Completed / Pending অর্ডার ও ৩০ মিনিট গ্যারান্টি',
    fileSlug: '10-orders-history',
    category: 'order',
    targetAction: 'history',
    actionLabel: 'আমার অর্ডার দেখুন',
    render: () => <Screen10Orders />,
  },
  {
    id: 'tutorial-videos',
    numberBn: '১১',
    title: 'Tutorial Videos',
    subtitle: 'ভিডিও টিউটোরিয়াল ও ছবিসহ সহজ গাইড',
    fileSlug: '11-tutorial-videos',
    category: 'order',
    targetAction: 'tutorial',
    actionLabel: 'গাইড পেজ',
    render: () => <Screen11TutorialVideos />,
  },
  {
    id: 'account-profile',
    numberBn: '১২',
    title: 'Account Profile',
    subtitle: 'ব্যালেন্স, মোট অর্ডার, খরচ ও মেনু সেটিংস',
    fileSlug: '12-account-profile',
    category: 'login',
    targetAction: 'account',
    actionLabel: 'প্রোফাইল খুলুন',
    render: () => <Screen12Profile />,
  },
];
