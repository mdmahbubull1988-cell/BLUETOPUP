import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Loader2,
  MessageSquareText,
  Search,
  Trash2,
  XCircle,
} from 'lucide-react';
import type { SmsInboxRecord, SmsInboxStatus, WalletDeposit } from '../types';
import { PaymentMethodMark } from './GameArtwork';
import { QuickSmsAutoMatchCard } from './QuickSmsAutoMatchCard';

interface AdminSmsInboxPanelProps {
  records: SmsInboxRecord[];
  deposits?: WalletDeposit[];
  isProcessing?: boolean;
  onApproveDeposit?: (
    deposit: WalletDeposit,
    approve: boolean,
    options?: { viaSmsAuto?: boolean }
  ) => Promise<boolean | void>;
  onDeleteSms?: (smsId: string) => Promise<void>;
  onClearSms?: (smsIds: string[]) => Promise<void>;
}

function formatSmsDateTime(value: SmsInboxRecord): string {
  try {
    let ms = 0;
    if (typeof value.receivedAtMs === 'number' && value.receivedAtMs > 0) {
      ms = value.receivedAtMs;
    } else if (value.createdAt instanceof Date) {
      ms = value.createdAt.getTime();
    } else if (value.createdAt && typeof value.createdAt === 'object') {
      const c = value.createdAt as { seconds?: number };
      if (typeof c.seconds === 'number') ms = c.seconds * 1000;
    } else if (typeof value.receivedAt === 'string') {
      const parsed = Date.parse(value.receivedAt);
      if (Number.isFinite(parsed)) ms = parsed;
    }
    if (!ms) return '—';
    return new Date(ms).toLocaleString('bn-BD', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '—';
  }
}

const STATUS_META: Record<
  SmsInboxStatus,
  { label: string; className: string; icon: React.ReactNode }
> = {
  matched: {
    label: 'মিলেছে',
    className: 'bg-emerald-50 border-emerald-200 text-emerald-700',
    icon: <CheckCircle2 className="w-3.5 h-3.5" />,
  },
  unmatched: {
    label: 'মেলেনি',
    className: 'bg-slate-100 border-slate-200 text-slate-600',
    icon: <Clock className="w-3.5 h-3.5" />,
  },
  needs_review: {
    label: 'রিভিউ দরকার',
    className: 'bg-amber-50 border-amber-200 text-amber-800',
    icon: <AlertTriangle className="w-3.5 h-3.5" />,
  },
  ignored: {
    label: 'ইগনোর',
    className: 'bg-rose-50/70 border-rose-200/80 text-slate-600',
    icon: <XCircle className="w-3.5 h-3.5 text-rose-500" />,
  },
};

export const AdminSmsInboxPanel: React.FC<AdminSmsInboxPanelProps> = ({
  records,
  deposits = [],
  isProcessing = false,
  onApproveDeposit,
  onDeleteSms,
  onClearSms,
}) => {
  const [filter, setFilter] = useState<'all' | SmsInboxStatus>('all');
  const [search, setSearch] = useState('');
  const [confirmClearAll, setConfirmClearAll] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const counts = useMemo(() => {
    const summary = { all: records.length, matched: 0, unmatched: 0, needs_review: 0, ignored: 0 };
    for (const r of records) {
      if (r.status === 'matched') summary.matched += 1;
      else if (r.status === 'unmatched') summary.unmatched += 1;
      else if (r.status === 'needs_review') summary.needs_review += 1;
      else if (r.status === 'ignored') summary.ignored += 1;
    }
    return summary;
  }, [records]);

  const filtered = useMemo(() => {
    const q = search.trim().toUpperCase();
    return records.filter((rec) => {
      if (filter !== 'all' && rec.status !== filter) return false;
      if (!q) return true;
      return (
        String(rec.trxId || '').toUpperCase().includes(q) ||
        String(rec.method || '').toUpperCase().includes(q) ||
        String(rec.senderNumber || '').toUpperCase().includes(q) ||
        String(rec.reason || '').toUpperCase().includes(q)
      );
    });
  }, [records, filter, search]);

  return (
    <div className="space-y-4">
      {onApproveDeposit && (
        <QuickSmsAutoMatchCard
          deposits={deposits}
          isProcessing={isProcessing}
          onApproveDeposit={onApproveDeposit}
        />
      )}

      <div className="bg-white border border-[#D9E8F7] rounded-2xl p-4 sm:p-5 shadow-xs space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#EEF6FE] text-[#1472D6] flex items-center justify-center shrink-0">
              <MessageSquareText className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-extrabold text-[#0B2A4A]">SMS ইনবক্স (সার্ভার লগ)</h2>
              <p className="text-xs text-[#526A84]">
                Android SMS Forwarder ওয়েবহুক চালু থাকলে এখানে অটো আসা সব SMS-এর লাইভ তালিকা দেখাবে।
              </p>
            </div>
          </div>

          <div className="relative sm:w-64">
            <Search className="w-4 h-4 text-[#7E93A9] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="TrxID, নম্বর বা মেথড..."
              className="w-full min-h-[40px] pl-9 pr-3 rounded-xl bg-[#F5FAFF] border border-[#D9E8F7] text-xs font-semibold text-[#0B2A4A] focus:outline-none focus:border-[#1472D6]"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex flex-wrap bg-[#E6F0FB] p-1 rounded-xl gap-1">
            {(
              [
                ['all', `সব (${counts.all})`],
                ['matched', `মিলেছে (${counts.matched})`],
                ['unmatched', `মেলেনি (${counts.unmatched})`],
                ['needs_review', `রিভিউ দরকার (${counts.needs_review})`],
                ['ignored', `ইগনোর (${counts.ignored})`],
              ] as const
            ).map(([val, label]) => (
              <button
                key={val}
                type="button"
                onClick={() => {
                  setFilter(val);
                  setConfirmClearAll(false);
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap min-h-[34px] ${
                  filter === val
                    ? 'bg-white text-[#1472D6] shadow-xs'
                    : 'text-[#526A84] hover:text-[#0B2A4A]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {onClearSms && filtered.length > 0 && (
            confirmClearAll ? (
              <div className="inline-flex items-center gap-1.5 bg-red-50 border border-red-200 rounded-xl px-2.5 py-1">
                <span className="text-[11px] font-bold text-red-700">
                  {filtered.length}টি SMS মুছবেন?
                </span>
                <button
                  type="button"
                  disabled={isProcessing}
                  onClick={async () => {
                    setConfirmClearAll(false);
                    await onClearSms(filtered.map((r) => r.id));
                  }}
                  className="min-h-[28px] px-2.5 rounded-lg bg-red-600 text-white text-[11px] font-bold cursor-pointer"
                >
                  মুছুন
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClearAll(false)}
                  className="min-h-[28px] px-2 rounded-lg text-[11px] font-bold text-[#526A84] cursor-pointer"
                >
                  না
                </button>
              </div>
            ) : (
              <button
                type="button"
                disabled={isProcessing}
                onClick={() => setConfirmClearAll(true)}
                className="min-h-[36px] px-3 rounded-xl border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60 whitespace-nowrap"
              >
                <Trash2 className="w-3.5 h-3.5" />
                সব মুছুন ({filtered.length})
              </button>
            )
          )}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="bg-white border border-[#D9E8F7] rounded-2xl p-6 text-center text-xs text-[#526A84]">
          এখনো কোনো সার্ভার SMS লগ আসেনি — উপরের <strong>সহজ অটো-ম্যাচ</strong> বক্সে SMS পেস্ট
          করে এখনই ওয়ালেটে টাকা যোগ করতে পারবেন।
        </div>
      ) : (
        <div className="bg-white border border-[#D9E8F7] rounded-2xl shadow-xs overflow-hidden divide-y divide-[#EEF6FE]">
          {filtered.map((rec) => {
            const meta = STATUS_META[rec.status] || STATUS_META.unmatched;
            return (
              <div
                key={rec.id}
                className="p-4 flex flex-col sm:flex-row sm:items-start justify-between gap-3"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <PaymentMethodMark
                    method={rec.method === 'unknown' ? 'SMS' : rec.method}
                    size="sm"
                  />
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold text-[#0B2A4A]">
                        {rec.method === 'unknown' ? 'অজানা প্রেরক' : rec.method}
                      </span>
                      {rec.trxId && (
                        <span className="font-mono-num text-xs font-extrabold text-[#1472D6] bg-[#EEF6FE] px-2 py-0.5 rounded-md">
                          {rec.trxId}
                        </span>
                      )}
                      {rec.amount > 0 && (
                        <span className="font-mono-num text-sm font-extrabold text-[#0F8A4D]">
                          ৳{rec.amount}
                        </span>
                      )}
                    </div>

                    <p className="text-[11px] text-[#526A84]">
                      সময়: {formatSmsDateTime(rec)}
                      {rec.senderNumber ? ` · প্রেরক: ${rec.senderNumber}` : ''}
                      {rec.matchedDepositId ? ` · Deposit: ${rec.matchedDepositId}` : ''}
                    </p>

                    {rec.reason && (
                      <p
                        className={`text-[11px] font-semibold ${
                          rec.status === 'needs_review' ? 'text-amber-700' : 'text-[#526A84]'
                        }`}
                      >
                        কারণ: {rec.reason}
                      </p>
                    )}

                    {rec.rawText && (
                      <p className="text-[11px] text-[#7E93A9] break-words">
                        {rec.rawText}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0 self-start">
                  <span
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-[11px] font-bold ${meta.className}`}
                  >
                    {meta.icon}
                    {meta.label}
                  </span>

                  {onDeleteSms && (
                    confirmDeleteId === rec.id ? (
                      <div className="inline-flex items-center gap-1 bg-red-50 border border-red-200 rounded-lg px-2 py-0.5">
                        <button
                          type="button"
                          disabled={isProcessing || busyId === rec.id}
                          onClick={async () => {
                            setBusyId(rec.id);
                            setConfirmDeleteId(null);
                            try {
                              await onDeleteSms(rec.id);
                            } finally {
                              setBusyId(null);
                            }
                          }}
                          className="min-h-[26px] px-2 rounded bg-red-600 text-white text-[10px] font-bold cursor-pointer"
                        >
                          নিশ্চিত
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="min-h-[26px] px-1.5 text-[10px] font-bold text-[#526A84] cursor-pointer"
                        >
                          না
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        disabled={isProcessing || busyId === rec.id}
                        onClick={() => setConfirmDeleteId(rec.id)}
                        aria-label="SMS মুছুন"
                        title="এই SMS মুছে ফেলুন"
                        className="min-w-[34px] min-h-[34px] rounded-lg border border-red-200 bg-red-50 hover:bg-red-100 text-red-600 flex items-center justify-center cursor-pointer disabled:opacity-50"
                      >
                        {busyId === rec.id ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Trash2 className="w-3.5 h-3.5" />
                        )}
                      </button>
                    )
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
