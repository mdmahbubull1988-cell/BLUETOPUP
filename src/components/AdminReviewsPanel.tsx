import React, { useMemo, useState } from 'react';
import { Eye, EyeOff, Loader2, Search, Star, Trash2 } from 'lucide-react';
import type { CustomerReview, ReviewStatus } from '../types';

interface AdminReviewsPanelProps {
  reviews: CustomerReview[];
  isProcessing: boolean;
  onUpdateStatus: (review: CustomerReview, status: ReviewStatus) => Promise<void>;
  onDeleteReview: (reviewId: string) => Promise<void>;
  onClearReviews?: (reviewIds: string[]) => Promise<void>;
}

function toMillis(ts: unknown): number {
  if (!ts) return 0;
  if (ts instanceof Date) return ts.getTime();
  if (typeof ts === 'object' && ts !== null && 'seconds' in ts) {
    return (ts as { seconds: number }).seconds * 1000;
  }
  return 0;
}

function formatDate(ts: unknown): string {
  const ms = toMillis(ts);
  if (!ms) return 'Just now';
  return new Date(ms).toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export const AdminReviewsPanel: React.FC<AdminReviewsPanelProps> = ({
  reviews,
  isProcessing,
  onUpdateStatus,
  onDeleteReview,
  onClearReviews,
}) => {
  const [filter, setFilter] = useState<'all' | ReviewStatus>('all');
  const [search, setSearch] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmClearAll, setConfirmClearAll] = useState(false);

  const stats = useMemo(() => {
    const approved = reviews.filter((r) => r.status === 'approved').length;
    const hidden = reviews.filter((r) => r.status === 'hidden').length;
    const avg =
      reviews.length > 0
        ? (reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length).toFixed(1)
        : '0.0';
    return { total: reviews.length, approved, hidden, avg };
  }, [reviews]);

  const filteredReviews = useMemo(() => {
    const q = search.trim().toLowerCase();
    return reviews.filter((r) => {
      if (filter !== 'all' && r.status !== filter) return false;
      if (!q) return true;
      return (
        r.authorName.toLowerCase().includes(q) ||
        (r.gameName || '').toLowerCase().includes(q) ||
        r.comment.toLowerCase().includes(q)
      );
    });
  }, [reviews, filter, search]);

  return (
    <div className="space-y-4">
      {/* KPI Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white border border-[#D9E8F7] rounded-2xl p-4">
          <p className="text-xs font-semibold text-[#526A84]">মোট রিভিউ</p>
          <p className="font-mono-num text-xl font-extrabold text-[#0B2A4A] mt-1">
            {stats.total}
          </p>
        </div>
        <div className="bg-white border border-[#D9E8F7] rounded-2xl p-4">
          <p className="text-xs font-semibold text-[#526A84]">প্রকাশিত (Approved)</p>
          <p className="font-mono-num text-xl font-extrabold text-[#0F8A4D] mt-1">
            {stats.approved}
          </p>
        </div>
        <div className="bg-white border border-[#D9E8F7] rounded-2xl p-4">
          <p className="text-xs font-semibold text-[#526A84]">লুকানো (Hidden)</p>
          <p className="font-mono-num text-xl font-extrabold text-[#B45309] mt-1">
            {stats.hidden}
          </p>
        </div>
        <div className="bg-white border border-[#D9E8F7] rounded-2xl p-4">
          <p className="text-xs font-semibold text-[#526A84]">গড় রেটিং</p>
          <p className="font-mono-num text-xl font-extrabold text-[#1472D6] mt-1 flex items-center gap-1.5">
            <Star className="w-5 h-5 fill-amber-400 text-amber-400" />
            {stats.avg}
          </p>
        </div>
      </div>

      {/* Filter & Search Toolbar */}
      <div className="bg-white border border-[#D9E8F7] rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="inline-flex bg-[#EEF6FE] p-1 rounded-xl gap-1">
          {(
            [
              ['all', 'সব রিভিউ'],
              ['approved', 'প্রকাশিত'],
              ['hidden', 'লুকানো'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setFilter(id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                filter === id
                  ? 'bg-white text-[#1472D6] shadow-xs'
                  : 'text-[#526A84] hover:text-[#0B2A4A]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          <div className="relative flex-1 sm:w-64">
            <Search className="w-4 h-4 text-[#7E93A9] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="নাম বা মন্তব্য দিয়ে খুঁজুন..."
              className="w-full min-h-[40px] pl-9 pr-3 rounded-xl bg-[#F5FAFF] border border-[#D9E8F7] text-xs font-semibold text-[#0B2A4A] focus:outline-none focus:border-[#1472D6]"
            />
          </div>

          {onClearReviews && filteredReviews.length > 0 && (
            confirmClearAll ? (
              <div className="inline-flex items-center gap-1.5 bg-red-50 border border-red-200 rounded-xl px-2.5 py-1">
                <span className="text-[11px] font-bold text-red-700">
                  {filteredReviews.length}টি রিভিউ মুছবেন?
                </span>
                <button
                  type="button"
                  disabled={isProcessing}
                  onClick={async () => {
                    setConfirmClearAll(false);
                    await onClearReviews(filteredReviews.map((r) => r.id));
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
                className="min-h-[40px] px-3 rounded-xl border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60 whitespace-nowrap"
              >
                <Trash2 className="w-3.5 h-3.5" />
                সব মুছুন ({filteredReviews.length})
              </button>
            )
          )}
        </div>
      </div>

      {/* Reviews List */}
      {filteredReviews.length === 0 ? (
        <div className="bg-white border border-[#D9E8F7] rounded-2xl p-8 text-center space-y-1">
          <p className="text-sm font-bold text-[#0B2A4A]">
            কোনো রিভিউ পাওয়া যায়নি
          </p>
          <p className="text-xs text-[#526A84]">
            কাস্টমাররা হোম পেজ থেকে রিভিউ দিলে তা সরাসরি Firebase (reviews কালেকশন) থেকে এখানে দেখা যাবে।
          </p>
        </div>
      ) : (
        <div className="bg-white border border-[#D9E8F7] rounded-2xl divide-y divide-[#EEF6FE] overflow-hidden">
          {filteredReviews.map((rev) => {
            const isHidden = rev.status === 'hidden';
            const busy = isProcessing || busyId === rev.id;
            return (
              <div
                key={rev.id}
                className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[#F8FBFF]"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-bold text-[#0B2A4A]">{rev.authorName}</span>
                    {rev.gameName && (
                      <>
                        <span aria-hidden="true" className="text-[#94A3B8]">·</span>
                        <span className="text-[#1472D6] font-semibold">{rev.gameName}</span>
                      </>
                    )}
                    <span aria-hidden="true" className="text-[#94A3B8]">·</span>
                    <span className="font-mono-num text-[#64748B]">
                      {formatDate(rev.createdAt)}
                    </span>
                    <span aria-hidden="true" className="text-[#94A3B8]">·</span>
                    <span
                      className={`font-bold ${
                        isHidden ? 'text-[#B45309]' : 'text-[#0F8A4D]'
                      }`}
                    >
                      {isHidden ? 'Hidden' : 'Approved'}
                    </span>
                  </div>

                  <div className="flex items-center gap-0.5">
                    {[1, 2, 3, 4, 5].map((s) => (
                      <Star
                        key={s}
                        className={`w-3.5 h-3.5 ${
                          s <= rev.rating
                            ? 'fill-amber-400 text-amber-400'
                            : 'text-[#CBD5E1]'
                        }`}
                      />
                    ))}
                    <span className="ml-1.5 text-[11px] font-bold text-[#0B2A4A] font-mono-num">
                      {rev.rating}/5
                    </span>
                  </div>

                  <p className="text-xs sm:text-sm text-[#334155] leading-relaxed break-words">
                    {rev.comment}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={async () => {
                      setBusyId(rev.id);
                      try {
                        await onUpdateStatus(rev, isHidden ? 'approved' : 'hidden');
                      } finally {
                        setBusyId(null);
                      }
                    }}
                    className={`min-h-[38px] px-3 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 ${
                      isHidden
                        ? 'bg-emerald-50 border border-emerald-200 text-[#0F8A4D] hover:bg-emerald-100'
                        : 'bg-amber-50 border border-amber-200 text-[#B45309] hover:bg-amber-100'
                    }`}
                  >
                    {busy ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : isHidden ? (
                      <Eye className="w-3.5 h-3.5" />
                    ) : (
                      <EyeOff className="w-3.5 h-3.5" />
                    )}
                    <span>{isHidden ? 'প্রকাশ করুন' : 'লুকান'}</span>
                  </button>

                  <button
                    type="button"
                    disabled={busy}
                    onClick={async () => {
                      setBusyId(rev.id);
                      try {
                        await onDeleteReview(rev.id);
                      } finally {
                        setBusyId(null);
                      }
                    }}
                    aria-label="Delete review"
                    className="min-h-[38px] px-3 rounded-xl bg-red-50 border border-red-200 text-red-600 hover:bg-red-100 text-xs font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>মুছুন</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
