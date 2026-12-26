import React, { useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Lock,
  Power,
  ShieldCheck,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react';
import type { AdminAuditLog, SubAdminRecord } from '../types';

interface AdminSubAdminsPanelProps {
  subAdmins: SubAdminRecord[];
  auditLogs: AdminAuditLog[];
  isProcessing: boolean;
  onSaveSubAdmin: (payload: {
    email: string;
    displayName: string;
    active: boolean;
  }) => Promise<void>;
  onDeleteSubAdmin: (email: string) => Promise<void>;
  onClearAuditLogs: (logIds: string[]) => Promise<void>;
}

function toMillis(ts: unknown): number {
  if (!ts) return 0;
  if (ts instanceof Date) return ts.getTime();
  if (typeof ts === 'object' && ts !== null && 'seconds' in ts) {
    return (ts as { seconds: number }).seconds * 1000;
  }
  return 0;
}

function formatTime(ts: unknown): string {
  const ms = toMillis(ts);
  if (!ms) return 'এখনই';
  return new Date(ms).toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

const ALLOWED_LIST = [
  'অর্ডার দেখা, Complete ও Cancel/Refund (ইমেইল/ফোন লুকানো)',
  'ডিপোজিট Approve / Reject (TrxID যাচাইসহ)',
  'প্রোডাক্ট, গেম ও প্যাকেজের দাম নির্ধারণ এবং ছবি আপলোড',
  'ব্যানার ও বিজ্ঞাপন (Ads) আপলোড ও চালু/বন্ধ',
  'রিভিউ অনুমোদন ও টিউটোরিয়াল ভিডিও আপডেট',
  'গিভঅ্যাওয়ে বিজয়ী তালিকা দেখা (শুধু দেখা)',
];

const BLOCKED_LIST = [
  'bKash / Nagad / Rocket নম্বর বা Withdrawals',
  'প্রাইজ মানি ফান্ড ও গিভঅ্যাওয়ে প্রাইজ/অডস পরিবর্তন',
  'ইউজার লিস্ট, ফোন নম্বর, ইমেইল ও SMS Inbox',
  'ইউজার ব্লক / আনব্লক ও ম্যানুয়াল ব্যালেন্স এডিট',
  'মোট লাভ-ক্ষতির রিপোর্ট ও Store Settings',
  'কোনো রেকর্ড ডিলিট করা বা অন্য অ্যাডমিন যোগ/বাদ দেওয়া',
];

export const AdminSubAdminsPanel: React.FC<AdminSubAdminsPanelProps> = ({
  subAdmins,
  auditLogs,
  isProcessing,
  onSaveSubAdmin,
  onDeleteSubAdmin,
  onClearAuditLogs,
}) => {
  const [emailInput, setEmailInput] = useState('');
  const [nameInput, setNameInput] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmClearLogs, setConfirmClearLogs] = useState(false);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = emailInput.trim().toLowerCase();
    if (!/^[a-z0-9._%+\-]+@[a-z0-9.\-]+\.[a-z]{2,}$/.test(cleaned)) return;
    setBusyId(cleaned);
    try {
      await onSaveSubAdmin({
        email: cleaned,
        displayName: nameInput.trim().slice(0, 80) || 'Sub-Admin',
        active: true,
      });
      setEmailInput('');
      setNameInput('');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* Add Sub-Admin Card */}
      <div className="bg-white border border-[#D9E8F7] rounded-2xl p-5 shadow-xs space-y-4">
        <div className="flex items-start gap-3">
          <div className="w-11 h-11 rounded-2xl bg-[#EEF6FE] border border-[#CFE3F9] text-[#1472D6] flex items-center justify-center shrink-0">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-base sm:text-lg font-extrabold text-[#0B2A4A]">
              সাব-অ্যাডমিন ম্যানেজমেন্ট (সীমিত অধিকার)
            </h2>
            <p className="text-xs text-[#526A84] mt-0.5">
              সাব-অ্যাডমিন শুধু Google দিয়ে লগইন করলেই সীমিত প্যানেলে ঢুকতে পারবে। টাকা, ব্যক্তিগত তথ্য ও ব্লক কন্ট্রোল সবসময় শুধু আপনার হাতেই থাকবে।
            </p>
          </div>
        </div>

        <form onSubmit={(e) => void handleAdd(e)} className="grid grid-cols-1 md:grid-cols-12 gap-2.5">
          <input
            type="email"
            required
            value={emailInput}
            onChange={(e) => setEmailInput(e.target.value)}
            placeholder="সাব-অ্যাডমিন Gmail (যেমন: helper@gmail.com)"
            className="md:col-span-6 px-3.5 py-2.5 rounded-xl border border-[#CFE3F9] text-sm font-medium text-[#0B2A4A] focus:outline-none focus:ring-2 focus:ring-[#1472D6]/25"
          />
          <input
            type="text"
            value={nameInput}
            onChange={(e) => setNameInput(e.target.value)}
            placeholder="নাম (যেমন: Arman)"
            maxLength={80}
            className="md:col-span-3 px-3.5 py-2.5 rounded-xl border border-[#CFE3F9] text-sm font-medium text-[#0B2A4A] focus:outline-none focus:ring-2 focus:ring-[#1472D6]/25"
          />
          <button
            type="submit"
            disabled={isProcessing || Boolean(busyId)}
            className="md:col-span-3 min-h-[42px] px-4 rounded-xl bg-[#1472D6] hover:bg-[#0E5CB5] text-white text-xs font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
          >
            <UserPlus className="w-4 h-4" />
            সাব-অ্যাডমিন যোগ করুন
          </button>
        </form>

        {/* Sub-Admin List */}
        <div className="space-y-2 pt-1">
          {subAdmins.length === 0 ? (
            <div className="text-center py-6 bg-[#F5FAFF] border border-dashed border-[#CFE3F9] rounded-xl text-xs text-[#526A84]">
              কোনো সাব-অ্যাডমিন যোগ করা নেই।
            </div>
          ) : (
            subAdmins.map((sa) => (
              <div
                key={sa.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-xl bg-[#F5FAFF] border border-[#D9E8F7]"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-white border border-[#CFE3F9] text-[#1472D6] flex items-center justify-center shrink-0">
                    <Users className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-extrabold text-[#0B2A4A] truncate">
                        {sa.displayName}
                      </p>
                      <span
                        className={`px-2 py-0.5 rounded-md text-[10px] font-extrabold ${
                          sa.active
                            ? 'bg-emerald-100 text-[#0F8A4D]'
                            : 'bg-red-100 text-red-700'
                        }`}
                      >
                        {sa.active ? 'সক্রিয়' : 'বন্ধ'}
                      </span>
                    </div>
                    <p className="text-xs text-[#526A84] truncate">{sa.email}</p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={isProcessing || busyId === sa.id}
                    onClick={async () => {
                      setBusyId(sa.id);
                      try {
                        await onSaveSubAdmin({
                          email: sa.email,
                          displayName: sa.displayName,
                          active: !sa.active,
                        });
                      } finally {
                        setBusyId(null);
                      }
                    }}
                    className={`px-3 py-2 rounded-lg text-[11px] font-extrabold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 ${
                      sa.active
                        ? 'bg-amber-100 hover:bg-amber-200 text-[#B45309]'
                        : 'bg-[#0F8A4D] hover:bg-[#0B6F3D] text-white'
                    }`}
                  >
                    <Power className="w-3.5 h-3.5" />
                    {sa.active ? 'বন্ধ করুন' : 'চালু করুন'}
                  </button>
                  <button
                    type="button"
                    disabled={isProcessing || busyId === sa.id}
                    onClick={async () => {
                      setBusyId(sa.id);
                      try {
                        await onDeleteSubAdmin(sa.email);
                      } finally {
                        setBusyId(null);
                      }
                    }}
                    className="px-3 py-2 rounded-lg bg-red-50 hover:bg-red-100 text-red-600 border border-red-200 text-[11px] font-extrabold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    রিমুভ
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Permissions Summary */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-emerald-50/60 border border-emerald-200 rounded-2xl p-4 space-y-2">
          <div className="flex items-center gap-2 text-[#0F8A4D]">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <h3 className="text-sm font-extrabold">সাব-অ্যাডমিন যা করতে পারবে</h3>
          </div>
          <ul className="space-y-1.5 text-xs text-[#0B2A4A]">
            {ALLOWED_LIST.map((item) => (
              <li key={item} className="flex items-start gap-2">
                <span className="text-[#0F8A4D] font-bold">•</span>
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="bg-red-50/50 border border-red-200 rounded-2xl p-4 space-y-2">
          <div className="flex items-center gap-2 text-red-700">
            <Lock className="w-4 h-4 shrink-0" />
            <h3 className="text-sm font-extrabold">যা সম্পূর্ণ বন্ধ (শুধু আপনার)</h3>
          </div>
          <ul className="space-y-1.5 text-xs text-[#0B2A4A]">
            {BLOCKED_LIST.map((item) => (
              <li key={item} className="flex items-start gap-2">
                <span className="text-red-600 font-bold">•</span>
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* Owner-only Audit Log */}
      <div className="bg-white border border-[#D9E8F7] rounded-2xl p-5 shadow-xs space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-[#1472D6]" />
            <h3 className="text-sm sm:text-base font-extrabold text-[#0B2A4A]">
              অ্যাক্টিভিটি লগ (কে কখন কী করেছে)
            </h3>
          </div>

          {auditLogs.length > 0 && (
            confirmClearLogs ? (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={isProcessing}
                  onClick={async () => {
                    await onClearAuditLogs(auditLogs.map((l) => l.id));
                    setConfirmClearLogs(false);
                  }}
                  className="px-3 py-1.5 rounded-lg bg-red-600 text-white text-[11px] font-extrabold cursor-pointer"
                >
                  নিশ্চিত মুছুন
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClearLogs(false)}
                  className="px-2.5 py-1.5 rounded-lg bg-slate-100 text-[#0B2A4A] text-[11px] font-bold cursor-pointer"
                >
                  বাতিল
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmClearLogs(true)}
                className="px-3 py-1.5 rounded-lg bg-red-50 hover:bg-red-100 text-red-600 border border-red-200 text-[11px] font-extrabold inline-flex items-center gap-1 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                সব লগ মুছুন
              </button>
            )
          )}
        </div>

        {auditLogs.length === 0 ? (
          <div className="text-center py-6 bg-[#F5FAFF] border border-dashed border-[#CFE3F9] rounded-xl text-xs text-[#526A84]">
            এখনো কোনো কাজের লগ রেকর্ড হয়নি। সাব-অ্যাডমিন বা আপনি অর্ডার/ডিপোজিট/দাম পরিবর্তন করলে এখানে দেখাবে।
          </div>
        ) : (
          <div className="divide-y divide-[#E7F0FA] max-h-96 overflow-y-auto">
            {auditLogs.map((log) => (
              <div key={log.id} className="py-2.5 flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className={`px-1.5 py-0.5 rounded text-[10px] font-extrabold ${
                        log.actorRole === 'owner'
                          ? 'bg-[#EEF6FE] text-[#1472D6]'
                          : 'bg-amber-100 text-[#B45309]'
                      }`}
                    >
                      {log.actorRole === 'owner' ? 'Owner' : 'Sub-Admin'}
                    </span>
                    <span className="text-[11px] font-bold text-[#526A84] truncate">
                      {log.actorEmail}
                    </span>
                  </div>
                  <p className="text-xs font-bold text-[#0B2A4A] mt-0.5">{log.summary}</p>
                </div>
                <span className="text-[10px] font-mono-num text-[#526A84] whitespace-nowrap shrink-0">
                  {formatTime(log.createdAt)}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
