import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Code2,
  Disc,
  Eye,
  Radio,
  Search,
  Send,
  ShieldCheck,
  Ticket,
  XCircle,
} from 'lucide-react';
import {
  DSPName,
  Release,
  ReleaseTicket,
  StoreDeliveryStatus,
} from '../types';
import { getNormalizedAiDisclosureLabel } from '../utils/audioSynth';
import {
  evaluateReleasePreflightQC,
  getReleaseStoreDeliveries,
  getStoreDeliveryStatusStyle,
} from '../utils/dspDelivery';
import { StatusBadge } from './StatusBadge';

const STORE_DELIVERY_STATUSES: StoreDeliveryStatus[] = [
  'Queued',
  'Delivering',
  'Delivered',
  'Live',
  'Failed',
  'Takedown Requested',
  'Taken Down',
];

const CORE_DSP_HIGHLIGHTS = new Set([
  'Spotify',
  'Apple Music',
  'iTunes Store',
  'Boomplay',
  'Audiomack',
  'YouTube Music',
  'YouTube Content ID',
  'TikTok',
  'Instagram Reels & Stories',
  'Amazon Music',
  'Deezer',
  'TIDAL',
  'Shazam',
]);

interface AdminDeliveryPipelineViewProps {
  releases: Release[];
  tickets: ReleaseTicket[];
  onDeliverToSelectedStores: (releaseId: string) => void;
  onMarkDeliveredLive: (releaseId: string) => void;
  onUpdateStoreStatus: (
    releaseId: string,
    storeName: DSPName,
    nextStatus: StoreDeliveryStatus
  ) => void;
  onOpenPayloadModal: (release: Release) => void;
  onOpenReviewModal: (release: Release) => void;
  onResolveTicket: (
    ticketId: string,
    status: 'Completed' | 'Declined',
    adminResponse: string,
    applyTakedown?: boolean
  ) => void;
  onWarnQcBeforeDelivery: (release: Release, warnings: string[]) => void;
}

export const AdminDeliveryPipelineView: React.FC<
  AdminDeliveryPipelineViewProps
> = ({
  releases,
  tickets,
  onDeliverToSelectedStores,
  onMarkDeliveredLive,
  onUpdateStoreStatus,
  onOpenPayloadModal,
  onOpenReviewModal,
  onResolveTicket,
  onWarnQcBeforeDelivery,
}) => {
  const [pipelineFilter, setPipelineFilter] = useState<
    'all' | 'qc-ready' | 'needs-attention' | 'queued' | 'live' | 'takedowns'
  >('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedQcIds, setExpandedQcIds] = useState<Record<string, boolean>>(
    {}
  );
  const [expandedStoresIds, setExpandedStoresIds] = useState<
    Record<string, boolean>
  >({});
  const [storeSearchByRelease, setStoreSearchByRelease] = useState<
    Record<string, string>
  >({});
  const [storeStatusFilterByRelease, setStoreStatusFilterByRelease] = useState<
    Record<string, 'all' | 'core' | StoreDeliveryStatus>
  >({});
  const [ticketReplyByRelease, setTicketReplyByRelease] = useState<
    Record<string, string>
  >({});

  const enrichedReleases = useMemo(() => {
    return releases.map((release) => {
      const qc = evaluateReleasePreflightQC(release, releases);
      const openTickets = tickets.filter(
        (t) => t.releaseId === release.id && t.status === 'Open'
      );
      const storeDeliveries = getReleaseStoreDeliveries(release, tickets);
      const records = Object.values(storeDeliveries);
      const counts = {
        queued: records.filter((r) => r.status === 'Queued').length,
        delivering: records.filter((r) => r.status === 'Delivering').length,
        delivered: records.filter((r) => r.status === 'Delivered').length,
        live: records.filter((r) => r.status === 'Live').length,
        takedownRequested: records.filter(
          (r) => r.status === 'Takedown Requested'
        ).length,
        takenDown: records.filter((r) => r.status === 'Taken Down').length,
      };
      return {
        release,
        qc,
        openTickets,
        storeDeliveries,
        counts,
      };
    });
  }, [releases, tickets]);

  const summaryMetrics = useMemo(() => {
    return {
      total: enrichedReleases.length,
      qcReady: enrichedReleases.filter((item) => item.qc.qcReady).length,
      needsAttention: enrichedReleases.filter((item) => !item.qc.qcReady)
        .length,
      awaitingDispatch: enrichedReleases.filter(
        (item) => item.counts.queued > 0 || item.counts.delivering > 0
      ).length,
      openTickets: enrichedReleases.reduce(
        (sum, item) => sum + item.openTickets.length,
        0
      ),
    };
  }, [enrichedReleases]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return enrichedReleases.filter((item) => {
      if (pipelineFilter === 'qc-ready' && !item.qc.qcReady) return false;
      if (pipelineFilter === 'needs-attention' && item.qc.qcReady)
        return false;
      if (
        pipelineFilter === 'queued' &&
        item.counts.queued === 0 &&
        item.counts.delivering === 0
      )
        return false;
      if (pipelineFilter === 'live' && item.counts.live === 0) return false;
      if (
        pipelineFilter === 'takedowns' &&
        item.openTickets.length === 0 &&
        item.counts.takedownRequested === 0 &&
        item.counts.takenDown === 0
      )
        return false;

      if (!q) return true;
      return (
        item.release.title.toLowerCase().includes(q) ||
        item.release.primaryArtist.toLowerCase().includes(q) ||
        item.release.upc.toLowerCase().includes(q) ||
        (item.release.lastDeliveryBatchId || '').toLowerCase().includes(q)
      );
    });
  }, [enrichedReleases, pipelineFilter, searchQuery]);

  if (releases.length === 0) {
    return (
      <div className="rounded-xl border border-[#2A303C] bg-[#1C2026] p-12 text-center">
        <Disc className="w-10 h-10 text-[#64748B] mx-auto mb-3" />
        <p className="text-base font-semibold text-[#F8FAFC]">
          No releases in the DSP Delivery Pipeline yet
        </p>
        <p className="text-xs text-[#94A3B8] mt-1.5 max-w-md mx-auto">
          Submitted or approved releases will appear here with automated
          Preflight QC checks, per-store delivery controls, and DDEX ERN 4.3
          payload exports.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Pipeline Overview Header & Filter Controls */}
      <div className="rounded-xl border border-[#2A303C] bg-[#1C2026] p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-bold text-[#F8FAFC]">
              DSP Delivery Pipeline &amp; Preflight QC
            </h2>
            <p className="text-xs text-[#94A3B8] mt-0.5">
              Run automated preflight checks, dispatch batches to selected
              stores, process metadata/takedown tickets, and export DDEX ERN 4.3
              payloads.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-4 text-xs font-mono-tabular">
            <span className="text-[#CBD5E1]">
              QC Ready:{' '}
              <strong className="text-emerald-400">
                {summaryMetrics.qcReady}
              </strong>
            </span>
            <span className="text-[#64748B]">·</span>
            <span className="text-[#CBD5E1]">
              Needs Attention:{' '}
              <strong className="text-amber-400">
                {summaryMetrics.needsAttention}
              </strong>
            </span>
            <span className="text-[#64748B]">·</span>
            <span className="text-[#CBD5E1]">
              Pending Dispatch:{' '}
              <strong className="text-[#60A5FA]">
                {summaryMetrics.awaitingDispatch}
              </strong>
            </span>
            <span className="text-[#64748B]">·</span>
            <span className="text-[#CBD5E1]">
              Open Step 3 Tickets:{' '}
              <strong className="text-amber-300">
                {summaryMetrics.openTickets}
              </strong>
            </span>
          </div>
        </div>

        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pt-1">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'all', label: `All (${summaryMetrics.total})` },
                { id: 'qc-ready', label: `QC Ready (${summaryMetrics.qcReady})` },
                {
                  id: 'needs-attention',
                  label: `Needs Attention (${summaryMetrics.needsAttention})`,
                },
                {
                  id: 'queued',
                  label: `Queued (${summaryMetrics.awaitingDispatch})`,
                },
                { id: 'live', label: 'Live Stores' },
                { id: 'takedowns', label: 'Tickets & Takedowns' },
              ] as const
            ).map((tab) => {
              const active = pipelineFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setPipelineFilter(tab.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-[#007BFF] text-[#F8FAFC]'
                      : 'bg-[#121418] text-[#94A3B8] border border-[#2A303C] hover:text-[#F8FAFC]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div className="relative w-full md:w-72">
            <Search className="w-4 h-4 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search title, artist, UPC, batch ID..."
              className="w-full rounded-lg border border-[#2A303C] bg-[#121418] pl-9 pr-3.5 py-2 text-xs text-[#F8FAFC] placeholder-[#64748B] focus:outline-none focus:border-[#007BFF]"
            />
          </div>
        </div>
      </div>

      {/* Release Delivery Cards */}
      {filteredItems.length === 0 ? (
        <div className="rounded-xl border border-[#2A303C] bg-[#1C2026] p-10 text-center">
          <p className="text-sm font-semibold text-[#F8FAFC]">
            No releases match the active pipeline filter
          </p>
          <p className="text-xs text-[#94A3B8] mt-1">
            Switch filter tabs or clear your search query to view all releases.
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          {filteredItems.map(
            ({ release, qc, openTickets, storeDeliveries, counts }) => {
              const isQcExpanded =
                expandedQcIds[release.id] ?? !qc.qcReady;
              const isStoresExpanded = Boolean(expandedStoresIds[release.id]);
              const storeSearch = (
                storeSearchByRelease[release.id] || ''
              ).toLowerCase();
              const storeStatusFilter =
                storeStatusFilterByRelease[release.id] || 'core';

              const allStoreRecords = release.stores.map(
                (s) => storeDeliveries[s]
              );
              const filteredStoreRecords = allStoreRecords.filter((rec) => {
                if (!rec) return false;
                if (
                  storeStatusFilter === 'core' &&
                  !CORE_DSP_HIGHLIGHTS.has(rec.store)
                ) {
                  // If none of the selected stores are in CORE_DSP_HIGHLIGHTS, show all
                  const hasAnyCore = allStoreRecords.some((r) =>
                    CORE_DSP_HIGHLIGHTS.has(r.store)
                  );
                  if (hasAnyCore) return false;
                } else if (
                  storeStatusFilter !== 'all' &&
                  storeStatusFilter !== 'core' &&
                  rec.status !== storeStatusFilter
                ) {
                  return false;
                }
                if (
                  storeSearch &&
                  !rec.store.toLowerCase().includes(storeSearch)
                ) {
                  return false;
                }
                return true;
              });

              const visibleStoreRecords = isStoresExpanded
                ? filteredStoreRecords
                : filteredStoreRecords.slice(0, 10);

              return (
                <div
                  key={release.id}
                  className="rounded-xl border border-[#2A303C] bg-[#1C2026] p-5 sm:p-6 space-y-5"
                >
                  {/* Release Header & Primary Controls */}
                  <div className="flex flex-col xl:flex-row xl:items-start justify-between gap-4">
                    <div className="flex items-start gap-4 min-w-0">
                      <img
                        src={release.coverArtUrl}
                        alt={release.title}
                        referrerPolicy="no-referrer"
                        className="w-16 h-16 rounded-lg object-cover border border-[#2A303C] bg-[#121418] shrink-0"
                      />
                      <div className="min-w-0 space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2.5">
                          <h3 className="text-base font-bold text-[#F8FAFC] truncate">
                            {release.title}
                          </h3>
                          <StatusBadge status={release.status} />
                          <span
                            className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded border text-[11px] font-semibold whitespace-nowrap ${
                              qc.qcReady
                                ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                                : 'border-amber-500/45 bg-amber-500/15 text-amber-300'
                            }`}
                          >
                            {qc.qcReady ? (
                              <CheckCircle2 className="w-3 h-3" />
                            ) : (
                              <AlertTriangle className="w-3 h-3" />
                            )}
                            <span>
                              {qc.qcReady
                                ? `QC Ready (${qc.passedCount}/${qc.totalCount})`
                                : `Needs Attention (${qc.passedCount}/${qc.totalCount})`}
                            </span>
                          </span>
                          {qc.duplicates.hasAnyDuplicate && (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded border border-rose-500/45 bg-rose-500/15 text-rose-300 text-[11px] font-semibold whitespace-nowrap">
                              <AlertTriangle className="w-3 h-3" />
                              <span>Duplicate UPC / ISRC</span>
                            </span>
                          )}
                          {release.syncLicensing && (
                            <span className="inline-flex items-center px-2 py-0.5 rounded border border-[#007BFF]/40 bg-[#007BFF]/15 text-[#60A5FA] text-[10px] font-semibold whitespace-nowrap">
                              Sync Opt-In
                            </span>
                          )}
                          <span className="inline-flex items-center px-2 py-0.5 rounded border border-[#2A303C] bg-[#121418] text-[#CBD5E1] text-[10px] font-medium whitespace-nowrap">
                            {getNormalizedAiDisclosureLabel(
                              release.releaseAiDisclosure ||
                                release.tracks[0]?.aiDisclosure
                            )}
                          </span>
                        </div>

                        <p className="text-xs text-[#94A3B8] font-mono-tabular">
                          {release.primaryArtist} · {release.type} ·{' '}
                          {release.primaryGenre || release.genre} ·{' '}
                          {release.explicitStatus ||
                            (release.explicit ? 'Explicit' : 'Clean')}{' '}
                          · UPC:{' '}
                          <span className="text-[#F8FAFC]">
                            {release.upc || 'Unassigned'}
                          </span>{' '}
                          · {release.tracks.length} track(s) ·{' '}
                          {release.stores.length} store(s)
                        </p>

                        {(release.focusTrackName ||
                          release.editorialMood ||
                          release.editorialNotes) && (
                          <p className="text-[11px] text-[#CBD5E1]">
                            <strong className="text-[#60A5FA]">
                              Editorial Pitch:
                            </strong>{' '}
                            {release.focusTrackName
                              ? `Focus "${release.focusTrackName}"`
                              : ''}
                            {release.editorialMood
                              ? `${release.focusTrackName ? ' · ' : ''}Mood: ${release.editorialMood}`
                              : ''}
                            {release.editorialNotes
                              ? ` — ${release.editorialNotes}`
                              : ''}
                          </p>
                        )}

                        <p className="text-[11px] text-[#94A3B8] font-mono-tabular">
                          {release.lastDeliveryBatchId ? (
                            <>
                              Last Batch:{' '}
                              <span className="text-[#60A5FA]">
                                {release.lastDeliveryBatchId}
                              </span>{' '}
                              · Delivered:{' '}
                              <span className="text-[#CBD5E1]">
                                {release.lastDeliveredAt
                                  ? release.lastDeliveredAt.slice(0, 16).replace('T', ' ')
                                  : 'Recorded'}
                              </span>
                            </>
                          ) : (
                            'No delivery batch dispatched yet'
                          )}
                          {' · '}
                          <span>
                            {counts.live} Live · {counts.delivered} Delivered ·{' '}
                            {counts.queued + counts.delivering} Queued
                            {counts.takedownRequested > 0
                              ? ` · ${counts.takedownRequested} Takedown Req`
                              : ''}
                            {counts.takenDown > 0
                              ? ` · ${counts.takenDown} Taken Down`
                              : ''}
                          </span>
                        </p>
                      </div>
                    </div>

                    {/* Batch Action Buttons */}
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          if (!qc.qcReady) {
                            onWarnQcBeforeDelivery(release, qc.warnings);
                            return;
                          }
                          onDeliverToSelectedStores(release.id);
                        }}
                        className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          qc.qcReady
                            ? 'bg-[#007BFF] hover:bg-[#0056D2] text-[#F8FAFC]'
                            : 'border border-amber-500/45 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25'
                        }`}
                      >
                        <Send className="w-3.5 h-3.5" />
                        <span>Deliver to Selected Stores</span>
                      </button>

                      {(counts.delivered > 0 || counts.delivering > 0) && (
                        <button
                          type="button"
                          onClick={() => onMarkDeliveredLive(release.id)}
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-[#F8FAFC] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          <Radio className="w-3.5 h-3.5" />
                          <span>Mark Delivered Live</span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => onOpenPayloadModal(release)}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#2A303C] bg-[#121418] hover:border-[#007BFF] text-xs font-semibold text-[#F8FAFC] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <Code2 className="w-3.5 h-3.5 text-[#60A5FA]" />
                        <span>View / Export Delivery Payload</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => onOpenReviewModal(release)}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#2A303C] bg-[#121418] hover:border-[#007BFF] text-xs font-semibold text-[#CBD5E1] hover:text-[#F8FAFC] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5 text-[#60A5FA]" />
                        <span>Review Metadata</span>
                      </button>
                    </div>
                  </div>

                  {/* Automated Preflight QC Checklist */}
                  <div className="rounded-lg border border-[#2A303C] bg-[#121418] p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedQcIds((prev) => ({
                            ...prev,
                            [release.id]: !isQcExpanded,
                          }))
                        }
                        className="inline-flex items-center gap-2 text-xs font-semibold text-[#F8FAFC] cursor-pointer"
                      >
                        <ShieldCheck
                          className={`w-4 h-4 ${
                            qc.qcReady ? 'text-emerald-400' : 'text-amber-400'
                          }`}
                        />
                        <span>
                          Automated Preflight QC Checklist ({qc.passedCount}/
                          {qc.totalCount} Passed)
                        </span>
                        {isQcExpanded ? (
                          <ChevronUp className="w-3.5 h-3.5 text-[#94A3B8]" />
                        ) : (
                          <ChevronDown className="w-3.5 h-3.5 text-[#94A3B8]" />
                        )}
                      </button>

                      {!qc.qcReady && (
                        <button
                          type="button"
                          onClick={() => onDeliverToSelectedStores(release.id)}
                          className="text-[11px] font-medium text-amber-300 hover:text-amber-200 underline cursor-pointer"
                        >
                          Override &amp; Dispatch Anyway
                        </button>
                      )}
                    </div>

                    {!qc.qcReady && (
                      <div className="rounded-md border border-amber-500/35 bg-amber-500/10 px-3 py-2 text-xs text-amber-200 space-y-1">
                        <p className="font-semibold">
                          Preflight QC Warnings — Resolve before delivery or
                          inspect in Review Metadata:
                        </p>
                        <ul className="list-disc list-inside text-[11px] space-y-0.5">
                          {qc.warnings.map((w, idx) => (
                            <li key={idx}>{w}</li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {qc.advisories.length > 0 && (
                      <div className="rounded-md border border-[#007BFF]/35 bg-[#007BFF]/10 px-3 py-2 text-xs text-[#CBD5E1] space-y-1">
                        <p className="font-semibold text-[#60A5FA]">
                          Audio Quality &amp; Pitching Advisories:
                        </p>
                        <ul className="list-disc list-inside text-[11px] space-y-0.5">
                          {qc.advisories.map((adv, idx) => (
                            <li key={idx}>{adv}</li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {isQcExpanded && (
                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
                        {qc.checks.map((chk) => (
                          <div
                            key={chk.id}
                            className={`rounded-md border px-3 py-2 text-xs space-y-0.5 ${
                              chk.passed
                                ? 'border-[#2A303C] bg-[#1C2026]'
                                : 'border-amber-500/40 bg-amber-500/10'
                            }`}
                          >
                            <div className="flex items-center gap-1.5 font-semibold">
                              {chk.passed ? (
                                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                              ) : (
                                <XCircle className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                              )}
                              <span
                                className={
                                  chk.passed
                                    ? 'text-[#F8FAFC]'
                                    : 'text-amber-200'
                                }
                              >
                                {chk.label}
                              </span>
                            </div>
                            <p className="text-[11px] text-[#94A3B8] pl-5 truncate">
                              {chk.detail}
                            </p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Pending Step 3 Metadata Edit & Takedown Tickets on this Release */}
                  {openTickets.length > 0 && (
                    <div className="rounded-lg border border-amber-500/35 bg-amber-500/10 p-4 space-y-3">
                      <div className="flex items-center gap-2 text-xs font-semibold text-amber-200">
                        <Ticket className="w-4 h-4 text-amber-300" />
                        <span>
                          Pending Step 3 Artist Request(s) ({openTickets.length}
                          )
                        </span>
                      </div>

                      <div className="space-y-2.5">
                        {openTickets.map((tkt) => (
                          <div
                            key={tkt.id}
                            className="rounded-lg border border-[#2A303C] bg-[#121418] p-3 space-y-2.5"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span
                                className={`px-2 py-0.5 rounded border text-[11px] font-semibold ${
                                  tkt.type === 'Takedown'
                                    ? 'border-rose-500/40 bg-rose-500/15 text-rose-300'
                                    : 'border-[#007BFF]/40 bg-[#007BFF]/15 text-[#60A5FA]'
                                }`}
                              >
                                {tkt.type} Request
                              </span>
                              <span className="text-[11px] text-[#94A3B8] font-mono-tabular">
                                Submitted {tkt.createdAt}
                              </span>
                            </div>

                            <p className="text-xs text-[#CBD5E1]">
                              {tkt.details}
                            </p>

                            <div className="flex flex-col sm:flex-row gap-2">
                              <input
                                type="text"
                                value={ticketReplyByRelease[tkt.id] || ''}
                                onChange={(e) =>
                                  setTicketReplyByRelease((prev) => ({
                                    ...prev,
                                    [tkt.id]: e.target.value,
                                  }))
                                }
                                placeholder="Optional admin note (preserves UPC & ISRC records)..."
                                className="flex-1 rounded-md border border-[#2A303C] bg-[#1C2026] px-3 py-1.5 text-xs text-[#F8FAFC] placeholder-[#64748B] focus:outline-none focus:border-[#007BFF]"
                              />
                              <div className="flex flex-wrap items-center gap-2 shrink-0">
                                {tkt.type === 'Takedown' ? (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      onResolveTicket(
                                        tkt.id,
                                        'Completed',
                                        ticketReplyByRelease[tkt.id] ||
                                          'Takedown processed across selected DSPs. UPC & ISRC records preserved.',
                                        true
                                      )
                                    }
                                    className="px-3 py-1.5 rounded-md bg-rose-600 hover:bg-rose-500 text-xs font-semibold text-[#F8FAFC] whitespace-nowrap cursor-pointer"
                                  >
                                    Process Takedown (Mark Taken Down)
                                  </button>
                                ) : (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() => onOpenReviewModal(release)}
                                      className="px-3 py-1.5 rounded-md border border-[#2A303C] bg-[#1C2026] hover:border-[#007BFF] text-xs font-semibold text-[#F8FAFC] whitespace-nowrap cursor-pointer"
                                    >
                                      Open Metadata Editor
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        onResolveTicket(
                                          tkt.id,
                                          'Completed',
                                          ticketReplyByRelease[tkt.id] ||
                                            'Metadata edit applied and redelivered to DSPs.',
                                          false
                                        )
                                      }
                                      className="px-3 py-1.5 rounded-md bg-[#007BFF] hover:bg-[#0056D2] text-xs font-semibold text-[#F8FAFC] whitespace-nowrap cursor-pointer"
                                    >
                                      Complete Metadata Edit
                                    </button>
                                  </>
                                )}
                                <button
                                  type="button"
                                  onClick={() =>
                                    onResolveTicket(
                                      tkt.id,
                                      'Declined',
                                      ticketReplyByRelease[tkt.id] ||
                                        'Request declined after review.',
                                      false
                                    )
                                  }
                                  className="px-3 py-1.5 rounded-md border border-[#2A303C] bg-[#1C2026] text-xs font-medium text-[#94A3B8] hover:text-[#F8FAFC] whitespace-nowrap cursor-pointer"
                                >
                                  Decline
                                </button>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Per-Store Delivery Status Table */}
                  <div className="space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {(
                          [
                            { id: 'core', label: 'Key DSPs' },
                            {
                              id: 'all',
                              label: `All Selected (${release.stores.length})`,
                            },
                            { id: 'Queued', label: `Queued (${counts.queued})` },
                            {
                              id: 'Delivered',
                              label: `Delivered (${counts.delivered})`,
                            },
                            { id: 'Live', label: `Live (${counts.live})` },
                            {
                              id: 'Taken Down',
                              label: `Taken Down (${counts.takenDown})`,
                            },
                          ] as const
                        ).map((f) => {
                          const active = storeStatusFilter === f.id;
                          return (
                            <button
                              key={f.id}
                              type="button"
                              onClick={() =>
                                setStoreStatusFilterByRelease((prev) => ({
                                  ...prev,
                                  [release.id]: f.id,
                                }))
                              }
                              className={`px-2.5 py-1 rounded text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                                active
                                  ? 'bg-[#007BFF]/20 border border-[#007BFF]/50 text-[#F8FAFC]'
                                  : 'bg-[#121418] border border-[#2A303C] text-[#94A3B8] hover:text-[#F8FAFC]'
                              }`}
                            >
                              {f.label}
                            </button>
                          );
                        })}
                      </div>

                      <input
                        type="text"
                        value={storeSearchByRelease[release.id] || ''}
                        onChange={(e) =>
                          setStoreSearchByRelease((prev) => ({
                            ...prev,
                            [release.id]: e.target.value,
                          }))
                        }
                        placeholder="Filter stores..."
                        className="w-full sm:w-52 rounded-md border border-[#2A303C] bg-[#121418] px-2.5 py-1.5 text-xs text-[#F8FAFC] placeholder-[#64748B] focus:outline-none focus:border-[#007BFF]"
                      />
                    </div>

                    <div className="rounded-lg border border-[#2A303C] bg-[#121418] overflow-hidden">
                      <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse">
                          <thead>
                            <tr className="border-b border-[#2A303C] text-[11px] font-medium text-[#94A3B8]">
                              <th className="py-2.5 px-4">Partner Store</th>
                              <th className="py-2.5 px-4">Delivery Status</th>
                              <th className="py-2.5 px-4">
                                Batch / Timestamp
                              </th>
                              <th className="py-2.5 px-4 text-right">
                                Store Controls
                              </th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#2A303C]">
                            {visibleStoreRecords.length === 0 ? (
                              <tr>
                                <td
                                  colSpan={4}
                                  className="py-5 px-4 text-center text-xs text-[#64748B]"
                                >
                                  No stores match this filter.
                                </td>
                              </tr>
                            ) : (
                              visibleStoreRecords.map((rec) => (
                                <tr
                                  key={rec.store}
                                  className="hover:bg-[#1C2026]/70 transition-colors text-xs"
                                >
                                  <td className="py-2.5 px-4 font-medium text-[#F8FAFC]">
                                    <div>{rec.store}</div>
                                    {rec.status === 'Failed' && rec.errorMessage && (
                                      <div className="text-[11px] font-normal text-red-300 mt-0.5">
                                        {rec.errorMessage}
                                      </div>
                                    )}
                                  </td>
                                  <td className="py-2.5 px-4">
                                    <span
                                      className={`inline-flex px-2 py-0.5 rounded border text-[11px] font-semibold whitespace-nowrap ${getStoreDeliveryStatusStyle(
                                        rec.status
                                      )}`}
                                    >
                                      {rec.status}
                                    </span>
                                  </td>
                                  <td className="py-2.5 px-4 text-[11px] text-[#94A3B8] font-mono-tabular">
                                    {rec.batchId ? `${rec.batchId} · ` : ''}
                                    {(rec.deliveredAt || rec.updatedAt || '')
                                      .slice(0, 16)
                                      .replace('T', ' ')}
                                  </td>
                                  <td className="py-2.5 px-4 text-right">
                                    <div className="inline-flex items-center justify-end gap-2">
                                      {rec.status !== 'Live' && (
                                        <button
                                          type="button"
                                          onClick={() =>
                                            onUpdateStoreStatus(
                                              release.id,
                                              rec.store,
                                              'Live'
                                            )
                                          }
                                          className="px-2.5 py-1 rounded border border-emerald-500/40 bg-emerald-500/15 hover:bg-emerald-500/25 text-[11px] font-semibold text-emerald-300 whitespace-nowrap cursor-pointer"
                                        >
                                          Mark Live
                                        </button>
                                      )}
                                      <select
                                        aria-label={`Change delivery status for ${rec.store}`}
                                        value={rec.status}
                                        onChange={(e) =>
                                          onUpdateStoreStatus(
                                            release.id,
                                            rec.store,
                                            e.target
                                              .value as StoreDeliveryStatus
                                          )
                                        }
                                        className="rounded border border-[#2A303C] bg-[#1C2026] px-2 py-1 text-[11px] text-[#F8FAFC] focus:outline-none focus:border-[#007BFF]"
                                      >
                                        {STORE_DELIVERY_STATUSES.map((st) => (
                                          <option key={st} value={st}>
                                            {st}
                                          </option>
                                        ))}
                                      </select>
                                    </div>
                                  </td>
                                </tr>
                              ))
                            )}
                          </tbody>
                        </table>
                      </div>

                      {filteredStoreRecords.length > 10 && (
                        <div className="px-4 py-2.5 border-t border-[#2A303C] bg-[#1C2026] flex items-center justify-between text-xs">
                          <span className="text-[#94A3B8] font-mono-tabular">
                            Showing {visibleStoreRecords.length} of{' '}
                            {filteredStoreRecords.length} store(s)
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedStoresIds((prev) => ({
                                ...prev,
                                [release.id]: !isStoresExpanded,
                              }))
                            }
                            className="font-semibold text-[#60A5FA] hover:text-[#F8FAFC] cursor-pointer"
                          >
                            {isStoresExpanded
                              ? 'Collapse store table'
                              : `Show all ${filteredStoreRecords.length} stores`}
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            }
          )}
        </div>
      )}
    </div>
  );
};
