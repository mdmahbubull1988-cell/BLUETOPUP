import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Calculator,
  CheckCircle2,
  Clock,
  Gift,
  Loader2,
  Package,
  Plus,
  Power,
  RefreshCw,
  RotateCcw,
  Save,
  Sparkles,
  Trash2,
  TrendingUp,
  Trophy,
  Wallet,
} from 'lucide-react';
import { DEFAULT_SPIN_CONFIGS, SPIN_MODE_META } from '../data/catalog';
import type {
  GiveawayVault,
  SpinConfig,
  SpinConfigId,
  SpinPrize,
  SpinPrizeType,
  SpinRecord,
} from '../types';

interface ModeSpinStats {
  configId: SpinConfigId;
  cycleNumber: number;
  spinsInCycle: number;
  targetSpinsPerCycle: number;
  revenueInCycle: number;
  prizeCostInCycle: number;
  netProfitInCycle: number;
  poolBalance?: number;
  lockedProfit?: number;
  autoCreditEnabled?: boolean;
}

interface SpinStatsPayload extends ModeSpinStats {
  ok: boolean;
  byMode?: Record<SpinConfigId, ModeSpinStats>;
}

interface AdminSpinPanelProps {
  spinConfigs: Record<SpinConfigId, SpinConfig>;
  spins: SpinRecord[];
  giveawayVault?: GiveawayVault | null;
  adminSessionToken: string | null;
  isProcessing: boolean;
  onSaveSpinConfig: (
    configId: SpinConfigId,
    next: Omit<SpinConfig, 'id' | 'updatedAt'>
  ) => Promise<void>;
  onUpdateGiveawayVault?: (payload: {
    action: 'add' | 'withdraw' | 'settings';
    amount?: number;
    enabled?: boolean;
    maxSinglePrize?: number;
  }) => Promise<void>;
  onFulfillSpinReward: (spin: SpinRecord, action: 'credit' | 'deliver') => Promise<void>;
  onFulfillAllPendingSpins?: (pendingSpins: SpinRecord[]) => Promise<void>;
  onDeleteSpin?: (spinId: string) => Promise<void>;
  onClearSpins?: (spinIds: string[]) => Promise<void>;
}

const MODE_ORDER: SpinConfigId[] = ['main', 'mystery_box', 'scratch_card'];

const SLICE_PALETTE = [
  '#D97706',
  '#1472D6',
  '#0F8A4D',
  '#0E5CB5',
  '#7C3AED',
  '#334155',
  '#475569',
  '#0B2A4A',
];

function renderModeIcon(mode: SpinConfigId, className = 'w-5 h-5') {
  if (mode === 'mystery_box') return <Package className={className} />;
  if (mode === 'scratch_card') return <Sparkles className={className} />;
  return <Gift className={className} />;
}

function toMillis(ts: unknown): number {
  if (!ts) return 0;
  if (ts instanceof Date) return ts.getTime();
  if (typeof ts === 'object' && ts !== null && 'seconds' in ts) {
    return (ts as { seconds: number }).seconds * 1000;
  }
  return 0;
}

function formatDateTime(ts: unknown): string {
  const ms = toMillis(ts);
  if (!ms) return 'এখনই';
  return new Date(ms).toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export const AdminSpinPanel: React.FC<AdminSpinPanelProps> = ({
  spinConfigs,
  spins,
  giveawayVault,
  adminSessionToken,
  isProcessing,
  onSaveSpinConfig,
  onUpdateGiveawayVault,
  onFulfillSpinReward,
  onFulfillAllPendingSpins,
  onDeleteSpin,
  onClearSpins,
}) => {
  const [activeConfigId, setActiveConfigId] = useState<SpinConfigId>('main');
  const activeConfig = spinConfigs[activeConfigId] || DEFAULT_SPIN_CONFIGS[activeConfigId];

  const [enabled, setEnabled] = useState(activeConfig.enabled);
  const [title, setTitle] = useState(activeConfig.title);
  const [subtitle, setSubtitle] = useState(activeConfig.subtitle);
  const [spinCost, setSpinCost] = useState(String(activeConfig.spinCost));
  const [targetSpins, setTargetSpins] = useState(
    String(activeConfig.targetSpinsPerCycle)
  );
  const [prizes, setPrizes] = useState<SpinPrize[]>(activeConfig.prizes);
  const [saving, setSaving] = useState(false);

  const [statsByMode, setStatsByMode] = useState<Record<
    SpinConfigId,
    ModeSpinStats
  > | null>(null);
  const [loadingStats, setLoadingStats] = useState(false);
  const [resettingCycle, setResettingCycle] = useState(false);
  const [winnerFilter, setWinnerFilter] = useState<'all' | 'pending' | 'done'>('all');
  const [winnerModeFilter, setWinnerModeFilter] = useState<'all' | SpinConfigId>('all');
  const [confirmClearWins, setConfirmClearWins] = useState(false);
  const [confirmDeleteWinId, setConfirmDeleteWinId] = useState<string | null>(null);
  const [busyDeleteWinId, setBusyDeleteWinId] = useState<string | null>(null);
  const [panelMsg, setPanelMsg] = useState<string | null>(null);

  // Pre-funded Prize Money Vault controls
  const [vaultAmountInput, setVaultAmountInput] = useState('500');
  const [vaultMaxPrizeInput, setVaultMaxPrizeInput] = useState(
    String(giveawayVault?.maxSinglePrize ?? 100)
  );
  const [vaultBusy, setVaultBusy] = useState(false);

  useEffect(() => {
    if (giveawayVault?.maxSinglePrize) {
      setVaultMaxPrizeInput(String(giveawayVault.maxSinglePrize));
    }
  }, [giveawayVault?.maxSinglePrize]);

  const vaultBalance = Math.max(0, Math.round(Number(giveawayVault?.balance ?? 0)));
  const vaultTotalFunded = Math.max(0, Math.round(Number(giveawayVault?.totalFunded ?? 0)));
  const vaultTotalPaidOut = Math.max(0, Math.round(Number(giveawayVault?.totalPaidOut ?? 0)));
  const vaultEnabled = Boolean(giveawayVault?.enabled ?? false);
  const vaultAutoReady = vaultEnabled && vaultBalance > 0;

  const handleVaultAction = async (
    action: 'add' | 'withdraw' | 'settings',
    opts?: { amount?: number; enabled?: boolean; maxSinglePrize?: number }
  ) => {
    if (!onUpdateGiveawayVault) return;
    setVaultBusy(true);
    setPanelMsg(null);
    try {
      await onUpdateGiveawayVault({
        action,
        amount: opts?.amount,
        enabled: opts?.enabled,
        maxSinglePrize: opts?.maxSinglePrize,
      });
    } finally {
      setVaultBusy(false);
    }
  };

  useEffect(() => {
    setEnabled(activeConfig.enabled);
    setTitle(activeConfig.title);
    setSubtitle(activeConfig.subtitle);
    setSpinCost(String(activeConfig.spinCost));
    setTargetSpins(String(activeConfig.targetSpinsPerCycle));
    setPrizes(activeConfig.prizes);
  }, [activeConfig, activeConfigId]);

  const fetchCycleStats = useCallback(async () => {
    setLoadingStats(true);
    try {
      const resp = await fetch(
        `/api/spin/stats?configId=${encodeURIComponent(activeConfigId)}`
      );
      if (resp.ok) {
        const data = (await resp.json()) as SpinStatsPayload;
        if (data.ok && data.byMode) {
          setStatsByMode(data.byMode);
        } else if (data.ok) {
          setStatsByMode((prev) => ({
            main: prev?.main ?? {
              configId: 'main',
              cycleNumber: 1,
              spinsInCycle: 0,
              targetSpinsPerCycle: 50,
              revenueInCycle: 0,
              prizeCostInCycle: 0,
              netProfitInCycle: 0,
            },
            mystery_box: prev?.mystery_box ?? {
              configId: 'mystery_box',
              cycleNumber: 1,
              spinsInCycle: 0,
              targetSpinsPerCycle: 50,
              revenueInCycle: 0,
              prizeCostInCycle: 0,
              netProfitInCycle: 0,
            },
            scratch_card: prev?.scratch_card ?? {
              configId: 'scratch_card',
              cycleNumber: 1,
              spinsInCycle: 0,
              targetSpinsPerCycle: 40,
              revenueInCycle: 0,
              prizeCostInCycle: 0,
              netProfitInCycle: 0,
            },
            [activeConfigId]: {
              configId: activeConfigId,
              cycleNumber: data.cycleNumber,
              spinsInCycle: data.spinsInCycle,
              targetSpinsPerCycle: data.targetSpinsPerCycle,
              revenueInCycle: data.revenueInCycle,
              prizeCostInCycle: data.prizeCostInCycle,
              netProfitInCycle: data.netProfitInCycle,
              poolBalance: data.poolBalance,
              lockedProfit: data.lockedProfit,
              autoCreditEnabled: data.autoCreditEnabled,
            },
          }));
        }
      }
    } catch {
      // ignore transient network errors
    } finally {
      setLoadingStats(false);
    }
  }, [activeConfigId]);

  useEffect(() => {
    void fetchCycleStats();
  }, [fetchCycleStats, spins.length]);

  const stats = statsByMode?.[activeConfigId] ?? null;

  const parsedCost = Math.min(500, Math.max(1, Math.round(Number(spinCost) || 5)));
  const parsedTarget = Math.min(
    1000,
    Math.max(10, Math.round(Number(targetSpins) || 50))
  );

  // Real-time Profit Calculator
  const calculator = useMemo(() => {
    const totalRevenue = parsedCost * parsedTarget;
    let totalPrizeCost = 0;
    let totalWinnerSlots = 0;
    let minPositivePrize = Number.POSITIVE_INFINITY;
    let hasEmptySlot = false;

    for (const p of prizes) {
      if (p.type === 'empty' || p.cashValue <= 0) {
        hasEmptySlot = true;
      } else if (p.maxWinnersPerCycle > 0) {
        totalPrizeCost += p.cashValue * p.maxWinnersPerCycle;
        totalWinnerSlots += p.maxWinnersPerCycle;
        if (p.cashValue < minPositivePrize) {
          minPositivePrize = p.cashValue;
        }
      }
    }
    const netProfit = totalRevenue - totalPrizeCost;
    const marginPct =
      totalRevenue > 0 ? Math.round((netProfit / totalRevenue) * 100) : 0;
    const emptySlots = Math.max(0, parsedTarget - totalWinnerSlots);
    const overbooked = totalWinnerSlots > parsedTarget;
    const isZeroLossForCustomer =
      !hasEmptySlot && emptySlots === 0 && Number.isFinite(minPositivePrize);

    return {
      totalRevenue,
      totalPrizeCost,
      totalWinnerSlots,
      emptySlots,
      netProfit,
      marginPct,
      overbooked,
      isZeroLossForCustomer,
      minGuaranteedPrize: Number.isFinite(minPositivePrize) ? minPositivePrize : 0,
    };
  }, [parsedCost, parsedTarget, prizes]);

  const buildSanitizedPayload = (
    overrideEnabled?: boolean
  ): Omit<SpinConfig, 'id' | 'updatedAt'> => {
    const fallback = DEFAULT_SPIN_CONFIGS[activeConfigId];
    const safePrizes: SpinPrize[] = prizes.slice(0, 8).map((p, idx) => {
      const cleanType: SpinPrizeType =
        p.type === 'wallet' || p.type === 'giveaway' || p.type === 'empty'
          ? p.type
          : 'empty';
      return {
        id: (p.id || `slot_${idx + 1}`).trim().slice(0, 64),
        label: (p.label || `Slot ${idx + 1}`).trim().slice(0, 80),
        type: cleanType,
        cashValue:
          cleanType === 'empty'
            ? 0
            : Math.min(50000, Math.max(0, Math.round(Number(p.cashValue) || 0))),
        maxWinnersPerCycle: Math.min(
          1000,
          Math.max(0, Math.floor(Number(p.maxWinnersPerCycle) || 0))
        ),
        color: /^#[0-9A-Fa-f]{6}$/.test(p.color)
          ? p.color
          : SLICE_PALETTE[idx % SLICE_PALETTE.length],
      };
    });

    return {
      enabled: typeof overrideEnabled === 'boolean' ? overrideEnabled : enabled,
      title: title.trim().slice(0, 80) || fallback.title,
      subtitle: subtitle.trim().slice(0, 180) || fallback.subtitle,
      spinCost: parsedCost,
      targetSpinsPerCycle: parsedTarget,
      prizes: safePrizes.length >= 2 ? safePrizes : fallback.prizes,
    };
  };

  const handleToggleEnable = async () => {
    const nextEnabled = !enabled;
    setEnabled(nextEnabled);
    setSaving(true);
    try {
      await onSaveSpinConfig(activeConfigId, buildSanitizedPayload(nextEnabled));
    } finally {
      setSaving(false);
    }
  };

  const handleSaveForm = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSaveSpinConfig(activeConfigId, buildSanitizedPayload());
    } finally {
      setSaving(false);
    }
  };

  const handleResetCycle = async () => {
    if (!adminSessionToken) return;
    setResettingCycle(true);
    setPanelMsg(null);
    try {
      const resp = await fetch('/api/spin/reset-cycle', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${adminSessionToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ configId: activeConfigId }),
      });
      const data = (await resp.json()) as {
        ok?: boolean;
        nextCycle?: number;
        error?: string;
      };
      if (resp.ok && data.ok) {
        setPanelMsg(
          `${SPIN_MODE_META[activeConfigId].name}-এর নতুন সাইকেল #${data.nextCycle ?? ''} শুরু হয়েছে!`
        );
        await fetchCycleStats();
      } else {
        setPanelMsg(data.error || 'সাইকেল রিসেট করা যায়নি।');
      }
    } catch {
      setPanelMsg('নেটওয়ার্ক সমস্যার কারণে সাইকেল রিসেট করা যায়নি।');
    } finally {
      setResettingCycle(false);
    }
  };

  const handleApplyProfitPreset = () => {
    const preset = DEFAULT_SPIN_CONFIGS[activeConfigId];
    setTitle(preset.title);
    setSubtitle(preset.subtitle);
    setSpinCost(String(preset.spinCost));
    setTargetSpins(String(preset.targetSpinsPerCycle));
    setPrizes(preset.prizes);

    const rev = preset.spinCost * preset.targetSpinsPerCycle;
    const cost = preset.prizes.reduce(
      (sum, p) => sum + (p.type !== 'empty' ? p.cashValue * p.maxWinnersPerCycle : 0),
      0
    );
    const profit = rev - cost;
    setPanelMsg(
      `${SPIN_MODE_META[activeConfigId].name} প্রফিট প্রিসেট বসানো হয়েছে: ${preset.targetSpinsPerCycle} প্লেতে আয় ৳${rev}, প্রাইজ ৳${cost}, অ্যাডমিনের নিশ্চিত লাভ +৳${profit} — এখন সেভ করুন।`
    );
  };

  const updatePrize = (index: number, patch: Partial<SpinPrize>) => {
    setPrizes((prev) =>
      prev.map((item, i) => {
        if (i !== index) return item;
        const merged = { ...item, ...patch };
        if (patch.type === 'empty') {
          merged.cashValue = 0;
        }
        return merged;
      })
    );
  };

  const addPrizeSlot = () => {
    if (prizes.length >= 8) return;
    const idx = prizes.length;
    setPrizes((prev) => [
      ...prev,
      {
        id: `slot_${Date.now().toString(36)}`,
        label: '৳10 বোনাস',
        type: 'wallet',
        cashValue: 10,
        maxWinnersPerCycle: 1,
        color: SLICE_PALETTE[idx % SLICE_PALETTE.length],
      },
    ]);
  };

  const removePrizeSlot = (index: number) => {
    if (prizes.length <= 2) return;
    setPrizes((prev) => prev.filter((_, i) => i !== index));
  };

  const winners = useMemo(() => {
    return spins.filter((s) => {
      if (s.prizeValue <= 0 && s.prizeType === 'empty') return false;
      const mode: SpinConfigId = s.configId || 'main';
      if (winnerModeFilter !== 'all' && mode !== winnerModeFilter) return false;
      if (winnerFilter === 'pending') return s.rewardStatus === 'pending';
      if (winnerFilter === 'done')
        return s.rewardStatus === 'credited' || s.rewardStatus === 'delivered';
      return s.prizeValue > 0;
    });
  }, [spins, winnerFilter, winnerModeFilter]);

  const pendingWalletSpins = useMemo(
    () =>
      spins.filter(
        (s) => s.prizeValue > 0 && s.rewardStatus === 'pending' && s.prizeType === 'wallet'
      ),
    [spins]
  );

  const pendingWalletTotal = useMemo(
    () => pendingWalletSpins.reduce((sum, s) => sum + Math.round(s.prizeValue), 0),
    [pendingWalletSpins]
  );

  const pendingWinnersCount = useMemo(
    () => spins.filter((s) => s.prizeValue > 0 && s.rewardStatus === 'pending').length,
    [spins]
  );

  const [confirmPayAll, setConfirmPayAll] = useState(false);

  const activeMeta = SPIN_MODE_META[activeConfigId];

  const handleEnableAllGames = async () => {
    setSaving(true);
    setPanelMsg(null);
    try {
      for (const mode of MODE_ORDER) {
        const cfg = spinConfigs[mode] || DEFAULT_SPIN_CONFIGS[mode];
        await onSaveSpinConfig(mode, {
          enabled: true,
          title: cfg.title,
          subtitle: cfg.subtitle,
          spinCost: cfg.spinCost,
          targetSpinsPerCycle: cfg.targetSpinsPerCycle,
          prizes: cfg.prizes,
        });
      }
      setEnabled(true);
      setPanelMsg('লাকি স্পিন, মিস্ট্রি বক্স এবং স্ক্র্যাচ কার্ড — ৩টি গেমই চালু ও সেভ হয়েছে!');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Pre-Funded Prize Money Vault (Simple Auto-Credit Wallet Fund) */}
      <div className="bg-white border-2 border-[#0F8A4D]/25 rounded-2xl p-5 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-11 h-11 rounded-2xl bg-emerald-50 border border-emerald-200 text-[#0F8A4D] flex items-center justify-center shrink-0">
              <Wallet className="w-6 h-6" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base sm:text-lg font-extrabold text-[#0B2A4A]">
                  প্রাইজ মানি ফান্ড (অটো ওয়ালেট পেমেন্ট)
                </h2>
                <span
                  className={`px-2 py-0.5 rounded-md text-[10px] font-extrabold ${
                    vaultAutoReady
                      ? 'bg-emerald-100 text-[#0F8A4D]'
                      : vaultEnabled
                        ? 'bg-amber-100 text-[#B45309]'
                        : 'bg-slate-200 text-slate-600'
                  }`}
                >
                  {vaultAutoReady
                    ? 'চালু — অটো যোগ হচ্ছে'
                    : vaultEnabled
                      ? 'টাকা শেষ — যোগ করুন'
                      : 'বন্ধ'}
                </span>
              </div>
              <p className="text-xs text-[#526A84] mt-0.5">
                এখানে আগে থেকে প্রাইজ মানি জমা রাখুন। যে জিতবে সাথে সাথে এখান থেকে কেটে তার ওয়ালেটে অটো যোগ হয়ে যাবে — কোনো অ্যাপ্রুভাল লাগবে না!
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={vaultBusy || isProcessing || !onUpdateGiveawayVault}
            onClick={() =>
              void handleVaultAction('settings', {
                enabled: !vaultEnabled,
                maxSinglePrize: Math.max(1, Math.min(10000, Math.round(Number(vaultMaxPrizeInput) || 100))),
              })
            }
            className={`min-h-[42px] px-4 rounded-xl text-xs font-extrabold inline-flex items-center gap-2 cursor-pointer transition-colors shrink-0 ${
              vaultEnabled
                ? 'bg-[#0F8A4D] hover:bg-[#0B6F3D] text-white'
                : 'bg-slate-100 hover:bg-slate-200 text-[#0B2A4A] border border-[#CFE3F9]'
            }`}
          >
            <Power className="w-4 h-4" />
            {vaultEnabled ? 'অটো পেমেন্ট চালু (বন্ধ করুন)' : 'অটো পেমেন্ট চালু করুন'}
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="bg-emerald-50/70 border border-emerald-200 rounded-xl p-3.5">
            <p className="text-[11px] font-bold text-[#0F8A4D]">বাকি প্রাইজ মানি</p>
            <p className="text-2xl font-extrabold font-mono-num text-[#0B2A4A] mt-0.5">
              ৳{vaultBalance}
            </p>
          </div>
          <div className="bg-[#F5FAFF] border border-[#D9E8F7] rounded-xl p-3.5">
            <p className="text-[11px] font-bold text-[#526A84]">মোট জমা দিয়েছেন</p>
            <p className="text-2xl font-extrabold font-mono-num text-[#1472D6] mt-0.5">
              ৳{vaultTotalFunded}
            </p>
          </div>
          <div className="bg-[#F5FAFF] border border-[#D9E8F7] rounded-xl p-3.5">
            <p className="text-[11px] font-bold text-[#526A84]">অটো পেমেন্ট দেওয়া হয়েছে</p>
            <p className="text-2xl font-extrabold font-mono-num text-[#0B2A4A] mt-0.5">
              ৳{vaultTotalPaidOut}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {[100, 200, 500, 1000].map((preset) => (
            <button
              key={preset}
              type="button"
              disabled={vaultBusy || isProcessing || !onUpdateGiveawayVault}
              onClick={() => void handleVaultAction('add', { amount: preset })}
              className="px-3.5 py-2 rounded-xl bg-[#EEF6FE] hover:bg-[#DCEBFC] text-[#1472D6] border border-[#CFE3F9] text-xs font-extrabold cursor-pointer transition-colors disabled:opacity-50"
            >
              +৳{preset} যোগ করুন
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
          <div className="flex items-center gap-2">
            <input
              type="number"
              min={1}
              max={1000000}
              value={vaultAmountInput}
              onChange={(e) => setVaultAmountInput(e.target.value)}
              placeholder="টাকার পরিমাণ"
              className="flex-1 min-w-0 px-3 py-2.5 rounded-xl border border-[#CFE3F9] text-sm font-bold font-mono-num text-[#0B2A4A] focus:outline-none focus:ring-2 focus:ring-[#1472D6]/25"
            />
            <button
              type="button"
              disabled={vaultBusy || isProcessing || !onUpdateGiveawayVault}
              onClick={() => {
                const amt = Math.round(Number(vaultAmountInput) || 0);
                if (amt > 0) void handleVaultAction('add', { amount: amt });
              }}
              className="px-4 py-2.5 rounded-xl bg-[#0F8A4D] hover:bg-[#0B6F3D] text-white text-xs font-extrabold cursor-pointer disabled:opacity-50 whitespace-nowrap"
            >
              যোগ করুন
            </button>
            <button
              type="button"
              disabled={vaultBusy || isProcessing || !onUpdateGiveawayVault || vaultBalance <= 0}
              onClick={() => {
                const amt = Math.round(Number(vaultAmountInput) || 0);
                if (amt > 0) void handleVaultAction('withdraw', { amount: amt });
              }}
              className="px-3.5 py-2.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-[#B45309] border border-amber-200 text-xs font-extrabold cursor-pointer disabled:opacity-50 whitespace-nowrap"
            >
              তুলে নিন
            </button>
          </div>

          <div className="flex items-center gap-2">
            <label className="text-[11px] font-bold text-[#526A84] shrink-0">
              একবারে সর্বোচ্চ পুরস্কার (৳):
            </label>
            <input
              type="number"
              min={1}
              max={10000}
              value={vaultMaxPrizeInput}
              onChange={(e) => setVaultMaxPrizeInput(e.target.value)}
              className="w-24 px-3 py-2.5 rounded-xl border border-[#CFE3F9] text-sm font-bold font-mono-num text-[#0B2A4A] focus:outline-none focus:ring-2 focus:ring-[#1472D6]/25"
            />
            <button
              type="button"
              disabled={vaultBusy || isProcessing || !onUpdateGiveawayVault}
              onClick={() =>
                void handleVaultAction('settings', {
                  enabled: vaultEnabled,
                  maxSinglePrize: Math.max(
                    1,
                    Math.min(10000, Math.round(Number(vaultMaxPrizeInput) || 100))
                  ),
                })
              }
              className="px-3.5 py-2.5 rounded-xl bg-[#1472D6] hover:bg-[#0E5CB5] text-white text-xs font-extrabold cursor-pointer disabled:opacity-50 whitespace-nowrap"
            >
              লিমিট সেভ
            </button>
          </div>
        </div>
      </div>

      {/* 3-Mode Game Selector */}
      <div className="bg-white border border-[#D9E8F7] rounded-2xl p-4 shadow-xs space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm sm:text-base font-extrabold text-[#0B2A4A]">
              গিভঅ্যাওয়ে ও প্রফিট-প্রোটেক্টেড মিনি-গেমস (৩টি মোড)
            </h2>
            <p className="text-xs text-[#526A84]">
              যে গেমটি সেটআপ বা চালু/বন্ধ করতে চান সেটি নির্বাচন করুন। প্রতিটি গেমের সাইকেল ও লাভ আলাদাভাবে হিসাব হয়।
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={saving || isProcessing}
              onClick={() => void handleEnableAllGames()}
              className="px-3.5 py-1.5 rounded-lg bg-[#0F8A4D] hover:bg-[#0B6F3D] disabled:opacity-60 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Power className="w-3.5 h-3.5" />
              সব ৩টি গেম চালু ও সেভ করুন
            </button>
            <button
              type="button"
              onClick={() => void fetchCycleStats()}
              className="px-3 py-1.5 rounded-lg bg-[#EEF6FE] text-[#1472D6] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingStats ? 'animate-spin' : ''}`} />
              রিফ্রেশ
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          {MODE_ORDER.map((mode) => {
            const cfg = spinConfigs[mode] || DEFAULT_SPIN_CONFIGS[mode];
            const meta = SPIN_MODE_META[mode];
            const modeStat = statsByMode?.[mode];
            const selected = activeConfigId === mode;

            return (
              <button
                key={mode}
                type="button"
                onClick={() => {
                  setActiveConfigId(mode);
                  setPanelMsg(null);
                }}
                className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer ${
                  selected
                    ? 'bg-[#EEF6FE] border-[#1472D6] ring-2 ring-[#1472D6]/20'
                    : 'bg-[#F5FAFF] border-[#D9E8F7] hover:bg-white'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <div
                      className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                        selected
                          ? 'bg-[#1472D6] text-white'
                          : 'bg-white border border-[#CFE3F9] text-[#1472D6]'
                      }`}
                    >
                      {renderModeIcon(mode, 'w-4 h-4')}
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-extrabold text-[#0B2A4A] truncate">
                        {meta.name}
                      </p>
                      <p className="text-[10px] text-[#526A84] truncate">
                        ফি ৳{cfg.spinCost} · {cfg.targetSpinsPerCycle} প্লে/সাইকেল
                      </p>
                    </div>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-md text-[10px] font-extrabold shrink-0 ${
                      cfg.enabled
                        ? 'bg-emerald-100 text-[#0F8A4D]'
                        : 'bg-slate-200 text-slate-600'
                    }`}
                  >
                    {cfg.enabled ? 'চালু' : 'বন্ধ'}
                  </span>
                </div>

                {modeStat && (
                  <div className="mt-2.5 pt-2 border-t border-[#D9E8F7]/80 flex items-center justify-between text-[11px]">
                    <span className="text-[#526A84] font-mono-num">
                      প্লে: {modeStat.spinsInCycle}/{modeStat.targetSpinsPerCycle}
                    </span>
                    <span
                      className={`font-mono-num font-extrabold ${
                        modeStat.netProfitInCycle >= 0 ? 'text-[#0F8A4D]' : 'text-red-600'
                      }`}
                    >
                      লাভ: {modeStat.netProfitInCycle >= 0 ? '+' : ''}৳
                      {modeStat.netProfitInCycle}
                    </span>
                  </div>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Top Control & Live Cycle Profit Card for Active Mode */}
      <div className="bg-white border border-[#D9E8F7] rounded-2xl p-5 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div
              className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${
                enabled
                  ? 'bg-emerald-50 border border-emerald-200 text-[#0F8A4D]'
                  : 'bg-[#EEF6FE] border border-[#CFE3F9] text-[#1472D6]'
              }`}
            >
              {renderModeIcon(activeConfigId, 'w-6 h-6')}
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-extrabold text-[#0B2A4A]">
                {activeMeta.name} — ৭০% পুল / ৩০% নিশ্চিত লাভ (৳0 ইনভেস্ট)
              </h2>
              <p className="text-xs text-[#526A84] mt-0.5">
                প্রতি খেলার ৭০% জমা হয় শেয়ারড প্রাইজ পুলে এবং ৩০% আপনার লকড লাভ। শুধু নগদ ওয়ালেট ক্যাশ — পুলে টাকা থাকলেই সাথে সাথে বিজয়ীর ওয়ালেটে অটো যোগ হবে!
              </p>
              <div className="mt-2 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-bold border bg-white border-[#D9E8F7]">
                <span
                  className={`w-2 h-2 rounded-full ${
                    vaultAutoReady || stats?.autoCreditEnabled ? 'bg-[#0F8A4D]' : 'bg-amber-500'
                  }`}
                />
                {vaultAutoReady
                  ? `অটো ওয়ালেট পেমেন্ট চালু আছে (প্রাইজ ফান্ডে ৳${vaultBalance} বাকি)`
                  : stats?.autoCreditEnabled
                    ? 'অটো ওয়ালেট পেমেন্ট চালু আছে (সার্ভার পুল সক্রিয়)'
                    : 'অটো পেমেন্ট চালু করতে উপরে প্রাইজ মানি ফান্ডে টাকা যোগ করে চালু করুন'}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={saving || isProcessing}
              onClick={() => void handleToggleEnable()}
              className={`min-h-[42px] px-4 rounded-xl text-xs font-extrabold inline-flex items-center gap-2 cursor-pointer transition-colors ${
                enabled
                  ? 'bg-[#0F8A4D] hover:bg-[#0B6F3D] text-white'
                  : 'bg-amber-100 hover:bg-amber-200 text-[#B45309] border border-amber-300'
              }`}
            >
              <Power className="w-4 h-4" />
              {enabled ? `${activeMeta.name} চালু (বন্ধ করুন)` : `${activeMeta.name} বন্ধ (চালু করুন)`}
            </button>

            <button
              type="button"
              disabled={resettingCycle || !adminSessionToken}
              onClick={() => void handleResetCycle()}
              className="min-h-[42px] px-3.5 rounded-xl bg-[#EEF6FE] hover:bg-[#DFEEFD] border border-[#CFE3F9] text-[#1472D6] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              {resettingCycle ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <RotateCcw className="w-4 h-4" />
              )}
              নতুন সাইকেল শুরু করুন
            </button>
          </div>
        </div>

        {panelMsg && (
          <div className="p-3 rounded-xl bg-[#EEF6FE] border border-[#CFE3F9] text-xs font-bold text-[#0B2A4A]">
            {panelMsg}
          </div>
        )}

        {/* Live Real Prize Pool & 30% Locked Profit Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 pt-1">
          <div className="bg-[#EEF6FE] border border-[#CFE3F9] rounded-xl p-3.5">
            <span className="text-[11px] font-semibold text-[#1472D6]">
              শেয়ারড প্রাইজ পুল (৭০% · ৩ গেম)
            </span>
            <p className="mt-1 text-lg font-extrabold text-[#0B2A4A] font-mono-num">
              ৳{(stats?.poolBalance ?? 0).toLocaleString()}
            </p>
            <span className="text-[11px] text-[#526A84] font-mono-num">
              Cycle #{stats?.cycleNumber ?? 1} · {stats?.spinsInCycle ?? 0}/{stats?.targetSpinsPerCycle ?? parsedTarget} খেলা
            </span>
          </div>

          <div className="bg-[#F5FAFF] border border-[#D9E8F7] rounded-xl p-3.5">
            <span className="text-[11px] font-semibold text-[#526A84]">
              মোট আয় (খেলার ফি)
            </span>
            <p className="mt-1 text-lg font-extrabold text-[#1472D6] font-mono-num">
              ৳{(stats?.revenueInCycle ?? 0).toLocaleString()}
            </p>
            <span className="text-[11px] text-[#526A84] font-mono-num">
              ৳0 ইনভেস্ট · ফি ৳{parsedCost}
            </span>
          </div>

          <div className="bg-[#F5FAFF] border border-[#D9E8F7] rounded-xl p-3.5">
            <span className="text-[11px] font-semibold text-[#526A84]">
              মোট পুরস্কার দেওয়া হয়েছে
            </span>
            <p className="mt-1 text-lg font-extrabold text-[#B45309] font-mono-num">
              ৳{(stats?.prizeCostInCycle ?? 0).toLocaleString()}
            </p>
            <span className="text-[11px] text-[#526A84]">
              {pendingWinnersCount > 0
                ? `${pendingWinnersCount} টি পুরোনো পেন্ডিং`
                : 'সব অটো পেমেন্ট সম্পন্ন'}
            </span>
          </div>

          <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3.5">
            <span className="text-[11px] font-semibold text-[#0B6F3D] flex items-center gap-1">
              <TrendingUp className="w-3.5 h-3.5" />
              মোট লকড লাভ (৩০%)
            </span>
            <p className="mt-1 text-lg font-extrabold font-mono-num text-[#0F8A4D]">
              +৳{(stats?.lockedProfit ?? stats?.netProfitInCycle ?? 0).toLocaleString()}
            </p>
            <span className="text-[11px] text-[#0B6F3D]">
              কখনোই লস হবে না (সুরক্ষিত)
            </span>
          </div>
        </div>
      </div>

      {/* Config Form + Profit Preview Calculator */}
      <form onSubmit={handleSaveForm} className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left: Settings & Prize Slots */}
        <div className="lg:col-span-8 bg-white border border-[#D9E8F7] rounded-2xl p-5 shadow-xs space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm sm:text-base font-extrabold text-[#0B2A4A]">
              {activeMeta.name} ফি, সাইকেল ও প্রাইজ স্লট সেটিংস
            </h3>
            <button
              type="button"
              onClick={handleApplyProfitPreset}
              className="px-3 py-1.5 rounded-lg bg-[#EEF6FE] hover:bg-[#DFEEFD] text-[#1472D6] text-xs font-bold cursor-pointer"
            >
              {activeMeta.name} প্রফিট প্রিসেট বসান
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-[#0B2A4A] mb-1.5">
                শিরোনাম
              </label>
              <input
                type="text"
                required
                maxLength={80}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full min-h-[42px] px-3 rounded-xl bg-[#F5FAFF] border border-[#D9E8F7] text-sm font-bold text-[#0B2A4A]"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#0B2A4A] mb-1.5">
                সাবটাইটেল / বিবরণ
              </label>
              <input
                type="text"
                maxLength={180}
                value={subtitle}
                onChange={(e) => setSubtitle(e.target.value)}
                className="w-full min-h-[42px] px-3 rounded-xl bg-[#F5FAFF] border border-[#D9E8F7] text-xs font-semibold text-[#0B2A4A]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-[#0B2A4A] mb-1.5">
                প্রতি খেলার ফি (৳)
              </label>
              <input
                type="number"
                min={1}
                max={500}
                required
                value={spinCost}
                onChange={(e) => setSpinCost(e.target.value)}
                className="w-full min-h-[42px] px-3 rounded-xl bg-[#F5FAFF] border border-[#D9E8F7] font-mono-num text-sm font-extrabold text-[#1472D6]"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#0B2A4A] mb-1.5">
                প্রতি সাইকেলে মোট প্লে সংখ্যা (যেমন: 40 বা 50 জন)
              </label>
              <input
                type="number"
                min={10}
                max={1000}
                required
                value={targetSpins}
                onChange={(e) => setTargetSpins(e.target.value)}
                className="w-full min-h-[42px] px-3 rounded-xl bg-[#F5FAFF] border border-[#D9E8F7] font-mono-num text-sm font-extrabold text-[#0B2A4A]"
              />
            </div>
          </div>

          {/* Prize Slots Editor */}
          <div className="space-y-3 pt-2 border-t border-[#EEF6FE]">
            <div className="flex items-center justify-between">
              <p className="text-xs sm:text-sm font-extrabold text-[#0B2A4A]">
                প্রাইজ স্লট ও বিজয়ী সংখ্যা ({prizes.length}/8)
              </p>
              {prizes.length < 8 && (
                <button
                  type="button"
                  onClick={addPrizeSlot}
                  className="px-3 py-1.5 rounded-lg bg-[#1472D6] text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  স্লট যোগ করুন
                </button>
              )}
            </div>

            <div className="space-y-2.5">
              {prizes.map((slot, idx) => (
                <div
                  key={slot.id}
                  className="p-3 rounded-xl bg-[#F5FAFF] border border-[#D9E8F7] grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-center"
                >
                  <div className="sm:col-span-4 flex items-center gap-2">
                    <input
                      type="color"
                      aria-label={`Color for slot ${idx + 1}`}
                      value={slot.color}
                      onChange={(e) => updatePrize(idx, { color: e.target.value })}
                      className="w-8 h-8 rounded-lg border border-[#CFE3F9] cursor-pointer shrink-0 bg-white p-0.5"
                    />
                    <input
                      type="text"
                      required
                      maxLength={80}
                      value={slot.label}
                      onChange={(e) => updatePrize(idx, { label: e.target.value })}
                      placeholder="প্রাইজের নাম"
                      className="w-full min-h-[38px] px-2.5 rounded-lg bg-white border border-[#D9E8F7] text-xs font-bold text-[#0B2A4A]"
                    />
                  </div>

                  <div className="sm:col-span-3">
                    <select
                      value={slot.type}
                      onChange={(e) =>
                        updatePrize(idx, { type: e.target.value as SpinPrizeType })
                      }
                      className="w-full min-h-[38px] px-2 rounded-lg bg-white border border-[#D9E8F7] text-xs font-bold text-[#0B2A4A]"
                    >
                      <option value="wallet">Wallet Bonus (৳)</option>
                      <option value="giveaway">Giveaway Gift</option>
                      <option value="empty">Empty (আবার চেষ্টা)</option>
                    </select>
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-[10px] text-[#526A84] mb-0.5">
                      মূল্য (৳)
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={50000}
                      disabled={slot.type === 'empty'}
                      value={slot.type === 'empty' ? 0 : slot.cashValue}
                      onChange={(e) =>
                        updatePrize(idx, {
                          cashValue: Math.max(0, Number(e.target.value) || 0),
                        })
                      }
                      className="w-full min-h-[36px] px-2 rounded-lg bg-white border border-[#D9E8F7] font-mono-num text-xs font-bold text-[#0B2A4A] disabled:opacity-50"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-[10px] text-[#526A84] mb-0.5">
                      কয়জন জিতবে
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={1000}
                      value={slot.maxWinnersPerCycle}
                      onChange={(e) =>
                        updatePrize(idx, {
                          maxWinnersPerCycle: Math.max(
                            0,
                            Math.floor(Number(e.target.value) || 0)
                          ),
                        })
                      }
                      className="w-full min-h-[36px] px-2 rounded-lg bg-white border border-[#D9E8F7] font-mono-num text-xs font-bold text-[#0B2A4A]"
                    />
                  </div>

                  <div className="sm:col-span-1 flex justify-end">
                    <button
                      type="button"
                      disabled={prizes.length <= 2}
                      onClick={() => removePrizeSlot(idx)}
                      aria-label={`Remove slot ${idx + 1}`}
                      className="p-2 rounded-lg text-red-600 hover:bg-red-50 disabled:opacity-30 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <button
            type="submit"
            disabled={saving || isProcessing}
            className="min-h-[46px] px-6 rounded-xl bg-[#1472D6] hover:bg-[#0E5CB5] disabled:opacity-60 text-white text-sm font-bold inline-flex items-center gap-2 cursor-pointer"
          >
            {saving ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Save className="w-4 h-4" />
            )}
            {activeMeta.name} সেটিংস সেভ করুন
          </button>
        </div>

        {/* Right: Live Profit Preview Calculator */}
        <div className="lg:col-span-4 space-y-4">
          <div className="bg-white border border-[#D9E8F7] rounded-2xl p-5 shadow-xs space-y-4 sticky top-20">
            <div className="flex items-center gap-2">
              <div className="w-9 h-9 rounded-xl bg-[#EEF6FE] text-[#1472D6] flex items-center justify-center">
                <Calculator className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-extrabold text-[#0B2A4A]">
                  লাইভ লাভ ক্যালকুলেটর ({activeMeta.name})
                </h3>
                <p className="text-[11px] text-[#526A84]">
                  {parsedTarget} জন খেললে নিশ্চিত হিসাব
                </p>
              </div>
            </div>

            <div className="space-y-2.5 text-xs bg-[#F5FAFF] border border-[#D9E8F7] rounded-xl p-4">
              <div className="flex items-center justify-between">
                <span className="text-[#526A84]">
                  মোট আয় ({parsedTarget} × ৳{parsedCost})
                </span>
                <span className="font-mono-num font-extrabold text-[#1472D6]">
                  ৳{calculator.totalRevenue.toLocaleString()}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#526A84]">সর্বোচ্চ প্রাইজ খরচ</span>
                <span className="font-mono-num font-extrabold text-[#B45309]">
                  -৳{calculator.totalPrizeCost.toLocaleString()}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#526A84]">মোট প্রাইজ স্লট</span>
                <span className="font-mono-num font-bold text-[#0B2A4A]">
                  {calculator.totalWinnerSlots} জন
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#526A84]">কাস্টমার জিরো-প্রাইজ স্লট</span>
                <span className="font-mono-num font-bold text-[#64748B]">
                  {calculator.emptySlots} জন
                </span>
              </div>

              <div className="pt-2.5 border-t border-[#D9E8F7] flex items-center justify-between">
                <span className="font-extrabold text-[#0B2A4A]">
                  অ্যাডমিনের নিশ্চিত লাভ
                </span>
                <span
                  className={`font-mono-num text-base font-black ${
                    calculator.netProfit > 0 ? 'text-[#0F8A4D]' : 'text-red-600'
                  }`}
                >
                  {calculator.netProfit >= 0 ? '+' : ''}৳
                  {calculator.netProfit.toLocaleString()} ({calculator.marginPct}%)
                </span>
              </div>
            </div>

            {calculator.isZeroLossForCustomer && (
              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-[#0B6F3D] font-semibold">
                নো-লস ক্যাশব্যাক মোড: প্রতিটি কাস্টমারই কমপক্ষে ৳{calculator.minGuaranteedPrize} ফেরত/বোনাস পাবে, কেউ খালি হাতে ফিরবে না — তবুও আপনার লাভ থাকছে +৳{calculator.netProfit.toLocaleString()}!
              </div>
            )}

            {(calculator.netProfit <= 0 || calculator.overbooked) && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 font-semibold flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>
                  {calculator.overbooked
                    ? `সতর্কতা: উইনার স্লট (${calculator.totalWinnerSlots}) মোট খেলার (${parsedTarget}) চেয়ে বেশি হয়ে গেছে!`
                    : 'সতর্কতা: প্রাইজ বাজেট কমান অথবা ফি/সংখ্যা বাড়ান যাতে আপনার নিট লাভ পজিটিভ থাকে।'}
                </span>
              </div>
            )}

            <p className="text-[11px] text-[#526A84] leading-relaxed">
              সার্ভার সাইকেল প্রোটেকশন: শুরুর দিকেই বড় প্রাইজ উঠে যেন আপনার লস না হয়, সেজন্য প্রথম ৬৫% খেলায় জমাকৃত আয়ের বেশি প্রাইজ কখনোই ড্র হবে না।
            </p>
          </div>
        </div>
      </form>

      {/* Winners Fulfillment Queue across all modes */}
      <div className="bg-white border border-[#D9E8F7] rounded-2xl shadow-xs overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-[#EEF6FE] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-sm sm:text-base font-extrabold text-[#0B2A4A] flex items-center gap-2">
              <Trophy className="w-4 h-4 text-[#D97706]" />
              <span>বিজয়ী ও ক্যাশব্যাক ডেলিভারি ({winners.length})</span>
            </h3>
            <p className="text-xs text-[#526A84]">
              এখান থেকে ১ ক্লিকে বিজয়ীর ওয়ালেটে টাকা যোগ করুন বা গিফট ডেলিভার্ড মার্ক করুন।
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {onFulfillAllPendingSpins && pendingWalletSpins.length > 0 && (
              confirmPayAll ? (
                <div className="inline-flex items-center gap-1.5 bg-emerald-50 border border-emerald-200 rounded-xl px-2.5 py-1">
                  <span className="text-[11px] font-bold text-[#065F46]">
                    {pendingWalletSpins.length} জন/খেলায় ৳{pendingWalletTotal} পাঠাবেন?
                  </span>
                  <button
                    type="button"
                    disabled={isProcessing}
                    onClick={() => {
                      setConfirmPayAll(false);
                      void onFulfillAllPendingSpins(pendingWalletSpins);
                    }}
                    className="min-h-[28px] px-2.5 rounded-lg bg-[#0F8A4D] text-white text-[11px] font-bold cursor-pointer"
                  >
                    নিশ্চিত
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmPayAll(false)}
                    className="min-h-[28px] px-2 rounded-lg text-[11px] font-bold text-[#526A84] cursor-pointer"
                  >
                    না
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={isProcessing}
                  onClick={() => setConfirmPayAll(true)}
                  className="min-h-[34px] px-3 rounded-xl bg-[#0F8A4D] hover:bg-[#0B6F3D] disabled:opacity-60 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer shadow-xs"
                >
                  <Wallet className="w-3.5 h-3.5" />
                  সব পেন্ডিং দিন ({pendingWalletSpins.length}টি · ৳{pendingWalletTotal})
                </button>
              )
            )}

            <select
              aria-label="Filter winners by game mode"
              value={winnerModeFilter}
              onChange={(e) =>
                setWinnerModeFilter(e.target.value as 'all' | SpinConfigId)
              }
              className="min-h-[34px] px-2.5 rounded-xl bg-[#F5FAFF] border border-[#D9E8F7] text-xs font-bold text-[#0B2A4A]"
            >
              <option value="all">সব গেম</option>
              <option value="main">লাকি স্পিন</option>
              <option value="mystery_box">মিস্ট্রি বক্স</option>
              <option value="scratch_card">স্ক্র্যাচ কার্ড</option>
            </select>

            <div className="inline-flex bg-[#EEF6FE] p-1 rounded-xl gap-1">
              {(
                [
                  ['all', 'সব'],
                  ['pending', `Pending (${pendingWinnersCount})`],
                  ['done', 'সম্পন্ন'],
                ] as const
              ).map(([tab, label]) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => {
                    setWinnerFilter(tab);
                    setConfirmClearWins(false);
                  }}
                  className={`px-3 py-1 rounded-lg text-xs font-bold cursor-pointer ${
                    winnerFilter === tab
                      ? 'bg-white text-[#1472D6] shadow-xs'
                      : 'text-[#526A84] hover:text-[#0B2A4A]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {onClearSpins && winners.length > 0 && (
              confirmClearWins ? (
                <div className="inline-flex items-center gap-1.5 bg-red-50 border border-red-200 rounded-xl px-2.5 py-1">
                  <span className="text-[11px] font-bold text-red-700">
                    {winners.length}টি রেকর্ড মুছবেন?
                  </span>
                  <button
                    type="button"
                    disabled={isProcessing}
                    onClick={async () => {
                      setConfirmClearWins(false);
                      await onClearSpins(winners.map((w) => w.id));
                    }}
                    className="min-h-[28px] px-2.5 rounded-lg bg-red-600 text-white text-[11px] font-bold cursor-pointer"
                  >
                    মুছুন
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmClearWins(false)}
                    className="min-h-[28px] px-2 rounded-lg text-[11px] font-bold text-[#526A84] cursor-pointer"
                  >
                    না
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={isProcessing}
                  onClick={() => setConfirmClearWins(true)}
                  className="min-h-[34px] px-3 rounded-xl border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  সব মুছুন ({winners.length})
                </button>
              )
            )}
          </div>
        </div>

        {winners.length === 0 ? (
          <div className="p-8 text-center text-xs sm:text-sm text-[#526A84]">
            এখনো কোনো প্রাইজ বিজয়ী নেই।
          </div>
        ) : (
          <div className="divide-y divide-[#EEF6FE]">
            {winners.map((win) => {
              const isPending = win.rewardStatus === 'pending';
              const isWalletPrize = win.prizeType === 'wallet';
              const modeName = SPIN_MODE_META[win.configId || 'main'].name;

              return (
                <div
                  key={win.id}
                  className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-extrabold text-[#0B2A4A]">
                        {win.userName}
                      </span>
                      <span className="px-2 py-0.5 rounded-md bg-[#EEF6FE] text-[#1472D6] text-[10px] font-bold">
                        {modeName}
                      </span>
                      <span className="text-xs font-bold text-[#0F8A4D]">
                        · {win.prizeLabel}
                      </span>
                      <span className="text-[11px] font-mono-num text-[#7E93A9]">
                        (Cycle #{win.cycleNumber})
                      </span>
                    </div>
                    <p className="text-[11px] text-[#526A84] font-mono-num">
                      মূল্য: ৳{win.prizeValue} · এন্ট্রি ফি: ৳{win.cost} ·{' '}
                      {formatDateTime(win.createdAt)}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {isPending ? (
                      <button
                        type="button"
                        disabled={isProcessing}
                        onClick={() =>
                          void onFulfillSpinReward(
                            win,
                            isWalletPrize ? 'credit' : 'deliver'
                          )
                        }
                        className="min-h-[38px] px-3.5 rounded-xl bg-[#0F8A4D] hover:bg-[#0B6F3D] disabled:opacity-60 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        {isWalletPrize ? (
                          <>
                            <Wallet className="w-3.5 h-3.5" />
                            ওয়ালেটে ৳{win.prizeValue} যোগ করুন
                          </>
                        ) : (
                          <>
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            ডেলিভার্ড মার্ক করুন
                          </>
                        )}
                      </button>
                    ) : (
                      <span className="px-3 py-1.5 rounded-lg bg-emerald-50 border border-emerald-200 text-[#0F8A4D] text-xs font-bold inline-flex items-center gap-1">
                        {win.rewardStatus === 'credited' ? (
                          <>
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Wallet Credited
                          </>
                        ) : win.rewardStatus === 'delivered' ? (
                          <>
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Delivered
                          </>
                        ) : (
                          <>
                            <Clock className="w-3.5 h-3.5" />
                            {win.rewardStatus}
                          </>
                        )}
                      </span>
                    )}
                    {onDeleteSpin && (
                      confirmDeleteWinId === win.id ? (
                        <div className="inline-flex items-center gap-1 bg-red-50 border border-red-200 rounded-lg px-2 py-0.5">
                          <button
                            type="button"
                            disabled={isProcessing || busyDeleteWinId === win.id}
                            onClick={async () => {
                              setBusyDeleteWinId(win.id);
                              setConfirmDeleteWinId(null);
                              try {
                                await onDeleteSpin(win.id);
                              } finally {
                                setBusyDeleteWinId(null);
                              }
                            }}
                            className="min-h-[28px] px-2 rounded bg-red-600 text-white text-[10px] font-bold cursor-pointer"
                          >
                            নিশ্চিত
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteWinId(null)}
                            className="min-h-[28px] px-1.5 text-[10px] font-bold text-[#526A84] cursor-pointer"
                          >
                            না
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          disabled={isProcessing || busyDeleteWinId === win.id}
                          onClick={() => setConfirmDeleteWinId(win.id)}
                          aria-label="প্রাইজ রেকর্ড মুছুন"
                          title="এই প্রাইজ রেকর্ডটি মুছে ফেলুন"
                          className="min-w-[36px] min-h-[36px] rounded-xl border border-red-200 bg-red-50 hover:bg-red-100 text-red-600 flex items-center justify-center cursor-pointer disabled:opacity-50"
                        >
                          {busyDeleteWinId === win.id ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Trash2 className="w-3.5 h-3.5" />
                          )}
                        </button>
                      )
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
