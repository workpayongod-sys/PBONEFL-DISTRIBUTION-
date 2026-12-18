import {
  ArtistAccount,
  BillingInvoice,
  CurrencyCode,
  PlanTier,
  RoyaltyTransaction,
} from '../types';
import {
  formatMoney,
  getMaxProfilesForPlan,
  slugifyReleaseTitle,
} from './currency';

export interface PlanEntitlements {
  activeTier: PlanTier | null;
  tierLabel: 'Unpaid / Free Preview' | PlanTier;
  isActivePaid: boolean;
  isProOrHigher: boolean;
  isEnterprise: boolean;
  maxProfiles: number;
  canAddMultipleProfiles: boolean;
  canCustomRecordLabel: boolean;
  canRoyaltySplits: boolean;
  canSyncedLyricsAndFullCredits: boolean;
  canContentIdAndTikTok: boolean;
  hasPriorityQueue: boolean;
  canSubLabelsAndBulkModeration: boolean;
  canWireAndWisePayouts: boolean;
  canSplitPayoutsAndCsvExport: boolean;
  hasDedicatedOpsContact: boolean;
  canQuarterlyTaxExports: boolean;
}

export function getPlanEntitlements(
  artist?: Pick<
    ArtistAccount,
    'plan' | 'subscriptionStatus' | 'name' | 'labelName' | 'subLabels'
  > | null
): PlanEntitlements {
  const activeTier: PlanTier | null =
    artist && artist.subscriptionStatus === 'Active' && artist.plan
      ? artist.plan
      : null;

  const isActivePaid = activeTier !== null;
  const isProOrHigher =
    activeTier === 'Pro Label' || activeTier === 'Enterprise';
  const isEnterprise = activeTier === 'Enterprise';
  const maxProfiles = getMaxProfilesForPlan(activeTier);

  return {
    activeTier,
    tierLabel: activeTier || 'Unpaid / Free Preview',
    isActivePaid,
    isProOrHigher,
    isEnterprise,
    maxProfiles,
    canAddMultipleProfiles: isProOrHigher,
    canCustomRecordLabel: isProOrHigher,
    canRoyaltySplits: isProOrHigher,
    canSyncedLyricsAndFullCredits: isProOrHigher,
    canContentIdAndTikTok: isProOrHigher,
    hasPriorityQueue: isProOrHigher,
    canSubLabelsAndBulkModeration: isEnterprise,
    canWireAndWisePayouts: isEnterprise,
    canSplitPayoutsAndCsvExport: isEnterprise,
    hasDedicatedOpsContact: isEnterprise,
    canQuarterlyTaxExports: isEnterprise,
  };
}

export interface QuarterlyAccountingPeriodSummary {
  key: string; // e.g. '2026-Q4'
  label: string; // e.g. 'Q4 2026'
  year: number;
  quarter: 1 | 2 | 3 | 4;
  invoiceCount: number;
  subscriptionSpendUsd: number;
  royaltyCreditsUsd: number;
  splitPayoutsUsd: number;
  withdrawalsUsd: number;
  netCashflowUsd: number;
}

function getQuarterFromDate(dateStr: string): { year: number; quarter: 1 | 2 | 3 | 4 } | null {
  const parsed = new Date(dateStr);
  if (Number.isNaN(parsed.getTime())) return null;
  const year = parsed.getUTCFullYear();
  const month = parsed.getUTCMonth();
  const quarter = (Math.floor(month / 3) + 1) as 1 | 2 | 3 | 4;
  return { year, quarter };
}

export function buildQuarterlyAccountingSummaries(
  invoices: BillingInvoice[],
  transactions: RoyaltyTransaction[]
): QuarterlyAccountingPeriodSummary[] {
  const periodMap = new Map<string, QuarterlyAccountingPeriodSummary>();

  const ensurePeriod = (year: number, quarter: 1 | 2 | 3 | 4) => {
    const key = `${year}-Q${quarter}`;
    const existing = periodMap.get(key);
    if (existing) return existing;
    const created: QuarterlyAccountingPeriodSummary = {
      key,
      label: `Q${quarter} ${year}`,
      year,
      quarter,
      invoiceCount: 0,
      subscriptionSpendUsd: 0,
      royaltyCreditsUsd: 0,
      splitPayoutsUsd: 0,
      withdrawalsUsd: 0,
      netCashflowUsd: 0,
    };
    periodMap.set(key, created);
    return created;
  };

  for (const inv of invoices) {
    const q = getQuarterFromDate(inv.date);
    if (!q) continue;
    const entry = ensurePeriod(q.year, q.quarter);
    entry.invoiceCount += 1;
    entry.subscriptionSpendUsd += Number(inv.amountUsd || 0);
  }

  for (const tx of transactions) {
    const q = getQuarterFromDate(tx.date);
    if (!q) continue;
    const entry = ensurePeriod(q.year, q.quarter);
    if (tx.type === 'Withdrawal') {
      entry.withdrawalsUsd += Math.abs(Number(tx.amount || 0));
    } else if (tx.type === 'Split Payout') {
      entry.splitPayoutsUsd += Number(tx.amount || 0);
      entry.royaltyCreditsUsd += Number(tx.amount || 0);
    } else if (tx.amount >= 0) {
      entry.royaltyCreditsUsd += Number(tx.amount || 0);
    }
  }

  const results = Array.from(periodMap.values()).map((row) => ({
    ...row,
    subscriptionSpendUsd: Number(row.subscriptionSpendUsd.toFixed(2)),
    royaltyCreditsUsd: Number(row.royaltyCreditsUsd.toFixed(2)),
    splitPayoutsUsd: Number(row.splitPayoutsUsd.toFixed(2)),
    withdrawalsUsd: Number(row.withdrawalsUsd.toFixed(2)),
    netCashflowUsd: Number(
      (
        row.royaltyCreditsUsd -
        row.withdrawalsUsd -
        row.subscriptionSpendUsd
      ).toFixed(2)
    ),
  }));

  return results.sort((a, b) =>
    a.year !== b.year ? b.year - a.year : b.quarter - a.quarter
  );
}

export function downloadQuarterlyAccountingCsv(
  period: QuarterlyAccountingPeriodSummary,
  invoices: BillingInvoice[],
  transactions: RoyaltyTransaction[],
  artistName: string,
  displayCurrency: CurrencyCode
) {
  const escape = (val: string | number | undefined) =>
    `"${String(val ?? '').replace(/"/g, '""')}"`;

  const periodInvoices = invoices.filter((inv) => {
    const q = getQuarterFromDate(inv.date);
    return q && q.year === period.year && q.quarter === period.quarter;
  });
  const periodTxs = transactions.filter((tx) => {
    const q = getQuarterFromDate(tx.date);
    return q && q.year === period.year && q.quarter === period.quarter;
  });

  const lines: string[] = [
    [
      escape('PBONEFL DISTRIBUTION — QUARTERLY ACCOUNTING & TAX STATEMENT'),
      escape(period.label),
      escape(`Account: ${artistName}`),
      escape(`Display Currency: ${displayCurrency}`),
    ].join(','),
    '',
    [
      escape('Period'),
      escape('Subscription Invoices'),
      escape('Subscription Spend (USD)'),
      escape('Royalty & Split Credits (USD)'),
      escape('Split Allocations (USD)'),
      escape('Completed Withdrawals (USD)'),
      escape('Net Cashflow (USD)'),
    ].join(','),
    [
      escape(period.label),
      escape(period.invoiceCount),
      escape(period.subscriptionSpendUsd.toFixed(2)),
      escape(period.royaltyCreditsUsd.toFixed(2)),
      escape(period.splitPayoutsUsd.toFixed(2)),
      escape(period.withdrawalsUsd.toFixed(2)),
      escape(period.netCashflowUsd.toFixed(2)),
    ].join(','),
    '',
    escape('INVOICE LINE ITEMS'),
    [
      escape('Invoice Number'),
      escape('Date'),
      escape('Plan'),
      escape('Gateway'),
      escape('Paid Amount'),
      escape('USD Equivalent'),
      escape('Reference'),
    ].join(','),
    ...periodInvoices.map((inv) =>
      [
        escape(inv.invoiceNumber),
        escape(inv.date),
        escape(inv.plan),
        escape(inv.gateway),
        escape(`${formatMoney(inv.amount, inv.currency)} (${inv.currency})`),
        escape(inv.amountUsd.toFixed(2)),
        escape(inv.paymentReference),
      ].join(',')
    ),
    '',
    escape('ROYALTY & PAYOUT LEDGER LINE ITEMS'),
    [
      escape('Date'),
      escape('Type'),
      escape('Release'),
      escape('ISRC'),
      escape('Collaborator / Role'),
      escape('Split %'),
      escape('Amount (USD)'),
      escape('Reference'),
      escape('Status'),
    ].join(','),
    ...periodTxs.map((tx) =>
      [
        escape(tx.date),
        escape(tx.type),
        escape(tx.releaseTitle || ''),
        escape(tx.isrc || ''),
        escape(
          tx.collaboratorName
            ? `${tx.collaboratorName}${tx.role ? ` (${tx.role})` : ''}`
            : tx.role || ''
        ),
        escape(
          typeof tx.splitPercentage === 'number' ? `${tx.splitPercentage}%` : ''
        ),
        escape(tx.amount.toFixed(2)),
        escape(tx.reference),
        escape(tx.status),
      ].join(',')
    ),
  ];

  const csv = lines.join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `pbonefl-accounting-${period.key}-${slugifyReleaseTitle(artistName)}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
