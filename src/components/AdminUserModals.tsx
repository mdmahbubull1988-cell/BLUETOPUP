import React, { useState } from 'react';
import { Ban, CheckCircle2, Loader2, Wallet, X } from 'lucide-react';
import type { UserProfile } from '../types';

interface BalanceAdjustModalProps {
  user: UserProfile;
  isProcessing: boolean;
  onClose: () => void;
  onConfirm: (
    user: UserProfile,
    direction: 'credit' | 'debit',
    amount: number,
    reason: string
  ) => Promise<void>;
}

export const BalanceAdjustModal: React.FC<BalanceAdjustModalProps> = ({
  user,
  isProcessing,
  onClose,
  onConfirm,
}) => {
  const [direction, setDirection] = useState<'credit' | 'debit'>('credit');
  const [amount, setAmount] = useState('');
  const [reason, setReason] = useState('অ্যাডমিন ব্যালেন্স অ্যাডজাস্টমেন্ট');
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const num = Math.round(Number(amount));
    if (!Number.isFinite(num) || num <= 0 || num > 100000) {
      setError('৳1 থেকে ৳100,000 এর মধ্যে সঠিক পরিমাণ লিখুন।');
      return;
    }
    if (direction === 'debit' && num > user.balance) {
      setError(`ইউজারের Available ব্যালেন্স ৳${user.balance}। এর বেশি কাটা যাবে না।`);
      return;
    }
    const cleanReason = reason.trim().slice(0, 120) || 'Admin adjustment';
    await onConfirm(user, direction, num, cleanReason);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#0B2A4A]/50 backdrop-blur-xs p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
    >
      <form
        onSubmit={handleSubmit}
        className="w-full sm:max-w-md bg-white border border-[#D9E8F7] rounded-t-3xl sm:rounded-2xl p-6 shadow-2xl space-y-4"
      >
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-[#0B2A4A] flex items-center gap-2">
              <Wallet className="w-4 h-4 text-[#1472D6]" />
              ইউজার ব্যালেন্স অ্যাডজাস্ট
            </h2>
            <p className="text-xs text-[#526A84] mt-0.5">
              {user.displayName} ({user.email}) · বর্তমান: ৳{user.balance}
            </p>
          </div>
          <button
            type="button"
            aria-label="Close modal"
            onClick={onClose}
            className="min-w-[36px] min-h-[36px] rounded-xl flex items-center justify-center text-[#526A84] hover:bg-[#EEF6FE] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-2 bg-[#E6F0FB] p-1 rounded-xl gap-1">
          <button
            type="button"
            onClick={() => setDirection('credit')}
            className={`min-h-[38px] rounded-lg text-xs font-bold cursor-pointer ${
              direction === 'credit'
                ? 'bg-[#0F8A4D] text-white shadow-xs'
                : 'text-[#526A84]'
            }`}
          >
            + টাকা যোগ (Credit)
          </button>
          <button
            type="button"
            onClick={() => setDirection('debit')}
            className={`min-h-[38px] rounded-lg text-xs font-bold cursor-pointer ${
              direction === 'debit'
                ? 'bg-red-600 text-white shadow-xs'
                : 'text-[#526A84]'
            }`}
          >
            - টাকা কাটুন (Debit)
          </button>
        </div>

        <div>
          <label className="block text-xs font-bold text-[#0B2A4A] mb-1">
            টাকার পরিমাণ (৳)
          </label>
          <input
            type="number"
            min={1}
            max={100000}
            required
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="যেমন: 100"
            className="w-full min-h-[44px] px-3 rounded-xl bg-[#F5FAFF] border border-[#D9E8F7] font-mono-num text-sm font-bold text-[#0B2A4A]"
          />
        </div>

        <div>
          <label className="block text-xs font-bold text-[#0B2A4A] mb-1">
            কারণ / নোট (কাস্টমারের ওয়ালেট লগে দেখা যাবে)
          </label>
          <input
            type="text"
            required
            maxLength={120}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            className="w-full min-h-[44px] px-3 rounded-xl bg-[#F5FAFF] border border-[#D9E8F7] text-xs font-semibold text-[#0B2A4A]"
          />
        </div>

        {error && <p className="text-xs font-semibold text-red-600">{error}</p>}

        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] rounded-xl border border-[#D9E8F7] text-xs font-bold text-[#526A84] cursor-pointer"
          >
            বাতিল
          </button>
          <button
            type="submit"
            disabled={isProcessing}
            className={`min-h-[44px] rounded-xl text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer ${
              direction === 'credit'
                ? 'bg-[#0F8A4D] hover:bg-[#0B6F3D]'
                : 'bg-red-600 hover:bg-red-700'
            }`}
          >
            {isProcessing && <Loader2 className="w-4 h-4 animate-spin" />}
            {direction === 'credit' ? 'টাকা যোগ করুন' : 'টাকা কাটুন'}
          </button>
        </div>
      </form>
    </div>
  );
};

interface BlockUserModalProps {
  user: UserProfile;
  isProcessing: boolean;
  onClose: () => void;
  onConfirm: (user: UserProfile, block: boolean, reason: string) => Promise<void>;
}

const BLOCK_PRESETS = [
  'ভুয়া / ডুপ্লিকেট TrxID স্প্যাম করা হয়েছে',
  'অস্বাভাবিক বা নিয়ম বহির্ভূত কার্যক্রম',
  'অ্যাকাউন্ট সাময়িক স্থগিত করা হয়েছে',
];

export const BlockUserModal: React.FC<BlockUserModalProps> = ({
  user,
  isProcessing,
  onClose,
  onConfirm,
}) => {
  const currentlyBlocked = Boolean(user.isBlocked);
  const [reason, setReason] = useState(user.blockReason || BLOCK_PRESETS[0]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#0B2A4A]/50 backdrop-blur-xs p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full sm:max-w-md bg-white border border-[#D9E8F7] rounded-t-3xl sm:rounded-2xl p-6 shadow-2xl space-y-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-[#0B2A4A] flex items-center gap-2">
              {currentlyBlocked ? (
                <CheckCircle2 className="w-4 h-4 text-[#0F8A4D]" />
              ) : (
                <Ban className="w-4 h-4 text-red-600" />
              )}
              {currentlyBlocked ? 'ইউজার আনব্লক করুন' : 'ইউজার ব্লক করুন'}
            </h2>
            <p className="text-xs text-[#526A84] mt-0.5">
              {user.displayName} ({user.email})
            </p>
          </div>
          <button
            type="button"
            aria-label="Close block modal"
            onClick={onClose}
            className="min-w-[36px] min-h-[36px] rounded-xl flex items-center justify-center text-[#526A84] hover:bg-[#EEF6FE] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {currentlyBlocked ? (
          <p className="text-xs text-[#526A84] bg-[#F5FAFF] border border-[#D9E8F7] rounded-xl p-3">
            আনব্লক করলে এই ইউজার পুনরায় অর্ডার, অ্যাড মানি ও উইথড্র করতে পারবেন।
          </p>
        ) : (
          <>
            <p className="text-xs text-[#526A84]">
              ব্লক করলে ইউজার নতুন অর্ডার, ডিপোজিট ও উইথড্র করতে পারবেন না।
            </p>
            <div className="flex flex-wrap gap-1.5">
              {BLOCK_PRESETS.map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setReason(p)}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                    reason === p
                      ? 'bg-red-50 border-red-300 text-red-700'
                      : 'bg-[#F5FAFF] border-[#D9E8F7] text-[#526A84]'
                  }`}
                >
                  {p}
                </button>
              ))}
            </div>
            <input
              type="text"
              maxLength={160}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="ব্লক করার কারণ লিখুন..."
              className="w-full min-h-[44px] px-3 rounded-xl bg-[#F5FAFF] border border-[#D9E8F7] text-xs font-semibold text-[#0B2A4A]"
            />
          </>
        )}

        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] rounded-xl border border-[#D9E8F7] text-xs font-bold text-[#526A84] cursor-pointer"
          >
            ফিরে যান
          </button>
          <button
            type="button"
            disabled={isProcessing}
            onClick={async () => {
              await onConfirm(
                user,
                !currentlyBlocked,
                currentlyBlocked ? '' : reason.trim().slice(0, 160) || 'Admin blocked'
              );
              onClose();
            }}
            className={`min-h-[44px] rounded-xl text-white text-xs font-bold cursor-pointer ${
              currentlyBlocked
                ? 'bg-[#0F8A4D] hover:bg-[#0B6F3D]'
                : 'bg-red-600 hover:bg-red-700'
            }`}
          >
            {currentlyBlocked ? 'আনব্লক করুন' : 'কনফার্ম ব্লক'}
          </button>
        </div>
      </div>
    </div>
  );
};
