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
  mode?: 'service_account' | 'adc';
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
  const databaseId = (
    appletCfg.firestoreDatabaseId ||
    process.env.FIREBASE_DATABASE_ID ||
    '(default)'
  ).trim();
  const configuredProjectId = (
    appletCfg.projectId ||
    process.env.FIREBASE_PROJECT_ID ||
    ''
  ).trim();

  if (configuredProjectId === 'remixed-project-id' || databaseId === 'remixed-firestore-database-id') {
    cachedState = {
      configured: false,
      reason: 'placeholder_config',
      app: null,
      auth: null,
      firestore: null,
      adapter: null,
      databaseId,
    };
    return cachedState;
  }

  // Prefer explicit service account JSON only if provided externally; otherwise use ADC with projectId.
  if (rawServiceAccount) {
    let parsedCred: ServiceAccount & { project_id?: string; private_key?: string };
    try {
      parsedCred = JSON.parse(rawServiceAccount) as ServiceAccount & {
        project_id?: string;
        private_key?: string;
      };
      if (!parsedCred || typeof parsedCred !== 'object') {
        throw new Error('Service account JSON must be an object');
      }
    } catch {
      console.warn('[auto-deposit] FIREBASE_SERVICE_ACCOUNT_JSON is not valid JSON; trying ADC.');
      parsedCred = {};
    }

    if (parsedCred.private_key || parsedCred.privateKey) {
      try {
        const projectId = (configuredProjectId || parsedCred.project_id || parsedCred.projectId || '').trim();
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
          mode: 'service_account',
          app: adminApp,
          auth,
          firestore,
          adapter,
          databaseId,
        };
        return cachedState;
      } catch (err) {
        console.warn(
          '[auto-deposit] Failed to initialize firebase-admin with service account:',
          err instanceof Error ? err.message : 'unknown error'
        );
      }
    }
  }

  // Use ADC only when explicitly enabled (after granting Cloud Datastore User IAM to the runtime service account).
  if (process.env.ENABLE_FIREBASE_ADC !== 'true') {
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

  if (!configuredProjectId) {
    cachedState = {
      configured: false,
      reason: 'missing_project_id',
      app: null,
      auth: null,
      firestore: null,
      adapter: null,
      databaseId,
    };
    return cachedState;
  }

  try {
    const adminApp = getApps().length
      ? getApp()
      : initializeApp({
          projectId: configuredProjectId,
        });

    const firestore =
      databaseId && databaseId !== '(default)'
        ? getFirestore(adminApp, databaseId)
        : getFirestore(adminApp);
    const auth = getAuth(adminApp);
    const adapter = createFirestoreAdapter(firestore);

    cachedState = {
      configured: true,
      mode: 'adc',
      app: adminApp,
      auth,
      firestore,
      adapter,
      databaseId,
    };
    return cachedState;
  } catch (err) {
    console.warn(
      '[auto-deposit] Failed to initialize firebase-admin with ADC:',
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
