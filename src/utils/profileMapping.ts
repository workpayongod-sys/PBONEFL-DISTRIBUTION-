import {
  ArtistProfile,
  Release,
  StoreMappingPlatformKey,
  StoreMappingResolutionStatus,
  StoreProfileMappingState,
} from '../types';
import { normalizeDspStatus } from './currency';

export interface StoreMappingPlatformMeta {
  key: StoreMappingPlatformKey;
  urlField:
    | 'spotifyUrl'
    | 'appleMusicUrl'
    | 'audiomackUrl'
    | 'boomplayUrl'
    | 'youtubeUrl'
    | 'tiktokUrl'
    | 'instagramUrl'
    | 'websiteUrl';
  label: string;
  storeMatchNames: string[];
  isCoreDsp: boolean;
}

export const STORE_MAPPING_PLATFORMS: StoreMappingPlatformMeta[] = [
  {
    key: 'spotify',
    urlField: 'spotifyUrl',
    label: 'Spotify',
    storeMatchNames: ['Spotify'],
    isCoreDsp: true,
  },
  {
    key: 'appleMusic',
    urlField: 'appleMusicUrl',
    label: 'Apple Music',
    storeMatchNames: ['Apple Music', 'iTunes Store'],
    isCoreDsp: true,
  },
  {
    key: 'audiomack',
    urlField: 'audiomackUrl',
    label: 'Audiomack',
    storeMatchNames: ['Audiomack'],
    isCoreDsp: true,
  },
  {
    key: 'boomplay',
    urlField: 'boomplayUrl',
    label: 'Boomplay',
    storeMatchNames: ['Boomplay'],
    isCoreDsp: true,
  },
  {
    key: 'youtube',
    urlField: 'youtubeUrl',
    label: 'YouTube OAC',
    storeMatchNames: ['YouTube Music', 'YouTube Content ID'],
    isCoreDsp: true,
  },
  {
    key: 'tiktok',
    urlField: 'tiktokUrl',
    label: 'TikTok',
    storeMatchNames: ['TikTok', 'CapCut'],
    isCoreDsp: false,
  },
  {
    key: 'instagram',
    urlField: 'instagramUrl',
    label: 'Instagram',
    storeMatchNames: ['Instagram Reels & Stories', 'Facebook Music'],
    isCoreDsp: false,
  },
  {
    key: 'website',
    urlField: 'websiteUrl',
    label: 'Website',
    storeMatchNames: [],
    isCoreDsp: false,
  },
];

export type LinkDraftValues = {
  spotifyUrl?: string;
  appleMusicUrl?: string;
  audiomackUrl?: string;
  boomplayUrl?: string;
  youtubeUrl?: string;
  tiktokUrl?: string;
  instagramUrl?: string;
  websiteUrl?: string;
};

export interface ProfileMappingResolutionResult {
  normalizedArtistName: string;
  exactNameMatches: ArtistProfile[];
  primaryMatch: ArtistProfile | null;
  hasExactNameMatch: boolean;
  perStore: Record<StoreMappingPlatformKey, StoreProfileMappingState>;
}

/**
 * Checks whether an active saved profile has an established presence on a given store
 * (either via saved URL, submitted/connected DSP claim status, or a non-taken-down release delivered to that store).
 */
function hasActiveStorePresence(
  profile: ArtistProfile,
  plat: StoreMappingPlatformMeta,
  releases: Release[]
): boolean {
  const existingUrl = (profile[plat.urlField] || '').trim();
  if (existingUrl) return true;

  if (
    plat.key === 'spotify' ||
    plat.key === 'appleMusic' ||
    plat.key === 'audiomack' ||
    plat.key === 'boomplay'
  ) {
    const claimStatus = normalizeDspStatus(profile.dspVerification?.[plat.key]);
    if (
      claimStatus === 'Verified / Connected' ||
      claimStatus === 'Claim Submitted'
    ) {
      return true;
    }
  }

  const profileNameLower = profile.stageName.trim().toLowerCase();
  const hasReleaseOnStore = releases.some((rel) => {
    if (rel.status === 'Taken Down') return false;
    const belongsToProfile =
      rel.artistProfileId === profile.id ||
      rel.primaryArtist.trim().toLowerCase() === profileNameLower;
    if (!belongsToProfile) return false;
    if (plat.storeMatchNames.length === 0) return false;
    return rel.stores.some((s) => plat.storeMatchNames.includes(s));
  });

  return hasReleaseOnStore;
}

/**
 * Resolves per-store profile mapping states when an artist provides optional links
 * OR leaves links blank and relies on exact-name matching / auto-creation.
 */
export function resolveArtistStoreMappings(params: {
  artistName: string;
  links: LinkDraftValues;
  workspaceProfiles: ArtistProfile[];
  workspaceReleases: Release[];
  excludeProfileId?: string | null;
  disambiguateSeparate?: boolean;
  includeTargetProfileId?: string | null;
}): ProfileMappingResolutionResult {
  const cleanName = params.artistName.trim();
  const normalizedName = cleanName.toLowerCase();

  const exactNameMatches = normalizedName
    ? params.workspaceProfiles.filter((p) => {
        if (params.excludeProfileId && p.id === params.excludeProfileId) {
          return false;
        }
        return p.stageName.trim().toLowerCase() === normalizedName;
      })
    : [];

  // When inspecting/using an already-selected profile itself (e.g. UploadWizard or Claim Drawer),
  // we also evaluate against that target profile if not excluded.
  const targetProfile = params.includeTargetProfileId
    ? params.workspaceProfiles.find(
        (p) => p.id === params.includeTargetProfileId
      ) || null
    : null;

  const primaryMatch = exactNameMatches[0] || null;
  const effectiveMatch = primaryMatch || targetProfile;
  const hasExactNameMatch = exactNameMatches.length > 0;
  const separate = Boolean(params.disambiguateSeparate);

  const perStore = {} as Record<
    StoreMappingPlatformKey,
    StoreProfileMappingState
  >;

  for (const plat of STORE_MAPPING_PLATFORMS) {
    const pastedUrl = (params.links[plat.urlField] || '').trim();
    if (pastedUrl) {
      perStore[plat.key] = {
        mode: 'link',
        statusLabel: 'Link Saved',
        matchedProfileId: effectiveMatch?.id,
        disambiguateSeparate: separate,
        artistNameUsed: cleanName,
      };
      continue;
    }

    if (!separate && cleanName && effectiveMatch) {
      const activeOnStore = hasActiveStorePresence(
        effectiveMatch,
        plat,
        params.workspaceReleases
      );
      if (activeOnStore) {
        perStore[plat.key] = {
          mode: 'exact_match',
          statusLabel: 'Active Exact Name • Ready',
          matchedProfileId: effectiveMatch.id,
          disambiguateSeparate: false,
          artistNameUsed: cleanName,
        };
        continue;
      }
    }

    perStore[plat.key] = {
      mode: 'new_claimable',
      statusLabel: 'New Claimable Profile • Auto-Create',
      disambiguateSeparate: separate,
      artistNameUsed: cleanName,
    };
  }

  return {
    normalizedArtistName: normalizedName,
    exactNameMatches,
    primaryMatch,
    hasExactNameMatch,
    perStore,
  };
}

export function getMappingBadgeClass(
  status: StoreMappingResolutionStatus
): string {
  if (status === 'Link Saved') {
    return 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300';
  }
  if (status === 'Active Exact Name • Ready') {
    return 'border-[#007BFF]/45 bg-[#007BFF]/15 text-[#60A5FA]';
  }
  return 'border-amber-500/40 bg-amber-500/15 text-amber-300';
}
