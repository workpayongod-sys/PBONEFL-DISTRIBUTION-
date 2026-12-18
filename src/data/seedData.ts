import {
  ArtistAccount,
  ArtistProfile,
  BillingInvoice,
  DSPName,
  PaymentGatewayConfig,
  ReceivingBankAccount,
  ReceivingBankRegionKey,
  Release,
  ReleaseTicket,
  RoyaltyTransaction,
} from '../types';
import { ALL_STORE_NAMES } from './storesCatalog';

export const ALL_DSPS: DSPName[] = ALL_STORE_NAMES;

export const ALL_REGIONS: string[] = [
  'Nigeria',
  'Ghana',
  'South Africa',
  'Kenya',
  'United Kingdom',
  'United States',
  'Canada',
  'Europe (EU/EEA)',
  'Africa (All Other)',
  'Asia-Pacific',
  'Latin America',
  'Middle East & North Africa',
];

export const GENRE_TAXONOMY: Record<string, string[]> = {
  'Afrobeats / African': [
    'Afrobeats',
    'Afro-Pop',
    'Afro-Fusion',
    'Amapiano',
    'Highlife',
    'Fuji',
    'Jùjú',
    'Classic Afrobeat',
    'Bongo Flava',
    'Gengetone',
    'Soukous',
    'Makossa',
    'Kwaito',
    'Gqom',
  ],
  'Hip-Hop / Rap': [
    'Trap',
    'Afro-Drill',
    'UK Drill',
    'NY Drill',
    'Boom Bap',
    'Conscious Hip-Hop',
    'Melodic Rap',
    'Lo-Fi Hip-Hop',
    'Gangsta Rap',
    'Old School Hip-Hop',
    'Grime',
    'Phonk',
  ],
  'R&B / Soul': [
    'Contemporary R&B',
    'Neo-Soul',
    'Alt-R&B',
    'Classic Soul',
    'Funk',
    'Motown',
    'Quiet Storm',
    'New Jack Swing',
  ],
  Pop: [
    'Dance-Pop',
    'Synth-Pop',
    'Indie Pop',
    'Electropop',
    'Teen Pop',
    'K-Pop',
    'J-Pop',
    'Latin Pop',
    'Hyperpop',
    'Bedroom Pop',
  ],
  'Electronic / Dance': [
    'Afro-House',
    'Deep House',
    'Tech House',
    'Progressive House',
    'EDM',
    'Techno',
    'Trance',
    'Dubstep',
    'Drum & Bass',
    'Ambient',
    'UK Garage',
    'Downtempo',
    'Synthwave',
  ],
  'Gospel / Christian': [
    'African Gospel / Praise & Worship',
    'Contemporary Gospel',
    'Traditional Gospel',
    'Christian Hip-Hop',
    'Contemporary Christian Music (CCM)',
    'Hymns',
  ],
  'Reggae / Dancehall': [
    'Dancehall',
    'Roots Reggae',
    'Dub',
    'Lovers Rock',
    'Reggaeton',
    'Soca',
    'Calypso',
    'Ragga',
  ],
  Rock: [
    'Alternative Rock',
    'Indie Rock',
    'Classic Rock',
    'Hard Rock',
    'Punk Rock',
    'Pop Punk',
    'Progressive Rock',
    'Psychedelic Rock',
    'Grunge',
    'Post-Rock',
  ],
  Metal: [
    'Heavy Metal',
    'Thrash Metal',
    'Death Metal',
    'Black Metal',
    'Metalcore',
    'Nu-Metal',
    'Doom Metal',
    'Power Metal',
  ],
  Latin: [
    'Reggaeton',
    'Salsa',
    'Bachata',
    'Merengue',
    'Cumbia',
    'Latin Trap',
    'Bossa Nova',
    'Samba',
    'Regional Mexican',
    'Urbano Latino',
  ],
  Jazz: [
    'Smooth Jazz',
    'Bebop',
    'Vocal Jazz',
    'Jazz Fusion',
    'Contemporary Jazz',
    'Swing',
    'Free Jazz',
    'Ragtime',
  ],
  Blues: [
    'Delta Blues',
    'Chicago Blues',
    'Electric Blues',
    'Country Blues',
    'Soul Blues',
  ],
  Country: [
    'Contemporary Country',
    'Country Pop',
    'Americana',
    'Bluegrass',
    'Outlaw Country',
    'Honky Tonk',
    'Alt-Country',
  ],
  'Folk / Acoustic': [
    'Contemporary Folk',
    'Singer-Songwriter',
    'Indie Folk',
    'Traditional Folk',
    'Celtic',
    'Acoustic',
  ],
  Classical: [
    'Orchestral',
    'Chamber Music',
    'Opera',
    'Baroque',
    'Romantic',
    'Contemporary Classical',
    'Solo Piano',
  ],
  'Soundtrack / Instrumental': [
    'Film Score',
    'Video Game Music',
    'TV Soundtrack',
    'Spoken Word',
    'Comedy',
    "Children's Music",
    'New Age / Meditation',
  ],
};

export const PRIMARY_GENRES: string[] = Object.keys(GENRE_TAXONOMY);
export const GENRES: string[] = PRIMARY_GENRES;

const LEGACY_GENRE_MAP: Record<
  string,
  { primaryGenre: string; secondaryGenre?: string }
> = {
  Afrobeats: { primaryGenre: 'Afrobeats / African', secondaryGenre: 'Afrobeats' },
  Amapiano: { primaryGenre: 'Afrobeats / African', secondaryGenre: 'Amapiano' },
  Electronic: { primaryGenre: 'Electronic / Dance' },
  Alternative: { primaryGenre: 'Rock', secondaryGenre: 'Alternative Rock' },
  Gospel: { primaryGenre: 'Gospel / Christian' },
  Dancehall: { primaryGenre: 'Reggae / Dancehall', secondaryGenre: 'Dancehall' },
};

export function normalizeGenrePair(
  primary?: string,
  secondary?: string
): { primaryGenre: string; secondaryGenre: string } {
  const cleanPrimary = (primary || '').trim();
  const cleanSecondary = (secondary || '').trim();

  if (cleanPrimary && GENRE_TAXONOMY[cleanPrimary]) {
    return {
      primaryGenre: cleanPrimary,
      secondaryGenre: cleanSecondary,
    };
  }

  if (cleanPrimary && LEGACY_GENRE_MAP[cleanPrimary]) {
    const mapped = LEGACY_GENRE_MAP[cleanPrimary];
    return {
      primaryGenre: mapped.primaryGenre,
      secondaryGenre: cleanSecondary || mapped.secondaryGenre || '',
    };
  }

  return {
    primaryGenre: PRIMARY_GENRES[0],
    secondaryGenre: cleanSecondary,
  };
}

export function formatGenreLabel(primary: string, secondary?: string): string {
  const p = (primary || '').trim() || PRIMARY_GENRES[0];
  const s = (secondary || '').trim();
  return s ? `${p} · ${s}` : p;
}

export const INITIAL_ARTISTS: ArtistAccount[] = [];
export const INITIAL_PROFILES: ArtistProfile[] = [];
export const INITIAL_RELEASES: Release[] = [];
export const INITIAL_TRANSACTIONS: RoyaltyTransaction[] = [];
export const INITIAL_INVOICES: BillingInvoice[] = [];
export const INITIAL_TICKETS: ReleaseTicket[] = [];

export const NIGERIAN_RECEIVING_BANKS: string[] = [
  'GTBank (Guaranty Trust Bank)',
  'Access Bank',
  'Zenith Bank',
  'UBA (United Bank for Africa)',
  'Moniepoint MFB',
  'Kuda Bank',
  'OPay',
  'First Bank of Nigeria',
  'Fidelity Bank',
];

export const DEFAULT_RECEIVING_BANKS: Record<
  ReceivingBankRegionKey,
  ReceivingBankAccount
> = {
  NG: {
    enabled: true,
    region: 'NG',
    currency: 'NGN',
    bankName: 'GTBank (Guaranty Trust Bank)',
    accountNumber: '0123456789',
    accountName: 'PBONEFL DISTRIBUTION LTD',
    instructions: 'Use your account email or transfer reference as narration.',
  },
  US: {
    enabled: true,
    region: 'US',
    currency: 'USD',
    bankName: 'Community Federal Savings Bank',
    routingNumber: '026073150',
    accountNumber: '8310049271',
    accountType: 'Checking',
    accountName: 'PBONEFL DISTRIBUTION LLC',
    instructions: 'Supports domestic ACH and US Wire transfers.',
  },
  UK: {
    enabled: true,
    region: 'UK',
    currency: 'GBP',
    bankName: 'ClearBank UK',
    sortCode: '04-00-75',
    accountNumber: '48291034',
    accountName: 'PBONEFL DISTRIBUTION LTD',
    instructions: 'Send via UK Faster Payments for instant settlement.',
  },
  EU: {
    enabled: true,
    region: 'EU',
    currency: 'EUR',
    bankName: 'Banking Circle S.A.',
    accountNumber: 'LU894080000012345678',
    iban: 'LU894080000012345678',
    bicSwift: 'BCIRLULL',
    accountName: 'PBONEFL DISTRIBUTION',
    instructions: 'Send via SEPA Credit Transfer or SEPA Instant.',
  },
};

export const INITIAL_PAYMENT_CONFIG: PaymentGatewayConfig = {
  paystackPublicKey: '',
  flutterwavePublicKey: '',
  stripePublishableKey: '',
  stripePaymentLink: '',
  checkoutMode: 'Sandbox',
  receivingBanks: DEFAULT_RECEIVING_BANKS,
};

export function normalizePaymentConfig(
  raw?: Partial<PaymentGatewayConfig> | null
): PaymentGatewayConfig {
  const rb = raw?.receivingBanks;
  return {
    paystackPublicKey: raw?.paystackPublicKey || '',
    flutterwavePublicKey: raw?.flutterwavePublicKey || '',
    stripePublishableKey: raw?.stripePublishableKey || '',
    stripePaymentLink: raw?.stripePaymentLink || '',
    checkoutMode: raw?.checkoutMode === 'Live' ? 'Live' : 'Sandbox',
    receivingBanks: {
      NG: { ...DEFAULT_RECEIVING_BANKS.NG, ...(rb?.NG || {}) },
      US: { ...DEFAULT_RECEIVING_BANKS.US, ...(rb?.US || {}) },
      UK: { ...DEFAULT_RECEIVING_BANKS.UK, ...(rb?.UK || {}) },
      EU: { ...DEFAULT_RECEIVING_BANKS.EU, ...(rb?.EU || {}) },
    },
  };
}
