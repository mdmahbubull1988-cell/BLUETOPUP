import React, { useEffect, useRef, useState } from 'react';
import {
  collection,
  limit,
  onSnapshot,
  orderBy,
  query,
} from 'firebase/firestore';
import {
  AlertCircle,
  Loader2,
  LogIn,
  MessageCircle,
  Send,
  ShieldCheck,
  X,
} from 'lucide-react';
import { db } from '../firebase';
import type { SupportMessage, SupportThread } from '../types';
import { useBackHandler } from '../utils/mobileBackHandler';

interface SupportChatModalProps {
  open: boolean;
  onClose: () => void;
  userId: string | null;
  userName: string;
  isLoggedIn: boolean;
  thread: SupportThread | null;
  onOpenLogin: () => void;
  onSendMessage: (text: string) => Promise<{ ok: boolean; error?: string }>;
  onMarkRead: () => Promise<void>;
}

const QUICK_STARTERS = [
  'আমার অর্ডারটি এখনো পাইনি',
  'ডিপোজিট করেছি, ব্যালেন্স অ্যাড হয়নি',
  'ডায়মন্ডের দাম জানতে চাই',
  'প্যাকেজ সম্পর্কে সাহায্য চাই',
];

function formatTime(value: unknown): string {
  if (!value) return 'এখন';
  let ms = 0;
  if (value instanceof Date) {
    ms = value.getTime();
  } else if (
    typeof value === 'object' &&
    value !== null &&
    'seconds' in value &&
    typeof (value as { seconds?: number }).seconds === 'number'
  ) {
    ms = (value as { seconds: number }).seconds * 1000;
  } else {
    return 'এখন';
  }
  const d = new Date(ms);
  return d.toLocaleTimeString('bn-BD', {
    hour: 'numeric',
    minute: '2-digit',
  });
}

export const SupportChatModal: React.FC<SupportChatModalProps> = ({
  open,
  onClose,
  userId,
  userName,
  isLoggedIn,
  thread,
  onOpenLogin,
  onSendMessage,
  onMarkRead,
}) => {
  const [messages, setMessages] = useState<SupportMessage[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);

  useBackHandler(open, onClose, 50);

  // Subscribe to this customer's live messages only while modal is open
  useEffect(() => {
    if (!open || !userId || !isLoggedIn) {
      setMessages([]);
      setLoadError(null);
      return;
    }

    setLoading(true);
    setLoadError(null);

    const q = query(
      collection(db, 'supportThreads', userId, 'messages'),
      orderBy('createdAt', 'asc'),
      limit(80)
    );

    const unsubscribe = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<SupportMessage, 'id'>),
        }));
        setMessages(list);
        setLoading(false);
      },
      () => {
        setLoading(false);
        setLoadError(
          'মেসেজ লোড করা যায়নি। অ্যাডমিন সর্বশেষ firestore.rules পাবলিশ করলেই লাইভ চ্যাট চালু হবে।'
        );
      }
    );

    return () => unsubscribe();
  }, [open, userId, isLoggedIn]);

  // Auto-mark unread admin replies as read when chat is open
  useEffect(() => {
    if (!open || !isLoggedIn || !thread) return;
    if ((thread.unreadByUser || 0) > 0) {
      void onMarkRead();
    }
  }, [open, isLoggedIn, thread?.unreadByUser, onMarkRead]);

  // Scroll cleanly to the latest message
  useEffect(() => {
    if (!open) return;
    const t = window.setTimeout(() => {
      endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }, 60);
    return () => window.clearTimeout(t);
  }, [messages.length, open]);

  if (!open) return null;

  const handleSend = async (rawText?: string) => {
    const clean = (rawText ?? draft).trim();
    if (!clean || sending) return;
    if (clean.length > 1000) {
      setSendError('মেসেজটি সর্বোচ্চ ১০০০ অক্ষরের মধ্যে হতে হবে।');
      return;
    }

    setSending(true);
    setSendError(null);
    if (!rawText) setDraft('');

    const result = await onSendMessage(clean);
    setSending(false);
    if (!result.ok) {
      if (!rawText) setDraft(clean);
      setSendError(result.error || 'মেসেজ পাঠানো যায়নি। আবার চেষ্টা করুন।');
      return;
    }
    inputRef.current?.focus();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#0B2A4A]/50 backdrop-blur-xs p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="BlueTopUp Live Support Chat"
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-md h-[88dvh] sm:h-[600px] bg-white rounded-t-3xl sm:rounded-3xl border border-[#D9E8F7] shadow-2xl flex flex-col overflow-hidden"
      >
        {/* Crisp BlueTopUp Header */}
        <div className="shrink-0 px-4 py-3.5 bg-gradient-to-r from-[#0B4A93] to-[#1472D6] text-white flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-white/18 border border-white/25 flex items-center justify-center shrink-0">
              <MessageCircle className="w-5 h-5 text-white" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <h2 className="text-sm font-extrabold truncate">
                  BlueTopUp সাপোর্ট চ্যাট
                </h2>
                <ShieldCheck className="w-3.5 h-3.5 text-[#8CC0F2] shrink-0" />
              </div>
              <p className="text-[11px] text-[#DCEEFF] truncate">
                সরাসরি অ্যাডমিনকে মেসেজ পাঠান
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close chat"
            className="w-9 h-9 rounded-xl bg-white/15 hover:bg-white/25 flex items-center justify-center cursor-pointer transition-colors shrink-0"
          >
            <X className="w-4.5 h-4.5" />
          </button>
        </div>

        {/* Body */}
        {!isLoggedIn ? (
          <div className="flex-1 flex flex-col items-center justify-center p-6 text-center bg-[#F4F9FF]">
            <div className="w-14 h-14 rounded-2xl bg-[#E8F3FD] border border-[#CFE3F8] flex items-center justify-center mb-4">
              <MessageCircle className="w-7 h-7 text-[#1472D6]" />
            </div>
            <h3 className="text-base font-extrabold text-[#0B2A4A] mb-1.5">
              লাইভ মেসেজ করতে লগ ইন করুন
            </h3>
            <p className="text-xs text-[#526A84] max-w-xs leading-relaxed mb-5">
              অর্ডার, ডিপোজিট বা যেকোনো প্রশ্নে সরাসরি আমাদের অ্যাডমিনের সাথে চ্যাট করতে আপনার অ্যাকাউন্টে লগ ইন করুন।
            </p>
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenLogin();
              }}
              className="inline-flex items-center justify-center gap-2 min-h-[44px] px-6 rounded-xl bg-[#1472D6] hover:bg-[#0F5FB5] text-white text-sm font-bold shadow-sm cursor-pointer transition-colors"
            >
              <LogIn className="w-4 h-4" />
              লগ ইন / সাইন আপ করুন
            </button>
          </div>
        ) : (
          <>
            {/* Message Thread List */}
            <div className="flex-1 overflow-y-auto px-3.5 py-4 space-y-2.5 bg-[#F2F7FC] overscroll-y-contain">
              {loading && (
                <div className="flex flex-col items-center justify-center py-12 text-[#526A84] gap-2">
                  <Loader2 className="w-5 h-5 animate-spin text-[#1472D6]" />
                  <span className="text-xs font-medium">মেসেজ লোড হচ্ছে...</span>
                </div>
              )}

              {!loading && loadError && (
                <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-start gap-2.5">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
                  <span className="leading-relaxed">{loadError}</span>
                </div>
              )}

              {!loading && !loadError && messages.length === 0 && (
                <div className="py-6 space-y-4">
                  <div className="text-center space-y-1 px-2">
                    <p className="text-sm font-extrabold text-[#0B2A4A]">
                      আসসালামু আলাইকুম, {userName || 'বন্ধু'}!
                    </p>
                    <p className="text-xs text-[#526A84]">
                      কীভাবে সাহায্য করতে পারি? নিচের প্রশ্নটি বেছে নিন বা নিজে লিখুন।
                    </p>
                  </div>
                  <div className="flex flex-col gap-2">
                    {QUICK_STARTERS.map((text) => (
                      <button
                        key={text}
                        type="button"
                        disabled={sending}
                        onClick={() => void handleSend(text)}
                        className="text-left px-3.5 py-2.5 rounded-xl bg-white border border-[#D4E6FA] text-xs font-semibold text-[#0B4A93] hover:bg-[#EEF6FE] hover:border-[#8CC0F2] transition-colors cursor-pointer"
                      >
                        {text}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {messages.map((msg) => {
                const isMe = msg.senderRole === 'user';
                return (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${isMe ? 'items-end' : 'items-start'}`}
                  >
                    {!isMe && (
                      <span className="text-[10px] font-bold text-[#1472D6] mb-1 px-1">
                        {msg.senderName || 'BlueTopUp অ্যাডমিন'}
                      </span>
                    )}
                    <div
                      className={`max-w-[82%] px-3.5 py-2.5 text-[13px] leading-relaxed whitespace-pre-wrap break-words shadow-xs ${
                        isMe
                          ? 'bg-[#1472D6] text-white rounded-2xl rounded-br-md'
                          : 'bg-white text-[#0B2A4A] border border-[#D9E8F7] rounded-2xl rounded-bl-md'
                      }`}
                    >
                      {msg.text}
                    </div>
                    <span className="text-[10px] text-[#6B829C] mt-1 px-1">
                      {formatTime(msg.createdAt)}
                    </span>
                  </div>
                );
              })}

              <div ref={endRef} />
            </div>

            {/* Composer */}
            <div className="shrink-0 bg-white border-t border-[#D9E8F7] p-3 pb-safe space-y-2">
              {sendError && (
                <p className="text-[11px] font-semibold text-red-600 bg-red-50 border border-red-200 rounded-lg px-2.5 py-1.5">
                  {sendError}
                </p>
              )}
              {thread?.status === 'resolved' && (
                <p className="text-[11px] text-[#355B86] bg-[#EEF6FE] border border-[#D4E6FA] rounded-lg px-2.5 py-1.5 text-center font-medium">
                  আগের আলোচনা সমাধান হয়েছে — নতুন মেসেজ পাঠালে আবার চালু হবে।
                </p>
              )}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void handleSend();
                }}
                className="flex items-end gap-2"
              >
                <textarea
                  ref={inputRef}
                  rows={1}
                  value={draft}
                  maxLength={1000}
                  onChange={(e) => setDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      void handleSend();
                    }
                  }}
                  placeholder="আপনার মেসেজ লিখুন..."
                  className="flex-1 min-h-[44px] max-h-28 resize-none px-3.5 py-2.5 rounded-xl bg-[#F4F9FF] border border-[#D4E6FA] text-sm text-[#0B2A4A] placeholder:text-[#7890A8] focus:outline-none focus:border-[#1472D6] focus:bg-white transition-colors"
                />
                <button
                  type="submit"
                  disabled={!draft.trim() || sending}
                  aria-label="Send message"
                  className="w-11 h-11 rounded-xl bg-[#1472D6] hover:bg-[#0F5FB5] disabled:bg-[#BBD5F2] text-white flex items-center justify-center shrink-0 cursor-pointer transition-colors"
                >
                  {sending ? (
                    <Loader2 className="w-4.5 h-4.5 animate-spin" />
                  ) : (
                    <Send className="w-4.5 h-4.5" />
                  )}
                </button>
              </form>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
