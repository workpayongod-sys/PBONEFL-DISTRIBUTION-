import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  BadgeCheck,
  CheckCircle2,
  GitBranch,
  Link2,
  Sparkles,
  UserCheck,
  X,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatGenreLabel } from '../data/seedData';
import { StoreMappingPlatformKey } from '../types';
import { validateAndNormalizeDspInput } from '../utils/currency';
import {
  getMappingBadgeClass,
  resolveArtistStoreMappings,
  STORE_MAPPING_PLATFORMS,
} from '../utils/profileMapping';
import { GenreSelector } from './GenreSelector';

export const ClaimProfileDrawerModal: React.FC = () => {
  const {
    currentArtist,
    artistProfiles,
    releases,
    claimProfileModal,
    closeClaimProfileModal,
    createArtistProfile,
    updateArtistProfileItem,
    addToast,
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

  const [targetMode, setTargetMode] = useState<'existing' | 'new'>('new');
  const [selectedProfileId, setSelectedProfileId] = useState<string>('');
  const [artistName, setArtistName] = useState('');
  const [primaryGenre, setPrimaryGenre] = useState('Afrobeats / African');
  const [secondaryGenre, setSecondaryGenre] = useState('');
  const [disambiguateSeparate, setDisambiguateSeparate] = useState(false);

  const [links, setLinks] = useState({
    spotifyUrl: '',
    appleMusicUrl: '',
    audiomackUrl: '',
    boomplayUrl: '',
    youtubeUrl: '',
    tiktokUrl: '',
    instagramUrl: '',
    websiteUrl: '',
  });

  useEffect(() => {
    if (!claimProfileModal.open) return;
    const requestedProfile = claimProfileModal.profileId
      ? myProfiles.find((p) => p.id === claimProfileModal.profileId)
      : null;

    if (requestedProfile) {
      setTargetMode('existing');
      setSelectedProfileId(requestedProfile.id);
      setArtistName(requestedProfile.stageName);
      setPrimaryGenre(requestedProfile.primaryGenre || 'Afrobeats / African');
      setSecondaryGenre(requestedProfile.secondaryGenre || '');
      setDisambiguateSeparate(Boolean(requestedProfile.disambiguateSeparate));
      setLinks({
        spotifyUrl: requestedProfile.spotifyUrl || '',
        appleMusicUrl: requestedProfile.appleMusicUrl || '',
        audiomackUrl: requestedProfile.audiomackUrl || '',
        boomplayUrl: requestedProfile.boomplayUrl || '',
        youtubeUrl: requestedProfile.youtubeUrl || '',
        tiktokUrl: requestedProfile.tiktokUrl || '',
        instagramUrl: requestedProfile.instagramUrl || '',
        websiteUrl: requestedProfile.websiteUrl || '',
      });
    } else {
      setTargetMode('new');
      setSelectedProfileId('');
      setArtistName(
        claimProfileModal.defaultArtistName ||
          myProfiles[0]?.stageName ||
          currentArtist?.name ||
          ''
      );
      setPrimaryGenre(currentArtist?.primaryGenre || 'Afrobeats / African');
      setSecondaryGenre(currentArtist?.secondaryGenre || '');
      setDisambiguateSeparate(false);
      setLinks({
        spotifyUrl: '',
        appleMusicUrl: '',
        audiomackUrl: '',
        boomplayUrl: '',
        youtubeUrl: '',
        tiktokUrl: '',
        instagramUrl: '',
        websiteUrl: '',
      });
    }
  }, [claimProfileModal.open, claimProfileModal.profileId, claimProfileModal.defaultArtistName]);

  const activeExistingProfile =
    targetMode === 'existing'
      ? myProfiles.find((p) => p.id === selectedProfileId) || null
      : null;

  const resolution = useMemo(
    () =>
      resolveArtistStoreMappings({
        artistName,
        links,
        workspaceProfiles: myProfiles,
        workspaceReleases: myReleases,
        excludeProfileId:
          targetMode === 'existing' ? activeExistingProfile?.id : null,
        includeTargetProfileId:
          targetMode === 'existing' ? activeExistingProfile?.id : null,
        disambiguateSeparate,
      }),
    [
      artistName,
      links,
      myProfiles,
      myReleases,
      targetMode,
      activeExistingProfile?.id,
      disambiguateSeparate,
    ]
  );

  if (!claimProfileModal.open || !currentArtist) return null;

  const handleSelectProfileDropdown = (val: string) => {
    if (!val) {
      setTargetMode('new');
      setSelectedProfileId('');
      setDisambiguateSeparate(false);
      setLinks({
        spotifyUrl: '',
        appleMusicUrl: '',
        audiomackUrl: '',
        boomplayUrl: '',
        youtubeUrl: '',
        tiktokUrl: '',
        instagramUrl: '',
        websiteUrl: '',
      });
      return;
    }
    const found = myProfiles.find((p) => p.id === val);
    if (!found) return;
    setTargetMode('existing');
    setSelectedProfileId(found.id);
    setArtistName(found.stageName);
    setPrimaryGenre(found.primaryGenre || 'Afrobeats / African');
    setSecondaryGenre(found.secondaryGenre || '');
    setDisambiguateSeparate(Boolean(found.disambiguateSeparate));
    setLinks({
      spotifyUrl: found.spotifyUrl || '',
      appleMusicUrl: found.appleMusicUrl || '',
      audiomackUrl: found.audiomackUrl || '',
      boomplayUrl: found.boomplayUrl || '',
      youtubeUrl: found.youtubeUrl || '',
      tiktokUrl: found.tiktokUrl || '',
      instagramUrl: found.instagramUrl || '',
      websiteUrl: found.websiteUrl || '',
    });
  };

  const handleMapToExactMatch = () => {
    if (!resolution.primaryMatch) return;
    const match = resolution.primaryMatch;
    setTargetMode('existing');
    setSelectedProfileId(match.id);
    setDisambiguateSeparate(false);
    setArtistName(match.stageName);
    setPrimaryGenre(match.primaryGenre || primaryGenre);
    setSecondaryGenre(match.secondaryGenre || '');
    setLinks((prev) => ({
      spotifyUrl: prev.spotifyUrl || match.spotifyUrl || '',
      appleMusicUrl: prev.appleMusicUrl || match.appleMusicUrl || '',
      audiomackUrl: prev.audiomackUrl || match.audiomackUrl || '',
      boomplayUrl: prev.boomplayUrl || match.boomplayUrl || '',
      youtubeUrl: prev.youtubeUrl || match.youtubeUrl || '',
      tiktokUrl: prev.tiktokUrl || match.tiktokUrl || '',
      instagramUrl: prev.instagramUrl || match.instagramUrl || '',
      websiteUrl: prev.websiteUrl || match.websiteUrl || '',
    }));
    addToast({
      title: `Mapped to Active Profile "${match.stageName}"`,
      description:
        'Existing store profiles matched by exact name; unlinked stores remain New Claimable Profile • Auto-Create.',
      variant: 'success',
    });
  };

  const handleChooseDisambiguate = () => {
    setTargetMode('new');
    setSelectedProfileId('');
    setDisambiguateSeparate(true);
    addToast({
      title: 'Separate Profile Record Selected',
      description:
        'Unlinked stores set to New Claimable Profile (Will Create on Delivery) for artist name disambiguation.',
      variant: 'info',
    });
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = artistName.trim();
    if (!cleanName) {
      addToast({
        title: 'Artist Name Required',
        description: 'Enter or select an artist name before saving.',
        variant: 'warning',
      });
      return;
    }

    const checks: Record<StoreMappingPlatformKey, { valid: boolean; normalized: string; error?: string }> = {
      spotify: validateAndNormalizeDspInput('spotify', links.spotifyUrl),
      appleMusic: validateAndNormalizeDspInput('appleMusic', links.appleMusicUrl),
      audiomack: validateAndNormalizeDspInput('audiomack', links.audiomackUrl),
      boomplay: validateAndNormalizeDspInput('boomplay', links.boomplayUrl),
      youtube: validateAndNormalizeDspInput('youtube', links.youtubeUrl),
      tiktok: validateAndNormalizeDspInput('tiktok', links.tiktokUrl),
      instagram: validateAndNormalizeDspInput('instagram', links.instagramUrl),
      website: validateAndNormalizeDspInput('website', links.websiteUrl),
    };

    const failed = Object.values(checks).find((c) => !c.valid);
    if (failed) {
      addToast({
        title: 'Invalid Store Link or ID',
        description: failed.error,
        variant: 'warning',
      });
      return;
    }

    const normalizedLinks = {
      spotifyUrl: checks.spotify.normalized,
      appleMusicUrl: checks.appleMusic.normalized,
      audiomackUrl: checks.audiomack.normalized,
      boomplayUrl: checks.boomplay.normalized,
      youtubeUrl: checks.youtube.normalized,
      tiktokUrl: checks.tiktok.normalized,
      instagramUrl: checks.instagram.normalized,
      websiteUrl: checks.website.normalized,
    };

    const finalResolution = resolveArtistStoreMappings({
      artistName: cleanName,
      links: normalizedLinks,
      workspaceProfiles: myProfiles,
      workspaceReleases: myReleases,
      excludeProfileId:
        targetMode === 'existing' ? activeExistingProfile?.id : null,
      includeTargetProfileId:
        targetMode === 'existing' ? activeExistingProfile?.id : null,
      disambiguateSeparate,
    });

    if (targetMode === 'existing' && activeExistingProfile) {
      updateArtistProfileItem(activeExistingProfile.id, {
        stageName: cleanName,
        primaryGenre,
        secondaryGenre: secondaryGenre.trim(),
        ...normalizedLinks,
        disambiguateSeparate,
        storeMappingModes: finalResolution.perStore,
      });
      closeClaimProfileModal();
      return;
    }

    // If an exact-name match exists and user has NOT asked to disambiguate separate, update that matched profile directly
    if (
      !disambiguateSeparate &&
      finalResolution.hasExactNameMatch &&
      finalResolution.primaryMatch
    ) {
      const target = finalResolution.primaryMatch;
      updateArtistProfileItem(target.id, {
        stageName: cleanName,
        primaryGenre,
        secondaryGenre: secondaryGenre.trim(),
        spotifyUrl: normalizedLinks.spotifyUrl || target.spotifyUrl,
        appleMusicUrl: normalizedLinks.appleMusicUrl || target.appleMusicUrl,
        audiomackUrl: normalizedLinks.audiomackUrl || target.audiomackUrl,
        boomplayUrl: normalizedLinks.boomplayUrl || target.boomplayUrl,
        youtubeUrl: normalizedLinks.youtubeUrl || target.youtubeUrl,
        tiktokUrl: normalizedLinks.tiktokUrl || target.tiktokUrl || '',
        instagramUrl:
          normalizedLinks.instagramUrl || target.instagramUrl || '',
        websiteUrl: normalizedLinks.websiteUrl || target.websiteUrl,
        disambiguateSeparate: false,
        storeMappingModes: finalResolution.perStore,
      });
      closeClaimProfileModal();
      return;
    }

    const ok = createArtistProfile({
      stageName: cleanName,
      primaryGenre,
      secondaryGenre: secondaryGenre.trim(),
      bio: '',
      avatarUrl: '',
      bannerUrl: '',
      ...normalizedLinks,
      disambiguateSeparate,
      storeMappingModes: finalResolution.perStore,
    });

    if (ok) {
      closeClaimProfileModal();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/75 backdrop-blur-sm"
      onClick={closeClaimProfileModal}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl h-full overflow-y-auto border-l border-[#2A303C] bg-[#1C2026] p-6 shadow-2xl flex flex-col justify-between gap-6"
      >
        <form onSubmit={handleSave} className="space-y-6">
          {/* Header */}
          <div className="flex items-start justify-between gap-4 pb-4 border-b border-[#2A303C]">
            <div>
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#60A5FA] mb-1">
                <BadgeCheck className="w-4 h-4 text-[#007BFF]" />
                <span>DSP Profile Mapping &amp; Claiming</span>
              </div>
              <h2 className="text-lg font-bold text-[#F8FAFC]">
                Claim / Link Artist Profile
              </h2>
              <p className="text-xs text-[#94A3B8] mt-1">
                Paste existing store URLs/URIs if you have them—or leave links
                blank to match by exact artist name or auto-create new
                claimable profiles on delivery.
              </p>
            </div>
            <button
              type="button"
              onClick={closeClaimProfileModal}
              aria-label="Close claim profile drawer"
              className="text-[#94A3B8] hover:text-[#F8FAFC] p-1 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Choose Saved Profile or Enter Artist Name */}
          <div className="space-y-4">
            {myProfiles.length > 0 && (
              <div>
                <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                  Workspace Profile Record
                </label>
                <select
                  value={targetMode === 'existing' ? selectedProfileId : ''}
                  onChange={(e) => handleSelectProfileDropdown(e.target.value)}
                  className="w-full rounded-lg border border-[#2A303C] bg-[#121418] px-3.5 py-2.5 text-sm text-[#F8FAFC] focus:outline-none focus:border-[#007BFF]"
                >
                  <option value="">
                    Enter Artist Name / Check Exact Match or New Profile
                  </option>
                  {myProfiles.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.stageName} (
                      {formatGenreLabel(p.primaryGenre, p.secondaryGenre)})
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                Artist Name *
              </label>
              <input
                type="text"
                required
                value={artistName}
                onChange={(e) => setArtistName(e.target.value)}
                placeholder="Enter exact artist stage name..."
                className="w-full rounded-lg border border-[#2A303C] bg-[#121418] px-3.5 py-2.5 text-sm text-[#F8FAFC] placeholder-[#64748B] focus:outline-none focus:border-[#007BFF]"
              />
            </div>

            <GenreSelector
              primaryGenre={primaryGenre}
              secondaryGenre={secondaryGenre}
              onPrimaryChange={setPrimaryGenre}
              onSecondaryChange={setSecondaryGenre}
            />
          </div>

          {/* Exact-Name Active Match Banner OR New Claimable Profile Notice */}
          {artistName.trim() && resolution.hasExactNameMatch && resolution.primaryMatch ? (
            <div className="rounded-xl border border-[#007BFF]/45 bg-[#007BFF]/10 p-4 space-y-3">
              <div className="flex items-start gap-3">
                <UserCheck className="w-5 h-5 text-[#60A5FA] shrink-0 mt-0.5" />
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-bold text-[#F8FAFC]">
                    Active Exact-Name Profile Found:{' '}
                    <span className="text-[#60A5FA]">
                      {resolution.primaryMatch.stageName}
                    </span>
                  </p>
                  <p className="text-[11px] text-[#CBD5E1] mt-1 leading-relaxed">
                    An active profile with this exact artist name already exists
                    in your workspace. Map to that active profile to deliver
                    cleanly to existing store pages, or create a separate
                    profile record if two artists share this name.
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleMapToExactMatch}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold border cursor-pointer ${
                    !disambiguateSeparate
                      ? 'bg-[#007BFF] border-[#007BFF] text-[#F8FAFC]'
                      : 'bg-[#121418] border-[#2A303C] text-[#CBD5E1] hover:border-[#007BFF]'
                  }`}
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Map to Active Profile</span>
                </button>
                <button
                  type="button"
                  onClick={handleChooseDisambiguate}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold border cursor-pointer ${
                    disambiguateSeparate
                      ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                      : 'bg-[#121418] border-[#2A303C] text-[#CBD5E1] hover:border-amber-400'
                  }`}
                >
                  <GitBranch className="w-3.5 h-3.5" />
                  <span>Create Separate Profile Record (Disambiguate)</span>
                </button>
              </div>
            </div>
          ) : (
            artistName.trim() && (
              <div className="rounded-xl border border-amber-500/35 bg-amber-500/10 p-4 flex items-start gap-3">
                <Sparkles className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
                <div className="text-[11px] text-[#CBD5E1] leading-relaxed">
                  <p className="font-semibold text-[#F8FAFC]">
                    No pasted link required — Automatic Store Provisioning
                  </p>
                  <p className="mt-0.5 text-[#94A3B8]">
                    Stores without a saved link or exact-name match automatically
                    use{' '}
                    <span className="text-amber-300 font-semibold">
                      New Claimable Profile (Will Create on Delivery)
                    </span>
                    . A new artist page for{' '}
                    <strong className="text-[#F8FAFC]">
                      {artistName.trim()}
                    </strong>{' '}
                    will be provisioned upon distribution and can be claimed
                    once live.
                  </p>
                </div>
              </div>
            )
          )}

          {/* Per-Platform Optional Paste Fields + Live Status Badges */}
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold text-[#F8FAFC]">
                Per-Store Mapping &amp; Paste Profile Link / URI (Optional)
              </p>
              <span className="text-[11px] text-[#94A3B8]">
                No link required to proceed
              </span>
            </div>

            <div className="space-y-3">
              {STORE_MAPPING_PLATFORMS.map((plat) => {
                const state = resolution.perStore[plat.key];
                const fieldValue = links[plat.urlField] || '';
                const placeholderMap: Record<StoreMappingPlatformKey, string> = {
                  spotify:
                    'Optional: https://open.spotify.com/artist/... or spotify:artist:...',
                  appleMusic:
                    'Optional: https://music.apple.com/artist/... or numeric ID',
                  audiomack: 'Optional: https://audiomack.com/handle or @handle',
                  boomplay:
                    'Optional: https://www.boomplay.com/artists/... or numeric ID',
                  youtube: 'Optional: https://www.youtube.com/@channel',
                  tiktok: 'Optional: https://www.tiktok.com/@handle or @handle',
                  instagram:
                    'Optional: https://www.instagram.com/handle or @handle',
                  website: 'Optional: https://artistwebsite.com',
                };

                return (
                  <div
                    key={plat.key}
                    className="rounded-lg border border-[#2A303C] bg-[#121418] p-3.5 space-y-2"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#F8FAFC]">
                        <Link2 className="w-3.5 h-3.5 text-[#007BFF]" />
                        <span>{plat.label}</span>
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded border text-[10px] font-semibold ${getMappingBadgeClass(
                          state.statusLabel
                        )}`}
                      >
                        {state.statusLabel}
                      </span>
                    </div>
                    <input
                      type="text"
                      value={fieldValue}
                      onChange={(e) =>
                        setLinks((prev) => ({
                          ...prev,
                          [plat.urlField]: e.target.value,
                        }))
                      }
                      placeholder={placeholderMap[plat.key]}
                      className="w-full rounded-md border border-[#2A303C] bg-[#1C2026] px-3 py-2 text-xs text-[#F8FAFC] placeholder-[#64748B] focus:outline-none focus:border-[#007BFF]"
                    />
                    <p className="text-[11px] text-[#94A3B8]">
                      {state.mode === 'link'
                        ? `Link Saved — deliveries to ${plat.label} will map directly to this pasted profile URL/ID.`
                        : state.mode === 'exact_match'
                          ? `Active Exact-Name Profile matched (${state.artistNameUsed}) — ready to deliver without pasting a link.`
                          : `New Claimable Profile (Will Create on Delivery) — a new ${plat.label} profile for "${
                              artistName.trim() || 'Artist'
                            }" will be provisioned on release and can be claimed once live.`}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Store Approval Guidance */}
          <div className="rounded-lg border border-[#2A303C] bg-[#121418] p-3.5 flex items-start gap-2.5 text-[11px] text-[#94A3B8]">
            <AlertCircle className="w-4 h-4 text-[#007BFF] shrink-0 mt-0.5" />
            <span>
              Final verification badges, artist page merges, and special access
              approvals are granted directly by each respective store (Spotify
              for Artists, Apple Music for Artists, Audiomack, Boomplay, and
              YouTube).
            </span>
          </div>

          <div className="pt-4 border-t border-[#2A303C] flex flex-wrap items-center justify-end gap-3">
            <button
              type="button"
              onClick={closeClaimProfileModal}
              className="px-4 py-2 rounded-lg border border-[#2A303C] bg-[#121418] text-xs font-medium text-[#94A3B8] hover:text-[#F8FAFC] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2.5 rounded-lg bg-[#007BFF] hover:bg-[#0056D2] text-xs font-semibold text-[#F8FAFC] cursor-pointer"
            >
              {targetMode === 'existing' ||
              (!disambiguateSeparate &&
                resolution.hasExactNameMatch &&
                resolution.primaryMatch)
                ? 'Save Profile Mapping'
                : 'Save New Claimable Profile'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
