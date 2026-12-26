export type AppTab =
  | 'home'
  | 'topup'
  | 'addmoney'
  | 'tutorial'
  | 'history'
  | 'spin'
  | 'account'
  | 'admin';

export type PaymentMethodName = string;

export type OrderStatus = 'pending' | 'completed' | 'cancelled';

export type DepositStatus = 'approved' | 'pending' | 'rejected';

export type WithdrawStatus = 'pending' | 'approved' | 'rejected' | 'cancelled';

export type TransactionType =
  | 'deposit_approved'
  | 'order_hold'
  | 'order_completed'
  | 'order_refund'
  | 'withdraw_hold'
  | 'withdraw_paid'
  | 'withdraw_refund'
  | 'admin_credit'
  | 'admin_debit'
  | 'spin_fee'
  | 'spin_reward';

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  photoUrl?: string;
  authMethod?: 'google' | 'phone' | 'email';
  phoneNumber?: string;
  phoneVerified?: boolean;
  registrationCompleted?: boolean;
  passwordSalt?: string;
  passwordHash?: string;
  balance: number;
  heldBalance: number;
  totalOrders: number;
  totalSpent: number;
  lastTxId: string;
  isBlocked?: boolean;
  blockReason?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CatalogGame {
  id: string;
  category: string;
  name: string;
  shortCode: string;
  inputLabel: string;
  inputPlaceholder: string;
  requiresUidCheck: boolean;
  gradientFrom: string;
  gradientTo: string;
  imageUrl?: string;
  rules: string;
  sortOrder: number;
  updatedAt?: unknown;
}

export interface HomeBanner {
  id: string;
  title: string;
  subtitle: string;
  cta: string;
  from: string;
  to: string;
  imageUrl?: string;
  targetGameId: string;
  sortOrder: number;
  updatedAt?: unknown;
}

export interface PaymentAccount {
  id: string;
  method: string;
  label: string;
  number: string;
  accountType: string;
  instruction: string;
  accentColor: string;
  logoUrl?: string;
  enabled: boolean;
  sortOrder: number;
  updatedAt?: unknown;
}

export interface CatalogPackage {
  id: string;
  gameId: string;
  name: string;
  englishName?: string;
  sku?: string;
  offerBadge: string;
  price: number;
  originalPrice?: number;
  costPrice: number;
  inStock: boolean;
  stockCount?: number;
  variants?: string;
  specLabel?: string;
  description?: string;
  images?: string[];
  isFlashSale?: boolean;
  isFeatured?: boolean;
  sortOrder: number;
  updatedAt?: unknown;
}

export interface PackageOption {
  id: string;
  gameId?: string;
  name: string;
  englishName?: string;
  sku?: string;
  offerBadge?: string;
  price: number;
  originalPrice?: number;
  costPrice?: number;
  inStock?: boolean;
  stockCount?: number;
  variants?: string;
  specLabel?: string;
  description?: string;
  images?: string[];
  isFlashSale?: boolean;
  isFeatured?: boolean;
  sortOrder?: number;
}

export interface GameItem {
  id: string;
  category: string;
  name: string;
  shortCode: string;
  inputLabel: string;
  inputPlaceholder: string;
  requiresUidCheck: boolean;
  gradientFrom: string;
  gradientTo: string;
  imageUrl?: string;
  rules: string;
  sortOrder?: number;
  packages: PackageOption[];
}

export interface TopUpOrder {
  id: string;
  userId: string;
  userName: string;
  gameId: string;
  gameName: string;
  packageName: string;
  playerUid: string;
  verifiedIgn: string;
  price: number;
  costPrice?: number;
  profit?: number;
  status: OrderStatus;
  rejectReason?: string;
  slaMinutes: number;
  expiresAtMs: number;
  createdAt?: { seconds: number; nanoseconds: number } | Date | null;
  updatedAt?: { seconds: number; nanoseconds: number } | Date | null;
}

export interface WalletDeposit {
  id: string;
  userId: string;
  userName?: string;
  method: PaymentMethodName;
  receiverNumber?: string;
  mode: 'manual';
  amount: number;
  trxId: string;
  status: DepositStatus;
  approvedBy?: string;
  approvedAt?: { seconds: number; nanoseconds: number } | Date | null;
  smsId?: string;
  createdAt?: { seconds: number; nanoseconds: number } | Date | null;
}

export type SmsInboxStatus = 'unmatched' | 'matched' | 'ignored' | 'needs_review';

export interface SmsInboxRecord {
  id: string;
  method: 'bKash' | 'Nagad' | 'Rocket' | 'unknown' | string;
  trxId: string;
  amount: number;
  senderNumber?: string;
  rawText: string;
  receivedAt?: string;
  receivedAtMs?: number;
  createdAt?: { seconds: number; nanoseconds: number } | Date | null;
  status: SmsInboxStatus;
  matchedDepositId?: string;
  matchedUserId?: string;
  reason?: string;
}

export interface WalletWithdrawal {
  id: string;
  userId: string;
  userName: string;
  method: PaymentMethodName;
  accountNumber: string;
  amount: number;
  fee?: number;
  netAmount?: number;
  status: WithdrawStatus;
  createdAt?: { seconds: number; nanoseconds: number } | Date | null;
  updatedAt?: { seconds: number; nanoseconds: number } | Date | null;
}

export interface WalletTransaction {
  id: string;
  userId: string;
  type: TransactionType;
  amount: number;
  description: string;
  refId: string;
  createdAt?: { seconds: number; nanoseconds: number } | Date | null;
}

export interface StoreSettings {
  id: 'storeConfig';
  activeStart: string;
  activeEnd: string;
  slaMinutes: number;
  isManualOnline: boolean;
  noticeText: string;
  bkashNumber: string;
  nagadNumber: string;
  rocketNumber: string;
  whatsappNumber: string;
  telegramLink?: string;
  helplineNumber?: string;
  androidAppUrl?: string;
  androidAppTitle?: string;
  androidAppNote?: string;
  adEnabled?: boolean;
  adTitle?: string;
  adSubtitle?: string;
  adImageUrl?: string;
  adLinkUrl?: string;
  adCtaText?: string;
  fbPixelId?: string;
  googleTagId?: string;
  minWithdrawAmount: number;
  withdrawFee: number;
  autoDepositEnabled?: boolean;
  autoApproveMax?: number;
  autoDepositMethods?: {
    bKash?: boolean;
    Nagad?: boolean;
    Rocket?: boolean;
  } | string[];
  packagesCustomMode?: boolean;
  updatedAt?: unknown;
}

export interface RecentOrderSummary {
  id: string;
  userId: string;
  displayHandle: string;
  packageSummary: string;
  status: 'completed' | 'processing' | 'pending' | 'cancelled';
  isPublic: boolean;
  createdAt?: { seconds: number; nanoseconds: number } | Date | null;
}

export interface TutorialGuide {
  id: string;
  title: string;
  duration: string;
  subtitle: string;
  gradientFrom: string;
  gradientTo: string;
  steps: string[];
}

export interface TutorialVideo {
  id: string;
  title: string;
  description: string;
  videoUrl: string;
  duration?: string;
  sortOrder: number;
  updatedAt?: unknown;
}

export interface PlayerUidRecord {
  uid: string;
  nickname: string;
  gameId: string;
  region?: string;
  source: 'live-api' | 'customer-confirmed' | 'admin-verified';
  updatedBy: string;
  updatedAt?: unknown;
}

export interface PlayerLookupResult {
  found: boolean;
  apiConfigured: boolean;
  nickname?: string;
  level?: number;
  region?: string;
  source?: 'live-api' | 'customer-confirmed' | 'admin-verified' | 'order-history';
  error?: string;
}

export type ReviewStatus = 'approved' | 'hidden';

export interface CustomerReview {
  id: string;
  userId: string;
  authorName: string;
  gameName?: string;
  rating: number;
  comment: string;
  status: ReviewStatus;
  createdAt?: { seconds: number; nanoseconds: number } | Date | null;
  updatedAt?: { seconds: number; nanoseconds: number } | Date | null;
}

export type SpinConfigId = 'main' | 'mystery_box' | 'scratch_card';
export type SpinPrizeType = 'wallet' | 'giveaway' | 'empty';
export type SpinRewardStatus = 'pending' | 'credited' | 'delivered' | 'none';

export interface SpinPrize {
  id: string;
  label: string;
  type: SpinPrizeType;
  cashValue: number;
  maxWinnersPerCycle: number;
  color: string;
}

export interface SpinConfig {
  id: SpinConfigId;
  enabled: boolean;
  title: string;
  subtitle: string;
  spinCost: number;
  targetSpinsPerCycle: number;
  prizes: SpinPrize[];
  updatedAt?: unknown;
}

export interface SpinRecord {
  id: string;
  configId?: SpinConfigId;
  userId: string;
  userName: string;
  cost: number;
  prizeId: string;
  prizeLabel: string;
  prizeType: SpinPrizeType;
  prizeValue: number;
  rewardStatus: SpinRewardStatus;
  cycleNumber: number;
  serverSig: string;
  createdAt?: { seconds: number; nanoseconds: number } | Date | null;
  updatedAt?: { seconds: number; nanoseconds: number } | Date | null;
}

export interface GiveawayVault {
  id: 'shared';
  balance: number;
  totalFunded: number;
  totalPaidOut: number;
  maxSinglePrize: number;
  enabled: boolean;
  updatedAt?: { seconds: number; nanoseconds: number } | Date | null;
}

export type AdminRole = 'owner' | 'sub_admin';

export interface SubAdminRecord {
  id: string;
  email: string;
  displayName: string;
  active: boolean;
  role: 'sub_admin';
  addedBy: string;
  updatedAt?: { seconds: number; nanoseconds: number } | Date | null;
}

export interface AdminAuditLog {
  id: string;
  actorEmail: string;
  actorRole: AdminRole;
  action: string;
  summary: string;
  targetId: string;
  createdAt?: { seconds: number; nanoseconds: number } | Date | null;
}

export type SupportThreadStatus = 'open' | 'resolved';

export interface SupportThread {
  id: string;
  userId: string;
  userName: string;
  userEmail: string;
  userPhone?: string;
  lastMessageText: string;
  lastMessageSender: 'user' | 'admin';
  lastMessageAt?: { seconds: number; nanoseconds: number } | Date | null;
  unreadByAdmin: number;
  unreadByUser: number;
  status: SupportThreadStatus;
  createdAt?: { seconds: number; nanoseconds: number } | Date | null;
  updatedAt?: { seconds: number; nanoseconds: number } | Date | null;
}

export interface SupportMessage {
  id: string;
  threadId: string;
  senderId: string;
  senderRole: 'user' | 'admin';
  senderName: string;
  text: string;
  createdAt?: { seconds: number; nanoseconds: number } | Date | null;
}
