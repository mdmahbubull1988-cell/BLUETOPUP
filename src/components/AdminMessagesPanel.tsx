import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  collection,
  limit,
  onSnapshot,
  orderBy,
  query,
} from 'firebase/firestore';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Loader2,
  MessageCircle,
  RotateCcw,
  Search,
  Send,
  User as UserIcon,
} from 'lucide-react';
import { db } from '../firebase';
import type {
  SupportMessage,
  SupportThread,
  SupportThreadStatus,
} from '../types';
import { useBackHandler } from '../utils/mobileBackHandler';

interface AdminMessagesPanelProps {
  threads: SupportThread[];
  onSendReply: (
    threadId: string,
    text: string
  ) => Promise<{ ok: boolean; error?: string }>;
  onMarkThreadRead: (threadId: string) => Promise<void>;
  onUpdateStatus: (
    threadId: string,
    status: SupportThreadStatus
  ) => Promise<void>;
}

const ADMIN_QUICK_REPLIES = [
  'আপনার অর্ডারটি চেক করা হচ্ছে, একটু অপেক্ষা করুন।',
  'আপনার অর্ডারটি কমপ্লিট হয়েছে! গেমে চেক করুন।',
  'অনুগ্রহ করে আপনার TrxID ও সঠিক টাকার পরিমাণ জানান।',
  'ডিপোজিটটি আপনার ওয়ালেটে অ্যাড করে দেওয়া হয়েছে!',
];

function toMs(val: unknown): number {
  if (!val) return 0;
  if (val instanceof Date) return val.getTime();
  if (
    typeof val === 'object' &&
    val !== null &&
    'seconds' in val &&
    typeof (val as { seconds?: number }).seconds === 'number'
  ) {
    return (val as { seconds: number }).seconds * 1000;
  }
  return 0;
}

function formatShortTime(val: unknown): string {
  const ms = toMs(val);
  if (!ms) return '';
  const diffSec = Math.floor((Date.now() - ms) / 1000);
  if (diffSec < 60) return 'এখন';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}মি আগে`;
  const d = new Date(ms);
  const now = new Date();
  if (d.toDateString() === now.toDateString()) {
    return d.toLocaleTimeString('bn-BD', { hour: 'numeric', minute: '2-digit' });
  }
  return d.toLocaleDateString('bn-BD', { day: 'numeric', month: 'short' });
}

export const AdminMessagesPanel: React.FC<AdminMessagesPanelProps> = ({
  threads,
  onSendReply,
  onMarkThreadRead,
  onUpdateStatus,
}) => {
  const [filter, setFilter] = useState<'all' | 'unread' | 'resolved'>('all');
  const [search, setSearch] = useState('');
  const [activeThreadId, setActiveThreadId] = useState<string | null>(null);
  const [messages, setMessages] = useState<SupportMessage[]>([]);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [messageError, setMessageError] = useState<string | null>(null);
  const [replyText, setReplyText] = useState('');
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);

  const activeThread = useMemo(
    () => threads.find((t) => t.id === activeThreadId) || null,
    [threads, activeThreadId]
  );

  // On mobile, Android Back steps out of an open chat back to the inbox list
  useBackHandler(Boolean(activeThreadId), () => setActiveThreadId(null), 35);

  const filteredThreads = useMemo(() => {
    const q = search.trim().toLowerCase();
    return threads
      .filter((t) => {
        if (filter === 'unread') return (t.unreadByAdmin || 0) > 0;
        if (filter === 'resolved') return t.status === 'resolved';
        return true;
      })
      .filter((t) => {
        if (!q) return true;
        return (
          t.userName.toLowerCase().includes(q) ||
          t.userEmail.toLowerCase().includes(q) ||
          (t.userPhone || '').toLowerCase().includes(q) ||
          t.lastMessageText.toLowerCase().includes(q)
        );
      })
      .sort(
        (a, b) =>
          (toMs(b.lastMessageAt) || toMs(b.updatedAt)) -
          (toMs(a.lastMessageAt) || toMs(a.updatedAt))
      );
  }, [threads, filter, search]);

  // Subscribe to selected thread's messages
  useEffect(() => {
    if (!activeThreadId) {
      setMessages([]);
      setMessageError(null);
      return;
    }

    setLoadingMessages(true);
    setMessageError(null);

    const q = query(
      collection(db, 'supportThreads', activeThreadId, 'messages'),
      orderBy('createdAt', 'asc'),
      limit(100)
    );

    const unsub = onSnapshot(
      q,
      (snap) => {
        setMessages(
          snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<SupportMessage, 'id'>),
          }))
        );
        setLoadingMessages(false);
      },
      () => {
        setLoadingMessages(false);
        setMessageError(
          'মেসেজ লোড করা যায়নি। অনুগ্রহ করে সর্বশেষ firestore.rules পাবলিশ করুন।'
        );
      }
    );

    return () => unsub();
  }, [activeThreadId]);

  // Reset unreadByAdmin when opening a thread with unread messages
  useEffect(() => {
    if (!activeThread) return;
    if ((activeThread.unreadByAdmin || 0) > 0) {
      void onMarkThreadRead(activeThread.id);
    }
  }, [activeThread?.id, activeThread?.unreadByAdmin, onMarkThreadRead]);

  // Scroll to bottom when messages update
  useEffect(() => {
    if (!activeThreadId) return;
    const t = window.setTimeout(() => {
      endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }, 60);
    return () => window.clearTimeout(t);
  }, [messages.length, activeThreadId]);

  const unreadCount = useMemo(
    () => threads.filter((t) => (t.unreadByAdmin || 0) > 0).length,
    [threads]
  );

  const handleSend = async (raw?: string) => {
    if (!activeThreadId) return;
    const clean = (raw ?? replyText).trim();
    if (!clean || sending) return;

    setSending(true);
    setSendError(null);
    if (!raw) setReplyText('');

    const res = await onSendReply(activeThreadId, clean);
    setSending(false);
    if (!res.ok) {
      if (!raw) setReplyText(clean);
      setSendError(res.error || 'রিপ্লাই পাঠানো যায়নি।');
    }
  };

  return (
    <div className="bg-white border border-[#D9E8F7] rounded-2xl overflow-hidden shadow-xs flex flex-col lg:grid lg:grid-cols-[320px_1fr] min-h-[560px] max-h-[calc(100dvh-150px)]">
      {/* Left: Customer Threads Inbox */}
      <div
        className={`flex flex-col border-r border-[#D9E8F7] min-h-0 ${
          activeThreadId ? 'hidden lg:flex' : 'flex'
        }`}
      >
        <div className="p-3.5 border-b border-[#D9E8F7] space-y-2.5 bg-[#F8FBFF]">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-extrabold text-[#0B2A4A] flex items-center gap-1.5">
              <MessageCircle className="w-4 h-4 text-[#1472D6]" />
              কাস্টমার মেসেজ ({threads.length})
            </h2>
            {unreadCount > 0 && (
              <span className="px-2 py-0.5 rounded-full bg-red-500 text-white text-[11px] font-bold">
                {unreadCount} নতুন
              </span>
            )}
          </div>

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[#7890A8] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="নাম, ফোন বা মেসেজ খুঁজুন..."
              className="w-full h-9 pl-8 pr-3 rounded-xl bg-white border border-[#D4E6FA] text-xs text-[#0B2A4A] placeholder:text-[#7890A8] focus:outline-none focus:border-[#1472D6]"
            />
          </div>

          <div className="flex items-center gap-1.5">
            {(
              [
                { id: 'all', label: 'সব' },
                { id: 'unread', label: `অপঠিত (${unreadCount})` },
                { id: 'resolved', label: 'সমাধান' },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setFilter(item.id)}
                className={`flex-1 py-1.5 px-2 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                  filter === item.id
                    ? 'bg-[#1472D6] text-white'
                    : 'bg-white border border-[#D4E6FA] text-[#526A84] hover:bg-[#EEF6FE]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-[#EEF5FC]">
          {filteredThreads.length === 0 ? (
            <div className="p-8 text-center text-xs text-[#526A84]">
              কোনো মেসেজ পাওয়া যায়নি।
            </div>
          ) : (
            filteredThreads.map((thread) => {
              const selected = thread.id === activeThreadId;
              const unread = thread.unreadByAdmin || 0;
              return (
                <button
                  key={thread.id}
                  type="button"
                  onClick={() => setActiveThreadId(thread.id)}
                  className={`w-full text-left p-3.5 flex items-start gap-2.5 transition-colors cursor-pointer ${
                    selected
                      ? 'bg-[#E8F3FD]'
                      : unread > 0
                      ? 'bg-[#F4F9FF] hover:bg-[#EAF4FE]'
                      : 'bg-white hover:bg-[#F8FBFF]'
                  }`}
                >
                  <div className="w-9 h-9 rounded-xl bg-[#E1EFFD] text-[#1472D6] flex items-center justify-center shrink-0">
                    <UserIcon className="w-4 h-4" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-extrabold text-[#0B2A4A] truncate">
                        {thread.userName}
                      </span>
                      <span className="text-[10px] text-[#6B829C] shrink-0">
                        {formatShortTime(thread.lastMessageAt || thread.updatedAt)}
                      </span>
                    </div>
                    <p
                      className={`text-[11px] truncate mt-0.5 ${
                        unread > 0
                          ? 'text-[#0B4A93] font-bold'
                          : 'text-[#526A84]'
                      }`}
                    >
                      {thread.lastMessageSender === 'admin' ? 'আপনি: ' : ''}
                      {thread.lastMessageText}
                    </p>
                    <div className="flex items-center justify-between gap-2 mt-1">
                      <span className="text-[10px] text-[#7890A8] truncate">
                        {thread.userPhone || thread.userEmail}
                      </span>
                      <div className="flex items-center gap-1 shrink-0">
                        {thread.status === 'resolved' && (
                          <span className="px-1.5 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-emerald-700 text-[9px] font-bold">
                            সমাধান
                          </span>
                        )}
                        {unread > 0 && (
                          <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-red-500 text-white text-[10px] font-extrabold flex items-center justify-center">
                            {unread}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>

      {/* Right: Active Conversation */}
      <div
        className={`flex flex-col min-h-0 bg-[#F2F7FC] ${
          activeThreadId ? 'flex' : 'hidden lg:flex'
        }`}
      >
        {!activeThread ? (
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-[#526A84]">
            <div className="w-12 h-12 rounded-2xl bg-[#E8F3FD] flex items-center justify-center mb-3">
              <MessageCircle className="w-6 h-6 text-[#1472D6]" />
            </div>
            <p className="text-sm font-bold text-[#0B2A4A]">
              একজন কাস্টমার বেছে নিন
            </p>
            <p className="text-xs mt-1">
              বাম পাশ থেকে যেকোনো চ্যাট ওপেন করে সরাসরি রিপ্লাই দিন।
            </p>
          </div>
        ) : (
          <>
            {/* Conversation Header */}
            <div className="shrink-0 px-3.5 py-3 bg-white border-b border-[#D9E8F7] flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <button
                  type="button"
                  onClick={() => setActiveThreadId(null)}
                  aria-label="Back to inbox"
                  className="lg:hidden w-8 h-8 rounded-lg border border-[#D4E6FA] flex items-center justify-center text-[#0B4A93] cursor-pointer shrink-0"
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>
                <div className="min-w-0">
                  <h3 className="text-xs sm:text-sm font-extrabold text-[#0B2A4A] truncate">
                    {activeThread.userName}
                  </h3>
                  <p className="text-[11px] text-[#526A84] truncate">
                    {activeThread.userPhone || activeThread.userEmail}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() =>
                  void onUpdateStatus(
                    activeThread.id,
                    activeThread.status === 'resolved' ? 'open' : 'resolved'
                  )
                }
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-[11px] font-bold border cursor-pointer shrink-0 transition-colors ${
                  activeThread.status === 'resolved'
                    ? 'bg-[#EEF6FE] border-[#C6E0FA] text-[#1472D6] hover:bg-[#E1EFFD]'
                    : 'bg-emerald-50 border-emerald-200 text-emerald-700 hover:bg-emerald-100'
                }`}
              >
                {activeThread.status === 'resolved' ? (
                  <>
                    <RotateCcw className="w-3.5 h-3.5" />
                    আবার খুলুন
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    সমাধান হয়েছে
                  </>
                )}
              </button>
            </div>

            {/* Messages */}
            <div className="flex-1 overflow-y-auto px-3.5 py-4 space-y-2.5 overscroll-y-contain">
              {loadingMessages && (
                <div className="flex items-center justify-center py-10 gap-2 text-xs text-[#526A84]">
                  <Loader2 className="w-4 h-4 animate-spin text-[#1472D6]" />
                  লোড হচ্ছে...
                </div>
              )}

              {!loadingMessages && messageError && (
                <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
                  <span>{messageError}</span>
                </div>
              )}

              {messages.map((msg) => {
                const isAdminMsg = msg.senderRole === 'admin';
                return (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${
                      isAdminMsg ? 'items-end' : 'items-start'
                    }`}
                  >
                    <span className="text-[10px] font-semibold text-[#6B829C] mb-1 px-1">
                      {isAdminMsg
                        ? msg.senderName || 'অ্যাডমিন'
                        : activeThread.userName}
                    </span>
                    <div
                      className={`max-w-[82%] px-3.5 py-2.5 text-[13px] leading-relaxed whitespace-pre-wrap break-words shadow-xs ${
                        isAdminMsg
                          ? 'bg-[#1472D6] text-white rounded-2xl rounded-br-md'
                          : 'bg-white text-[#0B2A4A] border border-[#D9E8F7] rounded-2xl rounded-bl-md'
                      }`}
                    >
                      {msg.text}
                    </div>
                    <span className="text-[10px] text-[#7890A8] mt-1 px-1">
                      {formatShortTime(msg.createdAt)}
                    </span>
                  </div>
                );
              })}

              <div ref={endRef} />
            </div>

            {/* Quick Reply Templates + Composer */}
            <div className="shrink-0 bg-white border-t border-[#D9E8F7] p-3 space-y-2">
              <div className="flex gap-1.5 overflow-x-auto pb-1">
                {ADMIN_QUICK_REPLIES.map((tpl) => (
                  <button
                    key={tpl}
                    type="button"
                    disabled={sending}
                    onClick={() => void handleSend(tpl)}
                    className="shrink-0 px-2.5 py-1 rounded-lg bg-[#EEF6FE] border border-[#D4E6FA] text-[11px] font-semibold text-[#0B4A93] hover:bg-[#DFEEFC] cursor-pointer transition-colors"
                  >
                    {tpl}
                  </button>
                ))}
              </div>

              {sendError && (
                <p className="text-[11px] font-semibold text-red-600 bg-red-50 border border-red-200 rounded-lg px-2.5 py-1.5">
                  {sendError}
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
                  rows={1}
                  value={replyText}
                  maxLength={1000}
                  onChange={(e) => setReplyText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      void handleSend();
                    }
                  }}
                  placeholder="কাস্টমারকে রিপ্লাই লিখুন..."
                  className="flex-1 min-h-[42px] max-h-24 resize-none px-3.5 py-2.5 rounded-xl bg-[#F4F9FF] border border-[#D4E6FA] text-sm text-[#0B2A4A] placeholder:text-[#7890A8] focus:outline-none focus:border-[#1472D6] focus:bg-white"
                />
                <button
                  type="submit"
                  disabled={!replyText.trim() || sending}
                  aria-label="Send reply"
                  className="w-11 h-11 rounded-xl bg-[#1472D6] hover:bg-[#0F5FB5] disabled:bg-[#BBD5F2] text-white flex items-center justify-center shrink-0 cursor-pointer transition-colors"
                >
                  {sending ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Send className="w-4 h-4" />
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
