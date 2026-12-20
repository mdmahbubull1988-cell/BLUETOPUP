import React, { useMemo, useRef, useState } from 'react';
import {
  Image as ImageIcon,
  Loader2,
  Pencil,
  Plus,
  Power,
  Save,
  Smartphone,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { buildDefaultPaymentAccounts, PAYMENT_METHOD_META } from '../data/catalog';
import type { PaymentAccount, StoreSettings } from '../types';
import { compressGalleryImage, isValidImageSrc } from '../utils/imageUpload';
import { PaymentMethodMark } from './GameArtwork';

interface AdminPaymentAccountsPanelProps {
  accounts: PaymentAccount[];
  settings: StoreSettings;
  isProcessing: boolean;
  onSaveAccount: (account: Omit<PaymentAccount, 'updatedAt'>) => Promise<void>;
  onBatchSaveAccounts: (accounts: Array<Omit<PaymentAccount, 'updatedAt'>>) => Promise<void>;
  onDeleteAccount: (accountId: string) => Promise<void>;
  onSeedDefaultAccounts: () => Promise<void>;
}

const CORE_METHODS = ['bKash', 'Nagad', 'Rocket'];
const METHOD_PRESETS = ['bKash', 'Nagad', 'Rocket', 'Upay', 'Cellfin', 'Bank'];
const ACCOUNT_TYPES = [
  'Send Money (Personal)',
  'Cash Out (Agent)',
  'Payment (Merchant)',
  'Bank / App Transfer',
];
const ACCENT_SWATCHES = [
  { name: 'bKash Pink', hex: '#E2136E' },
  { name: 'Nagad Orange', hex: '#F7941D' },
  { name: 'Rocket Purple', hex: '#8C3494' },
  { name: 'Blue', hex: '#1472D6' },
  { name: 'Emerald', hex: '#0F8A4D' },
  { name: 'Teal', hex: '#0D9488' },
];

function defaultColorForMethod(m: string): string {
  const lower = m.toLowerCase();
  if (lower.includes('bkash') || lower.includes('বিকাশ')) return '#E2136E';
  if (lower.includes('nagad') || lower.includes('নগদ')) return '#F7941D';
  if (lower.includes('rocket') || lower.includes('রকেট')) return '#8C3494';
  if (lower.includes('upay')) return '#0066B3';
  if (lower.includes('cellfin')) return '#15803D';
  return '#1472D6';
}

export const AdminPaymentAccountsPanel: React.FC<AdminPaymentAccountsPanelProps> = ({
  accounts,
  settings,
  isProcessing,
  onSaveAccount,
  onBatchSaveAccounts,
  onDeleteAccount,
  onSeedDefaultAccounts,
}) => {
  const formRef = useRef<HTMLFormElement | null>(null);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [method, setMethod] = useState('bKash');
  const [label, setLabel] = useState('bKash Personal');
  const [number, setNumber] = useState('');
  const [accountType, setAccountType] = useState(ACCOUNT_TYPES[0]);
  const [instruction, setInstruction] = useState(
    PAYMENT_METHOD_META.bKash.instruction
  );
  const [accentColor, setAccentColor] = useState('#E2136E');
  const [logoUrl, setLogoUrl] = useState('');
  const [enabled, setEnabled] = useState(true);
  const [sortOrder, setSortOrder] = useState('40');
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const effectiveAccounts = useMemo(
    () =>
      (accounts.length > 0 ? accounts : buildDefaultPaymentAccounts(settings))
        .slice()
        .sort((a, b) => a.sortOrder - b.sortOrder),
    [accounts, settings]
  );

  // Group numbers by payment method so Admin can toggle any method ON/OFF and add separate numbers per method
  const methodGroups = useMemo(() => {
    const map = new Map<string, PaymentAccount[]>();
    for (const core of CORE_METHODS) {
      map.set(core, []);
    }
    for (const acc of effectiveAccounts) {
      const key = acc.method.trim() || 'Other';
      const existingList = map.get(key) || [];
      existingList.push(acc);
      map.set(key, existingList);
    }
    return Array.from(map.entries()).map(([methodName, items]) => {
      const activeCount = items.filter((i) => i.enabled).length;
      const sample = items[0];
      return {
        methodName,
        items,
        activeCount,
        isMethodEnabled: items.length > 0 && activeCount > 0,
        accentColor: sample?.accentColor || defaultColorForMethod(methodName),
        logoUrl: items.find((i) => i.logoUrl)?.logoUrl || '',
      };
    });
  }, [effectiveAccounts]);

  const applyMethodPreset = (preset: string, customLabel?: string) => {
    setMethod(preset);
    if (!editingId) {
      const existingCount = effectiveAccounts.filter(
        (a) => a.method.toLowerCase() === preset.toLowerCase()
      ).length;
      setLabel(customLabel || `${preset} #${existingCount + 1}`);
    }
    setAccentColor(defaultColorForMethod(preset));
    setInstruction(
      PAYMENT_METHOD_META[preset]?.instruction ||
        `${preset}-এ টাকা পাঠিয়ে সঠিক TrxID ও পরিমাণ জমা দিন।`
    );
  };

  const resetForm = () => {
    setEditingId(null);
    setFormError(null);
    setMethod('bKash');
    setLabel('');
    setNumber('');
    setAccountType(ACCOUNT_TYPES[0]);
    setInstruction(PAYMENT_METHOD_META.bKash.instruction);
    setAccentColor('#E2136E');
    setLogoUrl('');
    setEnabled(true);
    setSortOrder(String((effectiveAccounts.length + 1) * 10));
  };

  const handleQuickAddForMethod = (methodName: string) => {
    setEditingId(null);
    setFormError(null);
    applyMethodPreset(methodName);
    setNumber('');
    setAccountType(ACCOUNT_TYPES[0]);
    setLogoUrl('');
    setEnabled(true);
    setSortOrder(String((effectiveAccounts.length + 1) * 10));
    formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  const handleEdit = (acc: PaymentAccount) => {
    setEditingId(acc.id);
    setFormError(null);
    setMethod(acc.method);
    setLabel(acc.label);
    setNumber(acc.number);
    setAccountType(acc.accountType);
    setInstruction(acc.instruction);
    setAccentColor(acc.accentColor);
    setLogoUrl(acc.logoUrl || '');
    setEnabled(acc.enabled);
    setSortOrder(String(acc.sortOrder));
    formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  const handleUploadLogo = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setFormError(null);
    setUploadingLogo(true);
    try {
      const compressed = await compressGalleryImage(file);
      setLogoUrl(compressed);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'লোগো ছবি আপলোড করা যায়নি।');
    } finally {
      setUploadingLogo(false);
    }
  };

  const handleToggleMethodMaster = async (
    methodName: string,
    items: PaymentAccount[],
    targetEnabled: boolean
  ) => {
    if (items.length === 0) {
      handleQuickAddForMethod(methodName);
      return;
    }
    const updates = items.map((acc) => ({
      id: acc.id,
      method: acc.method,
      label: acc.label,
      number: acc.number,
      accountType: acc.accountType,
      instruction: acc.instruction,
      accentColor: acc.accentColor,
      ...(acc.logoUrl ? { logoUrl: acc.logoUrl } : {}),
      enabled: targetEnabled,
      sortOrder: acc.sortOrder,
    }));
    await onBatchSaveAccounts(updates);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const cleanMethod = method.trim().slice(0, 40);
    const cleanNum = number.trim().slice(0, 40);
    if (!cleanMethod || cleanNum.length < 4) {
      setFormError('মেথডের নাম এবং কমপক্ষে ৪ ডিজিটের সঠিক নম্বর লিখুন।');
      return;
    }

    const cleanLogo = logoUrl.trim();
    if (cleanLogo && !isValidImageSrc(cleanLogo)) {
      setFormError('সঠিক ছবির ফাইল বা HTTPS লিংক দিন।');
      return;
    }

    const id =
      editingId || `pay_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;

    await onSaveAccount({
      id,
      method: cleanMethod,
      label: label.trim().slice(0, 60) || cleanMethod,
      number: cleanNum,
      accountType: accountType.trim().slice(0, 40) || 'Send Money (Personal)',
      instruction: instruction.trim().slice(0, 200),
      accentColor: /^#[0-9A-Fa-f]{6}$/.test(accentColor) ? accentColor : '#1472D6',
      ...(cleanLogo ? { logoUrl: cleanLogo.slice(0, 85000) } : {}),
      enabled,
      sortOrder: Math.min(10000, Math.max(0, Math.round(Number(sortOrder) || 10))),
    });
    resetForm();
  };

  return (
    <div className="space-y-5">
      {accounts.length === 0 && (
        <div className="bg-[#EEF6FE] border border-[#CFE3F9] rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p className="text-sm font-bold text-[#0B2A4A]">
              পেমেন্ট মেথড ও নম্বর ম্যানেজার
            </p>
            <p className="text-xs text-[#526A84]">
              আপনি এখান থেকেই বিকাশ, নগদ, রকেট বা যেকোনো মেথড চালু/বন্ধ করতে পারবেন এবং প্রতিটি মেথডে আলাদা আলাদা একাধিক নম্বর যোগ করতে পারবেন।
            </p>
          </div>
          <button
            type="button"
            disabled={isProcessing}
            onClick={onSeedDefaultAccounts}
            className="min-h-[44px] px-4 rounded-xl bg-[#1472D6] hover:bg-[#0E5CB5] text-white text-xs font-bold shrink-0 cursor-pointer"
          >
            ডিফল্ট নম্বর ডাটাবেসে সেভ করুন
          </button>
        </div>
      )}

      {/* Method-Grouped Master Control Cards */}
      <div className="space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-extrabold text-[#0B2A4A]">
              সকল পেমেন্ট মেথড ও আলাদা আলাদা নম্বরসমূহ
            </h2>
            <p className="text-xs text-[#526A84]">
              যে মেথড ইচ্ছা ১ ক্লিকে চালু বা বন্ধ রাখুন—বন্ধ করলে কাস্টমার সাইটে ঐ মেথড দেখাবে না।
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {methodGroups.map((group) => (
            <div
              key={group.methodName}
              className="bg-white border border-[#D9E8F7] rounded-2xl shadow-xs overflow-hidden flex flex-col"
            >
              {/* Method Header with Master ON/OFF Toggle */}
              <div className="p-4 border-b border-[#EEF6FE] flex items-center justify-between gap-3 bg-[#F8FBFF]">
                <div className="flex items-center gap-3 min-w-0">
                  <PaymentMethodMark
                    method={group.methodName}
                    accentColor={group.accentColor}
                    logoUrl={group.logoUrl}
                    size="md"
                  />
                  <div className="min-w-0">
                    <h3 className="text-sm sm:text-base font-extrabold text-[#0B2A4A] truncate">
                      {group.methodName}
                    </h3>
                    <p className="text-xs text-[#526A84] font-mono-num">
                      {group.items.length === 0
                        ? 'কোনো নম্বর যোগ করা নেই'
                        : `${group.activeCount}/${group.items.length} টি নম্বর চালু`}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {group.items.length > 0 && (
                    <button
                      type="button"
                      disabled={isProcessing}
                      onClick={() =>
                        handleToggleMethodMaster(
                          group.methodName,
                          group.items,
                          !group.isMethodEnabled
                        )
                      }
                      className={`min-h-[40px] px-3 rounded-xl text-xs font-extrabold inline-flex items-center gap-1.5 border cursor-pointer transition-colors ${
                        group.isMethodEnabled
                          ? 'bg-[#0F8A4D] text-white border-[#0F8A4D]'
                          : 'bg-red-50 text-red-700 border-red-200 hover:bg-red-100'
                      }`}
                    >
                      <Power className="w-3.5 h-3.5" />
                      <span>{group.isMethodEnabled ? 'চালু আছে' : 'বন্ধ আছে'}</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => handleQuickAddForMethod(group.methodName)}
                    className="min-h-[40px] px-3 rounded-xl bg-[#EEF6FE] border border-[#CFE3F9] text-[#1472D6] hover:bg-[#E1EFFD] text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">নতুন নম্বর</span>
                  </button>
                </div>
              </div>

              {/* Individual Numbers Under This Method */}
              <div className="divide-y divide-[#EEF6FE] flex-1">
                {group.items.length === 0 ? (
                  <div className="p-5 text-center space-y-2.5">
                    <p className="text-xs text-[#526A84]">
                      {group.methodName} মেথডের জন্য এখনো কোনো নম্বর নেই।
                    </p>
                    <button
                      type="button"
                      onClick={() => handleQuickAddForMethod(group.methodName)}
                      className="min-h-[40px] px-4 rounded-xl bg-[#1472D6] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                      {group.methodName} নম্বর যোগ করুন
                    </button>
                  </div>
                ) : (
                  group.items.map((acc) => (
                    <div
                      key={acc.id}
                      className="p-3.5 flex items-center justify-between gap-2.5"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <PaymentMethodMark
                          method={acc.method}
                          accentColor={acc.accentColor}
                          logoUrl={acc.logoUrl}
                          size="sm"
                        />
                        <div className="min-w-0">
                          <p className="text-xs sm:text-sm font-bold text-[#0B2A4A] truncate">
                            {acc.label}
                          </p>
                          <p className="text-xs font-mono-num font-extrabold text-[#1472D6] truncate">
                            {acc.number} ·{' '}
                            <span className="font-sans font-semibold text-[#526A84]">
                              {acc.accountType}
                            </span>
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          disabled={isProcessing}
                          onClick={() =>
                            onSaveAccount({
                              id: acc.id,
                              method: acc.method,
                              label: acc.label,
                              number: acc.number,
                              accountType: acc.accountType,
                              instruction: acc.instruction,
                              accentColor: acc.accentColor,
                              ...(acc.logoUrl ? { logoUrl: acc.logoUrl } : {}),
                              enabled: !acc.enabled,
                              sortOrder: acc.sortOrder,
                            })
                          }
                          className={`min-h-[38px] px-2.5 rounded-lg text-[11px] font-bold border cursor-pointer ${
                            acc.enabled
                              ? 'bg-emerald-50 text-[#0F8A4D] border-emerald-200'
                              : 'bg-red-50 text-red-700 border-red-200'
                          }`}
                        >
                          {acc.enabled ? 'চালু' : 'বন্ধ'}
                        </button>

                        <button
                          type="button"
                          onClick={() => handleEdit(acc)}
                          aria-label={`Edit ${acc.label}`}
                          className="min-w-[38px] min-h-[38px] rounded-lg border border-[#D9E8F7] text-[#1472D6] hover:bg-[#EEF6FE] flex items-center justify-center cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>

                        {accounts.length > 0 && (
                          <button
                            type="button"
                            disabled={isProcessing}
                            onClick={() => onDeleteAccount(acc.id)}
                            aria-label={`Delete ${acc.label}`}
                            className="min-w-[38px] min-h-[38px] rounded-lg border border-red-200 text-red-600 hover:bg-red-50 flex items-center justify-center cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Add / Edit Payment Method & Number Form */}
      <form
        ref={formRef}
        onSubmit={handleSubmit}
        className="bg-white border border-[#D9E8F7] rounded-2xl p-5 shadow-xs space-y-4"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <PaymentMethodMark
              method={method}
              accentColor={accentColor}
              logoUrl={logoUrl}
              size="sm"
            />
            <div>
              <h2 className="text-sm font-extrabold text-[#0B2A4A] flex items-center gap-1.5">
                <Smartphone className="w-4 h-4 text-[#1472D6]" />
                {editingId
                  ? 'পেমেন্ট মেথড / নম্বর এডিট করুন'
                  : 'নতুন পেমেন্ট নম্বর বা নতুন মেথড যোগ করুন'}
              </h2>
              <p className="text-[11px] text-[#526A84]">
                একই মেথডে একাধিক আলাদা নম্বর অথবা Upay / Cellfin / Bank-এর মত নতুন মেথড যোগ করতে পারেন
              </p>
            </div>
          </div>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="min-h-[36px] px-3 rounded-lg bg-[#F5FAFF] border border-[#D9E8F7] text-xs font-bold text-[#526A84] hover:text-[#0B2A4A] cursor-pointer"
            >
              বাতিল করুন
            </button>
          )}
        </div>

        <div className="flex flex-wrap gap-1.5">
          {METHOD_PRESETS.map((preset) => (
            <button
              key={preset}
              type="button"
              onClick={() => applyMethodPreset(preset)}
              className={`min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-bold border inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                method.toLowerCase() === preset.toLowerCase()
                  ? 'bg-[#EEF6FE] border-[#1472D6] text-[#1472D6]'
                  : 'bg-[#F5FAFF] border-[#D9E8F7] text-[#526A84]'
              }`}
            >
              {preset}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <label className="block text-xs font-bold text-[#0B2A4A] mb-1">
              পেমেন্ট মেথড *
            </label>
            <input
              type="text"
              required
              maxLength={40}
              value={method}
              onChange={(e) => setMethod(e.target.value)}
              placeholder="bKash / Nagad / Rocket / Upay"
              className="w-full min-h-[44px] px-3 rounded-xl bg-[#F5FAFF] border border-[#D9E8F7] text-xs font-bold text-[#0B2A4A]"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-[#0B2A4A] mb-1">
              নম্বরের নাম (Label) *
            </label>
            <input
              type="text"
              required
              maxLength={60}
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="যেমন: bKash Personal #2"
              className="w-full min-h-[44px] px-3 rounded-xl bg-[#F5FAFF] border border-[#D9E8F7] text-xs font-bold text-[#0B2A4A]"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-[#0B2A4A] mb-1">
              অ্যাকাউন্ট / মোবাইল নম্বর *
            </label>
            <input
              type="text"
              required
              minLength={4}
              maxLength={40}
              value={number}
              onChange={(e) => setNumber(e.target.value)}
              placeholder="017XXXXXXXX"
              className="w-full min-h-[44px] px-3 rounded-xl bg-[#F5FAFF] border border-[#D9E8F7] font-mono-num text-xs font-bold text-[#0B2A4A]"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-[#0B2A4A] mb-1">
              নম্বরের ধরন (Account Type)
            </label>
            <input
              type="text"
              required
              maxLength={40}
              list="btu-acct-types"
              value={accountType}
              onChange={(e) => setAccountType(e.target.value)}
              className="w-full min-h-[44px] px-3 rounded-xl bg-[#F5FAFF] border border-[#D9E8F7] text-xs font-bold text-[#0B2A4A]"
            />
            <datalist id="btu-acct-types">
              {ACCOUNT_TYPES.map((t) => (
                <option key={t} value={t} />
              ))}
            </datalist>
          </div>
        </div>

        {/* Optional Custom Method Logo Upload (bKash/Nagad/Rocket use real default logos automatically) */}
        <div className="p-3.5 rounded-xl bg-[#F5FAFF] border border-[#D9E8F7] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <PaymentMethodMark
              method={method}
              accentColor={accentColor}
              logoUrl={logoUrl}
              size="md"
            />
            <div className="min-w-0">
              <p className="text-xs font-bold text-[#0B2A4A] flex items-center gap-1.5">
                <ImageIcon className="w-3.5 h-3.5 text-[#1472D6]" />
                পেমেন্ট মেথডের লোগো / ছবি
              </p>
              <p className="text-[11px] text-[#526A84]">
                bKash, Nagad ও Rocket-এর আসল লোগো অটোমেটিক সেট আছে; চাইলে নিজস্ব ছবিও আপলোড করতে পারেন।
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <label className="min-h-[40px] px-3.5 rounded-xl bg-white border border-[#CFE3F9] text-[#1472D6] hover:bg-[#EEF6FE] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer">
              {uploadingLogo ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Upload className="w-3.5 h-3.5" />
              )}
              ছবি দিন
              <input
                type="file"
                accept="image/*"
                onChange={handleUploadLogo}
                className="sr-only"
              />
            </label>
            {logoUrl && (
              <button
                type="button"
                onClick={() => setLogoUrl('')}
                className="min-h-[40px] px-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
                ডিফল্ট
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
          <div className="sm:col-span-6">
            <label className="block text-xs font-bold text-[#0B2A4A] mb-1">
              কাস্টমারের জন্য নির্দেশনা (Instruction)
            </label>
            <input
              type="text"
              maxLength={200}
              value={instruction}
              onChange={(e) => setInstruction(e.target.value)}
              className="w-full min-h-[44px] px-3 rounded-xl bg-[#F5FAFF] border border-[#D9E8F7] text-xs font-semibold text-[#0B2A4A]"
            />
          </div>

          <div className="sm:col-span-3">
            <label className="block text-xs font-bold text-[#0B2A4A] mb-1">
              কালার ও ক্রম
            </label>
            <div className="flex items-center gap-2">
              <div className="flex items-center gap-1">
                {ACCENT_SWATCHES.map((s) => (
                  <button
                    key={s.hex}
                    type="button"
                    title={s.name}
                    onClick={() => setAccentColor(s.hex)}
                    className={`w-6 h-6 rounded-full cursor-pointer border-2 ${
                      accentColor === s.hex ? 'border-[#0B2A4A] scale-110' : 'border-white'
                    }`}
                    style={{ backgroundColor: s.hex }}
                  />
                ))}
              </div>
              <input
                type="number"
                min={0}
                max={10000}
                value={sortOrder}
                onChange={(e) => setSortOrder(e.target.value)}
                className="w-16 min-h-[40px] px-2 rounded-lg bg-[#F5FAFF] border border-[#D9E8F7] font-mono-num text-xs font-bold text-[#0B2A4A]"
              />
            </div>
          </div>

          <div className="sm:col-span-3 flex items-center gap-2">
            <button
              type="button"
              onClick={() => setEnabled((v) => !v)}
              className={`min-h-[44px] px-3.5 rounded-xl text-xs font-bold border cursor-pointer ${
                enabled
                  ? 'bg-emerald-50 border-emerald-200 text-[#0F8A4D]'
                  : 'bg-red-50 border-red-200 text-red-700'
              }`}
            >
              {enabled ? 'চালু' : 'বন্ধ'}
            </button>
            <button
              type="submit"
              disabled={isProcessing || uploadingLogo}
              className="flex-1 min-h-[44px] px-3 rounded-xl bg-[#1472D6] hover:bg-[#0E5CB5] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              {editingId ? <Save className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
              {editingId ? 'আপডেট সেভ' : 'যোগ করুন'}
            </button>
          </div>
        </div>

        {formError && (
          <p className="text-xs font-bold text-red-600">{formError}</p>
        )}
      </form>
    </div>
  );
};
