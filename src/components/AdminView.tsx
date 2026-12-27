import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDownToLine,
  ArrowLeft,
  ArrowUpFromLine,
  Ban,
  BarChart3,
  Bell,
  BellRing,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Eye,
  Gift,
  LayoutDashboard,
  LayoutGrid,
  Loader2,
  Lock,
  LogOut,
  Megaphone,
  Menu,
  MessageSquareText,
  Package,
  Power,
  Save,
  Search,
  Settings,
  ShieldCheck,
  ShoppingBag,
  Star,
  Trash2,
  TrendingUp,
  UserCheck,
  Users,
  Video,
  Volume2,
  VolumeX,
  Wallet,
  X,
  XCircle,
} from 'lucide-react';
import {
  formatTime12h,
  isStoreCurrentlyActive,
} from '../data/catalog';
import {
  formatBdPhoneLocal,
  getCustomerTierStatus,
  isPhoneAuthEmail,
} from '../utils/customerTier';
import {
  formatDepositRefLabel,
  getEffectivePhoneLast3Fee,
  parsePhoneLast3Code,
} from '../utils/depositVerification';
import type {
  AdminAuditLog,
  AdminRole,
  CatalogGame,
  CatalogPackage,
  CustomerReview,
  DepositStatus,
  GameItem,
  GiveawayVault,
  HomeBanner,
  OrderStatus,
  PaymentAccount,
  ReviewStatus,
  SmsInboxRecord,
  SpinConfig,
  SpinConfigId,
  SpinRecord,
  StoreSettings,
  SubAdminPermissionKey,
  SubAdminRecord,
  SupportThread,
  SupportThreadStatus,
  TopUpOrder,
  TutorialVideo,
  UserProfile,
  WalletDeposit,
  WalletWithdrawal,
} from '../types';
import { AdminAdsPanel } from './AdminAdsPanel';
import { AdminAutoDepositSettingsCard } from './AdminAutoDepositSettingsCard';
import { AdminCatalogManager } from './AdminCatalogManager';
import {
  AdminHomepageLayoutPanel,
  type HomepageLayoutSavePayload,
} from './AdminHomepageLayoutPanel';
import { AdminMessagesPanel } from './AdminMessagesPanel';
import { AdminPaymentAccountsPanel } from './AdminPaymentAccountsPanel';
import { AdminProductsPanel } from './AdminProductsPanel';
import { useBackHandler } from '../utils/mobileBackHandler';
import { AdminReportsPanel } from './AdminReportsPanel';
import { QuickSmsAutoMatchCard } from './QuickSmsAutoMatchCard';
import { AdminReviewsPanel } from './AdminReviewsPanel';
import { AdminSmsInboxPanel } from './AdminSmsInboxPanel';
import {
  AdminSmsAutoMatchPanel,
  type SmsPaymentRecord,
} from './AdminSmsAutoMatchPanel';
import { AdminSpinPanel } from './AdminSpinPanel';
import { AdminSubAdminsPanel } from './AdminSubAdminsPanel';
import { AdminTutorialsPanel } from './AdminTutorialsPanel';
import { BalanceAdjustModal, BlockUserModal } from './AdminUserModals';
import { PaymentMethodMark } from './GameArtwork';
import {
  ADMIN_SOUND_INTERVAL_OPTIONS,
  ADMIN_SOUND_STYLE_OPTIONS,
  ADMIN_SOUND_VOLUME_OPTIONS,
  canShowBrowserNotifications,
  isAdminAudioUnlocked,
  loadAdminSoundPrefs,
  playAdminAlertSound,
  saveAdminSoundPrefs,
  sendAdminBrowserNotification,
  unlockAdminAudio,
  type AdminAlertKind,
  type AdminSoundPrefs,
} from '../utils/adminAlertAudio';

export type AdminSection =
  | 'overview'
  | 'reports'
  | 'orders'
  | 'deposits'
  | 'smsInbox'
  | 'withdrawals'
  | 'users'
  | 'products'
  | 'layout'
  | 'spin'
  | 'tutorials'
  | 'messages'
  | 'reviews'
  | 'ads'
  | 'subAdmins'
  | 'settings';

interface AdminNotification {
  id: string;
  title: string;
  subtitle: string;
  section: AdminSection;
  orderId?: string;
  timeMs: number;
  read: boolean;
}

interface AdminViewProps {
  adminEmail: string;
  adminRole?: AdminRole;
  subAdminPermissions?: SubAdminPermissionKey[];
  subAdmins?: SubAdminRecord[];
  auditLogs?: AdminAuditLog[];
  settings: StoreSettings;
  packages: CatalogPackage[];
  games: CatalogGame[];
  effectiveGames: GameItem[];
  banners: HomeBanner[];
  paymentAccounts: PaymentAccount[];
  orders: TopUpOrder[];
  deposits: WalletDeposit[];
  smsInbox: SmsInboxRecord[];
  withdrawals: WalletWithdrawal[];
  users: UserProfile[];
  reviews: CustomerReview[];
  spinConfigs: Record<SpinConfigId, SpinConfig>;
  spins: SpinRecord[];
  giveawayVault?: GiveawayVault | null;
  supportThreads?: SupportThread[];
  tutorialVideos?: TutorialVideo[];
  adminSessionToken: string | null;
  isProcessing: boolean;
  onBackToStorefront: () => void;
  onLockAdminSession?: () => void;
  onSignOut: () => void;
  onSaveSettings: (next: Omit<StoreSettings, 'id' | 'updatedAt'>) => Promise<void>;
  onSaveSpinConfig: (
    configId: SpinConfigId,
    next: Omit<SpinConfig, 'id' | 'updatedAt'>
  ) => Promise<void>;
  onUpdateGiveawayVault?: (payload: {
    action: 'add' | 'withdraw' | 'settings';
    amount?: number;
    enabled?: boolean;
    maxSinglePrize?: number;
  }) => Promise<void>;
  onFulfillSpinReward: (spin: SpinRecord, action: 'credit' | 'deliver') => Promise<void>;
  onFulfillAllPendingSpins?: (pendingSpins: SpinRecord[]) => Promise<void>;
  onConfirmOrder: (order: TopUpOrder) => Promise<void>;
  onCancelOrderRefund: (order: TopUpOrder, reason: string) => Promise<void>;
  onDeleteOrder?: (order: TopUpOrder) => Promise<void>;
  onClearOrderHistory?: (orderIds: string[]) => Promise<void>;
  onProcessDeposit: (
    deposit: WalletDeposit,
    approve: boolean,
    options?: { viaSmsAuto?: boolean }
  ) => Promise<boolean | void>;
  onDeleteDeposit?: (deposit: WalletDeposit) => Promise<void>;
  onClearDepositHistory?: (depositIds: string[]) => Promise<void>;
  onProcessWithdrawal: (withdrawal: WalletWithdrawal, approve: boolean) => Promise<void>;
  onDeleteWithdrawal?: (withdrawal: WalletWithdrawal) => Promise<void>;
  onClearWithdrawalHistory?: (withdrawalIds: string[]) => Promise<void>;
  onSavePackage: (pkg: Omit<CatalogPackage, 'updatedAt'>) => Promise<void>;
  onDeletePackage: (packageId: string) => Promise<void>;
  onDeleteAllPackages?: () => Promise<void>;
  onSeedDefaultPackages: () => Promise<void>;
  onSaveGame: (game: Omit<CatalogGame, 'updatedAt'>) => Promise<void>;
  onDeleteGame: (gameId: string) => Promise<void>;
  onSeedDefaultGames: () => Promise<void>;
  onSaveBanner: (banner: Omit<HomeBanner, 'updatedAt'>) => Promise<void>;
  onDeleteBanner: (bannerId: string) => Promise<void>;
  onSeedDefaultBanners: () => Promise<void>;
  onSaveHomepageLayout?: (payload: HomepageLayoutSavePayload) => Promise<void>;
  onSavePaymentAccount: (account: Omit<PaymentAccount, 'updatedAt'>) => Promise<void>;
  onBatchSavePaymentAccounts: (
    accounts: Array<Omit<PaymentAccount, 'updatedAt'>>
  ) => Promise<void>;
  onDeletePaymentAccount: (accountId: string) => Promise<void>;
  onSeedDefaultPaymentAccounts: () => Promise<void>;
  onAdjustUserBalance: (
    user: UserProfile,
    direction: 'credit' | 'debit',
    amount: number,
    reason: string
  ) => Promise<void>;
  onToggleUserBlock: (
    user: UserProfile,
    block: boolean,
    reason: string
  ) => Promise<void>;
  onUpdateReviewStatus: (review: CustomerReview, status: ReviewStatus) => Promise<void>;
  onDeleteReview: (reviewId: string) => Promise<void>;
  onClearReviews?: (reviewIds: string[]) => Promise<void>;
  onDeleteSpin?: (spinId: string) => Promise<void>;
  onClearSpins?: (spinIds: string[]) => Promise<void>;
  onDeleteSms?: (smsId: string) => Promise<void>;
  onClearSms?: (smsIds: string[]) => Promise<void>;
  onSaveTutorialVideo?: (video: Omit<TutorialVideo, 'updatedAt'>) => Promise<void>;
  onDeleteTutorialVideo?: (videoId: string) => Promise<void>;
  onSaveSubAdmin?: (payload: {
    email: string;
    displayName: string;
    active: boolean;
    permissions?: SubAdminPermissionKey[];
  }) => Promise<void>;
  onDeleteSubAdmin?: (email: string) => Promise<void>;
  onClearAuditLogs?: (logIds: string[]) => Promise<void>;
  onSendSupportReply?: (
    threadId: string,
    text: string
  ) => Promise<{ ok: boolean; error?: string }>;
  onMarkSupportThreadRead?: (threadId: string) => Promise<void>;
  onUpdateSupportThreadStatus?: (
    threadId: string,
    status: SupportThreadStatus
  ) => Promise<void>;
}

const PRESET_REJECT_REASONS = [
  'ভুল Player ID (UID) দিয়েছেন',
  'গেম সার্ভার ডাউন / প্যাকেজ এখন পাওয়া যাচ্ছে না',
  'আইডিতে লিমিট বা সাবস্ক্রিপশন সমস্যা রয়েছে',
];

function toMillis(ts: unknown): number {
  if (!ts) return 0;
  if (ts instanceof Date) return ts.getTime();
  if (typeof ts === 'object' && ts !== null && 'seconds' in ts) {
    return (ts as { seconds: number }).seconds * 1000;
  }
  return 0;
}

function formatDateTime(ts: unknown): string {
  const ms = toMillis(ts);
  if (!ms) return 'Just now';
  return new Date(ms).toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

function playNotificationChime() {
  playAdminAlertSound('order');
}

export const AdminView: React.FC<AdminViewProps> = ({
  adminEmail,
  adminRole = 'owner',
  subAdminPermissions,
  subAdmins = [],
  auditLogs = [],
  settings,
  packages,
  games,
  effectiveGames,
  banners,
  paymentAccounts,
  orders,
  deposits,
  smsInbox,
  withdrawals,
  users,
  reviews,
  spinConfigs,
  spins,
  giveawayVault,
  tutorialVideos = [],
  adminSessionToken,
  isProcessing,
  onBackToStorefront,
  onLockAdminSession,
  onSignOut,
  onSaveSettings,
  onSaveSpinConfig,
  onUpdateGiveawayVault,
  onFulfillSpinReward,
  onFulfillAllPendingSpins,
  onConfirmOrder,
  onCancelOrderRefund,
  onDeleteOrder,
  onClearOrderHistory,
  onProcessDeposit,
  onDeleteDeposit,
  onClearDepositHistory,
  onProcessWithdrawal,
  onDeleteWithdrawal,
  onClearWithdrawalHistory,
  onSavePackage,
  onDeletePackage,
  onDeleteAllPackages,
  onSeedDefaultPackages,
  onSaveGame,
  onDeleteGame,
  onSeedDefaultGames,
  onSaveBanner,
  onDeleteBanner,
  onSeedDefaultBanners,
  onSaveHomepageLayout,
  onSavePaymentAccount,
  onBatchSavePaymentAccounts,
  onDeletePaymentAccount,
  onSeedDefaultPaymentAccounts,
  onAdjustUserBalance,
  onToggleUserBlock,
  onUpdateReviewStatus,
  onDeleteReview,
  onClearReviews,
  onDeleteSpin,
  onClearSpins,
  onDeleteSms,
  onClearSms,
  onSaveTutorialVideo,
  onDeleteTutorialVideo,
  onSaveSubAdmin,
  onDeleteSubAdmin,
  onClearAuditLogs,
  supportThreads = [],
  onSendSupportReply,
  onMarkSupportThreadRead,
  onUpdateSupportThreadStatus,
}) => {
  const isSubAdmin = adminRole === 'sub_admin';
  const [section, setSection] = useState<AdminSection>(isSubAdmin ? 'orders' : 'overview');
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [productSubTab, setProductSubTab] = useState<'packages' | 'catalog' | 'layout'>('packages');
  const [adsSubTab, setAdsSubTab] = useState<'ads' | 'banners'>('ads');
  const [settingsSubTab, setSettingsSubTab] = useState<'numbers' | 'store'>('numbers');
  const [soundPrefs, setSoundPrefs] = useState<AdminSoundPrefs>(() =>
    loadAdminSoundPrefs()
  );
  const soundEnabled = soundPrefs.enabled;
  const setSoundEnabled = (val: boolean | ((prev: boolean) => boolean)) => {
    setSoundPrefs((prev) => ({
      ...prev,
      enabled: typeof val === 'function' ? val(prev.enabled) : val,
    }));
  };
  const [soundMenuOpen, setSoundMenuOpen] = useState(false);
  const [audioUnlocked, setAudioUnlocked] = useState<boolean>(() => isAdminAudioUnlocked());
  const [snoozedUntilMs, setSnoozedUntilMs] = useState<number>(0);
  const [notifPermission, setNotifPermission] = useState<NotificationPermission | 'unsupported'>(
    () => (canShowBrowserNotifications() ? Notification.permission : 'unsupported')
  );
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Inline delete confirmation modal state (no window.confirm)
  const [deleteConfirm, setDeleteConfirm] = useState<
    | {
        title: string;
        description: string;
        warning?: string;
        confirmLabel: string;
        onConfirm: () => Promise<void>;
      }
    | null
  >(null);

  // Live Notification Center
  const [notifications, setNotifications] = useState<AdminNotification[]>([]);
  const [bellOpen, setBellOpen] = useState(false);
  const [liveAlertBanner, setLiveAlertBanner] = useState<AdminNotification | null>(null);

  // Order list filters & Selected Order Details Drawer
  const [orderFilter, setOrderFilter] = useState<'all' | OrderStatus>('all');
  const [orderSearch, setOrderSearch] = useState('');
  const [selectedOrder, setSelectedOrder] = useState<TopUpOrder | null>(null);

  // Deposit filters & SMS Auto-Match records
  const [depositFilter, setDepositFilter] = useState<'all' | DepositStatus>('all');
  const [depositSearch, setDepositSearch] = useState('');
  const [smsRecords, setSmsRecords] = useState<SmsPaymentRecord[]>([]);

  const smsByTrxId = useMemo(() => {
    const map = new Map<string, SmsPaymentRecord>();
    for (const rec of smsRecords) {
      map.set(rec.trxId.trim().toUpperCase(), rec);
    }
    return map;
  }, [smsRecords]);

  // User search & action modals
  const [userSearch, setUserSearch] = useState('');
  const [adjustingUser, setAdjustingUser] = useState<UserProfile | null>(null);
  const [blockingUser, setBlockingUser] = useState<UserProfile | null>(null);

  // Reject order modal state
  const [rejectingOrder, setRejectingOrder] = useState<TopUpOrder | null>(null);
  const [rejectReason, setRejectReason] = useState(PRESET_REJECT_REASONS[0]);

  // Track inner Admin section history so Android Back steps cleanly between sections
  const homeSection: AdminSection = isSubAdmin ? 'orders' : 'overview';
  const sectionHistoryRef = useRef<AdminSection[]>([]);
  const prevSectionRef = useRef<AdminSection>(section);
  const goingBackSectionRef = useRef(false);

  useEffect(() => {
    const prev = prevSectionRef.current;
    if (prev !== section) {
      if (goingBackSectionRef.current) {
        goingBackSectionRef.current = false;
      } else if (section === homeSection) {
        sectionHistoryRef.current = [];
      } else if (sectionHistoryRef.current[sectionHistoryRef.current.length - 1] !== prev) {
        sectionHistoryRef.current.push(prev);
        if (sectionHistoryRef.current.length > 15) sectionHistoryRef.current.shift();
      }
      prevSectionRef.current = section;
    }
  }, [section, homeSection]);

  useBackHandler(Boolean(deleteConfirm), () => setDeleteConfirm(null), 65);
  useBackHandler(Boolean(rejectingOrder), () => setRejectingOrder(null), 60);
  useBackHandler(Boolean(blockingUser), () => setBlockingUser(null), 60);
  useBackHandler(Boolean(adjustingUser), () => setAdjustingUser(null), 60);
  useBackHandler(soundMenuOpen, () => setSoundMenuOpen(false), 55);
  useBackHandler(mobileDrawerOpen, () => setMobileDrawerOpen(false), 50);
  useBackHandler(Boolean(selectedOrder), () => setSelectedOrder(null), 45);
  useBackHandler(
    section !== homeSection,
    () => {
      goingBackSectionRef.current = true;
      const prev = sectionHistoryRef.current.pop();
      setSection(prev || homeSection);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    20
  );

  // Settings form state
  const [activeStart, setActiveStart] = useState(settings.activeStart);
  const [activeEnd, setActiveEnd] = useState(settings.activeEnd);
  const [slaMinutes, setSlaMinutes] = useState(String(settings.slaMinutes));
  const [isManualOnline, setIsManualOnline] = useState(settings.isManualOnline);
  const [noticeText, setNoticeText] = useState(settings.noticeText);
  const [bkashNumber, setBkashNumber] = useState(settings.bkashNumber);
  const [nagadNumber, setNagadNumber] = useState(settings.nagadNumber);
  const [rocketNumber, setRocketNumber] = useState(settings.rocketNumber);
  const [whatsappNumber, setWhatsappNumber] = useState(settings.whatsappNumber);
  const [telegramLink, setTelegramLink] = useState(settings.telegramLink || '');
  const [helplineNumber, setHelplineNumber] = useState(
    settings.helplineNumber || settings.whatsappNumber
  );
  const [androidAppUrl, setAndroidAppUrl] = useState(settings.androidAppUrl || '');
  const [androidAppTitle, setAndroidAppTitle] = useState(
    settings.androidAppTitle || 'BlueTopUp Android App'
  );
  const [androidAppNote, setAndroidAppNote] = useState(
    settings.androidAppNote || ''
  );
  const [minWithdrawAmount, setMinWithdrawAmount] = useState(
    String(settings.minWithdrawAmount)
  );
  const [withdrawFee, setWithdrawFee] = useState(String(settings.withdrawFee));
  const [phoneLast3Fee, setPhoneLast3Fee] = useState(
    String(getEffectivePhoneLast3Fee(settings))
  );
  const [savingSettings, setSavingSettings] = useState(false);

  const [nowMs, setNowMs] = useState(Date.now());

  useEffect(() => {
    setActiveStart(settings.activeStart);
    setActiveEnd(settings.activeEnd);
    setSlaMinutes(String(settings.slaMinutes));
    setIsManualOnline(settings.isManualOnline);
    setNoticeText(settings.noticeText);
    setBkashNumber(settings.bkashNumber);
    setNagadNumber(settings.nagadNumber);
    setRocketNumber(settings.rocketNumber);
    setWhatsappNumber(settings.whatsappNumber);
    setTelegramLink(settings.telegramLink || '');
    setHelplineNumber(settings.helplineNumber || settings.whatsappNumber);
    setAndroidAppUrl(settings.androidAppUrl || '');
    setAndroidAppTitle(settings.androidAppTitle || 'BlueTopUp Android App');
    setAndroidAppNote(settings.androidAppNote || '');
    setMinWithdrawAmount(String(settings.minWithdrawAmount));
    setWithdrawFee(String(settings.withdrawFee));
    setPhoneLast3Fee(String(getEffectivePhoneLast3Fee(settings)));
  }, [settings]);

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  // Keep selectedOrder synced if its status updates in real time
  useEffect(() => {
    if (!selectedOrder) return;
    const fresh = orders.find((o) => o.id === selectedOrder.id);
    if (fresh && fresh !== selectedOrder) {
      setSelectedOrder(fresh);
    }
  }, [orders, selectedOrder]);

  // Real-time event watcher for Orders, Deposits, Withdrawals, and User Logins
  const seenOrdersRef = useRef<Set<string> | null>(null);
  const seenDepositsRef = useRef<Set<string> | null>(null);
  const seenWithdrawalsRef = useRef<Set<string> | null>(null);
  const seenUsersMapRef = useRef<Map<string, number> | null>(null);

  const seenSpinsRef = useRef<Set<string> | null>(null);
  const seenMsgMapRef = useRef<Map<string, number> | null>(null);

  const pushAdminNotification = (
    item: Omit<AdminNotification, 'read'>,
    alertKind?: AdminAlertKind
  ) => {
    const isSectionPermitted =
      !isSubAdmin ||
      item.section === 'overview' ||
      !Array.isArray(subAdminPermissions) ||
      subAdminPermissions.includes(item.section as SubAdminPermissionKey);
    if (!isSectionPermitted) return;

    const fullItem: AdminNotification = { ...item, read: false };
    setNotifications((prev) => [fullItem, ...prev].slice(0, 30));
    setLiveAlertBanner(fullItem);
    if (soundPrefs.enabled && Date.now() >= snoozedUntilMs) {
      const resolvedKind: AdminAlertKind =
        alertKind ??
        (item.section === 'deposits'
          ? 'deposit'
          : item.section === 'withdrawals'
          ? 'withdraw'
          : item.section === 'users'
          ? 'login'
          : item.section === 'spin'
          ? 'spin'
          : 'order');
      const played = playAdminAlertSound(resolvedKind, {
        style: soundPrefs.style,
        volume: soundPrefs.volume,
      });
      if (played) setAudioUnlocked(true);
    }
    sendAdminBrowserNotification(item.title, item.subtitle, {
      tag: `btu-${item.section}`,
      urgent: item.section === 'orders' || item.section === 'deposits',
    });
    window.setTimeout(() => {
      setLiveAlertBanner((curr) => (curr?.id === fullItem.id ? null : curr));
    }, 6500);
  };

  // Persist sound preferences (enabled, ringtone style, volume, repeat interval)
  useEffect(() => {
    saveAdminSoundPrefs(soundPrefs);
  }, [soundPrefs]);

  // Unlock Web Audio on first click/tap/keypress on mobile Safari & Android Chrome
  useEffect(() => {
    if (audioUnlocked) return;
    const handleUnlock = async () => {
      const ok = await unlockAdminAudio();
      if (ok) {
        setAudioUnlocked(true);
        window.removeEventListener('pointerdown', handleUnlock);
        window.removeEventListener('keydown', handleUnlock);
      }
    };
    window.addEventListener('pointerdown', handleUnlock, { passive: true });
    window.addEventListener('keydown', handleUnlock, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', handleUnlock);
      window.removeEventListener('keydown', handleUnlock);
    };
  }, [audioUnlocked]);

  useEffect(() => {
    if (seenOrdersRef.current === null) {
      seenOrdersRef.current = new Set(orders.map((o) => o.id));
      return;
    }
    for (const o of orders) {
      if (!seenOrdersRef.current.has(o.id)) {
        seenOrdersRef.current.add(o.id);
        pushAdminNotification({
          id: `n_ord_${o.id}`,
          title: `নতুন অর্ডার: ${o.packageName} (৳${o.price})`,
          subtitle: `${o.userName} · UID: ${o.playerUid}`,
          section: 'orders',
          orderId: o.id,
          timeMs: Date.now(),
        });
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orders]);

  useEffect(() => {
    if (seenDepositsRef.current === null) {
      seenDepositsRef.current = new Set(deposits.map((d) => d.id));
      return;
    }
    for (const d of deposits) {
      if (!seenDepositsRef.current.has(d.id)) {
        seenDepositsRef.current.add(d.id);
        pushAdminNotification({
          id: `n_dep_${d.id}`,
          title: `নতুন অ্যাড মানি: ৳${d.amount} (${d.method})`,
          subtitle: `${d.userName || 'Customer'} · ${formatDepositRefLabel(d.trxId, d.amount)}`,
          section: 'deposits',
          timeMs: Date.now(),
        });
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deposits]);

  useEffect(() => {
    if (seenWithdrawalsRef.current === null) {
      seenWithdrawalsRef.current = new Set(withdrawals.map((w) => w.id));
      return;
    }
    for (const w of withdrawals) {
      if (!seenWithdrawalsRef.current.has(w.id)) {
        seenWithdrawalsRef.current.add(w.id);
        pushAdminNotification({
          id: `n_wd_${w.id}`,
          title: `নতুন উইথড্র: ৳${w.amount} (${w.method})`,
          subtitle: `${w.userName} · ${w.accountNumber}`,
          section: 'withdrawals',
          timeMs: Date.now(),
        });
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [withdrawals]);

  useEffect(() => {
    if (seenUsersMapRef.current === null) {
      const m = new Map<string, number>();
      for (const u of users) {
        m.set(u.uid, toMillis(u.updatedAt) || toMillis(u.createdAt));
      }
      seenUsersMapRef.current = m;
      return;
    }
    for (const u of users) {
      const prevTs = seenUsersMapRef.current.get(u.uid);
      const nextTs = toMillis(u.updatedAt) || toMillis(u.createdAt);
      if (prevTs === undefined) {
        seenUsersMapRef.current.set(u.uid, nextTs);
        pushAdminNotification({
          id: `n_usr_${u.uid}_${Date.now()}`,
          title: `নতুন কাস্টমার লগইন করেছেন`,
          subtitle: `${u.displayName} (${u.email})`,
          section: 'users',
          timeMs: Date.now(),
        });
      } else if (nextTs > prevTs && u.email !== adminEmail) {
        seenUsersMapRef.current.set(u.uid, nextTs);
        pushAdminNotification({
          id: `n_usr_${u.uid}_${nextTs}`,
          title: `কাস্টমার লগইন / অ্যাক্টিভ`,
          subtitle: `${u.displayName} (${u.email})`,
          section: 'users',
          timeMs: Date.now(),
        });
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [users]);

  // Watch for new pending giveaway/spin winners
  useEffect(() => {
    if (seenSpinsRef.current === null) {
      seenSpinsRef.current = new Set(spins.map((s) => s.id));
      return;
    }
    for (const s of spins) {
      if (!seenSpinsRef.current.has(s.id)) {
        seenSpinsRef.current.add(s.id);
        if (s.prizeValue > 0 && s.rewardStatus === 'pending') {
          pushAdminNotification(
            {
              id: `n_spin_${s.id}`,
              title: `নতুন গিভঅ্যাওয়ে জয়ী: ${s.prizeLabel}`,
              subtitle: `${s.userName} · পুরস্কার: ৳${s.prizeValue}`,
              section: 'spin',
              timeMs: Date.now(),
            },
            'spin'
          );
        }
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [spins]);

  // Watch for new unread customer live chat messages & play loud message alert
  useEffect(() => {
    if (seenMsgMapRef.current === null) {
      const m = new Map<string, number>();
      for (const t of supportThreads) {
        m.set(t.id, toMillis(t.lastMessageAt) || toMillis(t.updatedAt));
      }
      seenMsgMapRef.current = m;
      return;
    }
    for (const t of supportThreads) {
      const prevTs = seenMsgMapRef.current.get(t.id) ?? 0;
      const nextTs = toMillis(t.lastMessageAt) || toMillis(t.updatedAt);
      if (nextTs > prevTs) {
        seenMsgMapRef.current.set(t.id, nextTs);
        if (t.lastMessageSender === 'user' && (t.unreadByAdmin || 0) > 0) {
          pushAdminNotification(
            {
              id: `n_msg_${t.id}_${nextTs}`,
              title: `নতুন মেসেজ: ${t.userName}`,
              subtitle: t.lastMessageText,
              section: 'messages',
              timeMs: Date.now(),
            },
            'message'
          );
        }
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [supportThreads]);

  const pendingOrders = orders.filter((o) => o.status === 'pending');
  const pendingWithdrawals = withdrawals.filter((w) => w.status === 'pending');
  const pendingDeposits = deposits.filter((d) => d.status === 'pending');
  const pendingSpinWinners = spins.filter(
    (s) => s.prizeValue > 0 && s.rewardStatus === 'pending'
  );
  const totalPendingAlerts =
    pendingOrders.length + pendingDeposits.length + pendingWithdrawals.length;
  const isSnoozed = snoozedUntilMs > nowMs;
  const snoozeRemainingSec = isSnoozed ? Math.ceil((snoozedUntilMs - nowMs) / 1000) : 0;
  const unreadCount = notifications.filter((n) => !n.read).length;

  // Repeating loud sound + vibration alarm while pending orders/deposits/withdrawals exist
  useEffect(() => {
    const origTitle = 'BlueTopUp Admin';
    if (totalPendingAlerts > 0) {
      document.title = `(${totalPendingAlerts} পেন্ডিং!) ${origTitle}`;
    } else {
      document.title = origTitle;
    }
    return () => {
      document.title = 'BlueTopUp — Free Fire & Gaming Top-Up';
    };
  }, [totalPendingAlerts]);

  useEffect(() => {
    if (totalPendingAlerts === 0 || !soundPrefs.enabled || snoozedUntilMs > Date.now()) {
      return;
    }
    const tick = () => {
      if (Date.now() < snoozedUntilMs) return;
      const played = playAdminAlertSound('urgent', {
        style: soundPrefs.style,
        volume: soundPrefs.volume,
      });
      if (played) setAudioUnlocked(true);
    };
    const timerId = window.setInterval(tick, soundPrefs.repeatMs);
    return () => window.clearInterval(timerId);
  }, [totalPendingAlerts, soundPrefs.enabled, soundPrefs.style, soundPrefs.volume, soundPrefs.repeatMs, snoozedUntilMs]);

  const handleTestSoundKind = async (kind: AdminAlertKind, override?: Partial<Pick<AdminSoundPrefs, 'style' | 'volume'>>) => {
    setSoundEnabled(true);
    setSnoozedUntilMs(0);
    const ok = await unlockAdminAudio();
    setAudioUnlocked(ok);
    playAdminAlertSound(kind, {
      style: override?.style ?? soundPrefs.style,
      volume: override?.volume ?? soundPrefs.volume,
    });
  };

  const handleEnableAndTestSound = async () => {
    await handleTestSoundKind('order');
  };

  const handleRequestBrowserNotif = async () => {
    if (!canShowBrowserNotifications()) return;
    try {
      const perm = await Notification.requestPermission();
      setNotifPermission(perm);
    } catch {
      // ignore unsupported permission prompt
    }
  };

  // Today's KPI Calculations
  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);
  const todayStartMs = startOfToday.getTime();

  const completedToday = orders.filter(
    (o) =>
      o.status === 'completed' &&
      (toMillis(o.updatedAt) || toMillis(o.createdAt)) >= todayStartMs
  );
  const todaySales = completedToday.reduce((sum, o) => sum + o.price, 0);
  const todayProfit = completedToday.reduce(
    (sum, o) => sum + (o.profit ?? Math.max(0, o.price - (o.costPrice ?? o.price))),
    0
  );
  const todayDeposits = deposits
    .filter((d) => d.status === 'approved' && toMillis(d.createdAt) >= todayStartMs)
    .reduce((sum, d) => sum + d.amount, 0);

  const totalCompletedRevenue = orders
    .filter((o) => o.status === 'completed')
    .reduce((sum, o) => sum + o.price, 0);

  const storeActive = isStoreCurrentlyActive({
    activeStart,
    activeEnd,
    isManualOnline,
  });

  const userById = useMemo(() => {
    const map = new Map<string, UserProfile>();
    for (const u of users) map.set(u.uid, u);
    return map;
  }, [users]);

  const filteredOrders = useMemo(() => {
    const q = orderSearch.trim().toLowerCase();
    return orders.filter((o) => {
      if (orderFilter !== 'all' && o.status !== orderFilter) return false;
      if (!q) return true;
      return (
        o.id.toLowerCase().includes(q) ||
        o.userName.toLowerCase().includes(q) ||
        o.playerUid.toLowerCase().includes(q) ||
        o.packageName.toLowerCase().includes(q) ||
        o.gameName.toLowerCase().includes(q)
      );
    });
  }, [orders, orderFilter, orderSearch]);

  const filteredDeposits = useMemo(() => {
    const q = depositSearch.trim().toLowerCase();
    return deposits.filter((d) => {
      if (depositFilter !== 'all' && d.status !== depositFilter) return false;
      if (!q) return true;
      return (
        d.trxId.toLowerCase().includes(q) ||
        (d.userName || '').toLowerCase().includes(q) ||
        d.method.toLowerCase().includes(q)
      );
    });
  }, [deposits, depositFilter, depositSearch]);

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    return users.filter((u) => {
      if (!q) return true;
      return (
        u.displayName.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        (u.phoneNumber || '').toLowerCase().includes(q) ||
        u.uid.toLowerCase().includes(q)
      );
    });
  }, [users, userSearch]);

  const handleCopy = async (key: string, val: string) => {
    try {
      await navigator.clipboard.writeText(val);
    } catch {
      // ignore
    }
    setCopiedId(key);
    window.setTimeout(() => setCopiedId(null), 1600);
  };

  const handleSaveSettingsForm = async (e: React.FormEvent) => {
    e.preventDefault();
    const sla = Math.min(180, Math.max(5, Math.round(Number(slaMinutes) || 30)));
    const minWd = Math.min(10000, Math.max(10, Math.round(Number(minWithdrawAmount) || 100)));
    const fee = Math.min(500, Math.max(0, Math.round(Number(withdrawFee) || 0)));
    const rawLast3Fee = Number(phoneLast3Fee);
    const last3Fee = Number.isFinite(rawLast3Fee)
      ? Math.min(500, Math.max(0, Math.round(rawLast3Fee)))
      : 2;

    setSavingSettings(true);
    try {
      await onSaveSettings({
        activeStart,
        activeEnd,
        slaMinutes: sla,
        isManualOnline,
        noticeText: noticeText.trim().slice(0, 240) || settings.noticeText,
        bkashNumber: bkashNumber.trim().slice(0, 32) || settings.bkashNumber,
        nagadNumber: nagadNumber.trim().slice(0, 32) || settings.nagadNumber,
        rocketNumber: rocketNumber.trim().slice(0, 32) || settings.rocketNumber,
        whatsappNumber: whatsappNumber.trim().slice(0, 32) || settings.whatsappNumber,
        telegramLink: telegramLink.trim().slice(0, 160),
        helplineNumber: helplineNumber.trim().slice(0, 32),
        androidAppUrl: androidAppUrl.trim().slice(0, 240),
        androidAppTitle: androidAppTitle.trim().slice(0, 80) || 'BlueTopUp Android App',
        androidAppNote: androidAppNote.trim().slice(0, 240),
        minWithdrawAmount: minWd,
        withdrawFee: fee,
        phoneLast3Fee: last3Fee,
        adEnabled: Boolean(settings.adEnabled),
        adTitle: settings.adTitle || '',
        adSubtitle: settings.adSubtitle || '',
        adImageUrl: settings.adImageUrl || '',
        adLinkUrl: settings.adLinkUrl || '',
        adCtaText: settings.adCtaText || 'অফারটি দেখুন',
        fbPixelId: settings.fbPixelId || '',
        googleTagId: settings.googleTagId || '',
        autoDepositEnabled: settings.autoDepositEnabled !== false,
        autoApproveMax: settings.autoApproveMax ?? 50000,
        autoDepositMethods: settings.autoDepositMethods ?? {
          bKash: true,
          Nagad: true,
          Rocket: true,
        },
      });
    } finally {
      setSavingSettings(false);
    }
  };

  const handleQuickToggleOnline = async () => {
    const nextOnline = !settings.isManualOnline;
    setIsManualOnline(nextOnline);
    await onSaveSettings({
      activeStart: settings.activeStart,
      activeEnd: settings.activeEnd,
      slaMinutes: settings.slaMinutes,
      isManualOnline: nextOnline,
      noticeText: settings.noticeText,
      bkashNumber: settings.bkashNumber,
      nagadNumber: settings.nagadNumber,
      rocketNumber: settings.rocketNumber,
      whatsappNumber: settings.whatsappNumber,
      telegramLink: settings.telegramLink || '',
      helplineNumber: settings.helplineNumber || settings.whatsappNumber,
      androidAppUrl: settings.androidAppUrl || '',
      androidAppTitle: settings.androidAppTitle || 'BlueTopUp Android App',
      androidAppNote: settings.androidAppNote || '',
      minWithdrawAmount: settings.minWithdrawAmount,
      withdrawFee: settings.withdrawFee,
      phoneLast3Fee: getEffectivePhoneLast3Fee(settings),
      adEnabled: Boolean(settings.adEnabled),
      adTitle: settings.adTitle || '',
      adSubtitle: settings.adSubtitle || '',
      adImageUrl: settings.adImageUrl || '',
      adLinkUrl: settings.adLinkUrl || '',
      adCtaText: settings.adCtaText || 'অফারটি দেখুন',
      fbPixelId: settings.fbPixelId || '',
      googleTagId: settings.googleTagId || '',
      autoDepositEnabled: settings.autoDepositEnabled !== false,
      autoApproveMax: settings.autoApproveMax ?? 50000,
      autoDepositMethods: settings.autoDepositMethods ?? {
        bKash: true,
        Nagad: true,
        Rocket: true,
      },
    });
  };

  const allNavItems: Array<{
    id: AdminSection;
    label: string;
    icon: React.ReactNode;
    badge?: number;
  }> = [
    { id: 'overview', label: 'ড্যাশবোর্ড', icon: <LayoutDashboard className="w-4 h-4" /> },
    { id: 'reports', label: 'বিক্রয় ও লাভ রিপোর্ট', icon: <BarChart3 className="w-4 h-4" /> },
    {
      id: 'orders',
      label: 'মোট অর্ডার লিস্ট',
      icon: <ShoppingBag className="w-4 h-4" />,
      badge: pendingOrders.length,
    },
    {
      id: 'deposits',
      label: 'ডিপোজিট ও TrxID',
      icon: <ArrowDownToLine className="w-4 h-4" />,
      badge: pendingDeposits.length,
    },
    {
      id: 'smsInbox',
      label: 'SMS ইনবক্স',
      icon: <MessageSquareText className="w-4 h-4" />,
      badge: smsInbox.filter((s) => s.status === 'needs_review').length,
    },
    {
      id: 'withdrawals',
      label: 'উইথড্র রিকোয়েস্ট',
      icon: <ArrowUpFromLine className="w-4 h-4" />,
      badge: pendingWithdrawals.length,
    },
    {
      id: 'users',
      label: 'ইউজার ও ব্যালেন্স',
      icon: <Users className="w-4 h-4" />,
      badge: users.length,
    },
    { id: 'products', label: 'প্রোডাক্ট, গেম ও ব্যানার', icon: <Package className="w-4 h-4" /> },
    { id: 'layout', label: 'হোমপেজ সাজান (ডেমো)', icon: <LayoutGrid className="w-4 h-4" /> },
    {
      id: 'spin',
      label: isSubAdmin ? 'গিভঅ্যাওয়ে বিজয়ী (দেখা)' : 'প্রাইজ স্পিন (Giveaway)',
      icon: <Gift className="w-4 h-4" />,
      badge: isSubAdmin ? spins.length : pendingSpinWinners.length,
    },
    {
      id: 'messages',
      label: 'কাস্টমার মেসেজ (লাইভ)',
      icon: <MessageSquareText className="w-4 h-4" />,
      badge: supportThreads.filter((t) => (t.unreadByAdmin || 0) > 0).length,
    },
    {
      id: 'tutorials',
      label: 'টিউটোরিয়াল ভিডিও',
      icon: <Video className="w-4 h-4" />,
      badge: tutorialVideos.length,
    },
    {
      id: 'reviews',
      label: 'কাস্টমার রিভিউ (Firebase)',
      icon: <Star className="w-4 h-4" />,
      badge: reviews.length,
    },
    { id: 'ads', label: 'ব্যানার ও বিজ্ঞাপন (Ads)', icon: <Megaphone className="w-4 h-4" /> },
    {
      id: 'subAdmins',
      label: 'সাব-অ্যাডমিন ও লগ',
      icon: <ShieldCheck className="w-4 h-4" />,
      badge: subAdmins.filter((s) => s.active).length,
    },
    { id: 'settings', label: 'নম্বর, অ্যাপ ও সেটিংস', icon: <Settings className="w-4 h-4" /> },
  ];

  const defaultSubAdminSections: AdminSection[] = [
    'overview',
    'orders',
    'deposits',
    'messages',
    'products',
    'layout',
    'spin',
    'tutorials',
    'reviews',
    'ads',
  ];

  const subAdminAllowedSections: AdminSection[] = isSubAdmin
    ? [
        'overview',
        ...(Array.isArray(subAdminPermissions)
          ? subAdminPermissions
          : defaultSubAdminSections.filter((s) => s !== 'overview')),
      ]
    : defaultSubAdminSections;

  const canAccessSection = (id: AdminSection): boolean =>
    !isSubAdmin || subAdminAllowedSections.includes(id);

  useEffect(() => {
    if (isSubAdmin && !subAdminAllowedSections.includes(section)) {
      setSection('overview');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isSubAdmin, section, subAdminPermissions]);

  const navItems = isSubAdmin
    ? allNavItems.filter((item) => subAdminAllowedSections.includes(item.id))
    : allNavItems;

  const handleOpenNotification = (n: AdminNotification) => {
    setNotifications((prev) =>
      prev.map((item) => (item.id === n.id ? { ...item, read: true } : item))
    );
    setSection(n.section);
    setBellOpen(false);
    if (n.orderId) {
      const targetOrder = orders.find((o) => o.id === n.orderId);
      if (targetOrder) setSelectedOrder(targetOrder);
    }
  };

  return (
    <div className="min-h-screen bg-[#F1F5FA] text-[#0B2A4A] flex">
      {/* Dedicated Desktop Left Sidebar */}
      <aside className="hidden lg:flex w-64 shrink-0 flex-col bg-[#0B2A4A] text-white sticky top-0 h-screen">
        <div className="p-5 border-b border-white/10">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#1472D6] flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5 text-white" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-extrabold tracking-tight truncate">
                BlueTopUp Admin
              </p>
              <p className="text-[11px] text-[#9BC6F5] truncate">{adminEmail}</p>
            </div>
          </div>
        </div>

        <nav className="flex-1 p-3 space-y-1 overflow-y-auto" aria-label="Admin sections">
          {navItems.map((item) => {
            const active = section === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSection(item.id)}
                className={`w-full min-h-[44px] px-3.5 rounded-xl text-xs font-bold flex items-center justify-between transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#1472D6] text-white shadow-xs'
                    : 'text-[#C6DDF7] hover:bg-white/10 hover:text-white'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  {item.icon}
                  <span>{item.label}</span>
                </span>
                {typeof item.badge === 'number' && item.badge > 0 && (
                  <span
                    className={`font-mono-num text-[11px] px-2 py-0.5 rounded-md ${
                      active
                        ? 'bg-white/20 text-white'
                        : item.id === 'users'
                        ? 'bg-white/10 text-[#C6DDF7]'
                        : 'bg-amber-400 text-[#0B2A4A]'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-white/10 space-y-2">
          <button
            type="button"
            onClick={onBackToStorefront}
            className="w-full min-h-[42px] px-3.5 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-bold flex items-center gap-2 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            কাস্টমার সাইট দেখুন
          </button>
          {onLockAdminSession && (
            <button
              type="button"
              onClick={onLockAdminSession}
              className="w-full min-h-[40px] px-3.5 rounded-xl bg-amber-500/15 text-amber-200 hover:bg-amber-500/25 text-xs font-bold flex items-center gap-2 cursor-pointer"
            >
              <Lock className="w-4 h-4" />
              অ্যাডমিন লক করুন
            </button>
          )}
          <button
            type="button"
            onClick={onSignOut}
            className="w-full min-h-[40px] px-3.5 rounded-xl text-red-300 hover:bg-red-500/15 text-xs font-bold flex items-center gap-2 cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            সম্পূর্ণ লগ আউট
          </button>
        </div>
      </aside>

      {/* Main Standalone Admin Workspace */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Admin Sticky Bar */}
        <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-[#D9E8F7]">
          <div className="px-3.5 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-2.5">
            <div className="flex items-center gap-2.5 min-w-0">
              <button
                type="button"
                onClick={() => setMobileDrawerOpen(true)}
                aria-label="Open admin navigation menu"
                className="lg:hidden min-w-[42px] min-h-[42px] rounded-xl bg-[#0B2A4A] text-white flex items-center justify-center cursor-pointer shrink-0 shadow-xs active:scale-95 transition-transform"
              >
                <Menu className="w-5 h-5" />
              </button>
              <div className="min-w-0">
                <p className="lg:hidden text-[10px] font-extrabold uppercase tracking-wider text-[#1472D6]">
                  BlueTopUp Admin
                </p>
                <h1 className="text-sm sm:text-base font-extrabold text-[#0B2A4A] truncate">
                  {navItems.find((i) => i.id === section)?.label}
                </h1>
                <p className="hidden sm:block text-[11px] text-[#526A84]">
                  সার্ভিস সময়: {formatTime12h(settings.activeStart)} –{' '}
                  {formatTime12h(settings.activeEnd)} · SLA {settings.slaMinutes} মিনিট
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleQuickToggleOnline}
                className={`min-h-[36px] px-3 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                  settings.isManualOnline
                    ? 'bg-[#0F8A4D] text-white'
                    : 'bg-amber-100 text-[#B45309] border border-amber-300'
                }`}
              >
                <Power className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">
                  {settings.isManualOnline ? 'দোকান অনলাইন' : 'দোকান অফলাইন'}
                </span>
              </button>

              {/* Sound Alert Settings Popover */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setSoundMenuOpen((o) => !o);
                    setBellOpen(false);
                  }}
                  aria-label="Admin sound alert settings"
                  title="সাউন্ড ও অ্যালার্ম সেটিংস"
                  className={`min-w-[36px] min-h-[36px] px-2.5 rounded-xl border text-xs font-bold inline-flex items-center gap-1 cursor-pointer ${
                    soundEnabled
                      ? totalPendingAlerts > 0 && !isSnoozed
                        ? 'bg-red-50 border-red-300 text-red-600 animate-pulse'
                        : 'bg-white border-[#CFE3F9] text-[#1472D6]'
                      : 'bg-[#F5FAFF] border-[#D9E8F7] text-[#7E93A9]'
                  }`}
                >
                  {soundEnabled ? (
                    <Volume2 className="w-4 h-4" />
                  ) : (
                    <VolumeX className="w-4 h-4" />
                  )}
                  <span className="hidden md:inline">সাউন্ড</span>
                </button>

                {soundMenuOpen && (
                  <div className="absolute right-0 mt-2 w-80 max-w-[92vw] bg-white border border-[#D9E8F7] rounded-2xl shadow-xl overflow-hidden z-50 p-3.5 space-y-3">
                    <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#EEF6FE]">
                      <div>
                        <p className="text-xs font-extrabold text-[#0B2A4A]">
                          অ্যাডমিন সাউন্ড ও অ্যালার্ম
                        </p>
                        <p className="text-[10px] text-[#526A84]">
                          অর্ডার, ডিপোজিট, উইথড্র বা লগইন এলে জোরে বাজবে
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={async () => {
                          const next = !soundEnabled;
                          setSoundEnabled(next);
                          if (next) {
                            await handleTestSoundKind('order');
                          }
                        }}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                          soundEnabled
                            ? 'bg-[#0F8A4D] text-white'
                            : 'bg-slate-200 text-slate-600'
                        }`}
                      >
                        {soundEnabled ? 'চালু' : 'বন্ধ'}
                      </button>
                    </div>

                    {/* Ringtone Style Selector */}
                    <div className="space-y-1.5">
                      <p className="text-[11px] font-bold text-[#0B2A4A]">
                        রিংটোন স্টাইল বেছে নিন
                      </p>
                      <div className="grid grid-cols-2 gap-1.5">
                        {ADMIN_SOUND_STYLE_OPTIONS.map((opt) => {
                          const active = soundPrefs.style === opt.id;
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={async () => {
                                setSoundPrefs((prev) => ({
                                  ...prev,
                                  enabled: true,
                                  style: opt.id,
                                }));
                                await handleTestSoundKind('urgent', {
                                  style: opt.id,
                                });
                              }}
                              className={`text-left px-2.5 py-2 rounded-xl border text-[11px] transition-colors cursor-pointer ${
                                active
                                  ? 'bg-[#EEF6FE] border-[#1472D6] text-[#0B2A4A] font-bold'
                                  : 'bg-white border-[#D9E8F7] text-[#526A84] hover:bg-[#F5FAFF]'
                              }`}
                            >
                              <p className="leading-tight font-bold">{opt.label}</p>
                              <p className="text-[10px] opacity-80 leading-tight mt-0.5">
                                {opt.desc}
                              </p>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Volume Level Selector */}
                    <div className="space-y-1.5">
                      <p className="text-[11px] font-bold text-[#0B2A4A]">
                        সাউন্ডের জোর (ভলিউম)
                      </p>
                      <div className="grid grid-cols-3 gap-1.5">
                        {ADMIN_SOUND_VOLUME_OPTIONS.map((v) => (
                          <button
                            key={v.value}
                            type="button"
                            onClick={async () => {
                              setSoundPrefs((prev) => ({
                                ...prev,
                                enabled: true,
                                volume: v.value,
                              }));
                              await handleTestSoundKind('order', {
                                volume: v.value,
                              });
                            }}
                            className={`py-1.5 rounded-lg border text-[11px] font-bold cursor-pointer ${
                              soundPrefs.volume === v.value
                                ? 'bg-[#1472D6] border-[#1472D6] text-white'
                                : 'bg-[#F5FAFF] border-[#D9E8F7] text-[#0B2A4A]'
                            }`}
                          >
                            {v.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Repeat Interval Selector */}
                    <div className="space-y-1.5">
                      <p className="text-[11px] font-bold text-[#0B2A4A]">
                        পেন্ডিং থাকলে কতক্ষণ পরপর বাজবে
                      </p>
                      <div className="grid grid-cols-3 gap-1.5">
                        {ADMIN_SOUND_INTERVAL_OPTIONS.map((opt) => (
                          <button
                            key={opt.ms}
                            type="button"
                            onClick={() =>
                              setSoundPrefs((prev) => ({
                                ...prev,
                                repeatMs: opt.ms,
                              }))
                            }
                            className={`py-1.5 rounded-lg border text-[11px] font-bold cursor-pointer ${
                              soundPrefs.repeatMs === opt.ms
                                ? 'bg-[#0B2A4A] border-[#0B2A4A] text-white'
                                : 'bg-[#F5FAFF] border-[#D9E8F7] text-[#0B2A4A]'
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Instant Test Buttons per Alert Type */}
                    <div className="pt-2 border-t border-[#EEF6FE] space-y-1.5">
                      <p className="text-[11px] font-bold text-[#0B2A4A]">
                        টেস্ট সাউন্ড বাজান
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {(
                          [
                            ['order', 'অর্ডার'],
                            ['deposit', 'ডিপোজিট'],
                            ['withdraw', 'উইথড্র'],
                            ['login', 'লগইন'],
                            ['urgent', 'অ্যালার্ম'],
                          ] as Array<[AdminAlertKind, string]>
                        ).map(([kind, label]) => (
                          <button
                            key={kind}
                            type="button"
                            onClick={() => handleTestSoundKind(kind)}
                            className="px-2.5 py-1 rounded-lg bg-[#EEF6FE] hover:bg-[#D9E8F7] text-[#1472D6] text-[11px] font-bold cursor-pointer"
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Notification Bell */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setBellOpen((o) => !o);
                    setSoundMenuOpen(false);
                  }}
                  aria-label="Admin notifications"
                  className="relative min-w-[38px] min-h-[38px] rounded-xl bg-[#EEF6FE] border border-[#CFE3F9] text-[#1472D6] flex items-center justify-center cursor-pointer"
                >
                  <Bell className="w-4 h-4" />
                  {unreadCount > 0 && (
                    <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-red-600 text-white text-[10px] font-bold flex items-center justify-center font-mono-num">
                      {unreadCount}
                    </span>
                  )}
                </button>

                {bellOpen && (
                  <div className="absolute right-0 mt-2 w-80 max-w-[90vw] bg-white border border-[#D9E8F7] rounded-2xl shadow-xl overflow-hidden z-50">
                    <div className="px-4 py-3 border-b border-[#EEF6FE] flex items-center justify-between">
                      <span className="text-xs font-extrabold text-[#0B2A4A]">
                        লাইভ নোটিফিকেশন ({notifications.length})
                      </span>
                      {unreadCount > 0 && (
                        <button
                          type="button"
                          onClick={() =>
                            setNotifications((prev) =>
                              prev.map((item) => ({ ...item, read: true }))
                            )
                          }
                          className="text-[11px] font-bold text-[#1472D6] hover:underline cursor-pointer"
                        >
                          সব পড়া হয়েছে
                        </button>
                      )}
                    </div>
                    {notifications.length === 0 ? (
                      <div className="p-6 text-center text-xs text-[#526A84]">
                        এখনো নতুন কোনো নোটিফিকেশন আসেনি। কেউ লগইন, ডিপোজিট বা অর্ডার করলে সাথে সাথে এখানে দেখাবে।
                      </div>
                    ) : (
                      <div className="max-h-80 overflow-y-auto divide-y divide-[#EEF6FE]">
                        {notifications.map((n) => (
                          <button
                            key={n.id}
                            type="button"
                            onClick={() => handleOpenNotification(n)}
                            className={`w-full text-left px-4 py-3 hover:bg-[#F5FAFF] transition-colors cursor-pointer ${
                              n.read ? 'opacity-70' : 'bg-[#F8FBFF]'
                            }`}
                          >
                            <p className="text-xs font-bold text-[#0B2A4A]">{n.title}</p>
                            <p className="text-[11px] text-[#526A84] mt-0.5 truncate">
                              {n.subtitle}
                            </p>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Mobile Quick Status Bar */}
          <div className="lg:hidden border-t border-[#EEF6FE] bg-[#F8FBFF] px-3.5 py-2 flex items-center justify-between gap-2 text-[11px]">
            <button
              type="button"
              onClick={() => setMobileDrawerOpen(true)}
              className="font-bold text-[#1472D6] inline-flex items-center gap-1 cursor-pointer"
            >
              <Menu className="w-3.5 h-3.5" />
              সব মেনু দেখুন ({navItems.length})
            </button>
            <div className="flex items-center gap-2 font-mono-num">
              {pendingOrders.length > 0 && (
                <button
                  type="button"
                  onClick={() => setSection('orders')}
                  className="px-2 py-0.5 rounded-md bg-amber-100 text-[#B45309] font-bold cursor-pointer"
                >
                  {pendingOrders.length} অর্ডার
                </button>
              )}
              {pendingDeposits.length > 0 && (
                <button
                  type="button"
                  onClick={() => setSection('deposits')}
                  className="px-2 py-0.5 rounded-md bg-[#EEF6FE] text-[#1472D6] font-bold cursor-pointer"
                >
                  {pendingDeposits.length} ডিপোজিট
                </button>
              )}
              <button
                type="button"
                onClick={onBackToStorefront}
                className="px-2 py-0.5 rounded-md bg-white border border-[#D9E8F7] text-[#0B2A4A] font-bold cursor-pointer"
              >
                সাইট
              </button>
            </div>
          </div>
        </header>

        {/* Mobile Slide-Over 3-Line Admin Drawer */}
        {mobileDrawerOpen && (
          <div
            className="fixed inset-0 z-50 lg:hidden flex"
            role="dialog"
            aria-modal="true"
            aria-label="Mobile admin menu"
          >
            <div
              className="fixed inset-0 bg-[#0B2A4A]/55 backdrop-blur-xs"
              onClick={() => setMobileDrawerOpen(false)}
            />
            <aside className="relative z-10 w-[82vw] max-w-[300px] h-full bg-[#0B2A4A] text-white flex flex-col shadow-2xl">
              <div className="p-4 border-b border-white/10 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-[#1472D6] flex items-center justify-center shrink-0">
                    <ShieldCheck className="w-5 h-5 text-white" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-extrabold tracking-tight truncate">
                      BlueTopUp Admin
                    </p>
                    <p className="text-[11px] text-[#9BC6F5] truncate">{adminEmail}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setMobileDrawerOpen(false)}
                  aria-label="Close admin menu"
                  className="min-w-[38px] min-h-[38px] rounded-xl bg-white/10 text-white flex items-center justify-center cursor-pointer shrink-0"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <nav className="flex-1 p-3 space-y-1.5 overflow-y-auto">
                {navItems.map((item) => {
                  const active = section === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setSection(item.id);
                        setMobileDrawerOpen(false);
                      }}
                      className={`w-full min-h-[46px] px-3.5 rounded-xl text-xs font-bold flex items-center justify-between transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#1472D6] text-white shadow-xs'
                          : 'text-[#C6DDF7] hover:bg-white/10 hover:text-white'
                      }`}
                    >
                      <span className="flex items-center gap-2.5">
                        {item.icon}
                        <span>{item.label}</span>
                      </span>
                      {typeof item.badge === 'number' && item.badge > 0 && (
                        <span
                          className={`font-mono-num text-[11px] px-2 py-0.5 rounded-md ${
                            active
                              ? 'bg-white/20 text-white'
                              : item.id === 'users'
                              ? 'bg-white/10 text-[#C6DDF7]'
                              : 'bg-amber-400 text-[#0B2A4A]'
                          }`}
                        >
                          {item.badge}
                        </span>
                      )}
                    </button>
                  );
                })}
              </nav>

              <div className="p-3 border-t border-white/10 space-y-2">
                <button
                  type="button"
                  onClick={() => {
                    setMobileDrawerOpen(false);
                    onBackToStorefront();
                  }}
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-bold flex items-center gap-2 cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" />
                  কাস্টমার সাইট দেখুন
                </button>
                {onLockAdminSession && (
                  <button
                    type="button"
                    onClick={() => {
                      setMobileDrawerOpen(false);
                      onLockAdminSession();
                    }}
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-amber-500/15 text-amber-200 hover:bg-amber-500/25 text-xs font-bold flex items-center gap-2 cursor-pointer"
                  >
                    <Lock className="w-4 h-4" />
                    অ্যাডমিন লক করুন
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setMobileDrawerOpen(false);
                    onSignOut();
                  }}
                  className="w-full min-h-[44px] px-3.5 rounded-xl text-red-300 hover:bg-red-500/15 text-xs font-bold flex items-center gap-2 cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                  সম্পূর্ণ লগ আউট
                </button>
              </div>
            </aside>
          </div>
        )}

        {/* Sticky Pending Action Alert Banner (with repeating sound controls) */}
        {totalPendingAlerts > 0 && (
          <div className="px-4 sm:px-6 pt-3">
            <div className="bg-amber-50 border-2 border-amber-300 text-[#0B2A4A] rounded-2xl p-3.5 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start sm:items-center gap-3 min-w-0">
                <span className="w-9 h-9 rounded-xl bg-red-600 text-white flex items-center justify-center shrink-0 animate-pulse">
                  <BellRing className="w-5 h-5" />
                </span>
                <div className="min-w-0">
                  <p className="text-xs sm:text-sm font-extrabold text-red-700">
                    কনফার্ম করার জন্য পেন্ডিং রিকোয়েস্ট আছে!
                  </p>
                  <p className="text-[11px] sm:text-xs font-semibold text-[#526A84]">
                    {pendingOrders.length > 0 ? `${pendingOrders.length}টি অর্ডার` : ''}
                    {pendingOrders.length > 0 && pendingDeposits.length > 0 ? ' · ' : ''}
                    {pendingDeposits.length > 0 ? `${pendingDeposits.length}টি ডিপোজিট` : ''}
                    {(pendingOrders.length > 0 || pendingDeposits.length > 0) &&
                    pendingWithdrawals.length > 0
                      ? ' · '
                      : ''}
                    {pendingWithdrawals.length > 0
                      ? `${pendingWithdrawals.length}টি উইথড্র`
                      : ''}
                    {' — '}
                    {soundEnabled && !isSnoozed
                      ? audioUnlocked
                        ? `প্রতি ${Math.round(soundPrefs.repeatMs / 1000)} সেকেন্ড পরপর সাউন্ড বাজছে`
                        : 'সাউন্ড চালু করতে ডানপাশের বাটনে ট্যাপ করুন'
                      : isSnoozed
                      ? `নীরব আছে (${Math.ceil(snoozeRemainingSec / 60)} মিনিট)`
                      : 'সাউন্ড বন্ধ আছে'}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {pendingOrders.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setOrderFilter('pending');
                      setSection('orders');
                    }}
                    className="min-h-[34px] px-3 rounded-lg bg-[#0F8A4D] text-white text-xs font-bold cursor-pointer"
                  >
                    অর্ডার ({pendingOrders.length})
                  </button>
                )}
                {pendingDeposits.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setDepositFilter('pending');
                      setSection('deposits');
                    }}
                    className="min-h-[34px] px-3 rounded-lg bg-[#1472D6] text-white text-xs font-bold cursor-pointer"
                  >
                    ডিপোজিট ({pendingDeposits.length})
                  </button>
                )}
                {pendingWithdrawals.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setSection('withdrawals')}
                    className="min-h-[34px] px-3 rounded-lg bg-[#0B2A4A] text-white text-xs font-bold cursor-pointer"
                  >
                    উইথড্র ({pendingWithdrawals.length})
                  </button>
                )}
                {(!soundEnabled || !audioUnlocked || isSnoozed) ? (
                  <button
                    type="button"
                    onClick={handleEnableAndTestSound}
                    className="min-h-[34px] px-3 rounded-lg bg-red-600 text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Volume2 className="w-3.5 h-3.5" />
                    সাউন্ড চালু করুন
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setSnoozedUntilMs(Date.now() + 5 * 60 * 1000)}
                    className="min-h-[34px] px-3 rounded-lg bg-white border border-amber-300 text-[#B45309] text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <VolumeX className="w-3.5 h-3.5" />
                    ৫ মিনিট নীরব
                  </button>
                )}
                {notifPermission === 'default' && (
                  <button
                    type="button"
                    onClick={handleRequestBrowserNotif}
                    className="min-h-[34px] px-3 rounded-lg bg-white border border-[#CFE3F9] text-[#1472D6] text-xs font-bold cursor-pointer"
                  >
                    মোবাইল নোটিফিকেশন
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Live Alert Toast Inside Admin */}
        {liveAlertBanner && (
          <div className="px-4 sm:px-6 pt-3">
            <div className="bg-[#0B2A4A] text-white rounded-2xl p-3.5 shadow-md flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <Bell className="w-5 h-5 text-amber-300 shrink-0" />
                <div className="min-w-0">
                  <p className="text-xs font-bold truncate">{liveAlertBanner.title}</p>
                  <p className="text-[11px] text-[#CBE4FF] truncate">
                    {liveAlertBanner.subtitle}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => handleOpenNotification(liveAlertBanner)}
                className="min-h-[34px] px-3 rounded-lg bg-[#1472D6] text-white text-xs font-bold shrink-0 cursor-pointer"
              >
                দেখুন
              </button>
            </div>
          </div>
        )}

        {/* Workspace Content */}
        <div className="flex-1 p-4 sm:p-6 space-y-5 max-w-6xl w-full mx-auto">
          {/* SECTION 1: OVERVIEW DASHBOARD */}
          {section === 'overview' && (
            <div className="space-y-5">
              {/* Top Business KPI Grid */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
                <div className="bg-white border border-[#D9E8F7] rounded-2xl p-4 shadow-xs">
                  <span className="text-xs font-semibold text-[#526A84]">
                    {isSubAdmin ? 'পেন্ডিং অর্ডার' : `আজকের বিক্রি (${completedToday.length} টি)`}
                  </span>
                  <p className="mt-1 text-2xl font-extrabold text-[#1472D6] font-mono-num">
                    {isSubAdmin ? pendingOrders.length : `৳${todaySales.toLocaleString()}`}
                  </p>
                  <span className="text-[11px] text-[#7E93A9] font-mono-num">
                    {isSubAdmin
                      ? `মোট সম্পন্ন: ${orders.filter((o) => o.status === 'completed').length} টি`
                      : `মোট বিক্রি: ৳${totalCompletedRevenue.toLocaleString()}`}
                  </span>
                </div>

                {!isSubAdmin && (
                  <div className="bg-white border border-[#D9E8F7] rounded-2xl p-4 shadow-xs">
                    <span className="flex items-center gap-1 text-xs font-semibold text-[#526A84]">
                      <TrendingUp className="w-3.5 h-3.5 text-[#0F8A4D]" />
                      আজকের নিট লাভ
                    </span>
                    <p className="mt-1 text-2xl font-extrabold text-[#0F8A4D] font-mono-num">
                      ৳{todayProfit.toLocaleString()}
                    </p>
                    <span className="text-[11px] text-[#7E93A9]">
                      পাইকারি খরচ বাদে লাভ
                    </span>
                  </div>
                )}

                <div className="bg-white border border-[#D9E8F7] rounded-2xl p-4 shadow-xs">
                  <span className="text-xs font-semibold text-[#526A84]">
                    {isSubAdmin ? 'পেন্ডিং ডিপোজিট' : 'আজকের অনুমোদিত ডিপোজিট'}
                  </span>
                  <p className="mt-1 text-2xl font-extrabold text-[#0B2A4A] font-mono-num">
                    {isSubAdmin ? pendingDeposits.length : `৳${todayDeposits.toLocaleString()}`}
                  </p>
                  <span className="text-[11px] text-amber-700 font-semibold">
                    {pendingDeposits.length} টি ভেরিফাই বাকি
                  </span>
                </div>

                <div className="bg-white border border-[#D9E8F7] rounded-2xl p-4 shadow-xs">
                  <span className="text-xs font-semibold text-[#526A84]">
                    {isSubAdmin ? 'আপনার রোল' : 'মোট ইউজার ও স্ট্যাটাস'}
                  </span>
                  <p className="mt-1 text-2xl font-extrabold text-[#0B2A4A] font-mono-num">
                    {isSubAdmin ? 'Sub-Admin' : `${users.length} জন`}
                  </p>
                  <span
                    className={`text-[11px] font-bold ${
                      storeActive ? 'text-[#0F8A4D]' : 'text-[#B45309]'
                    }`}
                  >
                    {storeActive ? 'দোকান এখন অনলাইন' : 'দোকান এখন অফলাইন'}
                  </span>
                </div>
              </div>

              {/* Quick Pending Action Panels */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                {/* Pending Orders Preview */}
                <div className="bg-white border border-[#D9E8F7] rounded-2xl shadow-xs overflow-hidden">
                  <div className="px-4 py-3.5 border-b border-[#EEF6FE] flex items-center justify-between">
                    <h2 className="text-sm font-bold text-[#0B2A4A]">
                      পেন্ডিং অর্ডার ({pendingOrders.length})
                    </h2>
                    <button
                      type="button"
                      onClick={() => setSection('orders')}
                      className="text-xs font-bold text-[#1472D6] hover:underline cursor-pointer"
                    >
                      মোট অর্ডার লিস্ট →
                    </button>
                  </div>
                  {pendingOrders.length === 0 ? (
                    <div className="p-6 text-center text-xs text-[#526A84]">
                      কোনো পেন্ডিং অর্ডার নেই।
                    </div>
                  ) : (
                    <div className="divide-y divide-[#EEF6FE]">
                      {pendingOrders.slice(0, 5).map((order) => (
                        <button
                          key={order.id}
                          type="button"
                          onClick={() => setSelectedOrder(order)}
                          className="w-full text-left p-3.5 hover:bg-[#F5FAFF] flex items-center justify-between gap-3 cursor-pointer"
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-[#0B2A4A] truncate">
                              {order.packageName} · {order.userName}
                            </p>
                            <p className="text-[11px] text-[#526A84] font-mono-num">
                              UID: {order.playerUid} ({order.verifiedIgn})
                            </p>
                          </div>
                          <span className="font-mono-num text-sm font-extrabold text-[#1472D6] shrink-0">
                            ৳{order.price}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* Recent User Logins & Pending Deposits */}
                <div className="bg-white border border-[#D9E8F7] rounded-2xl shadow-xs overflow-hidden">
                  <div className="px-4 py-3.5 border-b border-[#EEF6FE] flex items-center justify-between">
                    <h2 className="text-sm font-bold text-[#0B2A4A]">
                      সাম্প্রতিক লগইন ও অ্যাড মানি
                    </h2>
                    <button
                      type="button"
                      onClick={() => setSection('deposits')}
                      className="text-xs font-bold text-[#1472D6] hover:underline cursor-pointer"
                    >
                      ডিপোজিট দেখুন →
                    </button>
                  </div>
                  <div className="divide-y divide-[#EEF6FE]">
                    {pendingDeposits.slice(0, 3).map((dep) => (
                      <div
                        key={dep.id}
                        className="p-3.5 flex items-center justify-between gap-3 bg-amber-50/40"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-[#0B2A4A] truncate">
                            [ডিপোজিট] {dep.userName || 'User'} · {dep.method}
                          </p>
                          <p className="text-[11px] font-mono-num text-[#526A84]">
                            <strong>{formatDepositRefLabel(dep.trxId, dep.amount)}</strong>
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setSection('deposits')}
                          className="min-h-[32px] px-2.5 rounded-lg bg-[#0F8A4D] text-white text-[11px] font-bold shrink-0 cursor-pointer"
                        >
                          ৳{dep.amount} যাচাই
                        </button>
                      </div>
                    ))}
                    {!isSubAdmin &&
                      users.slice(0, 4).map((u) => (
                        <div
                          key={u.uid}
                          className="p-3.5 flex items-center justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-[#0B2A4A] truncate">
                              {u.displayName}
                            </p>
                            <p className="text-[11px] text-[#526A84] truncate">
                              {u.email}
                            </p>
                          </div>
                          <span className="text-[11px] text-[#526A84] font-mono-num shrink-0">
                            {formatDateTime(u.updatedAt || u.createdAt)}
                          </span>
                        </div>
                      ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* SECTION 1B: DATE-FILTERED SALES & PROFIT REPORTS */}
          {section === 'reports' && !isSubAdmin && (
            <AdminReportsPanel
              orders={orders}
              deposits={deposits}
              withdrawals={withdrawals}
            />
          )}

          {/* SECTION 2: TOTAL ORDERS LIST + CLICK TO OPEN DETAILS & CONFIRM */}
          {section === 'orders' && canAccessSection('orders') && (
            <div className="space-y-4">
              <div className="bg-white border border-[#D9E8F7] rounded-2xl p-4 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="inline-flex flex-wrap bg-[#E6F0FB] p-1 rounded-xl gap-1">
                  {(
                    [
                      ['all', `সব (${orders.length})`],
                      ['pending', `পেন্ডিং (${pendingOrders.length})`],
                      [
                        'completed',
                        `সম্পন্ন (${orders.filter((o) => o.status === 'completed').length})`,
                      ],
                      [
                        'cancelled',
                        `বাতিল (${orders.filter((o) => o.status === 'cancelled').length})`,
                      ],
                    ] as const
                  ).map(([val, label]) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => setOrderFilter(val)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap min-h-[36px] ${
                        orderFilter === val
                          ? 'bg-white text-[#1472D6] shadow-xs'
                          : 'text-[#526A84] hover:text-[#0B2A4A]'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                <div className="relative sm:w-72">
                  <Search className="w-4 h-4 text-[#7E93A9] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={orderSearch}
                    onChange={(e) => setOrderSearch(e.target.value)}
                    placeholder="নাম, UID, অর্ডার আইডি দিয়ে খুঁজুন..."
                    className="w-full min-h-[40px] pl-9 pr-3 rounded-xl bg-[#F5FAFF] border border-[#D9E8F7] text-xs font-semibold text-[#0B2A4A] focus:outline-none focus:border-[#1472D6]"
                  />
                </div>
              </div>

              <div className="bg-white border border-[#D9E8F7] rounded-2xl shadow-xs overflow-hidden">
                <div className="px-4 py-3 border-b border-[#EEF6FE] flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-sm font-bold text-[#0B2A4A]">
                    মোট অর্ডার লিস্ট ({filteredOrders.length}) — বিস্তারিত দেখতে ও কনফার্ম করতে অর্ডারে ক্লিক করুন
                  </h2>
                  {!isSubAdmin && onClearOrderHistory && (() => {
                    const finishedIds = filteredOrders
                      .filter((o) => o.status !== 'pending')
                      .map((o) => o.id);
                    if (finishedIds.length === 0) return null;
                    return (
                      <button
                        type="button"
                        disabled={isProcessing}
                        onClick={() =>
                          setDeleteConfirm({
                            title: 'অর্ডার হিস্ট্রি মুছে ফেলবেন?',
                            description: `সম্পন্ন ও বাতিল হওয়া ${finishedIds.length}টি অর্ডার তালিকা থেকে স্থায়ীভাবে মুছে যাবে।`,
                            warning: 'পেন্ডিং অর্ডারগুলো নিরাপদ থাকবে (মুছবে না)।',
                            confirmLabel: `${finishedIds.length}টি মুছুন`,
                            onConfirm: () => onClearOrderHistory(finishedIds),
                          })
                        }
                        className="min-h-[34px] px-3 rounded-xl border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        হিস্ট্রি মুছুন ({finishedIds.length})
                      </button>
                    );
                  })()}
                </div>

                {filteredOrders.length === 0 ? (
                  <div className="p-8 text-center text-sm text-[#526A84]">
                    কোনো অর্ডার পাওয়া যায়নি।
                  </div>
                ) : (
                  <div className="divide-y divide-[#EEF6FE]">
                    {filteredOrders.map((order) => {
                      const isPending = order.status === 'pending';
                      const isDone = order.status === 'completed';
                      return (
                        <div
                          key={order.id}
                          onClick={() => setSelectedOrder(order)}
                          role="button"
                          tabIndex={0}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              setSelectedOrder(order);
                            }
                          }}
                          className="p-4 hover:bg-[#F5FAFF] transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3 cursor-pointer"
                        >
                          <div className="min-w-0 space-y-1">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-sm font-bold text-[#0B2A4A]">
                                {order.packageName}
                              </span>
                              <span className="text-xs text-[#526A84]">
                                ({order.gameName})
                              </span>
                              <span
                                className={`text-[11px] font-bold capitalize ${
                                  isDone
                                    ? 'text-[#0F8A4D]'
                                    : isPending
                                    ? 'text-[#B45309]'
                                    : 'text-red-600'
                                }`}
                              >
                                · {isPending ? 'Pending' : order.status}
                              </span>
                            </div>
                            <p className="text-xs text-[#526A84] font-mono-num truncate">
                              কাস্টমার: <strong className="text-[#0B2A4A]">{order.userName}</strong> · UID:{' '}
                              <strong className="text-[#0B2A4A]">{order.playerUid}</strong> ({order.verifiedIgn}) ·{' '}
                              {formatDateTime(order.createdAt)}
                            </p>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <span className="font-mono-num text-base font-extrabold text-[#1472D6]">
                              ৳{order.price}
                            </span>
                            <span className="min-h-[36px] px-3 rounded-xl bg-[#EEF6FE] text-[#1472D6] text-xs font-bold inline-flex items-center gap-1.5">
                              <Eye className="w-3.5 h-3.5" />
                              ডিটেইলস
                            </span>
                            {!isSubAdmin && onDeleteOrder && (
                              <button
                                type="button"
                                disabled={isProcessing}
                                aria-label="Delete order"
                                title="অর্ডারটি মুছে ফেলুন"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setDeleteConfirm({
                                    title: 'অর্ডারটি মুছে ফেলবেন?',
                                    description: `${order.packageName} · ৳${order.price} (${order.userName}) — এটি আর ফিরে আনা যাবে না।`,
                                    warning: isPending
                                      ? 'সতর্কতা: এটি এখনো পেন্ডিং! মুছে ফেললে কাস্টমারের হোল্ড করা টাকা অটো ফেরত যাবে না—আগে বাতিল/রিফান্ড বা কনফার্ম করুন।'
                                      : undefined,
                                    confirmLabel: 'স্থায়ীভাবে মুছুন',
                                    onConfirm: () => onDeleteOrder(order),
                                  });
                                }}
                                className="min-w-[36px] min-h-[36px] rounded-xl border border-red-200 bg-red-50 hover:bg-red-100 text-red-600 flex items-center justify-center cursor-pointer disabled:opacity-60"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* SECTION 3: WALLET DEPOSITS & TRANSACTION IDS */}
          {section === 'deposits' && canAccessSection('deposits') && (
            <div className="space-y-4">
              {!isSubAdmin && (
                <>
                  <QuickSmsAutoMatchCard
                    deposits={deposits}
                    isProcessing={isProcessing}
                    onApproveDeposit={onProcessDeposit}
                  />
                  {adminSessionToken && adminSessionToken !== 'static-google-verified' && (
                    <AdminSmsAutoMatchPanel
                      adminSessionToken={adminSessionToken}
                      deposits={deposits}
                      isProcessing={isProcessing}
                      onAutoApproveDeposit={async (dep) => {
                        const ok = await onProcessDeposit(dep, true, { viaSmsAuto: true });
                        return ok === true;
                      }}
                      onSmsRecordsChange={setSmsRecords}
                    />
                  )}
                </>
              )}

              <div className="bg-white border border-[#D9E8F7] rounded-2xl p-4 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="inline-flex flex-wrap bg-[#E6F0FB] p-1 rounded-xl gap-1">
                  {(
                    [
                      ['all', `সব (${deposits.length})`],
                      ['pending', `পেন্ডিং (${pendingDeposits.length})`],
                      [
                        'approved',
                        `অনুমোদিত (${deposits.filter((d) => d.status === 'approved').length})`,
                      ],
                      [
                        'rejected',
                        `বাতিল (${deposits.filter((d) => d.status === 'rejected').length})`,
                      ],
                    ] as const
                  ).map(([val, label]) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => setDepositFilter(val)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap min-h-[36px] ${
                        depositFilter === val
                          ? 'bg-white text-[#1472D6] shadow-xs'
                          : 'text-[#526A84] hover:text-[#0B2A4A]'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative sm:w-64 flex-1">
                    <Search className="w-4 h-4 text-[#7E93A9] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={depositSearch}
                      onChange={(e) => setDepositSearch(e.target.value)}
                      placeholder="TrxID বা নাম দিয়ে খুঁজুন..."
                      className="w-full min-h-[40px] pl-9 pr-3 rounded-xl bg-[#F5FAFF] border border-[#D9E8F7] text-xs font-semibold text-[#0B2A4A] focus:outline-none focus:border-[#1472D6]"
                    />
                  </div>
                  {!isSubAdmin && onClearDepositHistory && (() => {
                    const finishedIds = filteredDeposits
                      .filter((d) => d.status !== 'pending')
                      .map((d) => d.id);
                    if (finishedIds.length === 0) return null;
                    return (
                      <button
                        type="button"
                        disabled={isProcessing}
                        onClick={() =>
                          setDeleteConfirm({
                            title: 'ডিপোজিট হিস্ট্রি মুছে ফেলবেন?',
                            description: `অনুমোদিত ও বাতিল হওয়া ${finishedIds.length}টি ডিপোজিট রেকর্ড তালিকা থেকে স্থায়ীভাবে মুছে যাবে।`,
                            warning:
                              'নিরাপত্তার জন্য ব্যবহৃত TrxID রেকর্ড সংরক্ষিত থাকবে, যাতে একই TrxID কেউ আবার ব্যবহার করতে না পারে।',
                            confirmLabel: `${finishedIds.length}টি মুছুন`,
                            onConfirm: () => onClearDepositHistory(finishedIds),
                          })
                        }
                        className="min-h-[40px] px-3 rounded-xl border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60 whitespace-nowrap"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        হিস্ট্রি মুছুন ({finishedIds.length})
                      </button>
                    );
                  })()}
                </div>
              </div>

              {filteredDeposits.length === 0 ? (
                <div className="bg-white border border-[#D9E8F7] rounded-2xl p-8 text-center text-sm text-[#526A84]">
                  কোনো ডিপোজিট রেকর্ড পাওয়া যায়নি।
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {filteredDeposits.map((dep) => {
                    const isPending = dep.status === 'pending';
                    const isApproved = dep.status === 'approved';
                    const userObj = userById.get(dep.userId);
                    return (
                      <div
                        key={dep.id}
                        className="bg-white border border-[#D9E8F7] rounded-2xl p-4 shadow-xs space-y-3"
                      >
                        <div className="flex justify-between items-start gap-2">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <PaymentMethodMark method={dep.method} size="sm" />
                            <div className="min-w-0">
                              <p className="text-sm font-bold text-[#0B2A4A] truncate">
                                {dep.userName || userObj?.displayName || 'Customer'} · {dep.method}
                              </p>
                              <p className="text-[11px] text-[#526A84] truncate">
                                {isSubAdmin
                                  ? `কাস্টমার #${dep.userId.slice(0, 6)}`
                                  : userObj?.email || dep.userId}{' '}
                                · {formatDateTime(dep.createdAt)}
                              </p>
                            </div>
                          </div>
                          <span className="font-mono-num text-lg font-extrabold text-[#0F8A4D] shrink-0">
                            ৳{dep.amount}
                          </span>
                        </div>

                        {(() => {
                          const parsedRef = parsePhoneLast3Code(dep.trxId);
                          return (
                            <>
                              <div className="bg-[#F5FAFF] border border-[#D9E8F7] rounded-xl p-3 flex items-center justify-between gap-2">
                                <div className="min-w-0">
                                  <span className="block text-[10px] font-semibold text-[#526A84]">
                                    {parsedRef.isPhoneLast3
                                      ? `ফোনের শেষ ৩ ডিজিট (চার্জ ৳${parsedRef.fee})`
                                      : 'Transaction ID (TrxID)'}
                                    {dep.receiverNumber ? ` · প্রাপ্ত নম্বর: ${dep.receiverNumber}` : ''}
                                  </span>
                                  <span className="font-mono-num text-sm font-extrabold text-[#0B2A4A] break-all">
                                    {parsedRef.isPhoneLast3 ? (
                                      <>
                                        {parsedRef.last3}
                                        <span className="text-xs font-semibold text-[#526A84] ml-2">
                                          (পাঠানো: ৳{dep.amount + parsedRef.fee} → ওয়ালেটে: ৳{dep.amount})
                                        </span>
                                      </>
                                    ) : (
                                      dep.trxId
                                    )}
                                  </span>
                                </div>
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleCopy(
                                      dep.id,
                                      parsedRef.isPhoneLast3 ? parsedRef.last3 : dep.trxId
                                    )
                                  }
                                  className="min-h-[34px] px-3 rounded-lg bg-white border border-[#D9E8F7] text-[#1472D6] text-xs font-bold inline-flex items-center gap-1 shrink-0 cursor-pointer"
                                >
                                  {copiedId === dep.id ? (
                                    <Check className="w-3.5 h-3.5" />
                                  ) : (
                                    <Copy className="w-3.5 h-3.5" />
                                  )}
                                  {copiedId === dep.id ? 'Copied' : 'Copy'}
                                </button>
                              </div>

                              {isPending && (() => {
                                if (parsedRef.isPhoneLast3) {
                                  return (
                                    <p className="text-[11px] font-medium text-[#1E4B7A]">
                                      নম্বরের শেষ ৩ ডিজিট (<strong>{parsedRef.last3}</strong>) দিয়ে জমা দেওয়া হয়েছে — ম্যানুয়ালি SMS-এ শেষ ৩ ডিজিট মিলিয়ে অনুমোদন করুন।
                                    </p>
                                  );
                                }
                                const matchedSms = smsByTrxId.get(dep.trxId.trim().toUpperCase());
                                if (matchedSms && matchedSms.status === 'unmatched') {
                                  const amountMatches =
                                    Math.round(matchedSms.amount) === Math.round(dep.amount);
                                  return amountMatches ? (
                                    <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-2 text-[11px] font-bold text-emerald-700 flex items-center gap-1.5">
                                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                                      SMS ভেরিফায়েড ✓ — TrxID ও এমাউন্ট মিলেছে ({matchedSms.method}: ৳
                                      {matchedSms.amount})
                                    </div>
                                  ) : (
                                    <div className="rounded-xl bg-red-50 border border-red-200 px-3 py-2 text-[11px] font-bold text-red-700">
                                      সতর্কতা: SMS এমাউন্ট অমিল! (SMS: ৳{matchedSms.amount} / রিকোয়েস্ট: ৳
                                      {dep.amount})
                                    </div>
                                  );
                                }
                                return (
                                  <p className="text-[11px] font-medium text-[#7E93A9]">
                                    SMS অপেক্ষমান — মোবাইলে SMS এলে বা পেস্ট করলেই যাচাই হবে
                                  </p>
                                );
                              })()}
                            </>
                          );
                        })()}

                        {isPending ? (
                          <div className="grid grid-cols-2 gap-2.5">
                            <button
                              type="button"
                              disabled={isProcessing}
                              onClick={() => onProcessDeposit(dep, true)}
                              className="min-h-[42px] rounded-xl bg-[#0F8A4D] hover:bg-[#0B6F3D] text-white text-xs font-bold cursor-pointer"
                            >
                              অনুমোদন ও ব্যালেন্স যোগ
                            </button>
                            <button
                              type="button"
                              disabled={isProcessing}
                              onClick={() => onProcessDeposit(dep, false)}
                              className="min-h-[42px] rounded-xl border border-red-200 bg-red-50 text-red-700 text-xs font-bold cursor-pointer"
                            >
                              বাতিল (Reject)
                            </button>
                          </div>
                        ) : (
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div
                              className={`text-xs font-bold inline-flex items-center gap-1.5 ${
                                isApproved ? 'text-[#0F8A4D]' : 'text-red-600'
                              }`}
                            >
                              {isApproved ? (
                                <CheckCircle2 className="w-4 h-4" />
                              ) : (
                                <XCircle className="w-4 h-4" />
                              )}
                              {isApproved
                                ? 'অনুমোদিত (ওয়ালেটে টাকা যোগ হয়েছে)'
                                : 'বাতিল করা হয়েছে'}
                            </div>
                            <div className="flex items-center gap-2">
                              {isApproved && (
                                <span
                                  className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                                    dep.approvedBy === 'auto-sms'
                                      ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                                      : 'bg-slate-100 border-slate-200 text-slate-600'
                                  }`}
                                >
                                  {dep.approvedBy === 'auto-sms' ? 'অটো' : 'ম্যানুয়াল'}
                                </span>
                              )}
                              {!isSubAdmin && onDeleteDeposit && (
                                <button
                                  type="button"
                                  disabled={isProcessing}
                                  aria-label="Delete deposit record"
                                  title="ডিপোজিট রেকর্ড মুছুন"
                                  onClick={() =>
                                    setDeleteConfirm({
                                      title: 'ডিপোজিট রেকর্ড মুছে ফেলবেন?',
                                      description: `৳${dep.amount} (${dep.method}) · ${formatDepositRefLabel(dep.trxId, dep.amount)} — তালিকা থেকে স্থায়ীভাবে মুছে যাবে।`,
                                      confirmLabel: 'মুছে ফেলুন',
                                      onConfirm: () => onDeleteDeposit(dep),
                                    })
                                  }
                                  className="min-w-[34px] min-h-[34px] rounded-lg border border-red-200 bg-red-50 hover:bg-red-100 text-red-600 flex items-center justify-center cursor-pointer disabled:opacity-60"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* SECTION 3B: SERVER SMS INBOX */}
          {section === 'smsInbox' && !isSubAdmin && (
            <AdminSmsInboxPanel
              records={smsInbox}
              deposits={deposits}
              isProcessing={isProcessing}
              onApproveDeposit={onProcessDeposit}
              onDeleteSms={onDeleteSms}
              onClearSms={onClearSms}
            />
          )}

          {/* SECTION 3C: LIVE CUSTOMER MESSAGES */}
          {section === 'messages' &&
            canAccessSection('messages') &&
            onSendSupportReply &&
            onMarkSupportThreadRead &&
            onUpdateSupportThreadStatus && (
              <AdminMessagesPanel
                threads={supportThreads}
                onSendReply={onSendSupportReply}
                onMarkThreadRead={onMarkSupportThreadRead}
                onUpdateStatus={onUpdateSupportThreadStatus}
              />
            )}

          {/* SECTION 4: WITHDRAWALS */}
          {section === 'withdrawals' && !isSubAdmin && (
            <div className="space-y-3">
              {onClearWithdrawalHistory && (() => {
                const finishedIds = withdrawals
                  .filter((w) => w.status !== 'pending')
                  .map((w) => w.id);
                if (finishedIds.length === 0) return null;
                return (
                  <div className="flex justify-end">
                    <button
                      type="button"
                      disabled={isProcessing}
                      onClick={() =>
                        setDeleteConfirm({
                          title: 'উইথড্র হিস্ট্রি মুছে ফেলবেন?',
                          description: `সম্পন্ন ও বাতিল হওয়া ${finishedIds.length}টি উইথড্র রেকর্ড তালিকা থেকে স্থায়ীভাবে মুছে যাবে।`,
                          confirmLabel: `${finishedIds.length}টি মুছুন`,
                          onConfirm: () => onClearWithdrawalHistory(finishedIds),
                        })
                      }
                      className="min-h-[36px] px-3 rounded-xl border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      উইথড্র হিস্ট্রি মুছুন ({finishedIds.length})
                    </button>
                  </div>
                );
              })()}
              {withdrawals.length === 0 ? (
                <div className="bg-white border border-[#D9E8F7] rounded-2xl p-8 text-center text-sm text-[#526A84]">
                  এখনো কোনো উইথড্র রিকোয়েস্ট আসেনি।
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {withdrawals.map((w) => {
                    const netPay = w.netAmount ?? w.amount - (w.fee ?? 0);
                    const isPending = w.status === 'pending';
                    return (
                      <div
                        key={w.id}
                        className="bg-white border border-[#D9E8F7] rounded-2xl p-4 shadow-xs space-y-3"
                      >
                        <div className="flex justify-between items-start gap-2">
                          <div className="flex items-start gap-2.5 min-w-0">
                            <PaymentMethodMark method={w.method} size="sm" />
                            <div className="min-w-0">
                              <p className="text-sm font-bold text-[#0B2A4A] truncate">
                                {w.userName} · {w.method}
                              </p>
                            <div className="flex items-center gap-1.5 mt-1">
                              <span className="text-xs font-mono-num text-[#526A84]">
                                নম্বর:{' '}
                                <strong className="text-[#0B2A4A]">{w.accountNumber}</strong>
                              </span>
                              <button
                                type="button"
                                onClick={() => handleCopy(w.id, w.accountNumber)}
                                className="px-2 py-0.5 rounded-md bg-[#F5FAFF] border border-[#D9E8F7] text-[#1472D6] text-[11px] font-bold cursor-pointer"
                              >
                                {copiedId === w.id ? 'Copied' : 'Copy'}
                              </button>
                            </div>
                              <p className="text-[11px] text-[#7E93A9] mt-1">
                                {formatDateTime(w.createdAt)}
                              </p>
                            </div>
                          </div>
                          <div className="text-right shrink-0">
                            <span className="font-mono-num text-base font-extrabold text-[#1472D6] block">
                              পাঠাবেন: ৳{netPay}
                            </span>
                            <span className="text-[11px] text-[#526A84] font-mono-num">
                              (মোট ৳{w.amount})
                            </span>
                          </div>
                        </div>

                        {isPending ? (
                          <div className="grid grid-cols-2 gap-2.5">
                            <button
                              type="button"
                              disabled={isProcessing}
                              onClick={() => onProcessWithdrawal(w, true)}
                              className="min-h-[42px] rounded-xl bg-[#1472D6] hover:bg-[#0E5CB5] text-white text-xs font-bold cursor-pointer"
                            >
                              টাকা পাঠানো হয়েছে
                            </button>
                            <button
                              type="button"
                              disabled={isProcessing}
                              onClick={() => onProcessWithdrawal(w, false)}
                              className="min-h-[42px] rounded-xl border border-red-200 bg-red-50 text-red-700 text-xs font-bold cursor-pointer"
                            >
                              বাতিল ও ফেরত দিন
                            </button>
                          </div>
                        ) : (
                          <div className="flex items-center justify-between gap-2">
                            <span
                              className={`inline-flex items-center gap-1 text-xs font-bold capitalize ${
                                w.status === 'approved' ? 'text-[#0F8A4D]' : 'text-[#526A84]'
                              }`}
                            >
                              {w.status === 'approved' ? (
                                <CheckCircle2 className="w-4 h-4" />
                              ) : (
                                <XCircle className="w-4 h-4" />
                              )}
                              {w.status}
                            </span>
                            {onDeleteWithdrawal && (
                              <button
                                type="button"
                                disabled={isProcessing}
                                aria-label="Delete withdrawal record"
                                title="উইথড্র রেকর্ড মুছুন"
                                onClick={() =>
                                  setDeleteConfirm({
                                    title: 'উইথড্র রেকর্ড মুছে ফেলবেন?',
                                    description: `${w.userName} · ৳${w.amount} (${w.method}) — তালিকা থেকে স্থায়ীভাবে মুছে যাবে।`,
                                    confirmLabel: 'মুছে ফেলুন',
                                    onConfirm: () => onDeleteWithdrawal(w),
                                  })
                                }
                                className="min-w-[34px] min-h-[34px] rounded-lg border border-red-200 bg-red-50 hover:bg-red-100 text-red-600 flex items-center justify-center cursor-pointer disabled:opacity-60"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* SECTION 5: USERS & LOGIN TRACKING */}
          {section === 'users' && !isSubAdmin && (
            <div className="space-y-4">
              <div className="bg-white border border-[#D9E8F7] rounded-2xl p-4 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="text-sm font-bold text-[#0B2A4A] flex items-center gap-2">
                    <UserCheck className="w-4 h-4 text-[#1472D6]" />
                    নিবন্ধিত ও লগইন করা ইউজার ({users.length} জন)
                  </h2>
                  <p className="text-xs text-[#526A84]">
                    কে কখন লগইন করেছেন এবং কার ওয়ালেটে কত টাকা আছে তা এখানে দেখা যাবে
                  </p>
                </div>

                <div className="relative sm:w-72">
                  <Search className="w-4 h-4 text-[#7E93A9] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={userSearch}
                    onChange={(e) => setUserSearch(e.target.value)}
                    placeholder="নাম বা ইমেইল দিয়ে খুঁজুন..."
                    className="w-full min-h-[40px] pl-9 pr-3 rounded-xl bg-[#F5FAFF] border border-[#D9E8F7] text-xs font-semibold text-[#0B2A4A] focus:outline-none focus:border-[#1472D6]"
                  />
                </div>
              </div>

              <div className="bg-white border border-[#D9E8F7] rounded-2xl shadow-xs overflow-hidden">
                {filteredUsers.length === 0 ? (
                  <div className="p-8 text-center text-sm text-[#526A84]">
                    কোনো ইউজার পাওয়া যায়নি।
                  </div>
                ) : (
                  <div className="divide-y divide-[#EEF6FE]">
                    {filteredUsers.map((u) => {
                      const isSelfAdmin = u.email === adminEmail;
                      const isBlocked = Boolean(u.isBlocked);
                      const tier = getCustomerTierStatus(u.totalSpent).current;
                      const isPhoneUser =
                        u.authMethod === 'phone' || isPhoneAuthEmail(u.email);
                      return (
                        <div
                          key={u.uid}
                          className={`p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3 ${
                            isBlocked ? 'bg-red-50/40' : ''
                          }`}
                        >
                          <div className="flex items-start gap-3 min-w-0">
                            <div
                              className={`w-10 h-10 rounded-full ring-2 ${tier.ringClass} bg-[#EEF6FE] text-[#1472D6] flex items-center justify-center overflow-hidden shrink-0`}
                            >
                              {u.photoUrl ? (
                                <img
                                  src={u.photoUrl}
                                  alt={u.displayName}
                                  className="w-full h-full object-cover"
                                />
                              ) : (
                                <span className="text-sm font-black">
                                  {(u.displayName || 'U').trim().charAt(0).toUpperCase()}
                                </span>
                              )}
                            </div>

                            <div className="min-w-0">
                              <p className="text-sm font-bold text-[#0B2A4A] flex flex-wrap items-center gap-1.5">
                                <span className="truncate">{u.displayName}</span>
                                <span
                                  className={`px-2 py-0.5 rounded-full border text-[10px] font-extrabold ${tier.badgeClass}`}
                                >
                                  {tier.shortLabel}
                                </span>
                                {isSelfAdmin && (
                                  <span className="text-[11px] font-bold text-[#1472D6]">
                                    · Admin
                                  </span>
                                )}
                                {isBlocked && (
                                  <span className="text-[11px] font-bold text-red-600">
                                    · Blocked
                                  </span>
                                )}
                              </p>
                              <p className="text-xs text-[#526A84] truncate">
                                {isPhoneUser
                                  ? formatBdPhoneLocal(u.phoneNumber) || u.phoneNumber
                                  : u.email}
                                {!isPhoneUser && u.phoneNumber && (
                                  <span className="ml-2 font-mono-num font-bold text-[#0F8A4D]">
                                    · {u.phoneNumber}
                                  </span>
                                )}
                              </p>
                              <p className="text-[11px] text-[#7E93A9] font-mono-num mt-0.5">
                                সর্বশেষ লগইন/অ্যাক্টিভ: {formatDateTime(u.updatedAt || u.createdAt)}
                                {isBlocked && u.blockReason ? ` · কারণ: ${u.blockReason}` : ''}
                              </p>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-4 text-xs shrink-0">
                            <div>
                              <span className="block text-[10px] text-[#526A84]">
                                Available
                              </span>
                              <span className="font-mono-num font-extrabold text-[#1472D6]">
                                ৳{u.balance.toLocaleString()}
                              </span>
                            </div>
                            <div>
                              <span className="block text-[10px] text-[#526A84]">Held</span>
                              <span className="font-mono-num font-bold text-[#B45309]">
                                ৳{(u.heldBalance ?? 0).toLocaleString()}
                              </span>
                            </div>
                            <div>
                              <span className="block text-[10px] text-[#526A84]">
                                Orders / Spent
                              </span>
                              <span className="font-mono-num font-bold text-[#0B2A4A]">
                                {u.totalOrders} · ৳{u.totalSpent.toLocaleString()}
                              </span>
                            </div>

                            {!isSelfAdmin && (
                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  disabled={isProcessing}
                                  onClick={() => setAdjustingUser(u)}
                                  className="min-h-[34px] px-3 rounded-lg bg-[#EEF6FE] border border-[#CFE3F9] text-[#1472D6] text-xs font-bold inline-flex items-center gap-1 hover:bg-[#DFEEFD] cursor-pointer"
                                >
                                  <Wallet className="w-3.5 h-3.5" />
                                  ব্যালেন্স
                                </button>
                                <button
                                  type="button"
                                  disabled={isProcessing}
                                  onClick={() => setBlockingUser(u)}
                                  className={`min-h-[34px] px-3 rounded-lg border text-xs font-bold inline-flex items-center gap-1 cursor-pointer ${
                                    isBlocked
                                      ? 'bg-emerald-50 border-emerald-200 text-[#0F8A4D]'
                                      : 'bg-red-50 border-red-200 text-red-700'
                                  }`}
                                >
                                  <Ban className="w-3.5 h-3.5" />
                                  {isBlocked ? 'আনব্লক' : 'ব্লক'}
                                </button>
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* SECTION 6: PRODUCTS, GAMES/CATEGORIES & HOME BANNERS */}
          {section === 'products' && canAccessSection('products') && (
            <div className="space-y-5">
              <div className="inline-flex flex-wrap bg-[#E6F0FB] p-1 rounded-xl gap-1">
                <button
                  type="button"
                  onClick={() => setProductSubTab('packages')}
                  className={`px-4 py-2 rounded-lg text-xs font-bold cursor-pointer min-h-[38px] ${
                    productSubTab === 'packages'
                      ? 'bg-white text-[#1472D6] shadow-xs'
                      : 'text-[#526A84] hover:text-[#0B2A4A]'
                  }`}
                >
                  প্যাকেজ ও দাম
                </button>
                <button
                  type="button"
                  onClick={() => setProductSubTab('catalog')}
                  className={`px-4 py-2 rounded-lg text-xs font-bold cursor-pointer min-h-[38px] ${
                    productSubTab === 'catalog'
                      ? 'bg-white text-[#1472D6] shadow-xs'
                      : 'text-[#526A84] hover:text-[#0B2A4A]'
                  }`}
                >
                  গেম, ক্যাটাগরি ও হোম ব্যানার
                </button>
                <button
                  type="button"
                  onClick={() => setProductSubTab('layout')}
                  className={`px-4 py-2 rounded-lg text-xs font-bold cursor-pointer min-h-[38px] inline-flex items-center gap-1.5 ${
                    productSubTab === 'layout'
                      ? 'bg-white text-[#1472D6] shadow-xs'
                      : 'text-[#526A84] hover:text-[#0B2A4A]'
                  }`}
                >
                  <LayoutGrid className="w-3.5 h-3.5" />
                  হোমপেজ সাজান (ডেমো)
                </button>
              </div>

              {productSubTab === 'layout' ? (
                <AdminHomepageLayoutPanel
                  games={games}
                  packages={packages}
                  effectiveGames={effectiveGames}
                  banners={banners}
                  isProcessing={isProcessing}
                  onSaveLayout={onSaveHomepageLayout || (async () => {})}
                />
              ) : productSubTab === 'catalog' ? (
                <AdminCatalogManager
                  games={games}
                  effectiveGames={effectiveGames}
                  banners={banners}
                  isProcessing={isProcessing}
                  onSaveGame={onSaveGame}
                  onDeleteGame={onDeleteGame}
                  onSeedDefaultGames={onSeedDefaultGames}
                  onSaveBanner={onSaveBanner}
                  onDeleteBanner={onDeleteBanner}
                  onSeedDefaultBanners={onSeedDefaultBanners}
                />
              ) : (
                <AdminProductsPanel
                  packages={packages}
                  packagesCustomMode={Boolean(settings.packagesCustomMode)}
                  effectiveGames={effectiveGames}
                  isProcessing={isProcessing}
                  onSavePackage={onSavePackage}
                  onDeletePackage={onDeletePackage}
                  onDeleteAllPackages={onDeleteAllPackages}
                  onSeedDefaultPackages={onSeedDefaultPackages}
                />
              )}
            </div>
          )}

          {/* DEDICATED HOMEPAGE LAYOUT DEMO SECTION */}
          {section === 'layout' && canAccessSection('layout') && (
            <AdminHomepageLayoutPanel
              games={games}
              packages={packages}
              effectiveGames={effectiveGames}
              banners={banners}
              isProcessing={isProcessing}
              onSaveLayout={onSaveHomepageLayout || (async () => {})}
            />
          )}

          {/* SECTION 7: BANNERS, ADS & PIXEL MANAGER */}
          {section === 'ads' && canAccessSection('ads') && (
            <div className="space-y-5">
              <div className="inline-flex flex-wrap bg-[#E6F0FB] p-1 rounded-xl gap-1">
                <button
                  type="button"
                  onClick={() => setAdsSubTab('ads')}
                  className={`px-4 py-2 rounded-lg text-xs font-bold cursor-pointer min-h-[38px] ${
                    adsSubTab === 'ads'
                      ? 'bg-white text-[#1472D6] shadow-xs'
                      : 'text-[#526A84] hover:text-[#0B2A4A]'
                  }`}
                >
                  স্পন্সরড বিজ্ঞাপন ও Ads
                </button>
                <button
                  type="button"
                  onClick={() => setAdsSubTab('banners')}
                  className={`px-4 py-2 rounded-lg text-xs font-bold cursor-pointer min-h-[38px] ${
                    adsSubTab === 'banners'
                      ? 'bg-white text-[#1472D6] shadow-xs'
                      : 'text-[#526A84] hover:text-[#0B2A4A]'
                  }`}
                >
                  হোম ব্যানার এডিট ও ছবি ({banners.length || 3})
                </button>
              </div>

              {adsSubTab === 'ads' ? (
                <AdminAdsPanel
                  settings={settings}
                  effectiveGames={effectiveGames}
                  isProcessing={isProcessing}
                  onSaveSettings={onSaveSettings}
                />
              ) : (
                <AdminCatalogManager
                  games={games}
                  effectiveGames={effectiveGames}
                  banners={banners}
                  isProcessing={isProcessing}
                  sectionMode="banners-only"
                  onSaveGame={onSaveGame}
                  onDeleteGame={onDeleteGame}
                  onSeedDefaultGames={onSeedDefaultGames}
                  onSaveBanner={onSaveBanner}
                  onDeleteBanner={onDeleteBanner}
                  onSeedDefaultBanners={onSeedDefaultBanners}
                />
              )}
            </div>
          )}

          {/* SECTION: GIVEAWAY MINI-GAMES MANAGER */}
          {section === 'spin' && canAccessSection('spin') && (
            isSubAdmin ? (
              <div className="bg-white border border-[#D9E8F7] rounded-2xl p-5 shadow-xs space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h2 className="text-base font-extrabold text-[#0B2A4A]">
                      গিভঅ্যাওয়ে বিজয়ী তালিকা (শুধু দেখার অনুমতি)
                    </h2>
                    <p className="text-xs text-[#526A84]">
                      প্রাইজ মানি ফান্ড ও সেটিংস শুধু মূল অ্যাডমিনের (Owner) জন্য সংরক্ষিত।
                    </p>
                  </div>
                  <span className="px-2.5 py-1 rounded-lg bg-[#EEF6FE] text-[#1472D6] text-xs font-extrabold">
                    মোট: {spins.length}
                  </span>
                </div>
                {spins.length === 0 ? (
                  <p className="text-xs text-[#526A84] py-6 text-center bg-[#F5FAFF] rounded-xl border border-dashed border-[#CFE3F9]">
                    এখনো কোনো গিভঅ্যাওয়ে রেকর্ড নেই।
                  </p>
                ) : (
                  <div className="divide-y divide-[#E7F0FA] max-h-[520px] overflow-y-auto">
                    {spins.slice(0, 60).map((sp) => (
                      <div key={sp.id} className="py-2.5 flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-xs font-extrabold text-[#0B2A4A] truncate">
                            {sp.userName} · {sp.prizeLabel}
                          </p>
                          <p className="text-[11px] text-[#526A84]">
                            ফি: ৳{sp.cost} · পুরস্কার: ৳{sp.prizeValue}
                          </p>
                        </div>
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-extrabold shrink-0 ${
                            sp.rewardStatus === 'credited' || sp.rewardStatus === 'delivered'
                              ? 'bg-emerald-100 text-[#0F8A4D]'
                              : sp.rewardStatus === 'pending'
                                ? 'bg-amber-100 text-[#B45309]'
                                : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {sp.rewardStatus === 'credited'
                            ? 'অটো যোগ হয়েছে'
                            : sp.rewardStatus === 'delivered'
                              ? 'দেওয়া হয়েছে'
                              : sp.rewardStatus === 'pending'
                                ? 'পেন্ডিং'
                                : 'নো উইন'}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <AdminSpinPanel
                spinConfigs={spinConfigs}
                spins={spins}
                giveawayVault={giveawayVault}
                adminSessionToken={
                  adminSessionToken === 'static-google-verified' ? null : adminSessionToken
                }
                isProcessing={isProcessing}
                onSaveSpinConfig={onSaveSpinConfig}
                onUpdateGiveawayVault={onUpdateGiveawayVault}
                onFulfillSpinReward={onFulfillSpinReward}
                onFulfillAllPendingSpins={onFulfillAllPendingSpins}
                onDeleteSpin={onDeleteSpin}
                onClearSpins={onClearSpins}
              />
            )
          )}

          {/* SECTION: TUTORIAL VIDEOS */}
          {section === 'tutorials' && canAccessSection('tutorials') && onSaveTutorialVideo && onDeleteTutorialVideo && (
            <AdminTutorialsPanel
              videos={tutorialVideos}
              isProcessing={isProcessing}
              onSaveVideo={onSaveTutorialVideo}
              onDeleteVideo={isSubAdmin ? async () => undefined : onDeleteTutorialVideo}
            />
          )}

          {/* SECTION: CUSTOMER REVIEWS (FIREBASE) */}
          {section === 'reviews' && canAccessSection('reviews') && (
            <AdminReviewsPanel
              reviews={reviews}
              isProcessing={isProcessing}
              onUpdateStatus={onUpdateReviewStatus}
              onDeleteReview={isSubAdmin ? async () => undefined : onDeleteReview}
              onClearReviews={isSubAdmin ? undefined : onClearReviews}
            />
          )}

          {/* SECTION: OWNER-ONLY SUB-ADMINS & AUDIT LOGS */}
          {section === 'subAdmins' && !isSubAdmin && onSaveSubAdmin && onDeleteSubAdmin && onClearAuditLogs && (
            <AdminSubAdminsPanel
              subAdmins={subAdmins}
              auditLogs={auditLogs}
              isProcessing={isProcessing}
              onSaveSubAdmin={onSaveSubAdmin}
              onDeleteSubAdmin={onDeleteSubAdmin}
              onClearAuditLogs={onClearAuditLogs}
            />
          )}

          {/* SECTION 8: PAYMENT NUMBERS, APP & STORE SETTINGS */}
          {section === 'settings' && !isSubAdmin && (
            <div className="space-y-5">
              <div className="inline-flex flex-wrap bg-[#E6F0FB] p-1 rounded-xl gap-1">
                <button
                  type="button"
                  onClick={() => setSettingsSubTab('numbers')}
                  className={`px-4 py-2 rounded-lg text-xs font-bold cursor-pointer min-h-[38px] ${
                    settingsSubTab === 'numbers'
                      ? 'bg-white text-[#1472D6] shadow-xs'
                      : 'text-[#526A84] hover:text-[#0B2A4A]'
                  }`}
                >
                  কাস্টম পেমেন্ট নম্বরসমূহ
                </button>
                <button
                  type="button"
                  onClick={() => setSettingsSubTab('store')}
                  className={`px-4 py-2 rounded-lg text-xs font-bold cursor-pointer min-h-[38px] ${
                    settingsSubTab === 'store'
                      ? 'bg-white text-[#1472D6] shadow-xs'
                      : 'text-[#526A84] hover:text-[#0B2A4A]'
                  }`}
                >
                  দোকানের সময়, সাপোর্ট ও এন্ড্রয়েড অ্যাপ
                </button>
              </div>

              <AdminAutoDepositSettingsCard
                settings={settings}
                adminSessionToken={
                  adminSessionToken === 'static-google-verified' ? null : adminSessionToken
                }
                onSaveSettings={onSaveSettings}
              />

              {settingsSubTab === 'numbers' ? (
                <AdminPaymentAccountsPanel
                  accounts={paymentAccounts}
                  settings={settings}
                  isProcessing={isProcessing}
                  onSaveAccount={onSavePaymentAccount}
                  onBatchSaveAccounts={onBatchSavePaymentAccounts}
                  onDeleteAccount={onDeletePaymentAccount}
                  onSeedDefaultAccounts={onSeedDefaultPaymentAccounts}
                />
              ) : (
                <form
                  onSubmit={handleSaveSettingsForm}
                  className="bg-white border border-[#D9E8F7] rounded-2xl p-5 shadow-xs space-y-5 max-w-4xl"
                >
                  <div className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-[#F5FAFF] border border-[#D9E8F7]">
                    <div>
                      <p className="text-sm font-bold text-[#0B2A4A]">
                        দোকান অনলাইন / অফলাইন মোড
                      </p>
                      <p className="text-xs text-[#526A84]">
                        বন্ধ রাখলে হোমপেজ ও অর্ডার পেজে কাস্টমার দেখতে পাবে অ্যাডমিন অফলাইনে আছে
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setIsManualOnline((v) => !v)}
                      className={`min-h-[40px] px-4 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                        isManualOnline
                          ? 'bg-[#0F8A4D] text-white'
                          : 'bg-[#E6F0FB] text-[#526A84]'
                      }`}
                    >
                      {isManualOnline ? 'Online (চালু)' : 'Offline (বন্ধ)'}
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-[#0B2A4A] mb-1.5">
                        অ্যাক্টিভ শুরু (Start Time)
                      </label>
                      <input
                        type="time"
                        value={activeStart}
                        onChange={(e) => setActiveStart(e.target.value)}
                        required
                        className="w-full min-h-[44px] px-3 rounded-xl bg-[#F5FAFF] border border-[#D9E8F7] font-mono-num text-sm font-bold text-[#0B2A4A]"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-[#0B2A4A] mb-1.5">
                        অ্যাক্টিভ শেষ (End Time)
                      </label>
                      <input
                        type="time"
                        value={activeEnd}
                        onChange={(e) => setActiveEnd(e.target.value)}
                        required
                        className="w-full min-h-[44px] px-3 rounded-xl bg-[#F5FAFF] border border-[#D9E8F7] font-mono-num text-sm font-bold text-[#0B2A4A]"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-[#0B2A4A] mb-1.5">
                        ডেলিভারি SLA ও অটো রিফান্ড (মিনিট)
                      </label>
                      <div className="relative">
                        <Clock className="w-4 h-4 text-[#1472D6] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          type="number"
                          min={5}
                          max={180}
                          value={slaMinutes}
                          onChange={(e) => setSlaMinutes(e.target.value)}
                          required
                          className="w-full min-h-[44px] pl-9 pr-3 rounded-xl bg-[#F5FAFF] border border-[#D9E8F7] font-mono-num text-sm font-bold text-[#0B2A4A]"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-[#EEF6FE]">
                    <div>
                      <label className="flex items-center gap-1.5 text-xs font-bold text-[#0B2A4A] mb-1.5">
                        <PaymentMethodMark method="bKash" size="sm" />
                        প্রাথমিক bKash নম্বর
                      </label>
                      <input
                        type="tel"
                        minLength={4}
                        maxLength={32}
                        required
                        value={bkashNumber}
                        onChange={(e) => setBkashNumber(e.target.value)}
                        className="w-full min-h-[44px] px-3 rounded-xl bg-[#F5FAFF] border border-[#D9E8F7] font-mono-num text-sm font-bold text-[#0B2A4A]"
                      />
                    </div>

                    <div>
                      <label className="flex items-center gap-1.5 text-xs font-bold text-[#0B2A4A] mb-1.5">
                        <PaymentMethodMark method="Nagad" size="sm" />
                        প্রাথমিক Nagad নম্বর
                      </label>
                      <input
                        type="tel"
                        minLength={4}
                        maxLength={32}
                        required
                        value={nagadNumber}
                        onChange={(e) => setNagadNumber(e.target.value)}
                        className="w-full min-h-[44px] px-3 rounded-xl bg-[#F5FAFF] border border-[#D9E8F7] font-mono-num text-sm font-bold text-[#0B2A4A]"
                      />
                    </div>

                    <div>
                      <label className="flex items-center gap-1.5 text-xs font-bold text-[#0B2A4A] mb-1.5">
                        <PaymentMethodMark method="Rocket" size="sm" />
                        প্রাথমিক Rocket নম্বর
                      </label>
                      <input
                        type="tel"
                        minLength={4}
                        maxLength={32}
                        required
                        value={rocketNumber}
                        onChange={(e) => setRocketNumber(e.target.value)}
                        className="w-full min-h-[44px] px-3 rounded-xl bg-[#F5FAFF] border border-[#D9E8F7] font-mono-num text-sm font-bold text-[#0B2A4A]"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-[#EEF6FE]">
                    <div>
                      <label className="block text-xs font-bold text-[#0B2A4A] mb-1.5">
                        WhatsApp সাপোর্ট নম্বর
                      </label>
                      <input
                        type="tel"
                        minLength={4}
                        maxLength={32}
                        required
                        value={whatsappNumber}
                        onChange={(e) => setWhatsappNumber(e.target.value)}
                        className="w-full min-h-[44px] px-3 rounded-xl bg-[#F5FAFF] border border-[#D9E8F7] font-mono-num text-sm font-bold text-[#0B2A4A]"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-[#0B2A4A] mb-1.5">
                        হেল্পলাইন কল নম্বর
                      </label>
                      <input
                        type="tel"
                        maxLength={32}
                        value={helplineNumber}
                        onChange={(e) => setHelplineNumber(e.target.value)}
                        placeholder="+88017..."
                        className="w-full min-h-[44px] px-3 rounded-xl bg-[#F5FAFF] border border-[#D9E8F7] font-mono-num text-sm font-bold text-[#0B2A4A]"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-[#0B2A4A] mb-1.5">
                        Telegram লিংক / চ্যানেল
                      </label>
                      <input
                        type="text"
                        maxLength={160}
                        value={telegramLink}
                        onChange={(e) => setTelegramLink(e.target.value)}
                        placeholder="https://t.me/bluetopup_bd"
                        className="w-full min-h-[44px] px-3 rounded-xl bg-[#F5FAFF] border border-[#D9E8F7] text-xs font-bold text-[#0B2A4A]"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-2 border-t border-[#EEF6FE]">
                    <div>
                      <label className="block text-xs font-bold text-[#0B2A4A] mb-1.5">
                        সর্বনিম্ন উইথড্র লিমিট (৳)
                      </label>
                      <input
                        type="number"
                        min={10}
                        max={10000}
                        required
                        value={minWithdrawAmount}
                        onChange={(e) => setMinWithdrawAmount(e.target.value)}
                        className="w-full min-h-[44px] px-3 rounded-xl bg-[#F5FAFF] border border-[#D9E8F7] font-mono-num text-sm font-bold text-[#0B2A4A]"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-[#0B2A4A] mb-1.5">
                        উইথড্র চার্জ / ফি (৳)
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={500}
                        required
                        value={withdrawFee}
                        onChange={(e) => setWithdrawFee(e.target.value)}
                        className="w-full min-h-[44px] px-3 rounded-xl bg-[#F5FAFF] border border-[#D9E8F7] font-mono-num text-sm font-bold text-[#0B2A4A]"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-[#0B2A4A] mb-1.5">
                        শেষ ৩ ডিজিট ডিপোজিট চার্জ (৳)
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={500}
                        required
                        value={phoneLast3Fee}
                        onChange={(e) => setPhoneLast3Fee(e.target.value)}
                        className="w-full min-h-[44px] px-3 rounded-xl bg-[#F5FAFF] border border-[#D9E8F7] font-mono-num text-sm font-bold text-[#0B2A4A]"
                      />
                      <p className="text-[11px] text-[#607790] mt-1">
                        TrxID ছাড়া শেষ ৩ ডিজিট দিলে এই চার্জ কাটা হবে (০ = ফ্রি)।
                      </p>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-[#0B2A4A] mb-1.5">
                        এন্ড্রয়েড অ্যাপ নাম
                      </label>
                      <input
                        type="text"
                        maxLength={80}
                        value={androidAppTitle}
                        onChange={(e) => setAndroidAppTitle(e.target.value)}
                        placeholder="BlueTopUp Android App"
                        className="w-full min-h-[44px] px-3 rounded-xl bg-[#F5FAFF] border border-[#D9E8F7] text-xs font-bold text-[#0B2A4A]"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-[#EEF6FE]">
                    <div>
                      <label className="block text-xs font-bold text-[#0B2A4A] mb-1.5">
                        এন্ড্রয়েড অ্যাপ ডাউনলোড / APK লিংক (ঐচ্ছিক)
                      </label>
                      <input
                        type="url"
                        maxLength={240}
                        value={androidAppUrl}
                        onChange={(e) => setAndroidAppUrl(e.target.value)}
                        placeholder="https://... (খালি রাখলে মোবাইল ইনস্টল গাইড খুলবে)"
                        className="w-full min-h-[44px] px-3 rounded-xl bg-[#F5FAFF] border border-[#D9E8F7] text-xs font-bold text-[#0B2A4A]"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-[#0B2A4A] mb-1.5">
                        এন্ড্রয়েড অ্যাপ সংক্ষিপ্ত বিবরণ
                      </label>
                      <input
                        type="text"
                        maxLength={240}
                        value={androidAppNote}
                        onChange={(e) => setAndroidAppNote(e.target.value)}
                        placeholder="দ্রুত অর্ডার ও ওয়ালেট ট্র্যাকিং..."
                        className="w-full min-h-[44px] px-3 rounded-xl bg-[#F5FAFF] border border-[#D9E8F7] text-xs font-semibold text-[#0B2A4A]"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#0B2A4A] mb-1.5">
                      হোমপেজ নোটিশ টেক্সট
                    </label>
                    <textarea
                      rows={2}
                      maxLength={240}
                      required
                      value={noticeText}
                      onChange={(e) => setNoticeText(e.target.value)}
                      className="w-full p-3 rounded-xl bg-[#F5FAFF] border border-[#D9E8F7] text-sm text-[#0B2A4A] focus:outline-none focus:border-[#1472D6]"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={savingSettings}
                    className="min-h-[48px] px-6 rounded-xl bg-[#1472D6] hover:bg-[#0E5CB5] disabled:opacity-60 text-white text-sm font-bold inline-flex items-center gap-2 cursor-pointer"
                  >
                    {savingSettings ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Save className="w-4 h-4" />
                    )}
                    সকল সেটিংস সেভ করুন
                  </button>
                </form>
              )}
            </div>
          )}
        </div>
      </div>

      {/* ORDER DETAILS & DIRECT CONFIRM DRAWER / MODAL */}
      {selectedOrder && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#0B2A4A]/50 backdrop-blur-xs p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full sm:max-w-lg bg-white border border-[#D9E8F7] rounded-t-3xl sm:rounded-2xl p-6 shadow-2xl space-y-4 max-h-[92vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[11px] font-mono-num font-bold text-[#1472D6]">
                  Order ID: {selectedOrder.id}
                </p>
                <h2 className="text-lg font-extrabold text-[#0B2A4A]">
                  {selectedOrder.packageName}
                </h2>
                <p className="text-xs text-[#526A84]">
                  {selectedOrder.gameName} · {formatDateTime(selectedOrder.createdAt)}
                </p>
              </div>
              <button
                type="button"
                aria-label="Close order details"
                onClick={() => setSelectedOrder(null)}
                className="min-w-[38px] min-h-[38px] rounded-xl flex items-center justify-center text-[#526A84] hover:bg-[#EEF6FE] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Customer & UID Info */}
            <div className="bg-[#F5FAFF] border border-[#D9E8F7] rounded-2xl p-4 space-y-2.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#526A84]">কাস্টমারের নাম</span>
                <span className="font-bold text-[#0B2A4A]">{selectedOrder.userName}</span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#526A84]">ইমেইল</span>
                <span className="font-mono-num text-[#0B2A4A]">
                  {isSubAdmin
                    ? `কাস্টমার #${selectedOrder.userId.slice(0, 6)}`
                    : userById.get(selectedOrder.userId)?.email || selectedOrder.userId}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#D9E8F7]">
                <span className="text-[#526A84]">Player UID</span>
                <div className="flex items-center gap-2">
                  <span className="font-mono-num text-base font-extrabold text-[#0B2A4A]">
                    {selectedOrder.playerUid}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleCopy(selectedOrder.id, selectedOrder.playerUid)}
                    className="px-2.5 py-1 rounded-lg bg-white border border-[#D9E8F7] text-[#1472D6] text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                  >
                    {copiedId === selectedOrder.id ? (
                      <Check className="w-3.5 h-3.5" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    {copiedId === selectedOrder.id ? 'Copied' : 'Copy UID'}
                  </button>
                </div>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#526A84]">প্লেয়ারের নাম (IGN)</span>
                <span className="font-bold text-[#0F8A4D]">
                  {selectedOrder.verifiedIgn}
                </span>
              </div>
            </div>

            {/* Price & Profit Breakdown */}
            <div className="grid grid-cols-3 gap-2.5 text-center">
              <div className="bg-white border border-[#D9E8F7] rounded-xl p-3">
                <span className="block text-[10px] text-[#526A84]">বিক্রয় মূল্য</span>
                <span className="font-mono-num text-sm font-extrabold text-[#1472D6]">
                  ৳{selectedOrder.price}
                </span>
              </div>
              <div className="bg-white border border-[#D9E8F7] rounded-xl p-3">
                <span className="block text-[10px] text-[#526A84]">খরচ</span>
                <span className="font-mono-num text-sm font-bold text-[#0B2A4A]">
                  ৳{selectedOrder.costPrice ?? selectedOrder.price}
                </span>
              </div>
              <div className="bg-white border border-[#D9E8F7] rounded-xl p-3">
                <span className="block text-[10px] text-[#526A84]">নিট লাভ</span>
                <span className="font-mono-num text-sm font-extrabold text-[#0F8A4D]">
                  ৳
                  {selectedOrder.profit ??
                    Math.max(
                      0,
                      selectedOrder.price - (selectedOrder.costPrice ?? selectedOrder.price)
                    )}
                </span>
              </div>
            </div>

            {/* Status & Direct Actions */}
            {selectedOrder.status === 'pending' ? (
              <div className="space-y-3 pt-2">
                <div className="flex items-center justify-between text-xs px-1">
                  <span className="text-[#526A84]">অটো মানি-ব্যাক সময়সীমা</span>
                  <span className="font-mono-num font-bold text-[#B45309]">
                    {Math.max(0, Math.floor((selectedOrder.expiresAtMs - nowMs) / 60000))}m{' '}
                    {Math.max(
                      0,
                      Math.floor(((selectedOrder.expiresAtMs - nowMs) % 60000) / 1000)
                    )}
                    s বাকি
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    disabled={isProcessing}
                    onClick={async () => {
                      await onConfirmOrder(selectedOrder);
                      setSelectedOrder(null);
                    }}
                    className="min-h-[46px] px-4 rounded-xl bg-[#0F8A4D] hover:bg-[#0B6F3D] disabled:opacity-60 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    অর্ডার কনফার্ম করুন
                  </button>
                  <button
                    type="button"
                    disabled={isProcessing}
                    onClick={() => {
                      setRejectingOrder(selectedOrder);
                      setRejectReason(PRESET_REJECT_REASONS[0]);
                    }}
                    className="min-h-[46px] px-4 rounded-xl border border-red-200 bg-red-50 hover:bg-red-100 disabled:opacity-60 text-red-700 text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <XCircle className="w-4 h-4" />
                    বাতিল ও রিফান্ড
                  </button>
                </div>
              </div>
            ) : (
              <div className="bg-[#F5FAFF] border border-[#D9E8F7] rounded-xl p-3.5 text-xs flex items-center justify-between gap-3">
                <div className="space-y-1 min-w-0">
                  <p
                    className={`font-bold capitalize ${
                      selectedOrder.status === 'completed'
                        ? 'text-[#0F8A4D]'
                        : 'text-red-600'
                    }`}
                  >
                    স্ট্যাটাস: {selectedOrder.status}
                  </p>
                  {selectedOrder.rejectReason && (
                    <p className="text-[#526A84]">কারণ: {selectedOrder.rejectReason}</p>
                  )}
                </div>
                {!isSubAdmin && onDeleteOrder && (
                  <button
                    type="button"
                    disabled={isProcessing}
                    onClick={() => {
                      const target = selectedOrder;
                      setDeleteConfirm({
                        title: 'অর্ডারটি মুছে ফেলবেন?',
                        description: `${target.packageName} · ৳${target.price} (${target.userName}) — এটি স্থায়ীভাবে মুছে যাবে।`,
                        confirmLabel: 'স্থায়ীভাবে মুছুন',
                        onConfirm: async () => {
                          await onDeleteOrder(target);
                          setSelectedOrder(null);
                        },
                      });
                    }}
                    className="min-h-[36px] px-3 rounded-xl border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shrink-0 disabled:opacity-60"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    মুছুন
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* REJECT REASON MODAL */}
      {rejectingOrder && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#0B2A4A]/50 backdrop-blur-xs p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full sm:max-w-md bg-white border border-[#D9E8F7] rounded-t-3xl sm:rounded-2xl p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-[#0B2A4A]">
                অর্ডার বাতিলের কারণ লিখুন
              </h2>
              <button
                type="button"
                aria-label="Close reject modal"
                onClick={() => setRejectingOrder(null)}
                className="min-w-[36px] min-h-[36px] rounded-xl flex items-center justify-center text-[#526A84] hover:bg-[#EEF6FE] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-[#526A84]">
              {rejectingOrder.packageName} · UID: {rejectingOrder.playerUid} (৳
              {rejectingOrder.price} কাস্টমারের ওয়ালেটে ফেরত যাবে)
            </p>

            <div className="flex flex-wrap gap-1.5">
              {PRESET_REJECT_REASONS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setRejectReason(preset)}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                    rejectReason === preset
                      ? 'bg-[#EEF6FE] border-[#1472D6] text-[#1472D6]'
                      : 'bg-[#F5FAFF] border-[#D9E8F7] text-[#526A84]'
                  }`}
                >
                  {preset}
                </button>
              ))}
            </div>

            <input
              type="text"
              maxLength={160}
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="কারণ লিখুন..."
              className="w-full min-h-[44px] px-3 rounded-xl bg-[#F5FAFF] border border-[#D9E8F7] text-xs font-semibold text-[#0B2A4A]"
            />

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setRejectingOrder(null)}
                className="min-h-[42px] rounded-xl border border-[#D9E8F7] text-xs font-bold text-[#526A84] cursor-pointer"
              >
                ফিরে যান
              </button>
              <button
                type="button"
                disabled={isProcessing}
                onClick={async () => {
                  const target = rejectingOrder;
                  const reason = rejectReason.trim().slice(0, 160) || 'Admin rejected';
                  setRejectingOrder(null);
                  setSelectedOrder(null);
                  await onCancelOrderRefund(target, reason);
                }}
                className="min-h-[42px] rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold cursor-pointer"
              >
                বাতিল ও টাকা ফেরত দিন
              </button>
            </div>
          </div>
        </div>
      )}

      {/* USER BALANCE ADJUST MODAL */}
      {adjustingUser && (
        <BalanceAdjustModal
          user={adjustingUser}
          isProcessing={isProcessing}
          onClose={() => setAdjustingUser(null)}
          onConfirm={onAdjustUserBalance}
        />
      )}

      {/* USER BLOCK / UNBLOCK MODAL */}
      {blockingUser && (
        <BlockUserModal
          user={blockingUser}
          isProcessing={isProcessing}
          onClose={() => setBlockingUser(null)}
          onConfirm={onToggleUserBlock}
        />
      )}

      {/* INLINE DELETE HISTORY CONFIRMATION MODAL */}
      {deleteConfirm && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#0B2A4A]/55 backdrop-blur-xs p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full sm:max-w-md bg-white border border-[#D9E8F7] rounded-t-3xl sm:rounded-2xl p-6 shadow-xl space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className="w-10 h-10 rounded-xl bg-red-50 border border-red-200 text-red-600 flex items-center justify-center shrink-0">
                  <Trash2 className="w-5 h-5" />
                </span>
                <h2 className="text-base font-extrabold text-[#0B2A4A]">
                  {deleteConfirm.title}
                </h2>
              </div>
              <button
                type="button"
                aria-label="Close delete confirmation"
                onClick={() => setDeleteConfirm(null)}
                className="min-w-[36px] min-h-[36px] rounded-xl flex items-center justify-center text-[#526A84] hover:bg-[#EEF6FE] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs sm:text-sm text-[#526A84] leading-relaxed">
              {deleteConfirm.description}
            </p>

            {deleteConfirm.warning && (
              <div className="rounded-xl bg-amber-50 border border-amber-200 px-3 py-2.5 text-xs font-semibold text-amber-800">
                {deleteConfirm.warning}
              </div>
            )}

            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setDeleteConfirm(null)}
                className="min-h-[42px] rounded-xl border border-[#D9E8F7] text-xs font-bold text-[#526A84] cursor-pointer"
              >
                বাতিল করুন
              </button>
              <button
                type="button"
                disabled={isProcessing}
                onClick={async () => {
                  const action = deleteConfirm.onConfirm;
                  setDeleteConfirm(null);
                  await action();
                }}
                className="min-h-[42px] rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                <Trash2 className="w-3.5 h-3.5" />
                {deleteConfirm.confirmLabel}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
