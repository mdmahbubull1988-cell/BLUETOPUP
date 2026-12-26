import type { IncomingMessage, ServerResponse } from 'node:http';
import { getFirebaseAdminState } from '../server/firebaseAdmin.ts';
import { tryMatchForDeposit } from '../server/smsMatcher.ts';

interface VercelLikeRequest extends IncomingMessage {
  body?: unknown;
  headers: IncomingMessage['headers'];
}

interface VercelLikeResponse extends ServerResponse {
  status: (code: number) => VercelLikeResponse;
  json: (payload: unknown) => void;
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

  const adminState = getFirebaseAdminState();
  if (
    !adminState.configured ||
    !adminState.auth ||
    !adminState.firestore ||
    !adminState.adapter
  ) {
    res.status(503).json({
      ok: false,
      configured: false,
      error: 'Auto SMS deposit is not configured on this server.',
    });
    return;
  }

  const authHeader =
    typeof req.headers.authorization === 'string'
      ? req.headers.authorization
      : '';
  const idToken = authHeader.startsWith('Bearer ')
    ? authHeader.slice(7).trim()
    : '';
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

  const body =
    req.body && typeof req.body === 'object'
      ? (req.body as { depositId?: unknown })
      : typeof req.body === 'string' && req.body.trim()
        ? (JSON.parse(req.body) as { depositId?: unknown })
        : {};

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
    const depData = depSnap.data() as { userId?: string } | undefined;
    if (!depData || depData.userId !== decodedUid) {
      res.status(403).json({ ok: false, error: 'Forbidden' });
      return;
    }

    const result = await tryMatchForDeposit(adminState.adapter, depositId);
    res.status(200).json({
      ok: true,
      outcome: result.outcome,
      reason: result.reason || '',
    });
  } catch {
    res.status(500).json({ ok: false, error: 'Failed to check SMS match' });
  }
}
