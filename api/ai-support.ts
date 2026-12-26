import type { IncomingMessage, ServerResponse } from 'node:http';
import {
  generateAiSupportReply,
  type AiChatHistoryItem,
} from '../server/aiSupportCore.ts';

interface VercelLikeRequest extends IncomingMessage {
  body?: unknown;
  headers: IncomingMessage['headers'];
}

interface VercelLikeResponse extends ServerResponse {
  status: (code: number) => VercelLikeResponse;
  json: (payload: unknown) => void;
}

const rateBuckets = new Map<string, { count: number; resetAt: number }>();

function allowRequest(ip: string): boolean {
  const now = Date.now();
  const entry = rateBuckets.get(ip);
  if (!entry || now >= entry.resetAt) {
    if (rateBuckets.size > 1500) rateBuckets.clear();
    rateBuckets.set(ip, { count: 1, resetAt: now + 60_000 });
    return true;
  }
  if (entry.count >= 25) return false;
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
    if (total > 24_000) throw new Error('PAYLOAD_TOO_LARGE');
    chunks.push(buf);
  }
  const raw = Buffer.concat(chunks).toString('utf8').trim();
  return raw ? (JSON.parse(raw) as Record<string, unknown>) : {};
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
  if (!allowRequest(ip)) {
    res.status(429).json({
      ok: false,
      error: 'একটু বেশি মেসেজ পাঠানো হয়েছে। কয়েক সেকেন্ড পর আবার চেষ্টা করুন।',
    });
    return;
  }

  let body: Record<string, unknown>;
  try {
    body = await readBody(req);
  } catch (err) {
    if (err instanceof Error && err.message === 'PAYLOAD_TOO_LARGE') {
      res.status(413).json({ ok: false, error: 'মেসেজটি অনেক বড়।' });
      return;
    }
    res.status(400).json({ ok: false, error: 'Invalid JSON body' });
    return;
  }

  const result = await generateAiSupportReply({
    message: typeof body.message === 'string' ? body.message : '',
    history: Array.isArray(body.history) ? (body.history as AiChatHistoryItem[]) : [],
    customerContext: body.customerContext,
  });

  if (!result.ok) {
    res.status(result.status).json({ ok: false, error: result.error });
    return;
  }

  res.status(200).json({ ok: true, reply: result.reply });
}
