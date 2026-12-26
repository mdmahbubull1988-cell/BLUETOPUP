import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardPaste,
  Clock,
  Info,
  Loader2,
  Sparkles,
  Trash2,
  Zap,
} from 'lucide-react';
import type { WalletDeposit } from '../types';
import {
  matchSmsWithDeposits,
  normalizeTrxId,
  parseBulkPastedSms,
  type ParsedClientSms,
  type SmsDepositMatchResult,
} from '../utils/clientSmsParser';
import { PaymentMethodMark } from './GameArtwork';

interface QuickSmsAutoMatchCardProps {
  deposits: WalletDeposit[];
  isProcessing?: boolean;
  onApproveDeposit: (
    deposit: WalletDeposit,
    approve: boolean,
    options?: { viaSmsAuto?: boolean }
  ) => Promise<boolean | void>;
}

const STORAGE_KEY = 'bluetopup_quick_sms_queue_v1';
const AUTO_APPROVE_KEY = 'bluetopup_quick_sms_auto_v1';
const MAX_SAVED_ITEMS = 60;

function loadSavedQueue(): ParsedClientSms[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is ParsedClientSms =>
          Boolean(item) &&
          typeof item.trxId === 'string' &&
          typeof item.amount === 'number' &&
          item.amount > 0
      )
      .slice(0, MAX_SAVED_ITEMS);
  } catch {
    return [];
  }
}

function saveQueue(items: ParsedClientSms[]): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items.slice(0, MAX_SAVED_ITEMS)));
  } catch {
    // Ignore storage quota errors
  }
}

function formatTimeShort(ms: number): string {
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
}

export const QuickSmsAutoMatchCard: React.FC<QuickSmsAutoMatchCardProps> = ({
  deposits,
  isProcessing = false,
  onApproveDeposit,
}) => {
  const [pasteText, setPasteText] = useState('');
  const [queue, setQueue] = useState<ParsedClientSms[]>(() =>
    typeof window !== 'undefined' ? loadSavedQueue() : []
  );
  const [autoApproveOnMatch, setAutoApproveOnMatch] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem(AUTO_APPROVE_KEY) === 'true';
    } catch {
      return false;
    }
  });
  const [busyTrx, setBusyTrx] = useState<string | null>(null);
  const [batchApproving, setBatchApproving] = useState(false);
  const [showInfo, setShowInfo] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'warning' | 'error';
    text: string;
  } | null>(null);

  const inFlightRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    saveQueue(queue);
  }, [queue]);

  useEffect(() => {
    try {
      window.localStorage.setItem(AUTO_APPROVE_KEY, String(autoApproveOnMatch));
    } catch {
      // Ignore storage error
    }
  }, [autoApproveOnMatch]);

  const enrichedItems = useMemo(() => {
    return queue.map((sms) => ({
      sms,
      match: matchSmsWithDeposits(sms, deposits) as SmsDepositMatchResult,
    }));
  }, [queue, deposits]);

  const counts = useMemo(() => {
    let exact = 0;
    let mismatch = 0;
    let waiting = 0;
    let done = 0;
    for (const item of enrichedItems) {
      if (item.match.status === 'exact') exact += 1;
      else if (item.match.status === 'mismatch') mismatch += 1;
      else if (item.match.status === 'waiting') waiting += 1;
      else done += 1;
    }
    return { exact, mismatch, waiting, done };
  }, [enrichedItems]);

  const approveSingle = useCallback(
    async (sms: ParsedClientSms, deposit: WalletDeposit): Promise<boolean> => {
      const key = `${deposit.id}_${normalizeTrxId(sms.trxId)}`;
      if (inFlightRef.current.has(key)) return false;
      inFlightRef.current.add(key);
      setBusyTrx(sms.trxId);
      try {
        const result = await onApproveDeposit(deposit, true, { viaSmsAuto: true });
        const ok = result !== false;
        if (ok) {
          setFeedback({
            type: 'success',
            text: `৳${deposit.amount} (${deposit.method} · ${deposit.trxId}) সফলভাবে ওয়ালেটে যোগ হয়েছে!`,
          });
        }
        return ok;
      } catch {
        setFeedback({
          type: 'error',
          text: `${deposit.trxId} অনুমোদন করতে সমস্যা হয়েছে। আবার চেষ্টা করুন।`,
        });
        return false;
      } finally {
        inFlightRef.current.delete(key);
        setBusyTrx((prev) => (prev === sms.trxId ? null : prev));
      }
    },
    [onApproveDeposit]
  );

  // Optional hands-free auto-approve while this panel is open
  useEffect(() => {
    if (!autoApproveOnMatch || isProcessing || batchApproving) return;
    const exactMatch = enrichedItems.find(
      (item) => item.match.status === 'exact' && item.match.deposit
    );
    if (!exactMatch || !exactMatch.match.deposit) return;
    const key = `${exactMatch.match.deposit.id}_${normalizeTrxId(exactMatch.sms.trxId)}`;
    if (inFlightRef.current.has(key)) return;
    void approveSingle(exactMatch.sms, exactMatch.match.deposit);
  }, [autoApproveOnMatch, isProcessing, batchApproving, enrichedItems, approveSingle]);

  const handleClipboardPaste = async () => {
    setFeedback(null);
    if (!navigator.clipboard?.readText) {
      setFeedback({
        type: 'warning',
        text: 'আপনার ব্রাউজারে অটো-পেস্ট সাপোর্ট নেই — বক্সে চেপে ধরে Paste করুন।',
      });
      return;
    }
    try {
      const text = await navigator.clipboard.readText();
      if (!text.trim()) {
        setFeedback({
          type: 'warning',
          text: 'ক্লিপবোর্ডে কোনো SMS কপি করা নেই। আগে bKash/Nagad/Rocket SMS কপি করুন।',
        });
        return;
      }
      setPasteText((prev) => (prev.trim() ? `${prev.trim()}\n\n${text.trim()}` : text.trim()));
    } catch {
      setFeedback({
        type: 'warning',
        text: 'পেস্ট অনুমতি পাওয়া যায়নি — নিচের বক্সে চেপে ধরে Paste করুন।',
      });
    }
  };

  const handleCheckAndMatch = (e?: React.FormEvent) => {
    e?.preventDefault();
    const raw = pasteText.trim();
    if (!raw) return;

    const { parsed, skipped } = parseBulkPastedSms(raw);
    if (parsed.length === 0) {
      setFeedback({
        type: 'warning',
        text:
          skipped[0]?.reasonBn ||
          'টাকা আসার (Received / Cash In) সঠিক TrxID ও Amount পাওয়া যায়নি। পুরো SMS কপি করে দিন।',
      });
      return;
    }

    const existingSet = new Set(queue.map((q) => normalizeTrxId(q.trxId)));
    const newlyAdded: ParsedClientSms[] = [];
    let duplicateCount = 0;

    for (const item of parsed) {
      const trx = normalizeTrxId(item.trxId);
      if (existingSet.has(trx)) {
        duplicateCount += 1;
        continue;
      }
      existingSet.add(trx);
      newlyAdded.push(item);
    }

    const nextQueue = [...newlyAdded, ...queue].slice(0, MAX_SAVED_ITEMS);
    setQueue(nextQueue);
    setPasteText('');

    let exactFound = 0;
    let mismatchFound = 0;
    for (const item of newlyAdded) {
      const m = matchSmsWithDeposits(item, deposits);
      if (m.status === 'exact') exactFound += 1;
      else if (m.status === 'mismatch') mismatchFound += 1;
    }

    if (newlyAdded.length === 0 && duplicateCount > 0) {
      setFeedback({
        type: 'warning',
        text: `এই SMS-টি আগে থেকেই নিচের তালিকায় আছে (ডাবল ক্রেডিট প্রতিরোধে আবার যোগ হয়নি)।`,
      });
      return;
    }

    const parts: string[] = [`${newlyAdded.length}টি SMS চেক করা হয়েছে`];
    if (exactFound > 0) parts.push(`${exactFound}টি পেন্ডিং ডিপোজিটের সাথে হুবহু মিলেছে`);
    if (mismatchFound > 0) parts.push(`${mismatchFound}টির টাকা/মেথড অমিল`);
    if (skipped.length > 0) parts.push(`${skipped.length}টি লাইন বাদ গেছে`);

    setFeedback({
      type: exactFound > 0 ? 'success' : mismatchFound > 0 ? 'warning' : 'success',
      text: `${parts.join(' · ')}।`,
    });
  };

  const handleApproveAllExact = async () => {
    const exactList = enrichedItems.filter(
      (item): item is { sms: ParsedClientSms; match: SmsDepositMatchResult & { deposit: WalletDeposit } } =>
        item.match.status === 'exact' && Boolean(item.match.deposit)
    );
    if (exactList.length === 0 || batchApproving) return;

    setBatchApproving(true);
    let successCount = 0;
    try {
      for (const item of exactList) {
        const ok = await approveSingle(item.sms, item.match.deposit);
        if (ok) successCount += 1;
      }
      if (successCount > 0) {
        setFeedback({
          type: 'success',
          text: `${successCount}টি মিলে যাওয়া ডিপোজিট এক সাথে অনুমোদিত হয়ে ওয়ালেটে টাকা যোগ হয়েছে!`,
        });
      }
    } finally {
      setBatchApproving(false);
    }
  };

  const handleRemoveItem = (trxId: string) => {
    const target = normalizeTrxId(trxId);
    setQueue((prev) => prev.filter((item) => normalizeTrxId(item.trxId) !== target));
  };

  const handleClearCompleted = () => {
    const completedSet = new Set(
      enrichedItems
        .filter((i) => i.match.status === 'already_approved' || i.match.status === 'rejected')
        .map((i) => normalizeTrxId(i.sms.trxId))
    );
    setQueue((prev) => prev.filter((i) => !completedSet.has(normalizeTrxId(i.trxId))));
  };

  return (
    <div className="bg-white border border-[#CFE2F7] rounded-2xl shadow-xs overflow-hidden">
      {/* Header */}
      <div className="p-4 sm:p-5 bg-gradient-to-r from-[#EEF6FF] via-white to-[#F5FAFF] border-b border-[#D9E8F7] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#1472D6] text-white flex items-center justify-center shrink-0 shadow-xs">
            <Zap className="w-5 h-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm sm:text-base font-extrabold text-[#0B2A4A]">
                সহজ অটো-ম্যাচ (কোনো সেটআপ লাগবে না)
              </h3>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700">
                এখনই চালু
              </span>
            </div>
            <p className="text-[11px] sm:text-xs text-[#526A84] mt-0.5">
              bKash / Nagad / Rocket SMS কপি করে এখানে পেস্ট করুন — TrxID ও টাকা মিললেই{' '}
              <strong>এক ক্লিকে কাস্টমারের ওয়ালেটে টাকা যোগ হবে।</strong>
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setAutoApproveOnMatch((v) => !v)}
          className={`min-h-[38px] px-3.5 rounded-xl border text-xs font-bold inline-flex items-center gap-2 cursor-pointer shrink-0 self-start sm:self-auto ${
            autoApproveOnMatch
              ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
              : 'bg-white border-[#D9E8F7] text-[#526A84] hover:text-[#0B2A4A]'
          }`}
        >
          <span
            className={`w-2 h-2 rounded-full ${
              autoApproveOnMatch ? 'bg-emerald-500' : 'bg-slate-400'
            }`}
          />
          {autoApproveOnMatch ? 'মিললেই অটো যোগ: চালু' : 'মিললেই অটো যোগ: বন্ধ'}
        </button>
      </div>

      {/* Paste Form */}
      <form onSubmit={handleCheckAndMatch} className="p-4 sm:p-5 space-y-3">
        <textarea
          id="quick-sms-paste-input"
          rows={3}
          value={pasteText}
          onChange={(e) => setPasteText(e.target.value)}
          placeholder="এখানে ১টি বা একসাথে একাধিক bKash / Nagad / Rocket SMS পেস্ট করুন... (যেমন: You have received Tk 500.00 from 017XXXXXXXX. Fee Tk 0.00. TrxID ABC123XYZ9)"
          className="w-full rounded-xl bg-[#F5FAFF] border border-[#D9E8F7] px-3.5 py-2.5 text-xs font-medium text-[#0B2A4A] placeholder:text-[#7E93A9] focus:outline-none focus:border-[#1472D6] resize-y min-h-[78px]"
        />

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleClipboardPaste}
            className="min-h-[42px] px-4 rounded-xl border border-[#CFE2F7] bg-[#EEF6FE] hover:bg-[#DFEEFD] text-[#0B4A93] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <ClipboardPaste className="w-4 h-4" />
            পেস্ট করুন
          </button>

          <button
            type="submit"
            disabled={!pasteText.trim()}
            className="min-h-[42px] px-4 rounded-xl bg-[#1472D6] hover:bg-[#0F5FB5] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <Sparkles className="w-4 h-4" />
            অটো চেক ও ম্যাচ করুন
          </button>

          {counts.exact >= 2 && (
            <button
              type="button"
              disabled={batchApproving || isProcessing}
              onClick={handleApproveAllExact}
              className="min-h-[42px] px-4 rounded-xl bg-[#0F8A4D] hover:bg-[#0B6F3D] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              {batchApproving ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <CheckCircle2 className="w-4 h-4" />
              )}
              সবগুলো যোগ করুন ({counts.exact})
            </button>
          )}
        </div>

        {/* Feedback */}
        {feedback && (
          <div
            className={`rounded-xl px-3.5 py-2.5 text-xs font-semibold flex items-start gap-2 border ${
              feedback.type === 'success'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : feedback.type === 'warning'
                  ? 'bg-amber-50 border-amber-200 text-amber-800'
                  : 'bg-red-50 border-red-200 text-red-700'
            }`}
          >
            {feedback.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
            ) : (
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            )}
            <span className="flex-1">{feedback.text}</span>
            <button
              type="button"
              onClick={() => setFeedback(null)}
              className="text-[11px] opacity-70 hover:opacity-100 cursor-pointer"
            >
              ✕
            </button>
          </div>
        )}
      </form>

      {/* Queue / Match Results */}
      {enrichedItems.length > 0 && (
        <div className="border-t border-[#E6F0FB]">
          <div className="px-4 sm:px-5 py-2.5 bg-[#F8FBFF] border-b border-[#E6F0FB] flex flex-wrap items-center justify-between gap-2 text-[11px] font-semibold">
            <div className="flex flex-wrap items-center gap-3 text-[#526A84]">
              <span>
                ম্যাচ প্রস্তুত:{' '}
                <strong className="font-mono-num text-[#0F8A4D]">{counts.exact}</strong>
              </span>
              <span>
                অপেক্ষমাণ:{' '}
                <strong className="font-mono-num text-[#0B2A4A]">{counts.waiting}</strong>
              </span>
              {counts.mismatch > 0 && (
                <span className="text-amber-700">
                  অমিল: <strong className="font-mono-num">{counts.mismatch}</strong>
                </span>
              )}
            </div>

            {counts.done > 0 && (
              <button
                type="button"
                onClick={handleClearCompleted}
                className="text-[#1472D6] hover:text-[#0F5FB5] font-bold cursor-pointer"
              >
                সম্পন্নগুলো পরিষ্কার ({counts.done})
              </button>
            )}
          </div>

          <div className="divide-y divide-[#EEF5FC] max-h-[380px] overflow-y-auto">
            {enrichedItems.map(({ sms, match }) => {
              const isBusy = busyTrx === sms.trxId || isProcessing || batchApproving;
              const isExact = match.status === 'exact' && match.deposit;
              const isMismatch = match.status === 'mismatch';
              const isApproved = match.status === 'already_approved';

              return (
                <div
                  key={sms.trxId}
                  className={`p-3.5 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                    isExact
                      ? 'bg-emerald-50/40'
                      : isMismatch
                        ? 'bg-amber-50/40'
                        : 'bg-white'
                  }`}
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <PaymentMethodMark
                      method={sms.method === 'any' ? 'SMS' : sms.method}
                      size="sm"
                    />
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-extrabold text-[#0B2A4A]">
                          {sms.method === 'any' ? 'পেমেন্ট SMS' : sms.method}
                        </span>
                        <span className="font-mono-num text-xs font-extrabold text-[#1472D6] bg-[#EEF6FE] px-2 py-0.5 rounded-md">
                          {sms.trxId}
                        </span>
                        <span className="font-mono-num text-sm font-extrabold text-[#0F8A4D]">
                          ৳{sms.amount}
                        </span>
                      </div>

                      {isExact && match.deposit && (
                        <p className="text-[11px] font-bold text-emerald-700">
                          হুবহু মিলেছে — {match.deposit.userName || 'কাস্টমার'} ({match.deposit.method}{' '}
                          ৳{match.deposit.amount})
                        </p>
                      )}

                      {!isExact && match.reasonBn && (
                        <p
                          className={`text-[11px] font-semibold ${
                            isMismatch
                              ? 'text-amber-700'
                              : isApproved
                                ? 'text-emerald-700'
                                : 'text-[#526A84]'
                          }`}
                        >
                          {match.reasonBn}
                        </p>
                      )}

                      <p className="text-[10px] text-[#7E93A9] truncate">
                        {sms.senderNumber ? `নম্বর: ${sms.senderNumber} · ` : ''}
                        {formatTimeShort(sms.parsedAtMs)}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0 self-start sm:self-center">
                    {isExact && match.deposit ? (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void approveSingle(sms, match.deposit!)}
                        className="min-h-[36px] px-3.5 rounded-xl bg-[#0F8A4D] hover:bg-[#0B6F3D] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60 whitespace-nowrap"
                      >
                        {busyTrx === sms.trxId ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <CheckCircle2 className="w-3.5 h-3.5" />
                        )}
                        টাকা যোগ করুন
                      </button>
                    ) : isMismatch ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-100 text-amber-800 text-[11px] font-bold">
                        <AlertTriangle className="w-3.5 h-3.5" />
                        অমিল
                      </span>
                    ) : isApproved ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-100 text-emerald-700 text-[11px] font-bold">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        যোগ হয়েছে
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#EEF6FE] text-[#1472D6] text-[11px] font-bold">
                        <Clock className="w-3.5 h-3.5" />
                        অপেক্ষমাণ
                      </span>
                    )}

                    <button
                      type="button"
                      onClick={() => handleRemoveItem(sms.trxId)}
                      aria-label="তালিকা থেকে সরান"
                      title="তালিকা থেকে সরান"
                      className="min-w-[34px] min-h-[34px] rounded-lg border border-[#D9E8F7] bg-white hover:bg-red-50 hover:border-red-200 text-[#7E93A9] hover:text-red-600 flex items-center justify-center cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Honest Simple Bengali Guide for 24/7 Hands-Free Auto-Credit */}
      <div className="border-t border-[#E6F0FB] bg-[#F8FBFF]">
        <button
          type="button"
          onClick={() => setShowInfo((v) => !v)}
          className="w-full px-4 sm:px-5 py-2.5 flex items-center justify-between gap-2 text-[11px] font-bold text-[#0B4A93] cursor-pointer hover:bg-[#EEF6FE]/60 transition"
        >
          <span className="inline-flex items-center gap-1.5">
            <Info className="w-3.5 h-3.5" />
            ২৪ ঘণ্টা হাত না লাগিয়ে সম্পূর্ণ অটো টাকা যোগ কীভাবে হয়?
          </span>
          {showInfo ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
        </button>

        {showInfo && (
          <div className="px-4 sm:px-5 pb-4 text-[11px] text-[#355B86] leading-relaxed space-y-2">
            <p>
              <strong>সহজ সত্য:</strong> পার্সোনাল বিকাশ, নগদ বা রকেট নম্বরের কোনো পাবলিক API নেই —
              টাকা আসার একমাত্র প্রমাণ হলো আপনার সিমের SMS। তাই এই বক্সটি কোনো সেটআপ ছাড়াই এখন
              সরাসরি কাজ করছে।
            </p>
            <p className="font-bold text-[#0B2A4A]">
              অন্য বড় ওয়েবসাইটের মতো ২৪ ঘণ্টা অটো ক্রেডিটের ২টি পথ:
            </p>
            <ol className="list-decimal list-inside space-y-1">
              <li>
                <strong>পেমেন্ট গেটওয়ে API (সবচেয়ে সহজ ও প্রফেশনাল):</strong> UddoktaPay, bKash
                Merchant বা SSLCommerz-এর অ্যাকাউন্ট ও API Key নিলে কাস্টমার টাকা দেওয়ার সাথে সাথে
                ওয়ালেটে অটো যোগ হবে।
              </li>
              <li>
                <strong>Android SMS Forwarder + Vercel Webhook:</strong> আপনার ফোনে SMS Forwarder
                অ্যাপ বসিয়ে সেটিংসের <strong>অটো ডিপোজিট (SMS)</strong> নির্দেশনা অনুসরণ করলে
                বিনা API-তেই ২৪ ঘণ্টা অটো ভেরিফাই হবে।
              </li>
            </ol>
          </div>
        )}
      </div>
    </div>
  );
};
