import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRightLeft,
  BadgeCheck,
  CheckCircle2,
  Clock,
  Code2,
  Disc,
  DollarSign,
  ExternalLink,
  Eye,
  FileSpreadsheet,
  FileText,
  Lock,
  Mail,
  MessageSquare,
  MessageSquareWarning,
  Percent,
  PlusCircle,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  Star,
  Trash2,
  Tv,
  UploadCloud,
  Users,
  Wallet,
  Webhook,
  X,
  XCircle,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import {
  DSPLiveLinks,
  DspVerificationPlatform,
  DspVerificationStatus,
  Release,
  ReleaseStatus,
  SupportTicketStatus,
} from '../types';
import {
  analyzeLyricsCompliance,
  formatChannelLabel,
  formatDuration,
  formatNumber,
  formatProSummary,
  formatSampleRate,
  generateISRC,
  generateUPC,
  getNormalizedAiDisclosureLabel,
  isLosslessTrackFormat,
  validateDspTitleStyle,
} from '../utils/audioSynth';
import { formatBalance, normalizeDspStatus, sanitizeExternalUrl } from '../utils/currency';
import { checkDuplicateCatalogIdentifiers } from '../utils/dspDelivery';
import { getPlanEntitlements } from '../utils/entitlements';
import {
  getMappingBadgeClass,
  STORE_MAPPING_PLATFORMS,
} from '../utils/profileMapping';
import {
  allocateRoyaltyCents,
  ParsedCsvRoyaltyRow,
  parseRoyaltyStatementCsv,
  resolveCollaboratorWalletAccount,
  resolveSplitConfirmationStatus,
} from '../utils/royaltySplits';
import { AdminB2BApiTab } from './AdminB2BApiTab';
import { AdminDeliveryPipelineView } from './AdminDeliveryPipelineView';
import { AdminPaymentsTab } from './AdminPaymentsTab';
import { AudioPlayer } from './AudioPlayer';
import { DeliveryPayloadModal } from './DeliveryPayloadModal';
import { SUPPORT_EMAIL } from './PlatformFooter';
import { ReleaseLifecycleTracker } from './ReleaseLifecycleTracker';
import { ReleaseSmartLinkCard } from './ReleaseSmartLinkCard';
import { StatusBadge } from './StatusBadge';

export const AdminPanel: React.FC = () => {
  const {
    users,
    releases,
    artists,
    artistProfiles,
    tickets,
    supportTickets,
    platformRatings,
    pendingSplitClaims,
    importedDsrKeys,
    unmatchedIsrcQueue,
    currency,
    bankTransferSubmissions,
    bulkUpdateReleaseStatus,
    updateReleaseAdminDelivery,
    deliverReleaseToStores,
    updateStoreDeliveryStatus,
    markDeliveredStoresLive,
    resolveReleaseTicket,
    updateSupportTicketStatus,
    updateProfileDspVerification,
    creditArtistRoyalty,
    dropReleaseRoyalty,
    reconcileCsvStatementRows,
    resolveUnmatchedIsrcRow,
    dismissUnmatchedIsrcRow,
    navigateToSmartLink,
    addToast,
  } = useStore();

  const [activeSection, setActiveSection] = useState<
    | 'moderation'
    | 'delivery-pipeline'
    | 'b2b-api'
    | 'tickets'
    | 'dsp-verification'
    | 'payouts'
    | 'support-ratings'
    | 'payments'
  >('moderation');
  const [statusFilter, setStatusFilter] = useState<'All' | ReleaseStatus>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [priorityFirstSort, setPriorityFirstSort] = useState(true);
  const [selectedBulkReleaseIds, setSelectedBulkReleaseIds] = useState<string[]>(
    []
  );

  // Review Modal & Delivery Payload Modal state
  const [selectedRelease, setSelectedRelease] = useState<Release | null>(null);
  const [payloadModalRelease, setPayloadModalRelease] =
    useState<Release | null>(null);
  const [feedbackNote, setFeedbackNote] = useState('');
  const [upcInput, setUpcInput] = useState('');
  const [trackIsrcs, setTrackIsrcs] = useState<Record<string, string>>({});
  const [dspLinksInput, setDspLinksInput] = useState<DSPLiveLinks>({});
  const [expandedLyricsId, setExpandedLyricsId] = useState<string | null>(null);
  const [showAllModalStores, setShowAllModalStores] = useState(false);

  // Ticket response inputs keyed by ticketId
  const [ticketResponses, setTicketResponses] = useState<
    Record<string, string>
  >({});

  // DSP Verification admin notes keyed by profileId
  const [dspNotes, setDspNotes] = useState<Record<string, string>>({});

  // Support Tickets & Ratings Inbox state
  const [supportStatusFilter, setSupportStatusFilter] = useState<
    'All' | SupportTicketStatus
  >('All');
  const [supportAdminNotes, setSupportAdminNotes] = useState<
    Record<string, string>
  >({});

  // Payout Manager state
  const [payoutMode, setPayoutMode] = useState<
    'release-drop' | 'csv-import' | 'manual'
  >('release-drop');
  const [dropReleaseId, setDropReleaseId] = useState(releases[0]?.id || '');
  const [dropIsrc, setDropIsrc] = useState(
    releases[0]?.tracks[0]?.isrc || ''
  );
  const [dropAmountUsd, setDropAmountUsd] = useState('');
  const [dropSourceLabel, setDropSourceLabel] = useState('DSP Royalty Drop');
  const [dropReference, setDropReference] = useState('');
  const [csvFileName, setCsvFileName] = useState('');
  const [csvRows, setCsvRows] = useState<ParsedCsvRoyaltyRow[]>([]);
  const [unmatchedTargetMap, setUnmatchedTargetMap] = useState<
    Record<string, string>
  >({});

  const [creditArtistId, setCreditArtistId] = useState(artists[0]?.id || '');
  const [creditAmount, setCreditAmount] = useState('');
  const [creditReason, setCreditReason] = useState('');

  useEffect(() => {
    if (artists.length > 0 && !artists.some((a) => a.id === creditArtistId)) {
      setCreditArtistId(artists[0].id);
    }
  }, [artists, creditArtistId]);

  useEffect(() => {
    if (releases.length > 0 && !releases.some((r) => r.id === dropReleaseId)) {
      setDropReleaseId(releases[0].id);
      setDropIsrc(releases[0].tracks[0]?.isrc || '');
    }
  }, [releases, dropReleaseId]);

  const openReviewModal = (release: Release) => {
    setSelectedRelease(release);
    setShowAllModalStores(false);
    setFeedbackNote(release.feedbackNote || '');
    setUpcInput(release.upc || '');
    const isrcMap: Record<string, string> = {};
    release.tracks.forEach((trk) => {
      isrcMap[trk.id] = trk.isrc || '';
    });
    setTrackIsrcs(isrcMap);
    setDspLinksInput({
      spotify: release.dspLinks?.spotify || '',
      appleMusic: release.dspLinks?.appleMusic || '',
      boomplay: release.dspLinks?.boomplay || '',
      audiomack: release.dspLinks?.audiomack || '',
      youtubeMusic: release.dspLinks?.youtubeMusic || '',
    });
    setExpandedLyricsId(null);
  };

  const handleModerationAction = (targetStatus: ReleaseStatus) => {
    if (!selectedRelease) return;

    const urlValues = Object.values(dspLinksInput).filter(Boolean) as string[];
    for (const raw of urlValues) {
      if (!sanitizeExternalUrl(raw)) {
        addToast({
          title: 'Invalid Live DSP Link',
          description: `Check URL format: "${raw}". Use https:// links.`,
          variant: 'warning',
        });
        return;
      }
    }

    updateReleaseAdminDelivery(selectedRelease.id, {
      status: targetStatus,
      upc: upcInput,
      trackIsrcs,
      dspLinks: dspLinksInput,
      feedbackNote,
    });
    setSelectedRelease(null);
  };

  const handleApplyCredit = (e: React.FormEvent, multiplier = 1) => {
    e.preventDefault();
    if (!creditArtistId) return;
    const numeric = Number(creditAmount);
    if (!Number.isFinite(numeric) || numeric <= 0) return;
    creditArtistRoyalty(creditArtistId, numeric * multiplier, creditReason);
    setCreditAmount('');
    setCreditReason('');
  };

  const selectedDropRelease = useMemo(
    () => releases.find((r) => r.id === dropReleaseId) || null,
    [releases, dropReleaseId]
  );

  const dropPreviewAllocations = useMemo(() => {
    if (!selectedDropRelease) return null;
    const numeric = Number(dropAmountUsd);
    if (!Number.isFinite(numeric) || numeric <= 0) return null;
    const { totalUsd, allocations } = allocateRoyaltyCents(
      numeric,
      selectedDropRelease.splits || [],
      selectedDropRelease.primaryArtist,
      ''
    );
    return {
      totalUsd,
      rows: allocations.map((alloc, idx) => {
        const walletAccount = resolveCollaboratorWalletAccount(
          alloc.split,
          idx === 0,
          selectedDropRelease.artistId,
          artists,
          users
        );
        return {
          ...alloc,
          walletAccount,
        };
      }),
    };
  }, [selectedDropRelease, dropAmountUsd, artists, users]);

  const handleReleaseRoyaltyDrop = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDropRelease) return;
    const numeric = Number(dropAmountUsd);
    if (!Number.isFinite(numeric) || numeric <= 0) return;
    const result = dropReleaseRoyalty(selectedDropRelease.id, numeric, {
      isrc: dropIsrc || selectedDropRelease.tracks[0]?.isrc || '',
      sourceLabel: dropSourceLabel.trim() || 'DSP Royalty Drop',
      reference: dropReference.trim(),
    });
    if (result) {
      setDropAmountUsd('');
      setDropReference('');
    }
  };

  const handleCsvFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCsvFileName(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : '';
      const parsed = parseRoyaltyStatementCsv(
        text,
        releases,
        new Set(importedDsrKeys)
      );
      setCsvRows(parsed);
      if (parsed.length === 0) {
        addToast({
          title: 'No Valid CSV Rows Found',
          description:
            'Include headers like isrc, upc, release_title, amount_usd, dsp, reporting_period, reference (positive payouts or negative -XX.XX adjustments).',
          variant: 'warning',
        });
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleDownloadCsvTemplate = () => {
    const period = new Date().toISOString().slice(0, 7);
    const header =
      'isrc,upc,release_title,amount_usd,dsp,reporting_period,reference';
    const sampleRows = releases.slice(0, 3).map((rel, idx) => {
      const isrc = rel.tracks[0]?.isrc || '';
      const upc = rel.upc || '';
      const title = `"${rel.title.replace(/"/g, '""')}"`;
      return `${isrc},${upc},${title},0.00,Spotify,${period},STMT-${period}-${idx + 1}`;
    });
    const csv = [header, ...sampleRows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'pbonefl-royalty-statement-template.csv';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleProcessCsvBatch = () => {
    const actionableRows = csvRows.filter((r) => !r.isDuplicate);
    if (actionableRows.length === 0) {
      addToast({
        title: 'No Actionable CSV Rows',
        description:
          'All uploaded rows were already imported or duplicated inside the CSV file.',
        variant: 'warning',
      });
      return;
    }
    reconcileCsvStatementRows(csvRows);
    setCsvRows([]);
    setCsvFileName('');
  };

  const platformMetrics = useMemo(() => {
    const totalReleases = releases.length;
    const inReviewCount = releases.filter((r) => r.status === 'In Review').length;
    const liveCount = releases.filter((r) => r.status === 'Live').length;
    const openTicketsCount = tickets.filter((t) => t.status === 'Open').length;
    const pendingDspCount = artistProfiles.filter((prof) => {
      const dv = prof.dspVerification;
      if (!dv) return false;
      return (
        normalizeDspStatus(dv.spotify) === 'Claim Submitted' ||
        normalizeDspStatus(dv.appleMusic) === 'Claim Submitted' ||
        normalizeDspStatus(dv.audiomack) === 'Claim Submitted' ||
        normalizeDspStatus(dv.boomplay) === 'Claim Submitted'
      );
    }).length;
    const totalWalletPool = artists.reduce(
      (sum, a) => sum + a.availableBalance,
      0
    );
    const openSupportCount = supportTickets.filter(
      (t) => t.status !== 'Resolved'
    ).length;
    const pendingTransferCount = bankTransferSubmissions.filter(
      (t) => t.status === 'Pending Transfer Verification'
    ).length;
    return {
      totalReleases,
      inReviewCount,
      liveCount,
      openTicketsCount,
      pendingDspCount,
      totalWalletPool,
      openSupportCount,
      pendingTransferCount,
    };
  }, [
    releases,
    tickets,
    artists,
    artistProfiles,
    supportTickets,
    bankTransferSubmissions,
  ]);

  const isPriorityRelease = (rel: Release) => {
    const owner = artists.find((a) => a.id === rel.artistId);
    return getPlanEntitlements(owner).hasPriorityQueue;
  };

  const enterpriseRosterAccounts = useMemo(() => {
    return artists
      .filter((a) => getPlanEntitlements(a).isEnterprise)
      .map((a) => ({
        artist: a,
        profileCount: artistProfiles.filter((p) => p.ownerUserId === a.id)
          .length,
        releaseCount: releases.filter((r) => r.artistId === a.id).length,
      }));
  }, [artists, artistProfiles, releases]);

  const filteredQueue = useMemo(() => {
    const matching = releases.filter((rel) => {
      const matchesStatus =
        statusFilter === 'All' || rel.status === statusFilter;
      const q = searchQuery.trim().toLowerCase();
      const matchesSearch =
        !q ||
        rel.title.toLowerCase().includes(q) ||
        rel.primaryArtist.toLowerCase().includes(q) ||
        rel.upc.includes(q);
      return matchesStatus && matchesSearch;
    });
    if (!priorityFirstSort) return matching;
    return [...matching].sort((a, b) => {
      const aInRevPrio = a.status === 'In Review' && isPriorityRelease(a) ? 1 : 0;
      const bInRevPrio = b.status === 'In Review' && isPriorityRelease(b) ? 1 : 0;
      if (aInRevPrio !== bInRevPrio) return bInRevPrio - aInRevPrio;
      const aPrio = isPriorityRelease(a) ? 1 : 0;
      const bPrio = isPriorityRelease(b) ? 1 : 0;
      return bPrio - aPrio;
    });
  }, [releases, artists, statusFilter, searchQuery, priorityFirstSort]);

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Header & Section Switch */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4 border-b border-[#2A303C] pb-6">
        <div>
          <div className="flex items-center gap-2 text-xs font-medium text-[#60A5FA] mb-1">
            <ShieldCheck className="w-4 h-4" />
            <span>Platform Administration</span>
          </div>
          <h1 className="text-2xl font-bold text-[#F8FAFC]">
            PBONEFL Admin Panel
          </h1>
          <p className="text-sm text-[#94A3B8] mt-1">
            Moderate releases, assign UPC/ISRC and live DSP links, resolve
            takedown tickets, and configure payment gateways.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg border border-[#2A303C] bg-[#1C2026] self-start">
          <button
            type="button"
            onClick={() => setActiveSection('moderation')}
            className={`px-3.5 py-2 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeSection === 'moderation'
                ? 'bg-[#007BFF] text-[#F8FAFC]'
                : 'text-[#94A3B8] hover:text-[#F8FAFC]'
            }`}
          >
            Moderation Queue ({platformMetrics.inReviewCount})
          </button>
          <button
            type="button"
            onClick={() => setActiveSection('delivery-pipeline')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeSection === 'delivery-pipeline'
                ? 'bg-[#007BFF] text-[#F8FAFC]'
                : 'text-[#94A3B8] hover:text-[#F8FAFC]'
            }`}
          >
            <Send className="w-3.5 h-3.5" />
            <span>DSP Delivery Pipeline ({platformMetrics.totalReleases})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveSection('tickets')}
            className={`px-3.5 py-2 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeSection === 'tickets'
                ? 'bg-[#007BFF] text-[#F8FAFC]'
                : 'text-[#94A3B8] hover:text-[#F8FAFC]'
            }`}
          >
            Takedown & Edit Requests ({platformMetrics.openTicketsCount})
          </button>
          <button
            type="button"
            onClick={() => setActiveSection('dsp-verification')}
            className={`px-3.5 py-2 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeSection === 'dsp-verification'
                ? 'bg-[#007BFF] text-[#F8FAFC]'
                : 'text-[#94A3B8] hover:text-[#F8FAFC]'
            }`}
          >
            DSP Verification ({platformMetrics.pendingDspCount})
          </button>
          <button
            type="button"
            onClick={() => setActiveSection('payouts')}
            className={`px-3.5 py-2 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeSection === 'payouts'
                ? 'bg-[#007BFF] text-[#F8FAFC]'
                : 'text-[#94A3B8] hover:text-[#F8FAFC]'
            }`}
          >
            Payout Manager
          </button>
          <button
            type="button"
            onClick={() => setActiveSection('support-ratings')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeSection === 'support-ratings'
                ? 'bg-[#007BFF] text-[#F8FAFC]'
                : 'text-[#94A3B8] hover:text-[#F8FAFC]'
            }`}
          >
            <MessageSquare className="w-3.5 h-3.5" />
            <span>Support &amp; Ratings ({platformMetrics.openSupportCount})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveSection('b2b-api')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeSection === 'b2b-api'
                ? 'bg-[#007BFF] text-[#F8FAFC]'
                : 'text-[#94A3B8] hover:text-[#F8FAFC]'
            }`}
          >
            <Webhook className="w-3.5 h-3.5" />
            <span>B2B API &amp; Webhooks</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveSection('payments')}
            className={`px-3.5 py-2 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeSection === 'payments'
                ? 'bg-[#007BFF] text-[#F8FAFC]'
                : 'text-[#94A3B8] hover:text-[#F8FAFC]'
            }`}
          >
            {platformMetrics.pendingTransferCount > 0
              ? `Payment Setup & Transfers (${platformMetrics.pendingTransferCount})`
              : 'Payment Setup & Transfers'}
          </button>
        </div>
      </div>

      {/* Platform KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-[#2A303C] bg-[#1C2026] p-5">
          <p className="text-xs text-[#94A3B8]">Total Catalog Releases</p>
          <p className="text-2xl sm:text-3xl font-bold text-[#F8FAFC] font-mono-tabular mt-1.5">
            {platformMetrics.totalReleases}
          </p>
        </div>
        <div className="rounded-xl border border-[#2A303C] bg-[#1C2026] p-5">
          <p className="text-xs text-[#94A3B8]">Awaiting Moderation</p>
          <p className="text-2xl sm:text-3xl font-bold text-amber-400 font-mono-tabular mt-1.5">
            {platformMetrics.inReviewCount}
          </p>
        </div>
        <div className="rounded-xl border border-[#2A303C] bg-[#1C2026] p-5">
          <p className="text-xs text-[#94A3B8]">Live on Stores</p>
          <p className="text-2xl sm:text-3xl font-bold text-emerald-400 font-mono-tabular mt-1.5">
            {platformMetrics.liveCount}
          </p>
        </div>
        <div className="rounded-xl border border-[#2A303C] bg-[#1C2026] p-5">
          <p className="text-xs text-[#94A3B8]">Artist Payable Balance</p>
          <p className="text-2xl sm:text-3xl font-bold text-[#60A5FA] font-mono-tabular mt-1.5">
            {formatBalance(platformMetrics.totalWalletPool, currency)}
          </p>
        </div>
      </div>

      {/* SECTION 1: RELEASE MODERATION QUEUE */}
      {activeSection === 'moderation' && (
        <div className="space-y-5">
          {releases.length === 0 ? (
            <div className="rounded-xl border border-[#2A303C] bg-[#1C2026] p-12 text-center">
              <Disc className="w-10 h-10 text-[#64748B] mx-auto mb-3" />
              <p className="text-base font-semibold text-[#F8FAFC]">
                No releases in the moderation queue
              </p>
              <p className="text-xs text-[#94A3B8] mt-1.5 max-w-md mx-auto">
                Submissions created in the Artist Dashboard via Upload New
                Release will appear here for inspection, ISRC/UPC assignment, and
                store link delivery.
              </p>
            </div>
          ) : (
            <>
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="flex items-center gap-1.5 flex-wrap">
                  {(
                    [
                      'All',
                      'In Review',
                      'Approved',
                      'Processing',
                      'Live',
                      'Action Required',
                      'Taken Down',
                    ] as const
                  ).map((st) => {
                    const active = statusFilter === st;
                    return (
                      <button
                        key={st}
                        type="button"
                        onClick={() => setStatusFilter(st)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                          active
                            ? 'bg-[#007BFF] text-[#F8FAFC]'
                            : 'bg-[#1C2026] text-[#94A3B8] border border-[#2A303C] hover:text-[#F8FAFC]'
                        }`}
                      >
                        {st}
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    onClick={() => setPriorityFirstSort((prev) => !prev)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 border ${
                      priorityFirstSort
                        ? 'border-[#007BFF]/60 bg-[#007BFF]/15 text-[#60A5FA]'
                        : 'border-[#2A303C] bg-[#1C2026] text-[#94A3B8] hover:text-[#F8FAFC]'
                    }`}
                  >
                    Priority Queue First
                  </button>
                </div>

                <div className="relative w-full md:w-72">
                  <Search className="w-4 h-4 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Filter by title, artist, UPC..."
                    className="w-full rounded-lg border border-[#2A303C] bg-[#1C2026] pl-9 pr-3.5 py-2 text-xs text-[#F8FAFC] placeholder-[#64748B] focus:outline-none focus:border-[#007BFF]"
                  />
                </div>
              </div>

              {enterpriseRosterAccounts.length > 0 && (
                <div className="rounded-xl border border-[#2A303C] bg-[#1C2026] px-4 py-3 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2 text-xs">
                    <Users className="w-4 h-4 text-[#007BFF]" />
                    <span className="font-semibold text-[#F8FAFC]">
                      Enterprise Label Roster ({enterpriseRosterAccounts.length})
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {enterpriseRosterAccounts.map((item) => (
                      <span
                        key={item.artist.id}
                        className="px-2.5 py-1 rounded-md border border-[#2A303C] bg-[#121418] text-[11px] text-[#CBD5E1] font-mono-tabular"
                      >
                        <strong className="text-[#F8FAFC] font-sans">
                          {item.artist.labelName || item.artist.name}
                        </strong>{' '}
                        · {item.profileCount} artists · {item.releaseCount} rel
                        {item.artist.subLabels && item.artist.subLabels.length > 0
                          ? ` · ${item.artist.subLabels.length} sub-labels`
                          : ''}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {selectedBulkReleaseIds.length > 0 && (
                <div className="rounded-xl border border-[#007BFF]/45 bg-[#007BFF]/10 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
                  <span className="text-xs font-semibold text-[#F8FAFC] font-mono-tabular">
                    {selectedBulkReleaseIds.length} release
                    {selectedBulkReleaseIds.length === 1 ? '' : 's'} selected
                    for bulk moderation
                  </span>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        bulkUpdateReleaseStatus(
                          selectedBulkReleaseIds,
                          'Approved'
                        );
                        setSelectedBulkReleaseIds([]);
                      }}
                      className="px-3 py-1.5 rounded-md bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-[#F8FAFC] whitespace-nowrap cursor-pointer"
                    >
                      Approve Selected
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        bulkUpdateReleaseStatus(selectedBulkReleaseIds, 'Live');
                        setSelectedBulkReleaseIds([]);
                      }}
                      className="px-3 py-1.5 rounded-md bg-[#007BFF] hover:bg-[#0056D2] text-xs font-semibold text-[#F8FAFC] whitespace-nowrap cursor-pointer"
                    >
                      Mark Selected Live
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        bulkUpdateReleaseStatus(
                          selectedBulkReleaseIds,
                          'In Review'
                        );
                        setSelectedBulkReleaseIds([]);
                      }}
                      className="px-3 py-1.5 rounded-md border border-[#2A303C] bg-[#121418] hover:border-[#007BFF] text-xs font-medium text-[#CBD5E1] whitespace-nowrap cursor-pointer"
                    >
                      Move to In Review
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedBulkReleaseIds([])}
                      className="px-2.5 py-1.5 rounded-md text-xs text-[#94A3B8] hover:text-[#F8FAFC] cursor-pointer"
                    >
                      Clear
                    </button>
                  </div>
                </div>
              )}

              <div className="rounded-xl border border-[#2A303C] bg-[#1C2026] overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-[#2A303C] text-[11px] font-medium text-[#94A3B8]">
                        <th className="py-3.5 pl-4 pr-2 w-9">
                          <input
                            type="checkbox"
                            aria-label="Select all visible releases"
                            checked={
                              filteredQueue.length > 0 &&
                              filteredQueue.every((rel) =>
                                selectedBulkReleaseIds.includes(rel.id)
                              )
                            }
                            onChange={(e) => {
                              if (e.target.checked) {
                                setSelectedBulkReleaseIds(
                                  filteredQueue.map((r) => r.id)
                                );
                              } else {
                                setSelectedBulkReleaseIds([]);
                              }
                            }}
                            className="w-3.5 h-3.5 accent-[#007BFF] cursor-pointer"
                          />
                        </th>
                        <th className="py-3.5 px-4">Release & Artist</th>
                        <th className="py-3.5 px-4">Format</th>
                        <th className="py-3.5 px-4">Submitted</th>
                        <th className="py-3.5 px-4">Target Date</th>
                        <th className="py-3.5 px-4">UPC</th>
                        <th className="py-3.5 px-4">Status</th>
                        <th className="py-3.5 px-5 text-right">Moderation</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#2A303C]">
                      {filteredQueue.map((rel) => {
                        const dupCheck = checkDuplicateCatalogIdentifiers(
                          rel,
                          releases
                        );
                        const hasHygieneIssue =
                          !validateDspTitleStyle(rel.title).valid ||
                          rel.tracks.some(
                            (t) => !validateDspTitleStyle(t.title).valid
                          );
                        const hasLossyTrack = rel.tracks.some(
                          (t) => !isLosslessTrackFormat(t.format, t.isLossless)
                        );
                        const priorityItem = isPriorityRelease(rel);
                        const isChecked = selectedBulkReleaseIds.includes(rel.id);
                        return (
                        <tr
                          key={rel.id}
                          onClick={() => openReviewModal(rel)}
                          className="hover:bg-[#232830] transition-colors cursor-pointer"
                        >
                          <td
                            className="py-3.5 pl-4 pr-2"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <input
                              type="checkbox"
                              aria-label={`Select ${rel.title}`}
                              checked={isChecked}
                              onChange={(e) => {
                                if (e.target.checked) {
                                  setSelectedBulkReleaseIds((prev) =>
                                    prev.includes(rel.id) ? prev : [...prev, rel.id]
                                  );
                                } else {
                                  setSelectedBulkReleaseIds((prev) =>
                                    prev.filter((id) => id !== rel.id)
                                  );
                                }
                              }}
                              className="w-3.5 h-3.5 accent-[#007BFF] cursor-pointer"
                            />
                          </td>
                          <td className="py-3.5 px-4">
                            <div className="flex items-center gap-3 min-w-[220px]">
                              <img
                                src={rel.coverArtUrl}
                                alt={rel.title}
                                referrerPolicy="no-referrer"
                                className="w-11 h-11 rounded-md object-cover border border-[#2A303C] shrink-0 bg-[#121418]"
                              />
                              <div className="min-w-0">
                                <p className="text-sm font-semibold text-[#F8FAFC] truncate">
                                  {rel.title}
                                </p>
                                <p className="text-xs text-[#94A3B8] truncate">
                                  {rel.primaryArtist}
                                  {rel.featuredArtists
                                    ? ` feat. ${rel.featuredArtists}`
                                    : ''}
                                </p>
                                {(priorityItem ||
                                  rel.leaveALegacy ||
                                  rel.youtubeContentId ||
                                  rel.isCatalogTransfer ||
                                  dupCheck.hasAnyDuplicate ||
                                  hasHygieneIssue ||
                                  hasLossyTrack) && (
                                  <div className="flex flex-wrap items-center gap-1 mt-1">
                                    {priorityItem && (
                                      <span className="px-1.5 py-0.5 rounded bg-[#007BFF]/20 border border-[#007BFF]/45 text-[10px] font-semibold text-[#60A5FA]">
                                        Priority Queue
                                      </span>
                                    )}
                                    {dupCheck.hasAnyDuplicate && (
                                      <span className="px-1.5 py-0.5 rounded bg-rose-500/15 border border-rose-500/40 text-[10px] font-semibold text-rose-300">
                                        Duplicate UPC/ISRC
                                      </span>
                                    )}
                                    {hasHygieneIssue && (
                                      <span className="px-1.5 py-0.5 rounded bg-amber-500/15 border border-amber-500/35 text-[10px] font-medium text-amber-300">
                                        Title Hygiene
                                      </span>
                                    )}
                                    {hasLossyTrack && (
                                      <span className="px-1.5 py-0.5 rounded bg-amber-500/15 border border-amber-500/35 text-[10px] font-medium text-amber-200">
                                        Lossy Audio
                                      </span>
                                    )}
                                    {rel.leaveALegacy && (
                                      <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/30 text-[10px] font-medium text-emerald-300">
                                        Legacy Protected
                                      </span>
                                    )}
                                    {rel.youtubeContentId && (
                                      <span className="px-1.5 py-0.5 rounded bg-[#007BFF]/15 border border-[#007BFF]/30 text-[10px] font-medium text-[#60A5FA]">
                                        Content ID Active
                                      </span>
                                    )}
                                    {rel.isCatalogTransfer && (
                                      <span className="px-1.5 py-0.5 rounded bg-amber-500/15 border border-amber-500/30 text-[10px] font-medium text-amber-300">
                                        Catalog Transfer
                                      </span>
                                    )}
                                  </div>
                                )}
                              </div>
                            </div>
                          </td>
                          <td className="py-3.5 px-4 text-xs text-[#CBD5E1] whitespace-nowrap">
                            {rel.type} · {rel.tracks.length} trk
                          </td>
                          <td className="py-3.5 px-4 text-xs text-[#94A3B8] font-mono-tabular whitespace-nowrap">
                            {rel.submittedAt}
                          </td>
                          <td className="py-3.5 px-4 text-xs text-[#94A3B8] font-mono-tabular whitespace-nowrap">
                            {rel.releaseDate}
                          </td>
                          <td className="py-3.5 px-4 text-xs text-[#94A3B8] font-mono-tabular whitespace-nowrap">
                            {rel.upc}
                          </td>
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <StatusBadge status={rel.status} compact />
                          </td>
                          <td className="py-3.5 px-5 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-2">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setPayloadModalRelease(rel);
                                }}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#2A303C] bg-[#121418] hover:border-[#007BFF] text-xs font-medium text-[#CBD5E1] hover:text-[#F8FAFC] transition-colors cursor-pointer"
                              >
                                <Code2 className="w-3.5 h-3.5 text-[#60A5FA]" />
                                <span>Payload</span>
                              </button>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  openReviewModal(rel);
                                }}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#007BFF]/15 border border-[#007BFF]/40 text-xs font-semibold text-[#60A5FA] hover:bg-[#007BFF] hover:text-[#F8FAFC] transition-colors cursor-pointer"
                              >
                                <Eye className="w-3.5 h-3.5" />
                                <span>Review</span>
                              </button>
                            </div>
                          </td>
                        </tr>
                        );
                      })}
                      {filteredQueue.length === 0 && (
                        <tr>
                          <td
                            colSpan={8}
                            className="py-10 text-center text-sm text-[#94A3B8]"
                          >
                            No releases match the current filter.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* SECTION 1B: DSP DELIVERY PIPELINE */}
      {activeSection === 'delivery-pipeline' && (
        <AdminDeliveryPipelineView
          releases={releases}
          tickets={tickets}
          onDeliverToSelectedStores={deliverReleaseToStores}
          onMarkDeliveredLive={markDeliveredStoresLive}
          onUpdateStoreStatus={updateStoreDeliveryStatus}
          onOpenPayloadModal={(rel) => setPayloadModalRelease(rel)}
          onOpenReviewModal={openReviewModal}
          onResolveTicket={resolveReleaseTicket}
          onWarnQcBeforeDelivery={(rel, warnings) =>
            addToast({
              title: `Preflight QC Warnings (${rel.title})`,
              description: warnings[0] || 'Resolve QC warnings before dispatching.',
              variant: 'warning',
            })
          }
        />
      )}

      {/* SECTION 2: TAKEDOWN & METADATA EDIT REQUESTS */}
      {activeSection === 'tickets' && (
        <div className="space-y-4">
          {tickets.length === 0 ? (
            <div className="rounded-xl border border-[#2A303C] bg-[#1C2026] p-12 text-center">
              <MessageSquareWarning className="w-10 h-10 text-[#64748B] mx-auto mb-3" />
              <p className="text-base font-semibold text-[#F8FAFC]">
                No takedown or metadata edit tickets
              </p>
              <p className="text-xs text-[#94A3B8] mt-1.5 max-w-md mx-auto">
                Requests submitted by artists on live releases will appear here
                for completion or takedown execution.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {tickets.map((tkt) => (
                <div
                  key={tkt.id}
                  className="rounded-xl border border-[#2A303C] bg-[#1C2026] p-5 space-y-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                      <div className="flex items-center gap-2.5">
                        <span
                          className={`px-2.5 py-0.5 rounded text-[11px] font-semibold ${
                            tkt.type === 'Takedown'
                              ? 'bg-red-500/15 text-red-300 border border-red-500/30'
                              : 'bg-[#007BFF]/15 text-[#60A5FA] border border-[#007BFF]/30'
                          }`}
                        >
                          {tkt.type}
                        </span>
                        <span
                          className={`px-2.5 py-0.5 rounded text-[11px] font-semibold ${
                            tkt.status === 'Open'
                              ? 'bg-amber-500/15 text-amber-300'
                              : tkt.status === 'Completed'
                                ? 'bg-emerald-500/15 text-emerald-300'
                                : 'bg-[#121418] text-[#94A3B8]'
                          }`}
                        >
                          {tkt.status}
                        </span>
                        <span className="text-xs text-[#94A3B8] font-mono-tabular">
                          {tkt.createdAt}
                        </span>
                      </div>
                      <h3 className="text-base font-bold text-[#F8FAFC] mt-2">
                        {tkt.releaseTitle} — {tkt.artistName}
                      </h3>
                      <p className="text-xs text-[#CBD5E1] mt-1 leading-relaxed">
                        {tkt.details}
                      </p>
                    </div>
                  </div>

                  {tkt.status === 'Open' ? (
                    <div className="pt-3 border-t border-[#2A303C] flex flex-col sm:flex-row sm:items-center gap-3">
                      <input
                        type="text"
                        value={ticketResponses[tkt.id] || ''}
                        onChange={(e) =>
                          setTicketResponses((prev) => ({
                            ...prev,
                            [tkt.id]: e.target.value,
                          }))
                        }
                        placeholder="Optional resolution note for artist..."
                        className="flex-1 rounded-lg border border-[#2A303C] bg-[#121418] px-3.5 py-2 text-xs text-[#F8FAFC] placeholder-[#64748B] focus:outline-none focus:border-[#007BFF]"
                      />
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            resolveReleaseTicket(
                              tkt.id,
                              'Declined',
                              ticketResponses[tkt.id] || ''
                            )
                          }
                          className="px-3.5 py-2 rounded-lg border border-[#2A303C] bg-[#121418] text-xs font-medium text-[#CBD5E1] hover:text-red-300 cursor-pointer"
                        >
                          Decline
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            resolveReleaseTicket(
                              tkt.id,
                              'Completed',
                              ticketResponses[tkt.id] || '',
                              tkt.type === 'Takedown'
                            )
                          }
                          className="px-4 py-2 rounded-lg bg-[#007BFF] hover:bg-[#0056D2] text-xs font-semibold text-[#F8FAFC] cursor-pointer"
                        >
                          {tkt.type === 'Takedown'
                            ? 'Execute Takedown & Complete'
                            : 'Mark Completed'}
                        </button>
                      </div>
                    </div>
                  ) : (
                    tkt.adminResponse && (
                      <p className="text-xs text-[#94A3B8] pt-3 border-t border-[#2A303C]">
                        Admin Response: {tkt.adminResponse}
                      </p>
                    )
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* SECTION 2B: DSP VERIFICATION & ACCESS REQUESTS */}
      {activeSection === 'dsp-verification' && (
        <div className="space-y-4">
          {artistProfiles.length === 0 ? (
            <div className="rounded-xl border border-[#2A303C] bg-[#1C2026] p-12 text-center">
              <BadgeCheck className="w-10 h-10 text-[#64748B] mx-auto mb-3" />
              <p className="text-base font-semibold text-[#F8FAFC]">
                No artist profiles registered yet
              </p>
              <p className="text-xs text-[#94A3B8] mt-1.5 max-w-md mx-auto">
                Artist profiles and Spotify, Apple Music, Audiomack, or Boomplay
                verification requests will appear here for status updates.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {artistProfiles.map((prof) => {
                const owner = artists.find((a) => a.id === prof.ownerUserId);
                const dv = prof.dspVerification || {};
                const platforms: {
                  key: DspVerificationPlatform;
                  label: string;
                  url?: string;
                }[] = [
                  {
                    key: 'spotify',
                    label: 'Spotify for Artists',
                    url: prof.spotifyUrl,
                  },
                  {
                    key: 'appleMusic',
                    label: 'Apple Music for Artists',
                    url: prof.appleMusicUrl,
                  },
                  {
                    key: 'audiomack',
                    label: 'Audiomack Creator',
                    url: prof.audiomackUrl,
                  },
                  {
                    key: 'boomplay',
                    label: 'Boomplay Artist Portal',
                    url: prof.boomplayUrl,
                  },
                ];
                const noteValue =
                  dspNotes[prof.id] !== undefined
                    ? dspNotes[prof.id]
                    : dv.note || '';

                return (
                  <div
                    key={prof.id}
                    className="rounded-xl border border-[#2A303C] bg-[#1C2026] p-5 space-y-4"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-[#2A303C]">
                      <div className="flex items-center gap-3.5">
                        {prof.avatarUrl ? (
                          <img
                            src={prof.avatarUrl}
                            alt={prof.stageName}
                            referrerPolicy="no-referrer"
                            className="w-12 h-12 rounded-lg object-cover border border-[#2A303C] bg-[#121418]"
                          />
                        ) : (
                          <div className="w-12 h-12 rounded-lg border border-[#2A303C] bg-[#121418] flex items-center justify-center text-sm font-bold text-[#60A5FA]">
                            {prof.stageName.slice(0, 2).toUpperCase()}
                          </div>
                        )}
                        <div>
                          <h3 className="text-base font-bold text-[#F8FAFC]">
                            {prof.stageName}
                          </h3>
                          <p className="text-xs text-[#94A3B8]">
                            {prof.primaryGenre}
                            {prof.secondaryGenre
                              ? ` · ${prof.secondaryGenre}`
                              : ''}
                            {owner
                              ? ` · Account: ${owner.name} (${owner.email})`
                              : ''}
                          </p>
                          {dv.requestedAt && (
                            <p className="text-[11px] text-[#60A5FA] font-mono-tabular mt-0.5">
                              Last Request: {dv.requestedAt}
                            </p>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {platforms.map((plat) => {
                        const status: DspVerificationStatus = normalizeDspStatus(
                          dv[plat.key]
                        );
                        const safeHref = plat.url
                          ? sanitizeExternalUrl(plat.url)
                          : null;
                        return (
                          <div
                            key={plat.key}
                            className="rounded-lg border border-[#2A303C] bg-[#121418] p-3.5 space-y-2.5"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-semibold text-[#F8FAFC]">
                                {plat.label}
                              </span>
                              <span
                                className={`px-2 py-0.5 rounded text-[10px] font-semibold border ${
                                  status === 'Verified / Connected'
                                    ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300'
                                    : status === 'Claim Submitted'
                                      ? 'bg-amber-500/15 border-amber-500/35 text-amber-300'
                                      : 'bg-[#1C2026] border-[#2A303C] text-[#94A3B8]'
                                }`}
                              >
                                {status}
                              </span>
                            </div>
                            <p className="text-[11px] text-[#94A3B8] truncate">
                              {safeHref ? (
                                <a
                                  href={safeHref}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="text-[#60A5FA] hover:underline"
                                >
                                  {plat.url}
                                </a>
                              ) : (
                                plat.url || 'No profile URL linked yet'
                              )}
                            </p>
                            <div className="flex flex-wrap items-center gap-1.5 pt-1">
                              {(
                                [
                                  'Not Started',
                                  'Claim Submitted',
                                  'Verified / Connected',
                                ] as DspVerificationStatus[]
                              ).map((st) => {
                                const active = status === st;
                                return (
                                  <button
                                    key={st}
                                    type="button"
                                    onClick={() =>
                                      updateProfileDspVerification(
                                        prof.id,
                                        plat.key,
                                        st,
                                        noteValue
                                      )
                                    }
                                    className={`px-2.5 py-1 rounded text-[11px] font-medium border transition-colors cursor-pointer ${
                                      active
                                        ? st === 'Verified / Connected'
                                          ? 'bg-emerald-600 border-emerald-500 text-[#F8FAFC]'
                                          : st === 'Claim Submitted'
                                            ? 'bg-amber-500/25 border-amber-400 text-amber-200'
                                            : 'bg-[#2A303C] border-[#475569] text-[#F8FAFC]'
                                        : 'bg-[#1C2026] border-[#2A303C] text-[#94A3B8] hover:text-[#F8FAFC]'
                                    }`}
                                  >
                                    {st}
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {dv.mappingNote && (
                      <div className="rounded-lg border border-amber-500/35 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-200">
                        <strong className="text-amber-300">
                          Artist Profile-Mapping / Separation Note:{' '}
                        </strong>
                        {dv.mappingNote}
                      </div>
                    )}

                    <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 pt-2 border-t border-[#2A303C]">
                      <input
                        type="text"
                        value={noteValue}
                        onChange={(e) =>
                          setDspNotes((prev) => ({
                            ...prev,
                            [prof.id]: e.target.value,
                          }))
                        }
                        placeholder="Optional DSP verification note (applied when updating status above)..."
                        className="flex-1 rounded-lg border border-[#2A303C] bg-[#121418] px-3.5 py-2 text-xs text-[#F8FAFC] placeholder-[#64748B] focus:outline-none focus:border-[#007BFF]"
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* SECTION 3: PAYOUT & ROYALTY MANAGER */}
      {activeSection === 'payouts' && (
        <>
          {artists.length === 0 && releases.length === 0 ? (
            <div className="rounded-xl border border-[#2A303C] bg-[#1C2026] p-12 text-center">
              <Users className="w-10 h-10 text-[#64748B] mx-auto mb-3" />
              <p className="text-base font-semibold text-[#F8FAFC]">
                No registered artist accounts yet
              </p>
              <p className="text-xs text-[#94A3B8] mt-1.5 max-w-md mx-auto">
                Once artists sign up or sign in, their accounts and royalty
                wallets will appear here for balance credits, automatic release
                splits, and CSV statement drops.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              {/* Left: Artist Roster & Balances + Pending Claims */}
              <div className="lg:col-span-6 space-y-6">
                <div className="rounded-xl border border-[#2A303C] bg-[#1C2026] overflow-hidden">
                  <div className="px-6 py-4 border-b border-[#2A303C]">
                    <h2 className="text-base font-semibold text-[#F8FAFC]">
                      Artist Wallets & Balances
                    </h2>
                    <p className="text-xs text-[#94A3B8] mt-0.5">
                      Live wallet balances updated automatically on every
                      release royalty drop.
                    </p>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-[#2A303C] text-[11px] font-medium text-[#94A3B8]">
                          <th className="py-3 px-6">Artist / Imprint</th>
                          <th className="py-3 px-4">Plan</th>
                          <th className="py-3 px-4 text-right">Lifetime</th>
                          <th className="py-3 px-6 text-right">
                            Available Balance
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#2A303C]">
                        {artists.map((artist) => {
                          const selected = creditArtistId === artist.id;
                          return (
                            <tr
                              key={artist.id}
                              onClick={() => setCreditArtistId(artist.id)}
                              className={`cursor-pointer transition-colors ${
                                selected
                                  ? 'bg-[#007BFF]/12'
                                  : 'hover:bg-[#232830]'
                              }`}
                            >
                              <td className="py-3.5 px-6">
                                <p className="text-sm font-semibold text-[#F8FAFC]">
                                  {artist.name}
                                </p>
                                <p className="text-xs text-[#94A3B8]">
                                  {artist.email || artist.labelName} ·{' '}
                                  {artist.payoutMethod}
                                </p>
                              </td>
                              <td className="py-3.5 px-4 text-xs text-[#CBD5E1] whitespace-nowrap">
                                {artist.plan || 'Inactive'}
                              </td>
                              <td className="py-3.5 px-4 text-xs text-[#94A3B8] font-mono-tabular text-right whitespace-nowrap">
                                {formatBalance(
                                  artist.lifetimeEarnings,
                                  currency
                                )}
                              </td>
                              <td className="py-3.5 px-6 text-sm font-bold text-[#60A5FA] font-mono-tabular text-right whitespace-nowrap">
                                {formatBalance(
                                  artist.availableBalance,
                                  currency
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>

                {pendingSplitClaims.length > 0 && (
                  <div className="rounded-xl border border-amber-500/30 bg-[#1C2026] overflow-hidden">
                    <div className="px-6 py-4 border-b border-[#2A303C] flex items-center justify-between gap-2">
                      <div>
                        <h3 className="text-sm font-semibold text-[#F8FAFC]">
                          Pending Collaborator Split Escrow (
                          {pendingSplitClaims.length})
                        </h3>
                        <p className="text-xs text-[#94A3B8] mt-0.5">
                          Held until listed collaborator registers with matching
                          email or handle.
                        </p>
                      </div>
                    </div>
                    <div className="divide-y divide-[#2A303C] max-h-60 overflow-y-auto">
                      {pendingSplitClaims.map((claim) => (
                        <div
                          key={claim.id}
                          className="px-6 py-3 flex items-center justify-between gap-3 text-xs"
                        >
                          <div className="min-w-0">
                            <p className="font-semibold text-[#F8FAFC] truncate">
                              {claim.collaboratorName} ({claim.role})
                            </p>
                            <p className="text-[#94A3B8] truncate">
                              {claim.recipientRef} · {claim.releaseTitle}{' '}
                              ({claim.splitPercentage}%)
                            </p>
                          </div>
                          <span className="font-mono-tabular font-bold text-amber-300 shrink-0">
                            {formatBalance(claim.amountUsd, currency)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Right: Auto-Split Drop, CSV Importer, or Manual Adjustment */}
              <div className="lg:col-span-6 rounded-xl border border-[#2A303C] bg-[#1C2026] p-6">
                <div className="flex flex-wrap items-center gap-2 pb-4 border-b border-[#2A303C]">
                  <button
                    type="button"
                    onClick={() => setPayoutMode('release-drop')}
                    className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                      payoutMode === 'release-drop'
                        ? 'bg-[#007BFF] text-[#F8FAFC]'
                        : 'border border-[#2A303C] bg-[#121418] text-[#94A3B8] hover:text-[#F8FAFC]'
                    }`}
                  >
                    <Percent className="w-3.5 h-3.5" />
                    <span>Drop Release Royalties</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPayoutMode('csv-import')}
                    className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                      payoutMode === 'csv-import'
                        ? 'bg-[#007BFF] text-[#F8FAFC]'
                        : 'border border-[#2A303C] bg-[#121418] text-[#94A3B8] hover:text-[#F8FAFC]'
                    }`}
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5" />
                    <span>
                      CSV Statement Importer
                      {unmatchedIsrcQueue.length > 0
                        ? ` (${unmatchedIsrcQueue.length} Unmatched)`
                        : ''}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPayoutMode('manual')}
                    className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                      payoutMode === 'manual'
                        ? 'bg-[#007BFF] text-[#F8FAFC]'
                        : 'border border-[#2A303C] bg-[#121418] text-[#94A3B8] hover:text-[#F8FAFC]'
                    }`}
                  >
                    <Wallet className="w-3.5 h-3.5" />
                    <span>Direct Adjustment</span>
                  </button>
                </div>

                {/* MODE 1: DROP RELEASE ROYALTIES (AUTO-SPLIT) */}
                {payoutMode === 'release-drop' && (
                  <form
                    onSubmit={handleReleaseRoyaltyDrop}
                    className="mt-5 space-y-4"
                  >
                    <div>
                      <h3 className="text-sm font-semibold text-[#F8FAFC]">
                        Release Royalty Drop & Automatic Split Engine
                      </h3>
                      <p className="text-xs text-[#94A3B8] mt-0.5">
                        Dropping funds to a release automatically splits and
                        credits every collaborator&apos;s wallet by their saved
                        Master Split %.
                      </p>
                    </div>

                    {releases.length === 0 ? (
                      <div className="rounded-lg border border-dashed border-[#2A303C] bg-[#121418] p-6 text-center text-xs text-[#94A3B8]">
                        No releases submitted yet. Once a release is created,
                        select it here to drop and auto-split royalties.
                      </div>
                    ) : (
                      <>
                        <div>
                          <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                            Target Release
                          </label>
                          <select
                            value={dropReleaseId}
                            onChange={(e) => {
                              const nextId = e.target.value;
                              setDropReleaseId(nextId);
                              const rel = releases.find((r) => r.id === nextId);
                              setDropIsrc(rel?.tracks[0]?.isrc || '');
                            }}
                            className="w-full rounded-lg border border-[#2A303C] bg-[#121418] px-3.5 py-2.5 text-sm text-[#F8FAFC] focus:outline-none focus:border-[#007BFF]"
                          >
                            {releases.map((rel) => (
                              <option key={rel.id} value={rel.id}>
                                {rel.title} — {rel.primaryArtist} (
                                {(rel.splits || []).length || 1} split
                                {(rel.splits || []).length === 1 ? '' : 's'})
                              </option>
                            ))}
                          </select>
                        </div>

                        {selectedDropRelease &&
                          selectedDropRelease.tracks.length > 0 && (
                            <div>
                              <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                                Track / ISRC Reference
                              </label>
                              <select
                                value={dropIsrc}
                                onChange={(e) => setDropIsrc(e.target.value)}
                                className="w-full rounded-lg border border-[#2A303C] bg-[#121418] px-3.5 py-2.5 text-xs text-[#F8FAFC] font-mono-tabular focus:outline-none focus:border-[#007BFF]"
                              >
                                {selectedDropRelease.tracks.map((trk) => (
                                  <option key={trk.id} value={trk.isrc}>
                                    Track {trk.trackNumber}: {trk.title} —{' '}
                                    {trk.isrc || 'No ISRC'}
                                  </option>
                                ))}
                              </select>
                            </div>
                          )}

                        <div>
                          <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                            Gross Royalty Drop Amount (USD)
                          </label>
                          <div className="relative">
                            <DollarSign className="w-4 h-4 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2" />
                            <input
                              type="number"
                              step="0.01"
                              min="0.01"
                              required
                              value={dropAmountUsd}
                              onChange={(e) => setDropAmountUsd(e.target.value)}
                              placeholder="0.00"
                              className="w-full rounded-lg border border-[#2A303C] bg-[#121418] pl-9 pr-3.5 py-2.5 text-sm text-[#F8FAFC] font-mono-tabular placeholder-[#64748B] focus:outline-none focus:border-[#007BFF]"
                            />
                          </div>
                          <div className="flex flex-wrap items-center gap-2 mt-2">
                            {['50', '100', '250', '1000'].map((preset) => (
                              <button
                                key={preset}
                                type="button"
                                onClick={() => setDropAmountUsd(preset)}
                                className="px-2.5 py-1 rounded border border-[#2A303C] bg-[#121418] text-xs font-mono-tabular text-[#94A3B8] hover:text-[#F8FAFC] cursor-pointer"
                              >
                                +${formatNumber(Number(preset))}
                              </button>
                            ))}
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                              DSP / Source Label
                            </label>
                            <input
                              type="text"
                              value={dropSourceLabel}
                              onChange={(e) =>
                                setDropSourceLabel(e.target.value)
                              }
                              placeholder="Spotify / Apple Music"
                              className="w-full rounded-lg border border-[#2A303C] bg-[#121418] px-3 py-2 text-xs text-[#F8FAFC] focus:outline-none focus:border-[#007BFF]"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                              Statement Reference (Optional)
                            </label>
                            <input
                              type="text"
                              value={dropReference}
                              onChange={(e) => setDropReference(e.target.value)}
                              placeholder="Auto-generated if blank"
                              className="w-full rounded-lg border border-[#2A303C] bg-[#121418] px-3 py-2 text-xs text-[#F8FAFC] font-mono-tabular focus:outline-none focus:border-[#007BFF]"
                            />
                          </div>
                        </div>

                        {/* Live Collaborator Split Preview */}
                        {selectedDropRelease && (
                          <div className="rounded-lg border border-[#2A303C] bg-[#121418] p-3.5 space-y-2.5">
                            <div className="flex items-center justify-between text-xs">
                              <span className="font-semibold text-[#F8FAFC]">
                                Live Collaborator Auto-Split Preview
                              </span>
                              {dropPreviewAllocations && (
                                <span className="font-mono-tabular font-bold text-emerald-400">
                                  Total:{' '}
                                  {formatBalance(
                                    dropPreviewAllocations.totalUsd,
                                    currency
                                  )}
                                </span>
                              )}
                            </div>

                            {dropPreviewAllocations ? (
                              <div className="space-y-1.5">
                                {dropPreviewAllocations.rows.map((row, idx) => (
                                  <div
                                    key={`${row.split.id}-${idx}`}
                                    className="flex items-center justify-between gap-2 text-xs py-1.5 border-t border-[#2A303C]/70 first:border-t-0"
                                  >
                                    <div className="min-w-0">
                                      <p className="font-medium text-[#F8FAFC] truncate">
                                        {row.split.name}{' '}
                                        <span className="text-[#94A3B8]">
                                          ({row.split.role} ·{' '}
                                          {row.effectivePct}%)
                                        </span>
                                      </p>
                                      <p className="text-[11px] text-[#94A3B8] truncate">
                                        {row.walletAccount
                                          ? `Credits wallet: ${row.walletAccount.name}`
                                          : `Escrow claim for: ${row.split.email || 'Unassigned email'}`}
                                      </p>
                                    </div>
                                    <span className="font-mono-tabular font-bold text-[#60A5FA] shrink-0">
                                      +{formatBalance(row.amountUsd, currency)}
                                    </span>
                                  </div>
                                ))}
                              </div>
                            ) : (
                              <p className="text-[11px] text-[#94A3B8]">
                                Enter a USD amount above to preview exact
                                collaborator wallet shares.
                              </p>
                            )}
                          </div>
                        )}

                        <button
                          type="submit"
                          className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#007BFF] hover:bg-[#0056D2] text-xs font-semibold text-[#F8FAFC] cursor-pointer"
                        >
                          <PlusCircle className="w-4 h-4" />
                          <span>Drop & Auto-Split Royalties</span>
                        </button>
                      </>
                    )}
                  </form>
                )}

                {/* MODE 2: CSV ROYALTY STATEMENT IMPORTER */}
                {payoutMode === 'csv-import' && (
                  <div className="mt-5 space-y-4">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <h3 className="text-sm font-semibold text-[#F8FAFC]">
                          CSV Royalty Statement Importer &amp; DSR Reconciliation
                        </h3>
                        <p className="text-xs text-[#94A3B8] mt-0.5">
                          Upload DSP accounting CSVs (ISRC, UPC, or Release
                          Title). Supports deduplication by Period + DSP,
                          negative adjustment rows, and unmatched ISRC review
                          queuing.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={handleDownloadCsvTemplate}
                        className="px-2.5 py-1.5 rounded-md border border-[#2A303C] bg-[#121418] hover:border-[#007BFF] text-[11px] font-medium text-[#CBD5E1] hover:text-[#F8FAFC] cursor-pointer"
                      >
                        Download CSV Template
                      </button>
                    </div>

                    <label className="block rounded-xl border border-dashed border-[#2A303C] hover:border-[#007BFF] bg-[#121418] p-6 text-center cursor-pointer transition-colors">
                      <UploadCloud className="w-7 h-7 text-[#007BFF] mx-auto mb-2" />
                      <p className="text-xs font-semibold text-[#F8FAFC]">
                        {csvFileName
                          ? `Loaded: ${csvFileName}`
                          : 'Click to Upload Royalty Statement (.csv)'}
                      </p>
                      <p className="text-[11px] text-[#94A3B8] mt-1 font-mono-tabular">
                        Columns: isrc, upc, release_title, amount_usd, dsp,
                        reporting_period, reference
                      </p>
                      <input
                        type="file"
                        accept=".csv,text/csv"
                        onChange={handleCsvFileUpload}
                        className="hidden"
                      />
                    </label>

                    {csvRows.length > 0 && (
                      <div className="space-y-3">
                        <div className="rounded-lg border border-[#2A303C] bg-[#121418] divide-y divide-[#2A303C] max-h-72 overflow-y-auto">
                          {csvRows.map((row) => (
                            <div
                              key={row.rowNumber}
                              className="px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs"
                            >
                              <div className="min-w-0">
                                <p className="font-medium text-[#F8FAFC] truncate">
                                  {row.matchedRelease
                                    ? row.matchedRelease.title
                                    : row.identifier}
                                </p>
                                <p className="text-[11px] text-[#94A3B8] truncate font-mono-tabular">
                                  {row.sourceLabel} · Period:{' '}
                                  {row.reportingPeriod}
                                  {row.matchedRelease
                                    ? ` · ${(row.matchedRelease.splits || []).length || 1} split(s)`
                                    : ' · Unmatched ISRC / UPC / Title'}
                                </p>
                                {row.isDuplicate && row.duplicateReason && (
                                  <p className="text-[10px] text-rose-300 mt-0.5">
                                    {row.duplicateReason} ({row.dedupKey})
                                  </p>
                                )}
                              </div>
                              <div className="text-right shrink-0">
                                <p
                                  className={`font-mono-tabular font-bold ${
                                    row.isAdjustment
                                      ? 'text-amber-300'
                                      : 'text-[#F8FAFC]'
                                  }`}
                                >
                                  {row.amountUsd < 0 ? '-' : ''}$
                                  {Math.abs(row.amountUsd).toFixed(2)}
                                </p>
                                <span
                                  className={`text-[10px] font-medium ${
                                    row.isDuplicate
                                      ? 'text-rose-400'
                                      : row.matchedRelease
                                        ? row.isAdjustment
                                          ? 'text-amber-300'
                                          : 'text-emerald-400'
                                        : 'text-[#60A5FA]'
                                  }`}
                                >
                                  {row.isDuplicate
                                    ? 'Skipped Duplicate'
                                    : row.matchedRelease
                                      ? row.isAdjustment
                                        ? 'Adjustment'
                                        : 'Matched'
                                      : 'Unmatched → Queue'}
                                </span>
                              </div>
                            </div>
                          ))}
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <span className="text-[11px] text-[#94A3B8] font-mono-tabular">
                            Matched:{' '}
                            {
                              csvRows.filter(
                                (r) => !r.isDuplicate && r.matchedRelease
                              ).length
                            }{' '}
                            · Unmatched:{' '}
                            {
                              csvRows.filter(
                                (r) => !r.isDuplicate && !r.matchedRelease
                              ).length
                            }{' '}
                            · Duplicates:{' '}
                            {csvRows.filter((r) => r.isDuplicate).length}
                          </span>
                          <button
                            type="button"
                            disabled={!csvRows.some((r) => !r.isDuplicate)}
                            onClick={handleProcessCsvBatch}
                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#007BFF] hover:bg-[#0056D2] disabled:opacity-50 disabled:cursor-not-allowed text-xs font-semibold text-[#F8FAFC] cursor-pointer"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Reconcile &amp; Auto-Split CSV</span>
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Persistent Unmatched ISRCs Review Queue */}
                    <div className="pt-4 border-t border-[#2A303C] space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <h4 className="text-xs font-semibold text-[#F8FAFC]">
                            Unmatched ISRCs Review Queue (
                            {unmatchedIsrcQueue.length})
                          </h4>
                          <p className="text-[11px] text-[#94A3B8]">
                            Match unmatched DSR rows to an existing catalog
                            release to credit splits immediately, or dismiss.
                          </p>
                        </div>
                      </div>

                      {unmatchedIsrcQueue.length === 0 ? (
                        <div className="rounded-lg border border-[#2A303C] bg-[#121418] px-4 py-3 text-[11px] text-[#64748B]">
                          No unmatched DSR statement rows waiting for review.
                        </div>
                      ) : (
                        <div className="rounded-lg border border-amber-500/35 bg-[#121418] divide-y divide-[#2A303C] max-h-72 overflow-y-auto">
                          {unmatchedIsrcQueue.map((entry) => {
                            const selectedTargetId =
                              unmatchedTargetMap[entry.id] ||
                              releases[0]?.id ||
                              '';
                            return (
                              <div
                                key={entry.id}
                                className="p-3 space-y-2 text-xs"
                              >
                                <div className="flex items-start justify-between gap-2">
                                  <div className="min-w-0">
                                    <p className="font-semibold text-[#F8FAFC] truncate font-mono-tabular">
                                      {entry.isrc ||
                                        entry.upc ||
                                        entry.identifier}
                                      {entry.releaseTitle
                                        ? ` · ${entry.releaseTitle}`
                                        : ''}
                                    </p>
                                    <p className="text-[11px] text-[#94A3B8] font-mono-tabular">
                                      {entry.sourceLabel} · Period:{' '}
                                      {entry.reportingPeriod} · Ref:{' '}
                                      {entry.reference}
                                    </p>
                                  </div>
                                  <span
                                    className={`font-mono-tabular font-bold shrink-0 ${
                                      entry.amountUsd < 0
                                        ? 'text-amber-300'
                                        : 'text-emerald-400'
                                    }`}
                                  >
                                    {entry.amountUsd < 0 ? '-' : '+'}$
                                    {Math.abs(entry.amountUsd).toFixed(2)}
                                  </span>
                                </div>
                                <div className="flex flex-wrap items-center gap-2">
                                  <select
                                    value={selectedTargetId}
                                    onChange={(e) =>
                                      setUnmatchedTargetMap((prev) => ({
                                        ...prev,
                                        [entry.id]: e.target.value,
                                      }))
                                    }
                                    className="flex-1 min-w-[160px] rounded border border-[#2A303C] bg-[#1C2026] px-2.5 py-1.5 text-[11px] text-[#F8FAFC] focus:outline-none focus:border-[#007BFF]"
                                  >
                                    {releases.map((rel) => (
                                      <option key={rel.id} value={rel.id}>
                                        {rel.title} — {rel.primaryArtist}
                                      </option>
                                    ))}
                                  </select>
                                  <button
                                    type="button"
                                    disabled={!selectedTargetId}
                                    onClick={() =>
                                      resolveUnmatchedIsrcRow(
                                        entry.id,
                                        selectedTargetId
                                      )
                                    }
                                    className="px-2.5 py-1.5 rounded bg-[#007BFF] hover:bg-[#0056D2] disabled:opacity-50 text-[11px] font-semibold text-[#F8FAFC] cursor-pointer"
                                  >
                                    Match &amp; Credit
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      dismissUnmatchedIsrcRow(entry.id)
                                    }
                                    className="p-1.5 rounded border border-[#2A303C] bg-[#1C2026] text-[#94A3B8] hover:text-red-400 cursor-pointer"
                                    title="Dismiss row"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* MODE 3: DIRECT ACCOUNT ADJUSTMENT */}
                {payoutMode === 'manual' && (
                  <form
                    onSubmit={(e) => handleApplyCredit(e, 1)}
                    className="mt-5 space-y-4"
                  >
                    <div>
                      <h3 className="text-sm font-semibold text-[#F8FAFC]">
                        Credit / Adjust Artist Balance
                      </h3>
                      <p className="text-xs text-[#94A3B8] mt-0.5">
                        Record direct account credits or manual balance
                        deductions.
                      </p>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                        Target Account
                      </label>
                      <select
                        value={creditArtistId}
                        onChange={(e) => setCreditArtistId(e.target.value)}
                        className="w-full rounded-lg border border-[#2A303C] bg-[#121418] px-3.5 py-2.5 text-sm text-[#F8FAFC] focus:outline-none focus:border-[#007BFF]"
                      >
                        {artists.map((a) => (
                          <option key={a.id} value={a.id}>
                            {a.name} — Current:{' '}
                            {formatBalance(a.availableBalance, currency)}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                        Adjustment Amount (USD)
                      </label>
                      <div className="relative">
                        <DollarSign className="w-4 h-4 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          type="number"
                          step="0.01"
                          min="0.01"
                          required
                          value={creditAmount}
                          onChange={(e) => setCreditAmount(e.target.value)}
                          placeholder="0.00"
                          className="w-full rounded-lg border border-[#2A303C] bg-[#121418] pl-9 pr-3.5 py-2.5 text-sm text-[#F8FAFC] font-mono-tabular placeholder-[#64748B] focus:outline-none focus:border-[#007BFF]"
                        />
                      </div>
                      <div className="flex items-center gap-2 mt-2">
                        {['50', '250', '1000'].map((preset) => (
                          <button
                            key={preset}
                            type="button"
                            onClick={() => setCreditAmount(preset)}
                            className="px-2.5 py-1 rounded border border-[#2A303C] bg-[#121418] text-xs font-mono-tabular text-[#94A3B8] hover:text-[#F8FAFC] cursor-pointer"
                          >
                            +${formatNumber(Number(preset))}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                        Settlement Note / Reference
                      </label>
                      <input
                        type="text"
                        value={creditReason}
                        onChange={(e) => setCreditReason(e.target.value)}
                        placeholder="Enter settlement description or reference"
                        className="w-full rounded-lg border border-[#2A303C] bg-[#121418] px-3.5 py-2.5 text-sm text-[#F8FAFC] placeholder-[#64748B] focus:outline-none focus:border-[#007BFF]"
                      />
                    </div>

                    <div className="pt-2 grid grid-cols-2 gap-3">
                      <button
                        type="submit"
                        className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#007BFF] hover:bg-[#0056D2] text-xs font-semibold text-[#F8FAFC] cursor-pointer"
                      >
                        <PlusCircle className="w-4 h-4" />
                        <span>Credit Balance</span>
                      </button>
                      <button
                        type="button"
                        onClick={(e) => handleApplyCredit(e, -1)}
                        className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg border border-[#2A303C] bg-[#121418] hover:border-red-500/50 text-xs font-semibold text-[#CBD5E1] hover:text-red-300 cursor-pointer"
                      >
                        <span>Deduct Adjustment</span>
                      </button>
                    </div>
                  </form>
                )}
              </div>
            </div>
          )}
        </>
      )}

      {/* SECTION 4: PAYMENT SETUP & BANK TRANSFERS */}
      {activeSection === 'payments' && <AdminPaymentsTab />}

      {/* SECTION 5: SUPPORT INBOX & ARTIST RATINGS */}
      {activeSection === 'support-ratings' && (() => {
        const filteredSupportTickets = supportTickets.filter((t) =>
          supportStatusFilter === 'All' ? true : t.status === supportStatusFilter
        );
        const avgRatingValue =
          platformRatings.length > 0
            ? (
                platformRatings.reduce((sum, r) => sum + r.rating, 0) /
                platformRatings.length
              ).toFixed(1)
            : null;

        return (
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
            {/* Support Tickets Inbox */}
            <div className="xl:col-span-7 space-y-4">
              <div className="rounded-xl border border-[#2A303C] bg-[#1C2026] p-5 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-bold text-[#F8FAFC]">
                    Support &amp; Inquiry Tickets
                  </h2>
                  <p className="text-xs text-[#94A3B8] mt-0.5">
                    Inbox routing for{' '}
                    <span className="font-mono-tabular text-[#60A5FA]">
                      {SUPPORT_EMAIL}
                    </span>
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {(['All', 'Open', 'In Review', 'Resolved'] as const).map(
                    (st) => {
                      const active = supportStatusFilter === st;
                      return (
                        <button
                          key={st}
                          type="button"
                          onClick={() => setSupportStatusFilter(st)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                            active
                              ? 'bg-[#007BFF] text-[#F8FAFC]'
                              : 'bg-[#121418] text-[#94A3B8] border border-[#2A303C] hover:text-[#F8FAFC]'
                          }`}
                        >
                          {st}
                        </button>
                      );
                    }
                  )}
                </div>
              </div>

              {filteredSupportTickets.length === 0 ? (
                <div className="rounded-xl border border-[#2A303C] bg-[#1C2026] p-10 text-center">
                  <MessageSquare className="w-9 h-9 text-[#64748B] mx-auto mb-3" />
                  <p className="text-sm font-semibold text-[#F8FAFC]">
                    No support tickets in this view
                  </p>
                  <p className="text-xs text-[#94A3B8] mt-1 max-w-md mx-auto">
                    Inquiries submitted via Help &amp; Support on the Landing
                    page or Artist Dashboard will appear here for review and
                    email follow-up.
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  {filteredSupportTickets.map((ticket) => {
                    const noteDraft =
                      supportAdminNotes[ticket.id] ?? ticket.adminNote ?? '';
                    const replyHref = `mailto:${encodeURIComponent(
                      ticket.email
                    )}?subject=${encodeURIComponent(
                      `Re: [PBONEFL Support · ${ticket.category}]${
                        ticket.releaseIdentifier
                          ? ` (${ticket.releaseIdentifier})`
                          : ''
                      }`
                    )}&body=${encodeURIComponent(
                      `Hi ${ticket.name},\n\nThank you for contacting PBONEFL Distribution Support.\n\n---\nOriginal Message (${ticket.createdAt}):\n${ticket.message}`
                    )}`;

                    const statusBadgeClass =
                      ticket.status === 'Resolved'
                        ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                        : ticket.status === 'In Review'
                        ? 'border-amber-500/40 bg-amber-500/15 text-amber-300'
                        : 'border-[#007BFF]/40 bg-[#007BFF]/15 text-[#60A5FA]';

                    return (
                      <div
                        key={ticket.id}
                        className="rounded-xl border border-[#2A303C] bg-[#1C2026] p-5 space-y-4"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="inline-flex items-center px-2 py-0.5 rounded bg-[#121418] border border-[#2A303C] text-[11px] font-medium text-[#CBD5E1]">
                                {ticket.category}
                              </span>
                              {ticket.releaseIdentifier && (
                                <span className="inline-flex items-center px-2 py-0.5 rounded bg-[#121418] border border-[#2A303C] text-[11px] font-mono-tabular text-[#60A5FA]">
                                  {ticket.releaseIdentifier}
                                </span>
                              )}
                              <span
                                className={`inline-flex items-center px-2 py-0.5 rounded border text-[11px] font-semibold ${statusBadgeClass}`}
                              >
                                {ticket.status}
                              </span>
                            </div>
                            <h3 className="text-sm font-bold text-[#F8FAFC] mt-2">
                              {ticket.name}
                            </h3>
                            <p className="text-xs text-[#94A3B8] font-mono-tabular">
                              {ticket.email} · {ticket.createdAt}
                            </p>
                          </div>

                          <a
                            href={replyHref}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#007BFF] hover:bg-[#0056D2] text-xs font-semibold text-[#F8FAFC] shrink-0"
                          >
                            <Mail className="w-3.5 h-3.5" />
                            <span>Reply via Email</span>
                          </a>
                        </div>

                        <div className="rounded-lg border border-[#2A303C] bg-[#121418] p-3.5 text-xs text-[#CBD5E1] leading-relaxed whitespace-pre-wrap">
                          {ticket.message}
                        </div>

                        <div className="space-y-2.5 pt-2 border-t border-[#2A303C]">
                          <input
                            type="text"
                            value={noteDraft}
                            onChange={(e) =>
                              setSupportAdminNotes((prev) => ({
                                ...prev,
                                [ticket.id]: e.target.value,
                              }))
                            }
                            placeholder="Optional admin resolution note..."
                            className="w-full rounded-lg border border-[#2A303C] bg-[#121418] px-3 py-2 text-xs text-[#F8FAFC] placeholder-[#64748B] focus:outline-none focus:border-[#007BFF]"
                          />

                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-[11px] text-[#64748B] font-mono-tabular">
                              Ticket ID: {ticket.id}
                            </span>
                            <div className="flex flex-wrap items-center gap-2">
                              {(
                                ['Open', 'In Review', 'Resolved'] as const
                              ).map((nextStatus) => (
                                <button
                                  key={nextStatus}
                                  type="button"
                                  onClick={() =>
                                    updateSupportTicketStatus(
                                      ticket.id,
                                      nextStatus,
                                      noteDraft
                                    )
                                  }
                                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                                    ticket.status === nextStatus
                                      ? 'bg-[#007BFF] text-[#F8FAFC]'
                                      : 'border border-[#2A303C] bg-[#121418] text-[#CBD5E1] hover:border-[#007BFF]/50'
                                  }`}
                                >
                                  {nextStatus === 'Resolved'
                                    ? 'Mark Resolved'
                                    : nextStatus}
                                </button>
                              ))}
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Artist Ratings & Feedback Inbox */}
            <div className="xl:col-span-5 space-y-4">
              <div className="rounded-xl border border-[#2A303C] bg-[#1C2026] p-5 flex items-center justify-between gap-4">
                <div>
                  <h2 className="text-base font-bold text-[#F8FAFC]">
                    Artist Ratings &amp; Reviews
                  </h2>
                  <p className="text-xs text-[#94A3B8] mt-0.5">
                    Submitted directly by artists and visitors.
                  </p>
                </div>

                {avgRatingValue ? (
                  <div className="rounded-lg border border-[#2A303C] bg-[#121418] px-3.5 py-2 text-right shrink-0">
                    <div className="flex items-center justify-end gap-1">
                      <Star className="w-4 h-4 text-amber-400 fill-amber-400" />
                      <span className="text-sm font-bold text-[#F8FAFC] font-mono-tabular">
                        {avgRatingValue} / 5
                      </span>
                    </div>
                    <p className="text-[11px] text-[#94A3B8] font-mono-tabular">
                      {platformRatings.length} review
                      {platformRatings.length === 1 ? '' : 's'}
                    </p>
                  </div>
                ) : (
                  <span className="text-xs text-[#64748B] font-mono-tabular">
                    0 reviews
                  </span>
                )}
              </div>

              {platformRatings.length === 0 ? (
                <div className="rounded-xl border border-[#2A303C] bg-[#1C2026] p-10 text-center">
                  <Star className="w-9 h-9 text-[#64748B] mx-auto mb-3" />
                  <p className="text-sm font-semibold text-[#F8FAFC]">
                    No artist ratings submitted yet
                  </p>
                  <p className="text-xs text-[#94A3B8] mt-1">
                    Verified artist ratings and feedback submitted in the
                    Support &amp; Rating Hub will appear here.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {platformRatings.map((item) => {
                    const replyReviewHref = item.authorEmail
                      ? `mailto:${encodeURIComponent(
                          item.authorEmail
                        )}?subject=${encodeURIComponent(
                          'Thank you for rating PBONEFL Distribution'
                        )}&body=${encodeURIComponent(
                          `Hi ${item.authorName},\n\nThank you for sharing your ${item.rating}/5 rating with PBONEFL Distribution.\n\n`
                        )}`
                      : null;

                    return (
                      <div
                        key={item.id}
                        className="rounded-xl border border-[#2A303C] bg-[#1C2026] p-4 space-y-2.5"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-sm font-semibold text-[#F8FAFC]">
                                {item.authorName}
                              </span>
                              {item.verifiedArtist && (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/35 text-[10px] font-semibold text-emerald-300">
                                  <BadgeCheck className="w-3 h-3" />
                                  Verified Artist
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] text-[#94A3B8] mt-0.5">
                              {item.roleLabel || 'Artist'} ·{' '}
                              <span className="font-mono-tabular">
                                {item.createdAt}
                              </span>
                            </p>
                          </div>

                          <div
                            className="flex items-center gap-0.5 shrink-0"
                            aria-label={`${item.rating} out of 5 stars`}
                          >
                            {[1, 2, 3, 4, 5].map((n) => (
                              <Star
                                key={n}
                                className={`w-3.5 h-3.5 ${
                                  n <= item.rating
                                    ? 'text-amber-400 fill-amber-400'
                                    : 'text-[#334155]'
                                }`}
                              />
                            ))}
                          </div>
                        </div>

                        <p className="text-xs text-[#CBD5E1] leading-relaxed whitespace-pre-wrap">
                          {item.feedback}
                        </p>

                        {replyReviewHref && (
                          <div className="pt-2 border-t border-[#2A303C] flex items-center justify-between gap-2">
                            <span className="text-[11px] text-[#64748B] font-mono-tabular truncate">
                              {item.authorEmail}
                            </span>
                            <a
                              href={replyReviewHref}
                              className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#60A5FA] hover:underline shrink-0"
                            >
                              <Mail className="w-3 h-3" />
                              <span>Reply via Email</span>
                            </a>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        );
      })()}

      {/* SECTION 6: B2B DISTRIBUTION API CONNECTOR & WEBHOOK MONITOR */}
      {activeSection === 'b2b-api' && <AdminB2BApiTab />}

      {/* MODERATION & DSP DELIVERY REVIEW MODAL */}
      {selectedRelease && (() => {
        const modalDraftRelease: Release = {
          ...selectedRelease,
          upc: upcInput,
          tracks: selectedRelease.tracks.map((t) => ({
            ...t,
            isrc: trackIsrcs[t.id] ?? t.isrc,
          })),
        };
        const modalDupCheck = checkDuplicateCatalogIdentifiers(
          modalDraftRelease,
          releases
        );
        const modalTitleHygiene = validateDspTitleStyle(selectedRelease.title);
        const modalIsPriority = isPriorityRelease(selectedRelease);

        return (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
          onClick={() => setSelectedRelease(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-4xl max-h-[92vh] overflow-y-auto rounded-xl border border-[#2A303C] bg-[#1C2026] p-6 shadow-2xl"
          >
            {/* Modal Header */}
            <div className="flex items-start justify-between gap-4 pb-4 border-b border-[#2A303C]">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-xs text-[#60A5FA] font-medium">
                    Release Moderation &amp; DSP Delivery
                  </p>
                  {modalIsPriority && (
                    <span className="px-2 py-0.5 rounded bg-[#007BFF]/20 border border-[#007BFF]/45 text-[10px] font-semibold text-[#60A5FA]">
                      Priority Queue
                    </span>
                  )}
                </div>
                <h2 className="text-xl font-bold text-[#F8FAFC] mt-0.5">
                  {selectedRelease.title}
                </h2>
                <p className="text-xs text-[#94A3B8] mt-0.5">
                  {selectedRelease.primaryArtist}
                  {selectedRelease.featuredArtists
                    ? ` feat. ${selectedRelease.featuredArtists}`
                    : ''}{' '}
                  · Submitted {selectedRelease.submittedAt}
                </p>
              </div>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    const slug = selectedRelease.slug;
                    setSelectedRelease(null);
                    navigateToSmartLink(slug);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#2A303C] bg-[#121418] hover:border-[#007BFF] text-xs font-medium text-[#F8FAFC] cursor-pointer"
                >
                  <ExternalLink className="w-3.5 h-3.5 text-[#007BFF]" />
                  <span>Preview Smart Link</span>
                </button>
                <StatusBadge status={selectedRelease.status} />
                <button
                  type="button"
                  onClick={() => setSelectedRelease(null)}
                  aria-label="Close moderation modal"
                  className="text-[#94A3B8] hover:text-[#F8FAFC] p-1 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="pt-4">
              <ReleaseLifecycleTracker
                status={selectedRelease.status}
                dispatchedStoreCount={
                  selectedRelease.storeDeliveries
                    ? Object.values(selectedRelease.storeDeliveries).filter(
                        (d) =>
                          d.status === 'Delivered' ||
                          d.status === 'Delivering' ||
                          d.status === 'Live'
                      ).length
                    : undefined
                }
                totalStoreCount={selectedRelease.stores.length}
              />
            </div>

            {/* Artwork & Metadata Split */}
            <div className="grid grid-cols-1 md:grid-cols-12 gap-6 py-5 border-b border-[#2A303C]">
              <div className="md:col-span-4 space-y-4">
                <div>
                  <div className="aspect-square rounded-lg overflow-hidden border border-[#2A303C] bg-[#121418]">
                    <img
                      src={selectedRelease.coverArtUrl}
                      alt={`${selectedRelease.title} cover art`}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <p className="text-[11px] text-emerald-400 font-mono-tabular mt-2">
                    {selectedRelease.coverDimensions} · 1:1 Verified
                  </p>
                </div>

                {/* UPC Barcode Assignment */}
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-[11px] font-medium text-[#94A3B8]">
                      Official UPC Barcode
                    </label>
                    <button
                      type="button"
                      onClick={() => setUpcInput(generateUPC())}
                      className="inline-flex items-center gap-1 text-[11px] text-[#60A5FA] hover:text-[#F8FAFC] cursor-pointer"
                    >
                      <Sparkles className="w-3 h-3" />
                      <span>Assign UPC</span>
                    </button>
                  </div>
                  <input
                    type="text"
                    value={upcInput}
                    onChange={(e) => setUpcInput(e.target.value)}
                    placeholder="12-digit UPC"
                    className="w-full rounded-lg border border-[#2A303C] bg-[#121418] px-3 py-2 text-xs text-[#F8FAFC] font-mono-tabular focus:outline-none focus:border-[#007BFF]"
                  />
                  {modalDupCheck.hasDuplicateUpc && (
                    <p className="mt-1.5 inline-flex items-center gap-1 px-2 py-1 rounded border border-rose-500/45 bg-rose-500/15 text-[10px] font-semibold text-rose-300">
                      <AlertTriangle className="w-3 h-3 shrink-0" />
                      <span>
                        Duplicate UPC in:{' '}
                        {modalDupCheck.duplicateUpcReleases
                          .map((title) => `"${title}"`)
                          .join(', ')}
                      </span>
                    </p>
                  )}
                </div>

                {/* Artist Profile Store Mapping Links & Auto-Resolution */}
                {selectedRelease.profileMappingLinks && (
                  <div className="rounded-lg border border-[#2A303C] bg-[#121418] p-3 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-[11px] font-medium text-[#94A3B8]">
                        Artist Profile Store Mapping
                      </p>
                      {selectedRelease.profileMappingLinks
                        .disambiguateSeparate && (
                        <span className="px-2 py-0.5 rounded border border-amber-500/40 bg-amber-500/15 text-[10px] font-semibold text-amber-300">
                          Disambiguated Separate Record
                        </span>
                      )}
                    </div>

                    {selectedRelease.profileMappingLinks.storeMappingModes && (
                      <div className="flex flex-wrap gap-1.5">
                        {STORE_MAPPING_PLATFORMS.filter((p) => p.isCoreDsp).map(
                          (plat) => {
                            const state =
                              selectedRelease.profileMappingLinks
                                ?.storeMappingModes?.[plat.key];
                            if (!state) return null;
                            return (
                              <span
                                key={plat.key}
                                className={`px-2 py-0.5 rounded border text-[10px] font-semibold ${getMappingBadgeClass(
                                  state.statusLabel
                                )}`}
                              >
                                {plat.label}: {state.statusLabel}
                              </span>
                            );
                          }
                        )}
                      </div>
                    )}

                    <div className="space-y-1 text-[11px] text-[#CBD5E1] break-all">
                      {STORE_MAPPING_PLATFORMS.map((plat) => {
                        const rawVal =
                          selectedRelease.profileMappingLinks?.[plat.urlField];
                        if (!rawVal) return null;
                        return (
                          <p key={plat.key}>
                            <span className="text-[#94A3B8]">
                              {plat.label}:{' '}
                            </span>
                            {rawVal}
                          </p>
                        );
                      })}
                      {STORE_MAPPING_PLATFORMS.every(
                        (plat) =>
                          !selectedRelease.profileMappingLinks?.[plat.urlField]
                      ) &&
                        !selectedRelease.profileMappingLinks
                          .storeMappingModes && (
                          <p className="text-[#64748B]">
                            New artist profile on stores
                          </p>
                        )}
                    </div>
                  </div>
                )}
              </div>

              <div className="md:col-span-8 space-y-4">
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                  <div>
                    <p className="text-[11px] text-[#94A3B8]">
                      Release Type &amp; Version
                    </p>
                    <p className="text-xs font-semibold text-[#F8FAFC] mt-0.5">
                      {selectedRelease.type}
                      {selectedRelease.releaseVersion
                        ? ` · ${selectedRelease.releaseVersion}`
                        : ''}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-[#94A3B8]">
                      Metadata Language
                    </p>
                    <p className="text-xs font-semibold text-[#F8FAFC] mt-0.5">
                      {selectedRelease.metadataLanguage || 'English'}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-[#94A3B8]">Primary Genre</p>
                    <p className="text-xs font-semibold text-[#F8FAFC] mt-0.5">
                      {selectedRelease.primaryGenre || selectedRelease.genre}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-[#94A3B8]">
                      Secondary / Sub-Genre
                    </p>
                    <p className="text-xs font-semibold text-[#F8FAFC] mt-0.5">
                      {selectedRelease.secondaryGenre?.trim() ||
                        'None / Not Applicable'}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-[#94A3B8]">Explicit Content</p>
                    <p className="text-xs font-semibold text-[#F8FAFC] mt-0.5">
                      {selectedRelease.explicitStatus ??
                        (selectedRelease.explicit ? 'Explicit' : 'Clean')}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-[#94A3B8]">
                      Schedule &amp; Target Date
                    </p>
                    <p className="text-xs font-semibold text-[#F8FAFC] font-mono-tabular mt-0.5">
                      {selectedRelease.releaseTiming === 'ASAP'
                        ? 'ASAP (1–3 Bus. Days)'
                        : `${selectedRelease.releaseDate}${selectedRelease.releaseTime ? ` · ${selectedRelease.releaseTime}` : ''}${selectedRelease.releaseTimezone ? ` (${selectedRelease.releaseTimezone})` : ''}`}
                      {selectedRelease.preSaveDate
                        ? ` · Pre-Save: ${selectedRelease.preSaveDate}`
                        : ''}
                    </p>
                    {selectedRelease.previouslyReleased &&
                      selectedRelease.originalReleaseDate && (
                        <p className="text-[11px] text-[#94A3B8] font-mono-tabular mt-0.5">
                          Orig. Release: {selectedRelease.originalReleaseDate}
                        </p>
                      )}
                  </div>
                </div>

                {selectedRelease.contributors &&
                  selectedRelease.contributors.length > 0 && (
                    <div className="rounded-lg border border-[#2A303C] bg-[#121418] p-3 space-y-1.5">
                      <p className="text-[11px] font-medium text-[#94A3B8]">
                        Release Contributors ({selectedRelease.contributors.length})
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {selectedRelease.contributors.map((c) => (
                          <span
                            key={c.id}
                            className="px-2 py-0.5 rounded border border-[#2A303C] bg-[#1C2026] text-[11px] text-[#CBD5E1]"
                          >
                            {c.name} ({c.role})
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                {(modalDupCheck.hasAnyDuplicate || !modalTitleHygiene.valid) && (
                  <div className="space-y-2">
                    {modalDupCheck.hasAnyDuplicate && (
                      <div className="rounded-lg border border-rose-500/45 bg-rose-500/15 px-3 py-2 text-[11px] text-rose-200 flex items-start gap-2">
                        <AlertTriangle className="w-3.5 h-3.5 text-rose-300 shrink-0 mt-0.5" />
                        <span>
                          <strong>Catalog Conflict:</strong> Duplicate UPC or
                          ISRC identifier detected across workspace releases or
                          tracks. Assign unique codes before DSP delivery.
                        </span>
                      </div>
                    )}
                    {!modalTitleHygiene.valid && (
                      <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-[11px] text-amber-200 flex items-start gap-2">
                        <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
                        <span>
                          <strong>Title Hygiene Warning:</strong> Release title
                          includes &quot;{modalTitleHygiene.matchedText}&quot;.{' '}
                          {modalTitleHygiene.errorMessage}
                        </span>
                      </div>
                    )}
                  </div>
                )}

                {/* Rights Ownership & Copyright Lines */}
                <div className="rounded-lg border border-[#2A303C] bg-[#121418] p-3 grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <p className="text-[11px] text-[#94A3B8]">
                      Record Label / Imprint
                    </p>
                    <p className="text-xs font-medium text-[#F8FAFC] mt-0.5">
                      {selectedRelease.recordLabel || 'Independent'}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-[#94A3B8]">
                      ℗ Line (Master)
                    </p>
                    <p className="text-xs font-medium text-[#F8FAFC] mt-0.5">
                      {selectedRelease.pLine || 'Not specified'}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-[#94A3B8]">
                      © Line (Composition)
                    </p>
                    <p className="text-xs font-medium text-[#F8FAFC] mt-0.5">
                      {selectedRelease.cLine || 'Not specified'}
                    </p>
                  </div>
                </div>

                {(selectedRelease.focusTrackName ||
                  selectedRelease.editorialMood ||
                  selectedRelease.editorialNotes) && (
                  <div className="rounded-lg border border-[#2A303C] bg-[#121418] p-3 space-y-1.5">
                    <p className="text-[11px] font-semibold text-[#60A5FA]">
                      Editorial Playlist Pitching &amp; Focus Track Notes
                    </p>
                    <div className="flex flex-wrap gap-4 text-xs text-[#CBD5E1]">
                      {selectedRelease.focusTrackName && (
                        <span>
                          <span className="text-[#94A3B8]">Focus Track: </span>
                          <strong className="text-[#F8FAFC]">
                            {selectedRelease.focusTrackName}
                          </strong>
                        </span>
                      )}
                      {selectedRelease.editorialMood && (
                        <span>
                          <span className="text-[#94A3B8]">Mood: </span>
                          {selectedRelease.editorialMood}
                        </span>
                      )}
                    </div>
                    {selectedRelease.editorialNotes && (
                      <p className="text-xs text-[#94A3B8]">
                        {selectedRelease.editorialNotes}
                      </p>
                    )}
                  </div>
                )}

                {/* Catalog Protection, Monetization & Transfer Info */}
                <div className="rounded-lg border border-[#2A303C] bg-[#121418] p-3 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#F8FAFC]">
                      <Tv className="w-3.5 h-3.5 text-[#007BFF]" />
                      <span>Catalog Protection &amp; Monetization</span>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-semibold border ${
                          selectedRelease.leaveALegacy
                            ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300'
                            : 'bg-[#1C2026] border-[#2A303C] text-[#94A3B8]'
                        }`}
                      >
                        {selectedRelease.leaveALegacy
                          ? 'Legacy Protected'
                          : 'Standard Subscription'}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-semibold border ${
                          selectedRelease.youtubeContentId
                            ? 'bg-[#007BFF]/15 border-[#007BFF]/35 text-[#60A5FA]'
                            : 'bg-[#1C2026] border-[#2A303C] text-[#94A3B8]'
                        }`}
                      >
                        {selectedRelease.youtubeContentId
                          ? 'Content ID Active'
                          : 'Content ID Off'}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-semibold border ${
                          selectedRelease.socialMonetization
                            ? 'bg-[#007BFF]/15 border-[#007BFF]/35 text-[#60A5FA]'
                            : 'bg-[#1C2026] border-[#2A303C] text-[#94A3B8]'
                        }`}
                      >
                        {selectedRelease.socialMonetization
                          ? 'TikTok & Reels Monetized'
                          : 'Social Monetization Off'}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-semibold border ${
                          selectedRelease.syncLicensing
                            ? 'bg-[#007BFF]/15 border-[#007BFF]/35 text-[#60A5FA]'
                            : 'bg-[#1C2026] border-[#2A303C] text-[#94A3B8]'
                        }`}
                      >
                        {selectedRelease.syncLicensing
                          ? 'Sync Licensing Opt-In'
                          : 'Sync Off'}
                      </span>
                    </div>
                  </div>
                  <div className="rounded-md border border-[#2A303C] bg-[#1C2026] px-2.5 py-2 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                    <span className="text-[#CBD5E1]">
                      Audio Provenance:{' '}
                      <strong className="text-[#F8FAFC]">
                        {getNormalizedAiDisclosureLabel(
                          selectedRelease.releaseAiDisclosure ||
                            selectedRelease.tracks[0]?.aiDisclosure
                        )}
                      </strong>
                    </span>
                    <span className="text-[#94A3B8]">
                      Artwork:{' '}
                      <strong className="text-[#F8FAFC]">
                        {selectedRelease.artworkAiDisclosure || 'Human-Created'}
                      </strong>{' '}
                      · AI Training:{' '}
                      <strong
                        className={
                          selectedRelease.aiTrainingOptIn
                            ? 'text-amber-300'
                            : 'text-emerald-300'
                        }
                      >
                        {selectedRelease.aiTrainingOptIn
                          ? 'Opted In'
                          : 'Opted Out (Default)'}
                      </strong>
                    </span>
                  </div>
                  {selectedRelease.isCatalogTransfer && (
                    <div className="rounded-md border border-amber-500/35 bg-amber-500/10 p-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                      <div className="flex items-center gap-1.5 font-semibold text-amber-300">
                        <ArrowRightLeft className="w-3.5 h-3.5" />
                        <span>Catalog Transfer (ISRC / UPC Migration)</span>
                      </div>
                      <span className="text-[#CBD5E1]">
                        Prev. Distributor:{' '}
                        <strong className="text-[#F8FAFC]">
                          {selectedRelease.previousDistributor || 'Not specified'}
                        </strong>{' '}
                        · Orig. Release Date:{' '}
                        <strong className="text-[#F8FAFC] font-mono-tabular">
                          {selectedRelease.originalReleaseDate ||
                            selectedRelease.releaseDate}
                        </strong>
                      </span>
                    </div>
                  )}
                </div>

                {/* Release Smart Link / Pre-Save Card */}
                <ReleaseSmartLinkCard
                  release={selectedRelease}
                  compact
                  onOpenSmartLink={(slug) => {
                    setSelectedRelease(null);
                    navigateToSmartLink(slug);
                  }}
                  onCopied={(url) =>
                    addToast({
                      title: 'Smart Link Copied',
                      description: url,
                      variant: 'success',
                    })
                  }
                />

                <div className="rounded-lg border border-[#2A303C] bg-[#121418] p-3 space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-[11px] font-semibold text-[#F8FAFC]">
                      Selected Stores ({selectedRelease.stores.length})
                    </p>
                    <span className="text-[11px] text-[#60A5FA] font-medium">
                      {selectedRelease.worldwide
                        ? 'Worldwide (All Territories)'
                        : `${selectedRelease.territories.length} Custom Region${selectedRelease.territories.length === 1 ? '' : 's'}`}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#94A3B8]">
                    Territories:{' '}
                    <span className="text-[#CBD5E1]">
                      {selectedRelease.worldwide
                        ? 'Worldwide Distribution (All Supported Territories)'
                        : selectedRelease.territories.join(', ')}
                    </span>
                  </p>
                  <p className="text-xs text-[#CBD5E1] leading-relaxed">
                    {selectedRelease.stores.slice(0, 12).join(' · ')}
                    {selectedRelease.stores.length > 12
                      ? ` · + ${selectedRelease.stores.length - 12} more partner platforms`
                      : ''}
                  </p>
                  {selectedRelease.stores.length > 12 && (
                    <div>
                      <button
                        type="button"
                        onClick={() => setShowAllModalStores((prev) => !prev)}
                        className="text-[11px] font-medium text-[#60A5FA] hover:text-[#F8FAFC] cursor-pointer"
                      >
                        {showAllModalStores
                          ? 'Collapse store list'
                          : `View all ${selectedRelease.stores.length} stores`}
                      </button>
                      {showAllModalStores && (
                        <div className="mt-2 max-h-36 overflow-y-auto rounded-md border border-[#2A303C] bg-[#1C2026] p-2.5 text-[11px] text-[#CBD5E1] leading-relaxed">
                          {selectedRelease.stores.join(' · ')}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Collaborator Royalty Splits */}
                {selectedRelease.splits && selectedRelease.splits.length > 0 && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-[11px] text-[#94A3B8]">
                        Collaborator Royalty Splits
                      </p>
                      {selectedRelease.splitsLockedAfterPayout && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-[#2A303C] bg-[#121418] text-[10px] font-semibold text-[#94A3B8]">
                          <Lock className="w-2.5 h-2.5 text-[#60A5FA]" />
                          <span>Locked After Payout</span>
                        </span>
                      )}
                    </div>
                    <div className="rounded-lg border border-[#2A303C] bg-[#121418] divide-y divide-[#2A303C]">
                      {selectedRelease.splits.map((sp, idx) => {
                        const proSummary = formatProSummary(
                          sp.proSociety,
                          sp.publisherName,
                          sp.ipiNumber,
                          sp.isniNumber
                        );
                        const matchedWallet = resolveCollaboratorWalletAccount(
                          sp,
                          idx === 0,
                          selectedRelease.artistId,
                          artists,
                          users
                        );
                        const confStatus = resolveSplitConfirmationStatus(
                          sp,
                          matchedWallet,
                          selectedRelease.splitsLockedAfterPayout
                        );
                        return (
                          <div
                            key={sp.id}
                            className="px-3 py-1.5 flex flex-wrap items-center justify-between gap-2 text-xs"
                          >
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="text-[#CBD5E1]">
                                  {sp.name} ({sp.role})
                                  {sp.email ? ` · ${sp.email}` : ''}
                                </span>
                                <span
                                  className={`px-1.5 py-0.5 rounded border text-[9px] font-semibold ${
                                    confStatus === 'Locked After Payout'
                                      ? 'border-[#2A303C] bg-[#1C2026] text-[#94A3B8]'
                                      : confStatus === 'Active / Confirmed'
                                        ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300'
                                        : 'border-amber-500/35 bg-amber-500/10 text-amber-300'
                                  }`}
                                >
                                  {confStatus}
                                </span>
                              </div>
                              {proSummary && (
                                <span className="block text-[10px] text-[#60A5FA]">
                                  {proSummary}
                                </span>
                              )}
                            </div>
                            <div className="flex items-center gap-3 font-mono-tabular">
                              <span className="font-semibold text-[#60A5FA]">
                                Master: {sp.percentage}%
                              </span>
                              {(sp.compositionPercentage ?? 0) > 0 && (
                                <span className="font-semibold text-emerald-400">
                                  Comp: {sp.compositionPercentage}%
                                </span>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {selectedRelease.splitAuditLog &&
                      selectedRelease.splitAuditLog.length > 0 && (
                        <div className="rounded-lg border border-[#2A303C] bg-[#121418] p-2.5 space-y-1">
                          <p className="text-[10px] font-semibold text-[#94A3B8] flex items-center gap-1">
                            <Clock className="w-3 h-3 text-[#60A5FA]" />
                            <span>
                              Immutable Split Change Log (
                              {selectedRelease.splitAuditLog.length})
                            </span>
                          </p>
                          <div className="space-y-1 max-h-24 overflow-y-auto">
                            {selectedRelease.splitAuditLog.map((entry) => (
                              <div
                                key={entry.id}
                                className="text-[10px] text-[#CBD5E1] flex flex-wrap items-center justify-between gap-2"
                              >
                                <span>
                                  <strong className="text-[#F8FAFC]">
                                    {entry.action}
                                  </strong>{' '}
                                  · {entry.summary}
                                </span>
                                <span className="font-mono-tabular text-[#64748B]">
                                  {entry.actorName} ·{' '}
                                  {entry.timestamp.slice(0, 16).replace('T', ' ')}
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                  </div>
                )}

                {/* Tracks, ISRC Assignment, Credits, Lyrics & Audio */}
                <div className="space-y-2.5 pt-2">
                  <p className="text-xs font-medium text-[#94A3B8]">
                    Master Audio, ISRC Assignment & Credits (
                    {selectedRelease.tracks.length})
                  </p>
                  {selectedRelease.tracks.map((trk) => {
                    const hasLyrics = Boolean(
                      trk.plainLyrics?.trim() || trk.syncedLyrics?.trim()
                    );
                    const expanded = expandedLyricsId === trk.id;
                    const isLossless = isLosslessTrackFormat(
                      trk.format,
                      trk.isLossless
                    );
                    const sampleLabel = formatSampleRate(trk.sampleRateHz);
                    const chanLabel = formatChannelLabel(trk.channels);
                    const trkHygiene = validateDspTitleStyle(trk.title);
                    const currentTrkIsrc = (trackIsrcs[trk.id] || '').trim();
                    const trkProSummary =
                      formatProSummary(
                        trk.proSociety,
                        trk.publisherName,
                        trk.ipiNumber,
                        trk.isniNumber
                      ) || trk.proIpiInfo;
                    const lyricsCompliance = analyzeLyricsCompliance(
                      trk.plainLyrics,
                      trk.syncedLyrics
                    );
                    const isIsrcDuplicate =
                      Boolean(currentTrkIsrc) &&
                      modalDupCheck.duplicateIsrcs.some(
                        (d) =>
                          d.isrc.toLowerCase() === currentTrkIsrc.toLowerCase()
                      );
                    return (
                      <div
                        key={trk.id}
                        className="rounded-lg border border-[#2A303C] bg-[#121418] p-3 space-y-2.5"
                      >
                        <AudioPlayer
                          title={`${trk.trackNumber}. ${trk.title}${
                            trk.versionTag && trk.versionTag !== 'Original'
                              ? ` (${trk.versionTag})`
                              : ''
                          }`}
                          subtitle={`${trk.format} · ${sampleLabel} ${chanLabel} · ${trk.fileSizeLabel}${trk.iswc ? ` · ISWC: ${trk.iswc}` : ''}`}
                          audioUrl={trk.audioUrl}
                          synthSeed={trk.synthSeed || trk.trackNumber}
                          durationSec={trk.durationSec}
                          compact
                        />

                        {(!isLossless ||
                          !trkHygiene.valid ||
                          lyricsCompliance.hasSectionHeadersInPlain ||
                          !lyricsCompliance.lrcValid) && (
                          <div className="space-y-1">
                            {!isLossless && (
                              <p className="text-[11px] text-rose-300">
                                Rejected Format: Lossy {trk.format} detected.
                                Lossless WAV, FLAC, AIFF, or ALAC is required
                                for DSP delivery.
                              </p>
                            )}
                            {!trkHygiene.valid && (
                              <p className="text-[11px] text-amber-300">
                                Title Hygiene: {trkHygiene.errorMessage}
                              </p>
                            )}
                            {lyricsCompliance.hasSectionHeadersInPlain && (
                              <p className="text-[11px] text-amber-300">
                                Lyrics QC: Remove section headers like [Chorus]
                                or [Verse] from plain lyrics before DSP
                                submission.
                              </p>
                            )}
                            {!lyricsCompliance.lrcValid && (
                              <p className="text-[11px] text-amber-300">
                                Synced LRC QC: Every non-empty LRC line must
                                begin with a [MM:SS.xx] timestamp.
                              </p>
                            )}
                          </div>
                        )}

                        {/* Track Audio Specs & Compliance Badges */}
                        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                          <span
                            className={`px-2 py-0.5 rounded border ${
                              isLossless
                                ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300'
                                : 'bg-amber-500/15 border-amber-500/35 text-amber-300'
                            }`}
                          >
                            {isLossless
                              ? `Lossless ${trk.format} • ${sampleLabel} ${chanLabel}`
                              : `Lossy ${trk.format} • ${sampleLabel} ${chanLabel}`}
                          </span>
                          <span className="px-2 py-0.5 rounded bg-[#1C2026] border border-[#2A303C] text-[#CBD5E1]">
                            Version: {trk.versionTag || 'Original'}
                          </span>
                          <span className="px-2 py-0.5 rounded bg-[#1C2026] border border-[#2A303C] text-[#CBD5E1]">
                            {trk.vocalMode === 'Instrumental Only'
                              ? 'Instrumental Only'
                              : `Vocals: ${trk.language || 'English'}`}
                          </span>
                          <span className="px-2 py-0.5 rounded bg-[#1C2026] border border-[#2A303C] text-[#CBD5E1]">
                            {trk.explicitStatus ??
                              (trk.explicit ? 'Explicit' : 'Clean')}
                          </span>
                          <span className="px-2 py-0.5 rounded bg-[#1C2026] border border-[#2A303C] text-[#CBD5E1]">
                            {trk.isCoverSong
                              ? trk.coverLicenseConfirmed
                                ? 'Cover Song (License Confirmed)'
                                : 'Cover Song (Pending License)'
                              : 'Original'}
                          </span>
                          {trk.tiktokStartSec !== undefined && (
                            <span className="px-2 py-0.5 rounded bg-[#1C2026] border border-[#2A303C] text-[#60A5FA] font-mono-tabular">
                              Clip Start:{' '}
                              {formatDuration(trk.tiktokStartSec)}
                            </span>
                          )}
                          {trk.iswc && (
                            <span className="px-2 py-0.5 rounded bg-[#1C2026] border border-[#2A303C] text-[#CBD5E1] font-mono-tabular">
                              ISWC: {trk.iswc}
                            </span>
                          )}
                          {trk.isniNumber && (
                            <span className="px-2 py-0.5 rounded bg-[#1C2026] border border-[#2A303C] text-[#CBD5E1] font-mono-tabular">
                              ISNI: {trk.isniNumber}
                            </span>
                          )}
                          <span className="px-2 py-0.5 rounded bg-[#1C2026] border border-[#2A303C] text-[#CBD5E1]">
                            AI:{' '}
                            {getNormalizedAiDisclosureLabel(trk.aiDisclosure)}
                            {trk.aiRightsConfirmed ? ' • Rights Confirmed' : ''}
                          </span>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 items-start">
                          <div className="text-[11px] text-[#94A3B8] space-y-0.5">
                            {trk.featuredArtists && (
                              <p>Featured: {trk.featuredArtists}</p>
                            )}
                            {trk.producers && (
                              <p className="text-[#CBD5E1]">
                                Producer(s): {trk.producers}
                              </p>
                            )}
                            {trk.coProducers && (
                              <p>Co-Prod / Exec: {trk.coProducers}</p>
                            )}
                            {trk.mixingEngineer && (
                              <p>Mixing Engineer: {trk.mixingEngineer}</p>
                            )}
                            {trk.masteringEngineer && (
                              <p>Mastering Engineer: {trk.masteringEngineer}</p>
                            )}
                            {trk.songwriters && (
                              <p>Writers: {trk.songwriters}</p>
                            )}
                            {trkProSummary && (
                              <p className="text-[#60A5FA]">
                                PRO / Publishing: {trkProSummary}
                              </p>
                            )}
                          </div>
                          <div className="space-y-1">
                            <div className="flex items-center gap-2">
                              <input
                                type="text"
                                value={trackIsrcs[trk.id] || ''}
                                onChange={(e) =>
                                  setTrackIsrcs((prev) => ({
                                    ...prev,
                                    [trk.id]: e.target.value,
                                  }))
                                }
                                placeholder="Assign ISRC"
                                className="flex-1 rounded border border-[#2A303C] bg-[#1C2026] px-2.5 py-1.5 text-xs text-[#F8FAFC] font-mono-tabular focus:outline-none focus:border-[#007BFF]"
                              />
                              <button
                                type="button"
                                onClick={() =>
                                  setTrackIsrcs((prev) => ({
                                    ...prev,
                                    [trk.id]: generateISRC(trk.trackNumber),
                                  }))
                                }
                                className="px-2 py-1.5 rounded border border-[#2A303C] bg-[#1C2026] text-[11px] text-[#60A5FA] hover:text-[#F8FAFC] cursor-pointer whitespace-nowrap"
                              >
                                Auto ISRC
                              </button>
                            </div>
                            {isIsrcDuplicate && (
                              <p className="text-[10px] font-semibold text-rose-300">
                                Duplicate ISRC conflict detected.
                              </p>
                            )}
                          </div>
                        </div>
                        {hasLyrics && (
                          <div>
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedLyricsId(expanded ? null : trk.id)
                              }
                              className="inline-flex items-center gap-1 text-[11px] text-[#60A5FA] hover:text-[#F8FAFC] cursor-pointer"
                            >
                              <FileText className="w-3 h-3" />
                              <span>
                                {expanded
                                  ? 'Hide Lyrics'
                                  : 'Inspect Plain / Synced (.LRC) Lyrics'}
                              </span>
                            </button>
                            {expanded && (
                              <pre className="mt-1.5 rounded border border-[#2A303C] bg-[#1C2026] p-2.5 text-[11px] text-[#CBD5E1] whitespace-pre-wrap max-h-32 overflow-y-auto font-mono-tabular">
                                {trk.syncedLyrics?.trim() || trk.plainLyrics}
                              </pre>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Live DSP Delivery Links */}
            <div className="py-5 border-b border-[#2A303C] space-y-3">
              <div>
                <h3 className="text-xs font-semibold text-[#F8FAFC]">
                  Live DSP Store Links (Activated on Smart Link Page When
                  Marked Live)
                </h3>
                <p className="text-[11px] text-[#94A3B8] mt-0.5">
                  Paste delivered streaming URLs so fans can click straight to
                  each store from /release/{selectedRelease.slug}.
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] text-[#94A3B8] mb-1">
                    Spotify URL
                  </label>
                  <input
                    type="url"
                    value={dspLinksInput.spotify || ''}
                    onChange={(e) =>
                      setDspLinksInput((p) => ({ ...p, spotify: e.target.value }))
                    }
                    placeholder="https://open.spotify.com/album/..."
                    className="w-full rounded-lg border border-[#2A303C] bg-[#121418] px-3 py-2 text-xs text-[#F8FAFC] placeholder-[#64748B] focus:outline-none focus:border-[#007BFF]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-[#94A3B8] mb-1">
                    Apple Music URL
                  </label>
                  <input
                    type="url"
                    value={dspLinksInput.appleMusic || ''}
                    onChange={(e) =>
                      setDspLinksInput((p) => ({
                        ...p,
                        appleMusic: e.target.value,
                      }))
                    }
                    placeholder="https://music.apple.com/album/..."
                    className="w-full rounded-lg border border-[#2A303C] bg-[#121418] px-3 py-2 text-xs text-[#F8FAFC] placeholder-[#64748B] focus:outline-none focus:border-[#007BFF]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-[#94A3B8] mb-1">
                    Boomplay URL
                  </label>
                  <input
                    type="url"
                    value={dspLinksInput.boomplay || ''}
                    onChange={(e) =>
                      setDspLinksInput((p) => ({
                        ...p,
                        boomplay: e.target.value,
                      }))
                    }
                    placeholder="https://www.boomplay.com/albums/..."
                    className="w-full rounded-lg border border-[#2A303C] bg-[#121418] px-3 py-2 text-xs text-[#F8FAFC] placeholder-[#64748B] focus:outline-none focus:border-[#007BFF]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-[#94A3B8] mb-1">
                    Audiomack URL
                  </label>
                  <input
                    type="url"
                    value={dspLinksInput.audiomack || ''}
                    onChange={(e) =>
                      setDspLinksInput((p) => ({
                        ...p,
                        audiomack: e.target.value,
                      }))
                    }
                    placeholder="https://audiomack.com/..."
                    className="w-full rounded-lg border border-[#2A303C] bg-[#121418] px-3 py-2 text-xs text-[#F8FAFC] placeholder-[#64748B] focus:outline-none focus:border-[#007BFF]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-[#94A3B8] mb-1">
                    YouTube Music URL
                  </label>
                  <input
                    type="url"
                    value={dspLinksInput.youtubeMusic || ''}
                    onChange={(e) =>
                      setDspLinksInput((p) => ({
                        ...p,
                        youtubeMusic: e.target.value,
                      }))
                    }
                    placeholder="https://music.youtube.com/..."
                    className="w-full rounded-lg border border-[#2A303C] bg-[#121418] px-3 py-2 text-xs text-[#F8FAFC] placeholder-[#64748B] focus:outline-none focus:border-[#007BFF]"
                  />
                </div>
              </div>
            </div>

            {/* Feedback Note & Status Action Buttons */}
            <div className="mt-5 space-y-4">
              <div>
                <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                  Moderation Feedback Note (Optional, or reason when rejecting)
                </label>
                <textarea
                  rows={2}
                  value={feedbackNote}
                  onChange={(e) => setFeedbackNote(e.target.value)}
                  placeholder="Enter delivery note or reason for rejection (visible to the artist)..."
                  className="w-full rounded-lg border border-[#2A303C] bg-[#121418] px-3.5 py-2.5 text-sm text-[#F8FAFC] placeholder-[#64748B] focus:outline-none focus:border-[#007BFF]"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => handleModerationAction('Action Required')}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg border border-red-500/40 bg-red-500/12 hover:bg-red-500/20 text-xs font-semibold text-red-300 cursor-pointer"
                >
                  <XCircle className="w-4 h-4" />
                  <span>Rejected (Action Required)</span>
                </button>

                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setPayloadModalRelease(selectedRelease)}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg border border-[#2A303C] bg-[#121418] hover:border-[#007BFF] text-xs font-semibold text-[#F8FAFC] cursor-pointer"
                  >
                    <Code2 className="w-4 h-4 text-[#60A5FA]" />
                    <span>View / Export Delivery Payload</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleModerationAction('In Review')}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg border border-amber-500/40 bg-amber-500/12 hover:bg-amber-500/20 text-xs font-semibold text-amber-300 cursor-pointer"
                  >
                    <Clock className="w-4 h-4" />
                    <span>Set In Review</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleModerationAction('Approved')}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#007BFF] hover:bg-[#0056D2] text-xs font-semibold text-[#F8FAFC] cursor-pointer"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Approve for Delivery</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleModerationAction('Live')}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-[#F8FAFC] cursor-pointer"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Mark Live</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
        );
      })()}

      {/* DDEX ERN 4.3 & Manifest Payload Inspector Modal */}
      <DeliveryPayloadModal
        release={payloadModalRelease}
        allReleases={releases}
        tickets={tickets}
        onClose={() => setPayloadModalRelease(null)}
        onCopied={(fmt) =>
          addToast({
            title: `${fmt} Copied`,
            description: 'Delivery payload copied to clipboard.',
            variant: 'success',
          })
        }
      />
    </div>
  );
};
