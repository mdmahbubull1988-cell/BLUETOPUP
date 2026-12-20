import React, { useMemo, useState } from 'react';
import { Loader2, MessageSquarePlus, Send, Star, Trash2 } from 'lucide-react';
import type { CustomerReview, GameItem } from '../types';

interface CustomerReviewsSectionProps {
  reviews: CustomerReview[];
  games: GameItem[];
  currentUserId?: string;
  isAccountComplete: boolean;
  isSubmitting: boolean;
  onRequireSignIn: () => void;
  onSubmitReview: (payload: {
    rating: number;
    gameName: string;
    comment: string;
  }) => Promise<boolean>;
  onDeleteOwnReview: (reviewId: string) => Promise<void>;
}

function toMillis(ts: unknown): number {
  if (!ts) return 0;
  if (ts instanceof Date) return ts.getTime();
  if (typeof ts === 'object' && ts !== null && 'seconds' in ts) {
    return (ts as { seconds: number }).seconds * 1000;
  }
  return 0;
}

function formatReviewDate(ts: unknown): string {
  const ms = toMillis(ts);
  if (!ms) return 'এখনই';
  return new Date(ms).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export const CustomerReviewsSection: React.FC<CustomerReviewsSectionProps> = ({
  reviews,
  games,
  currentUserId,
  isAccountComplete,
  isSubmitting,
  onRequireSignIn,
  onSubmitReview,
  onDeleteOwnReview,
}) => {
  const [composerOpen, setComposerOpen] = useState(false);
  const [rating, setRating] = useState<number>(5);
  const [hoverRating, setHoverRating] = useState<number>(0);
  const [gameName, setGameName] = useState<string>('');
  const [comment, setComment] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const visibleReviews = useMemo(
    () => reviews.filter((r) => r.status === 'approved'),
    [reviews]
  );

  const avgRating = useMemo(() => {
    if (visibleReviews.length === 0) return '0.0';
    const sum = visibleReviews.reduce((acc, r) => acc + r.rating, 0);
    return (sum / visibleReviews.length).toFixed(1);
  }, [visibleReviews]);

  const serviceOptions = useMemo(() => {
    const names = games
      .filter((g) => g.name && g.id !== '__direct_store_products__')
      .map((g) => g.name);
    return Array.from(new Set(names));
  }, [games]);

  const handleOpenComposer = () => {
    if (!isAccountComplete) {
      onRequireSignIn();
      return;
    }
    setFormError(null);
    setComposerOpen((v) => !v);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!isAccountComplete) {
      onRequireSignIn();
      return;
    }

    const cleanComment = comment.trim();
    if (cleanComment.length < 3 || cleanComment.length > 400) {
      setFormError('রিভিউ কমপক্ষে ৩ থেকে ৪০০ অক্ষরের মধ্যে লিখুন।');
      return;
    }

    const ok = await onSubmitReview({
      rating,
      gameName: gameName.trim(),
      comment: cleanComment,
    });

    if (ok) {
      setComment('');
      setRating(5);
      setGameName('');
      setComposerOpen(false);
    }
  };

  return (
    <section
      aria-labelledby="customer-reviews-heading"
      className="bg-white border border-[#D9E8F7] rounded-2xl p-4 sm:p-5 shadow-xs space-y-4"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2
            id="customer-reviews-heading"
            className="text-base sm:text-lg font-bold text-[#0B2A4A]"
          >
            কাস্টমার রিভিউ ও রেটিং
          </h2>
          <div className="mt-1 flex items-center gap-2 text-xs text-[#526A84]">
            <span className="inline-flex items-center gap-1 font-bold text-[#0B2A4A] font-mono-num">
              <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
              {visibleReviews.length > 0 ? `${avgRating} / 5.0` : 'নতুন'}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono-num">
              {visibleReviews.length}টি রিভিউ
            </span>
            <span aria-hidden="true">·</span>
            <span>ভেরিফায়েড কাস্টমার</span>
          </div>
        </div>

        <button
          type="button"
          onClick={handleOpenComposer}
          className="min-h-[42px] px-4 py-2 rounded-xl bg-[#1472D6] hover:bg-[#0E5CB5] text-white text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <MessageSquarePlus className="w-4 h-4" />
          <span>{composerOpen ? 'ফর্ম বন্ধ করুন' : 'রিভিউ লিখুন'}</span>
        </button>
      </div>

      {composerOpen && (
        <form
          onSubmit={handleSubmit}
          className="p-4 rounded-xl bg-[#F5FAFF] border border-[#CFE3F9] space-y-3"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <p className="text-xs font-bold text-[#0B2A4A]">
                আপনার অভিজ্ঞতা শেয়ার করুন
              </p>
              <p className="text-[11px] text-[#526A84]">
                রিভিউটি সরাসরি সাইটে ও অ্যাডমিন প্যানেলে সেভ হবে
              </p>
            </div>

            <div className="flex items-center gap-1" role="radiogroup" aria-label="Rating">
              {[1, 2, 3, 4, 5].map((starVal) => {
                const active = starVal <= (hoverRating || rating);
                return (
                  <button
                    key={starVal}
                    type="button"
                    aria-label={`${starVal} star`}
                    onMouseEnter={() => setHoverRating(starVal)}
                    onMouseLeave={() => setHoverRating(0)}
                    onClick={() => setRating(starVal)}
                    className="w-9 h-9 rounded-lg hover:bg-white flex items-center justify-center cursor-pointer transition-colors"
                  >
                    <Star
                      className={`w-5 h-5 transition-colors ${
                        active
                          ? 'fill-amber-400 text-amber-400'
                          : 'text-[#CBD5E1]'
                      }`}
                    />
                  </button>
                );
              })}
              <span className="ml-1.5 text-xs font-bold text-[#0B2A4A] font-mono-num">
                {rating}/5
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div className="sm:col-span-1">
              <label
                htmlFor="review-game-select"
                className="block text-[11px] font-bold text-[#0B2A4A] mb-1"
              >
                কোন সার্ভিস নিয়েছেন? (ঐচ্ছিক)
              </label>
              <select
                id="review-game-select"
                value={gameName}
                onChange={(e) => setGameName(e.target.value)}
                className="w-full min-h-[42px] px-3 rounded-xl bg-white border border-[#D9E8F7] text-xs font-semibold text-[#0B2A4A] focus:outline-none focus:border-[#1472D6]"
              >
                <option value="">সাধারণ অভিজ্ঞতা</option>
                {serviceOptions.map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2">
              <div className="flex items-center justify-between mb-1">
                <label
                  htmlFor="review-comment-input"
                  className="block text-[11px] font-bold text-[#0B2A4A]"
                >
                  আপনার মন্তব্য
                </label>
                <span className="text-[10px] text-[#7E93A9] font-mono-num">
                  {comment.trim().length}/400
                </span>
              </div>
              <textarea
                id="review-comment-input"
                rows={2}
                required
                minLength={3}
                maxLength={400}
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder="ডেলিভারি সময়, সাপোর্ট বা প্রোডাক্ট সম্পর্কে আপনার মতামত লিখুন..."
                className="w-full px-3 py-2 rounded-xl bg-white border border-[#D9E8F7] text-xs sm:text-sm text-[#0B2A4A] focus:outline-none focus:border-[#1472D6]"
              />
            </div>
          </div>

          {formError && (
            <p className="text-xs font-semibold text-red-600">{formError}</p>
          )}

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={isSubmitting}
              className="min-h-[42px] px-5 py-2 rounded-xl bg-[#0F8A4D] hover:bg-[#0B6F3D] disabled:opacity-60 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              {isSubmitting ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Send className="w-3.5 h-3.5" />
              )}
              <span>{isSubmitting ? 'পোস্ট হচ্ছে...' : 'রিভিউ জমা দিন'}</span>
            </button>
          </div>
        </form>
      )}

      {visibleReviews.length === 0 ? (
        <div className="py-6 px-4 rounded-xl bg-[#F5FAFF] border border-[#E3EEF9] text-center space-y-1">
          <p className="text-xs sm:text-sm font-bold text-[#0B2A4A]">
            এখনো কোনো কাস্টমার রিভিউ যোগ করা হয়নি
          </p>
          <p className="text-xs text-[#526A84]">
            উপরের &ldquo;রিভিউ লিখুন&rdquo; বাটনে ক্লিক করে প্রথম রিভিউটি দিন।
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {visibleReviews.slice(0, 6).map((rev) => {
            const isOwn = Boolean(currentUserId && rev.userId === currentUserId);
            return (
              <article
                key={rev.id}
                className="p-3.5 rounded-xl bg-[#F5FAFF] border border-[#E3EEF9] flex flex-col justify-between gap-2.5"
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-8 h-8 rounded-full bg-gradient-to-br from-[#4F9DE8] to-[#1472D6] text-white text-xs font-extrabold flex items-center justify-center shrink-0">
                        {rev.authorName.slice(0, 1).toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-[#0B2A4A] truncate">
                          {rev.authorName}
                        </p>
                        <p className="text-[11px] text-[#526A84] truncate">
                          {rev.gameName ? `${rev.gameName} · ` : ''}
                          <span className="font-mono-num">
                            {formatReviewDate(rev.createdAt)}
                          </span>
                        </p>
                      </div>
                    </div>

                    <div
                      className="flex items-center gap-0.5 shrink-0"
                      aria-label={`${rev.rating} out of 5 stars`}
                    >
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
                    </div>
                  </div>

                  <p className="text-xs text-[#2B435D] leading-relaxed break-words">
                    {rev.comment}
                  </p>
                </div>

                {isOwn && (
                  <div className="pt-1 border-t border-[#E3EEF9] flex justify-end">
                    <button
                      type="button"
                      disabled={deletingId === rev.id}
                      onClick={async () => {
                        setDeletingId(rev.id);
                        try {
                          await onDeleteOwnReview(rev.id);
                        } finally {
                          setDeletingId(null);
                        }
                      }}
                      className="text-[11px] font-bold text-red-600 hover:underline inline-flex items-center gap-1 cursor-pointer"
                    >
                      {deletingId === rev.id ? (
                        <Loader2 className="w-3 h-3 animate-spin" />
                      ) : (
                        <Trash2 className="w-3 h-3" />
                      )}
                      <span>মুছুন</span>
                    </button>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
};
