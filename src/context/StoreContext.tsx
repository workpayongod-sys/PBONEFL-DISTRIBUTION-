import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  INITIAL_ARTISTS,
  INITIAL_INVOICES,
  INITIAL_PAYMENT_CONFIG,
  INITIAL_PROFILES,
  INITIAL_RELEASES,
  INITIAL_TICKETS,
  INITIAL_TRANSACTIONS,
  normalizePaymentConfig,
} from '../data/seedData';
import {
  AppView,
  ArtistAccount,
  ArtistPlatformRating,
  ArtistProfile,
  ArtistTab,
  B2BConnectorConfig,
  B2BDispatchLogEntry,
  B2BDispatchStatus,
  B2BWebhookEvent,
  B2BWebhookEventType,
  BankTransferSubmission,
  BillingInvoice,
  CollaboratorSplit,
  CurrencyCode,
  DSPName,
  DSPLiveLinks,
  DspVerificationPlatform,
  DspVerificationStatus,
  GenderOption,
  PayerRegionOption,
  PaymentGateway,
  PaymentGatewayConfig,
  PendingSplitClaim,
  PlanTier,
  ReceivingBankRegionKey,
  Release,
  ReleaseEditOrTakedownType,
  ReleaseStatus,
  ReleaseTicket,
  ReleaseTicketStatus,
  RoyaltyTransaction,
  SplitAllocationBreakdownItem,
  SplitAuditLogEntry,
  SplitConfirmationStatus,
  StoreDeliveryRecord,
  StoreDeliveryStatus,
  SupportDepartment,
  SupportTicket,
  SupportTicketStatus,
  ToastMessage,
  UnmatchedIsrcEntry,
  UserAccount,
  VerificationRequest,
  VerificationRequestPlatform,
  VerificationRequestStatus,
} from '../types';
import {
  convertUsdToCurrency,
  getMaxProfilesForPlan,
  PLAN_DEFINITIONS,
  sanitizeExternalUrl,
  slugifyReleaseTitle,
  validateAgeFromDob,
} from '../utils/currency';
import {
  buildB2BDispatchPayload,
  generateDeliveryBatchId,
  getReleaseStoreDeliveries,
} from '../utils/dspDelivery';
import { validateDspTitleStyle } from '../utils/audioSynth';
import { getPlanEntitlements } from '../utils/entitlements';
import {
  allocateRoyaltyCents,
  getMasterSplitTotal,
  ParsedCsvRoyaltyRow,
  resolveCollaboratorWalletAccount,
  resolveSplitConfirmationStatus,
} from '../utils/royaltySplits';

const STORAGE_KEYS = {
  USERS: 'pbonefl_users_v4',
  SESSION_USER_ID: 'pbonefl_session_uid_v4',
  ARTISTS: 'pbonefl_artists_v4',
  PROFILES: 'pbonefl_profiles_v4',
  RELEASES: 'pbonefl_releases_v4',
  TRANSACTIONS: 'pbonefl_transactions_v4',
  PENDING_SPLIT_CLAIMS: 'pbonefl_pending_split_claims_v4',
  IMPORTED_DSR_KEYS: 'pbonefl_imported_dsr_keys_v4',
  UNMATCHED_ISRC_QUEUE: 'pbonefl_unmatched_isrc_queue_v4',
  INVOICES: 'pbonefl_invoices_v4',
  TICKETS: 'pbonefl_tickets_v4',
  SUPPORT_TICKETS: 'pbonefl_support_tickets_v4',
  PLATFORM_RATINGS: 'pbonefl_platform_ratings_v4',
  B2B_CONFIG: 'pbonefl_b2b_config_v4',
  B2B_DISPATCH_LOGS: 'pbonefl_b2b_dispatch_logs_v4',
  B2B_WEBHOOK_EVENTS: 'pbonefl_b2b_webhook_events_v4',
  CURRENCY: 'pbonefl_currency_v4',
  PAYMENT_CONFIG: 'pbonefl_payment_cfg_v4',
  BANK_TRANSFERS: 'pbonefl_bank_transfers_v4',
  VERIFICATION_REQUESTS: 'pbonefl_verification_requests_v4',
};

function makeUniqueId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now().toString(36)}-${Math.random()
    .toString(36)
    .slice(2, 10)}`;
}

async function hashPassword(password: string, salt: string): Promise<string> {
  const data = new TextEncoder().encode(`${salt}:${password}`);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function safeLoad<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeSave(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors for large media
  }
}

function parseSmartSlugFromPath(): string | null {
  const path = window.location.pathname;
  const match = path.match(/^\/release\/([^/]+)\/?$/);
  return match ? decodeURIComponent(match[1]) : null;
}

interface StoreContextValue {
  activeView: AppView;
  setActiveView: (view: AppView) => void;
  artistTab: ArtistTab;
  setArtistTab: (tab: ArtistTab) => void;
  currency: CurrencyCode;
  setCurrency: (currency: CurrencyCode) => void;

  // Auth
  users: UserAccount[];
  currentUser: UserAccount | null;
  authModalOpen: boolean;
  authModalMode: 'login' | 'signup' | 'onboarding';
  openAuthModal: (mode?: 'login' | 'signup' | 'onboarding') => void;
  closeAuthModal: () => void;
  registerUser: (payload: {
    email: string;
    password: string;
    fullLegalName: string;
    username: string;
    dateOfBirth: string;
    gender: GenderOption;
    country: string;
    phoneNumber?: string;
  }) => Promise<boolean>;
  loginUser: (email: string, password: string) => Promise<boolean>;
  googleSignIn: (
    email: string,
    displayName: string
  ) => 'completed' | 'needs_onboarding' | 'error';
  completeAccountOnboarding: (payload: {
    fullLegalName: string;
    username: string;
    dateOfBirth: string;
    gender: GenderOption;
    country: string;
    phoneNumber?: string;
  }) => boolean;
  updateUserAccount: (updates: {
    fullLegalName: string;
    username: string;
    dateOfBirth: string;
    gender: GenderOption;
    country: string;
    phoneNumber?: string;
  }) => boolean;
  logoutUser: () => void;

  // Checkout & Billing
  checkoutPlan: PlanTier | null;
  openCheckoutModal: (plan: PlanTier) => void;
  closeCheckoutModal: () => void;
  requireAuthForCheckout: (plan: PlanTier, mode?: 'login' | 'signup') => void;
  completeCheckout: (
    plan: PlanTier,
    gateway: PaymentGateway,
    channel: string,
    verifiedReference: string
  ) => void;
  invoices: BillingInvoice[];
  paymentConfig: PaymentGatewayConfig;
  updatePaymentConfig: (cfg: PaymentGatewayConfig) => void;
  bankTransferSubmissions: BankTransferSubmission[];
  submitBankTransferConfirmation: (payload: {
    plan: PlanTier;
    payerCountry: PayerRegionOption;
    currency: CurrencyCode;
    receivingRegion: ReceivingBankRegionKey;
    senderName: string;
    transferReference: string;
    receiptFileName?: string;
    receiptDataUrl?: string;
  }) => BankTransferSubmission | null;
  approveBankTransferSubmission: (transferId: string, adminNote?: string) => void;
  rejectBankTransferSubmission: (transferId: string, adminNote?: string) => void;

  // Catalog & Profiles
  artists: ArtistAccount[];
  currentArtist: ArtistAccount | null;
  artistProfiles: ArtistProfile[];
  promptProfileCreation: boolean;
  setPromptProfileCreation: (open: boolean) => void;
  createArtistProfile: (
    profile: Omit<ArtistProfile, 'id' | 'ownerUserId' | 'createdAt'>
  ) => boolean;
  updateArtistProfileItem: (
    id: string,
    updates: Partial<ArtistProfile>
  ) => void;
  deleteArtistProfileItem: (id: string) => void;
  requestDspVerification: (
    profileId: string,
    platform: DspVerificationPlatform,
    note?: string
  ) => void;
  setArtistDspClaimStatus: (
    profileId: string,
    platform: DspVerificationPlatform,
    status: DspVerificationStatus,
    mappingNote?: string
  ) => void;
  saveDspMappingNote: (profileId: string, mappingNote: string) => void;
  updateProfileDspVerification: (
    profileId: string,
    platform: DspVerificationPlatform,
    status: DspVerificationStatus,
    note?: string
  ) => void;

  releases: Release[];
  transactions: RoyaltyTransaction[];
  tickets: ReleaseTicket[];
  verificationRequests: VerificationRequest[];

  toasts: ToastMessage[];
  addToast: (toast: Omit<ToastMessage, 'id'>) => void;
  dismissToast: (id: string) => void;

  submitRelease: (releaseInput: Omit<Release, 'slug'>) => boolean;
  updateReleaseStatus: (
    releaseId: string,
    status: ReleaseStatus,
    feedbackNote?: string
  ) => void;
  bulkUpdateReleaseStatus: (
    releaseIds: string[],
    status: ReleaseStatus,
    feedbackNote?: string
  ) => void;
  updateReleaseAdminDelivery: (
    releaseId: string,
    payload: {
      status: ReleaseStatus;
      upc: string;
      trackIsrcs: Record<string, string>;
      dspLinks: DSPLiveLinks;
      feedbackNote?: string;
    }
  ) => void;
  deliverReleaseToStores: (
    releaseId: string,
    targetStores?: DSPName[]
  ) => void;
  updateStoreDeliveryStatus: (
    releaseId: string,
    storeName: DSPName,
    nextStatus: StoreDeliveryStatus
  ) => void;
  markDeliveredStoresLive: (releaseId: string) => void;
  deleteRelease: (releaseId: string) => void;
  resubmitRelease: (releaseId: string) => void;
  toggleReleaseLegacy: (releaseId: string, enabled: boolean) => void;
  toggleReleaseSyncLicensing: (releaseId: string, enabled: boolean) => void;
  updateReleaseMonetization: (
    releaseId: string,
    payload: { youtubeContentId: boolean; socialMonetization: boolean }
  ) => void;
  importCatalogModalOpen: boolean;
  openImportCatalogModal: () => void;
  closeImportCatalogModal: () => void;
  claimProfileModal: {
    open: boolean;
    profileId: string | null;
    defaultArtistName?: string;
  };
  openClaimProfileModal: (opts?: {
    profileId?: string | null;
    defaultArtistName?: string;
  }) => void;
  closeClaimProfileModal: () => void;

  submitReleaseTicket: (
    releaseId: string,
    type: ReleaseEditOrTakedownType | ReleaseTicket['type'],
    details: string
  ) => void;
  resolveReleaseTicket: (
    ticketId: string,
    status: ReleaseTicketStatus,
    adminResponse: string,
    applyTakedown?: boolean
  ) => void;
  submitVerificationRequest: (
    req: Omit<VerificationRequest, 'id' | 'createdAt' | 'status'>
  ) => void;
  updateVerificationRequestStatus: (
    id: string,
    status: VerificationRequestStatus,
    adminNote?: string
  ) => void;

  withdrawFunds: (
    artistId: string,
    amount: number,
    method: ArtistAccount['payoutMethod'],
    destination: string
  ) => boolean;
  creditArtistRoyalty: (
    artistId: string,
    amount: number,
    note: string
  ) => void;
  updateReleaseSplits: (
    releaseId: string,
    nextSplits: CollaboratorSplit[]
  ) => boolean;
  dropReleaseRoyalty: (
    releaseId: string,
    grossUsd: number,
    opts?: { isrc?: string; sourceLabel?: string; reference?: string }
  ) => {
    totalCreditedUsd: number;
    creditedAccounts: number;
    pendingClaimsCount: number;
  } | null;
  dropCsvRoyaltiesBatch: (
    items: Array<{
      releaseId: string;
      amountUsd: number;
      isrc?: string;
      sourceLabel?: string;
      reference?: string;
    }>
  ) => {
    processedRows: number;
    totalDroppedUsd: number;
    creditedWallets: number;
  };
  importedDsrKeys: string[];
  unmatchedIsrcQueue: UnmatchedIsrcEntry[];
  reconcileCsvStatementRows: (rows: ParsedCsvRoyaltyRow[]) => {
    processedRows: number;
    skippedDuplicates: number;
    queuedUnmatched: number;
    totalDroppedUsd: number;
    creditedWallets: number;
  };
  resolveUnmatchedIsrcRow: (entryId: string, releaseId: string) => void;
  dismissUnmatchedIsrcRow: (entryId: string) => void;
  pendingSplitClaims: PendingSplitClaim[];
  updateArtistProfile: (
    artistId: string,
    updates: Partial<ArtistAccount>
  ) => void;
  resetWorkspaceData: () => void;
  navigateToUpload: () => void;

  // Smart Links routing
  smartLinkSlug: string | null;
  navigateToSmartLink: (slug: string) => void;
  closeSmartLink: () => void;

  // Artist Support & Rating Hub
  supportHubOpen: boolean;
  supportHubTab: 'support' | 'rate';
  supportHubCategory: SupportDepartment;
  openSupportHub: (
    tab?: 'support' | 'rate',
    category?: SupportDepartment
  ) => void;
  closeSupportHub: () => void;
  supportTickets: SupportTicket[];
  platformRatings: ArtistPlatformRating[];
  submitSupportTicket: (payload: {
    name: string;
    email: string;
    category: SupportDepartment;
    releaseIdentifier?: string;
    message: string;
  }) => SupportTicket | null;
  updateSupportTicketStatus: (
    ticketId: string,
    status: SupportTicketStatus,
    adminNote?: string
  ) => void;
  submitPlatformRating: (payload: {
    authorName: string;
    authorEmail?: string;
    roleLabel?: string;
    rating: number;
    feedback: string;
  }) => boolean;

  // B2B Distribution API Connector & Webhook Monitor
  b2bConfig: B2BConnectorConfig;
  b2bDispatchLogs: B2BDispatchLogEntry[];
  b2bWebhookEvents: B2BWebhookEvent[];
  updateB2BConfig: (patch: Partial<B2BConnectorConfig>) => boolean;
  triggerB2BRelayTest: (
    releaseId: string,
    targetStores?: DSPName[]
  ) => B2BDispatchLogEntry | null;
  updateB2BDispatchStatus: (
    dispatchId: string,
    nextStatus: B2BDispatchStatus
  ) => void;
  simulateB2BWebhookEvent: (payload: {
    eventType: B2BWebhookEventType;
    releaseId: string;
    targetStores?: DSPName[];
    failureReason?: string;
  }) => B2BWebhookEvent | null;
  clearB2BLogs: () => void;
}

const StoreContext = createContext<StoreContextValue | null>(null);

export const StoreProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [activeView, setActiveView] = useState<AppView>('landing');
  const [artistTab, setArtistTab] = useState<ArtistTab>('overview');
  const [currency, setCurrency] = useState<CurrencyCode>(() =>
    safeLoad(STORAGE_KEYS.CURRENCY, 'USD')
  );

  const [users, setUsers] = useState<UserAccount[]>(() =>
    safeLoad(STORAGE_KEYS.USERS, [])
  );
  const [sessionUserId, setSessionUserId] = useState<string | null>(() =>
    safeLoad(STORAGE_KEYS.SESSION_USER_ID, null)
  );
  const [artists, setArtists] = useState<ArtistAccount[]>(() =>
    safeLoad(STORAGE_KEYS.ARTISTS, INITIAL_ARTISTS)
  );
  const [artistProfiles, setArtistProfiles] = useState<ArtistProfile[]>(() =>
    safeLoad(STORAGE_KEYS.PROFILES, INITIAL_PROFILES)
  );
  const [releases, setReleases] = useState<Release[]>(() =>
    safeLoad(STORAGE_KEYS.RELEASES, INITIAL_RELEASES)
  );
  const [transactions, setTransactions] = useState<RoyaltyTransaction[]>(() =>
    safeLoad(STORAGE_KEYS.TRANSACTIONS, INITIAL_TRANSACTIONS)
  );
  const [pendingSplitClaims, setPendingSplitClaims] = useState<
    PendingSplitClaim[]
  >(() => safeLoad(STORAGE_KEYS.PENDING_SPLIT_CLAIMS, []));
  const [importedDsrKeys, setImportedDsrKeys] = useState<string[]>(() =>
    safeLoad(STORAGE_KEYS.IMPORTED_DSR_KEYS, [])
  );
  const [unmatchedIsrcQueue, setUnmatchedIsrcQueue] = useState<
    UnmatchedIsrcEntry[]
  >(() => safeLoad(STORAGE_KEYS.UNMATCHED_ISRC_QUEUE, []));
  const [invoices, setInvoices] = useState<BillingInvoice[]>(() =>
    safeLoad(STORAGE_KEYS.INVOICES, INITIAL_INVOICES)
  );
  const [tickets, setTickets] = useState<ReleaseTicket[]>(() =>
    safeLoad(STORAGE_KEYS.TICKETS, INITIAL_TICKETS)
  );
  const [supportTickets, setSupportTickets] = useState<SupportTicket[]>(() =>
    safeLoad(STORAGE_KEYS.SUPPORT_TICKETS, [])
  );
  const [platformRatings, setPlatformRatings] = useState<
    ArtistPlatformRating[]
  >(() => safeLoad(STORAGE_KEYS.PLATFORM_RATINGS, []));
  const [verificationRequests, setVerificationRequests] = useState<
    VerificationRequest[]
  >(() => safeLoad(STORAGE_KEYS.VERIFICATION_REQUESTS, []));
  const [b2bConfig, setB2bConfig] = useState<B2BConnectorConfig>(() => {
    const defaultWebhook =
      typeof window !== 'undefined'
        ? `${window.location.origin}/api/webhooks/b2b-dsp`
        : 'https://api.pbonefldistribution.com/api/webhooks/b2b-dsp';
    return safeLoad(STORAGE_KEYS.B2B_CONFIG, {
      adapter: 'LabelGrid REST API (v1)',
      environment: 'Sandbox',
      relayEndpointUrl: 'https://api.pbonefldistribution.com/v1/dispatch',
      webhookCallbackUrl: defaultWebhook,
    });
  });
  const [b2bDispatchLogs, setB2bDispatchLogs] = useState<
    B2BDispatchLogEntry[]
  >(() => safeLoad(STORAGE_KEYS.B2B_DISPATCH_LOGS, []));
  const [b2bWebhookEvents, setB2bWebhookEvents] = useState<B2BWebhookEvent[]>(
    () => safeLoad(STORAGE_KEYS.B2B_WEBHOOK_EVENTS, [])
  );
  const [paymentConfig, setPaymentConfig] = useState<PaymentGatewayConfig>(() =>
    normalizePaymentConfig(
      safeLoad<Partial<PaymentGatewayConfig> | null>(
        STORAGE_KEYS.PAYMENT_CONFIG,
        INITIAL_PAYMENT_CONFIG
      )
    )
  );
  const [bankTransferSubmissions, setBankTransferSubmissions] = useState<
    BankTransferSubmission[]
  >(() => safeLoad(STORAGE_KEYS.BANK_TRANSFERS, []));

  const [supportHubOpen, setSupportHubOpen] = useState(false);
  const [supportHubTab, setSupportHubTab] = useState<'support' | 'rate'>(
    'support'
  );
  const [supportHubCategory, setSupportHubCategory] =
    useState<SupportDepartment>('General Support');

  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<
    'login' | 'signup' | 'onboarding'
  >('login');
  const [promptProfileCreation, setPromptProfileCreation] = useState(false);
  const [checkoutPlan, setCheckoutPlan] = useState<PlanTier | null>(null);
  const [pendingCheckoutPlan, setPendingCheckoutPlan] =
    useState<PlanTier | null>(null);
  const [smartLinkSlug, setSmartLinkSlug] = useState<string | null>(() =>
    parseSmartSlugFromPath()
  );
  const [importCatalogModalOpen, setImportCatalogModalOpen] = useState(false);
  const [claimProfileModal, setClaimProfileModal] = useState<{
    open: boolean;
    profileId: string | null;
    defaultArtistName?: string;
  }>({ open: false, profileId: null });
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  // Purge legacy v1/v2/v3 keys containing older demo/shared accounts or receipts
  useEffect(() => {
    try {
      ['v1', 'v2', 'v3'].forEach((ver) => {
        localStorage.removeItem(`pbonefl_users_${ver}`);
        localStorage.removeItem(`pbonefl_session_uid_${ver}`);
        localStorage.removeItem(`pbonefl_releases_${ver}`);
        localStorage.removeItem(`pbonefl_artists_${ver}`);
        localStorage.removeItem(`pbonefl_profiles_${ver}`);
        localStorage.removeItem(`pbonefl_transactions_${ver}`);
        localStorage.removeItem(`pbonefl_invoices_${ver}`);
        localStorage.removeItem(`pbonefl_tickets_${ver}`);
        localStorage.removeItem(`pbonefl_currency_${ver}`);
        localStorage.removeItem(`pbonefl_payment_cfg_${ver}`);
        localStorage.removeItem(`pbonefl_current_artist_${ver}`);
      });
    } catch {
      // Ignore storage access errors
    }
  }, []);

  // Listen to browser back/forward for /release/[slug]
  useEffect(() => {
    const onPopState = () => {
      setSmartLinkSlug(parseSmartSlugFromPath());
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => safeSave(STORAGE_KEYS.USERS, users), [users]);
  useEffect(
    () => safeSave(STORAGE_KEYS.SESSION_USER_ID, sessionUserId),
    [sessionUserId]
  );
  useEffect(() => safeSave(STORAGE_KEYS.ARTISTS, artists), [artists]);
  useEffect(
    () => safeSave(STORAGE_KEYS.PROFILES, artistProfiles),
    [artistProfiles]
  );
  useEffect(() => {
    const serializableReleases = releases.map((rel) => ({
      ...rel,
      tracks: rel.tracks.map((t) => ({
        ...t,
        audioUrl:
          t.audioUrl && t.audioUrl.startsWith('blob:') ? undefined : t.audioUrl,
      })),
    }));
    safeSave(STORAGE_KEYS.RELEASES, serializableReleases);
  }, [releases]);
  useEffect(
    () => safeSave(STORAGE_KEYS.TRANSACTIONS, transactions),
    [transactions]
  );
  useEffect(
    () => safeSave(STORAGE_KEYS.PENDING_SPLIT_CLAIMS, pendingSplitClaims),
    [pendingSplitClaims]
  );
  useEffect(
    () => safeSave(STORAGE_KEYS.IMPORTED_DSR_KEYS, importedDsrKeys),
    [importedDsrKeys]
  );
  useEffect(
    () => safeSave(STORAGE_KEYS.UNMATCHED_ISRC_QUEUE, unmatchedIsrcQueue),
    [unmatchedIsrcQueue]
  );
  useEffect(() => safeSave(STORAGE_KEYS.INVOICES, invoices), [invoices]);
  useEffect(() => safeSave(STORAGE_KEYS.TICKETS, tickets), [tickets]);
  useEffect(
    () => safeSave(STORAGE_KEYS.SUPPORT_TICKETS, supportTickets),
    [supportTickets]
  );
  useEffect(
    () => safeSave(STORAGE_KEYS.PLATFORM_RATINGS, platformRatings),
    [platformRatings]
  );
  useEffect(
    () => safeSave(STORAGE_KEYS.VERIFICATION_REQUESTS, verificationRequests),
    [verificationRequests]
  );
  useEffect(() => safeSave(STORAGE_KEYS.B2B_CONFIG, b2bConfig), [b2bConfig]);
  useEffect(
    () => safeSave(STORAGE_KEYS.B2B_DISPATCH_LOGS, b2bDispatchLogs),
    [b2bDispatchLogs]
  );
  useEffect(
    () => safeSave(STORAGE_KEYS.B2B_WEBHOOK_EVENTS, b2bWebhookEvents),
    [b2bWebhookEvents]
  );
  useEffect(() => safeSave(STORAGE_KEYS.CURRENCY, currency), [currency]);
  useEffect(
    () => safeSave(STORAGE_KEYS.PAYMENT_CONFIG, paymentConfig),
    [paymentConfig]
  );
  useEffect(
    () => safeSave(STORAGE_KEYS.BANK_TRANSFERS, bankTransferSubmissions),
    [bankTransferSubmissions]
  );

  const currentUser = users.find((u) => u.id === sessionUserId) ?? null;
  const currentArtist =
    artists.find((a) => a.id === sessionUserId) ?? null;

  const addToast = (toast: Omit<ToastMessage, 'id'>) => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev, { ...toast, id }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  };

  const dismissToast = (id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  const openAuthModal = (
    mode: 'login' | 'signup' | 'onboarding' = 'login'
  ) => {
    setAuthModalMode(mode);
    setAuthModalOpen(true);
  };

  const closeAuthModal = () => {
    setAuthModalOpen(false);
    setPendingCheckoutPlan(null);
  };

  const ensureArtistAccountForUser = (user: UserAccount) => {
    const emailLower = user.email.trim().toLowerCase();
    const handleLower = (user.username || '').trim().toLowerCase();
    const matchingClaims = pendingSplitClaims.filter(
      (c) =>
        c.recipientRef === emailLower ||
        (handleLower && c.recipientRef.replace(/^@/, '') === handleLower)
    );
    const claimCents = matchingClaims.reduce(
      (sum, c) => sum + Math.round(c.amountUsd * 100),
      0
    );
    const claimUsd = Number((claimCents / 100).toFixed(2));

    setArtists((prev) => {
      const existing = prev.find((a) => a.id === user.id);
      if (existing) {
        if (claimCents <= 0) return prev;
        return prev.map((a) =>
          a.id === user.id
            ? {
                ...a,
                availableBalance: Number(
                  (a.availableBalance + claimUsd).toFixed(2)
                ),
                lifetimeEarnings: Number(
                  (a.lifetimeEarnings + claimUsd).toFixed(2)
                ),
              }
            : a
        );
      }
      const newArtist: ArtistAccount = {
        id: user.id,
        name: user.username || user.displayName || user.fullLegalName,
        labelName: 'Independent',
        email: user.email,
        primaryGenre: 'Afrobeats / African',
        secondaryGenre: '',
        plan: null,
        subscriptionStatus: 'Inactive',
        availableBalance: claimUsd,
        pendingBalance: 0,
        lifetimeEarnings: claimUsd,
        payoutMethod: 'Bank Wire (ACH/SWIFT)',
        payoutDestination: '',
        taxVerified: false,
        bio: '',
      };
      return [...prev, newArtist];
    });

    if (matchingClaims.length > 0) {
      const claimIds = new Set(matchingClaims.map((c) => c.id));
      const settledTxs: RoyaltyTransaction[] = matchingClaims.map((c) => ({
        id: makeUniqueId('tx'),
        artistId: user.id,
        date: new Date().toISOString().slice(0, 10),
        timestamp: new Date().toISOString(),
        type: 'Split Payout',
        description: `Claimed Collaborator Split · ${c.releaseTitle} (${c.isrc}) · ${c.role} (${c.splitPercentage}% of $${c.grossAmountUsd.toFixed(2)})`,
        reference: c.reference,
        amount: c.amountUsd,
        grossAmount: c.grossAmountUsd,
        releaseId: c.releaseId,
        releaseTitle: c.releaseTitle,
        isrc: c.isrc,
        collaboratorName: c.collaboratorName,
        collaboratorEmail: user.email,
        role: c.role,
        splitPercentage: c.splitPercentage,
        status: 'Completed',
      }));
      setTransactions((prev) => [...settledTxs, ...prev]);
      setPendingSplitClaims((prev) => prev.filter((c) => !claimIds.has(c.id)));
    }
  };

  const guideUserAfterAuth = (userId: string) => {
    if (pendingCheckoutPlan) {
      setCheckoutPlan(pendingCheckoutPlan);
      setPendingCheckoutPlan(null);
      return;
    }
    const hasProfiles = artistProfiles.some((p) => p.ownerUserId === userId);
    if (!hasProfiles) {
      setActiveView('artist');
      setArtistTab('profiles');
      setPromptProfileCreation(true);
    }
  };

  const registerUser = async (payload: {
    email: string;
    password: string;
    fullLegalName: string;
    username: string;
    dateOfBirth: string;
    gender: GenderOption;
    country: string;
    phoneNumber?: string;
  }): Promise<boolean> => {
    const normalizedEmail = payload.email.trim().toLowerCase();
    const legalName = payload.fullLegalName.trim();
    const cleanUsername = payload.username.trim();
    const cleanCountry = payload.country.trim();

    if (!normalizedEmail || !payload.password || payload.password.length < 6) {
      addToast({
        title: 'Invalid Email or Password',
        description: 'Enter a valid email and a password of at least 6 characters.',
        variant: 'warning',
      });
      return false;
    }
    if (legalName.length < 2 || cleanUsername.length < 2) {
      addToast({
        title: 'Account Details Required',
        description:
          'Enter both your Full Legal Name and Display / Account Username.',
        variant: 'warning',
      });
      return false;
    }
    const dobCheck = validateAgeFromDob(payload.dateOfBirth);
    if (!dobCheck.valid) {
      addToast({
        title: 'Invalid Date of Birth',
        description: dobCheck.error,
        variant: 'warning',
      });
      return false;
    }
    if (!payload.gender || !cleanCountry) {
      addToast({
        title: 'Required Information Missing',
        description: 'Select your Gender and Country / Region to continue.',
        variant: 'warning',
      });
      return false;
    }
    if (users.some((u) => u.email.toLowerCase() === normalizedEmail)) {
      addToast({
        title: 'Account Already Exists',
        description: 'Please sign in with your existing password.',
        variant: 'warning',
      });
      return false;
    }

    const id = makeUniqueId('usr');
    const hash = await hashPassword(payload.password, id);
    const newUser: UserAccount = {
      id,
      email: normalizedEmail,
      displayName: cleanUsername,
      fullLegalName: legalName,
      username: cleanUsername,
      dateOfBirth: payload.dateOfBirth,
      gender: payload.gender,
      country: cleanCountry,
      phoneNumber: payload.phoneNumber?.trim() || '',
      profileCompleted: true,
      passwordHash: hash,
      authProvider: 'email',
      createdAt: new Date().toISOString().slice(0, 10),
    };

    setUsers((prev) => [...prev, newUser]);
    ensureArtistAccountForUser(newUser);
    setSessionUserId(newUser.id);
    setAuthModalOpen(false);

    addToast({
      title: 'Artist Account Created',
      description: `Welcome ${cleanUsername}. Next step: create your first Artist Profile.`,
      variant: 'success',
    });

    guideUserAfterAuth(newUser.id);
    return true;
  };

  const loginUser = async (
    email: string,
    password: string
  ): Promise<boolean> => {
    const normalizedEmail = email.trim().toLowerCase();
    const found = users.find((u) => u.email.toLowerCase() === normalizedEmail);
    if (!found) {
      addToast({
        title: 'Account Not Found',
        description: 'No artist account matches that email. Create an account first.',
        variant: 'error',
      });
      return false;
    }
    if (found.authProvider === 'google') {
      addToast({
        title: 'Google Account Detected',
        description: 'Use "Continue with Google" for this email address.',
        variant: 'info',
      });
      return false;
    }

    const hash = await hashPassword(password, found.id);
    if (hash !== found.passwordHash) {
      addToast({
        title: 'Incorrect Password',
        description: 'Please verify your password and try again.',
        variant: 'error',
      });
      return false;
    }

    ensureArtistAccountForUser(found);
    setSessionUserId(found.id);

    if (!found.profileCompleted) {
      setAuthModalMode('onboarding');
      addToast({
        title: 'Complete Account Details',
        description: 'Fill in your legal distribution details to continue.',
        variant: 'info',
      });
      return true;
    }

    setAuthModalOpen(false);
    addToast({
      title: 'Signed In',
      description: `Welcome back, ${found.username || found.displayName}.`,
      variant: 'success',
    });

    guideUserAfterAuth(found.id);
    return true;
  };

  const googleSignIn = (
    email: string,
    displayName: string
  ): 'completed' | 'needs_onboarding' | 'error' => {
    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail || !normalizedEmail.includes('@')) {
      addToast({
        title: 'Valid Google Email Required',
        description: 'Enter a valid Google email address.',
        variant: 'warning',
      });
      return 'error';
    }

    let existing = users.find((u) => u.email.toLowerCase() === normalizedEmail);
    if (!existing) {
      const fallbackName = displayName.trim() || normalizedEmail.split('@')[0];
      existing = {
        id: makeUniqueId('usr'),
        email: normalizedEmail,
        displayName: fallbackName,
        fullLegalName: displayName.trim() || '',
        username: fallbackName,
        dateOfBirth: '',
        gender: '',
        country: '',
        phoneNumber: '',
        profileCompleted: false,
        passwordHash: '',
        authProvider: 'google',
        createdAt: new Date().toISOString().slice(0, 10),
      };
      setUsers((prev) => [...prev, existing!]);
    }

    ensureArtistAccountForUser(existing);
    setSessionUserId(existing.id);

    if (!existing.profileCompleted) {
      setAuthModalMode('onboarding');
      addToast({
        title: 'Google Sign-In Connected',
        description:
          'Complete your legal distribution account details to continue.',
        variant: 'info',
      });
      return 'needs_onboarding';
    }

    setAuthModalOpen(false);
    addToast({
      title: 'Signed In with Google',
      description: `Authenticated as ${existing.email}.`,
      variant: 'success',
    });

    guideUserAfterAuth(existing.id);
    return 'completed';
  };

  const completeAccountOnboarding = (payload: {
    fullLegalName: string;
    username: string;
    dateOfBirth: string;
    gender: GenderOption;
    country: string;
    phoneNumber?: string;
  }): boolean => {
    if (!currentUser) return false;
    const legalName = payload.fullLegalName.trim();
    const cleanUsername = payload.username.trim();
    const cleanCountry = payload.country.trim();

    if (legalName.length < 2 || cleanUsername.length < 2) {
      addToast({
        title: 'Account Details Required',
        description:
          'Enter both your Full Legal Name and Display / Account Username.',
        variant: 'warning',
      });
      return false;
    }
    const dobCheck = validateAgeFromDob(payload.dateOfBirth);
    if (!dobCheck.valid) {
      addToast({
        title: 'Invalid Date of Birth',
        description: dobCheck.error,
        variant: 'warning',
      });
      return false;
    }
    if (!payload.gender || !cleanCountry) {
      addToast({
        title: 'Required Information Missing',
        description: 'Select your Gender and Country / Region to continue.',
        variant: 'warning',
      });
      return false;
    }

    const uid = currentUser.id;
    setUsers((prev) =>
      prev.map((u) =>
        u.id === uid
          ? {
              ...u,
              displayName: cleanUsername,
              username: cleanUsername,
              fullLegalName: legalName,
              dateOfBirth: payload.dateOfBirth,
              gender: payload.gender,
              country: cleanCountry,
              phoneNumber: payload.phoneNumber?.trim() || '',
              profileCompleted: true,
            }
          : u
      )
    );
    setArtists((prev) =>
      prev.map((a) =>
        a.id === uid
          ? {
              ...a,
              name: cleanUsername,
            }
          : a
      )
    );
    setAuthModalOpen(false);

    addToast({
      title: 'Account Details Saved',
      description: `Welcome ${cleanUsername}. Create your first Artist Profile to link store pages.`,
      variant: 'success',
    });

    guideUserAfterAuth(uid);
    return true;
  };

  const updateUserAccount = (updates: {
    fullLegalName: string;
    username: string;
    dateOfBirth: string;
    gender: GenderOption;
    country: string;
    phoneNumber?: string;
  }): boolean => {
    if (!currentUser) return false;
    const legalName = updates.fullLegalName.trim();
    const cleanUsername = updates.username.trim();
    const cleanCountry = updates.country.trim();

    if (legalName.length < 2 || cleanUsername.length < 2) {
      addToast({
        title: 'Invalid Account Name',
        description: 'Full Legal Name and Username must be at least 2 characters.',
        variant: 'warning',
      });
      return false;
    }
    const dobCheck = validateAgeFromDob(updates.dateOfBirth);
    if (!dobCheck.valid) {
      addToast({
        title: 'Invalid Date of Birth',
        description: dobCheck.error,
        variant: 'warning',
      });
      return false;
    }
    if (!updates.gender || !cleanCountry) {
      addToast({
        title: 'Missing Required Fields',
        description: 'Select Gender and Country / Region.',
        variant: 'warning',
      });
      return false;
    }

    const uid = currentUser.id;
    setUsers((prev) =>
      prev.map((u) =>
        u.id === uid
          ? {
              ...u,
              displayName: cleanUsername,
              username: cleanUsername,
              fullLegalName: legalName,
              dateOfBirth: updates.dateOfBirth,
              gender: updates.gender,
              country: cleanCountry,
              phoneNumber: updates.phoneNumber?.trim() || '',
              profileCompleted: true,
            }
          : u
      )
    );
    return true;
  };

  const logoutUser = () => {
    setSessionUserId(null);
    setPromptProfileCreation(false);
    addToast({
      title: 'Signed Out',
      description: 'You have signed out of your artist session.',
      variant: 'info',
    });
  };

  // Checkout & Plan Gating
  const openCheckoutModal = (plan: PlanTier) => {
    setCheckoutPlan(plan);
  };

  const closeCheckoutModal = () => setCheckoutPlan(null);

  const requireAuthForCheckout = (
    plan: PlanTier,
    mode: 'login' | 'signup' = 'signup'
  ) => {
    setPendingCheckoutPlan(plan);
    setCheckoutPlan(null);
    setAuthModalMode(mode);
    setAuthModalOpen(true);
    addToast({
      title: 'Artist Account Required',
      description: `Sign in or create your artist account to complete ${plan} activation.`,
      variant: 'info',
    });
  };

  const completeCheckout = (
    plan: PlanTier,
    gateway: PaymentGateway,
    channel: string,
    verifiedReference: string
  ) => {
    const cleanRef = verifiedReference.trim();
    if (!currentUser || !cleanRef) {
      addToast({
        title: 'Payment Verification Required',
        description:
          'Sign in and provide a verified transaction reference to activate a plan.',
        variant: 'error',
      });
      return;
    }

    const planDef = PLAN_DEFINITIONS.find((p) => p.tier === plan)!;
    const convertedAmount = convertUsdToCurrency(planDef.priceUsd, currency);
    const today = new Date();
    const nextYear = new Date(today);
    nextYear.setFullYear(nextYear.getFullYear() + 1);

    setArtists((prev) =>
      prev.map((a) =>
        a.id === currentUser.id
          ? {
              ...a,
              plan,
              subscriptionStatus: 'Active',
              subscriptionActivatedAt: today.toISOString().slice(0, 10),
              subscriptionExpiresAt: nextYear.toISOString().slice(0, 10),
            }
          : a
      )
    );

    const invoice: BillingInvoice = {
      id: makeUniqueId('inv'),
      invoiceNumber: `INV-PB-${Math.floor(100000 + Math.random() * 899999)}`,
      artistId: currentUser.id,
      artistEmail: currentUser.email,
      plan,
      gateway,
      currency,
      amount: convertedAmount,
      amountUsd: planDef.priceUsd,
      paymentChannel: channel,
      paymentReference: cleanRef,
      date: today.toISOString().slice(0, 10),
      status: 'Paid',
    };

    setInvoices((prev) => [invoice, ...prev]);
    setCheckoutPlan(null);

    addToast({
      title: `${plan} Plan Activated`,
      description: `Verified payment ${cleanRef} recorded under ${currentUser.email}.`,
      variant: 'success',
    });
  };

  const submitBankTransferConfirmation = (payload: {
    plan: PlanTier;
    payerCountry: PayerRegionOption;
    currency: CurrencyCode;
    receivingRegion: ReceivingBankRegionKey;
    senderName: string;
    transferReference: string;
    receiptFileName?: string;
    receiptDataUrl?: string;
  }): BankTransferSubmission | null => {
    if (!currentUser || !currentArtist) {
      requireAuthForCheckout(payload.plan, 'signup');
      return null;
    }

    const cleanSender = payload.senderName.trim();
    const cleanRef = payload.transferReference.trim();
    if (cleanSender.length < 2 || cleanRef.length < 4) {
      addToast({
        title: 'Transfer Details Required',
        description:
          'Enter the Sender Name and your Bank Transfer Reference / Session ID.',
        variant: 'warning',
      });
      return null;
    }

    const normalizedCfg = normalizePaymentConfig(paymentConfig);
    const bankInfo = normalizedCfg.receivingBanks?.[payload.receivingRegion];
    if (!bankInfo || !bankInfo.enabled) {
      addToast({
        title: 'Receiving Bank Account Disabled',
        description:
          'Direct bank transfer for this region is currently unavailable. Choose another region or pay by card.',
        variant: 'warning',
      });
      return null;
    }

    const planDef = PLAN_DEFINITIONS.find((p) => p.tier === payload.plan)!;
    const convertedAmount = convertUsdToCurrency(
      planDef.priceUsd,
      payload.currency
    );

    const submission: BankTransferSubmission = {
      id: makeUniqueId('btr'),
      artistId: currentUser.id,
      artistEmail: currentUser.email,
      artistName:
        currentUser.fullLegalName || currentArtist.name || cleanSender,
      plan: payload.plan,
      payerCountry: payload.payerCountry,
      currency: payload.currency,
      amount: convertedAmount,
      amountUsd: planDef.priceUsd,
      receivingRegion: payload.receivingRegion,
      receivingBankName: bankInfo.bankName,
      receivingAccountNumber:
        bankInfo.iban || bankInfo.accountNumber || '',
      senderName: cleanSender,
      transferReference: cleanRef,
      receiptFileName: payload.receiptFileName,
      receiptDataUrl: payload.receiptDataUrl,
      status: 'Pending Transfer Verification',
      createdAt: new Date().toISOString(),
    };

    setBankTransferSubmissions((prev) => [submission, ...prev]);
    setCheckoutPlan(null);

    addToast({
      title: 'Transfer Submitted for Verification',
      description: `Reference ${cleanRef} logged under Pending Transfer Verification. Your ${payload.plan} plan will activate once confirmed.`,
      variant: 'success',
    });

    return submission;
  };

  const approveBankTransferSubmission = (
    transferId: string,
    adminNote?: string
  ) => {
    const target = bankTransferSubmissions.find((t) => t.id === transferId);
    if (!target || target.status === 'Approved') return;

    const today = new Date();
    const nextYear = new Date(today);
    nextYear.setFullYear(nextYear.getFullYear() + 1);
    const reviewedAt = today.toISOString();

    setBankTransferSubmissions((prev) =>
      prev.map((t) =>
        t.id === transferId
          ? {
              ...t,
              status: 'Approved',
              adminNote: adminNote?.trim() || t.adminNote,
              reviewedAt,
            }
          : t
      )
    );

    setArtists((prev) =>
      prev.map((a) =>
        a.id === target.artistId
          ? {
              ...a,
              plan: target.plan,
              subscriptionStatus: 'Active',
              subscriptionActivatedAt: today.toISOString().slice(0, 10),
              subscriptionExpiresAt: nextYear.toISOString().slice(0, 10),
            }
          : a
      )
    );

    const invoice: BillingInvoice = {
      id: makeUniqueId('inv'),
      invoiceNumber: `INV-PB-${Math.floor(100000 + Math.random() * 899999)}`,
      artistId: target.artistId,
      artistEmail: target.artistEmail,
      plan: target.plan,
      gateway: 'Bank Transfer',
      currency: target.currency,
      amount: target.amount,
      amountUsd: target.amountUsd,
      paymentChannel: `Direct Bank Transfer (${target.receivingRegion} · ${target.receivingBankName})`,
      paymentReference: target.transferReference,
      date: today.toISOString().slice(0, 10),
      status: 'Paid',
    };

    setInvoices((prev) => [invoice, ...prev]);

    addToast({
      title: `Transfer Approved · ${target.plan} Activated`,
      description: `${target.artistName} (${target.artistEmail}) is now active.`,
      variant: 'success',
    });
  };

  const rejectBankTransferSubmission = (
    transferId: string,
    adminNote?: string
  ) => {
    const target = bankTransferSubmissions.find((t) => t.id === transferId);
    if (!target) return;
    const reviewedAt = new Date().toISOString();
    setBankTransferSubmissions((prev) =>
      prev.map((t) =>
        t.id === transferId
          ? {
              ...t,
              status: 'Rejected',
              adminNote:
                adminNote?.trim() ||
                'Transfer reference could not be matched in the receiving bank statement.',
              reviewedAt,
            }
          : t
      )
    );
    addToast({
      title: 'Bank Transfer Marked Rejected',
      description: `Reference ${target.transferReference} declined.`,
      variant: 'warning',
    });
  };

  const updatePaymentConfig = (cfg: PaymentGatewayConfig) => {
    const normalized = normalizePaymentConfig(cfg);
    setPaymentConfig(normalized);
    addToast({
      title: 'Payment Gateways & Receiving Banks Saved',
      description: `Mode: ${
        normalized.checkoutMode === 'Live'
          ? 'Live Production'
          : 'Test / Sandbox'
      } · Checkout bank details updated live.`,
      variant: 'success',
    });
  };

  // Artist Profiles CRUD
  const createArtistProfile = (
    profile: Omit<ArtistProfile, 'id' | 'ownerUserId' | 'createdAt'>
  ): boolean => {
    if (!currentArtist) return false;
    const myProfiles = artistProfiles.filter(
      (p) => p.ownerUserId === currentArtist.id
    );
    const maxAllowed = getMaxProfilesForPlan(currentArtist.plan);
    if (myProfiles.length >= maxAllowed) {
      addToast({
        title: 'Artist Profile Limit Reached',
        description: `Your ${currentArtist.plan || 'current'} plan supports up to ${maxAllowed} profile(s). Upgrade your plan to add more.`,
        variant: 'warning',
      });
      return false;
    }

    const newProfile: ArtistProfile = {
      ...profile,
      id: `prof-${Date.now().toString(36)}`,
      ownerUserId: currentArtist.id,
      createdAt: new Date().toISOString().slice(0, 10),
    };
    setArtistProfiles((prev) => [newProfile, ...prev]);
    setPromptProfileCreation(false);
    addToast({
      title: 'Artist Profile Created',
      description: `"${newProfile.stageName}" is now available in the Release Uploader.`,
      variant: 'success',
    });
    return true;
  };

  const updateArtistProfileItem = (
    id: string,
    updates: Partial<ArtistProfile>
  ) => {
    if (!currentUser) return;
    setArtistProfiles((prev) =>
      prev.map((p) =>
        p.id === id && p.ownerUserId === currentUser.id
          ? { ...p, ...updates }
          : p
      )
    );
    addToast({
      title: 'Artist Profile Updated',
      description: 'Stage details and DSP mapping links saved.',
      variant: 'success',
    });
  };

  const deleteArtistProfileItem = (id: string) => {
    if (!currentUser) return;
    setArtistProfiles((prev) =>
      prev.filter((p) => !(p.id === id && p.ownerUserId === currentUser.id))
    );
    addToast({
      title: 'Artist Profile Deleted',
      variant: 'info',
    });
  };

  const requestDspVerification = (
    profileId: string,
    platform: DspVerificationPlatform,
    note?: string
  ) => {
    if (!currentUser) return;
    const labels: Record<DspVerificationPlatform, string> = {
      spotify: 'Spotify for Artists',
      appleMusic: 'Apple Music for Artists',
      audiomack: 'Audiomack Creators',
      boomplay: 'Boomplay Artist Portal',
    };
    setArtistProfiles((prev) =>
      prev.map((p) =>
        p.id === profileId && p.ownerUserId === currentUser.id
          ? {
              ...p,
              dspVerification: {
                ...p.dspVerification,
                [platform]: 'Claim Submitted',
                requestedAt: new Date().toISOString().slice(0, 10),
                mappingNote: note?.trim() || p.dspVerification?.mappingNote,
              },
            }
          : p
      )
    );
    addToast({
      title: `${labels[platform]} Claim Submitted`,
      description:
        'Status saved to your profile and queued in the Admin Panel for tracking.',
      variant: 'success',
    });
  };

  const setArtistDspClaimStatus = (
    profileId: string,
    platform: DspVerificationPlatform,
    status: DspVerificationStatus,
    mappingNote?: string
  ) => {
    if (!currentUser) return;
    const labels: Record<DspVerificationPlatform, string> = {
      spotify: 'Spotify for Artists',
      appleMusic: 'Apple Music for Artists',
      audiomack: 'Audiomack Creators',
      boomplay: 'Boomplay Artist Portal',
    };
    setArtistProfiles((prev) =>
      prev.map((p) =>
        p.id === profileId && p.ownerUserId === currentUser.id
          ? {
              ...p,
              dspVerification: {
                ...p.dspVerification,
                [platform]: status,
                requestedAt:
                  status === 'Claim Submitted'
                    ? new Date().toISOString().slice(0, 10)
                    : p.dspVerification?.requestedAt,
                mappingNote:
                  mappingNote !== undefined
                    ? mappingNote.trim() || undefined
                    : p.dspVerification?.mappingNote,
              },
            }
          : p
      )
    );
    addToast({
      title: `${labels[platform]} Status: ${status}`,
      variant: status === 'Verified / Connected' ? 'success' : 'info',
    });
  };

  const saveDspMappingNote = (profileId: string, mappingNote: string) => {
    if (!currentUser) return;
    setArtistProfiles((prev) =>
      prev.map((p) =>
        p.id === profileId && p.ownerUserId === currentUser.id
          ? {
              ...p,
              dspVerification: {
                ...p.dspVerification,
                mappingNote: mappingNote.trim() || undefined,
                requestedAt:
                  p.dspVerification?.requestedAt ||
                  new Date().toISOString().slice(0, 10),
              },
            }
          : p
      )
    );
    addToast({
      title: 'Profile-Mapping Note Saved',
      description:
        'Your separation / mapping note is logged on your profile and visible to the Admin team.',
      variant: 'success',
    });
  };

  const updateProfileDspVerification = (
    profileId: string,
    platform: DspVerificationPlatform,
    status: DspVerificationStatus,
    note?: string
  ) => {
    setArtistProfiles((prev) =>
      prev.map((p) =>
        p.id === profileId
          ? {
              ...p,
              dspVerification: {
                ...p.dspVerification,
                [platform]: status,
                note:
                  note !== undefined
                    ? note.trim() || undefined
                    : p.dspVerification?.note,
              },
            }
          : p
      )
    );
    addToast({
      title: `DSP Verification Updated (${status})`,
      variant: status === 'Verified / Connected' ? 'success' : 'info',
    });
  };

  const enrichSplitsAndAudit = (
    splits: CollaboratorSplit[],
    releaseOwnerId: string,
    isLocked?: boolean
  ): CollaboratorSplit[] =>
    splits.map((sp, idx) => {
      const matched = resolveCollaboratorWalletAccount(
        sp,
        idx === 0 && sp.role === 'Primary Artist',
        releaseOwnerId,
        artists,
        users
      );
      const confirmationStatus: SplitConfirmationStatus =
        resolveSplitConfirmationStatus(sp, matched, isLocked);
      return { ...sp, confirmationStatus };
    });

  const buildSplitAuditEntry = (
    action: SplitAuditLogEntry['action'],
    actorName: string,
    actorEmail: string,
    splits: CollaboratorSplit[],
    summary?: string
  ): SplitAuditLogEntry => ({
    id: makeUniqueId('saudit'),
    timestamp: new Date().toISOString(),
    actorName: actorName || 'Account Owner',
    actorEmail: actorEmail || '',
    action,
    summary:
      summary ||
      splits
        .map((s) => `${s.name || s.role} (${s.role}: ${s.percentage}%)`)
        .join(' · '),
    splitsSnapshot: splits.map((s) => ({
      name: s.name,
      email: s.email,
      role: s.role,
      percentage: s.percentage,
      compositionPercentage: s.compositionPercentage,
      confirmationStatus: s.confirmationStatus,
    })),
  });

  // Release Submission with Plan Gating
  const submitRelease = (releaseInput: Omit<Release, 'slug'>): boolean => {
    if (!currentArtist || currentArtist.subscriptionStatus !== 'Active') {
      addToast({
        title: 'Active Plan Required',
        description: 'Activate a distribution plan before submitting releases.',
        variant: 'warning',
      });
      openCheckoutModal('Starter Artist');
      return false;
    }

    const releaseTitleCheck = validateDspTitleStyle(releaseInput.title);
    if (!releaseTitleCheck.valid) {
      addToast({
        title: 'Clean Release Title Required',
        description: releaseTitleCheck.errorMessage,
        variant: 'warning',
      });
      return false;
    }

    for (const track of releaseInput.tracks || []) {
      const trackCheck = validateDspTitleStyle(track.title);
      if (!trackCheck.valid) {
        addToast({
          title: `Clean Track Title Required (${track.title || 'Track'})`,
          description: trackCheck.errorMessage,
          variant: 'warning',
        });
        return false;
      }
    }

    const entitlements = getPlanEntitlements(currentArtist);
    const lockedLabelName = entitlements.canCustomRecordLabel
      ? releaseInput.recordLabel?.trim() ||
        releaseInput.primaryArtist ||
        currentArtist.name
      : releaseInput.primaryArtist || currentArtist.name;
    const lockedYear =
      releaseInput.pLine?.match(/\b(19|20)\d{2}\b/)?.[0] ||
      (releaseInput.releaseDate ? releaseInput.releaseDate.slice(0, 4) : '') ||
      String(new Date().getFullYear());

    const enforcedTracks = (releaseInput.tracks || []).map((t) =>
      entitlements.canSyncedLyricsAndFullCredits
        ? t
        : {
            ...t,
            syncedLyrics: '',
            coProducers: undefined,
            mixingEngineer: undefined,
            masteringEngineer: undefined,
            proSociety: undefined,
            publisherName: undefined,
            ipiNumber: undefined,
            isniNumber: undefined,
            iswc: undefined,
          }
    );

    const rawSplits = entitlements.canRoyaltySplits
      ? releaseInput.splits || []
      : [
          {
            id: `spl-${Date.now()}-primary`,
            name: releaseInput.primaryArtist || currentArtist.name,
            email: currentUser?.email || currentArtist.email,
            role: 'Primary Artist' as const,
            percentage: 100,
          },
        ];

    const baseSlug = slugifyReleaseTitle(releaseInput.title);
    const uniqueSlug = releases.some((r) => r.slug === baseSlug)
      ? `${baseSlug}-${Date.now().toString(36).slice(-4)}`
      : baseSlug;

    const enrichedSplits = enrichSplitsAndAudit(
      rawSplits,
      releaseInput.artistId,
      false
    );
    const initialAudit = buildSplitAuditEntry(
      'Initialized',
      currentUser?.fullLegalName || currentArtist.name,
      currentUser?.email || currentArtist.email,
      enrichedSplits,
      `Initial split agreement recorded (${enrichedSplits.length} collaborator${enrichedSplits.length === 1 ? '' : 's'}).`
    );

    const release: Release = {
      ...releaseInput,
      recordLabel: lockedLabelName,
      pLine: `℗ ${lockedYear} ${lockedLabelName}`.trim(),
      tracks: enforcedTracks,
      youtubeContentId: entitlements.canContentIdAndTikTok
        ? Boolean(releaseInput.youtubeContentId)
        : false,
      socialMonetization: entitlements.canContentIdAndTikTok
        ? Boolean(releaseInput.socialMonetization)
        : false,
      splits: enrichedSplits,
      splitAuditLog:
        releaseInput.splitAuditLog && releaseInput.splitAuditLog.length > 0
          ? releaseInput.splitAuditLog
          : [initialAudit],
      splitsLockedAfterPayout: false,
      aiTrainingOptIn: Boolean(releaseInput.aiTrainingOptIn),
      slug: uniqueSlug,
    };

    setReleases((prev) => [release, ...prev]);
    addToast({
      title: 'Release Submitted for Distribution',
      description: `"${release.title}" is now In Review with Smart Link /release/${release.slug}.`,
      variant: 'success',
    });
    return true;
  };

  const updateReleaseStatus = (
    releaseId: string,
    status: ReleaseStatus,
    feedbackNote?: string
  ) => {
    setReleases((prev) =>
      prev.map((rel) => {
        if (rel.id !== releaseId) return rel;
        return {
          ...rel,
          status,
          feedbackNote: feedbackNote?.trim() ? feedbackNote.trim() : undefined,
        };
      })
    );
    addToast({
      title: `Release Status: ${status}`,
      description: feedbackNote ? 'Moderation note updated.' : undefined,
      variant: status === 'Action Required' ? 'warning' : 'success',
    });
  };

  const bulkUpdateReleaseStatus = (
    releaseIds: string[],
    status: ReleaseStatus,
    feedbackNote?: string
  ) => {
    if (releaseIds.length === 0) return;
    const idSet = new Set(releaseIds);
    const nowIso = new Date().toISOString();
    setReleases((prev) =>
      prev.map((rel) => {
        if (!idSet.has(rel.id)) return rel;
        let nextDeliveries = rel.storeDeliveries;
        if (status === 'Live' && rel.storeDeliveries) {
          nextDeliveries = { ...rel.storeDeliveries };
          for (const store of Object.keys(nextDeliveries)) {
            if (nextDeliveries[store].status !== 'Taken Down') {
              nextDeliveries[store] = {
                ...nextDeliveries[store],
                status: 'Live',
                updatedAt: nowIso,
              };
            }
          }
        }
        return {
          ...rel,
          status,
          storeDeliveries: nextDeliveries,
          feedbackNote:
            feedbackNote?.trim()
              ? feedbackNote.trim()
              : status === 'Approved' || status === 'Live'
                ? undefined
                : rel.feedbackNote,
        };
      })
    );
    addToast({
      title: `Bulk Moderation: ${releaseIds.length} Release(s) → ${status}`,
      description: 'Selected catalog items updated in one batch.',
      variant: status === 'Action Required' ? 'warning' : 'success',
    });
  };

  const updateReleaseAdminDelivery = (
    releaseId: string,
    payload: {
      status: ReleaseStatus;
      upc: string;
      trackIsrcs: Record<string, string>;
      dspLinks: DSPLiveLinks;
      feedbackNote?: string;
    }
  ) => {
    const cleanLinks: DSPLiveLinks = {
      spotify: sanitizeExternalUrl(payload.dspLinks.spotify) || undefined,
      appleMusic: sanitizeExternalUrl(payload.dspLinks.appleMusic) || undefined,
      boomplay: sanitizeExternalUrl(payload.dspLinks.boomplay) || undefined,
      audiomack: sanitizeExternalUrl(payload.dspLinks.audiomack) || undefined,
      youtubeMusic:
        sanitizeExternalUrl(payload.dspLinks.youtubeMusic) || undefined,
    };

    setReleases((prev) =>
      prev.map((rel) => {
        if (rel.id !== releaseId) return rel;
        return {
          ...rel,
          status: payload.status,
          upc: payload.upc.trim() || rel.upc,
          tracks: rel.tracks.map((trk) => ({
            ...trk,
            isrc: payload.trackIsrcs[trk.id]?.trim() || trk.isrc,
          })),
          dspLinks: cleanLinks,
          feedbackNote: payload.feedbackNote?.trim()
            ? payload.feedbackNote.trim()
            : undefined,
        };
      })
    );

    addToast({
      title: `Release Updated (${payload.status})`,
      description:
        payload.status === 'Live'
          ? 'Store links activated on the Smart Link page and artist dashboard.'
          : 'Catalog identifiers and delivery metadata saved.',
      variant: payload.status === 'Action Required' ? 'warning' : 'success',
    });
  };

  const deliverReleaseToStores = (
    releaseId: string,
    targetStores?: DSPName[]
  ) => {
    const target = releases.find((r) => r.id === releaseId);
    if (!target) return;
    const batchId = generateDeliveryBatchId();
    const nowIso = new Date().toISOString();
    const currentMap = getReleaseStoreDeliveries(target, tickets);
    const storesToDeliver = new Set(
      targetStores && targetStores.length > 0 ? targetStores : target.stores
    );

    let updatedCount = 0;
    const nextDeliveries: Record<string, StoreDeliveryRecord> = { ...currentMap };

    for (const store of target.stores) {
      const prevRec = currentMap[store] || {
        store,
        status: 'Queued' as StoreDeliveryStatus,
        updatedAt: nowIso,
      };
      if (
        storesToDeliver.has(store) &&
        (prevRec.status === 'Queued' ||
          prevRec.status === 'Delivering' ||
          prevRec.status === 'Taken Down')
      ) {
        nextDeliveries[store] = {
          store,
          status: 'Delivered',
          updatedAt: nowIso,
          deliveredAt: nowIso,
          batchId,
        };
        updatedCount += 1;
      } else {
        nextDeliveries[store] = prevRec;
      }
    }

    const nextReleaseStatus: ReleaseStatus =
      target.status === 'Live' ? 'Live' : 'Processing';

    setReleases((prev) =>
      prev.map((rel) =>
        rel.id === releaseId
          ? {
              ...rel,
              status: nextReleaseStatus,
              storeDeliveries: nextDeliveries,
              lastDeliveryBatchId: batchId,
              lastDeliveredAt: nowIso,
            }
          : rel
      )
    );

    addToast({
      title: `Dispatched to ${updatedCount > 0 ? updatedCount : target.stores.length} Store(s)`,
      description: `Batch ${batchId} · Per-store status set to Delivered.`,
      variant: 'success',
    });
  };

  const updateStoreDeliveryStatus = (
    releaseId: string,
    storeName: DSPName,
    nextStatus: StoreDeliveryStatus
  ) => {
    const target = releases.find((r) => r.id === releaseId);
    if (!target) return;
    const nowIso = new Date().toISOString();
    const currentMap = getReleaseStoreDeliveries(target, tickets);
    const existing = currentMap[storeName];
    const batchId =
      existing?.batchId ||
      target.lastDeliveryBatchId ||
      generateDeliveryBatchId();

    const nextDeliveries: Record<string, StoreDeliveryRecord> = {
      ...currentMap,
      [storeName]: {
        store: storeName,
        status: nextStatus,
        updatedAt: nowIso,
        deliveredAt:
          nextStatus === 'Delivered' || nextStatus === 'Live'
            ? existing?.deliveredAt || nowIso
            : existing?.deliveredAt,
        batchId:
          nextStatus === 'Delivered' || nextStatus === 'Live'
            ? batchId
            : existing?.batchId,
      },
    };

    const allStatuses = Object.values(nextDeliveries).map((r) => r.status);
    let nextReleaseStatus = target.status;
    if (
      allStatuses.length > 0 &&
      allStatuses.every((st) => st === 'Taken Down')
    ) {
      nextReleaseStatus = 'Taken Down';
    } else if (
      nextStatus === 'Live' &&
      (target.status === 'In Review' ||
        target.status === 'Approved' ||
        target.status === 'Processing')
    ) {
      nextReleaseStatus = 'Live';
    }

    setReleases((prev) =>
      prev.map((rel) =>
        rel.id === releaseId
          ? {
              ...rel,
              status: nextReleaseStatus,
              storeDeliveries: nextDeliveries,
              lastDeliveryBatchId:
                nextStatus === 'Delivered' || nextStatus === 'Live'
                  ? rel.lastDeliveryBatchId || batchId
                  : rel.lastDeliveryBatchId,
              lastDeliveredAt:
                nextStatus === 'Delivered' || nextStatus === 'Live'
                  ? rel.lastDeliveredAt || nowIso
                  : rel.lastDeliveredAt,
            }
          : rel
      )
    );

    addToast({
      title: `${storeName}: ${nextStatus}`,
      variant:
        nextStatus === 'Live' || nextStatus === 'Delivered'
          ? 'success'
          : nextStatus === 'Taken Down'
            ? 'warning'
            : 'info',
    });
  };

  const markDeliveredStoresLive = (releaseId: string) => {
    const target = releases.find((r) => r.id === releaseId);
    if (!target) return;
    const nowIso = new Date().toISOString();
    const currentMap = getReleaseStoreDeliveries(target, tickets);
    const nextDeliveries: Record<string, StoreDeliveryRecord> = {};
    let promoted = 0;

    for (const store of target.stores) {
      const rec = currentMap[store];
      if (rec && (rec.status === 'Delivered' || rec.status === 'Delivering')) {
        nextDeliveries[store] = {
          ...rec,
          status: 'Live',
          updatedAt: nowIso,
          deliveredAt: rec.deliveredAt || nowIso,
        };
        promoted += 1;
      } else if (rec) {
        nextDeliveries[store] = rec;
      }
    }

    setReleases((prev) =>
      prev.map((rel) =>
        rel.id === releaseId
          ? {
              ...rel,
              status: 'Live',
              storeDeliveries: nextDeliveries,
            }
          : rel
      )
    );

    addToast({
      title: `${promoted > 0 ? promoted : target.stores.length} Store(s) Marked Live`,
      description: `"${target.title}" is now Live.`,
      variant: 'success',
    });
  };

  const deleteRelease = (releaseId: string) => {
    if (!currentUser) return;
    setReleases((prev) =>
      prev.filter((r) => !(r.id === releaseId && r.artistId === currentUser.id))
    );
    addToast({
      title: 'Release Removed',
      description: 'The release has been removed from your catalog.',
      variant: 'info',
    });
  };

  const resubmitRelease = (releaseId: string) => {
    if (!currentUser) return;
    setReleases((prev) =>
      prev.map((r) =>
        r.id === releaseId && r.artistId === currentUser.id
          ? { ...r, status: 'In Review', feedbackNote: undefined }
          : r
      )
    );
    addToast({
      title: 'Release Resubmitted',
      description: 'Status changed back to In Review.',
      variant: 'success',
    });
  };

  const toggleReleaseLegacy = (releaseId: string, enabled: boolean) => {
    if (!currentUser) return;
    setReleases((prev) =>
      prev.map((r) =>
        r.id === releaseId && r.artistId === currentUser.id
          ? { ...r, leaveALegacy: enabled }
          : r
      )
    );
    addToast({
      title: enabled
        ? 'Leave a Legacy Enabled'
        : 'Leave a Legacy Removed',
      description: enabled
        ? 'This release is marked Legacy Protected for perpetual store presence.'
        : 'Perpetual store protection turned off for this release.',
      variant: enabled ? 'success' : 'info',
    });
  };

  const toggleReleaseSyncLicensing = (releaseId: string, enabled: boolean) => {
    if (!currentUser) return;
    setReleases((prev) =>
      prev.map((r) =>
        r.id === releaseId && r.artistId === currentUser.id
          ? { ...r, syncLicensing: enabled }
          : r
      )
    );
    addToast({
      title: enabled
        ? 'Sync Licensing Representation Enabled'
        : 'Sync Licensing Representation Off',
      description: enabled
        ? 'Eligible for TV, film, gaming, and commercial sync placement pitches.'
        : 'Sync licensing representation turned off for this release.',
      variant: enabled ? 'success' : 'info',
    });
  };

  const updateReleaseMonetization = (
    releaseId: string,
    payload: { youtubeContentId: boolean; socialMonetization: boolean }
  ) => {
    if (!currentUser || !currentArtist) return;
    const entitlements = getPlanEntitlements(currentArtist);
    if (
      (payload.youtubeContentId || payload.socialMonetization) &&
      !entitlements.canContentIdAndTikTok
    ) {
      addToast({
        title: 'Pro Label Plan Required',
        description:
          'YouTube Content ID and TikTok / Reels monetization unlock on Pro Label and Enterprise.',
        variant: 'warning',
      });
      openCheckoutModal('Pro Label');
      return;
    }
    setReleases((prev) =>
      prev.map((r) =>
        r.id === releaseId && r.artistId === currentUser.id
          ? {
              ...r,
              youtubeContentId: payload.youtubeContentId,
              socialMonetization: payload.socialMonetization,
            }
          : r
      )
    );
    addToast({
      title: payload.youtubeContentId
        ? 'YouTube Content ID Activated'
        : 'Content ID & Social Monetization Updated',
      description: payload.youtubeContentId
        ? 'UGC claims enabled for YouTube Content ID, Shorts, TikTok, and Reels.'
        : 'YouTube Content ID is currently Off for this release.',
      variant: 'success',
    });
  };

  const openImportCatalogModal = () => {
    setArtistTab('releases');
    setImportCatalogModalOpen(true);
  };

  const closeImportCatalogModal = () => {
    setImportCatalogModalOpen(false);
  };

  const openClaimProfileModal = (opts?: {
    profileId?: string | null;
    defaultArtistName?: string;
  }) => {
    setClaimProfileModal({
      open: true,
      profileId: opts?.profileId ?? null,
      defaultArtistName: opts?.defaultArtistName,
    });
  };

  const closeClaimProfileModal = () => {
    setClaimProfileModal({ open: false, profileId: null });
  };

  // Takedown & Metadata Edit Requests
  const submitReleaseTicket = (
    releaseId: string,
    type: ReleaseEditOrTakedownType | ReleaseTicket['type'],
    details: string
  ) => {
    const rel = releases.find((r) => r.id === releaseId);
    if (!rel || !currentArtist) return;

    const ticket: ReleaseTicket = {
      id: `tkt-${Date.now().toString(36)}`,
      releaseId: rel.id,
      releaseTitle: rel.title,
      artistId: currentArtist.id,
      artistName: rel.primaryArtist,
      type,
      details: details.trim(),
      status: 'Open',
      createdAt: new Date().toISOString().slice(0, 10),
    };

    setTickets((prev) => [ticket, ...prev]);

    if (type === 'Full Release Takedown' || type === 'Takedown') {
      const nowIso = new Date().toISOString();
      const currentMap = getReleaseStoreDeliveries(rel, tickets);
      const nextDeliveries: Record<string, StoreDeliveryRecord> = {};
      for (const store of rel.stores) {
        const rec = currentMap[store];
        nextDeliveries[store] =
          rec && rec.status !== 'Taken Down'
            ? { ...rec, status: 'Takedown Requested', updatedAt: nowIso }
            : rec;
      }
      setReleases((prev) =>
        prev.map((r) =>
          r.id === releaseId ? { ...r, storeDeliveries: nextDeliveries } : r
        )
      );
    }

    addToast({
      title: `${type} Request Submitted`,
      description: 'Request sent to the Pending Requests queue for processing.',
      variant: 'success',
    });
  };

  const resolveReleaseTicket = (
    ticketId: string,
    status: ReleaseTicketStatus,
    adminResponse: string,
    applyTakedown = false
  ) => {
    const target = tickets.find((t) => t.id === ticketId);
    setTickets((prev) =>
      prev.map((t) =>
        t.id === ticketId
          ? {
              ...t,
              status,
              adminResponse: adminResponse.trim() || undefined,
              updatedAt: new Date().toISOString().slice(0, 10),
            }
          : t
      )
    );

    const isApprovalOrComplete =
      status === 'Completed' || status === 'Resolved' || status === 'Approved';

    if (target && applyTakedown && isApprovalOrComplete) {
      const nowIso = new Date().toISOString();
      setReleases((prev) =>
        prev.map((r) => {
          if (r.id !== target.releaseId) return r;
          const currentMap = getReleaseStoreDeliveries(r, tickets);
          const nextDeliveries: Record<string, StoreDeliveryRecord> = {};
          for (const store of r.stores) {
            const rec = currentMap[store];
            nextDeliveries[store] = {
              ...(rec || { store }),
              store,
              status: 'Taken Down',
              updatedAt: nowIso,
            };
          }
          // Preserve UPC and track ISRCs intact while marking all stores Taken Down
          return {
            ...r,
            status: 'Taken Down',
            storeDeliveries: nextDeliveries,
            feedbackNote:
              adminResponse.trim() || 'Taken down per artist request.',
          };
        })
      );
    } else if (
      target &&
      (target.type === 'Takedown' || target.type === 'Full Release Takedown') &&
      status === 'Declined'
    ) {
      const nowIso = new Date().toISOString();
      setReleases((prev) =>
        prev.map((r) => {
          if (r.id !== target.releaseId) return r;
          const currentMap = getReleaseStoreDeliveries(r, tickets);
          const nextDeliveries: Record<string, StoreDeliveryRecord> = {};
          const fallbackSt: StoreDeliveryStatus =
            r.status === 'Live' ? 'Live' : 'Delivered';
          for (const store of r.stores) {
            const rec = currentMap[store];
            nextDeliveries[store] =
              rec && rec.status === 'Takedown Requested'
                ? { ...rec, status: fallbackSt, updatedAt: nowIso }
                : rec;
          }
          return { ...r, storeDeliveries: nextDeliveries };
        })
      );
    }

    addToast({
      title: `Request Marked ${status}`,
      variant: isApprovalOrComplete ? 'success' : 'info',
    });
  };

  // Profile Verification & YouTube OAC Requests
  const submitVerificationRequest = (
    req: Omit<VerificationRequest, 'id' | 'createdAt' | 'status'>
  ) => {
    const newReq: VerificationRequest = {
      id: `vr-${Date.now().toString(36)}`,
      ...req,
      status: 'Pending Review',
      createdAt: new Date().toISOString().slice(0, 10),
    };

    setVerificationRequests((prev) => [newReq, ...prev]);

    // Sync state onto the corresponding artist profile
    if (req.platform === 'YouTube Official Artist Channel (OAC)') {
      setArtistProfiles((prev) =>
        prev.map((p) =>
          p.id === req.profileId
            ? {
                ...p,
                youtubeOac: {
                  topicChannelUrl: req.topicChannelUrl || '',
                  personalChannelUrl: req.personalChannelUrl || '',
                  status: 'Pending Review',
                  submittedAt: new Date().toISOString().slice(0, 10),
                },
              }
            : p
        )
      );
    } else if (req.platform === 'Spotify for Artists') {
      setArtistProfiles((prev) =>
        prev.map((p) =>
          p.id === req.profileId
            ? {
                ...p,
                dspVerification: {
                  ...p.dspVerification,
                  spotify: 'Claim Submitted',
                  requestedAt: new Date().toISOString().slice(0, 10),
                },
              }
            : p
        )
      );
    } else if (req.platform === 'Apple Music for Artists') {
      setArtistProfiles((prev) =>
        prev.map((p) =>
          p.id === req.profileId
            ? {
                ...p,
                dspVerification: {
                  ...p.dspVerification,
                  appleMusic: 'Claim Submitted',
                  requestedAt: new Date().toISOString().slice(0, 10),
                },
              }
            : p
        )
      );
    }

    addToast({
      title: `${req.platform} Request Submitted`,
      description: 'Your verification request has been queued for admin review.',
      variant: 'success',
    });
  };

  const updateVerificationRequestStatus = (
    id: string,
    status: VerificationRequestStatus,
    adminNote?: string
  ) => {
    const target = verificationRequests.find((v) => v.id === id);
    setVerificationRequests((prev) =>
      prev.map((v) =>
        v.id === id
          ? {
              ...v,
              status,
              adminNote: adminNote?.trim() || v.adminNote,
              updatedAt: new Date().toISOString().slice(0, 10),
            }
          : v
      )
    );

    if (target) {
      const isApproved =
        status === 'Approved' || status === 'Resolved' || status === 'Verified';

      if (target.platform === 'YouTube Official Artist Channel (OAC)') {
        setArtistProfiles((prev) =>
          prev.map((p) =>
            p.id === target.profileId
              ? {
                  ...p,
                  youtubeOac: {
                    topicChannelUrl: target.topicChannelUrl || '',
                    personalChannelUrl: target.personalChannelUrl || '',
                    status: isApproved ? 'Verified' : status,
                    adminNote: adminNote?.trim(),
                    submittedAt: target.createdAt,
                  },
                }
              : p
          )
        );
      } else if (target.platform === 'Spotify for Artists') {
        setArtistProfiles((prev) =>
          prev.map((p) =>
            p.id === target.profileId
              ? {
                  ...p,
                  dspVerification: {
                    ...p.dspVerification,
                    spotify: isApproved
                      ? 'Verified / Connected'
                      : status === 'Declined'
                        ? 'Not Started'
                        : 'Claim Submitted',
                  },
                }
              : p
          )
        );
      } else if (target.platform === 'Apple Music for Artists') {
        setArtistProfiles((prev) =>
          prev.map((p) =>
            p.id === target.profileId
              ? {
                  ...p,
                  dspVerification: {
                    ...p.dspVerification,
                    appleMusic: isApproved
                      ? 'Verified / Connected'
                      : status === 'Declined'
                        ? 'Not Started'
                        : 'Claim Submitted',
                  },
                }
              : p
          )
        );
      }
    }

    addToast({
      title: 'Verification Request Updated',
      description: `Request marked as ${status}.`,
      variant: 'info',
    });
  };

  const withdrawFunds = (
    artistId: string,
    amount: number,
    method: ArtistAccount['payoutMethod'],
    destination: string
  ): boolean => {
    const target = artists.find((a) => a.id === artistId);
    if (!target) return false;
    const entitlements = getPlanEntitlements(target);
    if (
      (method === 'Bank Wire (ACH/SWIFT)' || method === 'Wise Transfer') &&
      !entitlements.canWireAndWisePayouts
    ) {
      addToast({
        title: 'Enterprise Plan Required',
        description:
          'Multi-currency Bank Wire (ACH/SWIFT) and Wise Transfer payouts are exclusive to Enterprise accounts.',
        variant: 'warning',
      });
      openCheckoutModal('Enterprise');
      return false;
    }

    if (amount <= 0 || amount > target.availableBalance) {
      addToast({
        title: 'Withdrawal Unavailable',
        description:
          target.availableBalance <= 0
            ? 'Available balance is $0.00.'
            : 'Enter a valid amount within your available balance.',
        variant: 'error',
      });
      return false;
    }

    setArtists((prev) =>
      prev.map((a) =>
        a.id === artistId
          ? {
              ...a,
              availableBalance: Number((a.availableBalance - amount).toFixed(2)),
            }
          : a
      )
    );

    const tx: RoyaltyTransaction = {
      id: `tx-${Date.now()}`,
      artistId,
      date: new Date().toISOString().slice(0, 10),
      type: 'Withdrawal',
      description: `${method} to ${destination}`,
      reference: `WDR-${Math.floor(100000 + Math.random() * 899999)}`,
      amount: -Number(amount.toFixed(2)),
      status: 'Processing',
    };
    setTransactions((prev) => [tx, ...prev]);

    addToast({
      title: 'Withdrawal Requested',
      description: `$${amount.toFixed(2)} queued via ${method}.`,
      variant: 'success',
    });
    return true;
  };

  const creditArtistRoyalty = (
    artistId: string,
    amount: number,
    note: string
  ) => {
    if (!Number.isFinite(amount) || amount === 0) return;

    setArtists((prev) =>
      prev.map((a) => {
        if (a.id !== artistId) return a;
        const nextAvail = Math.max(
          0,
          Number((a.availableBalance + amount).toFixed(2))
        );
        const nextLifetime =
          amount > 0
            ? Number((a.lifetimeEarnings + amount).toFixed(2))
            : a.lifetimeEarnings;
        return {
          ...a,
          availableBalance: nextAvail,
          lifetimeEarnings: nextLifetime,
        };
      })
    );

    const tx: RoyaltyTransaction = {
      id: `tx-${Date.now()}`,
      artistId,
      date: new Date().toISOString().slice(0, 10),
      type: amount >= 0 ? 'Admin Credit' : 'Adjustment',
      description: note.trim() || 'Admin Royalty Balance Adjustment',
      reference: `ADM-${Math.floor(100000 + Math.random() * 899999)}`,
      amount: Number(amount.toFixed(2)),
      status: 'Completed',
    };
    setTransactions((prev) => [tx, ...prev]);

    addToast({
      title: amount >= 0 ? 'Balance Credited' : 'Balance Adjusted',
      description: `${amount >= 0 ? '+' : '-'}$${Math.abs(amount).toFixed(2)} applied to artist account.`,
      variant: 'success',
    });
  };

  const updateReleaseSplits = (
    releaseId: string,
    nextSplits: CollaboratorSplit[]
  ): boolean => {
    const targetRelease = releases.find((r) => r.id === releaseId);
    if (
      activeView !== 'admin' &&
      currentArtist &&
      !getPlanEntitlements(currentArtist).canRoyaltySplits &&
      nextSplits.length > 1
    ) {
      addToast({
        title: 'Pro Label Plan Required',
        description:
          'Collaborator royalty split routing unlocks on Pro Label and Enterprise.',
        variant: 'warning',
      });
      openCheckoutModal('Pro Label');
      return false;
    }
    if (targetRelease?.splitsLockedAfterPayout) {
      addToast({
        title: 'Splits Locked After Payout',
        description:
          'This release has already received royalty disbursements. Submit a Metadata Edit ticket for formal accounting review.',
        variant: 'warning',
      });
      return false;
    }

    const total = getMasterSplitTotal(nextSplits);
    if (Math.abs(total - 100) >= 0.01) {
      addToast({
        title: 'Master Splits Must Equal 100%',
        description: `Current total is ${total}%. Auto-balance or adjust shares to 100%.`,
        variant: 'warning',
      });
      return false;
    }

    const ownerId = targetRelease?.artistId || currentUser?.id || '';
    const enrichedSplits = enrichSplitsAndAudit(nextSplits, ownerId, false);
    const auditEntry = buildSplitAuditEntry(
      'Updated',
      currentUser?.fullLegalName || currentArtist?.name || 'Admin / Artist',
      currentUser?.email || currentArtist?.email || '',
      enrichedSplits,
      `Splits updated: ${enrichedSplits
        .map((s) => `${s.name || s.role} (${s.percentage}%)`)
        .join(', ')}.`
    );

    setReleases((prev) =>
      prev.map((rel) =>
        rel.id === releaseId
          ? {
              ...rel,
              splits: enrichedSplits,
              splitAuditLog: [auditEntry, ...(rel.splitAuditLog || [])],
            }
          : rel
      )
    );
    addToast({
      title: 'Royalty Splits Saved',
      description: `Updated ${enrichedSplits.length} collaborator share(s) totaling 100% and recorded in audit trail.`,
      variant: 'success',
    });
    return true;
  };

  const processRoyaltyDropsBatch = (
    items: Array<{
      releaseId: string;
      amountUsd: number;
      isrc?: string;
      sourceLabel?: string;
      reference?: string;
      dedupKey?: string;
      reportingPeriod?: string;
    }>
  ) => {
    const nowIso = new Date().toISOString();
    const todayDate = nowIso.slice(0, 10);

    const walletCentsDelta = new Map<string, number>();
    const walletLifetimePositiveCentsDelta = new Map<string, number>();
    const releaseRevenueCentsDelta = new Map<string, number>();
    const impactedReleaseIds = new Set<string>();
    const recordedDedupKeys: string[] = [];
    const newTransactions: RoyaltyTransaction[] = [];
    const newPendingClaims: PendingSplitClaim[] = [];
    const creditedWalletIds = new Set<string>();
    let processedRows = 0;
    let totalDroppedCents = 0;

    items.forEach((item, batchIdx) => {
      const targetRelease = releases.find((r) => r.id === item.releaseId);
      if (!targetRelease || !Number.isFinite(item.amountUsd) || item.amountUsd === 0) {
        return;
      }

      const isAdjustment = item.amountUsd < 0;
      const ownerArtist = artists.find((a) => a.id === targetRelease.artistId);
      const { totalCents, totalUsd, allocations } = allocateRoyaltyCents(
        item.amountUsd,
        targetRelease.splits,
        targetRelease.primaryArtist,
        ownerArtist?.email || ''
      );
      if (totalCents === 0) return;

      processedRows += 1;
      totalDroppedCents += totalCents;
      impactedReleaseIds.add(targetRelease.id);
      if (item.dedupKey) {
        recordedDedupKeys.push(item.dedupKey);
      }
      releaseRevenueCentsDelta.set(
        targetRelease.id,
        (releaseRevenueCentsDelta.get(targetRelease.id) || 0) + totalCents
      );

      const resolvedIsrc =
        item.isrc?.trim() ||
        targetRelease.tracks[0]?.isrc ||
        targetRelease.upc ||
        'PENDING-ISRC';
      const baseRef =
        item.reference?.trim() ||
        `SPL-${todayDate.replace(/-/g, '')}-${Math.floor(100000 + Math.random() * 899999)}`;
      const sourceNote = item.sourceLabel?.trim() || 'Streaming Royalty Drop';
      const formattedGross =
        totalUsd < 0 ? `-$${Math.abs(totalUsd).toFixed(2)}` : `$${totalUsd.toFixed(2)}`;

      const breakdown: SplitAllocationBreakdownItem[] = [];
      const perRecipientTxs: Array<{
        artistId: string;
        tx: RoyaltyTransaction;
        isOwner: boolean;
      }> = [];

      allocations.forEach((alloc, allocIdx) => {
        if (alloc.amountCents === 0) return;
        const matchedAccount = resolveCollaboratorWalletAccount(
          alloc.split,
          allocIdx === 0 && alloc.split.role === 'Primary Artist',
          targetRelease.artistId,
          artists,
          users
        );

        const recipientEmailOrHandle = (
          alloc.split.email ||
          matchedAccount?.email ||
          ''
        )
          .trim()
          .toLowerCase();

        if (matchedAccount) {
          walletCentsDelta.set(
            matchedAccount.id,
            (walletCentsDelta.get(matchedAccount.id) || 0) + alloc.amountCents
          );
          if (alloc.amountCents > 0) {
            walletLifetimePositiveCentsDelta.set(
              matchedAccount.id,
              (walletLifetimePositiveCentsDelta.get(matchedAccount.id) || 0) +
                alloc.amountCents
            );
          }
          creditedWalletIds.add(matchedAccount.id);

          breakdown.push({
            collaboratorName: alloc.split.name || matchedAccount.name,
            collaboratorEmail: matchedAccount.email,
            role: alloc.split.role,
            splitPercentage: alloc.effectivePct,
            amountUsd: alloc.amountUsd,
            creditedArtistId: matchedAccount.id,
            claimStatus: 'Credited to Wallet',
          });

          perRecipientTxs.push({
            artistId: matchedAccount.id,
            isOwner: matchedAccount.id === targetRelease.artistId,
            tx: {
              id: makeUniqueId(`tx-${batchIdx}-${allocIdx}`),
              artistId: matchedAccount.id,
              date: todayDate,
              timestamp: nowIso,
              type: isAdjustment ? 'Adjustment' : 'Split Payout',
              description: `${isAdjustment ? 'DSR Adjustment · ' : ''}${sourceNote} · ${targetRelease.title} (${resolvedIsrc}) · ${alloc.split.role} (${alloc.effectivePct}% of ${formattedGross} gross)`,
              reference: `${baseRef}-${allocIdx + 1}`,
              amount: alloc.amountUsd,
              grossAmount: totalUsd,
              releaseId: targetRelease.id,
              releaseTitle: targetRelease.title,
              isrc: resolvedIsrc,
              collaboratorName: alloc.split.name || matchedAccount.name,
              collaboratorEmail: matchedAccount.email,
              role: alloc.split.role,
              splitPercentage: alloc.effectivePct,
              status: 'Completed',
            },
          });
        } else {
          breakdown.push({
            collaboratorName: alloc.split.name || 'Collaborator',
            collaboratorEmail: recipientEmailOrHandle || 'Unassigned',
            role: alloc.split.role,
            splitPercentage: alloc.effectivePct,
            amountUsd: alloc.amountUsd,
            claimStatus: 'Pending Collaborator Signup',
          });

          if (recipientEmailOrHandle && alloc.amountUsd > 0) {
            newPendingClaims.push({
              id: makeUniqueId(`claim-${batchIdx}-${allocIdx}`),
              recipientRef: recipientEmailOrHandle,
              collaboratorName: alloc.split.name || 'Collaborator',
              role: alloc.split.role,
              splitPercentage: alloc.effectivePct,
              amountUsd: alloc.amountUsd,
              grossAmountUsd: totalUsd,
              releaseId: targetRelease.id,
              releaseTitle: targetRelease.title,
              isrc: resolvedIsrc,
              reference: `${baseRef}-${allocIdx + 1}`,
              createdAt: todayDate,
              timestamp: nowIso,
            });
          }
        }
      });

      let ownerGotRow = false;
      perRecipientTxs.forEach((entry) => {
        if (entry.isOwner && !ownerGotRow) {
          ownerGotRow = true;
          newTransactions.push({
            ...entry.tx,
            splitBreakdown: breakdown,
          });
        } else {
          newTransactions.push(entry.tx);
        }
      });

      if (!ownerGotRow && breakdown.length > 0) {
        newTransactions.push({
          id: makeUniqueId(`tx-${batchIdx}-audit`),
          artistId: targetRelease.artistId,
          date: todayDate,
          timestamp: nowIso,
          type: isAdjustment ? 'Adjustment' : 'Split Payout',
          description: `${isAdjustment ? 'DSR Adjustment · ' : ''}${sourceNote} · ${targetRelease.title} (${resolvedIsrc}) · 100% routed to collaborators (${formattedGross} gross)`,
          reference: baseRef,
          amount: 0,
          grossAmount: totalUsd,
          releaseId: targetRelease.id,
          releaseTitle: targetRelease.title,
          isrc: resolvedIsrc,
          collaboratorName: targetRelease.primaryArtist,
          role: 'Primary Artist',
          splitPercentage: 0,
          splitBreakdown: breakdown,
          status: 'Completed',
        });
      }
    });

    if (processedRows === 0) {
      return {
        processedRows: 0,
        totalDroppedUsd: 0,
        creditedWallets: 0,
        pendingClaimsCount: 0,
      };
    }

    setArtists((prev) =>
      prev.map((a) => {
        const deltaCents = walletCentsDelta.get(a.id);
        if (!deltaCents) return a;
        const deltaUsd = Number((deltaCents / 100).toFixed(2));
        const posDeltaCents = walletLifetimePositiveCentsDelta.get(a.id) || 0;
        const posDeltaUsd = Number((posDeltaCents / 100).toFixed(2));
        return {
          ...a,
          availableBalance: Math.max(
            0,
            Number((a.availableBalance + deltaUsd).toFixed(2))
          ),
          lifetimeEarnings: Number(
            (a.lifetimeEarnings + posDeltaUsd).toFixed(2)
          ),
        };
      })
    );

    setReleases((prev) =>
      prev.map((rel) => {
        const revDeltaCents = releaseRevenueCentsDelta.get(rel.id);
        const isImpacted = impactedReleaseIds.has(rel.id);
        if (!revDeltaCents && !isImpacted) return rel;
        const revDeltaUsd = revDeltaCents
          ? Number((revDeltaCents / 100).toFixed(2))
          : 0;
        const lockedSplits = rel.splits.map((s) => ({
          ...s,
          confirmationStatus: 'Locked After Payout' as SplitConfirmationStatus,
        }));
        const shouldAppendLockAudit = !rel.splitsLockedAfterPayout;
        const lockAuditEntry = shouldAppendLockAudit
          ? buildSplitAuditEntry(
              'Locked After Payout',
              'PBONEFL Royalty Engine',
              'royalties@pbonefl.com',
              lockedSplits,
              `Splits automatically locked after royalty disbursement (${revDeltaUsd >= 0 ? `+$${revDeltaUsd.toFixed(2)}` : `-$${Math.abs(revDeltaUsd).toFixed(2)}`}).`
            )
          : null;
        return {
          ...rel,
          revenueUsd: Math.max(
            0,
            Number(((rel.revenueUsd || 0) + revDeltaUsd).toFixed(2))
          ),
          splitsLockedAfterPayout: true,
          splits: lockedSplits,
          splitAuditLog: lockAuditEntry
            ? [lockAuditEntry, ...(rel.splitAuditLog || [])]
            : rel.splitAuditLog,
        };
      })
    );

    if (recordedDedupKeys.length > 0) {
      setImportedDsrKeys((prev) =>
        Array.from(new Set([...prev, ...recordedDedupKeys]))
      );
    }

    if (newTransactions.length > 0) {
      setTransactions((prev) => [...newTransactions, ...prev]);
    }
    if (newPendingClaims.length > 0) {
      setPendingSplitClaims((prev) => [...newPendingClaims, ...prev]);
    }

    return {
      processedRows,
      totalDroppedUsd: Number((totalDroppedCents / 100).toFixed(2)),
      creditedWallets: creditedWalletIds.size,
      pendingClaimsCount: newPendingClaims.length,
    };
  };

  const dropReleaseRoyalty = (
    releaseId: string,
    grossUsd: number,
    opts?: { isrc?: string; sourceLabel?: string; reference?: string }
  ) => {
    const res = processRoyaltyDropsBatch([
      {
        releaseId,
        amountUsd: grossUsd,
        isrc: opts?.isrc,
        sourceLabel: opts?.sourceLabel,
        reference: opts?.reference,
      },
    ]);
    if (res.processedRows === 0) return null;
    addToast({
      title: `Dropped $${res.totalDroppedUsd.toFixed(2)} with Auto-Split`,
      description: `Credited ${res.creditedWallets} registered wallet(s)${
        res.pendingClaimsCount > 0
          ? ` and queued ${res.pendingClaimsCount} collaborator share(s) for signup.`
          : '.'
      }`,
      variant: 'success',
    });
    return {
      totalCreditedUsd: res.totalDroppedUsd,
      creditedAccounts: res.creditedWallets,
      pendingClaimsCount: res.pendingClaimsCount,
    };
  };

  const dropCsvRoyaltiesBatch = (
    items: Array<{
      releaseId: string;
      amountUsd: number;
      isrc?: string;
      sourceLabel?: string;
      reference?: string;
      dedupKey?: string;
      reportingPeriod?: string;
    }>
  ) => {
    const res = processRoyaltyDropsBatch(items);
    if (res.processedRows > 0) {
      addToast({
        title: `CSV Statement Processed ($${res.totalDroppedUsd.toFixed(2)})`,
        description: `${res.processedRows} statement row(s) auto-split across ${res.creditedWallets} collaborator wallet(s).`,
        variant: 'success',
      });
    }
    return {
      processedRows: res.processedRows,
      totalDroppedUsd: res.totalDroppedUsd,
      creditedWallets: res.creditedWallets,
    };
  };

  const reconcileCsvStatementRows = (rows: ParsedCsvRoyaltyRow[]) => {
    const duplicateRows = rows.filter((r) => r.isDuplicate);
    const nonDuplicateRows = rows.filter((r) => !r.isDuplicate);
    const matchedRows = nonDuplicateRows.filter((r) => Boolean(r.matchedRelease));
    const unmatchedRows = nonDuplicateRows.filter((r) => !r.matchedRelease);

    const existingDedupSet = new Set(importedDsrKeys);
    const queuedEntries: UnmatchedIsrcEntry[] = [];
    const nowIso = new Date().toISOString().slice(0, 10);

    unmatchedRows.forEach((row) => {
      if (existingDedupSet.has(row.dedupKey)) return;
      if (unmatchedIsrcQueue.some((q) => q.dedupKey === row.dedupKey)) return;
      queuedEntries.push({
        id: makeUniqueId('unmatched'),
        identifier: row.identifier,
        isrc: row.isrc,
        upc: row.upc,
        releaseTitle: row.releaseTitle,
        amountUsd: row.amountUsd,
        sourceLabel: row.sourceLabel,
        reportingPeriod: row.reportingPeriod,
        reference: row.reference,
        dedupKey: row.dedupKey,
        uploadedAt: nowIso,
      });
    });

    if (queuedEntries.length > 0) {
      setUnmatchedIsrcQueue((prev) => [...queuedEntries, ...prev]);
    }

    const res = processRoyaltyDropsBatch(
      matchedRows.map((row) => ({
        releaseId: row.matchedRelease!.id,
        amountUsd: row.amountUsd,
        isrc: row.isrc,
        sourceLabel: `${row.sourceLabel} (${row.reportingPeriod})`,
        reference: row.reference,
        dedupKey: row.dedupKey,
        reportingPeriod: row.reportingPeriod,
      }))
    );

    addToast({
      title: 'DSR Statement Reconciled',
      description: `Processed ${res.processedRows} matched row(s) (${res.totalDroppedUsd >= 0 ? `$${res.totalDroppedUsd.toFixed(2)}` : `-$${Math.abs(res.totalDroppedUsd).toFixed(2)}`})${duplicateRows.length > 0 ? `, skipped ${duplicateRows.length} duplicate(s)` : ''}${queuedEntries.length > 0 ? `, queued ${queuedEntries.length} unmatched ISRC/UPC row(s) for review` : ''}.`,
      variant: res.processedRows > 0 ? 'success' : 'info',
    });

    return {
      processedRows: res.processedRows,
      skippedDuplicates: duplicateRows.length,
      queuedUnmatched: queuedEntries.length,
      totalDroppedUsd: res.totalDroppedUsd,
      creditedWallets: res.creditedWallets,
    };
  };

  const resolveUnmatchedIsrcRow = (entryId: string, releaseId: string) => {
    const entry = unmatchedIsrcQueue.find((u) => u.id === entryId);
    const targetRelease = releases.find((r) => r.id === releaseId);
    if (!entry || !targetRelease) return;

    const res = processRoyaltyDropsBatch([
      {
        releaseId: targetRelease.id,
        amountUsd: entry.amountUsd,
        isrc: entry.isrc || targetRelease.tracks[0]?.isrc,
        sourceLabel: `${entry.sourceLabel} (${entry.reportingPeriod})`,
        reference: entry.reference,
        dedupKey: entry.dedupKey,
        reportingPeriod: entry.reportingPeriod,
      },
    ]);

    if (res.processedRows > 0) {
      setUnmatchedIsrcQueue((prev) => prev.filter((u) => u.id !== entryId));
      addToast({
        title: `Matched & Credited "${targetRelease.title}"`,
        description: `${entry.amountUsd >= 0 ? `$${entry.amountUsd.toFixed(2)}` : `-$${Math.abs(entry.amountUsd).toFixed(2)}`} reconciled from Unmatched ISRC queue.`,
        variant: 'success',
      });
    }
  };

  const dismissUnmatchedIsrcRow = (entryId: string) => {
    setUnmatchedIsrcQueue((prev) => prev.filter((u) => u.id !== entryId));
    addToast({
      title: 'Unmatched Row Dismissed',
      variant: 'info',
    });
  };

  const updateArtistProfile = (
    artistId: string,
    updates: Partial<ArtistAccount>
  ) => {
    setArtists((prev) =>
      prev.map((a) => {
        if (a.id !== artistId) return a;
        const entitlements = getPlanEntitlements(a);
        const sanitizedUpdates: Partial<ArtistAccount> = { ...updates };
        if (!entitlements.canCustomRecordLabel && 'labelName' in sanitizedUpdates) {
          sanitizedUpdates.labelName =
            sanitizedUpdates.name?.trim() || a.name;
        }
        if (
          !entitlements.canSubLabelsAndBulkModeration &&
          'subLabels' in sanitizedUpdates
        ) {
          delete sanitizedUpdates.subLabels;
        }
        return { ...a, ...sanitizedUpdates };
      })
    );
    addToast({
      title: 'Settings Saved',
      description: 'Account settings have been updated.',
      variant: 'success',
    });
  };

  const resetWorkspaceData = () => {
    if (!currentUser) return;
    const uid = currentUser.id;
    setReleases((prev) => prev.filter((r) => r.artistId !== uid));
    setTransactions((prev) => prev.filter((t) => t.artistId !== uid));
    setTickets((prev) => prev.filter((t) => t.artistId !== uid));
    setInvoices((prev) => prev.filter((inv) => inv.artistId !== uid));
    setArtistProfiles((prev) => prev.filter((p) => p.ownerUserId !== uid));
    setArtists((prev) =>
      prev.map((a) =>
        a.id === uid
          ? {
              ...a,
              plan: null,
              subscriptionStatus: 'Inactive',
              subscriptionActivatedAt: undefined,
              subscriptionExpiresAt: undefined,
              availableBalance: 0,
              pendingBalance: 0,
              lifetimeEarnings: 0,
            }
          : a
      )
    );
    addToast({
      title: 'Account Workspace Cleared',
      description: 'Releases, profiles, invoices, and balances reset to zero for this account.',
      variant: 'info',
    });
  };

  const navigateToUpload = () => {
    setSmartLinkSlug(null);
    if (window.location.pathname !== '/') {
      window.history.pushState({}, '', '/');
    }
    setActiveView('artist');
    setArtistTab('upload');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const navigateToSmartLink = (slug: string) => {
    const nextPath = `/release/${encodeURIComponent(slug)}`;
    window.history.pushState({}, '', nextPath);
    setSmartLinkSlug(slug);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const closeSmartLink = () => {
    window.history.pushState({}, '', '/');
    setSmartLinkSlug(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openSupportHub = (
    tab: 'support' | 'rate' = 'support',
    category?: SupportDepartment
  ) => {
    setSupportHubTab(tab);
    if (category) {
      setSupportHubCategory(category);
    }
    setSupportHubOpen(true);
  };

  const closeSupportHub = () => {
    setSupportHubOpen(false);
  };

  const submitSupportTicket = (payload: {
    name: string;
    email: string;
    category: SupportDepartment;
    releaseIdentifier?: string;
    message: string;
  }): SupportTicket | null => {
    const cleanName = payload.name.trim();
    const cleanEmail = payload.email.trim();
    const cleanMsg = payload.message.trim();
    if (!cleanName || !cleanEmail || !cleanMsg) {
      addToast({
        title: 'Missing Required Fields',
        description: 'Enter your name, email address, and support message.',
        variant: 'warning',
      });
      return null;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      addToast({
        title: 'Invalid Email Address',
        description: 'Enter a valid email address so support can reply.',
        variant: 'warning',
      });
      return null;
    }

    const newTicket: SupportTicket = {
      id: makeUniqueId('sup'),
      userId: currentUser?.id,
      name: cleanName,
      email: cleanEmail,
      category: payload.category,
      releaseIdentifier: payload.releaseIdentifier?.trim() || undefined,
      message: cleanMsg,
      status: 'Open',
      createdAt: new Date().toISOString(),
    };

    setSupportTickets((prev) => [newTicket, ...prev]);
    addToast({
      title: 'Support Ticket Submitted',
      description: `Ticket ${newTicket.id.slice(0, 12).toUpperCase()} routed to ${payload.category}.`,
      variant: 'success',
    });
    return newTicket;
  };

  const updateSupportTicketStatus = (
    ticketId: string,
    status: SupportTicketStatus,
    adminNote?: string
  ) => {
    setSupportTickets((prev) =>
      prev.map((t) =>
        t.id === ticketId
          ? {
              ...t,
              status,
              adminNote:
                adminNote !== undefined
                  ? adminNote.trim() || undefined
                  : t.adminNote,
              updatedAt: new Date().toISOString(),
            }
          : t
      )
    );
    addToast({
      title: `Ticket Marked ${status}`,
      description: 'Support ticket status updated in Admin Inbox.',
      variant: status === 'Resolved' ? 'success' : 'info',
    });
  };

  const submitPlatformRating = (payload: {
    authorName: string;
    authorEmail?: string;
    roleLabel?: string;
    rating: number;
    feedback: string;
  }): boolean => {
    const cleanName = payload.authorName.trim();
    const cleanFeedback = payload.feedback.trim();
    const clampedRating = Math.min(5, Math.max(1, Math.round(payload.rating)));
    if (!cleanName || !cleanFeedback) {
      addToast({
        title: 'Name & Review Required',
        description: 'Enter your name and feedback to submit your rating.',
        variant: 'warning',
      });
      return false;
    }

    const entry: ArtistPlatformRating = {
      id: makeUniqueId('rat'),
      userId: currentUser?.id,
      authorName: cleanName,
      authorEmail: payload.authorEmail?.trim() || currentUser?.email || undefined,
      roleLabel: payload.roleLabel?.trim() || undefined,
      verifiedArtist: Boolean(currentUser),
      rating: clampedRating,
      feedback: cleanFeedback,
      createdAt: new Date().toISOString(),
    };

    setPlatformRatings((prev) => [entry, ...prev]);
    addToast({
      title: `Thank You for Your ${clampedRating}-Star Rating`,
      description: 'Your verified feedback has been recorded.',
      variant: 'success',
    });
    return true;
  };

  const updateB2BConfig = (patch: Partial<B2BConnectorConfig>): boolean => {
    if (patch.relayEndpointUrl !== undefined) {
      const trimmed = patch.relayEndpointUrl.trim();
      const sanitized = sanitizeExternalUrl(trimmed);
      if (!sanitized) {
        addToast({
          title: 'Invalid Relay Endpoint URL',
          description: 'Enter a valid https:// backend relay endpoint URL.',
          variant: 'warning',
        });
        return false;
      }
      patch.relayEndpointUrl = sanitized;
    }
    if (patch.webhookCallbackUrl !== undefined) {
      const trimmedCb = patch.webhookCallbackUrl.trim();
      const sanitizedCb = sanitizeExternalUrl(trimmedCb);
      if (!sanitizedCb) {
        addToast({
          title: 'Invalid Webhook Callback URL',
          description: 'Enter a valid https:// webhook callback URL.',
          variant: 'warning',
        });
        return false;
      }
      patch.webhookCallbackUrl = sanitizedCb;
    }

    setB2bConfig((prev) => ({
      ...prev,
      ...patch,
      updatedAt: new Date().toISOString(),
    }));
    addToast({
      title: 'B2B Connector Configuration Updated',
      description: patch.environment
        ? `Environment switched to ${
            patch.environment === 'Live' ? 'Live Production' : 'Sandbox (Test Mode)'
          }.`
        : patch.adapter
          ? `Active adapter: ${patch.adapter}`
          : 'Relay and webhook callback settings saved.',
      variant: patch.environment === 'Live' ? 'warning' : 'success',
    });
    return true;
  };

  const triggerB2BRelayTest = (
    releaseId: string,
    targetStores?: DSPName[]
  ): B2BDispatchLogEntry | null => {
    const target = releases.find((r) => r.id === releaseId);
    if (!target) {
      addToast({
        title: 'Release Not Found',
        description: 'Select a valid release to build and inspect the dispatch payload.',
        variant: 'warning',
      });
      return null;
    }

    const endpoint =
      b2bConfig.adapter === 'Manual DDEX ERN 4.3 Package Export'
        ? 'local://ddex-ern-4.3-package-export'
        : b2bConfig.relayEndpointUrl.trim();

    if (
      b2bConfig.adapter !== 'Manual DDEX ERN 4.3 Package Export' &&
      !sanitizeExternalUrl(endpoint)
    ) {
      addToast({
        title: 'Valid Relay URL Required',
        description: 'Save a valid https:// Backend Relay Endpoint URL first.',
        variant: 'warning',
      });
      return null;
    }

    const batchId = generateDeliveryBatchId();
    const effectiveStores =
      targetStores && targetStores.length > 0 ? targetStores : target.stores;
    const payloadObj = buildB2BDispatchPayload({
      release: target,
      adapter: b2bConfig.adapter,
      environment: b2bConfig.environment,
      relayEndpointUrl: endpoint,
      batchId,
      targetStores: effectiveStores,
    });
    const payloadJson = JSON.stringify(payloadObj, null, 2);

    const status: B2BDispatchStatus =
      b2bConfig.adapter === 'Manual DDEX ERN 4.3 Package Export'
        ? 'Queued for Relay'
        : b2bConfig.environment === 'Sandbox'
          ? 'Sandbox Verified'
          : 'Queued for Relay';

    const entry: B2BDispatchLogEntry = {
      id: makeUniqueId('b2b'),
      releaseId: target.id,
      releaseTitle: target.title,
      upc: target.upc || 'Unassigned',
      adapter: b2bConfig.adapter,
      environment: b2bConfig.environment,
      relayEndpointUrl: endpoint,
      status,
      batchId,
      storeCount: effectiveStores.length,
      payloadJson,
      createdAt: new Date().toISOString(),
    };

    setB2bDispatchLogs((prev) => [entry, ...prev].slice(0, 50));

    addToast({
      title: `${status} · ${target.title}`,
      description: `${b2bConfig.adapter} payload built (${effectiveStores.length} DSPs · Batch ${batchId}).`,
      variant: 'success',
    });

    return entry;
  };

  const updateB2BDispatchStatus = (
    dispatchId: string,
    nextStatus: B2BDispatchStatus
  ) => {
    setB2bDispatchLogs((prev) =>
      prev.map((log) =>
        log.id === dispatchId ? { ...log, status: nextStatus } : log
      )
    );
    addToast({
      title: `Dispatch Marked ${nextStatus}`,
      variant: 'info',
    });
  };

  const simulateB2BWebhookEvent = (payload: {
    eventType: B2BWebhookEventType;
    releaseId: string;
    targetStores?: DSPName[];
    failureReason?: string;
  }): B2BWebhookEvent | null => {
    const target = releases.find((r) => r.id === payload.releaseId);
    if (!target) {
      addToast({
        title: 'Release Not Found',
        description: 'Select a valid release for webhook synchronization.',
        variant: 'warning',
      });
      return null;
    }

    const nowIso = new Date().toISOString();
    const affectedStores =
      payload.targetStores && payload.targetStores.length > 0
        ? payload.targetStores.filter((s) => target.stores.includes(s))
        : target.stores;

    if (affectedStores.length === 0) {
      addToast({
        title: 'No Target DSP Stores Selected',
        description: 'Choose at least one store enabled on this release.',
        variant: 'warning',
      });
      return null;
    }

    const batchId = target.lastDeliveryBatchId || generateDeliveryBatchId();
    const syncedStoreStatus: StoreDeliveryStatus =
      payload.eventType === 'delivery.completed'
        ? 'Delivered'
        : payload.eventType === 'delivery.failed'
          ? 'Failed'
          : 'Taken Down';

    const currentMap = getReleaseStoreDeliveries(target, tickets);
    const nextDeliveries: Record<string, StoreDeliveryRecord> = { ...currentMap };
    const cleanReason =
      payload.failureReason?.trim() ||
      'DSP ingestion rejection: verify ISRC, lossless master, or cover dimensions.';

    for (const storeName of affectedStores) {
      const existing = currentMap[storeName];
      nextDeliveries[storeName] = {
        store: storeName,
        status: syncedStoreStatus,
        updatedAt: nowIso,
        deliveredAt:
          syncedStoreStatus === 'Delivered'
            ? existing?.deliveredAt || nowIso
            : existing?.deliveredAt,
        batchId,
        errorMessage:
          syncedStoreStatus === 'Failed' ? cleanReason : undefined,
      };
    }

    const allStatuses = Object.values(nextDeliveries).map((r) => r.status);
    let nextReleaseStatus: ReleaseStatus = target.status;
    if (
      allStatuses.length > 0 &&
      allStatuses.every((st) => st === 'Taken Down')
    ) {
      nextReleaseStatus = 'Taken Down';
    } else if (
      payload.eventType === 'delivery.completed' &&
      (target.status === 'In Review' || target.status === 'Approved')
    ) {
      nextReleaseStatus = 'Processing';
    } else if (payload.eventType === 'delivery.failed') {
      nextReleaseStatus = 'Action Required';
    }

    setReleases((prev) =>
      prev.map((rel) =>
        rel.id === target.id
          ? {
              ...rel,
              status: nextReleaseStatus,
              storeDeliveries: nextDeliveries,
              lastDeliveryBatchId: rel.lastDeliveryBatchId || batchId,
              lastDeliveredAt:
                payload.eventType === 'delivery.completed'
                  ? nowIso
                  : rel.lastDeliveredAt,
            }
          : rel
      )
    );

    if (payload.eventType === 'delivery.completed') {
      setB2bDispatchLogs((prev) =>
        prev.map((log) =>
          log.releaseId === target.id && log.status !== 'Delivered'
            ? { ...log, status: 'Delivered' }
            : log
        )
      );
    }

    const eventId = makeUniqueId('wh');
    const signatureHeader = `t=${Math.floor(Date.now() / 1000)},v1=${eventId
      .replace(/[^a-zA-Z0-9]/g, '')
      .slice(-16)}`;
    const rawWebhookBody = {
      id: eventId,
      event: payload.eventType,
      adapter: b2bConfig.adapter,
      environment: b2bConfig.environment === 'Live' ? 'production' : 'sandbox',
      receivedAt: nowIso,
      signatureVerification: 'HMAC-SHA256 (process.env.B2B_WEBHOOK_SIGNING_SECRET)',
      data: {
        releaseId: target.id,
        title: target.title,
        upc: target.upc || null,
        batchId,
        stores: affectedStores,
        storeDeliveryStatus: syncedStoreStatus,
        ...(syncedStoreStatus === 'Failed' ? { error: cleanReason } : {}),
      },
    };

    const summary =
      payload.eventType === 'delivery.completed'
        ? `Synced ${affectedStores.length} store(s) to Delivered for "${target.title}".`
        : payload.eventType === 'delivery.failed'
          ? `Marked ${affectedStores.length} store(s) Failed on "${target.title}": ${cleanReason}`
          : `Synced ${affectedStores.length} store(s) to Taken Down for "${target.title}".`;

    const webhookEvent: B2BWebhookEvent = {
      id: eventId,
      eventType: payload.eventType,
      adapter: b2bConfig.adapter,
      environment: b2bConfig.environment,
      releaseId: target.id,
      releaseTitle: target.title,
      upc: target.upc || 'Unassigned',
      targetStores: affectedStores,
      syncedStoreStatus,
      batchId,
      signatureHeader,
      summary,
      rawPayloadJson: JSON.stringify(rawWebhookBody, null, 2),
      receivedAt: nowIso,
    };

    setB2bWebhookEvents((prev) => [webhookEvent, ...prev].slice(0, 60));

    addToast({
      title: `Webhook: ${payload.eventType}`,
      description: summary,
      variant:
        payload.eventType === 'delivery.failed'
          ? 'error'
          : payload.eventType === 'takedown.completed'
            ? 'warning'
            : 'success',
    });

    return webhookEvent;
  };

  const clearB2BLogs = () => {
    setB2bDispatchLogs([]);
    setB2bWebhookEvents([]);
    addToast({
      title: 'B2B Dispatch & Webhook Logs Cleared',
      variant: 'info',
    });
  };

  return (
    <StoreContext.Provider
      value={{
        activeView,
        setActiveView,
        artistTab,
        setArtistTab,
        currency,
        setCurrency,
        users,
        currentUser,
        authModalOpen,
        authModalMode,
        openAuthModal,
        closeAuthModal,
        registerUser,
        loginUser,
        googleSignIn,
        completeAccountOnboarding,
        updateUserAccount,
        logoutUser,
        checkoutPlan,
        openCheckoutModal,
        closeCheckoutModal,
        requireAuthForCheckout,
        completeCheckout,
        invoices,
        paymentConfig,
        updatePaymentConfig,
        bankTransferSubmissions,
        submitBankTransferConfirmation,
        approveBankTransferSubmission,
        rejectBankTransferSubmission,
        artists,
        currentArtist,
        artistProfiles,
        promptProfileCreation,
        setPromptProfileCreation,
        createArtistProfile,
        updateArtistProfileItem,
        deleteArtistProfileItem,
        requestDspVerification,
        setArtistDspClaimStatus,
        saveDspMappingNote,
        updateProfileDspVerification,
        releases,
        transactions,
        tickets,
        toasts,
        addToast,
        dismissToast,
        submitRelease,
        updateReleaseStatus,
        bulkUpdateReleaseStatus,
        updateReleaseAdminDelivery,
        deliverReleaseToStores,
        updateStoreDeliveryStatus,
        markDeliveredStoresLive,
        deleteRelease,
        resubmitRelease,
        toggleReleaseLegacy,
        toggleReleaseSyncLicensing,
        updateReleaseMonetization,
        importCatalogModalOpen,
        openImportCatalogModal,
        closeImportCatalogModal,
        claimProfileModal,
        openClaimProfileModal,
        closeClaimProfileModal,
        submitReleaseTicket,
        resolveReleaseTicket,
        verificationRequests,
        submitVerificationRequest,
        updateVerificationRequestStatus,
        withdrawFunds,
        creditArtistRoyalty,
        updateReleaseSplits,
        dropReleaseRoyalty,
        dropCsvRoyaltiesBatch,
        importedDsrKeys,
        unmatchedIsrcQueue,
        reconcileCsvStatementRows,
        resolveUnmatchedIsrcRow,
        dismissUnmatchedIsrcRow,
        pendingSplitClaims,
        updateArtistProfile,
        resetWorkspaceData,
        navigateToUpload,
        smartLinkSlug,
        navigateToSmartLink,
        closeSmartLink,
        supportHubOpen,
        supportHubTab,
        supportHubCategory,
        openSupportHub,
        closeSupportHub,
        supportTickets,
        platformRatings,
        submitSupportTicket,
        updateSupportTicketStatus,
        submitPlatformRating,
        b2bConfig,
        b2bDispatchLogs,
        b2bWebhookEvents,
        updateB2BConfig,
        triggerB2BRelayTest,
        updateB2BDispatchStatus,
        simulateB2BWebhookEvent,
        clearB2BLogs,
      }}
    >
      {children}
    </StoreContext.Provider>
  );
};

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside StoreProvider');
  return ctx;
}
