// Dedicated loud Web Audio + vibration alert system for the BlueTopUp Admin panel.
// 100% client-side (zero Firestore rules or backend changes needed).
// Uses a DynamicsCompressorNode + master gain bus so phone speakers play loud & crisp without clipping.

export type AdminAlertKind =
  | 'order'
  | 'deposit'
  | 'withdraw'
  | 'login'
  | 'spin'
  | 'message'
  | 'urgent';

export type AdminSoundStyle =
  | 'mega_chime'
  | 'siren'
  | 'cash_bell'
  | 'phone_ring';

export interface AdminSoundPrefs {
  enabled: boolean;
  style: AdminSoundStyle;
  volume: number; // 0.5 | 1 | 1.5
  repeatMs: number; // 4000 | 7000 | 12000
}

export const ADMIN_SOUND_STYLE_OPTIONS: Array<{
  id: AdminSoundStyle;
  label: string;
  desc: string;
}> = [
  { id: 'mega_chime', label: 'মেগা চিম (জোরে)', desc: 'উজ্জ্বল মাল্টি-বেল ফ্যানফেয়ার' },
  { id: 'siren', label: 'অ্যালার্ম সাইরেন', desc: 'সর্বোচ্চ নজরকাড়া সাইরেন' },
  { id: 'cash_bell', label: 'ক্যাশ বেল', desc: 'দোকানের ক্যাশ রেজিস্টার চিং-চিং' },
  { id: 'phone_ring', label: 'রিংটোন অ্যালার্ট', desc: 'জোরে ফোন রিংয়ের মতো ডাবল রিং' },
];

export const ADMIN_SOUND_VOLUME_OPTIONS: Array<{
  value: number;
  label: string;
}> = [
  { value: 0.6, label: 'সাধারণ' },
  { value: 1.0, label: 'জোরে' },
  { value: 1.5, label: 'সর্বোচ্চ' },
];

export const ADMIN_SOUND_INTERVAL_OPTIONS: Array<{
  ms: number;
  label: string;
}> = [
  { ms: 4000, label: '৪ সেকেন্ড' },
  { ms: 7000, label: '৭ সেকেন্ড' },
  { ms: 12000, label: '১২ সেকেন্ড' },
];

const PREF_KEY_ENABLED = 'bluetopup_admin_sound_enabled';
const PREF_KEY_STYLE = 'bluetopup_admin_sound_style';
const PREF_KEY_VOLUME = 'bluetopup_admin_sound_volume';
const PREF_KEY_INTERVAL = 'bluetopup_admin_sound_interval';

export function loadAdminSoundPrefs(): AdminSoundPrefs {
  const defaults: AdminSoundPrefs = {
    enabled: true,
    style: 'mega_chime',
    volume: 1.5,
    repeatMs: 4000,
  };
  if (typeof window === 'undefined') return defaults;
  try {
    const enabledRaw = window.localStorage.getItem(PREF_KEY_ENABLED);
    const styleRaw = window.localStorage.getItem(PREF_KEY_STYLE);
    const volRaw = Number(window.localStorage.getItem(PREF_KEY_VOLUME));
    const repRaw = Number(window.localStorage.getItem(PREF_KEY_INTERVAL));

    const validStyles: AdminSoundStyle[] = [
      'mega_chime',
      'siren',
      'cash_bell',
      'phone_ring',
    ];
    return {
      enabled: enabledRaw === null ? true : enabledRaw === '1',
      style: validStyles.includes(styleRaw as AdminSoundStyle)
        ? (styleRaw as AdminSoundStyle)
        : 'mega_chime',
      volume: [0.6, 1.0, 1.5].includes(volRaw) ? volRaw : 1.5,
      repeatMs: [4000, 7000, 12000].includes(repRaw) ? repRaw : 4000,
    };
  } catch {
    return defaults;
  }
}

export function saveAdminSoundPrefs(prefs: AdminSoundPrefs): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(PREF_KEY_ENABLED, prefs.enabled ? '1' : '0');
    window.localStorage.setItem(PREF_KEY_STYLE, prefs.style);
    window.localStorage.setItem(PREF_KEY_VOLUME, String(prefs.volume));
    window.localStorage.setItem(PREF_KEY_INTERVAL, String(prefs.repeatMs));
  } catch {
    // ignore storage errors
  }
}

let adminAudioCtx: AudioContext | null = null;
let masterBus: GainNode | null = null;

function getAudioBus(): { ctx: AudioContext; out: AudioNode } | null {
  if (typeof window === 'undefined') return null;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!AudioCtx) return null;
  if (!adminAudioCtx || !masterBus) {
    try {
      adminAudioCtx = new AudioCtx();
      // Dynamics compressor maximizes perceived loudness on phone speakers without ugly distortion
      const compressor = adminAudioCtx.createDynamicsCompressor();
      compressor.threshold.setValueAtTime(-16, adminAudioCtx.currentTime);
      compressor.knee.setValueAtTime(12, adminAudioCtx.currentTime);
      compressor.ratio.setValueAtTime(6, adminAudioCtx.currentTime);
      compressor.attack.setValueAtTime(0.004, adminAudioCtx.currentTime);
      compressor.release.setValueAtTime(0.14, adminAudioCtx.currentTime);

      masterBus = adminAudioCtx.createGain();
      masterBus.gain.setValueAtTime(1.0, adminAudioCtx.currentTime);
      masterBus.connect(compressor);
      compressor.connect(adminAudioCtx.destination);
    } catch {
      return null;
    }
  }
  return { ctx: adminAudioCtx, out: masterBus };
}

export function isAdminAudioUnlocked(): boolean {
  return Boolean(adminAudioCtx && adminAudioCtx.state === 'running');
}

export async function unlockAdminAudio(): Promise<boolean> {
  const bus = getAudioBus();
  if (!bus) return false;
  try {
    if (bus.ctx.state === 'suspended') {
      await bus.ctx.resume();
    }
    return bus.ctx.state === 'running';
  } catch {
    return false;
  }
}

function playTone(
  ctx: AudioContext,
  out: AudioNode,
  startOffset: number,
  freq: number,
  duration: number,
  volume: number,
  type: OscillatorType = 'triangle',
  endFreq?: number
): void {
  const now = ctx.currentTime + startOffset;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  if (typeof endFreq === 'number') {
    osc.frequency.linearRampToValueAtTime(endFreq, now + duration);
  }
  const safeVol = Math.min(0.95, Math.max(0.001, volume));
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(safeVol, now + 0.012);
  gain.gain.setValueAtTime(safeVol * 0.92, now + Math.max(0.02, duration * 0.55));
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  osc.connect(gain);
  gain.connect(out);
  osc.start(now);
  osc.stop(now + duration + 0.03);
}

function playSirenBurst(ctx: AudioContext, out: AudioNode, vol: number): void {
  // Loud 2-cycle rising-falling dispatch siren
  playTone(ctx, out, 0.0, 680, 0.34, 0.42 * vol, 'sawtooth', 1280);
  playTone(ctx, out, 0.0, 340, 0.34, 0.22 * vol, 'triangle', 640);
  playTone(ctx, out, 0.36, 1280, 0.32, 0.40 * vol, 'sawtooth', 680);
  playTone(ctx, out, 0.72, 740, 0.34, 0.46 * vol, 'sawtooth', 1420);
  playTone(ctx, out, 1.08, 1420, 0.36, 0.42 * vol, 'sawtooth', 760);
  // Crisp attention ping cap
  playTone(ctx, out, 1.48, 1760, 0.35, 0.36 * vol, 'triangle');
}

function playCashBellBurst(ctx: AudioContext, out: AudioNode, vol: number): void {
  // Double bright cash-register "cha-ching" + resonant harmonic overtones
  playTone(ctx, out, 0.0, 987.77, 0.16, 0.42 * vol, 'triangle'); // B5
  playTone(ctx, out, 0.08, 1318.51, 0.38, 0.46 * vol, 'sine'); // E6
  playTone(ctx, out, 0.08, 2637.02, 0.34, 0.28 * vol, 'sine'); // E7 sparkle
  playTone(ctx, out, 0.32, 1174.66, 0.15, 0.42 * vol, 'triangle'); // D6
  playTone(ctx, out, 0.42, 1567.98, 0.50, 0.48 * vol, 'sine'); // G6
  playTone(ctx, out, 0.42, 3135.96, 0.44, 0.30 * vol, 'sine'); // G7 ring
  playTone(ctx, out, 0.88, 1567.98, 0.42, 0.42 * vol, 'sine'); // G6 echo
  playTone(ctx, out, 0.88, 2093.0, 0.52, 0.36 * vol, 'triangle'); // C7 finish
}

function playPhoneRingBurst(ctx: AudioContext, out: AudioNode, vol: number): void {
  // Classic loud dual-burst telephone ring (modulated high trill)
  const ringBurst = (offset: number) => {
    for (let i = 0; i < 6; i++) {
      const t = offset + i * 0.095;
      playTone(ctx, out, t, 880, 0.08, 0.38 * vol, 'square');
      playTone(ctx, out, t, 1174.66, 0.08, 0.34 * vol, 'triangle');
    }
  };
  ringBurst(0);
  ringBurst(0.76);
}

function playMegaChimeBurst(ctx: AudioContext, out: AudioNode, vol: number): void {
  // Bright multi-octave store fanfare + sparkling echo
  const notes: Array<[number, number, number]> = [
    [0.0, 659.25, 0.22], // E5
    [0.11, 783.99, 0.22], // G5
    [0.22, 1046.5, 0.28], // C6
    [0.34, 1318.5, 0.38], // E6
    [0.54, 1046.5, 0.22], // C6
    [0.65, 1318.5, 0.26], // E6
    [0.77, 1567.98, 0.55], // G6
  ];
  for (const [offset, freq, dur] of notes) {
    playTone(ctx, out, offset, freq, dur, 0.42 * vol, 'triangle');
    playTone(ctx, out, offset, freq * 2, dur * 0.78, 0.18 * vol, 'sine');
  }
}

export function playAdminAlertSound(
  kind: AdminAlertKind = 'urgent',
  overridePrefs?: Partial<Pick<AdminSoundPrefs, 'style' | 'volume'>>
): boolean {
  const bus = getAudioBus();
  if (!bus) return false;
  const { ctx, out } = bus;

  const saved = loadAdminSoundPrefs();
  const style = overridePrefs?.style ?? saved.style;
  const vol = overridePrefs?.volume ?? saved.volume;

  try {
    if (ctx.state === 'suspended') {
      void ctx.resume();
    }
    if (ctx.state !== 'running') {
      return false;
    }

    if (masterBus) {
      masterBus.gain.setValueAtTime(Math.min(1.8, Math.max(0.4, vol)), ctx.currentTime);
    }

    // Event-specific distinct sounds (always loud, clear & unmistakable)
    if (kind === 'deposit') {
      playCashBellBurst(ctx, out, vol);
    } else if (kind === 'withdraw') {
      // Strong authoritative low-to-high triple alert for withdrawals
      playTone(ctx, out, 0.0, 523.25, 0.22, 0.44 * vol, 'sawtooth');
      playTone(ctx, out, 0.24, 659.25, 0.22, 0.46 * vol, 'sawtooth');
      playTone(ctx, out, 0.48, 987.77, 0.36, 0.48 * vol, 'triangle');
      playTone(ctx, out, 0.88, 987.77, 0.42, 0.42 * vol, 'triangle');
      playTone(ctx, out, 0.88, 1975.5, 0.38, 0.22 * vol, 'sine');
    } else if (kind === 'login') {
      // Friendly loud double-ding notification
      playTone(ctx, out, 0.0, 880, 0.22, 0.34 * vol, 'sine');
      playTone(ctx, out, 0.14, 1318.5, 0.36, 0.36 * vol, 'sine');
      playTone(ctx, out, 0.14, 2637.0, 0.28, 0.16 * vol, 'sine');
    } else if (kind === 'spin') {
      // Celebratory coin burst for pending giveaway/spin winners
      playTone(ctx, out, 0.0, 783.99, 0.14, 0.38 * vol, 'triangle');
      playTone(ctx, out, 0.1, 1046.5, 0.14, 0.40 * vol, 'triangle');
      playTone(ctx, out, 0.2, 1318.5, 0.14, 0.42 * vol, 'triangle');
      playTone(ctx, out, 0.3, 1567.98, 0.48, 0.44 * vol, 'sine');
      playTone(ctx, out, 0.3, 2093.0, 0.44, 0.24 * vol, 'sine');
    } else if (kind === 'message') {
      // Crisp loud messenger triple-pop chime for live customer chat messages
      playTone(ctx, out, 0.0, 784.0, 0.12, 0.40 * vol, 'triangle'); // G5
      playTone(ctx, out, 0.1, 1174.66, 0.18, 0.44 * vol, 'sine'); // D6
      playTone(ctx, out, 0.24, 1567.98, 0.32, 0.42 * vol, 'sine'); // G6
      playTone(ctx, out, 0.24, 3135.96, 0.24, 0.18 * vol, 'sine'); // G7 sparkle
    } else if (kind === 'order' || kind === 'urgent') {
      // Play the admin's chosen loud ringtone style!
      if (style === 'siren') {
        playSirenBurst(ctx, out, vol);
      } else if (style === 'cash_bell') {
        playCashBellBurst(ctx, out, vol);
      } else if (style === 'phone_ring') {
        playPhoneRingBurst(ctx, out, vol);
      } else {
        playMegaChimeBurst(ctx, out, vol);
      }
      // Extra urgency double-beep echo on new orders
      if (kind === 'order' && style !== 'siren') {
        playTone(ctx, out, 1.32, 1174.66, 0.16, 0.34 * vol, 'triangle');
        playTone(ctx, out, 1.5, 1567.98, 0.34, 0.38 * vol, 'sine');
      }
    }

    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      try {
        const pattern =
          kind === 'urgent' || kind === 'order'
            ? [300, 100, 300, 100, 420]
            : kind === 'deposit' || kind === 'withdraw'
            ? [260, 80, 260, 80, 320]
            : kind === 'message'
            ? [200, 70, 220]
            : [160, 80, 180];
        navigator.vibrate(pattern);
      } catch {
        // Vibration may be blocked by device settings
      }
    }
    return true;
  } catch {
    return false;
  }
}

export function canShowBrowserNotifications(): boolean {
  return typeof window !== 'undefined' && 'Notification' in window;
}

export async function requestAdminNotificationPermission(): Promise<NotificationPermission | 'unsupported'> {
  if (!canShowBrowserNotifications()) return 'unsupported';
  if (Notification.permission === 'granted') return 'granted';
  if (Notification.permission === 'denied') return 'denied';
  try {
    return await Notification.requestPermission();
  } catch {
    return 'denied';
  }
}

export function sendAdminBrowserNotification(
  title: string,
  body: string,
  opts?: { tag?: string; urgent?: boolean }
): void {
  if (!canShowBrowserNotifications()) return;
  if (Notification.permission !== 'granted') return;
  const tag = opts?.tag || 'bluetopup-admin-pending';
  const vibratePattern = opts?.urgent
    ? [450, 140, 450, 140, 650, 140, 450]
    : [300, 100, 300];
  const notificationOptions: NotificationOptions & {
    vibrate?: number[];
    renotify?: boolean;
  } = {
    body,
    icon: '/pwa-192x192.png',
    badge: '/pwa-192x192.png',
    tag,
    renotify: true,
    requireInteraction: true,
    silent: false,
    vibrate: vibratePattern,
    data: { url: '/?tab=admin' },
  };

  // Prefer Service Worker showNotification so Android Chrome pops up with vibration even in background!
  if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
    void navigator.serviceWorker
      .getRegistration()
      .then((reg) => {
        if (reg && typeof reg.showNotification === 'function') {
          return reg.showNotification(title, notificationOptions);
        }
        new Notification(title, notificationOptions);
        return undefined;
      })
      .catch(() => {
        try {
          new Notification(title, notificationOptions);
        } catch {
          // Ignore unsupported constructor on certain mobile browsers
        }
      });
    return;
  }

  try {
    new Notification(title, notificationOptions);
  } catch {
    // Ignore unsupported Notification constructor (e.g. certain mobile browsers)
  }
}
