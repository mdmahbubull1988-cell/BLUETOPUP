import React, { useMemo, useState } from 'react';
import {
  Calendar,
  Download,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import type { TopUpOrder, WalletDeposit, WalletWithdrawal } from '../types';

interface AdminReportsPanelProps {
  orders: TopUpOrder[];
  deposits: WalletDeposit[];
  withdrawals: WalletWithdrawal[];
}

type RangePreset = 'today' | '7d' | 'month' | 'all' | 'custom';

function toMillis(ts: unknown): number {
  if (!ts) return 0;
  if (ts instanceof Date) return ts.getTime();
  if (typeof ts === 'object' && ts !== null && 'seconds' in ts) {
    return (ts as { seconds: number }).seconds * 1000;
  }
  return 0;
}

function toInputDate(ms: number): string {
  const d = new Date(ms);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function formatShortDate(ms: number): string {
  if (!ms) return 'N/A';
  return new Date(ms).toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export const AdminReportsPanel: React.FC<AdminReportsPanelProps> = ({
  orders,
  deposits,
  withdrawals,
}) => {
  const [preset, setPreset] = useState<RangePreset>('today');
  const [fromDate, setFromDate] = useState<string>(() => toInputDate(Date.now()));
  const [toDate, setToDate] = useState<string>(() => toInputDate(Date.now()));

  const { startMs, endMs } = useMemo(() => {
    const now = new Date();
    const todayStart = new Date(now);
    todayStart.setHours(0, 0, 0, 0);
    const todayEnd = new Date(now);
    todayEnd.setHours(23, 59, 59, 999);

    if (preset === 'today') {
      return { startMs: todayStart.getTime(), endMs: todayEnd.getTime() };
    }
    if (preset === '7d') {
      const s = new Date(todayStart);
      s.setDate(s.getDate() - 6);
      return { startMs: s.getTime(), endMs: todayEnd.getTime() };
    }
    if (preset === 'month') {
      const s = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0);
      return { startMs: s.getTime(), endMs: todayEnd.getTime() };
    }
    if (preset === 'custom') {
      const s = fromDate ? new Date(`${fromDate}T00:00:00`).getTime() : 0;
      const e = toDate ? new Date(`${toDate}T23:59:59.999`).getTime() : Number.MAX_SAFE_INTEGER;
      return {
        startMs: Number.isFinite(s) ? s : 0,
        endMs: Number.isFinite(e) ? e : Number.MAX_SAFE_INTEGER,
      };
    }
    return { startMs: 0, endMs: Number.MAX_SAFE_INTEGER };
  }, [preset, fromDate, toDate]);

  const filteredOrders = useMemo(() => {
    return orders.filter((o) => {
      const ms = toMillis(o.updatedAt) || toMillis(o.createdAt);
      if (preset === 'all') return true;
      return ms >= startMs && ms <= endMs;
    });
  }, [orders, preset, startMs, endMs]);

  const completedOrders = useMemo(
    () => filteredOrders.filter((o) => o.status === 'completed'),
    [filteredOrders]
  );

  const cancelledCount = filteredOrders.filter((o) => o.status === 'cancelled').length;
  const pendingCount = filteredOrders.filter((o) => o.status === 'pending').length;

  const totalSales = completedOrders.reduce((s, o) => s + o.price, 0);
  const totalCost = completedOrders.reduce((s, o) => s + (o.costPrice ?? o.price), 0);
  const totalProfit = completedOrders.reduce(
    (s, o) => s + (o.profit ?? Math.max(0, o.price - (o.costPrice ?? o.price))),
    0
  );
  const profitMargin = totalSales > 0 ? ((totalProfit / totalSales) * 100).toFixed(1) : '0.0';

  const approvedDepositsTotal = useMemo(() => {
    return deposits
      .filter((d) => {
        if (d.status !== 'approved') return false;
        if (preset === 'all') return true;
        const ms = toMillis(d.createdAt);
        return ms >= startMs && ms <= endMs;
      })
      .reduce((s, d) => s + d.amount, 0);
  }, [deposits, preset, startMs, endMs]);

  const paidWithdrawalsTotal = useMemo(() => {
    return withdrawals
      .filter((w) => {
        if (w.status !== 'approved') return false;
        if (preset === 'all') return true;
        const ms = toMillis(w.updatedAt) || toMillis(w.createdAt);
        return ms >= startMs && ms <= endMs;
      })
      .reduce((s, w) => s + (w.netAmount ?? w.amount), 0);
  }, [withdrawals, preset, startMs, endMs]);

  const dailyBreakdown = useMemo(() => {
    const map = new Map<
      string,
      { dateKey: string; label: string; count: number; sales: number; cost: number; profit: number }
    >();
    for (const o of completedOrders) {
      const ms = toMillis(o.updatedAt) || toMillis(o.createdAt);
      const dateKey = ms ? toInputDate(ms) : 'unknown';
      const label = ms ? formatShortDate(ms) : 'Recent';
      const cost = o.costPrice ?? o.price;
      const profit = o.profit ?? Math.max(0, o.price - cost);
      const existing = map.get(dateKey);
      if (existing) {
        existing.count += 1;
        existing.sales += o.price;
        existing.cost += cost;
        existing.profit += profit;
      } else {
        map.set(dateKey, {
          dateKey,
          label,
          count: 1,
          sales: o.price,
          cost,
          profit,
        });
      }
    }
    return Array.from(map.values()).sort((a, b) => b.dateKey.localeCompare(a.dateKey));
  }, [completedOrders]);

  const handleDownloadCsv = () => {
    const header = ['Order ID', 'Date', 'Customer', 'Game', 'Package', 'Player UID', 'Sell Price', 'Cost', 'Profit', 'Status'];
    const rows = completedOrders.map((o) => {
      const ms = toMillis(o.updatedAt) || toMillis(o.createdAt);
      const cost = o.costPrice ?? o.price;
      const profit = o.profit ?? Math.max(0, o.price - cost);
      return [
        o.id,
        ms ? new Date(ms).toISOString() : '',
        `"${o.userName.replace(/"/g, '""')}"`,
        `"${o.gameName.replace(/"/g, '""')}"`,
        `"${o.packageName.replace(/"/g, '""')}"`,
        o.playerUid,
        o.price,
        cost,
        profit,
        o.status,
      ].join(',');
    });
    const csv = [header.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `glox-topup-sales-report-${preset}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      {/* Filter Toolbar */}
      <div className="bg-white border border-[#D9E8F7] rounded-2xl p-4 shadow-xs space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold text-[#0B2A4A] flex items-center gap-2">
              <Calendar className="w-4 h-4 text-[#1472D6]" />
              তারিখ অনুযায়ী বিক্রয় ও লাভের রিপোর্ট
            </h2>
            <p className="text-xs text-[#526A84]">
              তারিখ সিলেক্ট করে মোট বিক্রি, কেনা খরচ ও নিট লাভ দেখুন এবং রিপোর্ট ডাউনলোড করুন
            </p>
          </div>

          <button
            type="button"
            disabled={completedOrders.length === 0}
            onClick={handleDownloadCsv}
            className="min-h-[38px] px-3.5 rounded-xl bg-[#EEF6FE] hover:bg-[#DFEEFD] disabled:opacity-50 border border-[#CFE3F9] text-[#1472D6] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            CSV ডাউনলোড
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex flex-wrap bg-[#E6F0FB] p-1 rounded-xl gap-1">
            {(
              [
                ['today', 'আজ'],
                ['7d', 'গত ৭ দিন'],
                ['month', 'এই মাস'],
                ['all', 'সকল সময়'],
                ['custom', 'কাস্টম তারিখ'],
              ] as const
            ).map(([val, label]) => (
              <button
                key={val}
                type="button"
                onClick={() => setPreset(val)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer min-h-[34px] ${
                  preset === val
                    ? 'bg-white text-[#1472D6] shadow-xs'
                    : 'text-[#526A84] hover:text-[#0B2A4A]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {preset === 'custom' && (
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="date"
                aria-label="Start date"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                className="min-h-[38px] px-2.5 rounded-xl bg-[#F5FAFF] border border-[#D9E8F7] text-xs font-bold text-[#0B2A4A] font-mono-num"
              />
              <span className="text-xs text-[#526A84] font-bold">থেকে</span>
              <input
                type="date"
                aria-label="End date"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
                className="min-h-[38px] px-2.5 rounded-xl bg-[#F5FAFF] border border-[#D9E8F7] text-xs font-bold text-[#0B2A4A] font-mono-num"
              />
            </div>
          )}
        </div>
      </div>

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="bg-white border border-[#D9E8F7] rounded-2xl p-4 shadow-xs">
          <span className="text-xs font-semibold text-[#526A84]">মোট বিক্রয় (সম্পন্ন)</span>
          <p className="font-mono-num text-2xl font-extrabold text-[#1472D6] mt-1">
            ৳{totalSales.toLocaleString()}
          </p>
          <p className="text-[11px] text-[#526A84] mt-0.5 font-mono-num">
            {completedOrders.length} সম্পন্ন · {pendingCount} পেন্ডিং · {cancelledCount} বাতিল
          </p>
        </div>

        <div className="bg-white border border-[#D9E8F7] rounded-2xl p-4 shadow-xs">
          <span className="text-xs font-semibold text-[#526A84]">মোট কেনা খরচ</span>
          <p className="font-mono-num text-2xl font-extrabold text-[#0B2A4A] mt-1">
            ৳{totalCost.toLocaleString()}
          </p>
          <p className="text-[11px] text-[#526A84] mt-0.5">রিসেলার খরচ হিসাব</p>
        </div>

        <div className="bg-white border border-emerald-200 rounded-2xl p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#0F8A4D]">নিট লাভ (Profit)</span>
            <TrendingUp className="w-4 h-4 text-[#0F8A4D]" />
          </div>
          <p className="font-mono-num text-2xl font-extrabold text-[#0F8A4D] mt-1">
            ৳{totalProfit.toLocaleString()}
          </p>
          <p className="text-[11px] text-[#0F8A4D] mt-0.5 font-mono-num">
            লাভের হার: {profitMargin}%
          </p>
        </div>

        <div className="bg-white border border-[#D9E8F7] rounded-2xl p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#526A84]">ওয়ালেট ক্যাশফ্লো</span>
            <Wallet className="w-4 h-4 text-[#1472D6]" />
          </div>
          <p className="font-mono-num text-lg font-extrabold text-[#0B2A4A] mt-1">
            +৳{approvedDepositsTotal.toLocaleString()}
          </p>
          <p className="text-[11px] text-[#526A84] mt-0.5 font-mono-num">
            উইথড্র পেইড: -৳{paidWithdrawalsTotal.toLocaleString()}
          </p>
        </div>
      </div>

      {/* Daily Breakdown Table */}
      <div className="bg-white border border-[#D9E8F7] rounded-2xl shadow-xs overflow-hidden">
        <div className="px-4 py-3 border-b border-[#EEF6FE]">
          <h3 className="text-sm font-bold text-[#0B2A4A]">
            দিনভিত্তিক বিক্রয় ও লাভের তালিকা ({dailyBreakdown.length} দিন)
          </h3>
        </div>
        {dailyBreakdown.length === 0 ? (
          <div className="p-8 text-center text-sm text-[#526A84]">
            নির্বাচিত তারিখের মধ্যে কোনো সম্পন্ন (Completed) অর্ডার নেই।
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#F5FAFF] border-b border-[#D9E8F7] text-[#526A84]">
                  <th className="py-2.5 px-4 font-bold">তারিখ</th>
                  <th className="py-2.5 px-3 font-bold text-right">অর্ডার</th>
                  <th className="py-2.5 px-3 font-bold text-right">বিক্রয় (৳)</th>
                  <th className="py-2.5 px-3 font-bold text-right">খরচ (৳)</th>
                  <th className="py-2.5 px-4 font-bold text-right">নিট লাভ (৳)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF6FE] font-mono-num">
                {dailyBreakdown.map((row) => (
                  <tr key={row.dateKey} className="hover:bg-[#F8FBFF]">
                    <td className="py-2.5 px-4 font-sans font-bold text-[#0B2A4A]">
                      {row.label}
                    </td>
                    <td className="py-2.5 px-3 text-right text-[#526A84]">{row.count}</td>
                    <td className="py-2.5 px-3 text-right font-bold text-[#1472D6]">
                      ৳{row.sales.toLocaleString()}
                    </td>
                    <td className="py-2.5 px-3 text-right text-[#526A84]">
                      ৳{row.cost.toLocaleString()}
                    </td>
                    <td className="py-2.5 px-4 text-right font-extrabold text-[#0F8A4D]">
                      +৳{row.profit.toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Filtered Completed Orders List */}
      {completedOrders.length > 0 && (
        <div className="bg-white border border-[#D9E8F7] rounded-2xl shadow-xs overflow-hidden">
          <div className="px-4 py-3 border-b border-[#EEF6FE]">
            <h3 className="text-sm font-bold text-[#0B2A4A]">
              সম্পন্ন অর্ডারের বিস্তারিত ({completedOrders.length})
            </h3>
          </div>
          <div className="divide-y divide-[#EEF6FE] max-h-96 overflow-y-auto">
            {completedOrders.map((o) => {
              const cost = o.costPrice ?? o.price;
              const profit = o.profit ?? Math.max(0, o.price - cost);
              return (
                <div
                  key={o.id}
                  className="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                >
                  <div className="min-w-0">
                    <p className="font-bold text-[#0B2A4A] truncate">
                      {o.packageName} · {o.gameName}
                    </p>
                    <p className="text-[#526A84] font-mono-num truncate">
                      {o.userName} · UID: {o.playerUid} ·{' '}
                      {formatShortDate(toMillis(o.updatedAt) || toMillis(o.createdAt))}
                    </p>
                  </div>
                  <div className="flex items-center gap-3 shrink-0 font-mono-num">
                    <span className="text-[#526A84]">খরচ ৳{cost}</span>
                    <span className="font-bold text-[#1472D6]">বিক্রয় ৳{o.price}</span>
                    <span className="font-extrabold text-[#0F8A4D]">লাভ +৳{profit}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
