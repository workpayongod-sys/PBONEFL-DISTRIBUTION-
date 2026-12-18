import {
  B2BEnvironmentMode,
  B2BProviderAdapter,
  DSPName,
  Release,
  ReleaseTicket,
  StoreDeliveryRecord,
  StoreDeliveryStatus,
} from '../types';
import {
  detectExplicitTitleTag,
  getNormalizedAiDisclosureLabel,
  isLosslessTrackFormat,
  LOSSLESS_TRACK_FORMATS,
} from './audioSynth';

export interface PreflightCheckItem {
  id: string;
  label: string;
  passed: boolean;
  detail: string;
}

export interface DuplicateCatalogConflictResult {
  hasDuplicateUpc: boolean;
  duplicateUpcReleases: string[];
  duplicateIsrcs: Array<{
    trackNumber: number;
    isrc: string;
    conflictLabel: string;
  }>;
  hasAnyDuplicate: boolean;
}

export interface PreflightQCResult {
  qcReady: boolean;
  passedCount: number;
  totalCount: number;
  checks: PreflightCheckItem[];
  warnings: string[];
  advisories: string[];
  duplicates: DuplicateCatalogConflictResult;
}

export function checkDuplicateCatalogIdentifiers(
  release: Release,
  allReleases: Release[] = []
): DuplicateCatalogConflictResult {
  const cleanUpc = (release.upc || '').replace(/\s+/g, '').toLowerCase();
  const others = allReleases.filter((r) => r.id !== release.id);

  const duplicateUpcReleases = cleanUpc
    ? others
        .filter(
          (r) => (r.upc || '').replace(/\s+/g, '').toLowerCase() === cleanUpc
        )
        .map((r) => r.title || r.id)
    : [];

  const seenInRelease = new Map<string, number>();
  const duplicateIsrcs: Array<{
    trackNumber: number;
    isrc: string;
    conflictLabel: string;
  }> = [];

  for (const trk of release.tracks || []) {
    const cleanIsrc = (trk.isrc || '').trim().toUpperCase();
    if (!cleanIsrc) continue;

    const prevTrackNum = seenInRelease.get(cleanIsrc);
    if (prevTrackNum !== undefined) {
      duplicateIsrcs.push({
        trackNumber: trk.trackNumber,
        isrc: cleanIsrc,
        conflictLabel: `Duplicate on Track ${prevTrackNum} & Track ${trk.trackNumber} of this release`,
      });
    } else {
      seenInRelease.set(cleanIsrc, trk.trackNumber);
    }

    const otherMatches = others
      .filter((r) =>
        (r.tracks || []).some(
          (ot) => (ot.isrc || '').trim().toUpperCase() === cleanIsrc
        )
      )
      .map((r) => r.title || r.id);

    if (otherMatches.length > 0) {
      duplicateIsrcs.push({
        trackNumber: trk.trackNumber,
        isrc: cleanIsrc,
        conflictLabel: `Already used by "${otherMatches.join('", "')}"`,
      });
    }
  }

  return {
    hasDuplicateUpc: duplicateUpcReleases.length > 0,
    duplicateUpcReleases,
    duplicateIsrcs,
    hasAnyDuplicate:
      duplicateUpcReleases.length > 0 || duplicateIsrcs.length > 0,
  };
}

function parseSquareCoverDimensions(
  rawDims?: string
): { width: number; height: number } | null {
  if (!rawDims) return null;
  const match = rawDims.match(/(\d{3,5})\s*[×xX]\s*(\d{3,5})/);
  if (!match) return null;
  const width = Number(match[1]);
  const height = Number(match[2]);
  if (!Number.isFinite(width) || !Number.isFinite(height)) return null;
  return { width, height };
}

/**
 * Automated DDEX / DSP Preflight Quality Control evaluation for a release.
 */
export function evaluateReleasePreflightQC(
  release: Release,
  allReleases: Release[] = []
): PreflightQCResult {
  const checks: PreflightCheckItem[] = [];
  const advisories: string[] = [];

  // 1. Metadata: Title, Primary Artist, Genre
  const hasTitle = Boolean(release.title?.trim());
  const hasPrimaryArtist = Boolean(release.primaryArtist?.trim());
  const hasGenre = Boolean((release.primaryGenre || release.genre)?.trim());
  const metaPass = hasTitle && hasPrimaryArtist && hasGenre;
  const metaMissing: string[] = [];
  if (!hasTitle) metaMissing.push('Release Title');
  if (!hasPrimaryArtist) metaMissing.push('Primary Artist');
  if (!hasGenre) metaMissing.push('Primary Genre');
  checks.push({
    id: 'metadata',
    label: 'Release Title, Primary Artist & Genre',
    passed: metaPass,
    detail: metaPass
      ? `${release.title.trim()} · ${release.primaryArtist.trim()} · ${
          release.primaryGenre || release.genre
        }`
      : `Missing: ${metaMissing.join(', ')}`,
  });

  // 2. Identifiers: Valid UPC (12–14 digits) & ISRC on every track
  const cleanUpc = (release.upc || '').replace(/\s+/g, '');
  const validUpc = /^\d{12,14}$/.test(cleanUpc);
  const missingIsrcTracks = release.tracks.filter(
    (t) => !t.isrc || t.isrc.trim().length < 10
  );
  const codesPass =
    validUpc && release.tracks.length > 0 && missingIsrcTracks.length === 0;
  let codesDetail = '';
  if (!validUpc) {
    codesDetail = `UPC "${release.upc || 'Unassigned'}" must be 12–14 digits.`;
  } else if (missingIsrcTracks.length > 0) {
    codesDetail = `${missingIsrcTracks.length} track(s) missing valid ISRC.`;
  } else {
    codesDetail = `UPC ${cleanUpc} · ${release.tracks.length} ISRC(s) assigned`;
  }
  checks.push({
    id: 'identifiers',
    label: 'Valid UPC & Track ISRC(s)',
    passed: codesPass,
    detail: codesDetail,
  });

  // 3. Duplicate UPC / ISRC Conflict Check across workspace
  const duplicates = checkDuplicateCatalogIdentifiers(release, allReleases);
  const duplicateIssues: string[] = [];
  if (duplicates.hasDuplicateUpc) {
    duplicateIssues.push(
      `Duplicate UPC "${cleanUpc || release.upc}" also found on: ${duplicates.duplicateUpcReleases.join(', ')}`
    );
  }
  if (duplicates.duplicateIsrcs.length > 0) {
    duplicates.duplicateIsrcs.forEach((d) => {
      duplicateIssues.push(`ISRC ${d.isrc}: ${d.conflictLabel}`);
    });
  }
  checks.push({
    id: 'duplicate-codes',
    label: 'No Duplicate UPC / ISRC Conflicts',
    passed: !duplicates.hasAnyDuplicate,
    detail: duplicates.hasAnyDuplicate
      ? duplicateIssues.join('; ')
      : 'Unique UPC & track ISRC(s) across catalog',
  });

  // 4. Title Hygiene & Explicit Flag Sync
  const releaseTitleTag = detectExplicitTitleTag(release.title || '');
  const dirtyTracks = release.tracks.filter(
    (t) => detectExplicitTitleTag(t.title || '').hasTag
  );
  const hasExplicitTrack = release.tracks.some(
    (t) => t.explicitStatus === 'Explicit' || t.explicit
  );
  const releaseMarkedExplicit =
    release.explicitStatus === 'Explicit' || release.explicit;
  const explicitMismatch = hasExplicitTrack && !releaseMarkedExplicit;
  const hygieneIssues: string[] = [];
  if (releaseTitleTag.hasTag) {
    hygieneIssues.push(
      `Remove "${releaseTitleTag.matchedTag}" from release title (use Explicit flag instead)`
    );
  }
  if (dirtyTracks.length > 0) {
    hygieneIssues.push(
      `Remove tacked-on [Explicit]/[Clean] tag from Track ${dirtyTracks
        .map((t) => t.trackNumber)
        .join(', ')}`
    );
  }
  if (explicitMismatch) {
    hygieneIssues.push(
      'Release must be marked Explicit because one or more tracks are Explicit'
    );
  }
  checks.push({
    id: 'title-hygiene',
    label: 'Title Hygiene & Explicit Metadata Sync',
    passed: hygieneIssues.length === 0,
    detail:
      hygieneIssues.length === 0
        ? `Clean titles · Release flagged ${
            releaseMarkedExplicit
              ? 'Explicit'
              : release.explicitStatus || 'Clean'
          }`
        : hygieneIssues.join('; '),
  });

  // 5. Audio Track Presence, Duration & Strict Lossless Format (WAV, FLAC, AIFF, ALAC)
  const invalidAudioTracks = release.tracks.filter(
    (t) =>
      !t.durationSec ||
      t.durationSec <= 0 ||
      !LOSSLESS_TRACK_FORMATS.has((t.format || '').toUpperCase()) ||
      t.isLossless === false
  );
  const audioPass =
    release.tracks.length > 0 && invalidAudioTracks.length === 0;
  checks.push({
    id: 'audio',
    label: 'Lossless Audio Masters (WAV, FLAC, AIFF, ALAC)',
    passed: audioPass,
    detail: audioPass
      ? `${release.tracks.length} verified lossless track(s) (${release.tracks
          .map((t) => t.format)
          .filter((v, i, a) => a.indexOf(v) === i)
          .join(', ')})`
      : release.tracks.length === 0
        ? 'No master audio tracks attached.'
        : `${invalidAudioTracks.length} track(s) rejected: MP3/lossy audio or invalid duration. Upload lossless WAV, FLAC, AIFF, or ALAC.`,
  });

  // 6. Square Cover Art (1400x1400 to 14000x14000) & Single-Line ℗ Label/Imprint
  const dims = parseSquareCoverDimensions(release.coverDimensions);
  const coverUrlPresent = Boolean(release.coverArtUrl?.trim());
  const isSquareInBounds = dims
    ? dims.width === dims.height && dims.width >= 1400 && dims.width <= 14000
    : Boolean(
        release.isCatalogTransfer &&
          release.coverDimensions?.toLowerCase().includes('migration')
      );
  const pLineText = (release.pLine || '').trim();
  const labelText = (release.recordLabel || '').trim();
  const hasSingleLinePLine =
    Boolean(pLineText || labelText) &&
    !pLineText.includes('\n') &&
    !labelText.includes('\n');
  const artworkAndLabelPass =
    coverUrlPresent && isSquareInBounds && hasSingleLinePLine;

  const artIssues: string[] = [];
  if (!coverUrlPresent) artIssues.push('Missing cover art');
  else if (!isSquareInBounds)
    artIssues.push(
      `Cover art (${release.coverDimensions || 'unknown'}) must be square 1400×1400 to 14000×14000 px`
    );
  if (!hasSingleLinePLine)
    artIssues.push('Single-line ℗ line / label imprint missing or multi-line');

  checks.push({
    id: 'artwork-pline',
    label: 'Square Cover Art (1400–14000px) & Single-Line ℗ Imprint',
    passed: artworkAndLabelPass,
    detail: artworkAndLabelPass
      ? `${release.coverDimensions || 'Verified'} · ${pLineText || labelText}`
      : artIssues.join('; '),
  });

  // 7. Master Royalty Splits Totaling 100%
  const masterTotal = (release.splits || []).reduce(
    (sum, s) => sum + (Number(s.percentage) || 0),
    0
  );
  const splitsPass =
    (release.splits?.length || 0) > 0 && Math.abs(masterTotal - 100) < 0.01;
  checks.push({
    id: 'splits',
    label: 'Master Royalty Splits = 100%',
    passed: splitsPass,
    detail: splitsPass
      ? `${release.splits.length} collaborator(s) totaling 100%`
      : `Master splits currently total ${masterTotal}% (must equal 100%).`,
  });

  // 8. DSP & Territory Scope
  const hasStores = (release.stores?.length || 0) >= 1;
  const hasTerritory =
    Boolean(release.worldwide) || (release.territories?.length || 0) >= 1;
  const scopePass = hasStores && hasTerritory;
  checks.push({
    id: 'scope',
    label: 'Selected DSPs (1+) & Territory Scope',
    passed: scopePass,
    detail: scopePass
      ? `${release.stores.length} store(s) · ${
          release.worldwide
            ? 'Worldwide'
            : `${release.territories.length} territory region(s)`
        }`
      : !hasStores
        ? 'No DSP stores selected.'
        : 'No distribution territory selected.',
  });

  // 9. AI & Content Provenance Disclosure + Training Control
  const releaseAi = getNormalizedAiDisclosureLabel(
    release.releaseAiDisclosure || release.tracks?.[0]?.aiDisclosure
  );
  const artworkAi = release.artworkAiDisclosure || 'Human-Created';
  const trainingStatus = release.aiTrainingOptIn ? 'Opted In' : 'Opted Out (Default)';
  const unconfirmedAiTracks = (release.tracks || []).filter((t) => {
    const label = getNormalizedAiDisclosureLabel(t.aiDisclosure);
    return label === 'AI-Generated Audio/Vocals' && t.aiRightsConfirmed === false;
  });
  const aiPass = unconfirmedAiTracks.length === 0;
  checks.push({
    id: 'ai-provenance',
    label: 'AI Provenance, Artwork & Training Controls',
    passed: aiPass,
    detail: aiPass
      ? `Audio: ${releaseAi} · Artwork: ${artworkAi} · AI Training: ${trainingStatus}`
      : `${unconfirmedAiTracks.length} AI-generated track(s) missing AI voice/sample rights clearance confirmation.`,
  });

  const warnings = checks.filter((c) => !c.passed).map((c) => c.detail);
  const passedCount = checks.filter((c) => c.passed).length;

  return {
    qcReady: warnings.length === 0,
    passedCount,
    totalCount: checks.length,
    checks,
    warnings,
    advisories,
    duplicates,
  };
}

/**
 * Resolves per-store delivery records for all stores selected on a release,
 * cleanly normalizing legacy releases and open Takedown requests.
 */
export function getReleaseStoreDeliveries(
  release: Release,
  tickets: ReleaseTicket[] = []
): Record<DSPName, StoreDeliveryRecord> {
  const hasOpenTakedown = tickets.some(
    (t) =>
      t.releaseId === release.id &&
      t.type === 'Takedown' &&
      t.status === 'Open'
  );

  let defaultStatus: StoreDeliveryStatus = 'Queued';
  if (release.status === 'Taken Down') {
    defaultStatus = 'Taken Down';
  } else if (hasOpenTakedown) {
    defaultStatus = 'Takedown Requested';
  } else if (release.status === 'Live') {
    defaultStatus = 'Live';
  } else if (release.status === 'Processing') {
    defaultStatus = 'Delivering';
  }

  const fallbackTime = release.submittedAt || new Date().toISOString().slice(0, 10);
  const result: Record<DSPName, StoreDeliveryRecord> = {};

  for (const store of release.stores) {
    const existing = release.storeDeliveries?.[store];
    if (existing) {
      result[store] =
        hasOpenTakedown &&
        existing.status !== 'Taken Down' &&
        existing.status !== 'Takedown Requested'
          ? { ...existing, status: 'Takedown Requested' }
          : existing;
    } else {
      result[store] = {
        store,
        status: defaultStatus,
        updatedAt: fallbackTime,
        deliveredAt:
          defaultStatus === 'Live' ? release.lastDeliveredAt || fallbackTime : undefined,
        batchId: release.lastDeliveryBatchId,
      };
    }
  }

  return result;
}

export function generateDeliveryBatchId(): string {
  const stamp = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const rand = Math.floor(100000 + Math.random() * 899999);
  return `PB-ERN-${stamp}-${rand}`;
}

export function getStoreDeliveryStatusStyle(
  status: StoreDeliveryStatus
): string {
  switch (status) {
    case 'Live':
      return 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300';
    case 'Delivered':
      return 'border-[#007BFF]/45 bg-[#007BFF]/15 text-[#60A5FA]';
    case 'Delivering':
      return 'border-sky-500/40 bg-sky-500/15 text-sky-300';
    case 'Failed':
      return 'border-red-500/45 bg-red-500/15 text-red-300';
    case 'Takedown Requested':
      return 'border-amber-500/45 bg-amber-500/15 text-amber-300';
    case 'Taken Down':
      return 'border-rose-500/45 bg-rose-500/15 text-rose-300';
    case 'Queued':
    default:
      return 'border-[#2A303C] bg-[#121418] text-[#94A3B8]';
  }
}

/**
 * Generates the structured Release Delivery Manifest JSON object.
 */
export function buildReleaseDeliveryManifest(
  release: Release,
  qc: PreflightQCResult,
  storeDeliveries: Record<string, StoreDeliveryRecord>
) {
  return {
    manifestVersion: 'PBONEFL-MANIFEST-1.0',
    standard: 'DDEX-ERN-4.3-Compatible',
    generatedAt: new Date().toISOString(),
    deliveryBatchId: release.lastDeliveryBatchId || null,
    lastDeliveredAt: release.lastDeliveredAt || null,
    preflightQc: {
      status: qc.qcReady ? 'QC Ready' : 'Needs Attention',
      passedChecks: `${qc.passedCount}/${qc.totalCount}`,
      warnings: qc.warnings,
    },
    release: {
      id: release.id,
      slug: release.slug,
      status: release.status,
      title: release.title,
      releaseType: release.type,
      releaseVersion: release.releaseVersion || 'Original',
      metadataLanguage: release.metadataLanguage || 'English',
      primaryArtist: release.primaryArtist,
      featuredArtists: release.featuredArtists || null,
      contributors: release.contributors || [],
      primaryGenre: release.primaryGenre || release.genre,
      secondaryGenre: release.secondaryGenre || null,
      explicit: release.explicit,
      explicitStatus:
        release.explicitStatus || (release.explicit ? 'Explicit' : 'Clean'),
      upc: release.upc,
      recordLabel: release.recordLabel || 'Independent',
      pLine: release.pLine || null,
      cLine: release.cLine || null,
      releaseTiming: release.releaseTiming || 'ASAP',
      releaseDate: release.releaseDate,
      releaseTime: release.releaseTime || null,
      releaseTimezone: release.releaseTimezone || null,
      preSaveDate: release.preSaveDate || null,
      editorialPitching: {
        focusTrackName: release.focusTrackName || null,
        editorialMood: release.editorialMood || null,
        editorialNotes: release.editorialNotes || null,
      },
      coverDimensions: release.coverDimensions,
      contentProvenance: {
        audioAiDisclosure: getNormalizedAiDisclosureLabel(
          release.releaseAiDisclosure || release.tracks?.[0]?.aiDisclosure
        ),
        artworkAiDisclosure: release.artworkAiDisclosure || 'Human-Created',
        aiTrainingOptIn: Boolean(release.aiTrainingOptIn),
      },
    },
    catalogProtectionAndMonetization: {
      leaveALegacy: Boolean(release.leaveALegacy),
      youtubeContentId: Boolean(release.youtubeContentId),
      socialMonetization: release.socialMonetization !== false,
      syncLicensing: Boolean(release.syncLicensing),
      previouslyReleased: Boolean(
        release.previouslyReleased || release.isCatalogTransfer
      ),
      isCatalogTransfer: Boolean(release.isCatalogTransfer),
      previousDistributor: release.previousDistributor || null,
      originalReleaseDate: release.originalReleaseDate || null,
    },
    artistProfileMapping: {
      artistProfileId: release.artistProfileId || null,
      links: {
        spotifyUrl: release.profileMappingLinks?.spotifyUrl || null,
        appleMusicUrl: release.profileMappingLinks?.appleMusicUrl || null,
        audiomackUrl: release.profileMappingLinks?.audiomackUrl || null,
        boomplayUrl: release.profileMappingLinks?.boomplayUrl || null,
        youtubeUrl: release.profileMappingLinks?.youtubeUrl || null,
        tiktokUrl: release.profileMappingLinks?.tiktokUrl || null,
        instagramUrl: release.profileMappingLinks?.instagramUrl || null,
        websiteUrl: release.profileMappingLinks?.websiteUrl || null,
      },
      disambiguateSeparate: Boolean(
        release.profileMappingLinks?.disambiguateSeparate
      ),
      storeMappingModes: release.profileMappingLinks?.storeMappingModes || {},
    },
    tracks: release.tracks.map((trk) => ({
      trackNumber: trk.trackNumber,
      title: trk.title,
      featuredArtists: trk.featuredArtists || null,
      isrc: trk.isrc,
      iswc: trk.iswc || null,
      durationSec: trk.durationSec,
      format: trk.format,
      sampleRateHz: trk.sampleRateHz || null,
      channels: trk.channels || null,
      isLossless: isLosslessTrackFormat(trk.format, trk.isLossless),
      explicit: trk.explicit,
      explicitStatus:
        trk.explicitStatus || (trk.explicit ? 'Explicit' : 'Clean'),
      versionTag: trk.versionTag || 'Original',
      vocalMode: trk.vocalMode || 'Contains Vocals',
      language: trk.language || 'English',
      isCoverSong: Boolean(trk.isCoverSong),
      coverLicenseConfirmed: Boolean(trk.coverLicenseConfirmed),
      tiktokStartSec: trk.tiktokStartSec ?? 0,
      hasPlainLyrics: Boolean(trk.plainLyrics?.trim()),
      hasSyncedLrcLyrics: Boolean(trk.syncedLyrics?.trim()),
      aiDisclosure: getNormalizedAiDisclosureLabel(
        trk.aiDisclosure || release.releaseAiDisclosure
      ),
      credits: {
        producers: trk.producers || null,
        coProducers: trk.coProducers || null,
        mixingEngineer: trk.mixingEngineer || null,
        masteringEngineer: trk.masteringEngineer || null,
        songwriters: trk.songwriters || null,
        proSociety: trk.proSociety || null,
        publisherName: trk.publisherName || null,
        ipiNumber: trk.ipiNumber || null,
        isniNumber: trk.isniNumber || null,
        proIpiInfo: trk.proIpiInfo || null,
      },
    })),
    royaltySplits: (release.splits || []).map((sp) => ({
      name: sp.name,
      email: sp.email || null,
      role: sp.role,
      confirmationStatus:
        sp.confirmationStatus ||
        (release.splitsLockedAfterPayout
          ? 'Locked After Payout'
          : sp.email?.trim()
            ? 'Active / Confirmed'
            : 'Pending Confirmation'),
      masterPercentage: sp.percentage,
      compositionPercentage: sp.compositionPercentage ?? 0,
      proSociety: sp.proSociety || null,
      publisherName: sp.publisherName || null,
      ipiNumber: sp.ipiNumber || null,
      isniNumber: sp.isniNumber || null,
    })),
    distributionScope: {
      worldwide: release.worldwide,
      territories: release.worldwide ? ['Worldwide'] : release.territories,
      selectedStoreCount: release.stores.length,
      stores: release.stores.map((storeName) => ({
        store: storeName,
        deliveryStatus: storeDeliveries[storeName]?.status || 'Queued',
        batchId: storeDeliveries[storeName]?.batchId || null,
        deliveredAt: storeDeliveries[storeName]?.deliveredAt || null,
        updatedAt: storeDeliveries[storeName]?.updatedAt || null,
      })),
    },
  };
}

function escapeXml(value: string | number | boolean | undefined | null): string {
  const str = String(value ?? '');
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function toIsoDuration(totalSec: number): string {
  const safe = Math.max(1, Math.round(totalSec || 0));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  const hrs = Math.floor(mins / 60);
  const remMins = mins % 60;
  return `PT${hrs}H${remMins}M${secs}S`;
}

/**
 * Generates a structured DDEX ERN 4.3-style XML preview/export payload
 * for DSP & aggregator ingestion inspection.
 */
export function buildDdexErn43Xml(
  release: Release,
  storeDeliveries: Record<string, StoreDeliveryRecord>
): string {
  const nowIso = new Date().toISOString();
  const messageId =
    release.lastDeliveryBatchId ||
    `PB-ERN43-${release.id.replace(/[^a-zA-Z0-9]/g, '').toUpperCase()}`;
  const releaseTypeErn =
    release.type === 'Album'
      ? 'Album'
      : release.type === 'EP'
        ? 'EP'
        : 'Single';
  const pYearMatch = (release.pLine || '').match(/(19|20)\d{2}/);
  const cYearMatch = (release.cLine || '').match(/(19|20)\d{2}/);
  const fallbackYear = (release.releaseDate || nowIso).slice(0, 4);
  const pYear = pYearMatch ? pYearMatch[0] : fallbackYear;
  const cYear = cYearMatch ? cYearMatch[0] : fallbackYear;

  const partyEntries: Array<{
    ref: string;
    name: string;
    role: string;
    extra?: string;
  }> = [
    {
      ref: 'P_PRIMARY_ARTIST',
      name: release.primaryArtist || 'Unknown Artist',
      role: 'MainArtist',
      extra: release.profileMappingLinks?.spotifyUrl || undefined,
    },
  ];

  if (release.featuredArtists?.trim()) {
    release.featuredArtists
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .forEach((name, idx) => {
        partyEntries.push({
          ref: `P_FEAT_${idx + 1}`,
          name,
          role: 'FeaturedArtist',
        });
      });
  }

  const seenCredits = new Set<string>();
  release.tracks.forEach((trk) => {
    const addPartyList = (raw: string | undefined, role: string, prefix: string) => {
      if (!raw?.trim()) return;
      raw
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
        .forEach((name) => {
          const key = `${role}:${name.toLowerCase()}`;
          if (seenCredits.has(key)) return;
          seenCredits.add(key);
          partyEntries.push({
            ref: `${prefix}_${partyEntries.length + 1}`,
            name,
            role,
          });
        });
    };
    addPartyList(trk.producers, 'Producer', 'P_PROD');
    addPartyList(trk.coProducers, 'CoProducer', 'P_COPROD');
    addPartyList(trk.mixingEngineer, 'MixingEngineer', 'P_MIX');
    addPartyList(trk.masteringEngineer, 'MasteringEngineer', 'P_MAST');
    addPartyList(trk.songwriters, 'ComposerLyricist', 'P_WRITER');
  });

  const partyXml = partyEntries
    .map(
      (p) => `    <Party>
      <PartyReference>${escapeXml(p.ref)}</PartyReference>
      <PartyName>
        <FullName>${escapeXml(p.name)}</FullName>
      </PartyName>${
        p.extra
          ? `\n      <PartyId>\n        <ProprietaryId Namespace="DPID:DSP_URL">${escapeXml(p.extra)}</ProprietaryId>\n      </PartyId>`
          : ''
      }
    </Party>`
    )
    .join('\n');

  const soundRecordingsXml = release.tracks
    .map((trk, idx) => {
      const resRef = `A${idx + 1}`;
      return `    <SoundRecording>
      <ResourceReference>${resRef}</ResourceReference>
      <Type>MusicalWorkSoundRecording</Type>
      <SoundRecordingEdition>
        <ResourceId>
          <ISRC>${escapeXml(trk.isrc)}</ISRC>${
            trk.iswc ? `\n          <ISWC>${escapeXml(trk.iswc)}</ISWC>` : ''
          }
        </ResourceId>
        <PLine>
          <Year>${escapeXml(pYear)}</Year>
          <PLineText>${escapeXml(release.pLine || `℗ ${pYear} ${release.recordLabel || release.primaryArtist}`)}</PLineText>
        </PLine>
        <TechnicalDetails>
          <TechnicalResourceDetailsReference>T_${resRef}</TechnicalResourceDetailsReference>
          <AudioCodecType>${escapeXml(trk.format)}</AudioCodecType>
          <SamplingRate UnitOfMeasure="Hz">${escapeXml(trk.sampleRateHz || 44100)}</SamplingRate>
          <NumberOfChannels>${escapeXml(trk.channels || 2)}</NumberOfChannels>
          <IsLossless>${isLosslessTrackFormat(trk.format, trk.isLossless) ? 'true' : 'false'}</IsLossless>
        </TechnicalDetails>
      </SoundRecordingEdition>
      <DisplayTitleText>${escapeXml(trk.title)}</DisplayTitleText>
      <VersionType>${escapeXml(trk.versionTag || 'Original')}</VersionType>
      <DisplayArtistName>${escapeXml(release.primaryArtist)}</DisplayArtistName>
      <Duration>${toIsoDuration(trk.durationSec)}</Duration>
      <LanguageOfPerformance>${escapeXml(trk.vocalMode === 'Instrumental Only' ? 'zxx' : trk.language || 'en')}</LanguageOfPerformance>
      <ParentalWarningType>${(trk.explicitStatus ?? (trk.explicit ? 'Explicit' : 'Clean')) === 'Explicit' ? 'Explicit' : trk.explicitStatus === 'Not Applicable' ? 'NoAdviceAvailable' : 'NotExplicit'}</ParentalWarningType>
      <AiDisclosure>${escapeXml(getNormalizedAiDisclosureLabel(trk.aiDisclosure || release.releaseAiDisclosure))}</AiDisclosure>${
        trk.isniNumber
          ? `\n      <RightsHolderISNI>${escapeXml(trk.isniNumber)}</RightsHolderISNI>`
          : ''
      }
    </SoundRecording>`;
    })
    .join('\n');

  const trackReleasesXml = release.tracks
    .map(
      (trk, idx) => `    <TrackRelease>
      <ReleaseReference>R_TRK_${idx + 1}</ReleaseReference>
      <ReleaseId>
        <ISRC>${escapeXml(trk.isrc)}</ISRC>${
          trk.iswc ? `\n        <ISWC>${escapeXml(trk.iswc)}</ISWC>` : ''
        }
      </ReleaseId>
      <ReleaseResourceReference>${`A${idx + 1}`}</ReleaseResourceReference>
      <DisplayTitleText>${escapeXml(trk.title)}</DisplayTitleText>
      <SequenceNumber>${trk.trackNumber}</SequenceNumber>
      <PreviewStartTime>${trk.tiktokStartSec ?? 0}</PreviewStartTime>
    </TrackRelease>`
    )
    .join('\n');

  const territoryXml = release.worldwide
    ? `        <TerritoryCode>Worldwide</TerritoryCode>`
    : (release.territories || [])
        .map((t) => `        <TerritoryCode>${escapeXml(t)}</TerritoryCode>`)
        .join('\n');

  const dspTargetsXml = release.stores
    .map((store) => {
      const rec = storeDeliveries[store];
      return `        <DistributionPartner Status="${escapeXml(rec?.status || 'Queued')}">${escapeXml(store)}</DistributionPartner>`;
    })
    .join('\n');

  const splitsXml = (release.splits || [])
    .map(
      (sp) =>
        `      <RoyaltyShareHolder Role="${escapeXml(sp.role)}" Status="${escapeXml(sp.confirmationStatus || (release.splitsLockedAfterPayout ? 'Locked After Payout' : 'Pending Confirmation'))}" MasterPercent="${escapeXml(sp.percentage)}" CompositionPercent="${escapeXml(sp.compositionPercentage ?? 0)}"${sp.proSociety ? ` ProSociety="${escapeXml(sp.proSociety)}"` : ''}${sp.publisherName ? ` Publisher="${escapeXml(sp.publisherName)}"` : ''}${sp.ipiNumber ? ` IpiNumber="${escapeXml(sp.ipiNumber)}"` : ''}${sp.isniNumber ? ` IsniNumber="${escapeXml(sp.isniNumber)}"` : ''}>${escapeXml(sp.name)}</RoyaltyShareHolder>`
    )
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<!-- PBONEFL DISTRIBUTION — Structured DDEX ERN 4.3 Delivery Preview / Export Format -->
<ern:NewReleaseMessage
  xmlns:ern="http://ddex.net/xml/ern/43"
  xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"
  MessageSchemaVersionId="ern/43"
  ReleaseProfileVersionId="CommonReleaseTypes/14/AudioAlbumMusicOnly"
  LanguageAndScriptCode="en">
  <MessageHeader>
    <MessageThreadId>${escapeXml(release.id)}</MessageThreadId>
    <MessageId>${escapeXml(messageId)}</MessageId>
    <MessageSender>
      <PartyId>PADPIDA2026PBONEFL01</PartyId>
      <PartyName>
        <FullName>PBONEFL DISTRIBUTION</FullName>
      </PartyName>
    </MessageSender>
    <MessageRecipient>
      <PartyName>
        <FullName>Partner DSPs (${release.stores.length} Selected Stores)</FullName>
      </PartyName>
    </MessageRecipient>
    <MessageCreatedDateTime>${escapeXml(nowIso)}</MessageCreatedDateTime>
    <MessageControlType>${release.status === 'Taken Down' ? 'TestOrTakedownMessage' : 'LiveMessage'}</MessageControlType>
  </MessageHeader>

  <PartyList>
${partyXml}
  </PartyList>

  <ResourceList>
${soundRecordingsXml}
    <Image>
      <ResourceReference>IMG_COVER_1</ResourceReference>
      <Type>FrontCoverImage</Type>
      <TechnicalDetails>
        <TechnicalResourceDetailsReference>T_IMG_1</TechnicalResourceDetailsReference>
        <ImageDimensions>${escapeXml(release.coverDimensions || '3000 × 3000 px')}</ImageDimensions>
        <ArtworkAiDisclosure>${escapeXml(release.artworkAiDisclosure || 'Human-Created')}</ArtworkAiDisclosure>
      </TechnicalDetails>
    </Image>
  </ResourceList>

  <ReleaseList>
    <Release>
      <ReleaseReference>R_MAIN</ReleaseReference>
      <ReleaseType>${escapeXml(releaseTypeErn)}</ReleaseType>
      <ReleaseId>
        <ICPN IsEan="false">${escapeXml(release.upc)}</ICPN>
      </ReleaseId>
      <DisplayTitleText>${escapeXml(release.title)}</DisplayTitleText>
      <ReleaseVersion>${escapeXml(release.releaseVersion || 'Original')}</ReleaseVersion>
      <MetadataLanguage>${escapeXml(release.metadataLanguage || 'English')}</MetadataLanguage>
      <DisplayArtistName>${escapeXml(release.primaryArtist)}</DisplayArtistName>${
        release.featuredArtists
          ? `\n      <FeaturedArtists>${escapeXml(release.featuredArtists)}</FeaturedArtists>`
          : ''
      }
      <LabelName>${escapeXml(release.recordLabel || 'Independent')}</LabelName>
      <Genre>
        <GenreText>${escapeXml(release.primaryGenre || release.genre)}</GenreText>${
          release.secondaryGenre
            ? `\n        <SubGenre>${escapeXml(release.secondaryGenre)}</SubGenre>`
            : ''
        }
      </Genre>
      <PLine>
        <Year>${escapeXml(pYear)}</Year>
        <PLineText>${escapeXml(release.pLine || `℗ ${pYear} ${release.recordLabel || release.primaryArtist}`)}</PLineText>
      </PLine>
      <CLine>
        <Year>${escapeXml(cYear)}</Year>
        <CLineText>${escapeXml(release.cLine || `© ${cYear} ${release.primaryArtist}`)}</CLineText>
      </CLine>
      <ParentalWarningType>${(release.explicitStatus ?? (release.explicit ? 'Explicit' : 'Clean')) === 'Explicit' ? 'Explicit' : release.explicitStatus === 'Not Applicable' ? 'NoAdviceAvailable' : 'NotExplicit'}</ParentalWarningType>
      <ReleaseDate>${escapeXml(release.releaseDate)}</ReleaseDate>${
        release.releaseTime
          ? `\n      <ReleaseTime>${escapeXml(release.releaseTime)}</ReleaseTime>`
          : ''
      }${
        release.releaseTimezone
          ? `\n      <ReleaseTimezone>${escapeXml(release.releaseTimezone)}</ReleaseTimezone>`
          : ''
      }${
        release.originalReleaseDate
          ? `\n      <OriginalReleaseDate>${escapeXml(release.originalReleaseDate)}</OriginalReleaseDate>`
          : ''
      }${
        release.preSaveDate
          ? `\n      <PreOrderPreviewDate>${escapeXml(release.preSaveDate)}</PreOrderPreviewDate>`
          : ''
      }${
        release.focusTrackName ||
        release.editorialMood ||
        release.editorialNotes
          ? `\n      <EditorialPitching>${
              release.focusTrackName
                ? `\n        <FocusTrack>${escapeXml(release.focusTrackName)}</FocusTrack>`
                : ''
            }${
              release.editorialMood
                ? `\n        <Mood>${escapeXml(release.editorialMood)}</Mood>`
                : ''
            }${
              release.editorialNotes
                ? `\n        <PitchNotes>${escapeXml(release.editorialNotes)}</PitchNotes>`
                : ''
            }\n      </EditorialPitching>`
          : ''
      }
      <ResourceGroup>
        <LinkedReleaseResourceReference>IMG_COVER_1</LinkedReleaseResourceReference>
${release.tracks
  .map((_, i) => `        <LinkedReleaseResourceReference>A${i + 1}</LinkedReleaseResourceReference>`)
  .join('\n')}
      </ResourceGroup>
    </Release>
${trackReleasesXml}
  </ReleaseList>

  <DealList>
    <ReleaseDeal>
      <DealReleaseReference>R_MAIN</DealReleaseReference>
      <Deal>
        <DealTerms>
          <CommercialModelType>SubscriptionModel</CommercialModelType>
          <UseType>OnDemandStream</UseType>
          <UseType>PermanentDownload</UseType>
${territoryXml}
          <ValidityPeriod>
            <StartDate>${escapeXml(release.releaseDate)}</StartDate>${
              release.leaveALegacy
                ? `\n            <PerpetualAvailability>LeaveALegacy</PerpetualAvailability>`
                : ''
            }
          </ValidityPeriod>${
            release.youtubeContentId
              ? `\n          <RightsClaimPolicy>YouTubeContentID</RightsClaimPolicy>`
              : ''
          }${
            release.socialMonetization !== false
              ? `\n          <SocialUgcMonetization>TikTokAndMetaReelsEnabled</SocialUgcMonetization>`
              : ''
          }${
            release.syncLicensing
              ? `\n          <SyncLicensingRepresentation>Enabled</SyncLicensingRepresentation>`
              : ''
          }
          <AiTrainingOptIn>${release.aiTrainingOptIn ? 'true' : 'false'}</AiTrainingOptIn>
        </DealTerms>
      </Deal>
      <PartnerDeliveryTargets Count="${release.stores.length}">
${dspTargetsXml}
      </PartnerDeliveryTargets>
    </ReleaseDeal>
    <RoyaltySplitManifest>
${splitsXml}
    </RoyaltySplitManifest>
  </DealList>
</ern:NewReleaseMessage>`;
}

function summarizeAssetReference(
  rawUrl: string | undefined,
  fallbackRef: string
): { reference: string; transport: 'https_url' | 'inline_master_upload' | 'unassigned' } {
  const trimmed = (rawUrl || '').trim();
  if (!trimmed) {
    return { reference: fallbackRef, transport: 'unassigned' };
  }
  if (trimmed.startsWith('data:') || trimmed.startsWith('blob:')) {
    return {
      reference: fallbackRef,
      transport: 'inline_master_upload',
    };
  }
  return {
    reference: trimmed,
    transport: 'https_url',
  };
}

export function buildB2BDispatchPayload(params: {
  release: Release;
  adapter: B2BProviderAdapter;
  environment: B2BEnvironmentMode;
  relayEndpointUrl: string;
  batchId: string;
  targetStores?: DSPName[];
}) {
  const { release, adapter, environment, relayEndpointUrl, batchId, targetStores } =
    params;
  const stores =
    targetStores && targetStores.length > 0 ? targetStores : release.stores;
  const coverRef = summarizeAssetReference(
    release.coverArtUrl,
    `s3://pbonefl-masters/${release.id}/artwork/front_cover.jpg`
  );

  const adapterSchema =
    adapter === 'LabelGrid REST API (v1)'
      ? 'labelgrid.release.dispatch.v1'
      : adapter === 'SonoSuite B2B Pipe'
        ? 'sonosuite.ingestion.ern.v2'
        : adapter === 'EVEARA White-Label API'
          ? 'eveara.whitelabel.album.v1'
          : 'ddex.ern43.manual.package';

  const corePayload = {
    schema: adapterSchema,
    adapter,
    environment: environment === 'Live' ? 'production' : 'sandbox',
    relayEndpointUrl,
    batchId,
    generatedAt: new Date().toISOString(),
    authPolicy: {
      bearerTokenSource: 'process.env.B2B_API_BEARER_TOKEN (server-only)',
      webhookSigningSecretSource:
        'process.env.B2B_WEBHOOK_SIGNING_SECRET (server-only)',
    },
    releaseMetadata: {
      id: release.id,
      slug: release.slug,
      title: release.title,
      releaseType: release.type,
      releaseVersion: release.releaseVersion || 'Original',
      metadataLanguage: release.metadataLanguage || 'English',
      primaryArtist: release.primaryArtist,
      featuredArtists: release.featuredArtists || null,
      primaryGenre: release.primaryGenre || release.genre,
      secondaryGenre: release.secondaryGenre || null,
      releaseDate: release.releaseDate,
      releaseTiming: release.releaseTiming || 'ASAP',
      explicitStatus:
        release.explicitStatus || (release.explicit ? 'Explicit' : 'Clean'),
    },
    identifiers: {
      upc: release.upc || null,
      trackIsrcs: release.tracks.map((t) => ({
        trackNumber: t.trackNumber,
        title: t.title,
        isrc: t.isrc || null,
        iswc: t.iswc || null,
      })),
    },
    mediaReferences: {
      coverArt: {
        dimensions: release.coverDimensions || '3000 × 3000 px',
        reference: coverRef.reference,
        transport: coverRef.transport,
      },
      losslessAudioTracks: release.tracks.map((t) => {
        const ext = (t.format || 'WAV').toLowerCase();
        const audioRef = summarizeAssetReference(
          t.audioUrl,
          `s3://pbonefl-masters/${release.id}/audio/track_${String(
            t.trackNumber
          ).padStart(2, '0')}_${t.isrc || t.id}.${ext}`
        );
        return {
          trackNumber: t.trackNumber,
          title: t.title,
          isrc: t.isrc || null,
          format: t.format,
          sampleRateHz: t.sampleRateHz || 44100,
          channels: t.channels || 2,
          durationSec: t.durationSec,
          isLossless: isLosslessTrackFormat(t.format, t.isLossless),
          fileName: t.fileName || null,
          reference: audioRef.reference,
          transport: audioRef.transport,
        };
      }),
    },
    distributionScope: {
      worldwide: release.worldwide,
      territories: release.worldwide ? ['WORLDWIDE'] : release.territories,
      selectedStoreCount: stores.length,
      selectedDsps: stores,
    },
    aiProvenance: {
      audioAiDisclosure: getNormalizedAiDisclosureLabel(
        release.releaseAiDisclosure || release.tracks?.[0]?.aiDisclosure
      ),
      artworkAiDisclosure: release.artworkAiDisclosure || 'Human-Created',
      aiTrainingOptIn: Boolean(release.aiTrainingOptIn),
    },
    rightsAndLines: {
      recordLabel: release.recordLabel || 'Independent',
      pLine:
        release.pLine ||
        `℗ ${(release.releaseDate || '2026').slice(0, 4)} ${
          release.recordLabel || release.primaryArtist
        }`,
      cLine:
        release.cLine ||
        `© ${(release.releaseDate || '2026').slice(0, 4)} ${
          release.primaryArtist
        }`,
    },
  };

  return corePayload;
}
