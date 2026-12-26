import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Award,
  Box,
  CheckCircle2,
  Clock,
  Crown,
  Eraser,
  Gift,
  Loader2,
  PackageOpen,
  RotateCw,
  Sparkles,
  Ticket,
  Trophy,
  Volume2,
  VolumeX,
  Wallet,
} from 'lucide-react';
import { SPIN_MODE_META } from '../data/catalog';
import type { SpinConfig, SpinConfigId, SpinPrize, SpinRecord } from '../types';
import { GiveawayConfetti } from './GiveawayConfetti';
import {
  playBoxPop,
  playBoxRattle,
  playEmptyTone,
  playScratchSparkle,
  playScratchStart,
  playUiTap,
  playWheelStart,
  playWheelTick,
  playWinFanfare,
} from '../utils/gameAudio';

export interface SpinPlayOutcome {
  ok: boolean;
  winningIndex?: number;
  spin?: SpinRecord;
  error?: string;
}

interface SpinGiveawayViewProps {
  configs: Record<SpinConfigId, SpinConfig>;
  initialMode?: SpinConfigId;
  balance: number;
  isSignedIn: boolean;
  mySpins: SpinRecord[];
  recentWinners: SpinRecord[];
  onBack: () => void;
  onGoToAddMoney: () => void;
  onRequireSignIn: () => void;
  onPlaySpin: (configId: SpinConfigId) => Promise<SpinPlayOutcome>;
}

const MODE_ORDER: SpinConfigId[] = ['main', 'mystery_box', 'scratch_card'];
const WHEEL_BULB_COUNT = 16;

function describeArc(
  cx: number,
  cy: number,
  radius: number,
  startAngleDeg: number,
  endAngleDeg: number
): string {
  const startRad = ((startAngleDeg - 90) * Math.PI) / 180;
  const endRad = ((endAngleDeg - 90) * Math.PI) / 180;
  const x1 = cx + radius * Math.cos(startRad);
  const y1 = cy + radius * Math.sin(startRad);
  const x2 = cx + radius * Math.cos(endRad);
  const y2 = cy + radius * Math.sin(endRad);
  const largeArc = endAngleDeg - startAngleDeg <= 180 ? '0' : '1';
  return `M ${cx} ${cy} L ${x1} ${y1} A ${radius} ${radius} 0 ${largeArc} 1 ${x2} ${y2} Z`;
}

function toMillis(ts: unknown): number {
  if (!ts) return 0;
  if (ts instanceof Date) return ts.getTime();
  if (typeof ts === 'object' && ts !== null && 'seconds' in ts) {
    return (ts as { seconds: number }).seconds * 1000;
  }
  return 0;
}

function formatDate(ts: unknown): string {
  const ms = toMillis(ts);
  if (!ms) return 'এখনই';
  return new Date(ms).toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

function modeIcon(mode: SpinConfigId, className = 'w-4 h-4 shrink-0') {
  if (mode === 'mystery_box') return <Box className={className} />;
  if (mode === 'scratch_card') return <Ticket className={className} />;
  return <RotateCw className={className} />;
}

function getInitials(name: string): string {
  const clean = (name || '').trim();
  if (!clean) return 'U';
  const parts = clean.split(/\s+/);
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  return clean.slice(0, 2).toUpperCase();
}

function readMatrixRotationDeg(el: Element): number {
  const st = window.getComputedStyle(el);
  const tr = st.transform;
  if (!tr || tr === 'none') return 0;
  const match = tr.match(/matrix\(([^)]+)\)/);
  if (!match) return 0;
  const values = match[1].split(',').map((v) => parseFloat(v.trim()));
  if (values.length < 2 || Number.isNaN(values[0]) || Number.isNaN(values[1])) return 0;
  const deg = Math.atan2(values[1], values[0]) * (180 / Math.PI);
  return (deg + 360) % 360;
}

const BOX_THEMES = [
  {
    body: 'from-[#1D74DC] via-[#1472D6] to-[#0D4FA0]',
    lid: 'from-[#3B9BFF] to-[#1472D6]',
    ribbon: 'bg-[#FBBF24]',
    border: 'border-[#93C5FD]',
    labelText: 'text-white',
    subText: 'text-[#FEF08A]',
  },
  {
    body: 'from-[#0E64B5] via-[#0B4F91] to-[#083A6D]',
    lid: 'from-[#2884DE] to-[#0E64B5]',
    ribbon: 'bg-[#FCD34D]',
    border: 'border-[#7DD3FC]',
    labelText: 'text-white',
    subText: 'text-[#FEF08A]',
  },
  {
    body: 'from-[#F59E0B] via-[#D97706] to-[#B45309]',
    lid: 'from-[#FCD34D] to-[#F59E0B]',
    ribbon: 'bg-white',
    border: 'border-[#FDE68A]',
    labelText: 'text-[#0B2A4A]',
    subText: 'text-[#0B2A4A]',
  },
];

export const SpinGiveawayView: React.FC<SpinGiveawayViewProps> = ({
  configs,
  initialMode,
  balance,
  isSignedIn,
  mySpins,
  recentWinners,
  onBack,
  onGoToAddMoney,
  onRequireSignIn,
  onPlaySpin,
}) => {
  const firstEnabledMode = useMemo<SpinConfigId>(() => {
    if (initialMode && configs[initialMode]?.enabled) return initialMode;
    return MODE_ORDER.find((id) => configs[id]?.enabled) ?? initialMode ?? 'main';
  }, [configs, initialMode]);

  const [selectedMode, setSelectedMode] = useState<SpinConfigId>(firstEnabledMode);
  const [soundOn, setSoundOn] = useState(true);
  const soundOnRef = useRef(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [lastResult, setLastResult] = useState<(SpinRecord & { isDemo?: boolean }) | null>(null);

  useEffect(() => {
    soundOnRef.current = soundOn;
  }, [soundOn]);

  // Confetti celebration state
  const [confettiBurstKey, setConfettiBurstKey] = useState(0);
  const [confettiIntensity, setConfettiIntensity] = useState<'normal' | 'jackpot'>('normal');

  // Lucky Spin Wheel state
  const [wheelRotation, setWheelRotation] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [flapperKick, setFlapperKick] = useState(false);
  const settleTimerRef = useRef<number | null>(null);
  const flapperTimerRef = useRef<number | null>(null);
  const tickRafRef = useRef<number | null>(null);
  const wheelSvgRef = useRef<SVGSVGElement | null>(null);
  const gameStageRef = useRef<HTMLDivElement | null>(null);

  // Mystery Box state
  const [boxBusy, setBoxBusy] = useState(false);
  const [openingBoxIdx, setOpeningBoxIdx] = useState<number | null>(null);
  const [openedBoxIdx, setOpenedBoxIdx] = useState<number | null>(null);
  const [boxReveals, setBoxReveals] = useState<Array<{ label: string; isWon: boolean }> | null>(null);
  const boxTimerRef = useRef<number | null>(null);

  // Scratch Card state
  const [buyingCard, setBuyingCard] = useState(false);
  const [scratchCard, setScratchCard] = useState<(SpinRecord & { isDemo?: boolean }) | null>(null);
  const [scratchRevealed, setScratchRevealed] = useState(false);
  const [scratchPct, setScratchPct] = useState(0);
  const scratchCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const isDrawingRef = useRef(false);
  const scratchMoveCounterRef = useRef(0);

  useEffect(() => {
    if (initialMode) {
      setSelectedMode(initialMode);
    }
  }, [initialMode]);

  useEffect(() => {
    return () => {
      if (settleTimerRef.current) window.clearTimeout(settleTimerRef.current);
      if (boxTimerRef.current) window.clearTimeout(boxTimerRef.current);
      if (flapperTimerRef.current) window.clearTimeout(flapperTimerRef.current);
      if (tickRafRef.current) window.cancelAnimationFrame(tickRafRef.current);
    };
  }, []);

  const config = configs[selectedMode];
  const prizes = config.prizes;
  const sliceAngle = 360 / Math.max(1, prizes.length);
  const isBusy = spinning || boxBusy || buyingCard;

  const activeGiveawayPrizes = useMemo(
    () =>
      [...prizes]
        .filter((p) => p.type !== 'empty' && p.cashValue > 0)
        .sort((a, b) => b.cashValue - a.cashValue),
    [prizes]
  );

  // Hero Prize Pool overview computed from real enabled configs
  const prizePoolStats = useMemo(() => {
    const enabledConfigs = MODE_ORDER.map((id) => configs[id]).filter((c) => c?.enabled);
    const sourceConfigs = enabledConfigs.length > 0 ? enabledConfigs : MODE_ORDER.map((id) => configs[id]);
    let topPrize: SpinPrize | null = null;
    let totalPrizeItems = 0;
    let minCost = Infinity;

    for (const cfg of sourceConfigs) {
      if (!cfg) continue;
      if (cfg.spinCost < minCost) minCost = cfg.spinCost;
      for (const p of cfg.prizes) {
        if (p.type !== 'empty' && p.cashValue > 0) {
          totalPrizeItems += 1;
          if (!topPrize || p.cashValue > topPrize.cashValue) {
            topPrize = p;
          }
        }
      }
    }

    return {
      topPrize,
      totalPrizeItems,
      minCost: Number.isFinite(minCost) ? minCost : config.spinCost,
      enabledCount: enabledConfigs.length,
    };
  }, [configs, config.spinCost]);

  // Personal compact stats
  const myStats = useMemo(() => {
    const wins = mySpins.filter((s) => s.prizeValue > 0);
    const totalWon = wins.reduce((sum, s) => sum + (s.prizeValue || 0), 0);
    return {
      plays: mySpins.length,
      wins: wins.length,
      totalWon,
    };
  }, [mySpins]);

  const modeMaxPrize = activeGiveawayPrizes[0]?.cashValue ?? 0;

  // Trigger celebratory confetti + fanfare
  const celebrateOutcome = (record: SpinRecord & { isDemo?: boolean }) => {
    if (record.prizeValue > 0) {
      const isBig =
        !record.isDemo && (record.prizeValue >= 50 || (modeMaxPrize > 0 && record.prizeValue >= modeMaxPrize * 0.5));
      setConfettiIntensity(isBig ? 'jackpot' : 'normal');
      setConfettiBurstKey((k) => k + 1);
      playWinFanfare(soundOnRef.current, isBig);
    } else {
      playEmptyTone(soundOnRef.current);
    }
  };

  // Initialize high-DPI Gold-Silver Foil Canvas whenever a fresh scratchCard is created
  useEffect(() => {
    if (!scratchCard || scratchRevealed) return;
    const canvas = scratchCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    ctx.globalCompositeOperation = 'source-over';
    ctx.clearRect(0, 0, w, h);

    // Metallic royal-gold & silver foil gradient
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, '#FDE68A');
    grad.addColorStop(0.28, '#E2E8F0');
    grad.addColorStop(0.52, '#CBD5E1');
    grad.addColorStop(0.76, '#FCD34D');
    grad.addColorStop(1, '#94A3B8');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Crisp diagonal shimmer sheen bands
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 6;
    for (let x = -h; x < w + h; x += 48) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + h, h);
      ctx.stroke();
    }

    // Subtle inner dashed ticket border
    ctx.strokeStyle = 'rgba(11,42,74,0.28)';
    ctx.lineWidth = 3;
    ctx.setLineDash([12, 8]);
    ctx.strokeRect(18, 18, w - 36, h - 36);
    ctx.setLineDash([]);

    // Decorative corner sparkles
    const stars = [
      [56, 56],
      [w - 56, 56],
      [56, h - 56],
      [w - 56, h - 56],
    ];
    ctx.fillStyle = 'rgba(180,83,9,0.45)';
    for (const [sx, sy] of stars) {
      ctx.beginPath();
      ctx.arc(sx, sy, 5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Crisp Bengali & English prompt on foil (2x HiDPI scale)
    ctx.fillStyle = '#0B2A4A';
    ctx.font = '800 32px "Hind Siliguri", "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('এখানে আঙুল দিয়ে ঘষুন!', w / 2, h / 2 - 10);
    ctx.fillStyle = '#1E3A5F';
    ctx.font = '700 22px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('Scratch foil to reveal your prize', w / 2, h / 2 + 30);
  }, [scratchCard, scratchRevealed]);

  const handleModeSwitch = (mode: SpinConfigId) => {
    if (isBusy) return;
    playUiTap(soundOn);
    setSelectedMode(mode);
    setErrorMsg(null);
    setLastResult(null);
    setOpenedBoxIdx(null);
    setBoxReveals(null);
    setScratchCard(null);
    setScratchRevealed(false);
    setScratchPct(0);
  };

  const scrollToStage = () => {
    gameStageRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  // --- MODE 1: LUCKY SPIN WHEEL (Real + Demo) with real-time slice-crossing ticks ---
  const triggerWheelAnimation = (
    winningIndex: number,
    resultRecord: SpinRecord & { isDemo?: boolean }
  ) => {
    const targetSliceCenter = winningIndex * sliceAngle + sliceAngle / 2;
    const jitter = (Math.random() - 0.5) * (sliceAngle * 0.45);
    const desiredMod = (360 - ((targetSliceCenter + jitter) % 360) + 360) % 360;
    const currentMod = ((wheelRotation % 360) + 360) % 360;
    const delta = (desiredMod - currentMod + 360) % 360;
    const nextRotation = wheelRotation + 360 * 6 + delta;

    setWheelRotation(nextRotation);

    // Track actual slice boundaries passing the top flapper via computed transform angle
    if (tickRafRef.current) window.cancelAnimationFrame(tickRafRef.current);
    let lastSliceIdx = -1;
    let lastTickMs = 0;

    const watchTicks = () => {
      const el = wheelSvgRef.current;
      if (el) {
        const angle = readMatrixRotationDeg(el);
        const topSliceIdx = Math.floor(((360 - angle) % 360) / sliceAngle);
        const nowMs = performance.now();
        if (lastSliceIdx !== -1 && topSliceIdx !== lastSliceIdx && nowMs - lastTickMs > 42) {
          lastTickMs = nowMs;
          const pitch = 0.94 + Math.random() * 0.14;
          playWheelTick(soundOnRef.current, pitch);
          setFlapperKick(true);
          if (flapperTimerRef.current) window.clearTimeout(flapperTimerRef.current);
          flapperTimerRef.current = window.setTimeout(() => setFlapperKick(false), 75);
        }
        lastSliceIdx = topSliceIdx;
      }
      tickRafRef.current = window.requestAnimationFrame(watchTicks);
    };
    tickRafRef.current = window.requestAnimationFrame(watchTicks);

    if (settleTimerRef.current) window.clearTimeout(settleTimerRef.current);
    settleTimerRef.current = window.setTimeout(() => {
      if (tickRafRef.current) {
        window.cancelAnimationFrame(tickRafRef.current);
        tickRafRef.current = null;
      }
      setFlapperKick(false);
      setSpinning(false);
      setLastResult(resultRecord);
      celebrateOutcome(resultRecord);
    }, 4500);
  };

  const handleDemoSpin = () => {
    if (isBusy || prizes.length === 0) return;
    setErrorMsg(null);
    setLastResult(null);
    setSpinning(true);
    playWheelStart(soundOn);
    const winIdx = Math.floor(Math.random() * prizes.length);
    const p = prizes[winIdx];
    triggerWheelAnimation(winIdx, {
      id: `demo_${Date.now()}`,
      configId: 'main',
      userId: 'demo',
      userName: 'Demo Player',
      cost: 0,
      prizeId: p.id,
      prizeLabel: p.label,
      prizeType: p.type,
      prizeValue: p.cashValue,
      rewardStatus: 'none',
      cycleNumber: 1,
      serverSig: 'demo',
      isDemo: true,
    });
  };

  const handleSpinClick = async () => {
    if (isBusy) return;
    setErrorMsg(null);

    if (!config.enabled) {
      setErrorMsg('গিভঅ্যাওয়ে স্পিন এখন বন্ধ আছে।');
      return;
    }
    if (!isSignedIn) {
      onRequireSignIn();
      return;
    }
    if (balance < config.spinCost) {
      setErrorMsg(
        `স্পিন করতে আপনার ওয়ালেটে কমপক্ষে ৳${config.spinCost} থাকতে হবে। আগে Add Money করুন (অথবা "ফ্রি ডেমো স্পিন" ব্যবহার করুন)।`
      );
      return;
    }

    setLastResult(null);
    setSpinning(true);
    playWheelStart(soundOn);

    const outcome = await onPlaySpin('main');
    if (!outcome.ok || typeof outcome.winningIndex !== 'number' || !outcome.spin) {
      setSpinning(false);
      if (outcome.error) setErrorMsg(outcome.error);
      return;
    }

    triggerWheelAnimation(outcome.winningIndex, outcome.spin);
  };

  // --- MODE 2: MYSTERY BOX ---
  const handlePickMysteryBox = async (boxIndex: number) => {
    if (isBusy) return;
    setErrorMsg(null);

    if (!config.enabled) {
      setErrorMsg('মিস্ট্রি বক্স গেমটি এখন বন্ধ আছে।');
      return;
    }
    if (!isSignedIn) {
      onRequireSignIn();
      return;
    }
    if (balance < config.spinCost) {
      setErrorMsg(
        `বক্স খুলতে আপনার ওয়ালেটে কমপক্ষে ৳${config.spinCost} থাকতে হবে। আগে Add Money করুন।`
      );
      return;
    }

    setLastResult(null);
    setOpenedBoxIdx(null);
    setBoxReveals(null);
    setBoxBusy(true);
    setOpeningBoxIdx(boxIndex);
    playBoxRattle(soundOn);

    const startedAt = Date.now();
    const outcome = await onPlaySpin('mystery_box');
    if (!outcome.ok || !outcome.spin) {
      setBoxBusy(false);
      setOpeningBoxIdx(null);
      if (outcome.error) setErrorMsg(outcome.error);
      return;
    }

    const won = outcome.spin;
    const otherPrizes: SpinPrize[] = prizes.filter((p) => p.id !== won.prizeId);
    const fallbackDecoys = otherPrizes.length > 0 ? otherPrizes : prizes;

    const reveals = [0, 1, 2].map((idx) => {
      if (idx === boxIndex) {
        return { label: won.prizeLabel, isWon: true };
      }
      const decoy = fallbackDecoys[(idx + boxIndex) % fallbackDecoys.length];
      return { label: decoy?.label || 'বোনাস বক্স', isWon: false };
    });

    const elapsed = Date.now() - startedAt;
    const remainingDelay = Math.max(450, 950 - elapsed);

    if (boxTimerRef.current) window.clearTimeout(boxTimerRef.current);
    boxTimerRef.current = window.setTimeout(() => {
      setBoxBusy(false);
      setOpeningBoxIdx(null);
      setOpenedBoxIdx(boxIndex);
      setBoxReveals(reveals);
      setLastResult(won);
      playBoxPop(soundOnRef.current);
      window.setTimeout(() => celebrateOutcome(won), 110);
    }, remainingDelay);
  };

  const handleDemoMysteryBox = () => {
    if (isBusy || prizes.length === 0) return;
    setErrorMsg(null);
    setLastResult(null);
    setOpenedBoxIdx(null);
    setBoxReveals(null);
    const boxIndex = Math.floor(Math.random() * 3);
    setBoxBusy(true);
    setOpeningBoxIdx(boxIndex);
    playBoxRattle(soundOn);
    const picked = prizes[Math.floor(Math.random() * prizes.length)];
    const otherPrizes: SpinPrize[] = prizes.filter((p) => p.id !== picked.id);
    const fallbackDecoys = otherPrizes.length > 0 ? otherPrizes : prizes;
    const reveals = [0, 1, 2].map((idx) => {
      if (idx === boxIndex) return { label: picked.label, isWon: true };
      const decoy = fallbackDecoys[(idx + boxIndex) % fallbackDecoys.length];
      return { label: decoy?.label || 'বোনাস বক্স', isWon: false };
    });

    const demoRecord: SpinRecord & { isDemo: boolean } = {
      id: `demo_${Date.now()}`,
      configId: 'mystery_box',
      userId: 'demo',
      userName: 'Demo Player',
      cost: 0,
      prizeId: picked.id,
      prizeLabel: picked.label,
      prizeType: picked.type,
      prizeValue: picked.cashValue,
      rewardStatus: 'none',
      cycleNumber: 1,
      serverSig: 'demo',
      isDemo: true,
    };

    if (boxTimerRef.current) window.clearTimeout(boxTimerRef.current);
    boxTimerRef.current = window.setTimeout(() => {
      setBoxBusy(false);
      setOpeningBoxIdx(null);
      setOpenedBoxIdx(boxIndex);
      setBoxReveals(reveals);
      setLastResult(demoRecord);
      playBoxPop(soundOnRef.current);
      window.setTimeout(() => celebrateOutcome(demoRecord), 110);
    }, 950);
  };

  // --- MODE 3: LUCKY SCRATCH CARD ---
  const handleDemoScratchCard = () => {
    if (isBusy || prizes.length === 0) return;
    setErrorMsg(null);
    setLastResult(null);
    setScratchRevealed(false);
    setScratchPct(0);
    playScratchStart(soundOn);
    const picked = prizes[Math.floor(Math.random() * prizes.length)];
    setScratchCard({
      id: `demo_${Date.now()}`,
      configId: 'scratch_card',
      userId: 'demo',
      userName: 'Demo Player',
      cost: 0,
      prizeId: picked.id,
      prizeLabel: picked.label,
      prizeType: picked.type,
      prizeValue: picked.cashValue,
      rewardStatus: 'none',
      cycleNumber: 1,
      serverSig: 'demo',
      isDemo: true,
    });
    scratchMoveCounterRef.current = 0;
  };

  const handleBuyScratchCard = async () => {
    if (isBusy) return;
    setErrorMsg(null);

    if (!config.enabled) {
      setErrorMsg('স্ক্র্যাচ কার্ড গেমটি এখন বন্ধ আছে।');
      return;
    }
    if (!isSignedIn) {
      onRequireSignIn();
      return;
    }
    if (balance < config.spinCost) {
      setErrorMsg(
        `কার্ড কিনতে আপনার ওয়ালেটে কমপক্ষে ৳${config.spinCost} থাকতে হবে। আগে Add Money করুন।`
      );
      return;
    }

    setLastResult(null);
    setScratchRevealed(false);
    setScratchPct(0);
    setBuyingCard(true);
    playScratchStart(soundOn);

    const outcome = await onPlaySpin('scratch_card');
    setBuyingCard(false);
    if (!outcome.ok || !outcome.spin) {
      if (outcome.error) setErrorMsg(outcome.error);
      return;
    }

    setScratchCard(outcome.spin);
    scratchMoveCounterRef.current = 0;
  };

  const revealScratchOutcome = (card: SpinRecord & { isDemo?: boolean }) => {
    if (scratchRevealed) return;
    setScratchRevealed(true);
    setScratchPct(100);
    setLastResult(card);
    celebrateOutcome(card);
  };

  const calculateClearedRatio = (canvas: HTMLCanvasElement): number => {
    const ctx = canvas.getContext('2d');
    if (!ctx) return 0;
    const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    let totalSampled = 0;
    let cleared = 0;
    for (let i = 3; i < data.length; i += 4 * 32) {
      totalSampled++;
      if (data[i] < 64) cleared++;
    }
    return totalSampled > 0 ? Math.round((cleared / totalSampled) * 100) : 0;
  };

  const scratchAtPoint = (clientX: number, clientY: number) => {
    const canvas = scratchCanvasRef.current;
    if (!canvas || !scratchCard || scratchRevealed) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    const x = (clientX - rect.left) * scaleX;
    const y = (clientY - rect.top) * scaleY;

    ctx.globalCompositeOperation = 'destination-out';
    ctx.beginPath();
    ctx.arc(x, y, 44, 0, Math.PI * 2);
    ctx.fill();

    playScratchSparkle(soundOn);

    scratchMoveCounterRef.current += 1;
    if (scratchMoveCounterRef.current % 5 === 0) {
      const ratio = calculateClearedRatio(canvas);
      setScratchPct(ratio);
      if (ratio >= 42) {
        revealScratchOutcome(scratchCard);
      }
    }
  };

  const enabledCount = prizePoolStats.enabledCount;

  // Duplicate real winners list for seamless scrolling ticker when >= 1 winner
  const tickerItems = useMemo(() => {
    if (recentWinners.length === 0) return [];
    const base = recentWinners.slice(0, 8);
    // Repeat base twice for continuous seamless loop
    return [...base, ...base];
  }, [recentWinners]);

  const wheelBulbs = useMemo(() => {
    return Array.from({ length: WHEEL_BULB_COUNT }, (_, idx) => {
      const angleRad = ((idx * 360) / WHEEL_BULB_COUNT - 90) * (Math.PI / 180);
      const left = 50 + Math.cos(angleRad) * 47.4;
      const top = 50 + Math.sin(angleRad) * 47.4;
      return { idx, left, top };
    });
  }, []);

  return (
    <div className="max-w-5xl mx-auto space-y-5 pb-12">
      {/* Celebration Confetti Overlay */}
      <GiveawayConfetti burstKey={confettiBurstKey} intensity={confettiIntensity} />

      {/* Top Utility Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="min-h-[40px] inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold text-[#1472D6] hover:text-[#0E5CB5] hover:underline cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          হোমে ফিরে যান
        </button>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={isSignedIn ? onGoToAddMoney : onRequireSignIn}
            className="min-h-[40px] px-3.5 py-2 rounded-xl bg-white border border-[#CFE3F9] hover:border-[#1472D6] text-xs font-bold text-[#0B2A4A] inline-flex items-center gap-2 font-mono-num transition-colors cursor-pointer"
          >
            <Wallet className="w-4 h-4 text-[#1472D6]" />
            <span>ব্যালেন্স: ৳{balance.toLocaleString()}</span>
            {isSignedIn && <span className="text-[#1472D6] font-extrabold">+ Add</span>}
          </button>
          <button
            type="button"
            onClick={() => {
              const next = !soundOn;
              setSoundOn(next);
              if (next) playUiTap(true);
            }}
            aria-label={soundOn ? 'Mute game sound' : 'Unmute game sound'}
            title={soundOn ? 'সাউন্ড বন্ধ করুন' : 'সাউন্ড চালু করুন'}
            className={`w-10 h-10 rounded-xl border flex items-center justify-center cursor-pointer transition-colors ${
              soundOn
                ? 'bg-[#FFFBEB] border-[#FCD34D] text-[#B45309] hover:bg-[#FEF3C7]'
                : 'bg-white border-[#CFE3F9] text-[#64748B] hover:bg-[#EEF6FE]'
            }`}
          >
            {soundOn ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* HERO: Big Prize Pool + Live Winner Highlight */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#0F52A3] via-[#1472D6] to-[#1E88E5] text-white shadow-lg border border-[#3B82F6]/40">
        {/* Subtle Gold Crown Top Accent Bar */}
        <div className="h-1.5 w-full bg-gradient-to-r from-[#F59E0B] via-[#FDE68A] to-[#F59E0B]" />

        {/* Ambient Soft Radial Highlight */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -left-24 w-72 h-72 rounded-full bg-[#FDE68A]/20 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 right-1/3 w-64 h-64 rounded-full bg-[#38BDF8]/25 blur-3xl"
        />

        <div className="relative p-5 sm:p-7 grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-6 items-center">
          {/* Left: Big Prize Pool Spotlight */}
          <div className="lg:col-span-7 space-y-4">
            <div className="flex items-start gap-3.5">
              <div className="w-13 h-13 sm:w-15 sm:h-15 rounded-2xl bg-gradient-to-br from-[#FDE68A] via-[#FBBF24] to-[#D97706] text-[#0B2A4A] flex items-center justify-center shrink-0 shadow-md giveaway-float-slow">
                <Trophy className="w-7 h-7 sm:w-8 sm:h-8" />
              </div>
              <div className="min-w-0 space-y-1">
                <p className="text-[11px] sm:text-xs font-bold tracking-wide text-[#FDE68A] uppercase">
                  BlueTopUp Giveaway Zone
                </p>
                <h1 className="text-2xl sm:text-3xl font-black tracking-tight leading-tight text-white">
                  খেলুন আর জিতে নিন দারুণ প্রাইজ!
                </h1>
                <p className="text-xs sm:text-sm text-[#DCEEFF] leading-relaxed max-w-lg">
                  লাকি স্পিন, মিস্ট্রি বক্স অথবা স্ক্র্যাচ কার্ড — পছন্দের গেম বেছে নিন, সাউন্ড ও কনফেটির আনন্দে আপনার ভাগ্য পরীক্ষা করুন।
                </p>
              </div>
            </div>

            {/* Clean Divider Metrics Row (Zero Pills!) */}
            <div className="grid grid-cols-3 gap-3 pt-3 border-t border-white/20">
              <div className="min-w-0">
                <p className="text-[11px] text-[#CFE4FA] font-medium">সেরা জ্যাকপট</p>
                <p className="text-sm sm:text-lg font-black text-[#FDE68A] font-mono-num truncate">
                  {prizePoolStats.topPrize ? `৳${prizePoolStats.topPrize.cashValue}+` : '—'}
                </p>
                <p className="text-[10px] sm:text-[11px] text-[#E6F2FF] truncate">
                  {prizePoolStats.topPrize?.label || 'শীঘ্রই আসছে'}
                </p>
              </div>
              <div className="min-w-0 border-l border-white/20 pl-3">
                <p className="text-[11px] text-[#CFE4FA] font-medium">মোট প্রাইজ</p>
                <p className="text-sm sm:text-lg font-black text-white font-mono-num">
                  {prizePoolStats.totalPrizeItems} টি
                </p>
                <p className="text-[10px] sm:text-[11px] text-[#E6F2FF]">
                  {enabledCount} টি গেমে চালু
                </p>
              </div>
              <div className="min-w-0 border-l border-white/20 pl-3">
                <p className="text-[11px] text-[#CFE4FA] font-medium">শুরু মাত্র</p>
                <p className="text-sm sm:text-lg font-black text-white font-mono-num">
                  ৳{prizePoolStats.minCost}
                </p>
                <p className="text-[10px] sm:text-[11px] text-[#E6F2FF]">
                  ফ্রি ডেমোও আছে
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={scrollToStage}
                className="min-h-[46px] px-6 rounded-xl bg-gradient-to-r from-[#FBBF24] to-[#F59E0B] hover:from-[#FCD34D] hover:to-[#D97706] text-[#0B2A4A] font-extrabold text-sm inline-flex items-center gap-2 shadow-md transition-all cursor-pointer"
              >
                <Sparkles className="w-4 h-4" />
                এখনই খেলুন
              </button>
              {isSignedIn && balance < config.spinCost && (
                <button
                  type="button"
                  onClick={onGoToAddMoney}
                  className="min-h-[46px] px-4 rounded-xl bg-white/15 hover:bg-white/25 border border-white/30 text-white font-bold text-xs sm:text-sm cursor-pointer transition-colors"
                >
                  + Add Money করুন
                </button>
              )}
            </div>
          </div>

          {/* Right: Embedded Crisp White Live Winner List */}
          <div className="lg:col-span-5 bg-white text-[#0B2A4A] rounded-2xl p-4 shadow-md border border-[#FDE68A]/70">
            <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[#E6F0FA]">
              <h2 className="text-sm font-extrabold text-[#0B2A4A] flex items-center gap-2">
                <Crown className="w-4 h-4 text-[#D97706]" />
                <span>সাম্প্রতিক বিজয়ীরা (Live)</span>
              </h2>
              <span className="text-[11px] font-bold text-[#0F8A4D] font-mono-num">
                {recentWinners.length > 0 ? `${recentWinners.length} জন` : 'Live'}
              </span>
            </div>

            {recentWinners.length === 0 ? (
              <div className="py-6 text-center space-y-2">
                <div className="w-11 h-11 rounded-2xl bg-[#EEF6FE] text-[#1472D6] mx-auto flex items-center justify-center">
                  <Award className="w-5 h-5" />
                </div>
                <p className="text-xs font-bold text-[#0B2A4A]">
                  প্রথম বিজয়ী হওয়ার সুযোগ আপনার!
                </p>
                <p className="text-[11px] text-[#526A84]">
                  গেম খেলে প্রাইজ জিতলেই আপনার নাম এখানে লাইভ দেখা যাবে।
                </p>
              </div>
            ) : (
              <div className="divide-y divide-[#EEF6FE] mt-1">
                {recentWinners.slice(0, 4).map((w, idx) => {
                  const gameName = SPIN_MODE_META[w.configId || 'main'].name;
                  const done = w.rewardStatus === 'credited' || w.rewardStatus === 'delivered';
                  return (
                    <div
                      key={w.id}
                      className="py-2.5 flex items-center justify-between gap-2.5 text-xs"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div
                          className={`w-8 h-8 rounded-xl flex items-center justify-center font-extrabold text-[11px] shrink-0 ${
                            idx === 0
                              ? 'bg-[#FEF3C7] text-[#B45309] border border-[#FCD34D]'
                              : 'bg-[#EEF6FE] text-[#1472D6]'
                          }`}
                        >
                          {getInitials(w.userName)}
                        </div>
                        <div className="min-w-0">
                          <p className="font-bold text-[#0B2A4A] truncate">
                            {w.userName}{' '}
                            <span className="font-normal text-[#526A84]">· {gameName}</span>
                          </p>
                          <p className="text-[11px] text-[#0F8A4D] font-bold truncate">
                            {w.prizeLabel}{' '}
                            <span className="font-normal text-[#64748B] font-mono-num">
                              · {formatDate(w.createdAt)}
                            </span>
                          </p>
                        </div>
                      </div>
                      <span
                        className={`shrink-0 inline-flex items-center gap-1 text-[11px] font-bold ${
                          done ? 'text-[#0F8A4D]' : 'text-[#B45309]'
                        }`}
                        title={
                          w.rewardStatus === 'credited'
                            ? 'Credited'
                            : w.rewardStatus === 'delivered'
                            ? 'Delivered'
                            : 'Pending'
                        }
                      >
                        {done ? (
                          <CheckCircle2 className="w-3.5 h-3.5" />
                        ) : (
                          <Clock className="w-3.5 h-3.5" />
                        )}
                        <span className="hidden sm:inline">
                          {w.rewardStatus === 'credited'
                            ? 'Credited'
                            : w.rewardStatus === 'delivered'
                            ? 'Delivered'
                            : 'Pending'}
                        </span>
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Seamless Live Winner Ticker Strip (only when real winners exist) */}
        {tickerItems.length > 0 && (
          <div className="border-t border-white/20 bg-[#0A3A75]/45 py-2 overflow-hidden">
            <div className="giveaway-ticker-track flex items-center gap-8 px-4 text-xs text-[#E8F4FF]">
              {tickerItems.map((w, i) => (
                <span key={`${w.id}_${i}`} className="inline-flex items-center gap-1.5 whitespace-nowrap">
                  <Sparkles className="w-3.5 h-3.5 text-[#FDE68A] shrink-0" />
                  <strong className="text-white">{w.userName}</strong>
                  <span className="text-[#B8D8FA]">জিতেছেন</span>
                  <strong className="text-[#FDE68A]">{w.prizeLabel}</strong>
                  <span className="text-[#93C5FD]">({SPIN_MODE_META[w.configId || 'main'].name})</span>
                </span>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* 3-Game Mode Selector Strip */}
      <div className="grid grid-cols-3 gap-2 sm:gap-3">
        {MODE_ORDER.map((modeId) => {
          const cfg = configs[modeId];
          const meta = SPIN_MODE_META[modeId];
          const active = selectedMode === modeId;
          return (
            <button
              key={modeId}
              type="button"
              disabled={isBusy}
              onClick={() => handleModeSwitch(modeId)}
              className={`min-h-[72px] p-2.5 sm:p-4 rounded-2xl border-2 text-left transition-all cursor-pointer disabled:opacity-60 flex flex-col justify-between ${
                active
                  ? 'bg-gradient-to-br from-[#1472D6] to-[#0E5CB5] border-[#FBBF24] text-white shadow-md'
                  : 'bg-white border-[#D9E8F7] text-[#0B2A4A] hover:border-[#60A5FA] hover:bg-[#F7FBFF]'
              }`}
            >
              <div className="flex items-center justify-between gap-1.5 w-full">
                <span className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-extrabold truncate">
                  {modeIcon(
                    modeId,
                    `w-4 h-4 shrink-0 ${active ? 'text-[#FDE68A]' : 'text-[#1472D6]'}`
                  )}
                  <span className="truncate">{meta.name}</span>
                </span>
                <span
                  className={`font-mono-num text-[11px] sm:text-xs font-extrabold shrink-0 ${
                    active ? 'text-[#FDE68A]' : 'text-[#B45309]'
                  }`}
                >
                  ৳{cfg.spinCost}
                </span>
              </div>
              <div className="flex items-center justify-between gap-1.5 mt-1.5">
                <span
                  className={`text-[10px] sm:text-[11px] truncate ${
                    active ? 'text-[#DCEEFF]' : 'text-[#526A84]'
                  }`}
                >
                  {meta.shortTag}
                </span>
                <span
                  className={`text-[10px] font-bold shrink-0 inline-flex items-center gap-1 ${
                    cfg.enabled
                      ? active
                        ? 'text-[#A7F3D0]'
                        : 'text-[#0F8A4D]'
                      : active
                      ? 'text-white/70'
                      : 'text-slate-400'
                  }`}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      cfg.enabled ? (active ? 'bg-[#6EE7B7]' : 'bg-[#10B981]') : 'bg-slate-300'
                    }`}
                  />
                  {cfg.enabled ? 'চালু' : 'বন্ধ'}
                </span>
              </div>
            </button>
          );
        })}
      </div>

      {/* Main Arena */}
      {!config.enabled ? (
        <div className="bg-white border border-[#D9E8F7] rounded-3xl p-8 text-center space-y-4 shadow-xs">
          <div className="w-16 h-16 rounded-2xl bg-[#EEF6FE] border border-[#CFE3F9] text-[#1472D6] mx-auto flex items-center justify-center">
            <Gift className="w-8 h-8" />
          </div>
          <h2 className="text-xl font-extrabold text-[#0B2A4A]">{config.title}</h2>
          <p className="text-sm text-[#526A84] max-w-md mx-auto leading-relaxed">
            {enabledCount > 0
              ? 'এই গেমটি এই মুহূর্তে বন্ধ রয়েছে। উপরের চালু থাকা অন্য গিভঅ্যাওয়ে গেমটি খেলুন অথবা অ্যাডমিন চালু করা পর্যন্ত অপেক্ষা করুন!'
              : 'সকল গিভঅ্যাওয়ে গেম এই মুহূর্তে বন্ধ রয়েছে। অ্যাডমিন নতুন গিভঅ্যাওয়ে চালু করলে আপনি এখান থেকে প্রাইজ জিততে পারবেন!'}
          </p>
          <button
            type="button"
            onClick={onBack}
            className="min-h-[44px] px-6 rounded-xl bg-[#1472D6] hover:bg-[#0E5CB5] text-white text-sm font-bold cursor-pointer"
          >
            হোম পেজে যান
          </button>
        </div>
      ) : (
        <div ref={gameStageRef} className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start scroll-mt-4">
          {/* Left: Interactive Game Stage (Blue-White + Golden Frame) */}
          <div className="lg:col-span-7 relative overflow-hidden bg-gradient-to-b from-white via-[#F5FAFF] to-[#E8F3FE] border-2 border-[#CFE3F9] rounded-3xl p-5 sm:p-7 flex flex-col items-center justify-between shadow-md">
            {/* Subtle Gold Hairline Accent */}
            <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-[#1472D6] via-[#FBBF24] to-[#1472D6]" />

            <div className="text-center space-y-1.5 pt-1">
              <h2 className="text-xl sm:text-2xl font-black tracking-tight text-[#0B2A4A]">
                {config.title}
              </h2>
              <p className="text-xs sm:text-sm text-[#526A84] max-w-md mx-auto leading-relaxed">
                {config.subtitle}
              </p>
              <p className="text-xs font-bold text-[#1472D6] pt-0.5 font-mono-num">
                ফি: ৳{config.spinCost}
                {modeMaxPrize > 0 ? ` · সর্বোচ্চ প্রাইজ: ৳${modeMaxPrize}` : ''}
                {` · ${SPIN_MODE_META[selectedMode].shortTag}`}
              </p>
            </div>

            {/* STAGE A: ENHANCED LUCKY SPIN WHEEL */}
            {selectedMode === 'main' && (
              <div className="relative my-7 w-[280px] h-[280px] sm:w-[344px] sm:h-[344px] select-none">
                {/* Soft radial backdrop glow behind wheel */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -inset-4 rounded-full bg-gradient-to-br from-[#FDE68A]/35 via-transparent to-[#60A5FA]/30 blur-xl"
                />

                {/* Animated Top Pointer Flapper */}
                <div
                  aria-hidden="true"
                  className="absolute -top-3.5 left-1/2 z-30 origin-top transition-transform duration-75 ease-out"
                  style={{
                    transform: `translateX(-50%) rotate(${flapperKick ? -22 : 0}deg)`,
                  }}
                >
                  <svg width="36" height="40" viewBox="0 0 36 40" className="drop-shadow-[0_4px_6px_rgba(11,42,74,0.35)]">
                    <path
                      d="M18 39 L4 11 A14 14 0 1 1 32 11 Z"
                      fill="#F59E0B"
                      stroke="#FFFFFF"
                      strokeWidth="2.5"
                    />
                    <circle cx="18" cy="13" r="5" fill="#0B2A4A" stroke="#FDE68A" strokeWidth="2" />
                  </svg>
                </div>

                {/* Golden Bezel with 16 Glowing Rim Bulbs */}
                <div className="relative w-full h-full rounded-full p-4 bg-gradient-to-br from-[#FDE68A] via-[#F59E0B] to-[#B45309] shadow-[0_14px_38px_rgba(20,114,214,0.28)]">
                  {wheelBulbs.map((bulb) => (
                    <span
                      key={bulb.idx}
                      aria-hidden="true"
                      className={`pointer-events-none absolute w-2.5 h-2.5 -ml-[5px] -mt-[5px] rounded-full bg-[#FFFBEB] shadow-[0_0_6px_rgba(255,251,235,0.95)] ${
                        spinning ? 'giveaway-bulb-fast' : 'giveaway-bulb'
                      }`}
                      style={{
                        left: `${bulb.left}%`,
                        top: `${bulb.top}%`,
                        animationDelay: `${(bulb.idx % 4) * 0.14}s`,
                      }}
                    />
                  ))}

                  <div className="w-full h-full rounded-full overflow-hidden bg-[#0B2A4A] relative ring-2 ring-white/80">
                    <svg
                      ref={wheelSvgRef}
                      viewBox="0 0 320 320"
                      className="w-full h-full will-change-transform"
                      style={{
                        transform: `rotate(${wheelRotation}deg)`,
                        transition: spinning
                          ? 'transform 4.4s cubic-bezier(0.12, 0.85, 0.16, 1)'
                          : 'none',
                      }}
                    >
                      <defs>
                        <radialGradient id="wheelInnerGloss" cx="50%" cy="50%" r="50%">
                          <stop offset="0%" stopColor="rgba(255,255,255,0.22)" />
                          <stop offset="70%" stopColor="rgba(255,255,255,0.02)" />
                          <stop offset="100%" stopColor="rgba(0,0,0,0.22)" />
                        </radialGradient>
                      </defs>

                      {prizes.map((slice, idx) => {
                        const start = idx * sliceAngle;
                        const end = start + sliceAngle;
                        const mid = start + sliceAngle / 2;
                        const fontSize = prizes.length > 8 ? '9.5' : prizes.length > 6 ? '10.5' : '11.5';
                        const labelText =
                          slice.label.length > 15 ? `${slice.label.slice(0, 14)}…` : slice.label;
                        return (
                          <g key={slice.id}>
                            <path
                              d={describeArc(160, 160, 158, start, end)}
                              fill={slice.color || (idx % 2 === 0 ? '#1472D6' : '#0E5CB5')}
                              stroke="#FFFFFF"
                              strokeWidth="2.5"
                            />
                            <text
                              x="160"
                              y="60"
                              fill="#FFFFFF"
                              fontSize={fontSize}
                              fontWeight="800"
                              textAnchor="middle"
                              transform={`rotate(${mid} 160 160)`}
                              style={{ paintOrder: 'stroke', stroke: 'rgba(11,42,74,0.35)', strokeWidth: '2px' }}
                            >
                              {labelText}
                            </text>
                          </g>
                        );
                      })}

                      {/* Subtle glossy overlay across slices */}
                      <circle cx="160" cy="160" r="158" fill="url(#wheelInnerGloss)" pointerEvents="none" />
                    </svg>

                    {/* Center Golden-White SPIN Hub (clickable!) */}
                    <button
                      type="button"
                      disabled={spinning}
                      onClick={() => void handleSpinClick()}
                      aria-label="Spin the wheel"
                      className="absolute inset-0 m-auto w-[72px] h-[72px] rounded-full bg-gradient-to-b from-white to-[#EEF6FE] border-4 border-[#F59E0B] shadow-[0_6px_18px_rgba(11,42,74,0.35)] flex flex-col items-center justify-center text-[#0B2A4A] cursor-pointer hover:scale-105 active:scale-95 transition-transform disabled:opacity-90 disabled:cursor-default"
                    >
                      <span className="text-[11px] font-black tracking-wide uppercase leading-none">
                        {spinning ? '...' : 'SPIN'}
                      </span>
                      <span className="font-mono-num text-xs font-black text-[#1472D6] mt-0.5 leading-none">
                        ৳{config.spinCost}
                      </span>
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* STAGE B: ENHANCED 3 MYSTERY BOXES */}
            {selectedMode === 'mystery_box' && (
              <div className="w-full my-7 space-y-5">
                <div className="grid grid-cols-3 gap-2.5 sm:gap-4">
                  {[0, 1, 2].map((boxIdx) => {
                    const isOpeningThis = openingBoxIdx === boxIdx;
                    const revealed = boxReveals?.[boxIdx];
                    const isWinnerBox = openedBoxIdx === boxIdx;
                    const theme = BOX_THEMES[boxIdx % BOX_THEMES.length];

                    return (
                      <button
                        key={boxIdx}
                        type="button"
                        disabled={boxBusy || openedBoxIdx !== null}
                        onClick={() => void handlePickMysteryBox(boxIdx)}
                        className={`relative overflow-hidden rounded-2xl p-3 sm:p-5 border-2 flex flex-col items-center justify-center min-h-[168px] sm:min-h-[196px] transition-all cursor-pointer disabled:cursor-default ${
                          isWinnerBox
                            ? 'bg-gradient-to-b from-[#FFFBEB] via-[#FEF3C7] to-[#FDE68A] border-[#D97706] shadow-[0_12px_28px_rgba(245,158,11,0.35)] giveaway-box-pop'
                            : revealed
                            ? 'bg-white/80 border-[#D9E8F7] text-[#526A84] opacity-75'
                            : isOpeningThis
                            ? `bg-gradient-to-b ${theme.body} border-[#FBBF24] shadow-xl giveaway-box-shake`
                            : `bg-gradient-to-b ${theme.body} ${theme.border} hover:border-[#FBBF24] hover:-translate-y-1.5 hover:shadow-xl shadow-md`
                        }`}
                      >
                        {/* Ribbon Stripes on Unopened Gift Boxes */}
                        {!revealed && (
                          <>
                            <span
                              aria-hidden="true"
                              className={`pointer-events-none absolute top-0 bottom-0 left-1/2 -translate-x-1/2 w-2.5 sm:w-3 ${theme.ribbon} opacity-85`}
                            />
                            <span
                              aria-hidden="true"
                              className={`pointer-events-none absolute left-0 right-0 top-0 h-5 bg-gradient-to-b ${theme.lid} border-b border-white/25`}
                            />
                            <span
                              aria-hidden="true"
                              className="pointer-events-none absolute inset-0 bg-gradient-to-r from-transparent via-white/25 to-transparent giveaway-shimmer"
                            />
                          </>
                        )}

                        <div
                          className={`relative z-10 w-13 h-13 sm:w-16 sm:h-16 rounded-2xl flex items-center justify-center mb-2.5 shadow-md ${
                            isWinnerBox
                              ? 'bg-[#D97706] text-white'
                              : revealed
                              ? 'bg-[#EEF6FE] text-[#64748B]'
                              : 'bg-white/95 text-[#1472D6]'
                          }`}
                        >
                          {isOpeningThis ? (
                            <Loader2 className="w-7 h-7 sm:w-8 sm:h-8 animate-spin text-[#D97706]" />
                          ) : revealed ? (
                            <PackageOpen className="w-7 h-7 sm:w-8 sm:h-8" />
                          ) : (
                            <Gift className="w-7 h-7 sm:w-8 sm:h-8" />
                          )}
                        </div>

                        {revealed ? (
                          <div className="relative z-10 text-center space-y-1">
                            <p
                              className={`text-[11px] font-extrabold ${
                                revealed.isWon ? 'text-[#B45309]' : 'text-[#64748B]'
                              }`}
                            >
                              {revealed.isWon ? 'আপনার প্রাইজ!' : 'অন্য বক্সে ছিল'}
                            </p>
                            <p
                              className={`text-xs sm:text-sm font-black leading-tight ${
                                revealed.isWon ? 'text-[#0B2A4A]' : 'text-[#526A84]'
                              }`}
                            >
                              {revealed.label}
                            </p>
                          </div>
                        ) : (
                          <div className="relative z-10 text-center space-y-0.5 bg-black/15 rounded-xl px-2.5 py-1 backdrop-blur-[1px]">
                            <p className={`text-xs sm:text-sm font-black ${theme.labelText}`}>
                              বক্স #{boxIdx + 1}
                            </p>
                            <p className={`text-[11px] font-bold font-mono-num ${theme.subText}`}>
                              {isOpeningThis ? 'খুলছে...' : `খুলুন · ৳${config.spinCost}`}
                            </p>
                          </div>
                        )}
                      </button>
                    );
                  })}
                </div>

                {openedBoxIdx !== null && (
                  <div className="text-center">
                    <button
                      type="button"
                      onClick={() => {
                        playUiTap(soundOn);
                        setOpenedBoxIdx(null);
                        setBoxReveals(null);
                        setLastResult(null);
                      }}
                      className="min-h-[46px] px-6 rounded-xl bg-gradient-to-r from-[#FBBF24] to-[#F59E0B] hover:from-[#FCD34D] hover:to-[#D97706] text-[#0B2A4A] text-xs sm:text-sm font-extrabold inline-flex items-center gap-2 shadow-md cursor-pointer"
                    >
                      <RotateCw className="w-4 h-4" />
                      আরেকটি মিস্ট্রি বক্স খেলুন
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* STAGE C: ENHANCED GOLDEN SCRATCH CARD */}
            {selectedMode === 'scratch_card' && (
              <div className="w-full my-7 flex flex-col items-center space-y-4">
                {!scratchCard ? (
                  <div className="relative overflow-hidden w-full max-w-sm rounded-3xl p-6 bg-gradient-to-br from-[#0F52A3] via-[#1472D6] to-[#1E88E5] border-2 border-[#FBBF24] text-center space-y-4 shadow-xl text-white">
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 bg-gradient-to-r from-transparent via-white/20 to-transparent giveaway-shimmer"
                    />
                    <div className="relative w-16 h-16 rounded-2xl bg-gradient-to-br from-[#FDE68A] to-[#F59E0B] text-[#0B2A4A] mx-auto flex items-center justify-center shadow-md giveaway-float-slow">
                      <Ticket className="w-8 h-8" />
                    </div>
                    <div className="relative space-y-1">
                      <p className="text-lg font-black text-white">গোল্ডেন স্ক্র্যাচ কার্ড</p>
                      <p className="text-xs text-[#DCEEFF] leading-relaxed">
                        কার্ড কিনে সিলভার-গোল্ড ফয়েল ঘষলেই সাথে সাথে দেখতে পাবেন আপনার প্রাইজ ও কনফেটি!
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={buyingCard}
                      onClick={() => void handleBuyScratchCard()}
                      className="relative w-full min-h-[48px] px-5 rounded-xl bg-gradient-to-r from-[#FBBF24] to-[#F59E0B] hover:from-[#FCD34D] hover:to-[#D97706] disabled:opacity-60 text-[#0B2A4A] text-sm font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer shadow-md"
                    >
                      {buyingCard ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Sparkles className="w-4 h-4" />
                      )}
                      {buyingCard
                        ? 'কার্ড তৈরি হচ্ছে...'
                        : isSignedIn
                        ? `৳${config.spinCost} দিয়ে কার্ড কিনুন`
                        : 'খেলতে লগ ইন করুন'}
                    </button>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={handleDemoScratchCard}
                      className="relative w-full min-h-[42px] px-4 rounded-xl bg-white/15 hover:bg-white/25 border border-white/30 text-white text-xs font-bold cursor-pointer transition-colors"
                    >
                      ফ্রি ডেমো কার্ড ঘষে দেখুন (টাকা কাটবে না)
                    </button>
                  </div>
                ) : (
                  <div className="w-full max-w-[360px] space-y-3">
                    <div className="relative w-full h-[188px] rounded-2xl overflow-hidden border-[3px] border-[#F59E0B] bg-gradient-to-br from-[#0F8A4D] via-[#0B6F3D] to-[#064E3B] shadow-xl flex flex-col items-center justify-center p-4 text-center select-none">
                      {/* Secret Revealed Prize Layer Underneath Canvas */}
                      <Trophy className="w-10 h-10 text-[#FDE68A] mb-1.5 drop-shadow" />
                      <p className="text-[11px] font-bold text-[#A7F3D0] uppercase tracking-wider">
                        স্ক্র্যাচ কার্ড প্রাইজ
                      </p>
                      <p className="text-xl sm:text-2xl font-black text-white mt-0.5 leading-snug">
                        {scratchCard.prizeLabel}
                      </p>

                      {!scratchRevealed && (
                        <canvas
                          ref={scratchCanvasRef}
                          width={720}
                          height={376}
                          style={{ touchAction: 'none' }}
                          onPointerDown={(e) => {
                            isDrawingRef.current = true;
                            e.currentTarget.setPointerCapture(e.pointerId);
                            scratchAtPoint(e.clientX, e.clientY);
                          }}
                          onPointerMove={(e) => {
                            if (!isDrawingRef.current) return;
                            scratchAtPoint(e.clientX, e.clientY);
                          }}
                          onPointerUp={() => {
                            isDrawingRef.current = false;
                            if (scratchCanvasRef.current && scratchCard) {
                              const ratio = calculateClearedRatio(scratchCanvasRef.current);
                              setScratchPct(ratio);
                              if (ratio >= 42) revealScratchOutcome(scratchCard);
                            }
                          }}
                          onPointerCancel={() => {
                            isDrawingRef.current = false;
                          }}
                          className="absolute inset-0 w-full h-full cursor-crosshair"
                        />
                      )}
                    </div>

                    {!scratchRevealed ? (
                      <div className="space-y-2">
                        <div className="h-2.5 w-full rounded-full bg-[#DCEBFA] overflow-hidden">
                          <div
                            className="h-full bg-gradient-to-r from-[#1472D6] via-[#F59E0B] to-[#10B981] transition-all duration-150"
                            style={{ width: `${Math.min(100, scratchPct)}%` }}
                          />
                        </div>
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="text-[#0B2A4A] font-bold font-mono-num">
                            ঘষা হয়েছে: {scratchPct}%
                          </span>
                          <button
                            type="button"
                            onClick={() => revealScratchOutcome(scratchCard)}
                            className="min-h-[40px] px-4 rounded-xl bg-[#1472D6] hover:bg-[#0E5CB5] text-white font-bold inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <Eraser className="w-3.5 h-3.5" />
                            সব ঘষে দেখুন
                          </button>
                        </div>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          playUiTap(soundOn);
                          setScratchCard(null);
                          setScratchRevealed(false);
                          setScratchPct(0);
                          setLastResult(null);
                        }}
                        className="w-full min-h-[46px] px-5 rounded-xl bg-gradient-to-r from-[#FBBF24] to-[#F59E0B] hover:from-[#FCD34D] hover:to-[#D97706] text-[#0B2A4A] text-sm font-extrabold inline-flex items-center justify-center gap-2 shadow-md cursor-pointer"
                      >
                        <Ticket className="w-4 h-4" />
                        আরেকটি স্ক্র্যাচ কার্ড খেলুন (৳{config.spinCost})
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Error Notice */}
            {errorMsg && (
              <div className="w-full mb-3 p-3.5 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#991B1B] font-bold text-center">
                {errorMsg}
              </div>
            )}

            {/* Celebration / Result Banner */}
            {lastResult && (
              <div
                className={`w-full mb-3.5 p-4 rounded-2xl border-2 text-center space-y-1 giveaway-result-in ${
                  lastResult.isDemo
                    ? 'bg-[#EFF6FF] border-[#93C5FD] text-[#0B2A4A]'
                    : lastResult.prizeValue > 0
                    ? 'bg-gradient-to-r from-[#ECFDF5] via-[#FFFBEB] to-[#ECFDF5] border-[#F59E0B] text-[#0B2A4A] shadow-sm'
                    : 'bg-white border-[#CFE3F9] text-[#0B2A4A]'
                }`}
              >
                <p className="text-sm sm:text-base font-black flex items-center justify-center gap-1.5">
                  {lastResult.prizeValue > 0 && !lastResult.isDemo && (
                    <Trophy className="w-4 h-4 text-[#D97706] shrink-0" />
                  )}
                  <span>
                    {lastResult.isDemo
                      ? `ডেমো ফলাফল: ${lastResult.prizeLabel}`
                      : lastResult.prizeValue > 0
                      ? `অভিনন্দন! আপনি জিতেছেন: ${lastResult.prizeLabel}`
                      : `ফলাফল: ${lastResult.prizeLabel}`}
                  </span>
                </p>
                <p className="text-xs text-[#526A84]">
                  {lastResult.isDemo
                    ? `এটি ফ্রি ডেমো প্রিভিউ ছিল। আসল প্রাইজ জিততে ৳${config.spinCost} দিয়ে রিয়েল প্লে করুন!`
                    : lastResult.prizeValue > 0
                    ? lastResult.rewardStatus === 'credited'
                      ? `৳${lastResult.prizeValue} সাথে সাথেই আপনার ওয়ালেটে যোগ হয়েছে!`
                      : `৳${lastResult.prizeValue} জেতার রেকর্ড সেভ হয়েছে — দ্রুত আপনার ওয়ালেটে যোগ হবে!`
                    : 'মন খারাপ করবেন না, পরের বারে বড় প্রাইজ জেতার দারুণ সুযোগ আছে!'}
                </p>
              </div>
            )}

            {/* Primary Action Footer */}
            <div className="w-full flex flex-col gap-2.5">
              {selectedMode === 'main' && (
                <div className="flex flex-col sm:flex-row gap-2.5">
                  <button
                    type="button"
                    disabled={spinning}
                    onClick={() => void handleSpinClick()}
                    className="flex-1 min-h-[52px] px-5 rounded-xl bg-gradient-to-r from-[#FBBF24] to-[#F59E0B] hover:from-[#FCD34D] hover:to-[#D97706] disabled:opacity-60 text-[#0B2A4A] font-black text-sm sm:text-base flex items-center justify-center gap-2 shadow-md transition-all cursor-pointer"
                  >
                    {spinning ? (
                      <Loader2 className="w-5 h-5 animate-spin" />
                    ) : (
                      <RotateCw className="w-5 h-5" />
                    )}
                    <span>
                      {spinning
                        ? 'চাকা ঘুরছে...'
                        : isSignedIn
                        ? `৳${config.spinCost} দিয়ে স্পিন করুন`
                        : 'স্পিন করতে লগ ইন করুন'}
                    </span>
                  </button>

                  <button
                    type="button"
                    disabled={spinning}
                    onClick={handleDemoSpin}
                    className="min-h-[52px] px-5 rounded-xl bg-white hover:bg-[#EEF6FE] disabled:opacity-50 border-2 border-[#1472D6] text-[#1472D6] font-extrabold text-xs sm:text-sm cursor-pointer shrink-0 transition-colors"
                  >
                    ফ্রি ডেমো স্পিন
                  </button>
                </div>
              )}

              {selectedMode === 'mystery_box' && openedBoxIdx === null && (
                <button
                  type="button"
                  disabled={boxBusy}
                  onClick={handleDemoMysteryBox}
                  className="w-full min-h-[44px] px-4 rounded-xl bg-white hover:bg-[#EEF6FE] disabled:opacity-50 border-2 border-[#CFE3F9] hover:border-[#1472D6] text-[#1472D6] font-bold text-xs sm:text-sm cursor-pointer transition-colors"
                >
                  ফ্রি ডেমো মিস্ট্রি বক্স ট্রাই করুন (টাকা কাটবে না)
                </button>
              )}

              {isSignedIn && balance < config.spinCost && (
                <button
                  type="button"
                  onClick={onGoToAddMoney}
                  className="min-h-[44px] px-4 rounded-xl bg-[#ECFDF5] hover:bg-[#D1FAE5] border border-[#6EE7B7] text-[#065F46] font-bold text-xs sm:text-sm cursor-pointer w-full transition-colors"
                >
                  + Add Money করুন (বর্তমান ব্যালেন্স: ৳{balance.toLocaleString()})
                </button>
              )}
            </div>
          </div>

          {/* Right: Active Prize Pool + My Plays + More Recent Winners */}
          <div className="lg:col-span-5 space-y-4">
            {/* Active Mode Prize Pool Breakdown */}
            <div className="bg-white border border-[#D9E8F7] rounded-2xl p-4 sm:p-5 space-y-3 shadow-xs">
              <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#EEF6FE]">
                <h3 className="text-sm sm:text-base font-extrabold text-[#0B2A4A] flex items-center gap-2">
                  <Trophy className="w-4 h-4 text-[#D97706]" />
                  <span>{SPIN_MODE_META[selectedMode].name} প্রাইজ পুল</span>
                </h3>
                <span className="text-xs font-bold text-[#1472D6] font-mono-num">
                  ফি: ৳{config.spinCost}
                </span>
              </div>

              <div className="divide-y divide-[#EEF6FE]">
                {activeGiveawayPrizes.map((p, idx) => {
                  const isJackpot = idx === 0;
                  return (
                    <div
                      key={p.id}
                      className={`py-2.5 flex items-center justify-between gap-2 text-xs sm:text-sm ${
                        isJackpot ? 'bg-[#FFFBEB]/80 -mx-2 px-2 rounded-xl' : ''
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className="w-3 h-3 rounded-full shrink-0 ring-2 ring-white shadow-xs"
                          style={{ backgroundColor: p.color }}
                        />
                        <span className="font-bold text-[#0B2A4A] truncate flex items-center gap-1">
                          {isJackpot && <Crown className="w-3.5 h-3.5 text-[#D97706] shrink-0" />}
                          <span className="truncate">{p.label}</span>
                        </span>
                      </div>
                      <span className="text-[11px] font-semibold text-[#526A84] font-mono-num shrink-0">
                        {p.type === 'wallet' ? 'ওয়ালেট বোনাস' : 'গিফট প্রাইজ'}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* My Stats & Play History (when signed in) */}
            {isSignedIn && (
              <div className="bg-white border border-[#D9E8F7] rounded-2xl p-4 sm:p-5 space-y-3 shadow-xs">
                <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#EEF6FE]">
                  <h3 className="text-sm sm:text-base font-extrabold text-[#0B2A4A]">
                    আমার গিভঅ্যাওয়ে রেকর্ড
                  </h3>
                  <span className="text-[11px] font-bold text-[#526A84] font-mono-num">
                    {myStats.plays} বার
                  </span>
                </div>

                {myStats.plays > 0 && (
                  <div className="grid grid-cols-3 gap-2 py-2.5 px-3 rounded-xl bg-[#F5FAFF] border border-[#E2EFFB] text-center">
                    <div>
                      <p className="text-[10px] text-[#526A84]">মোট খেলা</p>
                      <p className="text-sm font-black text-[#0B2A4A] font-mono-num">{myStats.plays}</p>
                    </div>
                    <div className="border-x border-[#D9E8F7]">
                      <p className="text-[10px] text-[#526A84]">মোট জয়</p>
                      <p className="text-sm font-black text-[#0F8A4D] font-mono-num">{myStats.wins}</p>
                    </div>
                    <div>
                      <p className="text-[10px] text-[#526A84]">জিতেছেন</p>
                      <p className="text-sm font-black text-[#D97706] font-mono-num">
                        ৳{myStats.totalWon.toLocaleString()}
                      </p>
                    </div>
                  </div>
                )}

                {mySpins.length === 0 ? (
                  <p className="text-xs text-[#526A84] py-2">
                    আপনি এখনো কোনো গেম খেলেননি। উপরে ফ্রি ডেমো বা রিয়েল গেম দিয়ে শুরু করুন!
                  </p>
                ) : (
                  <div className="divide-y divide-[#EEF6FE]">
                    {mySpins.slice(0, 6).map((s) => {
                      const gameName = SPIN_MODE_META[s.configId || 'main'].name;
                      return (
                        <div
                          key={s.id}
                          className="py-2 flex items-center justify-between gap-2 text-xs"
                        >
                          <div className="min-w-0">
                            <p className="font-bold text-[#0B2A4A] truncate">{s.prizeLabel}</p>
                            <p className="text-[11px] text-[#526A84] font-mono-num">
                              {gameName} · ফি: ৳{s.cost} · {formatDate(s.createdAt)}
                            </p>
                          </div>
                          <span
                            className={`font-bold shrink-0 ${
                              s.prizeValue > 0 ? 'text-[#0F8A4D]' : 'text-[#64748B]'
                            }`}
                          >
                            {s.prizeValue > 0
                              ? s.rewardStatus === 'pending'
                                ? 'Win (Pending)'
                                : 'Win ✓'
                              : 'Empty'}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* Extended Recent Winners List (when more than 4 winners exist) */}
            {recentWinners.length > 4 && (
              <div className="bg-white border border-[#D9E8F7] rounded-2xl p-4 sm:p-5 space-y-3 shadow-xs">
                <h3 className="text-sm sm:text-base font-extrabold text-[#0B2A4A]">
                  আরও বিজয়ীদের তালিকা
                </h3>
                <div className="divide-y divide-[#EEF6FE]">
                  {recentWinners.slice(4, 10).map((w) => {
                    const gameName = SPIN_MODE_META[w.configId || 'main'].name;
                    const done = w.rewardStatus === 'credited' || w.rewardStatus === 'delivered';
                    return (
                      <div
                        key={w.id}
                        className="py-2 flex items-center justify-between gap-2 text-xs"
                      >
                        <div className="min-w-0">
                          <p className="font-bold text-[#0B2A4A] truncate">
                            {w.userName}{' '}
                            <span className="font-normal text-[#526A84]">· {gameName}</span>
                          </p>
                          <p className="text-[11px] text-[#526A84] truncate">
                            {w.prizeLabel} ·{' '}
                            <span className="font-mono-num">{formatDate(w.createdAt)}</span>
                          </p>
                        </div>
                        <span
                          className={`font-bold shrink-0 inline-flex items-center gap-1 ${
                            done ? 'text-[#0F8A4D]' : 'text-[#B45309]'
                          }`}
                        >
                          {done ? (
                            <CheckCircle2 className="w-3.5 h-3.5" />
                          ) : (
                            <Clock className="w-3.5 h-3.5" />
                          )}
                          {w.rewardStatus === 'credited'
                            ? 'Credited'
                            : w.rewardStatus === 'delivered'
                            ? 'Delivered'
                            : 'Pending'}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
