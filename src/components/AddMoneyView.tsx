import React, { useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpFromLine,
  ArrowUpRight,
  Ban,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  Copy,
  Gift,
  Hourglass,
  Loader2,
  Lock,
  MessageCircle,
  ReceiptText,
  Share2,
  Store,
  Wallet,
  X,
  XCircle,
} from 'lucide-react';
import {
  formatWhatsAppUrl,
  getEffectivePaymentAccounts,
  PAYMENT_METHOD_META,
} from '../data/catalog';
import type {
  PaymentAccount,
  PaymentMethodName,
  StoreSettings,
  TransactionType,
  WalletDeposit,
  WalletTransaction,
  WalletWithdrawal,
} from '../types';
import { PaymentMethodMark } from './GameArtwork';
import {
  buildPhoneLast3Code,
  formatDepositRefLabel,
  getEffectivePhoneLast3Fee,
  parsePhoneLast3Code,
} from '../utils/depositVerification';

interface AddMoneyViewProps {
  isSignedIn: boolean;
  isBlocked?: boolean;
  blockReason?: string;
  balance: number;
  heldBalance: number;
  storeSettings: StoreSettings;
  paymentAccounts: PaymentAccount[];
  deposits: WalletDeposit[];
  withdrawals: WalletWithdrawal[];
  transactions: WalletTransaction[];
  isSubmitting: boolean;
  onRequireSignIn: (mode?: 'login' | 'register') => void;
  onSubmitDeposit: (payload: {
    method: PaymentMethodName;
    receiverNumber?: string;
    amount: number;
    trxId: string;
  }) => Promise<{ ok: boolean; error?: string }>;
  onSubmitWithdrawal: (payload: {
    method: PaymentMethodName;
    accountNumber: string;
    amount: number;
  }) => Promise<boolean>;
  onCancelWithdrawal: (withdrawal: WalletWithdrawal) => Promise<void>;
  customerName?: string;
  onOpenAdminChat?: () => void;
  onOpenSpin?: () => void;
}

const PRESET_AMOUNTS = [100, 200, 500, 1000];

function getTxLabel(type: TransactionType): { label: string; isCredit: boolean } {
  switch (type) {
    case 'deposit_approved':
      return { label: 'Deposit Approved', isCredit: true };
    case 'order_hold':
      return { label: 'Order Escrow Hold', isCredit: false };
    case 'order_completed':
      return { label: 'Order Delivered & Charged', isCredit: false };
    case 'order_refund':
      return { label: 'Order Refunded', isCredit: true };
    case 'withdraw_hold':
      return { label: 'Withdraw Requested', isCredit: false };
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

export const AddMoneyView: React.FC<AddMoneyViewProps> = ({
  isSignedIn,
  isBlocked = false,
  blockReason,
  balance,
  heldBalance,
  storeSettings,
  paymentAccounts,
  deposits,
  withdrawals,
  transactions,
  isSubmitting,
  onRequireSignIn,
  onSubmitDeposit,
  onSubmitWithdrawal,
  onCancelWithdrawal,
  customerName,
  onOpenAdminChat,
  onOpenSpin,
}) => {
  const [mode, setMode] = useState<'deposit' | 'withdraw' | 'ledger'>('deposit');
  const [selectedAccountId, setSelectedAccountId] = useState<string | null>(null);
  const [amount, setAmount] = useState<string>('200');
  const [verifyMode, setVerifyMode] = useState<'trxId' | 'phoneLast3'>('trxId');
  const [trxId, setTrxId] = useState<string>('');
  const [phoneLast3, setPhoneLast3] = useState<string>('');
  const [copied, setCopied] = useState(false);
  const [copiedSlip, setCopiedSlip] = useState(false);
  const [noAccountOpen, setNoAccountOpen] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [lastSubmittedDeposit, setLastSubmittedDeposit] = useState<{
    method: PaymentMethodName;
    receiverNumber?: string;
    amount: number;
    trxId: string;
  } | null>(null);

  const effectiveAccounts = useMemo(
    () => getEffectivePaymentAccounts(paymentAccounts, storeSettings),
    [paymentAccounts, storeSettings]
  );

  // Strictly respect admin ON/OFF toggles: disabled payment methods/numbers are hidden from users
  const displayAccounts = useMemo(
    () => effectiveAccounts.filter((a) => a.enabled),
    [effectiveAccounts]
  );

  // Group active numbers by payment method (bKash, Nagad, Rocket, custom...)
  const methodGroups = useMemo(() => {
    const map = new Map<
      string,
      {
        method: string;
        accentColor: string;
        logoUrl?: string;
        accounts: PaymentAccount[];
      }
    >();
    for (const acc of displayAccounts) {
      const key = acc.method;
      const existing = map.get(key);
      if (existing) {
        existing.accounts.push(acc);
        if (!existing.logoUrl && acc.logoUrl) existing.logoUrl = acc.logoUrl;
      } else {
        map.set(key, {
          method: acc.method,
          accentColor: acc.accentColor,
          logoUrl: acc.logoUrl,
          accounts: [acc],
        });
      }
    }
    return Array.from(map.values());
  }, [displayAccounts]);

  const activeAccount = useMemo(() => {
    if (selectedAccountId === '__none__') return null;
    if (selectedAccountId) {
      const match = displayAccounts.find((a) => a.id === selectedAccountId);
      if (match) return match;
    }
    return displayAccounts[0] ?? null;
  }, [displayAccounts, selectedAccountId]);

  const activeMethodAccounts = useMemo(() => {
    if (!activeAccount) return [];
    return displayAccounts.filter((a) => a.method === activeAccount.method);
  }, [displayAccounts, activeAccount]);

  const logoByMethod = useMemo(() => {
    const map = new Map<string, { accentColor?: string; logoUrl?: string }>();
    for (const acc of effectiveAccounts) {
      if (!map.has(acc.method)) {
        map.set(acc.method, { accentColor: acc.accentColor, logoUrl: acc.logoUrl });
      }
    }
    return map;
  }, [effectiveAccounts]);

  const withdrawMethods = useMemo(() => {
    const list =
      displayAccounts.length > 0
        ? displayAccounts.map((a) => a.method)
        : ['bKash', 'Nagad', 'Rocket'];
    return Array.from(new Set(list.filter(Boolean)));
  }, [displayAccounts]);

  const [withdrawMethod, setWithdrawMethod] = useState<PaymentMethodName>('bKash');
  const [customWithdrawMethod, setCustomWithdrawMethod] = useState<string>('');
  const [useCustomWithdrawMethod, setUseCustomWithdrawMethod] = useState(false);
  const [withdrawAccount, setWithdrawAccount] = useState('');
  const [withdrawAmount, setWithdrawAmount] = useState('');
  const [withdrawError, setWithdrawError] = useState<string | null>(null);

  const pendingDepositTotal = deposits
    .filter((d) => d.status === 'pending')
    .reduce((sum, d) => sum + d.amount, 0);

  const minWithdraw = Math.max(10, storeSettings.minWithdrawAmount || 100);
  const withdrawFee = Math.max(0, storeSettings.withdrawFee ?? 0);
  const phoneLast3Fee = getEffectivePhoneLast3Fee(storeSettings);
  const parsedDepositAmount = Math.round(Number(amount) || 0);
  const depositFeeApplied = verifyMode === 'phoneLast3' ? phoneLast3Fee : 0;
  const depositNetCredit = Math.max(0, parsedDepositAmount - depositFeeApplied);
  const parsedWithdrawAmt = Math.round(Number(withdrawAmount) || 0);
  const previewNet = Math.max(0, parsedWithdrawAmt - withdrawFee);

  const activeInstruction = activeAccount
    ? activeAccount.instruction ||
      PAYMENT_METHOD_META[activeAccount.method]?.instruction ||
      'উপরের নম্বরে টাকা পাঠিয়ে সঠিক Transaction ID (TrxID) ও পরিমাণ জমা দিন।'
    : '';

  const handleCopyNumber = async () => {
    if (!activeAccount?.number) return;
    try {
      await navigator.clipboard.writeText(activeAccount.number.replace(/-/g, ''));
    } catch {
      // Fallback
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  const slipAmount = Math.max(0, Math.round(Number(amount) || 0));
  const cleanCustomerName = (customerName || '').trim();
  const paymentSlipText = useMemo(() => {
    if (!activeAccount) return '';
    const lines = [
      'BlueTopUp পেমেন্ট রিকোয়েস্ট',
      `মাধ্যম: ${activeAccount.method} (${activeAccount.accountType})`,
      `প্রাপক নম্বর: ${activeAccount.number}`,
      slipAmount > 0 ? `টাকার পরিমাণ: ৳${slipAmount}` : 'টাকার পরিমাণ: (পরিমাণ লিখুন)',
      cleanCustomerName ? `নাম: ${cleanCustomerName}` : '',
      '',
      'অনুগ্রহ করে এই নম্বরে টাকা পাঠিয়ে SMS-এর TrxID আমাকে পাঠিয়ে দিন।',
    ].filter((line, idx, arr) => line !== '' || (idx > 0 && arr[idx - 1] !== ''));
    return lines.join('\n');
  }, [activeAccount, slipAmount, cleanCustomerName]);

  const handleCopyPaymentSlip = async () => {
    if (!paymentSlipText) return;
    try {
      await navigator.clipboard.writeText(paymentSlipText);
    } catch {
      // Fallback for older browsers
      const el = document.createElement('textarea');
      el.value = paymentSlipText;
      el.style.position = 'fixed';
      el.style.opacity = '0';
      document.body.appendChild(el);
      el.select();
      try {
        document.execCommand('copy');
      } catch {
        // ignore
      }
      document.body.removeChild(el);
    }
    setCopiedSlip(true);
    window.setTimeout(() => setCopiedSlip(false), 2000);
  };

  const handleSharePaymentSlip = async () => {
    if (!paymentSlipText) return;
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: 'BlueTopUp পেমেন্ট স্লিপ',
          text: paymentSlipText,
        });
        return;
      } catch {
        // User cancelled or share unavailable — fall through to copy
      }
    }
    await handleCopyPaymentSlip();
  };

  const handleOpenNoAccountHelper = () => {
    setNoAccountOpen(true);
    window.setTimeout(() => {
      document
        .getElementById('no-mfs-helper-card')
        ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 60);
  };

  const adminWaUrl = formatWhatsAppUrl(storeSettings.whatsappNumber);

  const handleDepositSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!isSignedIn) {
      onRequireSignIn();
      return;
    }

    if (isBlocked) {
      setFormError(
        blockReason
          ? `আপনার অ্যাকাউন্ট ব্লক করা হয়েছে: ${blockReason}`
          : 'আপনার অ্যাকাউন্ট সাময়িকভাবে ব্লক করা হয়েছে। সাপোর্টে যোগাযোগ করুন।'
      );
      return;
    }

    if (!activeAccount) {
      setFormError('একটি পেমেন্ট মাধ্যম ও নম্বর নির্বাচন করুন।');
      return;
    }

    const numericAmount = Math.round(Number(amount));
    if (!Number.isFinite(numericAmount) || numericAmount < 10 || numericAmount > 100000) {
      setFormError('টাকার পরিমাণ ৳10 থেকে ৳100,000 এর মধ্যে হতে হবে।');
      return;
    }

    let finalTrxCode = '';
    let creditAmount = numericAmount;

    if (verifyMode === 'phoneLast3') {
      const cleanLast3 = phoneLast3.replace(/\D/g, '');
      if (!/^\d{3}$/.test(cleanLast3)) {
        setFormError('যে নম্বর থেকে টাকা পাঠিয়েছেন তার ঠিক শেষ ৩টি সংখ্যা লিখুন (যেমন: 482)।');
        return;
      }
      creditAmount = numericAmount - phoneLast3Fee;
      if (creditAmount < 10) {
        setFormError(
          `ফোনের শেষ ৩ ডিজিট দিয়ে জমা দিলে চার্জ ৳${phoneLast3Fee} কাটা হয়। অনুগ্রহ করে কমপক্ষে ৳${10 + phoneLast3Fee} পাঠান।`
        );
        return;
      }
      finalTrxCode = buildPhoneLast3Code(cleanLast3, phoneLast3Fee);
    } else {
      finalTrxCode = trxId.trim().toUpperCase();
      if (!/^[A-Za-z0-9_-]{4,40}$/.test(finalTrxCode)) {
        setFormError('সঠিক Transaction ID দিন (৪–৪০ অক্ষর বা সংখ্যা, কোনো স্পেস ছাড়া)।');
        return;
      }
    }

    const res = await onSubmitDeposit({
      method: activeAccount.method,
      receiverNumber: activeAccount.number,
      amount: creditAmount,
      trxId: finalTrxCode,
    });

    if (res.ok) {
      setLastSubmittedDeposit({
        method: activeAccount.label || activeAccount.method,
        receiverNumber: activeAccount.number,
        amount: creditAmount,
        trxId: finalTrxCode,
      });
      setTrxId('');
      setPhoneLast3('');
    } else if (res.error) {
      setFormError(res.error);
    }
  };

  const handleWithdrawSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setWithdrawError(null);

    if (!isSignedIn) {
      onRequireSignIn();
      return;
    }

    if (isBlocked) {
      setWithdrawError(
        blockReason
          ? `আপনার অ্যাকাউন্ট ব্লক করা হয়েছে: ${blockReason}`
          : 'আপনার অ্যাকাউন্ট সাময়িকভাবে ব্লক করা হয়েছে।'
      );
      return;
    }

    const chosenMethod = (
      useCustomWithdrawMethod ? customWithdrawMethod : withdrawMethod
    ).trim();
    if (!chosenMethod || chosenMethod.length > 40) {
      setWithdrawError('সঠিক পেমেন্ট মাধ্যমের নাম লিখুন (সর্বোচ্চ ৪০ অক্ষর)।');
      return;
    }

    const numericAmount = Math.round(Number(withdrawAmount));
    if (!Number.isFinite(numericAmount) || numericAmount < minWithdraw) {
      setWithdrawError(`সর্বনিম্ন উইথড্র পরিমাণ ৳${minWithdraw}।`);
      return;
    }
    if (numericAmount <= withdrawFee) {
      setWithdrawError(`উইথড্র পরিমাণ চার্জ (৳${withdrawFee}) এর চেয়ে বেশি হতে হবে।`);
      return;
    }
    if (numericAmount > balance) {
      setWithdrawError(`আপনার Available ব্যালেন্স ৳${balance}। এর বেশি উইথড্র করা যাবে না।`);
      return;
    }

    const cleanNum = withdrawAccount.trim();
    if (!/^[0-9A-Za-z+\-\s]{4,32}$/.test(cleanNum)) {
      setWithdrawError('সঠিক Personal মোবাইল / অ্যাকাউন্ট নম্বর লিখুন।');
      return;
    }

    const ok = await onSubmitWithdrawal({
      method: chosenMethod,
      accountNumber: cleanNum,
      amount: numericAmount,
    });

    if (ok) {
      setWithdrawAmount('');
      setWithdrawAccount('');
    }
  };

  return (
    <div className="space-y-5 pb-8">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[#0B2A4A]">Wallet &amp; Add Money</h1>
          <p className="text-xs text-[#526A84]">
            পছন্দের পেমেন্ট নম্বরে টাকা পাঠিয়ে TrxID দিন—অ্যাডমিন অনুমোদন করলে সাথে সাথে Available ব্যালেন্সে যোগ হবে
          </p>
        </div>

        {/* Mode Segmented Control */}
        <div className="inline-flex flex-wrap bg-[#E6F0FB] p-1 rounded-xl self-start sm:self-auto gap-0.5">
          <button
            type="button"
            onClick={() => setMode('deposit')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap min-h-[38px] ${
              mode === 'deposit'
                ? 'bg-white text-[#1472D6] shadow-xs'
                : 'text-[#526A84] hover:text-[#0B2A4A]'
            }`}
          >
            Add Money
          </button>
          <button
            type="button"
            onClick={() => setMode('withdraw')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap min-h-[38px] ${
              mode === 'withdraw'
                ? 'bg-white text-[#1472D6] shadow-xs'
                : 'text-[#526A84] hover:text-[#0B2A4A]'
            }`}
          >
            Withdraw
          </button>
          <button
            type="button"
            onClick={() => setMode('ledger')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap min-h-[38px] ${
              mode === 'ledger'
                ? 'bg-white text-[#1472D6] shadow-xs'
                : 'text-[#526A84] hover:text-[#0B2A4A]'
            }`}
          >
            Deposits &amp; Log
          </button>
        </div>
      </div>

      {isBlocked && (
        <div className="bg-red-50 border border-red-200 rounded-2xl p-4 flex items-start gap-3">
          <Ban className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
          <div className="text-xs text-red-800 space-y-0.5">
            <p className="font-bold">আপনার অ্যাকাউন্টটি অ্যাডমিন কর্তৃক ব্লক করা হয়েছে</p>
            <p>
              {blockReason
                ? `কারণ: ${blockReason}`
                : 'বিস্তারিত জানতে সাপোর্ট হেল্পলাইনে যোগাযোগ করুন।'}
            </p>
          </div>
        </div>
      )}

      {/* 3-Card Live Wallet Balance Split Banner */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="bg-white border border-[#D9E8F7] rounded-2xl p-4 shadow-xs flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#EEF6FE] text-[#1472D6] flex items-center justify-center shrink-0">
            <Wallet className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <span className="block text-[11px] font-semibold text-[#526A84]">
              Available Balance
            </span>
            <span className="font-mono-num text-lg font-extrabold text-[#1472D6]">
              ৳{balance.toLocaleString()}
            </span>
          </div>
        </div>

        <div className="bg-white border border-[#D9E8F7] rounded-2xl p-4 shadow-xs flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-50 text-[#0F8A4D] flex items-center justify-center shrink-0">
            <Hourglass className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <span className="block text-[11px] font-semibold text-[#526A84]">
              Pending Add Money
            </span>
            <span className="font-mono-num text-lg font-extrabold text-[#0F8A4D]">
              ৳{pendingDepositTotal.toLocaleString()}
            </span>
          </div>
        </div>

        <div className="bg-white border border-[#D9E8F7] rounded-2xl p-4 shadow-xs flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-amber-50 text-[#B45309] flex items-center justify-center shrink-0">
            <Lock className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <span className="block text-[11px] font-semibold text-[#526A84]">
              Held (Orders / Withdraw)
            </span>
            <span className="font-mono-num text-lg font-extrabold text-[#0B2A4A]">
              ৳{heldBalance.toLocaleString()}
            </span>
          </div>
        </div>
      </div>

      {mode === 'withdraw' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <form
            onSubmit={handleWithdrawSubmit}
            className="lg:col-span-6 min-w-0 bg-white border border-[#D9E8F7] rounded-2xl p-4 sm:p-5 shadow-xs space-y-4"
          >
            <div className="flex items-center gap-2.5">
              <ArrowUpFromLine className="w-5 h-5 text-[#1472D6]" />
              <div>
                <h2 className="font-bold text-base text-[#0B2A4A]">
                  Withdraw to Mobile Banking
                </h2>
                <p className="text-xs text-[#526A84]">
                  সর্বনিম্ন ৳{minWithdraw} · উইথড্র চার্জ ৳{withdrawFee}
                </p>
              </div>
            </div>

            <div>
              <span className="block text-xs font-bold text-[#0B2A4A] mb-2">
                Select Method
              </span>
              <div className="grid grid-cols-3 gap-2 sm:gap-2.5">
                {withdrawMethods.map((mName) => {
                  const active = !useCustomWithdrawMethod && withdrawMethod === mName;
                  const meta = logoByMethod.get(mName);
                  return (
                    <button
                      key={mName}
                      type="button"
                      onClick={() => {
                        setUseCustomWithdrawMethod(false);
                        setWithdrawMethod(mName);
                      }}
                      className={`border rounded-xl p-2.5 flex flex-col items-center gap-1.5 cursor-pointer transition-all min-h-[82px] ${
                        active
                          ? 'border-[#1472D6] bg-[#EEF6FE] ring-2 ring-[#1E88E5]/20'
                          : 'border-[#D9E8F7] bg-white hover:border-[#8CC0F2]'
                      }`}
                    >
                      <PaymentMethodMark
                        method={mName}
                        accentColor={meta?.accentColor}
                        logoUrl={meta?.logoUrl}
                        size="md"
                      />
                      <span className="text-xs font-bold text-[#0B2A4A] truncate max-w-full">
                        {mName}
                      </span>
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() => setUseCustomWithdrawMethod(true)}
                  className={`border rounded-xl p-2.5 flex flex-col items-center justify-center gap-1.5 cursor-pointer transition-all min-h-[78px] ${
                    useCustomWithdrawMethod
                      ? 'border-[#1472D6] bg-[#EEF6FE] ring-2 ring-[#1E88E5]/20'
                      : 'border-dashed border-[#8CC0F2] bg-[#F5FAFF] hover:border-[#1472D6]'
                  }`}
                >
                  <PaymentMethodMark
                    method={customWithdrawMethod || 'Custom'}
                    accentColor="#1472D6"
                  />
                  <span className="text-xs font-bold text-[#1472D6]">অন্যান্য</span>
                </button>
              </div>
            </div>

            {useCustomWithdrawMethod && (
              <div>
                <label
                  htmlFor="withdraw-custom-method"
                  className="block text-xs font-bold text-[#0B2A4A] mb-1.5"
                >
                  Custom Method Name
                </label>
                <input
                  id="withdraw-custom-method"
                  type="text"
                  maxLength={40}
                  value={customWithdrawMethod}
                  onChange={(e) => setCustomWithdrawMethod(e.target.value)}
                  placeholder="যেমন: Upay / Cellfin / Bank"
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-[#F5FAFF] border border-[#D9E8F7] font-semibold text-sm text-[#0B2A4A] focus:outline-none focus:border-[#1E88E5] focus:bg-white"
                />
              </div>
            )}

            <div>
              <label
                htmlFor="withdraw-number"
                className="block text-xs font-bold text-[#0B2A4A] mb-1.5"
              >
                {useCustomWithdrawMethod
                  ? `${customWithdrawMethod || 'Account'} Number`
                  : `${withdrawMethod} Personal Number`}
              </label>
              <input
                id="withdraw-number"
                type="text"
                value={withdrawAccount}
                onChange={(e) => setWithdrawAccount(e.target.value)}
                placeholder="017XXXXXXXX"
                className="w-full min-h-[46px] px-3.5 py-2.5 rounded-xl bg-[#F5FAFF] border border-[#D9E8F7] font-mono-num font-bold text-sm text-[#0B2A4A] focus:outline-none focus:border-[#1E88E5] focus:bg-white"
              />
            </div>

            <div>
              <div className="flex justify-between items-center mb-1.5">
                <label
                  htmlFor="withdraw-amount"
                  className="text-xs font-bold text-[#0B2A4A]"
                >
                  Amount (Min ৳{minWithdraw})
                </label>
                {balance >= minWithdraw && (
                  <button
                    type="button"
                    onClick={() => setWithdrawAmount(String(balance))}
                    className="text-xs font-bold text-[#1472D6] hover:underline cursor-pointer"
                  >
                    Use Max (৳{balance})
                  </button>
                )}
              </div>
              <input
                id="withdraw-amount"
                type="number"
                min={minWithdraw}
                max={Math.max(minWithdraw, balance)}
                value={withdrawAmount}
                onChange={(e) => setWithdrawAmount(e.target.value)}
                placeholder={`Enter amount (min ৳${minWithdraw})`}
                className="w-full min-h-[46px] px-3.5 py-2.5 rounded-xl bg-[#F5FAFF] border border-[#D9E8F7] font-mono-num font-bold text-sm text-[#0B2A4A] focus:outline-none focus:border-[#1E88E5] focus:bg-white"
              />
            </div>

            {parsedWithdrawAmt > 0 && (
              <div className="bg-[#F5FAFF] border border-[#D9E8F7] rounded-xl p-3 text-xs space-y-1">
                <div className="flex justify-between">
                  <span className="text-[#526A84]">Withdraw Amount</span>
                  <span className="font-mono-num font-bold text-[#0B2A4A]">
                    ৳{parsedWithdrawAmt}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#526A84]">Service Fee</span>
                  <span className="font-mono-num font-semibold text-red-600">
                    - ৳{withdrawFee}
                  </span>
                </div>
                <div className="flex justify-between pt-1 border-t border-[#D9E8F7]">
                  <span className="font-bold text-[#0B2A4A]">আপনি পাবেন (Net)</span>
                  <span className="font-mono-num font-extrabold text-[#0F8A4D]">
                    ৳{previewNet}
                  </span>
                </div>
              </div>
            )}

            {withdrawError && (
              <p className="text-xs font-medium text-red-600">{withdrawError}</p>
            )}

            <button
              type="submit"
              disabled={isSubmitting || isBlocked}
              className="w-full min-h-[48px] rounded-xl bg-[#1472D6] hover:bg-[#0E5CB5] disabled:opacity-60 text-white font-bold text-sm flex items-center justify-center gap-2 shadow-sm cursor-pointer"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Submitting...
                </>
              ) : isSignedIn ? (
                'Request Withdrawal'
              ) : (
                'Sign In to Withdraw'
              )}
            </button>
          </form>

          {/* User's Withdrawal Requests */}
          <div className="lg:col-span-6 min-w-0 bg-white border border-[#D9E8F7] rounded-2xl shadow-xs overflow-hidden">
            <div className="px-4 py-3.5 border-b border-[#EEF6FE]">
              <h3 className="text-sm font-bold text-[#0B2A4A]">Withdrawal Requests</h3>
            </div>
            {withdrawals.length === 0 ? (
              <div className="p-6 text-center text-xs text-[#526A84]">
                এখনো কোনো উইথড্র রিকোয়েস্ট নেই।
              </div>
            ) : (
              <div className="divide-y divide-[#EEF6FE]">
                {withdrawals.map((w) => {
                  const isApproved = w.status === 'approved';
                  const isPending = w.status === 'pending';
                  const netAmt = w.netAmount ?? w.amount - (w.fee ?? 0);
                  return (
                    <div
                      key={w.id}
                      className="p-4 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-[#0B2A4A]">
                          {w.method} ·{' '}
                          <span className="font-mono-num">৳{w.amount}</span>
                          {typeof w.fee === 'number' && w.fee > 0 && (
                            <span className="text-xs font-normal text-[#526A84] ml-1.5 font-mono-num">
                              (পাবেন ৳{netAmt})
                            </span>
                          )}
                        </p>
                        <p className="text-xs text-[#526A84] font-mono-num">
                          To: {w.accountNumber}
                        </p>
                      </div>

                      <div className="flex items-center gap-2.5 shrink-0">
                        {isPending && (
                          <button
                            type="button"
                            disabled={isSubmitting}
                            onClick={() => onCancelWithdrawal(w)}
                            className="min-h-[34px] px-2.5 rounded-lg border border-red-200 bg-red-50 text-red-700 text-xs font-bold hover:bg-red-100 cursor-pointer"
                          >
                            Cancel
                          </button>
                        )}
                        <span
                          className={`inline-flex items-center gap-1 text-xs font-bold capitalize ${
                            isApproved
                              ? 'text-[#0F8A4D]'
                              : isPending
                              ? 'text-[#B45309]'
                              : 'text-[#526A84]'
                          }`}
                        >
                          {isApproved ? (
                            <CheckCircle2 className="w-4 h-4" />
                          ) : isPending ? (
                            <Clock className="w-4 h-4" />
                          ) : (
                            <XCircle className="w-4 h-4" />
                          )}
                          {w.status}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      ) : mode === 'ledger' ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
          {/* Manual Deposits List */}
          <div className="min-w-0 bg-white border border-[#D9E8F7] rounded-2xl shadow-xs overflow-hidden">
            <div className="px-4 py-3.5 border-b border-[#EEF6FE]">
              <h2 className="text-sm font-bold text-[#0B2A4A]">
                Add Money Requests ({deposits.length})
              </h2>
            </div>
            {!isSignedIn ? (
              <div className="p-8 text-center">
                <p className="text-sm text-[#526A84] mb-4">
                  আপনার ডিপোজিট হিস্ট্রি দেখতে লগ ইন বা রেজিস্টার করুন।
                </p>
                <button
                  type="button"
                  onClick={() => onRequireSignIn('register')}
                  className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#1472D6] text-white text-sm font-bold cursor-pointer"
                >
                  লগ ইন / রেজিস্টার করুন
                </button>
              </div>
            ) : deposits.length === 0 ? (
              <div className="p-8 text-center text-sm text-[#526A84]">
                এখনো কোনো ডিপোজিট রিকোয়েস্ট নেই।
              </div>
            ) : (
              <div className="divide-y divide-[#EEF6FE]">
                {deposits.map((dep) => {
                  const isApproved = dep.status === 'approved';
                  const isPending = dep.status === 'pending';
                  const depMeta = logoByMethod.get(dep.method);
                  return (
                    <div
                      key={dep.id}
                      className="p-4 flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <PaymentMethodMark
                          method={dep.method}
                          accentColor={depMeta?.accentColor}
                          logoUrl={depMeta?.logoUrl}
                        />
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-[#0B2A4A]">
                            {dep.method} ·{' '}
                            <span className="font-mono-num">৳{dep.amount}</span>
                          </p>
                          <p className="text-xs text-[#526A84] font-mono-num truncate">
                            {formatDepositRefLabel(dep.trxId, dep.amount)}
                            {dep.receiverNumber ? ` · To: ${dep.receiverNumber}` : ''}
                          </p>
                        </div>
                      </div>

                      <div
                        className={`inline-flex items-center gap-1 text-xs font-bold shrink-0 ${
                          isApproved
                            ? 'text-[#0F8A4D]'
                            : isPending
                            ? 'text-[#B45309]'
                            : 'text-red-600'
                        }`}
                      >
                        {isApproved ? (
                          <CheckCircle2 className="w-4 h-4" />
                        ) : isPending ? (
                          <Clock className="w-4 h-4" />
                        ) : (
                          <XCircle className="w-4 h-4" />
                        )}
                        <span className="capitalize">{dep.status}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Full Transaction Ledger */}
          <div className="min-w-0 bg-white border border-[#D9E8F7] rounded-2xl shadow-xs overflow-hidden">
            <div className="px-4 py-3.5 border-b border-[#EEF6FE] flex items-center gap-2">
              <ReceiptText className="w-4 h-4 text-[#1472D6]" />
              <h2 className="text-sm font-bold text-[#0B2A4A]">
                Wallet Transaction Ledger ({transactions.length})
              </h2>
            </div>
            {!isSignedIn ? (
              <div className="p-8 text-center text-xs text-[#526A84]">
                লগ দেখতে সাইন ইন করুন।
              </div>
            ) : transactions.length === 0 ? (
              <div className="p-8 text-center text-sm text-[#526A84]">
                এখনো কোনো ওয়ালেট ট্রানজেকশন রেকর্ড নেই।
              </div>
            ) : (
              <div className="divide-y divide-[#EEF6FE]">
                {transactions.map((tx) => {
                  const info = getTxLabel(tx.type);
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
                          <p className="text-xs font-bold text-[#0B2A4A] truncate">
                            {info.label}
                          </p>
                          <p className="text-xs text-[#526A84] truncate">
                            {tx.description}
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
        </div>
      ) : (
        displayAccounts.length === 0 ? (
          <div className="bg-white border border-[#D9E8F7] rounded-2xl p-8 text-center shadow-xs space-y-2">
            <p className="text-sm font-bold text-[#0B2A4A]">
              বর্তমানে কোনো অ্যাড-মানি পেমেন্ট মেথড চালু নেই
            </p>
            <p className="text-xs text-[#526A84]">
              অ্যাডমিন সাময়িকভাবে পেমেন্ট নম্বরগুলো বন্ধ রেখেছেন। অনুগ্রহ করে কিছুক্ষণ পর চেষ্টা করুন অথবা সাপোর্টে যোগাযোগ করুন।
            </p>
          </div>
        ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Method Selector */}
          <div className="lg:col-span-5 min-w-0 space-y-3">
            <h2 className="text-sm font-bold text-[#0B2A4A]">
              1. পেমেন্ট মেথড ও নম্বর নির্বাচন করুন
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-2 gap-2.5">
              {methodGroups.map((group) => {
                const isGroupActive = activeAccount?.method === group.method;
                const primaryAcc = group.accounts[0];
                return (
                  <button
                    key={group.method}
                    type="button"
                    onClick={() => setSelectedAccountId(primaryAcc.id)}
                    className={`bg-white border rounded-2xl p-3 flex flex-col items-center justify-center gap-1.5 min-h-[116px] text-center transition-all cursor-pointer ${
                      isGroupActive
                        ? 'border-[#1472D6] ring-2 ring-[#1E88E5]/20 bg-[#F5FAFF]'
                        : 'border-[#D9E8F7] hover:border-[#8CC0F2]'
                    }`}
                  >
                    <PaymentMethodMark
                      method={group.method}
                      accentColor={group.accentColor}
                      logoUrl={group.logoUrl}
                      size="lg"
                    />
                    <span className="text-xs font-extrabold text-[#0B2A4A] line-clamp-1">
                      {group.method}
                    </span>
                    <span className="text-[11px] font-mono-num font-semibold text-[#526A84] truncate max-w-full">
                      {group.accounts.length > 1
                        ? `${group.accounts.length}টি নম্বর চালু`
                        : primaryAcc.number}
                    </span>
                  </button>
                );
              })}
            </div>

            {lastSubmittedDeposit && (
              <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4 text-xs text-[#0B2A4A] space-y-1">
                <p className="font-bold text-[#0F8A4D] flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4" />
                  রিকোয়েস্ট সফলভাবে জমা হয়েছে!
                </p>
                <p className="text-[#1E4B7A] font-mono-num">
                  {lastSubmittedDeposit.method} · ওয়ালেটে যোগ হবে ৳{lastSubmittedDeposit.amount} ·{' '}
                  {formatDepositRefLabel(
                    lastSubmittedDeposit.trxId,
                    lastSubmittedDeposit.amount
                  )}
                </p>
                {lastSubmittedDeposit.receiverNumber && (
                  <p className="text-[#526A84] font-mono-num">
                    প্রাপক নম্বর: {lastSubmittedDeposit.receiverNumber}
                  </p>
                )}
                <p className="text-[#526A84]">
                  {parsePhoneLast3Code(lastSubmittedDeposit.trxId).isPhoneLast3
                    ? 'অ্যাডমিন আপনার ফোনের শেষ ৩ ডিজিট মিলিয়ে অনুমোদন করলেই Available Balance-এ টাকা যোগ হবে।'
                    : 'উপরের "Pending Add Money" কার্ডে টাকা যুক্ত হয়েছে; অ্যাডমিন অনুমোদন করলেই সাথে সাথে Available Balance-এ চলে আসবে।'}
                </p>
              </div>
            )}

            <div className="bg-[#EEF6FE] border border-[#CFE3F9] rounded-2xl p-3.5 text-xs text-[#1E4B7A] leading-relaxed">
              <strong className="text-[#0B4A93] block mb-1">গুরুত্বপূর্ণ নিয়ম:</strong>
              একটি Transaction ID (TrxID) একবারই ব্যবহার করা যাবে (সম্পূর্ণ ফ্রি)। আর TrxID না থাকলে যে নম্বর থেকে টাকা পাঠিয়েছেন তার শেষ ৩ ডিজিট দিয়েও জমা দিতে পারবেন
              {phoneLast3Fee > 0 ? ` (এক্ষেত্রে ৳${phoneLast3Fee} চার্জ কাটা হবে)।` : '।'}
            </div>
          </div>

          {/* Payment Form */}
          <div className="lg:col-span-7 min-w-0">
            {activeAccount && (
              <form
                onSubmit={handleDepositSubmit}
                className="bg-white border border-[#D9E8F7] rounded-2xl p-4 sm:p-5 shadow-xs space-y-4"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-3 min-w-0">
                    <PaymentMethodMark
                      method={activeAccount.method}
                      accentColor={activeAccount.accentColor}
                      logoUrl={activeAccount.logoUrl}
                      size="lg"
                    />
                    <div className="min-w-0">
                      <h3 className="font-bold text-base text-[#0B2A4A] truncate">
                        {activeAccount.label} Manual Deposit
                      </h3>
                      <p className="text-xs text-[#526A84] leading-snug">
                        {activeInstruction}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    aria-label="Reset payment method"
                    onClick={() => setSelectedAccountId('__none__')}
                    className="min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center text-[#526A84] hover:bg-[#EEF6FE] cursor-pointer lg:hidden shrink-0"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {activeMethodAccounts.length > 1 && (
                  <div className="space-y-1.5">
                    <span className="block text-[11px] font-bold text-[#0B2A4A]">
                      {activeAccount.method}-এর নম্বর বেছে নিন ({activeMethodAccounts.length}টি):
                    </span>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {activeMethodAccounts.map((numAcc) => {
                        const isSelected = numAcc.id === activeAccount.id;
                        return (
                          <button
                            key={numAcc.id}
                            type="button"
                            onClick={() => setSelectedAccountId(numAcc.id)}
                            className={`text-left px-3 py-2.5 rounded-xl border transition-all cursor-pointer min-h-[46px] ${
                              isSelected
                                ? 'bg-[#EEF6FE] border-[#1472D6] ring-1 ring-[#1472D6]'
                                : 'bg-[#F5FAFF] border-[#D9E8F7] hover:border-[#8CC0F2]'
                            }`}
                          >
                            <span className="block text-[11px] font-bold text-[#0B2A4A] truncate">
                              {numAcc.label} · {numAcc.accountType}
                            </span>
                            <span className="block font-mono-num text-xs font-extrabold text-[#1472D6]">
                              {numAcc.number}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div className="bg-[#F5FAFF] border border-[#D9E8F7] rounded-xl p-3.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs text-[#526A84]">{activeAccount.accountType}</p>
                    <p className="font-mono-num text-base sm:text-lg font-bold text-[#0B2A4A] tracking-wide truncate">
                      {activeAccount.number}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleCopyNumber}
                    className="min-h-[40px] px-3.5 py-2 rounded-xl bg-white border border-[#D9E8F7] text-[#1472D6] text-xs font-bold inline-flex items-center gap-1.5 hover:bg-[#EEF6FE] transition-colors cursor-pointer shrink-0"
                  >
                    {copied ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        Copy
                      </>
                    )}
                  </button>
                </div>

                <div>
                  <label
                    htmlFor="deposit-amount"
                    className="block text-xs font-bold text-[#0B2A4A] mb-2"
                  >
                    Amount (BDT)
                  </label>
                  <div className="grid grid-cols-4 gap-2 mb-2.5">
                    {PRESET_AMOUNTS.map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setAmount(String(preset))}
                        className={`min-h-[38px] rounded-lg border text-xs font-bold font-mono-num transition-colors cursor-pointer ${
                          amount === String(preset)
                            ? 'bg-[#EEF6FE] border-[#1472D6] text-[#1472D6]'
                            : 'bg-white border-[#D9E8F7] text-[#526A84] hover:border-[#8CC0F2]'
                        }`}
                      >
                        ৳{preset}
                      </button>
                    ))}
                  </div>
                  <input
                    id="deposit-amount"
                    type="number"
                    min={10}
                    max={100000}
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    placeholder="Enter amount (min ৳10)"
                    className="w-full min-h-[46px] px-3.5 py-2.5 rounded-xl bg-[#F5FAFF] border border-[#D9E8F7] font-mono-num font-bold text-sm text-[#0B2A4A] focus:outline-none focus:border-[#1E88E5] focus:bg-white"
                  />
                </div>

                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#0B2A4A]">
                      পেমেন্ট ভেরিফিকেশন মাধ্যম
                    </span>
                    <button
                      type="button"
                      onClick={handleOpenNoAccountHelper}
                      className="text-[11px] font-bold text-[#1472D6] hover:underline cursor-pointer"
                    >
                      নিজের বিকাশ/নগদ নেই?
                    </button>
                  </div>

                  {/* TrxID vs Phone Last 3 Digits Segmented Toggle */}
                  <div className="grid grid-cols-2 bg-[#E6F0FB] p-1 rounded-xl gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        setVerifyMode('trxId');
                        setFormError(null);
                      }}
                      className={`min-h-[42px] px-2.5 py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                        verifyMode === 'trxId'
                          ? 'bg-white text-[#1472D6] shadow-xs'
                          : 'text-[#526A84] hover:text-[#0B2A4A]'
                      }`}
                    >
                      TrxID দিয়ে (ফ্রি)
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setVerifyMode('phoneLast3');
                        setFormError(null);
                      }}
                      className={`min-h-[42px] px-2.5 py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                        verifyMode === 'phoneLast3'
                          ? 'bg-white text-[#1472D6] shadow-xs'
                          : 'text-[#526A84] hover:text-[#0B2A4A]'
                      }`}
                    >
                      শেষ ৩ ডিজিট{' '}
                      {phoneLast3Fee > 0 ? `(-৳${phoneLast3Fee})` : '(ফ্রি)'}
                    </button>
                  </div>

                  {verifyMode === 'trxId' ? (
                    <div>
                      <label
                        htmlFor="deposit-trx"
                        className="block text-xs font-bold text-[#0B2A4A] mb-1.5"
                      >
                        Transaction ID (TrxID)
                      </label>
                      <input
                        id="deposit-trx"
                        type="text"
                        value={trxId}
                        onChange={(e) => setTrxId(e.target.value.toUpperCase())}
                        placeholder="e.g. TRX9A72K8M"
                        className="w-full min-h-[46px] px-3.5 py-2.5 rounded-xl bg-[#F5FAFF] border border-[#D9E8F7] font-mono-num font-bold uppercase text-sm text-[#0B2A4A] placeholder:normal-case placeholder:font-sans placeholder:font-normal focus:outline-none focus:border-[#1E88E5] focus:bg-white"
                      />
                      <p className="text-[11px] text-[#607790] mt-1.5">
                        নিজের, দোকানদারের বা বন্ধু/পরিবারের যেকোনো নম্বর থেকে পাঠানো TrxID দিলেই হবে। কোনো অতিরিক্ত চার্জ নেই।
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      <div>
                        <label
                          htmlFor="deposit-phone-last3"
                          className="block text-xs font-bold text-[#0B2A4A] mb-1.5"
                        >
                          প্রেরক নম্বরের শেষ ৩ ডিজিট
                        </label>
                        <input
                          id="deposit-phone-last3"
                          type="tel"
                          inputMode="numeric"
                          maxLength={3}
                          value={phoneLast3}
                          onChange={(e) =>
                            setPhoneLast3(e.target.value.replace(/\D/g, '').slice(0, 3))
                          }
                          placeholder="যেমন: 482"
                          className="w-full min-h-[48px] px-3.5 py-2.5 rounded-xl bg-[#F5FAFF] border border-[#D9E8F7] font-mono-num font-extrabold text-base tracking-[0.25em] text-[#0B2A4A] placeholder:tracking-normal placeholder:font-sans placeholder:font-normal placeholder:text-sm focus:outline-none focus:border-[#1E88E5] focus:bg-white"
                        />
                        <p className="text-[11px] text-[#607790] mt-1.5">
                          যে ফোন নম্বর থেকে টাকা পাঠানো হয়েছে তার একদম শেষের ৩টি সংখ্যা লিখুন।
                        </p>
                      </div>

                      <div className="bg-[#F5FAFF] border border-[#D9E8F7] rounded-xl p-3 text-xs space-y-1.5">
                        <div className="flex justify-between">
                          <span className="text-[#526A84]">আপনি পাঠিয়েছেন</span>
                          <span className="font-mono-num font-bold text-[#0B2A4A]">
                            ৳{Math.max(0, parsedDepositAmount)}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-[#526A84]">নম্বর ভেরিফিকেশন চার্জ</span>
                          <span
                            className={`font-mono-num font-semibold ${
                              phoneLast3Fee > 0 ? 'text-red-600' : 'text-[#0F8A4D]'
                            }`}
                          >
                            {phoneLast3Fee > 0 ? `- ৳${phoneLast3Fee}` : 'ফ্রি (৳0)'}
                          </span>
                        </div>
                        <div className="flex justify-between pt-1.5 border-t border-[#D9E8F7]">
                          <span className="font-bold text-[#0B2A4A]">ওয়ালেটে যোগ হবে</span>
                          <span className="font-mono-num font-extrabold text-[#0F8A4D]">
                            ৳{depositNetCredit}
                          </span>
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {formError && (
                  <p className="text-xs font-medium text-red-600">{formError}</p>
                )}

                <button
                  type="submit"
                  disabled={isSubmitting || isBlocked}
                  className="w-full min-h-[48px] rounded-xl bg-[#1472D6] hover:bg-[#0E5CB5] disabled:opacity-60 text-white font-bold text-sm flex items-center justify-center gap-2 shadow-sm transition-colors cursor-pointer"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Submitting Request...
                    </>
                  ) : isSignedIn ? (
                    'Submit Deposit Request'
                  ) : (
                    'Sign In to Add Money'
                  )}
                </button>
              </form>
            )}

            {/* Helper Card for Users Without Personal bKash / Nagad / Rocket */}
            <div
              id="no-mfs-helper-card"
              className="mt-4 bg-white border border-[#D9E8F7] rounded-2xl shadow-xs overflow-hidden"
            >
              <button
                type="button"
                onClick={() => setNoAccountOpen((prev) => !prev)}
                aria-expanded={noAccountOpen}
                className="w-full px-4 sm:px-5 py-4 flex items-center justify-between gap-3 text-left hover:bg-[#F5FAFF] transition-colors cursor-pointer min-h-[60px]"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-[#EEF6FE] text-[#1472D6] flex items-center justify-center shrink-0">
                    <Store className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-[#0B2A4A]">
                      নিজের বিকাশ / নগদ নেই?
                    </p>
                    <p className="text-xs text-[#526A84]">
                      দোকানদার, বন্ধু বা অ্যাডমিনের সাহায্য নিয়ে সহজেই অর্ডার করুন
                    </p>
                  </div>
                </div>
                <ChevronDown
                  className={`w-5 h-5 text-[#526A84] shrink-0 transition-transform duration-200 ${
                    noAccountOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {noAccountOpen && (
                <div className="px-4 sm:px-5 pb-5 pt-1 border-t border-[#EEF6FE] space-y-4">
                  {/* Option 1: Shop / Friend Shareable Payment Slip */}
                  {activeAccount && (
                    <div className="space-y-3 pt-2">
                      <div>
                        <p className="text-xs font-bold text-[#0B2A4A]">
                          ১. দোকান বা বন্ধু/পরিবারের নম্বর থেকে পেমেন্ট করুন
                        </p>
                        <p className="text-xs text-[#526A84] mt-0.5 leading-relaxed">
                          নিচের স্লিপটি দোকানদার, বন্ধু বা বড় ভাইকে পাঠান। টাকা পাঠানো হলে তাদের SMS বা স্ক্রিনশট থেকে <strong className="text-[#0B2A4A]">TrxID</strong> নিয়ে উপরের বক্সে বসিয়ে দিন।
                        </p>
                      </div>

                      <div className="bg-[#F5FAFF] border border-[#D9E8F7] rounded-xl p-3.5 text-xs text-[#0B2A4A] whitespace-pre-line font-medium leading-relaxed">
                        {paymentSlipText}
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        <button
                          type="button"
                          onClick={handleCopyPaymentSlip}
                          className="min-h-[44px] px-3 rounded-xl bg-white border border-[#D9E8F7] hover:bg-[#EEF6FE] text-[#1472D6] text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                        >
                          {copiedSlip ? (
                            <>
                              <Check className="w-4 h-4" />
                              কপি হয়েছে
                            </>
                          ) : (
                            <>
                              <Copy className="w-4 h-4" />
                              স্লিপ কপি করুন
                            </>
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={handleSharePaymentSlip}
                          className="min-h-[44px] px-3 rounded-xl bg-[#1472D6] hover:bg-[#0E5CB5] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                        >
                          <Share2 className="w-4 h-4" />
                          শেয়ার করুন
                        </button>

                        <a
                          href={`https://wa.me/?text=${encodeURIComponent(paymentSlipText)}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="min-h-[44px] px-3 rounded-xl bg-[#0F8A4D] hover:bg-[#0B6F3D] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors"
                        >
                          <MessageCircle className="w-4 h-4" />
                          WhatsApp-এ পাঠান
                        </a>
                      </div>
                    </div>
                  )}

                  {/* Option 2: Direct Admin Support */}
                  <div className="pt-3 border-t border-[#EEF6FE] space-y-2.5">
                    <div>
                      <p className="text-xs font-bold text-[#0B2A4A]">
                        ২. সরাসরি অ্যাডমিনের সাহায্য নিন
                      </p>
                      <p className="text-xs text-[#526A84] mt-0.5 leading-relaxed">
                        অন্য কোনোভাবে (যেমন ব্যাংক, মোবাইল রিচার্জ বা ক্যাশ) পেমেন্ট করতে চাইলে সরাসরি মেসেজ করুন।
                      </p>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {onOpenAdminChat && (
                        <button
                          type="button"
                          onClick={onOpenAdminChat}
                          className="min-h-[44px] px-3.5 rounded-xl bg-[#EEF6FE] hover:bg-[#DCEBFC] text-[#0B4A93] text-xs font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                        >
                          <MessageCircle className="w-4 h-4" />
                          অ্যাডমিনকে লাইভ মেসেজ দিন
                        </button>
                      )}
                      <a
                        href={adminWaUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="min-h-[44px] px-3.5 rounded-xl bg-white border border-[#D9E8F7] hover:bg-[#F5FAFF] text-[#0B2A4A] text-xs font-bold inline-flex items-center justify-center gap-2 transition-colors"
                      >
                        <MessageCircle className="w-4 h-4 text-[#0F8A4D]" />
                        WhatsApp সাপোর্ট
                      </a>
                    </div>
                  </div>

                  {/* Option 3: Giveaway / Spin */}
                  {onOpenSpin && (
                    <div className="pt-3 border-t border-[#EEF6FE] flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Gift className="w-4.5 h-4.5 text-[#1472D6] shrink-0" />
                        <p className="text-xs text-[#526A84]">
                          বিকাশ/নগদ ছাড়াই <strong className="text-[#0B2A4A]">গিভওয়ে / স্পিন</strong> থেকে ব্যালেন্স জিততে পারেন।
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={onOpenSpin}
                        className="min-h-[40px] px-3 rounded-xl bg-[#EEF6FE] hover:bg-[#DCEBFC] text-[#1472D6] text-xs font-bold shrink-0 cursor-pointer transition-colors"
                      >
                        দেখুন
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
        )
      )}
    </div>
  );
};
