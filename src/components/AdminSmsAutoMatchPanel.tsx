import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardPaste,
  Copy,
  KeyRound,
  Loader2,
  MessageSquareText,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type { WalletDeposit } from '../types';

export interface SmsPaymentRecord {
  id: string;
  trxId: string;
  amount: number;
  method: 'bKash' | 'Nagad' | 'Rocket' | 'Upay' | 'Unknown';
  sender: string;
  rawSnippet: string;
  status: 'unmatched' | 'matched';
  matchedDepositId?: string;
  receivedAtMs: number;
}

interface AdminSmsAutoMatchPanelProps {
  adminSessionToken: string | null;
  deposits: WalletDeposit[];
  isProcessing: boolean;
  onAutoApproveDeposit: (deposit: WalletDeposit) => Promise<boolean>;
  onSmsRecordsChange?: (records: SmsPaymentRecord[]) => void;
}

interface InboxResponse {
  ok: boolean;
  configured?: boolean;
  envManaged?: boolean;
  keyHint?: string;
  autoApproveEnabled?: boolean;
  records?: SmsPaymentRecord[];
  error?: string;
}

const formatSmsTime = (ms: number): string => {
  try {
    return new Date(ms).toLocaleString('bn-BD', {
      hour: '2-digit',
      minute: '2-digit',
      day: '2-digit',
      month: 'short',
    });
  } catch {
    return '';
  }
};

export const AdminSmsAutoMatchPanel: React.FC<AdminSmsAutoMatchPanelProps> = ({
  adminSessionToken,
  deposits,
  isProcessing,
  onAutoApproveDeposit,
  onSmsRecordsChange,
}) => {
  const [records, setRecords] = useState<SmsPaymentRecord[]>([]);
  const [configured, setConfigured] = useState(false);
  const [envManaged, setEnvManaged] = useState(false);
  const [keyHint, setKeyHint] = useState('');
  const [autoApproveEnabled, setAutoApproveEnabled] = useState(true);
  const [loadingInbox, setLoadingInbox] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [togglingAuto, setTogglingAuto] = useState(false);
  const [rotatingKey, setRotatingKey] = useState(false);
  const [newWebhookKey, setNewWebhookKey] = useState<string | null>(null);
  const [pasteText, setPasteText] = useState('');
  const [pasting, setPasting] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{
    type: 'success' | 'warning' | 'error';
    text: string;
  } | null>(null);
  const [showSetup, setShowSetup] = useState(false);
  const [showInbox, setShowInbox] = useState(false);
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [deletingTrxId, setDeletingTrxId] = useState<string | null>(null);

  const processingDepositIdsRef = useRef<Set<string>>(new Set());
  const processingTrxIdsRef = useRef<Set<string>>(new Set());
  const isMatchingRef = useRef(false);
  const onAutoApproveRef = useRef(onAutoApproveDeposit);
  const depositsRef = useRef(deposits);

  useEffect(() => {
    onAutoApproveRef.current = onAutoApproveDeposit;
  }, [onAutoApproveDeposit]);

  useEffect(() => {
    depositsRef.current = deposits;
  }, [deposits]);

  useEffect(() => {
    onSmsRecordsChange?.(records);
  }, [records, onSmsRecordsChange]);

  const webhookUrl = useMemo(() => {
    if (typeof window === 'undefined') return '/api/sms-webhook';
    return `${window.location.origin}/api/sms-webhook`;
  }, []);

  const authHeaders = useCallback(
    () => ({
      'Content-Type': 'application/json',
      ...(adminSessionToken ? { Authorization: `Bearer ${adminSessionToken}` } : {}),
    }),
    [adminSessionToken]
  );

  const handleCopy = async (field: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(field);
      setTimeout(() => setCopiedField(null), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  const runMatchAndApprove = useCallback(
    async (
      sourceRecords: SmsPaymentRecord[],
      forceManual = false
    ): Promise<{ matched: number; mismatch: number }> => {
      if (!adminSessionToken) return { matched: 0, mismatch: 0 };
      if (!forceManual && !autoApproveEnabled) return { matched: 0, mismatch: 0 };
      if (isMatchingRef.current) return { matched: 0, mismatch: 0 };

      isMatchingRef.current = true;
      setSyncing(true);
      let matched = 0;
      let mismatch = 0;

      try {
        const pendingDeposits = depositsRef.current.filter((d) => d.status === 'pending');
        const unmatchedSmsByTrx = new Map<string, SmsPaymentRecord>();
        for (const rec of sourceRecords) {
          if (rec.status === 'unmatched') {
            unmatchedSmsByTrx.set(rec.trxId.trim().toUpperCase(), rec);
          }
        }

        const updatedLocally = new Map<string, string>();

        for (const dep of pendingDeposits) {
          const depTrx = dep.trxId.trim().toUpperCase();
          if (!depTrx) continue;
          const sms = unmatchedSmsByTrx.get(depTrx);
          if (!sms) continue;

          if (Math.round(dep.amount) !== Math.round(sms.amount)) {
            mismatch += 1;
            continue;
          }

          if (
            processingDepositIdsRef.current.has(dep.id) ||
            processingTrxIdsRef.current.has(depTrx)
          ) {
            continue;
          }

          processingDepositIdsRef.current.add(dep.id);
          processingTrxIdsRef.current.add(depTrx);

          try {
            const approved = await onAutoApproveRef.current(dep);
            if (approved) {
              matched += 1;
              updatedLocally.set(depTrx, dep.id);
              const markRes = await fetch('/api/sms/mark-matched', {
                method: 'POST',
                headers: authHeaders(),
                body: JSON.stringify({ trxId: depTrx, depositId: dep.id }),
              });
              if (markRes.ok) {
                const markData = (await markRes.json()) as {
                  ok: boolean;
                  records?: SmsPaymentRecord[];
                };
                if (markData.ok && Array.isArray(markData.records)) {
                  setRecords(markData.records);
                  updatedLocally.clear();
                }
              }
            }
          } catch {
            // Keep deposit pending if approval throws
          } finally {
            processingDepositIdsRef.current.delete(dep.id);
            processingTrxIdsRef.current.delete(depTrx);
          }
        }

        if (updatedLocally.size > 0) {
          setRecords((prev) =>
            prev.map((rec) => {
              const matchedId = updatedLocally.get(rec.trxId.trim().toUpperCase());
              return matchedId
                ? { ...rec, status: 'matched', matchedDepositId: matchedId }
                : rec;
            })
          );
        }

        if (matched > 0) {
          setStatusMessage({
            type: 'success',
            text: `${matched}টি ডিপোজিট TrxID ও এমাউন্ট মিলে যাওয়ায় স্বয়ংক্রিয়ভাবে অনুমোদিত হয়ে ওয়ালেটে টাকা যোগ হয়েছে।`,
          });
        } else if (mismatch > 0 && forceManual) {
          setStatusMessage({
            type: 'warning',
            text: `${mismatch}টি রিকোয়েস্টের TrxID মিলেছে কিন্তু এমাউন্ট অমিল! নিরাপত্তার জন্য অটো অনুমোদন করা হয়নি।`,
          });
        } else if (forceManual) {
          setStatusMessage({
            type: 'warning',
            text: 'এখনো কোনো পেন্ডিং ডিপোজিটের সাথে নতুন SMS TrxID + Amount মেলেনি।',
          });
        }
      } finally {
        isMatchingRef.current = false;
        setSyncing(false);
      }

      return { matched, mismatch };
    },
    [adminSessionToken, autoApproveEnabled, authHeaders]
  );

  const fetchInbox = useCallback(
    async (silent = false) => {
      if (!adminSessionToken) return;
      if (!silent) setLoadingInbox(true);
      try {
        const res = await fetch('/api/sms/inbox', {
          method: 'GET',
          headers: authHeaders(),
        });
        const data = (await res.json()) as InboxResponse;
        if (res.ok && data.ok) {
          setConfigured(Boolean(data.configured));
          setEnvManaged(Boolean(data.envManaged));
          setKeyHint(data.keyHint || '');
          setAutoApproveEnabled(data.autoApproveEnabled !== false);
          if (Array.isArray(data.records)) {
            setRecords(data.records);
          }
        } else if (!silent) {
          setStatusMessage({
            type: 'error',
            text: data.error || 'SMS ইনবক্স লোড করা যায়নি।',
          });
        }
      } catch {
        if (!silent) {
          setStatusMessage({
            type: 'error',
            text: 'সার্ভারের সাথে সংযোগ পাওয়া যায়নি।',
          });
        }
      } finally {
        if (!silent) setLoadingInbox(false);
      }
    },
    [adminSessionToken, authHeaders]
  );

  // Initial load + 10-second polling while deposits panel is open
  useEffect(() => {
    if (!adminSessionToken) return;
    void fetchInbox(false);
    const interval = window.setInterval(() => {
      void fetchInbox(true);
    }, 10000);
    return () => window.clearInterval(interval);
  }, [adminSessionToken, fetchInbox]);

  // Automatic real-time match when deposits or SMS records update
  useEffect(() => {
    if (!adminSessionToken || !autoApproveEnabled || isProcessing) return;
    const pendingDeposits = deposits.filter((d) => d.status === 'pending');
    if (pendingDeposits.length === 0 || records.length === 0) return;

    const unmatchedExactExists = pendingDeposits.some((dep) => {
      const depTrx = dep.trxId.trim().toUpperCase();
      return records.some(
        (rec) =>
          rec.status === 'unmatched' &&
          rec.trxId.trim().toUpperCase() === depTrx &&
          Math.round(rec.amount) === Math.round(dep.amount)
      );
    });

    if (unmatchedExactExists) {
      void runMatchAndApprove(records, false);
    }
  }, [adminSessionToken, autoApproveEnabled, deposits, isProcessing, records, runMatchAndApprove]);

  const stats = useMemo(() => {
    const unmatchedSms = records.filter((r) => r.status === 'unmatched');
    const unmatchedMap = new Map<string, SmsPaymentRecord>();
    for (const r of unmatchedSms) {
      unmatchedMap.set(r.trxId.trim().toUpperCase(), r);
    }

    let exactMatches = 0;
    let mismatches = 0;
    for (const dep of deposits) {
      if (dep.status !== 'pending') continue;
      const sms = unmatchedMap.get(dep.trxId.trim().toUpperCase());
      if (!sms) continue;
      if (Math.round(dep.amount) === Math.round(sms.amount)) exactMatches += 1;
      else mismatches += 1;
    }

    return {
      unmatchedCount: unmatchedSms.length,
      matchedCount: records.filter((r) => r.status === 'matched').length,
      exactMatches,
      mismatches,
    };
  }, [deposits, records]);

  const handleToggleAutoApprove = async () => {
    if (!adminSessionToken || togglingAuto) return;
    const nextValue = !autoApproveEnabled;
    setTogglingAuto(true);
    try {
      const res = await fetch('/api/sms/settings', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({ autoApproveEnabled: nextValue }),
      });
      const data = (await res.json()) as { ok: boolean; autoApproveEnabled?: boolean; error?: string };
      if (res.ok && data.ok) {
        setAutoApproveEnabled(Boolean(data.autoApproveEnabled));
        setStatusMessage({
          type: 'success',
          text: nextValue
            ? 'অটো SMS ভেরিফিকেশন চালু হয়েছে। TrxID ও Amount মিললেই ওয়ালেটে টাকা যোগ হবে।'
            : 'অটো অনুমোদন সাময়িকভাবে বন্ধ রাখা হয়েছে। শুধু ম্যাচ স্ট্যাটাস দেখাবে।',
        });
      } else {
        setStatusMessage({ type: 'error', text: data.error || 'সেটিংস পরিবর্তন করা যায়নি।' });
      }
    } catch {
      setStatusMessage({ type: 'error', text: 'সেটিংস আপডেট করতে সমস্যা হয়েছে।' });
    } finally {
      setTogglingAuto(false);
    }
  };

  const handlePasteSms = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminSessionToken || !pasteText.trim() || pasting) return;
    setPasting(true);
    setStatusMessage(null);
    try {
      const res = await fetch('/api/sms/paste', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({ rawText: pasteText.trim() }),
      });
      const data = (await res.json()) as {
        ok: boolean;
        added?: number;
        duplicates?: number;
        skipped?: number;
        records?: SmsPaymentRecord[];
        error?: string;
      };
      if (!res.ok || !data.ok) {
        setStatusMessage({
          type: 'error',
          text: data.error || 'SMS যাচাই করতে সমস্যা হয়েছে।',
        });
        return;
      }

      const latestRecords = Array.isArray(data.records) ? data.records : records;
      setRecords(latestRecords);
      setPasteText('');

      const added = data.added || 0;
      const duplicates = data.duplicates || 0;
      const skipped = data.skipped || 0;

      if (added === 0 && duplicates > 0) {
        setStatusMessage({
          type: 'warning',
          text: 'এই SMS-এর TrxID আগে থেকেই ইনবক্সে আছে (ডাবল ক্রেডিট প্রতিরোধে আবার যোগ হয়নি)।',
        });
        await runMatchAndApprove(latestRecords, true);
        return;
      }

      if (added === 0 && skipped > 0) {
        setStatusMessage({
          type: 'warning',
          text: 'আগত টাকা (Received / Cash In)-এর সঠিক TrxID ও Amount পাওয়া যায়নি। পুরো পেমেন্ট SMS কপি করে দিন।',
        });
        return;
      }

      const result = await runMatchAndApprove(latestRecords, false);
      if (result.matched === 0) {
        setStatusMessage({
          type: result.mismatch > 0 ? 'warning' : 'success',
          text:
            result.mismatch > 0
              ? `${added}টি SMS সেভ হয়েছে। কিন্তু ${result.mismatch}টির এমাউন্ট পেন্ডিং রিকোয়েস্টের সাথে অমিল!`
              : `${added}টি নতুন SMS সংরক্ষিত হয়েছে। কাস্টমার একই TrxID ও Amount দিয়ে রিকোয়েস্ট পাঠালেই স্বয়ংক্রিয়ভাবে টাকা যোগ হবে।`,
        });
      }
    } catch {
      setStatusMessage({ type: 'error', text: 'SMS প্রসেস করতে নেটওয়ার্ক সমস্যা হয়েছে।' });
    } finally {
      setPasting(false);
    }
  };

  const handleRotateWebhookKey = async () => {
    if (!adminSessionToken || rotatingKey) return;
    setRotatingKey(true);
    setStatusMessage(null);
    try {
      const res = await fetch('/api/sms/rotate-key', {
        method: 'POST',
        headers: authHeaders(),
      });
      const data = (await res.json()) as {
        ok: boolean;
        webhookKey?: string;
        keyHint?: string;
        error?: string;
      };
      if (res.ok && data.ok && data.webhookKey) {
        setNewWebhookKey(data.webhookKey);
        setKeyHint(data.keyHint || '');
        setConfigured(true);
        setStatusMessage({
          type: 'success',
          text: 'নতুন Webhook Secret Key তৈরি হয়েছে! নিচে থেকে এখনই কপি করে আপনার মোবাইলের SMS Forwarder অ্যাপে বসিয়ে নিন।',
        });
      } else {
        setStatusMessage({
          type: 'error',
          text: data.error || 'Webhook Key তৈরি করা যায়নি।',
        });
      }
    } catch {
      setStatusMessage({ type: 'error', text: 'কী তৈরি করতে সমস্যা হয়েছে।' });
    } finally {
      setRotatingKey(false);
    }
  };

  const handleDeleteRecord = async (trxId: string) => {
    if (!adminSessionToken || deletingTrxId) return;
    setDeletingTrxId(trxId);
    try {
      const res = await fetch(`/api/sms/record/${encodeURIComponent(trxId)}`, {
        method: 'DELETE',
        headers: authHeaders(),
      });
      const data = (await res.json()) as {
        ok: boolean;
        records?: SmsPaymentRecord[];
      };
      if (res.ok && data.ok && Array.isArray(data.records)) {
        setRecords(data.records);
      }
    } catch {
      // Ignore delete error
    } finally {
      setDeletingTrxId(null);
    }
  };

  const handleManualSync = async () => {
    if (!adminSessionToken) return;
    setLoadingInbox(true);
    try {
      const res = await fetch('/api/sms/inbox', {
        method: 'GET',
        headers: authHeaders(),
      });
      const data = (await res.json()) as InboxResponse;
      if (res.ok && data.ok && Array.isArray(data.records)) {
        setRecords(data.records);
        setConfigured(Boolean(data.configured));
        setEnvManaged(Boolean(data.envManaged));
        setKeyHint(data.keyHint || '');
        setAutoApproveEnabled(data.autoApproveEnabled !== false);
        await runMatchAndApprove(data.records, true);
      }
    } catch {
      setStatusMessage({ type: 'error', text: 'রিফ্রেশ করা যায়নি।' });
    } finally {
      setLoadingInbox(false);
    }
  };

  if (!adminSessionToken) {
    return (
      <div className="bg-[#F5FAFF] border border-[#D9E8F7] rounded-2xl p-4 text-xs text-[#526A84] flex items-center gap-2.5">
        <ShieldCheck className="w-4 h-4 text-[#1472D6] shrink-0" />
        <span>
          অটো SMS ভেরিফিকেশন চালু করতে নিরাপদ অ্যাডমিন সেশন দিয়ে পুনরায় আনলক করুন।
        </span>
      </div>
    );
  }

  return (
    <div className="bg-white border border-[#D9E8F7] rounded-2xl shadow-xs overflow-hidden">
      {/* Header */}
      <div className="p-4 sm:p-5 bg-gradient-to-r from-[#F0F7FF] via-white to-[#EEF6FF] border-b border-[#D9E8F7] flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#1472D6] text-white flex items-center justify-center shrink-0 shadow-xs">
            <MessageSquareText className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-sm sm:text-base font-extrabold text-[#0B2A4A] flex flex-wrap items-center gap-2">
              অটো SMS ভেরিফিকেশন ও ওয়ালেট ক্রেডিট
              <span
                className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                  autoApproveEnabled
                    ? 'bg-emerald-100 text-emerald-700'
                    : 'bg-slate-200 text-slate-600'
                }`}
              >
                {autoApproveEnabled ? 'অটো চালু' : 'ম্যানুয়াল'}
              </span>
            </h3>
            <p className="text-[11px] sm:text-xs text-[#526A84] mt-0.5">
              bKash / Nagad / Rocket / Upay-এর <strong>TrxID ও সঠিক Amount</strong> দুটিই মিললে
              স্বয়ংক্রিয়ভাবে কাস্টমারের ওয়ালেটে টাকা যোগ হবে।
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={togglingAuto}
            onClick={handleToggleAutoApprove}
            className={`min-h-[38px] px-3.5 rounded-xl text-xs font-bold border transition cursor-pointer inline-flex items-center gap-2 ${
              autoApproveEnabled
                ? 'bg-emerald-50 border-emerald-200 text-emerald-700 hover:bg-emerald-100'
                : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
            }`}
          >
            <span
              className={`w-2 h-2 rounded-full ${
                autoApproveEnabled ? 'bg-emerald-500' : 'bg-slate-400'
              }`}
            />
            {autoApproveEnabled ? 'অটো অনুমোদন: চালু' : 'অটো অনুমোদন: বন্ধ'}
          </button>

          <button
            type="button"
            disabled={loadingInbox || syncing || isProcessing}
            onClick={handleManualSync}
            className="min-h-[38px] px-3.5 rounded-xl bg-[#1472D6] hover:bg-[#0F5FB5] text-white text-xs font-bold cursor-pointer inline-flex items-center gap-1.5 disabled:opacity-60"
          >
            {loadingInbox || syncing ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <RefreshCw className="w-3.5 h-3.5" />
            )}
            এখনই চেক ও ম্যাচ করুন
          </button>
        </div>
      </div>

      {/* Live metrics bar */}
      <div className="px-4 sm:px-5 py-2.5 bg-[#F8FBFF] border-b border-[#E6F0FB] flex flex-wrap items-center justify-between gap-2 text-[11px] font-semibold">
        <div className="flex flex-wrap items-center gap-3 text-[#526A84]">
          <span>
            অপেক্ষমাণ SMS:{' '}
            <strong className="font-mono-num text-[#0B2A4A]">{stats.unmatchedCount}</strong>
          </span>
          <span>
            ম্যাচ হয়েছে:{' '}
            <strong className="font-mono-num text-[#0F8A4D]">{stats.matchedCount}</strong>
          </span>
          {stats.exactMatches > 0 && (
            <span className="text-[#0F8A4D] inline-flex items-center gap-1">
              <Sparkles className="w-3.5 h-3.5" />
              {stats.exactMatches}টি ম্যাচের জন্য প্রস্তুত
            </span>
          )}
          {stats.mismatches > 0 && (
            <span className="text-red-600 inline-flex items-center gap-1">
              <AlertTriangle className="w-3.5 h-3.5" />
              {stats.mismatches}টি এমাউন্ট অমিল!
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowInbox((v) => !v)}
            className="text-[#1472D6] hover:text-[#0F5FB5] font-bold inline-flex items-center gap-1 cursor-pointer"
          >
            SMS ইনবক্স ({records.length})
            {showInbox ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>
          <span className="text-[#D9E8F7]">|</span>
          <button
            type="button"
            onClick={() => setShowSetup((v) => !v)}
            className="text-[#1472D6] hover:text-[#0F5FB5] font-bold inline-flex items-center gap-1 cursor-pointer"
          >
            <Smartphone className="w-3.5 h-3.5" />
            মোবাইল অটো সেটআপ
            {showSetup ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {/* Feedback Banner */}
      {statusMessage && (
        <div
          className={`mx-4 sm:mx-5 mt-3 rounded-xl px-3.5 py-2.5 text-xs font-semibold flex items-start gap-2 border ${
            statusMessage.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : statusMessage.type === 'warning'
                ? 'bg-amber-50 border-amber-200 text-amber-800'
                : 'bg-red-50 border-red-200 text-red-700'
          }`}
        >
          {statusMessage.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
          ) : (
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          )}
          <span className="flex-1">{statusMessage.text}</span>
          <button
            type="button"
            onClick={() => setStatusMessage(null)}
            className="text-[11px] opacity-70 hover:opacity-100 cursor-pointer"
          >
            ✕
          </button>
        </div>
      )}

      {/* Quick Paste SMS Form */}
      <form onSubmit={handlePasteSms} className="p-4 sm:p-5 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <label
            htmlFor="sms-paste-box"
            className="text-xs font-bold text-[#0B2A4A] flex items-center gap-1.5"
          >
            <ClipboardPaste className="w-4 h-4 text-[#1472D6]" />
            সরাসরি SMS পেস্ট করে অটো ম্যাচ করুন (একের বেশি SMS একসাথে পেস্ট করতে পারবেন)
          </label>
          <span className="text-[10px] font-semibold text-[#526A84] hidden sm:inline">
            কোনো অ্যাপ ছাড়াই সাথে সাথে কাজ করে
          </span>
        </div>

        <div className="flex flex-col sm:flex-row gap-2.5">
          <textarea
            id="sms-paste-box"
            rows={2}
            value={pasteText}
            onChange={(e) => setPasteText(e.target.value)}
            placeholder="উদাহরণ: You have received Tk 500.00 from 017XXXXXXXX. Fee Tk 0.00. Balance Tk 1,500.00. TrxID ABC123XYZ9"
            className="flex-1 rounded-xl bg-[#F5FAFF] border border-[#D9E8F7] px-3 py-2 text-xs font-medium text-[#0B2A4A] placeholder:text-[#7E93A9] focus:outline-none focus:border-[#1472D6] resize-y min-h-[60px]"
          />
          <button
            type="submit"
            disabled={pasting || !pasteText.trim()}
            className="sm:w-44 min-h-[44px] px-4 rounded-xl bg-[#0F8A4D] hover:bg-[#0B6F3D] text-white text-xs font-bold cursor-pointer inline-flex items-center justify-center gap-1.5 disabled:opacity-50 shrink-0 self-stretch sm:self-auto"
          >
            {pasting ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <CheckCircle2 className="w-4 h-4" />
            )}
            SMS চেক ও অটো ম্যাচ
          </button>
        </div>
      </form>

      {/* Collapsible Android SMS Forwarder Setup */}
      {showSetup && (
        <div className="mx-4 sm:mx-5 mb-4 rounded-2xl border border-[#CFE2F7] bg-[#F5FAFF] p-4 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h4 className="text-xs sm:text-sm font-extrabold text-[#0B2A4A] flex items-center gap-1.5">
                <Smartphone className="w-4 h-4 text-[#1472D6]" />
                সম্পূর্ণ অটোমেটিক সেটআপ (Android SMS Forwarder)
              </h4>
              <p className="text-[11px] text-[#526A84] mt-0.5">
                মোবাইলে পেমেন্ট SMS এলেই তা এই Webhook লিংকে অটোমেটিক চলে আসবে এবং পেন্ডিং ডিপোজিটের সাথে মিলে যাবে।
              </p>
            </div>
            <span
              className={`text-[10px] font-bold px-2.5 py-1 rounded-lg border shrink-0 self-start ${
                configured
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                  : 'bg-amber-50 border-amber-200 text-amber-700'
              }`}
            >
              {configured
                ? envManaged
                  ? 'কী সেট করা আছে (ENV)'
                  : `কী সক্রিয় (শেষ ৪: ${keyHint})`
                : 'Webhook Key এখনো তৈরি হয়নি'}
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="bg-white border border-[#D9E8F7] rounded-xl p-3 space-y-1.5">
              <span className="text-[10px] font-bold text-[#526A84] block">
                ১) Webhook URL (POST)
              </span>
              <div className="flex items-center gap-2">
                <code className="flex-1 text-[11px] font-mono-num text-[#0B2A4A] bg-[#F5FAFF] border border-[#E6F0FB] rounded-lg px-2.5 py-1.5 truncate">
                  {webhookUrl}
                </code>
                <button
                  type="button"
                  onClick={() => handleCopy('url', webhookUrl)}
                  className="min-h-[32px] px-2.5 rounded-lg border border-[#D9E8F7] bg-white text-[#1472D6] text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer shrink-0"
                >
                  {copiedField === 'url' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  {copiedField === 'url' ? 'Copied' : 'Copy'}
                </button>
              </div>
            </div>

            <div className="bg-white border border-[#D9E8F7] rounded-xl p-3 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-bold text-[#526A84]">
                  ২) সিক্রেট Webhook Key
                </span>
                {!envManaged && (
                  <button
                    type="button"
                    disabled={rotatingKey}
                    onClick={handleRotateWebhookKey}
                    className="text-[11px] font-bold text-[#1472D6] hover:text-[#0F5FB5] inline-flex items-center gap-1 cursor-pointer disabled:opacity-60"
                  >
                    {rotatingKey ? (
                      <Loader2 className="w-3 h-3 animate-spin" />
                    ) : (
                      <KeyRound className="w-3 h-3" />
                    )}
                    {configured ? 'নতুন Key তৈরি করুন' : 'Webhook Key তৈরি করুন'}
                  </button>
                )}
              </div>

              {newWebhookKey ? (
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2">
                    <code className="flex-1 text-[11px] font-mono-num text-[#0F8A4D] bg-emerald-50 border border-emerald-200 rounded-lg px-2.5 py-1.5 truncate">
                      {newWebhookKey}
                    </code>
                    <button
                      type="button"
                      onClick={() => handleCopy('key', newWebhookKey)}
                      className="min-h-[32px] px-2.5 rounded-lg bg-[#0F8A4D] text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer shrink-0"
                    >
                      {copiedField === 'key' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      Copy
                    </button>
                  </div>
                  <p className="text-[10px] text-amber-700 font-semibold">
                    নিরাপত্তার জন্য এই কী শুধু একবার দেখানো হচ্ছে — এখনই কপি করে সংরক্ষণ করুন এবং কারো সাথে শেয়ার করবেন না।
                  </p>
                </div>
              ) : (
                <p className="text-[11px] text-[#526A84]">
                  {envManaged
                    ? 'সার্ভার সেটিংস (SMS_WEBHOOK_KEY) থেকে সিক্রেট কী ব্যবহৃত হচ্ছে।'
                    : configured
                      ? `সক্রিয় কী-এর শেষ ৪ অক্ষর: ••••${keyHint}। ভুলে গেলে নতুন কী তৈরি করে নিন।`
                      : '“Webhook Key তৈরি করুন” বাটনে ক্লিক করে আপনার গোপন কী তৈরি করুন।'}
                </p>
              )}
            </div>
          </div>

          <div className="bg-white border border-[#D9E8F7] rounded-xl p-3 text-[11px] text-[#526A84] space-y-1.5">
            <p className="font-bold text-[#0B2A4A]">৩) SMS Forwarder অ্যাপে যা বসাবেন:</p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
              <div>
                <span className="text-[10px] font-bold block mb-1">Header:</span>
                <code className="block bg-[#F5FAFF] border border-[#E6F0FB] rounded-lg px-2.5 py-1.5 font-mono-num text-[10px] text-[#0B2A4A] break-all">
                  x-webhook-key: YOUR_SECRET_KEY
                </code>
              </div>
              <div>
                <span className="text-[10px] font-bold block mb-1">JSON Body:</span>
                <code className="block bg-[#F5FAFF] border border-[#E6F0FB] rounded-lg px-2.5 py-1.5 font-mono-num text-[10px] text-[#0B2A4A] break-all">
                  {`{"message":"[sms]","sender":"[from]"}`}
                </code>
              </div>
            </div>
            <p className="text-[10px] text-[#526A84]">
              টিপস: Header না থাকলে Webhook URL-এর শেষে{' '}
              <code className="font-mono-num text-[#0B2A4A]">?key=YOUR_SECRET_KEY</code> যোগ করলেও কাজ করবে।
              পাবলিশ করার আগে চাইলে হোস্টিং Secrets-এ{' '}
              <code className="font-mono-num text-[#0B2A4A]">SMS_WEBHOOK_KEY</code> সেট করে স্থায়ীভাবে নিরাপদ রাখতে পারেন।
            </p>
          </div>
        </div>
      )}

      {/* Collapsible Recent SMS Inbox */}
      {showInbox && (
        <div className="mx-4 sm:mx-5 mb-4 border border-[#D9E8F7] rounded-2xl overflow-hidden">
          <div className="px-3.5 py-2.5 bg-[#F5FAFF] border-b border-[#D9E8F7] flex items-center justify-between text-xs font-bold text-[#0B2A4A]">
            <span>সাম্প্রতিক আসা পেমেন্ট SMS ({records.length})</span>
            <span className="text-[10px] font-semibold text-[#526A84]">
              সর্বশেষ ৮টি দেখানো হচ্ছে
            </span>
          </div>

          {records.length === 0 ? (
            <div className="p-5 text-center text-xs text-[#526A84]">
              এখনো কোনো পেমেন্ট SMS আসেনি। উপরের বক্সে SMS পেস্ট করুন অথবা মোবাইল Webhook চালু করুন।
            </div>
          ) : (
            <div className="divide-y divide-[#EEF5FC]">
              {records.slice(0, 8).map((rec) => (
                <div
                  key={rec.id}
                  className="px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-[#1472D6]">{rec.method}</span>
                      <span className="font-mono-num font-extrabold text-[#0B2A4A]">
                        {rec.trxId}
                      </span>
                      <span className="font-mono-num font-extrabold text-[#0F8A4D]">
                        ৳{rec.amount}
                      </span>
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                          rec.status === 'matched'
                            ? 'bg-emerald-100 text-emerald-700'
                            : 'bg-amber-100 text-amber-700'
                        }`}
                      >
                        {rec.status === 'matched' ? 'Matched ✓' : 'অপেক্ষমাণ'}
                      </span>
                    </div>
                    <p className="text-[10px] text-[#526A84] truncate mt-0.5">
                      {rec.sender ? `প্রেরক: ${rec.sender} · ` : ''}
                      {formatSmsTime(rec.receivedAtMs)}
                      {rec.rawSnippet ? ` · ${rec.rawSnippet}` : ''}
                    </p>
                  </div>

                  {rec.status === 'unmatched' && (
                    <button
                      type="button"
                      disabled={deletingTrxId === rec.trxId}
                      onClick={() => handleDeleteRecord(rec.trxId)}
                      className="min-h-[30px] px-2.5 rounded-lg border border-red-200 bg-red-50 text-red-600 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer self-start sm:self-auto shrink-0 disabled:opacity-50"
                      title="অব্যবহৃত SMS মুছুন"
                    >
                      <Trash2 className="w-3 h-3" />
                      মুছুন
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
