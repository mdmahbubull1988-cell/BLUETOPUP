// Lightweight Web Audio API sound effects for GLOX TOPUP Giveaway games.
// Shares a single AudioContext and silently no-ops if audio is blocked.

let sharedCtx: AudioContext | null = null;
let lastScratchSoundAt = 0;

function getAudioContext(): AudioContext | null {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!sharedCtx || sharedCtx.state === 'closed') {
      sharedCtx = new AudioCtx();
    }
    if (sharedCtx.state === 'suspended') {
      void sharedCtx.resume().catch(() => {});
    }
    return sharedCtx;
  } catch {
    return null;
  }
}

function playTone(
  ctx: AudioContext,
  options: {
    type?: OscillatorType;
    freq: number;
    endFreq?: number;
    startOffset?: number;
    duration: number;
    volume: number;
  }
) {
  const now = ctx.currentTime + (options.startOffset ?? 0);
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = options.type ?? 'sine';
  osc.frequency.setValueAtTime(options.freq, now);
  if (options.endFreq && options.endFreq !== options.freq) {
    osc.frequency.exponentialRampToValueAtTime(options.endFreq, now + options.duration);
  }
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(options.volume, now + Math.min(0.015, options.duration * 0.25));
  gain.gain.exponentialRampToValueAtTime(0.0001, now + options.duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + options.duration + 0.02);
}

export function playUiTap(enabled: boolean) {
  if (!enabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  playTone(ctx, { type: 'triangle', freq: 520, endFreq: 680, duration: 0.055, volume: 0.04 });
}

export function playWheelStart(enabled: boolean) {
  if (!enabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  playTone(ctx, { type: 'triangle', freq: 330, endFreq: 660, duration: 0.16, volume: 0.07 });
  playTone(ctx, { type: 'sine', freq: 495, endFreq: 740, startOffset: 0.05, duration: 0.18, volume: 0.045 });
}

export function playWheelTick(enabled: boolean, pitchFactor = 1) {
  if (!enabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  const base = 760 * Math.max(0.85, Math.min(1.25, pitchFactor));
  playTone(ctx, { type: 'triangle', freq: base, endFreq: base * 0.45, duration: 0.032, volume: 0.038 });
}

export function playBoxRattle(enabled: boolean) {
  if (!enabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  playTone(ctx, { type: 'triangle', freq: 240, endFreq: 180, duration: 0.06, volume: 0.055 });
  playTone(ctx, { type: 'triangle', freq: 280, endFreq: 210, startOffset: 0.12, duration: 0.06, volume: 0.055 });
  playTone(ctx, { type: 'triangle', freq: 320, endFreq: 230, startOffset: 0.25, duration: 0.06, volume: 0.06 });
  playTone(ctx, { type: 'sine', freq: 380, endFreq: 520, startOffset: 0.42, duration: 0.1, volume: 0.05 });
}

export function playBoxPop(enabled: boolean) {
  if (!enabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  playTone(ctx, { type: 'sine', freq: 360, endFreq: 860, duration: 0.12, volume: 0.08 });
  playTone(ctx, { type: 'triangle', freq: 620, endFreq: 980, startOffset: 0.04, duration: 0.11, volume: 0.05 });
}

export function playScratchStart(enabled: boolean) {
  if (!enabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  playTone(ctx, { type: 'sine', freq: 580, endFreq: 880, duration: 0.14, volume: 0.055 });
  playTone(ctx, { type: 'triangle', freq: 880, endFreq: 1175, startOffset: 0.08, duration: 0.14, volume: 0.04 });
}

export function playScratchSparkle(enabled: boolean) {
  if (!enabled) return;
  const nowMs = Date.now();
  if (nowMs - lastScratchSoundAt < 95) return;
  lastScratchSoundAt = nowMs;
  const ctx = getAudioContext();
  if (!ctx) return;
  const jitter = 0.88 + Math.random() * 0.28;
  playTone(ctx, { type: 'triangle', freq: 1180 * jitter, endFreq: 1520 * jitter, duration: 0.028, volume: 0.018 });
}

export function playWinFanfare(enabled: boolean, isBigWin = false) {
  if (!enabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  // Bright C-major victory arpeggio
  const notes = isBigWin
    ? [523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98]
    : [523.25, 659.25, 783.99, 1046.5];

  notes.forEach((freq, idx) => {
    playTone(ctx, {
      type: idx === notes.length - 1 ? 'triangle' : 'sine',
      freq,
      startOffset: idx * 0.085,
      duration: idx === notes.length - 1 ? 0.5 : 0.24,
      volume: isBigWin ? 0.085 : 0.07,
    });
  });

  if (isBigWin) {
    // Warm celebratory chord shimmer underneath
    playTone(ctx, { type: 'sine', freq: 523.25, startOffset: 0.42, duration: 0.65, volume: 0.045 });
    playTone(ctx, { type: 'sine', freq: 659.25, startOffset: 0.42, duration: 0.65, volume: 0.045 });
    playTone(ctx, { type: 'sine', freq: 783.99, startOffset: 0.42, duration: 0.65, volume: 0.045 });
  }
}

export function playEmptyTone(enabled: boolean) {
  if (!enabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  playTone(ctx, { type: 'triangle', freq: 392, endFreq: 311, duration: 0.16, volume: 0.048 });
  playTone(ctx, { type: 'sine', freq: 311, endFreq: 247, startOffset: 0.12, duration: 0.22, volume: 0.04 });
}
