import React, { useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Lock,
  Save,
  ShieldCheck,
  SlidersHorizontal,
  Trash2,
  Unlock,
  UserPlus,
  Users,
} from 'lucide-react';
import {
  DEFAULT_SUB_ADMIN_PERMISSIONS,
  SUB_ADMIN_PERMISSION_OPTIONS,
  type AdminAuditLog,
  type SubAdminPermissionKey,
  type SubAdminRecord,
} from '../types';

interface AdminSubAdminsPanelProps {
  subAdmins: SubAdminRecord[];
  auditLogs: AdminAuditLog[];
  isProcessing: boolean;
  onSaveSubAdmin: (payload: {
    email: string;
    displayName: string;
    active: boolean;
    permissions?: SubAdminPermissionKey[];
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

function resolvePermissions(sa: SubAdminRecord): SubAdminPermissionKey[] {
  if (Array.isArray(sa.permissions)) {
    return sa.permissions;
  }
  return [...DEFAULT_SUB_ADMIN_PERMISSIONS];
}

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
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [draftPerms, setDraftPerms] = useState<Record<string, SubAdminPermissionKey[]>>({});

  const getCurrentDraft = (sa: SubAdminRecord): SubAdminPermissionKey[] => {
    return draftPerms[sa.id] ?? resolvePermissions(sa);
  };

  const toggleDraftPerm = (sa: SubAdminRecord, key: SubAdminPermissionKey) => {
    const current = getCurrentDraft(sa);
    const next = current.includes(key)
      ? current.filter((k) => k !== key)
      : [...current, key];
    setDraftPerms((prev) => ({ ...prev, [sa.id]: next }));
  };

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
        permissions: [...DEFAULT_SUB_ADMIN_PERMISSIONS],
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
              ভাইস অ্যাডমিন (সাব-অ্যাডমিন) কন্ট্রোল ও লক
            </h2>
            <p className="text-xs text-[#526A84] mt-0.5">
              কোন ভাইস অ্যাডমিন কোন কাজ করতে পারবে তা আপনি নিজেই ঠিক করুন। যেকোনো সময় ১ ক্লিকে{' '}
              <strong>লক</strong> বা <strong>আনলক</strong> করতে পারবেন।
            </p>
          </div>
        </div>

        <form onSubmit={(e) => void handleAdd(e)} className="grid grid-cols-1 md:grid-cols-12 gap-2.5">
          <input
            type="email"
            required
            value={emailInput}
            onChange={(e) => setEmailInput(e.target.value)}
            placeholder="ভাইস অ্যাডমিন Gmail (যেমন: helper@gmail.com)"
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
            ভাইস অ্যাডমিন যোগ করুন
          </button>
        </form>

        {/* Sub-Admin List with Lock/Unlock & Granular Permissions */}
        <div className="space-y-3 pt-1">
          {subAdmins.length === 0 ? (
            <div className="text-center py-6 bg-[#F5FAFF] border border-dashed border-[#CFE3F9] rounded-xl text-xs text-[#526A84]">
              কোনো ভাইস অ্যাডমিন যোগ করা নেই।
            </div>
          ) : (
            subAdmins.map((sa) => {
              const isExpanded = expandedId === sa.id;
              const currentPerms = getCurrentDraft(sa);
              const savedPerms = resolvePermissions(sa);
              const hasUnsaved =
                currentPerms.length !== savedPerms.length ||
                currentPerms.some((k) => !savedPerms.includes(k));

              return (
                <div
                  key={sa.id}
                  className={`rounded-2xl border overflow-hidden transition-colors ${
                    sa.active
                      ? 'bg-[#F5FAFF] border-[#D9E8F7]'
                      : 'bg-rose-50/40 border-rose-200'
                  }`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5">
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${
                          sa.active
                            ? 'bg-white border-[#CFE3F9] text-[#1472D6]'
                            : 'bg-rose-100 border-rose-200 text-rose-700'
                        }`}
                      >
                        {sa.active ? <Users className="w-4 h-4" /> : <Lock className="w-4 h-4" />}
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
                                : 'bg-rose-100 text-rose-700'
                            }`}
                          >
                            {sa.active ? 'আনলক (সক্রিয়)' : 'লক করা (বন্ধ)'}
                          </span>
                          <span className="text-[10px] font-bold text-[#526A84]">
                            {savedPerms.length}/{SUB_ADMIN_PERMISSION_OPTIONS.length} অধিকার
                          </span>
                        </div>
                        <p className="text-xs text-[#526A84] truncate">{sa.email}</p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setExpandedId(isExpanded ? null : sa.id);
                          if (!draftPerms[sa.id]) {
                            setDraftPerms((prev) => ({
                              ...prev,
                              [sa.id]: resolvePermissions(sa),
                            }));
                          }
                        }}
                        className="px-3 py-2 rounded-lg bg-white hover:bg-[#EEF6FE] text-[#1472D6] border border-[#CFE3F9] text-[11px] font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <SlidersHorizontal className="w-3.5 h-3.5" />
                        অধিকার সেট
                        {isExpanded ? (
                          <ChevronUp className="w-3.5 h-3.5" />
                        ) : (
                          <ChevronDown className="w-3.5 h-3.5" />
                        )}
                      </button>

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
                              permissions: resolvePermissions(sa),
                            });
                          } finally {
                            setBusyId(null);
                          }
                        }}
                        className={`px-3 py-2 rounded-lg text-[11px] font-extrabold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 ${
                          sa.active
                            ? 'bg-rose-600 hover:bg-rose-700 text-white'
                            : 'bg-[#0F8A4D] hover:bg-[#0B6F3D] text-white'
                        }`}
                      >
                        {sa.active ? (
                          <>
                            <Lock className="w-3.5 h-3.5" />
                            লক করুন
                          </>
                        ) : (
                          <>
                            <Unlock className="w-3.5 h-3.5" />
                            আনলক করুন
                          </>
                        )}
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
                        className="px-2.5 py-2 rounded-lg bg-red-50 hover:bg-red-100 text-red-600 border border-red-200 text-[11px] font-extrabold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                        title="ভাইস অ্যাডমিন রিমুভ করুন"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Granular Per-Section Permission Editor */}
                  {isExpanded && (
                    <div className="border-t border-[#D9E8F7] bg-white p-4 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-xs font-extrabold text-[#0B2A4A]">
                          কোন সেকশনগুলো ব্যবহার করতে পারবে নির্বাচন করুন:
                        </p>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              setDraftPerms((prev) => ({
                                ...prev,
                                [sa.id]: [...DEFAULT_SUB_ADMIN_PERMISSIONS],
                              }))
                            }
                            className="px-2.5 py-1 rounded-lg bg-[#EEF6FE] text-[#1472D6] text-[10px] font-bold cursor-pointer"
                          >
                            সব চালু
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setDraftPerms((prev) => ({
                                ...prev,
                                [sa.id]: ['orders', 'messages'],
                              }))
                            }
                            className="px-2.5 py-1 rounded-lg bg-emerald-50 text-[#0F8A4D] text-[10px] font-bold cursor-pointer"
                          >
                            শুধু অর্ডার ও মেসেজ
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setDraftPerms((prev) => ({
                                ...prev,
                                [sa.id]: [],
                              }))
                            }
                            className="px-2.5 py-1 rounded-lg bg-rose-50 text-rose-700 text-[10px] font-bold cursor-pointer"
                          >
                            সব লক
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                        {SUB_ADMIN_PERMISSION_OPTIONS.map((opt) => {
                          const checked = currentPerms.includes(opt.key);
                          return (
                            <button
                              key={opt.key}
                              type="button"
                              onClick={() => toggleDraftPerm(sa, opt.key)}
                              className={`text-left rounded-xl p-2.5 border transition cursor-pointer flex items-start gap-2.5 ${
                                checked
                                  ? 'bg-[#EEF6FE] border-[#1472D6] text-[#0B2A4A]'
                                  : 'bg-[#F8FAFC] border-[#D9E8F7] text-[#7E93A9]'
                              }`}
                            >
                              <span
                                className={`w-5 h-5 rounded-md flex items-center justify-center shrink-0 mt-0.5 ${
                                  checked
                                    ? 'bg-[#1472D6] text-white'
                                    : 'bg-white border border-[#CFE3F9] text-transparent'
                                }`}
                              >
                                {checked ? (
                                  <CheckCircle2 className="w-3.5 h-3.5" />
                                ) : (
                                  <Lock className="w-3 h-3 text-[#94A3B8]" />
                                )}
                              </span>
                              <div className="min-w-0">
                                <p className="text-xs font-extrabold leading-tight">
                                  {opt.label}
                                </p>
                                <p className="text-[10px] mt-0.5 leading-snug opacity-85">
                                  {opt.desc}
                                </p>
                              </div>
                            </button>
                          );
                        })}
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                        <p className="text-[11px] text-[#526A84]">
                          {hasUnsaved
                            ? 'পরিবর্তনগুলো কার্যকর করতে সেভ বাটনে চাপ দিন।'
                            : 'বর্তমান অধিকারগুলো সেভ করা আছে।'}
                        </p>
                        <button
                          type="button"
                          disabled={isProcessing || busyId === sa.id}
                          onClick={async () => {
                            setBusyId(sa.id);
                            try {
                              await onSaveSubAdmin({
                                email: sa.email,
                                displayName: sa.displayName,
                                active: sa.active,
                                permissions: currentPerms,
                              });
                            } finally {
                              setBusyId(null);
                            }
                          }}
                          className="min-h-[38px] px-4 rounded-xl bg-[#1472D6] hover:bg-[#0E5CB5] text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                        >
                          <Save className="w-3.5 h-3.5" />
                          অধিকার সেভ করুন
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Permanent Owner-Only Protections */}
      <div className="bg-red-50/50 border border-red-200 rounded-2xl p-4 space-y-2">
        <div className="flex items-center gap-2 text-red-700">
          <Lock className="w-4 h-4 shrink-0" />
          <h3 className="text-sm font-extrabold">সবসময় সম্পূর্ণ লক (শুধু আপনার)</h3>
        </div>
        <ul className="grid grid-cols-1 md:grid-cols-2 gap-1.5 text-xs text-[#0B2A4A]">
          {BLOCKED_LIST.map((item) => (
            <li key={item} className="flex items-start gap-2">
              <span className="text-red-600 font-bold">•</span>
              <span>{item}</span>
            </li>
          ))}
        </ul>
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

          {auditLogs.length > 0 &&
            (confirmClearLogs ? (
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
            ))}
        </div>

        {auditLogs.length === 0 ? (
          <div className="text-center py-6 bg-[#F5FAFF] border border-dashed border-[#CFE3F9] rounded-xl text-xs text-[#526A84]">
            এখনো কোনো কাজের লগ রেকর্ড হয়নি। ভাইস অ্যাডমিন বা আপনি অর্ডার/ডিপোজিট/দাম পরিবর্তন করলে এখানে দেখাবে।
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
                      {log.actorRole === 'owner' ? 'Owner' : 'Vice Admin'}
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
