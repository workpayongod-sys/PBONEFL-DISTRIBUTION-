import {
  ArtistAccount,
  CollaboratorSplit,
  Release,
  SplitCollaboratorRole,
  SplitConfirmationStatus,
  UserAccount,
} from '../types';

export interface RoleSplitDefinition {
  role: SplitCollaboratorRole;
  label: string;
  shortDesc: string;
  aliases: SplitCollaboratorRole[];
}

export const ROLE_SPLIT_CATEGORIES: RoleSplitDefinition[] = [
  {
    role: 'Primary Artist',
    label: 'Primary Artist (%)',
    shortDesc: 'Lead artist & releasing account owner',
    aliases: ['Primary Artist'],
  },
  {
    role: 'Featured Artist',
    label: 'Featured Artist (%)',
    shortDesc: 'Guest / featured vocal or verse artist',
    aliases: ['Featured Artist'],
  },
  {
    role: 'Producer',
    label: 'Producer (%)',
    shortDesc: 'Beatmaker, executive or track producer',
    aliases: ['Producer'],
  },
  {
    role: 'Songwriter',
    label: 'Songwriter (%)',
    shortDesc: 'Lyricist, topliner & composer',
    aliases: ['Songwriter', 'Co-Writer'],
  },
  {
    role: 'Vocalist / Singer',
    label: 'Vocalist / Singer (%)',
    shortDesc: 'Session or hook vocalist',
    aliases: ['Vocalist / Singer'],
  },
  {
    role: 'Instrumentalist',
    label: 'Instrumentalist (%)',
    shortDesc: 'Guitarist, drummer, saxophonist, keys',
    aliases: ['Instrumentalist'],
  },
  {
    role: 'Engineer / Mixing & Mastering',
    label: 'Engineer / Mixing & Mastering (%)',
    shortDesc: 'Recording, mixing or mastering engineer',
    aliases: ['Engineer / Mixing & Mastering', 'Mixing / Mastering Engineer'],
  },
  {
    role: 'Record Label / Imprint',
    label: 'Record Label / Imprint (%)',
    shortDesc: 'Label, imprint or co-owner share',
    aliases: ['Record Label / Imprint', 'Co-Owner'],
  },
];

export function normalizeCanonicalRole(
  role: SplitCollaboratorRole
): SplitCollaboratorRole {
  if (role === 'Co-Writer') return 'Songwriter';
  if (role === 'Mixing / Mastering Engineer')
    return 'Engineer / Mixing & Mastering';
  if (role === 'Co-Owner') return 'Record Label / Imprint';
  return role;
}

export function getMasterSplitTotal(splits: CollaboratorSplit[]): number {
  return Number(
    splits.reduce((sum, s) => sum + (Number(s.percentage) || 0), 0).toFixed(2)
  );
}

export function getCompositionSplitTotal(splits: CollaboratorSplit[]): number {
  return Number(
    splits
      .reduce((sum, s) => sum + (Number(s.compositionPercentage ?? 0) || 0), 0)
      .toFixed(2)
  );
}

/**
 * Balances remaining or excess Master Split % cleanly to 100%,
 * adjusting the target collaborator (defaults to Primary Artist index 0).
 */
export function autoBalanceMasterSplits(
  splits: CollaboratorSplit[],
  targetId?: string
): CollaboratorSplit[] {
  if (splits.length === 0) return splits;
  const targetIdx = targetId
    ? Math.max(
        0,
        splits.findIndex((s) => s.id === targetId)
      )
    : 0;
  const othersTotal = splits.reduce(
    (sum, s, idx) => (idx === targetIdx ? sum : sum + (Number(s.percentage) || 0)),
    0
  );
  const remaining = Number(Math.max(0, 100 - othersTotal).toFixed(2));
  return splits.map((s, idx) =>
    idx === targetIdx ? { ...s, percentage: remaining } : s
  );
}

export function autoBalanceCompositionSplits(
  splits: CollaboratorSplit[],
  targetId?: string
): CollaboratorSplit[] {
  if (splits.length === 0) return splits;
  const targetIdx = targetId
    ? Math.max(
        0,
        splits.findIndex((s) => s.id === targetId)
      )
    : 0;
  const othersTotal = splits.reduce(
    (sum, s, idx) =>
      idx === targetIdx ? sum : sum + (Number(s.compositionPercentage ?? 0) || 0),
    0
  );
  const remaining = Number(Math.max(0, 100 - othersTotal).toFixed(2));
  return splits.map((s, idx) =>
    idx === targetIdx ? { ...s, compositionPercentage: remaining } : s
  );
}

export interface AllocatedSplitCents {
  split: CollaboratorSplit;
  amountCents: number;
  amountUsd: number;
  effectivePct: number;
}

/**
 * Reconciles an incoming gross USD royalty drop into exact 2-decimal cent shares
 * across collaborators using largest-remainder apportionment so the sum of all
 * credited shares equals the exact dropped total with zero lost cents.
 */
export function allocateRoyaltyCents(
  grossUsd: number,
  splits: CollaboratorSplit[],
  fallbackPrimaryName: string,
  fallbackPrimaryEmail: string
): { totalCents: number; totalUsd: number; allocations: AllocatedSplitCents[] } {
  const sign = grossUsd < 0 ? -1 : 1;
  const absTotalCents = Math.round(Math.abs(grossUsd) * 100);
  const totalCents = absTotalCents * sign;
  const totalUsd = Number((totalCents / 100).toFixed(2));

  const activeSplits: CollaboratorSplit[] =
    splits && splits.length > 0
      ? splits.filter((s) => Number(s.percentage) > 0)
      : [
          {
            id: 'split-primary-fallback',
            name: fallbackPrimaryName || 'Primary Artist',
            email: fallbackPrimaryEmail || '',
            role: 'Primary Artist',
            percentage: 100,
          },
        ];

  const effectiveList =
    activeSplits.length > 0
      ? activeSplits
      : [
          {
            id: 'split-primary-fallback',
            name: fallbackPrimaryName || 'Primary Artist',
            email: fallbackPrimaryEmail || '',
            role: 'Primary Artist' as SplitCollaboratorRole,
            percentage: 100,
          },
        ];

  const pctSum = effectiveList.reduce(
    (sum, s) => sum + Math.max(0, Number(s.percentage) || 0),
    0
  );
  const denominator = pctSum > 0 ? pctSum : 100;

  const provisional = effectiveList.map((split, index) => {
    const rawPct = Math.max(0, Number(split.percentage) || 0);
    const normalizedPct = (rawPct / denominator) * 100;
    const exactCents = (absTotalCents * rawPct) / denominator;
    const floored = Math.floor(exactCents);
    const remainder = exactCents - floored;
    return {
      index,
      split,
      floored,
      remainder,
      normalizedPct,
    };
  });

  const allocatedBase = provisional.reduce((sum, p) => sum + p.floored, 0);
  let remainingCents = absTotalCents - allocatedBase;

  const sortedByRemainder = [...provisional].sort((a, b) => {
    if (Math.abs(b.remainder - a.remainder) > 1e-9) {
      return b.remainder - a.remainder;
    }
    if (b.split.percentage !== a.split.percentage) {
      return b.split.percentage - a.split.percentage;
    }
    return a.index - b.index;
  });

  const bonusByIndex = new Map<number, number>();
  for (let i = 0; i < sortedByRemainder.length && remainingCents > 0; i++) {
    const item = sortedByRemainder[i];
    bonusByIndex.set(item.index, (bonusByIndex.get(item.index) || 0) + 1);
    remainingCents -= 1;
  }

  const allocations: AllocatedSplitCents[] = provisional.map((item) => {
    const signedCents = (item.floored + (bonusByIndex.get(item.index) || 0)) * sign;
    return {
      split: item.split,
      amountCents: signedCents,
      amountUsd: Number((signedCents / 100).toFixed(2)),
      effectivePct: Number(item.normalizedPct.toFixed(2)),
    };
  });

  return { totalCents, totalUsd, allocations };
}

export function resolveSplitConfirmationStatus(
  split: CollaboratorSplit,
  matchedWallet: ArtistAccount | null,
  isLockedAfterPayout?: boolean
): SplitConfirmationStatus {
  if (isLockedAfterPayout || split.confirmationStatus === 'Locked After Payout') {
    return 'Locked After Payout';
  }
  if (matchedWallet) {
    return 'Active / Confirmed';
  }
  if (split.confirmationStatus === 'Active / Confirmed' && split.email?.trim()) {
    return 'Active / Confirmed';
  }
  return 'Pending Confirmation';
}

/**
 * Matches a collaborator split entry to an existing registered ArtistAccount
 * by exact account ID, email, username (@handle), or display/legal name.
 */
export function resolveCollaboratorWalletAccount(
  split: CollaboratorSplit,
  isPrimaryIndex: boolean,
  releaseOwnerId: string,
  artists: ArtistAccount[],
  users: UserAccount[]
): ArtistAccount | null {
  const ref = (split.email || '').trim().toLowerCase();
  const cleanHandle = ref.replace(/^@/, '');

  if (ref) {
    // 1. Direct email or account ID match in artists
    const directArtist = artists.find(
      (a) =>
        a.id.toLowerCase() === ref ||
        (a.email && a.email.trim().toLowerCase() === ref)
    );
    if (directArtist) return directArtist;

    // 2. Match via UserAccount email or username -> ArtistAccount
    const matchedUser = users.find(
      (u) =>
        u.email.trim().toLowerCase() === ref ||
        u.username.trim().toLowerCase() === cleanHandle
    );
    if (matchedUser) {
      const linked = artists.find((a) => a.id === matchedUser.id);
      if (linked) return linked;
    }
  }

  if (isPrimaryIndex) {
    return artists.find((a) => a.id === releaseOwnerId) || null;
  }

  return null;
}

export interface ParsedCsvRoyaltyRow {
  rowNumber: number;
  identifier: string;
  releaseTitle: string;
  isrc: string;
  upc: string;
  amountUsd: number;
  sourceLabel: string;
  reportingPeriod: string;
  reference: string;
  dedupKey: string;
  isDuplicate: boolean;
  duplicateReason?: 'Duplicate in CSV file' | 'Already imported in ledger';
  isAdjustment: boolean;
  matchedRelease: Release | null;
}

function splitCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

export function buildDsrDedupKey(
  isrcOrUpcOrTitle: string,
  reportingPeriod: string,
  sourceLabel: string
): string {
  const idPart = (isrcOrUpcOrTitle || '').trim().toLowerCase() || 'unknown';
  const periodPart = (reportingPeriod || '').trim().toLowerCase() || 'unspecified';
  const dspPart = (sourceLabel || '').trim().toLowerCase() || 'dsp';
  return `${idPart}::${periodPart}::${dspPart}`;
}

export function parseRoyaltyStatementCsv(
  csvText: string,
  releases: Release[],
  existingDedupKeys: Set<string> = new Set()
): ParsedCsvRoyaltyRow[] {
  const lines = csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 2) return [];

  const headers = splitCsvLine(lines[0]).map((h) =>
    h.toLowerCase().replace(/[^a-z0-9]/g, '')
  );

  const findIdx = (...candidates: string[]) =>
    headers.findIndex((h) => candidates.some((c) => h.includes(c)));

  const idxIsrc = findIdx('isrc');
  const idxUpc = findIdx('upc', 'icpn');
  const idxTitle = findIdx('releasetitle', 'title', 'release', 'track');
  const idxAmount = findIdx('amount', 'usd', 'netrevenue', 'revenue', 'royalty', 'payout', 'adjustment');
  const idxSource = findIdx('dsp', 'store', 'source', 'platform');
  const idxPeriod = findIdx('reportingperiod', 'accountingperiod', 'statementperiod', 'period', 'month');
  const idxRef = findIdx('reference', 'ref', 'statementid');

  const rows: ParsedCsvRoyaltyRow[] = [];
  const seenInFile = new Set<string>();

  for (let i = 1; i < lines.length; i++) {
    const cols = splitCsvLine(lines[i]);
    if (cols.every((c) => !c)) continue;

    const rawIsrc = idxIsrc >= 0 ? cols[idxIsrc] || '' : '';
    const rawUpc = idxUpc >= 0 ? cols[idxUpc] || '' : '';
    const rawTitle = idxTitle >= 0 ? cols[idxTitle] || '' : '';
    const rawAmountStr = (idxAmount >= 0 ? cols[idxAmount] || '' : '').replace(
      /[$,\s]/g,
      ''
    );
    const amountUsd = Number(rawAmountStr);
    if (!Number.isFinite(amountUsd) || amountUsd === 0) continue;

    const sourceLabel = (idxSource >= 0 ? cols[idxSource] : '') || 'DSP Statement';
    const rawPeriod = idxPeriod >= 0 ? cols[idxPeriod] || '' : '';
    const reportingPeriod = rawPeriod.trim() || new Date().toISOString().slice(0, 7);
    const reference =
      (idxRef >= 0 ? cols[idxRef] : '') ||
      `CSV-${reportingPeriod.replace(/[^a-zA-Z0-9]/g, '')}-${i}`;

    const cleanIsrc = rawIsrc.trim().toLowerCase();
    const cleanUpc = rawUpc.trim().toLowerCase();
    const cleanTitle = rawTitle.trim().toLowerCase();

    const dedupIdentifier = cleanIsrc || cleanUpc || cleanTitle || `row-${i + 1}`;
    const dedupKey = buildDsrDedupKey(dedupIdentifier, reportingPeriod, sourceLabel);

    let isDuplicate = false;
    let duplicateReason: ParsedCsvRoyaltyRow['duplicateReason'] = undefined;
    if (existingDedupKeys.has(dedupKey)) {
      isDuplicate = true;
      duplicateReason = 'Already imported in ledger';
    } else if (seenInFile.has(dedupKey)) {
      isDuplicate = true;
      duplicateReason = 'Duplicate in CSV file';
    } else {
      seenInFile.add(dedupKey);
    }

    const matchedRelease =
      releases.find((rel) => {
        if (
          cleanIsrc &&
          rel.tracks.some((t) => t.isrc.trim().toLowerCase() === cleanIsrc)
        ) {
          return true;
        }
        if (cleanUpc && rel.upc.trim().toLowerCase() === cleanUpc) {
          return true;
        }
        if (cleanTitle && rel.title.trim().toLowerCase() === cleanTitle) {
          return true;
        }
        return false;
      }) || null;

    rows.push({
      rowNumber: i + 1,
      identifier: rawIsrc || rawUpc || rawTitle || `Row ${i + 1}`,
      releaseTitle: rawTitle,
      isrc: rawIsrc,
      upc: rawUpc,
      amountUsd: Number(amountUsd.toFixed(2)),
      sourceLabel,
      reportingPeriod,
      reference,
      dedupKey,
      isDuplicate,
      duplicateReason,
      isAdjustment: amountUsd < 0,
      matchedRelease,
    });
  }

  return rows;
}
