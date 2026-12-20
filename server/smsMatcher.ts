import crypto from 'node:crypto';
import type { SmsPaymentMethod } from './smsParser.ts';

export const DEFAULT_AUTO_APPROVE_MAX = 50000;
export const MAX_SMS_AGE_WINDOW_MS = 48 * 60 * 60 * 1000; // 48 hours

export type SmsInboxStatus = 'unmatched' | 'matched' | 'ignored' | 'needs_review';

export interface SmsInboxDoc {
  method: SmsPaymentMethod | 'unknown';
  trxId: string;
  amount: number;
  senderNumber: string;
  rawText: string;
  receivedAt: string;
  receivedAtMs: number;
  createdAt: unknown;
  status: SmsInboxStatus;
  matchedDepositId: string;
  matchedUserId: string;
  reason: string;
}

export interface DepositDoc {
  id: string;
  userId: string;
  userName?: string;
  method: string;
  receiverNumber?: string;
  mode: string;
  amount: number;
  trxId: string;
  status: string;
  approvedBy?: string;
  approvedAt?: unknown;
  smsId?: string;
  createdAt?: unknown;
}

export interface UserDoc {
  uid: string;
  displayName?: string;
  balance: number;
  heldBalance?: number;
  lastTxId?: string;
  isBlocked?: boolean;
  registrationCompleted?: boolean;
  updatedAt?: unknown;
}

export interface StoreSettingsDoc {
  autoDepositEnabled?: boolean;
  autoApproveMax?: number;
  autoDepositMethods?: Record<string, boolean> | string[];
}

export interface DocRefLike {
  id: string;
  path: string;
}

export interface DocSnapLike {
  exists: boolean;
  id: string;
  ref: DocRefLike;
  data: () => Record<string, unknown> | undefined;
}

export interface QuerySnapLike {
  empty: boolean;
  docs: DocSnapLike[];
}

export interface TransactionLike {
  get: (ref: DocRefLike) => Promise<DocSnapLike>;
  update: (ref: DocRefLike, data: Record<string, unknown>) => unknown;
  set: (ref: DocRefLike, data: Record<string, unknown>) => unknown;
}

export interface FirestoreAdapter {
  doc: (path: string) => DocRefLike;
  findPendingDepositsByTrxId: (trxId: string) => Promise<DocSnapLike[]>;
  findUnmatchedSmsByTrxId: (trxId: string) => Promise<DocSnapLike[]>;
  findRecentPendingDeposits: (sinceMs: number, maxCount: number) => Promise<DocSnapLike[]>;
  runTransaction: <T>(fn: (tx: TransactionLike) => Promise<T>) => Promise<T>;
  nowTimestamp: () => unknown;
}

export interface MatchOutcome {
  outcome:
    | 'approved'
    | 'already_matched'
    | 'needs_review'
    | 'unmatched'
    | 'skipped';
  reason?: string;
  depositId?: string;
  smsDocId?: string;
  userId?: string;
  amount?: number;
  txId?: string;
}

export function timestampToMillis(value: unknown): number {
  if (!value) return 0;
  if (typeof value === 'number' && Number.isFinite(value)) {
    return value < 1e12 ? value * 1000 : value;
  }
  if (value instanceof Date && Number.isFinite(value.getTime())) {
    return value.getTime();
  }
  if (typeof value === 'string') {
    const parsed = Date.parse(value);
    return Number.isFinite(parsed) ? parsed : 0;
  }
  if (typeof value === 'object') {
    const maybe = value as { toMillis?: () => number; seconds?: number; _seconds?: number };
    if (typeof maybe.toMillis === 'function') {
      const ms = maybe.toMillis();
      return Number.isFinite(ms) ? ms : 0;
    }
    if (typeof maybe.seconds === 'number') {
      return maybe.seconds * 1000;
    }
    if (typeof maybe._seconds === 'number') {
      return maybe._seconds * 1000;
    }
  }
  return 0;
}

export function isMethodAutoEnabled(
  settings: StoreSettingsDoc | undefined,
  method: string
): boolean {
  const normalized = method.trim().toLowerCase();
  const cfg = settings?.autoDepositMethods;
  if (!cfg) {
    return normalized === 'bkash' || normalized === 'nagad' || normalized === 'rocket';
  }
  if (Array.isArray(cfg)) {
    return cfg.some((item) => typeof item === 'string' && item.trim().toLowerCase() === normalized);
  }
  if (typeof cfg === 'object') {
    for (const [k, v] of Object.entries(cfg)) {
      if (k.trim().toLowerCase() === normalized) {
        return Boolean(v);
      }
    }
    return false;
  }
  return false;
}

function getAutoApproveMax(settings: StoreSettingsDoc | undefined): number {
  const raw = settings?.autoApproveMax;
  if (typeof raw === 'number' && Number.isFinite(raw) && raw >= 1 && raw <= 1_000_000) {
    return Math.round(raw);
  }
  return DEFAULT_AUTO_APPROVE_MAX;
}

function makeTxId(prefix = 'tx'): string {
  return `${prefix}_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;
}

/**
 * Attempts to match and auto-approve a specific (smsDocId, depositId) pair inside ONE
 * Firestore transaction with all reads performed before any writes.
 */
export async function matchSmsWithDeposit(
  db: FirestoreAdapter,
  smsDocId: string,
  depositId: string
): Promise<MatchOutcome> {
  const smsRef = db.doc(`smsInbox/${smsDocId}`);
  const depositRef = db.doc(`deposits/${depositId}`);
  const settingsRef = db.doc('settings/storeConfig');

  return db.runTransaction(async (tx) => {
    // --- READS FIRST ---
    const [smsSnap, depositSnap, settingsSnap] = await Promise.all([
      tx.get(smsRef),
      tx.get(depositRef),
      tx.get(settingsRef),
    ]);

    if (!smsSnap.exists || !depositSnap.exists) {
      return { outcome: 'skipped', reason: 'missing_document' };
    }

    const sms = smsSnap.data() as unknown as SmsInboxDoc;
    const deposit = depositSnap.data() as unknown as DepositDoc;
    const settings = settingsSnap.exists
      ? (settingsSnap.data() as unknown as StoreSettingsDoc)
      : undefined;

    if (sms.status === 'matched') {
      return {
        outcome: 'already_matched',
        smsDocId,
        depositId: sms.matchedDepositId || depositId,
      };
    }

    if (sms.status === 'ignored') {
      return { outcome: 'skipped', reason: 'sms_ignored', smsDocId };
    }

    if (deposit.status !== 'pending' || deposit.mode !== 'manual') {
      return { outcome: 'skipped', reason: 'deposit_not_pending', depositId };
    }

    const smsTrx = String(sms.trxId || '').trim().toUpperCase();
    const depTrx = String(deposit.trxId || '').trim().toUpperCase();
    if (!smsTrx || smsTrx !== depTrx) {
      return { outcome: 'unmatched', reason: 'trx_mismatch', smsDocId, depositId };
    }

    const userRef = db.doc(`users/${deposit.userId}`);
    const userSnap = await tx.get(userRef);

    // --- VALIDATIONS (before any writes) ---
    const smsMethod = String(sms.method || '').trim().toLowerCase();
    const depMethod = String(deposit.method || '').trim().toLowerCase();
    if (!smsMethod || smsMethod !== depMethod) {
      const reason = `পদ্ধতি অমিল (SMS: ${sms.method}, ডিপোজিট: ${deposit.method})`;
      tx.update(smsRef, {
        status: 'needs_review',
        reason,
      });
      return { outcome: 'needs_review', reason, smsDocId, depositId };
    }

    const smsAmount = Number(sms.amount);
    const depAmount = Number(deposit.amount);
    if (
      !Number.isFinite(smsAmount) ||
      !Number.isFinite(depAmount) ||
      smsAmount <= 0 ||
      smsAmount !== depAmount
    ) {
      const reason = `এমাউন্ট অমিল (SMS: ৳${smsAmount}, ডিপোজিট: ৳${depAmount})`;
      tx.update(smsRef, {
        status: 'needs_review',
        reason,
      });
      return { outcome: 'needs_review', reason, smsDocId, depositId };
    }

    if (settings?.autoDepositEnabled === false) {
      const reason = 'অটো ডিপোজিট সেটিংস বন্ধ আছে';
      tx.update(smsRef, { reason });
      return { outcome: 'unmatched', reason, smsDocId, depositId };
    }

    if (!isMethodAutoEnabled(settings, String(sms.method || ''))) {
      const reason = `${sms.method} অটো ডিপোজিট বন্ধ আছে`;
      tx.update(smsRef, { reason });
      return { outcome: 'unmatched', reason, smsDocId, depositId };
    }

    const maxAmount = getAutoApproveMax(settings);
    if (smsAmount > maxAmount) {
      const reason = `সর্বোচ্চ সীমার (৳${maxAmount}) বেশি — ম্যানুয়াল যাচাই দরকার`;
      tx.update(smsRef, {
        status: 'needs_review',
        reason,
      });
      return { outcome: 'needs_review', reason, smsDocId, depositId };
    }

    const smsMs = timestampToMillis(sms.receivedAtMs || sms.receivedAt || sms.createdAt);
    const depMs = timestampToMillis(deposit.createdAt);
    if (smsMs > 0 && depMs > 0 && Math.abs(smsMs - depMs) > MAX_SMS_AGE_WINDOW_MS) {
      const reason = 'SMS ও ডিপোজিটের সময়ের ব্যবধান ৪৮ ঘণ্টার বেশি';
      tx.update(smsRef, {
        status: 'needs_review',
        reason,
      });
      return { outcome: 'needs_review', reason, smsDocId, depositId };
    }

    if (!userSnap.exists) {
      const reason = 'কাস্টমার প্রোফাইল পাওয়া যায়নি';
      tx.update(smsRef, {
        status: 'needs_review',
        reason,
      });
      return { outcome: 'needs_review', reason, smsDocId, depositId };
    }

    const targetUser = userSnap.data() as unknown as UserDoc;
    if (targetUser.isBlocked === true) {
      const reason = 'কাস্টমারের অ্যাকাউন্ট ব্লক করা';
      tx.update(smsRef, {
        status: 'needs_review',
        reason,
      });
      return { outcome: 'needs_review', reason, smsDocId, depositId };
    }

    if (targetUser.registrationCompleted !== true) {
      const reason = 'কাস্টমারের রেজিস্ট্রেশন সম্পূর্ণ নয়';
      tx.update(smsRef, {
        status: 'needs_review',
        reason,
      });
      return { outcome: 'needs_review', reason, smsDocId, depositId };
    }

    // --- ALL CHECKS PASSED: ATOMIC WRITES ---
    const nowTs = db.nowTimestamp();
    const txId = makeTxId('tx');
    const txRef = db.doc(`transactions/${txId}`);
    const currentBalance = Number(targetUser.balance || 0);
    const nextBalance = Math.round((currentBalance + depAmount) * 100) / 100;

    tx.update(depositRef, {
      status: 'approved',
      approvedBy: 'auto-sms',
      approvedAt: nowTs,
      smsId: smsDocId,
    });

    // Exact fields written by existing manual approval in src/App.tsx
    tx.update(userRef, {
      balance: nextBalance,
      lastTxId: depositId,
      updatedAt: nowTs,
    });

    tx.set(txRef, {
      id: txId,
      userId: deposit.userId,
      type: 'deposit_approved',
      amount: depAmount,
      description: `${deposit.method} অ্যাড মানি (TrxID: ${deposit.trxId})`.slice(0, 160),
      refId: depositId,
      createdAt: nowTs,
    });

    tx.update(smsRef, {
      status: 'matched',
      matchedDepositId: depositId,
      matchedUserId: deposit.userId,
      reason: '',
    });

    return {
      outcome: 'approved',
      smsDocId,
      depositId,
      userId: deposit.userId,
      amount: depAmount,
      txId,
    };
  });
}

/**
 * Trigger A: When a new parsed SMS is stored in smsInbox, try matching it against any
 * pending deposit with the same normalized TrxID.
 */
export async function tryMatchForSms(
  db: FirestoreAdapter,
  smsDocId: string,
  trxId: string
): Promise<MatchOutcome> {
  const normalizedTrx = trxId.trim().toUpperCase();
  if (!normalizedTrx) return { outcome: 'skipped', reason: 'empty_trx_id' };

  const candidates = await db.findPendingDepositsByTrxId(normalizedTrx);
  if (candidates.length === 0) {
    return { outcome: 'unmatched', reason: 'no_pending_deposit', smsDocId };
  }

  let lastOutcome: MatchOutcome = { outcome: 'unmatched', smsDocId };
  for (const depSnap of candidates) {
    const result = await matchSmsWithDeposit(db, smsDocId, depSnap.id);
    if (result.outcome === 'approved' || result.outcome === 'already_matched') {
      return result;
    }
    lastOutcome = result;
  }
  return lastOutcome;
}

/**
 * Trigger B: When a customer submits a new deposit, check if a matching unmatched SMS
 * already arrived in smsInbox.
 */
export async function tryMatchForDeposit(
  db: FirestoreAdapter,
  depositId: string
): Promise<MatchOutcome> {
  const depositRef = db.doc(`deposits/${depositId}`);
  const depositSnap = await db.runTransaction(async (tx) => tx.get(depositRef));
  if (!depositSnap.exists) {
    return { outcome: 'skipped', reason: 'deposit_not_found', depositId };
  }
  const deposit = depositSnap.data() as unknown as DepositDoc;
  if (deposit.status !== 'pending' || deposit.mode !== 'manual') {
    return { outcome: 'skipped', reason: 'deposit_not_pending', depositId };
  }

  const normalizedTrx = String(deposit.trxId || '').trim().toUpperCase();
  if (!normalizedTrx) {
    return { outcome: 'skipped', reason: 'empty_trx_id', depositId };
  }

  const candidates = await db.findUnmatchedSmsByTrxId(normalizedTrx);
  if (candidates.length === 0) {
    return { outcome: 'unmatched', reason: 'no_matching_sms', depositId };
  }

  let lastOutcome: MatchOutcome = { outcome: 'unmatched', depositId };
  for (const smsSnap of candidates) {
    const result = await matchSmsWithDeposit(db, smsSnap.id, depositId);
    if (result.outcome === 'approved' || result.outcome === 'already_matched') {
      return result;
    }
    lastOutcome = result;
  }
  return lastOutcome;
}

/**
 * Safety sweep job: re-checks pending deposits from the last 24 hours against unmatched SMS.
 */
export async function sweepRecentPendingDeposits(
  db: FirestoreAdapter,
  nowMs = Date.now()
): Promise<{ checked: number; approved: number; needsReview: number }> {
  const sinceMs = nowMs - 24 * 60 * 60 * 1000;
  const pendingDocs = await db.findRecentPendingDeposits(sinceMs, 100);
  let approved = 0;
  let needsReview = 0;

  for (const depSnap of pendingDocs) {
    const dep = depSnap.data() as unknown as DepositDoc;
    if (!dep || dep.status !== 'pending' || dep.mode !== 'manual') continue;
    const res = await tryMatchForDeposit(db, depSnap.id);
    if (res.outcome === 'approved') approved += 1;
    else if (res.outcome === 'needs_review') needsReview += 1;
  }

  return { checked: pendingDocs.length, approved, needsReview };
}
