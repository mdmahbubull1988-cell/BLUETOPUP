import React, { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion, useReducedMotion, useScroll, useSpring } from 'motion/react';
import {
  createUserWithEmailAndPassword,
  EmailAuthProvider,
  GoogleAuthProvider,
  linkWithCredential,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  increment,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  Ban,
  BellRing,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  Gift,
  History,
  Home,
  LogOut,
  Megaphone,
  Menu,
  PhoneCall,
  PlaySquare,
  Plus,
  ShieldCheck,
  Smartphone,
  User as UserIcon,
  Wallet,
  X,
} from 'lucide-react';
import type {
  AuthModalMode,
  EmailPasswordSignInResult,
  GoogleSignInResult,
  PhoneAuthResult,
} from './components/AuthSheet';
import {
  AndroidAppIcon,
  BrandWordmark,
  PaymentMethodMark,
  TelegramIcon,
  WhatsAppIcon,
} from './components/GameArtwork';
import { BrandEntrySplash } from './components/BrandEntrySplash';
import { HomeView } from './components/HomeView';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallBanner';
import { SupportChatModal } from './components/SupportChatModal';
import { SupportFab } from './components/SupportFab';
import {
  AiSupportModal,
  type AiCustomerContextPayload,
} from './components/AiSupportModal';
import { consumeTopBackHandler, useBackHandler } from './utils/mobileBackHandler';

const AccountView = lazy(() =>
  import('./components/AccountView').then((m) => ({ default: m.AccountView }))
);
const AddMoneyView = lazy(() =>
  import('./components/AddMoneyView').then((m) => ({ default: m.AddMoneyView }))
);
const AdminAuthGate = lazy(() =>
  import('./components/AdminAuthGate').then((m) => ({ default: m.AdminAuthGate }))
);
const AdminView = lazy(() =>
  import('./components/AdminView').then((m) => ({ default: m.AdminView }))
);
const AuthSheet = lazy(() =>
  import('./components/AuthSheet').then((m) => ({ default: m.AuthSheet }))
);
const HistoryView = lazy(() =>
  import('./components/HistoryView').then((m) => ({ default: m.HistoryView }))
);
const SpinGiveawayView = lazy(() =>
  import('./components/SpinGiveawayView').then((m) => ({ default: m.SpinGiveawayView }))
);
const TopUpView = lazy(() =>
  import('./components/TopUpView').then((m) => ({ default: m.TopUpView }))
);
const TutorialView = lazy(() =>
  import('./components/TutorialView').then((m) => ({ default: m.TutorialView }))
);

const TabLoadingFallback: React.FC = () => (
  <div className="py-16 flex flex-col items-center justify-center gap-2.5 text-[#526A84]">
    <div className="w-8 h-8 rounded-full border-3 border-[#CFE3F9] border-t-[#1472D6] animate-spin" />
    <span className="text-xs font-bold">লোড হচ্ছে...</span>
  </div>
);
import { usePWAInstall } from './hooks/usePWAInstall';
import {
  ADMIN_EMAIL,
  isAdminEmail,
  isInitialSubAdminEmail,
  BANNERS,
  DEFAULT_GAMES,
  DEFAULT_PACKAGES,
  DEFAULT_SPIN_CONFIGS,
  DEFAULT_STORE_SETTINGS,
  GAMES_CATALOG,
  buildDefaultPaymentAccounts,
  formatTime12h,
  formatWhatsAppUrl,
  getEffectivePaymentAccounts,
  isStoreCurrentlyActive,
  mergeGamesWithPackages,
} from './data/catalog';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from './firebase';
import {
  extractPhoneFromAuthEmail,
  getCustomerTierStatus,
  isAuthorizedFirebaseUser,
  isPhoneAuthEmail,
  phoneToAuthEmail,
} from './utils/customerTier';
import { hashUserPassword } from './utils/passwordCrypto';
import {
  formatDepositRefLabel,
  getEffectivePhoneLast3Fee,
  parsePhoneLast3Code,
} from './utils/depositVerification';
import type {
  AdminAuditLog,
  AdminRole,
  AppTab,
  CatalogGame,
  CatalogPackage,
  CustomerReview,
  GameItem,
  GiveawayVault,
  HomeBanner,
  PackageOption,
  PaymentAccount,
  PaymentMethodName,
  PlayerLookupResult,
  PlayerUidRecord,
  RecentOrderSummary,
  ReviewStatus,
  SmsInboxRecord,
  SpinConfig,
  SpinConfigId,
  SpinPrizeType,
  SpinRecord,
  StoreSettings,
  SubAdminRecord,
  SupportThread,
  SupportThreadStatus,
  TopUpOrder,
  TutorialVideo,
  UserProfile,
  WalletDeposit,
  WalletTransaction,
  WalletWithdrawal,
} from './types';
import {
  DEFAULT_SUB_ADMIN_PERMISSIONS,
  type SubAdminPermissionKey,
} from './types';
import {
  loadAdminSoundPrefs,
  playAdminAlertSound,
  sendAdminBrowserNotification,
} from './utils/adminAlertAudio';

function toMillis(ts: unknown): number {
  if (!ts) return 0;
  if (ts instanceof Date) return ts.getTime();
  if (typeof ts === 'object' && ts !== null && 'seconds' in ts) {
    return (ts as { seconds: number }).seconds * 1000;
  }
  return 0;
}

function makeTxId(prefix = 'tx'): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

function getInitialTab(): AppTab {
  if (typeof window !== 'undefined') {
    if (
      window.location.pathname === '/admin' ||
      window.location.hash === '#admin'
    ) {
      return 'admin';
    }
  }
  return 'home';
}

function stripUndefined<T extends object>(obj: T): T {
  const out: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(obj)) {
    if (val !== undefined) {
      out[key] = val;
    }
  }
  return out as T;
}

export default function App() {
  const [showEntrySplash, setShowEntrySplash] = useState(true);
  const [activeTab, setActiveTab] = useState<AppTab>(getInitialTab);
  const [selectedGameId, setSelectedGameId] = useState<string>(GAMES_CATALOG[0].id);
  const [selectedPackageId, setSelectedPackageId] = useState<string | null>(null);

  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [dynamicGames, setDynamicGames] = useState<CatalogGame[]>([]);
  const [dynamicBanners, setDynamicBanners] = useState<HomeBanner[]>([]);
  const [paymentAccounts, setPaymentAccounts] = useState<PaymentAccount[]>([]);
  const [dynamicPackages, setDynamicPackages] = useState<CatalogPackage[]>([]);
  const [tutorialVideos, setTutorialVideos] = useState<TutorialVideo[]>([]);
  const [orders, setOrders] = useState<TopUpOrder[]>([]);
  const [deposits, setDeposits] = useState<WalletDeposit[]>([]);
  const [withdrawals, setWithdrawals] = useState<WalletWithdrawal[]>([]);
  const [transactions, setTransactions] = useState<WalletTransaction[]>([]);
  const [recentOrders, setRecentOrders] = useState<RecentOrderSummary[]>([]);
  const [publicReviews, setPublicReviews] = useState<CustomerReview[]>([]);
  const [spinConfigs, setSpinConfigs] = useState<Record<SpinConfigId, SpinConfig>>(
    DEFAULT_SPIN_CONFIGS
  );
  const [selectedSpinMode, setSelectedSpinMode] = useState<SpinConfigId>('main');
  const [mySpins, setMySpins] = useState<SpinRecord[]>([]);
  const [recentSpinWinners, setRecentSpinWinners] = useState<SpinRecord[]>([]);
  const [giveawayVault, setGiveawayVault] = useState<GiveawayVault | null>(null);
  const [storeSettings, setStoreSettings] = useState<StoreSettings>(
    DEFAULT_STORE_SETTINGS
  );

  // Admin queues + registered/logged-in users
  const [adminOrders, setAdminOrders] = useState<TopUpOrder[]>([]);
  const [adminDeposits, setAdminDeposits] = useState<WalletDeposit[]>([]);
  const [adminSmsInbox, setAdminSmsInbox] = useState<SmsInboxRecord[]>([]);
  const [adminWithdrawals, setAdminWithdrawals] = useState<WalletWithdrawal[]>([]);
  const [adminUsers, setAdminUsers] = useState<UserProfile[]>([]);
  const [adminSubAdmins, setAdminSubAdmins] = useState<SubAdminRecord[]>([]);
  const [adminAuditLogs, setAdminAuditLogs] = useState<AdminAuditLog[]>([]);
  const [ownSubAdminDoc, setOwnSubAdminDoc] = useState<SubAdminRecord | null | undefined>(
    undefined
  );
  const [adminReviews, setAdminReviews] = useState<CustomerReview[]>([]);
  const [adminSpins, setAdminSpins] = useState<SpinRecord[]>([]);

  const [authSheetOpen, setAuthSheetOpen] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<AuthModalMode>('register');
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [registrationSignalOpen, setRegistrationSignalOpen] = useState(false);
  const [adminSessionToken, setAdminSessionToken] = useState<string | null>(null);
  const prefersReducedMotion = useReducedMotion();
  const { scrollYProgress } = useScroll();
  const smoothScrollScale = useSpring(scrollYProgress, {
    stiffness: 260,
    damping: 32,
    restDelta: 0.001,
  });

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [supportModalOpen, setSupportModalOpen] = useState(false);
  const [supportChatOpen, setSupportChatOpen] = useState(false);
  const [aiSupportOpen, setAiSupportOpen] = useState(false);
  const [mySupportThread, setMySupportThread] = useState<SupportThread | null>(null);
  const [adminSupportThreads, setAdminSupportThreads] = useState<SupportThread[]>([]);
  const [installModalOpen, setInstallModalOpen] = useState(false);
  const {
    isInstallable: isAppInstallable,
    isInstalled: isAppInstalled,
    isIOS,
    isInIframe,
    isInAppBrowser,
    install: triggerPwaInstall,
  } = usePWAInstall();
  const [receiptOrder, setReceiptOrder] = useState<TopUpOrder | null>(null);
  const [copiedSupport, setCopiedSupport] = useState<string | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const autoRefundingIdsRef = useRef<Set<string>>(new Set());
  const loadedTagsRef = useRef<Set<string>>(new Set());
  const tabHistoryRef = useRef<AppTab[]>([]);
  const activeTabRef = useRef<AppTab>(activeTab);
  const lastBackExitPromptRef = useRef<number>(0);
  const exitAllowedRef = useRef<boolean>(false);
  const handlingBackPopRef = useRef<boolean>(false);

  activeTabRef.current = activeTab;

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 3400);
  }, []);

  const openAuthModal = useCallback((mode: AuthModalMode = 'register') => {
    setAuthModalMode(mode);
    setRegistrationSignalOpen(false);
    setAuthSheetOpen(true);
  }, []);

  const gamesCatalog = useMemo(
    () =>
      mergeGamesWithPackages(
        GAMES_CATALOG,
        dynamicPackages,
        dynamicGames,
        Boolean(storeSettings.packagesCustomMode)
      ),
    [dynamicPackages, dynamicGames, storeSettings.packagesCustomMode]
  );

  const effectiveBanners = useMemo(
    () => (dynamicBanners.length > 0 ? dynamicBanners : BANNERS),
    [dynamicBanners]
  );

  const effectivePaymentAccounts = useMemo(
    () => getEffectivePaymentAccounts(paymentAccounts, storeSettings),
    [paymentAccounts, storeSettings]
  );

  const selectedGame = useMemo(
    () => gamesCatalog.find((g) => g.id === selectedGameId) || gamesCatalog[0],
    [gamesCatalog, selectedGameId]
  );

  const handleAppDownloadAction = useCallback(async () => {
    if (!isAuthorizedFirebaseUser(firebaseUser)) {
      setRegistrationSignalOpen(false);
      setAuthModalMode('login');
      setAuthSheetOpen(true);
      showToast('অ্যাপ ডাউনলোড করতে আগে নম্বর অথবা Google দিয়ে লগ ইন করুন।');
      return;
    }
    if (isAppInstallable) {
      const accepted = await triggerPwaInstall();
      if (accepted) {
        showToast('BlueTopUp অ্যাপ ইনস্টল শুরু হয়েছে!');
        return;
      }
    }
    setInstallModalOpen(true);
  }, [firebaseUser, isAppInstallable, triggerPwaInstall, showToast]);

  // Register Android Back / swipe-back handlers for all top-level app overlays
  useBackHandler(mobileMenuOpen, () => setMobileMenuOpen(false), 45);
  useBackHandler(authSheetOpen, () => setAuthSheetOpen(false), 55);
  useBackHandler(
    Boolean(receiptOrder),
    () => setReceiptOrder(null),
    45
  );
  useBackHandler(supportModalOpen, () => setSupportModalOpen(false), 45);
  useBackHandler(installModalOpen, () => setInstallModalOpen(false), 45);
  useBackHandler(
    registrationSignalOpen && !authSheetOpen,
    () => setRegistrationSignalOpen(false),
    35
  );

  // Android mobile Back button & gesture swipe-back history guard
  useEffect(() => {
    const pushGuard = () => {
      const url = `${window.location.pathname}${window.location.search}${window.location.hash}`;
      window.history.pushState({ __btuGuard: 'app' }, '', url);
    };

    if (!window.history.state || !window.history.state.__btuGuard) {
      const currentUrl = `${window.location.pathname}${window.location.search}${window.location.hash}`;
      window.history.replaceState({ __btuGuard: 'root' }, '', currentUrl);
      pushGuard();
    }

    const onPopState = () => {
      if (exitAllowedRef.current) return;
      if (handlingBackPopRef.current) return;
      handlingBackPopRef.current = true;

      try {
        // 1. Close topmost open modal, sheet, drawer, or inner Admin section first
        if (consumeTopBackHandler()) {
          pushGuard();
          return;
        }

        // 2. Step back through visited app tabs
        const prevTab = tabHistoryRef.current.pop();
        if (prevTab && prevTab !== activeTabRef.current) {
          setActiveTab(prevTab);
          if (prevTab === 'admin') {
            window.history.replaceState({ __btuGuard: 'app' }, '', '#admin');
          } else if (window.location.hash === '#admin' || window.location.pathname === '/admin') {
            window.history.replaceState({ __btuGuard: 'app' }, '', '/');
          }
          window.scrollTo({ top: 0, behavior: 'smooth' });
          pushGuard();
          return;
        }

        // 3. If not on Home (e.g. opened directly on #admin or deep link), return Home first
        if (activeTabRef.current !== 'home') {
          setActiveTab('home');
          if (window.location.hash === '#admin' || window.location.pathname === '/admin') {
            window.history.replaceState({ __btuGuard: 'app' }, '', '/');
          }
          window.scrollTo({ top: 0, behavior: 'smooth' });
          pushGuard();
          return;
        }

        // 4. On Home with nothing open: double-Back within 2.2s exits the app
        const now = Date.now();
        if (now - lastBackExitPromptRef.current < 2200) {
          exitAllowedRef.current = true;
          window.history.back();
          return;
        }

        lastBackExitPromptRef.current = now;
        showToast('অ্যাপ থেকে বের হতে আবার ব্যাক চাপুন');
        pushGuard();
      } finally {
        window.setTimeout(() => {
          handlingBackPopRef.current = false;
        }, 0);
      }
    };

    const onHashChange = () => {
      if (window.location.hash === '#admin' || window.location.pathname === '/admin') {
        if (activeTabRef.current !== 'admin') {
          tabHistoryRef.current.push(activeTabRef.current);
          setActiveTab('admin');
        }
      }
    };

    window.addEventListener('popstate', onPopState);
    window.addEventListener('hashchange', onHashChange);
    return () => {
      window.removeEventListener('popstate', onPopState);
      window.removeEventListener('hashchange', onHashChange);
    };
  }, [showToast]);

  // Subscribe to Auth State, Ensure Profile, and Log Login Timestamp for Admin Visibility
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      setAuthReady(true);
      if (!user) {
        setProfile(null);
        setOrders([]);
        setDeposits([]);
        setWithdrawals([]);
        setTransactions([]);
        setMySpins([]);
        setRecentSpinWinners([]);
        setAdminOrders([]);
        setAdminDeposits([]);
        setAdminWithdrawals([]);
        setAdminUsers([]);
        setAdminSpins([]);
        return;
      }

      if (!isAuthorizedFirebaseUser(user)) {
        return;
      }

      const userPath = `users/${user.uid}`;
      const userRef = doc(db, 'users', user.uid);
      const isPhoneUser = isPhoneAuthEmail(user.email);
      try {
        const snap = await getDoc(userRef);
        if (!snap.exists()) {
          if (isPhoneUser) {
            // Phone registration handler writes the doc with the user's chosen display name.
            // Keep null here briefly so we don't race registration.
            return;
          }
          const isAdminUser = user.emailVerified && isAdminEmail(user.email);
          const seedDisplay = (
            user.displayName || (isAdminUser ? 'Admin' : 'Player')
          )
            .trim()
            .slice(0, 80);
          const validGooglePhoto =
            user.photoURL && /^https?:\/\//i.test(user.photoURL) && user.photoURL.length <= 2000
              ? user.photoURL
              : '';
          const seedProfile: UserProfile = {
            uid: user.uid,
            displayName: seedDisplay || (isAdminUser ? 'Admin' : 'Player'),
            email: (user.email || ADMIN_EMAIL).slice(0, 120),
            ...(validGooglePhoto ? { photoUrl: validGooglePhoto } : {}),
            authMethod: 'google',
            phoneVerified: false,
            registrationCompleted: false,
            balance: 0,
            heldBalance: 0,
            totalOrders: 0,
            totalSpent: 0,
            lastTxId: 'init',
          };
          await setDoc(userRef, {
            ...seedProfile,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          setProfile(seedProfile);
        } else if (typeof snap.data().heldBalance !== 'number') {
          await updateDoc(userRef, {
            heldBalance: 0,
            updatedAt: serverTimestamp(),
          });
        } else {
          // Record latest login once per browser session
          const loginFlagKey = `btu_login_seen_${user.uid}`;
          if (!window.sessionStorage.getItem(loginFlagKey)) {
            window.sessionStorage.setItem(loginFlagKey, '1');
            const existingName =
              (snap.data().displayName as string) || user.displayName || 'Player';
            await updateDoc(userRef, {
              displayName: existingName.slice(0, 80),
              updatedAt: serverTimestamp(),
            });
          }
        }
      } catch (error) {
        const code = (error as { code?: string })?.code || '';
        const msg = error instanceof Error ? error.message : String(error);
        if (code === 'permission-denied' || msg.toLowerCase().includes('permission')) {
          console.warn(
            '[users] Publish updated firestore.rules in Firebase Console to enable full profile features.'
          );
          return;
        }
        handleFirestoreError(error, OperationType.WRITE, userPath);
      }
    });

    return () => unsubscribe();
  }, []);

  // Subscribe to Store Settings
  useEffect(() => {
    const path = 'settings/storeConfig';
    const unsubscribe = onSnapshot(
      doc(db, 'settings', 'storeConfig'),
      (snap) => {
        if (snap.exists()) {
          setStoreSettings({
            ...DEFAULT_STORE_SETTINGS,
            ...(snap.data() as Partial<StoreSettings>),
          });
        } else {
          setStoreSettings(DEFAULT_STORE_SETTINGS);
        }
      },
      (error) => {
        handleFirestoreError(error, OperationType.GET, path);
      }
    );
    return () => unsubscribe();
  }, []);

  // Subscribe to all 3 Giveaway Mini-Game Configs (main, mystery_box, scratch_card)
  useEffect(() => {
    const modeIds: SpinConfigId[] = ['main', 'mystery_box', 'scratch_card'];
    const unsubs = modeIds.map((modeId) => {
      const path = `spinConfig/${modeId}`;
      const fallback = DEFAULT_SPIN_CONFIGS[modeId];
      return onSnapshot(
        doc(db, 'spinConfig', modeId),
        (snap) => {
          setSpinConfigs((prev) => {
            if (!snap.exists()) {
              return { ...prev, [modeId]: fallback };
            }
            const raw = snap.data() as Partial<SpinConfig>;
            return {
              ...prev,
              [modeId]: {
                ...fallback,
                ...raw,
                id: modeId,
                prizes:
                  Array.isArray(raw.prizes) && raw.prizes.length >= 2
                    ? raw.prizes
                    : fallback.prizes,
              },
            };
          });
        },
        (error) => {
          handleFirestoreError(error, OperationType.GET, path);
        }
      );
    });
    return () => {
      unsubs.forEach((u) => u());
    };
  }, []);

  // Safely attach validated Google Ads / Meta Pixel tracking tags when configured by Admin
  useEffect(() => {
    const gtagId = (storeSettings.googleTagId || '').trim().toUpperCase();
    if (/^(G|AW|GT)-[A-Z0-9]{4,18}$/.test(gtagId) && !loadedTagsRef.current.has(`g:${gtagId}`)) {
      loadedTagsRef.current.add(`g:${gtagId}`);
      const win = window as unknown as {
        dataLayer?: unknown[];
        gtag?: (...args: unknown[]) => void;
      };
      win.dataLayer = win.dataLayer || [];
      if (!win.gtag) {
        win.gtag = function gtagProxy(...args: unknown[]) {
          win.dataLayer?.push(args);
        };
      }
      win.gtag('js', new Date());
      win.gtag('config', gtagId);
      const s = document.createElement('script');
      s.async = true;
      s.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(gtagId)}`;
      document.head.appendChild(s);
    }

    const fbId = (storeSettings.fbPixelId || '').trim();
    if (/^[0-9]{8,22}$/.test(fbId) && !loadedTagsRef.current.has(`fb:${fbId}`)) {
      loadedTagsRef.current.add(`fb:${fbId}`);
      type FbqFunc = ((...args: unknown[]) => void) & {
        queue: unknown[];
        loaded: boolean;
        version: string;
        callMethod?: (...args: unknown[]) => void;
        push: (...args: unknown[]) => void;
      };
      const win = window as unknown as {
        fbq?: FbqFunc;
        _fbq?: FbqFunc;
      };
      if (!win.fbq) {
        const fbqFn: FbqFunc = Object.assign(
          function (...args: unknown[]) {
            if (fbqFn.callMethod) {
              fbqFn.callMethod(...args);
            } else {
              fbqFn.queue.push(args);
            }
          },
          {
            queue: [] as unknown[],
            loaded: true,
            version: '2.0',
            push: (...args: unknown[]) => fbqFn(...args),
          }
        );
        win.fbq = fbqFn;
        if (!win._fbq) win._fbq = fbqFn;
        const scriptEl = document.createElement('script');
        scriptEl.async = true;
        scriptEl.src = 'https://connect.facebook.net/en_US/fbevents.js';
        document.head.appendChild(scriptEl);
      }
      win.fbq('init', fbId);
      win.fbq('track', 'PageView');
    }
  }, [storeSettings.googleTagId, storeSettings.fbPixelId]);

  // Subscribe to Dynamic Product Catalog Packages, Games, Banners & Payment Accounts
  useEffect(() => {
    const pkgQ = query(
      collection(db, 'packages'),
      where('sortOrder', '>=', 0),
      limit(150)
    );
    const unsubPackages = onSnapshot(
      pkgQ,
      (snap) => {
        const items = snap.docs
          .map((d) => d.data() as CatalogPackage)
          .sort((a, b) => a.sortOrder - b.sortOrder);
        setDynamicPackages(items);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'packages');
      }
    );

    const gamesQ = query(
      collection(db, 'games'),
      where('sortOrder', '>=', 0),
      limit(100)
    );
    const unsubGames = onSnapshot(
      gamesQ,
      (snap) => {
        const items = snap.docs
          .map((d) => d.data() as CatalogGame)
          .sort((a, b) => a.sortOrder - b.sortOrder);
        setDynamicGames(items);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'games');
      }
    );

    const bannersQ = query(
      collection(db, 'banners'),
      where('sortOrder', '>=', 0),
      limit(50)
    );
    const unsubBanners = onSnapshot(
      bannersQ,
      (snap) => {
        const items = snap.docs
          .map((d) => d.data() as HomeBanner)
          .sort((a, b) => a.sortOrder - b.sortOrder);
        setDynamicBanners(items);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'banners');
      }
    );

    const accountsQ = query(
      collection(db, 'paymentAccounts'),
      where('sortOrder', '>=', 0),
      limit(50)
    );
    const unsubAccounts = onSnapshot(
      accountsQ,
      (snap) => {
        const items = snap.docs
          .map((d) => d.data() as PaymentAccount)
          .sort((a, b) => a.sortOrder - b.sortOrder);
        setPaymentAccounts(items);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'paymentAccounts');
      }
    );

    return () => {
      unsubPackages();
      unsubGames();
      unsubBanners();
      unsubAccounts();
    };
  }, []);

  // Subscribe to public Recent Orders feed (PII-free)
  useEffect(() => {
    const path = 'recentOrders';
    const q = query(
      collection(db, path),
      where('isPublic', '==', true),
      limit(10)
    );
    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const items = snapshot.docs
          .map((d) => d.data() as RecentOrderSummary)
          .sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt))
          .slice(0, 5);
        setRecentOrders(items);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    );
    return () => unsubscribe();
  }, []);

  // Subscribe to public approved Customer Reviews in Firebase
  useEffect(() => {
    const path = 'reviews';
    const q = query(
      collection(db, path),
      where('status', '==', 'approved'),
      limit(20)
    );
    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const items = snapshot.docs
          .map((d) => d.data() as CustomerReview)
          .sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
        setPublicReviews(items);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    );
    return () => unsubscribe();
  }, []);

  const uid = firebaseUser?.uid;
  const emailVerified = isAuthorizedFirebaseUser(firebaseUser);
  const lowerUserEmail = (firebaseUser?.email || '').trim().toLowerCase();
  const isOwnerAdmin = Boolean(
    firebaseUser &&
      firebaseUser.emailVerified &&
      isAdminEmail(firebaseUser.email)
  );
  const isSubAdminUser = Boolean(
    firebaseUser &&
      firebaseUser.emailVerified &&
      !isOwnerAdmin &&
      ((ownSubAdminDoc && ownSubAdminDoc.active === true) ||
        (isInitialSubAdminEmail(lowerUserEmail) && ownSubAdminDoc === null))
  );
  const isAdmin = isOwnerAdmin || isSubAdminUser;
  const adminRole: AdminRole = isOwnerAdmin ? 'owner' : 'sub_admin';
  const activeSubAdminPermissions = useMemo<SubAdminPermissionKey[] | undefined>(() => {
    if (isOwnerAdmin) return undefined;
    if (ownSubAdminDoc && Array.isArray(ownSubAdminDoc.permissions)) {
      return ownSubAdminDoc.permissions;
    }
    return DEFAULT_SUB_ADMIN_PERMISSIONS;
  }, [isOwnerAdmin, ownSubAdminDoc]);

  // Read own subAdmin record (1 tiny doc read) for non-owner verified Google users
  useEffect(() => {
    if (
      !authReady ||
      !firebaseUser ||
      !firebaseUser.emailVerified ||
      isOwnerAdmin ||
      !/^[a-z0-9._%+\-]+@[a-z0-9.\-]+\.[a-z]{2,}$/.test(lowerUserEmail)
    ) {
      setOwnSubAdminDoc(undefined);
      return;
    }
    const subRef = doc(db, 'subAdmins', lowerUserEmail);
    const unsubOwnSub = onSnapshot(
      subRef,
      (snap) => {
        if (!snap.exists()) {
          setOwnSubAdminDoc(null);
          return;
        }
        setOwnSubAdminDoc(snap.data() as SubAdminRecord);
      },
      () => {
        // Non-sub-admin accounts or unpublished rules safely fall back to initial constant check
        setOwnSubAdminDoc(isInitialSubAdminEmail(lowerUserEmail) ? null : undefined);
      }
    );
    return () => unsubOwnSub();
  }, [authReady, firebaseUser, isOwnerAdmin, lowerUserEmail]);

  const effectiveAdminSubAdmins = useMemo<SubAdminRecord[]>(() => {
    const map = new Map<string, SubAdminRecord>();
    for (const sa of adminSubAdmins) {
      map.set(sa.id.toLowerCase(), sa);
    }
    if (!map.has('mdarmans1001@gmail.com')) {
      map.set('mdarmans1001@gmail.com', {
        id: 'mdarmans1001@gmail.com',
        email: 'mdarmans1001@gmail.com',
        displayName: 'Arman (Sub-Admin)',
        active: true,
        role: 'sub_admin',
        addedBy: ADMIN_EMAIL,
      });
    }
    return Array.from(map.values()).sort((a, b) => a.email.localeCompare(b.email));
  }, [adminSubAdmins]);

  const writeAuditLog = useCallback(
    async (action: string, summary: string, targetId: string) => {
      if (!firebaseUser?.email || !isAdmin) return;
      try {
        const logId = makeTxId('log');
        await setDoc(doc(db, 'adminLogs', logId), {
          id: logId,
          actorEmail: firebaseUser.email.trim().toLowerCase().slice(0, 120),
          actorRole: isOwnerAdmin ? 'owner' : 'sub_admin',
          action: action.slice(0, 64),
          summary: summary.slice(0, 240),
          targetId: targetId.slice(0, 128),
          createdAt: serverTimestamp(),
        });
      } catch {
        // non-fatal if new firestore.rules aren't published yet
      }
    },
    [firebaseUser?.email, isAdmin, isOwnerAdmin]
  );

  // Load tutorial videos only when Tutorial or Admin tab is opened (reduces startup reads)
  useEffect(() => {
    if (activeTab !== 'tutorial' && !(isAdmin && activeTab === 'admin')) return;
    const tutorialsQ = query(
      collection(db, 'tutorials'),
      where('sortOrder', '>=', 0),
      limit(50)
    );
    const unsubTutorials = onSnapshot(
      tutorialsQ,
      (snap) => {
        const items = snap.docs
          .map((d) => d.data() as TutorialVideo)
          .sort((a, b) => a.sortOrder - b.sortOrder);
        setTutorialVideos(items);
      },
      (error) => {
        const code = (error as { code?: string })?.code || '';
        const msg = error instanceof Error ? error.message : String(error);
        if (
          code === 'permission-denied' ||
          msg.toLowerCase().includes('permission')
        ) {
          setTutorialVideos([]);
          console.warn(
            '[tutorials] Publish updated firestore.rules in Firebase Console to enable tutorial videos.'
          );
          return;
        }
        handleFirestoreError(error, OperationType.LIST, 'tutorials');
      }
    );
    return () => unsubTutorials();
  }, [activeTab, isAdmin]);

  // Subscribe to pre-funded Giveaway Prize Money Vault only when Spin or Admin tab is open
  useEffect(() => {
    if (!authReady || !uid || !emailVerified) {
      setGiveawayVault(null);
      return;
    }
    if (activeTab !== 'spin' && !(isAdmin && activeTab === 'admin')) return;
    const vaultRef = doc(db, 'giveawayVault', 'shared');
    const unsubVault = onSnapshot(
      vaultRef,
      (snap) => {
        if (!snap.exists()) {
          setGiveawayVault(null);
          return;
        }
        setGiveawayVault(snap.data() as GiveawayVault);
      },
      (error) => {
        const code = (error as { code?: string })?.code || '';
        const msg = error instanceof Error ? error.message : String(error);
        if (code === 'permission-denied' || msg.toLowerCase().includes('permission')) {
          setGiveawayVault(null);
          console.warn(
            '[giveawayVault] Publish updated firestore.rules in Firebase Console to enable pre-funded instant auto-credit.'
          );
          return;
        }
        handleFirestoreError(error, OperationType.GET, 'giveawayVault/shared');
      }
    );
    return () => unsubVault();
  }, [authReady, uid, emailVerified, activeTab, isAdmin]);

  // Subscribe to User Profile, Orders, Deposits, Withdrawals, and Transactions
  useEffect(() => {
    if (!authReady || !uid || !emailVerified) return;

    const unsubProfile = onSnapshot(
      doc(db, 'users', uid),
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as UserProfile;
          setProfile({
            ...data,
            heldBalance: data.heldBalance ?? 0,
          });
        } else {
          setProfile(null);
        }
      },
      (error) => {
        handleFirestoreError(error, OperationType.GET, `users/${uid}`);
      }
    );

    const unsubOrders = onSnapshot(
      query(collection(db, 'orders'), where('userId', '==', uid), limit(30)),
      (snap) => {
        const list = snap.docs
          .map((d) => d.data() as TopUpOrder)
          .sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
        setOrders(list);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'orders');
      }
    );

    const unsubDeposits = onSnapshot(
      query(collection(db, 'deposits'), where('userId', '==', uid), limit(30)),
      (snap) => {
        const list = snap.docs
          .map((d) => d.data() as WalletDeposit)
          .sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
        setDeposits(list);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'deposits');
      }
    );

    const unsubWithdrawals = onSnapshot(
      query(collection(db, 'withdrawals'), where('userId', '==', uid), limit(30)),
      (snap) => {
        const list = snap.docs
          .map((d) => d.data() as WalletWithdrawal)
          .sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
        setWithdrawals(list);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'withdrawals');
      }
    );

    const unsubTransactions = onSnapshot(
      query(collection(db, 'transactions'), where('userId', '==', uid), limit(50)),
      (snap) => {
        const list = snap.docs
          .map((d) => d.data() as WalletTransaction)
          .sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
        setTransactions(list);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'transactions');
      }
    );

    const unsubMySpins = onSnapshot(
      query(collection(db, 'spins'), where('userId', '==', uid), limit(25)),
      (snap) => {
        const list = snap.docs
          .map((d) => d.data() as SpinRecord)
          .sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
        setMySpins(list);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'spins');
      }
    );

    const unsubRecentSpinWinners = onSnapshot(
      query(collection(db, 'spins'), where('prizeValue', '>', 0), limit(15)),
      (snap) => {
        const list = snap.docs
          .map((d) => d.data() as SpinRecord)
          .sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
        setRecentSpinWinners(list);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'spins');
      }
    );

    return () => {
      unsubProfile();
      unsubOrders();
      unsubDeposits();
      unsubWithdrawals();
      unsubTransactions();
      unsubMySpins();
      unsubRecentSpinWinners();
    };
  }, [authReady, uid, emailVerified]);

  // Subscribe to signed-in customer's own single support chat summary doc (unread badge + status)
  useEffect(() => {
    if (!authReady || !uid) {
      setMySupportThread(null);
      return;
    }
    const unsub = onSnapshot(
      doc(db, 'supportThreads', uid),
      (snap) => {
        if (!snap.exists()) {
          setMySupportThread(null);
          return;
        }
        setMySupportThread({
          id: snap.id,
          ...(snap.data() as Omit<SupportThread, 'id'>),
        });
      },
      () => {
        // graceful fallback before updated firestore.rules publish
        setMySupportThread(null);
      }
    );
    return () => unsub();
  }, [authReady, uid]);

  // Keep live Admin/Vice-Admin queues active even outside the Admin tab so background order/deposit/message alarms always fire!
  useEffect(() => {
    if (!authReady || !isAdmin) return;

    const unsubAdminOrders = onSnapshot(
      query(collection(db, 'orders'), limit(100)),
      (snap) => {
        const list = snap.docs
          .map((d) => d.data() as TopUpOrder)
          .sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
        setAdminOrders(list);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'orders');
      }
    );

    const unsubAdminDeposits = onSnapshot(
      query(collection(db, 'deposits'), limit(100)),
      (snap) => {
        const list = snap.docs
          .map((d) => d.data() as WalletDeposit)
          .sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
        setAdminDeposits(list);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'deposits');
      }
    );

    const unsubAdminReviews = onSnapshot(
      query(collection(db, 'reviews'), limit(100)),
      (snap) => {
        const list = snap.docs
          .map((d) => d.data() as CustomerReview)
          .sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
        setAdminReviews(list);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'reviews');
      }
    );

    const unsubAdminSpins = onSnapshot(
      query(collection(db, 'spins'), limit(100)),
      (snap) => {
        const list = snap.docs
          .map((d) => d.data() as SpinRecord)
          .sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
        setAdminSpins(list);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'spins');
      }
    );

    const unsubSupportThreads = onSnapshot(
      query(collection(db, 'supportThreads'), limit(100)),
      (snap) => {
        const list = snap.docs
          .map((d) => ({
            id: d.id,
            ...(d.data() as Omit<SupportThread, 'id'>),
          }))
          .sort(
            (a, b) =>
              (toMillis(b.lastMessageAt) || toMillis(b.updatedAt)) -
              (toMillis(a.lastMessageAt) || toMillis(a.updatedAt))
          );
        setAdminSupportThreads(list);
      },
      () => {
        // graceful fallback before updated firestore.rules publish
        setAdminSupportThreads([]);
      }
    );

    let unsubAdminWithdrawals = () => {};
    let unsubAdminUsers = () => {};
    let unsubAdminSmsInbox = () => {};
    let unsubSubAdmins = () => {};
    let unsubAuditLogs = () => {};

    if (isOwnerAdmin) {
      unsubAdminWithdrawals = onSnapshot(
        query(collection(db, 'withdrawals'), limit(100)),
        (snap) => {
          const list = snap.docs
            .map((d) => d.data() as WalletWithdrawal)
            .sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
          setAdminWithdrawals(list);
        },
        (error) => {
          handleFirestoreError(error, OperationType.LIST, 'withdrawals');
        }
      );

      unsubAdminUsers = onSnapshot(
        query(collection(db, 'users'), limit(100)),
        (snap) => {
          const list = snap.docs
            .map((d) => d.data() as UserProfile)
            .sort(
              (a, b) =>
                (toMillis(b.updatedAt) || toMillis(b.createdAt)) -
                (toMillis(a.updatedAt) || toMillis(a.createdAt))
            );
          setAdminUsers(list);
        },
        (error) => {
          handleFirestoreError(error, OperationType.LIST, 'users');
        }
      );

      unsubAdminSmsInbox = onSnapshot(
        query(collection(db, 'smsInbox'), limit(100)),
        (snap) => {
          const list = snap.docs
            .map((d) => ({
              id: d.id,
              ...(d.data() as Omit<SmsInboxRecord, 'id'>),
            }))
            .sort(
              (a, b) =>
                (Number(b.receivedAtMs || 0) || toMillis(b.createdAt)) -
                (Number(a.receivedAtMs || 0) || toMillis(a.createdAt))
            );
          setAdminSmsInbox(list);
        },
        (error) => {
          handleFirestoreError(error, OperationType.LIST, 'smsInbox');
        }
      );

      unsubSubAdmins = onSnapshot(
        query(collection(db, 'subAdmins'), limit(50)),
        (snap) => {
          setAdminSubAdmins(snap.docs.map((d) => d.data() as SubAdminRecord));
        },
        () => {
          // graceful fallback before new firestore.rules publish
        }
      );

      unsubAuditLogs = onSnapshot(
        query(collection(db, 'adminLogs'), limit(100)),
        (snap) => {
          const list = snap.docs
            .map((d) => d.data() as AdminAuditLog)
            .sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
          setAdminAuditLogs(list);
        },
        () => {
          // graceful fallback before new firestore.rules publish
        }
      );
    } else {
      setAdminWithdrawals([]);
      setAdminUsers([]);
      setAdminSmsInbox([]);
    }

    return () => {
      unsubAdminOrders();
      unsubAdminDeposits();
      unsubAdminSmsInbox();
      unsubAdminWithdrawals();
      unsubAdminUsers();
      unsubAdminReviews();
      unsubAdminSpins();
      unsubSubAdmins();
      unsubAuditLogs();
      unsubSupportThreads();
    };
  }, [authReady, isAdmin, isOwnerAdmin]);

  // Global Background Alarm Watcher (fires sound + vibrate + OS Service Worker notification when NOT on Admin tab!)
  const bgSeenOrdersRef = useRef<Set<string> | null>(null);
  const bgSeenDepositsRef = useRef<Set<string> | null>(null);
  const bgSeenMsgsRef = useRef<Map<string, number> | null>(null);

  useEffect(() => {
    if (!isAdmin) {
      bgSeenOrdersRef.current = null;
      return;
    }
    if (bgSeenOrdersRef.current === null) {
      bgSeenOrdersRef.current = new Set(adminOrders.map((o) => o.id));
      return;
    }
    const canHearOrders =
      isOwnerAdmin ||
      !activeSubAdminPermissions ||
      activeSubAdminPermissions.includes('orders');
    if (!canHearOrders || activeTab === 'admin') {
      for (const o of adminOrders) bgSeenOrdersRef.current.add(o.id);
      return;
    }
    for (const o of adminOrders) {
      if (!bgSeenOrdersRef.current.has(o.id)) {
        bgSeenOrdersRef.current.add(o.id);
        if (o.status === 'pending') {
          const prefs = loadAdminSoundPrefs();
          if (prefs.enabled) {
            playAdminAlertSound('order', { style: prefs.style, volume: prefs.volume });
          }
          sendAdminBrowserNotification(
            `নতুন অর্ডার! ${o.gameName} — ৳${o.price}`,
            `${o.packageName} · UID: ${o.playerUid} (${o.verifiedIgn || o.userName})`,
            { tag: `btu-order-${o.id}`, urgent: true }
          );
          showToast(`নতুন অর্ডার এসেছে: ${o.gameName} (৳${o.price})`);
        }
      }
    }
  }, [adminOrders, isAdmin, isOwnerAdmin, activeTab, activeSubAdminPermissions]);

  useEffect(() => {
    if (!isAdmin) {
      bgSeenDepositsRef.current = null;
      return;
    }
    if (bgSeenDepositsRef.current === null) {
      bgSeenDepositsRef.current = new Set(adminDeposits.map((d) => d.id));
      return;
    }
    const canHearDeposits =
      isOwnerAdmin ||
      !activeSubAdminPermissions ||
      activeSubAdminPermissions.includes('deposits');
    if (!canHearDeposits || activeTab === 'admin') {
      for (const d of adminDeposits) bgSeenDepositsRef.current.add(d.id);
      return;
    }
    for (const d of adminDeposits) {
      if (!bgSeenDepositsRef.current.has(d.id)) {
        bgSeenDepositsRef.current.add(d.id);
        if (d.status === 'pending') {
          const prefs = loadAdminSoundPrefs();
          if (prefs.enabled) {
            playAdminAlertSound('deposit', { style: prefs.style, volume: prefs.volume });
          }
          sendAdminBrowserNotification(
            `নতুন ডিপোজিট: ৳${d.amount} (${d.method})`,
            `${formatDepositRefLabel(d.trxId, d.amount)} · ${d.userName || 'কাস্টমার'}`,
            { tag: `btu-deposit-${d.id}`, urgent: true }
          );
          showToast(`নতুন ডিপোজিট এসেছে: ৳${d.amount} (${d.method})`);
        }
      }
    }
  }, [adminDeposits, isAdmin, isOwnerAdmin, activeTab, activeSubAdminPermissions]);

  useEffect(() => {
    if (!isAdmin) {
      bgSeenMsgsRef.current = null;
      return;
    }
    if (bgSeenMsgsRef.current === null) {
      const m = new Map<string, number>();
      for (const t of adminSupportThreads) {
        m.set(t.id, toMillis(t.lastMessageAt) || toMillis(t.updatedAt));
      }
      bgSeenMsgsRef.current = m;
      return;
    }
    const canHearMessages =
      isOwnerAdmin ||
      !activeSubAdminPermissions ||
      activeSubAdminPermissions.includes('messages');
    if (!canHearMessages || activeTab === 'admin') {
      for (const t of adminSupportThreads) {
        bgSeenMsgsRef.current.set(t.id, toMillis(t.lastMessageAt) || toMillis(t.updatedAt));
      }
      return;
    }
    for (const t of adminSupportThreads) {
      const prevTs = bgSeenMsgsRef.current.get(t.id) ?? 0;
      const nextTs = toMillis(t.lastMessageAt) || toMillis(t.updatedAt);
      if (nextTs > prevTs) {
        bgSeenMsgsRef.current.set(t.id, nextTs);
        if (t.lastMessageSender === 'user' && (t.unreadByAdmin || 0) > 0) {
          const prefs = loadAdminSoundPrefs();
          if (prefs.enabled) {
            playAdminAlertSound('message', { style: prefs.style, volume: prefs.volume });
          }
          sendAdminBrowserNotification(
            `নতুন মেসেজ: ${t.userName}`,
            t.lastMessageText,
            { tag: `btu-msg-${t.id}`, urgent: false }
          );
          showToast(`নতুন মেসেজ (${t.userName}): ${t.lastMessageText.slice(0, 40)}`);
        }
      }
    }
  }, [adminSupportThreads, isAdmin, isOwnerAdmin, activeTab, activeSubAdminPermissions]);

  // Auto-seed any missing spinConfig docs and default giveawayVault (enabled: true) once when Admin opens the app
  useEffect(() => {
    if (!authReady || !isAdmin) return;
    let cancelled = false;
    const modeIds: SpinConfigId[] = ['main', 'mystery_box', 'scratch_card'];
    void (async () => {
      for (const modeId of modeIds) {
        if (cancelled) return;
        try {
          const ref = doc(db, 'spinConfig', modeId);
          const snap = await getDoc(ref);
          if (!snap.exists() && !cancelled) {
            await setDoc(ref, {
              ...DEFAULT_SPIN_CONFIGS[modeId],
              updatedAt: serverTimestamp(),
            });
          }
        } catch {
          // non-fatal
        }
      }
      if (isOwnerAdmin && !cancelled) {
        try {
          const vaultRef = doc(db, 'giveawayVault', 'shared');
          const vaultSnap = await getDoc(vaultRef);
          if (!vaultSnap.exists() && !cancelled) {
            await setDoc(vaultRef, {
              id: 'shared',
              balance: 0,
              totalFunded: 0,
              totalPaidOut: 0,
              maxSinglePrize: 100,
              enabled: true,
              updatedAt: serverTimestamp(),
            });
          }
        } catch {
          // non-fatal (e.g. if updated firestore.rules not yet published)
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [authReady, isAdmin, isOwnerAdmin]);

  // User Cancel Pending Order / Claim Money-Back Refund
  const handleCancelOrder = useCallback(
    async (order: TopUpOrder, customReason = 'কাস্টমার অর্ডার ক্যানসেল করেছেন') => {
      if (!uid || !profile || order.status !== 'pending') return;
      setIsSubmitting(true);
      try {
        const batch = writeBatch(db);
        const orderRef = doc(db, 'orders', order.id);
        const recentRef = doc(db, 'recentOrders', order.id);
        const userRef = doc(db, 'users', uid);
        const txId = makeTxId('tx');
        const txRef = doc(db, 'transactions', txId);

        batch.update(orderRef, {
          status: 'cancelled',
          rejectReason: customReason.slice(0, 160),
          updatedAt: serverTimestamp(),
        });

        batch.update(recentRef, {
          status: 'cancelled',
        });

        batch.update(userRef, {
          balance: profile.balance + order.price,
          heldBalance: Math.max(0, (profile.heldBalance ?? 0) - order.price),
          lastTxId: order.id,
          updatedAt: serverTimestamp(),
        });

        batch.set(txRef, {
          id: txId,
          userId: uid,
          type: 'order_refund',
          amount: order.price,
          description: `অর্ডার রিফান্ড: ${order.packageName}`.slice(0, 160),
          refId: order.id,
          createdAt: serverTimestamp(),
        });

        await batch.commit();
        setReceiptOrder((prev) => (prev?.id === order.id ? null : prev));
        showToast(`অর্ডার বাতিল হয়েছে! ৳${order.price} আপনার ওয়ালেটে ফেরত এসেছে।`);
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `orders/${order.id}`);
      } finally {
        setIsSubmitting(false);
      }
    },
    [uid, profile, showToast]
  );

  // Automatic 30-Minute SLA Expiry Refund Watcher
  useEffect(() => {
    if (!uid || !profile || orders.length === 0) return;

    const checkExpired = () => {
      if (isSubmitting) return;
      const now = Date.now();
      const expiredOrder = orders.find(
        (o) =>
          o.status === 'pending' &&
          o.expiresAtMs > 0 &&
          now >= o.expiresAtMs &&
          !autoRefundingIdsRef.current.has(o.id)
      );
      if (expiredOrder) {
        autoRefundingIdsRef.current.add(expiredOrder.id);
        void handleCancelOrder(
          expiredOrder,
          `${expiredOrder.slaMinutes} মিনিট সময় শেষ হওয়ায় অটো মানি-ব্যাক`
        );
      }
    };

    checkExpired();
    const timer = window.setInterval(checkExpired, 10000);
    return () => window.clearInterval(timer);
  }, [uid, profile, orders, isSubmitting, handleCancelOrder]);

  const handleGoogleSignIn = async (
    _mode: AuthModalMode = 'login'
  ): Promise<GoogleSignInResult> => {
    setAuthError(null);
    setAuthLoading(true);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      const signedUser = cred.user;
      setAuthSheetOpen(false);
      setRegistrationSignalOpen(false);
      setAuthError(null);
      showToast('স্বাগতম! আপনার Google অ্যাকাউন্টে সফলভাবে লগ ইন হয়েছে।');
      return { ok: true, alreadyRegistered: true, user: signedUser };
    } catch (error) {
      const code =
        typeof error === 'object' && error !== null && 'code' in error
          ? String((error as { code?: unknown }).code)
          : '';
      let msg: string;
      if (code === 'auth/popup-closed-by-user') {
        msg = 'সাইন ইন পপআপ বন্ধ করা হয়েছে। আবার চেষ্টা করুন।';
      } else if (code === 'auth/popup-blocked') {
        msg = 'ব্রাউজার পপআপ ব্লক করেছে! অনুগ্রহ করে পপআপ অনুমতি দিন।';
      } else if (code === 'auth/unauthorized-domain') {
        const host = typeof window !== 'undefined' ? window.location.hostname : '';
        msg = `এই ডোমেইন (${host}) এখনো Google লগইনের জন্য অনুমোদিত নয়। Firebase Console → Authentication → Settings → Authorized domains-এ এই ডোমেইনটি যোগ করুন।`;
      } else {
        msg =
          error instanceof Error ? error.message : 'Google সংযোগ সম্পন্ন করা যায়নি।';
      }
      setAuthError(msg);
      return { ok: false, error: msg };
    } finally {
      setAuthLoading(false);
    }
  };

  const handleAdminGoogleSignIn = async () => {
    setAuthError(null);
    setAuthLoading(true);
    try {
      const adminProvider = new GoogleAuthProvider();
      adminProvider.setCustomParameters({ prompt: 'select_account' });
      const cred = await signInWithPopup(auth, adminProvider);
      if (isAdminEmail(cred.user.email)) {
        showToast('অ্যাডমিন Google অ্যাকাউন্ট যাচাই সম্পন্ন হয়েছে!');
      } else if (isInitialSubAdminEmail(cred.user.email)) {
        showToast('সাব-অ্যাডমিন Google অ্যাকাউন্ট যাচাই সম্পন্ন হয়েছে!');
      } else {
        showToast('এই অ্যাকাউন্টটি অ্যাডমিন নয় — অনুমোদিত অ্যাডমিন Google অ্যাকাউন্ট দিন।');
      }
    } catch (error) {
      const code =
        typeof error === 'object' && error !== null && 'code' in error
          ? String((error as { code?: unknown }).code)
          : '';
      if (code === 'auth/popup-closed-by-user') {
        showToast('Google যাচাই পপআপ বন্ধ করা হয়েছে। আবার চেষ্টা করুন।');
      } else if (code === 'auth/popup-blocked') {
        showToast('ব্রাউজার পপআপ ব্লক করেছে! অনুগ্রহ করে পপআপ অনুমতি দিন।');
      } else if (code === 'auth/unauthorized-domain') {
        const host = typeof window !== 'undefined' ? window.location.hostname : '';
        showToast(`ডোমেইন (${host}) অনুমোদিত নয় — Firebase Authorized domains-এ যোগ করুন।`);
      } else {
        showToast('Google যাচাই সম্পন্ন করা যায়নি।');
      }
    } finally {
      setAuthLoading(false);
    }
  };

  const handleEmailPasswordSignIn = async (
    email: string,
    password: string
  ): Promise<EmailPasswordSignInResult> => {
    setAuthError(null);
    setAuthLoading(true);
    try {
      const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
      if (!isAuthorizedFirebaseUser(cred.user)) {
        return {
          ok: false,
          error: 'এই ইমেইলটি ভেরিফাই করা নেই। উপরের "Google দিয়ে ১ ক্লিকে প্রবেশ করুন" বাটন ব্যবহার করুন।',
        };
      }

      setAuthSheetOpen(false);
      setRegistrationSignalOpen(false);
      setAuthError(null);
      showToast('ইমেইল ও পাসওয়ার্ড দিয়ে সফলভাবে লগ ইন হয়েছে!');
      return { ok: true };
    } catch (error) {
      const code =
        typeof error === 'object' && error !== null && 'code' in error
          ? String((error as { code?: unknown }).code)
          : '';
      let msg: string;
      if (code === 'auth/operation-not-allowed') {
        msg =
          'Firebase Console → Authentication → Sign-in method থেকে Email/Password চালু করুন অথবা উপরের Google বাটন দিয়ে লগ ইন করুন।';
      } else if (
        code === 'auth/invalid-credential' ||
        code === 'auth/wrong-password' ||
        code === 'auth/user-not-found'
      ) {
        msg = 'ইমেইল বা পাসওয়ার্ড সঠিক নয়। মিলিয়ে দেখুন অথবা Google দিয়ে লগ ইন করুন।';
      } else if (code === 'auth/invalid-email') {
        msg = 'সঠিক ইমেইল অ্যাড্রেস লিখুন (যেমন: name@gmail.com)।';
      } else if (code === 'auth/too-many-requests') {
        msg = 'অতিরিক্ত ভুল চেষ্টার কারণে সাময়িকভাবে ব্লক করা হয়েছে। কিছুক্ষণ পর চেষ্টা করুন।';
      } else {
        msg =
          error instanceof Error ? error.message : 'ইমেইল ও পাসওয়ার্ড দিয়ে লগ ইন করা যায়নি।';
      }
      setAuthError(msg);
      return { ok: false, error: msg };
    } finally {
      setAuthLoading(false);
    }
  };

  const handlePhonePasswordRegister = async (
    displayName: string,
    normalizedPhone: string,
    password: string
  ): Promise<PhoneAuthResult> => {
    const authEmail = phoneToAuthEmail(normalizedPhone);
    if (!authEmail) {
      return { ok: false, error: 'সঠিক ১১ ডিজিটের মোবাইল নম্বর দিন (যেমন: 01712345678)।' };
    }
    const cleanName = displayName.trim().slice(0, 80);
    if (cleanName.length < 2) {
      return { ok: false, error: 'অনুগ্রহ করে আপনার নাম লিখুন (কমপক্ষে ২ অক্ষর)।' };
    }
    setAuthError(null);
    setAuthLoading(true);
    try {
      const cred = await createUserWithEmailAndPassword(auth, authEmail, password);
      try {
        await updateProfile(cred.user, { displayName: cleanName });
      } catch {
        // non-fatal
      }

      const newProfile: UserProfile = {
        uid: cred.user.uid,
        displayName: cleanName,
        email: authEmail,
        authMethod: 'phone',
        phoneNumber: normalizedPhone,
        phoneVerified: false,
        registrationCompleted: true,
        balance: 0,
        heldBalance: 0,
        totalOrders: 0,
        totalSpent: 0,
        lastTxId: 'init',
      };

      await setDoc(doc(db, 'users', cred.user.uid), {
        ...newProfile,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setProfile(newProfile);
      setAuthSheetOpen(false);
      setRegistrationSignalOpen(false);
      setAuthError(null);
      showToast('অভিনন্দন! আপনার নতুন অ্যাকাউন্ট তৈরি হয়েছে।');
      return { ok: true };
    } catch (error) {
      const code =
        typeof error === 'object' && error !== null && 'code' in error
          ? String((error as { code?: unknown }).code)
          : '';
      let msg: string;
      if (code === 'auth/email-already-in-use') {
        msg = 'এই মোবাইল নম্বর দিয়ে আগেই অ্যাকাউন্ট খোলা আছে। অনুগ্রহ করে "লগ ইন" ট্যাবে যান।';
      } else if (code === 'auth/operation-not-allowed') {
        msg =
          'নম্বর ও পাসওয়ার্ড লগইন চালু করতে Firebase Console → Authentication → Sign-in method থেকে "Email/Password" Enable করুন। এখনই ব্যবহার করতে উপরের Google বাটন চাপুন।';
      } else if (code === 'auth/weak-password') {
        msg = 'পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।';
      } else if (code === 'permission-denied') {
        msg = 'সর্বশেষ firestore.rules এখনো Firebase Console-এ পাবলিশ করা হয়নি।';
      } else {
        msg =
          error instanceof Error ? error.message : 'অ্যাকাউন্ট তৈরি করা যায়নি। আবার চেষ্টা করুন।';
      }
      setAuthError(msg);
      return { ok: false, error: msg };
    } finally {
      setAuthLoading(false);
    }
  };

  const handlePhonePasswordSignIn = async (
    normalizedPhone: string,
    password: string
  ): Promise<PhoneAuthResult> => {
    const authEmail = phoneToAuthEmail(normalizedPhone);
    if (!authEmail) {
      return { ok: false, error: 'সঠিক ১১ ডিজিটের মোবাইল নম্বর দিন (যেমন: 01712345678)।' };
    }
    setAuthError(null);
    setAuthLoading(true);
    try {
      const cred = await signInWithEmailAndPassword(auth, authEmail, password);
      const userRef = doc(db, 'users', cred.user.uid);
      const snap = await getDoc(userRef);
      if (!snap.exists()) {
        const phoneFromEmail = extractPhoneFromAuthEmail(cred.user.email) || normalizedPhone;
        const seedProfile: UserProfile = {
          uid: cred.user.uid,
          displayName: (cred.user.displayName || 'Player').slice(0, 80),
          email: authEmail,
          authMethod: 'phone',
          phoneNumber: phoneFromEmail,
          phoneVerified: false,
          registrationCompleted: true,
          balance: 0,
          heldBalance: 0,
          totalOrders: 0,
          totalSpent: 0,
          lastTxId: 'init',
        };
        await setDoc(userRef, {
          ...seedProfile,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        setProfile(seedProfile);
      }
      setAuthSheetOpen(false);
      setRegistrationSignalOpen(false);
      setAuthError(null);
      showToast('স্বাগতম! মোবাইল নম্বর দিয়ে সফলভাবে লগ ইন হয়েছে।');
      return { ok: true };
    } catch (error) {
      const code =
        typeof error === 'object' && error !== null && 'code' in error
          ? String((error as { code?: unknown }).code)
          : '';
      let msg: string;
      if (code === 'auth/operation-not-allowed') {
        msg =
          'নম্বর ও পাসওয়ার্ড লগইন চালু করতে Firebase Console → Authentication → Sign-in method থেকে "Email/Password" Enable করুন। এখনই প্রবেশ করতে উপরের Google বাটন চাপুন।';
      } else if (
        code === 'auth/invalid-credential' ||
        code === 'auth/wrong-password' ||
        code === 'auth/user-not-found'
      ) {
        msg = 'মোবাইল নম্বর বা পাসওয়ার্ড সঠিক নয়। নতুন হলে "নতুন অ্যাকাউন্ট" ট্যাবে যান।';
      } else if (code === 'auth/too-many-requests') {
        msg = 'অতিরিক্ত ভুল চেষ্টার কারণে সাময়িকভাবে ব্লক করা হয়েছে। কিছুক্ষণ পর চেষ্টা করুন।';
      } else {
        msg =
          error instanceof Error ? error.message : 'লগ ইন করা যায়নি। আবার চেষ্টা করুন।';
      }
      setAuthError(msg);
      return { ok: false, error: msg };
    } finally {
      setAuthLoading(false);
    }
  };

  const handleCompletePhoneRegistration = async (payload: {
    phoneNumber: string;
    displayName: string;
    password: string;
  }) => {
    const activeUser = auth.currentUser;
    if (!activeUser) return;
    const cleanName = payload.displayName.trim().slice(0, 80) || 'Player';
    const userPath = `users/${activeUser.uid}`;
    const userRef = doc(db, 'users', activeUser.uid);

    // Best-effort link Firebase Email/Password credential so Email+Password login also works natively
    if (
      activeUser.email &&
      payload.password.length >= 6 &&
      !activeUser.providerData.some((p) => p.providerId === 'password')
    ) {
      try {
        const emailCred = EmailAuthProvider.credential(
          activeUser.email,
          payload.password
        );
        await linkWithCredential(activeUser, emailCred);
      } catch {
        // Non-fatal if Email/Password provider isn't enabled in Firebase Console yet or already linked
      }
    }

    const { salt, hash } = await hashUserPassword(payload.password);

    try {
      const snap = await getDoc(userRef);
      if (!snap.exists()) {
        await setDoc(userRef, {
          uid: activeUser.uid,
          displayName: cleanName,
          email: (activeUser.email || 'user@bluetopup.app').slice(0, 120),
          phoneNumber: payload.phoneNumber,
          phoneVerified: true,
          registrationCompleted: true,
          passwordSalt: salt,
          passwordHash: hash,
          balance: 0,
          heldBalance: 0,
          totalOrders: 0,
          totalSpent: 0,
          lastTxId: 'init',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else {
        await updateDoc(userRef, {
          phoneNumber: payload.phoneNumber,
          phoneVerified: true,
          registrationCompleted: true,
          passwordSalt: salt,
          passwordHash: hash,
          displayName: cleanName,
          updatedAt: serverTimestamp(),
        });
      }
      setAuthSheetOpen(false);
      setRegistrationSignalOpen(false);
      setAuthError(null);
      showToast('অভিনন্দন! আপনার অ্যাকাউন্ট সফলভাবে রেজিস্টার হয়েছে।');
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, userPath);
    }
  };

  const handleLockAdminSession = useCallback(async () => {
    const tokenSnapshot = adminSessionToken;
    setAdminSessionToken(null);
    if (tokenSnapshot && tokenSnapshot !== 'static-google-verified') {
      try {
        await fetch('/api/admin-auth/logout', {
          method: 'POST',
          headers: { Authorization: `Bearer ${tokenSnapshot}` },
        });
      } catch {
        // ignore network errors during lock
      }
    }
    showToast('অ্যাডমিন প্যানেল লক করা হয়েছে।');
  }, [adminSessionToken, showToast]);

  const handleSignOut = async () => {
    const currentUid = uid;
    const tokenSnapshot = adminSessionToken;
    setAdminSessionToken(null);
    if (currentUid) {
      window.sessionStorage.removeItem(`btu_login_seen_${currentUid}`);
    }
    if (tokenSnapshot && tokenSnapshot !== 'static-google-verified') {
      try {
        await fetch('/api/admin-auth/logout', {
          method: 'POST',
          headers: { Authorization: `Bearer ${tokenSnapshot}` },
        });
      } catch {
        // ignore backend revocation failure during logout
      }
    }
    try {
      await signOut(auth);
    } catch {
      // ensure local UI resets cleanly even if network drops
    }
    setProfile(null);
    setOrders([]);
    setDeposits([]);
    setWithdrawals([]);
    setTransactions([]);
    setAdminOrders([]);
    setAdminDeposits([]);
    setAdminWithdrawals([]);
    setAdminUsers([]);
    setAdminReviews([]);
    setAdminSpins([]);
    setMySpins([]);
    setRecentSpinWinners([]);
    setReceiptOrder(null);
    setMobileMenuOpen(false);
    setAuthSheetOpen(false);
    setAuthError(null);
    tabHistoryRef.current = [];
    setActiveTab('home');
    if (window.location.hash === '#admin' || window.location.pathname === '/admin') {
      window.history.replaceState({ __btuGuard: 'app' }, '', '/');
    }
    showToast('নিরাপদে লগ আউট সম্পন্ন হয়েছে।');
  };

  const handleUpdateDisplayName = async (name: string) => {
    if (!uid) return;
    const cleanName = name.trim().slice(0, 80);
    if (!cleanName) return;
    const path = `users/${uid}`;
    try {
      await updateDoc(doc(db, 'users', uid), {
        displayName: cleanName,
        updatedAt: serverTimestamp(),
      });
      if (auth.currentUser) {
        try {
          await updateProfile(auth.currentUser, { displayName: cleanName });
        } catch {
          // non-fatal
        }
      }
      showToast('প্রোফাইল নাম আপডেট হয়েছে!');
    } catch (error) {
      const code = (error as { code?: string })?.code || '';
      if (code === 'permission-denied') {
        showToast('নাম সেভ করতে সর্বশেষ firestore.rules Firebase Console-এ পাবলিশ করুন।');
        return;
      }
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  };

  const handleUpdateProfilePhoto = async (photoUrl: string) => {
    if (!uid) return;
    const path = `users/${uid}`;
    try {
      await updateDoc(doc(db, 'users', uid), {
        photoUrl: photoUrl.slice(0, 85000),
        updatedAt: serverTimestamp(),
      });
      showToast(
        photoUrl ? 'প্রোফাইল ছবি সফলভাবে সেভ হয়েছে!' : 'প্রোফাইল ছবি সরানো হয়েছে।'
      );
    } catch (error) {
      const code = (error as { code?: string })?.code || '';
      if (code === 'permission-denied') {
        showToast('ছবি সেভ করতে সর্বশেষ firestore.rules Firebase Console-এ পাবলিশ করুন।');
        return;
      }
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  };

  const recordTabBeforeChange = (nextTab: AppTab) => {
    const current = activeTabRef.current;
    if (current === nextTab) return;
    if (nextTab === 'home') {
      tabHistoryRef.current = [];
      return;
    }
    const stack = tabHistoryRef.current;
    if (stack[stack.length - 1] !== current) {
      stack.push(current);
      if (stack.length > 20) stack.shift();
    }
  };

  const handleSelectGame = (game: GameItem, packageId?: string) => {
    setSelectedGameId(game.id);
    setSelectedPackageId(packageId || null);
    recordTabBeforeChange('topup');
    setActiveTab('topup');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleNavigate = (tab: AppTab) => {
    recordTabBeforeChange(tab);
    setActiveTab(tab);
    if (tab === 'admin') {
      if (window.location.hash !== '#admin') {
        window.history.replaceState({ __btuGuard: 'app' }, '', '#admin');
      }
    } else if (window.location.hash === '#admin' || window.location.pathname === '/admin') {
      window.history.replaceState({ __btuGuard: 'app' }, '', '/');
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Non-blocking server-side Telegram push alert for killed-app Admin / Vice-Admin notifications
  const notifyAdminServerAlert = useCallback(
    async (type: 'order' | 'deposit' | 'message', targetId: string) => {
      if (!firebaseUser || !targetId) return;
      try {
        const idToken = await firebaseUser.getIdToken();
        await fetch('/api/admin-alert', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${idToken}`,
          },
          body: JSON.stringify({ type, targetId }),
        });
      } catch {
        // Non-blocking: Telegram push only runs when configured on server
      }
    },
    [firebaseUser]
  );

  // Manual Deposit Request + Duplicate TrxID Lock
  const handleSubmitDeposit = async (payload: {
    method: PaymentMethodName;
    receiverNumber?: string;
    amount: number;
    trxId: string;
  }): Promise<{ ok: boolean; error?: string }> => {
    if (!uid || !profile || !isAuthorizedFirebaseUser(firebaseUser)) {
      setAuthModalMode('login');
      setAuthSheetOpen(true);
      showToast('ডিপোজিট করতে নম্বর অথবা Google দিয়ে লগ ইন করুন।');
      return { ok: false };
    }

    if (profile.isBlocked) {
      const msg = profile.blockReason
        ? `অ্যাকাউন্ট ব্লক করা হয়েছে: ${profile.blockReason}`
        : 'আপনার অ্যাকাউন্ট সাময়িকভাবে ব্লক করা হয়েছে।';
      showToast(msg);
      return { ok: false, error: msg };
    }

    const cleanTrx = payload.trxId.trim().toUpperCase();
    const cleanAmount = Math.round(payload.amount);
    const depositId = `dep_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    setIsSubmitting(true);

    try {
      const trxLockRef = doc(db, 'usedTrxIds', cleanTrx);
      const existingTrx = await getDoc(trxLockRef);
      if (existingTrx.exists()) {
        return {
          ok: false,
          error:
            'এই Transaction ID (TrxID) আগে ব্যবহার করা হয়েছে! অনুগ্রহ করে সঠিক TrxID দিন।',
        };
      }

      const batch = writeBatch(db);
      batch.set(trxLockRef, {
        trxId: cleanTrx,
        userId: uid,
        depositId,
        createdAt: serverTimestamp(),
      });

      batch.set(doc(db, 'deposits', depositId), {
        id: depositId,
        userId: uid,
        userName: profile.displayName.slice(0, 80),
        method: payload.method.slice(0, 40),
        ...(payload.receiverNumber
          ? { receiverNumber: payload.receiverNumber.slice(0, 40) }
          : {}),
        mode: 'manual',
        amount: cleanAmount,
        trxId: cleanTrx,
        status: 'pending',
        createdAt: serverTimestamp(),
      });

      await batch.commit();
      showToast(
        'পেমেন্ট মিললে কয়েক সেকেন্ডে ব্যালেন্সে যোগ হবে, না হলে অ্যাডমিন যাচাই করবে।'
      );
      // Trigger B: only ask server to auto-match real TrxID deposits (skip phone last-3-digit codes)
      if (firebaseUser) {
        if (!parsePhoneLast3Code(cleanTrx).isPhoneLast3) {
          void firebaseUser
            .getIdToken()
            .then((idToken) =>
              fetch('/api/deposit-created', {
                method: 'POST',
                headers: {
                  'Content-Type': 'application/json',
                  Authorization: `Bearer ${idToken}`,
                },
                body: JSON.stringify({ depositId }),
              })
            )
            .catch(() => {
              // Non-blocking: 60s safety sweep or manual admin approval handles it
            });
        }
        void notifyAdminServerAlert('deposit', depositId);
      }
      return { ok: true };
    } catch (error) {
      const code = (error as { code?: string })?.code || '';
      const msg = error instanceof Error ? error.message : String(error);
      if (code === 'permission-denied' || msg.toLowerCase().includes('permission')) {
        showToast(
          'ডিপোজিট রিকোয়েস্ট আটকে গেছে: Firebase Console-এ আপডেট করা firestore.rules পাবলিশ করুন।'
        );
        return {
          ok: false,
          error: 'ডিপোজিট চালু করতে অ্যাডমিনকে নতুন firestore.rules পাবলিশ করতে হবে।',
        };
      }
      handleFirestoreError(error, OperationType.WRITE, `deposits/${depositId}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Place Pending Order (Hold Funds in Escrow until Admin Confirms)
  const handleSubmitOrder = async (payload: {
    game: GameItem;
    pkg: PackageOption;
    playerUid: string;
    verifiedIgn: string;
  }): Promise<boolean> => {
    if (!uid || !profile || !isAuthorizedFirebaseUser(firebaseUser)) {
      setAuthModalMode('login');
      setAuthSheetOpen(true);
      showToast('অর্ডার করতে নম্বর অথবা Google দিয়ে লগ ইন করুন।');
      return false;
    }

    if (profile.isBlocked) {
      showToast(
        profile.blockReason
          ? `অ্যাকাউন্ট ব্লক করা হয়েছে: ${profile.blockReason}`
          : 'আপনার অ্যাকাউন্ট সাময়িকভাবে ব্লক করা হয়েছে।'
      );
      return false;
    }

    if (payload.pkg.inStock === false) {
      showToast('দুঃখিত, এই প্যাকেজটি বর্তমানে স্টক আউট।');
      return false;
    }

    const price = Math.round(payload.pkg.price);
    if (profile.balance < price) {
      showToast('পর্যাপ্ত ব্যালেন্স নেই! অনুগ্রহ করে Add Money করুন।');
      setActiveTab('addmoney');
      return false;
    }

    const orderId = `ord_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const txId = makeTxId('tx');
    const costPrice = Math.round(payload.pkg.costPrice ?? price);
    const profit = price - costPrice;
    const slaMinutes = Math.min(180, Math.max(5, Math.round(storeSettings.slaMinutes || 30)));
    const expiresAtMs = Date.now() + slaMinutes * 60_000;
    const firstHandle =
      profile.displayName.trim().split(/\s+/)[0].slice(0, 32) || 'Player';

    setIsSubmitting(true);
    try {
      const batch = writeBatch(db);
      const orderRef = doc(db, 'orders', orderId);
      const recentRef = doc(db, 'recentOrders', orderId);
      const userRef = doc(db, 'users', uid);
      const txRef = doc(db, 'transactions', txId);

      const newOrder: TopUpOrder = {
        id: orderId,
        userId: uid,
        userName: profile.displayName.slice(0, 80),
        gameId: payload.game.id,
        gameName: payload.game.name.slice(0, 80),
        packageName: payload.pkg.name.slice(0, 80),
        playerUid: payload.playerUid,
        verifiedIgn: payload.verifiedIgn,
        price,
        costPrice,
        profit,
        status: 'pending',
        rejectReason: '',
        slaMinutes,
        expiresAtMs,
      };

      batch.set(orderRef, {
        ...newOrder,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      batch.set(recentRef, {
        id: orderId,
        userId: uid,
        displayHandle: firstHandle,
        packageSummary: `${payload.pkg.name} · ৳${price}`.slice(0, 96),
        status: 'pending',
        isPublic: true,
        createdAt: serverTimestamp(),
      });

      batch.update(userRef, {
        balance: profile.balance - price,
        heldBalance: (profile.heldBalance ?? 0) + price,
        lastTxId: orderId,
        updatedAt: serverTimestamp(),
      });

      batch.set(txRef, {
        id: txId,
        userId: uid,
        type: 'order_hold',
        amount: price,
        description: `${payload.pkg.name} (UID: ${payload.playerUid})`.slice(0, 160),
        refId: orderId,
        createdAt: serverTimestamp(),
      });

      await batch.commit();

      if (payload.game.requiresUidCheck && payload.playerUid && payload.verifiedIgn) {
        const cleanPlayerUid = payload.playerUid.trim();
        const cleanNick = payload.verifiedIgn.trim().slice(0, 60);
        if (/^[a-zA-Z0-9_-]{5,20}$/.test(cleanPlayerUid) && cleanNick && cleanNick !== cleanPlayerUid) {
          const uidDocRef = doc(db, 'playerUids', cleanPlayerUid);
          try {
            const existingSnap = await getDoc(uidDocRef);
            const existingData = existingSnap.exists()
              ? (existingSnap.data() as PlayerUidRecord)
              : null;
            if (!existingData || existingData.source === 'customer-confirmed') {
              await setDoc(uidDocRef, {
                uid: cleanPlayerUid,
                nickname: cleanNick,
                gameId: payload.game.id.slice(0, 64),
                source: 'customer-confirmed',
                updatedBy: uid,
                updatedAt: serverTimestamp(),
              });
            }
          } catch (uidErr) {
            handleFirestoreError(uidErr, OperationType.WRITE, `playerUids/${cleanPlayerUid}`);
          }
        }
      }

      setReceiptOrder(newOrder);
      void notifyAdminServerAlert('order', orderId);
      showToast('অর্ডার জমা হয়েছে! অ্যাডমিন ডেলিভারি কনফার্ম করলে টাকা চার্জ হবে।');
      return true;
    } catch (error) {
      const code = (error as { code?: string })?.code || '';
      const msg = error instanceof Error ? error.message : String(error);
      if (code === 'permission-denied' || msg.toLowerCase().includes('permission')) {
        showToast(
          'অর্ডার আটকে গেছে: Firebase Console-এ আপডেট করা firestore.rules পাবলিশ করুন।'
        );
        return false;
      }
      handleFirestoreError(error, OperationType.WRITE, `orders/${orderId}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  // User Wallet Withdrawal Request
  const handleSubmitWithdrawal = async (payload: {
    method: PaymentMethodName;
    accountNumber: string;
    amount: number;
  }): Promise<boolean> => {
    if (!uid || !profile || !isAuthorizedFirebaseUser(firebaseUser)) {
      setAuthModalMode('login');
      setAuthSheetOpen(true);
      showToast('উইথড্র করতে নম্বর অথবা Google দিয়ে লগ ইন করুন।');
      return false;
    }

    if (profile.isBlocked) {
      showToast(
        profile.blockReason
          ? `অ্যাকাউন্ট ব্লক করা হয়েছে: ${profile.blockReason}`
          : 'আপনার অ্যাকাউন্ট সাময়িকভাবে ব্লক করা হয়েছে।'
      );
      return false;
    }

    const cleanAmount = Math.round(payload.amount);
    const fee = Math.max(0, Math.round(storeSettings.withdrawFee ?? 0));
    const netAmount = cleanAmount - fee;

    if (profile.balance < cleanAmount || netAmount <= 0) {
      showToast('পর্যাপ্ত Available ব্যালেন্স নেই।');
      return false;
    }

    const withdrawId = `wd_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const txId = makeTxId('tx');
    setIsSubmitting(true);

    try {
      const batch = writeBatch(db);
      const wdRef = doc(db, 'withdrawals', withdrawId);
      const userRef = doc(db, 'users', uid);
      const txRef = doc(db, 'transactions', txId);

      batch.set(wdRef, {
        id: withdrawId,
        userId: uid,
        userName: profile.displayName.slice(0, 80),
        method: payload.method,
        accountNumber: payload.accountNumber,
        amount: cleanAmount,
        fee,
        netAmount,
        status: 'pending',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      batch.update(userRef, {
        balance: profile.balance - cleanAmount,
        heldBalance: (profile.heldBalance ?? 0) + cleanAmount,
        lastTxId: withdrawId,
        updatedAt: serverTimestamp(),
      });

      batch.set(txRef, {
        id: txId,
        userId: uid,
        type: 'withdraw_hold',
        amount: cleanAmount,
        description: `উইথড্র রিকোয়েস্ট: ${payload.method} (${payload.accountNumber})`.slice(
          0,
          160
        ),
        refId: withdrawId,
        createdAt: serverTimestamp(),
      });

      await batch.commit();
      showToast(`৳${cleanAmount} উইথড্র রিকোয়েস্ট জমা হয়েছে (পাবেন ৳${netAmount})।`);
      return true;
    } catch (error) {
      const code = (error as { code?: string })?.code || '';
      const msg = error instanceof Error ? error.message : String(error);
      if (code === 'permission-denied' || msg.toLowerCase().includes('permission')) {
        showToast(
          'উইথড্র আটকে গেছে: Firebase Console-এ আপডেট করা firestore.rules পাবলিশ করুন।'
        );
        return false;
      }
      handleFirestoreError(error, OperationType.WRITE, `withdrawals/${withdrawId}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCancelWithdrawal = async (withdrawal: WalletWithdrawal) => {
    if (!uid || !profile || withdrawal.status !== 'pending') return;
    setIsSubmitting(true);
    try {
      const txId = makeTxId('tx');
      const batch = writeBatch(db);
      batch.update(doc(db, 'withdrawals', withdrawal.id), {
        status: 'cancelled',
        updatedAt: serverTimestamp(),
      });
      batch.update(doc(db, 'users', uid), {
        balance: profile.balance + withdrawal.amount,
        heldBalance: Math.max(0, (profile.heldBalance ?? 0) - withdrawal.amount),
        lastTxId: withdrawal.id,
        updatedAt: serverTimestamp(),
      });
      batch.set(doc(db, 'transactions', txId), {
        id: txId,
        userId: uid,
        type: 'withdraw_refund',
        amount: withdrawal.amount,
        description: `উইথড্র বাতিল ফেরত: ${withdrawal.method}`.slice(0, 160),
        refId: withdrawal.id,
        createdAt: serverTimestamp(),
      });
      await batch.commit();
      showToast(`উইথড্র বাতিল হয়েছে! ৳${withdrawal.amount} ওয়ালেটে ফেরত এসেছে।`);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `withdrawals/${withdrawal.id}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  // --- Admin Handlers ---
  const handleAdminSaveSettings = async (
    next: Omit<StoreSettings, 'id' | 'updatedAt'>
  ) => {
    if (!isOwnerAdmin) return;
    try {
      const cleanNext = stripUndefined(next);
      await setDoc(doc(db, 'settings', 'storeConfig'), {
        id: 'storeConfig',
        ...cleanNext,
        updatedAt: serverTimestamp(),
      });
      showToast('অ্যাডমিন সেটিংস সফলভাবে সেভ হয়েছে!');
    } catch (error) {
      const code = (error as { code?: string })?.code || '';
      if (code === 'permission-denied' && 'phoneLast3Fee' in next) {
        showToast(
          'নতুন "শেষ ৩ ডিজিট চার্জ" সেটিং সেভ করতে Firebase Console-এ আপডেট করা firestore.rules পেস্ট করে Publish করুন।'
        );
        return;
      }
      handleFirestoreError(error, OperationType.WRITE, 'settings/storeConfig');
    }
  };

  const handleAdminConfirmOrder = async (order: TopUpOrder) => {
    if (!isAdmin || order.status !== 'pending') return;
    setIsSubmitting(true);
    try {
      const userRef = doc(db, 'users', order.userId);
      const txId = makeTxId('tx');
      const batch = writeBatch(db);
      batch.update(doc(db, 'orders', order.id), {
        status: 'completed',
        rejectReason: '',
        updatedAt: serverTimestamp(),
      });
      batch.update(doc(db, 'recentOrders', order.id), {
        status: 'completed',
      });
      batch.update(userRef, {
        heldBalance: increment(-order.price),
        totalOrders: increment(1),
        totalSpent: increment(order.price),
        lastTxId: order.id,
        updatedAt: serverTimestamp(),
      });
      batch.set(doc(db, 'transactions', txId), {
        id: txId,
        userId: order.userId,
        type: 'order_completed',
        amount: order.price,
        description: `ডেলিভারি সম্পন্ন: ${order.packageName} (UID: ${order.playerUid})`.slice(
          0,
          160
        ),
        refId: order.id,
        createdAt: serverTimestamp(),
      });
      await batch.commit();
      void writeAuditLog(
        'order_completed',
        `অর্ডার সম্পন্ন: ${order.packageName} (৳${order.price}) — UID: ${order.playerUid}`,
        order.id
      );
      showToast(`অর্ডার সম্পন্ন হয়েছে! ৳${order.price} চার্জ করা হয়েছে।`);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `orders/${order.id}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAdminRefundOrder = async (order: TopUpOrder, reason: string) => {
    if (!isAdmin || order.status !== 'pending') return;
    setIsSubmitting(true);
    try {
      const userRef = doc(db, 'users', order.userId);
      const txId = makeTxId('tx');
      const batch = writeBatch(db);
      batch.update(doc(db, 'orders', order.id), {
        status: 'cancelled',
        rejectReason: reason.slice(0, 160),
        updatedAt: serverTimestamp(),
      });
      batch.update(doc(db, 'recentOrders', order.id), {
        status: 'cancelled',
      });
      batch.update(userRef, {
        balance: increment(order.price),
        heldBalance: increment(-order.price),
        lastTxId: order.id,
        updatedAt: serverTimestamp(),
      });
      batch.set(doc(db, 'transactions', txId), {
        id: txId,
        userId: order.userId,
        type: 'order_refund',
        amount: order.price,
        description: `অর্ডার বাতিল রিফান্ড: ${reason}`.slice(0, 160),
        refId: order.id,
        createdAt: serverTimestamp(),
      });
      await batch.commit();
      void writeAuditLog(
        'order_refunded',
        `অর্ডার বাতিল/রিফান্ড: ${order.packageName} (৳${order.price}) — ${reason}`,
        order.id
      );
      showToast(
        `অর্ডার বাতিল করে ৳${order.price} কাস্টমারের ওয়ালেটে ফেরত দেওয়া হয়েছে।`
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `orders/${order.id}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAdminProcessDeposit = async (
    deposit: WalletDeposit,
    approve: boolean,
    options?: { viaSmsAuto?: boolean }
  ): Promise<boolean> => {
    if (!isAdmin || deposit.status !== 'pending') return false;
    setIsSubmitting(true);
    try {
      const userRef = doc(db, 'users', deposit.userId);
      const isSmsAuto = Boolean(isOwnerAdmin && approve && options?.viaSmsAuto);
      const approverLabel = isSmsAuto
        ? 'auto-sms-paste'
        : isOwnerAdmin
          ? 'admin'
          : `sub:${firebaseUser?.email?.trim().toLowerCase() || 'admin'}`.slice(0, 40);
      const batch = writeBatch(db);
      batch.update(doc(db, 'deposits', deposit.id), {
        status: approve ? 'approved' : 'rejected',
        approvedBy: approverLabel,
        approvedAt: serverTimestamp(),
      });
      if (approve) {
        const txId = makeTxId('tx');
        batch.update(userRef, {
          balance: increment(deposit.amount),
          lastTxId: deposit.id,
          updatedAt: serverTimestamp(),
        });
        const refText = formatDepositRefLabel(deposit.trxId, deposit.amount);
        const desc = isSmsAuto
          ? `${deposit.method} অটো SMS ভেরিফায়েড (${refText})`
          : `${deposit.method} অ্যাড মানি (${refText})`;
        batch.set(doc(db, 'transactions', txId), {
          id: txId,
          userId: deposit.userId,
          type: 'deposit_approved',
          amount: deposit.amount,
          description: desc.slice(0, 160),
          refId: deposit.id,
          createdAt: serverTimestamp(),
        });
      }
      await batch.commit();
      void writeAuditLog(
        approve ? 'deposit_approved' : 'deposit_rejected',
        `ডিপোজিট ${approve ? 'অনুমোদিত' : 'বাতিল'}: ${deposit.method} ৳${deposit.amount} (${formatDepositRefLabel(deposit.trxId, deposit.amount)})`,
        deposit.id
      );
      showToast(
        isSmsAuto
          ? `অটো SMS ম্যাচ! ${deposit.userName || 'Customer'}-এর ওয়ালেটে ৳${deposit.amount} যোগ হয়েছে।`
          : approve
            ? `৳${deposit.amount} ডিপোজিট অনুমোদিত হয়েছে।`
            : 'ডিপোজিট বাতিল হয়েছে।'
      );
      return true;
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `deposits/${deposit.id}`);
      return false;
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAdminProcessWithdrawal = async (
    withdrawal: WalletWithdrawal,
    approve: boolean
  ) => {
    if (!isOwnerAdmin || withdrawal.status !== 'pending') return;
    setIsSubmitting(true);
    try {
      const userRef = doc(db, 'users', withdrawal.userId);
      const userSnap = await getDoc(userRef);
      if (!userSnap.exists()) return;
      const targetUser = userSnap.data() as UserProfile;

      const txId = makeTxId('tx');
      const batch = writeBatch(db);
      batch.update(doc(db, 'withdrawals', withdrawal.id), {
        status: approve ? 'approved' : 'rejected',
        updatedAt: serverTimestamp(),
      });

      const nextHeld = Math.max(0, (targetUser.heldBalance ?? 0) - withdrawal.amount);
      batch.update(userRef, {
        balance: approve ? targetUser.balance : targetUser.balance + withdrawal.amount,
        heldBalance: nextHeld,
        lastTxId: withdrawal.id,
        updatedAt: serverTimestamp(),
      });

      batch.set(doc(db, 'transactions', txId), {
        id: txId,
        userId: withdrawal.userId,
        type: approve ? 'withdraw_paid' : 'withdraw_refund',
        amount: withdrawal.amount,
        description: approve
          ? `উইথড্র পেমেন্ট সম্পন্ন: ${withdrawal.method} (${withdrawal.accountNumber})`.slice(
              0,
              160
            )
          : `উইথড্র রিজেক্ট রিফান্ড: ${withdrawal.method}`.slice(0, 160),
        refId: withdrawal.id,
        createdAt: serverTimestamp(),
      });

      await batch.commit();
      showToast(
        approve
          ? `৳${withdrawal.amount} উইথড্র সম্পন্ন হয়েছে।`
          : `৳${withdrawal.amount} উইথড্র রিজেক্ট করে ওয়ালেটে ফেরত দেওয়া হয়েছে।`
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `withdrawals/${withdrawal.id}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAdminSavePackage = async (pkg: Omit<CatalogPackage, 'updatedAt'>) => {
    if (!isAdmin) return;
    setIsSubmitting(true);
    try {
      const cleanPkg = stripUndefined(pkg);
      const batch = writeBatch(db);
      if (dynamicPackages.length === 0 && !storeSettings.packagesCustomMode) {
        for (const def of DEFAULT_PACKAGES) {
          const itemToWrite = def.id === cleanPkg.id ? cleanPkg : stripUndefined(def);
          batch.set(doc(db, 'packages', itemToWrite.id), {
            ...itemToWrite,
            updatedAt: serverTimestamp(),
          });
        }
        if (!DEFAULT_PACKAGES.some((d) => d.id === cleanPkg.id)) {
          batch.set(doc(db, 'packages', cleanPkg.id), {
            ...cleanPkg,
            updatedAt: serverTimestamp(),
          });
        }
      } else {
        batch.set(doc(db, 'packages', cleanPkg.id), {
          ...cleanPkg,
          updatedAt: serverTimestamp(),
        });
      }
      if (isOwnerAdmin) {
        batch.set(
          doc(db, 'settings', 'storeConfig'),
          {
            ...stripUndefined({
              ...storeSettings,
              id: 'storeConfig' as const,
              packagesCustomMode: true,
            }),
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        );
      }
      await batch.commit();
      void writeAuditLog(
        'package_saved',
        `প্যাকেজ সেভ: ${cleanPkg.name} (৳${cleanPkg.price})`,
        cleanPkg.id
      );
      showToast(`"${cleanPkg.name}" প্যাকেজ সেভ হয়েছে!`);
    } catch (error) {
      const code = (error as { code?: string })?.code || '';
      const msg = error instanceof Error ? error.message : String(error);
      if (
        code === 'permission-denied' ||
        msg.toLowerCase().includes('permission')
      ) {
        showToast(
          'সেভ ব্যর্থ: Firebase Console-এ আপডেট করা firestore.rules পাবলিশ করুন।'
        );
      } else {
        handleFirestoreError(error, OperationType.WRITE, `packages/${pkg.id}`);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAdminDeletePackage = async (packageId: string) => {
    if (!isOwnerAdmin) return;
    setIsSubmitting(true);
    try {
      const batch = writeBatch(db);
      if (dynamicPackages.length === 0 && !storeSettings.packagesCustomMode) {
        // Seed all other defaults except the deleted one so deleting any default works on the first click
        for (const def of DEFAULT_PACKAGES) {
          if (def.id === packageId) continue;
          batch.set(doc(db, 'packages', def.id), {
            ...stripUndefined(def),
            updatedAt: serverTimestamp(),
          });
        }
      } else {
        batch.delete(doc(db, 'packages', packageId));
      }
      batch.set(
        doc(db, 'settings', 'storeConfig'),
        {
          ...stripUndefined({
            ...storeSettings,
            id: 'storeConfig' as const,
            packagesCustomMode: true,
          }),
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
      await batch.commit();
      showToast('প্যাকেজ ডিলিট করা হয়েছে।');
    } catch (error) {
      const code = (error as { code?: string })?.code || '';
      const msg = error instanceof Error ? error.message : String(error);
      if (
        code === 'permission-denied' ||
        msg.toLowerCase().includes('permission')
      ) {
        showToast(
          'মুছে ফেলতে ব্যর্থ: Firebase Console-এ আপডেট করা firestore.rules পাবলিশ করুন।'
        );
      } else {
        handleFirestoreError(error, OperationType.DELETE, `packages/${packageId}`);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAdminDeleteAllPackages = async () => {
    if (!isOwnerAdmin) return;
    setIsSubmitting(true);
    try {
      const ids = dynamicPackages.map((p) => p.id);
      const chunkSize = 200;
      for (let i = 0; i < ids.length; i += chunkSize) {
        const chunk = ids.slice(i, i + chunkSize);
        const batch = writeBatch(db);
        for (const id of chunk) {
          batch.delete(doc(db, 'packages', id));
        }
        await batch.commit();
      }
      await setDoc(
        doc(db, 'settings', 'storeConfig'),
        {
          ...stripUndefined({
            ...storeSettings,
            id: 'storeConfig' as const,
            packagesCustomMode: true,
          }),
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
      showToast('সব প্যাকেজ স্থায়ীভাবে মুছে ফেলা হয়েছে।');
    } catch (error) {
      const code = (error as { code?: string })?.code || '';
      const msg = error instanceof Error ? error.message : String(error);
      if (
        code === 'permission-denied' ||
        msg.toLowerCase().includes('permission')
      ) {
        showToast(
          'মুছে ফেলতে ব্যর্থ: Firebase Console-এ আপডেট করা firestore.rules পাবলিশ করুন।'
        );
      } else {
        handleFirestoreError(error, OperationType.DELETE, 'packages');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAdminSeedDefaultPackages = async () => {
    if (!isOwnerAdmin) return;
    setIsSubmitting(true);
    try {
      const batch = writeBatch(db);
      for (const pkg of DEFAULT_PACKAGES) {
        batch.set(doc(db, 'packages', pkg.id), {
          ...stripUndefined(pkg),
          updatedAt: serverTimestamp(),
        });
      }
      batch.set(
        doc(db, 'settings', 'storeConfig'),
        {
          ...stripUndefined({
            ...storeSettings,
            id: 'storeConfig' as const,
            packagesCustomMode: true,
          }),
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
      await batch.commit();
      showToast('সকল ডিফল্ট ডায়মন্ড ও মেম্বারশিপ প্যাকেজ চালু হয়েছে!');
    } catch (error) {
      const code = (error as { code?: string })?.code || '';
      const msg = error instanceof Error ? error.message : String(error);
      if (
        code === 'permission-denied' ||
        msg.toLowerCase().includes('permission')
      ) {
        showToast(
          'সেভ ব্যর্থ: Firebase Console-এ আপডেট করা firestore.rules পাবলিশ করুন।'
        );
      } else {
        handleFirestoreError(error, OperationType.WRITE, 'packages');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAdminSaveTutorialVideo = async (
    video: Omit<TutorialVideo, 'updatedAt'>
  ) => {
    if (!isAdmin) return;
    setIsSubmitting(true);
    try {
      const cleanVideo = stripUndefined(video);
      await setDoc(doc(db, 'tutorials', cleanVideo.id), {
        ...cleanVideo,
        updatedAt: serverTimestamp(),
      });
      showToast(`"${cleanVideo.title}" ভিডিও সেভ হয়েছে!`);
      void writeAuditLog(
        'tutorial_saved',
        `টিউটোরিয়াল ভিডিও সেভ: ${cleanVideo.title}`,
        cleanVideo.id
      );
    } catch (error) {
      const code = (error as { code?: string })?.code || '';
      const msg = error instanceof Error ? error.message : String(error);
      if (
        code === 'permission-denied' ||
        msg.toLowerCase().includes('permission')
      ) {
        showToast(
          'সেভ ব্যর্থ: Firebase Console-এ আপডেট করা firestore.rules পাবলিশ করুন।'
        );
      } else {
        handleFirestoreError(error, OperationType.WRITE, `tutorials/${video.id}`);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAdminDeleteTutorialVideo = async (videoId: string) => {
    if (!isOwnerAdmin) return;
    setIsSubmitting(true);
    try {
      await deleteDoc(doc(db, 'tutorials', videoId));
      showToast('টিউটোরিয়াল ভিডিও মুছে ফেলা হয়েছে।');
    } catch (error) {
      const code = (error as { code?: string })?.code || '';
      const msg = error instanceof Error ? error.message : String(error);
      if (
        code === 'permission-denied' ||
        msg.toLowerCase().includes('permission')
      ) {
        showToast(
          'মুছে ফেলতে ব্যর্থ: Firebase Console-এ আপডেট করা firestore.rules পাবলিশ করুন।'
        );
      } else {
        handleFirestoreError(error, OperationType.DELETE, `tutorials/${videoId}`);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  // Dynamic Games / Categories Admin CRUD
  const handleAdminSaveGame = async (game: Omit<CatalogGame, 'updatedAt'>) => {
    if (!isAdmin) return;
    setIsSubmitting(true);
    try {
      const cleanGame = stripUndefined(game);
      if (dynamicGames.length === 0) {
        const batch = writeBatch(db);
        for (const def of DEFAULT_GAMES) {
          const itemToWrite = def.id === cleanGame.id ? cleanGame : stripUndefined(def);
          batch.set(doc(db, 'games', itemToWrite.id), {
            ...itemToWrite,
            updatedAt: serverTimestamp(),
          });
        }
        if (!DEFAULT_GAMES.some((d) => d.id === cleanGame.id)) {
          batch.set(doc(db, 'games', cleanGame.id), {
            ...cleanGame,
            updatedAt: serverTimestamp(),
          });
        }
        await batch.commit();
      } else {
        await setDoc(doc(db, 'games', cleanGame.id), {
          ...cleanGame,
          updatedAt: serverTimestamp(),
        });
      }
      showToast(`"${cleanGame.name}" গেম/ক্যাটাগরি সেভ হয়েছে!`);
      void writeAuditLog(
        'game_saved',
        `গেম/ক্যাটাগরি সেভ: ${cleanGame.name}`,
        cleanGame.id
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `games/${game.id}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAdminDeleteGame = async (gameId: string) => {
    if (!isOwnerAdmin) return;
    setIsSubmitting(true);
    try {
      await deleteDoc(doc(db, 'games', gameId));
      showToast('গেম/সার্ভিস ডিলিট করা হয়েছে।');
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `games/${gameId}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAdminSeedDefaultGames = async () => {
    if (!isOwnerAdmin) return;
    setIsSubmitting(true);
    try {
      const batch = writeBatch(db);
      for (const g of DEFAULT_GAMES) {
        batch.set(doc(db, 'games', g.id), {
          ...g,
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
      showToast('ডিফল্ট গেম ও ক্যাটাগরিগুলো চালু হয়েছে!');
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'games');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Home Banners Admin CRUD
  const handleAdminSaveBanner = async (banner: Omit<HomeBanner, 'updatedAt'>) => {
    if (!isAdmin) return;
    setIsSubmitting(true);
    try {
      const cleanBanner = stripUndefined(banner);
      if (dynamicBanners.length === 0) {
        const batch = writeBatch(db);
        for (const def of BANNERS) {
          const itemToWrite =
            def.id === cleanBanner.id ? cleanBanner : stripUndefined(def);
          batch.set(doc(db, 'banners', itemToWrite.id), {
            ...itemToWrite,
            updatedAt: serverTimestamp(),
          });
        }
        if (!BANNERS.some((d) => d.id === cleanBanner.id)) {
          batch.set(doc(db, 'banners', cleanBanner.id), {
            ...cleanBanner,
            updatedAt: serverTimestamp(),
          });
        }
        await batch.commit();
      } else {
        await setDoc(doc(db, 'banners', cleanBanner.id), {
          ...cleanBanner,
          updatedAt: serverTimestamp(),
        });
      }
      showToast(`"${cleanBanner.title}" ব্যানার সেভ হয়েছে!`);
      void writeAuditLog(
        'banner_saved',
        `ব্যানার/বিজ্ঞাপন সেভ: ${cleanBanner.title}`,
        cleanBanner.id
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `banners/${banner.id}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAdminDeleteBanner = async (bannerId: string) => {
    if (!isOwnerAdmin) return;
    setIsSubmitting(true);
    try {
      await deleteDoc(doc(db, 'banners', bannerId));
      showToast('ব্যানার ডিলিট করা হয়েছে।');
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `banners/${bannerId}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAdminSeedDefaultBanners = async () => {
    if (!isOwnerAdmin) return;
    setIsSubmitting(true);
    try {
      const batch = writeBatch(db);
      for (const b of BANNERS) {
        batch.set(doc(db, 'banners', b.id), {
          ...b,
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
      showToast('ডিফল্ট হোম ব্যানারগুলো চালু হয়েছে!');
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'banners');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAdminSaveHomepageLayout = async (payload: {
    games: Array<Omit<CatalogGame, 'updatedAt'>>;
    packages: Array<Omit<CatalogPackage, 'updatedAt'>>;
    banners: Array<Omit<HomeBanner, 'updatedAt'>>;
    summary: string;
  }) => {
    if (!isAdmin) return;
    setIsSubmitting(true);
    try {
      const ops: Array<{ path: [string, string]; data: Record<string, unknown> }> = [];
      for (const g of payload.games) {
        ops.push({
          path: ['games', g.id],
          data: { ...stripUndefined(g), updatedAt: serverTimestamp() },
        });
      }
      for (const p of payload.packages) {
        ops.push({
          path: ['packages', p.id],
          data: { ...stripUndefined(p), updatedAt: serverTimestamp() },
        });
      }
      for (const b of payload.banners) {
        ops.push({
          path: ['banners', b.id],
          data: { ...stripUndefined(b), updatedAt: serverTimestamp() },
        });
      }

      // Chunk writes safely under Firestore's 500-op batch ceiling
      const chunkSize = 400;
      for (let i = 0; i < ops.length; i += chunkSize) {
        const batch = writeBatch(db);
        const slice = ops.slice(i, i + chunkSize);
        for (const op of slice) {
          batch.set(doc(db, op.path[0], op.path[1]), op.data);
        }
        if (i === 0 && isOwnerAdmin && payload.packages.length > 0 && !storeSettings.packagesCustomMode) {
          batch.set(
            doc(db, 'settings', 'storeConfig'),
            {
              ...stripUndefined({
                ...storeSettings,
                id: 'storeConfig' as const,
                packagesCustomMode: true,
              }),
              updatedAt: serverTimestamp(),
            },
            { merge: true }
          );
        }
        await batch.commit();
      }

      void writeAuditLog('homepage_layout_saved', payload.summary, 'homepage-layout');
      showToast('হোমপেজের নতুন সাজানো ডিজাইন লাইভ হয়েছে!');
    } catch (error) {
      const code = (error as { code?: string })?.code || '';
      const msg = error instanceof Error ? error.message : String(error);
      if (code === 'permission-denied' || msg.toLowerCase().includes('permission')) {
        showToast(
          'সেভ ব্যর্থ: Firebase Console-এ আপডেট করা firestore.rules পাবলিশ করুন।'
        );
      } else {
        handleFirestoreError(error, OperationType.WRITE, 'homepage-layout');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  // Multi-Number & Custom Payment Accounts CRUD
  const handleAdminSavePaymentAccount = async (
    account: Omit<PaymentAccount, 'updatedAt'>
  ) => {
    if (!isOwnerAdmin) return;
    setIsSubmitting(true);
    try {
      const cleanAccount = stripUndefined(account);
      if (paymentAccounts.length === 0) {
        const defaults = buildDefaultPaymentAccounts(storeSettings);
        const batch = writeBatch(db);
        for (const def of defaults) {
          const itemToWrite =
            def.id === cleanAccount.id ? cleanAccount : stripUndefined(def);
          batch.set(doc(db, 'paymentAccounts', itemToWrite.id), {
            ...itemToWrite,
            updatedAt: serverTimestamp(),
          });
        }
        if (!defaults.some((d) => d.id === cleanAccount.id)) {
          batch.set(doc(db, 'paymentAccounts', cleanAccount.id), {
            ...cleanAccount,
            updatedAt: serverTimestamp(),
          });
        }
        await batch.commit();
      } else {
        await setDoc(doc(db, 'paymentAccounts', cleanAccount.id), {
          ...cleanAccount,
          updatedAt: serverTimestamp(),
        });
      }
      showToast(`"${cleanAccount.label}" পেমেন্ট নম্বর সেভ হয়েছে!`);
    } catch (error) {
      handleFirestoreError(
        error,
        OperationType.WRITE,
        `paymentAccounts/${account.id}`
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAdminBatchSavePaymentAccounts = async (
    accountsToSave: Array<Omit<PaymentAccount, 'updatedAt'>>
  ) => {
    if (!isOwnerAdmin || accountsToSave.length === 0) return;
    setIsSubmitting(true);
    try {
      const batch = writeBatch(db);
      const cleanedMap = new Map(
        accountsToSave.map((acc) => {
          const clean = stripUndefined(acc);
          return [clean.id, clean] as const;
        })
      );

      if (paymentAccounts.length === 0) {
        const defaults = buildDefaultPaymentAccounts(storeSettings);
        for (const def of defaults) {
          const itemToWrite = cleanedMap.get(def.id) || stripUndefined(def);
          batch.set(doc(db, 'paymentAccounts', itemToWrite.id), {
            ...itemToWrite,
            updatedAt: serverTimestamp(),
          });
        }
      }

      for (const clean of cleanedMap.values()) {
        batch.set(doc(db, 'paymentAccounts', clean.id), {
          ...clean,
          updatedAt: serverTimestamp(),
        });
      }

      await batch.commit();
      const allOn = accountsToSave.every((a) => a.enabled);
      const methodLabel = accountsToSave[0]?.method || 'Payment';
      showToast(
        allOn
          ? `${methodLabel} পেমেন্ট মেথড চালু করা হয়েছে!`
          : `${methodLabel} পেমেন্ট মেথড বন্ধ করা হয়েছে!`
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'paymentAccounts');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAdminDeletePaymentAccount = async (accountId: string) => {
    if (!isOwnerAdmin) return;
    setIsSubmitting(true);
    try {
      await deleteDoc(doc(db, 'paymentAccounts', accountId));
      showToast('পেমেন্ট নম্বর ডিলিট করা হয়েছে।');
    } catch (error) {
      handleFirestoreError(
        error,
        OperationType.DELETE,
        `paymentAccounts/${accountId}`
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAdminSeedDefaultPaymentAccounts = async () => {
    if (!isOwnerAdmin) return;
    setIsSubmitting(true);
    try {
      const defaults = buildDefaultPaymentAccounts(storeSettings);
      const batch = writeBatch(db);
      for (const acc of defaults) {
        batch.set(doc(db, 'paymentAccounts', acc.id), {
          ...acc,
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
      showToast('ডিফল্ট পেমেন্ট নম্বরসমূহ যুক্ত হয়েছে!');
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'paymentAccounts');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Admin Balance Adjustment & User Block Controls
  const handleAdminAdjustUserBalance = async (
    user: UserProfile,
    direction: 'credit' | 'debit',
    amount: number,
    reason: string
  ) => {
    if (!isOwnerAdmin) return;
    const cleanAmount = Math.round(amount);
    if (!Number.isFinite(cleanAmount) || cleanAmount <= 0) return;
    setIsSubmitting(true);
    try {
      const userRef = doc(db, 'users', user.uid);
      const snap = await getDoc(userRef);
      if (!snap.exists()) return;
      const targetUser = snap.data() as UserProfile;
      const currentBal = targetUser.balance ?? 0;

      const nextBalance =
        direction === 'credit'
          ? Math.min(1000000, currentBal + cleanAmount)
          : Math.max(0, currentBal - cleanAmount);
      const actualDelta = Math.abs(nextBalance - currentBal);
      if (actualDelta <= 0) {
        showToast('ব্যালেন্স পরিবর্তন করার মতো পরিমাণ নেই।');
        return;
      }

      const txId = makeTxId('adj');
      const batch = writeBatch(db);
      batch.update(userRef, {
        balance: nextBalance,
        heldBalance: targetUser.heldBalance ?? 0,
        lastTxId: txId,
        updatedAt: serverTimestamp(),
      });
      batch.set(doc(db, 'transactions', txId), {
        id: txId,
        userId: user.uid,
        type: direction === 'credit' ? 'admin_credit' : 'admin_debit',
        amount: actualDelta,
        description: `অ্যাডমিন ${direction === 'credit' ? 'ক্রেডিট' : 'ডিডাক্ট'}: ${
          reason.trim() || 'ব্যালেন্স অ্যাডজাস্টমেন্ট'
        }`.slice(0, 160),
        refId: txId,
        createdAt: serverTimestamp(),
      });
      await batch.commit();
      showToast(
        `${targetUser.displayName}-এর ওয়ালেটে ${
          direction === 'credit' ? '+' : '-'
        }৳${actualDelta} আপডেট হয়েছে।`
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `users/${user.uid}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAdminToggleUserBlock = async (
    user: UserProfile,
    block: boolean,
    reason: string
  ) => {
    if (!isOwnerAdmin) return;
    if (isAdminEmail(user.email)) {
      showToast('অ্যাডমিন অ্যাকাউন্ট ব্লক করা যাবে না।');
      return;
    }
    setIsSubmitting(true);
    try {
      await updateDoc(doc(db, 'users', user.uid), {
        heldBalance: user.heldBalance ?? 0,
        isBlocked: block,
        blockReason: block ? reason.trim().slice(0, 160) : '',
        updatedAt: serverTimestamp(),
      });
      showToast(
        block
          ? `${user.displayName}-কে ব্লক করা হয়েছে।`
          : `${user.displayName}-কে আনব্লক করা হয়েছে।`
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `users/${user.uid}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSubmitCustomerReview = async (payload: {
    rating: number;
    gameName: string;
    comment: string;
  }): Promise<boolean> => {
    const cleanComment = payload.comment.trim();
    if (!uid || !profile || !isAuthorizedFirebaseUser(firebaseUser)) {
      openAuthModal('login');
      showToast('রিভিউ দিতে নম্বর অথবা Google দিয়ে লগ ইন করুন।');
      return false;
    }
    if (profile.isBlocked) {
      showToast('ব্লক করা অ্যাকাউন্ট থেকে রিভিউ দেওয়া যাবে না।');
      return false;
    }
    if (cleanComment.length < 3 || cleanComment.length > 400) {
      return false;
    }

    const reviewId = makeTxId('rev');
    const cleanRating = Math.min(5, Math.max(1, Math.round(payload.rating)));
    const cleanGame = payload.gameName.trim().slice(0, 80);
    setIsSubmitting(true);
    try {
      await setDoc(doc(db, 'reviews', reviewId), {
        id: reviewId,
        userId: uid,
        authorName: (profile.displayName || 'Customer').trim().slice(0, 60),
        ...(cleanGame ? { gameName: cleanGame } : {}),
        rating: cleanRating,
        comment: cleanComment.slice(0, 400),
        status: 'approved',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      showToast('ধন্যবাদ! আপনার রিভিউটি Firebase-এ সেভ হয়েছে।');
      return true;
    } catch (error) {
      const code = (error as { code?: string })?.code || '';
      const msg = error instanceof Error ? error.message : String(error);
      if (code === 'permission-denied' || msg.toLowerCase().includes('permission')) {
        showToast(
          'রিভিউ সেভ হয়নি: Firebase Console-এ আপডেট করা firestore.rules পাবলিশ করুন।'
        );
        return false;
      }
      handleFirestoreError(error, OperationType.CREATE, `reviews/${reviewId}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteCustomerReview = async (reviewId: string) => {
    setIsSubmitting(true);
    try {
      await deleteDoc(doc(db, 'reviews', reviewId));
      showToast('রিভিউটি মুছে ফেলা হয়েছে।');
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `reviews/${reviewId}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAdminDeleteOrder = async (order: TopUpOrder) => {
    if (!isOwnerAdmin) return;
    setIsSubmitting(true);
    try {
      await deleteDoc(doc(db, 'orders', order.id));
      try {
        await deleteDoc(doc(db, 'recentOrders', order.id));
      } catch {
        // Public mirror doc may not exist for older orders
      }
      showToast('অর্ডারটি স্থায়ীভাবে মুছে ফেলা হয়েছে।');
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      if (msg.includes('permission') || msg.includes('PERMISSION_DENIED')) {
        showToast(
          'মুছে ফেলতে ব্যর্থ: Firebase Console-এ নতুন firestore.rules পাবলিশ করুন।'
        );
      } else {
        handleFirestoreError(error, OperationType.DELETE, `orders/${order.id}`);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAdminClearOrderHistory = async (orderIds: string[]) => {
    if (!isOwnerAdmin || orderIds.length === 0) return;
    setIsSubmitting(true);
    try {
      const chunkSize = 150;
      for (let i = 0; i < orderIds.length; i += chunkSize) {
        const chunk = orderIds.slice(i, i + chunkSize);
        const batch = writeBatch(db);
        for (const id of chunk) {
          batch.delete(doc(db, 'orders', id));
          batch.delete(doc(db, 'recentOrders', id));
        }
        await batch.commit();
      }
      showToast(`${orderIds.length}টি অর্ডার হিস্ট্রি মুছে ফেলা হয়েছে।`);
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      if (msg.includes('permission') || msg.includes('PERMISSION_DENIED')) {
        showToast(
          'মুছে ফেলতে ব্যর্থ: Firebase Console-এ নতুন firestore.rules পাবলিশ করুন।'
        );
      } else {
        handleFirestoreError(error, OperationType.DELETE, 'orders');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAdminDeleteDeposit = async (deposit: WalletDeposit) => {
    if (!isOwnerAdmin) return;
    setIsSubmitting(true);
    try {
      await deleteDoc(doc(db, 'deposits', deposit.id));
      showToast('ডিপোজিট রেকর্ডটি মুছে ফেলা হয়েছে।');
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      if (msg.includes('permission') || msg.includes('PERMISSION_DENIED')) {
        showToast(
          'মুছে ফেলতে ব্যর্থ: Firebase Console-এ নতুন firestore.rules পাবলিশ করুন।'
        );
      } else {
        handleFirestoreError(error, OperationType.DELETE, `deposits/${deposit.id}`);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAdminClearDepositHistory = async (depositIds: string[]) => {
    if (!isOwnerAdmin || depositIds.length === 0) return;
    setIsSubmitting(true);
    try {
      const chunkSize = 200;
      for (let i = 0; i < depositIds.length; i += chunkSize) {
        const chunk = depositIds.slice(i, i + chunkSize);
        const batch = writeBatch(db);
        for (const id of chunk) {
          batch.delete(doc(db, 'deposits', id));
        }
        await batch.commit();
      }
      showToast(`${depositIds.length}টি ডিপোজিট হিস্ট্রি মুছে ফেলা হয়েছে।`);
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      if (msg.includes('permission') || msg.includes('PERMISSION_DENIED')) {
        showToast(
          'মুছে ফেলতে ব্যর্থ: Firebase Console-এ নতুন firestore.rules পাবলিশ করুন।'
        );
      } else {
        handleFirestoreError(error, OperationType.DELETE, 'deposits');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAdminDeleteWithdrawal = async (withdrawal: WalletWithdrawal) => {
    if (!isOwnerAdmin) return;
    setIsSubmitting(true);
    try {
      await deleteDoc(doc(db, 'withdrawals', withdrawal.id));
      showToast('উইথড্র রেকর্ডটি মুছে ফেলা হয়েছে।');
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      if (msg.includes('permission') || msg.includes('PERMISSION_DENIED')) {
        showToast(
          'মুছে ফেলতে ব্যর্থ: Firebase Console-এ নতুন firestore.rules পাবলিশ করুন।'
        );
      } else {
        handleFirestoreError(
          error,
          OperationType.DELETE,
          `withdrawals/${withdrawal.id}`
        );
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAdminClearWithdrawalHistory = async (withdrawalIds: string[]) => {
    if (!isOwnerAdmin || withdrawalIds.length === 0) return;
    setIsSubmitting(true);
    try {
      const chunkSize = 200;
      for (let i = 0; i < withdrawalIds.length; i += chunkSize) {
        const chunk = withdrawalIds.slice(i, i + chunkSize);
        const batch = writeBatch(db);
        for (const id of chunk) {
          batch.delete(doc(db, 'withdrawals', id));
        }
        await batch.commit();
      }
      showToast(`${withdrawalIds.length}টি উইথড্র হিস্ট্রি মুছে ফেলা হয়েছে।`);
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      if (msg.includes('permission') || msg.includes('PERMISSION_DENIED')) {
        showToast(
          'মুছে ফেলতে ব্যর্থ: Firebase Console-এ নতুন firestore.rules পাবলিশ করুন।'
        );
      } else {
        handleFirestoreError(error, OperationType.DELETE, 'withdrawals');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAdminDeleteSpin = async (spinId: string) => {
    if (!isOwnerAdmin || !spinId) return;
    setIsSubmitting(true);
    try {
      await deleteDoc(doc(db, 'spins', spinId));
      showToast('গিভঅ্যাওয়ে প্রাইজ রেকর্ডটি মুছে ফেলা হয়েছে।');
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      if (msg.includes('permission') || msg.includes('PERMISSION_DENIED')) {
        showToast(
          'মুছে ফেলতে ব্যর্থ: Firebase Console-এ নতুন firestore.rules পাবলিশ করুন।'
        );
      } else {
        handleFirestoreError(error, OperationType.DELETE, `spins/${spinId}`);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAdminClearSpins = async (spinIds: string[]) => {
    if (!isOwnerAdmin || spinIds.length === 0) return;
    setIsSubmitting(true);
    try {
      const chunkSize = 200;
      for (let i = 0; i < spinIds.length; i += chunkSize) {
        const chunk = spinIds.slice(i, i + chunkSize);
        const batch = writeBatch(db);
        for (const id of chunk) {
          batch.delete(doc(db, 'spins', id));
        }
        await batch.commit();
      }
      showToast(`${spinIds.length}টি গিভঅ্যাওয়ে রেকর্ড মুছে ফেলা হয়েছে।`);
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      if (msg.includes('permission') || msg.includes('PERMISSION_DENIED')) {
        showToast(
          'মুছে ফেলতে ব্যর্থ: Firebase Console-এ নতুন firestore.rules পাবলিশ করুন।'
        );
      } else {
        handleFirestoreError(error, OperationType.DELETE, 'spins');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAdminDeleteSms = async (smsId: string) => {
    if (!isOwnerAdmin || !smsId) return;
    setIsSubmitting(true);
    try {
      await deleteDoc(doc(db, 'smsInbox', smsId));
      showToast('SMS মেসেজটি মুছে ফেলা হয়েছে।');
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      if (msg.includes('permission') || msg.includes('PERMISSION_DENIED')) {
        showToast(
          'মুছে ফেলতে ব্যর্থ: Firebase Console-এ নতুন firestore.rules পাবলিশ করুন।'
        );
      } else {
        handleFirestoreError(error, OperationType.DELETE, `smsInbox/${smsId}`);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAdminClearSms = async (smsIds: string[]) => {
    if (!isOwnerAdmin || smsIds.length === 0) return;
    setIsSubmitting(true);
    try {
      const chunkSize = 200;
      for (let i = 0; i < smsIds.length; i += chunkSize) {
        const chunk = smsIds.slice(i, i + chunkSize);
        const batch = writeBatch(db);
        for (const id of chunk) {
          batch.delete(doc(db, 'smsInbox', id));
        }
        await batch.commit();
      }
      showToast(`${smsIds.length}টি SMS মেসেজ মুছে ফেলা হয়েছে।`);
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      if (msg.includes('permission') || msg.includes('PERMISSION_DENIED')) {
        showToast(
          'মুছে ফেলতে ব্যর্থ: Firebase Console-এ নতুন firestore.rules পাবলিশ করুন।'
        );
      } else {
        handleFirestoreError(error, OperationType.DELETE, 'smsInbox');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAdminClearReviews = async (reviewIds: string[]) => {
    if (!isOwnerAdmin || reviewIds.length === 0) return;
    setIsSubmitting(true);
    try {
      const chunkSize = 200;
      for (let i = 0; i < reviewIds.length; i += chunkSize) {
        const chunk = reviewIds.slice(i, i + chunkSize);
        const batch = writeBatch(db);
        for (const id of chunk) {
          batch.delete(doc(db, 'reviews', id));
        }
        await batch.commit();
      }
      showToast(`${reviewIds.length}টি রিভিউ মুছে ফেলা হয়েছে।`);
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      if (msg.includes('permission') || msg.includes('PERMISSION_DENIED')) {
        showToast(
          'মুছে ফেলতে ব্যর্থ: Firebase Console-এ নতুন firestore.rules পাবলিশ করুন।'
        );
      } else {
        handleFirestoreError(error, OperationType.DELETE, 'reviews');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAdminUpdateReviewStatus = async (
    review: CustomerReview,
    status: ReviewStatus
  ) => {
    if (!isAdmin) return;
    setIsSubmitting(true);
    try {
      await updateDoc(doc(db, 'reviews', review.id), {
        status,
        updatedAt: serverTimestamp(),
      });
      showToast(
        status === 'approved'
          ? 'রিভিউটি সাইটে প্রকাশ করা হয়েছে।'
          : 'রিভিউটি সাইট থেকে লুকানো হয়েছে।'
      );
      void writeAuditLog(
        'review_updated',
        `রিভিউ ${status === 'approved' ? 'প্রকাশিত' : 'লুকানো'}: ${review.authorName}`,
        review.id
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `reviews/${review.id}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handlePlaySpin = async (
    configId: SpinConfigId = 'main'
  ): Promise<{
    ok: boolean;
    winningIndex?: number;
    spin?: SpinRecord;
    error?: string;
  }> => {
    if (!uid || !firebaseUser || !profile || (!isAccountComplete && !isAdmin)) {
      openAuthModal('login');
      return { ok: false, error: 'খেলতে ১ ক্লিকে Google দিয়ে লগ ইন করুন (অথবা ফ্রি ডেমো খেলুন)!' };
    }
    if (profile.isBlocked) {
      return {
        ok: false,
        error: profile.blockReason
          ? `অ্যাকাউন্ট ব্লক করা হয়েছে: ${profile.blockReason}`
          : 'আপনার অ্যাকাউন্ট ব্লক করা হয়েছে।',
      };
    }
    const activeCfg = spinConfigs[configId] || DEFAULT_SPIN_CONFIGS[configId];
    if (!activeCfg.enabled) {
      return { ok: false, error: 'এই গিভঅ্যাওয়ে গেমটি এখন বন্ধ আছে।' };
    }
    const cost = Math.round(activeCfg.spinCost);
    if (profile.balance < cost) {
      return {
        ok: false,
        error: `খেলতে আপনার ওয়ালেটে কমপক্ষে ৳${cost} থাকতে হবে।`,
      };
    }

    setIsSubmitting(true);
    try {
      interface SpinDrawPayload {
        ok?: boolean;
        serverHandled?: boolean;
        autoCreditEnabled?: boolean;
        spinId?: string;
        winningIndex?: number;
        prize?: {
          id: string;
          label: string;
          type: SpinPrizeType;
          cashValue: number;
        };
        spin?: SpinRecord;
        newBalance?: number;
        rewardStatus?: 'pending' | 'credited' | 'delivered' | 'none';
        cycleNumber?: number;
        serverSig?: string;
        error?: string;
      }

      let drawData: SpinDrawPayload | null = null;

      try {
        const idToken = await firebaseUser.getIdToken(true);
        const resp = await fetch('/api/spin/draw', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            firebaseIdToken: idToken,
            configId,
            spinCost: cost,
            targetSpinsPerCycle: activeCfg.targetSpinsPerCycle,
            prizes: activeCfg.prizes,
          }),
        });
        const contentType = resp.headers.get('content-type') || '';
        if (contentType.includes('application/json')) {
          const parsed = (await resp.json()) as SpinDrawPayload;
          if (!resp.ok || !parsed.ok) {
            return {
              ok: false,
              error: parsed.error || 'গেম সম্পন্ন করা যায়নি, আবার চেষ্টা করুন।',
            };
          }
          drawData = parsed;
        }
      } catch {
        // Backend endpoint unavailable (e.g. static hosting) — fall through to vault-backed draw
      }

      // Server already atomically deducted spin fee, credited cash prize straight to wallet,
      // updated the 70%/30% prize pool, and wrote spins + transactions docs in Firestore.
      if (drawData?.serverHandled && drawData.spin) {
        return {
          ok: true,
          winningIndex: drawData.winningIndex ?? 0,
          spin: drawData.spin,
        };
      }

      // Read fresh pre-funded Giveaway Vault snapshot so payouts never race or overdraw
      let freshVault: GiveawayVault | null = null;
      try {
        const vaultSnap = await getDoc(doc(db, 'giveawayVault', 'shared'));
        if (vaultSnap.exists()) {
          freshVault = vaultSnap.data() as GiveawayVault;
        }
      } catch {
        freshVault = giveawayVault;
      }

      let winningIndex = drawData?.winningIndex ?? 0;
      let chosenPrize = drawData?.prize ?? null;
      let spinId = drawData?.spinId || makeTxId('spn');
      let cycleNumber = drawData?.cycleNumber ?? 1;
      let serverSig =
        drawData?.serverSig && drawData.serverSig.length >= 16
          ? drawData.serverSig
          : `vault_${spinId}_${Math.random().toString(36).slice(2, 10)}`;

      // Local fair weighted draw fallback when hosted on static Vercel without /api/spin/draw
      if (!chosenPrize) {
        const prizes = activeCfg.prizes;
        if (!Array.isArray(prizes) || prizes.length < 2) {
          return { ok: false, error: 'প্রাইজ তালিকা সঠিক নয়।' };
        }
        const canCapWithVault = Boolean(freshVault && freshVault.enabled && freshVault.balance > 0);
        const maxAllowedCash = canCapWithVault
          ? Math.min(freshVault!.balance, freshVault!.maxSinglePrize)
          : Infinity;
        const weights = prizes.map((p) => {
          const val = Math.max(0, Math.round(Number(p.cashValue) || 0));
          if (val === 0 || p.type === 'empty') return Math.max(10, Math.round((p.maxWinnersPerCycle || 5) * 4));
          if (canCapWithVault && val > maxAllowedCash) return 0;
          return Math.max(1, Math.round(p.maxWinnersPerCycle || 1));
        });
        const totalWeight = weights.reduce((acc, w) => acc + w, 0);
        let roll = Math.random() * Math.max(1, totalWeight);
        let pickedIdx = 0;
        for (let i = 0; i < weights.length; i += 1) {
          if (weights[i] <= 0) continue;
          roll -= weights[i];
          if (roll <= 0) {
            pickedIdx = i;
            break;
          }
        }
        const base = prizes[pickedIdx] || prizes[0];
        const safeVal =
          base.type !== 'empty' && base.cashValue > 0 && base.cashValue <= maxAllowedCash
            ? Math.round(base.cashValue)
            : 0;
        winningIndex = pickedIdx;
        chosenPrize =
          safeVal > 0
            ? {
                id: base.id,
                label: base.label,
                type: 'wallet',
                cashValue: safeVal,
              }
            : {
                id: base.id,
                label: base.cashValue > 0 ? 'আবার চেষ্টা করুন' : base.label,
                type: 'empty',
                cashValue: 0,
              };
      }

      const rawPrizeValue = Math.max(0, Math.round(chosenPrize.cashValue));
      const canAutoCreditFromVault = Boolean(
        rawPrizeValue > 0 &&
          freshVault &&
          freshVault.enabled &&
          freshVault.balance >= rawPrizeValue &&
          rawPrizeValue <= freshVault.maxSinglePrize
      );

      // If vault is active but smaller than the won prize, keep it pending for manual 1-click admin payout
      const prizeValue = rawPrizeValue;
      const rewardStatus: SpinRecord['rewardStatus'] =
        prizeValue <= 0 ? 'none' : canAutoCreditFromVault ? 'credited' : 'pending';
      const feeTxId = makeTxId('spn');

      const recordPayload: SpinRecord = {
        id: spinId,
        configId,
        userId: uid,
        userName: (profile.displayName || 'Player').trim().slice(0, 80),
        cost,
        prizeId: chosenPrize.id.slice(0, 64),
        prizeLabel: chosenPrize.label.slice(0, 80),
        prizeType: chosenPrize.type,
        prizeValue,
        rewardStatus,
        cycleNumber,
        serverSig: serverSig.slice(0, 128),
      };

      const nextUserBalance = canAutoCreditFromVault
        ? Math.max(0, profile.balance - cost + prizeValue)
        : Math.max(0, profile.balance - cost);

      const batch = writeBatch(db);
      batch.set(doc(db, 'spins', spinId), {
        ...recordPayload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      batch.update(doc(db, 'users', uid), {
        balance: nextUserBalance,
        lastTxId: spinId,
        updatedAt: serverTimestamp(),
      });
      batch.set(doc(db, 'transactions', feeTxId), {
        id: feeTxId,
        userId: uid,
        type: 'spin_fee',
        amount: cost,
        description: `গিভঅ্যাওয়ে: ${chosenPrize.label}`.slice(0, 160),
        refId: spinId,
        createdAt: serverTimestamp(),
      });

      if (canAutoCreditFromVault && freshVault) {
        const rewardTxId = makeTxId('spw');
        batch.update(doc(db, 'giveawayVault', 'shared'), {
          balance: Math.max(0, freshVault.balance - prizeValue),
          totalPaidOut: (freshVault.totalPaidOut ?? 0) + prizeValue,
          updatedAt: serverTimestamp(),
        });
        batch.set(doc(db, 'transactions', rewardTxId), {
          id: rewardTxId,
          userId: uid,
          type: 'spin_reward',
          amount: prizeValue,
          description: `অটো পুরস্কার: ${chosenPrize.label}`.slice(0, 160),
          refId: spinId,
          createdAt: serverTimestamp(),
        });
      }

      await batch.commit();
      return {
        ok: true,
        winningIndex,
        spin: recordPayload,
      };
    } catch (error) {
      console.error('Spin commit failed:', error);
      const msg = error instanceof Error ? error.message : String(error);
      if (msg.includes('permission') || msg.includes('PERMISSION_DENIED')) {
        return {
          ok: false,
          error:
            'অটো-ক্রেডিট চালু করতে নতুন firestore.rules ফায়ারবেজ কনসোলে Publish করুন এবং অ্যাডমিন থেকে প্রাইজ ফান্ডে টাকা যোগ করুন।',
        };
      }
      return { ok: false, error: 'ফলাফল সেভ করা যায়নি, আবার চেষ্টা করুন।' };
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAdminSaveSpinConfig = async (
    configId: SpinConfigId,
    next: Omit<SpinConfig, 'id' | 'updatedAt'>
  ) => {
    if (!isOwnerAdmin) return;
    setIsSubmitting(true);
    try {
      await setDoc(doc(db, 'spinConfig', configId), {
        id: configId,
        ...next,
        updatedAt: serverTimestamp(),
      });
      showToast(
        next.enabled
          ? 'গিভঅ্যাওয়ে গেম চালু ও সেভ হয়েছে!'
          : 'গিভঅ্যাওয়ে সেটিংস সেভ হয়েছে (বর্তমানে বন্ধ)!'
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `spinConfig/${configId}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAdminUpdateGiveawayVault = async (payload: {
    action: 'add' | 'withdraw' | 'settings';
    amount?: number;
    enabled?: boolean;
    maxSinglePrize?: number;
  }) => {
    if (!isOwnerAdmin) return;
    setIsSubmitting(true);
    try {
      const vaultRef = doc(db, 'giveawayVault', 'shared');
      const snap = await getDoc(vaultRef);
      const current: GiveawayVault = snap.exists()
        ? (snap.data() as GiveawayVault)
        : {
            id: 'shared',
            balance: 0,
            totalFunded: 0,
            totalPaidOut: 0,
            maxSinglePrize: 100,
            enabled: true,
          };

      let nextBalance = Math.max(0, Math.round(Number(current.balance ?? 0)));
      let nextTotalFunded = Math.max(0, Math.round(Number(current.totalFunded ?? 0)));
      const nextTotalPaidOut = Math.max(0, Math.round(Number(current.totalPaidOut ?? 0)));
      let nextMaxSingle = Math.max(1, Math.min(10000, Math.round(Number(current.maxSinglePrize ?? 100))));
      let nextEnabled = Boolean(current.enabled ?? true);

      if (payload.action === 'add') {
        const addAmt = Math.max(1, Math.min(1000000, Math.round(Number(payload.amount) || 0)));
        nextBalance = Math.min(10000000, nextBalance + addAmt);
        nextTotalFunded = Math.min(100000000, nextTotalFunded + addAmt);
        if (!snap.exists()) nextEnabled = true;
        await setDoc(vaultRef, {
          id: 'shared',
          balance: nextBalance,
          totalFunded: nextTotalFunded,
          totalPaidOut: nextTotalPaidOut,
          maxSinglePrize: nextMaxSingle,
          enabled: nextEnabled,
          updatedAt: serverTimestamp(),
        });
        showToast(`প্রাইজ মানি ফান্ডে +৳${addAmt} যোগ হয়েছে (মোট বাকি: ৳${nextBalance})!`);
      } else if (payload.action === 'withdraw') {
        const wdAmt = Math.max(1, Math.min(nextBalance, Math.round(Number(payload.amount) || 0)));
        nextBalance = Math.max(0, nextBalance - wdAmt);
        await setDoc(vaultRef, {
          id: 'shared',
          balance: nextBalance,
          totalFunded: nextTotalFunded,
          totalPaidOut: nextTotalPaidOut,
          maxSinglePrize: nextMaxSingle,
          enabled: nextEnabled,
          updatedAt: serverTimestamp(),
        });
        showToast(`প্রাইজ মানি ফান্ড থেকে ৳${wdAmt} তোলা হয়েছে (বাকি: ৳${nextBalance})`);
      } else {
        nextEnabled = payload.enabled ?? nextEnabled;
        if (typeof payload.maxSinglePrize === 'number') {
          nextMaxSingle = Math.max(1, Math.min(10000, Math.round(payload.maxSinglePrize)));
        }
        await setDoc(vaultRef, {
          id: 'shared',
          balance: nextBalance,
          totalFunded: nextTotalFunded,
          totalPaidOut: nextTotalPaidOut,
          maxSinglePrize: nextMaxSingle,
          enabled: nextEnabled,
          updatedAt: serverTimestamp(),
        });
        showToast(
          nextEnabled
            ? `অটো ওয়ালেট পেমেন্ট চালু আছে (সর্বোচ্চ পুরস্কার: ৳${nextMaxSingle})`
            : 'অটো ওয়ালেট পেমেন্ট বন্ধ করা হয়েছে'
        );
      }
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      if (msg.toLowerCase().includes('permission')) {
        showToast(
          'প্রাইজ ফান্ড সেভ করতে নতুন firestore.rules ফায়ারবেজ কনসোলে Publish করুন।'
        );
      } else {
        handleFirestoreError(error, OperationType.WRITE, 'giveawayVault/shared');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAdminFulfillSpinReward = async (
    spin: SpinRecord,
    action: 'credit' | 'deliver'
  ) => {
    if (!isOwnerAdmin || spin.rewardStatus !== 'pending') return;
    setIsSubmitting(true);
    try {
      const batch = writeBatch(db);
      const nextStatus = action === 'credit' ? 'credited' : 'delivered';
      batch.update(doc(db, 'spins', spin.id), {
        rewardStatus: nextStatus,
        updatedAt: serverTimestamp(),
      });

      if (action === 'credit' && spin.prizeValue > 0) {
        const userRef = doc(db, 'users', spin.userId);
        const userSnap = await getDoc(userRef);
        if (userSnap.exists()) {
          const target = userSnap.data() as UserProfile;
          const txId = makeTxId('spw');
          batch.update(userRef, {
            balance: Math.min(1000000, (target.balance ?? 0) + spin.prizeValue),
            heldBalance: target.heldBalance ?? 0,
            lastTxId: txId,
            updatedAt: serverTimestamp(),
          });
          batch.set(doc(db, 'transactions', txId), {
            id: txId,
            userId: spin.userId,
            type: 'spin_reward',
            amount: spin.prizeValue,
            description: `স্পিন বিজয় বোনাস: ${spin.prizeLabel}`.slice(0, 160),
            refId: spin.id,
            createdAt: serverTimestamp(),
          });
        }
      }

      await batch.commit();
      showToast(
        action === 'credit'
          ? `${spin.userName}-এর ওয়ালেটে ৳${spin.prizeValue} যোগ করা হয়েছে!`
          : `${spin.userName}-এর গিভঅ্যাওয়ে প্রাইজ ডেলিভার্ড মার্ক হয়েছে!`
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `spins/${spin.id}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAdminFulfillAllPendingSpins = async (pendingSpins: SpinRecord[]) => {
    if (!isOwnerAdmin) return;
    const eligible = pendingSpins.filter(
      (s) => s.rewardStatus === 'pending' && s.prizeValue > 0 && s.prizeType === 'wallet'
    );
    if (eligible.length === 0) {
      showToast('পেন্ডিং কোনো ওয়ালেট প্রাইজ নেই।');
      return;
    }

    setIsSubmitting(true);
    try {
      // Group totals per user so multiple wins by the same player are summed accurately
      const byUser = new Map<string, { total: number; spins: SpinRecord[] }>();
      for (const s of eligible) {
        const entry = byUser.get(s.userId) || { total: 0, spins: [] };
        entry.total += Math.round(s.prizeValue);
        entry.spins.push(s);
        byUser.set(s.userId, entry);
      }

      const batch = writeBatch(db);
      let paidUsers = 0;
      let paidSpins = 0;
      let paidAmount = 0;

      for (const [targetUserId, group] of byUser.entries()) {
        const userRef = doc(db, 'users', targetUserId);
        const userSnap = await getDoc(userRef);
        if (!userSnap.exists()) continue;
        const target = userSnap.data() as UserProfile;
        const lastTxId = makeTxId('spw');

        batch.update(userRef, {
          balance: Math.min(1000000, (target.balance ?? 0) + group.total),
          heldBalance: target.heldBalance ?? 0,
          lastTxId,
          updatedAt: serverTimestamp(),
        });

        group.spins.forEach((spin, idx) => {
          const txId = idx === 0 ? lastTxId : makeTxId('spw');
          batch.update(doc(db, 'spins', spin.id), {
            rewardStatus: 'credited',
            updatedAt: serverTimestamp(),
          });
          batch.set(doc(db, 'transactions', txId), {
            id: txId,
            userId: targetUserId,
            type: 'spin_reward',
            amount: Math.round(spin.prizeValue),
            description: `গিভঅ্যাওয়ে বোনাস: ${spin.prizeLabel}`.slice(0, 160),
            refId: spin.id,
            createdAt: serverTimestamp(),
          });
          paidSpins += 1;
        });

        paidUsers += 1;
        paidAmount += group.total;
      }

      if (paidSpins === 0) {
        showToast('পেন্ডিং বিজয়ীর কোনো প্রোফাইল পাওয়া যায়নি।');
        return;
      }

      await batch.commit();
      showToast(
        `${paidSpins}টি পেন্ডিং প্রাইজ (${paidUsers} জন, মোট ৳${paidAmount}) ওয়ালেটে যোগ হয়েছে!`
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'spins');
    } finally {
      setIsSubmitting(false);
    }
  };

  const copyText = async (label: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // Fallback visual confirm
    }
    setCopiedSupport(label);
    window.setTimeout(() => setCopiedSupport(null), 1800);
  };

  const isSignedIn = isAuthorizedFirebaseUser(firebaseUser);
  const isPhoneVerified = Boolean(
    profile?.registrationCompleted === true &&
      profile?.phoneVerified === true &&
      Boolean(profile?.phoneNumber)
  );
  const requiresPhoneVerification = false;
  const isAccountComplete = Boolean(isSignedIn);
  const headerTier = getCustomerTierStatus(profile?.totalSpent ?? 0).current;
  const canPlayGiveaway = Boolean(
    uid && firebaseUser && profile && (isAccountComplete || isAdmin)
  );
  const currentBalance = profile?.balance ?? 0;
  const currentHeld = profile?.heldBalance ?? 0;
  const pendingDepositTotal = deposits
    .filter((d) => d.status === 'pending')
    .reduce((sum, d) => sum + d.amount, 0);
  const storeActive = isStoreCurrentlyActive(storeSettings);
  const waUrl = formatWhatsAppUrl(storeSettings.whatsappNumber);

  // Keep browsing calm: no repeating login popup nag
  useEffect(() => {
    if (registrationSignalOpen) {
      setRegistrationSignalOpen(false);
    }
  }, [registrationSignalOpen]);

  const handleAdminSaveSubAdmin = async (payload: {
    email: string;
    displayName: string;
    active: boolean;
    permissions?: SubAdminPermissionKey[];
  }) => {
    if (!isOwnerAdmin) return;
    const cleaned = payload.email.trim().toLowerCase();
    if (!/^[a-z0-9._%+\-]+@[a-z0-9.\-]+\.[a-z]{2,}$/.test(cleaned)) return;
    const baseData = {
      id: cleaned,
      email: cleaned,
      displayName: payload.displayName.trim().slice(0, 80) || 'Sub-Admin',
      active: Boolean(payload.active),
      role: 'sub_admin' as const,
      addedBy: (firebaseUser?.email || ADMIN_EMAIL).trim().toLowerCase().slice(0, 120),
      updatedAt: serverTimestamp(),
    };
    const nextPerms = Array.isArray(payload.permissions)
      ? payload.permissions
      : [...DEFAULT_SUB_ADMIN_PERMISSIONS];
    setIsSubmitting(true);
    try {
      try {
        await setDoc(doc(db, 'subAdmins', cleaned), {
          ...baseData,
          permissions: nextPerms,
        });
        showToast(
          payload.active
            ? `${cleaned} আপডেট হয়েছে (আনলক · ${nextPerms.length}টি অধিকার)!`
            : `${cleaned} লক করা হয়েছে।`
        );
      } catch (permErr) {
        const msg = permErr instanceof Error ? permErr.message : String(permErr);
        if (msg.toLowerCase().includes('permission')) {
          // Graceful fallback if older firestore.rules are still live in Firebase Console
          await setDoc(doc(db, 'subAdmins', cleaned), baseData);
          showToast(
            `${payload.active ? 'আনলক' : 'লক'} সেভ হয়েছে! সেকশন-ভিত্তিক অধিকারের জন্য নতুন firestore.rules Publish করুন।`
          );
        } else {
          throw permErr;
        }
      }
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      if (msg.toLowerCase().includes('permission')) {
        showToast('সাব-অ্যাডমিন সেভ করতে নতুন firestore.rules ফায়ারবেজে Publish করুন।');
      } else {
        handleFirestoreError(error, OperationType.WRITE, `subAdmins/${cleaned}`);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAdminDeleteSubAdmin = async (email: string) => {
    if (!isOwnerAdmin) return;
    const cleaned = email.trim().toLowerCase();
    setIsSubmitting(true);
    try {
      // Write active:false instead of deleting the built-in initial email so rules keep it revoked
      if (isInitialSubAdminEmail(cleaned)) {
        await setDoc(doc(db, 'subAdmins', cleaned), {
          id: cleaned,
          email: cleaned,
          displayName: 'Sub-Admin (Removed)',
          active: false,
          role: 'sub_admin',
          addedBy: (firebaseUser?.email || ADMIN_EMAIL).trim().toLowerCase().slice(0, 120),
          updatedAt: serverTimestamp(),
        });
      } else {
        await deleteDoc(doc(db, 'subAdmins', cleaned));
      }
      showToast(`${cleaned} সাব-অ্যাডমিন অ্যাক্সেস বন্ধ করা হয়েছে।`);
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `subAdmins/${cleaned}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAdminClearAuditLogs = async (logIds: string[]) => {
    if (!isOwnerAdmin || logIds.length === 0) return;
    setIsSubmitting(true);
    try {
      const batch = writeBatch(db);
      logIds.slice(0, 400).forEach((id) => batch.delete(doc(db, 'adminLogs', id)));
      await batch.commit();
      showToast(`${logIds.length} টি লগ মুছে ফেলা হয়েছে।`);
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, 'adminLogs');
    } finally {
      setIsSubmitting(false);
    }
  };

  // --- LIVE CUSTOMER <-> ADMIN SUPPORT MESSAGING ---
  const handleSendSupportMessage = useCallback(
    async (rawText: string): Promise<{ ok: boolean; error?: string }> => {
      if (!uid || !profile || !isAuthorizedFirebaseUser(firebaseUser)) {
        return { ok: false, error: 'মেসেজ পাঠাতে আগে লগ ইন করুন।' };
      }
      const cleanText = rawText.trim().slice(0, 1000);
      if (!cleanText) return { ok: false, error: 'মেসেজ খালি রাখা যাবে না।' };

      const preview = cleanText.slice(0, 180);
      const displayName = (
        profile.displayName ||
        firebaseUser.displayName ||
        'BlueTopUp User'
      )
        .trim()
        .slice(0, 80);
      const email = (profile.email || firebaseUser.email || '').trim().slice(0, 120);
      const phone = (profile.phoneNumber || '').trim().slice(0, 20);
      const msgId = `msg_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

      try {
        const batch = writeBatch(db);
        const threadRef = doc(db, 'supportThreads', uid);
        const msgRef = doc(db, 'supportThreads', uid, 'messages', msgId);

        if (mySupportThread) {
          batch.update(threadRef, {
            userName: displayName,
            userEmail: email,
            ...(phone ? { userPhone: phone } : {}),
            lastMessageText: preview,
            lastMessageSender: 'user',
            lastMessageAt: serverTimestamp(),
            unreadByAdmin: increment(1),
            status: 'open',
            updatedAt: serverTimestamp(),
          });
        } else {
          batch.set(threadRef, {
            id: uid,
            userId: uid,
            userName: displayName,
            userEmail: email,
            ...(phone ? { userPhone: phone } : {}),
            lastMessageText: preview,
            lastMessageSender: 'user',
            lastMessageAt: serverTimestamp(),
            unreadByAdmin: 1,
            unreadByUser: 0,
            status: 'open',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }

        batch.set(msgRef, {
          id: msgId,
          threadId: uid,
          senderId: uid,
          senderRole: 'user',
          senderName: displayName,
          text: cleanText,
          createdAt: serverTimestamp(),
        });

        await batch.commit();
        void notifyAdminServerAlert('message', uid);
        return { ok: true };
      } catch (error) {
        const msg = error instanceof Error ? error.message : String(error);
        if (msg.toLowerCase().includes('permission')) {
          return {
            ok: false,
            error:
              'মেসেজ চালু করতে Firebase Console-এ সর্বশেষ firestore.rules পাবলিশ করুন।',
          };
        }
        return { ok: false, error: 'মেসেজ পাঠানো যায়নি। ইন্টারনেট চেক করে আবার চেষ্টা করুন।' };
      }
    },
    [uid, profile, firebaseUser, mySupportThread, notifyAdminServerAlert]
  );

  const handleMarkMySupportRead = useCallback(async () => {
    if (!uid || !mySupportThread || (mySupportThread.unreadByUser || 0) <= 0) return;
    try {
      await updateDoc(doc(db, 'supportThreads', uid), {
        unreadByUser: 0,
        updatedAt: serverTimestamp(),
      });
    } catch {
      // ignore non-fatal unread reset error
    }
  }, [uid, mySupportThread]);

  const handleSendAdminSupportReply = useCallback(
    async (
      threadId: string,
      rawText: string
    ): Promise<{ ok: boolean; error?: string }> => {
      if (!isAdmin || !uid) {
        return { ok: false, error: 'রিপ্লাই দেওয়ার অনুমতি নেই।' };
      }
      const cleanText = rawText.trim().slice(0, 1000);
      if (!cleanText) return { ok: false, error: 'মেসেজ খালি রাখা যাবে না।' };

      const preview = cleanText.slice(0, 180);
      const senderName = (
        firebaseUser?.displayName ||
        (isOwnerAdmin ? 'BlueTopUp অ্যাডমিন' : 'BlueTopUp সাপোর্ট')
      )
        .trim()
        .slice(0, 80);
      const msgId = `msg_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

      try {
        const batch = writeBatch(db);
        const threadRef = doc(db, 'supportThreads', threadId);
        const msgRef = doc(db, 'supportThreads', threadId, 'messages', msgId);

        batch.update(threadRef, {
          lastMessageText: preview,
          lastMessageSender: 'admin',
          lastMessageAt: serverTimestamp(),
          unreadByAdmin: 0,
          unreadByUser: increment(1),
          updatedAt: serverTimestamp(),
        });

        batch.set(msgRef, {
          id: msgId,
          threadId,
          senderId: uid,
          senderRole: 'admin',
          senderName,
          text: cleanText,
          createdAt: serverTimestamp(),
        });

        await batch.commit();
        return { ok: true };
      } catch (error) {
        const msg = error instanceof Error ? error.message : String(error);
        if (msg.toLowerCase().includes('permission')) {
          return {
            ok: false,
            error:
              'সর্বশেষ firestore.rules Firebase Console-এ পাবলিশ করা হলেই রিপ্লাই যাবে।',
          };
        }
        return { ok: false, error: 'রিপ্লাই পাঠানো যায়নি। আবার চেষ্টা করুন।' };
      }
    },
    [isAdmin, isOwnerAdmin, uid, firebaseUser]
  );

  const handleMarkAdminThreadRead = useCallback(
    async (threadId: string) => {
      if (!isAdmin) return;
      try {
        await updateDoc(doc(db, 'supportThreads', threadId), {
          unreadByAdmin: 0,
          updatedAt: serverTimestamp(),
        });
      } catch {
        // ignore non-fatal unread reset error
      }
    },
    [isAdmin]
  );

  const handleUpdateSupportThreadStatus = useCallback(
    async (threadId: string, status: SupportThreadStatus) => {
      if (!isAdmin) return;
      try {
        await updateDoc(doc(db, 'supportThreads', threadId), {
          status,
          updatedAt: serverTimestamp(),
        });
        showToast(
          status === 'resolved'
            ? 'আলোচনাটি সমাধান হিসেবে চিহ্নিত হয়েছে।'
            : 'আলোচনাটি আবার খোলা হয়েছে।'
        );
      } catch {
        showToast('স্ট্যাটাস আপডেট করা যায়নি।');
      }
    },
    [isAdmin, showToast]
  );

  // Safe, customer-only context passed to the BlueTopUp AI Support Assistant
  // Strictly excludes costPrice, profit, admin credentials, or other users' data
  const aiCustomerContext = useMemo<AiCustomerContextPayload>(() => {
    const signedIn = isAuthorizedFirebaseUser(firebaseUser);
    const fmtDate = (val: unknown): string => {
      if (!val) return '';
      let ms = 0;
      if (val instanceof Date) {
        ms = val.getTime();
      } else if (
        typeof val === 'object' &&
        val !== null &&
        'seconds' in val &&
        typeof (val as { seconds?: number }).seconds === 'number'
      ) {
        ms = (val as { seconds: number }).seconds * 1000;
      }
      if (!ms) return '';
      return new Date(ms).toLocaleString('bn-BD', {
        day: 'numeric',
        month: 'short',
        hour: 'numeric',
        minute: '2-digit',
      });
    };

    return {
      isSignedIn: signedIn,
      displayName: signedIn
        ? (profile?.displayName || firebaseUser?.displayName || '').slice(0, 60)
        : '',
      balance: signedIn ? Number(profile?.balance ?? 0) : 0,
      heldBalance: signedIn ? Number(profile?.heldBalance ?? 0) : 0,
      recentOrders: signedIn
        ? orders.slice(0, 8).map((o) => ({
            id: o.id,
            gameName: o.gameName,
            packageName: o.packageName,
            playerUid: o.playerUid,
            playerName: o.verifiedIgn || '',
            price: Number(o.price || 0),
            status: o.status,
            rejectReason: o.rejectReason || '',
            createdAtText: fmtDate(o.createdAt),
          }))
        : [],
      recentDeposits: signedIn
        ? deposits.slice(0, 6).map((d) => ({
            id: d.id,
            method: d.method,
            amount: Number(d.amount || 0),
            trxId: formatDepositRefLabel(d.trxId, Number(d.amount || 0)),
            status: d.status,
            createdAtText: fmtDate(d.createdAt),
          }))
        : [],
      storeInfo: {
        storeOnline: storeActive,
        activeStart: storeSettings.activeStart,
        activeEnd: storeSettings.activeEnd,
        slaMinutes: storeSettings.slaMinutes,
        bkashNumber: storeSettings.bkashNumber,
        nagadNumber: storeSettings.nagadNumber,
        rocketNumber: storeSettings.rocketNumber,
        whatsappNumber: storeSettings.whatsappNumber,
        minWithdrawAmount: storeSettings.minWithdrawAmount,
        withdrawFee: storeSettings.withdrawFee,
        noticeText: storeSettings.noticeText,
      },
    };
  }, [firebaseUser, profile, orders, deposits, storeActive, storeSettings]);

  // DEDICATED SEPARATE ADMIN PORTAL MODE
  // Owner requires AdminAuthGate; verified Sub-Admin enters restricted panel directly with Google Sign-In
  if (activeTab === 'admin') {
    const canEnterSubAdminDirectly = isSubAdminUser && Boolean(firebaseUser?.emailVerified);
    if (!isAdmin || (!canEnterSubAdminDirectly && !adminSessionToken)) {
      return (
        <>
          <Suspense fallback={<TabLoadingFallback />}>
            <AdminAuthGate
              adminSessionToken={adminSessionToken}
              firebaseUser={firebaseUser}
              isSignedIn={isSignedIn}
              isAdmin={isAdmin}
              authLoading={authLoading}
              onAuthenticated={(token) => setAdminSessionToken(token)}
              onClearToken={() => setAdminSessionToken(null)}
              onGoogleSignIn={handleAdminGoogleSignIn}
              onSwitchGoogleAccount={handleAdminGoogleSignIn}
              onBackToStorefront={() => handleNavigate('home')}
            />
          </Suspense>
          {toastMessage && (
            <div
              role="status"
              className="fixed bottom-6 right-6 z-50 bg-[#0B2A4A] text-white px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold shadow-lg flex items-center gap-2 max-w-[90vw]"
            >
              <CheckCircle2 className="w-4 h-4 text-[#4F9DE8] shrink-0" />
              <span>{toastMessage}</span>
            </div>
          )}
        </>
      );
    }

    return (
      <>
        <Suspense fallback={<TabLoadingFallback />}>
          <AdminView
          adminEmail={firebaseUser?.email || ADMIN_EMAIL}
          adminRole={adminRole}
          subAdminPermissions={activeSubAdminPermissions}
          subAdmins={effectiveAdminSubAdmins}
          auditLogs={adminAuditLogs}
          settings={storeSettings}
          packages={dynamicPackages}
          games={dynamicGames}
          effectiveGames={gamesCatalog}
          banners={dynamicBanners}
          paymentAccounts={paymentAccounts}
          orders={adminOrders}
          deposits={adminDeposits}
          smsInbox={adminSmsInbox}
          withdrawals={adminWithdrawals}
          users={adminUsers}
          reviews={adminReviews}
          spinConfigs={spinConfigs}
          spins={adminSpins}
          giveawayVault={giveawayVault}
          tutorialVideos={tutorialVideos}
          adminSessionToken={adminSessionToken}
          isProcessing={isSubmitting}
          onBackToStorefront={() => handleNavigate('home')}
          onLockAdminSession={handleLockAdminSession}
          onSignOut={handleSignOut}
          onSaveSettings={handleAdminSaveSettings}
          onSaveSpinConfig={handleAdminSaveSpinConfig}
          onUpdateGiveawayVault={handleAdminUpdateGiveawayVault}
          onFulfillSpinReward={handleAdminFulfillSpinReward}
          onFulfillAllPendingSpins={handleAdminFulfillAllPendingSpins}
          onConfirmOrder={handleAdminConfirmOrder}
          onCancelOrderRefund={handleAdminRefundOrder}
          onDeleteOrder={handleAdminDeleteOrder}
          onClearOrderHistory={handleAdminClearOrderHistory}
          onProcessDeposit={handleAdminProcessDeposit}
          onDeleteDeposit={handleAdminDeleteDeposit}
          onClearDepositHistory={handleAdminClearDepositHistory}
          onProcessWithdrawal={handleAdminProcessWithdrawal}
          onDeleteWithdrawal={handleAdminDeleteWithdrawal}
          onClearWithdrawalHistory={handleAdminClearWithdrawalHistory}
          onSavePackage={handleAdminSavePackage}
          onDeletePackage={handleAdminDeletePackage}
          onDeleteAllPackages={handleAdminDeleteAllPackages}
          onSeedDefaultPackages={handleAdminSeedDefaultPackages}
          onSaveGame={handleAdminSaveGame}
          onDeleteGame={handleAdminDeleteGame}
          onSeedDefaultGames={handleAdminSeedDefaultGames}
          onSaveBanner={handleAdminSaveBanner}
          onDeleteBanner={handleAdminDeleteBanner}
          onSeedDefaultBanners={handleAdminSeedDefaultBanners}
          onSaveHomepageLayout={handleAdminSaveHomepageLayout}
          onSavePaymentAccount={handleAdminSavePaymentAccount}
          onBatchSavePaymentAccounts={handleAdminBatchSavePaymentAccounts}
          onDeletePaymentAccount={handleAdminDeletePaymentAccount}
          onSeedDefaultPaymentAccounts={handleAdminSeedDefaultPaymentAccounts}
          onAdjustUserBalance={handleAdminAdjustUserBalance}
          onToggleUserBlock={handleAdminToggleUserBlock}
          onUpdateReviewStatus={handleAdminUpdateReviewStatus}
          onDeleteReview={handleDeleteCustomerReview}
          onClearReviews={handleAdminClearReviews}
          onDeleteSpin={handleAdminDeleteSpin}
          onClearSpins={handleAdminClearSpins}
          onDeleteSms={handleAdminDeleteSms}
          onClearSms={handleAdminClearSms}
          onSaveTutorialVideo={handleAdminSaveTutorialVideo}
          onDeleteTutorialVideo={handleAdminDeleteTutorialVideo}
          onSaveSubAdmin={handleAdminSaveSubAdmin}
          onDeleteSubAdmin={handleAdminDeleteSubAdmin}
          onClearAuditLogs={handleAdminClearAuditLogs}
          supportThreads={adminSupportThreads}
          onSendSupportReply={handleSendAdminSupportReply}
          onMarkSupportThreadRead={handleMarkAdminThreadRead}
          onUpdateSupportThreadStatus={handleUpdateSupportThreadStatus}
        />
        </Suspense>

        {toastMessage && (
          <div
            role="status"
            className="fixed bottom-6 right-6 z-50 bg-[#0B2A4A] text-white px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold shadow-lg flex items-center gap-2 max-w-[90vw]"
          >
            <CheckCircle2 className="w-4 h-4 text-[#4F9DE8] shrink-0" />
            <span>{toastMessage}</span>
          </div>
        )}
      </>
    );
  }

  // CUSTOMER STOREFRONT SHELL
  return (
    <div className="min-h-[100dvh] w-full overflow-x-clip bg-[#F2F7FC] text-[#0B2A4A] flex flex-col">
      {/* Top Navigation Bar */}
      <header className="sticky top-0 z-40 bg-white/92 backdrop-blur-md border-b border-[#D9E8F7]">
        <div className="max-w-6xl mx-auto px-3 sm:px-6 h-[54px] md:h-16 flex items-center justify-between gap-2 md:gap-8">
          <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open mobile menu"
              className="md:hidden min-w-[38px] min-h-[38px] rounded-xl bg-[#EEF6FE] border border-[#CFE3F9] text-[#0B2A4A] flex items-center justify-center cursor-pointer active:scale-95 transition-transform shrink-0"
            >
              <Menu className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={() => handleNavigate('home')}
              className="cursor-pointer focus-visible:outline-2 focus-visible:outline-[#1472D6] rounded-lg min-w-0"
            >
              <BrandWordmark compact />
            </button>
          </div>

          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-6 text-sm font-semibold"
          >
            {(
              [
                ['home', 'Home'],
                ['spin', 'Giveaway'],
                ['tutorial', 'Tutorial'],
                ['addmoney', 'Wallet'],
                ['history', 'History'],
                ['account', 'Account'],
              ] as const
            ).map(([tab, label]) => {
              const active =
                activeTab === tab || (tab === 'home' && activeTab === 'topup');
              return (
                <button
                  key={tab}
                  type="button"
                  onClick={() => handleNavigate(tab)}
                  className={`whitespace-nowrap shrink-0 py-1.5 border-b-2 transition-colors cursor-pointer ${
                    active
                      ? 'border-[#1472D6] text-[#1472D6]'
                      : 'border-transparent text-[#526A84] hover:text-[#0B2A4A]'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <div className="hidden sm:block">
              <PWAInstallButton onOpenInstallGuide={() => setInstallModalOpen(true)} />
            </div>
            <button
              type="button"
              onClick={() => handleNavigate('addmoney')}
              className="min-h-[36px] md:min-h-[40px] px-2.5 sm:px-3 py-1.5 rounded-xl bg-[#EEF6FE] border border-[#CFE3F9] text-[#1472D6] font-bold text-xs sm:text-sm inline-flex items-center gap-1 sm:gap-1.5 font-mono-num hover:bg-[#E1EFFD] transition-colors cursor-pointer whitespace-nowrap"
            >
              <Wallet className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
              <span>৳{currentBalance.toLocaleString()}</span>
              {pendingDepositTotal > 0 && (
                <span className="hidden sm:inline text-[10px] font-bold text-[#0F8A4D]">
                  (+৳{pendingDepositTotal})
                </span>
              )}
            </button>

            {isAccountComplete ? (
              <button
                type="button"
                onClick={() => handleNavigate('account')}
                aria-label="Account profile"
                title={`${profile?.displayName || 'Account'} · ${headerTier.titleBn}`}
                className={`w-9 h-9 md:w-10 md:h-10 rounded-full ring-2 ${headerTier.ringClass} bg-gradient-to-br from-[#4F9DE8] to-[#1472D6] text-white flex items-center justify-center shadow-xs hover:opacity-95 transition-opacity cursor-pointer shrink-0 overflow-hidden`}
              >
                {profile?.photoUrl ? (
                  <img
                    src={profile.photoUrl}
                    alt={profile.displayName}
                    className="w-full h-full object-cover"
                  />
                ) : profile?.displayName ? (
                  <span className="text-xs sm:text-sm font-black">
                    {profile.displayName.trim().charAt(0).toUpperCase()}
                  </span>
                ) : (
                  <UserIcon className="w-4 h-4" />
                )}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => openAuthModal('register')}
                className="min-h-[36px] md:min-h-[40px] px-2.5 sm:px-3.5 py-1.5 rounded-xl bg-[#1472D6] hover:bg-[#0E5CB5] text-white font-bold text-xs sm:text-sm transition-colors cursor-pointer whitespace-nowrap shrink-0 inline-flex items-center gap-1 sm:gap-1.5 shadow-xs"
              >
                <UserIcon className="w-3.5 h-3.5 shrink-0" />
                <span>{requiresPhoneVerification ? 'তথ্য বাকি' : 'লগ ইন'}</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Mobile 3-Line Navigation Drawer */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-50 md:hidden flex"
          role="dialog"
          aria-modal="true"
          aria-label="Storefront navigation drawer"
        >
          <div
            className="fixed inset-0 bg-[#0B2A4A]/50 backdrop-blur-xs"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 w-[80vw] max-w-[300px] h-full bg-white border-r border-[#D9E8F7] flex flex-col shadow-2xl">
            <div className="p-4 border-b border-[#EEF6FE] flex items-center justify-between gap-2">
              <BrandWordmark compact />
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close mobile menu"
                className="min-w-[40px] min-h-[40px] rounded-xl bg-[#EEF6FE] text-[#0B2A4A] flex items-center justify-center cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 bg-[#F5FAFF] border-b border-[#D9E8F7] flex items-center justify-between gap-2">
              <div>
                <p className="text-[11px] font-semibold text-[#526A84]">আপনার ওয়ালেট</p>
                <p className="text-lg font-extrabold font-mono-num text-[#1472D6]">
                  ৳{currentBalance.toLocaleString()}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  handleNavigate('addmoney');
                }}
                className="min-h-[38px] px-3 rounded-xl bg-[#1472D6] text-white text-xs font-bold cursor-pointer"
              >
                + Add Money
              </button>
            </div>

            <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
              {(
                [
                  ['home', 'হোম ও সকল প্রোডাক্ট', <Home className="w-4 h-4" key="h" />],
                  ['spin', 'গিভঅ্যাওয়ে ও মিনি-গেমস', <Gift className="w-4 h-4" key="sp" />],
                  ['addmoney', 'ওয়ালেট / Add Money', <Wallet className="w-4 h-4" key="w" />],
                  ['history', 'আমার অর্ডার হিস্ট্রি', <History className="w-4 h-4" key="hi" />],
                  ['tutorial', 'কেনার নিয়ম (Tutorial)', <PlaySquare className="w-4 h-4" key="t" />],
                  ['account', 'আমার অ্যাকাউন্ট', <UserIcon className="w-4 h-4" key="a" />],
                ] as const
              ).map(([tab, label, icon]) => {
                const active =
                  activeTab === tab || (tab === 'home' && activeTab === 'topup');
                return (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      handleNavigate(tab);
                    }}
                    className={`w-full min-h-[46px] px-3.5 rounded-xl text-xs font-bold flex items-center gap-2.5 cursor-pointer transition-colors ${
                      active
                        ? 'bg-[#1472D6] text-white'
                        : 'text-[#0B2A4A] hover:bg-[#EEF6FE]'
                    }`}
                  >
                    {icon}
                    <span>{label}</span>
                  </button>
                );
              })}

              <div className="pt-2 mt-2 border-t border-[#EEF6FE] space-y-1">
                {!isAppInstalled && (
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      void handleAppDownloadAction();
                    }}
                    className="w-full min-h-[46px] px-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-[#0B6F3D] text-xs font-bold flex items-center gap-2.5 cursor-pointer"
                  >
                    <Smartphone className="w-4 h-4" />
                    <span>
                      {isAppInstallable
                        ? 'অ্যাপ ইনস্টল করুন (One-Tap)'
                        : 'Android অ্যাপ ডাউনলোড'}
                    </span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    setSupportModalOpen(true);
                  }}
                  className="w-full min-h-[46px] px-3.5 rounded-xl bg-[#F5FAFF] border border-[#D9E8F7] text-[#1472D6] text-xs font-bold flex items-center gap-2.5 cursor-pointer"
                >
                  <PhoneCall className="w-4 h-4" />
                  <span>হেল্পলাইন ও পেমেন্ট নম্বর</span>
                </button>
              </div>
            </nav>

            <div className="p-3 border-t border-[#EEF6FE]">
              {isAccountComplete ? (
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    void handleSignOut();
                  }}
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-red-50 text-red-700 text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                  লগ আউট করুন
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    openAuthModal('register');
                  }}
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#1472D6] text-white text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
                >
                  {requiresPhoneVerification
                    ? 'রেজিস্ট্রেশন সম্পন্ন করুন'
                    : 'লগ ইন / রেজিস্টার'}
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  handleNavigate('admin');
                }}
                className="w-full min-h-[38px] mt-1.5 px-3 rounded-xl text-[#6C8199] hover:text-[#1472D6] hover:bg-[#F5FAFF] text-[11px] font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Admin Portal</span>
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Slim Animated Live Online Status & Seamless Notice Slider */}
      <div className="max-w-6xl w-full mx-auto px-3 sm:px-6 pt-1.5">
        <motion.div
          initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: -6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
          className="relative h-8 bg-white/95 border border-[#CFE3F9] rounded-lg px-1 flex items-center gap-1.5 overflow-hidden shadow-[0_2px_10px_rgba(20,114,214,0.06)]"
        >
          {/* GPU-composited diagonal shimmer sweep */}
          <span
            aria-hidden="true"
            className="notice-sheen pointer-events-none absolute inset-y-0 left-0 w-20 bg-gradient-to-r from-transparent via-[#8CC0F2]/25 to-transparent"
          />

          <div className="relative z-10 h-6 bg-gradient-to-r from-[#1E88E5] to-[#1472D6] text-white text-[10px] sm:text-[11px] font-bold tracking-wide px-2 rounded-md flex items-center gap-1 shrink-0 shadow-xs">
            <Megaphone className="w-3 h-3 shrink-0 notice-icon-tilt" />
            <span>Notice</span>
          </div>

          <div className="relative z-10 flex-1 min-w-0 h-full overflow-hidden flex items-center [mask-image:linear-gradient(to_right,transparent,black_10px,black_calc(100%-10px),transparent)]">
            <div className="notice-marquee-track text-[11px] sm:text-xs font-semibold text-[#0B2A4A] leading-none">
              <span className="notice-marquee-item pr-10 gap-10">
                <span>{storeSettings.noticeText}</span>
                <span aria-hidden="true" className="text-[#1472D6]">•</span>
                <span>{storeSettings.noticeText}</span>
                <span aria-hidden="true" className="text-[#1472D6]">•</span>
              </span>
              <span aria-hidden="true" className="notice-marquee-item pr-10 gap-10">
                <span>{storeSettings.noticeText}</span>
                <span className="text-[#1472D6]">•</span>
                <span>{storeSettings.noticeText}</span>
                <span className="text-[#1472D6]">•</span>
              </span>
            </div>
          </div>

          <div className="relative z-10 hidden sm:flex items-center gap-1 pr-1.5 text-[10px] font-bold shrink-0 leading-none">
            <span className="relative flex h-2 w-2 items-center justify-center">
              <span
                aria-hidden="true"
                className={`live-dot-ring absolute inline-flex h-full w-full rounded-full ${
                  storeActive ? 'bg-[#0F8A4D]' : 'bg-[#D97706]'
                }`}
              />
              <span
                className={`relative inline-flex h-1.5 w-1.5 rounded-full ${
                  storeActive ? 'bg-[#0F8A4D]' : 'bg-[#D97706]'
                }`}
              />
            </span>
            <span className={storeActive ? 'text-[#0F8A4D]' : 'text-[#B45309]'}>
              {storeActive ? 'Online' : 'Offline'}
            </span>
            <span className="text-[#7E93A9] font-mono-num">
              ({formatTime12h(storeSettings.activeStart)}–
              {formatTime12h(storeSettings.activeEnd)})
            </span>
          </div>
        </motion.div>
      </div>

      {/* Sleek animated scroll progress hairline at the very top */}
      {!prefersReducedMotion && (
        <motion.div
          aria-hidden="true"
          style={{ scaleX: smoothScrollScale }}
          className="fixed top-0 left-0 right-0 h-[2.5px] origin-left z-50 bg-gradient-to-r from-[#0B4A93] via-[#1472D6] to-[#38BDF8] pointer-events-none"
        />
      )}

      {/* Main Content Container */}
      <main className="flex-1 min-w-0 max-w-6xl w-full mx-auto px-3 sm:px-6 pt-2.5 pb-24 md:pb-10">
        <div key={activeTab} className="btu-tab-enter">
        {isSignedIn && profile?.isBlocked && (
          <div className="mb-4 bg-red-50 border border-red-200 rounded-2xl p-4 flex items-start gap-3">
            <Ban className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
            <div className="text-xs sm:text-sm text-red-800">
              <p className="font-bold">আপনার অ্যাকাউন্টটি অ্যাডমিন কর্তৃক ব্লক করা হয়েছে।</p>
              <p className="text-xs mt-0.5">
                {profile.blockReason
                  ? `কারণ: ${profile.blockReason}`
                  : 'বিস্তারিত জানতে সাপোর্টে যোগাযোগ করুন।'}
              </p>
            </div>
          </div>
        )}

        {activeTab === 'home' && (
          <HomeView
            games={gamesCatalog}
            banners={effectiveBanners}
            recentOrders={recentOrders}
            reviews={publicReviews}
            currentUserId={uid}
            isAccountComplete={isAccountComplete}
            isSubmittingReview={isSubmitting}
            storeSettings={storeSettings}
            spinConfigs={spinConfigs}
            onSelectGame={handleSelectGame}
            onOpenSpin={(mode) => {
              if (mode) setSelectedSpinMode(mode);
              handleNavigate('spin');
            }}
            onOpenSupportModal={() => setSupportModalOpen(true)}
            onOpenInstallModal={() => void handleAppDownloadAction()}
            onRequireSignIn={() => openAuthModal('register')}
            onSubmitReview={handleSubmitCustomerReview}
            onDeleteOwnReview={handleDeleteCustomerReview}
            isAppInstallable={isAppInstallable}
            isAppInstalled={isAppInstalled}
          />
        )}

        {activeTab === 'topup' && (
          <Suspense fallback={<TabLoadingFallback />}>
            <TopUpView
            game={selectedGame}
            initialPackageId={selectedPackageId}
            balance={currentBalance}
            storeSettings={storeSettings}
            isSignedIn={isAccountComplete}
            isSubmitting={isSubmitting}
            onBack={() => handleNavigate('home')}
            onGoToAddMoney={() => handleNavigate('addmoney')}
            onOpenAdminChat={() => setSupportChatOpen(true)}
            onRequireSignIn={() => openAuthModal('register')}
            onLookupPlayerUid={async (targetUid: string, region: string): Promise<PlayerLookupResult> => {
              const cleaned = targetUid.trim();
              let apiConfigured = false;
              let liveError: string | undefined;

              try {
                const resp = await fetch(
                  `/api/player-lookup?uid=${encodeURIComponent(cleaned)}&region=${encodeURIComponent(region)}`
                );
                const contentType = resp.headers.get('content-type') || '';
                if (!contentType.includes('application/json')) {
                  throw new Error('non-json-response');
                }
                const data = (await resp.json()) as {
                  ok?: boolean;
                  configured?: boolean;
                  found?: boolean;
                  nickname?: string;
                  level?: number;
                  region?: string;
                  error?: string;
                };
                apiConfigured = Boolean(data.configured);
                if (data.found && data.nickname) {
                  if (uid && emailVerified) {
                    const cacheRef = doc(db, 'playerUids', cleaned);
                    try {
                      await setDoc(cacheRef, {
                        uid: cleaned,
                        nickname: data.nickname.slice(0, 60),
                        gameId: selectedGame.id.slice(0, 64),
                        region: (data.region || region).slice(0, 16),
                        source: 'live-api',
                        updatedBy: uid,
                        updatedAt: serverTimestamp(),
                      });
                    } catch {
                      // non-fatal cache write
                    }
                  }
                  return {
                    found: true,
                    apiConfigured: true,
                    nickname: data.nickname,
                    level: data.level,
                    region: data.region || region.toUpperCase(),
                    source: 'live-api',
                  };
                }
                if (apiConfigured && data.error) {
                  liveError = data.error;
                }
              } catch {
                // fall through to saved UID lookup if server check times out
              }

              const matchedOrder = orders.find(
                (o) =>
                  o.playerUid.trim() === cleaned &&
                  o.verifiedIgn &&
                  o.verifiedIgn.trim() !== cleaned
              );
              if (matchedOrder) {
                return {
                  found: true,
                  apiConfigured,
                  nickname: matchedOrder.verifiedIgn,
                  source: 'order-history',
                };
              }

              if (/^[a-zA-Z0-9_-]{5,20}$/.test(cleaned)) {
                const uidPath = `playerUids/${cleaned}`;
                try {
                  const snap = await getDoc(doc(db, 'playerUids', cleaned));
                  if (snap.exists()) {
                    const rec = snap.data() as PlayerUidRecord;
                    if (rec.nickname && rec.nickname.trim() !== cleaned) {
                      return {
                        found: true,
                        apiConfigured,
                        nickname: rec.nickname,
                        region: rec.region,
                        source: rec.source,
                      };
                    }
                  }
                } catch {
                  // Gracefully fall back if playerUids cache lookup fails for guests
                }
              }

              return {
                found: false,
                apiConfigured,
                error: liveError,
              };
            }}
            onSubmitOrder={handleSubmitOrder}
            />
          </Suspense>
        )}

        {activeTab === 'addmoney' && (
          <Suspense fallback={<TabLoadingFallback />}>
            <AddMoneyView
              isSignedIn={isAccountComplete}
              isBlocked={Boolean(profile?.isBlocked)}
              blockReason={profile?.blockReason}
              balance={currentBalance}
              heldBalance={currentHeld}
              storeSettings={storeSettings}
              paymentAccounts={effectivePaymentAccounts}
              deposits={deposits}
              withdrawals={withdrawals}
              transactions={transactions}
              isSubmitting={isSubmitting}
              onRequireSignIn={(mode) => openAuthModal(mode || 'register')}
              onSubmitDeposit={handleSubmitDeposit}
              onSubmitWithdrawal={handleSubmitWithdrawal}
              onCancelWithdrawal={handleCancelWithdrawal}
              customerName={profile?.displayName || firebaseUser?.displayName || ''}
              onOpenAdminChat={() => setSupportChatOpen(true)}
              onOpenSpin={() => handleNavigate('spin')}
            />
          </Suspense>
        )}

        {activeTab === 'tutorial' && (
          <Suspense fallback={<TabLoadingFallback />}>
            <TutorialView
              videos={tutorialVideos}
              phoneLast3Fee={getEffectivePhoneLast3Fee(storeSettings)}
              onOpenAuth={() => openAuthModal('register')}
              onGoToAddMoney={() => handleNavigate('addmoney')}
              onGoToOrder={() => handleNavigate('home')}
              onGoToSpin={() => handleNavigate('spin')}
              onNavigate={(tab) => handleNavigate(tab)}
              onOpenAiSupport={() => setAiSupportOpen(true)}
            />
          </Suspense>
        )}

        {activeTab === 'spin' && (
          <Suspense fallback={<TabLoadingFallback />}>
            <SpinGiveawayView
              configs={spinConfigs}
              initialMode={selectedSpinMode}
              balance={currentBalance}
              isSignedIn={canPlayGiveaway}
              mySpins={mySpins}
              recentWinners={recentSpinWinners}
              onBack={() => handleNavigate('home')}
              onGoToAddMoney={() => handleNavigate('addmoney')}
              onRequireSignIn={() => openAuthModal('register')}
              onPlaySpin={handlePlaySpin}
            />
          </Suspense>
        )}

        {activeTab === 'history' && (
          <Suspense fallback={<TabLoadingFallback />}>
            <HistoryView
              isSignedIn={isAccountComplete}
              orders={orders}
              transactions={transactions}
              isSubmitting={isSubmitting}
              onRequireSignIn={(mode) => openAuthModal(mode || 'register')}
              onGoHome={() => handleNavigate('home')}
              onGoToWithdraw={() => handleNavigate('addmoney')}
              onCancelOrder={handleCancelOrder}
            />
          </Suspense>
        )}

        {activeTab === 'account' && (
          <Suspense fallback={<TabLoadingFallback />}>
            <AccountView
              profile={profile}
              isSignedIn={isAccountComplete}
              requiresPhoneVerification={requiresPhoneVerification}
              isAdmin={isAdmin}
              onRequireSignIn={(mode) => openAuthModal(mode || 'login')}
              onSignOut={handleSignOut}
              onUpdateDisplayName={handleUpdateDisplayName}
              onUpdateProfilePhoto={handleUpdateProfilePhoto}
              onNavigate={handleNavigate}
            />
          </Suspense>
        )}
        </div>
      </main>

      {/* Mobile Fixed Bottom Navigation Bar */}
      <nav
        aria-label="Mobile bottom navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-[#D9E8F7] pb-safe"
      >
        <div className="grid grid-cols-5 items-center h-14 px-2">
          <button
            type="button"
            onClick={() => handleNavigate('home')}
            className={`flex flex-col items-center justify-center min-h-[44px] cursor-pointer ${
              activeTab === 'home' || activeTab === 'topup'
                ? 'text-[#1472D6]'
                : 'text-[#6C8199]'
            }`}
          >
            <Home className="w-5 h-5" />
            <span className="text-[10px] font-semibold mt-0.5">Home</span>
          </button>

          <button
            type="button"
            onClick={() => handleNavigate('tutorial')}
            className={`flex flex-col items-center justify-center min-h-[44px] cursor-pointer ${
              activeTab === 'tutorial' ? 'text-[#1472D6]' : 'text-[#6C8199]'
            }`}
          >
            <PlaySquare className="w-5 h-5" />
            <span className="text-[10px] font-semibold mt-0.5">Tutorial</span>
          </button>

          <div className="flex justify-center">
            <button
              type="button"
              onClick={() => handleNavigate('addmoney')}
              aria-label="Wallet and Add Money"
              className="w-11 h-11 rounded-2xl bg-[#1472D6] text-white flex items-center justify-center shadow-md active:scale-95 transition-transform cursor-pointer"
            >
              <Plus className="w-5 h-5" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => handleNavigate('history')}
            className={`flex flex-col items-center justify-center min-h-[44px] cursor-pointer ${
              activeTab === 'history' ? 'text-[#1472D6]' : 'text-[#6C8199]'
            }`}
          >
            <History className="w-5 h-5" />
            <span className="text-[10px] font-semibold mt-0.5">History</span>
          </button>

          <button
            type="button"
            onClick={() => handleNavigate('account')}
            className={`flex flex-col items-center justify-center min-h-[44px] cursor-pointer ${
              activeTab === 'account' ? 'text-[#1472D6]' : 'text-[#6C8199]'
            }`}
          >
            <UserIcon className="w-5 h-5" />
            <span className="text-[10px] font-semibold mt-0.5">Account</span>
          </button>
        </div>
      </nav>

      {/* Floating Live Chat & Support Menu */}
      <SupportFab
        hasStickyBar={activeTab === 'topup'}
        whatsappNumber={storeSettings.whatsappNumber}
        telegramLink={storeSettings.telegramLink}
        unreadCount={mySupportThread?.unreadByUser || 0}
        onOpenAiSupport={() => setAiSupportOpen(true)}
        onOpenChat={() => setSupportChatOpen(true)}
        onOpenSupportModal={() => setSupportModalOpen(true)}
      />

      {/* Customer-Only, Account-Aware, Business-Safe AI Support Assistant */}
      <AiSupportModal
        open={aiSupportOpen}
        onClose={() => setAiSupportOpen(false)}
        isLoggedIn={isAuthorizedFirebaseUser(firebaseUser)}
        customerContext={aiCustomerContext}
        onOpenAdminChat={() => setSupportChatOpen(true)}
        onOpenLogin={() => openAuthModal('login')}
      />

      {/* Real-time Customer <-> Admin Live Chat Sheet */}
      <SupportChatModal
        open={supportChatOpen}
        onClose={() => setSupportChatOpen(false)}
        userId={uid || null}
        userName={profile?.displayName || firebaseUser?.displayName || ''}
        isLoggedIn={isAuthorizedFirebaseUser(firebaseUser)}
        thread={mySupportThread}
        onOpenLogin={() => openAuthModal('login')}
        onSendMessage={handleSendSupportMessage}
        onMarkRead={handleMarkMySupportRead}
      />

      {/* Toast Notification */}
      {toastMessage && (
        <div
          role="status"
          className="fixed top-16 left-1/2 -translate-x-1/2 z-50 bg-[#0B2A4A] text-white px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold shadow-lg flex items-center gap-2 max-w-[90vw]"
        >
          <CheckCircle2 className="w-4 h-4 text-[#4F9DE8] shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Periodic Registration Prompt Signal for Unregistered Visitors */}
      {registrationSignalOpen && !isAccountComplete && !authSheetOpen && (
        <motion.div
          initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: 20, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
          role="region"
          aria-label="Account registration reminder"
          className={`fixed right-3.5 left-3.5 sm:left-auto sm:w-[376px] z-40 bg-white border border-[#1472D6] rounded-2xl p-3.5 shadow-[0_16px_36px_rgba(11,42,74,0.22)] ${
            activeTab === 'topup' ? 'bottom-[118px] md:bottom-5' : 'bottom-16 md:bottom-5'
          }`}
        >
          <div className="flex items-start gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-[#EEF6FE] text-[#1472D6] flex items-center justify-center shrink-0 mt-0.5">
              <BellRing className="w-5 h-5" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs sm:text-sm font-extrabold text-[#0B2A4A]">
                {requiresPhoneVerification
                  ? 'রেজিস্ট্রেশন সম্পন্ন করুন!'
                  : 'ফ্রি অ্যাকাউন্ট খুলুন — সব সুবিধা আনলক করুন!'}
              </p>
              <p className="text-[11px] text-[#526A84] mt-0.5 leading-relaxed">
                {requiresPhoneVerification
                  ? 'নাম, মোবাইল নাম্বার ও পাসওয়ার্ড ছাড়া অর্ডার বা ওয়ালেট চালু হবে না।'
                  : 'একাউন্ট ছাড়া শুধু প্রোডাক্ট দেখা যাবে। নাম, নাম্বার, পাসওয়ার্ড ও Google দিয়ে রেজিস্টার করুন।'}
              </p>
              <div className="mt-2.5 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => openAuthModal('register')}
                  className="min-h-[36px] px-3.5 py-1.5 rounded-xl bg-[#1472D6] hover:bg-[#0E5CB5] text-white text-xs font-bold cursor-pointer transition-colors"
                >
                  {requiresPhoneVerification ? 'রেজিস্টার সম্পন্ন করুন' : 'অ্যাকাউন্ট খুলুন'}
                </button>
                {!requiresPhoneVerification && (
                  <button
                    type="button"
                    onClick={() => openAuthModal('login')}
                    className="min-h-[36px] px-3 py-1.5 rounded-xl border border-[#CFE3F9] bg-[#F5FAFF] text-[11px] font-bold text-[#0B2A4A] hover:bg-[#EEF6FE] cursor-pointer"
                  >
                    লগ ইন
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setRegistrationSignalOpen(false)}
                  className="min-h-[36px] px-2 py-1.5 rounded-xl text-[11px] font-bold text-[#526A84] hover:bg-[#F5FAFF] cursor-pointer"
                >
                  পরে
                </button>
              </div>
            </div>
            <button
              type="button"
              aria-label="Dismiss registration reminder"
              onClick={() => setRegistrationSignalOpen(false)}
              className="p-1 rounded-lg text-[#7E93A9] hover:text-[#0B2A4A] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </motion.div>
      )}

      {/* Account Registration & Login Auth Sheet */}
      {authSheetOpen && (
        <Suspense fallback={null}>
          <AuthSheet
            open={authSheetOpen}
            initialMode={authModalMode}
            loading={authLoading}
            error={authError}
            firebaseUser={firebaseUser}
            initialDisplayName={profile?.displayName}
            requiresRegistrationCompletion={!isPhoneVerified}
            onClose={() => setAuthSheetOpen(false)}
            onGoogleSignIn={handleGoogleSignIn}
            onPhoneSignIn={handlePhonePasswordSignIn}
            onPhoneRegister={handlePhonePasswordRegister}
            onEmailPasswordSignIn={handleEmailPasswordSignIn}
            onSignOut={handleSignOut}
            onCompleteRegistration={handleCompletePhoneRegistration}
          />
        </Suspense>
      )}

      {/* Order Placed (Pending Escrow Hold) Receipt Modal */}
      {receiptOrder && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#0B2A4A]/45 backdrop-blur-xs p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full sm:max-w-md bg-white border border-[#D9E8F7] rounded-t-3xl sm:rounded-2xl p-6 shadow-xl max-h-[88dvh] overflow-y-auto">
            <div className="w-10 h-1.5 bg-[#D9E8F7] rounded-full mx-auto mb-4 sm:hidden" />
            <div className="w-12 h-12 rounded-2xl bg-[#EEF6FE] text-[#1472D6] flex items-center justify-center mx-auto mb-3">
              <CheckCircle2 className="w-7 h-7" />
            </div>
            <h2 className="text-lg font-bold text-center text-[#0B2A4A]">
              Order Queued (Escrow Hold)
            </h2>
            <p className="text-xs text-center text-[#526A84] mt-1 mb-4 leading-relaxed">
              টাকা নিরাপদে হোল্ড হয়েছে। অ্যাডমিন কনফার্ম করলে চূড়ান্ত চার্জ হবে—তার আগে বা{' '}
              {receiptOrder.slaMinutes} মিনিট পেরিয়ে গেলে অটোমেটিক টাকা ওয়ালেটে ফেরত আসবে।
            </p>

            <div className="bg-[#F5FAFF] border border-[#D9E8F7] rounded-xl p-4 space-y-2 text-xs mb-5">
              <div className="flex justify-between">
                <span className="text-[#526A84]">Game</span>
                <span className="font-bold text-[#0B2A4A]">{receiptOrder.gameName}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#526A84]">Package</span>
                <span className="font-bold text-[#0B2A4A]">{receiptOrder.packageName}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#526A84]">Player UID</span>
                <span className="font-mono-num font-bold text-[#0B2A4A]">
                  {receiptOrder.playerUid} ({receiptOrder.verifiedIgn})
                </span>
              </div>
              <div className="flex justify-between pt-2 border-t border-[#D9E8F7]">
                <span className="font-semibold text-[#0B2A4A]">Held Amount</span>
                <span className="font-mono-num font-extrabold text-[#1472D6]">
                  ৳{receiptOrder.price}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => handleCancelOrder(receiptOrder)}
                className="min-h-[44px] rounded-xl border border-red-200 bg-red-50 text-red-700 font-bold text-xs hover:bg-red-100 cursor-pointer"
              >
                Cancel &amp; Refund
              </button>
              <button
                type="button"
                onClick={() => {
                  setReceiptOrder(null);
                  handleNavigate('history');
                }}
                className="min-h-[44px] rounded-xl bg-[#1472D6] text-white font-bold text-xs hover:bg-[#0E5CB5] cursor-pointer"
              >
                Track Timer
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Support HelpLine Modal */}
      {supportModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#0B2A4A]/45 backdrop-blur-xs p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full sm:max-w-md bg-white border border-[#D9E8F7] rounded-t-3xl sm:rounded-2xl p-6 shadow-xl max-h-[88dvh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold text-[#0B2A4A]">Support &amp; Payment Numbers</h2>
              <button
                type="button"
                aria-label="Close support modal"
                onClick={() => setSupportModalOpen(false)}
                className="min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center text-[#526A84] hover:bg-[#EEF6FE] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-xs text-[#526A84] mb-4 leading-relaxed">
              সার্ভিস সময় ({formatTime12h(storeSettings.activeStart)} –{' '}
              {formatTime12h(storeSettings.activeEnd)}) এর মধ্যে যেকোনো অর্ডার বা পেমেন্ট সহায়তার জন্য যোগাযোগ করুন।
            </p>

            <button
              type="button"
              onClick={() => {
                setSupportModalOpen(false);
                setSupportChatOpen(true);
              }}
              className="w-full min-h-[44px] mb-3 rounded-xl bg-[#1472D6] hover:bg-[#0F5FB5] text-white text-xs sm:text-sm font-bold flex items-center justify-center gap-2 shadow-xs cursor-pointer transition-colors"
            >
              <span>সরাসরি অ্যাডমিনকে মেসেজ দিন (লাইভ চ্যাট)</span>
            </button>

            <div className="space-y-2.5 mb-5">
              <div className="p-3.5 rounded-xl bg-[#F5FAFF] border border-[#D9E8F7] flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <WhatsAppIcon className="w-6 h-6 shrink-0" />
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-[#0B2A4A]">WhatsApp Support</p>
                    <p className="text-xs text-[#526A84] font-mono-num truncate">
                      {storeSettings.whatsappNumber}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <a
                    href={waUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-[36px] px-3 rounded-lg bg-[#0F8A4D] text-white text-xs font-bold inline-flex items-center"
                  >
                    Chat
                  </a>
                  <button
                    type="button"
                    onClick={() => copyText('wa', storeSettings.whatsappNumber)}
                    className="min-h-[36px] px-2.5 rounded-lg bg-white border border-[#D9E8F7] text-xs font-bold text-[#1472D6] inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    {copiedSupport === 'wa' ? 'Copied' : 'Copy'}
                  </button>
                </div>
              </div>

              {storeSettings.telegramLink && /^https?:\/\//i.test(storeSettings.telegramLink.trim()) && (
                <div className="p-3.5 rounded-xl bg-[#F5FAFF] border border-[#D9E8F7] flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <TelegramIcon className="w-6 h-6 shrink-0" />
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-[#0B2A4A]">Telegram Channel / Support</p>
                      <p className="text-xs text-[#526A84] truncate">
                        {storeSettings.telegramLink}
                      </p>
                    </div>
                  </div>
                  <a
                    href={storeSettings.telegramLink.trim()}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-[36px] px-3 rounded-lg bg-[#1472D6] text-white text-xs font-bold inline-flex items-center shrink-0"
                  >
                    Open
                  </a>
                </div>
              )}

              {storeSettings.helplineNumber?.trim() && (
                <div className="p-3.5 rounded-xl bg-[#F5FAFF] border border-[#D9E8F7] flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-6 h-6 rounded-full bg-[#EEF6FE] text-[#1472D6] flex items-center justify-center shrink-0">
                      <PhoneCall className="w-3.5 h-3.5" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-[#0B2A4A]">Helpline Phone</p>
                      <p className="text-xs text-[#526A84] font-mono-num truncate">
                        {storeSettings.helplineNumber}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => copyText('helpline', storeSettings.helplineNumber || '')}
                    className="min-h-[36px] px-3 rounded-lg bg-white border border-[#D9E8F7] text-xs font-bold text-[#1472D6] inline-flex items-center gap-1 cursor-pointer shrink-0"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    {copiedSupport === 'helpline' ? 'Copied' : 'Copy'}
                  </button>
                </div>
              )}

              <div className="pt-2 border-t border-[#EEF6FE] space-y-2">
                <p className="text-xs font-bold text-[#0B2A4A]">
                  সক্রিয় পেমেন্ট নম্বরসমূহ ({effectivePaymentAccounts.filter((a) => a.enabled).length})
                </p>
                {effectivePaymentAccounts.filter((acc) => acc.enabled).length === 0 ? (
                  <div className="p-3 rounded-xl bg-[#F5FAFF] border border-[#D9E8F7] text-xs text-[#526A84]">
                    বর্তমানে সব পেমেন্ট নম্বর সাময়িকভাবে বন্ধ রয়েছে।
                  </div>
                ) : (
                  effectivePaymentAccounts
                    .filter((acc) => acc.enabled)
                    .map((acc) => (
                      <div
                        key={acc.id}
                        className="p-3 rounded-xl bg-[#F5FAFF] border border-[#D9E8F7] flex items-center justify-between gap-2"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <PaymentMethodMark
                            method={acc.method}
                            accentColor={acc.accentColor}
                            logoUrl={acc.logoUrl}
                            size="sm"
                          />
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-[#0B2A4A] truncate">
                              {acc.label} ({acc.accountType})
                            </p>
                            <p className="text-xs text-[#1472D6] font-mono-num font-bold">
                              {acc.number}
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => copyText(acc.id, acc.number)}
                          className="min-h-[34px] px-2.5 rounded-lg bg-white border border-[#D9E8F7] text-xs font-bold text-[#1472D6] inline-flex items-center gap-1 cursor-pointer shrink-0"
                        >
                          <Copy className="w-3.5 h-3.5" />
                          {copiedSupport === acc.id ? 'Copied' : 'Copy'}
                        </button>
                      </div>
                    ))
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={() => setSupportModalOpen(false)}
              className="w-full min-h-[44px] rounded-xl bg-[#1472D6] text-white font-bold text-sm cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>
      )}

      {/* Mobile & Android App Install Modal */}
      {installModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#0B2A4A]/45 backdrop-blur-xs p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full sm:max-w-md bg-white border border-[#D9E8F7] rounded-t-3xl sm:rounded-2xl p-5 sm:p-6 shadow-xl max-h-[88dvh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2.5">
                <span className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center">
                  <AndroidAppIcon className="w-6 h-6" />
                </span>
                <div>
                  <h2 className="text-lg font-bold text-[#0B2A4A]">
                    {storeSettings.androidAppTitle || 'BlueTopUp Android App'}
                  </h2>
                </div>
              </div>
              <button
                type="button"
                aria-label="Close install guide"
                onClick={() => setInstallModalOpen(false)}
                className="min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center text-[#526A84] hover:bg-[#EEF6FE] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {storeSettings.androidAppNote && (
              <p className="text-xs text-[#526A84] mb-4 leading-relaxed">
                {storeSettings.androidAppNote}
              </p>
            )}

            <div className="space-y-3 text-xs sm:text-sm text-[#0B2A4A] mb-5">
              {isAppInstalled && (
                <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-[#0F8A4D] font-bold flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>BlueTopUp অ্যাপটি ইতিমধ্যেই আপনার ডিভাইসে ইনস্টল করা আছে।</span>
                </div>
              )}

              {storeSettings.androidAppUrl &&
                /^https?:\/\//i.test(storeSettings.androidAppUrl.trim()) && (
                  <a
                    href={storeSettings.androidAppUrl.trim()}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full min-h-[48px] px-4 rounded-xl bg-[#0F8A4D] hover:bg-[#0B6F3D] text-white font-bold text-sm flex items-center justify-center gap-2 shadow-sm transition-colors"
                  >
                    <Download className="w-4 h-4" />
                    Download Android APK / App
                  </a>
                )}

              {isAppInstallable && !isAppInstalled && (
                <button
                  type="button"
                  onClick={async () => {
                    const accepted = await triggerPwaInstall();
                    if (accepted) {
                      setInstallModalOpen(false);
                      showToast('BlueTopUp অ্যাপ ইনস্টল শুরু হয়েছে!');
                    }
                  }}
                  className="w-full min-h-[48px] px-4 rounded-xl bg-[#1472D6] hover:bg-[#0E5CB5] text-white font-bold text-sm flex items-center justify-center gap-2 shadow-sm cursor-pointer"
                >
                  <Smartphone className="w-4 h-4" />
                  Install BlueTopUp App (One-Tap)
                </button>
              )}

              {isInIframe && !isAppInstalled && typeof window !== 'undefined' && (
                <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 space-y-2.5">
                  <p className="text-xs font-bold text-amber-900">
                    প্রিভিউ ফ্রেমের ভেতর থেকে ব্রাউজার অ্যাপ ইনস্টল করতে দেয় না। নিচের বাটনে ট্যাপ করে মূল ব্রাউজার ট্যাবে খুলুন:
                  </p>
                  <a
                    href={window.location.origin}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full min-h-[44px] px-4 rounded-xl bg-[#1472D6] hover:bg-[#0E5CB5] text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-2 shadow-xs transition-colors"
                  >
                    <ExternalLink className="w-4 h-4" />
                    নতুন ট্যাবে খুলে অ্যাপ ইনস্টল করুন
                  </a>
                </div>
              )}

              {!isInIframe && !isAppInstallable && !isAppInstalled && (
                <div className="p-3 rounded-xl bg-[#EEF6FE] border border-[#CFE3F9] space-y-2">
                  <p className="text-xs font-semibold text-[#0B2A4A]">
                    {isInAppBrowser
                      ? 'আপনি Facebook/Messenger/Telegram ইন-অ্যাপ ব্রাউজারে আছেন। লিংক কপি করে সরাসরি Google Chrome-এ খুললে ইনস্টল বাটন কাজ করবে।'
                      : 'আপনার ব্রাউজারে অটো-পপআপ না এলে উপরের ⋮ মেনু থেকে "Install app" / "Add to Home screen" চাপুন অথবা Chrome দিয়ে খুলুন।'}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      if (typeof window !== 'undefined') {
                        copyText('pwa-link', window.location.origin);
                        showToast('অ্যাপের লিংক কপি হয়েছে — Chrome-এ পেস্ট করে খুলুন!');
                      }
                    }}
                    className="w-full min-h-[40px] px-3 rounded-xl bg-white border border-[#8CC0F2] text-[#1472D6] font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    {copiedSupport === 'pwa-link'
                      ? 'লিংক কপি হয়েছে!'
                      : 'অ্যাপ লিংক কপি করুন (Chrome-এর জন্য)'}
                  </button>
                </div>
              )}

              <div
                className={`p-3 rounded-xl border ${
                  !isIOS
                    ? 'bg-[#EEF6FE] border-[#8CC0F2]'
                    : 'bg-[#F5FAFF] border-[#D9E8F7]'
                }`}
              >
                <p className="font-bold mb-1">Android (Chrome / Edge)</p>
                <p className="text-[#526A84]">
                  ব্রাউজারের উপরের ডানদিকে থ্রি-ডট (⋮) মেনুতে ট্যাপ করে{' '}
                  <strong>&ldquo;Install app&rdquo;</strong> বা{' '}
                  <strong>&ldquo;Add to Home screen&rdquo;</strong> সিলেক্ট করুন।
                </p>
              </div>
              <div
                className={`p-3 rounded-xl border ${
                  isIOS
                    ? 'bg-[#EEF6FE] border-[#8CC0F2]'
                    : 'bg-[#F5FAFF] border-[#D9E8F7]'
                }`}
              >
                <p className="font-bold mb-1">iPhone / iPad (Safari)</p>
                <p className="text-[#526A84]">
                  নিচের Share আইকনে ট্যাপ করে{' '}
                  <strong>&ldquo;Add to Home Screen&rdquo;</strong> সিলেক্ট করুন।
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setInstallModalOpen(false)}
              className="w-full min-h-[44px] rounded-xl bg-[#EEF6FE] text-[#1472D6] font-bold text-sm hover:bg-[#E1EFFD] cursor-pointer"
            >
              Done
            </button>
          </div>
        </div>
      )}

      <OfflineIndicator />
      <BrandEntrySplash
        show={showEntrySplash}
        onFinish={() => setShowEntrySplash(false)}
      />
    </div>
  );
}
