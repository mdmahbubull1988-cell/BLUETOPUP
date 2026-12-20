import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import type { User } from 'firebase/auth';
import {
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  LogOut,
  Mail,
  Phone,
  ShieldCheck,
  UserCircle2,
  X,
} from 'lucide-react';
import { BrandWordmark } from './GameArtwork';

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

function normalizePhoneInput(raw: string): string | null {
  const cleaned = raw.replace(/[\s\-()]/g, '').trim();
  if (/^01[3-9][0-9]{8}$/.test(cleaned)) {
    return `+88${cleaned}`;
  }
  if (/^1[3-9][0-9]{8}$/.test(cleaned)) {
    return `+880${cleaned}`;
  }
  if (/^8801[3-9][0-9]{8}$/.test(cleaned)) {
    return `+${cleaned}`;
  }
  if (/^\+8801[3-9][0-9]{8}$/.test(cleaned)) {
    return cleaned;
  }
  if (/^\+[1-9][0-9]{7,14}$/.test(cleaned)) {
    return cleaned;
  }
  return null;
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
  initialMode = 'register',
  loading,
  error,
  firebaseUser,
  initialDisplayName,
  requiresRegistrationCompletion,
  onClose,
  onGoogleSignIn,
  onEmailPasswordSignIn,
  onSignOut,
  onCompleteRegistration,
}) => {
  const prefersReducedMotion = useReducedMotion();
  const [authMode, setAuthMode] = useState<AuthModalMode>(initialMode);

  // Register fields (Name + Number + Password + Google)
  const [displayName, setDisplayName] = useState(initialDisplayName || '');
  const [phoneInput, setPhoneInput] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [showRegPassword, setShowRegPassword] = useState(false);
  const [completingReg, setCompletingReg] = useState(false);

  // Login fields (Email + Password)
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [loggingInPassword, setLoggingInPassword] = useState(false);

  const [localError, setLocalError] = useState<string | null>(null);
  const [infoNote, setInfoNote] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setAuthMode(initialMode);
      setLocalError(null);
      setInfoNote(null);
    }
  }, [open, initialMode]);

  useEffect(() => {
    if (initialDisplayName) {
      setDisplayName((prev) => prev || initialDisplayName);
    }
  }, [initialDisplayName]);

  useEffect(() => {
    if (!open) {
      setLocalError(null);
      setInfoNote(null);
    }
  }, [open]);

  if (!open) return null;

  const isGoogleConnected = Boolean(firebaseUser && firebaseUser.emailVerified);
  const activeError = localError || error;
  const busy = loading || completingReg || loggingInPassword;

  const validateRegistrationFields = (): {
    cleanName: string;
    e164: string;
    cleanPassword: string;
  } | null => {
    const cleanName = displayName.trim();
    if (cleanName.length < 2 || cleanName.length > 80) {
      setLocalError('আপনার পূর্ণ নাম কমপক্ষে ২ অক্ষরের মধ্যে লিখুন।');
      return null;
    }

    const e164 = normalizePhoneInput(phoneInput);
    if (!e164) {
      setLocalError('সঠিক ১১ ডিজিটের মোবাইল নাম্বার দিন (যেমন: 01712345678)।');
      return null;
    }

    if (regPassword.length < 6 || regPassword.length > 64) {
      setLocalError('পাসওয়ার্ড কমপক্ষে ৬ থেকে ৬৪ অক্ষরের মধ্যে হতে হবে।');
      return null;
    }

    return { cleanName: cleanName.slice(0, 80), e164, cleanPassword: regPassword };
  };

  // Register Tab Submit: validates Name + Number + Password -> connects Google if needed -> saves registration
  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    setInfoNote(null);

    const validated = validateRegistrationFields();
    if (!validated) return;

    if (!isGoogleConnected || !firebaseUser) {
      const res = await onGoogleSignIn('register');
      if (!res.ok) {
        if (res.error) setLocalError(res.error);
        return;
      }
      if (res.alreadyRegistered) {
        setAuthMode('login');
        setInfoNote('এই Google অ্যাকাউন্টটি আগেই রেজিস্টার করা আছে। নিচে থেকে লগ ইন করুন।');
        return;
      }
      if (!res.user) return;
    }

    setCompletingReg(true);
    try {
      await onCompleteRegistration({
        phoneNumber: validated.e164,
        displayName: validated.cleanName,
        password: validated.cleanPassword,
      });
    } catch (err) {
      setLocalError(
        err instanceof Error && err.message
          ? err.message
          : 'রেজিস্ট্রেশন সম্পন্ন করা যায়নি। আবার চেষ্টা করুন।'
      );
    } finally {
      setCompletingReg(false);
    }
  };

  // Login Tab: Email + Password
  const handlePasswordLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    setInfoNote(null);

    const cleanEmail = loginEmail.trim();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setLocalError('সঠিক ইমেইল অ্যাড্রেস লিখুন (যেমন: name@gmail.com)।');
      return;
    }
    if (!loginPassword || loginPassword.length < 6) {
      setLocalError('আপনার কমপক্ষে ৬ অক্ষরের পাসওয়ার্ড লিখুন।');
      return;
    }

    setLoggingInPassword(true);
    try {
      const res = await onEmailPasswordSignIn(cleanEmail, loginPassword);
      if (!res.ok) {
        if (res.needsRegistration) {
          setAuthMode('register');
          setInfoNote(
            'এই অ্যাকাউন্টের রেজিস্ট্রেশন এখনো সম্পূর্ণ হয়নি। নিচে নাম, নাম্বার ও পাসওয়ার্ড দিয়ে রেজিস্টার সম্পন্ন করুন।'
          );
        } else if (res.error) {
          setLocalError(res.error);
        }
      }
    } finally {
      setLoggingInPassword(false);
    }
  };

  // Login Tab: Google Sign In (NEVER auto-registers unregistered accounts)
  const handleLoginGoogleClick = async () => {
    setLocalError(null);
    setInfoNote(null);
    const res = await onGoogleSignIn('login');
    if (!res.ok) {
      if (res.error) setLocalError(res.error);
      return;
    }
    if (!res.alreadyRegistered) {
      setAuthMode('register');
      setInfoNote(
        'এই Google অ্যাকাউন্ট দিয়ে এখনো রেজিস্ট্রেশন করা হয়নি। সম্পূর্ণ করতে নিচে নাম, মোবাইল নাম্বার ও পাসওয়ার্ড দিন।'
      );
    }
  };

  const userInitial = (
    firebaseUser?.displayName?.[0] ||
    firebaseUser?.email?.[0] ||
    'U'
  ).toUpperCase();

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
        className="w-full sm:max-w-[440px] bg-white border border-[#CFE3F9] rounded-t-3xl sm:rounded-3xl overflow-hidden shadow-[0_24px_60px_rgba(7,29,52,0.32)] max-h-[90dvh] flex flex-col"
      >
        {/* Architectural Deep-Blue Top Banner */}
        <div className="relative bg-gradient-to-br from-[#0B2A4A] via-[#0F4C8C] to-[#1472D6] px-4 pt-3 pb-4 sm:px-5 sm:pt-4 sm:pb-5 text-white shrink-0">
          <div className="w-10 h-1 bg-white/25 rounded-full mx-auto mb-2.5 sm:hidden" />

          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-white text-[#1472D6] flex items-center justify-center shadow-sm">
                <BrandWordmark compact iconOnly />
              </div>
              <div>
                <p className="text-sm font-extrabold tracking-tight text-white">
                  GLOX TOPUP
                </p>
                <p className="text-[11px] text-[#CBE4FF]">
                  নিরাপদ টপ-আপ অ্যাকাউন্ট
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

        {/* Dialog Body */}
        <div className="p-4 sm:p-6 overflow-y-auto flex-1 min-h-0">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={`auth-${authMode}`}
              initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, x: -8 }}
              animate={{ opacity: 1, x: 0 }}
              exit={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, x: 8 }}
              transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            >
              {/* Segmented Login / Register Switch */}
              <div
                role="tablist"
                aria-label="লগ ইন অথবা রেজিস্টার বাছাই করুন"
                className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#EEF6FE] border border-[#D9E8F7] mb-4"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={authMode === 'login'}
                  onClick={() => {
                    setAuthMode('login');
                    setLocalError(null);
                    setInfoNote(null);
                  }}
                  className={`min-h-[40px] px-2 rounded-lg text-xs font-extrabold transition-all cursor-pointer truncate ${
                    authMode === 'login'
                      ? 'bg-white text-[#0B2A4A] shadow-xs'
                      : 'text-[#526A84] hover:text-[#0B2A4A]'
                  }`}
                >
                  লগ ইন
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={authMode === 'register'}
                  onClick={() => {
                    setAuthMode('register');
                    setLocalError(null);
                    setInfoNote(null);
                  }}
                  className={`min-h-[40px] px-2 rounded-lg text-xs font-extrabold transition-all cursor-pointer truncate ${
                    authMode === 'register'
                      ? 'bg-white text-[#1472D6] shadow-xs'
                      : 'text-[#526A84] hover:text-[#0B2A4A]'
                  }`}
                >
                  রেজিস্টার
                </button>
              </div>

              <div className="mb-3.5">
                <h2
                  id="auth-dialog-title"
                  className="text-lg sm:text-xl font-extrabold text-[#0B2A4A] tracking-tight"
                >
                  {authMode === 'login'
                    ? 'আপনার অ্যাকাউন্টে লগ ইন করুন'
                    : 'নতুন অ্যাকাউন্ট রেজিস্টার করুন'}
                </h2>
                <p className="text-xs text-[#526A84] mt-1 leading-relaxed">
                  {authMode === 'login'
                    ? 'ইমেইল ও পাসওয়ার্ড দিয়ে অথবা আগে রেজিস্টার করা Google অ্যাকাউন্ট দিয়ে লগ ইন করুন।'
                    : 'রেজিস্টার করতে আপনার নাম, মোবাইল নাম্বার, পাসওয়ার্ড এবং Google অ্যাকাউন্ট যুক্ত করুন।'}
                </p>
              </div>

              {infoNote && (
                <div className="mb-3.5 p-3 rounded-xl bg-[#EEF6FE] border border-[#CFE3F9] text-xs text-[#0B2A4A] font-semibold leading-relaxed">
                  {infoNote}
                </div>
              )}

              {activeError && (
                <div
                  role="alert"
                  className="mb-3.5 p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 font-semibold leading-relaxed"
                >
                  {activeError}
                </div>
              )}

              {authMode === 'login' ? (
                <div className="space-y-4">
                  {/* Email + Password Login Form */}
                  <form onSubmit={handlePasswordLoginSubmit} className="space-y-3">
                    <div>
                      <label
                        htmlFor="login-email"
                        className="block text-xs font-bold text-[#0B2A4A] mb-1"
                      >
                        ইমেইল (Gmail)
                      </label>
                      <div className="relative">
                        <Mail className="w-4 h-4 text-[#4F9DE8] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          id="login-email"
                          type="email"
                          autoComplete="email"
                          value={loginEmail}
                          onChange={(e) => setLoginEmail(e.target.value)}
                          placeholder="example@gmail.com"
                          className="w-full min-h-[46px] pl-10 pr-3.5 py-2 rounded-xl bg-[#F5FAFF] border border-[#D9E8F7] text-sm font-semibold text-[#0B2A4A] placeholder:text-[#7E93A9] focus:outline-none focus:border-[#1472D6] focus:bg-white transition-colors"
                          required
                        />
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="login-password"
                        className="block text-xs font-bold text-[#0B2A4A] mb-1"
                      >
                        পাসওয়ার্ড
                      </label>
                      <div className="relative">
                        <Lock className="w-4 h-4 text-[#4F9DE8] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          id="login-password"
                          type={showLoginPassword ? 'text' : 'password'}
                          autoComplete="current-password"
                          value={loginPassword}
                          onChange={(e) => setLoginPassword(e.target.value)}
                          placeholder="আপনার পাসওয়ার্ড লিখুন"
                          className="w-full min-h-[46px] pl-10 pr-11 py-2 rounded-xl bg-[#F5FAFF] border border-[#D9E8F7] text-sm font-semibold text-[#0B2A4A] placeholder:text-[#7E93A9] focus:outline-none focus:border-[#1472D6] focus:bg-white transition-colors"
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
                    </div>

                    <button
                      type="submit"
                      disabled={busy}
                      className="w-full min-h-[48px] flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-[#1472D6] hover:bg-[#0E5CB5] disabled:opacity-70 text-white font-bold text-sm transition-colors shadow-xs cursor-pointer"
                    >
                      {loggingInPassword ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          লগ ইন হচ্ছে...
                        </>
                      ) : (
                        <>
                          <span>লগ ইন করুন</span>
                          <ArrowRight className="w-4 h-4" />
                        </>
                      )}
                    </button>
                  </form>

                  {/* Divider */}
                  <div className="relative flex items-center justify-center">
                    <div className="border-t border-[#D9E8F7] w-full" />
                    <span className="bg-white px-3 text-[11px] font-bold text-[#7E93A9] shrink-0">
                      অথবা
                    </span>
                    <div className="border-t border-[#D9E8F7] w-full" />
                  </div>

                  {/* Google Login Button (for already registered accounts) */}
                  <button
                    type="button"
                    onClick={() => void handleLoginGoogleClick()}
                    disabled={busy}
                    className="w-full min-h-[50px] flex items-center justify-between gap-3 px-4 py-2.5 rounded-2xl bg-white hover:bg-[#F5FAFF] border-2 border-[#CFE3F9] hover:border-[#1472D6] disabled:opacity-70 text-[#0B2A4A] font-bold text-sm transition-all shadow-xs active:scale-[0.99] cursor-pointer"
                  >
                    <span className="flex items-center gap-3 min-w-0">
                      {loading ? (
                        <Loader2 className="w-5 h-5 animate-spin text-[#1472D6] shrink-0" />
                      ) : (
                        <GoogleLogo />
                      )}
                      <span className="truncate">
                        {loading
                          ? 'Google যাচাই হচ্ছে...'
                          : 'Google দিয়ে লগ ইন করুন'}
                      </span>
                    </span>
                    <ArrowRight className="w-4 h-4 text-[#1472D6] shrink-0" />
                  </button>
                </div>
              ) : (
                /* REGISTER TAB: Mandatory Name + Number + Password + Google */
                <form onSubmit={handleRegisterSubmit} className="space-y-3">
                  {isGoogleConnected && requiresRegistrationCompletion && (
                    <div className="p-3 rounded-2xl bg-[#EEF6FE] border border-[#CFE3F9] flex items-center justify-between gap-2.5">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-8 h-8 rounded-full bg-[#1472D6] text-white font-extrabold text-xs flex items-center justify-center shrink-0">
                          {userInitial}
                        </div>
                        <div className="min-w-0">
                          <p className="text-[11px] font-extrabold text-[#0F8A4D]">
                            Google সংযুক্ত হয়েছে
                          </p>
                          <p className="text-xs font-semibold text-[#0B2A4A] truncate font-mono-num">
                            {firebaseUser?.email}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void onSignOut()}
                        className="min-h-[32px] px-2.5 rounded-lg bg-white border border-red-200 text-[11px] font-bold text-red-600 hover:bg-red-50 inline-flex items-center gap-1 shrink-0 cursor-pointer"
                      >
                        <LogOut className="w-3 h-3" />
                        বদলান
                      </button>
                    </div>
                  )}

                  {/* 1. Full Name */}
                  <div>
                    <label
                      htmlFor="reg-display-name"
                      className="block text-xs font-bold text-[#0B2A4A] mb-1"
                    >
                      আপনার পূর্ণ নাম <span className="text-red-500">*</span>
                    </label>
                    <div className="relative">
                      <UserCircle2 className="w-4 h-4 text-[#4F9DE8] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="reg-display-name"
                        type="text"
                        maxLength={80}
                        autoComplete="name"
                        value={displayName}
                        onChange={(e) => setDisplayName(e.target.value)}
                        placeholder="আপনার নাম লিখুন"
                        className="w-full min-h-[44px] pl-10 pr-3.5 py-2 rounded-xl bg-[#F5FAFF] border border-[#D9E8F7] text-sm font-semibold text-[#0B2A4A] placeholder:text-[#7E93A9] focus:outline-none focus:border-[#1472D6] focus:bg-white transition-colors"
                        required
                      />
                    </div>
                  </div>

                  {/* 2. Phone Number */}
                  <div>
                    <label
                      htmlFor="reg-phone-number"
                      className="block text-xs font-bold text-[#0B2A4A] mb-1"
                    >
                      মোবাইল নাম্বার <span className="text-red-500">*</span>
                    </label>
                    <div className="flex items-stretch rounded-xl bg-[#F5FAFF] border border-[#D9E8F7] focus-within:border-[#1472D6] focus-within:bg-white transition-colors overflow-hidden">
                      <span className="px-3 bg-[#EEF6FE] border-r border-[#D9E8F7] flex items-center gap-1.5 text-xs font-extrabold text-[#0B2A4A] font-mono-num shrink-0">
                        <Phone className="w-3.5 h-3.5 text-[#1472D6]" />
                        <span>+880</span>
                      </span>
                      <input
                        id="reg-phone-number"
                        type="tel"
                        inputMode="tel"
                        autoComplete="tel"
                        value={phoneInput}
                        onChange={(e) => setPhoneInput(e.target.value)}
                        placeholder="01712345678"
                        className="w-full min-h-[44px] px-3.5 py-2 bg-transparent font-mono-num text-sm font-bold text-[#0B2A4A] placeholder:font-sans placeholder:font-normal placeholder:text-[#7E93A9] focus:outline-none"
                        required
                      />
                    </div>
                  </div>

                  {/* 3. Password */}
                  <div>
                    <label
                      htmlFor="reg-password"
                      className="block text-xs font-bold text-[#0B2A4A] mb-1"
                    >
                      পাসওয়ার্ড (কমপক্ষে ৬ অক্ষর) <span className="text-red-500">*</span>
                    </label>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-[#4F9DE8] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="reg-password"
                        type={showRegPassword ? 'text' : 'password'}
                        minLength={6}
                        maxLength={64}
                        autoComplete="new-password"
                        value={regPassword}
                        onChange={(e) => setRegPassword(e.target.value)}
                        placeholder="নতুন পাসওয়ার্ড লিখুন"
                        className="w-full min-h-[44px] pl-10 pr-11 py-2 rounded-xl bg-[#F5FAFF] border border-[#D9E8F7] text-sm font-semibold text-[#0B2A4A] placeholder:text-[#7E93A9] focus:outline-none focus:border-[#1472D6] focus:bg-white transition-colors"
                        required
                      />
                      <button
                        type="button"
                        onClick={() => setShowRegPassword((prev) => !prev)}
                        aria-label={
                          showRegPassword ? 'Hide password' : 'Show password'
                        }
                        className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 flex items-center justify-center text-[#526A84] hover:text-[#0B2A4A] cursor-pointer"
                      >
                        {showRegPassword ? (
                          <EyeOff className="w-4 h-4" />
                        ) : (
                          <Eye className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </div>

                  {/* 4. Submit with Google */}
                  {!isGoogleConnected ? (
                    <button
                      type="submit"
                      disabled={busy}
                      className="w-full min-h-[50px] mt-1 flex items-center justify-between gap-3 px-4 py-2.5 rounded-2xl bg-white hover:bg-[#F5FAFF] border-2 border-[#CFE3F9] hover:border-[#1472D6] disabled:opacity-70 text-[#0B2A4A] font-bold text-sm transition-all shadow-xs active:scale-[0.99] cursor-pointer"
                    >
                      <span className="flex items-center gap-3 min-w-0">
                        {loading || completingReg ? (
                          <Loader2 className="w-5 h-5 animate-spin text-[#1472D6] shrink-0" />
                        ) : (
                          <GoogleLogo />
                        )}
                        <span className="truncate">
                          {loading || completingReg
                            ? 'রেজিস্টার হচ্ছে...'
                            : 'Google যুক্ত করে রেজিস্টার করুন'}
                        </span>
                      </span>
                      <ArrowRight className="w-4 h-4 text-[#1472D6] shrink-0" />
                    </button>
                  ) : (
                    <button
                      type="submit"
                      disabled={busy}
                      className="w-full min-h-[48px] mt-1 flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-[#0F8A4D] hover:bg-[#0B6F3D] disabled:opacity-70 text-white font-bold text-sm transition-colors shadow-sm cursor-pointer"
                    >
                      {completingReg ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          রেজিস্টার হচ্ছে...
                        </>
                      ) : (
                        <>
                          <CheckCircle2 className="w-4 h-4" />
                          <span>রেজিস্টার সম্পন্ন করুন</span>
                        </>
                      )}
                    </button>
                  )}

                  <p className="text-[11px] text-[#526A84] text-center leading-relaxed pt-0.5">
                    নাম, নাম্বার ও পাসওয়ার্ড দিয়ে Google যুক্ত করলেই অ্যাকাউন্ট চালু হয়ে যাবে।
                  </p>
                </form>
              )}
            </motion.div>
          </AnimatePresence>
        </div>

        {/* Clean Footer Trust Strip */}
        <div className="px-5 py-3 bg-[#F5FAFF] border-t border-[#E3EFFC] flex items-center justify-center gap-2 text-[11px] font-semibold text-[#526A84] shrink-0">
          <ShieldCheck className="w-4 h-4 text-[#1472D6] shrink-0" />
          <span>নাম · নাম্বার · পাসওয়ার্ড ও Google সুরক্ষা</span>
        </div>
      </motion.div>
    </div>
  );
};
