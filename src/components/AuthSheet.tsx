import React, { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import type { User } from 'firebase/auth';
import {
  ArrowRight,
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  Phone,
  ShieldCheck,
  UserRound,
  X,
} from 'lucide-react';
import { BrandWordmark } from './GameArtwork';
import { normalizeBdPhone } from '../utils/customerTier';

export type AuthModalMode = 'login' | 'register';

export interface GoogleSignInResult {
  ok: boolean;
  alreadyRegistered?: boolean;
  user?: User | null;
  error?: string;
}

export interface EmailPasswordSignInResult {
  ok: boolean;
  needsRegistration?: boolean;
  error?: string;
}

export interface PhoneAuthResult {
  ok: boolean;
  error?: string;
}

interface AuthSheetProps {
  open: boolean;
  initialMode?: AuthModalMode;
  loading: boolean;
  error: string | null;
  firebaseUser: User | null;
  initialDisplayName?: string;
  requiresRegistrationCompletion: boolean;
  onClose: () => void;
  onGoogleSignIn: (mode: AuthModalMode) => Promise<GoogleSignInResult>;
  onPhoneSignIn: (phone: string, password: string) => Promise<PhoneAuthResult>;
  onPhoneRegister: (
    displayName: string,
    phone: string,
    password: string
  ) => Promise<PhoneAuthResult>;
  onEmailPasswordSignIn: (
    email: string,
    password: string
  ) => Promise<EmailPasswordSignInResult>;
  onSignOut: () => Promise<void> | void;
  onCompleteRegistration: (payload: {
    phoneNumber: string;
    displayName: string;
    password: string;
  }) => Promise<void>;
}

const GoogleLogo: React.FC = () => (
  <svg viewBox="0 0 24 24" className="w-5 h-5 shrink-0" aria-hidden="true">
    <path
      fill="#4285F4"
      d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z"
    />
    <path
      fill="#34A853"
      d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24z"
    />
    <path
      fill="#FBBC05"
      d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14z"
    />
    <path
      fill="#EA4335"
      d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96z"
    />
  </svg>
);

export const AuthSheet: React.FC<AuthSheetProps> = ({
  open,
  initialMode = 'login',
  loading,
  error,
  onClose,
  onGoogleSignIn,
  onPhoneSignIn,
  onPhoneRegister,
  onEmailPasswordSignIn,
}) => {
  const prefersReducedMotion = useReducedMotion();
  const [phoneTab, setPhoneTab] = useState<AuthModalMode>(initialMode);
  const [fullName, setFullName] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [phonePassword, setPhonePassword] = useState('');
  const [showPhonePassword, setShowPhonePassword] = useState(false);
  const [submittingPhone, setSubmittingPhone] = useState(false);

  const [showEmailLogin, setShowEmailLogin] = useState(false);
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [loggingInPassword, setLoggingInPassword] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setLocalError(null);
      setPhoneTab(initialMode);
      setShowEmailLogin(false);
    }
  }, [open, initialMode]);

  if (!open) return null;

  const activeError = localError || error;
  const busy = loading || submittingPhone || loggingInPassword;

  const handleInstantGoogleClick = async () => {
    setLocalError(null);
    const res = await onGoogleSignIn('login');
    if (!res.ok && res.error) {
      setLocalError(res.error);
    }
  };

  const handlePhoneSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);

    const normalized = normalizeBdPhone(phoneNumber);
    if (!normalized) {
      setLocalError('সঠিক ১১ ডিজিটের মোবাইল নম্বর দিন (যেমন: 01712345678)।');
      return;
    }

    if (phoneTab === 'register') {
      const cleanName = fullName.trim();
      if (cleanName.length < 2) {
        setLocalError('অনুগ্রহ করে আপনার নাম লিখুন (কমপক্ষে ২ অক্ষর)।');
        return;
      }
      if (!phonePassword || phonePassword.length < 6) {
        setLocalError('কমপক্ষে ৬ অক্ষরের পাসওয়ার্ড দিন।');
        return;
      }

      setSubmittingPhone(true);
      try {
        const res = await onPhoneRegister(cleanName, normalized, phonePassword);
        if (!res.ok && res.error) {
          setLocalError(res.error);
        }
      } finally {
        setSubmittingPhone(false);
      }
      return;
    }

    if (!phonePassword || phonePassword.length < 6) {
      setLocalError('সঠিক পাসওয়ার্ড লিখুন (কমপক্ষে ৬ অক্ষর)।');
      return;
    }

    setSubmittingPhone(true);
    try {
      const res = await onPhoneSignIn(normalized, phonePassword);
      if (!res.ok && res.error) {
        setLocalError(res.error);
      }
    } finally {
      setSubmittingPhone(false);
    }
  };

  const handlePasswordLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);

    const cleanEmail = loginEmail.trim();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setLocalError('সঠিক ইমেইল অ্যাড্রেস লিখুন (যেমন: name@gmail.com)।');
      return;
    }
    if (!loginPassword || loginPassword.length < 6) {
      setLocalError('কমপক্ষে ৬ অক্ষরের পাসওয়ার্ড লিখুন।');
      return;
    }

    setLoggingInPassword(true);
    try {
      const res = await onEmailPasswordSignIn(cleanEmail, loginPassword);
      if (!res.ok && res.error) {
        setLocalError(res.error);
      }
    } finally {
      setLoggingInPassword(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#071D34]/65 backdrop-blur-sm p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-dialog-title"
    >
      <motion.div
        initial={
          prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: 20, scale: 0.98 }
        }
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
        className="w-full sm:max-w-[440px] bg-white border border-[#CFE3F9] rounded-t-3xl sm:rounded-3xl overflow-hidden shadow-[0_24px_60px_rgba(7,29,52,0.32)] max-h-[92dvh] flex flex-col"
      >
        {/* Top Banner */}
        <div className="relative bg-gradient-to-br from-[#0B2A4A] via-[#0F4C8C] to-[#1472D6] px-5 pt-3.5 pb-4 text-white shrink-0">
          <div className="w-10 h-1 bg-white/25 rounded-full mx-auto mb-2.5 sm:hidden" />

          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-white text-[#1472D6] flex items-center justify-center shadow-sm">
                <BrandWordmark compact iconOnly />
              </div>
              <div>
                <p
                  id="auth-dialog-title"
                  className="text-sm font-extrabold tracking-tight text-white"
                >
                  BlueTopUp অ্যাকাউন্ট
                </p>
                <p className="text-[11px] text-[#CBE4FF]">
                  নম্বর ও পাসওয়ার্ড অথবা Google দিয়ে প্রবেশ করুন
                </p>
              </div>
            </div>

            <button
              type="button"
              disabled={busy}
              onClick={onClose}
              aria-label="Close sign in dialog"
              className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl bg-white/10 hover:bg-white/20 text-white disabled:opacity-50 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="p-5 sm:p-6 overflow-y-auto flex-1 min-h-0 space-y-4">
          {/* Primary 1-Click Google Button */}
          <button
            type="button"
            onClick={() => void handleInstantGoogleClick()}
            disabled={busy}
            className="w-full min-h-[50px] flex items-center justify-between gap-3 px-4 py-2.5 rounded-2xl bg-white border-2 border-[#CFE3F9] hover:border-[#1472D6] hover:bg-[#F5FAFF] disabled:opacity-70 text-[#0B2A4A] font-extrabold text-sm transition-all shadow-xs active:scale-[0.99] cursor-pointer"
          >
            <span className="flex items-center gap-3 min-w-0">
              <span className="w-7 h-7 rounded-lg bg-[#F5FAFF] flex items-center justify-center shrink-0">
                {loading && !submittingPhone && !loggingInPassword ? (
                  <Loader2 className="w-4 h-4 animate-spin text-[#1472D6]" />
                ) : (
                  <GoogleLogo />
                )}
              </span>
              <span className="truncate">
                {loading && !submittingPhone && !loggingInPassword
                  ? 'লগ ইন হচ্ছে...'
                  : 'Google দিয়ে ১ ক্লিকে প্রবেশ করুন'}
              </span>
            </span>
            <ArrowRight className="w-4 h-4 text-[#1472D6] shrink-0" />
          </button>

          {/* Divider */}
          <div className="flex items-center gap-3">
            <div className="h-px flex-1 bg-[#E3EFFC]" />
            <span className="text-[11px] font-bold text-[#6C8199]">
              অথবা মোবাইল নম্বর ও পাসওয়ার্ড
            </span>
            <div className="h-px flex-1 bg-[#E3EFFC]" />
          </div>

          {/* Login / Register Toggle */}
          <div className="grid grid-cols-2 p-1 rounded-2xl bg-[#EEF6FE] border border-[#D9E8F7] gap-1">
            <button
              type="button"
              onClick={() => {
                setPhoneTab('login');
                setLocalError(null);
              }}
              className={`min-h-[40px] rounded-xl text-xs sm:text-sm font-extrabold transition-all cursor-pointer ${
                phoneTab === 'login'
                  ? 'bg-[#1472D6] text-white shadow-xs'
                  : 'text-[#526A84] hover:text-[#0B2A4A]'
              }`}
            >
              লগ ইন
            </button>
            <button
              type="button"
              onClick={() => {
                setPhoneTab('register');
                setLocalError(null);
              }}
              className={`min-h-[40px] rounded-xl text-xs sm:text-sm font-extrabold transition-all cursor-pointer ${
                phoneTab === 'register'
                  ? 'bg-[#1472D6] text-white shadow-xs'
                  : 'text-[#526A84] hover:text-[#0B2A4A]'
              }`}
            >
              নতুন অ্যাকাউন্ট
            </button>
          </div>

          {activeError && (
            <div
              role="alert"
              className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 font-semibold leading-relaxed"
            >
              {activeError}
            </div>
          )}

          {/* Phone & Password Form */}
          <form onSubmit={handlePhoneSubmit} className="space-y-3">
            {phoneTab === 'register' && (
              <div>
                <label
                  htmlFor="phone-reg-name"
                  className="block text-xs font-bold text-[#0B2A4A] mb-1"
                >
                  আপনার নাম (পরে পরিবর্তন করতে পারবেন)
                </label>
                <div className="relative">
                  <UserRound className="w-4 h-4 text-[#4F9DE8] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="phone-reg-name"
                    type="text"
                    maxLength={80}
                    autoComplete="name"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="যেমন: তানভীর আহমেদ"
                    className="w-full min-h-[46px] pl-10 pr-3.5 py-2 rounded-xl bg-[#F5FAFF] border border-[#D9E8F7] text-sm font-semibold text-[#0B2A4A] placeholder:text-[#7E93A9] focus:outline-none focus:border-[#1472D6] focus:bg-white transition-colors"
                    required
                  />
                </div>
              </div>
            )}

            <div>
              <label
                htmlFor="phone-auth-number"
                className="block text-xs font-bold text-[#0B2A4A] mb-1"
              >
                মোবাইল নম্বর
              </label>
              <div className="relative">
                <Phone className="w-4 h-4 text-[#4F9DE8] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="phone-auth-number"
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel"
                  value={phoneNumber}
                  onChange={(e) => setPhoneNumber(e.target.value)}
                  placeholder="01XXXXXXXXX"
                  className="w-full min-h-[46px] pl-10 pr-3.5 py-2 rounded-xl bg-[#F5FAFF] border border-[#D9E8F7] text-sm font-bold font-mono-num text-[#0B2A4A] placeholder:text-[#7E93A9] focus:outline-none focus:border-[#1472D6] focus:bg-white transition-colors"
                  required
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="phone-auth-password"
                className="block text-xs font-bold text-[#0B2A4A] mb-1"
              >
                পাসওয়ার্ড
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-[#4F9DE8] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="phone-auth-password"
                  type={showPhonePassword ? 'text' : 'password'}
                  autoComplete={
                    phoneTab === 'register' ? 'new-password' : 'current-password'
                  }
                  value={phonePassword}
                  onChange={(e) => setPhonePassword(e.target.value)}
                  placeholder={
                    phoneTab === 'register'
                      ? 'কমপক্ষে ৬ অক্ষরের পাসওয়ার্ড দিন'
                      : 'আপনার পাসওয়ার্ড লিখুন'
                  }
                  className="w-full min-h-[46px] pl-10 pr-11 py-2 rounded-xl bg-[#F5FAFF] border border-[#D9E8F7] text-sm font-semibold text-[#0B2A4A] placeholder:text-[#7E93A9] focus:outline-none focus:border-[#1472D6] focus:bg-white transition-colors"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPhonePassword((prev) => !prev)}
                  aria-label={showPhonePassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 flex items-center justify-center text-[#526A84] hover:text-[#0B2A4A] cursor-pointer"
                >
                  {showPhonePassword ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={busy}
              className="w-full min-h-[48px] flex items-center justify-center gap-2 px-4 py-2.5 rounded-2xl bg-[#1472D6] hover:bg-[#0E5CB5] disabled:opacity-70 text-white font-extrabold text-sm transition-all shadow-sm active:scale-[0.99] cursor-pointer"
            >
              {submittingPhone ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>
                    {phoneTab === 'register'
                      ? 'অ্যাকাউন্ট তৈরি হচ্ছে...'
                      : 'লগ ইন হচ্ছে...'}
                  </span>
                </>
              ) : (
                <>
                  <span>
                    {phoneTab === 'register'
                      ? 'নতুন অ্যাকাউন্ট খুলুন'
                      : 'নম্বর দিয়ে লগ ইন করুন'}
                  </span>
                  <ArrowRight className="w-4 h-4 shrink-0" />
                </>
              )}
            </button>
          </form>

          {/* Optional Legacy Email/Password Login */}
          <div className="pt-1 border-t border-[#E6F0FA]">
            <button
              type="button"
              onClick={() => {
                setShowEmailLogin((prev) => !prev);
                setLocalError(null);
              }}
              className="w-full min-h-[36px] flex items-center justify-center gap-1.5 text-[11px] font-bold text-[#6C8199] hover:text-[#1472D6] cursor-pointer transition-colors"
            >
              <span>পুরোনো ইমেইল ও পাসওয়ার্ড দিয়ে লগ ইন</span>
              {showEmailLogin ? (
                <ChevronUp className="w-3.5 h-3.5" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5" />
              )}
            </button>

            {showEmailLogin && (
              <form
                onSubmit={handlePasswordLoginSubmit}
                className="space-y-2.5 pt-2"
              >
                <div className="relative">
                  <Mail className="w-4 h-4 text-[#4F9DE8] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="login-email"
                    type="email"
                    autoComplete="email"
                    value={loginEmail}
                    onChange={(e) => setLoginEmail(e.target.value)}
                    placeholder="example@gmail.com"
                    className="w-full min-h-[42px] pl-10 pr-3.5 py-2 rounded-xl bg-[#F5FAFF] border border-[#D9E8F7] text-xs sm:text-sm font-semibold text-[#0B2A4A] placeholder:text-[#7E93A9] focus:outline-none focus:border-[#1472D6] focus:bg-white transition-colors"
                    required
                  />
                </div>

                <div className="relative">
                  <Lock className="w-4 h-4 text-[#4F9DE8] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="login-password"
                    type={showLoginPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    placeholder="আপনার পাসওয়ার্ড লিখুন"
                    className="w-full min-h-[42px] pl-10 pr-11 py-2 rounded-xl bg-[#F5FAFF] border border-[#D9E8F7] text-xs sm:text-sm font-semibold text-[#0B2A4A] placeholder:text-[#7E93A9] focus:outline-none focus:border-[#1472D6] focus:bg-white transition-colors"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowLoginPassword((prev) => !prev)}
                    aria-label={
                      showLoginPassword ? 'Hide password' : 'Show password'
                    }
                    className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 flex items-center justify-center text-[#526A84] hover:text-[#0B2A4A] cursor-pointer"
                  >
                    {showLoginPassword ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>

                <button
                  type="submit"
                  disabled={busy}
                  className="w-full min-h-[42px] flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-[#0B2A4A] hover:bg-[#103E73] disabled:opacity-70 text-white font-bold text-xs transition-colors cursor-pointer"
                >
                  {loggingInPassword ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      লগ ইন হচ্ছে...
                    </>
                  ) : (
                    <span>ইমেইল দিয়ে লগ ইন করুন</span>
                  )}
                </button>
              </form>
            )}
          </div>
        </div>

        {/* Footer Trust Strip */}
        <div className="px-5 py-3 bg-[#F5FAFF] border-t border-[#E3EFFC] flex items-center justify-center gap-2 text-[11px] font-semibold text-[#526A84] shrink-0">
          <ShieldCheck className="w-4 h-4 text-[#1472D6] shrink-0" />
          <span>BlueTopUp নিরাপদ ও এনক্রিপ্টেড লগইন</span>
        </div>
      </motion.div>
    </div>
  );
};
