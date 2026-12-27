import type { IncomingMessage, ServerResponse } from 'node:http';
import { getFirebaseAdminState } from '../server/firebaseAdmin.ts';

interface VercelLikeRequest extends IncomingMessage {
  body?: unknown;
  headers: IncomingMessage['headers'];
}

interface VercelLikeResponse extends ServerResponse {
  status: (code: number) => VercelLikeResponse;
  json: (payload: unknown) => void;
}

const alertRateBuckets = new Map<string, { count: number; resetAt: number }>();

function allowAlert(ip: string): boolean {
  const now = Date.now();
  const entry = alertRateBuckets.get(ip);
  if (!entry || now >= entry.resetAt) {
    if (alertRateBuckets.size > 1500) alertRateBuckets.clear();
    alertRateBuckets.set(ip, { count: 1, resetAt: now + 60_000 });
    return true;
  }
  if (entry.count >= 20) return false;
  entry.count += 1;
  return true;
}

async function readBody(req: VercelLikeRequest): Promise<Record<string, unknown>> {
  if (req.body && typeof req.body === 'object') return req.body as Record<string, unknown>;
  if (typeof req.body === 'string' && req.body.trim()) {
    return JSON.parse(req.body) as Record<string, unknown>;
  }
  const chunks: Buffer[] = [];
  let total = 0;
  for await (const chunk of req) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    total += buf.length;
    if (total > 8192) throw new Error('PAYLOAD_TOO_LARGE');
    chunks.push(buf);
  }
  const raw = Buffer.concat(chunks).toString('utf8').trim();
  return raw ? (JSON.parse(raw) as Record<string, unknown>) : {};
}

export async function dispatchTelegramAdminAlert(params: {
  type: 'order' | 'deposit' | 'message';
  text: string;
}): Promise<{ ok: boolean; configured: boolean; sentCount: number }> {
  const botToken = (process.env.TELEGRAM_BOT_TOKEN || '').trim();
  const rawChats = (process.env.TELEGRAM_ADMIN_CHAT_IDS || '').trim();
  if (!botToken || !rawChats) {
    return { ok: false, configured: false, sentCount: 0 };
  }

  const chatIds = rawChats
    .split(',')
    .map((id) => id.trim())
    .filter((id) => /^-?\d{5,20}$/.test(id))
    .slice(0, 10);

  if (chatIds.length === 0) {
    return { ok: false, configured: false, sentCount: 0 };
  }

  let sentCount = 0;
  for (const chatId of chatIds) {
    try {
      const resp = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: chatId,
          text: params.text.slice(0, 1000),
          disable_notification: false,
        }),
      });
      if (resp.ok) sentCount += 1;
    } catch {
      // ignore individual chat failure
    }
  }

  return { ok: sentCount > 0, configured: true, sentCount };
}

export default async function handler(req: VercelLikeRequest, res: VercelLikeResponse) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    res.status(405).json({ ok: false, error: 'Method not allowed' });
    return;
  }

  const forwarded = req.headers['x-forwarded-for'];
  const ip =
    (typeof forwarded === 'string' ? forwarded.split(',')[0].trim() : '') ||
    req.socket?.remoteAddress ||
    'unknown';
  if (!allowAlert(ip)) {
    res.status(429).json({ ok: false, error: 'Too many requests' });
    return;
  }

  const botToken = (process.env.TELEGRAM_BOT_TOKEN || '').trim();
  const rawChats = (process.env.TELEGRAM_ADMIN_CHAT_IDS || '').trim();
  if (!botToken || !rawChats) {
    res.status(200).json({ ok: false, configured: false });
    return;
  }

  let body: Record<string, unknown>;
  try {
    body = await readBody(req);
  } catch {
    res.status(400).json({ ok: false, error: 'Invalid request body' });
    return;
  }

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
    res.status(200).json({ ok: false, configured: false });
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
      const rawTrx = String(d.trxId || '');
      const phoneMatch = /^NUM-(\d{3})(?:-F(\d{1,3}))?-([A-Z0-9]{3,12})$/i.exec(rawTrx.trim());
      const netAmt = Number(d.amount || 0);
      const refLine = phoneMatch
        ? `ফোনের শেষ ৩ ডিজিট: ${phoneMatch[1]} (চার্জ ৳${phoneMatch[2] || 0}, পাঠানো ৳${netAmt + Number(phoneMatch[2] || 0)})`
        : `TrxID: ${rawTrx}`;
      messageText = [
        '💰 নতুন ডিপোজিট রিকোয়েস্ট! (BlueTopUp)',
        `মেথড: ${String(d.method || '')}`,
        `ওয়ালেটে যোগ: ৳${String(netAmt)}`,
        refLine,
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
    res.status(200).json(result);
  } catch {
    res.status(500).json({ ok: false, error: 'Failed to dispatch alert' });
  }
}
