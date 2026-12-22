import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRightLeft,
  Check,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import type { User } from 'firebase/auth';

export const STATIC_ADMIN_SESSION_MARKER = 'static-google-verified';

interface AdminAuthStatus {
  configured: boolean;
  envManaged: boolean;
  authenticated: boolean;
  sessionExpiresAtMs?: number;
  locked: boolean;
  lockedUntilMs: number;
  remainingSeconds: number;
  failedAttempts: number;
  maxAttempts: number;
}

interface AdminAuthGateProps {
  adminSessionToken: string | null;
  firebaseUser: User | null;
  isSignedIn: boolean;
  isAdmin: boolean;
  authLoading: boolean;
  onAuthenticated: (token: string) => void;
  onClearToken: () => void;
  onGoogleSignIn: () => Promise<void> | void;
  onSwitchGoogleAccount: () => Promise<void> | void;
  onBackToStorefront: () => void;
}

function formatCountdown(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export const AdminAuthGate: React.FC<AdminAuthGateProps> = ({
  adminSessionToken,
  firebaseUser,
  isSignedIn,
  isAdmin,
  authLoading,
  onAuthenticated,
  onClearToken,
  onGoogleSignIn,
  onSwitchGoogleAccount,
  onBackToStorefront,
}) => {
  const [status, setStatus] = useState<AdminAuthStatus | null>(null);
  const [staticHostMode, setStaticHostMode] = useState(false);
  const [loadingStatus, setLoadingStatus] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [resetMode, setResetMode] = useState(false);
  const [countdownSec, setCountdownSec] = useState(0);

  const fetchStatus = useCallback(async () => {
    setLoadingStatus(true);
    try {
      const headers: Record<string, string> = {};
      if (adminSessionToken && adminSessionToken !== STATIC_ADMIN_SESSION_MARKER) {
        headers.Authorization = `Bearer ${adminSessionToken}`;
      }
      const resp = await fetch('/api/admin-auth/status', { headers });
      const contentType = resp.headers.get('content-type') || '';
      if (!resp.ok || !contentType.includes('application/json')) {
        // Static hosting (Vercel / Firebase Hosting) has no Express vault server.
        // Fall back safely to verified Google Admin + Firestore security rules.
        setStaticHostMode(true);
        setStatus(null);
        setErrorMsg(null);
        return;
      }
      const data = (await resp.json()) as AdminAuthStatus;
      setStaticHostMode(false);
      setStatus(data);

      if (data.locked && data.lockedUntilMs > Date.now()) {
        setCountdownSec(
          Math.max(1, Math.ceil((data.lockedUntilMs - Date.now()) / 1000))
        );
      } else {
        setCountdownSec(0);
      }

      if (!data.authenticated && adminSessionToken) {
        onClearToken();
      }
    } catch {
      setStaticHostMode(true);
      setStatus(null);
      setErrorMsg(null);
    } finally {
      setLoadingStatus(false);
    }
  }, [adminSessionToken, onClearToken]);

  useEffect(() => {
    void fetchStatus();
  }, [fetchStatus]);

  useEffect(() => {
    if (staticHostMode && isAdmin) {
      onAuthenticated(STATIC_ADMIN_SESSION_MARKER);
    }
  }, [staticHostMode, isAdmin, onAuthenticated]);

  useEffect(() => {
    if (!status?.locked || status.lockedUntilMs <= Date.now()) {
      setCountdownSec(0);
      return;
    }

    const tick = () => {
      const rem = Math.ceil((status.lockedUntilMs - Date.now()) / 1000);
      if (rem <= 0) {
        setCountdownSec(0);
        void fetchStatus();
      } else {
        setCountdownSec(rem);
      }
    };

    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [status?.locked, status?.lockedUntilMs, fetchStatus]);

  const handleFirstSetup = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (!firebaseUser || !isAdmin) {
      setErrorMsg('প্রথমে অনুমোদিত অ্যাডমিন Google অ্যাকাউন্ট দিয়ে যাচাই করুন।');
      return;
    }

    const cleanUser = username.trim();
    if (cleanUser.length < 3 || cleanUser.length > 40) {
      setErrorMsg('অ্যাডমিন নাম কমপক্ষে ৩ থেকে ৪০ অক্ষরের মধ্যে হতে হবে।');
      return;
    }
    if (password.length < 6 || password.length > 64) {
      setErrorMsg('পাসওয়ার্ড কমপক্ষে ৬ থেকে ৬৪ অক্ষরের মধ্যে হতে হবে।');
      return;
    }
    if (password !== confirmPassword) {
      setErrorMsg('দুটি পাসওয়ার্ড এক হয়নি! আবার মিলিয়ে লিখুন।');
      return;
    }

    setSubmitting(true);
    try {
      const firebaseIdToken = await firebaseUser.getIdToken(true);
      const resp = await fetch('/api/admin-auth/setup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          firebaseIdToken,
          username: cleanUser,
          password,
        }),
      });
      const contentType = resp.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        setErrorMsg(
          'ব্যাকএন্ড সার্ভার সংযুক্ত নেই। Vercel/স্ট্যাটিক হোস্টিংয়ে অ্যাডমিন পাসওয়ার্ড ভল্ট সার্ভার চলে না — অনুগ্রহ করে AI Studio-র /#admin লিংক ব্যবহার করুন।'
        );
        return;
      }
      const data = (await resp.json()) as {
        ok?: boolean;
        token?: string;
        error?: string;
      };
      if (!resp.ok || !data.ok || !data.token) {
        setErrorMsg(data.error || 'অ্যাডমিন সেটআপ সম্পন্ন করা যায়নি।');
        await fetchStatus();
        return;
      }
      setPassword('');
      setConfirmPassword('');
      onAuthenticated(data.token);
      setSuccessMsg('অ্যাডমিন নিরাপত্তা ভল্ট সেটআপ সম্পন্ন হয়েছে!');
    } catch {
      setErrorMsg('সার্ভারের সাথে সংযোগ বিচ্ছিন্ন হয়েছে।');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCredentialLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (!firebaseUser || !isAdmin) {
      setErrorMsg('লগইন করতে অনুমোদিত অ্যাডমিন Google অ্যাকাউন্ট যাচাই করুন।');
      return;
    }

    const cleanUser = username.trim();
    if (!cleanUser || !password) {
      setErrorMsg('অ্যাডমিন নাম এবং পাসওয়ার্ড উভয়ই লিখুন।');
      return;
    }

    setSubmitting(true);
    try {
      const firebaseIdToken = await firebaseUser.getIdToken(true);
      const resp = await fetch('/api/admin-auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          firebaseIdToken,
          username: cleanUser,
          password,
        }),
      });
      const contentType = resp.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        setErrorMsg(
          'ব্যাকএন্ড সার্ভার সংযুক্ত নেই। Vercel/স্ট্যাটিক হোস্টিংয়ে অ্যাডমিন পাসওয়ার্ড ভল্ট সার্ভার চলে না — অনুগ্রহ করে AI Studio-র /#admin লিংক ব্যবহার করুন।'
        );
        return;
      }
      const data = (await resp.json()) as {
        ok?: boolean;
        token?: string;
        error?: string;
        locked?: boolean;
        lockedUntilMs?: number;
        remainingSeconds?: number;
        failedAttempts?: number;
        maxAttempts?: number;
        needsSetup?: boolean;
      };

      if (!resp.ok || !data.ok || !data.token) {
        setErrorMsg(data.error || 'ভুল অ্যাডমিন নাম বা পাসওয়ার্ড!');
        setPassword('');
        setStatus((prev) => ({
          configured: !data.needsSetup,
          envManaged: prev?.envManaged ?? false,
          authenticated: false,
          locked: Boolean(data.locked),
          lockedUntilMs: data.lockedUntilMs ?? 0,
          remainingSeconds: data.remainingSeconds ?? 0,
          failedAttempts: data.failedAttempts ?? (prev?.failedAttempts ?? 0),
          maxAttempts: data.maxAttempts ?? 5,
        }));
        return;
      }

      setPassword('');
      onAuthenticated(data.token);
      setSuccessMsg('অ্যাডমিন যাচাই সম্পন্ন হয়েছে!');
    } catch {
      setErrorMsg('সার্ভারের সাথে সংযোগ করা যায়নি।');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (!firebaseUser || !isAdmin) {
      setErrorMsg('রিসেট করতে অনুমোদিত অ্যাডমিন Google অ্যাকাউন্ট দিয়ে যাচাই করুন।');
      return;
    }

    const cleanUser = username.trim();
    if (cleanUser.length < 3 || cleanUser.length > 40) {
      setErrorMsg('নতুন অ্যাডমিন নাম ৩ থেকে ৪০ অক্ষরের মধ্যে হতে হবে।');
      return;
    }
    if (password.length < 6 || password.length > 64) {
      setErrorMsg('নতুন পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।');
      return;
    }
    if (password !== confirmPassword) {
      setErrorMsg('নতুন পাসওয়ার্ড দুটি মিলছে না!');
      return;
    }

    setSubmitting(true);
    try {
      const firebaseIdToken = await firebaseUser.getIdToken(true);
      const resp = await fetch('/api/admin-auth/reset', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          firebaseIdToken,
          newUsername: cleanUser,
          newPassword: password,
        }),
      });
      const contentType = resp.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        setErrorMsg(
          'ব্যাকএন্ড সার্ভার সংযুক্ত নেই। Vercel/স্ট্যাটিক হোস্টিংয়ে অ্যাডমিন পাসওয়ার্ড ভল্ট সার্ভার চলে না — অনুগ্রহ করে AI Studio-র /#admin লিংক ব্যবহার করুন।'
        );
        return;
      }
      const data = (await resp.json()) as {
        ok?: boolean;
        token?: string;
        error?: string;
      };
      if (!resp.ok || !data.ok || !data.token) {
        setErrorMsg(data.error || 'পাসওয়ার্ড রিসেট করা যায়নি।');
        return;
      }
      setPassword('');
      setConfirmPassword('');
      setResetMode(false);
      onAuthenticated(data.token);
      setSuccessMsg('নতুন অ্যাডমিন নাম ও পাসওয়ার্ড সেভ হয়েছে এবং ভল্ট আনলক হয়েছে!');
    } catch {
      setErrorMsg('পাসওয়ার্ড রিসেট করার সময় সমস্যা হয়েছে।');
    } finally {
      setSubmitting(false);
    }
  };

  const isLocked = Boolean(status?.locked && countdownSec > 0);
  const needsSetup = Boolean(status && !status.configured);
  const stepTwoActive = isAdmin;

  return (
    <div className="min-h-screen bg-[#071D36] flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white border border-[#CFE3F9] rounded-3xl overflow-hidden shadow-[0_24px_64px_rgba(3,18,38,0.45)]">
        {/* Top Security Header Band */}
        <div className="bg-gradient-to-br from-[#09223E] via-[#0E437A] to-[#1472D6] px-6 py-6 text-white">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div
                className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 border ${
                  isLocked
                    ? 'bg-red-500/20 border-red-300/40 text-red-100'
                    : 'bg-white/15 border-white/25 text-white'
                }`}
              >
                {isLocked ? (
                  <Lock className="w-6 h-6" />
                ) : resetMode ? (
                  <KeyRound className="w-6 h-6" />
                ) : (
                  <ShieldCheck className="w-6 h-6" />
                )}
              </div>
              <div className="min-w-0">
                <h1 className="text-lg sm:text-xl font-extrabold tracking-tight text-white">
                  {needsSetup
                    ? 'অ্যাডমিন সিকিউরিটি সেটআপ'
                    : resetMode
                    ? 'অ্যাডমিন পাসওয়ার্ড রিসেট'
                    : 'BlueTopUp অ্যাডমিন ভল্ট'}
                </h1>
                <p className="text-xs text-[#CBE4FF] mt-0.5 leading-snug">
                  ২-স্তরের সুরক্ষিত অ্যাডমিন প্রবেশ পথ
                </p>
              </div>
            </div>
          </div>

          {/* 2-Layer Stepper */}
          <div className="mt-5 grid grid-cols-2 gap-2">
            <div
              className={`rounded-xl px-3 py-2 border flex items-center gap-2 text-xs font-bold transition-colors ${
                isAdmin
                  ? 'bg-emerald-500/20 border-emerald-300/45 text-emerald-100'
                  : 'bg-white/15 border-white/30 text-white'
              }`}
            >
              <span
                className={`w-5 h-5 rounded-full flex items-center justify-center text-[11px] font-extrabold shrink-0 font-mono-num ${
                  isAdmin ? 'bg-emerald-400 text-[#07291A]' : 'bg-white text-[#0B2A4A]'
                }`}
              >
                {isAdmin ? <Check className="w-3.5 h-3.5" /> : '1'}
              </span>
              <span className="truncate">Google মালিকানা</span>
            </div>

            <div
              className={`rounded-xl px-3 py-2 border flex items-center gap-2 text-xs font-bold transition-colors ${
                stepTwoActive
                  ? 'bg-white/15 border-white/30 text-white'
                  : 'bg-white/5 border-white/15 text-[#A9CEF5]'
              }`}
            >
              <span
                className={`w-5 h-5 rounded-full flex items-center justify-center text-[11px] font-extrabold shrink-0 font-mono-num ${
                  stepTwoActive
                    ? 'bg-white text-[#0B2A4A]'
                    : 'bg-white/15 text-[#CBE4FF]'
                }`}
              >
                2
              </span>
              <span className="truncate">
                {staticHostMode ? 'Firebase Rules' : 'সিকিউরিটি পাসওয়ার্ড'}
              </span>
            </div>
          </div>
        </div>

        {/* Body */}
        <div className="p-6 space-y-4">
          {errorMsg && (
            <div
              role="alert"
              className="p-3 rounded-xl bg-red-50 border border-red-200 flex items-start gap-2 text-xs text-red-700 font-semibold"
            >
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {successMsg && (
            <div
              role="status"
              className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 flex items-start gap-2 text-xs text-[#0F8A4D] font-semibold"
            >
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{successMsg}</span>
            </div>
          )}

          {loadingStatus && !status && !staticHostMode ? (
            <div className="py-10 flex flex-col items-center justify-center gap-2.5 text-xs text-[#526A84]">
              <Loader2 className="w-6 h-6 animate-spin text-[#1472D6]" />
              <span>সিকিউরিটি ভল্ট যাচাই হচ্ছে...</span>
            </div>
          ) : staticHostMode && isAdmin ? (
            <div className="py-10 flex flex-col items-center justify-center gap-2.5 text-xs text-[#0F8A4D] font-bold">
              <CheckCircle2 className="w-7 h-7" />
              <span>Google মালিকানা যাচাই সম্পন্ন! অ্যাডমিন প্যানেল খোলা হচ্ছে...</span>
            </div>
          ) : !isAdmin ? (
            /* Layer 1: Owner Google Verification */
            <div className="space-y-4">
              {isSignedIn && firebaseUser?.email ? (
                <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 space-y-1.5">
                  <div className="flex items-center gap-2 text-xs font-extrabold text-amber-900">
                    <ShieldAlert className="w-4 h-4 text-amber-700 shrink-0" />
                    <span>অননুমোদিত অ্যাকাউন্ট শনাক্ত হয়েছে</span>
                  </div>
                  <p className="text-xs text-amber-800 leading-relaxed">
                    বর্তমান অ্যাকাউন্ট (<strong className="font-mono-num">{firebaseUser.email}</strong>) অ্যাডমিন হিসেবে অনুমোদিত নয়। অনুগ্রহ করে মালিকের Google অ্যাকাউন্ট নির্বাচন করুন।
                  </p>
                </div>
              ) : (
                <div className="p-4 rounded-2xl bg-[#F5FAFF] border border-[#D9E8F7] space-y-1.5">
                  <p className="text-xs font-extrabold text-[#0B2A4A]">
                    ধাপ ১: মালিকানা যাচাই করুন
                  </p>
                  <p className="text-xs text-[#526A84] leading-relaxed">
                    অন্য কেউ যাতে পাসওয়ার্ড অনুমান বা সেটআপ করতে না পারে, তাই প্রথমে অনুমোদিত অ্যাডমিন Google অ্যাকাউন্ট দিয়ে এক ক্লিকে যাচাই করুন।
                  </p>
                </div>
              )}

              <button
                type="button"
                disabled={authLoading}
                onClick={() => {
                  setErrorMsg(null);
                  if (isSignedIn) {
                    void onSwitchGoogleAccount();
                  } else {
                    void onGoogleSignIn();
                  }
                }}
                className="w-full min-h-[48px] px-4 rounded-xl bg-[#1472D6] hover:bg-[#0E5CB5] disabled:opacity-60 text-white font-bold text-sm flex items-center justify-center gap-2.5 shadow-sm transition-colors cursor-pointer"
              >
                {authLoading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <span className="w-6 h-6 rounded-full bg-white text-[#1472D6] flex items-center justify-center text-xs font-black shrink-0">
                    G
                  </span>
                )}
                <span>
                  {authLoading
                    ? 'Google যাচাই হচ্ছে...'
                    : isSignedIn
                    ? 'অন্য Google অ্যাকাউন্ট নির্বাচন করুন'
                    : 'Google দিয়ে অ্যাডমিন যাচাই করুন'}
                </span>
              </button>
            </div>
          ) : (
            /* Layer 1 Verified Banner + Layer 2 Form */
            <div className="space-y-4">
              <div className="px-3.5 py-2.5 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <CheckCircle2 className="w-4 h-4 text-[#0F8A4D] shrink-0" />
                  <div className="min-w-0">
                    <p className="text-[11px] font-bold text-[#0F8A4D]">
                      মালিকানা যাচাইকৃত
                    </p>
                    <p className="text-xs font-semibold text-[#0B2A4A] font-mono-num truncate">
                      {firebaseUser?.email}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={authLoading}
                  onClick={() => void onSwitchGoogleAccount()}
                  className="min-h-[34px] px-2.5 rounded-lg border border-emerald-300 bg-white hover:bg-emerald-100 text-[#0B6F3D] text-[11px] font-bold inline-flex items-center gap-1 shrink-0 cursor-pointer"
                >
                  <ArrowRightLeft className="w-3 h-3" />
                  <span>বদলান</span>
                </button>
              </div>

              {resetMode ? (
                <form onSubmit={handleResetPassword} className="space-y-3.5">
                  {status?.envManaged ? (
                    <div className="p-3.5 rounded-xl bg-[#F5FAFF] border border-[#D9E8F7] text-xs text-[#0B2A4A] leading-relaxed">
                      অ্যাডমিন নাম ও পাসওয়ার্ড সার্ভারের এনভায়রনমেন্ট সেটিংস দ্বারা নিয়ন্ত্রিত। পরিবর্তন করতে প্রজেক্টের <strong>Settings → Secrets</strong> আপডেট করুন।
                    </div>
                  ) : (
                    <>
                      <div>
                        <label
                          htmlFor="admin-reset-user"
                          className="block text-xs font-bold text-[#0B2A4A] mb-1"
                        >
                          নতুন অ্যাডমিন নাম (Username)
                        </label>
                        <input
                          id="admin-reset-user"
                          type="text"
                          required
                          autoFocus
                          minLength={3}
                          maxLength={40}
                          value={username}
                          onChange={(e) => setUsername(e.target.value)}
                          placeholder="নতুন অ্যাডমিন নাম লিখুন"
                          autoComplete="username"
                          className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#F5FAFF] border border-[#D9E8F7] text-sm font-semibold text-[#0B2A4A] focus:outline-none focus:border-[#1472D6]"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="admin-reset-pass"
                          className="block text-xs font-bold text-[#0B2A4A] mb-1"
                        >
                          নতুন পাসওয়ার্ড
                        </label>
                        <div className="relative">
                          <input
                            id="admin-reset-pass"
                            type={showPassword ? 'text' : 'password'}
                            required
                            minLength={6}
                            maxLength={64}
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            placeholder="কমপক্ষে ৬ অক্ষরের পাসওয়ার্ড"
                            autoComplete="new-password"
                            className="w-full min-h-[44px] pl-3.5 pr-11 rounded-xl bg-[#F5FAFF] border border-[#D9E8F7] text-sm font-semibold text-[#0B2A4A] focus:outline-none focus:border-[#1472D6]"
                          />
                          <button
                            type="button"
                            onClick={() => setShowPassword((v) => !v)}
                            aria-label={showPassword ? 'Hide password' : 'Show password'}
                            className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 flex items-center justify-center text-[#526A84] hover:text-[#0B2A4A] cursor-pointer"
                          >
                            {showPassword ? (
                              <EyeOff className="w-4 h-4" />
                            ) : (
                              <Eye className="w-4 h-4" />
                            )}
                          </button>
                        </div>
                      </div>

                      <div>
                        <label
                          htmlFor="admin-reset-confirm"
                          className="block text-xs font-bold text-[#0B2A4A] mb-1"
                        >
                          পাসওয়ার্ড নিশ্চিত করুন
                        </label>
                        <input
                          id="admin-reset-confirm"
                          type={showPassword ? 'text' : 'password'}
                          required
                          minLength={6}
                          maxLength={64}
                          value={confirmPassword}
                          onChange={(e) => setConfirmPassword(e.target.value)}
                          placeholder="আবার পাসওয়ার্ড লিখুন"
                          autoComplete="new-password"
                          className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#F5FAFF] border border-[#D9E8F7] text-sm font-semibold text-[#0B2A4A] focus:outline-none focus:border-[#1472D6]"
                        />
                      </div>

                      <button
                        type="submit"
                        disabled={submitting}
                        className="w-full min-h-[48px] rounded-xl bg-[#0F8A4D] hover:bg-[#0B6F3D] disabled:opacity-60 text-white font-bold text-sm flex items-center justify-center gap-2 cursor-pointer"
                      >
                        {submitting ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <RefreshCw className="w-4 h-4" />
                        )}
                        নতুন পাসওয়ার্ড সেভ ও প্রবেশ করুন
                      </button>
                    </>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      setResetMode(false);
                      setErrorMsg(null);
                    }}
                    className="w-full min-h-[42px] rounded-xl border border-[#D9E8F7] text-[#1472D6] hover:bg-[#EEF6FE] text-xs font-bold cursor-pointer"
                  >
                    লগইনে ফিরে যান
                  </button>
                </form>
              ) : needsSetup ? (
                <form onSubmit={handleFirstSetup} className="space-y-3.5">
                  <p className="text-xs text-[#526A84] leading-relaxed">
                    প্রথমবার অ্যাডমিন প্যানেলে প্রবেশ করতে আপনার নিজস্ব অ্যাডমিন নাম ও গোপন পাসওয়ার্ড সেট করুন।
                  </p>

                  <div>
                    <label
                      htmlFor="admin-setup-user"
                      className="block text-xs font-bold text-[#0B2A4A] mb-1"
                    >
                      অ্যাডমিন নাম (Username)
                    </label>
                    <input
                      id="admin-setup-user"
                      type="text"
                      required
                      autoFocus
                      minLength={3}
                      maxLength={40}
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder="যেমন: admin_mahbub"
                      autoComplete="username"
                      className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#F5FAFF] border border-[#D9E8F7] text-sm font-semibold text-[#0B2A4A] focus:outline-none focus:border-[#1472D6]"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="admin-setup-pass"
                      className="block text-xs font-bold text-[#0B2A4A] mb-1"
                    >
                      অ্যাডমিন পাসওয়ার্ড
                    </label>
                    <div className="relative">
                      <input
                        id="admin-setup-pass"
                        type={showPassword ? 'text' : 'password'}
                        required
                        minLength={6}
                        maxLength={64}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="কমপক্ষে ৬ অক্ষর"
                        autoComplete="new-password"
                        className="w-full min-h-[44px] pl-3.5 pr-11 rounded-xl bg-[#F5FAFF] border border-[#D9E8F7] text-sm font-semibold text-[#0B2A4A] focus:outline-none focus:border-[#1472D6]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((v) => !v)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 flex items-center justify-center text-[#526A84] hover:text-[#0B2A4A] cursor-pointer"
                      >
                        {showPassword ? (
                          <EyeOff className="w-4 h-4" />
                        ) : (
                          <Eye className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="admin-setup-confirm"
                      className="block text-xs font-bold text-[#0B2A4A] mb-1"
                    >
                      পাসওয়ার্ড নিশ্চিত করুন
                    </label>
                    <input
                      id="admin-setup-confirm"
                      type={showPassword ? 'text' : 'password'}
                      required
                      minLength={6}
                      maxLength={64}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="আবার পাসওয়ার্ড লিখুন"
                      autoComplete="new-password"
                      className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#F5FAFF] border border-[#D9E8F7] text-sm font-semibold text-[#0B2A4A] focus:outline-none focus:border-[#1472D6]"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full min-h-[48px] rounded-xl bg-[#1472D6] hover:bg-[#0E5CB5] disabled:opacity-60 text-white font-bold text-sm flex items-center justify-center gap-2 cursor-pointer"
                  >
                    {submitting ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <ShieldCheck className="w-4 h-4" />
                    )}
                    সেটআপ সম্পন্ন ও প্রবেশ করুন
                  </button>
                </form>
              ) : (
                <form onSubmit={handleCredentialLogin} className="space-y-3.5">
                  {isLocked && (
                    <div className="p-4 rounded-2xl bg-red-50 border border-red-200 text-center space-y-1.5">
                      <div className="inline-flex items-center gap-1.5 text-xs font-extrabold text-red-700">
                        <ShieldAlert className="w-4 h-4" />
                        <span>অ্যাডমিন লগইন সাময়িকভাবে লক করা হয়েছে</span>
                      </div>
                      <p className="text-[11px] text-red-600">
                        ৫ বার ভুল তথ্য দেওয়ায় নিরাপত্তা লক চালু হয়েছে।
                      </p>
                      <p className="font-mono-num text-2xl font-extrabold text-red-700 pt-1">
                        {formatCountdown(countdownSec)}
                      </p>
                    </div>
                  )}

                  {!isLocked && status && status.failedAttempts > 0 && (
                    <div className="px-3 py-2 rounded-xl bg-amber-50 border border-amber-200 text-[11px] font-bold text-amber-800 flex items-center justify-between">
                      <span>ভুল লগইন চেষ্টা</span>
                      <span className="font-mono-num">
                        {status.failedAttempts} / {status.maxAttempts} বার
                      </span>
                    </div>
                  )}

                  <div>
                    <label
                      htmlFor="admin-login-user"
                      className="block text-xs font-bold text-[#0B2A4A] mb-1"
                    >
                      অ্যাডমিন নাম (Username)
                    </label>
                    <input
                      id="admin-login-user"
                      type="text"
                      required
                      autoFocus
                      disabled={isLocked || submitting}
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder="আপনার অ্যাডমিন নাম লিখুন"
                      autoComplete="username"
                      className="w-full min-h-[46px] px-3.5 rounded-xl bg-[#F5FAFF] border border-[#D9E8F7] text-sm font-semibold text-[#0B2A4A] disabled:opacity-60 focus:outline-none focus:border-[#1472D6]"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="admin-login-pass"
                      className="block text-xs font-bold text-[#0B2A4A] mb-1"
                    >
                      পাসওয়ার্ড (Password)
                    </label>
                    <div className="relative">
                      <input
                        id="admin-login-pass"
                        type={showPassword ? 'text' : 'password'}
                        required
                        disabled={isLocked || submitting}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="অ্যাডমিন পাসওয়ার্ড দিন"
                        autoComplete="current-password"
                        className="w-full min-h-[46px] pl-3.5 pr-11 rounded-xl bg-[#F5FAFF] border border-[#D9E8F7] text-sm font-semibold text-[#0B2A4A] disabled:opacity-60 focus:outline-none focus:border-[#1472D6]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((v) => !v)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 flex items-center justify-center text-[#526A84] hover:text-[#0B2A4A] cursor-pointer"
                      >
                        {showPassword ? (
                          <EyeOff className="w-4 h-4" />
                        ) : (
                          <Eye className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={isLocked || submitting}
                    className="w-full min-h-[48px] rounded-xl bg-[#1472D6] hover:bg-[#0E5CB5] disabled:bg-[#94A3B8] disabled:cursor-not-allowed text-white font-bold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer shadow-xs"
                  >
                    {submitting ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : isLocked ? (
                      <Lock className="w-4 h-4" />
                    ) : (
                      <ShieldCheck className="w-4 h-4" />
                    )}
                    {isLocked
                      ? `লকড (${formatCountdown(countdownSec)})`
                      : submitting
                      ? 'যাচাই হচ্ছে...'
                      : 'অ্যাডমিন প্যানেলে প্রবেশ করুন'}
                  </button>

                  {!status?.envManaged && (
                    <div className="flex items-center justify-between pt-0.5 text-xs">
                      <button
                        type="button"
                        onClick={() => {
                          setResetMode(true);
                          setErrorMsg(null);
                          setSuccessMsg(null);
                        }}
                        className="font-bold text-[#1472D6] hover:underline inline-flex items-center gap-1 cursor-pointer"
                      >
                        <KeyRound className="w-3.5 h-3.5" />
                        <span>পাসওয়ার্ড রিসেট করুন</span>
                      </button>
                      <span className="text-[11px] font-semibold text-[#7E93A9] font-mono-num">
                        সর্বোচ্চ ৫ বার চেষ্টা
                      </span>
                    </div>
                  )}
                </form>
              )}
            </div>
          )}

          {/* Footer Meta & Storefront Return */}
          <div className="pt-3 border-t border-[#EEF6FE] space-y-2.5">
            <button
              type="button"
              onClick={onBackToStorefront}
              className="w-full min-h-[44px] rounded-xl border border-[#D9E8F7] text-[#526A84] hover:bg-[#F5FAFF] hover:text-[#0B2A4A] font-bold text-xs inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>কাস্টমার স্টোরফ্রন্টে ফিরে যান</span>
            </button>
            <p className="text-center text-[11px] text-[#7E93A9]">
              ২-স্তরের যাচাইকরণ · ১২ ঘণ্টার এনক্রিপ্টেড সেশন · ৫ বার ভুলে ১০ মিনিট লক
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
