import crypto from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { FieldValue } from 'firebase-admin/firestore';
import { getFirebaseAdminState } from '../server/firebaseAdmin.ts';
import { tryMatchForSms } from '../server/smsMatcher.ts';
import { parsePaymentSms } from '../server/smsParser.ts';

interface VercelLikeRequest extends IncomingMessage {
  body?: unknown;
  headers: IncomingMessage['headers'];
}

interface VercelLikeResponse extends ServerResponse {
  status: (code: number) => VercelLikeResponse;
  json: (payload: unknown) => void;
}

const rateLimits = new Map<string, { count: number; resetAt: number }>();

function checkLimit(ip: string): boolean {
  const now = Date.now();
  const entry = rateLimits.get(ip);
  if (!entry || now >= entry.resetAt) {
    if (rateLimits.size > 1000) rateLimits.clear();
    rateLimits.set(ip, { count: 1, resetAt: now + 60_000 });
    return true;
  }
  if (entry.count >= 60) return false;
  entry.count += 1;
  return true;
}

function constantTimeEqualSecret(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a, 'utf8').digest();
  const hashB = crypto.createHash('sha256').update(b, 'utf8').digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

async function readJsonBody(req: VercelLikeRequest): Promise<Record<string, unknown>> {
  if (req.body && typeof req.body === 'object') {
    return req.body as Record<string, unknown>;
  }
  if (typeof req.body === 'string' && req.body.trim()) {
    return JSON.parse(req.body) as Record<string, unknown>;
  }
  const chunks: Buffer[] = [];
  let total = 0;
  for await (const chunk of req) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    total += buf.length;
    if (total > 8192) {
      throw new Error('PAYLOAD_TOO_LARGE');
    }
    chunks.push(buf);
  }
  const raw = Buffer.concat(chunks).toString('utf8').trim();
  if (!raw) return {};
  try {
    return JSON.parse(raw) as Record<string, unknown>;
  } catch {
    const params = new URLSearchParams(raw);
    return Object.fromEntries(params.entries());
  }
}

export default async function handler(
  req: VercelLikeRequest,
  res: VercelLikeResponse
) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    res.status(405).json({ ok: false, error: 'Method not allowed' });
    return;
  }

  const forwarded = req.headers['x-forwarded-for'];
  const clientIp =
    (typeof forwarded === 'string' ? forwarded.split(',')[0].trim() : '') ||
    req.socket?.remoteAddress ||
    'unknown';
  if (!checkLimit(clientIp)) {
    res.status(429).json({ ok: false, error: 'Too many requests' });
    return;
  }

  const webhookSecret = (process.env.SMS_WEBHOOK_SECRET || '').trim();
  const adminState = getFirebaseAdminState();
  if (!adminState.configured || !adminState.firestore || !adminState.adapter) {
    res.status(503).json({
      ok: false,
      error:
        'Auto SMS deposit is disabled: FIREBASE_SERVICE_ACCOUNT_JSON is not configured.',
    });
    return;
  }
  if (!webhookSecret) {
    res.status(503).json({
      ok: false,
      error:
        'Auto SMS deposit is disabled: SMS_WEBHOOK_SECRET is not configured.',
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

  let body: Record<string, unknown>;
  try {
    body = await readJsonBody(req);
  } catch (err) {
    if (err instanceof Error && err.message === 'PAYLOAD_TOO_LARGE') {
      res.status(413).json({ ok: false, error: 'Payload too large (max 8kb)' });
      return;
    }
    res.status(400).json({ ok: false, error: 'Invalid request body' });
    return;
  }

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
      res.status(200).json({ ok: true, status: 'ignored', reason: parsed.reason });
    } catch {
      res.status(500).json({ ok: false, error: 'Failed to store SMS record' });
    }
    return;
  }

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
    if (
      code === 6 ||
      code === 'already-exists' ||
      String(code).toUpperCase() === 'ALREADY_EXISTS'
    ) {
      res.status(200).json({ ok: true, duplicate: true, trxId: parsed.trxId });
      return;
    }
    res.status(500).json({ ok: false, error: 'Failed to save SMS record' });
    return;
  }

  try {
    const matchResult = await tryMatchForSms(
      adminState.adapter,
      parsed.docId,
      parsed.trxId
    );
    res.status(200).json({
      ok: true,
      duplicate: false,
      trxId: parsed.trxId,
      method: parsed.method,
      amount: parsed.amount,
      status: matchResult.outcome,
    });
  } catch {
    res.status(200).json({
      ok: true,
      duplicate: false,
      trxId: parsed.trxId,
      status: 'unmatched',
    });
  }
}
