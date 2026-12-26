const ENTRY_SOUND_KEY = 'bluetopup_entry_sound_enabled_v1';

let sharedCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!AudioCtx) return null;
  if (!sharedCtx || sharedCtx.state === 'closed') {
    sharedCtx = new AudioCtx();
  }
  return sharedCtx;
}

export function getEntrySoundEnabled(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    const raw = window.localStorage.getItem(ENTRY_SOUND_KEY);
    return raw === null ? true : raw === '1';
  } catch {
    return true;
  }
}

export function setEntrySoundEnabled(enabled: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(ENTRY_SOUND_KEY, enabled ? '1' : '0');
  } catch {
    // ignore storage errors
  }
}

function playCrystalTone(
  ctx: AudioContext,
  master: GainNode,
  freq: number,
  startOffset: number,
  duration: number,
  peakGain: number,
  type: OscillatorType = 'sine'
): void {
  const start = ctx.currentTime + startOffset;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);

  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.linearRampToValueAtTime(peakGain, start + 0.018);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);

  osc.connect(gain);
  gain.connect(master);
  osc.start(start);
  osc.stop(start + duration + 0.04);
}

function playAirWhoosh(
  ctx: AudioContext,
  master: GainNode,
  startOffset: number,
  duration: number
): void {
  const sampleCount = Math.max(1, Math.floor(ctx.sampleRate * duration));
  const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < sampleCount; i++) {
    data[i] = (Math.random() * 2 - 1) * 0.5;
  }

  const noise = ctx.createBufferSource();
  noise.buffer = buffer;

  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  const start = ctx.currentTime + startOffset;
  filter.frequency.setValueAtTime(420, start);
  filter.frequency.exponentialRampToValueAtTime(2200, start + duration * 0.55);
  filter.frequency.exponentialRampToValueAtTime(980, start + duration);
  filter.Q.setValueAtTime(2.6, start);

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.linearRampToValueAtTime(0.08, start + duration * 0.35);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);

  noise.connect(filter);
  filter.connect(gain);
  gain.connect(master);
  noise.start(start);
  noise.stop(start + duration + 0.04);
}

export async function playEntryBrandChime(force = false): Promise<boolean> {
  if (!force && !getEntrySoundEnabled()) return false;
  const ctx = getAudioContext();
  if (!ctx) return false;

  if (ctx.state === 'suspended') {
    try {
      await ctx.resume();
    } catch {
      return false;
    }
  }
  if (ctx.state !== 'running') return false;

  try {
    const now = ctx.currentTime;
    const master = ctx.createGain();
    master.gain.setValueAtTime(0.0001, now);
    master.gain.linearRampToValueAtTime(0.42, now + 0.02);
    master.gain.setValueAtTime(0.42, now + 0.56);
    master.gain.exponentialRampToValueAtTime(0.0001, now + 1.0);
    master.connect(ctx.destination);

    playAirWhoosh(ctx, master, 0.01, 0.36);
    playCrystalTone(ctx, master, 523.25, 0.06, 0.34, 0.22, 'triangle');
    playCrystalTone(ctx, master, 783.99, 0.14, 0.4, 0.24, 'sine');
    playCrystalTone(ctx, master, 987.77, 0.22, 0.46, 0.2, 'sine');
    playCrystalTone(ctx, master, 1318.51, 0.3, 0.62, 0.26, 'sine');
    playCrystalTone(ctx, master, 2637.02, 0.31, 0.34, 0.08, 'sine');
    playCrystalTone(ctx, master, 261.63, 0.3, 0.66, 0.14, 'sine');
    playCrystalTone(ctx, master, 659.25, 0.32, 0.6, 0.12, 'triangle');

    return true;
  } catch {
    return false;
  }
}
