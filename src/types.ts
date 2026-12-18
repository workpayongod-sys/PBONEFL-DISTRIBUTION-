export type AppView = 'landing' | 'artist' | 'admin';

export type ArtistTab =
  | 'overview'
  | 'releases'
  | 'upload'
  | 'profiles'
  | 'dsp-access'
  | 'analytics'
  | 'royalties'
  | 'billing'
  | 'settings';

export type CurrencyCode = 'USD' | 'NGN' | 'GBP' | 'EUR';

export type PlanTier = 'Starter Artist' | 'Pro Label' | 'Enterprise';

export type PaymentGateway =
  | 'Paystack'
  | 'Flutterwave'
  | 'Stripe'
  | 'Bank Transfer'
  | 'Sandbox Test';

export type PayerRegionOption =
  | 'Nigeria'
  | 'United States'
  | 'United Kingdom'
  | 'European Union'
  | 'Ghana / Kenya / South Africa'
  | 'Rest of World';

export type ReceivingBankRegionKey = 'NG' | 'US' | 'UK' | 'EU';

export type GenderOption =
  | 'Male'
  | 'Female'
  | 'Non-binary'
  | 'Prefer not to say'
  | '';

export type ReleaseStatus =
  | 'In Review'
  | 'Processing'
  | 'Approved'
  | 'Live'
  | 'Action Required'
  | 'Taken Down';

export type ReleaseType = 'Single' | 'EP' | 'Album';

export type ExplicitStatus = 'Clean' | 'Explicit' | 'Not Applicable';

export type DSPName = string;

export interface UserAccount {
  id: string;
  email: string;
  displayName: string;
  fullLegalName: string;
  username: string;
  dateOfBirth: string;
  gender: GenderOption;
  country: string;
  phoneNumber?: string;
  profileCompleted: boolean;
  passwordHash: string;
  authProvider: 'email' | 'google';
  createdAt: string;
}

export type DspVerificationStatus =
  | 'Not Started'
  | 'Claim Submitted'
  | 'Verified / Connected';

export type DspVerificationPlatform =
  | 'spotify'
  | 'appleMusic'
  | 'audiomack'
  | 'boomplay';

export type StoreMappingResolutionStatus =
  | 'Link Saved'
  | 'Active Exact Name • Ready'
  | 'New Claimable Profile • Auto-Create';

export type StoreMappingPlatformKey =
  | 'spotify'
  | 'appleMusic'
  | 'audiomack'
  | 'boomplay'
  | 'youtube'
  | 'tiktok'
  | 'instagram'
  | 'website';

export interface StoreProfileMappingState {
  mode: 'link' | 'exact_match' | 'new_claimable';
  statusLabel: StoreMappingResolutionStatus;
  matchedProfileId?: string;
  disambiguateSeparate?: boolean;
  artistNameUsed: string;
}

export interface ArtistProfile {
  id: string;
  ownerUserId: string;
  stageName: string;
  bio: string;
  avatarUrl: string;
  bannerUrl: string;
  primaryGenre: string;
  secondaryGenre?: string;
  spotifyUrl: string;
  appleMusicUrl: string;
  audiomackUrl: string;
  boomplayUrl: string;
  youtubeUrl: string;
  tiktokUrl?: string;
  instagramUrl?: string;
  websiteUrl: string;
  disambiguateSeparate?: boolean;
  storeMappingModes?: Partial<
    Record<StoreMappingPlatformKey, StoreProfileMappingState>
  >;
  dspVerification?: {
    spotify?: DspVerificationStatus;
    appleMusic?: DspVerificationStatus;
    audiomack?: DspVerificationStatus;
    boomplay?: DspVerificationStatus;
    requestedAt?: string;
    mappingNote?: string;
    note?: string;
  };
  youtubeOac?: {
    topicChannelUrl: string;
    personalChannelUrl: string;
    status: VerificationRequestStatus;
    submittedAt?: string;
    adminNote?: string;
  };
  createdAt: string;
}

export type SplitCollaboratorRole =
  | 'Primary Artist'
  | 'Featured Artist'
  | 'Producer'
  | 'Songwriter'
  | 'Vocalist / Singer'
  | 'Instrumentalist'
  | 'Engineer / Mixing & Mastering'
  | 'Record Label / Imprint'
  | 'Co-Writer'
  | 'Mixing / Mastering Engineer'
  | 'Co-Owner';

export type SplitConfirmationStatus =
  | 'Active / Confirmed'
  | 'Pending Confirmation'
  | 'Locked After Payout';

export interface SplitAuditLogEntry {
  id: string;
  timestamp: string;
  actorName: string;
  actorEmail: string;
  action: 'Initialized' | 'Updated' | 'Locked After Payout';
  summary: string;
  splitsSnapshot: Array<{
    name: string;
    email: string;
    role: string;
    percentage: number;
    compositionPercentage?: number;
    confirmationStatus?: SplitConfirmationStatus;
  }>;
}

export interface CollaboratorSplit {
  id: string;
  name: string;
  email: string;
  role: SplitCollaboratorRole;
  percentage: number; // Master Recording Split %
  compositionPercentage?: number; // Songwriting / Composition Share %
  proSociety?: string;
  publisherName?: string;
  ipiNumber?: string;
  isniNumber?: string;
  confirmationStatus?: SplitConfirmationStatus;
}

export type TrackFormat = 'WAV' | 'FLAC' | 'AIFF' | 'ALAC';

export type ReleaseVersion =
  | 'Original'
  | 'Remix'
  | 'Acoustic'
  | 'Live'
  | 'Instrumental'
  | 'Deluxe'
  | 'Sped Up'
  | 'Slowed + Reverb';

export type ReleaseContributorRole =
  | 'Primary Artist'
  | 'Featured Artist'
  | 'Remixer'
  | 'Producer'
  | 'Songwriter'
  | 'Vocalist'
  | 'Instrumentalist';

export interface ReleaseContributor {
  id: string;
  name: string;
  role: ReleaseContributorRole;
}

export type TrackVersionTag =
  | 'Original'
  | 'Radio Edit'
  | 'Clean'
  | 'Remix'
  | 'Acoustic'
  | 'Live'
  | 'Instrumental'
  | 'Sped Up'
  | 'Slowed + Reverb';

export type AiDisclosureOption =
  | 'Human-Created / No AI Used'
  | 'AI-Assisted Production/Tools'
  | 'AI-Generated Audio/Vocals'
  | '100% Human-Created (No AI)'
  | 'AI-Assisted (Mixing, Mastering, or Production Tools)'
  | 'AI-Generated Elements (Vocals, Instrumentation, or Composition)';

export type ArtworkAiDisclosure = 'Human-Created' | 'AI-Assisted/Generated';

export interface TrackItem {
  id: string;
  trackNumber: number;
  title: string;
  featuredArtists?: string;
  durationSec: number;
  isrc: string;
  iswc?: string;
  explicit: boolean;
  explicitStatus?: ExplicitStatus;
  fileName: string;
  fileSizeLabel: string;
  format: TrackFormat;
  sampleRateHz?: number;
  channels?: number;
  isLossless?: boolean;
  audioUrl?: string;
  synthSeed?: number;
  songwriters: string;
  proSociety?: string;
  publisherName?: string;
  ipiNumber?: string;
  isniNumber?: string;
  proIpiInfo?: string;
  producers: string;
  coProducers?: string;
  mixingEngineer?: string;
  masteringEngineer?: string;
  plainLyrics: string;
  syncedLyrics: string; // LRC format
  versionTag?: TrackVersionTag;
  vocalMode?: 'Contains Vocals' | 'Instrumental Only';
  language?: string;
  isCoverSong?: boolean;
  coverLicenseConfirmed?: boolean;
  tiktokStartSec?: number;
  aiDisclosure?: AiDisclosureOption;
  aiRightsConfirmed?: boolean;
}

export interface DSPLiveLinks {
  spotify?: string;
  appleMusic?: string;
  boomplay?: string;
  audiomack?: string;
  youtubeMusic?: string;
}

export type StoreDeliveryStatus =
  | 'Queued'
  | 'Delivering'
  | 'Delivered'
  | 'Live'
  | 'Failed'
  | 'Takedown Requested'
  | 'Taken Down';

export interface StoreDeliveryRecord {
  store: DSPName;
  status: StoreDeliveryStatus;
  updatedAt: string;
  deliveredAt?: string;
  batchId?: string;
  errorMessage?: string;
}

export interface Release {
  id: string;
  slug: string;
  artistId: string; // owner user/account id
  artistProfileId?: string;
  title: string;
  type: ReleaseType;
  releaseVersion?: ReleaseVersion;
  metadataLanguage?: string;
  primaryArtist: string;
  featuredArtists: string;
  contributors?: ReleaseContributor[];
  genre: string;
  primaryGenre?: string;
  secondaryGenre?: string;
  recordLabel?: string;
  pLine?: string;
  cLine?: string;
  releaseTiming?: 'ASAP' | 'Scheduled';
  releaseTime?: string;
  releaseTimezone?: string;
  preSaveDate?: string;
  releaseDate: string;
  explicit: boolean;
  explicitStatus?: ExplicitStatus;
  focusTrackName?: string;
  editorialMood?: string;
  editorialNotes?: string;
  upc: string;
  autoGenerateCodes: boolean;
  coverArtUrl: string;
  coverDimensions: string;
  tracks: TrackItem[];
  splits: CollaboratorSplit[];
  stores: DSPName[];
  territories: string[];
  worldwide: boolean;
  status: ReleaseStatus;
  feedbackNote?: string;
  dspLinks: DSPLiveLinks;
  storeDeliveries?: Record<string, StoreDeliveryRecord>;
  lastDeliveryBatchId?: string;
  lastDeliveredAt?: string;
  profileMappingLinks?: {
    spotifyUrl?: string;
    appleMusicUrl?: string;
    audiomackUrl?: string;
    boomplayUrl?: string;
    youtubeUrl?: string;
    tiktokUrl?: string;
    instagramUrl?: string;
    websiteUrl?: string;
    disambiguateSeparate?: boolean;
    storeMappingModes?: Partial<
      Record<StoreMappingPlatformKey, StoreProfileMappingState>
    >;
  };
  leaveALegacy?: boolean;
  youtubeContentId?: boolean;
  socialMonetization?: boolean;
  syncLicensing?: boolean;
  releaseAiDisclosure?: AiDisclosureOption;
  artworkAiDisclosure?: ArtworkAiDisclosure;
  aiTrainingOptIn?: boolean;
  splitAuditLog?: SplitAuditLogEntry[];
  splitsLockedAfterPayout?: boolean;
  previouslyReleased?: boolean;
  isCatalogTransfer?: boolean;
  previousDistributor?: string;
  originalReleaseDate?: string;
  totalStreams: number;
  revenueUsd: number;
  submittedAt: string;
  dspBreakdown: Record<string, number>;
}

export interface UnmatchedIsrcEntry {
  id: string;
  identifier: string;
  isrc: string;
  upc: string;
  releaseTitle: string;
  amountUsd: number;
  sourceLabel: string;
  reportingPeriod: string;
  reference: string;
  dedupKey: string;
  uploadedAt: string;
}

export interface ArtistAccount {
  id: string; // matches UserAccount.id
  name: string;
  labelName: string;
  subLabels?: string[];
  email: string;
  primaryGenre: string;
  secondaryGenre?: string;
  plan: PlanTier | null;
  subscriptionStatus: 'Inactive' | 'Active';
  subscriptionActivatedAt?: string;
  subscriptionExpiresAt?: string;
  availableBalance: number;
  pendingBalance: number;
  lifetimeEarnings: number;
  payoutMethod: 'Bank Wire (ACH/SWIFT)' | 'Wise Transfer' | 'PayPal' | 'Mobile Money';
  payoutDestination: string;
  taxVerified: boolean;
  bio: string;
}

export interface SplitAllocationBreakdownItem {
  collaboratorName: string;
  collaboratorEmail: string;
  role: string;
  splitPercentage: number;
  amountUsd: number;
  creditedArtistId?: string;
  claimStatus: 'Credited to Wallet' | 'Pending Collaborator Signup';
}

export interface RoyaltyTransaction {
  id: string;
  artistId: string;
  date: string;
  timestamp?: string;
  type:
    | 'Royalty Payout'
    | 'Split Payout'
    | 'Admin Credit'
    | 'Withdrawal'
    | 'Adjustment';
  description: string;
  reference: string;
  amount: number;
  grossAmount?: number;
  releaseId?: string;
  releaseTitle?: string;
  isrc?: string;
  collaboratorName?: string;
  collaboratorEmail?: string;
  role?: string;
  splitPercentage?: number;
  splitBreakdown?: SplitAllocationBreakdownItem[];
  status: 'Completed' | 'Processing';
}

export interface PendingSplitClaim {
  id: string;
  recipientRef: string; // normalized lowercase email or handle
  collaboratorName: string;
  role: string;
  splitPercentage: number;
  amountUsd: number;
  grossAmountUsd: number;
  releaseId: string;
  releaseTitle: string;
  isrc: string;
  reference: string;
  createdAt: string;
  timestamp: string;
}

export interface BillingInvoice {
  id: string;
  invoiceNumber: string;
  artistId: string;
  artistEmail: string;
  plan: PlanTier;
  gateway: PaymentGateway;
  currency: CurrencyCode;
  amount: number;
  amountUsd: number;
  paymentChannel: string;
  paymentReference: string;
  date: string;
  status: 'Paid';
}

export type ReleaseEditOrTakedownType =
  | 'Title / Metadata Typo'
  | 'Cover Art Replacement'
  | 'Store Add/Remove'
  | 'Full Release Takedown'
  | 'Metadata Edit'
  | 'Takedown';

export type ReleaseTicketStatus =
  | 'Open'
  | 'In Progress'
  | 'Approved'
  | 'Resolved'
  | 'Completed'
  | 'Declined';

export interface ReleaseTicket {
  id: string;
  releaseId: string;
  releaseTitle: string;
  artistId: string;
  artistName: string;
  type: ReleaseEditOrTakedownType;
  details: string;
  status: ReleaseTicketStatus;
  adminResponse?: string;
  createdAt: string;
  updatedAt?: string;
}

export type VerificationRequestPlatform =
  | 'YouTube Official Artist Channel (OAC)'
  | 'Spotify for Artists'
  | 'Apple Music for Artists';

export type VerificationRequestStatus =
  | 'Not Requested'
  | 'Pending Review'
  | 'In Progress'
  | 'Approved'
  | 'Resolved'
  | 'Verified'
  | 'Declined';

export interface VerificationRequest {
  id: string;
  profileId: string;
  artistName: string;
  ownerUserId: string;
  platform: VerificationRequestPlatform;
  topicChannelUrl?: string;
  personalChannelUrl?: string;
  dspProfileUrl?: string;
  notes?: string;
  status: VerificationRequestStatus;
  adminNote?: string;
  createdAt: string;
  updatedAt?: string;
}

export type SupportDepartment =
  | 'General Support'
  | 'Royalties & Payouts'
  | 'Release & Metadata Edit'
  | 'Copyright / Rights';

export type SupportTicketStatus = 'Open' | 'In Review' | 'Resolved';

export interface SupportTicket {
  id: string;
  userId?: string;
  name: string;
  email: string;
  category: SupportDepartment;
  releaseIdentifier?: string;
  message: string;
  status: SupportTicketStatus;
  adminNote?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface ArtistPlatformRating {
  id: string;
  userId?: string;
  authorName: string;
  authorEmail?: string;
  roleLabel?: string;
  verifiedArtist: boolean;
  rating: number;
  feedback: string;
  createdAt: string;
}

export type B2BProviderAdapter =
  | 'LabelGrid REST API (v1)'
  | 'SonoSuite B2B Pipe'
  | 'EVEARA White-Label API'
  | 'Manual DDEX ERN 4.3 Package Export';

export type B2BEnvironmentMode = 'Sandbox' | 'Live';

export type B2BDispatchStatus =
  | 'Queued for Relay'
  | 'Sandbox Verified'
  | 'Delivered';

export type B2BWebhookEventType =
  | 'delivery.completed'
  | 'delivery.failed'
  | 'takedown.completed';

export interface B2BConnectorConfig {
  adapter: B2BProviderAdapter;
  environment: B2BEnvironmentMode;
  relayEndpointUrl: string;
  webhookCallbackUrl: string;
  updatedAt?: string;
}

export interface B2BDispatchLogEntry {
  id: string;
  releaseId: string;
  releaseTitle: string;
  upc: string;
  adapter: B2BProviderAdapter;
  environment: B2BEnvironmentMode;
  relayEndpointUrl: string;
  status: B2BDispatchStatus;
  batchId: string;
  storeCount: number;
  payloadJson: string;
  createdAt: string;
}

export interface B2BWebhookEvent {
  id: string;
  eventType: B2BWebhookEventType;
  adapter: B2BProviderAdapter;
  environment: B2BEnvironmentMode;
  releaseId: string;
  releaseTitle: string;
  upc: string;
  targetStores: DSPName[];
  syncedStoreStatus: StoreDeliveryStatus;
  batchId: string;
  signatureHeader: string;
  summary: string;
  rawPayloadJson: string;
  receivedAt: string;
}

export interface ReceivingBankAccount {
  enabled: boolean;
  region: ReceivingBankRegionKey;
  currency: CurrencyCode;
  bankName: string;
  accountName: string;
  accountNumber: string;
  routingNumber?: string;
  accountType?: 'Checking' | 'Savings';
  sortCode?: string;
  iban?: string;
  bicSwift?: string;
  instructions?: string;
}

export interface PaymentGatewayConfig {
  paystackPublicKey: string;
  flutterwavePublicKey?: string;
  stripePublishableKey: string;
  stripePaymentLink?: string;
  checkoutMode?: 'Sandbox' | 'Live';
  receivingBanks?: Record<ReceivingBankRegionKey, ReceivingBankAccount>;
}

export type BankTransferVerificationStatus =
  | 'Pending Transfer Verification'
  | 'Approved'
  | 'Rejected';

export interface BankTransferSubmission {
  id: string;
  artistId: string;
  artistEmail: string;
  artistName: string;
  plan: PlanTier;
  payerCountry: PayerRegionOption;
  currency: CurrencyCode;
  amount: number;
  amountUsd: number;
  receivingRegion: ReceivingBankRegionKey;
  receivingBankName: string;
  receivingAccountNumber: string;
  senderName: string;
  transferReference: string;
  receiptFileName?: string;
  receiptDataUrl?: string;
  status: BankTransferVerificationStatus;
  adminNote?: string;
  createdAt: string;
  reviewedAt?: string;
}

export interface ToastMessage {
  id: string;
  title: string;
  description?: string;
  variant: 'info' | 'success' | 'warning' | 'error';
}
