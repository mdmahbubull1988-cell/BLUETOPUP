import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowDownLeft,
  ArrowUpFromLine,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  Gamepad2,
  Loader2,
  RotateCcw,
  XCircle,
} from 'lucide-react';
import type {
  OrderStatus,
  TopUpOrder,
  TransactionType,
  WalletTransaction,
} from '../types';

interface HistoryViewProps {
  isSignedIn: boolean;
  orders: TopUpOrder[];
  transactions: WalletTransaction[];
  isSubmitting: boolean;
  onRequireSignIn: (mode?: 'login' | 'register') => void;
  onGoHome: () => void;
  onGoToWithdraw: () => void;
  onCancelOrder: (order: TopUpOrder) => Promise<void>;
}

function formatTimestamp(ts: TopUpOrder['createdAt']): string {
  if (!ts) return 'Just now';
  if (ts instanceof Date) {
    return ts.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    });
  }
  if (typeof ts === 'object' && 'seconds' in ts) {
    return new Date(ts.seconds * 1000).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    });
  }
  return 'Just now';
}

function getTxSummary(type: TransactionType): { label: string; isCredit: boolean } {
  switch (type) {
    case 'deposit_approved':
      return { label: 'Deposit Approved', isCredit: true };
    case 'order_hold':
      return { label: 'Order Escrow Hold', isCredit: false };
    case 'order_completed':
      return { label: 'Order Completed', isCredit: false };
    case 'order_refund':
      return { label: 'Order Refunded', isCredit: true };
    case 'withdraw_hold':
      return { label: 'Withdraw Hold', isCredit: false };
    case 'withdraw_paid':
      return { label: 'Withdraw Paid', isCredit: false };
    case 'withdraw_refund':
      return { label: 'Withdraw Returned', isCredit: true };
    case 'admin_credit':
      return { label: 'Admin Wallet Credit', isCredit: true };
    case 'admin_debit':
      return { label: 'Admin Wallet Adjustment', isCredit: false };
    case 'spin_fee':
      return { label: 'Giveaway Spin Fee', isCredit: false };
    case 'spin_reward':
      return { label: 'Giveaway Spin Win', isCredit: true };
  }
}

export const HistoryView: React.FC<HistoryViewProps> = ({
  isSignedIn,
  orders,
  transactions,
  isSubmitting,
  onRequireSignIn,
  onGoHome,
  onGoToWithdraw,
  onCancelOrder,
}) => {
  const [filter, setFilter] = useState<'all' | OrderStatus | 'ledger'>('all');
  const [nowMs, setNowMs] = useState(Date.now());

  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const filtered =
    filter === 'all' || filter === 'ledger'
      ? orders
      : orders.filter((o) => o.status === filter);

  return (
    <div className="space-y-5 pb-8">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[#0B2A4A]">Order &amp; Wallet History</h1>
          <p className="text-xs text-[#526A84]">
            অ্যাডমিন কনফার্মের আগে বা সময় পেরিয়ে গেলে টাকা ওয়ালেটে ফেরত ও উইথড্র করা যাবে
          </p>
        </div>

        <div className="inline-flex flex-wrap bg-[#E6F0FB] p-1 rounded-xl self-start sm:self-auto gap-0.5">
          {(['all', 'pending', 'completed', 'cancelled', 'ledger'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setFilter(tab)}
              className={`px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-bold capitalize transition-colors cursor-pointer whitespace-nowrap min-h-[36px] ${
                filter === tab
                  ? 'bg-white text-[#1472D6] shadow-xs'
                  : 'text-[#526A84] hover:text-[#0B2A4A]'
              }`}
            >
              {tab === 'ledger' ? 'Wallet Log' : tab}
            </button>
          ))}
        </div>
      </div>

      {!isSignedIn ? (
        <div className="bg-white border border-[#CFE3F9] rounded-3xl overflow-hidden shadow-xs max-w-lg mx-auto">
          <div className="bg-gradient-to-r from-[#0B2A4A] to-[#1472D6] px-6 py-4 text-white">
            <h2 className="text-base font-extrabold">অর্ডার ও ওয়ালেট হিস্ট্রি লক করা আছে</h2>
            <p className="text-[11px] text-[#CBE4FF]">অ্যাকাউন্ট রেজিস্ট্রেশনের পর আনলক হবে</p>
          </div>
          <div className="p-6 text-center space-y-4">
            <p className="text-xs sm:text-sm text-[#526A84] leading-relaxed">
              আপনার অর্ডার, রিফান্ড ও লেনদেনের সব তথ্য দেখতে আগে নাম, নাম্বার, পাসওয়ার্ড ও Google দিয়ে অ্যাকাউন্ট রেজিস্ট্রেশন সম্পূর্ণ করুন।
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={() => onRequireSignIn('register')}
                className="w-full sm:w-auto min-h-[46px] px-5 py-2.5 rounded-xl bg-[#1472D6] hover:bg-[#0E5CB5] text-white text-sm font-bold cursor-pointer"
              >
                অ্যাকাউন্ট রেজিস্টার করুন
              </button>
              <button
                type="button"
                onClick={() => onRequireSignIn('login')}
                className="w-full sm:w-auto min-h-[46px] px-5 py-2.5 rounded-xl border border-[#CFE3F9] bg-[#F5FAFF] hover:bg-[#EEF6FE] text-[#0B2A4A] text-sm font-bold cursor-pointer"
              >
                লগ ইন করুন
              </button>
            </div>
          </div>
        </div>
      ) : filter === 'ledger' ? (
        <div className="bg-white border border-[#D9E8F7] rounded-2xl shadow-xs overflow-hidden">
          {transactions.length === 0 ? (
            <div className="p-8 text-center text-sm text-[#526A84]">
              এখনো কোনো ওয়ালেট ট্রানজেকশন রেকর্ড নেই।
            </div>
          ) : (
            <div className="divide-y divide-[#EEF6FE]">
              {transactions.map((tx) => {
                const info = getTxSummary(tx.type);
                return (
                  <div
                    key={tx.id}
                    className="p-4 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                          info.isCredit
                            ? 'bg-emerald-50 text-[#0F8A4D]'
                            : 'bg-[#EEF6FE] text-[#1472D6]'
                        }`}
                      >
                        {info.isCredit ? (
                          <ArrowDownLeft className="w-4 h-4" />
                        ) : (
                          <ArrowUpRight className="w-4 h-4" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-[#0B2A4A] truncate">
                          {info.label}
                        </p>
                        <p className="text-xs text-[#526A84] truncate">
                          {tx.description} · {formatTimestamp(tx.createdAt)}
                        </p>
                      </div>
                    </div>
                    <span
                      className={`font-mono-num text-sm font-extrabold shrink-0 ${
                        info.isCredit ? 'text-[#0F8A4D]' : 'text-[#0B2A4A]'
                      }`}
                    >
                      {info.isCredit ? '+' : '-'}৳{tx.amount}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-white border border-[#D9E8F7] rounded-2xl p-8 text-center shadow-xs">
          <p className="text-sm font-semibold text-[#0B2A4A] mb-1">
            কোনো অর্ডার পাওয়া যায়নি
          </p>
          <p className="text-xs text-[#526A84] mb-4">
            নতুন টপ-আপ অর্ডার করলে এখানে দেখতে পাবেন।
          </p>
          <button
            type="button"
            onClick={onGoHome}
            className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#1472D6] text-white text-sm font-bold cursor-pointer"
          >
            Browse Top-Up Games
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {filtered.map((order) => {
            const isDone = order.status === 'completed';
            const isPending = order.status === 'pending';
            const expiresAt = order.expiresAtMs || 0;
            const remainingSec =
              isPending && expiresAt > 0
                ? Math.max(0, Math.floor((expiresAt - nowMs) / 1000))
                : 0;
            const isSlaExpired = isPending && expiresAt > 0 && remainingSec === 0;
            const mins = Math.floor(remainingSec / 60);
            const secs = remainingSec % 60;

            return (
              <div
                key={order.id}
                className="min-w-0 bg-white border border-[#D9E8F7] rounded-2xl p-4 shadow-xs space-y-3"
              >
                <div className="flex items-start justify-between gap-2 pb-3 border-b border-[#EEF6FE]">
                  <div className="min-w-0">
                    <h2 className="font-bold text-sm text-[#0B2A4A] flex items-center gap-1.5 truncate">
                      <Gamepad2 className="w-4 h-4 text-[#1472D6] shrink-0" />
                      {order.gameName}
                    </h2>
                    <p className="text-xs text-[#526A84] mt-0.5">
                      {formatTimestamp(order.createdAt)}
                    </p>
                  </div>

                  <div
                    className={`inline-flex items-center gap-1 text-xs font-bold capitalize shrink-0 ${
                      isDone
                        ? 'text-[#0F8A4D]'
                        : isPending
                        ? 'text-[#B45309]'
                        : 'text-red-600'
                    }`}
                  >
                    {isDone ? (
                      <CheckCircle2 className="w-4 h-4" />
                    ) : isPending ? (
                      <Clock className="w-4 h-4" />
                    ) : (
                      <XCircle className="w-4 h-4" />
                    )}
                    {isPending ? 'Awaiting Confirm' : order.status}
                  </div>
                </div>

                <div className="flex items-end justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-[#0B2A4A] truncate">
                      {order.packageName}
                    </p>
                    <p className="text-xs text-[#526A84] font-mono-num mt-1 truncate">
                      UID: {order.playerUid} · {order.verifiedIgn}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <span className="block text-[11px] text-[#526A84]">
                      {isPending ? 'Held Amount' : 'Price'}
                    </span>
                    <span className="font-mono-num text-lg font-extrabold text-[#1472D6]">
                      ৳{order.price}
                    </span>
                  </div>
                </div>

                {isPending && (
                  <div className="pt-2 border-t border-[#EEF6FE] space-y-2.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-[#526A84]">Auto Money-Back Countdown</span>
                      <span
                        className={`font-mono-num font-bold ${
                          isSlaExpired ? 'text-red-600' : 'text-[#B45309]'
                        }`}
                      >
                        {isSlaExpired
                          ? 'Expired · Auto-Refunding...'
                          : `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')} left`}
                      </span>
                    </div>

                    <button
                      type="button"
                      disabled={isSubmitting}
                      onClick={() => onCancelOrder(order)}
                      className="w-full min-h-[42px] px-3 rounded-xl border border-red-200 bg-red-50 hover:bg-red-100 disabled:opacity-60 text-red-700 text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                    >
                      {isSubmitting ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <RotateCcw className="w-4 h-4" />
                      )}
                      {isSlaExpired
                        ? 'Claim Money-Back Refund to Wallet'
                        : 'Cancel Order & Refund to Wallet'}
                    </button>
                  </div>
                )}

                {order.status === 'cancelled' && (
                  <div className="pt-2 border-t border-[#EEF6FE] space-y-2">
                    {order.rejectReason && (
                      <div className="flex items-start gap-1.5 text-xs text-red-700 bg-red-50 rounded-lg px-2.5 py-2">
                        <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                        <span>কারণ: {order.rejectReason}</span>
                      </div>
                    )}
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-[#0F8A4D] font-semibold">
                        Refunded ৳{order.price} to Wallet
                      </span>
                      <button
                        type="button"
                        onClick={onGoToWithdraw}
                        className="inline-flex items-center gap-1 font-bold text-[#1472D6] hover:underline cursor-pointer"
                      >
                        <ArrowUpFromLine className="w-3.5 h-3.5" />
                        Withdraw
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
