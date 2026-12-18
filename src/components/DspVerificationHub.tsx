import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  BadgeCheck,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Link2,
  Music,
  Search,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { DspVerificationPlatform, DspVerificationStatus } from '../types';
import { normalizeDspStatus, sanitizeExternalUrl } from '../utils/currency';
import {
  getMappingBadgeClass,
  resolveArtistStoreMappings,
} from '../utils/profileMapping';

function extractSpotifyArtistId(input: string): string | null {
  const raw = input.trim();
  if (!raw) return null;
  const uriMatch = raw.match(/^spotify:artist:([A-Za-z0-9]{15,30})$/);
  if (uriMatch) return uriMatch[1];
  const urlMatch = raw.match(/open\.spotify\.com\/artist\/([A-Za-z0-9]{15,30})/i);
  if (urlMatch) return urlMatch[1];
  if (/^[A-Za-z0-9]{22}$/.test(raw)) return raw;
  return null;
}

const CLAIM_STATUS_OPTIONS: DspVerificationStatus[] = [
  'Not Started',
  'Claim Submitted',
  'Verified / Connected',
];

const STATUS_STYLE: Record<DspVerificationStatus, string> = {
  'Not Started': 'border-[#2A303C] bg-[#121418] text-[#94A3B8]',
  'Claim Submitted': 'border-amber-500/40 bg-amber-500/15 text-amber-300',
  'Verified / Connected':
    'border-emerald-500/40 bg-emerald-500/15 text-emerald-300',
};

export const DspVerificationHub: React.FC = () => {
  const {
    currentArtist,
    artistProfiles,
    releases,
    setArtistTab,
    updateArtistProfileItem,
    setArtistDspClaimStatus,
    saveDspMappingNote,
    openClaimProfileModal,
    addToast,
  } = useStore();

  const myProfiles = useMemo(
    () =>
      currentArtist
        ? artistProfiles.filter((p) => p.ownerUserId === currentArtist.id)
        : [],
    [artistProfiles, currentArtist]
  );

  const [selectedProfileId, setSelectedProfileId] = useState(
    myProfiles[0]?.id || ''
  );
  const [spotifyLookupInput, setSpotifyLookupInput] = useState('');
  const [appleInput, setAppleInput] = useState('');
  const [audiomackInput, setAudiomackInput] = useState('');
  const [boomplayInput, setBoomplayInput] = useState('');
  const [mappingNoteInput, setMappingNoteInput] = useState('');
  const [selectedReleaseId, setSelectedReleaseId] = useState('');
  const [selectedTrackId, setSelectedTrackId] = useState('');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  useEffect(() => {
    if (
      myProfiles.length > 0 &&
      !myProfiles.some((p) => p.id === selectedProfileId)
    ) {
      setSelectedProfileId(myProfiles[0].id);
    }
  }, [myProfiles, selectedProfileId]);

  const activeProfile = myProfiles.find((p) => p.id === selectedProfileId) || null;

  useEffect(() => {
    if (!activeProfile) return;
    setSpotifyLookupInput(activeProfile.spotifyUrl || '');
    setAppleInput(activeProfile.appleMusicUrl || '');
    setAudiomackInput(activeProfile.audiomackUrl || '');
    setBoomplayInput(activeProfile.boomplayUrl || '');
    setMappingNoteInput(activeProfile.dspVerification?.mappingNote || '');
  }, [activeProfile?.id]);

  const myReleases = useMemo(() => {
    if (!currentArtist) return [];
    return releases.filter((r) => r.artistId === currentArtist.id);
  }, [releases, currentArtist]);

  const activeProfileMapping = useMemo(() => {
    if (!activeProfile) return null;
    return resolveArtistStoreMappings({
      artistName: activeProfile.stageName,
      links: activeProfile,
      workspaceProfiles: myProfiles,
      workspaceReleases: myReleases,
      excludeProfileId: activeProfile.id,
      includeTargetProfileId: activeProfile.id,
      disambiguateSeparate: activeProfile.disambiguateSeparate,
    });
  }, [activeProfile, myProfiles, myReleases]);

  const getStoreMappingState = (platform: DspVerificationPlatform) =>
    activeProfile?.storeMappingModes?.[platform] ||
    activeProfileMapping?.perStore[platform];

  const profileReleases = useMemo(() => {
    if (!activeProfile) return [];
    const matched = myReleases.filter(
      (r) =>
        r.artistProfileId === activeProfile.id ||
        r.primaryArtist.toLowerCase() === activeProfile.stageName.toLowerCase()
    );
    return matched.length > 0 ? matched : myReleases;
  }, [myReleases, activeProfile]);

  useEffect(() => {
    if (profileReleases.length === 0) {
      setSelectedReleaseId('');
      setSelectedTrackId('');
      return;
    }
    if (!profileReleases.some((r) => r.id === selectedReleaseId)) {
      const firstRel = profileReleases[0];
      setSelectedReleaseId(firstRel.id);
      setSelectedTrackId(firstRel.tracks[0]?.id || '');
    }
  }, [profileReleases, selectedReleaseId]);

  const activeClaimRelease =
    profileReleases.find((r) => r.id === selectedReleaseId) || null;

  useEffect(() => {
    if (!activeClaimRelease) {
      setSelectedTrackId('');
      return;
    }
    if (!activeClaimRelease.tracks.some((t) => t.id === selectedTrackId)) {
      setSelectedTrackId(activeClaimRelease.tracks[0]?.id || '');
    }
  }, [activeClaimRelease, selectedTrackId]);

  const activeClaimTrack =
    activeClaimRelease?.tracks.find((t) => t.id === selectedTrackId) ||
    activeClaimRelease?.tracks[0] ||
    null;

  const spotifyId = extractSpotifyArtistId(spotifyLookupInput);
  const spotifyUri = spotifyId ? `spotify:artist:${spotifyId}` : '';
  const spotifyWebUrl = spotifyId
    ? `https://open.spotify.com/artist/${spotifyId}`
    : sanitizeExternalUrl(spotifyLookupInput);

  const savedAppleUrl = activeProfile?.appleMusicUrl || appleInput.trim();
  const savedAudiomackUrl =
    activeProfile?.audiomackUrl || audiomackInput.trim();
  const savedBoomplayUrl = activeProfile?.boomplayUrl || boomplayInput.trim();

  const handleSavePlatformLink = (
    platform: DspVerificationPlatform,
    rawValue: string
  ) => {
    if (!activeProfile) return;
    const trimmed = rawValue.trim();
    if (!trimmed) {
      addToast({
        title: 'Enter a Profile Link or ID',
        description: 'Paste your artist URL, URI, or handle before saving.',
        variant: 'warning',
      });
      return;
    }

    if (platform === 'spotify') {
      const id = extractSpotifyArtistId(trimmed);
      const normalized = id ? `https://open.spotify.com/artist/${id}` : trimmed;
      updateArtistProfileItem(activeProfile.id, { spotifyUrl: normalized });
      setSpotifyLookupInput(normalized);
    } else if (platform === 'appleMusic') {
      const normalized = /^\d{5,15}$/.test(trimmed)
        ? `https://music.apple.com/artist/${trimmed}`
        : trimmed;
      updateArtistProfileItem(activeProfile.id, { appleMusicUrl: normalized });
      setAppleInput(normalized);
    } else if (platform === 'audiomack') {
      const normalized = trimmed.startsWith('http')
        ? trimmed
        : `https://audiomack.com/${trimmed.replace(/^@/, '')}`;
      updateArtistProfileItem(activeProfile.id, { audiomackUrl: normalized });
      setAudiomackInput(normalized);
    } else {
      const normalized = /^\d{3,15}$/.test(trimmed)
        ? `https://www.boomplay.com/artists/${trimmed}`
        : trimmed;
      updateArtistProfileItem(activeProfile.id, { boomplayUrl: normalized });
      setBoomplayInput(normalized);
    }
  };

  const handleCopyText = async (val: string, keyId: string, label: string) => {
    if (!val) {
      addToast({
        title: `No ${label} Available Yet`,
        description: `Save or submit a release first to copy your ${label}.`,
        variant: 'warning',
      });
      return;
    }
    try {
      await navigator.clipboard?.writeText(val);
    } catch {
      // ignore clipboard fallback
    }
    setCopiedKey(keyId);
    addToast({
      title: `${label} Copied`,
      description: val,
      variant: 'success',
    });
    setTimeout(() => {
      setCopiedKey((prev) => (prev === keyId ? null : prev));
    }, 2000);
  };

  const getStatus = (
    platform: DspVerificationPlatform
  ): DspVerificationStatus =>
    normalizeDspStatus(activeProfile?.dspVerification?.[platform]);

  const renderQuickCopyChip = (
    keyId: string,
    label: string,
    value?: string | null
  ) => {
    const hasValue = Boolean(value && value.trim());
    const isCopied = copiedKey === keyId;
    return (
      <button
        type="button"
        disabled={!hasValue}
        onClick={() => hasValue && handleCopyText(value!, keyId, label)}
        className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border text-[11px] font-medium transition-colors ${
          hasValue
            ? isCopied
              ? 'border-emerald-500/45 bg-emerald-500/15 text-emerald-300 cursor-pointer'
              : 'border-[#2A303C] bg-[#1C2026] hover:border-[#007BFF] text-[#F8FAFC] cursor-pointer'
            : 'border-[#2A303C] bg-[#121418] text-[#64748B] opacity-60 cursor-not-allowed'
        }`}
      >
        {isCopied ? (
          <Check className="w-3 h-3 text-emerald-400" />
        ) : (
          <Copy className="w-3 h-3 text-[#007BFF]" />
        )}
        <span>{isCopied ? `${label} Copied!` : `Copy ${label}`}</span>
      </button>
    );
  };

  const renderStatusSelector = (platform: DspVerificationPlatform) => {
    if (!activeProfile) return null;
    const current = getStatus(platform);
    return (
      <div className="space-y-1.5">
        <span className="block text-[11px] font-medium text-[#94A3B8]">
          Claim &amp; Verification Status
        </span>
        <div className="grid grid-cols-3 gap-1.5">
          {CLAIM_STATUS_OPTIONS.map((statusOption) => {
            const active = current === statusOption;
            return (
              <button
                key={statusOption}
                type="button"
                onClick={() =>
                  setArtistDspClaimStatus(
                    activeProfile.id,
                    platform,
                    statusOption,
                    platform === 'spotify' ? mappingNoteInput : undefined
                  )
                }
                className={`px-2 py-1.5 rounded-md border text-[11px] font-semibold transition-colors cursor-pointer text-center ${
                  active
                    ? statusOption === 'Verified / Connected'
                      ? 'bg-emerald-600 border-emerald-500 text-[#F8FAFC]'
                      : statusOption === 'Claim Submitted'
                        ? 'bg-amber-500/25 border-amber-400 text-amber-200'
                        : 'bg-[#007BFF] border-[#007BFF] text-[#F8FAFC]'
                    : 'bg-[#121418] border-[#2A303C] text-[#94A3B8] hover:text-[#F8FAFC]'
                }`}
              >
                {statusOption}
              </button>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-[#F8FAFC]">
            Guided Profile Claiming &amp; DSP Verification Hub
          </h1>
          <p className="text-sm text-[#94A3B8] mt-1">
            Follow step-by-step checklists to claim Spotify for Artists, Apple
            Music for Artists, Audiomack Creators, and Boomplay Artist Portal.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() =>
              openClaimProfileModal({
                profileId: activeProfile?.id || null,
                defaultArtistName: activeProfile?.stageName,
              })
            }
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#007BFF] hover:bg-[#0056D2] text-xs font-semibold text-[#F8FAFC] cursor-pointer"
          >
            <Link2 className="w-3.5 h-3.5" />
            <span>Claim / Link Artist Profile</span>
          </button>
          <button
            type="button"
            onClick={() => setArtistTab('profiles')}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-[#2A303C] bg-[#1C2026] hover:border-[#007BFF] text-xs font-semibold text-[#F8FAFC] cursor-pointer"
          >
            <Users className="w-3.5 h-3.5 text-[#007BFF]" />
            <span>Manage Artist Profiles</span>
          </button>
        </div>
      </div>

      {myProfiles.length === 0 ? (
        <div className="rounded-xl border border-[#2A303C] bg-[#1C2026] p-10 text-center space-y-3">
          <BadgeCheck className="w-10 h-10 text-[#007BFF] mx-auto" />
          <h2 className="text-base font-bold text-[#F8FAFC]">
            Create an Artist Profile First
          </h2>
          <p className="text-xs text-[#94A3B8] max-w-md mx-auto">
            Profile claiming checklists and verification statuses are tracked per
            Artist Profile. Create an Artist Profile with your stage name and
            artwork to unlock Spotify, Apple Music, Audiomack, and Boomplay
            tools.
          </p>
          <button
            type="button"
            onClick={() => setArtistTab('profiles')}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#007BFF] hover:bg-[#0056D2] text-xs font-semibold text-[#F8FAFC] cursor-pointer"
          >
            <span>Go to Artist Profiles</span>
          </button>
        </div>
      ) : (
        <>
          {/* Profile Selector + Release Identifiers Helper */}
          <div className="rounded-xl border border-[#2A303C] bg-[#1C2026] p-4 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full border border-[#2A303C] bg-[#121418] overflow-hidden flex items-center justify-center shrink-0">
                  {activeProfile?.avatarUrl ? (
                    <img
                      src={activeProfile.avatarUrl}
                      alt={activeProfile.stageName}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <Music className="w-4 h-4 text-[#007BFF]" />
                  )}
                </div>
                <div>
                  <p className="text-xs font-medium text-[#94A3B8]">
                    Selected Artist Profile
                  </p>
                  <p className="text-sm font-bold text-[#F8FAFC]">
                    {activeProfile?.stageName}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <span className="text-xs text-[#94A3B8] font-mono-tabular">
                  {profileReleases.length} release
                  {profileReleases.length === 1 ? '' : 's'} available
                </span>
                <select
                  value={selectedProfileId}
                  onChange={(e) => setSelectedProfileId(e.target.value)}
                  className="rounded-lg border border-[#2A303C] bg-[#121418] px-3 py-2 text-xs text-[#F8FAFC] focus:outline-none focus:border-[#007BFF]"
                >
                  {myProfiles.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.stageName}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Release UPC & ISRC Quick-Copy Selector */}
            <div className="rounded-lg border border-[#2A303C] bg-[#121418] p-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div className="space-y-1">
                <p className="text-xs font-semibold text-[#F8FAFC]">
                  Claiming Identifiers (UPC &amp; ISRC)
                </p>
                {activeClaimRelease ? (
                  <p className="text-[11px] text-[#94A3B8] font-mono-tabular">
                    UPC: <span className="text-[#F8FAFC]">{activeClaimRelease.upc || 'Pending'}</span>
                    {' · '}
                    ISRC:{' '}
                    <span className="text-[#F8FAFC]">
                      {activeClaimTrack?.isrc || 'Pending'}
                    </span>
                  </p>
                ) : (
                  <p className="text-[11px] text-[#64748B]">
                    Submit or import a release to copy its UPC and track ISRC
                    during store verification.
                  </p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {profileReleases.length > 0 && (
                  <select
                    value={selectedReleaseId}
                    onChange={(e) => setSelectedReleaseId(e.target.value)}
                    aria-label="Select release for UPC and ISRC copy"
                    className="rounded-md border border-[#2A303C] bg-[#1C2026] px-2.5 py-1.5 text-[11px] text-[#F8FAFC] focus:outline-none focus:border-[#007BFF]"
                  >
                    {profileReleases.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.title} ({r.status})
                      </option>
                    ))}
                  </select>
                )}
                {activeClaimRelease && activeClaimRelease.tracks.length > 1 && (
                  <select
                    value={selectedTrackId}
                    onChange={(e) => setSelectedTrackId(e.target.value)}
                    aria-label="Select track for ISRC copy"
                    className="rounded-md border border-[#2A303C] bg-[#1C2026] px-2.5 py-1.5 text-[11px] text-[#F8FAFC] focus:outline-none focus:border-[#007BFF]"
                  >
                    {activeClaimRelease.tracks.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.trackNumber}. {t.title}
                      </option>
                    ))}
                  </select>
                )}
                {renderQuickCopyChip(
                  'global-upc',
                  'UPC',
                  activeClaimRelease?.upc
                )}
                {renderQuickCopyChip(
                  'global-isrc',
                  'ISRC',
                  activeClaimTrack?.isrc
                )}
              </div>
            </div>
          </div>

          {activeProfile?.dspVerification?.note && (
            <div className="rounded-lg border border-[#007BFF]/35 bg-[#007BFF]/10 px-4 py-3 text-xs text-[#CBD5E1]">
              <strong className="text-[#F8FAFC]">Verification Team Note: </strong>
              {activeProfile.dspVerification.note}
            </div>
          )}

          {/* Store Approval Disclaimer */}
          <div className="rounded-lg border border-[#2A303C] bg-[#1C2026] px-4 py-3 flex items-start gap-2.5 text-xs text-[#94A3B8]">
            <AlertCircle className="w-4 h-4 text-[#007BFF] shrink-0 mt-0.5" />
            <span>
              Final verified badges, profile ownership approvals, and creator
              monetization eligibility are granted directly by each respective
              store (Spotify, Apple Music, Audiomack, and Boomplay).
            </span>
          </div>

          {/* 4 DSP Guided Claiming Cards */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* 1. Spotify for Artists */}
            <div className="rounded-xl border border-[#2A303C] bg-[#1C2026] p-6 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-base font-bold text-[#F8FAFC]">
                    Spotify for Artists
                  </h2>
                  <p className="text-xs text-[#94A3B8] mt-0.5">
                    Claim your Spotify Artist page, pitch upcoming releases, or
                    log shared-name profile separation requests.
                  </p>
                </div>
                <div className="flex flex-col items-end gap-1.5">
                  <span
                    className={`px-2.5 py-1 rounded border text-[11px] font-semibold whitespace-nowrap ${
                      STATUS_STYLE[getStatus('spotify')]
                    }`}
                  >
                    {getStatus('spotify')}
                  </span>
                  {getStoreMappingState('spotify') && (
                    <span
                      className={`px-2 py-0.5 rounded border text-[10px] font-semibold whitespace-nowrap ${getMappingBadgeClass(
                        getStoreMappingState('spotify')!.statusLabel
                      )}`}
                    >
                      {getStoreMappingState('spotify')!.statusLabel}
                    </span>
                  )}
                </div>
              </div>

              {getStoreMappingState('spotify')?.mode === 'new_claimable' && (
                <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-[11px] text-amber-200">
                  <strong>New Claimable Profile (Will Create on Delivery):</strong>{' '}
                  No Spotify URL needed to submit releases. A new page for{' '}
                  <span className="text-[#F8FAFC] font-medium">
                    {activeProfile?.stageName}
                  </span>{' '}
                  will be created on first delivery so you can claim it once live.
                </div>
              )}

              {/* Guided Steps */}
              <div className="rounded-lg border border-[#2A303C] bg-[#121418] p-3.5 space-y-2 text-[11px] text-[#CBD5E1]">
                <p className="font-semibold text-[#F8FAFC]">
                  Step-by-Step Claiming Checklist
                </p>
                <ol className="list-decimal list-inside space-y-1.5 text-[#94A3B8]">
                  <li>
                    Confirm your first release is{' '}
                    <span className="text-[#F8FAFC]">Live on Spotify</span>, or
                    scheduled ahead of release date so you can pitch editorial
                    playlists in Spotify for Artists.
                  </li>
                  <li>
                    Copy your saved{' '}
                    <span className="text-[#F8FAFC]">
                      Spotify URI / URL, UPC, or ISRC
                    </span>{' '}
                    below and claim via{' '}
                    <span className="text-[#60A5FA]">artists.spotify.com</span>.
                  </li>
                  <li>
                    If your release landed on another artist&apos;s shared-name
                    profile, log a profile-mapping / separation note below for
                    support.
                  </li>
                </ol>
              </div>

              {/* URI Lookup & Save */}
              <div className="rounded-lg border border-[#2A303C] bg-[#121418] p-3.5 space-y-2.5">
                <label className="block text-[11px] font-medium text-[#94A3B8]">
                  Spotify URI / Artist URL Lookup &amp; Quick Copy
                </label>
                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <Search className="w-3.5 h-3.5 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={spotifyLookupInput}
                      onChange={(e) => setSpotifyLookupInput(e.target.value)}
                      placeholder="Paste Spotify URL, spotify:artist:..., or 22-char ID"
                      className="w-full rounded-md border border-[#2A303C] bg-[#1C2026] pl-8 pr-3 py-2 text-xs text-[#F8FAFC] placeholder-[#64748B] focus:outline-none focus:border-[#007BFF]"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      handleSavePlatformLink('spotify', spotifyLookupInput)
                    }
                    className="px-3 py-2 rounded-md border border-[#2A303C] bg-[#1C2026] hover:border-[#007BFF] text-xs font-medium text-[#F8FAFC] cursor-pointer"
                  >
                    Save
                  </button>
                </div>

                {spotifyId && (
                  <p className="text-[11px] text-emerald-400 font-mono-tabular">
                    Verified Format · {spotifyUri}
                  </p>
                )}

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  {renderQuickCopyChip(
                    'sp-uri',
                    'Spotify URI',
                    spotifyUri || null
                  )}
                  {renderQuickCopyChip(
                    'sp-url',
                    'Spotify URL',
                    spotifyWebUrl || activeProfile?.spotifyUrl
                  )}
                  {renderQuickCopyChip(
                    'sp-upc',
                    'UPC',
                    activeClaimRelease?.upc
                  )}
                  {renderQuickCopyChip(
                    'sp-isrc',
                    'ISRC',
                    activeClaimTrack?.isrc
                  )}
                </div>
              </div>

              {/* Profile-Mapping / Separation Note */}
              <div className="rounded-lg border border-[#2A303C] bg-[#121418] p-3.5 space-y-2">
                <label className="block text-[11px] font-medium text-[#94A3B8]">
                  Profile-Mapping / Shared-Name Separation Note (Optional)
                </label>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    value={mappingNoteInput}
                    onChange={(e) => setMappingNoteInput(e.target.value)}
                    placeholder="e.g., Separate release UPC from another artist with the same stage name..."
                    className="flex-1 rounded-md border border-[#2A303C] bg-[#1C2026] px-3 py-2 text-xs text-[#F8FAFC] placeholder-[#64748B] focus:outline-none focus:border-[#007BFF]"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      activeProfile &&
                      saveDspMappingNote(activeProfile.id, mappingNoteInput)
                    }
                    className="px-3 py-2 rounded-md border border-[#2A303C] bg-[#1C2026] hover:border-[#007BFF] text-xs font-medium text-[#F8FAFC] cursor-pointer whitespace-nowrap"
                  >
                    Save Mapping Note
                  </button>
                </div>
              </div>

              {renderStatusSelector('spotify')}

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <a
                  href="https://artists.spotify.com/claim"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#60A5FA] hover:text-[#F8FAFC]"
                >
                  <span>Open artists.spotify.com</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
                {spotifyWebUrl && (
                  <a
                    href={spotifyWebUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#CBD5E1] hover:text-[#F8FAFC]"
                  >
                    <span>View Saved Artist Page</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </div>
            </div>

            {/* 2. Apple Music for Artists */}
            <div className="rounded-xl border border-[#2A303C] bg-[#1C2026] p-6 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-base font-bold text-[#F8FAFC]">
                    Apple Music for Artists
                  </h2>
                  <p className="text-xs text-[#94A3B8] mt-0.5">
                    Claim Apple Music insights, Shazam discovery analytics &amp;
                    artist profile photography.
                  </p>
                </div>
                <div className="flex flex-col items-end gap-1.5">
                  <span
                    className={`px-2.5 py-1 rounded border text-[11px] font-semibold whitespace-nowrap ${
                      STATUS_STYLE[getStatus('appleMusic')]
                    }`}
                  >
                    {getStatus('appleMusic')}
                  </span>
                  {getStoreMappingState('appleMusic') && (
                    <span
                      className={`px-2 py-0.5 rounded border text-[10px] font-semibold whitespace-nowrap ${getMappingBadgeClass(
                        getStoreMappingState('appleMusic')!.statusLabel
                      )}`}
                    >
                      {getStoreMappingState('appleMusic')!.statusLabel}
                    </span>
                  )}
                </div>
              </div>

              {getStoreMappingState('appleMusic')?.mode === 'new_claimable' && (
                <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-[11px] text-amber-200">
                  <strong>New Claimable Profile (Will Create on Delivery):</strong>{' '}
                  No Apple Music link required. A new profile using{' '}
                  <span className="text-[#F8FAFC] font-medium">
                    {activeProfile?.stageName}
                  </span>{' '}
                  will be generated upon delivery and ready to claim after 5 business days live.
                </div>
              )}

              {/* Guided Steps */}
              <div className="rounded-lg border border-[#2A303C] bg-[#121418] p-3.5 space-y-2 text-[11px] text-[#CBD5E1]">
                <p className="font-semibold text-[#F8FAFC]">
                  Step-by-Step Claiming Checklist
                </p>
                <ol className="list-decimal list-inside space-y-1.5 text-[#94A3B8]">
                  <li>
                    Ensure your distributed release has been{' '}
                    <span className="text-[#F8FAFC]">
                      live on Apple Music for at least 5 business days
                    </span>{' '}
                    before requesting access.
                  </li>
                  <li>
                    Confirm you are listed in a{' '}
                    <span className="text-[#F8FAFC]">Primary Artist role</span>{' '}
                    and copy your{' '}
                    <span className="text-[#F8FAFC]">
                      Apple Music / iTunes link, UPC, and ISRC
                    </span>{' '}
                    below.
                  </li>
                  <li>
                    Submit your verification request at{' '}
                    <span className="text-[#60A5FA]">artists.apple.com</span>{' '}
                    with your official Apple ID and linked social accounts.
                  </li>
                </ol>
              </div>

              <div className="rounded-lg border border-[#2A303C] bg-[#121418] p-3.5 space-y-2.5">
                <label className="block text-[11px] font-medium text-[#94A3B8]">
                  Apple Music Artist URL or Numeric ID
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={appleInput}
                    onChange={(e) => setAppleInput(e.target.value)}
                    placeholder="https://music.apple.com/artist/... or numeric ID"
                    className="flex-1 rounded-md border border-[#2A303C] bg-[#1C2026] px-3 py-2 text-xs text-[#F8FAFC] placeholder-[#64748B] focus:outline-none focus:border-[#007BFF]"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      handleSavePlatformLink('appleMusic', appleInput)
                    }
                    className="px-3 py-2 rounded-md border border-[#2A303C] bg-[#1C2026] hover:border-[#007BFF] text-xs font-medium text-[#F8FAFC] cursor-pointer"
                  >
                    Save
                  </button>
                </div>
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  {renderQuickCopyChip(
                    'am-url',
                    'Apple Music URL',
                    savedAppleUrl
                  )}
                  {renderQuickCopyChip(
                    'am-upc',
                    'UPC',
                    activeClaimRelease?.upc
                  )}
                  {renderQuickCopyChip(
                    'am-isrc',
                    'ISRC',
                    activeClaimTrack?.isrc
                  )}
                </div>
              </div>

              {renderStatusSelector('appleMusic')}

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <a
                  href="https://artists.apple.com/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#60A5FA] hover:text-[#F8FAFC]"
                >
                  <span>Open artists.apple.com</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
                {sanitizeExternalUrl(savedAppleUrl) && (
                  <a
                    href={sanitizeExternalUrl(savedAppleUrl)!}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#CBD5E1] hover:text-[#F8FAFC]"
                  >
                    <span>View Saved Apple Page</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </div>
            </div>

            {/* 3. Audiomack Creators */}
            <div className="rounded-xl border border-[#2A303C] bg-[#1C2026] p-6 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-base font-bold text-[#F8FAFC]">
                    Audiomack Creators
                  </h2>
                  <p className="text-xs text-[#94A3B8] mt-0.5">
                    Link your Audiomack profile URL/handle and track creator
                    verification &amp; monetization readiness.
                  </p>
                </div>
                <div className="flex flex-col items-end gap-1.5">
                  <span
                    className={`px-2.5 py-1 rounded border text-[11px] font-semibold whitespace-nowrap ${
                      STATUS_STYLE[getStatus('audiomack')]
                    }`}
                  >
                    {getStatus('audiomack')}
                  </span>
                  {getStoreMappingState('audiomack') && (
                    <span
                      className={`px-2 py-0.5 rounded border text-[10px] font-semibold whitespace-nowrap ${getMappingBadgeClass(
                        getStoreMappingState('audiomack')!.statusLabel
                      )}`}
                    >
                      {getStoreMappingState('audiomack')!.statusLabel}
                    </span>
                  )}
                </div>
              </div>

              {getStoreMappingState('audiomack')?.mode === 'new_claimable' && (
                <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-[11px] text-amber-200">
                  <strong>New Claimable Profile (Will Create on Delivery):</strong>{' '}
                  No Audiomack URL needed yet. A claimable creator profile for{' '}
                  <span className="text-[#F8FAFC] font-medium">
                    {activeProfile?.stageName}
                  </span>{' '}
                  will be provisioned on delivery.
                </div>
              )}

              {/* Guided Steps */}
              <div className="rounded-lg border border-[#2A303C] bg-[#121418] p-3.5 space-y-2 text-[11px] text-[#CBD5E1]">
                <p className="font-semibold text-[#F8FAFC]">
                  Step-by-Step Claiming &amp; Readiness Checklist
                </p>
                <ol className="list-decimal list-inside space-y-1.5 text-[#94A3B8]">
                  <li>
                    Link your{' '}
                    <span className="text-[#F8FAFC]">
                      Audiomack Profile URL / @handle
                    </span>{' '}
                    below and ensure your profile avatar and bio are complete.
                  </li>
                  <li>
                    Confirm at least one release is submitted/live in your
                    catalog to verify creator catalog ownership.
                  </li>
                  <li>
                    Copy your identifiers below and complete Creator
                    Verification / AMP monetization application directly inside
                    Audiomack.
                  </li>
                </ol>
              </div>

              <div className="rounded-lg border border-[#2A303C] bg-[#121418] p-3.5 space-y-2.5">
                <label className="block text-[11px] font-medium text-[#94A3B8]">
                  Audiomack Profile URL or @Handle
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={audiomackInput}
                    onChange={(e) => setAudiomackInput(e.target.value)}
                    placeholder="https://audiomack.com/handle or @handle"
                    className="flex-1 rounded-md border border-[#2A303C] bg-[#1C2026] px-3 py-2 text-xs text-[#F8FAFC] placeholder-[#64748B] focus:outline-none focus:border-[#007BFF]"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      handleSavePlatformLink('audiomack', audiomackInput)
                    }
                    className="px-3 py-2 rounded-md border border-[#2A303C] bg-[#1C2026] hover:border-[#007BFF] text-xs font-medium text-[#F8FAFC] cursor-pointer"
                  >
                    Save
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  {renderQuickCopyChip(
                    'ad-url',
                    'Audiomack URL',
                    savedAudiomackUrl
                  )}
                  {renderQuickCopyChip(
                    'ad-upc',
                    'UPC',
                    activeClaimRelease?.upc
                  )}
                  {renderQuickCopyChip(
                    'ad-isrc',
                    'ISRC',
                    activeClaimTrack?.isrc
                  )}
                </div>

                {/* Readiness Checklist */}
                <div className="pt-1 space-y-1 text-[11px]">
                  <p className="flex items-center gap-1.5 text-[#CBD5E1]">
                    <CheckCircle2
                      className={`w-3.5 h-3.5 ${
                        activeProfile?.avatarUrl
                          ? 'text-emerald-400'
                          : 'text-[#64748B]'
                      }`}
                    />
                    <span>Profile Avatar Uploaded</span>
                  </p>
                  <p className="flex items-center gap-1.5 text-[#CBD5E1]">
                    <CheckCircle2
                      className={`w-3.5 h-3.5 ${
                        activeProfile?.audiomackUrl
                          ? 'text-emerald-400'
                          : 'text-[#64748B]'
                      }`}
                    />
                    <span>Audiomack Profile URL / Handle Linked</span>
                  </p>
                  <p className="flex items-center gap-1.5 text-[#CBD5E1]">
                    <CheckCircle2
                      className={`w-3.5 h-3.5 ${
                        profileReleases.length > 0
                          ? 'text-emerald-400'
                          : 'text-[#64748B]'
                      }`}
                    />
                    <span>1+ Release Submitted in Catalog</span>
                  </p>
                </div>
              </div>

              {renderStatusSelector('audiomack')}

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <a
                  href="https://audiomack.com/creators"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#60A5FA] hover:text-[#F8FAFC]"
                >
                  <span>Open Audiomack Creators</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
                <span className="text-[11px] text-[#64748B]">
                  Badges &amp; AMP approval granted by Audiomack
                </span>
              </div>
            </div>

            {/* 4. Boomplay Artist Portal */}
            <div className="rounded-xl border border-[#2A303C] bg-[#1C2026] p-6 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-base font-bold text-[#F8FAFC]">
                    Boomplay Artist Portal &amp; Verification
                  </h2>
                  <p className="text-xs text-[#94A3B8] mt-0.5">
                    Link your Boomplay Artist ID for Pan-African editorial
                    pitching &amp; badge review.
                  </p>
                </div>
                <div className="flex flex-col items-end gap-1.5">
                  <span
                    className={`px-2.5 py-1 rounded border text-[11px] font-semibold whitespace-nowrap ${
                      STATUS_STYLE[getStatus('boomplay')]
                    }`}
                  >
                    {getStatus('boomplay')}
                  </span>
                  {getStoreMappingState('boomplay') && (
                    <span
                      className={`px-2 py-0.5 rounded border text-[10px] font-semibold whitespace-nowrap ${getMappingBadgeClass(
                        getStoreMappingState('boomplay')!.statusLabel
                      )}`}
                    >
                      {getStoreMappingState('boomplay')!.statusLabel}
                    </span>
                  )}
                </div>
              </div>

              {getStoreMappingState('boomplay')?.mode === 'new_claimable' && (
                <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-[11px] text-amber-200">
                  <strong>New Claimable Profile (Will Create on Delivery):</strong>{' '}
                  No Boomplay Artist ID required before release. Boomplay will create a profile for{' '}
                  <span className="text-[#F8FAFC] font-medium">
                    {activeProfile?.stageName}
                  </span>{' '}
                  on delivery.
                </div>
              )}

              <div className="rounded-lg border border-[#2A303C] bg-[#121418] p-3.5 space-y-2.5">
                <label className="block text-[11px] font-medium text-[#94A3B8]">
                  Boomplay Artist URL or Numeric ID
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={boomplayInput}
                    onChange={(e) => setBoomplayInput(e.target.value)}
                    placeholder="https://www.boomplay.com/artists/... or numeric ID"
                    className="flex-1 rounded-md border border-[#2A303C] bg-[#1C2026] px-3 py-2 text-xs text-[#F8FAFC] placeholder-[#64748B] focus:outline-none focus:border-[#007BFF]"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      handleSavePlatformLink('boomplay', boomplayInput)
                    }
                    className="px-3 py-2 rounded-md border border-[#2A303C] bg-[#1C2026] hover:border-[#007BFF] text-xs font-medium text-[#F8FAFC] cursor-pointer"
                  >
                    Save
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  {renderQuickCopyChip(
                    'bp-url',
                    'Boomplay URL',
                    savedBoomplayUrl
                  )}
                  {renderQuickCopyChip(
                    'bp-upc',
                    'UPC',
                    activeClaimRelease?.upc
                  )}
                  {renderQuickCopyChip(
                    'bp-isrc',
                    'ISRC',
                    activeClaimTrack?.isrc
                  )}
                </div>

                <div className="pt-1 space-y-1 text-[11px]">
                  <p className="flex items-center gap-1.5 text-[#CBD5E1]">
                    <ShieldCheck
                      className={`w-3.5 h-3.5 ${
                        activeProfile?.boomplayUrl
                          ? 'text-emerald-400'
                          : 'text-[#64748B]'
                      }`}
                    />
                    <span>Boomplay Artist ID / URL Linked</span>
                  </p>
                  <p className="flex items-center gap-1.5 text-[#CBD5E1]">
                    <ShieldCheck
                      className={`w-3.5 h-3.5 ${
                        activeProfile?.bio?.trim()
                          ? 'text-emerald-400'
                          : 'text-[#64748B]'
                      }`}
                    />
                    <span>Artist Biography Completed</span>
                  </p>
                </div>
              </div>

              {renderStatusSelector('boomplay')}
            </div>
          </div>
        </>
      )}
    </div>
  );
};
