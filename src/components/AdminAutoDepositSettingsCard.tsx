import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  Loader2,
  MessageSquareText,
  Save,
  ShieldAlert,
} from 'lucide-react';
import { auth } from '../firebase';
import type { StoreSettings } from '../types';
import { PaymentMethodMark } from './GameArtwork';

interface AdminAutoDepositSettingsCardProps {
  settings: StoreSettings;
  adminSessionToken: string | null;
  onSaveSettings: (next: Omit<StoreSettings, 'id' | 'updatedAt'>) => Promise<void>;
}

const DEFAULT_METHODS = { bKash: true, Nagad: true, Rocket: true };

function normalizeMethodsMap(
  raw: StoreSettings['autoDepositMethods']
): { bKash: boolean; Nagad: boolean; Rocket: boolean } {
  if (!raw) return { ...DEFAULT_METHODS };
  if (Array.isArray(raw)) {
    const lower = new Set(raw.map((item) => item.toLowerCase()));
    return {
      bKash: lower.has('bkash'),
      Nagad: lower.has('nagad'),
      Rocket: lower.has('rocket'),
    };
  }
  return {
    bKash: raw.bKash !== false,
    Nagad: raw.Nagad !== false,
    Rocket: raw.Rocket !== false,
  };
}

export const AdminAutoDepositSettingsCard: React.FC<AdminAutoDepositSettingsCardProps> = ({
  settings,
  adminSessionToken,
  onSaveSettings,
}) => {
  const [enabled, setEnabled] = useState(settings.autoDepositEnabled !== false);
  const [maxAmount, setMaxAmount] = useState(String(settings.autoApproveMax ?? 50000));
  const [methods, setMethods] = useState(() => normalizeMethodsMap(settings.autoDepositMethods));
  const [saving, setSaving] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [serverConfigured, setServerConfigured] = useState<boolean | null>(null);

  useEffect(() => {
    setEnabled(settings.autoDepositEnabled !== false);
    setMaxAmount(String(settings.autoApproveMax ?? 50000));
    setMethods(normalizeMethodsMap(settings.autoDepositMethods));
  }, [settings.autoDepositEnabled, settings.autoApproveMax, settings.autoDepositMethods]);

  useEffect(() => {
    let active = true;
    const loadStatus = async () => {
      try {
        let token = adminSessionToken;
        if (auth.currentUser) {
          try {
            token = await auth.currentUser.getIdToken();
          } catch {
            // keep adminSessionToken fallback
          }
        }
        if (!token) {
          if (active) setServerConfigured(null);
          return;
        }
        let res = await fetch('/api/sms-status', {
          headers: { Authorization: `Bearer ${token}` },
        });
        // Express preview server checks adminSessionToken instead of Firebase ID token
        if (!res.ok && adminSessionToken && token !== adminSessionToken) {
          res = await fetch('/api/sms-status', {
            headers: { Authorization: `Bearer ${adminSessionToken}` },
          });
        }
        if (!res.ok) {
          if (active) setServerConfigured(false);
          return;
        }
        const data = (await res.json()) as { configured?: boolean };
        if (active) setServerConfigured(Boolean(data.configured));
      } catch {
        if (active) setServerConfigured(false);
      }
    };
    void loadStatus();
    return () => {
      active = false;
    };
  }, [adminSessionToken]);

  const webhookUrl = useMemo(() => {
    if (typeof window === 'undefined') return '/api/sms-webhook';
    return `${window.location.origin}/api/sms-webhook`;
  }, []);

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(webhookUrl);
    } catch {
      // ignore
    }
    setCopiedUrl(true);
    window.setTimeout(() => setCopiedUrl(false), 1600);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanMax = Math.min(1000000, Math.max(1, Math.round(Number(maxAmount) || 50000)));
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
        adEnabled: Boolean(settings.adEnabled),
        adTitle: settings.adTitle || '',
        adSubtitle: settings.adSubtitle || '',
        adImageUrl: settings.adImageUrl || '',
        adLinkUrl: settings.adLinkUrl || '',
        adCtaText: settings.adCtaText || 'অফারটি দেখুন',
        fbPixelId: settings.fbPixelId || '',
        googleTagId: settings.googleTagId || '',
        autoDepositEnabled: enabled,
        autoApproveMax: cleanMax,
        autoDepositMethods: {
          bKash: methods.bKash,
          Nagad: methods.Nagad,
          Rocket: methods.Rocket,
        },
      });
      setMaxAmount(String(cleanMax));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form
      onSubmit={handleSave}
      className="bg-white border border-[#D9E8F7] rounded-2xl p-5 shadow-xs space-y-4 max-w-4xl"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#EEF6FE] text-[#1472D6] flex items-center justify-center shrink-0">
            <MessageSquareText className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-sm sm:text-base font-extrabold text-[#0B2A4A]">
              অটো ডিপোজিট (SMS)
            </h3>
            <p className="text-xs text-[#526A84]">
              মোবাইল থেকে আসা bKash / Nagad / Rocket SMS-এর সাথে TrxID, এমাউন্ট ও মেথড মিলিয়ে
              স্বয়ংক্রিয়ভাবে ডিপোজিট অনুমোদন করুন।
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setEnabled((v) => !v)}
          className={`min-h-[40px] px-4 rounded-xl text-xs font-bold border cursor-pointer shrink-0 ${
            enabled
              ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
              : 'bg-slate-100 border-slate-200 text-slate-600'
          }`}
        >
          {enabled ? 'চালু আছে (ON)' : 'বন্ধ আছে (OFF)'}
        </button>
      </div>

      {/* Server config status line (never reveals any secret) */}
      <div
        className={`rounded-xl border px-3.5 py-2.5 text-xs font-semibold flex items-center gap-2 ${
          serverConfigured === true
            ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
            : serverConfigured === false
              ? 'bg-amber-50 border-amber-200 text-amber-800'
              : 'bg-[#F5FAFF] border-[#D9E8F7] text-[#526A84]'
        }`}
      >
        {serverConfigured === true ? (
          <>
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            সার্ভার স্ট্যাটাস: অটো ডিপোজিট সক্রিয় ও কনফিগার করা আছে।
          </>
        ) : serverConfigured === false ? (
          <>
            <ShieldAlert className="w-4 h-4 shrink-0" />
            সার্ভার স্ট্যাটাস: কনফিগার করা হয়নি (সার্ভারে FIREBASE_SERVICE_ACCOUNT_JSON ও
            SMS_WEBHOOK_SECRET সেট না হওয়া পর্যন্ত ম্যানুয়াল অনুমোদন চলবে)।
          </>
        ) : (
          <span>সার্ভার স্ট্যাটাস যাচাই করতে অ্যাডমিন সেশন আনলক রাখুন।</span>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label
            htmlFor="auto-deposit-max"
            className="block text-xs font-bold text-[#0B2A4A] mb-1.5"
          >
            সর্বোচ্চ অটো-অ্যাপ্রুভ এমাউন্ট (BDT)
          </label>
          <input
            id="auto-deposit-max"
            type="number"
            min={1}
            max={1000000}
            required
            value={maxAmount}
            onChange={(e) => setMaxAmount(e.target.value)}
            className="w-full min-h-[44px] px-3 rounded-xl bg-[#F5FAFF] border border-[#D9E8F7] font-mono-num text-sm font-bold text-[#0B2A4A]"
          />
          <p className="text-[11px] text-[#526A84] mt-1">
            এর বেশি টাকার ডিপোজিট সবসময় ম্যানুয়ালি অ্যাডমিন যাচাই করবেন।
          </p>
        </div>

        <div>
          <span className="block text-xs font-bold text-[#0B2A4A] mb-1.5">
            Webhook URL (SMS Forwarder অ্যাপে বসান)
          </span>
          <div className="flex items-center gap-2">
            <code className="flex-1 min-h-[44px] flex items-center text-[11px] font-mono-num text-[#0B2A4A] bg-[#F5FAFF] border border-[#D9E8F7] rounded-xl px-3 truncate">
              {webhookUrl}
            </code>
            <button
              type="button"
              onClick={handleCopyUrl}
              className="min-h-[44px] px-3 rounded-xl border border-[#D9E8F7] bg-white text-[#1472D6] text-xs font-bold inline-flex items-center gap-1 cursor-pointer shrink-0"
            >
              {copiedUrl ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              {copiedUrl ? 'Copied' : 'Copy'}
            </button>
          </div>
          <p className="text-[11px] text-[#526A84] mt-1">
            নিরাপত্তার জন্য সিক্রেট কী এখানে দেখানো হয় না — সার্ভার এনভায়রনমেন্টে সংরক্ষিত থাকে।
          </p>
        </div>
      </div>

      {/* Compact 3-Step Vercel + Android SMS Forwarder Setup Guide */}
      <div className="rounded-xl bg-[#F5FAFF] border border-[#D9E8F7] p-3.5 space-y-2 text-xs text-[#0B2A4A]">
        <p className="font-extrabold text-[#0B4A93]">
          অটো টাকা যোগ চালু করার ৩টি সহজ ধাপ:
        </p>
        <ol className="list-decimal list-inside space-y-1.5 text-[11px] text-[#355B86] leading-relaxed">
          <li>
            <strong>Vercel → Settings → Environment Variables</strong>-এ{' '}
            <code className="px-1 py-0.5 rounded bg-white border border-[#D9E8F7] font-mono-num">
              FIREBASE_SERVICE_ACCOUNT_JSON
            </code>{' '}
            (glox-topup Firebase Service Account JSON এক লাইনে) ও{' '}
            <code className="px-1 py-0.5 rounded bg-white border border-[#D9E8F7] font-mono-num">
              SMS_WEBHOOK_SECRET
            </code>{' '}
            (নিজের লম্বা গোপন কোড) যোগ করে Redeploy দিন।
          </li>
          <li>
            আপনার বিকাশ/নগদ/রকেট সিম থাকা Android ফোনে <strong>SMS Forwarder</strong> অ্যাপে
            উপরের Webhook URL বসান, Header দিন{' '}
            <code className="px-1 py-0.5 rounded bg-white border border-[#D9E8F7] font-mono-num">
              x-webhook-secret
            </code>{' '}
            (একই গোপন কোড), আর JSON Body দিন:{' '}
            <code className="px-1 py-0.5 rounded bg-white border border-[#D9E8F7] font-mono-num">
              {`{"from":"[from]","text":"[text]"}`}
            </code>
          </li>
          <li>
            একটি টেস্ট SMS পাঠিয়ে <strong>SMS ইনবক্স</strong> ট্যাবে দেখুন — TrxID ও টাকা মিললেই
            কাস্টমারের ওয়ালেটে টাকা অটোমেটিক যোগ হয়ে যাবে।
          </li>
        </ol>
      </div>

      <div>
        <span className="block text-xs font-bold text-[#0B2A4A] mb-2">
          সক্রিয় পেমেন্ট মেথড (আলাদাভাবে চালু/বন্ধ করুন)
        </span>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          {(['bKash', 'Nagad', 'Rocket'] as const).map((method) => {
            const active = methods[method];
            return (
              <button
                key={method}
                type="button"
                onClick={() =>
                  setMethods((prev) => ({
                    ...prev,
                    [method]: !prev[method],
                  }))
                }
                className={`min-h-[46px] px-3 rounded-xl border flex items-center justify-between gap-2 cursor-pointer transition ${
                  active
                    ? 'bg-[#EEF6FE] border-[#1472D6] text-[#0B2A4A]'
                    : 'bg-[#F8FAFC] border-[#D9E8F7] text-[#7E93A9]'
                }`}
              >
                <span className="inline-flex items-center gap-2 text-xs font-bold">
                  <PaymentMethodMark method={method} size="sm" />
                  {method}
                </span>
                <span
                  className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                    active ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-200 text-slate-600'
                  }`}
                >
                  {active ? 'চালু' : 'বন্ধ'}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <button
        type="submit"
        disabled={saving}
        className="min-h-[46px] px-5 rounded-xl bg-[#1472D6] hover:bg-[#0E5CB5] disabled:opacity-60 text-white text-xs sm:text-sm font-bold inline-flex items-center gap-2 cursor-pointer"
      >
        {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
        অটো ডিপোজিট সেটিংস সেভ করুন
      </button>
    </form>
  );
};
