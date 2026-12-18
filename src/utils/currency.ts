import {
  BillingInvoice,
  CurrencyCode,
  DspVerificationStatus,
  PlanTier,
  RoyaltyTransaction,
} from '../types';

export const CURRENCY_CONFIG: Record<
  CurrencyCode,
  {
    code: CurrencyCode;
    symbol: string;
    label: string;
    rateFromUsd: number;
  }
> = {
  USD: { code: 'USD', symbol: '$', label: 'USD ($)', rateFromUsd: 1 },
  NGN: { code: 'NGN', symbol: '₦', label: 'NGN (₦)', rateFromUsd: 1550 },
  GBP: { code: 'GBP', symbol: '£', label: 'GBP (£)', rateFromUsd: 0.79 },
  EUR: { code: 'EUR', symbol: '€', label: 'EUR (€)', rateFromUsd: 0.92 },
};

export interface PlanDefinition {
  tier: PlanTier;
  priceUsd: number;
  audience: string;
  maxProfiles: number | null; // null = unlimited
  featured: boolean;
  ctaLabel: string;
  limits: string[];
}

export const PLAN_DEFINITIONS: PlanDefinition[] = [
  {
    tier: 'Starter Artist',
    priceUsd: 19,
    audience: 'For solo independent artists',
    maxProfiles: 1,
    featured: false,
    ctaLabel: 'Select Starter Artist',
    limits: [
      '1 artist profile identity',
      'Unlimited singles, EPs, and albums',
      'Delivery to all supported streaming stores',
      'Retain 100% of master recording rights',
      'Optional auto-generated ISRC and UPC codes',
      'Smart Link release landing page per drop',
    ],
  },
  {
    tier: 'Pro Label',
    priceUsd: 49,
    audience: 'For multi-artist rosters and imprints',
    maxProfiles: 5,
    featured: true,
    ctaLabel: 'Select Pro Label',
    limits: [
      'Up to 5 artist profiles under one account',
      'Custom record label / imprint name on stores',
      'Collaborator royalty split routing (100% shares)',
      'Synced lyrics (.LRC) & full DSP credits',
      'YouTube Content ID and TikTok audio delivery',
      'Priority release review queue',
    ],
  },
  {
    tier: 'Enterprise',
    priceUsd: 199,
    audience: 'For labels and catalog administrators',
    maxProfiles: null,
    featured: false,
    ctaLabel: 'Select Enterprise',
    limits: [
      'Unlimited artist profiles and sub-labels',
      'Centralized moderation and metadata management',
      'Multi-currency bank wire and Wise payouts',
      'Collaborator split payouts & CSV ledger export',
      'Dedicated account operations contact',
      'Quarterly accounting and invoice records',
    ],
  },
];

export function convertUsdToCurrency(
  amountUsd: number,
  currency: CurrencyCode
): number {
  const rate = CURRENCY_CONFIG[currency].rateFromUsd;
  const raw = amountUsd * rate;
  if (currency === 'NGN') {
    return Math.round(raw / 500) * 500;
  }
  return Math.round(raw * 100) / 100;
}

export function formatMoney(amount: number, currency: CurrencyCode): string {
  const cfg = CURRENCY_CONFIG[currency];
  if (currency === 'NGN') {
    return `${cfg.symbol}${new Intl.NumberFormat('en-NG', {
      maximumFractionDigits: 0,
    }).format(Math.round(amount))}`;
  }
  const hasDecimals = Math.abs(amount - Math.round(amount)) > 0.001;
  return `${cfg.symbol}${new Intl.NumberFormat('en-US', {
    minimumFractionDigits: hasDecimals ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(amount)}`;
}

export function formatPlanPrice(
  priceUsd: number,
  currency: CurrencyCode
): string {
  const converted = convertUsdToCurrency(priceUsd, currency);
  return formatMoney(converted, currency);
}

export function formatBalance(
  amountUsd: number,
  currency: CurrencyCode
): string {
  const cfg = CURRENCY_CONFIG[currency];
  const converted = amountUsd * cfg.rateFromUsd;
  return `${cfg.symbol}${new Intl.NumberFormat('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(converted)}`;
}

export function getMaxProfilesForPlan(plan: PlanTier | null): number {
  if (!plan) return 1;
  if (plan === 'Starter Artist') return 1;
  if (plan === 'Pro Label') return 5;
  return Infinity;
}

export function slugifyReleaseTitle(title: string): string {
  const base = title
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return base || `release-${Date.now().toString(36)}`;
}

export function sanitizeExternalUrl(raw?: string): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith('spotify:artist:')) return trimmed;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export const COUNTRIES_LIST: string[] = [
  'Nigeria',
  'United States',
  'United Kingdom',
  'Ghana',
  'South Africa',
  'Kenya',
  'Canada',
  'Germany',
  'France',
  'Netherlands',
  'Jamaica',
  'Brazil',
  'Australia',
  'India',
  'United Arab Emirates',
  'Other',
];

export function validateAgeFromDob(dob: string): {
  valid: boolean;
  error?: string;
} {
  const trimmed = dob.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return { valid: false, error: 'Enter a valid Date of Birth (YYYY-MM-DD).' };
  }
  const [y, m, d] = trimmed.split('-').map(Number);
  const parsed = new Date(Date.UTC(y, m - 1, d));
  if (
    parsed.getUTCFullYear() !== y ||
    parsed.getUTCMonth() !== m - 1 ||
    parsed.getUTCDate() !== d
  ) {
    return { valid: false, error: 'Enter a valid calendar Date of Birth.' };
  }
  const now = new Date();
  let age = now.getUTCFullYear() - y;
  const monthDiff = now.getUTCMonth() - (m - 1);
  if (monthDiff < 0 || (monthDiff === 0 && now.getUTCDate() < d)) {
    age--;
  }
  if (age < 13) {
    return {
      valid: false,
      error: 'Artists must be at least 13 years old to register an account.',
    };
  }
  if (age > 120) {
    return { valid: false, error: 'Please check the year of birth entered.' };
  }
  return { valid: true };
}

export type DspInputPlatform =
  | 'spotify'
  | 'appleMusic'
  | 'audiomack'
  | 'boomplay'
  | 'youtube'
  | 'tiktok'
  | 'instagram'
  | 'website';

export function validateAndNormalizeDspInput(
  platform: DspInputPlatform,
  rawInput?: string
): { valid: boolean; normalized: string; error?: string } {
  const trimmed = (rawInput || '').trim();
  if (!trimmed) {
    return { valid: true, normalized: '' };
  }

  // Block dangerous URI schemes explicitly
  const lower = trimmed.toLowerCase();
  if (
    lower.startsWith('javascript:') ||
    lower.startsWith('data:') ||
    lower.startsWith('vbscript:')
  ) {
    return {
      valid: false,
      normalized: '',
      error: `Invalid link format for ${platform}.`,
    };
  }

  if (platform === 'spotify') {
    if (/^spotify:artist:[A-Za-z0-9]{15,30}$/.test(trimmed)) {
      return { valid: true, normalized: trimmed };
    }
    if (/^[A-Za-z0-9]{22}$/.test(trimmed)) {
      return { valid: true, normalized: `spotify:artist:${trimmed}` };
    }
    const safeUrl = sanitizeExternalUrl(trimmed);
    if (
      safeUrl &&
      safeUrl.toLowerCase().includes('spotify.com/artist/')
    ) {
      return { valid: true, normalized: safeUrl };
    }
    return {
      valid: false,
      normalized: '',
      error:
        'Spotify must be an artist URL (https://open.spotify.com/artist/...), URI (spotify:artist:...), or 22-character Artist ID.',
    };
  }

  if (platform === 'appleMusic') {
    if (/^\d{5,15}$/.test(trimmed)) {
      return {
        valid: true,
        normalized: `https://music.apple.com/artist/${trimmed}`,
      };
    }
    const safeUrl = sanitizeExternalUrl(trimmed);
    if (safeUrl && safeUrl.toLowerCase().includes('music.apple.com')) {
      return { valid: true, normalized: safeUrl };
    }
    return {
      valid: false,
      normalized: '',
      error:
        'Apple Music must be an Apple Music URL (https://music.apple.com/artist/...) or numeric Artist ID.',
    };
  }

  if (platform === 'audiomack') {
    if (/^@?[A-Za-z0-9_.-]{2,40}$/.test(trimmed)) {
      const handle = trimmed.replace(/^@/, '');
      return { valid: true, normalized: `https://audiomack.com/${handle}` };
    }
    const safeUrl = sanitizeExternalUrl(trimmed);
    if (safeUrl && safeUrl.toLowerCase().includes('audiomack.com')) {
      return { valid: true, normalized: safeUrl };
    }
    return {
      valid: false,
      normalized: '',
      error:
        'Audiomack must be a profile URL (https://audiomack.com/handle) or @handle.',
    };
  }

  if (platform === 'boomplay') {
    if (/^\d{3,15}$/.test(trimmed)) {
      return {
        valid: true,
        normalized: `https://www.boomplay.com/artists/${trimmed}`,
      };
    }
    const safeUrl = sanitizeExternalUrl(trimmed);
    if (safeUrl && safeUrl.toLowerCase().includes('boomplay.com')) {
      return { valid: true, normalized: safeUrl };
    }
    return {
      valid: false,
      normalized: '',
      error:
        'Boomplay must be an artist URL (https://www.boomplay.com/artists/...) or numeric Artist ID.',
    };
  }

  if (platform === 'youtube') {
    if (/^@[A-Za-z0-9_.-]{2,40}$/.test(trimmed)) {
      return { valid: true, normalized: `https://www.youtube.com/${trimmed}` };
    }
    const safeUrl = sanitizeExternalUrl(trimmed);
    if (
      safeUrl &&
      (safeUrl.toLowerCase().includes('youtube.com') ||
        safeUrl.toLowerCase().includes('youtu.be'))
    ) {
      return { valid: true, normalized: safeUrl };
    }
    return {
      valid: false,
      normalized: '',
      error:
        'YouTube OAC must be a YouTube channel URL (https://www.youtube.com/@...) or @handle.',
    };
  }

  if (platform === 'tiktok') {
    if (/^@?[A-Za-z0-9_.]{2,40}$/.test(trimmed)) {
      const handle = trimmed.startsWith('@') ? trimmed : `@${trimmed}`;
      return { valid: true, normalized: `https://www.tiktok.com/${handle}` };
    }
    const safeUrl = sanitizeExternalUrl(trimmed);
    if (safeUrl && safeUrl.toLowerCase().includes('tiktok.com')) {
      return { valid: true, normalized: safeUrl };
    }
    return {
      valid: false,
      normalized: '',
      error: 'TikTok must be a TikTok profile URL or @handle.',
    };
  }

  if (platform === 'instagram') {
    if (/^@?[A-Za-z0-9_.]{2,40}$/.test(trimmed)) {
      const handle = trimmed.replace(/^@/, '');
      return {
        valid: true,
        normalized: `https://www.instagram.com/${handle}`,
      };
    }
    const safeUrl = sanitizeExternalUrl(trimmed);
    if (safeUrl && safeUrl.toLowerCase().includes('instagram.com')) {
      return { valid: true, normalized: safeUrl };
    }
    return {
      valid: false,
      normalized: '',
      error: 'Instagram must be an Instagram profile URL or @handle.',
    };
  }

  // website
  const safeWebsite = sanitizeExternalUrl(trimmed);
  if (!safeWebsite) {
    return {
      valid: false,
      normalized: '',
      error: 'Website must be a valid https:// or http:// URL.',
    };
  }
  return { valid: true, normalized: safeWebsite };
}

export function downloadInvoiceReceipt(invoice: BillingInvoice) {
  const lines = [
    '========================================',
    'PBONEFL DISTRIBUTION — PAYMENT RECEIPT',
    '========================================',
    `Invoice Number : ${invoice.invoiceNumber}`,
    `Date           : ${invoice.date}`,
    `Status         : ${invoice.status}`,
    `Account Email  : ${invoice.artistEmail}`,
    '----------------------------------------',
    `Plan Activated : ${invoice.plan} (Annual)`,
    `Gateway        : ${invoice.gateway}`,
    `Method         : ${invoice.paymentChannel}`,
    `Reference      : ${invoice.paymentReference}`,
    `Amount Paid    : ${formatMoney(invoice.amount, invoice.currency)} (${invoice.currency})`,
    '========================================',
    'Thank you for distributing with PBONEFL Distribution.',
  ].join('\n');

  const blob = new Blob([lines], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${invoice.invoiceNumber}.txt`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function downloadLedgerCsv(
  transactions: RoyaltyTransaction[],
  artistName: string
) {
  const escape = (val: string | number | undefined) =>
    `"${String(val ?? '').replace(/"/g, '""')}"`;
  const header = [
    'Date',
    'Timestamp',
    'Type',
    'Release Title',
    'ISRC',
    'Role',
    'Split %',
    'Gross Amount (USD)',
    'Description',
    'Reference',
    'Status',
    'Credited Amount (USD)',
  ];
  const rows = transactions.map((tx) =>
    [
      escape(tx.date),
      escape(tx.timestamp || tx.date),
      escape(tx.type),
      escape(tx.releaseTitle || ''),
      escape(tx.isrc || ''),
      escape(tx.role || ''),
      escape(
        typeof tx.splitPercentage === 'number'
          ? `${tx.splitPercentage}%`
          : ''
      ),
      escape(
        typeof tx.grossAmount === 'number'
          ? tx.grossAmount.toFixed(2)
          : ''
      ),
      escape(tx.description),
      escape(tx.reference),
      escape(tx.status),
      escape(tx.amount.toFixed(2)),
    ].join(',')
  );
  const csv = [header.join(','), ...rows].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `pbonefl-ledger-${slugifyReleaseTitle(artistName)}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function normalizeDspStatus(status?: string): DspVerificationStatus {
  if (status === 'Claim Submitted' || status === 'Submitted') {
    return 'Claim Submitted';
  }
  if (status === 'Verified / Connected' || status === 'Verified / Linked') {
    return 'Verified / Connected';
  }
  return 'Not Started';
}

export function formatSingleLinePLabel(release: {
  recordLabel?: string;
  pLine?: string;
}): string {
  const label = release.recordLabel?.trim();
  if (label) {
    return `℗ ${label}`;
  }
  const rawP = release.pLine?.trim();
  if (rawP) {
    const cleaned = rawP.replace(/^℗\s*(\d{4}\s+)?/i, '').trim();
    return `℗ ${cleaned || 'Independent'}`;
  }
  return '℗ Independent';
}

