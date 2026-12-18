import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  CreditCard,
  FileAudio,
  FileText,
  Globe,
  ImagePlus,
  Link2,
  Lock,
  Music,
  Plus,
  Search,
  ShieldCheck,
  Sparkles,
  Trash2,
  UploadCloud,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { ALL_DSPS, ALL_REGIONS, normalizeGenrePair } from '../data/seedData';
import {
  STORE_CATALOG,
  STORE_CATEGORIES,
  StoreCategory,
} from '../data/storesCatalog';
import {
  AiDisclosureOption,
  ArtworkAiDisclosure,
  CollaboratorSplit,
  DSPName,
  ExplicitStatus,
  Release,
  ReleaseContributor,
  ReleaseContributorRole,
  ReleaseType,
  ReleaseVersion,
  TrackFormat,
  TrackItem,
  TrackVersionTag,
} from '../types';
import {
  AI_DISCLOSURE_OPTIONS,
  AI_PROVENANCE_OPTIONS,
  analyzeLyricsCompliance,
  ARTWORK_AI_OPTIONS,
  formatChannelLabel,
  formatDuration,
  formatProSummary,
  formatSampleRate,
  generateISRC,
  generateUPC,
  getNormalizedAiDisclosureLabel,
  inspectAudioFile,
  isLosslessTrackFormat,
  METADATA_LANGUAGE_OPTIONS,
  parseMmSsToSeconds,
  PRO_SOCIETY_OPTIONS,
  RELEASE_CONTRIBUTOR_ROLES,
  RELEASE_TIME_OPTIONS,
  RELEASE_TIMEZONE_OPTIONS,
  RELEASE_VERSION_OPTIONS,
  TRACK_LANGUAGES,
  TRACK_VERSION_TAGS,
  validateDspTitleStyle,
} from '../utils/audioSynth';
import { formatPlanPrice, PLAN_DEFINITIONS } from '../utils/currency';
import { checkDuplicateCatalogIdentifiers } from '../utils/dspDelivery';
import { getPlanEntitlements } from '../utils/entitlements';
import {
  getMappingBadgeClass,
  resolveArtistStoreMappings,
  STORE_MAPPING_PLATFORMS,
} from '../utils/profileMapping';
import {
  getCompositionSplitTotal,
  getMasterSplitTotal,
} from '../utils/royaltySplits';
import { AudioPlayer } from './AudioPlayer';
import { GenreSelector } from './GenreSelector';
import { PlanUpgradeGate } from './PlanUpgradeGate';
import { ReleaseLifecycleTracker } from './ReleaseLifecycleTracker';
import { RoleBasedSplitEditor } from './RoleBasedSplitEditor';

const STEPS = [
  { id: 1, title: 'Metadata', fullLabel: 'Release Metadata' },
  { id: 2, title: 'Assets & Lyrics', fullLabel: 'Artwork, Masters & Lyrics' },
  { id: 3, title: 'Royalty Splits', fullLabel: 'Collaborator Royalty Splits' },
  { id: 4, title: 'Stores & Rights', fullLabel: 'Stores & Territory Rights' },
  { id: 5, title: 'Review & Submit', fullLabel: 'Review & Distribution' },
];

export const UploadWizard: React.FC = () => {
  const {
    currentUser,
    currentArtist,
    artists,
    users,
    artistProfiles,
    releases,
    submitRelease,
    setArtistTab,
    addToast,
    openCheckoutModal,
    openImportCatalogModal,
    openClaimProfileModal,
    currency,
  } = useStore();

  const myProfiles = useMemo(
    () =>
      currentArtist
        ? artistProfiles.filter((p) => p.ownerUserId === currentArtist.id)
        : [],
    [artistProfiles, currentArtist]
  );

  const myReleases = useMemo(
    () =>
      currentArtist
        ? releases.filter((r) => r.artistId === currentArtist.id)
        : [],
    [releases, currentArtist]
  );

  const entitlements = useMemo(
    () => getPlanEntitlements(currentArtist),
    [currentArtist]
  );

  const [step, setStep] = useState<number>(1);
  const [planGatePromptOpen, setPlanGatePromptOpen] = useState(false);
  const [manualDisambiguateSeparate, setManualDisambiguateSeparate] =
    useState(false);

  const currentYear = new Date().getFullYear();
  const todayIso = new Date().toISOString().slice(0, 10);
  const initialPrimaryStage =
    myProfiles[0]?.stageName ||
    (currentArtist?.name && currentArtist.name !== 'Artist Account'
      ? currentArtist.name
      : '');
  const initialStageOrLabel = entitlements.canCustomRecordLabel
    ? myProfiles[0]?.stageName ||
      (currentArtist?.labelName && currentArtist.labelName !== 'Independent'
        ? currentArtist.labelName
        : 'PBONEFL Records')
    : initialPrimaryStage || currentArtist?.name || 'Independent Artist';
  const initialLegalOwner =
    currentUser?.fullLegalName?.trim() ||
    myProfiles[0]?.stageName ||
    (currentArtist?.name && currentArtist.name !== 'Artist Account'
      ? currentArtist.name
      : 'Artist Legal Name');

  // Step 1: Metadata & Artist Profile Selection
  const [selectedProfileId, setSelectedProfileId] = useState<string>(
    myProfiles[0]?.id || ''
  );
  const [title, setTitle] = useState('');
  const [releaseType, setReleaseType] = useState<ReleaseType>('Single');
  const [releaseVersion, setReleaseVersion] =
    useState<ReleaseVersion>('Original');
  const [metadataLanguage, setMetadataLanguage] = useState<string>('English');
  const [primaryArtist, setPrimaryArtist] = useState(initialPrimaryStage);
  const [contributors, setContributors] = useState<ReleaseContributor[]>([]);
  const syncedContributorIdsRef = useRef<Set<string>>(new Set());
  const featuredArtists = useMemo(
    () =>
      contributors
        .filter((c) => c.role === 'Featured Artist' && c.name.trim())
        .map((c) => c.name.trim())
        .join(', '),
    [contributors]
  );
  const initialGenres = normalizeGenrePair(
    myProfiles[0]?.primaryGenre || currentArtist?.primaryGenre,
    myProfiles[0]?.secondaryGenre || currentArtist?.secondaryGenre
  );
  const [genre, setGenre] = useState(initialGenres.primaryGenre);
  const [secondaryGenre, setSecondaryGenre] = useState(
    initialGenres.secondaryGenre
  );
  const [recordLabel, setRecordLabel] = useState(initialStageOrLabel);
  const [pLine, setPLine] = useState(`℗ ${currentYear} ${initialStageOrLabel}`);
  const [cLine, setCLine] = useState(`© ${currentYear} ${initialLegalOwner}`);
  const [labelEdited, setLabelEdited] = useState(false);
  const [pLineEdited, setPLineEdited] = useState(false);
  const [cLineEdited, setCLineEdited] = useState(false);

  const [previouslyReleased, setPreviouslyReleased] = useState(false);
  const [originalReleaseDate, setOriginalReleaseDate] = useState('');
  const [releaseTiming, setReleaseTiming] = useState<'ASAP' | 'Scheduled'>(
    'ASAP'
  );
  const [releaseDate, setReleaseDate] = useState(todayIso);
  const [releaseTime, setReleaseTime] = useState('00:00');
  const [releaseTimezone, setReleaseTimezone] = useState(
    "Drop at Midnight in Listener's Timezone"
  );
  const [preSaveDate, setPreSaveDate] = useState('');
  const [showEditorialPitching, setShowEditorialPitching] = useState(false);
  const [explicit, setExplicit] = useState(false);
  const [releaseExplicitStatus, setReleaseExplicitStatus] =
    useState<ExplicitStatus>('Clean');
  const [focusTrackName, setFocusTrackName] = useState('');
  const [editorialMood, setEditorialMood] = useState('');
  const [editorialNotes, setEditorialNotes] = useState('');
  const [autoGenerateCodes, setAutoGenerateCodes] = useState(true);
  const [upc, setUpc] = useState(() => generateUPC());
  const [defaultIsrc, setDefaultIsrc] = useState(() => generateISRC(1));

  // Step 2: Assets, Lyrics & Credits
  const [coverArtUrl, setCoverArtUrl] = useState<string>('');
  const [coverDimensions, setCoverDimensions] = useState<string>('');
  const [coverError, setCoverError] = useState<string>('');
  const [audioError, setAudioError] = useState<string>('');
  const [isDraggingCover, setIsDraggingCover] = useState(false);
  const [tracks, setTracks] = useState<TrackItem[]>([]);
  const [inspectingCount, setInspectingCount] = useState(0);
  const [isDraggingAudio, setIsDraggingAudio] = useState(false);
  const [expandedLyricsTrackId, setExpandedLyricsTrackId] = useState<
    string | null
  >(null);
  const [expandedComplianceTrackId, setExpandedComplianceTrackId] = useState<
    string | null
  >(null);
  const [tiktokDrafts, setTiktokDrafts] = useState<Record<string, string>>({});

  // Step 3: Royalty Splits
  const [splits, setSplits] = useState<CollaboratorSplit[]>([
    {
      id: 'split-primary',
      name: primaryArtist || currentArtist?.name || 'Primary Artist',
      email: currentArtist?.email || '',
      role: 'Primary Artist',
      percentage: 100,
      compositionPercentage: 100,
    },
  ]);

  // Step 4: Stores & Territories
  const [selectedStores, setSelectedStores] = useState<DSPName[]>([...ALL_DSPS]);
  const [storeSearch, setStoreSearch] = useState('');
  const [storeCategoryFilter, setStoreCategoryFilter] = useState<
    'All' | StoreCategory
  >('All');
  const [showAllReviewStores, setShowAllReviewStores] = useState(false);
  const [worldwide, setWorldwide] = useState(true);
  const [selectedRegions, setSelectedRegions] = useState<string[]>([
    ...ALL_REGIONS,
  ]);
  const [leaveALegacy, setLeaveALegacy] = useState(false);
  const [youtubeContentId, setYoutubeContentId] = useState(false);
  const [socialMonetization, setSocialMonetization] = useState(() =>
    getPlanEntitlements(currentArtist).canContentIdAndTikTok
  );
  const [syncLicensing, setSyncLicensing] = useState(false);
  const [releaseAiDisclosure, setReleaseAiDisclosure] =
    useState<AiDisclosureOption>('Human-Created / No AI Used');
  const [artworkAiDisclosure, setArtworkAiDisclosure] =
    useState<ArtworkAiDisclosure>('Human-Created');
  const [aiTrainingOptIn, setAiTrainingOptIn] = useState(false);

  const coverInputRef = useRef<HTMLInputElement | null>(null);
  const audioInputRef = useRef<HTMLInputElement | null>(null);

  const selectedProfile = myProfiles.find((p) => p.id === selectedProfileId);

  const step1MappingResolution = useMemo(() => {
    if (selectedProfile) {
      return resolveArtistStoreMappings({
        artistName: selectedProfile.stageName,
        links: selectedProfile,
        workspaceProfiles: myProfiles,
        workspaceReleases: myReleases,
        excludeProfileId: selectedProfile.id,
        includeTargetProfileId: selectedProfile.id,
        disambiguateSeparate: selectedProfile.disambiguateSeparate,
      });
    }
    return resolveArtistStoreMappings({
      artistName: primaryArtist,
      links: {},
      workspaceProfiles: myProfiles,
      workspaceReleases: myReleases,
      disambiguateSeparate: manualDisambiguateSeparate,
    });
  }, [
    selectedProfile,
    primaryArtist,
    myProfiles,
    myReleases,
    manualDisambiguateSeparate,
  ]);

  const hasAnyExplicitTrack = useMemo(
    () =>
      tracks.some(
        (t) =>
          (t.explicitStatus ?? (t.explicit ? 'Explicit' : 'Clean')) ===
          'Explicit'
      ),
    [tracks]
  );

  const effectiveReleaseExplicitStatus: ExplicitStatus = hasAnyExplicitTrack
    ? 'Explicit'
    : releaseExplicitStatus;

  const titleHygiene = useMemo(() => validateDspTitleStyle(title), [title]);

  useEffect(() => {
    if (!entitlements.canCustomRecordLabel) {
      const lockedLabel =
        primaryArtist.trim() || currentArtist?.name || 'Independent Artist';
      if (recordLabel !== lockedLabel) {
        setRecordLabel(lockedLabel);
      }
      if (!pLineEdited) {
        setPLine(`℗ ${currentYear} ${lockedLabel}`);
      }
    }
  }, [
    entitlements.canCustomRecordLabel,
    primaryArtist,
    currentArtist?.name,
    recordLabel,
    pLineEdited,
    currentYear,
  ]);

  useEffect(() => {
    if (!entitlements.canContentIdAndTikTok) {
      if (youtubeContentId) setYoutubeContentId(false);
      if (socialMonetization) setSocialMonetization(false);
    }
  }, [entitlements.canContentIdAndTikTok, youtubeContentId, socialMonetization]);

  const draftDuplicateCheck = useMemo(() => {
    const draftRelease: Release = {
      id: '__draft-upload__',
      slug: '__draft__',
      artistId: currentArtist?.id || '',
      title: title.trim() || 'Draft',
      type: releaseType,
      releaseVersion,
      metadataLanguage,
      primaryArtist: primaryArtist.trim() || 'Artist',
      featuredArtists: featuredArtists.trim(),
      contributors: contributors.filter((c) => c.name.trim()),
      genre,
      recordLabel,
      pLine,
      cLine,
      releaseDate,
      previouslyReleased,
      isCatalogTransfer: previouslyReleased,
      originalReleaseDate: previouslyReleased ? originalReleaseDate : undefined,
      releaseTime: releaseTiming === 'Scheduled' ? releaseTime : undefined,
      releaseTimezone:
        releaseTiming === 'Scheduled' ? releaseTimezone : undefined,
      explicit: hasAnyExplicitTrack || effectiveReleaseExplicitStatus === 'Explicit',
      explicitStatus: effectiveReleaseExplicitStatus,
      upc: upc.trim(),
      autoGenerateCodes,
      coverArtUrl,
      coverDimensions: coverDimensions || '3000 × 3000 px',
      tracks,
      splits,
      stores: selectedStores,
      territories: worldwide ? [...ALL_REGIONS] : selectedRegions,
      worldwide,
      status: 'In Review',
      dspLinks: {},
      totalStreams: 0,
      revenueUsd: 0,
      submittedAt: todayIso,
      dspBreakdown: {},
    };
    return checkDuplicateCatalogIdentifiers(draftRelease, releases);
  }, [
    currentArtist?.id,
    title,
    releaseType,
    primaryArtist,
    genre,
    recordLabel,
    pLine,
    cLine,
    releaseDate,
    hasAnyExplicitTrack,
    effectiveReleaseExplicitStatus,
    upc,
    autoGenerateCodes,
    coverArtUrl,
    tracks,
    splits,
    selectedStores,
    worldwide,
    selectedRegions,
    todayIso,
    releases,
  ]);

  const handleReleaseExplicitStatusChange = (nextStatus: ExplicitStatus) => {
    if (hasAnyExplicitTrack && nextStatus !== 'Explicit') {
      addToast({
        title: 'Release Auto-Flagged Explicit',
        description:
          'One or more tracks in Step 2 are marked Explicit. Update individual tracks first to mark the release Clean or Not Applicable.',
        variant: 'warning',
      });
      return;
    }
    setReleaseExplicitStatus(nextStatus);
    setExplicit(nextStatus === 'Explicit');
  };

  const handleTrackExplicitStatusChange = (
    trackId: string,
    nextStatus: ExplicitStatus
  ) => {
    setTracks((prev) =>
      prev.map((t) =>
        t.id === trackId
          ? {
              ...t,
              explicitStatus: nextStatus,
              explicit: nextStatus === 'Explicit',
            }
          : t
      )
    );
    if (nextStatus === 'Explicit') {
      setReleaseExplicitStatus('Explicit');
      setExplicit(true);
    }
  };

  useEffect(() => {
    if (selectedProfileId && !myProfiles.some((p) => p.id === selectedProfileId)) {
      setSelectedProfileId('');
    } else if (!selectedProfileId && myProfiles.length > 0 && !primaryArtist) {
      const first = myProfiles[0];
      const normalized = normalizeGenrePair(
        first.primaryGenre,
        first.secondaryGenre
      );
      setSelectedProfileId(first.id);
      setPrimaryArtist(first.stageName);
      setGenre(normalized.primaryGenre);
      setSecondaryGenre(normalized.secondaryGenre);
      if (!labelEdited) {
        const nextLabel =
          currentArtist?.labelName && currentArtist.labelName !== 'Independent'
            ? currentArtist.labelName
            : first.stageName;
        setRecordLabel(nextLabel);
        if (!pLineEdited) setPLine(`℗ ${currentYear} ${nextLabel}`);
      }
      if (!cLineEdited && !currentUser?.fullLegalName?.trim()) {
        setCLine(`© ${currentYear} ${first.stageName}`);
      }
      setSplits((prev) =>
        prev.map((s, idx) => (idx === 0 ? { ...s, name: first.stageName } : s))
      );
    }
  }, [
    myProfiles,
    selectedProfileId,
    primaryArtist,
    labelEdited,
    pLineEdited,
    cLineEdited,
    currentArtist,
    currentUser,
    currentYear,
  ]);

  const handleSelectProfile = (profId: string) => {
    setSelectedProfileId(profId);
    setManualDisambiguateSeparate(false);
    const prof = myProfiles.find((p) => p.id === profId);
    if (prof) {
      const normalized = normalizeGenrePair(
        prof.primaryGenre,
        prof.secondaryGenre
      );
      setPrimaryArtist(prof.stageName);
      setGenre(normalized.primaryGenre);
      setSecondaryGenre(normalized.secondaryGenre);
      if (!labelEdited) {
        const nextLabel =
          currentArtist?.labelName && currentArtist.labelName !== 'Independent'
            ? currentArtist.labelName
            : prof.stageName;
        setRecordLabel(nextLabel);
        if (!pLineEdited) setPLine(`℗ ${currentYear} ${nextLabel}`);
      }
      if (!cLineEdited && !currentUser?.fullLegalName?.trim()) {
        setCLine(`© ${currentYear} ${prof.stageName}`);
      }
      setSplits((prev) =>
        prev.map((s, idx) =>
          idx === 0 ? { ...s, name: prof.stageName } : s
        )
      );
    }
  };

  const handleToggleAutoCodes = (checked: boolean) => {
    setAutoGenerateCodes(checked);
    if (checked) {
      setUpc(generateUPC());
      setDefaultIsrc(generateISRC(1));
      setTracks((prev) =>
        prev.map((t, idx) => ({ ...t, isrc: generateISRC(idx + 1) }))
      );
    }
  };

  const processCoverFile = (file: File) => {
    setCoverError('');
    const lowerName = file.name.toLowerCase();
    const isJpgOrPng =
      file.type === 'image/jpeg' ||
      file.type === 'image/png' ||
      lowerName.endsWith('.jpg') ||
      lowerName.endsWith('.jpeg') ||
      lowerName.endsWith('.png');

    if (!isJpgOrPng) {
      setCoverError('Cover art must be a .JPG or .PNG image file.');
      setCoverArtUrl('');
      setCoverDimensions('');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = reader.result as string;
      const img = new Image();
      img.onload = () => {
        const w = img.naturalWidth;
        const h = img.naturalHeight;
        if (w !== h || w < 1400 || h < 1400 || w > 14000 || h > 14000) {
          setCoverError(
            `Invalid dimensions: ${w}x${h}px. Cover art must be a square image between 1400x1400px and 14000x14000px (3000x3000px recommended).`
          );
          setCoverArtUrl('');
          setCoverDimensions('');
          return;
        }
        setCoverArtUrl(dataUrl);
        setCoverDimensions(`${w} x ${h} px`);
      };
      img.onerror = () => {
        setCoverError('Could not read image dimensions. Please try another file.');
        setCoverArtUrl('');
        setCoverDimensions('');
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  };

  const mapContributorRoleToSplitRole = (
    role: ReleaseContributorRole
  ): CollaboratorSplit['role'] => {
    switch (role) {
      case 'Primary Artist':
        return 'Primary Artist';
      case 'Featured Artist':
        return 'Featured Artist';
      case 'Remixer':
      case 'Producer':
        return 'Producer';
      case 'Songwriter':
        return 'Songwriter';
      case 'Vocalist':
        return 'Vocalist / Singer';
      case 'Instrumentalist':
        return 'Instrumentalist';
      default:
        return 'Featured Artist';
    }
  };

  const addContributorRow = () => {
    setContributors((prev) => [
      ...prev,
      {
        id: `contrib-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        name: '',
        role: 'Featured Artist',
      },
    ]);
  };

  const updateContributorRow = (
    id: string,
    patch: Partial<Pick<ReleaseContributor, 'name' | 'role'>>
  ) => {
    setContributors((prev) =>
      prev.map((c) => (c.id === id ? { ...c, ...patch } : c))
    );
  };

  const removeContributorRow = (id: string) => {
    setContributors((prev) => prev.filter((c) => c.id !== id));
  };

  const step1DefaultProducers = useMemo(
    () =>
      contributors
        .filter(
          (c) =>
            (c.role === 'Producer' || c.role === 'Remixer') && c.name.trim()
        )
        .map((c) => c.name.trim())
        .join(', '),
    [contributors]
  );

  const step1DefaultSongwriters = useMemo(
    () =>
      contributors
        .filter((c) => c.role === 'Songwriter' && c.name.trim())
        .map((c) => c.name.trim())
        .join(', '),
    [contributors]
  );

  const syncContributorsToTracksAndSplits = () => {
    const activeContributors = contributors.filter((c) => c.name.trim());
    if (activeContributors.length > 0) {
      setTracks((prev) =>
        prev.map((t) => ({
          ...t,
          featuredArtists: t.featuredArtists?.trim()
            ? t.featuredArtists
            : featuredArtists,
          producers: t.producers?.trim() ? t.producers : step1DefaultProducers,
          songwriters: t.songwriters?.trim()
            ? t.songwriters
            : step1DefaultSongwriters ||
              currentUser?.fullLegalName?.trim() ||
              primaryArtist.trim(),
        }))
      );
    }

    setSplits((prev) => {
      if (!entitlements.canRoyaltySplits) {
        return [
          {
            ...prev[0],
            id: prev[0]?.id || 'split-primary',
            name: primaryArtist.trim() || currentArtist?.name || 'Primary Artist',
            email: currentArtist?.email || prev[0]?.email || '',
            role: 'Primary Artist',
            percentage: 100,
            compositionPercentage: 100,
          },
        ];
      }
      const updated = prev.map((s, idx) =>
        idx === 0 && primaryArtist.trim()
          ? { ...s, name: primaryArtist.trim() }
          : s
      );
      const existingKeys = new Set(
        updated.map(
          (s) => `${s.name.trim().toLowerCase()}::${s.role.toLowerCase()}`
        )
      );
      activeContributors.forEach((c) => {
        if (syncedContributorIdsRef.current.has(c.id)) return;
        const splitRole = mapContributorRoleToSplitRole(c.role);
        const key = `${c.name.trim().toLowerCase()}::${splitRole.toLowerCase()}`;
        syncedContributorIdsRef.current.add(c.id);
        if (!existingKeys.has(key)) {
          existingKeys.add(key);
          updated.push({
            id: `split-c-${c.id}`,
            name: c.name.trim(),
            email: '',
            role: splitRole,
            percentage: 0,
            compositionPercentage: 0,
          });
        }
      });
      return updated;
    });
  };

  const processAudioFiles = async (files: FileList | File[]) => {
    setAudioError('');
    const MAX_TRACK_BYTES = 1024 * 1024 * 1024; // 1 GB
    const fileArr = Array.from(files);

    const oversized = fileArr.filter((f) => f.size > MAX_TRACK_BYTES);
    if (oversized.length > 0) {
      const msg = `${oversized[0].name} exceeds the 1 GB maximum file size per track.`;
      setAudioError(msg);
      addToast({
        title: 'Audio File Exceeds 1 GB Limit',
        description: msg,
        variant: 'error',
      });
    }

    const rejectedLossy = fileArr.filter((f) => {
      const lower = f.name.toLowerCase();
      return (
        lower.endsWith('.mp3') ||
        lower.endsWith('.m4a') ||
        lower.endsWith('.aac') ||
        lower.endsWith('.ogg') ||
        lower.endsWith('.wma') ||
        f.type === 'audio/mpeg' ||
        f.type === 'audio/mp3' ||
        f.type === 'audio/aac' ||
        f.type === 'audio/ogg'
      );
    });

    const valid = fileArr.filter((f) => {
      if (f.size > MAX_TRACK_BYTES) return false;
      const lower = f.name.toLowerCase();
      if (
        lower.endsWith('.mp3') ||
        lower.endsWith('.m4a') ||
        lower.endsWith('.aac') ||
        lower.endsWith('.ogg') ||
        lower.endsWith('.wma') ||
        f.type === 'audio/mpeg' ||
        f.type === 'audio/mp3' ||
        f.type === 'audio/aac' ||
        f.type === 'audio/ogg'
      ) {
        return false;
      }
      return (
        lower.endsWith('.wav') ||
        lower.endsWith('.flac') ||
        lower.endsWith('.aiff') ||
        lower.endsWith('.aif') ||
        lower.endsWith('.alac') ||
        f.type === 'audio/wav' ||
        f.type === 'audio/x-wav' ||
        f.type === 'audio/flac' ||
        f.type === 'audio/aiff' ||
        f.type === 'audio/x-aiff'
      );
    });

    if (rejectedLossy.length > 0 && valid.length === 0) {
      const msg = `Rejected "${rejectedLossy[0].name}": MP3 and compressed/lossy files are not accepted. Upload lossless .WAV, .FLAC, .AIFF, or .ALAC masters up to 1 GB.`;
      setAudioError(msg);
      addToast({
        title: 'Lossless Audio Required (.MP3 Rejected)',
        description: msg,
        variant: 'error',
      });
      return;
    }

    if (valid.length === 0) {
      if (oversized.length === 0) {
        const msg =
          'Unsupported format. Upload uncompressed lossless .WAV, .FLAC, .AIFF, or .ALAC master audio up to 1 GB.';
        setAudioError(msg);
        addToast({
          title: 'Unsupported Audio Format',
          description: msg,
          variant: 'warning',
        });
      }
      return;
    }

    if (rejectedLossy.length > 0) {
      const msg = `Skipped lossy file(s) (${rejectedLossy.map((f) => f.name).join(', ')}). Only lossless .WAV, .FLAC, .AIFF, and .ALAC files were added.`;
      setAudioError(msg);
      addToast({
        title: 'Some Lossy Files Rejected',
        description: msg,
        variant: 'warning',
      });
    }

    const filesToProcess = releaseType === 'Single' ? [valid[0]] : valid;
    setInspectingCount((c) => c + filesToProcess.length);

    for (let idx = 0; idx < filesToProcess.length; idx++) {
      const file = filesToProcess[idx];
      const objectUrl = URL.createObjectURL(file);
      const lower = file.name.toLowerCase();
      const cleanName = file.name.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' ');

      let format: TrackFormat = 'WAV';
      if (lower.endsWith('.flac')) format = 'FLAC';
      else if (lower.endsWith('.aiff') || lower.endsWith('.aif')) format = 'AIFF';
      else if (lower.endsWith('.alac')) format = 'ALAC';

      const isLossless = true;
      const mb =
        file.size >= 1024 * 1024 * 100
          ? `${(file.size / (1024 * 1024)).toFixed(0)} MB`
          : `${(file.size / (1024 * 1024)).toFixed(1)} MB`;

      try {
        const inspected = await inspectAudioFile(file, objectUrl);
        const defaultStart =
          inspected.durationSec > 35
            ? 30
            : Math.max(0, Math.floor(inspected.durationSec / 3));

        setTracks((prev) => {
          const baseList = releaseType === 'Single' ? [] : prev;
          const nextIndex = baseList.length + 1;
          const newTrack: TrackItem = {
            id: `trk-${Date.now()}-${idx}`,
            trackNumber: nextIndex,
            title: cleanName || `Track ${nextIndex}`,
            featuredArtists,
            durationSec: inspected.durationSec,
            isrc: autoGenerateCodes ? generateISRC(nextIndex) : defaultIsrc,
            iswc: '',
            explicit: effectiveReleaseExplicitStatus === 'Explicit',
            explicitStatus: effectiveReleaseExplicitStatus,
            fileName: file.name,
            fileSizeLabel: mb,
            format,
            sampleRateHz: inspected.sampleRateHz,
            channels: inspected.channels,
            isLossless,
            audioUrl: objectUrl,
            synthSeed: nextIndex,
            songwriters:
              step1DefaultSongwriters ||
              currentUser?.fullLegalName?.trim() ||
              primaryArtist ||
              '',
            proSociety: '',
            publisherName: '',
            ipiNumber: '',
            isniNumber: '',
            proIpiInfo: '',
            producers: step1DefaultProducers,
            coProducers: '',
            mixingEngineer: '',
            masteringEngineer: '',
            plainLyrics: '',
            syncedLyrics: '',
            versionTag:
              releaseVersion !== 'Deluxe' && releaseVersion !== 'Original'
                ? releaseVersion
                : 'Original',
            vocalMode:
              metadataLanguage === 'Instrumental / No Lyrics'
                ? 'Instrumental Only'
                : 'Contains Vocals',
            language:
              metadataLanguage === 'Instrumental / No Lyrics'
                ? 'English'
                : metadataLanguage || 'English',
            isCoverSong: false,
            coverLicenseConfirmed: false,
            tiktokStartSec: defaultStart,
            aiDisclosure: releaseAiDisclosure,
            aiRightsConfirmed: false,
          };
          setExpandedComplianceTrackId(newTrack.id);
          setTiktokDrafts((d) => ({
            ...d,
            [newTrack.id]: formatDuration(defaultStart),
          }));
          return [...baseList, newTrack];
        });
      } finally {
        setInspectingCount((c) => Math.max(0, c - 1));
      }
    }
  };

  const updateTrackField = <K extends keyof TrackItem>(
    id: string,
    field: K,
    value: TrackItem[K]
  ) => {
    setTracks((prev) =>
      prev.map((t) => (t.id === id ? { ...t, [field]: value } : t))
    );
  };

  const handleLrcUpload = (trackId: string, file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      updateTrackField(trackId, 'syncedLyrics', String(reader.result || ''));
    };
    reader.readAsText(file);
  };

  const removeTrack = (id: string) => {
    setTracks((prev) =>
      prev
        .filter((t) => t.id !== id)
        .map((t, idx) => ({ ...t, trackNumber: idx + 1 }))
    );
  };

  // Royalty Splits Handlers
  const totalSplitPct = getMasterSplitTotal(splits);
  const totalCompositionPct = getCompositionSplitTotal(splits);

  const suggestedTrackCollaborators = useMemo(() => {
    const existingNames = new Set(
      splits.map((s) => s.name.trim().toLowerCase()).filter(Boolean)
    );
    const items: { name: string; role: CollaboratorSplit['role'] }[] = [];
    const seen = new Set<string>();

    const pushNames = (raw: string | undefined, role: CollaboratorSplit['role']) => {
      if (!raw) return;
      raw
        .split(',')
        .map((n) => n.trim())
        .filter(Boolean)
        .forEach((name) => {
          const key = `${name.toLowerCase()}::${role}`;
          if (!existingNames.has(name.toLowerCase()) && !seen.has(key)) {
            seen.add(key);
            items.push({ name, role });
          }
        });
    };

    contributors.forEach((c) => {
      if (c.name.trim()) {
        pushNames(c.name, mapContributorRoleToSplitRole(c.role));
      }
    });

    tracks.forEach((t) => {
      pushNames(t.producers, 'Producer');
      pushNames(t.featuredArtists, 'Featured Artist');
      pushNames(t.coProducers, 'Producer');
      pushNames(t.mixingEngineer, 'Engineer / Mixing & Mastering');
      pushNames(t.masteringEngineer, 'Engineer / Mixing & Mastering');
      pushNames(t.songwriters, 'Songwriter');
    });

    return items;
  }, [tracks, splits, contributors]);

  const selectedStoreSet = useMemo(
    () => new Set(selectedStores),
    [selectedStores]
  );

  const storeCategoryCounts = useMemo(() => {
    const counts: Record<StoreCategory, number> = {
      'Major DSPs': 0,
      Africa: 0,
      'Social & Content ID': 0,
      'DJ & Fitness': 0,
      'Regional & Partner Stores': 0,
    };
    STORE_CATALOG.forEach((item) => {
      counts[item.category] += 1;
    });
    return counts;
  }, []);

  const filteredStores = useMemo(() => {
    const q = storeSearch.trim().toLowerCase();
    return STORE_CATALOG.filter((item) => {
      const matchesCat =
        storeCategoryFilter === 'All' || item.category === storeCategoryFilter;
      if (!matchesCat) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        (item.region && item.region.toLowerCase().includes(q))
      );
    });
  }, [storeSearch, storeCategoryFilter]);

  const toggleStore = (store: DSPName) => {
    setSelectedStores((prev) =>
      prev.includes(store) ? prev.filter((s) => s !== store) : [...prev, store]
    );
  };

  const selectFilteredStores = () => {
    setSelectedStores((prev) => {
      const next = new Set(prev);
      filteredStores.forEach((item) => next.add(item.name));
      return Array.from(next);
    });
  };

  const clearFilteredStores = () => {
    const visibleSet = new Set(filteredStores.map((item) => item.name));
    setSelectedStores((prev) => prev.filter((name) => !visibleSet.has(name)));
  };

  const toggleRegion = (region: string) => {
    setSelectedRegions((prev) =>
      prev.includes(region) ? prev.filter((r) => r !== region) : [...prev, region]
    );
  };

  const isPlanActive = currentArtist?.subscriptionStatus === 'Active';

  const currentStepValidation = useMemo(() => {
    const missing: string[] = [];
    if (step === 1) {
      if (!title.trim()) missing.push('Release Title');
      else if (!titleHygiene.valid) missing.push('Clean Release Title (remove tags/feat.)');
      if (!genre) missing.push('Primary Genre');
      if (!primaryArtist.trim()) missing.push('Primary Artist');
      if (!recordLabel.trim()) missing.push('Record Label');
      if (!pLine.trim()) missing.push('℗ Line');
      if (!cLine.trim()) missing.push('© Line');
      if (!releaseDate) missing.push('Release Date');
      if (previouslyReleased && !originalReleaseDate) {
        missing.push('Original Release Date');
      }
      if (
        releaseTiming === 'Scheduled' &&
        preSaveDate &&
        releaseDate &&
        preSaveDate > releaseDate
      ) {
        missing.push('Valid Pre-Save Date');
      }
      return {
        valid: missing.length === 0,
        missing,
        readyLabel: 'Metadata complete — ready for Artwork & Masters',
      };
    }
    if (step === 2) {
      if (!coverArtUrl) missing.push('Square Cover Art');
      if (tracks.length === 0) missing.push('Lossless Audio Track');
      if (tracks.some((t) => !validateDspTitleStyle(t.title).valid)) {
        missing.push('Clean Track Title (remove tags/feat.)');
      }
      if (
        tracks.some(
          (t) =>
            !isLosslessTrackFormat(t.format, t.isLossless) ||
            !t.aiRightsConfirmed
        )
      ) {
        missing.push('Track Lossless & AI Compliance');
      }
      return {
        valid: missing.length === 0,
        missing,
        readyLabel: 'Assets & compliance complete — ready for Royalty Splits',
      };
    }
    if (step === 3) {
      if (!entitlements.canRoyaltySplits) {
        return {
          valid: true,
          missing: [],
          readyLabel: '100% Primary Artist share active on Starter plan',
        };
      }
      if (Math.abs(totalSplitPct - 100) >= 0.01) {
        missing.push(`Master Splits (${totalSplitPct}% / 100%)`);
      }
      if (
        totalCompositionPct !== 0 &&
        Math.abs(totalCompositionPct - 100) >= 0.01
      ) {
        missing.push(`Composition Splits (${totalCompositionPct}% / 100%)`);
      }
      if (splits.some((s) => !s.name.trim())) missing.push('Collaborator Names');
      if (splits.some((s, idx) => idx > 0 && !s.email.trim())) {
        missing.push('Collaborator Payout Emails');
      }
      return {
        valid: missing.length === 0,
        missing,
        readyLabel: 'Royalty splits balanced at 100%',
      };
    }
    if (step === 4) {
      if (selectedStores.length === 0) missing.push('1+ Selected Store');
      if (!worldwide && selectedRegions.length === 0) {
        missing.push('Distribution Territory');
      }
      return {
        valid: missing.length === 0,
        missing,
        readyLabel: `${selectedStores.length} stores configured`,
      };
    }
    return {
      valid:
        Boolean(coverArtUrl) &&
        tracks.length > 0 &&
        selectedStores.length > 0 &&
        titleHygiene.valid &&
        !tracks.some((t) => !validateDspTitleStyle(t.title).valid) &&
        (!entitlements.canRoyaltySplits || Math.abs(totalSplitPct - 100) < 0.01),
      missing,
      readyLabel: isPlanActive
        ? 'Ready to submit for distribution'
        : 'Plan activation required at submission',
    };
  }, [
    step,
    title,
    titleHygiene.valid,
    genre,
    primaryArtist,
    recordLabel,
    pLine,
    cLine,
    releaseDate,
    previouslyReleased,
    originalReleaseDate,
    releaseTiming,
    preSaveDate,
    coverArtUrl,
    tracks,
    totalSplitPct,
    totalCompositionPct,
    splits,
    selectedStores.length,
    worldwide,
    selectedRegions.length,
    isPlanActive,
    entitlements.canRoyaltySplits,
  ]);

  const validateStep = (targetStep: number): boolean => {
    if (step === 1 && targetStep > 1) {
      if (
        !title.trim() ||
        !primaryArtist.trim() ||
        !genre ||
        !recordLabel.trim() ||
        !pLine.trim() ||
        !cLine.trim() ||
        !releaseDate
      ) {
        addToast({
          title: 'Missing Release Metadata & Rights Info',
          description:
            'Provide Release Title, Primary Genre, Primary Artist, Record Label, ℗/© lines, and Release Date.',
          variant: 'warning',
        });
        return false;
      }
      if (!titleHygiene.valid) {
        addToast({
          title: 'Clean Release Title Required',
          description: titleHygiene.errorMessage,
          variant: 'warning',
        });
        return false;
      }
      if (previouslyReleased && !originalReleaseDate) {
        addToast({
          title: 'Original Release Date Required',
          description:
            'Provide the Original Release Date for previously released music.',
          variant: 'warning',
        });
        return false;
      }
      if (
        releaseTiming === 'Scheduled' &&
        preSaveDate &&
        preSaveDate > releaseDate
      ) {
        addToast({
          title: 'Invalid Pre-Save Date',
          description:
            'Pre-Save / Pre-Order start date must be on or before the Scheduled Release Date.',
          variant: 'warning',
        });
        return false;
      }
      syncContributorsToTracksAndSplits();
    }
    if (step === 2 && targetStep > 2) {
      if (!coverArtUrl) {
        addToast({
          title: 'Cover Art Required',
          description:
            'Upload a square .JPG or .PNG cover image (1400x1400px to 14000x14000px).',
          variant: 'warning',
        });
        return false;
      }
      if (tracks.length === 0) {
        addToast({
          title: 'Lossless Audio Track Required',
          description:
            'Upload at least one lossless .WAV, .FLAC, .AIFF, or .ALAC audio track before continuing.',
          variant: 'warning',
        });
        return false;
      }
      const badTitleTrack = tracks.find(
        (t) => !validateDspTitleStyle(t.title).valid
      );
      if (badTitleTrack) {
        const check = validateDspTitleStyle(badTitleTrack.title);
        addToast({
          title: `Clean Track Title Required (Track ${badTitleTrack.trackNumber})`,
          description: check.errorMessage,
          variant: 'warning',
        });
        return false;
      }
      const lossyTrack = tracks.find(
        (t) => !isLosslessTrackFormat(t.format, t.isLossless)
      );
      if (lossyTrack) {
        addToast({
          title: 'Lossless Audio Required',
          description: `Track "${lossyTrack.title}" uses lossy ${lossyTrack.format}. Replace with lossless .WAV, .FLAC, .AIFF, or .ALAC.`,
          variant: 'error',
        });
        return false;
      }
      for (const trk of tracks) {
        if (trk.vocalMode !== 'Instrumental Only' && !trk.language?.trim()) {
          setExpandedComplianceTrackId(trk.id);
          addToast({
            title: 'Track Language Required',
            description: `Select a vocal language for Track ${trk.trackNumber} ("${trk.title}") or mark it Instrumental Only.`,
            variant: 'warning',
          });
          return false;
        }
        if (trk.isCoverSong && !trk.coverLicenseConfirmed) {
          setExpandedComplianceTrackId(trk.id);
          addToast({
            title: 'Cover Song Confirmation Required',
            description: `Confirm mechanical licensing rules for Track ${trk.trackNumber} ("${trk.title}").`,
            variant: 'warning',
          });
          return false;
        }
        const startSec = trk.tiktokStartSec ?? 0;
        if (startSec < 0 || startSec >= trk.durationSec) {
          setExpandedComplianceTrackId(trk.id);
          addToast({
            title: 'Invalid TikTok Preview Start Time',
            description: `Track ${trk.trackNumber} preview timestamp must be within 0:00 and ${formatDuration(Math.max(0, trk.durationSec - 1))}.`,
            variant: 'warning',
          });
          return false;
        }
        if (!trk.aiRightsConfirmed) {
          setExpandedComplianceTrackId(trk.id);
          addToast({
            title: 'AI Transparency & Rights Confirmation Required',
            description: `Confirm rights ownership & no unauthorized voice cloning for Track ${trk.trackNumber} ("${trk.title}").`,
            variant: 'warning',
          });
          return false;
        }
      }
    }
    if (step === 3 && targetStep > 3 && entitlements.canRoyaltySplits) {
      if (Math.abs(totalSplitPct - 100) >= 0.01) {
        addToast({
          title: 'Master Royalty Splits Must Equal 100%',
          description: `Current Master Recording split total is ${totalSplitPct}%. Click Auto-Balance Remaining % or adjust to 100%.`,
          variant: 'warning',
        });
        return false;
      }
      if (
        totalCompositionPct !== 0 &&
        Math.abs(totalCompositionPct - 100) >= 0.01
      ) {
        addToast({
          title: 'Composition Split Total Must Equal 100%',
          description: `Composition / Publishing shares currently total ${totalCompositionPct}%. Set to 100% or leave all at 0%.`,
          variant: 'warning',
        });
        return false;
      }
      const missingName = splits.some((s) => !s.name.trim());
      if (missingName) {
        addToast({
          title: 'Collaborator Name Required',
          description: 'Enter a name for every collaborator on the split sheet.',
          variant: 'warning',
        });
        return false;
      }
      const missingEmail = splits.some(
        (s, idx) => idx > 0 && !s.email.trim()
      );
      if (missingEmail) {
        addToast({
          title: 'Collaborator Payout Email / Account Ref Required',
          description:
            'Enter a payout email or account reference for every added collaborator.',
          variant: 'warning',
        });
        return false;
      }
    }
    if (step === 4 && targetStep > 4) {
      if (selectedStores.length === 0) {
        addToast({
          title: 'Select at Least One Store',
          description: 'Choose one or more DSP stores.',
          variant: 'warning',
        });
        return false;
      }
      if (!worldwide && selectedRegions.length === 0) {
        addToast({
          title: 'Select Territories',
          description: 'Enable Worldwide distribution or pick at least one region.',
          variant: 'warning',
        });
        return false;
      }
    }
    return true;
  };

  const goToStep = (nextStep: number) => {
    if (nextStep < step || validateStep(nextStep)) {
      setStep(nextStep);
    }
  };

  const handleSubmit = () => {
    if (!currentArtist) return;

    // Plan Gating Check
    if (!isPlanActive) {
      setPlanGatePromptOpen(true);
      addToast({
        title: 'Distribution Plan Required',
        description:
          'Activate a plan via Paystack or Stripe to submit this release.',
        variant: 'warning',
      });
      return;
    }

    if (!coverArtUrl || tracks.length === 0 || selectedStores.length === 0) {
      return;
    }

    if (Math.abs(totalSplitPct - 100) >= 0.01) {
      setStep(3);
      addToast({
        title: 'Master Royalty Splits Must Equal 100%',
        description: `Current Master Recording total is ${totalSplitPct}%. Adjust splits to 100% before submitting.`,
        variant: 'warning',
      });
      return;
    }

    if (
      totalCompositionPct !== 0 &&
      Math.abs(totalCompositionPct - 100) >= 0.01
    ) {
      setStep(3);
      addToast({
        title: 'Composition Split Total Must Equal 100%',
        description: `Composition / Publishing shares currently total ${totalCompositionPct}%. Set to 100% or leave all at 0%.`,
        variant: 'warning',
      });
      return;
    }

    if (
      splits.some((s) => !s.name.trim()) ||
      splits.some((s, idx) => idx > 0 && !s.email.trim())
    ) {
      setStep(3);
      addToast({
        title: 'Incomplete Collaborator Details',
        description:
          'Ensure every collaborator has a name and payout email or account reference.',
        variant: 'warning',
      });
      return;
    }

    const finalUpc = upc.trim() || generateUPC();

    const newRelease: Omit<Release, 'slug'> = {
      id: `rel-${Date.now()}`,
      artistId: currentArtist.id,
      artistProfileId: selectedProfile?.id,
      title: title.trim(),
      type: releaseType,
      releaseVersion,
      metadataLanguage,
      primaryArtist: primaryArtist.trim(),
      featuredArtists: featuredArtists.trim(),
      contributors: contributors.filter((c) => c.name.trim()),
      genre,
      primaryGenre: genre,
      secondaryGenre: secondaryGenre.trim(),
      recordLabel: recordLabel.trim(),
      pLine: pLine.trim(),
      cLine: cLine.trim(),
      releaseTiming,
      releaseTime: releaseTiming === 'Scheduled' ? releaseTime : undefined,
      releaseTimezone:
        releaseTiming === 'Scheduled' ? releaseTimezone : undefined,
      preSaveDate:
        releaseTiming === 'Scheduled' && preSaveDate ? preSaveDate : undefined,
      releaseDate,
      previouslyReleased,
      isCatalogTransfer: previouslyReleased,
      originalReleaseDate: previouslyReleased ? originalReleaseDate : undefined,
      explicit:
        hasAnyExplicitTrack || effectiveReleaseExplicitStatus === 'Explicit',
      explicitStatus: effectiveReleaseExplicitStatus,
      focusTrackName: focusTrackName.trim() || undefined,
      editorialMood: editorialMood.trim() || undefined,
      editorialNotes: editorialNotes.trim() || undefined,
      upc: finalUpc,
      autoGenerateCodes,
      coverArtUrl,
      coverDimensions: coverDimensions || '3000 × 3000 px',
      tracks: tracks.map((t, i) => ({
        ...t,
        trackNumber: i + 1,
        isrc: t.isrc || generateISRC(i + 1),
        explicitStatus:
          t.explicitStatus ?? (t.explicit ? 'Explicit' : 'Clean'),
        explicit:
          (t.explicitStatus ?? (t.explicit ? 'Explicit' : 'Clean')) ===
          'Explicit',
        proIpiInfo:
          t.proIpiInfo?.trim() ||
          formatProSummary(
            t.proSociety,
            t.publisherName,
            t.ipiNumber,
            t.isniNumber
          ),
      })),
      splits,
      stores: selectedStores,
      territories: worldwide ? [...ALL_REGIONS] : selectedRegions,
      worldwide,
      status: 'In Review',
      dspLinks: {},
      profileMappingLinks: {
        spotifyUrl: selectedProfile?.spotifyUrl,
        appleMusicUrl: selectedProfile?.appleMusicUrl,
        audiomackUrl: selectedProfile?.audiomackUrl,
        boomplayUrl: selectedProfile?.boomplayUrl,
        youtubeUrl: selectedProfile?.youtubeUrl,
        tiktokUrl: selectedProfile?.tiktokUrl,
        instagramUrl: selectedProfile?.instagramUrl,
        websiteUrl: selectedProfile?.websiteUrl,
        disambiguateSeparate: selectedProfile
          ? Boolean(selectedProfile.disambiguateSeparate)
          : manualDisambiguateSeparate,
        storeMappingModes: step1MappingResolution.perStore,
      },
      leaveALegacy,
      youtubeContentId,
      socialMonetization,
      syncLicensing,
      releaseAiDisclosure,
      artworkAiDisclosure,
      aiTrainingOptIn,
      totalStreams: 0,
      revenueUsd: 0,
      submittedAt: new Date().toISOString().slice(0, 10),
      dspBreakdown: {},
    };

    const ok = submitRelease(newRelease);
    if (ok) {
      setArtistTab('releases');
    }
  };

  return (
    <div className="max-w-4xl mx-auto">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-[#F8FAFC]">
            Upload New Release
          </h1>
          <p className="text-sm text-[#94A3B8] mt-1">
            Configure release metadata, lossless masters, lyrics, royalty
            splits, and store delivery.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => {
              syncContributorsToTracksAndSplits();
              setStep(3);
            }}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
              step === 3
                ? 'border-[#007BFF] bg-[#007BFF] text-[#F8FAFC]'
                : 'border-[#007BFF]/45 bg-[#007BFF]/10 hover:bg-[#007BFF]/20 text-[#60A5FA] hover:text-[#F8FAFC]'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            <span>Split Royalties</span>
          </button>
          <button
            type="button"
            onClick={() => setArtistTab('overview')}
            className="text-xs font-medium text-[#94A3B8] hover:text-[#F8FAFC] transition-colors cursor-pointer"
          >
            Cancel & Return to Overview
          </button>
        </div>
      </div>

      {/* 5-Step Progress Bar */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 mb-8">
        {STEPS.map((s) => {
          const isCurrent = step === s.id;
          const isDone = step > s.id;
          return (
            <button
              key={s.id}
              type="button"
              onClick={() => goToStep(s.id)}
              className={`flex items-center gap-2 px-3 py-2.5 rounded-lg border text-left transition-colors cursor-pointer ${
                isCurrent
                  ? 'border-[#007BFF] bg-[#007BFF]/12 text-[#F8FAFC]'
                  : isDone
                  ? 'border-emerald-500/35 bg-emerald-500/10 text-[#F8FAFC]'
                  : 'border-[#2A303C] bg-[#1C2026] text-[#94A3B8]'
              }`}
            >
              <span
                className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-semibold font-mono-tabular shrink-0 ${
                  isCurrent
                    ? 'bg-[#007BFF] text-[#F8FAFC]'
                    : isDone
                    ? 'bg-emerald-500 text-[#121418]'
                    : 'bg-[#121418] text-[#94A3B8] border border-[#2A303C]'
                }`}
              >
                {isDone ? <Check className="w-3.5 h-3.5" /> : s.id}
              </span>
              <span className="text-xs font-semibold truncate">{s.title}</span>
            </button>
          );
        })}
      </div>

      <div className="rounded-xl border border-[#2A303C] bg-[#1C2026] p-6 sm:p-8">
        {/* STEP 1: RELEASE METADATA (DITTO-STYLE 4 STRUCTURED CARDS) */}
        {step === 1 && (
          <div className="space-y-6">
            <div className="border-b border-[#2A303C] pb-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold text-[#F8FAFC]">
                  1. Release Metadata
                </h2>
                <p className="text-xs text-[#94A3B8] mt-1">
                  Enter core release info, contributors, copyright ownership, and
                  scheduled release timing.
                </p>
              </div>
              <button
                type="button"
                onClick={openImportCatalogModal}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#007BFF]/45 bg-[#007BFF]/10 hover:bg-[#007BFF]/20 text-xs font-semibold text-[#60A5FA] hover:text-[#F8FAFC] transition-colors cursor-pointer"
              >
                <UploadCloud className="w-3.5 h-3.5" />
                <span>Import Existing Release (ISRC / UPC)</span>
              </button>
            </div>

            {/* Card 1: Release Core & Version */}
            <section className="rounded-xl border border-[#2A303C] bg-[#121418] p-5 space-y-5">
              <div className="flex items-center justify-between border-b border-[#2A303C] pb-3">
                <div>
                  <h3 className="text-sm font-semibold text-[#F8FAFC]">
                    Release Core &amp; Version
                  </h3>
                  <p className="text-xs text-[#94A3B8] mt-0.5">
                    Title, format, release version, language, and store genre classification.
                  </p>
                </div>
                <span className="text-[11px] font-mono-tabular font-medium text-[#60A5FA]">
                  1 / 4
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                    Release Title *
                  </label>
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Enter clean release title (no [Explicit] or feat. tags)"
                    className={`w-full rounded-lg border bg-[#1C2026] px-3.5 py-2.5 text-sm text-[#F8FAFC] placeholder-[#64748B] focus:outline-none focus:border-[#007BFF] ${
                      !titleHygiene.valid
                        ? 'border-amber-500/70'
                        : 'border-[#2A303C]'
                    }`}
                  />
                  {!titleHygiene.valid && (
                    <div className="mt-2 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-amber-200">
                      <span>
                        DSP style-guide block: Detected{' '}
                        <strong>{titleHygiene.matchedText}</strong>.{' '}
                        {titleHygiene.errorMessage}
                      </span>
                      <button
                        type="button"
                        onClick={() => setTitle(titleHygiene.cleanedTitle)}
                        className="px-2.5 py-1 rounded border border-amber-400/50 bg-[#121418] hover:bg-amber-500/20 text-[11px] font-semibold text-amber-100 whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        Clean Title
                      </button>
                    </div>
                  )}
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                    Release Type *
                  </label>
                  <div className="grid grid-cols-3 gap-2.5">
                    {(['Single', 'EP', 'Album'] as ReleaseType[]).map((t) => (
                      <button
                        key={t}
                        type="button"
                        onClick={() => setReleaseType(t)}
                        className={`py-2.5 px-3 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                          releaseType === t
                            ? 'border-[#007BFF] bg-[#007BFF]/15 text-[#F8FAFC]'
                            : 'border-[#2A303C] bg-[#1C2026] text-[#94A3B8] hover:text-[#F8FAFC]'
                        }`}
                      >
                        {t}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="release-version-select"
                    className="block text-xs font-medium text-[#94A3B8] mb-1.5"
                  >
                    Release Version *
                  </label>
                  <select
                    id="release-version-select"
                    value={releaseVersion}
                    onChange={(e) =>
                      setReleaseVersion(e.target.value as ReleaseVersion)
                    }
                    className="w-full rounded-lg border border-[#2A303C] bg-[#1C2026] px-3.5 py-2.5 text-sm text-[#F8FAFC] focus:outline-none focus:border-[#007BFF]"
                  >
                    {RELEASE_VERSION_OPTIONS.map((ver) => (
                      <option key={ver} value={ver}>
                        {ver}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="metadata-language-select"
                    className="block text-xs font-medium text-[#94A3B8] mb-1.5"
                  >
                    Metadata Language *
                  </label>
                  <select
                    id="metadata-language-select"
                    value={metadataLanguage}
                    onChange={(e) => setMetadataLanguage(e.target.value)}
                    className="w-full rounded-lg border border-[#2A303C] bg-[#1C2026] px-3.5 py-2.5 text-sm text-[#F8FAFC] focus:outline-none focus:border-[#007BFF]"
                  >
                    {METADATA_LANGUAGE_OPTIONS.map((lang) => (
                      <option key={lang} value={lang}>
                        {lang}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <GenreSelector
                    primaryGenre={genre}
                    secondaryGenre={secondaryGenre}
                    onPrimaryChange={setGenre}
                    onSecondaryChange={setSecondaryGenre}
                  />
                </div>
              </div>
            </section>

            {/* Card 2: Artists & Roles */}
            <section className="rounded-xl border border-[#2A303C] bg-[#121418] p-5 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#2A303C] pb-3">
                <div>
                  <h3 className="text-sm font-semibold text-[#F8FAFC]">
                    Artists &amp; Roles
                  </h3>
                  <p className="text-xs text-[#94A3B8] mt-0.5">
                    Link an Artist Profile and add contributors to auto-sync Step 2 credits and Step 3 royalty splits.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() =>
                      openClaimProfileModal({
                        profileId: selectedProfileId || null,
                        defaultArtistName: primaryArtist,
                      })
                    }
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#60A5FA] hover:text-[#F8FAFC] cursor-pointer"
                  >
                    <Link2 className="w-3.5 h-3.5" />
                    <span>Claim / Link Artist Profile</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setArtistTab('profiles')}
                    className="text-xs font-medium text-[#94A3B8] hover:text-[#F8FAFC] cursor-pointer"
                  >
                    + Manage Profiles
                  </button>
                  <span className="text-[11px] font-mono-tabular font-medium text-[#60A5FA]">
                    2 / 4
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="wizard-profile-select"
                    className="flex items-center gap-1.5 text-xs font-medium text-[#94A3B8] mb-1.5"
                  >
                    <UserCheck className="w-3.5 h-3.5 text-[#007BFF]" />
                    <span>Saved Artist Profile</span>
                  </label>
                  {myProfiles.length > 0 ? (
                    <select
                      id="wizard-profile-select"
                      value={selectedProfileId}
                      onChange={(e) => handleSelectProfile(e.target.value)}
                      className="w-full rounded-lg border border-[#2A303C] bg-[#1C2026] px-3.5 py-2.5 text-sm text-[#F8FAFC] focus:outline-none focus:border-[#007BFF]"
                    >
                      <option value="">Manual entry (no linked profile)</option>
                      {myProfiles.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.stageName} ({p.primaryGenre}
                          {p.secondaryGenre ? ` · ${p.secondaryGenre}` : ''})
                        </option>
                      ))}
                    </select>
                  ) : (
                    <div className="rounded-lg border border-[#2A303C] bg-[#1C2026] px-3.5 py-2.5 text-xs text-[#94A3B8]">
                      No saved profiles yet — new claimable profiles auto-create per DSP.
                    </div>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                    Primary Artist *
                  </label>
                  <input
                    type="text"
                    value={primaryArtist}
                    onChange={(e) => {
                      const nextVal = e.target.value;
                      setPrimaryArtist(nextVal);
                      setManualDisambiguateSeparate(false);
                      if (
                        !cLineEdited &&
                        !currentUser?.fullLegalName?.trim() &&
                        nextVal.trim()
                      ) {
                        setCLine(`© ${currentYear} ${nextVal.trim()}`);
                      }
                    }}
                    placeholder="Primary Artist Stage Name"
                    className="w-full rounded-lg border border-[#2A303C] bg-[#1C2026] px-3.5 py-2.5 text-sm text-[#F8FAFC] placeholder-[#64748B] focus:outline-none focus:border-[#007BFF]"
                  />
                </div>
              </div>

              {!selectedProfile &&
                primaryArtist.trim() &&
                step1MappingResolution.hasExactNameMatch &&
                step1MappingResolution.primaryMatch && (
                  <div className="rounded-lg border border-[#007BFF]/40 bg-[#007BFF]/10 p-3 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-xs font-semibold text-[#F8FAFC]">
                        Active Exact-Name Profile Found:{' '}
                        <span className="text-[#60A5FA]">
                          {step1MappingResolution.primaryMatch.stageName}
                        </span>
                      </p>
                      <span className="text-[10px] font-semibold px-2 py-0.5 rounded border border-[#007BFF]/45 bg-[#007BFF]/15 text-[#60A5FA]">
                        {manualDisambiguateSeparate
                          ? 'Creating Separate Record'
                          : 'Ready to Map'}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#CBD5E1]">
                      Map this release to the existing active profile or create a separate disambiguated record.
                    </p>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          handleSelectProfile(
                            step1MappingResolution.primaryMatch!.id
                          )
                        }
                        className="px-2.5 py-1.5 rounded-md bg-[#007BFF] hover:bg-[#0056D2] text-[11px] font-semibold text-[#F8FAFC] cursor-pointer"
                      >
                        Map to Active Profile
                      </button>
                      <button
                        type="button"
                        onClick={() => setManualDisambiguateSeparate(true)}
                        className={`px-2.5 py-1.5 rounded-md border text-[11px] font-semibold cursor-pointer ${
                          manualDisambiguateSeparate
                            ? 'border-amber-400 bg-amber-500/15 text-amber-200'
                            : 'border-[#2A303C] bg-[#1C2026] text-[#CBD5E1] hover:border-[#007BFF]'
                        }`}
                      >
                        Create Separate Profile Record
                      </button>
                    </div>
                  </div>
                )}

              {(selectedProfile || primaryArtist.trim()) && (
                <div className="space-y-1.5">
                  <p className="text-[11px] font-medium text-[#94A3B8]">
                    Per-Store Profile Resolution:
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                    {STORE_MAPPING_PLATFORMS.filter((p) => p.isCoreDsp).map(
                      (plat) => {
                        const state = step1MappingResolution.perStore[plat.key];
                        return (
                          <div
                            key={plat.key}
                            className="flex items-center justify-between gap-2 rounded-md border border-[#2A303C] bg-[#1C2026] px-2.5 py-1.5 text-[11px]"
                          >
                            <span className="text-[#CBD5E1] font-medium truncate">
                              {plat.label}
                            </span>
                            <span
                              className={`px-1.5 py-0.5 rounded border text-[10px] font-semibold whitespace-nowrap ${getMappingBadgeClass(
                                state.statusLabel
                              )}`}
                            >
                              {state.statusLabel}
                            </span>
                          </div>
                        );
                      }
                    )}
                  </div>
                </div>
              )}

              {/* Structured Contributors Builder */}
              <div className="pt-3 border-t border-[#2A303C] space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-semibold text-[#F8FAFC]">
                      Featured Artists &amp; Release Contributors
                    </p>
                    <p className="text-[11px] text-[#94A3B8]">
                      Added roles automatically carry forward into Step 2 track credits and Step 3 royalty splits.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={addContributorRow}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#007BFF]/45 bg-[#007BFF]/10 hover:bg-[#007BFF]/20 text-xs font-semibold text-[#60A5FA] hover:text-[#F8FAFC] transition-colors cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Artist / Role</span>
                  </button>
                </div>

                {contributors.length > 0 ? (
                  <div className="space-y-2">
                    {contributors.map((contrib) => (
                      <div
                        key={contrib.id}
                        className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-center rounded-lg border border-[#2A303C] bg-[#1C2026] p-2.5"
                      >
                        <div className="sm:col-span-6">
                          <input
                            type="text"
                            value={contrib.name}
                            onChange={(e) =>
                              updateContributorRow(contrib.id, {
                                name: e.target.value,
                              })
                            }
                            placeholder="Artist or contributor name"
                            className="w-full rounded-md border border-[#2A303C] bg-[#121418] px-3 py-2 text-xs text-[#F8FAFC] placeholder-[#64748B] focus:outline-none focus:border-[#007BFF]"
                          />
                        </div>
                        <div className="sm:col-span-5">
                          <select
                            value={contrib.role}
                            onChange={(e) =>
                              updateContributorRow(contrib.id, {
                                role: e.target.value as ReleaseContributorRole,
                              })
                            }
                            className="w-full rounded-md border border-[#2A303C] bg-[#121418] px-3 py-2 text-xs text-[#F8FAFC] focus:outline-none focus:border-[#007BFF]"
                          >
                            {RELEASE_CONTRIBUTOR_ROLES.map((roleOpt) => (
                              <option key={roleOpt} value={roleOpt}>
                                {roleOpt}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div className="sm:col-span-1 flex justify-end">
                          <button
                            type="button"
                            onClick={() => removeContributorRow(contrib.id)}
                            aria-label="Remove contributor"
                            className="p-2 rounded-md text-[#94A3B8] hover:text-rose-400 hover:bg-[#121418] transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="rounded-lg border border-dashed border-[#2A303C] bg-[#1C2026]/50 px-4 py-3 text-xs text-[#94A3B8]">
                    No additional contributors added. Click &quot;Add Artist / Role&quot; for featured artists, remixers, producers, songwriters, vocalists, or instrumentalists.
                  </div>
                )}
              </div>
            </section>

            {/* Card 3: Rights Ownership, Copyright & Catalog Codes */}
            <section className="rounded-xl border border-[#2A303C] bg-[#121418] p-5 space-y-5">
              <div className="flex items-center justify-between border-b border-[#2A303C] pb-3">
                <div>
                  <h3 className="text-sm font-semibold text-[#F8FAFC]">
                    Rights Ownership, Copyright &amp; Catalog Codes
                  </h3>
                  <p className="text-xs text-[#94A3B8] mt-0.5">
                    Imprint attribution, ℗/© lines, explicit advisory, prior release history, and UPC/ISRC identifiers.
                  </p>
                </div>
                <span className="text-[11px] font-mono-tabular font-medium text-[#60A5FA]">
                  3 / 4
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <label className="text-xs font-medium text-[#94A3B8]">
                      Record Label / Imprint Name *
                    </label>
                    {!entitlements.canCustomRecordLabel && (
                      <button
                        type="button"
                        onClick={() => openCheckoutModal('Pro Label')}
                        className="inline-flex items-center gap-1 text-[11px] font-medium text-[#60A5FA] hover:text-[#F8FAFC] whitespace-nowrap cursor-pointer"
                      >
                        <Lock className="w-3 h-3" />
                        <span>Custom Label (Pro Label)</span>
                      </button>
                    )}
                  </div>
                  <input
                    type="text"
                    value={recordLabel}
                    disabled={!entitlements.canCustomRecordLabel}
                    onChange={(e) => {
                      const nextVal = e.target.value;
                      setLabelEdited(true);
                      setRecordLabel(nextVal);
                      if (!pLineEdited) {
                        setPLine(
                          `℗ ${currentYear} ${nextVal.trim() || 'PBONEFL Records'}`
                        );
                      }
                    }}
                    placeholder="PBONEFL Records"
                    className="w-full rounded-lg border border-[#2A303C] bg-[#1C2026] px-3.5 py-2.5 text-sm text-[#F8FAFC] placeholder-[#64748B] disabled:opacity-65 disabled:cursor-not-allowed focus:outline-none focus:border-[#007BFF]"
                  />
                  {!entitlements.canCustomRecordLabel ? (
                    <p className="text-[11px] text-[#94A3B8] mt-1">
                      Starter Artist displays your artist name as the default imprint.
                    </p>
                  ) : (
                    entitlements.canSubLabelsAndBulkModeration &&
                    (currentArtist?.subLabels?.length ?? 0) > 0 && (
                      <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                        <span className="text-[10px] text-[#94A3B8]">
                          Sub-labels:
                        </span>
                        {currentArtist?.subLabels?.map((sub) => (
                          <button
                            key={sub}
                            type="button"
                            onClick={() => {
                              setLabelEdited(true);
                              setRecordLabel(sub);
                              if (!pLineEdited) {
                                setPLine(`℗ ${currentYear} ${sub}`);
                              }
                            }}
                            className={`px-2 py-0.5 rounded border text-[10px] font-medium transition-colors cursor-pointer ${
                              recordLabel === sub
                                ? 'border-[#007BFF] bg-[#007BFF]/15 text-[#F8FAFC]'
                                : 'border-[#2A303C] bg-[#1C2026] text-[#94A3B8] hover:text-[#F8FAFC]'
                            }`}
                          >
                            {sub}
                          </button>
                        ))}
                      </div>
                    )
                  )}
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                    ℗ Line (Sound Recording / Master) *
                  </label>
                  <input
                    type="text"
                    value={pLine}
                    onChange={(e) => {
                      setPLineEdited(true);
                      setPLine(e.target.value);
                    }}
                    placeholder={`℗ ${currentYear} PBONEFL Records`}
                    className="w-full rounded-lg border border-[#2A303C] bg-[#1C2026] px-3.5 py-2.5 text-sm text-[#F8FAFC] placeholder-[#64748B] focus:outline-none focus:border-[#007BFF]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                    © Line (Composition Copyright) *
                  </label>
                  <input
                    type="text"
                    value={cLine}
                    onChange={(e) => {
                      setCLineEdited(true);
                      setCLine(e.target.value);
                    }}
                    placeholder={`© ${currentYear} Artist Legal Name`}
                    className="w-full rounded-lg border border-[#2A303C] bg-[#1C2026] px-3.5 py-2.5 text-sm text-[#F8FAFC] placeholder-[#64748B] focus:outline-none focus:border-[#007BFF]"
                  />
                </div>
              </div>

              <div className="rounded-lg border border-[#2A303C] bg-[#1C2026] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <label
                      htmlFor="release-explicit-select"
                      className="text-xs font-semibold text-[#F8FAFC]"
                    >
                      Explicit Content Status
                    </label>
                    {hasAnyExplicitTrack && (
                      <span className="px-2 py-0.5 rounded border border-amber-500/40 bg-amber-500/15 text-[10px] font-semibold text-amber-300">
                        Auto-Synced: Explicit Track Detected
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-[#94A3B8] mt-0.5">
                    Synced with Step 2 track flags. Never add [Explicit] or [Clean] to titles.
                  </p>
                </div>
                <select
                  id="release-explicit-select"
                  value={effectiveReleaseExplicitStatus}
                  onChange={(e) =>
                    handleReleaseExplicitStatusChange(
                      e.target.value as ExplicitStatus
                    )
                  }
                  className="sm:w-52 rounded-md border border-[#2A303C] bg-[#121418] px-3 py-2 text-xs font-semibold text-[#F8FAFC] focus:outline-none focus:border-[#007BFF]"
                >
                  <option value="Clean">Clean</option>
                  <option value="Explicit">Explicit</option>
                  <option value="Not Applicable">Not Applicable</option>
                </select>
              </div>

              {/* AI & Content Provenance Disclosure + AI Training Control */}
              <div className="rounded-lg border border-[#2A303C] bg-[#1C2026] p-4 space-y-3.5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <label
                      htmlFor="release-ai-provenance"
                      className="text-xs font-semibold text-[#F8FAFC]"
                    >
                      AI &amp; Content Provenance Disclosure
                    </label>
                    <p className="text-[11px] text-[#94A3B8] mt-0.5">
                      Required for DDEX / DSP transparency tags. Applies default provenance across uploaded tracks.
                    </p>
                  </div>
                  <select
                    id="release-ai-provenance"
                    value={releaseAiDisclosure}
                    onChange={(e) => {
                      const nextAi = e.target.value as AiDisclosureOption;
                      setReleaseAiDisclosure(nextAi);
                      setTracks((prev) =>
                        prev.map((t) => ({ ...t, aiDisclosure: nextAi }))
                      );
                    }}
                    className="sm:w-64 rounded-md border border-[#2A303C] bg-[#121418] px-3 py-2 text-xs font-semibold text-[#F8FAFC] focus:outline-none focus:border-[#007BFF]"
                  >
                    {AI_PROVENANCE_OPTIONS.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </div>

                <label className="flex items-start justify-between gap-4 pt-3 border-t border-[#2A303C] cursor-pointer">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-semibold text-[#F8FAFC]">
                        AI Training / Synthetic Media Licensing
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded border text-[10px] font-semibold ${
                          aiTrainingOptIn
                            ? 'border-amber-500/40 bg-amber-500/15 text-amber-300'
                            : 'border-emerald-500/35 bg-emerald-500/15 text-emerald-300'
                        }`}
                      >
                        {aiTrainingOptIn ? 'Opted In' : 'Off / Opted Out (Default)'}
                      </span>
                    </div>
                    <span className="block text-[11px] text-[#94A3B8] mt-0.5">
                      Defaulted strictly to Off / Opt-Out to protect your master audio from generative AI dataset training unless you explicitly opt in.
                    </span>
                  </div>
                  <input
                    type="checkbox"
                    checked={aiTrainingOptIn}
                    onChange={(e) => setAiTrainingOptIn(e.target.checked)}
                    className="w-4 h-4 accent-[#007BFF] mt-0.5 shrink-0"
                  />
                </label>
              </div>

              {/* Previously Released Toggle */}
              <div className="rounded-lg border border-[#2A303C] bg-[#1C2026] p-4 space-y-3">
                <label className="flex items-center justify-between gap-4 cursor-pointer">
                  <div>
                    <span className="block text-xs font-semibold text-[#F8FAFC]">
                      Previously Released?
                    </span>
                    <span className="block text-[11px] text-[#94A3B8] mt-0.5">
                      Enable for catalog transfers or re-distributions to preserve the original release date.
                    </span>
                  </div>
                  <input
                    type="checkbox"
                    checked={previouslyReleased}
                    onChange={(e) => {
                      const next = e.target.checked;
                      setPreviouslyReleased(next);
                      if (!next) setOriginalReleaseDate('');
                    }}
                    className="w-4 h-4 accent-[#007BFF]"
                  />
                </label>

                {previouslyReleased && (
                  <div className="pt-3 border-t border-[#2A303C] grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label
                        htmlFor="original-release-date"
                        className="block text-xs font-medium text-[#94A3B8] mb-1.5"
                      >
                        Original Release Date *
                      </label>
                      <input
                        id="original-release-date"
                        type="date"
                        max={todayIso}
                        value={originalReleaseDate}
                        onChange={(e) => setOriginalReleaseDate(e.target.value)}
                        className="w-full rounded-lg border border-[#2A303C] bg-[#121418] px-3.5 py-2 text-sm text-[#F8FAFC] font-mono-tabular focus:outline-none focus:border-[#007BFF]"
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* Catalog Codes */}
              <div className="pt-3 border-t border-[#2A303C] space-y-3">
                <label className="flex items-center justify-between gap-4 cursor-pointer">
                  <div>
                    <span className="block text-xs font-semibold text-[#F8FAFC]">
                      Auto-Generate UPC &amp; ISRC Codes
                    </span>
                    <span className="block text-[11px] text-[#94A3B8]">
                      Automatically assigns PBONEFL barcodes and track ISRCs unless you enter existing codes.
                    </span>
                  </div>
                  <input
                    type="checkbox"
                    checked={autoGenerateCodes}
                    onChange={(e) => handleToggleAutoCodes(e.target.checked)}
                    className="w-4 h-4 accent-[#007BFF]"
                  />
                </label>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                      UPC / EAN Barcode
                    </label>
                    <input
                      type="text"
                      value={upc}
                      disabled={autoGenerateCodes}
                      onChange={(e) => setUpc(e.target.value)}
                      placeholder="12 or 13 digit UPC"
                      className="w-full rounded-lg border border-[#2A303C] bg-[#1C2026] px-3.5 py-2.5 text-sm text-[#F8FAFC] font-mono-tabular disabled:opacity-60 focus:outline-none focus:border-[#007BFF]"
                    />
                    {draftDuplicateCheck.hasDuplicateUpc && (
                      <p className="mt-1.5 inline-flex items-center gap-1.5 px-2.5 py-1 rounded border border-rose-500/45 bg-rose-500/15 text-[11px] font-semibold text-rose-300">
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                        <span>
                          Duplicate UPC conflict with:{' '}
                          {draftDuplicateCheck.duplicateUpcReleases
                            .map((relTitle) => `"${relTitle}"`)
                            .join(', ')}
                        </span>
                      </p>
                    )}
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                      Default Track ISRC
                    </label>
                    <input
                      type="text"
                      value={defaultIsrc}
                      disabled={autoGenerateCodes}
                      onChange={(e) => setDefaultIsrc(e.target.value)}
                      placeholder="CC-XXX-YY-NNNNN"
                      className="w-full rounded-lg border border-[#2A303C] bg-[#1C2026] px-3.5 py-2.5 text-sm text-[#F8FAFC] font-mono-tabular disabled:opacity-60 focus:outline-none focus:border-[#007BFF]"
                    />
                  </div>
                </div>
              </div>
            </section>

            {/* Card 4: Release Schedule, Pre-Save & Editorial Pitching */}
            <section className="rounded-xl border border-[#2A303C] bg-[#121418] p-5 space-y-5">
              <div className="flex items-center justify-between border-b border-[#2A303C] pb-3">
                <div>
                  <h3 className="text-sm font-semibold text-[#F8FAFC]">
                    Release Schedule, Pre-Save &amp; Editorial Pitching
                  </h3>
                  <p className="text-xs text-[#94A3B8] mt-0.5">
                    Deliver immediately upon approval or schedule a timed future release window.
                  </p>
                </div>
                <span className="text-[11px] font-mono-tabular font-medium text-[#60A5FA]">
                  4 / 4
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label
                  className={`flex items-start gap-3 rounded-lg border p-3.5 cursor-pointer transition-colors ${
                    releaseTiming === 'ASAP'
                      ? 'border-[#007BFF] bg-[#007BFF]/12'
                      : 'border-[#2A303C] bg-[#1C2026]'
                  }`}
                >
                  <input
                    type="radio"
                    name="release-timing"
                    checked={releaseTiming === 'ASAP'}
                    onChange={() => {
                      setReleaseTiming('ASAP');
                      setReleaseDate(todayIso);
                      setPreSaveDate('');
                    }}
                    className="mt-0.5 accent-[#007BFF]"
                  />
                  <div>
                    <span className="block text-xs font-semibold text-[#F8FAFC]">
                      Release ASAP (1–3 Business Days)
                    </span>
                    <span className="block text-[11px] text-[#94A3B8] mt-0.5">
                      Delivers to DSPs immediately after preflight QC approval.
                    </span>
                  </div>
                </label>

                <label
                  className={`flex items-start gap-3 rounded-lg border p-3.5 cursor-pointer transition-colors ${
                    releaseTiming === 'Scheduled'
                      ? 'border-[#007BFF] bg-[#007BFF]/12'
                      : 'border-[#2A303C] bg-[#1C2026]'
                  }`}
                >
                  <input
                    type="radio"
                    name="release-timing"
                    checked={releaseTiming === 'Scheduled'}
                    onChange={() => {
                      setReleaseTiming('Scheduled');
                      if (releaseDate <= todayIso) {
                        const suggested = new Date();
                        suggested.setDate(suggested.getDate() + 14);
                        setReleaseDate(suggested.toISOString().slice(0, 10));
                      }
                    }}
                    className="mt-0.5 accent-[#007BFF]"
                  />
                  <div>
                    <span className="block text-xs font-semibold text-[#F8FAFC]">
                      Schedule Future Release Date
                    </span>
                    <span className="block text-[11px] text-[#94A3B8] mt-0.5">
                      Recommended 7–14+ days ahead for editorial playlist pitching.
                    </span>
                  </div>
                </label>
              </div>

              {releaseTiming === 'Scheduled' && (
                <div className="space-y-4 rounded-xl border border-[#2A303C] bg-[#1C2026] p-4 sm:p-5">
                  {/* Lead Time Recommendation Note */}
                  <div className="rounded-lg border border-[#007BFF]/30 bg-[#007BFF]/10 p-3.5 flex items-start gap-3">
                    <Sparkles className="w-4 h-4 text-[#007BFF] shrink-0 mt-0.5" />
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-semibold text-[#F8FAFC]">
                        Editorial Playlist Pitching Guide (7–14 Days Lead Time)
                      </p>
                      <p className="text-[11px] text-[#CBD5E1] mt-0.5 leading-relaxed">
                        Major streaming platforms (Spotify for Artists, Apple Music for Artists, Boomplay) recommend submitting your release at least <strong>7–14 days in advance</strong>. Once approved, you can pitch your track directly to editorial curators for official playlists like <em>New Music Friday</em> and <em>African Heat</em>.
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {/* Release Date Picker */}
                    <div>
                      <label className="block text-xs font-semibold text-[#F8FAFC] mb-1.5">
                        Scheduled Release Date *
                      </label>
                      <input
                        type="date"
                        min={todayIso}
                        value={releaseDate}
                        onChange={(e) => setReleaseDate(e.target.value)}
                        className="w-full rounded-lg border border-[#2A303C] bg-[#121418] px-3.5 py-2 text-sm text-[#F8FAFC] font-mono-tabular focus:outline-none focus:border-[#007BFF]"
                      />
                      {(() => {
                        const diffDays = Math.ceil(
                          (new Date(releaseDate).getTime() -
                            new Date(todayIso).getTime()) /
                            86400000
                        );
                        if (!Number.isFinite(diffDays)) return null;
                        if (diffDays < 7) {
                          return (
                            <div className="mt-1.5 flex items-center gap-1.5 text-[11px] text-amber-400">
                              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                              <span>
                                {Math.max(0, diffDays)} day(s) lead time — at least 7–14 days recommended for editorial playlist pitching.
                              </span>
                            </div>
                          );
                        }
                        if (diffDays <= 14) {
                          return (
                            <div className="mt-1.5 flex items-center gap-1.5 text-[11px] text-emerald-400">
                              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                              <span>
                                {diffDays} days lead time — meets the 7–14 day editorial pitching window.
                              </span>
                            </div>
                          );
                        }
                        return (
                          <div className="mt-1.5 flex items-center gap-1.5 text-[11px] text-emerald-400">
                            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                            <span>
                              {diffDays} days lead time — optimal window for playlist curation and Pre-Save campaigns.
                            </span>
                          </div>
                        );
                      })()}
                    </div>

                    {/* Pre-Save / Pre-Order Start Date */}
                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <label className="block text-xs font-semibold text-[#F8FAFC]">
                          Pre-Save Start Date (Optional)
                        </label>
                        <span className="text-[10px] text-[#60A5FA] font-medium">
                          Auto Pre-Save Mode
                        </span>
                      </div>
                      <input
                        type="date"
                        min={todayIso}
                        max={releaseDate}
                        value={preSaveDate}
                        onChange={(e) => setPreSaveDate(e.target.value)}
                        className="w-full rounded-lg border border-[#2A303C] bg-[#121418] px-3.5 py-2 text-sm text-[#F8FAFC] font-mono-tabular focus:outline-none focus:border-[#007BFF]"
                      />
                      <p className="text-[11px] text-[#94A3B8] mt-1.5">
                        Smart Link automatically displays in Pre-Save Mode with a live countdown until release day.
                      </p>
                    </div>
                  </div>

                  {/* Release Time Preference Selector */}
                  <div className="pt-2 border-t border-[#2A303C]">
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                      <div>
                        <label className="block text-xs font-semibold text-[#F8FAFC]">
                          Release Time Preference *
                        </label>
                        <p className="text-[11px] text-[#94A3B8]">
                          Choose how your music unlocks on DSPs worldwide on release day.
                        </p>
                      </div>
                      <span className="px-2 py-0.5 rounded border border-[#007BFF]/40 bg-[#007BFF]/15 text-[10px] font-semibold text-[#60A5FA]">
                        {releaseTimezone.includes('Global') || releaseTimezone === 'UTC'
                          ? 'Synchronized Global'
                          : 'Rolling Local Midnight'}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <button
                        type="button"
                        onClick={() => {
                          setReleaseTimezone("Drop at Midnight in Listener's Timezone");
                          setReleaseTime('00:00');
                        }}
                        className={`p-3.5 rounded-lg border text-left cursor-pointer transition-all ${
                          releaseTimezone === "Drop at Midnight in Listener's Timezone" ||
                          releaseTimezone === 'Listener Local Time (Midnight)'
                            ? 'border-[#007BFF] bg-[#007BFF]/12 ring-1 ring-[#007BFF]'
                            : 'border-[#2A303C] bg-[#121418] hover:border-[#3E4759]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <span className="text-xs font-bold text-[#F8FAFC]">
                            Drop at Midnight in Listener&apos;s Timezone
                          </span>
                          <span className="px-1.5 py-0.5 rounded border border-[#007BFF]/40 bg-[#007BFF]/20 text-[10px] font-semibold text-[#60A5FA] shrink-0">
                            Recommended
                          </span>
                        </div>
                        <p className="text-[11px] text-[#94A3B8] leading-relaxed">
                          Rolling midnight release. Tracks go live as 12:00 AM arrives in each country across the world. Maximizes organic day-one playlist adds.
                        </p>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setReleaseTimezone('Global Midnight UTC');
                          setReleaseTime('00:00');
                        }}
                        className={`p-3.5 rounded-lg border text-left cursor-pointer transition-all ${
                          releaseTimezone === 'Global Midnight UTC' ||
                          releaseTimezone === 'UTC'
                            ? 'border-[#007BFF] bg-[#007BFF]/12 ring-1 ring-[#007BFF]'
                            : 'border-[#2A303C] bg-[#121418] hover:border-[#3E4759]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <span className="text-xs font-bold text-[#F8FAFC]">
                            Global Midnight UTC
                          </span>
                          <span className="px-1.5 py-0.5 rounded border border-[#2A303C] bg-[#1C2026] text-[10px] font-medium text-[#CBD5E1] shrink-0">
                            Simultaneous
                          </span>
                        </div>
                        <p className="text-[11px] text-[#94A3B8] leading-relaxed">
                          Synchronized global drop. Unlocks everywhere at the exact same moment (00:00 UTC / 1:00 AM WAT / 7:00 PM EST). Best for coordinated premieres.
                        </p>
                      </button>
                    </div>

                    {/* Regional Timezone Override Accordion */}
                    <details className="mt-3 group">
                      <summary className="text-[11px] text-[#94A3B8] hover:text-[#CBD5E1] cursor-pointer inline-flex items-center gap-1 select-none">
                        <span>Advanced: Override specific hour or regional timezone</span>
                        <ChevronDown className="w-3 h-3 group-open:rotate-180 transition-transform" />
                      </summary>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 mt-1">
                        <div>
                          <label
                            htmlFor="release-time-select"
                            className="block text-[11px] font-medium text-[#94A3B8] mb-1"
                          >
                            Specific Time (HH:MM)
                          </label>
                          <select
                            id="release-time-select"
                            value={releaseTime}
                            onChange={(e) => setReleaseTime(e.target.value)}
                            className="w-full rounded-lg border border-[#2A303C] bg-[#121418] px-3 py-1.5 text-xs text-[#F8FAFC] font-mono-tabular focus:outline-none focus:border-[#007BFF]"
                          >
                            {RELEASE_TIME_OPTIONS.map((t) => (
                              <option key={t} value={t}>
                                {t}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label
                            htmlFor="release-timezone-select"
                            className="block text-[11px] font-medium text-[#94A3B8] mb-1"
                          >
                            Specific Regional Timezone
                          </label>
                          <select
                            id="release-timezone-select"
                            value={releaseTimezone}
                            onChange={(e) => setReleaseTimezone(e.target.value)}
                            className="w-full rounded-lg border border-[#2A303C] bg-[#121418] px-3 py-1.5 text-xs text-[#F8FAFC] focus:outline-none focus:border-[#007BFF]"
                          >
                            {RELEASE_TIMEZONE_OPTIONS.map((tz) => (
                              <option key={tz} value={tz}>
                                {tz}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                    </details>
                  </div>
                </div>
              )}

              {/* Collapsible Editorial Pitching Panel */}
              <div className="rounded-lg border border-[#2A303C] bg-[#1C2026] overflow-hidden">
                <button
                  type="button"
                  onClick={() => setShowEditorialPitching((prev) => !prev)}
                  className="w-full px-4 py-3 flex items-center justify-between gap-2 text-left hover:bg-[#232830] transition-colors cursor-pointer"
                >
                  <div>
                    <p className="text-xs font-semibold text-[#F8FAFC]">
                      Editorial Playlist Pitching &amp; Focus Track Notes (Optional)
                    </p>
                    <p className="text-[11px] text-[#94A3B8] mt-0.5">
                      {focusTrackName.trim() || editorialMood.trim() || editorialNotes.trim()
                        ? 'Pitching notes added'
                        : 'Add focus track, mood tags, and press/campaign notes for DSP editors'}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="px-2 py-0.5 rounded border border-[#2A303C] bg-[#121418] text-[10px] font-medium text-[#60A5FA]">
                      {releaseTiming === 'Scheduled'
                        ? 'Pitching Window'
                        : 'ASAP Fast-Track'}
                    </span>
                    {showEditorialPitching ? (
                      <ChevronUp className="w-4 h-4 text-[#94A3B8]" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-[#94A3B8]" />
                    )}
                  </div>
                </button>

                {showEditorialPitching && (
                  <div className="p-4 pt-3 border-t border-[#2A303C] space-y-3 bg-[#121418]">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] font-medium text-[#94A3B8] mb-1">
                          Focus / Lead Track Title
                        </label>
                        <input
                          type="text"
                          value={focusTrackName}
                          onChange={(e) => setFocusTrackName(e.target.value)}
                          placeholder={
                            tracks[0]?.title ||
                            'Priority track for playlist editors'
                          }
                          className="w-full rounded-md border border-[#2A303C] bg-[#1C2026] px-3 py-2 text-xs text-[#F8FAFC] placeholder-[#64748B] focus:outline-none focus:border-[#007BFF]"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-medium text-[#94A3B8] mb-1">
                          Mood / Vibe Tags
                        </label>
                        <input
                          type="text"
                          value={editorialMood}
                          onChange={(e) => setEditorialMood(e.target.value)}
                          placeholder="Upbeat, Late-Night Afrobeats, Acoustic"
                          className="w-full rounded-md border border-[#2A303C] bg-[#1C2026] px-3 py-2 text-xs text-[#F8FAFC] placeholder-[#64748B] focus:outline-none focus:border-[#007BFF]"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-[11px] font-medium text-[#94A3B8] mb-1">
                        Story, Campaign &amp; Press Notes
                      </label>
                      <textarea
                        rows={2}
                        value={editorialNotes}
                        onChange={(e) => setEditorialNotes(e.target.value)}
                        placeholder="Inspiration, radio/PR campaigns, tour dates, or target playlists..."
                        className="w-full rounded-md border border-[#2A303C] bg-[#1C2026] px-3 py-2 text-xs text-[#F8FAFC] placeholder-[#64748B] focus:outline-none focus:border-[#007BFF]"
                      />
                    </div>
                  </div>
                )}
              </div>
            </section>
          </div>
        )}

        {/* STEP 2: ASSETS, LYRICS & CREDITS */}
        {step === 2 && (
          <div className="space-y-8">
            <div className="border-b border-[#2A303C] pb-4">
              <h2 className="text-lg font-semibold text-[#F8FAFC]">
                2. Cover Artwork, Audio Masters, Lyrics & Credits
              </h2>
              <p className="text-xs text-[#94A3B8] mt-1">
                Artwork must be strictly square (.JPG or .PNG, 1400×1400 px to
                14000×14000 px). Upload lossless .WAV, .FLAC, .AIFF, or .ALAC
                masters (.MP3 rejected) and add DSP credits and synced lyrics.
              </p>
            </div>

            {/* Cover Art Uploader */}
            <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
              <div className="md:col-span-5">
                <div className="aspect-square rounded-xl border border-[#2A303C] bg-[#121418] overflow-hidden flex items-center justify-center">
                  {coverArtUrl ? (
                    <img
                      src={coverArtUrl}
                      alt="Uploaded release cover artwork preview"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="text-center p-6">
                      <ImagePlus className="w-10 h-10 text-[#64748B] mx-auto mb-2" />
                      <p className="text-xs font-medium text-[#94A3B8]">
                        1:1 Square Artwork Preview
                      </p>
                    </div>
                  )}
                </div>
                {coverDimensions && (
                  <div className="mt-2.5 flex items-center gap-1.5 text-xs text-emerald-400 font-mono-tabular">
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                    <span>{coverDimensions} • Verified</span>
                  </div>
                )}
              </div>

              <div className="md:col-span-7 space-y-4">
                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setIsDraggingCover(true);
                  }}
                  onDragLeave={() => setIsDraggingCover(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setIsDraggingCover(false);
                    if (e.dataTransfer.files?.[0]) {
                      processCoverFile(e.dataTransfer.files[0]);
                    }
                  }}
                  onClick={() => coverInputRef.current?.click()}
                  className={`rounded-xl border-2 border-dashed p-6 text-center cursor-pointer transition-colors ${
                    isDraggingCover
                      ? 'border-[#007BFF] bg-[#007BFF]/10'
                      : 'border-[#2A303C] bg-[#121418] hover:border-[#3E4759]'
                  }`}
                >
                  <input
                    ref={coverInputRef}
                    type="file"
                    accept=".jpg,.jpeg,.png,image/jpeg,image/png"
                    className="hidden"
                    onChange={(e) => {
                      if (e.target.files?.[0]) {
                        processCoverFile(e.target.files[0]);
                      }
                    }}
                  />
                  <UploadCloud className="w-7 h-7 text-[#007BFF] mx-auto mb-2" />
                  <p className="text-sm font-medium text-[#F8FAFC]">
                    Drag & drop Cover Art or click to browse
                  </p>
                  <p className="text-xs text-[#94A3B8] mt-1">
                    JPG or PNG only · Square 1400×1400 px min, 14000×14000 px max
                    (3000×3000 px recommended)
                  </p>
                </div>

                {coverError && (
                  <div className="flex items-start gap-2.5 rounded-lg border border-red-500/35 bg-red-500/10 p-3 text-xs text-red-400">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{coverError}</span>
                  </div>
                )}

                <div className="rounded-lg border border-[#2A303C] bg-[#121418] p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <label
                      htmlFor="artwork-ai-disclosure"
                      className="text-xs font-semibold text-[#F8FAFC]"
                    >
                      Artwork AI Disclosure
                    </label>
                    <p className="text-[11px] text-[#94A3B8] mt-0.5">
                      Declare whether cover artwork is Human-Created or AI-Assisted/Generated.
                    </p>
                  </div>
                  <select
                    id="artwork-ai-disclosure"
                    value={artworkAiDisclosure}
                    onChange={(e) =>
                      setArtworkAiDisclosure(
                        e.target.value as ArtworkAiDisclosure
                      )
                    }
                    className="sm:w-52 rounded-md border border-[#2A303C] bg-[#1C2026] px-3 py-2 text-xs font-semibold text-[#F8FAFC] focus:outline-none focus:border-[#007BFF]"
                  >
                    {ARTWORK_AI_OPTIONS.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            {/* Audio Track Uploader & Lyrics/Credits/Compliance Manager */}
            <div className="pt-6 border-t border-[#2A303C] space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-semibold text-[#F8FAFC]">
                    Lossless Audio Masters, Credits &amp; DSP Compliance (
                    {releaseType === 'Single'
                      ? '1 Track Max'
                      : 'Multi-Track Supported'}
                    )
                  </h3>
                  <p className="text-xs text-[#94A3B8] mt-0.5">
                    Lossless masters required: .WAV, .FLAC, .AIFF, or .ALAC (max
                    1 GB per track). .MP3 / lossy files are rejected.
                  </p>
                </div>
              </div>

              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDraggingAudio(true);
                }}
                onDragLeave={() => setIsDraggingAudio(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setIsDraggingAudio(false);
                  if (e.dataTransfer.files?.length) {
                    processAudioFiles(e.dataTransfer.files);
                  }
                }}
                onClick={() => audioInputRef.current?.click()}
                className={`rounded-xl border-2 border-dashed p-5 text-center cursor-pointer transition-colors ${
                  isDraggingAudio
                    ? 'border-[#007BFF] bg-[#007BFF]/10'
                    : 'border-[#2A303C] bg-[#121418] hover:border-[#3E4759]'
                }`}
              >
                <input
                  ref={audioInputRef}
                  type="file"
                  accept=".wav,.flac,.aiff,.aif,.alac,audio/wav,audio/x-wav,audio/flac,audio/aiff,audio/x-aiff"
                  multiple={releaseType !== 'Single'}
                  className="hidden"
                  onChange={(e) => {
                    if (e.target.files?.length) {
                      processAudioFiles(e.target.files);
                    }
                  }}
                />
                <FileAudio className="w-6 h-6 text-[#007BFF] mx-auto mb-2" />
                <p className="text-sm font-medium text-[#F8FAFC]">
                  {inspectingCount > 0
                    ? 'Inspecting audio sample rate, channels & duration...'
                    : 'Drag & drop lossless .WAV, .FLAC, .AIFF, or .ALAC files here'}
                </p>
                <p className="text-xs text-[#94A3B8] mt-1">
                  {releaseType === 'Single'
                    ? 'Single release accepts 1 lossless master track · Max 1 GB'
                    : `Select multiple lossless tracks for your ${releaseType} · Max 1 GB per track`}
                </p>
              </div>

              {audioError && (
                <div className="flex items-start gap-2.5 rounded-lg border border-red-500/35 bg-red-500/10 p-3 text-xs text-red-400">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{audioError}</span>
                </div>
              )}

              {tracks.length > 0 && (
                <div className="space-y-4">
                  {tracks.map((track) => {
                    const lyricsExpanded = expandedLyricsTrackId === track.id;
                    const complianceExpanded =
                      expandedComplianceTrackId === track.id;
                    const isLossless = isLosslessTrackFormat(
                      track.format,
                      track.isLossless
                    );
                    const sampleLabel = formatSampleRate(track.sampleRateHz);
                    const chanLabel = formatChannelLabel(track.channels);
                    const startSec = track.tiktokStartSec ?? 0;
                    const startValid =
                      startSec >= 0 && startSec < track.durationSec;
                    const complianceReady =
                      Boolean(track.aiRightsConfirmed) &&
                      startValid &&
                      (track.vocalMode === 'Instrumental Only' ||
                        Boolean(track.language?.trim())) &&
                      (!track.isCoverSong ||
                        Boolean(track.coverLicenseConfirmed));

                    const trkHygiene = validateDspTitleStyle(track.title);
                    const trkExplicitStatus: ExplicitStatus =
                      track.explicitStatus ??
                      (track.explicit ? 'Explicit' : 'Clean');
                    const isDuplicateIsrc =
                      Boolean(track.isrc.trim()) &&
                      draftDuplicateCheck.duplicateIsrcs.some(
                        (d) =>
                          d.isrc.toLowerCase() ===
                          track.isrc.trim().toLowerCase()
                      );

                    return (
                      <div
                        key={track.id}
                        className="rounded-lg border border-[#2A303C] bg-[#121418] p-4 space-y-3"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div className="flex flex-wrap items-center gap-2 min-w-0">
                            <span className="w-6 h-6 rounded bg-[#1C2026] border border-[#2A303C] flex items-center justify-center text-xs font-mono-tabular text-[#94A3B8]">
                              {track.trackNumber}
                            </span>
                            <p className="text-xs text-[#94A3B8] font-mono-tabular truncate">
                              {track.fileName} · {track.fileSizeLabel} ·{' '}
                              {formatDuration(track.durationSec)}
                            </p>
                            {isLossless ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/35 text-[11px] font-medium text-emerald-300">
                                <CheckCircle2 className="w-3 h-3 shrink-0" />
                                <span>
                                  Lossless {track.format} • {sampleLabel}{' '}
                                  {chanLabel} • Verified
                                </span>
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-500/15 border border-amber-500/35 text-[11px] font-medium text-amber-300">
                                <AlertTriangle className="w-3 h-3 shrink-0" />
                                <span>
                                  Lossy {track.format} Rejected • Replace with
                                  WAV / FLAC / AIFF / ALAC
                                </span>
                              </span>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => removeTrack(track.id)}
                            aria-label={`Remove ${track.title}`}
                            className="text-[#94A3B8] hover:text-red-400 p-1 rounded transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>

                        {!isLossless && (
                          <div className="rounded-md border border-rose-500/35 bg-rose-500/10 px-3 py-2 text-[11px] text-rose-200 flex items-start gap-2">
                            <AlertTriangle className="w-3.5 h-3.5 text-rose-400 shrink-0 mt-0.5" />
                            <span>
                              Lossy <strong>{track.format}</strong> audio is
                              rejected for distribution. Replace with lossless{' '}
                              <strong>.WAV, .FLAC, .AIFF, or .ALAC</strong>.
                            </span>
                          </div>
                        )}

                        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                          <div className="sm:col-span-4">
                            <label className="block text-[11px] font-medium text-[#94A3B8] mb-1">
                              Track Title *
                            </label>
                            <input
                              type="text"
                              value={track.title}
                              onChange={(e) =>
                                updateTrackField(
                                  track.id,
                                  'title',
                                  e.target.value
                                )
                              }
                              placeholder="Clean Track Title (no [Explicit] tags)"
                              className="w-full rounded-md border border-[#2A303C] bg-[#1C2026] px-3 py-2 text-xs text-[#F8FAFC] focus:outline-none focus:border-[#007BFF]"
                            />
                          </div>
                          <div className="sm:col-span-3">
                            <label className="block text-[11px] font-medium text-[#94A3B8] mb-1">
                              Featured Artist(s) (optional)
                            </label>
                            <input
                              type="text"
                              value={track.featuredArtists || ''}
                              onChange={(e) =>
                                updateTrackField(
                                  track.id,
                                  'featuredArtists',
                                  e.target.value
                                )
                              }
                              placeholder="Comma-separated"
                              className="w-full rounded-md border border-[#2A303C] bg-[#1C2026] px-3 py-2 text-xs text-[#F8FAFC] focus:outline-none focus:border-[#007BFF]"
                            />
                          </div>
                          <div className="sm:col-span-3">
                            <label className="block text-[11px] font-medium text-[#94A3B8] mb-1">
                              ISRC Code
                            </label>
                            <input
                              type="text"
                              value={track.isrc}
                              disabled={autoGenerateCodes}
                              onChange={(e) =>
                                updateTrackField(
                                  track.id,
                                  'isrc',
                                  e.target.value
                                )
                              }
                              placeholder="ISRC Code"
                              className="w-full rounded-md border border-[#2A303C] bg-[#1C2026] px-3 py-2 text-xs text-[#F8FAFC] font-mono-tabular disabled:opacity-60 focus:outline-none focus:border-[#007BFF]"
                            />
                          </div>
                          <div className="sm:col-span-2">
                            <label className="block text-[11px] font-medium text-[#94A3B8] mb-1">
                              Explicit Content
                            </label>
                            <select
                              value={trkExplicitStatus}
                              onChange={(e) =>
                                handleTrackExplicitStatusChange(
                                  track.id,
                                  e.target.value as ExplicitStatus
                                )
                              }
                              className="w-full rounded-md border border-[#2A303C] bg-[#1C2026] px-2.5 py-2 text-xs font-semibold text-[#F8FAFC] focus:outline-none focus:border-[#007BFF]"
                            >
                              <option value="Clean">Clean</option>
                              <option value="Explicit">Explicit</option>
                              <option value="Not Applicable">
                                Not Applicable
                              </option>
                            </select>
                          </div>
                        </div>

                        {!trkHygiene.valid && (
                          <div className="rounded-md border border-amber-500/40 bg-amber-500/10 px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-amber-200">
                            <span>
                              DSP style-guide block: Detected{' '}
                              <strong>{trkHygiene.matchedText}</strong>.{' '}
                              {trkHygiene.errorMessage}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                updateTrackField(
                                  track.id,
                                  'title',
                                  trkHygiene.cleanedTitle
                                )
                              }
                              className="px-2.5 py-1 rounded border border-amber-400/50 bg-[#121418] hover:bg-amber-500/20 text-[11px] font-semibold text-amber-100 whitespace-nowrap shrink-0 cursor-pointer"
                            >
                              Clean Title
                            </button>
                          </div>
                        )}

                        {isDuplicateIsrc && (
                          <div className="rounded-md border border-rose-500/45 bg-rose-500/15 px-3 py-2 flex items-center gap-2 text-[11px] font-semibold text-rose-300">
                            <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                            <span>
                              Duplicate ISRC warning: &quot;{track.isrc}&quot;
                              already exists in this release or another catalog
                              release.
                            </span>
                          </div>
                        )}

                        {/* Direct Producer & Legal Songwriter Inputs (Prominent Per Track) */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label className="block text-[11px] font-medium text-[#F8FAFC] mb-1">
                              Producer(s) (Stage or Legal Name, comma-separated)
                            </label>
                            <input
                              type="text"
                              value={track.producers}
                              onChange={(e) =>
                                updateTrackField(
                                  track.id,
                                  'producers',
                                  e.target.value
                                )
                              }
                              placeholder="Type producer name(s), e.g. Producer A, Producer B"
                              className="w-full rounded-md border border-[#2A303C] bg-[#1C2026] px-3 py-2 text-xs text-[#F8FAFC] placeholder-[#64748B] focus:outline-none focus:border-[#007BFF]"
                            />
                            {track.producers.trim() && (
                              <div className="flex flex-wrap gap-1.5 mt-1.5">
                                {track.producers
                                  .split(',')
                                  .map((p) => p.trim())
                                  .filter(Boolean)
                                  .map((prodName, pIdx) => (
                                    <span
                                      key={`${track.id}-prod-${pIdx}`}
                                      className="inline-flex items-center px-2 py-0.5 rounded bg-[#007BFF]/15 border border-[#007BFF]/35 text-[10px] font-medium text-[#60A5FA]"
                                    >
                                      Prod: {prodName}
                                    </span>
                                  ))}
                              </div>
                            )}
                          </div>

                          <div>
                            <label className="block text-[11px] font-medium text-[#94A3B8] mb-1">
                              Songwriter(s) / Composer(s) (Full Legal Names)
                            </label>
                            <input
                              type="text"
                              value={track.songwriters}
                              onChange={(e) =>
                                updateTrackField(
                                  track.id,
                                  'songwriters',
                                  e.target.value
                                )
                              }
                              placeholder="Full legal name(s) required by streaming stores"
                              className="w-full rounded-md border border-[#2A303C] bg-[#1C2026] px-3 py-2 text-xs text-[#F8FAFC] placeholder-[#64748B] focus:outline-none focus:border-[#007BFF]"
                            />
                          </div>
                        </div>

                        {/* Global Rights IDs (ISWC, PRO, Publisher, IPI/CAE, ISNI) per Track */}
                        {entitlements.canSyncedLyricsAndFullCredits ? (
                          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
                            <div>
                              <label className="block text-[10px] text-[#94A3B8] mb-1">
                                ISWC (Work Code, Optional)
                              </label>
                              <input
                                type="text"
                                value={track.iswc || ''}
                                onChange={(e) =>
                                  updateTrackField(
                                    track.id,
                                    'iswc',
                                    e.target.value
                                  )
                                }
                                placeholder="T-000.000.000-0"
                                className="w-full rounded-md border border-[#2A303C] bg-[#1C2026] px-2.5 py-1.5 text-xs text-[#F8FAFC] font-mono-tabular placeholder-[#64748B] focus:outline-none focus:border-[#007BFF]"
                              />
                            </div>

                            <div>
                              <label className="block text-[10px] text-[#94A3B8] mb-1">
                                PRO / Performing Rights (Optional)
                              </label>
                              <select
                                value={track.proSociety || ''}
                                onChange={(e) => {
                                  const nextPro = e.target.value;
                                  setTracks((prev) =>
                                    prev.map((t) =>
                                      t.id === track.id
                                        ? {
                                            ...t,
                                            proSociety: nextPro,
                                            proIpiInfo: formatProSummary(
                                              nextPro,
                                              t.publisherName,
                                              t.ipiNumber,
                                              t.isniNumber
                                            ),
                                          }
                                        : t
                                    )
                                  );
                                }}
                                className="w-full rounded-md border border-[#2A303C] bg-[#1C2026] px-2.5 py-1.5 text-xs text-[#F8FAFC] focus:outline-none focus:border-[#007BFF]"
                              >
                                <option value="">Select PRO / Society...</option>
                                {PRO_SOCIETY_OPTIONS.map((opt) => (
                                  <option key={opt} value={opt}>
                                    {opt}
                                  </option>
                                ))}
                              </select>
                            </div>

                            <div>
                              <label className="block text-[10px] text-[#94A3B8] mb-1">
                                Publisher Name (Optional)
                              </label>
                              <input
                                type="text"
                                value={track.publisherName || ''}
                                onChange={(e) => {
                                  const nextPub = e.target.value;
                                  setTracks((prev) =>
                                    prev.map((t) =>
                                      t.id === track.id
                                        ? {
                                            ...t,
                                            publisherName: nextPub,
                                            proIpiInfo: formatProSummary(
                                              t.proSociety,
                                              nextPub,
                                              t.ipiNumber,
                                              t.isniNumber
                                            ),
                                          }
                                        : t
                                    )
                                  );
                                }}
                                placeholder="e.g. Sony Music Publishing"
                                className="w-full rounded-md border border-[#2A303C] bg-[#1C2026] px-2.5 py-1.5 text-xs text-[#F8FAFC] placeholder-[#64748B] focus:outline-none focus:border-[#007BFF]"
                              />
                            </div>

                            <div>
                              <label className="block text-[10px] text-[#94A3B8] mb-1">
                                IPI / CAE Number (Optional)
                              </label>
                              <input
                                type="text"
                                value={track.ipiNumber || ''}
                                onChange={(e) => {
                                  const nextIpi = e.target.value;
                                  setTracks((prev) =>
                                    prev.map((t) =>
                                      t.id === track.id
                                        ? {
                                            ...t,
                                            ipiNumber: nextIpi,
                                            proIpiInfo: formatProSummary(
                                              t.proSociety,
                                              t.publisherName,
                                              nextIpi,
                                              t.isniNumber
                                            ),
                                          }
                                        : t
                                    )
                                  );
                                }}
                                placeholder="11-digit IPI / CAE"
                                className="w-full rounded-md border border-[#2A303C] bg-[#1C2026] px-2.5 py-1.5 text-xs text-[#F8FAFC] font-mono-tabular placeholder-[#64748B] focus:outline-none focus:border-[#007BFF]"
                              />
                            </div>

                            <div>
                              <label className="block text-[10px] text-[#94A3B8] mb-1">
                                ISNI (16-digit ID, Optional)
                              </label>
                              <input
                                type="text"
                                value={track.isniNumber || ''}
                                onChange={(e) => {
                                  const nextIsni = e.target.value;
                                  setTracks((prev) =>
                                    prev.map((t) =>
                                      t.id === track.id
                                        ? {
                                            ...t,
                                            isniNumber: nextIsni,
                                            proIpiInfo: formatProSummary(
                                              t.proSociety,
                                              t.publisherName,
                                              t.ipiNumber,
                                              nextIsni
                                            ),
                                          }
                                        : t
                                    )
                                  );
                                }}
                                placeholder="0000 0001 2345 6789"
                                className="w-full rounded-md border border-[#2A303C] bg-[#1C2026] px-2.5 py-1.5 text-xs text-[#F8FAFC] font-mono-tabular placeholder-[#64748B] focus:outline-none focus:border-[#007BFF]"
                              />
                            </div>
                          </div>
                        ) : (
                          <PlanUpgradeGate
                            compact
                            requiredPlan="Pro Label"
                            featureTitle="Full DSP Credits & PRO / Publisher / ISWC"
                            description="Unlock ISWC, PRO, Publisher, IPI, and ISNI metadata on Pro Label."
                            onUpgrade={openCheckoutModal}
                          />
                        )}

                        <AudioPlayer
                          title={track.title}
                          subtitle={`${primaryArtist || 'Preview'} · ${track.format} · ${sampleLabel} ${chanLabel}`}
                          audioUrl={track.audioUrl}
                          synthSeed={track.synthSeed || track.trackNumber}
                          durationSec={track.durationSec}
                          compact
                        />

                        {/* Short-Form Clip Start-Time Picker (TikTok / Reels / Shorts) */}
                        <div className="rounded-lg border border-[#2A303C] bg-[#1C2026] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-3">
                          <div>
                            <p className="text-[11px] font-semibold text-[#F8FAFC]">
                              Short-Form Clip Start Time (TikTok / Reels / Shorts)
                            </p>
                            <p className="text-[10px] text-[#94A3B8]">
                              Pick the exact hook timestamp (MM:SS) where 30–60s social previews begin.
                            </p>
                          </div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <input
                              type="text"
                              aria-label={`Short-form clip start time for ${track.title}`}
                              value={
                                tiktokDrafts[track.id] ??
                                formatDuration(startSec)
                              }
                              onChange={(e) => {
                                const raw = e.target.value;
                                setTiktokDrafts((d) => ({
                                  ...d,
                                  [track.id]: raw,
                                }));
                                const parsed = parseMmSsToSeconds(raw);
                                if (parsed !== null) {
                                  updateTrackField(
                                    track.id,
                                    'tiktokStartSec',
                                    parsed
                                  );
                                }
                              }}
                              onBlur={() => {
                                const clamped = Math.max(
                                  0,
                                  Math.min(
                                    Math.max(0, track.durationSec - 1),
                                    track.tiktokStartSec ?? 0
                                  )
                                );
                                updateTrackField(
                                  track.id,
                                  'tiktokStartSec',
                                  clamped
                                );
                                setTiktokDrafts((d) => ({
                                  ...d,
                                  [track.id]: formatDuration(clamped),
                                }));
                              }}
                              placeholder="0:30"
                              className={`w-20 rounded-md border bg-[#121418] px-2.5 py-1.5 text-xs text-[#F8FAFC] font-mono-tabular focus:outline-none ${
                                startValid
                                  ? 'border-[#2A303C] focus:border-[#007BFF]'
                                  : 'border-red-500/70'
                              }`}
                            />
                            {[15, 30, 45, 60]
                              .filter((sec) => sec < track.durationSec)
                              .map((sec) => (
                                <button
                                  key={sec}
                                  type="button"
                                  onClick={() => {
                                    updateTrackField(
                                      track.id,
                                      'tiktokStartSec',
                                      sec
                                    );
                                    setTiktokDrafts((d) => ({
                                      ...d,
                                      [track.id]: formatDuration(sec),
                                    }));
                                  }}
                                  className={`px-2 py-1 rounded text-[10px] font-mono-tabular border cursor-pointer ${
                                    startSec === sec
                                      ? 'border-[#007BFF] bg-[#007BFF]/20 text-[#F8FAFC]'
                                      : 'border-[#2A303C] bg-[#121418] text-[#94A3B8] hover:text-[#F8FAFC]'
                                  }`}
                                >
                                  {formatDuration(sec)}
                                </button>
                              ))}
                            {!startValid && (
                              <span className="text-[10px] text-red-400">
                                Max {formatDuration(Math.max(0, track.durationSec - 1))}
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Collapsible Track Metadata & DSP Compliance Panel */}
                        <div className="pt-2 border-t border-[#2A303C] space-y-3">
                          <div className="flex flex-wrap items-center justify-between gap-3">
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedComplianceTrackId(
                                  complianceExpanded ? null : track.id
                                )
                              }
                              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#F8FAFC] hover:text-[#60A5FA] cursor-pointer"
                            >
                              <ShieldCheck className="w-3.5 h-3.5 text-[#007BFF]" />
                              <span>Track Metadata &amp; DSP Compliance</span>
                              {complianceExpanded ? (
                                <ChevronUp className="w-3.5 h-3.5 text-[#94A3B8]" />
                              ) : (
                                <ChevronDown className="w-3.5 h-3.5 text-[#94A3B8]" />
                              )}
                            </button>

                            <div className="flex items-center gap-3">
                              <span
                                className={`text-[11px] font-medium ${
                                  complianceReady
                                    ? 'text-emerald-400'
                                    : 'text-amber-400'
                                }`}
                              >
                                {complianceReady
                                  ? 'Compliance Verified'
                                  : 'Confirm Rights & Compliance'}
                              </span>

                              <button
                                type="button"
                                onClick={() =>
                                  setExpandedLyricsTrackId(
                                    lyricsExpanded ? null : track.id
                                  )
                                }
                                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#60A5FA] hover:text-[#F8FAFC] cursor-pointer"
                              >
                                <FileText className="w-3.5 h-3.5" />
                                <span>
                                  {lyricsExpanded
                                    ? 'Hide Team Credits & Lyrics'
                                    : 'Team Credits, Engineers & Lyrics (.LRC)'}
                                </span>
                              </button>
                            </div>
                          </div>

                          {complianceExpanded && (
                            <div className="rounded-lg border border-[#2A303C] bg-[#1C2026] p-4 space-y-4">
                              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                                <div>
                                  <label className="block text-[11px] font-medium text-[#94A3B8] mb-1">
                                    Track Version Tag
                                  </label>
                                  <select
                                    value={track.versionTag || 'Original'}
                                    onChange={(e) => {
                                      const nextTag = e.target
                                        .value as TrackVersionTag;
                                      updateTrackField(
                                        track.id,
                                        'versionTag',
                                        nextTag
                                      );
                                      if (nextTag === 'Instrumental') {
                                        updateTrackField(
                                          track.id,
                                          'vocalMode',
                                          'Instrumental Only'
                                        );
                                      }
                                    }}
                                    className="w-full rounded-md border border-[#2A303C] bg-[#121418] px-3 py-2 text-xs text-[#F8FAFC] focus:outline-none focus:border-[#007BFF]"
                                  >
                                    {TRACK_VERSION_TAGS.map((tag) => (
                                      <option key={tag} value={tag}>
                                        {tag}
                                      </option>
                                    ))}
                                  </select>
                                  <p className="text-[10px] text-[#64748B] mt-1">
                                    Keep version tags out of the main Track Title.
                                  </p>
                                </div>

                                <div>
                                  <label className="block text-[11px] font-medium text-[#94A3B8] mb-1">
                                    Vocal / Instrumental Flag
                                  </label>
                                  <select
                                    value={track.vocalMode || 'Contains Vocals'}
                                    onChange={(e) =>
                                      updateTrackField(
                                        track.id,
                                        'vocalMode',
                                        e.target.value as
                                          | 'Contains Vocals'
                                          | 'Instrumental Only'
                                      )
                                    }
                                    className="w-full rounded-md border border-[#2A303C] bg-[#121418] px-3 py-2 text-xs text-[#F8FAFC] focus:outline-none focus:border-[#007BFF]"
                                  >
                                    <option value="Contains Vocals">
                                      Contains Vocals
                                    </option>
                                    <option value="Instrumental Only">
                                      Instrumental Only
                                    </option>
                                  </select>
                                </div>

                                {track.vocalMode !== 'Instrumental Only' ? (
                                  <div>
                                    <label className="block text-[11px] font-medium text-[#94A3B8] mb-1">
                                      Track Language *
                                    </label>
                                    <select
                                      value={track.language || 'English'}
                                      onChange={(e) =>
                                        updateTrackField(
                                          track.id,
                                          'language',
                                          e.target.value
                                        )
                                      }
                                      className="w-full rounded-md border border-[#2A303C] bg-[#121418] px-3 py-2 text-xs text-[#F8FAFC] focus:outline-none focus:border-[#007BFF]"
                                    >
                                      {TRACK_LANGUAGES.map((lang) => (
                                        <option key={lang} value={lang}>
                                          {lang}
                                        </option>
                                      ))}
                                    </select>
                                  </div>
                                ) : (
                                  <div>
                                    <label className="block text-[11px] font-medium text-[#94A3B8] mb-1">
                                      Track Language
                                    </label>
                                    <div className="rounded-md border border-[#2A303C] bg-[#121418] px-3 py-2 text-xs text-[#64748B]">
                                      Not applicable (Instrumental)
                                    </div>
                                  </div>
                                )}
                              </div>

                              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                                <div>
                                  <label className="block text-[11px] font-medium text-[#94A3B8] mb-1">
                                    Explicit Content Status
                                  </label>
                                  <select
                                    value={trkExplicitStatus}
                                    onChange={(e) =>
                                      handleTrackExplicitStatusChange(
                                        track.id,
                                        e.target.value as ExplicitStatus
                                      )
                                    }
                                    className="w-full rounded-md border border-[#2A303C] bg-[#121418] px-3 py-2 text-xs text-[#F8FAFC] focus:outline-none focus:border-[#007BFF]"
                                  >
                                    <option value="Clean">Clean</option>
                                    <option value="Explicit">Explicit</option>
                                    <option value="Not Applicable">
                                      Not Applicable
                                    </option>
                                  </select>
                                </div>

                                <div>
                                  <label className="block text-[11px] font-medium text-[#94A3B8] mb-1">
                                    Original vs. Cover Song
                                  </label>
                                  <select
                                    value={
                                      track.isCoverSong ? 'cover' : 'original'
                                    }
                                    onChange={(e) => {
                                      const isCover =
                                        e.target.value === 'cover';
                                      updateTrackField(
                                        track.id,
                                        'isCoverSong',
                                        isCover
                                      );
                                      if (!isCover) {
                                        updateTrackField(
                                          track.id,
                                          'coverLicenseConfirmed',
                                          false
                                        );
                                      }
                                    }}
                                    className="w-full rounded-md border border-[#2A303C] bg-[#121418] px-3 py-2 text-xs text-[#F8FAFC] focus:outline-none focus:border-[#007BFF]"
                                  >
                                    <option value="original">
                                      Original Composition
                                    </option>
                                    <option value="cover">Cover Song</option>
                                  </select>
                                </div>

                                <div>
                                  <label className="block text-[11px] font-medium text-[#94A3B8] mb-1">
                                    TikTok / Reels Preview Start (MM:SS)
                                  </label>
                                  <div className="flex items-center gap-1.5">
                                    <input
                                      type="text"
                                      value={
                                        tiktokDrafts[track.id] ??
                                        formatDuration(startSec)
                                      }
                                      onChange={(e) => {
                                        const raw = e.target.value;
                                        setTiktokDrafts((d) => ({
                                          ...d,
                                          [track.id]: raw,
                                        }));
                                        const parsed = parseMmSsToSeconds(raw);
                                        if (parsed !== null) {
                                          updateTrackField(
                                            track.id,
                                            'tiktokStartSec',
                                            parsed
                                          );
                                        }
                                      }}
                                      onBlur={() => {
                                        const clamped = Math.max(
                                          0,
                                          Math.min(
                                            Math.max(0, track.durationSec - 1),
                                            track.tiktokStartSec ?? 0
                                          )
                                        );
                                        updateTrackField(
                                          track.id,
                                          'tiktokStartSec',
                                          clamped
                                        );
                                        setTiktokDrafts((d) => ({
                                          ...d,
                                          [track.id]: formatDuration(clamped),
                                        }));
                                      }}
                                      placeholder="0:30"
                                      className={`w-24 rounded-md border bg-[#121418] px-2.5 py-2 text-xs text-[#F8FAFC] font-mono-tabular focus:outline-none ${
                                        startValid
                                          ? 'border-[#2A303C] focus:border-[#007BFF]'
                                          : 'border-red-500/70'
                                      }`}
                                    />
                                    <div className="flex flex-wrap gap-1">
                                      {[15, 30, 45, 60]
                                        .filter((sec) => sec < track.durationSec)
                                        .map((sec) => (
                                          <button
                                            key={sec}
                                            type="button"
                                            onClick={() => {
                                              updateTrackField(
                                                track.id,
                                                'tiktokStartSec',
                                                sec
                                              );
                                              setTiktokDrafts((d) => ({
                                                ...d,
                                                [track.id]: formatDuration(sec),
                                              }));
                                            }}
                                            className={`px-1.5 py-1 rounded text-[10px] font-mono-tabular border cursor-pointer ${
                                              startSec === sec
                                                ? 'border-[#007BFF] bg-[#007BFF]/20 text-[#F8FAFC]'
                                                : 'border-[#2A303C] bg-[#121418] text-[#94A3B8] hover:text-[#F8FAFC]'
                                            }`}
                                          >
                                            {formatDuration(sec)}
                                          </button>
                                        ))}
                                    </div>
                                  </div>
                                  {!startValid && (
                                    <p className="text-[10px] text-red-400 mt-1">
                                      Must be under track duration (
                                      {formatDuration(track.durationSec)}).
                                    </p>
                                  )}
                                </div>
                              </div>

                              {track.isCoverSong && (
                                <label className="flex items-start gap-2.5 rounded-md border border-amber-500/35 bg-amber-500/10 p-3 cursor-pointer">
                                  <input
                                    type="checkbox"
                                    checked={Boolean(track.coverLicenseConfirmed)}
                                    onChange={(e) =>
                                      updateTrackField(
                                        track.id,
                                        'coverLicenseConfirmed',
                                        e.target.checked
                                      )
                                    }
                                    className="mt-0.5 accent-[#007BFF]"
                                  />
                                  <span className="text-xs text-[#F8FAFC] leading-relaxed">
                                    I confirm this is a cover of an existing
                                    composition and mechanical licensing rules
                                    apply *
                                  </span>
                                </label>
                              )}

                              {/* 2026 AI Transparency Disclosure */}
                              <div className="pt-3 border-t border-[#2A303C]/80 space-y-2.5">
                                <div>
                                  <label className="block text-[11px] font-medium text-[#94A3B8] mb-1">
                                    AI Transparency Disclosure (Spotify DDEX
                                    &amp; Apple Music Transparency Tags)
                                  </label>
                                  <select
                                    value={getNormalizedAiDisclosureLabel(
                                      track.aiDisclosure || releaseAiDisclosure
                                    )}
                                    onChange={(e) =>
                                      updateTrackField(
                                        track.id,
                                        'aiDisclosure',
                                        e.target.value as AiDisclosureOption
                                      )
                                    }
                                    className="w-full rounded-md border border-[#2A303C] bg-[#121418] px-3 py-2 text-xs text-[#F8FAFC] focus:outline-none focus:border-[#007BFF]"
                                  >
                                    {AI_DISCLOSURE_OPTIONS.map((opt) => (
                                      <option key={opt} value={opt}>
                                        {opt}
                                      </option>
                                    ))}
                                  </select>
                                </div>

                                <label className="flex items-start gap-2.5 rounded-md border border-[#2A303C] bg-[#121418] p-3 cursor-pointer">
                                  <input
                                    type="checkbox"
                                    checked={Boolean(track.aiRightsConfirmed)}
                                    onChange={(e) =>
                                      updateTrackField(
                                        track.id,
                                        'aiRightsConfirmed',
                                        e.target.checked
                                      )
                                    }
                                    className="mt-0.5 accent-[#007BFF]"
                                  />
                                  <span className="text-xs text-[#CBD5E1] leading-relaxed">
                                    I confirm I hold full rights to this master
                                    and composition, and no unauthorized AI
                                    voice cloning or impersonation is used. *
                                  </span>
                                </label>
                              </div>
                            </div>
                          )}

                          {lyricsExpanded && (() => {
                            const lyricsAudit = analyzeLyricsCompliance(
                              track.plainLyrics,
                              track.syncedLyrics
                            );
                            return (
                            <div className="mt-2 space-y-3 pt-3 border-t border-[#2A303C]/60">
                              {entitlements.canSyncedLyricsAndFullCredits ? (
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                  <div>
                                    <label className="block text-[11px] font-medium text-[#94A3B8] mb-1">
                                      Co-Producer / Executive Producer (optional)
                                    </label>
                                    <input
                                      type="text"
                                      value={track.coProducers || ''}
                                      onChange={(e) =>
                                        updateTrackField(
                                          track.id,
                                          'coProducers',
                                          e.target.value
                                        )
                                      }
                                      placeholder="Co-producer or executive producer names"
                                      className="w-full rounded-md border border-[#2A303C] bg-[#1C2026] px-3 py-2 text-xs text-[#F8FAFC] placeholder-[#64748B] focus:outline-none focus:border-[#007BFF]"
                                    />
                                  </div>
                                  <div>
                                    <label className="block text-[11px] font-medium text-[#94A3B8] mb-1">
                                      PRO / IPI Info (optional)
                                    </label>
                                    <input
                                      type="text"
                                      value={track.proIpiInfo || ''}
                                      onChange={(e) =>
                                        updateTrackField(
                                          track.id,
                                          'proIpiInfo',
                                          e.target.value
                                        )
                                      }
                                      placeholder="e.g. ASCAP / BMI / PRS · IPI #000000000"
                                      className="w-full rounded-md border border-[#2A303C] bg-[#1C2026] px-3 py-2 text-xs text-[#F8FAFC] placeholder-[#64748B] focus:outline-none focus:border-[#007BFF]"
                                    />
                                  </div>
                                  <div>
                                    <label className="block text-[11px] font-medium text-[#94A3B8] mb-1">
                                      Mixing Engineer (optional)
                                    </label>
                                    <input
                                      type="text"
                                      value={track.mixingEngineer || ''}
                                      onChange={(e) =>
                                        updateTrackField(
                                          track.id,
                                          'mixingEngineer',
                                          e.target.value
                                        )
                                      }
                                      placeholder="Mixing engineer credit name"
                                      className="w-full rounded-md border border-[#2A303C] bg-[#1C2026] px-3 py-2 text-xs text-[#F8FAFC] placeholder-[#64748B] focus:outline-none focus:border-[#007BFF]"
                                    />
                                  </div>
                                  <div>
                                    <label className="block text-[11px] font-medium text-[#94A3B8] mb-1">
                                      Mastering Engineer (optional)
                                    </label>
                                    <input
                                      type="text"
                                      value={track.masteringEngineer || ''}
                                      onChange={(e) =>
                                        updateTrackField(
                                          track.id,
                                          'masteringEngineer',
                                          e.target.value
                                        )
                                      }
                                      placeholder="Mastering engineer credit name"
                                      className="w-full rounded-md border border-[#2A303C] bg-[#1C2026] px-3 py-2 text-xs text-[#F8FAFC] placeholder-[#64748B] focus:outline-none focus:border-[#007BFF]"
                                    />
                                  </div>
                                </div>
                              ) : (
                                <PlanUpgradeGate
                                  compact
                                  requiredPlan="Pro Label"
                                  featureTitle="Co-Producer & Mixing/Mastering Engineer Credits"
                                  description="Add extended engineering and executive credits with Pro Label."
                                  onUpgrade={openCheckoutModal}
                                />
                              )}

                              <div className="rounded-lg border border-[#007BFF]/30 bg-[#007BFF]/8 px-3.5 py-2.5 text-[11px] text-[#CBD5E1] space-y-1">
                                <p className="font-semibold text-[#F8FAFC]">
                                  DSP Lyrics Formatting Guidelines (Spotify, Apple Music, Musixmatch)
                                </p>
                                <p>
                                  Transcribe vocals word-for-word. Do not include section labels like <span className="font-mono-tabular text-[#60A5FA]">[Verse]</span> or <span className="font-mono-tabular text-[#60A5FA]">[Chorus]</span>, artist names, or timestamps in Plain Lyrics. For Time-Synced Lyrics, start every line with strict <span className="font-mono-tabular text-[#60A5FA]">[MM:SS.xx]</span> timestamps.
                                </p>
                              </div>

                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div>
                                  <label className="block text-[11px] font-medium text-[#94A3B8] mb-1">
                                    Plain Lyrics
                                  </label>
                                  <textarea
                                    rows={4}
                                    value={track.plainLyrics}
                                    onChange={(e) =>
                                      updateTrackField(
                                        track.id,
                                        'plainLyrics',
                                        e.target.value
                                      )
                                    }
                                    placeholder="Paste plain track lyrics without [Chorus] or [Verse] labels..."
                                    className="w-full rounded-md border border-[#2A303C] bg-[#1C2026] px-3 py-2 text-xs text-[#F8FAFC] placeholder-[#64748B] focus:outline-none focus:border-[#007BFF]"
                                  />
                                  {lyricsAudit.hasSectionHeadersInPlain && (
                                    <p className="text-[10px] text-amber-300 mt-1">
                                      Remove section labels like [Verse] / [Chorus] from plain lyrics for Apple Music &amp; Spotify compliance.
                                    </p>
                                  )}
                                </div>

                                <div>
                                  <div className="flex items-center justify-between mb-1">
                                    <label className="text-[11px] font-medium text-[#94A3B8]">
                                      Time-Synced Lyrics (.LRC)
                                    </label>
                                    {entitlements.canSyncedLyricsAndFullCredits && (
                                      <label className="text-[11px] font-medium text-[#60A5FA] hover:text-[#F8FAFC] cursor-pointer">
                                        Import .LRC
                                        <input
                                          type="file"
                                          accept=".lrc,.txt"
                                          className="hidden"
                                          onChange={(e) => {
                                            if (e.target.files?.[0]) {
                                              handleLrcUpload(
                                                track.id,
                                                e.target.files[0]
                                              );
                                            }
                                          }}
                                        />
                                      </label>
                                    )}
                                  </div>
                                  {entitlements.canSyncedLyricsAndFullCredits ? (
                                    <>
                                      <textarea
                                        rows={4}
                                        value={track.syncedLyrics}
                                        onChange={(e) =>
                                          updateTrackField(
                                            track.id,
                                            'syncedLyrics',
                                            e.target.value
                                          )
                                        }
                                        placeholder="[00:12.40] First synced line..."
                                        className="w-full rounded-md border border-[#2A303C] bg-[#1C2026] px-3 py-2 text-xs text-[#F8FAFC] font-mono-tabular placeholder-[#64748B] focus:outline-none focus:border-[#007BFF]"
                                      />
                                      {lyricsAudit.lrcNonEmptyLines > 0 && (
                                        <p
                                          className={`text-[10px] font-mono-tabular mt-1 ${
                                            lyricsAudit.lrcValid
                                              ? 'text-emerald-400'
                                              : 'text-amber-300'
                                          }`}
                                        >
                                          {lyricsAudit.lrcTimestampLines}/
                                          {lyricsAudit.lrcNonEmptyLines} lines match [MM:SS.xx] timestamp format
                                        </p>
                                      )}
                                    </>
                                  ) : (
                                    <div className="rounded-md border border-[#2A303C] bg-[#1C2026]/70 p-3 space-y-2">
                                      <div className="flex items-center gap-2 text-xs font-medium text-[#F8FAFC]">
                                        <Lock className="w-3.5 h-3.5 text-[#007BFF]" />
                                        <span>Synced Lyrics (.LRC) locked</span>
                                      </div>
                                      <p className="text-[11px] text-[#94A3B8]">
                                        Plain lyrics remain included. Upgrade to Pro Label to upload .LRC time-synced lyrics for Spotify &amp; Apple Music.
                                      </p>
                                      <button
                                        type="button"
                                        onClick={() => openCheckoutModal('Pro Label')}
                                        className="text-[11px] font-semibold text-[#60A5FA] hover:text-[#F8FAFC] cursor-pointer"
                                      >
                                        Upgrade to Pro Label →
                                      </button>
                                    </div>
                                  )}
                                </div>
                              </div>
                            </div>
                            );
                          })()}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {/* STEP 3: ROYALTY SPLITS */}
        {step === 3 && (
          <div className="space-y-6">
            <div className="border-b border-[#2A303C] pb-4">
              <h2 className="text-lg font-semibold text-[#F8FAFC]">
                3. Split Royalties — Role-Based Collaborator Shares
              </h2>
              <p className="text-xs text-[#94A3B8] mt-1">
                Assign <strong>Master Recording Split %</strong> by music role
                (must equal 100%). When royalties drop to this release, funds
                automatically split and credit each collaborator&apos;s wallet.
              </p>
            </div>

            {entitlements.canRoyaltySplits ? (
              <RoleBasedSplitEditor
                splits={splits}
                onChange={setSplits}
                primaryArtistName={
                  primaryArtist || currentArtist?.name || 'Primary Artist'
                }
                primaryArtistEmail={currentArtist?.email || ''}
                releaseOwnerId={currentArtist?.id || ''}
                artists={artists}
                users={users}
                suggestedCollaborators={suggestedTrackCollaborators}
                tracks={tracks}
                onUpdateTrackIswc={(trackId, nextIswc) =>
                  updateTrackField(trackId, 'iswc', nextIswc)
                }
              />
            ) : (
              <div className="space-y-4">
                <PlanUpgradeGate
                  requiredPlan="Pro Label"
                  featureTitle="Collaborator Royalty Split Routing"
                  description="Starter Artist assigns 100% of royalties to your primary artist wallet. Upgrade to Pro Label to route automated percentage splits to producers, featured artists, and songwriters."
                  onUpgrade={openCheckoutModal}
                />
                <div className="rounded-xl border border-[#2A303C] bg-[#121418] p-4 flex items-center justify-between gap-4">
                  <div>
                    <p className="text-sm font-semibold text-[#F8FAFC]">
                      {primaryArtist || currentArtist?.name || 'Primary Artist'}
                    </p>
                    <p className="text-xs text-[#94A3B8]">
                      Primary Artist · {currentArtist?.email || 'Account Owner'}
                    </p>
                  </div>
                  <span className="text-sm font-bold font-mono-tabular text-[#10B981]">
                    100% Master Share
                  </span>
                </div>
              </div>
            )}
          </div>
        )}

        {/* STEP 4: STORES & TERRITORIES */}
        {step === 4 && (
          <div className="space-y-6">
            <div className="border-b border-[#2A303C] pb-4 flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="text-lg font-semibold text-[#F8FAFC]">
                  4. Stores &amp; Territory Rights
                </h2>
                <p className="text-xs text-[#94A3B8] mt-1">
                  Browse and select from {STORE_CATALOG.length}+ digital music
                  stores, streaming platforms, social apps, and regional
                  partners.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`px-3 py-1.5 rounded-md border text-xs font-semibold font-mono-tabular ${
                    selectedStores.length > 0
                      ? 'border-[#007BFF]/45 bg-[#007BFF]/15 text-[#60A5FA]'
                      : 'border-amber-500/45 bg-amber-500/10 text-amber-300'
                  }`}
                >
                  {selectedStores.length} / {STORE_CATALOG.length} Selected
                </span>
                <button
                  type="button"
                  onClick={() => setSelectedStores([...ALL_DSPS])}
                  className="px-3 py-1.5 rounded-md border border-[#2A303C] bg-[#121418] text-xs font-medium text-[#F8FAFC] hover:border-[#007BFF] cursor-pointer"
                >
                  Select All Stores ({STORE_CATALOG.length})
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedStores([])}
                  className="px-3 py-1.5 rounded-md border border-[#2A303C] bg-[#121418] text-xs font-medium text-[#94A3B8] hover:text-[#F8FAFC] cursor-pointer"
                >
                  Clear
                </button>
              </div>
            </div>

            {/* Search & Category Filters */}
            <div className="space-y-3">
              <div className="relative">
                <Search
                  className="w-4 h-4 text-[#94A3B8] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="text"
                  value={storeSearch}
                  onChange={(e) => setStoreSearch(e.target.value)}
                  placeholder="Search 150+ stores & platforms (e.g. Spotify, Boomplay, Beatport, QQ Music)..."
                  className="w-full rounded-lg border border-[#2A303C] bg-[#121418] pl-10 pr-9 py-2.5 text-sm text-[#F8FAFC] placeholder-[#64748B] focus:outline-none focus:border-[#007BFF]"
                />
                {storeSearch && (
                  <button
                    type="button"
                    onClick={() => setStoreSearch('')}
                    aria-label="Clear store search"
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#94A3B8] hover:text-[#F8FAFC] cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setStoreCategoryFilter('All')}
                  className={`px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
                    storeCategoryFilter === 'All'
                      ? 'border-[#007BFF] bg-[#007BFF] text-[#F8FAFC]'
                      : 'border-[#2A303C] bg-[#121418] text-[#94A3B8] hover:text-[#F8FAFC]'
                  }`}
                >
                  All ({STORE_CATALOG.length})
                </button>
                {STORE_CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setStoreCategoryFilter(cat)}
                    className={`px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
                      storeCategoryFilter === cat
                        ? 'border-[#007BFF] bg-[#007BFF] text-[#F8FAFC]'
                        : 'border-[#2A303C] bg-[#121418] text-[#94A3B8] hover:text-[#F8FAFC]'
                    }`}
                  >
                    {cat} ({storeCategoryCounts[cat]})
                  </button>
                ))}
              </div>

              {(storeSearch.trim() || storeCategoryFilter !== 'All') && (
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#94A3B8] px-1">
                  <span>
                    Showing{' '}
                    <strong className="text-[#F8FAFC]">
                      {filteredStores.length}
                    </strong>{' '}
                    platform{filteredStores.length === 1 ? '' : 's'}
                  </span>
                  {filteredStores.length > 0 && (
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={selectFilteredStores}
                        className="text-[#60A5FA] hover:text-[#F8FAFC] font-medium cursor-pointer"
                      >
                        Select Visible ({filteredStores.length})
                      </button>
                      <button
                        type="button"
                        onClick={clearFilteredStores}
                        className="text-[#94A3B8] hover:text-[#F8FAFC] cursor-pointer"
                      >
                        Deselect Visible
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>

            {filteredStores.length === 0 ? (
              <div className="rounded-xl border border-[#2A303C] bg-[#121418] p-8 text-center space-y-3">
                <p className="text-sm font-semibold text-[#F8FAFC]">
                  No stores match "{storeSearch}"
                </p>
                <p className="text-xs text-[#94A3B8]">
                  Try a different store name, region, or switch back to All
                  categories.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setStoreSearch('');
                    setStoreCategoryFilter('All');
                  }}
                  className="px-3.5 py-1.5 rounded-lg border border-[#2A303C] bg-[#1C2026] hover:border-[#007BFF] text-xs font-medium text-[#F8FAFC] cursor-pointer"
                >
                  Reset Search &amp; Filters
                </button>
              </div>
            ) : (
              <div className="max-h-[420px] overflow-y-auto pr-1 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {filteredStores.map((item) => {
                  const checked = selectedStoreSet.has(item.name);
                  return (
                    <label
                      key={item.name}
                      className={`flex items-center justify-between gap-2 rounded-lg border px-3.5 py-2.5 cursor-pointer transition-colors ${
                        checked
                          ? 'border-[#007BFF] bg-[#007BFF]/12 text-[#F8FAFC]'
                          : 'border-[#2A303C] bg-[#121418] text-[#94A3B8] hover:border-[#3A4252]'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Music
                          className={`w-4 h-4 shrink-0 ${
                            checked ? 'text-[#007BFF]' : 'text-[#64748B]'
                          }`}
                          aria-hidden="true"
                        />
                        <div className="min-w-0">
                          <span className="block text-xs sm:text-sm font-medium truncate">
                            {item.name}
                          </span>
                          <span className="block text-[10px] text-[#64748B] truncate">
                            {item.category}
                            {item.region ? ` · ${item.region}` : ''}
                          </span>
                        </div>
                      </div>
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleStore(item.name)}
                        className="w-4 h-4 accent-[#007BFF] shrink-0"
                      />
                    </label>
                  );
                })}
              </div>
            )}

            <div className="pt-6 border-t border-[#2A303C] space-y-4">
              <label className="flex items-center justify-between rounded-lg border border-[#2A303C] bg-[#121418] px-4 py-3.5 cursor-pointer">
                <div className="flex items-center gap-3">
                  <Globe className="w-5 h-5 text-[#007BFF]" aria-hidden="true" />
                  <div>
                    <span className="block text-sm font-semibold text-[#F8FAFC]">
                      Worldwide Distribution (All Supported Territories)
                    </span>
                    <span className="block text-xs text-[#94A3B8]">
                      Clears delivery across Nigeria, Ghana, South Africa,
                      Kenya, UK, US, Canada, Europe, Asia-Pacific, LATAM &amp;
                      MENA.
                    </span>
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={worldwide}
                  onChange={(e) => setWorldwide(e.target.checked)}
                  className="w-4 h-4 accent-[#007BFF]"
                />
              </label>

              {!worldwide && (
                <div className="rounded-lg border border-[#2A303C] bg-[#121418] p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#F8FAFC]">
                      Custom Territories ({selectedRegions.length} /{' '}
                      {ALL_REGIONS.length} Selected)
                    </span>
                    <div className="flex items-center gap-3 text-xs">
                      <button
                        type="button"
                        onClick={() => setSelectedRegions([...ALL_REGIONS])}
                        className="text-[#60A5FA] hover:text-[#F8FAFC] font-medium cursor-pointer"
                      >
                        Select All
                      </button>
                      <button
                        type="button"
                        onClick={() => setSelectedRegions([])}
                        className="text-[#94A3B8] hover:text-[#F8FAFC] cursor-pointer"
                      >
                        Clear
                      </button>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                    {ALL_REGIONS.map((region) => {
                      const checked = selectedRegions.includes(region);
                      return (
                        <label
                          key={region}
                          className={`flex items-center justify-between rounded-lg border px-3.5 py-2.5 text-xs font-medium cursor-pointer ${
                            checked
                              ? 'border-[#007BFF] bg-[#007BFF]/12 text-[#F8FAFC]'
                              : 'border-[#2A303C] bg-[#1C2026] text-[#94A3B8]'
                          }`}
                        >
                          <span className="truncate pr-2">{region}</span>
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleRegion(region)}
                            className="w-3.5 h-3.5 accent-[#007BFF] shrink-0"
                          />
                        </label>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* Catalog Protection & Social Monetization Controls */}
            <div className="pt-6 border-t border-[#2A303C] space-y-4">
              <div>
                <h3 className="text-sm font-semibold text-[#F8FAFC]">
                  Catalog Protection &amp; Monetization Extras
                </h3>
                <p className="text-xs text-[#94A3B8] mt-0.5">
                  Configure perpetual store preservation and YouTube Content ID
                  / social UGC monetization rights.
                </p>
              </div>

              {/* Leave a Legacy */}
              <label
                className={`flex items-start justify-between gap-4 rounded-lg border p-4 cursor-pointer transition-colors ${
                  leaveALegacy
                    ? 'border-[#007BFF] bg-[#007BFF]/12'
                    : 'border-[#2A303C] bg-[#121418]'
                }`}
              >
                <div className="flex items-start gap-3">
                  <ShieldCheck
                    className={`w-5 h-5 shrink-0 mt-0.5 ${
                      leaveALegacy ? 'text-[#007BFF]' : 'text-[#64748B]'
                    }`}
                  />
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-[#F8FAFC]">
                        Leave a Legacy (Perpetual Store Presence)
                      </span>
                      {leaveALegacy && (
                        <span className="px-2 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/35 text-[10px] font-semibold text-emerald-300">
                          Legacy Protected
                        </span>
                      )}
                    </div>
                    <span className="block text-xs text-[#94A3B8] mt-1 leading-relaxed">
                      Keep this release live in partner stores indefinitely even
                      if your annual subscription is not renewed later.
                    </span>
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={leaveALegacy}
                  onChange={(e) => setLeaveALegacy(e.target.checked)}
                  className="w-4 h-4 accent-[#007BFF] mt-1 shrink-0"
                />
              </label>

              {/* YouTube Content ID & Social Monetization */}
              <div className="rounded-lg border border-[#2A303C] bg-[#121418] p-4 space-y-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold text-[#F8FAFC]">
                      YouTube Content ID &amp; Social Monetization
                    </p>
                    <p className="text-xs text-[#94A3B8] mt-0.5">
                      Collect royalties when creators use your audio in YouTube
                      videos, Shorts, TikTok, and Instagram Reels.
                    </p>
                  </div>
                  <span
                    className={`px-2.5 py-1 rounded text-[11px] font-semibold border ${
                      entitlements.canContentIdAndTikTok && youtubeContentId
                        ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300'
                        : 'bg-[#1C2026] border-[#2A303C] text-[#94A3B8]'
                    }`}
                  >
                    {!entitlements.canContentIdAndTikTok
                      ? 'Pro Label Feature'
                      : youtubeContentId
                        ? 'Content ID Active'
                        : 'Content ID Off'}
                  </span>
                </div>

                {!entitlements.canContentIdAndTikTok && (
                  <PlanUpgradeGate
                    compact
                    requiredPlan="Pro Label"
                    featureTitle="YouTube Content ID & TikTok / Reels Monetization"
                    description="Upgrade to Pro Label to enable automated UGC claims and short-form social audio monetization."
                    onUpgrade={openCheckoutModal}
                  />
                )}

                <label
                  className={`flex items-start justify-between gap-4 rounded-md border border-[#2A303C] bg-[#1C2026] px-3.5 py-3 ${
                    entitlements.canContentIdAndTikTok
                      ? 'cursor-pointer'
                      : 'opacity-55 cursor-not-allowed'
                  }`}
                >
                  <div>
                    <span className="block text-xs font-semibold text-[#F8FAFC]">
                      Enable YouTube Content ID &amp; YouTube Shorts Monetization
                    </span>
                    <span className="block text-[11px] text-[#94A3B8] mt-0.5">
                      Automatically detects and monetizes user-generated YouTube
                      videos containing your master recording.
                    </span>
                  </div>
                  <input
                    type="checkbox"
                    checked={entitlements.canContentIdAndTikTok && youtubeContentId}
                    disabled={!entitlements.canContentIdAndTikTok}
                    onChange={(e) => setYoutubeContentId(e.target.checked)}
                    className="w-4 h-4 accent-[#007BFF] mt-0.5 shrink-0"
                  />
                </label>

                <label
                  className={`flex items-start justify-between gap-4 rounded-md border border-[#2A303C] bg-[#1C2026] px-3.5 py-3 ${
                    entitlements.canContentIdAndTikTok
                      ? 'cursor-pointer'
                      : 'opacity-55 cursor-not-allowed'
                  }`}
                >
                  <div>
                    <span className="block text-xs font-semibold text-[#F8FAFC]">
                      Enable TikTok &amp; Instagram Reels / Facebook Monetization
                    </span>
                    <span className="block text-[11px] text-[#94A3B8] mt-0.5">
                      Monetize short-form video creations across TikTok, CapCut,
                      and Meta Reels &amp; Stories.
                    </span>
                  </div>
                  <input
                    type="checkbox"
                    checked={
                      entitlements.canContentIdAndTikTok && socialMonetization
                    }
                    disabled={!entitlements.canContentIdAndTikTok}
                    onChange={(e) => setSocialMonetization(e.target.checked)}
                    className="w-4 h-4 accent-[#007BFF] mt-0.5 shrink-0"
                  />
                </label>

                <div className="rounded-md border border-amber-500/35 bg-amber-500/10 px-3.5 py-2.5 flex items-start gap-2.5 text-[11px] text-amber-200 leading-relaxed">
                  <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                  <span>
                    <strong>Eligibility Reminder:</strong> Do not enable
                    YouTube Content ID if this release uses non-exclusive lease
                    beats, royalty-free sample packs, or public-domain /
                    Creative Commons audio that could trigger claims on other
                    creators.
                  </span>
                </div>
              </div>

              {/* Sync Licensing Representation Opt-In */}
              <label
                className={`flex items-start justify-between gap-4 rounded-lg border p-4 cursor-pointer transition-colors ${
                  syncLicensing
                    ? 'border-[#007BFF] bg-[#007BFF]/12'
                    : 'border-[#2A303C] bg-[#121418]'
                }`}
              >
                <div className="flex items-start gap-3">
                  <Music
                    className={`w-5 h-5 shrink-0 mt-0.5 ${
                      syncLicensing ? 'text-[#007BFF]' : 'text-[#64748B]'
                    }`}
                  />
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-[#F8FAFC]">
                        Sync Licensing Representation (TV, Film, Games &amp; Commercials)
                      </span>
                      {syncLicensing && (
                        <span className="px-2 py-0.5 rounded bg-[#007BFF]/15 border border-[#007BFF]/35 text-[10px] font-semibold text-[#60A5FA]">
                          Sync Licensing Enabled
                        </span>
                      )}
                    </div>
                    <span className="block text-xs text-[#94A3B8] mt-1 leading-relaxed">
                      Opt in to make your cleared master and publishing details eligible for television, film, video game, and brand commercial sync placements.
                    </span>
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={syncLicensing}
                  onChange={(e) => setSyncLicensing(e.target.checked)}
                  className="w-4 h-4 accent-[#007BFF] mt-1 shrink-0"
                />
              </label>
            </div>
          </div>
        )}

        {/* STEP 5: REVIEW & SUBMIT (WITH PLAN GATING) */}
        {step === 5 && (
          <div className="space-y-6">
            <div className="border-b border-[#2A303C] pb-4">
              <h2 className="text-lg font-semibold text-[#F8FAFC]">
                5. Final Release Review & Submission
              </h2>
              <p className="text-xs text-[#94A3B8] mt-1">
                Verify metadata, track credits, royalty splits, and subscription
                status before submitting.
              </p>
            </div>

            {/* Plan Status Gate Banner */}
            {!isPlanActive ? (
              <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-5 space-y-4">
                <div className="flex items-start gap-3">
                  <Lock className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
                  <div>
                    <h3 className="text-sm font-bold text-[#F8FAFC]">
                      Active Distribution Plan Required to Submit
                    </h3>
                    <p className="text-xs text-[#CBD5E1] mt-1 leading-relaxed">
                      Your account does not have an active plan yet. Select a
                      plan below to pay via Paystack or Stripe and unlock
                      distribution immediately—your release details stay saved.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {PLAN_DEFINITIONS.map((p) => (
                    <button
                      key={p.tier}
                      type="button"
                      onClick={() => openCheckoutModal(p.tier)}
                      className="rounded-lg border border-[#2A303C] bg-[#121418] hover:border-[#007BFF] p-3 text-left transition-colors cursor-pointer"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-[#F8FAFC]">
                          {p.tier}
                        </span>
                        <CreditCard className="w-3.5 h-3.5 text-[#007BFF]" />
                      </div>
                      <p className="text-sm font-bold text-[#60A5FA] font-mono-tabular mt-1">
                        {formatPlanPrice(p.priceUsd, currency)}/yr
                      </p>
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="rounded-lg border border-emerald-500/35 bg-emerald-500/10 px-4 py-3 flex items-center gap-2.5 text-xs text-emerald-300">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>
                  Active Plan Verified: <strong>{currentArtist?.plan}</strong> ·
                  Ready to submit for moderation.
                </span>
              </div>
            )}

            <ReleaseLifecycleTracker
              status="Draft"
              totalStoreCount={selectedStores.length}
            />

            {/* Preflight Advisories & Identifier Conflict Warnings */}
            {(draftDuplicateCheck.hasAnyDuplicate ||
              !titleHygiene.valid ||
              tracks.some((t) => !validateDspTitleStyle(t.title).valid) ||
              tracks.some(
                (t) =>
                  !(
                    t.isLossless ??
                    (t.format === 'WAV' ||
                      t.format === 'FLAC' ||
                      t.format === 'AIFF')
                  )
              )) && (
              <div className="space-y-2.5">
                {draftDuplicateCheck.hasAnyDuplicate && (
                  <div className="rounded-lg border border-rose-500/45 bg-rose-500/15 px-4 py-3 text-xs text-rose-200 space-y-1">
                    <div className="flex items-center gap-2 font-semibold text-rose-300">
                      <AlertTriangle className="w-4 h-4 shrink-0" />
                      <span>Duplicate UPC / ISRC Conflict Warning</span>
                    </div>
                    {draftDuplicateCheck.hasDuplicateUpc && (
                      <p className="text-[11px]">
                        UPC &quot;{upc.trim()}&quot; conflicts with existing
                        release(s):{' '}
                        {draftDuplicateCheck.duplicateUpcReleases
                          .map((relTitle) => `"${relTitle}"`)
                          .join(', ')}
                        .
                      </p>
                    )}
                    {draftDuplicateCheck.duplicateIsrcs.map((item, idx) => (
                      <p
                        key={`${item.trackNumber}-${item.isrc}-${idx}`}
                        className="text-[11px]"
                      >
                        Track {item.trackNumber} ISRC &quot;{item.isrc}&quot;:{' '}
                        {item.conflictLabel}.
                      </p>
                    ))}
                  </div>
                )}

                {(!titleHygiene.valid ||
                  tracks.some(
                    (t) => !validateDspTitleStyle(t.title).valid
                  )) && (
                  <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-xs text-amber-200 flex items-start gap-2.5">
                    <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                    <span>
                      Title hygiene advisory: One or more titles contain
                      tacked-on &quot;[Explicit]&quot;/&quot;[Clean]&quot; or
                      &quot;feat./ft.&quot; tags. Clean titles in Step 1 or Step
                      2 before submitting.
                    </span>
                  </div>
                )}

                {tracks.some(
                  (t) => !isLosslessTrackFormat(t.format, t.isLossless)
                ) && (
                  <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-xs text-rose-200 flex items-start gap-2.5">
                    <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                    <span>
                      Lossy audio detected: Replace compressed tracks in Step 2
                      with lossless <strong>WAV</strong>, <strong>FLAC</strong>,{' '}
                      <strong>AIFF</strong>, or <strong>ALAC</strong> masters
                      before delivery.
                    </span>
                  </div>
                )}
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
              <div className="md:col-span-4">
                <div className="aspect-square rounded-xl border border-[#2A303C] bg-[#121418] overflow-hidden">
                  <img
                    src={coverArtUrl}
                    alt={`${title} artwork preview`}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
                <p className="text-xs text-emerald-400 font-mono-tabular mt-2">
                  {coverDimensions} • Verified
                </p>
              </div>

              <div className="md:col-span-8 space-y-5">
                <div>
                  <p className="text-xs text-[#60A5FA] font-medium">
                    {releaseType} · {releaseVersion} · {metadataLanguage} ·{' '}
                    {genre}
                    {secondaryGenre ? ` (${secondaryGenre})` : ''} ·{' '}
                    {effectiveReleaseExplicitStatus}
                  </p>
                  <h3 className="text-2xl font-bold text-[#F8FAFC] mt-1">
                    {title}
                  </h3>
                  <div className="flex flex-wrap items-center gap-2 mt-2">
                    {leaveALegacy && (
                      <span className="px-2 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/35 text-[11px] font-semibold text-emerald-300">
                        Legacy Protected
                      </span>
                    )}
                    <span
                      className={`px-2 py-0.5 rounded border text-[11px] font-semibold ${
                        youtubeContentId
                          ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300'
                          : 'bg-[#121418] border-[#2A303C] text-[#94A3B8]'
                      }`}
                    >
                      {youtubeContentId ? 'Content ID Active' : 'Content ID Off'}
                    </span>
                    {socialMonetization && (
                      <span className="px-2 py-0.5 rounded bg-[#007BFF]/15 border border-[#007BFF]/35 text-[11px] font-semibold text-[#60A5FA]">
                        TikTok &amp; Reels Monetization On
                      </span>
                    )}
                    {syncLicensing && (
                      <span className="px-2 py-0.5 rounded bg-[#007BFF]/15 border border-[#007BFF]/35 text-[11px] font-semibold text-[#60A5FA]">
                        Sync Licensing Opt-In
                      </span>
                    )}
                    <span className="px-2 py-0.5 rounded bg-[#121418] border border-[#2A303C] text-[11px] text-[#CBD5E1]">
                      Audio AI: {releaseAiDisclosure}
                    </span>
                    <span className="px-2 py-0.5 rounded bg-[#121418] border border-[#2A303C] text-[11px] text-[#CBD5E1]">
                      Artwork: {artworkAiDisclosure}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded border text-[11px] font-semibold ${
                        aiTrainingOptIn
                          ? 'bg-amber-500/15 border-amber-500/35 text-amber-300'
                          : 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300'
                      }`}
                    >
                      AI Training: {aiTrainingOptIn ? 'Opted In' : 'Opted Out'}
                    </span>
                  </div>
                  <p className="text-sm text-[#94A3B8] mt-1.5">
                    {primaryArtist}
                    {featuredArtists ? ` feat. ${featuredArtists}` : ''}
                  </p>
                  {contributors.some((c) => c.name.trim()) && (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {contributors
                        .filter((c) => c.name.trim())
                        .map((c) => (
                          <span
                            key={c.id}
                            className="px-2 py-0.5 rounded border border-[#2A303C] bg-[#121418] text-[11px] text-[#CBD5E1]"
                          >
                            {c.name.trim()} ({c.role})
                          </span>
                        ))}
                    </div>
                  )}
                  <div className="mt-2 space-y-1.5">
                    <p className="text-[11px] text-[#94A3B8]">
                      Artist Profile:{' '}
                      <span className="text-[#F8FAFC] font-medium">
                        {selectedProfile
                          ? selectedProfile.stageName
                          : `${primaryArtist} (Auto-Mapped)`}
                      </span>
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {STORE_MAPPING_PLATFORMS.filter((p) => p.isCoreDsp).map(
                        (plat) => {
                          const state =
                            step1MappingResolution.perStore[plat.key];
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
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 py-4 border-y border-[#2A303C]">
                  <div>
                    <p className="text-[11px] text-[#94A3B8]">Primary Genre</p>
                    <p className="text-sm font-medium text-[#F8FAFC] mt-0.5">
                      {genre}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-[#94A3B8]">
                      Secondary / Sub-Genre
                    </p>
                    <p className="text-sm font-medium text-[#F8FAFC] mt-0.5">
                      {secondaryGenre.trim() || 'None / Not Applicable'}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-[#94A3B8]">
                      Record Label / Imprint
                    </p>
                    <p className="text-sm font-medium text-[#F8FAFC] mt-0.5">
                      {recordLabel}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-[#94A3B8]">
                      ℗ Line (Master)
                    </p>
                    <p className="text-xs font-medium text-[#F8FAFC] mt-0.5">
                      {pLine}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-[#94A3B8]">
                      © Line (Composition)
                    </p>
                    <p className="text-xs font-medium text-[#F8FAFC] mt-0.5">
                      {cLine}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-[#94A3B8]">
                      Schedule &amp; Release Date
                    </p>
                    <p className="text-xs font-medium text-[#F8FAFC] font-mono-tabular mt-0.5">
                      {releaseTiming === 'ASAP'
                        ? `ASAP (1–3 Bus. Days)`
                        : `${releaseDate} · ${releaseTime} (${releaseTimezone})`}
                      {releaseTiming === 'Scheduled' && preSaveDate
                        ? ` · Pre-Save: ${preSaveDate}`
                        : ''}
                    </p>
                    {previouslyReleased && originalReleaseDate && (
                      <p className="text-[11px] text-[#94A3B8] font-mono-tabular mt-0.5">
                        Orig. Release: {originalReleaseDate}
                      </p>
                    )}
                  </div>
                  <div>
                    <p className="text-[11px] text-[#94A3B8]">UPC Barcode</p>
                    <p className="text-sm font-medium text-[#F8FAFC] font-mono-tabular mt-0.5">
                      {upc}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-[#94A3B8]">Royalty Splits</p>
                    <p className="text-sm font-medium text-[#F8FAFC] font-mono-tabular mt-0.5">
                      {splits.length} Payee(s) · 100%
                    </p>
                  </div>
                </div>

                {(focusTrackName.trim() ||
                  editorialMood.trim() ||
                  editorialNotes.trim()) && (
                  <div className="rounded-lg border border-[#2A303C] bg-[#121418] p-3.5 space-y-1.5">
                    <p className="text-xs font-semibold text-[#F8FAFC]">
                      Editorial &amp; Focus Track Pitching Notes
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-[#CBD5E1]">
                      {focusTrackName.trim() && (
                        <p>
                          <span className="text-[#94A3B8]">Focus Track: </span>
                          {focusTrackName.trim()}
                        </p>
                      )}
                      {editorialMood.trim() && (
                        <p>
                          <span className="text-[#94A3B8]">Mood / Vibe: </span>
                          {editorialMood.trim()}
                        </p>
                      )}
                    </div>
                    {editorialNotes.trim() && (
                      <p className="text-xs text-[#94A3B8]">
                        {editorialNotes.trim()}
                      </p>
                    )}
                  </div>
                )}

                <div className="rounded-lg border border-[#2A303C] bg-[#121418] p-3.5 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-semibold text-[#F8FAFC]">
                      Stores &amp; Territories ({selectedStores.length} /{' '}
                      {STORE_CATALOG.length} Stores)
                    </p>
                    <span className="text-[11px] font-medium text-[#60A5FA]">
                      {worldwide
                        ? 'Worldwide (All Territories)'
                        : `${selectedRegions.length} Custom Region${selectedRegions.length === 1 ? '' : 's'}`}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#94A3B8]">
                    <span className="text-[#CBD5E1] font-medium">
                      Territories:{' '}
                    </span>
                    {worldwide
                      ? 'Worldwide Distribution (All Supported Territories)'
                      : selectedRegions.join(', ')}
                  </p>
                  <p className="text-xs text-[#CBD5E1] leading-relaxed">
                    {selectedStores.slice(0, 12).join(' · ')}
                    {selectedStores.length > 12
                      ? ` · + ${selectedStores.length - 12} more partner platforms`
                      : ''}
                  </p>
                  {selectedStores.length > 12 && (
                    <div>
                      <button
                        type="button"
                        onClick={() => setShowAllReviewStores((prev) => !prev)}
                        className="text-[11px] font-medium text-[#60A5FA] hover:text-[#F8FAFC] cursor-pointer"
                      >
                        {showAllReviewStores
                          ? 'Hide full store list'
                          : `View all ${selectedStores.length} selected stores`}
                      </button>
                      {showAllReviewStores && (
                        <div className="mt-2 max-h-40 overflow-y-auto rounded-md border border-[#2A303C] bg-[#1C2026] p-2.5 text-[11px] text-[#CBD5E1] leading-relaxed">
                          {selectedStores.join(' · ')}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Full Royalty Split Breakdown */}
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                    <p className="text-xs font-medium text-[#94A3B8]">
                      Collaborator Royalty Splits ({splits.length})
                    </p>
                    <span className="text-[11px] text-emerald-400 font-mono-tabular">
                      Master Total: {totalSplitPct}%
                      {totalCompositionPct > 0
                        ? ` · Composition Total: ${totalCompositionPct}%`
                        : ''}
                    </span>
                  </div>
                  <div className="rounded-lg border border-[#2A303C] bg-[#121418] divide-y divide-[#2A303C]">
                    {splits.map((sp) => {
                      const proLine = formatProSummary(
                        sp.proSociety,
                        sp.publisherName,
                        sp.ipiNumber,
                        sp.isniNumber
                      );
                      return (
                        <div
                          key={sp.id}
                          className="px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 text-xs"
                        >
                          <div className="min-w-0">
                            <span className="font-semibold text-[#F8FAFC]">
                              {sp.name}
                            </span>{' '}
                            <span className="text-[#94A3B8]">
                              ({sp.role})
                              {sp.email ? ` · ${sp.email}` : ''}
                            </span>
                            {proLine && (
                              <span className="block text-[10px] text-[#60A5FA] mt-0.5">
                                {proLine}
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-3 font-mono-tabular shrink-0">
                            <span className="text-[#60A5FA] font-semibold">
                              Master: {sp.percentage}%
                            </span>
                            {(sp.compositionPercentage ?? 0) > 0 && (
                              <span className="text-emerald-400 font-semibold">
                                Comp: {sp.compositionPercentage}%
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <p className="text-xs font-medium text-[#94A3B8] mb-2">
                    Master Tracklist, Credits &amp; Compliance Summary (
                    {tracks.length})
                  </p>
                  <div className="space-y-3">
                    {tracks.map((t) => {
                      const isLossless = isLosslessTrackFormat(
                        t.format,
                        t.isLossless
                      );
                      const sampleLabel = formatSampleRate(t.sampleRateHz);
                      const chanLabel = formatChannelLabel(t.channels);
                      return (
                        <div
                          key={t.id}
                          className="rounded-lg border border-[#2A303C] bg-[#121418] p-3 space-y-2.5"
                        >
                          <AudioPlayer
                            title={`${t.trackNumber}. ${t.title}${
                              t.versionTag && t.versionTag !== 'Original'
                                ? ` (${t.versionTag})`
                                : ''
                            }`}
                            subtitle={`ISRC: ${t.isrc}${t.iswc ? ` · ISWC: ${t.iswc}` : ''} · ${t.format} · ${sampleLabel} ${chanLabel}`}
                            audioUrl={t.audioUrl}
                            synthSeed={t.synthSeed || t.trackNumber}
                            durationSec={t.durationSec}
                            compact
                          />

                          {/* Producer & Production Team Credits */}
                          {(t.featuredArtists ||
                            t.producers ||
                            t.coProducers ||
                            t.mixingEngineer ||
                            t.masteringEngineer ||
                            t.songwriters ||
                            t.proIpiInfo) && (
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1 text-[11px] text-[#94A3B8] pt-1 border-t border-[#2A303C]/60">
                              {t.featuredArtists && (
                                <p>
                                  <span className="text-[#CBD5E1] font-medium">
                                    Featured:{' '}
                                  </span>
                                  {t.featuredArtists}
                                </p>
                              )}
                              {t.producers && (
                                <p>
                                  <span className="text-[#CBD5E1] font-medium">
                                    Producer(s):{' '}
                                  </span>
                                  {t.producers}
                                </p>
                              )}
                              {t.coProducers && (
                                <p>
                                  <span className="text-[#CBD5E1] font-medium">
                                    Co-Prod / Exec:{' '}
                                  </span>
                                  {t.coProducers}
                                </p>
                              )}
                              {t.mixingEngineer && (
                                <p>
                                  <span className="text-[#CBD5E1] font-medium">
                                    Mixing:{' '}
                                  </span>
                                  {t.mixingEngineer}
                                </p>
                              )}
                              {t.masteringEngineer && (
                                <p>
                                  <span className="text-[#CBD5E1] font-medium">
                                    Mastering:{' '}
                                  </span>
                                  {t.masteringEngineer}
                                </p>
                              )}
                              {t.songwriters && (
                                <p>
                                  <span className="text-[#CBD5E1] font-medium">
                                    Songwriter(s):{' '}
                                  </span>
                                  {t.songwriters}
                                </p>
                              )}
                              {t.proIpiInfo && (
                                <p>
                                  <span className="text-[#CBD5E1] font-medium">
                                    PRO / IPI / ISNI:{' '}
                                  </span>
                                  {t.proIpiInfo}
                                </p>
                              )}
                            </div>
                          )}

                          <div className="flex flex-wrap items-center gap-2 text-[11px]">
                            <span
                              className={`px-2 py-0.5 rounded border ${
                                isLossless
                                  ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300'
                                  : 'bg-amber-500/15 border-amber-500/35 text-amber-300'
                              }`}
                            >
                              {isLossless
                                ? `Lossless ${t.format} • ${sampleLabel} ${chanLabel}`
                                : `Lossy ${t.format} • ${sampleLabel} ${chanLabel}`}
                            </span>
                            <span className="px-2 py-0.5 rounded bg-[#1C2026] border border-[#2A303C] text-[#CBD5E1]">
                              Version: {t.versionTag || 'Original'}
                            </span>
                            <span className="px-2 py-0.5 rounded bg-[#1C2026] border border-[#2A303C] text-[#CBD5E1]">
                              {t.vocalMode === 'Instrumental Only'
                                ? 'Instrumental Only'
                                : `Vocals (${t.language || 'English'})`}
                            </span>
                            <span className="px-2 py-0.5 rounded bg-[#1C2026] border border-[#2A303C] text-[#CBD5E1]">
                              {t.explicitStatus ??
                                (t.explicit ? 'Explicit' : 'Clean')}
                            </span>
                            <span className="px-2 py-0.5 rounded bg-[#1C2026] border border-[#2A303C] text-[#CBD5E1]">
                              {t.isCoverSong
                                ? 'Cover Song (Licensed)'
                                : 'Original Composition'}
                            </span>
                            <span className="px-2 py-0.5 rounded bg-[#1C2026] border border-[#2A303C] text-[#60A5FA] font-mono-tabular">
                              Clip Start: {formatDuration(t.tiktokStartSec ?? 0)}
                            </span>
                            {(t.plainLyrics?.trim() || t.syncedLyrics?.trim()) && (
                              <span className="px-2 py-0.5 rounded bg-[#1C2026] border border-[#2A303C] text-[#60A5FA]">
                                {t.syncedLyrics?.trim()
                                  ? 'Synced .LRC Lyrics'
                                  : 'Plain Lyrics'}
                              </span>
                            )}
                            <span className="px-2 py-0.5 rounded bg-[#1C2026] border border-[#2A303C] text-emerald-300">
                              AI: {getNormalizedAiDisclosureLabel(t.aiDisclosure || releaseAiDisclosure)}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Grounded Bottom Bar ("Basement") */}
        <div className="mt-8 pt-5 border-t border-[#2A303C] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="text-xs font-semibold text-[#F8FAFC] font-mono-tabular">
              Step {step} of 5 •{' '}
              <span className="text-[#60A5FA] font-sans">
                {STEPS.find((s) => s.id === step)?.fullLabel || 'Release Setup'}
              </span>
            </p>
            <p
              className={`text-[11px] flex items-center gap-1.5 ${
                currentStepValidation.valid
                  ? 'text-emerald-400'
                  : 'text-amber-300'
              }`}
            >
              {currentStepValidation.valid ? (
                <>
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                  <span>{currentStepValidation.readyLabel}</span>
                </>
              ) : (
                <>
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    Missing: {currentStepValidation.missing.join(', ')}
                  </span>
                </>
              )}
            </p>
          </div>

          <div className="flex items-center justify-end gap-3 shrink-0">
            {step > 1 && (
              <button
                type="button"
                onClick={() => setStep((s) => s - 1)}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-[#2A303C] bg-[#121418] hover:bg-[#242932] text-sm font-medium text-[#F8FAFC] transition-colors cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Previous</span>
              </button>
            )}

            {step < 5 ? (
              <button
                type="button"
                onClick={() => goToStep(step + 1)}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#007BFF] hover:bg-[#0056D2] text-sm font-semibold text-[#F8FAFC] transition-colors cursor-pointer"
              >
                <span>Continue</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={handleSubmit}
                className="inline-flex items-center gap-2 px-6 py-2.5 rounded-lg bg-[#007BFF] hover:bg-[#0056D2] text-sm font-semibold text-[#F8FAFC] shadow-[0_0_20px_rgba(0,123,255,0.35)] transition-all cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>
                  {isPlanActive
                    ? 'Submit for Distribution'
                    : 'Activate Plan & Submit'}
                </span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Plan Gating Prompt Modal if triggered via button */}
      {planGatePromptOpen && !isPlanActive && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
          onClick={() => setPlanGatePromptOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-xl border border-[#2A303C] bg-[#1C2026] p-6 shadow-2xl space-y-4"
          >
            <h3 className="text-lg font-bold text-[#F8FAFC]">
              Select a Distribution Plan to Submit
            </h3>
            <p className="text-xs text-[#94A3B8] leading-relaxed">
              Choose an annual plan below to complete payment via Paystack or
              Stripe. Your release "{title || 'Untitled'}" remains ready to
              submit right after payment.
            </p>
            <div className="space-y-2.5">
              {PLAN_DEFINITIONS.map((p) => (
                <button
                  key={p.tier}
                  type="button"
                  onClick={() => {
                    setPlanGatePromptOpen(false);
                    openCheckoutModal(p.tier);
                  }}
                  className="w-full flex items-center justify-between rounded-lg border border-[#2A303C] bg-[#121418] hover:border-[#007BFF] px-4 py-3 text-left transition-colors cursor-pointer"
                >
                  <div>
                    <p className="text-sm font-bold text-[#F8FAFC]">{p.tier}</p>
                    <p className="text-xs text-[#94A3B8]">{p.audience}</p>
                  </div>
                  <span className="text-sm font-bold text-[#60A5FA] font-mono-tabular">
                    {formatPlanPrice(p.priceUsd, currency)}/yr →
                  </span>
                </button>
              ))}
            </div>
            <div className="pt-2 flex justify-end">
              <button
                type="button"
                onClick={() => setPlanGatePromptOpen(false)}
                className="px-4 py-2 rounded-lg border border-[#2A303C] bg-[#121418] text-xs font-medium text-[#94A3B8] hover:text-[#F8FAFC] cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
