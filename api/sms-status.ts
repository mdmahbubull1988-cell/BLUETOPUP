import type { IncomingMessage, ServerResponse } from 'node:http';
import { getFirebaseAdminState } from '../server/firebaseAdmin.ts';

interface VercelLikeRequest extends IncomingMessage {
  headers: IncomingMessage['headers'];
}

interface VercelLikeResponse extends ServerResponse {
  status: (code: number) => VercelLikeResponse;
  json: (payload: unknown) => void;
}

const OWNER_EMAILS = new Set([
  'mdmahbubull1988@gmail.com',
  'ha7409757@gmail.com',
]);

export default async function handler(
  req: VercelLikeRequest,
  res: VercelLikeResponse
) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    res.status(405).json({ ok: false, error: 'Method not allowed' });
    return;
  }

  const adminState = getFirebaseAdminState();
  const webhookSecretConfigured =
    (process.env.SMS_WEBHOOK_SECRET || '').trim().length > 0;

  // Verify caller is a verified owner admin via Firebase ID token
  const authHeader =
    typeof req.headers.authorization === 'string'
      ? req.headers.authorization
      : '';
  const idToken = authHeader.startsWith('Bearer ')
    ? authHeader.slice(7).trim()
    : '';

  if (!idToken || !adminState.auth) {
    res.status(403).json({
      ok: false,
      error: 'অ্যাডমিন অনুমোদন প্রয়োজন।',
    });
    return;
  }

  try {
    const decoded = await adminState.auth.verifyIdToken(idToken);
    const email = (decoded.email || '').trim().toLowerCase();
    if (!decoded.email_verified || !OWNER_EMAILS.has(email)) {
      res.status(403).json({ ok: false, error: 'শুধু মূল অ্যাডমিন দেখতে পারবেন।' });
      return;
    }
  } catch {
    res.status(401).json({ ok: false, error: 'Invalid Firebase ID token' });
    return;
  }

  res.status(200).json({
    ok: true,
    configured: adminState.configured && webhookSecretConfigured,
    firebaseAdminConfigured: adminState.configured,
    webhookSecretConfigured,
  });
}
