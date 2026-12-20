import fs from 'node:fs';
import path from 'node:path';
import { cert, getApp, getApps, initializeApp, type App, type ServiceAccount } from 'firebase-admin/app';
import { getAuth, type Auth } from 'firebase-admin/auth';
import { FieldValue, getFirestore, type Firestore } from 'firebase-admin/firestore';
import { timestampToMillis, type DocRefLike, type DocSnapLike, type FirestoreAdapter } from './smsMatcher.ts';

interface FirebaseAppletConfig {
  projectId?: string;
  firestoreDatabaseId?: string;
}

export interface FirebaseAdminState {
  configured: boolean;
  reason?: string;
  app: App | null;
  auth: Auth | null;
  firestore: Firestore | null;
  adapter: FirestoreAdapter | null;
  databaseId: string;
}

function readAppletConfig(): FirebaseAppletConfig {
  try {
    const cfgPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    if (!fs.existsSync(cfgPath)) return {};
    const raw = fs.readFileSync(cfgPath, 'utf8');
    return JSON.parse(raw) as FirebaseAppletConfig;
  } catch {
    return {};
  }
}

function createFirestoreAdapter(db: Firestore): FirestoreAdapter {
  const wrapSnap = (snap: FirebaseFirestore.DocumentSnapshot): DocSnapLike => ({
    exists: snap.exists,
    id: snap.id,
    ref: { id: snap.ref.id, path: snap.ref.path },
    data: () => snap.data() as Record<string, unknown> | undefined,
  });

  const toNativeRef = (ref: DocRefLike) => db.doc(ref.path);

  return {
    doc: (docPath: string): DocRefLike => {
      const native = db.doc(docPath);
      return { id: native.id, path: native.path };
    },
    findPendingDepositsByTrxId: async (trxId: string): Promise<DocSnapLike[]> => {
      const snap = await db
        .collection('deposits')
        .where('trxId', '==', trxId)
        .where('status', '==', 'pending')
        .limit(10)
        .get();
      return snap.docs.map(wrapSnap);
    },
    findUnmatchedSmsByTrxId: async (trxId: string): Promise<DocSnapLike[]> => {
      const snap = await db
        .collection('smsInbox')
        .where('trxId', '==', trxId)
        .where('status', '==', 'unmatched')
        .limit(10)
        .get();
      return snap.docs.map(wrapSnap);
    },
    findRecentPendingDeposits: async (
      sinceMs: number,
      maxCount: number
    ): Promise<DocSnapLike[]> => {
      const snap = await db
        .collection('deposits')
        .where('status', '==', 'pending')
        .limit(Math.max(1, Math.min(maxCount, 200)))
        .get();
      return snap.docs
        .filter((d) => {
          const createdMs = timestampToMillis(d.data()?.createdAt);
          return createdMs === 0 || createdMs >= sinceMs;
        })
        .map(wrapSnap);
    },
    runTransaction: async <T>(
      fn: (tx: {
        get: (ref: DocRefLike) => Promise<DocSnapLike>;
        update: (ref: DocRefLike, data: Record<string, unknown>) => unknown;
        set: (ref: DocRefLike, data: Record<string, unknown>) => unknown;
      }) => Promise<T>
    ): Promise<T> => {
      return db.runTransaction(async (nativeTx) => {
        return fn({
          get: async (ref) => wrapSnap(await nativeTx.get(toNativeRef(ref))),
          update: (ref, data) => nativeTx.update(toNativeRef(ref), data),
          set: (ref, data) => nativeTx.set(toNativeRef(ref), data),
        });
      });
    },
    nowTimestamp: () => FieldValue.serverTimestamp(),
  };
}

let cachedState: FirebaseAdminState | null = null;

export function getFirebaseAdminState(): FirebaseAdminState {
  if (cachedState) return cachedState;

  const rawServiceAccount = (process.env.FIREBASE_SERVICE_ACCOUNT_JSON || '').trim();
  const appletCfg = readAppletConfig();
  const databaseId = (appletCfg.firestoreDatabaseId || '').trim();

  if (!rawServiceAccount) {
    cachedState = {
      configured: false,
      reason: 'missing_service_account_env',
      app: null,
      auth: null,
      firestore: null,
      adapter: null,
      databaseId,
    };
    return cachedState;
  }

  let parsedCred: ServiceAccount & { project_id?: string };
  try {
    parsedCred = JSON.parse(rawServiceAccount) as ServiceAccount & { project_id?: string };
    if (!parsedCred || typeof parsedCred !== 'object') {
      throw new Error('Service account JSON must be an object');
    }
  } catch {
    console.warn('[auto-deposit] FIREBASE_SERVICE_ACCOUNT_JSON is not valid JSON; feature disabled.');
    cachedState = {
      configured: false,
      reason: 'invalid_service_account_json',
      app: null,
      auth: null,
      firestore: null,
      adapter: null,
      databaseId,
    };
    return cachedState;
  }

  try {
    const projectId = (appletCfg.projectId || parsedCred.project_id || parsedCred.projectId || '').trim();
    const adminApp = getApps().length
      ? getApp()
      : initializeApp({
          credential: cert(parsedCred),
          ...(projectId ? { projectId } : {}),
        });

    const firestore =
      databaseId && databaseId !== '(default)'
        ? getFirestore(adminApp, databaseId)
        : getFirestore(adminApp);
    const auth = getAuth(adminApp);
    const adapter = createFirestoreAdapter(firestore);

    cachedState = {
      configured: true,
      app: adminApp,
      auth,
      firestore,
      adapter,
      databaseId,
    };
    return cachedState;
  } catch (err) {
    console.warn(
      '[auto-deposit] Failed to initialize firebase-admin:',
      err instanceof Error ? err.message : 'unknown error'
    );
    cachedState = {
      configured: false,
      reason: 'init_failed',
      app: null,
      auth: null,
      firestore: null,
      adapter: null,
      databaseId,
    };
    return cachedState;
  }
}
