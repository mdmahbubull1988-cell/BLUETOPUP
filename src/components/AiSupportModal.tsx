import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  AlertCircle,
  BookOpen,
  ChevronRight,
  Clock,
  LogIn,
  MessageCircle,
  PackageSearch,
  RotateCcw,
  Send,
  Sparkles,
  Wallet,
  X,
} from 'lucide-react';
import { useBackHandler } from '../utils/mobileBackHandler';

export interface AiCustomerOrderSummary {
  id: string;
  gameName: string;
  packageName: string;
  playerUid: string;
  playerName: string;
  price: number;
  status: string;
  rejectReason?: string;
  createdAtText?: string;
}

export interface AiCustomerDepositSummary {
  id: string;
  method: string;
  amount: number;
  trxId: string;
  status: string;
  createdAtText?: string;
}

export interface AiCustomerContextPayload {
  isSignedIn: boolean;
  displayName?: string;
  balance?: number;
  heldBalance?: number;
  recentOrders?: AiCustomerOrderSummary[];
  recentDeposits?: AiCustomerDepositSummary[];
  storeInfo?: {
    storeOnline?: boolean;
    activeStart?: string;
    activeEnd?: string;
    slaMinutes?: number;
    bkashNumber?: string;
    nagadNumber?: string;
    rocketNumber?: string;
    whatsappNumber?: string;
    minWithdrawAmount?: number;
    withdrawFee?: number;
    noticeText?: string;
  };
}

interface AiMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  failed?: boolean;
  retryPrompt?: string;
}

interface AiSupportModalProps {
  open: boolean;
  onClose: () => void;
  isLoggedIn: boolean;
  customerContext: AiCustomerContextPayload;
  onOpenAdminChat: () => void;
  onOpenLogin: () => void;
}

const QUICK_TOPICS = [
  {
    label: 'আমার অর্ডারের অবস্থা কী?',
    hint: 'সর্বশেষ অর্ডারের লাইভ তথ্য দেখুন',
    icon: PackageSearch,
  },
  {
    label: 'ডিপোজিট করতে কত সময় লাগে?',
    hint: 'bKash, Nagad, Rocket নিয়ম',
    icon: Wallet,
  },
  {
    label: 'হোল্ড টাকা ও রিফান্ড নিয়ম',
    hint: 'কখন টাকা ফেরত আসবে জানুন',
    icon: Clock,
  },
  {
    label: 'অর্ডার করার সহজ নিয়ম',
    hint: 'নতুনদের জন্য ধাপে ধাপে গাইড',
    icon: BookOpen,
  },
];

export const AiSupportModal: React.FC<AiSupportModalProps> = ({
  open,
  onClose,
  isLoggedIn,
  customerContext,
  onOpenAdminChat,
  onOpenLogin,
}) => {
  const prefersReducedMotion = useReducedMotion();
  const [messages, setMessages] = useState<AiMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [loading, setLoading] = useState(false);
  const endRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);

  useBackHandler(open, onClose, 50);

  useEffect(() => {
    if (!open) return;
    const t = window.setTimeout(() => {
      endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }, 60);
    return () => window.clearTimeout(t);
  }, [messages.length, loading, open]);

  const sendPrompt = async (rawText: string, retryId?: string) => {
    const clean = rawText.trim();
    if (!clean || loading) return;

    const historySnapshot = messages
      .filter((m) => !m.failed && m.id !== retryId)
      .slice(-8)
      .map((m) => ({ role: m.role, text: m.text }));

    const userMsgId = `u_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    setDraft('');
    setLoading(true);

    if (retryId) {
      setMessages((prev) => prev.filter((m) => m.id !== retryId));
    } else {
      setMessages((prev) => [
        ...prev,
        { id: userMsgId, role: 'user', text: clean },
      ]);
    }

    try {
      const resp = await fetch('/api/ai-support', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: clean,
          history: historySnapshot,
          customerContext,
        }),
      });
      const data = (await resp.json().catch(() => ({}))) as {
        ok?: boolean;
        reply?: string;
        error?: string;
      };

      if (!resp.ok || !data.ok || !data.reply) {
        setMessages((prev) => [
          ...prev,
          {
            id: `e_${Date.now()}`,
            role: 'assistant',
            text:
              data.error ||
              'এই মুহূর্তে উত্তর দেওয়া যায়নি। একটু পরে আবার চেষ্টা করুন অথবা অ্যাডমিনকে মেসেজ দিন।',
            failed: true,
            retryPrompt: clean,
          },
        ]);
      } else {
        setMessages((prev) => [
          ...prev,
          {
            id: `a_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            role: 'assistant',
            text: data.reply || '',
          },
        ]);
      }
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `e_${Date.now()}`,
          role: 'assistant',
          text: 'ইন্টারনেট সংযোগে সমস্যা হয়েছে। অনুগ্রহ করে আবার চেষ্টা করুন।',
          failed: true,
          retryPrompt: clean,
        },
      ]);
    } finally {
      setLoading(false);
      window.setTimeout(() => inputRef.current?.focus(), 40);
    }
  };

  const firstName = customerContext.displayName?.trim().split(/\s+/)[0] || '';
  const orderCount = customerContext.recentOrders?.length ?? 0;
  const depositCount = customerContext.recentDeposits?.length ?? 0;

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#0B2A4A]/45 backdrop-blur-xs p-0 sm:p-4"
          onClick={onClose}
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="BlueTopUp AI Support Assistant"
            initial={
              prefersReducedMotion
                ? { opacity: 1 }
                : { opacity: 0, y: 28, scale: 0.98 }
            }
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={
              prefersReducedMotion
                ? { opacity: 0 }
                : { opacity: 0, y: 24, scale: 0.98 }
            }
            transition={{ type: 'spring', stiffness: 360, damping: 32 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-[440px] h-[90dvh] sm:h-[640px] bg-white rounded-t-3xl sm:rounded-3xl border border-[#DCEAF8] shadow-2xl flex flex-col overflow-hidden"
          >
            {/* Mobile grab bar */}
            <div className="sm:hidden pt-2.5 pb-0.5 flex justify-center shrink-0">
              <span className="w-10 h-1 rounded-full bg-[#D1DFEE]" />
            </div>

            {/* Clean Airy White Header */}
            <div className="shrink-0 px-4 sm:px-5 pt-2.5 pb-3.5 border-b border-[#E8F1FA] flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-2xl bg-[#EEF6FE] text-[#1472D6] flex items-center justify-center shrink-0">
                  <Sparkles className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h2 className="text-[15px] font-extrabold text-[#0B2A4A] truncate">
                    BlueTopUp সহায়িকা
                  </h2>
                  <p className="text-[11px] text-[#607790] truncate">
                    ২৪/৭ সহজ কাস্টমার সাপোর্ট
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                {messages.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setMessages([])}
                    title="নতুন কথোপকথন"
                    className="h-9 px-2.5 rounded-xl text-[11px] font-bold text-[#526A84] hover:bg-[#F4F8FD] cursor-pointer transition-colors"
                  >
                    নতুন
                  </button>
                )}
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close AI Support"
                  className="w-9 h-9 rounded-xl bg-[#F4F8FD] hover:bg-[#E7F1FC] text-[#526A84] flex items-center justify-center cursor-pointer transition-colors"
                >
                  <X className="w-4.5 h-4.5" />
                </button>
              </div>
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto px-4 sm:px-5 py-5 space-y-3.5 bg-[#F8FBFF] overscroll-y-contain">
              {messages.length === 0 ? (
                <div className="space-y-5 pt-1">
                  {/* Warm Simple Greeting */}
                  <div className="space-y-1.5">
                    <h3 className="text-lg font-extrabold text-[#0B2A4A] tracking-tight">
                      আসসালামু আলাইকুম{firstName ? `, ${firstName}` : ''}
                    </h3>
                    <p className="text-xs sm:text-[13px] text-[#526A84] leading-relaxed">
                      আপনার অর্ডার, ডিপোজিট বা যেকোনো নিয়ম সম্পর্কে জানতে নিচে ট্যাপ করুন অথবা সরাসরি প্রশ্ন লিখুন।
                    </p>
                  </div>

                  {/* Quiet Unboxed Account Snapshot (or Login Prompt) */}
                  {isLoggedIn ? (
                    <div className="py-2.5 px-3.5 rounded-2xl bg-white border border-[#E3EEF8] flex items-center justify-between gap-2 text-xs">
                      <span className="text-[#526A84] truncate">
                        ব্যালেন্স{' '}
                        <strong className="font-mono-num text-[#0B2A4A] tabular-nums">
                          ৳{Math.round(customerContext.balance ?? 0)}
                        </strong>
                        <span aria-hidden="true"> · </span>
                        অর্ডার{' '}
                        <strong className="font-mono-num text-[#0B2A4A] tabular-nums">
                          {orderCount}
                        </strong>
                        <span aria-hidden="true"> · </span>
                        ডিপোজিট{' '}
                        <strong className="font-mono-num text-[#0B2A4A] tabular-nums">
                          {depositCount}
                        </strong>
                      </span>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenLogin();
                      }}
                      className="w-full px-3.5 py-3 rounded-2xl bg-white border border-[#DCEAF8] hover:border-[#8CC0F2] flex items-center justify-between gap-3 text-left transition-colors cursor-pointer"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-[#0B2A4A]">
                          আপনার অর্ডারের অবস্থা জানতে লগ ইন করুন
                        </p>
                        <p className="text-[11px] text-[#607790]">
                          লগ ইন ছাড়াও সাধারণ প্রশ্ন করতে পারবেন
                        </p>
                      </div>
                      <LogIn className="w-4 h-4 text-[#1472D6] shrink-0" />
                    </button>
                  )}

                  {/* Clean Grouped Quick Topics List */}
                  <div className="space-y-2">
                    <p className="text-xs font-bold text-[#607790] px-0.5">
                      সহজ অপশন
                    </p>
                    <div className="bg-white border border-[#E3EEF8] rounded-2xl divide-y divide-[#EEF4FA] overflow-hidden">
                      {QUICK_TOPICS.map(({ label, hint, icon: Icon }) => (
                        <button
                          key={label}
                          type="button"
                          onClick={() => void sendPrompt(label)}
                          className="w-full px-4 py-3.5 flex items-center gap-3 hover:bg-[#F4F9FF] active:bg-[#EAF4FE] text-left transition-colors cursor-pointer min-h-[58px]"
                        >
                          <div className="w-9 h-9 rounded-xl bg-[#F2F7FD] text-[#1472D6] flex items-center justify-center shrink-0">
                            <Icon className="w-4.5 h-4.5" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="text-[13px] font-bold text-[#0B2A4A] truncate">
                              {label}
                            </p>
                            <p className="text-[11px] text-[#607790] truncate">
                              {hint}
                            </p>
                          </div>
                          <ChevronRight className="w-4 h-4 text-[#9BB0C5] shrink-0" />
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              ) : (
                /* Clean Conversation Thread */
                <div className="space-y-3.5">
                  {messages.map((msg) => {
                    const isUser = msg.role === 'user';
                    return (
                      <motion.div
                        key={msg.id}
                        initial={
                          prefersReducedMotion
                            ? { opacity: 1 }
                            : { opacity: 0, y: 6 }
                        }
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.2 }}
                        className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
                      >
                        {!isUser && (
                          <span className="text-[11px] font-semibold text-[#607790] mb-1 px-1">
                            সহায়িকা
                          </span>
                        )}
                        <div
                          className={`max-w-[88%] px-4 py-3 text-[13.5px] leading-[1.65] whitespace-pre-wrap break-words ${
                            isUser
                              ? 'bg-[#1472D6] text-white rounded-2xl rounded-br-md shadow-xs'
                              : msg.failed
                                ? 'bg-amber-50 text-amber-900 border border-amber-200 rounded-2xl rounded-bl-md'
                                : 'bg-white text-[#0B2A4A] border border-[#E3EEF8] rounded-2xl rounded-bl-md'
                          }`}
                        >
                          {msg.failed ? (
                            <div className="flex items-start gap-2.5">
                              <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                              <div className="space-y-2.5">
                                <p>{msg.text}</p>
                                {msg.retryPrompt && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      void sendPrompt(msg.retryPrompt!, msg.id)
                                    }
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-amber-300 text-xs font-bold text-amber-800 hover:bg-amber-100 cursor-pointer"
                                  >
                                    <RotateCcw className="w-3.5 h-3.5" />
                                    আবার চেষ্টা করুন
                                  </button>
                                )}
                              </div>
                            </div>
                          ) : (
                            msg.text
                          )}
                        </div>
                      </motion.div>
                    );
                  })}

                  {loading && (
                    <div className="flex flex-col items-start">
                      <span className="text-[11px] font-semibold text-[#607790] mb-1 px-1">
                        সহায়িকা
                      </span>
                      <div className="inline-flex items-center gap-2 px-4 py-3 rounded-2xl rounded-bl-md bg-white border border-[#E3EEF8] text-xs font-medium text-[#526A84]">
                        <span className="flex items-center gap-1" aria-hidden="true">
                          <span className="w-1.5 h-1.5 rounded-full bg-[#1472D6] animate-bounce [animation-delay:-0.2s]" />
                          <span className="w-1.5 h-1.5 rounded-full bg-[#1472D6] animate-bounce [animation-delay:-0.1s]" />
                          <span className="w-1.5 h-1.5 rounded-full bg-[#1472D6] animate-bounce" />
                        </span>
                        উত্তর লেখা হচ্ছে...
                      </div>
                    </div>
                  )}
                </div>
              )}

              <div ref={endRef} />
            </div>

            {/* Clean Pinned Composer */}
            <div className="shrink-0 bg-white border-t border-[#E8F1FA] px-4 pt-3 pb-3 pb-safe space-y-2.5">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void sendPrompt(draft);
                }}
                className="flex items-end gap-2"
              >
                <textarea
                  ref={inputRef}
                  rows={1}
                  value={draft}
                  maxLength={800}
                  onChange={(e) => setDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      void sendPrompt(draft);
                    }
                  }}
                  placeholder="এখানে আপনার প্রশ্ন লিখুন..."
                  className="flex-1 min-h-[46px] max-h-28 resize-none px-4 py-3 rounded-2xl bg-[#F4F8FD] border border-[#DCEAF8] text-sm text-[#0B2A4A] placeholder:text-[#7E93A9] focus:outline-none focus:border-[#1472D6] focus:bg-white transition-colors"
                />
                <button
                  type="submit"
                  disabled={!draft.trim() || loading}
                  aria-label="Send question"
                  className="w-[46px] h-[46px] rounded-2xl bg-[#1472D6] hover:bg-[#0F5FB5] disabled:bg-[#C6DDF5] text-white flex items-center justify-center shrink-0 cursor-pointer transition-colors"
                >
                  <Send className="w-4.5 h-4.5" />
                </button>
              </form>

              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenAdminChat();
                }}
                className="w-full py-1 inline-flex items-center justify-center gap-1.5 text-[11px] font-semibold text-[#526A84] hover:text-[#1472D6] cursor-pointer transition-colors"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                সরাসরি অ্যাডমিনকে মেসেজ দিন
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
