import assert from 'node:assert/strict';
import test from 'node:test';
import {
  matchSmsWithDeposit,
  tryMatchForDeposit,
  tryMatchForSms,
  type DocRefLike,
  type DocSnapLike,
  type FirestoreAdapter,
  type TransactionLike,
} from './smsMatcher.ts';
import { parsePaymentSms } from './smsParser.ts';

// --- In-Memory Fake Firestore with Async Transaction Serialization ---
class FakeFirestore implements FirestoreAdapter {
  private docs = new Map<string, Record<string, unknown>>();
  private txChain: Promise<unknown> = Promise.resolve();

  seed(path: string, data: Record<string, unknown>) {
    this.docs.set(path, { ...data });
  }

  getDoc(path: string): Record<string, unknown> | undefined {
    const d = this.docs.get(path);
    return d ? { ...d } : undefined;
  }

  countCollection(prefix: string): number {
    let count = 0;
    for (const key of this.docs.keys()) {
      if (key.startsWith(`${prefix}/`)) count += 1;
    }
    return count;
  }

  doc(path: string): DocRefLike {
    const parts = path.split('/');
    return { id: parts[parts.length - 1] || '', path };
  }

  private snapOf(path: string): DocSnapLike {
    const data = this.docs.get(path);
    return {
      exists: Boolean(data),
      id: path.split('/').pop() || '',
      ref: this.doc(path),
      data: () => (data ? { ...data } : undefined),
    };
  }

  async findPendingDepositsByTrxId(trxId: string): Promise<DocSnapLike[]> {
    const out: DocSnapLike[] = [];
    for (const [k, v] of this.docs.entries()) {
      if (
        k.startsWith('deposits/') &&
        String(v.trxId || '').toUpperCase() === trxId.toUpperCase() &&
        v.status === 'pending'
      ) {
        out.push(this.snapOf(k));
      }
    }
    return out;
  }

  async findUnmatchedSmsByTrxId(trxId: string): Promise<DocSnapLike[]> {
    const out: DocSnapLike[] = [];
    for (const [k, v] of this.docs.entries()) {
      if (
        k.startsWith('smsInbox/') &&
        String(v.trxId || '').toUpperCase() === trxId.toUpperCase() &&
        v.status === 'unmatched'
      ) {
        out.push(this.snapOf(k));
      }
    }
    return out;
  }

  async findRecentPendingDeposits(sinceMs: number): Promise<DocSnapLike[]> {
    const out: DocSnapLike[] = [];
    for (const [k, v] of this.docs.entries()) {
      if (
        k.startsWith('deposits/') &&
        v.status === 'pending' &&
        (typeof v.createdAt !== 'number' || v.createdAt >= sinceMs)
      ) {
        out.push(this.snapOf(k));
      }
    }
    return out;
  }

  runTransaction<T>(fn: (tx: TransactionLike) => Promise<T>): Promise<T> {
    const run = async (): Promise<T> => {
      const stagedWrites: Array<() => void> = [];
      let wrote = false;
      const tx: TransactionLike = {
        get: async (ref) => {
          if (wrote) {
            throw new Error('Firestore transactions require all reads before writes!');
          }
          return this.snapOf(ref.path);
        },
        update: (ref, data) => {
          wrote = true;
          stagedWrites.push(() => {
            const current = this.docs.get(ref.path) || {};
            this.docs.set(ref.path, { ...current, ...data });
          });
        },
        set: (ref, data) => {
          wrote = true;
          stagedWrites.push(() => {
            this.docs.set(ref.path, { ...data });
          });
        },
      };
      const result = await fn(tx);
      for (const apply of stagedWrites) apply();
      return result;
    };

    const next = this.txChain.then(run, run);
    this.txChain = next.catch(() => undefined);
    return next;
  }

  nowTimestamp(): unknown {
    return Date.now();
  }
}

function seedBase(db: FakeFirestore, overrides?: { max?: number; enabled?: boolean; blocked?: boolean }) {
  db.seed('settings/storeConfig', {
    autoDepositEnabled: overrides?.enabled ?? true,
    autoApproveMax: overrides?.max ?? 50000,
    autoDepositMethods: { bKash: true, Nagad: true, Rocket: true },
  });
  db.seed('users/u1', {
    uid: 'u1',
    displayName: 'Test Customer',
    balance: 100,
    heldBalance: 0,
    lastTxId: 'init',
    isBlocked: overrides?.blocked ?? false,
    registrationCompleted: true,
  });
}

// ======================================================
// PARSER UNIT TESTS
// ======================================================

test('parses valid bKash received SMS', () => {
  const res = parsePaymentSms({
    from: 'bKash',
    text: 'You have received Tk 500.00 from 01712345678. Fee Tk 0.00. Balance Tk 1,250.00. TrxID 9K3L2M1P8Q at 19/12/2026 17:20',
  });
  assert.equal(res.ok, true);
  if (res.ok) {
    assert.equal(res.method, 'bKash');
    assert.equal(res.trxId, '9K3L2M1P8Q');
    assert.equal(res.amount, 500);
    assert.equal(res.senderNumber, '01712345678');
    assert.equal(res.docId, 'BKASH_9K3L2M1P8Q');
  }
});

test('parses valid Nagad received SMS', () => {
  const res = parsePaymentSms({
    from: 'Nagad',
    text: 'Money Received. Amount: Tk 1,000.00 Sender: 01812345678 Ref: N/A TxnID: 74ABC12XYZ Balance: Tk 2,000.00',
  });
  assert.equal(res.ok, true);
  if (res.ok) {
    assert.equal(res.method, 'Nagad');
    assert.equal(res.trxId, '74ABC12XYZ');
    assert.equal(res.amount, 1000);
    assert.equal(res.senderNumber, '01812345678');
    assert.equal(res.docId, 'NAGAD_74ABC12XYZ');
  }
});

test('parses valid Rocket received SMS from 16216', () => {
  const res = parsePaymentSms({
    from: '16216',
    text: 'Tk500.00 received from 01912345678. Fee Tk0.00. TxnId: 1234567890 Balance Tk800.00',
  });
  assert.equal(res.ok, true);
  if (res.ok) {
    assert.equal(res.method, 'Rocket');
    assert.equal(res.trxId, '1234567890');
    assert.equal(res.amount, 500);
    assert.equal(res.senderNumber, '01912345678');
    assert.equal(res.docId, 'ROCKET_1234567890');
  }
});

test('converts Bangla digits inside amount and TrxID', () => {
  const res = parsePaymentSms({
    from: 'bKash',
    text: 'You have received Tk ৫০০.০০ from ০১৭১২৩৪৫৬৭৮. Fee Tk ০.০০. TrxID 9K3L2M1P8Q',
  });
  assert.equal(res.ok, true);
  if (res.ok) {
    assert.equal(res.amount, 500);
    assert.equal(res.senderNumber, '01712345678');
  }
});

test('ignores Send Money, Cash Out, Payment, bill pay, recharge, random text, and untrusted sender', () => {
  const negatives: Array<{ from: string; text: string }> = [
    {
      from: 'bKash',
      text: 'Send Money Tk 500.00 to 01712345678 successful. Fee Tk 5.00. TrxID 9K3L2M1P8A',
    },
    {
      from: 'bKash',
      text: 'Cash Out Tk 1,000.00 to 01712345678 successful. Fee Tk 18.50. TrxID 9K3L2M1P8B',
    },
    {
      from: 'Nagad',
      text: 'Payment of Tk 300.00 to ShopX successful. TxnID: 74ABC12XY1 Balance: Tk 700.00',
    },
    {
      from: 'bKash',
      text: 'Bill pay Tk 450.00 successful. TrxID 9K3L2M1P8C',
    },
    {
      from: '16216',
      text: 'Mobile Recharge Tk 50.00 to 01912345678 successful. TxnId: 1234567899',
    },
    {
      from: 'bKash',
      text: 'Hello dear customer, enjoy exciting offers this week!',
    },
    {
      from: '01700000000',
      text: 'You have received Tk 500.00 from 01712345678. TrxID 9K3L2M1P8Z',
    },
  ];

  for (const sample of negatives) {
    const res = parsePaymentSms(sample);
    assert.equal(res.ok, false, `Expected ignored for: ${sample.text}`);
  }
});

// ======================================================
// MATCHING ENGINE TESTS
// ======================================================

test('SMS first then deposit -> auto-approves via Trigger B', async () => {
  const db = new FakeFirestore();
  seedBase(db);
  const now = Date.now();
  db.seed('smsInbox/BKASH_9K3L2M1P8Q', {
    method: 'bKash',
    trxId: '9K3L2M1P8Q',
    amount: 500,
    status: 'unmatched',
    receivedAtMs: now - 5_000,
    createdAt: now - 5_000,
  });
  db.seed('deposits/dep_1', {
    id: 'dep_1',
    userId: 'u1',
    method: 'bKash',
    mode: 'manual',
    amount: 500,
    trxId: '9K3L2M1P8Q',
    status: 'pending',
    createdAt: now,
  });

  const outcome = await tryMatchForDeposit(db, 'dep_1');
  assert.equal(outcome.outcome, 'approved');
  assert.equal(db.getDoc('deposits/dep_1')?.status, 'approved');
  assert.equal(db.getDoc('deposits/dep_1')?.approvedBy, 'auto-sms');
  assert.equal(db.getDoc('users/u1')?.balance, 600);
  assert.equal(db.getDoc('users/u1')?.lastTxId, 'dep_1');
  assert.equal(db.getDoc('smsInbox/BKASH_9K3L2M1P8Q')?.status, 'matched');
  assert.equal(db.countCollection('transactions'), 1);
});

test('deposit first then SMS -> auto-approves via Trigger A', async () => {
  const db = new FakeFirestore();
  seedBase(db);
  const now = Date.now();
  db.seed('deposits/dep_2', {
    id: 'dep_2',
    userId: 'u1',
    method: 'Nagad',
    mode: 'manual',
    amount: 1000,
    trxId: '74ABC12XYZ',
    status: 'pending',
    createdAt: now - 10_000,
  });
  db.seed('smsInbox/NAGAD_74ABC12XYZ', {
    method: 'Nagad',
    trxId: '74ABC12XYZ',
    amount: 1000,
    status: 'unmatched',
    receivedAtMs: now,
    createdAt: now,
  });

  const outcome = await tryMatchForSms(db, 'NAGAD_74ABC12XYZ', '74ABC12XYZ');
  assert.equal(outcome.outcome, 'approved');
  assert.equal(db.getDoc('users/u1')?.balance, 1100);
  assert.equal(db.getDoc('deposits/dep_2')?.approvedBy, 'auto-sms');
});

test('wrong amount -> needs_review, deposit stays pending', async () => {
  const db = new FakeFirestore();
  seedBase(db);
  const now = Date.now();
  db.seed('deposits/dep_3', {
    id: 'dep_3',
    userId: 'u1',
    method: 'bKash',
    mode: 'manual',
    amount: 600,
    trxId: 'AMT1234567',
    status: 'pending',
    createdAt: now,
  });
  db.seed('smsInbox/BKASH_AMT1234567', {
    method: 'bKash',
    trxId: 'AMT1234567',
    amount: 500,
    status: 'unmatched',
    receivedAtMs: now,
    createdAt: now,
  });

  const outcome = await tryMatchForSms(db, 'BKASH_AMT1234567', 'AMT1234567');
  assert.equal(outcome.outcome, 'needs_review');
  assert.equal(db.getDoc('deposits/dep_3')?.status, 'pending');
  assert.equal(db.getDoc('smsInbox/BKASH_AMT1234567')?.status, 'needs_review');
  assert.equal(db.getDoc('users/u1')?.balance, 100);
});

test('wrong method -> needs_review, deposit stays pending', async () => {
  const db = new FakeFirestore();
  seedBase(db);
  const now = Date.now();
  db.seed('deposits/dep_4', {
    id: 'dep_4',
    userId: 'u1',
    method: 'Nagad',
    mode: 'manual',
    amount: 500,
    trxId: 'MTH1234567',
    status: 'pending',
    createdAt: now,
  });
  db.seed('smsInbox/BKASH_MTH1234567', {
    method: 'bKash',
    trxId: 'MTH1234567',
    amount: 500,
    status: 'unmatched',
    receivedAtMs: now,
    createdAt: now,
  });

  const outcome = await tryMatchForSms(db, 'BKASH_MTH1234567', 'MTH1234567');
  assert.equal(outcome.outcome, 'needs_review');
  assert.equal(db.getDoc('deposits/dep_4')?.status, 'pending');
  assert.equal(db.getDoc('smsInbox/BKASH_MTH1234567')?.status, 'needs_review');
  assert.equal(db.getDoc('users/u1')?.balance, 100);
});

test('duplicate SMS / parallel webhook calls -> credited only once', async () => {
  const db = new FakeFirestore();
  seedBase(db);
  const now = Date.now();
  db.seed('deposits/dep_5', {
    id: 'dep_5',
    userId: 'u1',
    method: 'Rocket',
    mode: 'manual',
    amount: 500,
    trxId: '1234567890',
    status: 'pending',
    createdAt: now,
  });
  db.seed('smsInbox/ROCKET_1234567890', {
    method: 'Rocket',
    trxId: '1234567890',
    amount: 500,
    status: 'unmatched',
    receivedAtMs: now,
    createdAt: now,
  });

  const [r1, r2] = await Promise.all([
    matchSmsWithDeposit(db, 'ROCKET_1234567890', 'dep_5'),
    matchSmsWithDeposit(db, 'ROCKET_1234567890', 'dep_5'),
  ]);
  const outcomes = [r1.outcome, r2.outcome].sort();
  assert.deepEqual(outcomes, ['already_matched', 'approved']);
  assert.equal(db.getDoc('users/u1')?.balance, 600);
  assert.equal(db.countCollection('transactions'), 1);
});

test('amount above autoApproveMax -> stays pending with needs_review', async () => {
  const db = new FakeFirestore();
  seedBase(db, { max: 50000 });
  const now = Date.now();
  db.seed('deposits/dep_6', {
    id: 'dep_6',
    userId: 'u1',
    method: 'bKash',
    mode: 'manual',
    amount: 55000,
    trxId: 'BIG1234567',
    status: 'pending',
    createdAt: now,
  });
  db.seed('smsInbox/BKASH_BIG1234567', {
    method: 'bKash',
    trxId: 'BIG1234567',
    amount: 55000,
    status: 'unmatched',
    receivedAtMs: now,
    createdAt: now,
  });

  const outcome = await tryMatchForSms(db, 'BKASH_BIG1234567', 'BIG1234567');
  assert.equal(outcome.outcome, 'needs_review');
  assert.equal(db.getDoc('deposits/dep_6')?.status, 'pending');
  assert.equal(db.getDoc('users/u1')?.balance, 100);
});

test('blocked user -> stays pending with needs_review', async () => {
  const db = new FakeFirestore();
  seedBase(db, { blocked: true });
  const now = Date.now();
  db.seed('deposits/dep_7', {
    id: 'dep_7',
    userId: 'u1',
    method: 'bKash',
    mode: 'manual',
    amount: 500,
    trxId: 'BLK1234567',
    status: 'pending',
    createdAt: now,
  });
  db.seed('smsInbox/BKASH_BLK1234567', {
    method: 'bKash',
    trxId: 'BLK1234567',
    amount: 500,
    status: 'unmatched',
    receivedAtMs: now,
    createdAt: now,
  });

  const outcome = await tryMatchForSms(db, 'BKASH_BLK1234567', 'BLK1234567');
  assert.equal(outcome.outcome, 'needs_review');
  assert.equal(db.getDoc('deposits/dep_7')?.status, 'pending');
  assert.equal(db.getDoc('users/u1')?.balance, 100);
});
