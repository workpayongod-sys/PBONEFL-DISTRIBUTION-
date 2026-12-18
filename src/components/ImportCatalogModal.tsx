import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ImagePlus,
  Plus,
  ShieldCheck,
  Trash2,
  UploadCloud,
  X,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { ALL_DSPS, ALL_REGIONS, normalizeGenrePair } from '../data/seedData';
import { Release, ReleaseType, TrackItem } from '../types';
import { sanitizeExternalUrl } from '../utils/currency';
import { GenreSelector } from './GenreSelector';

interface ImportTrackRow {
  id: string;
  title: string;
  isrc: string;
  producers: string;
  songwriters: string;
}

function buildTransferCoverFallback(title: string, artist: string): string {
  const safeTitle = (title || 'Catalog Import').slice(0, 28).replace(/[<>&"]/g, '');
  const safeArtist = (artist || 'Artist').slice(0, 28).replace(/[<>&"]/g, '');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1400" height="1400" viewBox="0 0 1400 1400">
    <rect width="1400" height="1400" fill="#121418"/>
    <rect x="70" y="70" width="1260" height="1260" rx="48" fill="#1C2026" stroke="#2A303C" stroke-width="6"/>
    <circle cx="700" cy="540" r="210" fill="#007BFF" fill-opacity="0.16" stroke="#007BFF" stroke-width="8"/>
    <text x="700" y="555" text-anchor="middle" fill="#60A5FA" font-family="sans-serif" font-size="56" font-weight="700">CATALOG TRANSFER</text>
    <text x="700" y="900" text-anchor="middle" fill="#F8FAFC" font-family="sans-serif" font-size="64" font-weight="700">${safeTitle}</text>
    <text x="700" y="980" text-anchor="middle" fill="#94A3B8" font-family="sans-serif" font-size="42">${safeArtist}</text>
  </svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

export const ImportCatalogModal: React.FC = () => {
  const {
    currentUser,
    currentArtist,
    artistProfiles,
    importCatalogModalOpen,
    closeImportCatalogModal,
    submitRelease,
    addToast,
  } = useStore();

  const myProfiles = useMemo(
    () =>
      currentArtist
        ? artistProfiles.filter((p) => p.ownerUserId === currentArtist.id)
        : [],
    [artistProfiles, currentArtist]
  );

  const currentYear = new Date().getFullYear();
  const [selectedProfileId, setSelectedProfileId] = useState(
    myProfiles[0]?.id || ''
  );
  const [title, setTitle] = useState('');
  const [releaseType, setReleaseType] = useState<ReleaseType>('Single');
  const [primaryArtist, setPrimaryArtist] = useState(
    myProfiles[0]?.stageName ||
      (currentArtist?.name && currentArtist.name !== 'Artist Account'
        ? currentArtist.name
        : '')
  );
  const initialGenres = normalizeGenrePair(
    myProfiles[0]?.primaryGenre || currentArtist?.primaryGenre,
    myProfiles[0]?.secondaryGenre || currentArtist?.secondaryGenre
  );
  const [primaryGenre, setPrimaryGenre] = useState(initialGenres.primaryGenre);
  const [secondaryGenre, setSecondaryGenre] = useState(
    initialGenres.secondaryGenre
  );
  const [previousDistributor, setPreviousDistributor] = useState('');
  const [upc, setUpc] = useState('');
  const [originalReleaseDate, setOriginalReleaseDate] = useState('');
  const [recordLabel, setRecordLabel] = useState(
    myProfiles[0]?.stageName ||
      (currentArtist?.labelName && currentArtist.labelName !== 'Independent'
        ? currentArtist.labelName
        : 'PBONEFL Records')
  );
  const [trackRows, setTrackRows] = useState<ImportTrackRow[]>([
    {
      id: 'imp-trk-1',
      title: '',
      isrc: '',
      producers: '',
      songwriters: currentUser?.fullLegalName || '',
    },
  ]);

  // Existing store links
  const [spotifyUrl, setSpotifyUrl] = useState('');
  const [appleMusicUrl, setAppleMusicUrl] = useState('');
  const [boomplayUrl, setBoomplayUrl] = useState('');
  const [audiomackUrl, setAudiomackUrl] = useState('');
  const [youtubeMusicUrl, setYoutubeMusicUrl] = useState('');

  // Optional cover art upload (validated square if uploaded)
  const [coverArtUrl, setCoverArtUrl] = useState('');
  const [coverDimensions, setCoverDimensions] = useState('');
  const [coverError, setCoverError] = useState('');

  // Extras
  const [leaveALegacy, setLeaveALegacy] = useState(false);
  const [youtubeContentId, setYoutubeContentId] = useState(false);
  const [socialMonetization, setSocialMonetization] = useState(true);

  if (!importCatalogModalOpen || !currentArtist) return null;

  const handleProfileChange = (profId: string) => {
    setSelectedProfileId(profId);
    const prof = myProfiles.find((p) => p.id === profId);
    if (prof) {
      setPrimaryArtist(prof.stageName);
      const norm = normalizeGenrePair(prof.primaryGenre, prof.secondaryGenre);
      setPrimaryGenre(norm.primaryGenre);
      setSecondaryGenre(norm.secondaryGenre);
      setRecordLabel(prof.stageName);
    }
  };

  const handleCoverUpload = (file?: File) => {
    if (!file) return;
    setCoverError('');
    const lower = file.name.toLowerCase();
    const validExt =
      file.type === 'image/jpeg' ||
      file.type === 'image/png' ||
      lower.endsWith('.jpg') ||
      lower.endsWith('.jpeg') ||
      lower.endsWith('.png');
    if (!validExt) {
      setCoverError('Cover art must be a .JPG or .PNG image.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = reader.result as string;
      const img = new Image();
      img.onload = () => {
        if (
          img.naturalWidth !== img.naturalHeight ||
          img.naturalWidth < 1400 ||
          img.naturalWidth > 14000
        ) {
          setCoverError(
            `Cover art must be square (1400x1400px to 14000x14000px). Uploaded: ${img.naturalWidth}x${img.naturalHeight}px.`
          );
          return;
        }
        setCoverArtUrl(dataUrl);
        setCoverDimensions(`${img.naturalWidth} x ${img.naturalHeight} px`);
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  };

  const addTrackRow = () => {
    setTrackRows((prev) => [
      ...prev,
      {
        id: `imp-trk-${Date.now().toString(36)}-${prev.length + 1}`,
        title: '',
        isrc: '',
        producers: '',
        songwriters: currentUser?.fullLegalName || '',
      },
    ]);
  };

  const updateTrackRow = (
    id: string,
    field: keyof ImportTrackRow,
    value: string
  ) => {
    setTrackRows((prev) =>
      prev.map((row) => (row.id === id ? { ...row, [field]: value } : row))
    );
  };

  const removeTrackRow = (id: string) => {
    if (trackRows.length <= 1) return;
    setTrackRows((prev) => prev.filter((row) => row.id !== id));
  };

  const handleSubmitImport = (e: React.FormEvent) => {
    e.preventDefault();

    const cleanUpc = upc.replace(/\s+/g, '').trim();
    if (!title.trim() || !primaryArtist.trim()) {
      addToast({
        title: 'Release Title & Artist Required',
        description: 'Enter the existing release title and primary artist.',
        variant: 'warning',
      });
      return;
    }
    if (!/^\d{11,14}$/.test(cleanUpc)) {
      addToast({
        title: 'Valid Existing UPC Required',
        description: 'Enter the 12 or 13 digit UPC barcode from your previous distributor.',
        variant: 'warning',
      });
      return;
    }
    if (!originalReleaseDate) {
      addToast({
        title: 'Original Release Date Required',
        description: 'Provide the original store release date to preserve stream history.',
        variant: 'warning',
      });
      return;
    }

    const cleanedTracks: TrackItem[] = [];
    for (let i = 0; i < trackRows.length; i++) {
      const row = trackRows[i];
      const cleanTitle = row.title.trim() || (i === 0 ? title.trim() : '');
      const cleanIsrc = row.isrc.trim().toUpperCase();
      if (!cleanTitle || !cleanIsrc) {
        addToast({
          title: 'Track Title & Existing ISRC Required',
          description: `Enter both Track Title and existing ISRC for Track ${i + 1}.`,
          variant: 'warning',
        });
        return;
      }
      cleanedTracks.push({
        id: row.id,
        trackNumber: i + 1,
        title: cleanTitle,
        durationSec: 180,
        isrc: cleanIsrc,
        explicit: false,
        fileName: `${cleanTitle} (Catalog Transfer).wav`,
        fileSizeLabel: 'Catalog Transfer',
        format: 'WAV',
        isLossless: true,
        songwriters: row.songwriters.trim(),
        producers: row.producers.trim(),
        plainLyrics: '',
        syncedLyrics: '',
        versionTag: 'Original',
        vocalMode: 'Contains Vocals',
        language: 'English',
        aiDisclosure: '100% Human-Created (No AI)',
        aiRightsConfirmed: true,
      });
    }

    const selectedProfile = myProfiles.find((p) => p.id === selectedProfileId);
    const legalOwner =
      currentUser?.fullLegalName?.trim() || primaryArtist.trim();
    const labelName = recordLabel.trim() || primaryArtist.trim();

    const importedRelease: Omit<Release, 'slug'> = {
      id: `rel-imp-${Date.now()}`,
      artistId: currentArtist.id,
      artistProfileId: selectedProfile?.id,
      title: title.trim(),
      type: releaseType,
      primaryArtist: primaryArtist.trim(),
      featuredArtists: '',
      genre: primaryGenre,
      primaryGenre,
      secondaryGenre: secondaryGenre.trim(),
      recordLabel: labelName,
      pLine: `℗ ${originalReleaseDate.slice(0, 4) || currentYear} ${labelName}`,
      cLine: `© ${originalReleaseDate.slice(0, 4) || currentYear} ${legalOwner}`,
      releaseTiming: 'Scheduled',
      releaseDate: originalReleaseDate,
      originalReleaseDate,
      previousDistributor: previousDistributor.trim() || undefined,
      isCatalogTransfer: true,
      explicit: false,
      upc: cleanUpc,
      autoGenerateCodes: false,
      coverArtUrl:
        coverArtUrl ||
        buildTransferCoverFallback(title.trim(), primaryArtist.trim()),
      coverDimensions: coverDimensions || 'Catalog Migration Cover',
      tracks: cleanedTracks,
      splits: [
        {
          id: 'split-primary',
          name: primaryArtist.trim(),
          email: currentArtist.email || '',
          role: 'Primary Artist',
          percentage: 100,
          compositionPercentage: 100,
        },
      ],
      stores: [...ALL_DSPS],
      territories: [...ALL_REGIONS],
      worldwide: true,
      status: 'In Review',
      dspLinks: {
        spotify: sanitizeExternalUrl(spotifyUrl) || undefined,
        appleMusic: sanitizeExternalUrl(appleMusicUrl) || undefined,
        boomplay: sanitizeExternalUrl(boomplayUrl) || undefined,
        audiomack: sanitizeExternalUrl(audiomackUrl) || undefined,
        youtubeMusic: sanitizeExternalUrl(youtubeMusicUrl) || undefined,
      },
      profileMappingLinks: selectedProfile
        ? {
            spotifyUrl: selectedProfile.spotifyUrl,
            appleMusicUrl: selectedProfile.appleMusicUrl,
            audiomackUrl: selectedProfile.audiomackUrl,
            boomplayUrl: selectedProfile.boomplayUrl,
            youtubeUrl: selectedProfile.youtubeUrl,
            tiktokUrl: selectedProfile.tiktokUrl,
            instagramUrl: selectedProfile.instagramUrl,
            websiteUrl: selectedProfile.websiteUrl,
          }
        : undefined,
      leaveALegacy,
      youtubeContentId,
      socialMonetization,
      totalStreams: 0,
      revenueUsd: 0,
      submittedAt: new Date().toISOString().slice(0, 10),
      dspBreakdown: {},
    };

    const ok = submitRelease(importedRelease);
    if (ok) {
      closeImportCatalogModal();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
      onClick={closeImportCatalogModal}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-3xl max-h-[92vh] overflow-y-auto rounded-xl border border-[#2A303C] bg-[#1C2026] p-6 shadow-2xl space-y-5"
      >
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-[#2A303C]">
          <div>
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#60A5FA]">
              <UploadCloud className="w-3.5 h-3.5" />
              <span>Catalog Migration</span>
            </span>
            <h2 className="text-lg font-bold text-[#F8FAFC] mt-0.5">
              Import Existing Release (ISRC / UPC)
            </h2>
            <p className="text-xs text-[#94A3B8] mt-1">
              Transfer an existing release from another distributor using your
              original UPC, track ISRC(s), release date, and live store links to
              preserve play counts without creating duplicates.
            </p>
          </div>
          <button
            type="button"
            onClick={closeImportCatalogModal}
            aria-label="Close import modal"
            className="text-[#94A3B8] hover:text-[#F8FAFC] p-1 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmitImport} className="space-y-5">
          {myProfiles.length > 0 && (
            <div>
              <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                Link Saved Artist Profile
              </label>
              <select
                value={selectedProfileId}
                onChange={(e) => handleProfileChange(e.target.value)}
                className="w-full rounded-lg border border-[#2A303C] bg-[#121418] px-3.5 py-2.5 text-sm text-[#F8FAFC] focus:outline-none focus:border-[#007BFF]"
              >
                <option value="">Manual entry</option>
                {myProfiles.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.stageName}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                Existing Release Title *
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Exact title on streaming stores"
                className="w-full rounded-lg border border-[#2A303C] bg-[#121418] px-3.5 py-2.5 text-sm text-[#F8FAFC] placeholder-[#64748B] focus:outline-none focus:border-[#007BFF]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                Primary Artist *
              </label>
              <input
                type="text"
                required
                value={primaryArtist}
                onChange={(e) => setPrimaryArtist(e.target.value)}
                placeholder="Artist stage name"
                className="w-full rounded-lg border border-[#2A303C] bg-[#121418] px-3.5 py-2.5 text-sm text-[#F8FAFC] placeholder-[#64748B] focus:outline-none focus:border-[#007BFF]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                Release Type *
              </label>
              <div className="grid grid-cols-3 gap-2">
                {(['Single', 'EP', 'Album'] as ReleaseType[]).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setReleaseType(t)}
                    className={`py-2 rounded-lg border text-xs font-semibold cursor-pointer ${
                      releaseType === t
                        ? 'border-[#007BFF] bg-[#007BFF]/15 text-[#F8FAFC]'
                        : 'border-[#2A303C] bg-[#121418] text-[#94A3B8]'
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                Previous Distributor (optional)
              </label>
              <input
                type="text"
                value={previousDistributor}
                onChange={(e) => setPreviousDistributor(e.target.value)}
                placeholder="e.g. DistroKid, TuneCore, CD Baby"
                className="w-full rounded-lg border border-[#2A303C] bg-[#121418] px-3.5 py-2.5 text-sm text-[#F8FAFC] placeholder-[#64748B] focus:outline-none focus:border-[#007BFF]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                Existing UPC / EAN Barcode *
              </label>
              <input
                type="text"
                required
                value={upc}
                onChange={(e) => setUpc(e.target.value)}
                placeholder="12 or 13 digit UPC from previous distributor"
                className="w-full rounded-lg border border-[#2A303C] bg-[#121418] px-3.5 py-2.5 text-sm text-[#F8FAFC] font-mono-tabular placeholder-[#64748B] focus:outline-none focus:border-[#007BFF]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                Original Store Release Date *
              </label>
              <input
                type="date"
                required
                value={originalReleaseDate}
                onChange={(e) => setOriginalReleaseDate(e.target.value)}
                className="w-full rounded-lg border border-[#2A303C] bg-[#121418] px-3.5 py-2.5 text-sm text-[#F8FAFC] font-mono-tabular focus:outline-none focus:border-[#007BFF]"
              />
            </div>

            <div className="sm:col-span-2">
              <GenreSelector
                primaryGenre={primaryGenre}
                secondaryGenre={secondaryGenre}
                onPrimaryChange={setPrimaryGenre}
                onSecondaryChange={setSecondaryGenre}
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                Record Label / Imprint
              </label>
              <input
                type="text"
                value={recordLabel}
                onChange={(e) => setRecordLabel(e.target.value)}
                placeholder="Label or imprint name"
                className="w-full rounded-lg border border-[#2A303C] bg-[#121418] px-3.5 py-2.5 text-sm text-[#F8FAFC] placeholder-[#64748B] focus:outline-none focus:border-[#007BFF]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                Square Cover Art (optional · 1400–14000px)
              </label>
              <label className="flex items-center gap-2.5 rounded-lg border border-[#2A303C] bg-[#121418] hover:border-[#007BFF] px-3.5 py-2 text-xs text-[#F8FAFC] cursor-pointer">
                <ImagePlus className="w-4 h-4 text-[#007BFF] shrink-0" />
                <span className="truncate">
                  {coverArtUrl ? `Verified (${coverDimensions})` : 'Upload JPG / PNG artwork'}
                </span>
                <input
                  type="file"
                  accept=".jpg,.jpeg,.png,image/jpeg,image/png"
                  onChange={(e) => handleCoverUpload(e.target.files?.[0])}
                  className="hidden"
                />
              </label>
              {coverError && (
                <p className="text-[11px] text-red-400 mt-1">{coverError}</p>
              )}
            </div>
          </div>

          {/* Existing Track ISRC(s) */}
          <div className="rounded-lg border border-[#2A303C] bg-[#121418] p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="text-xs font-semibold text-[#F8FAFC]">
                  Existing Track ISRC(s) *
                </p>
                <p className="text-[11px] text-[#94A3B8]">
                  Enter each track title and its original ISRC to retain
                  existing streaming analytics.
                </p>
              </div>
              <button
                type="button"
                onClick={addTrackRow}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-[#2A303C] bg-[#1C2026] hover:border-[#007BFF] text-[11px] font-semibold text-[#60A5FA] cursor-pointer"
              >
                <Plus className="w-3 h-3" />
                <span>Add Track</span>
              </button>
            </div>

            <div className="space-y-2.5">
              {trackRows.map((row, idx) => (
                <div
                  key={row.id}
                  className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end rounded-md border border-[#2A303C] bg-[#1C2026] p-3"
                >
                  <div className="sm:col-span-4">
                    <label className="block text-[10px] text-[#94A3B8] mb-1">
                      Track {idx + 1} Title *
                    </label>
                    <input
                      type="text"
                      value={row.title}
                      onChange={(e) =>
                        updateTrackRow(row.id, 'title', e.target.value)
                      }
                      placeholder={idx === 0 && title ? title : 'Track title'}
                      className="w-full rounded border border-[#2A303C] bg-[#121418] px-2.5 py-1.5 text-xs text-[#F8FAFC] focus:outline-none focus:border-[#007BFF]"
                    />
                  </div>
                  <div className="sm:col-span-3">
                    <label className="block text-[10px] text-[#94A3B8] mb-1">
                      Existing ISRC *
                    </label>
                    <input
                      type="text"
                      required
                      value={row.isrc}
                      onChange={(e) =>
                        updateTrackRow(row.id, 'isrc', e.target.value)
                      }
                      placeholder="US-XXX-24-00001"
                      className="w-full rounded border border-[#2A303C] bg-[#121418] px-2.5 py-1.5 text-xs text-[#F8FAFC] font-mono-tabular focus:outline-none focus:border-[#007BFF]"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-[10px] text-[#94A3B8] mb-1">
                      Producer(s)
                    </label>
                    <input
                      type="text"
                      value={row.producers}
                      onChange={(e) =>
                        updateTrackRow(row.id, 'producers', e.target.value)
                      }
                      placeholder="Producer name"
                      className="w-full rounded border border-[#2A303C] bg-[#121418] px-2.5 py-1.5 text-xs text-[#F8FAFC] focus:outline-none focus:border-[#007BFF]"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-[10px] text-[#94A3B8] mb-1">
                      Songwriter(s)
                    </label>
                    <input
                      type="text"
                      value={row.songwriters}
                      onChange={(e) =>
                        updateTrackRow(row.id, 'songwriters', e.target.value)
                      }
                      placeholder="Legal name"
                      className="w-full rounded border border-[#2A303C] bg-[#121418] px-2.5 py-1.5 text-xs text-[#F8FAFC] focus:outline-none focus:border-[#007BFF]"
                    />
                  </div>
                  <div className="sm:col-span-1 flex justify-end">
                    {trackRows.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeTrackRow(row.id)}
                        aria-label="Remove track"
                        className="p-1.5 text-[#94A3B8] hover:text-red-400 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Existing Live Store Links */}
          <div className="rounded-lg border border-[#2A303C] bg-[#121418] p-4 space-y-3">
            <p className="text-xs font-semibold text-[#F8FAFC]">
              Existing Store Links (Optional · Preserves Smart Link &amp; Store
              Mapping)
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="url"
                value={spotifyUrl}
                onChange={(e) => setSpotifyUrl(e.target.value)}
                placeholder="Spotify Album/Track URL"
                className="w-full rounded-lg border border-[#2A303C] bg-[#1C2026] px-3 py-2 text-xs text-[#F8FAFC] placeholder-[#64748B] focus:outline-none focus:border-[#007BFF]"
              />
              <input
                type="url"
                value={appleMusicUrl}
                onChange={(e) => setAppleMusicUrl(e.target.value)}
                placeholder="Apple Music URL"
                className="w-full rounded-lg border border-[#2A303C] bg-[#1C2026] px-3 py-2 text-xs text-[#F8FAFC] placeholder-[#64748B] focus:outline-none focus:border-[#007BFF]"
              />
              <input
                type="url"
                value={boomplayUrl}
                onChange={(e) => setBoomplayUrl(e.target.value)}
                placeholder="Boomplay URL"
                className="w-full rounded-lg border border-[#2A303C] bg-[#1C2026] px-3 py-2 text-xs text-[#F8FAFC] placeholder-[#64748B] focus:outline-none focus:border-[#007BFF]"
              />
              <input
                type="url"
                value={audiomackUrl}
                onChange={(e) => setAudiomackUrl(e.target.value)}
                placeholder="Audiomack URL"
                className="w-full rounded-lg border border-[#2A303C] bg-[#1C2026] px-3 py-2 text-xs text-[#F8FAFC] placeholder-[#64748B] focus:outline-none focus:border-[#007BFF]"
              />
              <input
                type="url"
                value={youtubeMusicUrl}
                onChange={(e) => setYoutubeMusicUrl(e.target.value)}
                placeholder="YouTube Music URL"
                className="sm:col-span-2 w-full rounded-lg border border-[#2A303C] bg-[#1C2026] px-3 py-2 text-xs text-[#F8FAFC] placeholder-[#64748B] focus:outline-none focus:border-[#007BFF]"
              />
            </div>
          </div>

          {/* Protection & Monetization Options */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="flex items-start justify-between gap-3 rounded-lg border border-[#2A303C] bg-[#121418] p-3.5 cursor-pointer">
              <div className="flex items-start gap-2.5">
                <ShieldCheck className="w-4 h-4 text-[#007BFF] shrink-0 mt-0.5" />
                <div>
                  <span className="block text-xs font-semibold text-[#F8FAFC]">
                    Leave a Legacy (Perpetual Presence)
                  </span>
                  <span className="block text-[11px] text-[#94A3B8] mt-0.5">
                    Keep migrated release live indefinitely even if plan lapses.
                  </span>
                </div>
              </div>
              <input
                type="checkbox"
                checked={leaveALegacy}
                onChange={(e) => setLeaveALegacy(e.target.checked)}
                className="w-4 h-4 accent-[#007BFF] shrink-0 mt-0.5"
              />
            </label>

            <div className="rounded-lg border border-[#2A303C] bg-[#121418] p-3.5 space-y-2">
              <label className="flex items-center justify-between gap-3 cursor-pointer">
                <span className="text-xs font-semibold text-[#F8FAFC]">
                  Enable YouTube Content ID
                </span>
                <input
                  type="checkbox"
                  checked={youtubeContentId}
                  onChange={(e) => setYoutubeContentId(e.target.checked)}
                  className="w-4 h-4 accent-[#007BFF]"
                />
              </label>
              <label className="flex items-center justify-between gap-3 cursor-pointer">
                <span className="text-xs text-[#CBD5E1]">
                  TikTok &amp; Reels Monetization
                </span>
                <input
                  type="checkbox"
                  checked={socialMonetization}
                  onChange={(e) => setSocialMonetization(e.target.checked)}
                  className="w-4 h-4 accent-[#007BFF]"
                />
              </label>
            </div>
          </div>

          <div className="rounded-md border border-amber-500/35 bg-amber-500/10 px-3.5 py-2.5 flex items-start gap-2 text-[11px] text-amber-200">
            <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            <span>
              Do not enable YouTube Content ID if this release uses
              non-exclusive lease beats or public-domain/CC samples. Wait until
              this transfer is marked <strong>Live</strong> before issuing a
              takedown with your previous distributor to preserve playlisting.
            </span>
          </div>

          <div className="flex items-center justify-end gap-3 pt-2 border-t border-[#2A303C]">
            <button
              type="button"
              onClick={closeImportCatalogModal}
              className="px-4 py-2 rounded-lg border border-[#2A303C] bg-[#121418] text-xs font-medium text-[#94A3B8] hover:text-[#F8FAFC] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#007BFF] hover:bg-[#0056D2] text-xs font-semibold text-[#F8FAFC] cursor-pointer"
            >
              <UploadCloud className="w-4 h-4" />
              <span>Submit Catalog Transfer for Review</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
