import 'dotenv/config';
import crypto from 'node:crypto';
import dns from 'node:dns/promises';
import fs from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import path from 'node:path';
import express from 'express';
import { FieldValue } from 'firebase-admin/firestore';
import { getFirebaseAdminState } from './server/firebaseAdmin.ts';
import {
  sweepRecentPendingDeposits,
  tryMatchForDeposit,
  tryMatchForSms,
} from './server/smsMatcher.ts';
import { parsePaymentSms } from './server/smsParser.ts';
import {
  generateAiSupportReply,
  type AiChatHistoryItem,
} from './server/aiSupportCore.ts';
import { dispatchTelegramAdminAlert } from './api/admin-alert.ts';

const PORT = Number(process.env.PORT || 3000);
const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_DURATION_MS = 10 * 60 * 1000; // 10 minutes
const TOKEN_TTL_MS = 12 * 60 * 60 * 1000; // 12 hours
const ADMIN_GOOGLE_EMAILS = [
  'mdmahbubull1988@gmail.com',
  'ha7409757@gmail.com',
];

function isAdminGoogleEmail(email: string | undefined | null): boolean {
  if (typeof email !== 'string') return false;
  const lower = email.trim().toLowerCase();
  return ADMIN_GOOGLE_EMAILS.some((admin) => admin.toLowerCase() === lower);
}

const SESSION_SECRET =
  process.env.SESSION_SECRET && process.env.SESSION_SECRET.trim().length >= 16
    ? process.env.SESSION_SECRET.trim()
    : crypto.randomBytes(32).toString('hex');

const DATA_DIR = path.resolve(process.cwd(), '.data');
const AUTH_STORE_PATH = path.join(DATA_DIR, 'admin-auth.json');

type SpinConfigId = 'main' | 'mystery_box' | 'scratch_card';

function normalizeSpinConfigId(raw: unknown): SpinConfigId {
  if (raw === 'mystery_box') return 'mystery_box';
  if (raw === 'scratch_card') return 'scratch_card';
  return 'main';
}

function getSpinStorePath(configId: SpinConfigId): string {
  switch (configId) {
    case 'mystery_box':
      return path.join(DATA_DIR, 'spin-state-mystery_box.json');
    case 'scratch_card':
      return path.join(DATA_DIR, 'spin-state-scratch_card.json');
    case 'main':
    default:
      return path.join(DATA_DIR, 'spin-state.json');
  }
}

const ALLOWED_FF_REGIONS = new Set([
  'bd',
  'ind',
  'sg',
  'id',
  'me',
  'na',
  'br',
  'eu',
  'tw',
  'vn',
  'th',
]);

interface CachedPlayerLookup {
  found: boolean;
  uid: string;
  nickname?: string;
  level?: number;
  region?: string;
  likes?: number;
  expiresAt: number;
}

const playerLookupCache = new Map<string, CachedPlayerLookup>();
const lookupRateLimits = new Map<string, { count: number; resetAt: number }>();
const adminAuthIpLimits = new Map<string, { count: number; resetAt: number }>();

function checkAdminAuthIpLimit(ip: string): boolean {
  const now = Date.now();
  const entry = adminAuthIpLimits.get(ip);
  if (!entry || now >= entry.resetAt) {
    if (adminAuthIpLimits.size > 1000) {
      adminAuthIpLimits.clear();
    }
    adminAuthIpLimits.set(ip, { count: 1, resetAt: now + 10 * 60_000 });
    return true;
  }
  if (entry.count >= 20) {
    return false;
  }
  entry.count += 1;
  return true;
}

function checkLookupRateLimit(ip: string): boolean {
  const now = Date.now();
  const entry = lookupRateLimits.get(ip);
  if (!entry || now >= entry.resetAt) {
    if (lookupRateLimits.size > 1000) {
      lookupRateLimits.clear();
    }
    lookupRateLimits.set(ip, { count: 1, resetAt: now + 60_000 });
    return true;
  }
  if (entry.count >= 25) {
    return false;
  }
  entry.count += 1;
  return true;
}

function isPrivateOrReservedIp(ip: string): boolean {
  const cleanIp = ip.split('%')[0].toLowerCase();
  if (cleanIp.startsWith('::ffff:')) {
    return isPrivateOrReservedIp(cleanIp.slice(7));
  }
  const version = net.isIP(cleanIp);
  if (version === 4) {
    const parts = cleanIp.split('.').map(Number);
    if (parts.length !== 4 || parts.some((n) => Number.isNaN(n) || n < 0 || n > 255)) {
      return true;
    }
    const [a, b] = parts;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    if (a >= 224) return true;
    return false;
  }
  if (version === 6) {
    if (cleanIp === '::' || cleanIp === '::1') return true;
    if (cleanIp.startsWith('fe80:') || cleanIp.startsWith('fc') || cleanIp.startsWith('fd') || cleanIp.startsWith('ff')) {
      return true;
    }
    return false;
  }
  return true;
}

async function buildSafeCustomLookupUrl(
  rawTemplate: string,
  uid: string,
  region: string
): Promise<URL | null> {
  const trimmed = rawTemplate.trim();
  if (!trimmed) return null;

  const hasUidPlaceholder = trimmed.includes('{uid}');
  const substituted = trimmed
    .replaceAll('{uid}', encodeURIComponent(uid))
    .replaceAll('{region}', encodeURIComponent(region));

  let parsed: URL;
  try {
    parsed = new URL(substituted);
  } catch {
    return null;
  }

  if (parsed.protocol !== 'https:' || parsed.username || parsed.password) {
    return null;
  }

  if (!hasUidPlaceholder) {
    parsed.searchParams.set('uid', uid);
    if (!parsed.searchParams.has('region')) {
      parsed.searchParams.set('region', region);
    }
  }

  const host = parsed.hostname.toLowerCase();
  if (
    !host ||
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    host === 'metadata.google.internal'
  ) {
    return null;
  }

  if (net.isIP(host)) {
    return isPrivateOrReservedIp(host) ? null : parsed;
  }

  try {
    const resolved = await dns.lookup(host, { all: true });
    if (resolved.length === 0) return null;
    for (const addr of resolved) {
      if (isPrivateOrReservedIp(addr.address)) {
        return null;
      }
    }
    return parsed;
  } catch {
    return null;
  }
}

interface AdminAuthStore {
  usernameSalt: string;
  usernameHash: string;
  passwordSalt: string;
  passwordHash: string;
  failedAttempts: number;
  lockedUntilMs: number;
  tokenVersion: number;
  updatedAt: number;
}

const DEFAULT_STORE: AdminAuthStore = {
  usernameSalt: '',
  usernameHash: '',
  passwordSalt: '',
  passwordHash: '',
  failedAttempts: 0,
  lockedUntilMs: 0,
  tokenVersion: 1,
  updatedAt: Date.now(),
};

function ensureDataDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function readAuthStore(): AdminAuthStore {
  try {
    if (!fs.existsSync(AUTH_STORE_PATH)) {
      return { ...DEFAULT_STORE };
    }
    const raw = fs.readFileSync(AUTH_STORE_PATH, 'utf8');
    const parsed = JSON.parse(raw) as Partial<AdminAuthStore>;
    return {
      usernameSalt: typeof parsed.usernameSalt === 'string' ? parsed.usernameSalt : '',
      usernameHash: typeof parsed.usernameHash === 'string' ? parsed.usernameHash : '',
      passwordSalt: typeof parsed.passwordSalt === 'string' ? parsed.passwordSalt : '',
      passwordHash: typeof parsed.passwordHash === 'string' ? parsed.passwordHash : '',
      failedAttempts:
        typeof parsed.failedAttempts === 'number' && Number.isFinite(parsed.failedAttempts)
          ? Math.max(0, parsed.failedAttempts)
          : 0,
      lockedUntilMs:
        typeof parsed.lockedUntilMs === 'number' && Number.isFinite(parsed.lockedUntilMs)
          ? Math.max(0, parsed.lockedUntilMs)
          : 0,
      tokenVersion:
        typeof parsed.tokenVersion === 'number' && Number.isFinite(parsed.tokenVersion)
          ? Math.max(1, parsed.tokenVersion)
          : 1,
      updatedAt:
        typeof parsed.updatedAt === 'number' && Number.isFinite(parsed.updatedAt)
          ? parsed.updatedAt
          : Date.now(),
    };
  } catch {
    return { ...DEFAULT_STORE };
  }
}

function writeAuthStore(next: AdminAuthStore): void {
  ensureDataDir();
  const tmpPath = `${AUTH_STORE_PATH}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(next, null, 2), { mode: 0o600 });
  fs.renameSync(tmpPath, AUTH_STORE_PATH);
}

function getEnvCredentials(): { username: string; password: string } | null {
  const username = (process.env.ADMIN_USERNAME || '').trim();
  const password = (process.env.ADMIN_PASSWORD || '').trim();
  if (username.length > 0 && password.length > 0) {
    return { username, password };
  }
  return null;
}

function hasStoredCredentials(store: AdminAuthStore): boolean {
  return Boolean(
    store.usernameSalt &&
      store.usernameHash &&
      store.passwordSalt &&
      store.passwordHash
  );
}

function scryptHash(value: string, salt: string): string {
  return crypto.scryptSync(value, salt, 64).toString('hex');
}

function safeEqualStrings(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function verifyScrypt(value: string, salt: string, expectedHex: string): boolean {
  if (!salt || !expectedHex) return false;
  const derived = crypto.scryptSync(value, salt, 64);
  const expected = Buffer.from(expectedHex, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

function signSessionToken(
  tokenVersion: number,
  adminEmail: string
): { token: string; expiresAtMs: number } {
  const now = Date.now();
  const expiresAtMs = now + TOKEN_TTL_MS;
  const payloadObj = {
    role: 'admin',
    email: adminEmail.trim().toLowerCase(),
    v: tokenVersion,
    iat: now,
    exp: expiresAtMs,
    jti: crypto.randomBytes(16).toString('hex'),
  };
  const payloadB64 = Buffer.from(JSON.stringify(payloadObj), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payloadB64)
    .digest('base64url');
  return { token: `${payloadB64}.${sig}`, expiresAtMs };
}

function verifySessionToken(
  authHeader: string | undefined,
  expectedVersion: number
): { valid: boolean; expiresAtMs?: number } {
  if (!authHeader || !authHeader.startsWith('Bearer ')) return { valid: false };
  const token = authHeader.slice(7).trim();
  const parts = token.split('.');
  if (parts.length !== 2) return { valid: false };
  const [payloadB64, sigB64] = parts;
  if (!payloadB64 || !sigB64) return { valid: false };

  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payloadB64)
    .digest('base64url');

  if (!safeEqualStrings(sigB64, expectedSig)) return { valid: false };

  try {
    const parsed = JSON.parse(
      Buffer.from(payloadB64, 'base64url').toString('utf8')
    ) as { role?: string; email?: string; v?: number; exp?: number };
    if (parsed.role !== 'admin') return { valid: false };
    if (!isAdminGoogleEmail(parsed.email)) {
      return { valid: false };
    }
    if (parsed.v !== expectedVersion) return { valid: false };
    if (typeof parsed.exp !== 'number' || Date.now() > parsed.exp) return { valid: false };
    return { valid: true, expiresAtMs: parsed.exp };
  } catch {
    return { valid: false };
  }
}

function readFirebaseWebApiKey(): string {
  try {
    const cfgPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    const raw = fs.readFileSync(cfgPath, 'utf8');
    const parsed = JSON.parse(raw) as { apiKey?: string };
    return typeof parsed.apiKey === 'string' ? parsed.apiKey.trim() : '';
  } catch {
    return '';
  }
}

async function verifyAdminFirebaseIdToken(idToken: string): Promise<string | null> {
  const apiKey = readFirebaseWebApiKey();
  if (!apiKey || !idToken || idToken.length < 20) return null;
  try {
    const resp = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
      }
    );
    if (!resp.ok) return null;
    const data = (await resp.json()) as {
      users?: Array<{ email?: string; emailVerified?: boolean }>;
    };
    const matched = data.users?.[0];
    if (
      matched &&
      matched.emailVerified === true &&
      typeof matched.email === 'string' &&
      isAdminGoogleEmail(matched.email)
    ) {
      return matched.email.trim().toLowerCase();
    }
    return null;
  } catch {
    return null;
  }
}

async function verifyFirebaseUserIdToken(
  idToken: string
): Promise<{ uid: string; email: string } | null> {
  const apiKey = readFirebaseWebApiKey();
  if (!apiKey || !idToken || idToken.length < 20) return null;
  try {
    const resp = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
      }
    );
    if (!resp.ok) return null;
    const data = (await resp.json()) as {
      users?: Array<{ localId?: string; email?: string; emailVerified?: boolean }>;
    };
    const matched = data.users?.[0];
    const isPhoneSynthetic =
      typeof matched?.email === 'string' &&
      /^8801[3-9][0-9]{8}@phone\.bluetopup\.app$/i.test(matched.email.trim());
    if (
      !matched ||
      !matched.localId ||
      !matched.email ||
      (matched.emailVerified !== true && !isPhoneSynthetic)
    ) {
      return null;
    }
    return { uid: matched.localId, email: matched.email };
  } catch {
    return null;
  }
}

interface SpinPrizeInput {
  id: string;
  label: string;
  type: 'wallet' | 'giveaway' | 'empty';
  cashValue: number;
  maxWinnersPerCycle: number;
  color: string;
}

const SPIN_POOL_SHARE = 0.7; // 70% of every play builds the shared prize pool (starts at ৳0, zero owner investment)
const round2 = (n: number): number => Math.round(n * 100) / 100;

interface SpinCycleState {
  configHash: string;
  cycleNumber: number;
  spinsInCycle: number;
  targetSpinsPerCycle: number;
  spinCost: number;
  revenueInCycle: number;
  prizeCostInCycle: number;
  poolBalance: number;
  lockedProfit: number;
  deck: number[];
  updatedAt: number;
}

const spinDrawRateLimits = new Map<string, { count: number; resetAt: number }>();

function checkSpinDrawLimit(key: string): boolean {
  const now = Date.now();
  const entry = spinDrawRateLimits.get(key);
  if (!entry || now >= entry.resetAt) {
    if (spinDrawRateLimits.size > 1000) spinDrawRateLimits.clear();
    spinDrawRateLimits.set(key, { count: 1, resetAt: now + 60_000 });
    return true;
  }
  if (entry.count >= 25) return false;
  entry.count += 1;
  return true;
}

function readSpinState(configId: SpinConfigId): SpinCycleState | null {
  const storePath = getSpinStorePath(configId);
  try {
    if (!fs.existsSync(storePath)) return null;
    const raw = fs.readFileSync(storePath, 'utf8');
    const parsed = JSON.parse(raw) as Partial<SpinCycleState>;
    if (
      typeof parsed.configHash !== 'string' ||
      typeof parsed.cycleNumber !== 'number' ||
      !Array.isArray(parsed.deck)
    ) {
      return null;
    }
    const revenueInCycle = Math.max(0, Number(parsed.revenueInCycle ?? 0));
    const prizeCostInCycle = Math.max(0, Number(parsed.prizeCostInCycle ?? 0));
    const defaultPool = Math.max(0, round2(revenueInCycle * SPIN_POOL_SHARE - prizeCostInCycle));
    const defaultProfit = Math.max(0, round2(revenueInCycle - revenueInCycle * SPIN_POOL_SHARE));
    return {
      configHash: parsed.configHash,
      cycleNumber: Math.max(1, Math.floor(parsed.cycleNumber)),
      spinsInCycle: Math.max(0, Math.floor(parsed.spinsInCycle ?? 0)),
      targetSpinsPerCycle: Math.max(10, Math.floor(parsed.targetSpinsPerCycle ?? 50)),
      spinCost: Math.max(1, Number(parsed.spinCost ?? 5)),
      revenueInCycle,
      prizeCostInCycle,
      poolBalance: Math.max(0, round2(Number(parsed.poolBalance ?? defaultPool))),
      lockedProfit: Math.max(0, round2(Number(parsed.lockedProfit ?? defaultProfit))),
      deck: parsed.deck.filter((n): n is number => typeof n === 'number' && Number.isInteger(n)),
      updatedAt: Number(parsed.updatedAt ?? Date.now()),
    };
  } catch {
    return null;
  }
}

function writeSpinState(configId: SpinConfigId, next: SpinCycleState): void {
  ensureDataDir();
  const storePath = getSpinStorePath(configId);
  const tmpPath = `${storePath}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(next, null, 2), { mode: 0o600 });
  fs.renameSync(tmpPath, storePath);
}

function buildProfitSafeDeck(targetSpins: number, prizes: SpinPrizeInput[]): number[] {
  const deck: number[] = [];
  const emptyIndices = prizes
    .map((p, idx) => (p.type === 'empty' || p.cashValue <= 0 ? idx : -1))
    .filter((idx) => idx >= 0);

  let lowestCostIdx = 0;
  for (let i = 1; i < prizes.length; i++) {
    if (prizes[i].cashValue < prizes[lowestCostIdx].cashValue) {
      lowestCostIdx = i;
    }
  }
  const fallbackSafeIdx = emptyIndices[0] ?? lowestCostIdx;

  // Fill configured winner slots (capped to targetSpins so cycle budget stays accurate)
  for (let i = 0; i < prizes.length; i++) {
    const p = prizes[i];
    if (p.type === 'empty' || p.cashValue <= 0) continue;
    const count = Math.max(0, Math.min(targetSpins, Math.floor(p.maxWinnersPerCycle)));
    for (let c = 0; c < count && deck.length < targetSpins; c++) {
      deck.push(i);
    }
  }

  // Fill remaining slots with empty/try-again or lowest-cost cashback outcomes
  let rr = 0;
  while (deck.length < targetSpins) {
    if (emptyIndices.length > 0) {
      deck.push(emptyIndices[rr % emptyIndices.length]);
      rr++;
    } else {
      deck.push(fallbackSafeIdx);
    }
  }

  // Cryptographic Fisher-Yates shuffle
  for (let i = deck.length - 1; i > 0; i--) {
    const j = crypto.randomInt(0, i + 1);
    const tmp = deck[i];
    deck[i] = deck[j];
    deck[j] = tmp;
  }
  return deck;
}

function refreshLockoutWindow(store: AdminAuthStore): AdminAuthStore {
  const now = Date.now();
  if (store.lockedUntilMs > 0 && now >= store.lockedUntilMs) {
    const cleaned: AdminAuthStore = {
      ...store,
      failedAttempts: 0,
      lockedUntilMs: 0,
      updatedAt: now,
    };
    writeAuthStore(cleaned);
    return cleaned;
  }
  return store;
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);

  // Per-IP rate limit for SMS webhook (60 req/min)
  const autoSmsWebhookLimits = new Map<string, { count: number; resetAt: number }>();
  const checkAutoSmsWebhookLimit = (ip: string): boolean => {
    const now = Date.now();
    const entry = autoSmsWebhookLimits.get(ip);
    if (!entry || now >= entry.resetAt) {
      if (autoSmsWebhookLimits.size > 1000) autoSmsWebhookLimits.clear();
      autoSmsWebhookLimits.set(ip, { count: 1, resetAt: now + 60_000 });
      return true;
    }
    if (entry.count >= 60) return false;
    entry.count += 1;
    return true;
  };

  const constantTimeEqualSecret = (a: string, b: string): boolean => {
    const hashA = crypto.createHash('sha256').update(a, 'utf8').digest();
    const hashB = crypto.createHash('sha256').update(b, 'utf8').digest();
    return crypto.timingSafeEqual(hashA, hashB);
  };

  // Automatic Deposit via SMS Webhook — MUST be mounted before global 64kb parser to enforce 8kb max
  app.post(
    '/api/sms-webhook',
    express.json({ limit: '8kb' }),
    express.urlencoded({ extended: false, limit: '8kb' }),
    async (req, res) => {
      const clientIp = req.ip || 'unknown';
      if (!checkAutoSmsWebhookLimit(clientIp)) {
        res.status(429).json({ ok: false, error: 'Too many requests' });
        return;
      }

      const webhookSecret = (process.env.SMS_WEBHOOK_SECRET || '').trim();
      const adminState = getFirebaseAdminState();
      if (!adminState.configured || !adminState.firestore || !adminState.adapter) {
        res.status(503).json({
          ok: false,
          error:
            'Auto SMS deposit is disabled: FIREBASE_SERVICE_ACCOUNT_JSON is not configured on the server.',
        });
        return;
      }

      if (!webhookSecret) {
        res.status(503).json({
          ok: false,
          error:
            'Auto SMS deposit is disabled: SMS_WEBHOOK_SECRET is not configured on the server.',
        });
        return;
      }

      const providedHeader =
        typeof req.headers['x-webhook-secret'] === 'string'
          ? req.headers['x-webhook-secret'].trim()
          : '';
      if (!providedHeader || !constantTimeEqualSecret(providedHeader, webhookSecret)) {
        res.status(401).json({ ok: false, error: 'Unauthorized webhook secret' });
        return;
      }

      const body = (req.body || {}) as Record<string, unknown>;
      const pickString = (...keys: string[]): string => {
        for (const k of keys) {
          const val = body[k];
          if (typeof val === 'string' && val.trim().length > 0) {
            return val.trim();
          }
        }
        return '';
      };

      const from = pickString('from', 'sender', 'number', 'address');
      const text = pickString('text', 'message', 'body', 'sms', 'content');
      const receivedAtRaw =
        typeof body.receivedAt === 'string' || typeof body.receivedAt === 'number'
          ? body.receivedAt
          : typeof body.timestamp === 'string' || typeof body.timestamp === 'number'
            ? body.timestamp
            : typeof body.time === 'string' || typeof body.time === 'number'
              ? body.time
              : undefined;

      if (!from || !text) {
        res.status(400).json({ ok: false, error: 'Missing SMS sender or text' });
        return;
      }

      const parsed = parsePaymentSms({ from, text, receivedAt: receivedAtRaw });
      const inboxCol = adminState.firestore.collection('smsInbox');

      if (!parsed.ok) {
        try {
          await inboxCol.add({
            method: parsed.method,
            trxId: '',
            amount: 0,
            senderNumber: parsed.senderNumber,
            rawText: parsed.rawText.slice(0, 500),
            receivedAt: parsed.receivedAtIso,
            receivedAtMs: parsed.receivedAtMs,
            createdAt: FieldValue.serverTimestamp(),
            status: 'ignored',
            matchedDepositId: '',
            matchedUserId: '',
            reason: parsed.reason,
          });
          console.log(`[sms-webhook] status=ignored reason=${parsed.reason}`);
          res.json({ ok: true, status: 'ignored', reason: parsed.reason });
        } catch {
          console.warn('[sms-webhook] status=error stage=save_ignored');
          res.status(500).json({ ok: false, error: 'Failed to store SMS record' });
        }
        return;
      }

      // Deterministic docId (<METHOD>_<TRXID>) makes duplicate TrxID inserts impossible
      const docRef = inboxCol.doc(parsed.docId);
      try {
        await docRef.create({
          method: parsed.method,
          trxId: parsed.trxId,
          amount: parsed.amount,
          senderNumber: parsed.senderNumber,
          rawText: parsed.rawText.slice(0, 500),
          receivedAt: parsed.receivedAtIso,
          receivedAtMs: parsed.receivedAtMs,
          createdAt: FieldValue.serverTimestamp(),
          status: 'unmatched',
          matchedDepositId: '',
          matchedUserId: '',
          reason: '',
        });
      } catch (err: unknown) {
        const code = (err as { code?: number | string })?.code;
        if (code === 6 || code === 'already-exists' || String(code).toUpperCase() === 'ALREADY_EXISTS') {
          console.log(`[sms-webhook] status=duplicate trxId=${parsed.trxId}`);
          res.json({ ok: true, duplicate: true, trxId: parsed.trxId });
          return;
        }
        console.warn(`[sms-webhook] status=error stage=create trxId=${parsed.trxId}`);
        res.status(500).json({ ok: false, error: 'Failed to save SMS record' });
        return;
      }

      // Trigger A: match newly saved SMS against any pending deposit
      try {
        const matchResult = await tryMatchForSms(
          adminState.adapter,
          parsed.docId,
          parsed.trxId
        );
        console.log(
          `[sms-webhook] status=${matchResult.outcome} trxId=${parsed.trxId}`
        );
        res.json({
          ok: true,
          duplicate: false,
          trxId: parsed.trxId,
          method: parsed.method,
          amount: parsed.amount,
          status: matchResult.outcome,
        });
      } catch {
        console.warn(`[sms-webhook] status=error stage=match trxId=${parsed.trxId}`);
        res.json({
          ok: true,
          duplicate: false,
          trxId: parsed.trxId,
          status: 'unmatched',
        });
      }
    }
  );

  // Return 413 cleanly when /api/sms-webhook exceeds 8kb
  app.use(
    (
      err: { type?: string; status?: number },
      req: express.Request,
      res: express.Response,
      next: express.NextFunction
    ) => {
      if (req.path === '/api/sms-webhook' && (err?.type === 'entity.too.large' || err?.status === 413)) {
        res.status(413).json({ ok: false, error: 'Payload exceeds 8 KB limit' });
        return;
      }
      next(err);
    }
  );

  app.use(express.json({ limit: '64kb' }));

  app.get('/api/admin-auth/status', (req, res) => {
    const envCreds = getEnvCredentials();
    const store = refreshLockoutWindow(readAuthStore());
    const now = Date.now();
    const locked = store.lockedUntilMs > now;
    const remainingSeconds = locked
      ? Math.max(1, Math.ceil((store.lockedUntilMs - now) / 1000))
      : 0;
    const configured = Boolean(envCreds) || hasStoredCredentials(store);
    const sessionCheck = configured
      ? verifySessionToken(req.headers.authorization, store.tokenVersion)
      : { valid: false };

    res.json({
      configured,
      envManaged: Boolean(envCreds),
      authenticated: sessionCheck.valid,
      sessionExpiresAtMs: sessionCheck.expiresAtMs ?? 0,
      locked,
      lockedUntilMs: locked ? store.lockedUntilMs : 0,
      remainingSeconds,
      failedAttempts: store.failedAttempts,
      maxAttempts: MAX_FAILED_ATTEMPTS,
    });
  });

  app.post('/api/admin-auth/setup', async (req, res) => {
    const clientIp = req.ip || 'unknown';
    if (!checkAdminAuthIpLimit(clientIp)) {
      res.status(429).json({
        ok: false,
        error: 'অতিরিক্ত অনুরোধ পাঠানো হয়েছে। কয়েক মিনিট পর আবার চেষ্টা করুন।',
      });
      return;
    }

    const envCreds = getEnvCredentials();
    const store = readAuthStore();
    if (envCreds || hasStoredCredentials(store)) {
      res.status(409).json({
        ok: false,
        error: 'অ্যাডমিন নাম ও পাসওয়ার্ড ইতিমধ্যেই সেট করা আছে।',
      });
      return;
    }

    const body = req.body as {
      firebaseIdToken?: unknown;
      username?: unknown;
      password?: unknown;
    };
    const idToken =
      typeof body.firebaseIdToken === 'string' ? body.firebaseIdToken.trim() : '';
    const username = typeof body.username === 'string' ? body.username.trim() : '';
    const password = typeof body.password === 'string' ? body.password : '';

    const verifiedAdminGoogle = await verifyAdminFirebaseIdToken(idToken);
    if (!verifiedAdminGoogle) {
      res.status(403).json({
        ok: false,
        error:
          'সেটআপ করতে প্রথমে অনুমোদিত অ্যাডমিন Google অ্যাকাউন্ট দিয়ে যাচাই করুন।',
      });
      return;
    }

    if (username.length < 3 || username.length > 40) {
      res.status(400).json({
        ok: false,
        error: 'অ্যাডমিন নাম কমপক্ষে ৩ থেকে ৪০ অক্ষরের মধ্যে হতে হবে।',
      });
      return;
    }

    if (password.length < 6 || password.length > 64) {
      res.status(400).json({
        ok: false,
        error: 'পাসওয়ার্ড কমপক্ষে ৬ থেকে ৬৪ অক্ষরের মধ্যে হতে হবে।',
      });
      return;
    }

    const usernameSalt = crypto.randomBytes(16).toString('hex');
    const passwordSalt = crypto.randomBytes(16).toString('hex');
    const nextVersion = store.tokenVersion + 1;
    const nextStore: AdminAuthStore = {
      usernameSalt,
      usernameHash: scryptHash(username.toLowerCase(), usernameSalt),
      passwordSalt,
      passwordHash: scryptHash(password, passwordSalt),
      failedAttempts: 0,
      lockedUntilMs: 0,
      tokenVersion: nextVersion,
      updatedAt: Date.now(),
    };
    writeAuthStore(nextStore);

    const { token, expiresAtMs } = signSessionToken(nextVersion, verifiedAdminGoogle);
    res.json({ ok: true, token, expiresAtMs });
  });

  app.post('/api/admin-auth/login', async (req, res) => {
    const clientIp = req.ip || 'unknown';
    if (!checkAdminAuthIpLimit(clientIp)) {
      res.status(429).json({
        ok: false,
        error: 'অতিরিক্ত লগইন চেষ্টা করা হয়েছে। কয়েক মিনিট পর আবার চেষ্টা করুন।',
      });
      return;
    }

    const envCreds = getEnvCredentials();
    const store = refreshLockoutWindow(readAuthStore());
    const now = Date.now();

    if (store.lockedUntilMs > now) {
      const remainingSeconds = Math.max(1, Math.ceil((store.lockedUntilMs - now) / 1000));
      res.status(429).json({
        ok: false,
        locked: true,
        lockedUntilMs: store.lockedUntilMs,
        remainingSeconds,
        failedAttempts: MAX_FAILED_ATTEMPTS,
        maxAttempts: MAX_FAILED_ATTEMPTS,
        error: '৫ বার ভুল পাসওয়ার্ড বা নাম দেওয়ায় অ্যাডমিন লগইন ১০ মিনিটের জন্য লক হয়েছে।',
      });
      return;
    }

    if (!envCreds && !hasStoredCredentials(store)) {
      res.status(400).json({
        ok: false,
        needsSetup: true,
        error: 'প্রথমে অ্যাডমিন নাম ও পাসওয়ার্ড সেটআপ করুন।',
      });
      return;
    }

    const body = req.body as {
      firebaseIdToken?: unknown;
      username?: unknown;
      password?: unknown;
    };
    const idToken =
      typeof body.firebaseIdToken === 'string' ? body.firebaseIdToken.trim() : '';
    const username = typeof body.username === 'string' ? body.username.trim() : '';
    const password = typeof body.password === 'string' ? body.password : '';

    const verifiedAdminGoogle = await verifyAdminFirebaseIdToken(idToken);
    if (!verifiedAdminGoogle) {
      res.status(403).json({
        ok: false,
        error:
          'লগইন করতে অনুমোদিত অ্যাডমিন Google অ্যাকাউন্ট দিয়ে যাচাই করা আবশ্যক।',
      });
      return;
    }

    if (!username || !password) {
      res.status(400).json({
        ok: false,
        error: 'অ্যাডমিন নাম এবং পাসওয়ার্ড উভয়ই লিখুন।',
      });
      return;
    }

    let valid = false;
    if (envCreds) {
      const userOk = safeEqualStrings(
        username.toLowerCase(),
        envCreds.username.toLowerCase()
      );
      const passOk = safeEqualStrings(password, envCreds.password);
      valid = userOk && passOk;
    } else {
      const userOk = verifyScrypt(
        username.toLowerCase(),
        store.usernameSalt,
        store.usernameHash
      );
      const passOk = verifyScrypt(password, store.passwordSalt, store.passwordHash);
      valid = userOk && passOk;
    }

    if (!valid) {
      const nextFailed = store.failedAttempts + 1;
      const shouldLock = nextFailed >= MAX_FAILED_ATTEMPTS;
      const lockedUntilMs = shouldLock ? now + LOCKOUT_DURATION_MS : 0;

      const updatedStore: AdminAuthStore = {
        ...store,
        failedAttempts: nextFailed,
        lockedUntilMs,
        updatedAt: now,
      };
      writeAuthStore(updatedStore);

      if (shouldLock) {
        res.status(429).json({
          ok: false,
          locked: true,
          lockedUntilMs,
          remainingSeconds: Math.ceil(LOCKOUT_DURATION_MS / 1000),
          failedAttempts: nextFailed,
          maxAttempts: MAX_FAILED_ATTEMPTS,
          error:
            '৫ বারের বেশি ভুল তথ্য দেওয়ায় নিরাপত্তা জনিত কারণে ১০ মিনিটের জন্য লগইন লক করা হয়েছে।',
        });
        return;
      }

      const remaining = MAX_FAILED_ATTEMPTS - nextFailed;
      res.status(401).json({
        ok: false,
        locked: false,
        failedAttempts: nextFailed,
        maxAttempts: MAX_FAILED_ATTEMPTS,
        remainingAttempts: remaining,
        error: `ভুল অ্যাডমিন নাম বা পাসওয়ার্ড! আর ${remaining} বার ভুল করলে ১০ মিনিটের জন্য লক হয়ে যাবে।`,
      });
      return;
    }

    const nextStore: AdminAuthStore = {
      ...store,
      failedAttempts: 0,
      lockedUntilMs: 0,
      updatedAt: now,
    };
    writeAuthStore(nextStore);

    const { token, expiresAtMs } = signSessionToken(nextStore.tokenVersion, verifiedAdminGoogle);
    res.json({ ok: true, token, expiresAtMs });
  });

  app.post('/api/admin-auth/reset', async (req, res) => {
    const clientIp = req.ip || 'unknown';
    if (!checkAdminAuthIpLimit(clientIp)) {
      res.status(429).json({
        ok: false,
        error: 'অতিরিক্ত অনুরোধ পাঠানো হয়েছে। কয়েক মিনিট পর আবার চেষ্টা করুন।',
      });
      return;
    }

    const envCreds = getEnvCredentials();
    if (envCreds) {
      res.status(409).json({
        ok: false,
        error:
          'সার্ভার Secrets-এ ADMIN_USERNAME/ADMIN_PASSWORD সেট করা রয়েছে; রিসেট করতে Settings → Secrets আপডেট করুন।',
      });
      return;
    }

    const body = req.body as {
      firebaseIdToken?: unknown;
      newUsername?: unknown;
      newPassword?: unknown;
    };

    const idToken =
      typeof body.firebaseIdToken === 'string' ? body.firebaseIdToken.trim() : '';
    const newUsername =
      typeof body.newUsername === 'string' ? body.newUsername.trim() : '';
    const newPassword =
      typeof body.newPassword === 'string' ? body.newPassword : '';

    if (newUsername.length < 3 || newUsername.length > 40) {
      res.status(400).json({
        ok: false,
        error: 'নতুন অ্যাডমিন নাম ৩ থেকে ৪০ অক্ষরের মধ্যে হতে হবে।',
      });
      return;
    }

    if (newPassword.length < 6 || newPassword.length > 64) {
      res.status(400).json({
        ok: false,
        error: 'নতুন পাসওয়ার্ড ৬ থেকে ৬৪ অক্ষরের মধ্যে হতে হবে।',
      });
      return;
    }

    const verifiedAdminGoogle = await verifyAdminFirebaseIdToken(idToken);
    if (!verifiedAdminGoogle) {
      res.status(403).json({
        ok: false,
        error:
          'পাসওয়ার্ড রিসেট করতে অনুমোদিত অ্যাডমিন Google অ্যাকাউন্ট দিয়ে যাচাই করা আবশ্যক।',
      });
      return;
    }

    const store = readAuthStore();
    const usernameSalt = crypto.randomBytes(16).toString('hex');
    const passwordSalt = crypto.randomBytes(16).toString('hex');
    const nextVersion = store.tokenVersion + 1;

    const nextStore: AdminAuthStore = {
      usernameSalt,
      usernameHash: scryptHash(newUsername.toLowerCase(), usernameSalt),
      passwordSalt,
      passwordHash: scryptHash(newPassword, passwordSalt),
      failedAttempts: 0,
      lockedUntilMs: 0,
      tokenVersion: nextVersion,
      updatedAt: Date.now(),
    };
    writeAuthStore(nextStore);

    const { token, expiresAtMs } = signSessionToken(nextVersion, verifiedAdminGoogle);
    res.json({ ok: true, token, expiresAtMs });
  });

  app.post('/api/admin-auth/logout', (req, res) => {
    const store = readAuthStore();
    const sessionCheck = verifySessionToken(
      req.headers.authorization,
      store.tokenVersion
    );
    if (sessionCheck.valid) {
      writeAuthStore({
        ...store,
        tokenVersion: store.tokenVersion + 1,
        updatedAt: Date.now(),
      });
    }
    res.json({ ok: true });
  });

  app.get('/api/player-lookup', async (req, res) => {
    const rawUid = typeof req.query.uid === 'string' ? req.query.uid.trim() : '';
    const rawRegion =
      typeof req.query.region === 'string' ? req.query.region.trim().toLowerCase() : '';
    const defaultRegion = (process.env.FREEFIRE_REGION || 'bd').trim().toLowerCase();
    const region = ALLOWED_FF_REGIONS.has(rawRegion)
      ? rawRegion
      : ALLOWED_FF_REGIONS.has(defaultRegion)
        ? defaultRegion
        : 'bd';

    if (!/^[0-9]{5,15}$/.test(rawUid)) {
      res.status(400).json({
        ok: false,
        found: false,
        error: 'সঠিক ৫–১৫ ডিজিটের Player UID দিন।',
      });
      return;
    }

    const clientIp = req.ip || 'unknown';
    if (!checkLookupRateLimit(clientIp)) {
      res.status(429).json({
        ok: false,
        found: false,
        error: 'অতিরিক্ত অনুরোধ পাঠানো হয়েছে। ১ মিনিট পর আবার চেষ্টা করুন।',
      });
      return;
    }

    const apiKey = (process.env.FREEFIRE_API_KEY || '').trim();
    const customLookupTemplate = (process.env.FREEFIRE_LOOKUP_URL || '').trim();
    if (!apiKey && !customLookupTemplate) {
      res.json({
        ok: true,
        configured: false,
        found: false,
        uid: rawUid,
        region,
      });
      return;
    }

    const cacheKey = `${region}:${rawUid}`;
    const cached = playerLookupCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      res.json({
        ok: true,
        configured: true,
        found: cached.found,
        uid: cached.uid,
        nickname: cached.nickname,
        level: cached.level,
        region: cached.region,
        likes: cached.likes,
        source: 'live-api',
      });
      return;
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 6000);
    try {
      let upstreamResp: Response;
      if (customLookupTemplate) {
        const safeUrl = await buildSafeCustomLookupUrl(customLookupTemplate, rawUid, region);
        if (!safeUrl) {
          res.status(502).json({
            ok: false,
            configured: true,
            found: false,
            error: 'কাস্টম লুকআপ সার্ভিসের URL সঠিক নয়।',
          });
          return;
        }
        upstreamResp = await fetch(safeUrl.toString(), {
          method: 'GET',
          redirect: 'error',
          signal: controller.signal,
          headers: {
            'User-Agent': 'BlueTopUpStore/1.0',
            Accept: 'application/json',
          },
        });
      } else {
        const upstreamUrl = `https://developers.freefirecommunity.com/api/v1/info?region=${encodeURIComponent(region)}&uid=${encodeURIComponent(rawUid)}`;
        upstreamResp = await fetch(upstreamUrl, {
          method: 'GET',
          redirect: 'error',
          signal: controller.signal,
          headers: {
            'x-api-key': apiKey,
            'User-Agent': 'BlueTopUpStore/1.0',
            Accept: 'application/json',
          },
        });
      }

      if (!upstreamResp.ok) {
        if (upstreamResp.status === 404) {
          if (playerLookupCache.size > 500) playerLookupCache.clear();
          playerLookupCache.set(cacheKey, {
            found: false,
            uid: rawUid,
            region,
            expiresAt: Date.now() + 5 * 60_000,
          });
          res.json({
            ok: true,
            configured: true,
            found: false,
            uid: rawUid,
            region,
            error: 'এই UID-তে কোনো প্লেয়ার অ্যাকাউন্ট খুঁজে পাওয়া যায়নি।',
          });
          return;
        }
        res.status(502).json({
          ok: false,
          configured: true,
          found: false,
          error: 'প্লেয়ার ইনফো সার্ভার থেকে এই মুহূর্তে তথ্য পাওয়া যায়নি।',
        });
        return;
      }

      const payload = (await upstreamResp.json()) as {
        success?: boolean;
        data?: {
          accountInfo?: {
            accountName?: string;
            accountLevel?: number;
            accountRegion?: string;
            liked?: number;
          };
          basicInfo?: {
            nickname?: string;
            level?: number;
            region?: string;
            liked?: number;
          };
          nickname?: string;
          accountName?: string;
          name?: string;
        };
        accountInfo?: {
          accountName?: string;
          accountLevel?: number;
          accountRegion?: string;
          liked?: number;
        };
        basicInfo?: {
          nickname?: string;
          level?: number;
          region?: string;
          liked?: number;
        };
        nickname?: string;
        username?: string;
        accountName?: string;
        name?: string;
      };

      const nicknameRaw =
        payload?.data?.accountInfo?.accountName ||
        payload?.accountInfo?.accountName ||
        payload?.data?.basicInfo?.nickname ||
        payload?.basicInfo?.nickname ||
        payload?.data?.nickname ||
        payload?.data?.accountName ||
        payload?.data?.name ||
        payload?.nickname ||
        payload?.username ||
        payload?.accountName ||
        payload?.name ||
        '';
      const nickname = typeof nicknameRaw === 'string' ? nicknameRaw.trim().slice(0, 60) : '';

      if (!nickname) {
        res.json({
          ok: true,
          configured: true,
          found: false,
          uid: rawUid,
          region,
          error: 'এই UID-এর প্লেয়ার নাম পাওয়া যায়নি।',
        });
        return;
      }

      const resolvedLevel =
        typeof payload?.data?.accountInfo?.accountLevel === 'number'
          ? payload.data.accountInfo.accountLevel
          : typeof payload?.accountInfo?.accountLevel === 'number'
            ? payload.accountInfo.accountLevel
            : typeof payload?.data?.basicInfo?.level === 'number'
              ? payload.data.basicInfo.level
              : typeof payload?.basicInfo?.level === 'number'
                ? payload.basicInfo.level
                : undefined;

      const resolvedRegion =
        typeof payload?.data?.accountInfo?.accountRegion === 'string'
          ? payload.data.accountInfo.accountRegion
          : typeof payload?.accountInfo?.accountRegion === 'string'
            ? payload.accountInfo.accountRegion
            : typeof payload?.data?.basicInfo?.region === 'string'
              ? payload.data.basicInfo.region
              : typeof payload?.basicInfo?.region === 'string'
                ? payload.basicInfo.region
                : region.toUpperCase();

      const resolvedLikes =
        typeof payload?.data?.accountInfo?.liked === 'number'
          ? payload.data.accountInfo.liked
          : typeof payload?.accountInfo?.liked === 'number'
            ? payload.accountInfo.liked
            : typeof payload?.data?.basicInfo?.liked === 'number'
              ? payload.data.basicInfo.liked
              : typeof payload?.basicInfo?.liked === 'number'
                ? payload.basicInfo.liked
                : undefined;

      const record: CachedPlayerLookup = {
        found: true,
        uid: rawUid,
        nickname,
        level: resolvedLevel,
        region: resolvedRegion,
        likes: resolvedLikes,
        expiresAt: Date.now() + 10 * 60_000,
      };
      if (playerLookupCache.size > 500) playerLookupCache.clear();
      playerLookupCache.set(cacheKey, record);

      res.json({
        ok: true,
        configured: true,
        found: true,
        uid: record.uid,
        nickname: record.nickname,
        level: record.level,
        region: record.region,
        likes: record.likes,
        source: 'live-api',
      });
    } catch {
      res.status(504).json({
        ok: false,
        configured: true,
        found: false,
        error: 'প্লেয়ার আইডি যাচাই করতে সময় বেশি লাগছে, অনুগ্রহ করে আবার চেষ্টা করুন।',
      });
    } finally {
      clearTimeout(timeout);
    }
  });

  const normalizeCashOnlyPrize = (
    raw: Partial<SpinPrizeInput>,
    idx: number
  ): SpinPrizeInput => {
    const rawType =
      raw.type === 'wallet' || raw.type === 'giveaway' || raw.type === 'empty'
        ? raw.type
        : 'empty';
    const rawCash =
      rawType === 'empty'
        ? 0
        : Math.min(50000, Math.max(0, Math.round(Number(raw.cashValue) || 0)));
    // Money-only policy: convert any legacy giveaway gift item with cashValue > 0 into instant wallet cash
    const finalType: SpinPrizeInput['type'] = rawCash > 0 ? 'wallet' : 'empty';
    return {
      id:
        typeof raw.id === 'string' && raw.id.trim()
          ? raw.id.trim().slice(0, 64)
          : `slot_${idx + 1}`,
      label:
        typeof raw.label === 'string' && raw.label.trim()
          ? raw.label.trim().slice(0, 80)
          : rawCash > 0
            ? `৳${rawCash} ওয়ালেট ক্যাশ`
            : 'আবার চেষ্টা করুন',
      type: finalType,
      cashValue: rawCash,
      maxWinnersPerCycle: Math.max(0, Math.floor(Number(raw.maxWinnersPerCycle) || 0)),
      color:
        typeof raw.color === 'string' && /^#[0-9A-Fa-f]{6}$/.test(raw.color)
          ? raw.color
          : '#1472D6',
    };
  };

  // Pick a winning prize strictly capped by availablePool so owner NEVER loses money (৳0 investment).
  const pickPoolSafeDeckSlot = (
    deck: number[],
    prizes: SpinPrizeInput[],
    availablePool: number
  ): { deckPos: number; prizeIndex: number; downgraded: boolean } => {
    if (deck.length > 0) {
      const safePos = deck.findIndex((prizeIdx) => {
        const candidate = prizes[prizeIdx];
        if (!candidate) return true;
        return candidate.cashValue <= availablePool;
      });
      if (safePos >= 0) {
        return { deckPos: safePos, prizeIndex: deck[safePos] ?? 0, downgraded: false };
      }
    }

    // No card in the current deck fits inside availablePool -> pick the best affordable slot (preferring empty if no cash prize fits)
    let bestEmptyIdx = -1;
    let bestCashIdx = -1;
    let bestCashVal = -1;
    for (let i = 0; i < prizes.length; i++) {
      const p = prizes[i];
      if (!p) continue;
      if (p.cashValue <= 0 && bestEmptyIdx === -1) {
        bestEmptyIdx = i;
      } else if (p.cashValue > 0 && p.cashValue <= availablePool && p.cashValue > bestCashVal) {
        bestCashVal = p.cashValue;
        bestCashIdx = i;
      }
    }
    const chosenIdx = bestCashIdx >= 0 ? bestCashIdx : bestEmptyIdx >= 0 ? bestEmptyIdx : 0;
    return {
      deckPos: deck.length > 0 ? 0 : -1,
      prizeIndex: chosenIdx,
      downgraded: true,
    };
  };

  const formatSpinStats = async (configId: SpinConfigId) => {
    const defaultTarget = configId === 'scratch_card' ? 40 : 50;
    const adminState = getFirebaseAdminState();
    if (adminState.configured && adminState.firestore) {
      try {
        const [snap, sharedSnap] = await Promise.all([
          adminState.firestore.doc(`prizePools/${configId}`).get(),
          adminState.firestore.doc('prizePools/shared').get(),
        ]);
        const d = snap.exists ? snap.data() || {} : {};
        const s = sharedSnap.exists ? sharedSnap.data() || {} : {};
        const useShared = sharedSnap.exists;
        const revenue = Math.max(
          0,
          round2(Number(useShared ? s.totalRevenue ?? 0 : d.totalRevenue ?? 0))
        );
        const paidOut = Math.max(
          0,
          round2(Number(useShared ? s.totalPaidOut ?? 0 : d.totalPaidOut ?? 0))
        );
        const poolBalance = Math.max(
          0,
          round2(Number(useShared ? s.poolBalance ?? 0 : d.poolBalance ?? 0))
        );
        const lockedProfit = Math.max(
          0,
          round2(Number(useShared ? s.lockedProfit ?? 0 : d.lockedProfit ?? 0))
        );
        return {
          configId,
          cycleNumber: Math.max(1, Math.floor(Number(d.cycleNumber ?? 1))),
          spinsInCycle: Math.max(0, Math.floor(Number(d.spinsInCycle ?? 0))),
          targetSpinsPerCycle: Math.max(
            10,
            Math.floor(Number(d.targetSpinsPerCycle ?? defaultTarget))
          ),
          revenueInCycle: revenue,
          prizeCostInCycle: paidOut,
          netProfitInCycle: lockedProfit,
          poolBalance,
          lockedProfit,
          autoCreditEnabled: true,
        };
      } catch {
        // fall through to local state if Firestore read fails transiently
      }
    }

    const state = readSpinState(configId);
    if (!state) {
      return {
        configId,
        cycleNumber: 1,
        spinsInCycle: 0,
        targetSpinsPerCycle: defaultTarget,
        revenueInCycle: 0,
        prizeCostInCycle: 0,
        netProfitInCycle: 0,
        poolBalance: 0,
        lockedProfit: 0,
        autoCreditEnabled: false,
      };
    }
    return {
      configId,
      cycleNumber: state.cycleNumber,
      spinsInCycle: state.spinsInCycle,
      targetSpinsPerCycle: state.targetSpinsPerCycle,
      revenueInCycle: round2(state.revenueInCycle),
      prizeCostInCycle: round2(state.prizeCostInCycle),
      netProfitInCycle: round2(state.lockedProfit),
      poolBalance: round2(state.poolBalance),
      lockedProfit: round2(state.lockedProfit),
      autoCreditEnabled: false,
    };
  };

  app.get('/api/spin/stats', async (req, res) => {
    const configId = normalizeSpinConfigId(req.query.configId);
    const [selected, mainStats, mysteryStats, scratchStats] = await Promise.all([
      formatSpinStats(configId),
      formatSpinStats('main'),
      formatSpinStats('mystery_box'),
      formatSpinStats('scratch_card'),
    ]);
    res.json({
      ok: true,
      ...selected,
      byMode: {
        main: mainStats,
        mystery_box: mysteryStats,
        scratch_card: scratchStats,
      },
    });
  });

  app.post('/api/spin/reset-cycle', async (req, res) => {
    const authStore = readAuthStore();
    const sessionCheck = verifySessionToken(
      req.headers.authorization,
      authStore.tokenVersion
    );
    if (!sessionCheck.valid) {
      res.status(403).json({ ok: false, error: 'অ্যাডমিন অনুমোদন প্রয়োজন।' });
      return;
    }
    const body = (req.body || {}) as { configId?: unknown };
    const configId = normalizeSpinConfigId(body.configId);
    const storePath = getSpinStorePath(configId);
    const prev = readSpinState(configId);
    let nextCycle = (prev?.cycleNumber ?? 0) + 1;

    // Reset deck & cycle counter while preserving accumulated real prizePool balance & 30% lockedProfit
    const adminState = getFirebaseAdminState();
    if (adminState.configured && adminState.firestore) {
      try {
        const poolRef = adminState.firestore.doc(`prizePools/${configId}`);
        const snap = await poolRef.get();
        if (snap.exists) {
          nextCycle = Math.max(1, Math.floor(Number(snap.data()?.cycleNumber ?? 1))) + 1;
          await poolRef.set(
            {
              cycleNumber: nextCycle,
              spinsInCycle: 0,
              deck: [],
              updatedAt: FieldValue.serverTimestamp(),
            },
            { merge: true }
          );
        }
      } catch {
        // non-fatal; local reset still completes
      }
    }

    if (fs.existsSync(storePath)) {
      const nextLocal: SpinCycleState = {
        configHash: '',
        cycleNumber: nextCycle,
        spinsInCycle: 0,
        targetSpinsPerCycle: prev?.targetSpinsPerCycle ?? (configId === 'scratch_card' ? 40 : 50),
        spinCost: prev?.spinCost ?? 5,
        revenueInCycle: prev?.revenueInCycle ?? 0,
        prizeCostInCycle: prev?.prizeCostInCycle ?? 0,
        poolBalance: prev?.poolBalance ?? 0,
        lockedProfit: prev?.lockedProfit ?? 0,
        deck: [],
        updatedAt: Date.now(),
      };
      writeSpinState(configId, nextLocal);
    }
    res.json({ ok: true, configId, nextCycle });
  });

  app.post('/api/spin/draw', async (req, res) => {
    const clientIp = req.ip || 'unknown';
    if (!checkSpinDrawLimit(clientIp)) {
      res.status(429).json({
        ok: false,
        error: 'অনুগ্রহ করে একটু ধীরে খেলুন।',
      });
      return;
    }

    const body = (req.body || {}) as {
      firebaseIdToken?: unknown;
      configId?: unknown;
      spinCost?: unknown;
      targetSpinsPerCycle?: unknown;
      prizes?: unknown;
    };

    const configId = normalizeSpinConfigId(body.configId);
    const idToken =
      typeof body.firebaseIdToken === 'string' ? body.firebaseIdToken.trim() : '';
    const verifiedUser = await verifyFirebaseUserIdToken(idToken);
    if (!verifiedUser) {
      res.status(401).json({
        ok: false,
        error: 'খেলতে ভেরিফায়েড অ্যাকাউন্টে লগইন থাকতে হবে।',
      });
      return;
    }

    let spinCost = Math.min(500, Math.max(1, Math.round(Number(body.spinCost) || 5)));
    let targetSpinsPerCycle = Math.min(
      1000,
      Math.max(10, Math.floor(Number(body.targetSpinsPerCycle) || 50))
    );
    let sanitizedPrizes: SpinPrizeInput[] = [];
    if (Array.isArray(body.prizes) && body.prizes.length >= 2 && body.prizes.length <= 8) {
      sanitizedPrizes = body.prizes.map((raw, idx) =>
        normalizeCashOnlyPrize((raw || {}) as Partial<SpinPrizeInput>, idx)
      );
    }

    const adminState = getFirebaseAdminState();

    // --- FULL SERVER-AUTHORITATIVE ATOMIC MODE (70% Pool / 30% Profit / Instant Auto Wallet Credit) ---
    if (adminState.configured && adminState.firestore) {
      const db = adminState.firestore;
      try {
        // Load authoritative spinConfig from Firestore so clients can never tamper with cost or prizes
        const cfgSnap = await db.doc(`spinConfig/${configId}`).get();
        if (cfgSnap.exists) {
          const cfgData = cfgSnap.data() || {};
          if (cfgData.enabled === false) {
            res.status(403).json({
              ok: false,
              error: 'এই গিভঅ্যাওয়ে গেমটি এখন বন্ধ আছে।',
            });
            return;
          }
          spinCost = Math.min(500, Math.max(1, Math.round(Number(cfgData.spinCost) || spinCost)));
          targetSpinsPerCycle = Math.min(
            1000,
            Math.max(10, Math.floor(Number(cfgData.targetSpinsPerCycle) || targetSpinsPerCycle))
          );
          if (Array.isArray(cfgData.prizes) && cfgData.prizes.length >= 2) {
            sanitizedPrizes = cfgData.prizes
              .slice(0, 8)
              .map((raw: unknown, idx: number) =>
                normalizeCashOnlyPrize((raw || {}) as Partial<SpinPrizeInput>, idx)
              );
          }
        }

        if (sanitizedPrizes.length < 2) {
          res.status(400).json({ ok: false, error: 'প্রাইজ তালিকা সঠিক নয়।' });
          return;
        }

        const configHash = crypto
          .createHash('sha256')
          .update(
            JSON.stringify({ configId, spinCost, targetSpinsPerCycle, sanitizedPrizes })
          )
          .digest('hex');

        const spinId = `spn_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
        const feeTxId = `tx_fee_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;
        const rewardTxId = `tx_win_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;

        const userRef = db.doc(`users/${verifiedUser.uid}`);
        const poolRef = db.doc(`prizePools/${configId}`);
        const sharedPoolRef = db.doc('prizePools/shared');
        const spinRef = db.doc(`spins/${spinId}`);

        const txResult = await db.runTransaction(async (tx) => {
          const userSnap = await tx.get(userRef);
          if (!userSnap.exists) {
            throw new Error('USER_NOT_FOUND');
          }
          const userData = userSnap.data() || {};
          if (userData.isBlocked === true) {
            throw new Error('USER_BLOCKED');
          }
          const currentBalance = round2(Number(userData.balance ?? 0));
          if (currentBalance < spinCost) {
            throw new Error('INSUFFICIENT_BALANCE');
          }

          const poolSnap = await tx.get(poolRef);
          const sharedSnap = await tx.get(sharedPoolRef);
          const poolData = poolSnap.exists ? poolSnap.data() || {} : {};
          const sharedData = sharedSnap.exists ? sharedSnap.data() || {} : {};

          let prevPoolBalance = Math.max(0, round2(Number(sharedSnap.exists ? sharedData.poolBalance ?? 0 : poolData.poolBalance ?? 0)));
          let prevLockedProfit = Math.max(0, round2(Number(sharedSnap.exists ? sharedData.lockedProfit ?? 0 : poolData.lockedProfit ?? 0)));
          let prevTotalRevenue = Math.max(0, round2(Number(sharedSnap.exists ? sharedData.totalRevenue ?? 0 : poolData.totalRevenue ?? 0)));
          let prevTotalPaidOut = Math.max(0, round2(Number(sharedSnap.exists ? sharedData.totalPaidOut ?? 0 : poolData.totalPaidOut ?? 0)));
          let prevTotalPlays = Math.max(0, Math.floor(Number(sharedSnap.exists ? sharedData.totalPlays ?? 0 : poolData.totalPlays ?? 0)));

          // One-time migration: if shared pool doesn't exist yet, sum any existing per-game pools so no taka is lost
          if (!sharedSnap.exists) {
            const otherIds = (['main', 'mystery_box', 'scratch_card'] as SpinConfigId[]).filter(
              (id) => id !== configId
            );
            for (const otherId of otherIds) {
              const otherSnap = await tx.get(db.doc(`prizePools/${otherId}`));
              if (otherSnap.exists) {
                const od = otherSnap.data() || {};
                prevPoolBalance = round2(prevPoolBalance + Math.max(0, Number(od.poolBalance ?? 0)));
                prevLockedProfit = round2(prevLockedProfit + Math.max(0, Number(od.lockedProfit ?? 0)));
                prevTotalRevenue = round2(prevTotalRevenue + Math.max(0, Number(od.totalRevenue ?? 0)));
                prevTotalPaidOut = round2(prevTotalPaidOut + Math.max(0, Number(od.totalPaidOut ?? 0)));
                prevTotalPlays += Math.max(0, Math.floor(Number(od.totalPlays ?? 0)));
              }
            }
          }

          let cycleNumber = Math.max(1, Math.floor(Number(poolData.cycleNumber ?? 1)));
          let spinsInCycle = Math.max(0, Math.floor(Number(poolData.spinsInCycle ?? 0)));
          let deck: number[] = Array.isArray(poolData.deck)
            ? poolData.deck.filter((n: unknown): n is number => typeof n === 'number' && Number.isInteger(n))
            : [];
          const storedHash = typeof poolData.configHash === 'string' ? poolData.configHash : '';

          if (storedHash !== configHash || deck.length === 0) {
            if (poolSnap.exists && spinsInCycle > 0) {
              cycleNumber += 1;
            }
            spinsInCycle = 0;
            deck = buildProfitSafeDeck(targetSpinsPerCycle, sanitizedPrizes);
          }

          // Strict 70% Prize Pool / 30% Locked Profit split (৳0 owner investment)
          const poolCut = round2(spinCost * SPIN_POOL_SHARE);
          const profitCut = round2(spinCost - poolCut);
          const availablePool = round2(prevPoolBalance + poolCut);

          const picked = pickPoolSafeDeckSlot(deck, sanitizedPrizes, availablePool);
          if (picked.deckPos >= 0 && picked.deckPos < deck.length) {
            deck.splice(picked.deckPos, 1);
          }

          const basePrize = sanitizedPrizes[picked.prizeIndex] || sanitizedPrizes[0];
          const prizeValue =
            basePrize.cashValue > 0 && basePrize.cashValue <= availablePool
              ? Math.round(basePrize.cashValue)
              : 0;
          const winningPrize =
            prizeValue > 0
              ? { ...basePrize, type: 'wallet' as const, cashValue: prizeValue }
              : {
                  id: basePrize.id,
                  label:
                    basePrize.cashValue > 0 ? 'আবার চেষ্টা করুন' : basePrize.label,
                  type: 'empty' as const,
                  cashValue: 0,
                  maxWinnersPerCycle: basePrize.maxWinnersPerCycle,
                  color: '#334155',
                };

          const nextPoolBalance = Math.max(0, round2(availablePool - prizeValue));
          const nextLockedProfit = round2(prevLockedProfit + profitCut);
          const nextTotalRevenue = round2(prevTotalRevenue + spinCost);
          const nextTotalPaidOut = round2(prevTotalPaidOut + prizeValue);
          const nextTotalPlays = prevTotalPlays + 1;
          const nextSpinsInCycle = spinsInCycle + 1;
          const nextBalance = Math.max(0, round2(currentBalance - spinCost + prizeValue));

          const serverSig = crypto
            .createHmac('sha256', SESSION_SECRET)
            .update(
              `${spinId}|${configId}|${verifiedUser.uid}|${spinCost}|${winningPrize.id}|${prizeValue}|${cycleNumber}`
            )
            .digest('hex');

          const displayName =
            typeof userData.displayName === 'string' && userData.displayName.trim()
              ? userData.displayName.trim().slice(0, 80)
              : 'Player';
          const rewardStatus = prizeValue > 0 ? 'credited' : 'none';

          tx.update(userRef, {
            balance: nextBalance,
            lastTxId: spinId,
            updatedAt: FieldValue.serverTimestamp(),
          });

          tx.set(spinRef, {
            id: spinId,
            configId,
            userId: verifiedUser.uid,
            userName: displayName,
            cost: spinCost,
            prizeId: winningPrize.id.slice(0, 64),
            prizeLabel: winningPrize.label.slice(0, 80),
            prizeType: winningPrize.type,
            prizeValue,
            rewardStatus,
            cycleNumber,
            serverSig,
            createdAt: FieldValue.serverTimestamp(),
            updatedAt: FieldValue.serverTimestamp(),
          });

          tx.set(db.doc(`transactions/${feeTxId}`), {
            id: feeTxId,
            userId: verifiedUser.uid,
            type: 'spin_fee',
            amount: spinCost,
            description: `গিভঅ্যাওয়ে: ${winningPrize.label}`.slice(0, 160),
            refId: spinId,
            createdAt: FieldValue.serverTimestamp(),
          });

          if (prizeValue > 0) {
            tx.set(db.doc(`transactions/${rewardTxId}`), {
              id: rewardTxId,
              userId: verifiedUser.uid,
              type: 'spin_reward',
              amount: prizeValue,
              description: `অটো পুরস্কার: ${winningPrize.label}`.slice(0, 160),
              refId: spinId,
              createdAt: FieldValue.serverTimestamp(),
            });
          }

          tx.set(poolRef, {
            id: configId,
            configHash,
            cycleNumber,
            spinsInCycle: nextSpinsInCycle,
            targetSpinsPerCycle,
            spinCost,
            poolBalance: nextPoolBalance,
            lockedProfit: nextLockedProfit,
            totalRevenue: nextTotalRevenue,
            totalPaidOut: nextTotalPaidOut,
            totalPlays: nextTotalPlays,
            deck,
            updatedAt: FieldValue.serverTimestamp(),
          });

          tx.set(sharedPoolRef, {
            id: 'shared',
            poolBalance: nextPoolBalance,
            lockedProfit: nextLockedProfit,
            totalRevenue: nextTotalRevenue,
            totalPaidOut: nextTotalPaidOut,
            totalPlays: nextTotalPlays,
            updatedAt: FieldValue.serverTimestamp(),
          });

          return {
            winningIndex: picked.prizeIndex,
            winningPrize,
            prizeValue,
            rewardStatus,
            cycleNumber,
            spinsInCycle: nextSpinsInCycle,
            nextPoolBalance,
            nextLockedProfit,
            nextTotalRevenue,
            nextTotalPaidOut,
            nextBalance,
            serverSig,
            displayName,
          };
        });

        res.json({
          ok: true,
          serverHandled: true,
          autoCreditEnabled: true,
          configId,
          spinId,
          winningIndex: txResult.winningIndex,
          prize: txResult.winningPrize,
          rewardStatus: txResult.rewardStatus,
          newBalance: txResult.nextBalance,
          cycleNumber: txResult.cycleNumber,
          spinsInCycle: txResult.spinsInCycle,
          targetSpinsPerCycle,
          revenueInCycle: txResult.nextTotalRevenue,
          prizeCostInCycle: txResult.nextTotalPaidOut,
          netProfitInCycle: txResult.nextLockedProfit,
          poolBalance: txResult.nextPoolBalance,
          lockedProfit: txResult.nextLockedProfit,
          serverSig: txResult.serverSig,
          spin: {
            id: spinId,
            configId,
            userId: verifiedUser.uid,
            userName: txResult.displayName,
            cost: spinCost,
            prizeId: txResult.winningPrize.id,
            prizeLabel: txResult.winningPrize.label,
            prizeType: txResult.winningPrize.type,
            prizeValue: txResult.prizeValue,
            rewardStatus: txResult.rewardStatus,
            cycleNumber: txResult.cycleNumber,
            serverSig: txResult.serverSig,
          },
        });
        return;
      } catch (err) {
        const code = err instanceof Error ? err.message : '';
        if (code === 'INSUFFICIENT_BALANCE') {
          res.status(400).json({
            ok: false,
            error: `খেলতে আপনার ওয়ালেটে কমপক্ষে ৳${spinCost} থাকতে হবে।`,
          });
          return;
        }
        if (code === 'USER_BLOCKED') {
          res.status(403).json({
            ok: false,
            error: 'আপনার অ্যাকাউন্ট ব্লক করা হয়েছে।',
          });
          return;
        }
        if (code === 'ACCOUNT_INCOMPLETE') {
          res.status(403).json({
            ok: false,
            error: 'খেলতে আগে আপনার রেজিস্ট্রেশন সম্পূর্ণ করুন।',
          });
          return;
        }
        const rawCode = (err as { code?: unknown })?.code;
        const msg = err instanceof Error ? err.message : String(err);
        const isIamError =
          rawCode === 7 ||
          rawCode === 16 ||
          /PERMISSION_DENIED|UNAUTHENTICATED|Could not load the default credentials|insufficient permissions|Missing or insufficient/i.test(
            msg
          );
        if (isIamError) {
          console.warn(
            '[spin-draw] Server Admin SDK lacks Firestore IAM permission; falling back to local pool mode.'
          );
          // Fall through to local pool mode below so the game keeps working until IAM is granted.
        } else {
          console.error('[spin-draw] Transaction error:', err);
          res.status(500).json({
            ok: false,
            error: 'গেম সম্পন্ন করা যায়নি, আবার চেষ্টা করুন।',
          });
          return;
        }
      }
    }

    // --- FALLBACK LOCAL POOL MODE (when FIREBASE_SERVICE_ACCOUNT_JSON is not yet set on server) ---
    if (sanitizedPrizes.length < 2) {
      res.status(400).json({ ok: false, error: 'প্রাইজ তালিকা সঠিক নয়।' });
      return;
    }

    const configHash = crypto
      .createHash('sha256')
      .update(
        JSON.stringify({ configId, spinCost, targetSpinsPerCycle, sanitizedPrizes })
      )
      .digest('hex');

    let state = readSpinState(configId);
    if (!state || state.configHash !== configHash || state.deck.length === 0) {
      const nextCycleNumber = state ? state.cycleNumber + 1 : 1;
      state = {
        configHash,
        cycleNumber: nextCycleNumber,
        spinsInCycle: 0,
        targetSpinsPerCycle,
        spinCost,
        revenueInCycle: state?.revenueInCycle ?? 0,
        prizeCostInCycle: state?.prizeCostInCycle ?? 0,
        poolBalance: state?.poolBalance ?? 0,
        lockedProfit: state?.lockedProfit ?? 0,
        deck: buildProfitSafeDeck(targetSpinsPerCycle, sanitizedPrizes),
        updatedAt: Date.now(),
      };
    }

    const poolCut = round2(spinCost * SPIN_POOL_SHARE);
    const profitCut = round2(spinCost - poolCut);
    const availablePool = round2(state.poolBalance + poolCut);

    const picked = pickPoolSafeDeckSlot(state.deck, sanitizedPrizes, availablePool);
    if (picked.deckPos >= 0 && picked.deckPos < state.deck.length) {
      state.deck.splice(picked.deckPos, 1);
    }

    const basePrize = sanitizedPrizes[picked.prizeIndex] || sanitizedPrizes[0];
    const prizeValue =
      basePrize.cashValue > 0 && basePrize.cashValue <= availablePool
        ? Math.round(basePrize.cashValue)
        : 0;
    const winningPrize =
      prizeValue > 0
        ? { ...basePrize, type: 'wallet' as const, cashValue: prizeValue }
        : {
            id: basePrize.id,
            label: basePrize.cashValue > 0 ? 'আবার চেষ্টা করুন' : basePrize.label,
            type: 'empty' as const,
            cashValue: 0,
            maxWinnersPerCycle: basePrize.maxWinnersPerCycle,
            color: '#334155',
          };

    const updatedState: SpinCycleState = {
      ...state,
      spinsInCycle: state.spinsInCycle + 1,
      revenueInCycle: round2(state.revenueInCycle + spinCost),
      prizeCostInCycle: round2(state.prizeCostInCycle + prizeValue),
      poolBalance: Math.max(0, round2(availablePool - prizeValue)),
      lockedProfit: round2(state.lockedProfit + profitCut),
      updatedAt: Date.now(),
    };
    writeSpinState(configId, updatedState);

    const spinId = `spn_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
    const serverSig = crypto
      .createHmac('sha256', SESSION_SECRET)
      .update(
        `${spinId}|${configId}|${verifiedUser.uid}|${spinCost}|${winningPrize.id}|${prizeValue}|${updatedState.cycleNumber}`
      )
      .digest('hex');

    res.json({
      ok: true,
      serverHandled: false,
      autoCreditEnabled: false,
      configId,
      spinId,
      winningIndex: picked.prizeIndex,
      prize: winningPrize,
      cycleNumber: updatedState.cycleNumber,
      spinsInCycle: updatedState.spinsInCycle,
      targetSpinsPerCycle: updatedState.targetSpinsPerCycle,
      revenueInCycle: updatedState.revenueInCycle,
      prizeCostInCycle: updatedState.prizeCostInCycle,
      netProfitInCycle: updatedState.lockedProfit,
      poolBalance: updatedState.poolBalance,
      lockedProfit: updatedState.lockedProfit,
      serverSig,
    });
  });

  // --- Mobile Banking SMS Auto-Verification & Auto-Match Engine ---
  const SMS_STORE_PATH = path.join(DATA_DIR, 'sms-store.json');
  const smsWebhookLimits = new Map<string, { count: number; resetAt: number }>();

  interface SmsPaymentRecord {
    id: string;
    trxId: string;
    amount: number;
    method: 'bKash' | 'Nagad' | 'Rocket' | 'Upay' | 'Unknown';
    sender: string;
    rawSnippet: string;
    status: 'unmatched' | 'matched';
    matchedDepositId?: string;
    receivedAtMs: number;
  }

  interface SmsStoreState {
    webhookKeySalt: string;
    webhookKeyHash: string;
    webhookKeyHint: string;
    autoApproveEnabled: boolean;
    records: SmsPaymentRecord[];
    updatedAt: number;
  }

  const checkSmsWebhookLimit = (ip: string): boolean => {
    const now = Date.now();
    const entry = smsWebhookLimits.get(ip);
    if (!entry || now >= entry.resetAt) {
      if (smsWebhookLimits.size > 1000) smsWebhookLimits.clear();
      smsWebhookLimits.set(ip, { count: 1, resetAt: now + 60_000 });
      return true;
    }
    if (entry.count >= 60) return false;
    entry.count += 1;
    return true;
  };

  const readSmsStore = (): SmsStoreState => {
    try {
      if (!fs.existsSync(SMS_STORE_PATH)) {
        return {
          webhookKeySalt: '',
          webhookKeyHash: '',
          webhookKeyHint: '',
          autoApproveEnabled: true,
          records: [],
          updatedAt: Date.now(),
        };
      }
      const raw = fs.readFileSync(SMS_STORE_PATH, 'utf8');
      const parsed = JSON.parse(raw) as Partial<SmsStoreState>;
      return {
        webhookKeySalt: typeof parsed.webhookKeySalt === 'string' ? parsed.webhookKeySalt : '',
        webhookKeyHash: typeof parsed.webhookKeyHash === 'string' ? parsed.webhookKeyHash : '',
        webhookKeyHint: typeof parsed.webhookKeyHint === 'string' ? parsed.webhookKeyHint : '',
        autoApproveEnabled:
          typeof parsed.autoApproveEnabled === 'boolean' ? parsed.autoApproveEnabled : true,
        records: Array.isArray(parsed.records) ? parsed.records.slice(0, 250) : [],
        updatedAt: typeof parsed.updatedAt === 'number' ? parsed.updatedAt : Date.now(),
      };
    } catch {
      return {
        webhookKeySalt: '',
        webhookKeyHash: '',
        webhookKeyHint: '',
        autoApproveEnabled: true,
        records: [],
        updatedAt: Date.now(),
      };
    }
  };

  const writeSmsStore = (next: SmsStoreState): void => {
    ensureDataDir();
    const capped: SmsStoreState = {
      ...next,
      records: next.records.slice(0, 250),
      updatedAt: Date.now(),
    };
    const tmpPath = `${SMS_STORE_PATH}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(capped, null, 2), { mode: 0o600 });
    fs.renameSync(tmpPath, SMS_STORE_PATH);
  };

  const verifyWebhookKey = (req: express.Request, store: SmsStoreState): boolean => {
    const headerKey =
      typeof req.headers['x-webhook-key'] === 'string'
        ? req.headers['x-webhook-key'].trim()
        : '';
    const authHeader =
      typeof req.headers.authorization === 'string' &&
      req.headers.authorization.startsWith('Bearer ')
        ? req.headers.authorization.slice(7).trim()
        : '';
    const queryKey = typeof req.query.key === 'string' ? req.query.key.trim() : '';
    const provided = headerKey || authHeader || queryKey;
    if (!provided || provided.length < 8) return false;

    const envKey = (process.env.SMS_WEBHOOK_KEY || '').trim();
    if (envKey.length > 0) {
      return safeEqualStrings(provided, envKey);
    }
    if (!store.webhookKeySalt || !store.webhookKeyHash) return false;
    return verifyScrypt(provided, store.webhookKeySalt, store.webhookKeyHash);
  };

  const detectPaymentMethod = (
    text: string,
    senderHint: string
  ): 'bKash' | 'Nagad' | 'Rocket' | 'Upay' | 'Unknown' => {
    const combined = `${senderHint} ${text}`.toLowerCase();
    if (combined.includes('bkash') || combined.includes('16247')) return 'bKash';
    if (combined.includes('nagad') || combined.includes('16167')) return 'Nagad';
    if (combined.includes('rocket') || combined.includes('16216') || combined.includes('dbbl')) {
      return 'Rocket';
    }
    if (combined.includes('upay') || combined.includes('16268')) return 'Upay';
    if (/txnid:/i.test(text)) return 'Nagad';
    if (/trxid\s+[a-z0-9]/i.test(text)) return 'bKash';
    return 'Unknown';
  };

  const parseIncomingPaymentSms = (
    rawText: string,
    senderHint = ''
  ): Omit<SmsPaymentRecord, 'id' | 'status' | 'receivedAtMs'> | null => {
    const clean = rawText.replace(/\s+/g, ' ').trim();
    if (clean.length < 10) return null;

    const lower = clean.toLowerCase();
    const isIncoming =
      lower.includes('you have received') ||
      lower.includes('money received') ||
      lower.includes('cash in') ||
      lower.includes('cash-in') ||
      lower.includes('received tk') ||
      lower.includes('received bdt') ||
      lower.includes('credited') ||
      lower.includes('add money') ||
      lower.includes('received from') ||
      lower.includes('deposit');

    const isOutgoingOnly =
      !isIncoming &&
      (lower.includes('you have sent') ||
        lower.includes('cash out') ||
        lower.includes('payment of') ||
        lower.includes('mobile recharge') ||
        lower.includes('bill pay'));

    if (!isIncoming || isOutgoingOnly) return null;

    // Extract TrxID / TxnID (4 to 32 alphanumeric/underscore/hyphen characters)
    const trxMatch = clean.match(
      /(?:trx\s*id|txn\s*id|transaction\s*id|ref\s*id)\s*[:#\-]?\s*([A-Za-z0-9_\-]{4,32})/i
    );
    if (!trxMatch || !trxMatch[1]) return null;
    const trxId = trxMatch[1].trim().toUpperCase();
    if (!/^[A-Za-z0-9_\-]{4,40}$/.test(trxId)) return null;

    // Prefer amount right next to "received" / "cash in" / "amount:" to avoid grabbing Fee or Balance
    const amountPatterns = [
      /(?:received|cash[\s\-]?in|credited|amount)\s*[:\-]?\s*(?:tk\.?|bdt|৳)\s*([\d,]+(?:\.\d{1,2})?)/i,
      /(?:tk\.?|bdt|৳)\s*([\d,]+(?:\.\d{1,2})?)\s*(?:received|credited|cash[\s\-]?in)/i,
      /(?:amount)\s*[:\-]?\s*([\d,]+(?:\.\d{1,2})?)/i,
      /(?:tk\.?|bdt|৳)\s*([\d,]+(?:\.\d{1,2})?)/i,
    ];

    let amount = 0;
    for (const pattern of amountPatterns) {
      const m = clean.match(pattern);
      if (m && m[1]) {
        const parsed = Number(m[1].replace(/,/g, ''));
        if (Number.isFinite(parsed) && parsed >= 1 && parsed <= 1000000) {
          amount = Math.round(parsed * 100) / 100;
          break;
        }
      }
    }
    if (amount <= 0) return null;

    // Try extracting sender phone number if present in SMS
    let sender = senderHint.trim().slice(0, 40);
    const phoneMatch = clean.match(/(?:from|sender)\s*[:\-]?\s*(\+?88?0?1[3-9]\d{8})/i);
    if (phoneMatch && phoneMatch[1]) {
      sender = phoneMatch[1].trim().slice(0, 40);
    }

    return {
      trxId,
      amount,
      method: detectPaymentMethod(clean, senderHint),
      sender: sender || 'Mobile SMS',
      rawSnippet: clean.slice(0, 180),
    };
  };

  // Admin: Check whether server-side Firebase Admin + SMS Webhook Secret auto-deposit is configured
  app.get('/api/sms-status', (req, res) => {
    const authStore = readAuthStore();
    const sessionCheck = verifySessionToken(
      req.headers.authorization,
      authStore.tokenVersion
    );
    if (!sessionCheck.valid) {
      res.status(403).json({ ok: false, error: 'অ্যাডমিন অনুমোদন প্রয়োজন।' });
      return;
    }
    const adminState = getFirebaseAdminState();
    const webhookSecretConfigured = (process.env.SMS_WEBHOOK_SECRET || '').trim().length > 0;
    res.json({
      ok: true,
      configured: adminState.configured && webhookSecretConfigured,
      firebaseAdminConfigured: adminState.configured,
      webhookSecretConfigured,
    });
  });

  // Trigger B: Customer submits a deposit -> verify Firebase ID token, check ownership, try matching existing SMS
  app.post('/api/deposit-created', async (req, res) => {
    const adminState = getFirebaseAdminState();
    if (!adminState.configured || !adminState.auth || !adminState.firestore || !adminState.adapter) {
      res.status(503).json({
        ok: false,
        configured: false,
        error: 'Auto SMS deposit is not configured on this server.',
      });
      return;
    }

    const authHeader =
      typeof req.headers.authorization === 'string' ? req.headers.authorization : '';
    const idToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    if (!idToken) {
      res.status(401).json({ ok: false, error: 'Missing Firebase ID token' });
      return;
    }

    let decodedUid = '';
    try {
      const decoded = await adminState.auth.verifyIdToken(idToken);
      decodedUid = decoded.uid;
    } catch {
      res.status(401).json({ ok: false, error: 'Invalid Firebase ID token' });
      return;
    }

    const body = (req.body || {}) as { depositId?: unknown };
    const depositId = typeof body.depositId === 'string' ? body.depositId.trim() : '';
    if (!/^[a-zA-Z0-9_\-]{1,128}$/.test(depositId)) {
      res.status(400).json({ ok: false, error: 'Invalid depositId' });
      return;
    }

    try {
      const depSnap = await adminState.firestore.collection('deposits').doc(depositId).get();
      if (!depSnap.exists) {
        res.status(404).json({ ok: false, error: 'Deposit not found' });
        return;
      }
      const depData = depSnap.data() as { userId?: string; trxId?: string } | undefined;
      if (!depData || depData.userId !== decodedUid) {
        res.status(403).json({ ok: false, error: 'Forbidden' });
        return;
      }

      const result = await tryMatchForDeposit(adminState.adapter, depositId);
      console.log(
        `[deposit-created] status=${result.outcome} trxId=${String(depData.trxId || '')}`
      );
      res.json({
        ok: true,
        outcome: result.outcome,
        reason: result.reason || '',
      });
    } catch {
      console.warn('[deposit-created] status=error');
      res.status(500).json({ ok: false, error: 'Failed to check SMS match' });
    }
  });

  // Admin: Read SMS verification inbox & config
  app.get('/api/sms/inbox', (req, res) => {
    const authStore = readAuthStore();
    const sessionCheck = verifySessionToken(
      req.headers.authorization,
      authStore.tokenVersion
    );
    if (!sessionCheck.valid) {
      res.status(403).json({ ok: false, error: 'অ্যাডমিন অনুমোদন প্রয়োজন।' });
      return;
    }
    const envManaged = (process.env.SMS_WEBHOOK_KEY || '').trim().length > 0;
    const store = readSmsStore();
    const configured =
      envManaged || Boolean(store.webhookKeySalt && store.webhookKeyHash);
    res.json({
      ok: true,
      configured,
      envManaged,
      keyHint: envManaged ? 'ENV' : store.webhookKeyHint,
      autoApproveEnabled: store.autoApproveEnabled,
      records: store.records.slice(0, 100),
    });
  });

  // Admin: Generate or rotate SMS Webhook Secret Key (returned once to display for copying)
  app.post('/api/sms/rotate-key', (req, res) => {
    const authStore = readAuthStore();
    const sessionCheck = verifySessionToken(
      req.headers.authorization,
      authStore.tokenVersion
    );
    if (!sessionCheck.valid) {
      res.status(403).json({ ok: false, error: 'অ্যাডমিন অনুমোদন প্রয়োজন।' });
      return;
    }
    if ((process.env.SMS_WEBHOOK_KEY || '').trim().length > 0) {
      res.status(409).json({
        ok: false,
        error: 'SMS_WEBHOOK_KEY সার্ভার এনভায়রনমেন্টে সেট করা আছে।',
      });
      return;
    }
    const newKey = `btu_sms_${crypto.randomBytes(18).toString('base64url')}`;
    const salt = crypto.randomBytes(16).toString('hex');
    const hash = scryptHash(newKey, salt);
    const store = readSmsStore();
    writeSmsStore({
      ...store,
      webhookKeySalt: salt,
      webhookKeyHash: hash,
      webhookKeyHint: newKey.slice(-4),
    });
    res.json({
      ok: true,
      webhookKey: newKey,
      keyHint: newKey.slice(-4),
    });
  });

  // Admin: Toggle automatic deposit approval when SMS TrxID + Amount match
  app.post('/api/sms/settings', (req, res) => {
    const authStore = readAuthStore();
    const sessionCheck = verifySessionToken(
      req.headers.authorization,
      authStore.tokenVersion
    );
    if (!sessionCheck.valid) {
      res.status(403).json({ ok: false, error: 'অ্যাডমিন অনুমোদন প্রয়োজন।' });
      return;
    }
    const body = (req.body || {}) as { autoApproveEnabled?: unknown };
    if (typeof body.autoApproveEnabled !== 'boolean') {
      res.status(400).json({ ok: false, error: 'সঠিক স্ট্যাটাস দিন।' });
      return;
    }
    const store = readSmsStore();
    writeSmsStore({
      ...store,
      autoApproveEnabled: body.autoApproveEnabled,
    });
    res.json({ ok: true, autoApproveEnabled: body.autoApproveEnabled });
  });

  // Admin: Paste one or multiple SMS messages manually for instant auto-match & credit
  app.post('/api/sms/paste', (req, res) => {
    const authStore = readAuthStore();
    const sessionCheck = verifySessionToken(
      req.headers.authorization,
      authStore.tokenVersion
    );
    if (!sessionCheck.valid) {
      res.status(403).json({ ok: false, error: 'অ্যাডমিন অনুমোদন প্রয়োজন।' });
      return;
    }
    const body = (req.body || {}) as { rawText?: unknown; sender?: unknown };
    const rawText = typeof body.rawText === 'string' ? body.rawText.trim() : '';
    const senderHint = typeof body.sender === 'string' ? body.sender : '';
    if (!rawText) {
      res.status(400).json({ ok: false, error: 'SMS টেক্সট পেস্ট করুন।' });
      return;
    }

    // Split pasted text into individual SMS blocks (by blank line, newline containing received/cash-in, or full block)
    const chunks = rawText
      .split(/\n{2,}|\r\n\r\n|(?=(?:You have received|Money Received|Cash[\s\-]?In|Tk\.?\s*[\d,]+\s+received))/i)
      .map((s) => s.trim())
      .filter((s) => s.length >= 10);

    const store = readSmsStore();
    const existingSet = new Set(store.records.map((r) => r.trxId));
    const addedRecords: SmsPaymentRecord[] = [];
    let duplicates = 0;
    let skipped = 0;

    for (const chunk of chunks.slice(0, 30)) {
      const parsed = parseIncomingPaymentSms(chunk, senderHint);
      if (!parsed) {
        skipped++;
        continue;
      }
      if (existingSet.has(parsed.trxId)) {
        duplicates++;
        continue;
      }
      existingSet.add(parsed.trxId);
      addedRecords.push({
        id: `sms_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
        ...parsed,
        status: 'unmatched',
        receivedAtMs: Date.now(),
      });
    }

    // Fallback: if splitting failed on a single unusual line, try parsing the entire rawText once
    if (addedRecords.length === 0 && duplicates === 0) {
      const single = parseIncomingPaymentSms(rawText, senderHint);
      if (single) {
        if (existingSet.has(single.trxId)) {
          duplicates = 1;
          skipped = 0;
        } else {
          addedRecords.push({
            id: `sms_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
            ...single,
            status: 'unmatched',
            receivedAtMs: Date.now(),
          });
          skipped = 0;
        }
      }
    }

    const updatedRecords = [...addedRecords, ...store.records].slice(0, 250);
    if (addedRecords.length > 0) {
      writeSmsStore({ ...store, records: updatedRecords });
    }

    res.json({
      ok: true,
      added: addedRecords.length,
      duplicates,
      skipped,
      records: updatedRecords.slice(0, 100),
    });
  });

  // Admin: Mark SMS TrxID permanently matched after Firestore deposit approval succeeds
  app.post('/api/sms/mark-matched', (req, res) => {
    const authStore = readAuthStore();
    const sessionCheck = verifySessionToken(
      req.headers.authorization,
      authStore.tokenVersion
    );
    if (!sessionCheck.valid) {
      res.status(403).json({ ok: false, error: 'অ্যাডমিন অনুমোদন প্রয়োজন।' });
      return;
    }
    const body = (req.body || {}) as { trxId?: unknown; depositId?: unknown };
    const trxId = typeof body.trxId === 'string' ? body.trxId.trim().toUpperCase() : '';
    const depositId = typeof body.depositId === 'string' ? body.depositId.trim().slice(0, 128) : '';
    if (!trxId || !depositId) {
      res.status(400).json({ ok: false, error: 'Missing trxId or depositId' });
      return;
    }
    const store = readSmsStore();
    const nextRecords = store.records.map((r) =>
      r.trxId === trxId
        ? { ...r, status: 'matched' as const, matchedDepositId: depositId }
        : r
    );
    writeSmsStore({ ...store, records: nextRecords });
    res.json({ ok: true, records: nextRecords.slice(0, 100) });
  });

  // Admin: Delete an unmatched SMS record
  app.delete('/api/sms/record/:trxId', (req, res) => {
    const authStore = readAuthStore();
    const sessionCheck = verifySessionToken(
      req.headers.authorization,
      authStore.tokenVersion
    );
    if (!sessionCheck.valid) {
      res.status(403).json({ ok: false, error: 'অ্যাডমিন অনুমোদন প্রয়োজন।' });
      return;
    }
    const trxId = (req.params.trxId || '').trim().toUpperCase();
    const store = readSmsStore();
    const nextRecords = store.records.filter(
      (r) => !(r.trxId === trxId && r.status === 'unmatched')
    );
    writeSmsStore({ ...store, records: nextRecords });
    res.json({ ok: true, records: nextRecords.slice(0, 100) });
  });

  // Public customer-only AI Support Assistant (Gemini, business-safe, zero secret leakage)
  const aiSupportRateBuckets = new Map<string, { count: number; resetAt: number }>();
  app.post('/api/ai-support', async (req, res) => {
    const ip =
      (typeof req.headers['x-forwarded-for'] === 'string'
        ? req.headers['x-forwarded-for'].split(',')[0].trim()
        : '') ||
      req.socket?.remoteAddress ||
      'unknown';
    const now = Date.now();
    const bucket = aiSupportRateBuckets.get(ip);
    if (!bucket || now >= bucket.resetAt) {
      if (aiSupportRateBuckets.size > 2000) aiSupportRateBuckets.clear();
      aiSupportRateBuckets.set(ip, { count: 1, resetAt: now + 60_000 });
    } else if (bucket.count >= 25) {
      res.status(429).json({
        ok: false,
        error: 'অনুগ্রহ করে একটু অপেক্ষা করে আবার প্রশ্ন করুন।',
      });
      return;
    } else {
      bucket.count += 1;
    }

    const body = (req.body || {}) as {
      message?: unknown;
      history?: unknown;
      customerContext?: unknown;
    };
    const message = typeof body.message === 'string' ? body.message : '';
    const history = Array.isArray(body.history)
      ? (body.history as AiChatHistoryItem[])
      : [];

    const result = await generateAiSupportReply({
      message,
      history,
      customerContext: body.customerContext,
    });
    if (!result.ok) {
      res.status(result.status).json({ ok: false, error: result.error });
      return;
    }
    res.json({ ok: true, reply: result.reply });
  });

  // Server-side Telegram Push Alert for killed-app Admin / Vice-Admin notifications
  const adminAlertRateBuckets = new Map<string, { count: number; resetAt: number }>();
  app.post('/api/admin-alert', async (req, res) => {
    const ip =
      (typeof req.headers['x-forwarded-for'] === 'string'
        ? req.headers['x-forwarded-for'].split(',')[0].trim()
        : '') ||
      req.socket?.remoteAddress ||
      'unknown';
    const now = Date.now();
    const bucket = adminAlertRateBuckets.get(ip);
    if (!bucket || now >= bucket.resetAt) {
      if (adminAlertRateBuckets.size > 1500) adminAlertRateBuckets.clear();
      adminAlertRateBuckets.set(ip, { count: 1, resetAt: now + 60_000 });
    } else if (bucket.count >= 20) {
      res.status(429).json({ ok: false, error: 'Too many requests' });
      return;
    } else {
      bucket.count += 1;
    }

    const botToken = (process.env.TELEGRAM_BOT_TOKEN || '').trim();
    const rawChats = (process.env.TELEGRAM_ADMIN_CHAT_IDS || '').trim();
    if (!botToken || !rawChats) {
      res.json({ ok: false, configured: false });
      return;
    }

    const body = (req.body || {}) as { type?: unknown; targetId?: unknown };
    const type =
      body.type === 'order' || body.type === 'deposit' || body.type === 'message'
        ? body.type
        : null;
    const targetId = typeof body.targetId === 'string' ? body.targetId.trim() : '';
    if (!type || !/^[a-zA-Z0-9_\-]{1,128}$/.test(targetId)) {
      res.status(400).json({ ok: false, error: 'Invalid alert payload' });
      return;
    }

    const adminState = getFirebaseAdminState();
    if (!adminState.configured || !adminState.auth || !adminState.firestore) {
      res.json({ ok: false, configured: false });
      return;
    }

    const authHeader =
      typeof req.headers.authorization === 'string' ? req.headers.authorization : '';
    const idToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    if (!idToken) {
      res.status(401).json({ ok: false, error: 'Missing auth token' });
      return;
    }

    let uid = '';
    try {
      const decoded = await adminState.auth.verifyIdToken(idToken);
      uid = decoded.uid;
    } catch {
      res.status(401).json({ ok: false, error: 'Invalid auth token' });
      return;
    }

    try {
      let messageText = '';
      if (type === 'order') {
        const snap = await adminState.firestore.collection('orders').doc(targetId).get();
        if (!snap.exists) {
          res.status(404).json({ ok: false, error: 'Order not found' });
          return;
        }
        const d = snap.data() as Record<string, unknown>;
        if (d.userId !== uid) {
          res.status(403).json({ ok: false, error: 'Forbidden' });
          return;
        }
        messageText = [
          '🔔 নতুন অর্ডার এসেছে! (BlueTopUp)',
          `গেম: ${String(d.gameName || '')}`,
          `প্যাকেজ: ${String(d.packageName || '')}`,
          `মূল্য: ৳${String(d.price || 0)}`,
          `UID: ${String(d.playerUid || '')}`,
          `প্লেয়ার নাম: ${String(d.verifiedIgn || d.userName || '')}`,
          'অ্যাডমিন প্যানেল খুলে ডেলিভারি দিন।',
        ].join('\n');
      } else if (type === 'deposit') {
        const snap = await adminState.firestore.collection('deposits').doc(targetId).get();
        if (!snap.exists) {
          res.status(404).json({ ok: false, error: 'Deposit not found' });
          return;
        }
        const d = snap.data() as Record<string, unknown>;
        if (d.userId !== uid) {
          res.status(403).json({ ok: false, error: 'Forbidden' });
          return;
        }
        messageText = [
          '💰 নতুন ডিপোজিট রিকোয়েস্ট! (BlueTopUp)',
          `মেথড: ${String(d.method || '')}`,
          `টাকা: ৳${String(d.amount || 0)}`,
          `TrxID: ${String(d.trxId || '')}`,
          `কাস্টমার: ${String(d.userName || 'Customer')}`,
        ].join('\n');
      } else {
        const snap = await adminState.firestore.collection('supportThreads').doc(uid).get();
        if (!snap.exists) {
          res.status(404).json({ ok: false, error: 'Thread not found' });
          return;
        }
        const d = snap.data() as Record<string, unknown>;
        messageText = [
          '💬 নতুন কাস্টমার মেসেজ! (BlueTopUp)',
          `নাম: ${String(d.userName || 'Customer')}`,
          `মেসেজ: ${String(d.lastMessageText || '').slice(0, 300)}`,
        ].join('\n');
      }

      const result = await dispatchTelegramAdminAlert({ type, text: messageText });
      res.json(result);
    } catch {
      res.status(500).json({ ok: false, error: 'Failed to dispatch alert' });
    }
  });

  // Admin: Direct gallery video upload (MP4/WebM/MOV/OGG, max 25MB)
  const VIDEO_UPLOAD_DIR = path.resolve(DATA_DIR, 'videos');
  const ALLOWED_VIDEO_EXT: Record<string, string> = {
    'video/mp4': 'mp4',
    'video/webm': 'webm',
    'video/quicktime': 'mov',
    'video/ogg': 'ogg',
  };
  const VIDEO_MIME_BY_EXT: Record<string, string> = {
    mp4: 'video/mp4',
    webm: 'video/webm',
    mov: 'video/quicktime',
    ogg: 'video/ogg',
  };

  app.post(
    '/api/upload-video',
    express.raw({
      type: ['video/*', 'application/octet-stream'],
      limit: '25mb',
    }),
    async (req, res) => {
      // Require Owner Admin session OR verified Firebase ID token (Owner or active Sub-Admin with tutorials permission)
      const authStore = readAuthStore();
      const sessionCheck = verifySessionToken(
        req.headers.authorization,
        authStore.tokenVersion
      );
      let authorized = sessionCheck.valid;

      if (!authorized) {
        const authHeader =
          typeof req.headers.authorization === 'string'
            ? req.headers.authorization
            : '';
        const idToken = authHeader.startsWith('Bearer ')
          ? authHeader.slice(7).trim()
          : '';
        const adminState = getFirebaseAdminState();
        if (idToken && adminState.configured && adminState.auth) {
          try {
            const decoded = await adminState.auth.verifyIdToken(idToken);
            const email = (decoded.email || '').trim().toLowerCase();
            if (isAdminGoogleEmail(email)) {
              authorized = true;
            } else if (adminState.firestore && email) {
              const subSnap = await adminState.firestore
                .collection('subAdmins')
                .doc(email)
                .get();
              if (subSnap.exists) {
                const sub = subSnap.data() as {
                  active?: boolean;
                  permissions?: string[];
                };
                if (
                  sub.active === true &&
                  (!Array.isArray(sub.permissions) ||
                    sub.permissions.includes('tutorials'))
                ) {
                  authorized = true;
                }
              }
            }
          } catch {
            authorized = false;
          }
        }
      }

      if (!authorized) {
        res.status(403).json({ ok: false, error: 'ভিডিও আপলোডের জন্য অ্যাডমিন অনুমোদন প্রয়োজন।' });
        return;
      }

      const rawBuf = req.body;
      if (!Buffer.isBuffer(rawBuf) || rawBuf.length === 0) {
        res.status(400).json({ ok: false, error: 'খালি ভিডিও ফাইল। আবার চেষ্টা করুন।' });
        return;
      }
      if (rawBuf.length > 25 * 1024 * 1024) {
        res.status(413).json({ ok: false, error: 'ভিডিওটি সর্বোচ্চ ২৫ MB হতে হবে।' });
        return;
      }

      const contentType = String(req.headers['content-type'] || '')
        .split(';')[0]
        .trim()
        .toLowerCase();
      const xFileName = String(req.headers['x-video-filename'] || '').toLowerCase();
      const extFromName = xFileName.match(/\.(mp4|webm|mov|ogg)$/)?.[1] || '';
      const ext = ALLOWED_VIDEO_EXT[contentType] || extFromName || 'mp4';
      const safeMime = VIDEO_MIME_BY_EXT[ext] || 'video/mp4';

      // Optional permanent CDN upload via Cloudinary unsigned preset (recommended on Vercel)
      const cloudName = (process.env.CLOUDINARY_CLOUD_NAME || '').trim();
      const cloudPreset = (process.env.CLOUDINARY_UPLOAD_PRESET || '').trim();
      if (cloudName && cloudPreset) {
        try {
          const form = new FormData();
          form.append(
            'file',
            new Blob([new Uint8Array(rawBuf)], { type: safeMime }),
            `tutorial.${ext}`
          );
          form.append('upload_preset', cloudPreset);
          const upResp = await fetch(
            `https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/video/upload`,
            { method: 'POST', body: form }
          );
          const upData = (await upResp.json()) as {
            secure_url?: string;
            error?: { message?: string };
          };
          if (upResp.ok && upData.secure_url) {
            res.json({ ok: true, url: upData.secure_url, storage: 'cloudinary' });
            return;
          }
          res.status(502).json({
            ok: false,
            error: upData.error?.message || 'ক্লাউড ভিডিও আপলোড ব্যর্থ হয়েছে।',
          });
          return;
        } catch {
          res.status(502).json({
            ok: false,
            error: 'ক্লাউড সার্ভারে সংযোগ দেওয়া যায়নি।',
          });
          return;
        }
      }

      // Persist locally for self-hosted Node server (AI Studio / VPS)
      try {
        fs.mkdirSync(VIDEO_UPLOAD_DIR, { recursive: true });
        const fileName = `vid_${Date.now()}_${crypto.randomBytes(4).toString('hex')}.${ext}`;
        const filePath = path.join(VIDEO_UPLOAD_DIR, fileName);
        fs.writeFileSync(filePath, rawBuf);

        const proto =
          (typeof req.headers['x-forwarded-proto'] === 'string'
            ? req.headers['x-forwarded-proto'].split(',')[0].trim()
            : '') || req.protocol || 'http';
        const host = req.get('host') || `localhost:${PORT}`;
        const fullUrl = `${proto}://${host}/api/video/${fileName}`;

        res.json({
          ok: true,
          url: fullUrl,
          fileName,
          size: rawBuf.length,
          storage: 'local',
        });
      } catch {
        res.status(500).json({
          ok: false,
          error: 'ভিডিও ফাইল সংরক্ষণ করা যায়নি।',
        });
      }
    }
  );

  // Public HTTP Range video streaming for smooth mobile playback & seeking
  app.get('/api/video/:filename', (req, res) => {
    const fileName = String(req.params.filename || '').trim();
    if (!/^[a-zA-Z0-9_-]{4,80}\.(mp4|webm|mov|ogg)$/i.test(fileName)) {
      res.status(400).json({ ok: false, error: 'Invalid video file' });
      return;
    }
    const filePath = path.join(VIDEO_UPLOAD_DIR, fileName);
    if (!fs.existsSync(filePath)) {
      res.status(404).json({ ok: false, error: 'Video not found' });
      return;
    }
    const stat = fs.statSync(filePath);
    const total = stat.size;
    const ext = fileName.split('.').pop()?.toLowerCase() || 'mp4';
    const mime = VIDEO_MIME_BY_EXT[ext] || 'video/mp4';
    const range = req.headers.range;

    if (range) {
      const parts = range.replace(/bytes=/, '').split('-');
      const start = parseInt(parts[0], 10);
      const end = parts[1] ? parseInt(parts[1], 10) : total - 1;
      if (Number.isNaN(start) || start >= total || end >= total || start > end) {
        res.status(416).setHeader('Content-Range', `bytes */${total}`).end();
        return;
      }
      const chunkSize = end - start + 1;
      res.writeHead(206, {
        'Content-Range': `bytes ${start}-${end}/${total}`,
        'Accept-Ranges': 'bytes',
        'Content-Length': chunkSize,
        'Content-Type': mime,
        'Cache-Control': 'public, max-age=86400',
      });
      fs.createReadStream(filePath, { start, end }).pipe(res);
      return;
    }

    res.writeHead(200, {
      'Content-Length': total,
      'Content-Type': mime,
      'Accept-Ranges': 'bytes',
      'Cache-Control': 'public, max-age=86400',
    });
    fs.createReadStream(filePath).pipe(res);
  });

  const httpServer = http.createServer(app);
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: { server: httpServer },
      },
      appType: 'spa',
    });
    app.use('/api', (_req, res) => {
      res.status(404).json({ ok: false, error: 'API route not found' });
    });
    app.use(vite.middlewares);
  } else {
    app.use('/api', (_req, res) => {
      res.status(404).json({ ok: false, error: 'API route not found' });
    });
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(
      express.static(distDir, {
        maxAge: '1d',
        setHeaders: (res, filePath) => {
          if (filePath.endsWith('index.html') || filePath.endsWith('sw.js')) {
            res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
          } else if (/[\\/]assets[\\/](products|aistudio)[\\/]/.test(filePath)) {
            res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
          }
        },
      })
    );
    app.get('*', (_req, res) => {
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://localhost:${PORT}`);
    const adminState = getFirebaseAdminState();
    if (adminState.configured && adminState.adapter) {
      let isSweeping = false;
      let timer: ReturnType<typeof setInterval> | null = null;
      const runSweep = async () => {
        if (isSweeping || !adminState.adapter) return;
        isSweeping = true;
        try {
          const stats = await sweepRecentPendingDeposits(adminState.adapter);
          if (stats.approved > 0 || stats.needsReview > 0) {
            console.log(
              `[sms-sweep] checked=${stats.checked} approved=${stats.approved} needsReview=${stats.needsReview}`
            );
          }
        } catch (err) {
          const rawCode = (err as { code?: unknown })?.code;
          const msg = err instanceof Error ? err.message : String(err);
          const isIamError =
            rawCode === 7 ||
            rawCode === 16 ||
            /PERMISSION_DENIED|UNAUTHENTICATED|Could not load the default credentials|insufficient permissions/i.test(
              msg
            );
          if (isIamError && timer) {
            clearInterval(timer);
            timer = null;
            console.info(
              '[sms-sweep] paused: server Admin SDK lacks Firestore IAM access.'
            );
          } else {
            console.warn(`[sms-sweep] skipped: ${msg.slice(0, 120)}`);
          }
        } finally {
          isSweeping = false;
        }
      };
      timer = setInterval(() => {
        void runSweep();
      }, 60_000);
      timer.unref();
    }
  });
}

void startServer();
