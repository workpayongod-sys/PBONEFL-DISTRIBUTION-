import React, { useState } from 'react';
import {
  Calendar,
  Check,
  Clock,
  Copy,
  ExternalLink,
  Link2,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatGenreLabel } from '../data/seedData';
import { Release } from '../types';
import {
  formatReleaseDateCountdown,
  isReleaseInFuture,
} from '../utils/audioSynth';
import { formatSingleLinePLabel, sanitizeExternalUrl } from '../utils/currency';
import { StatusBadge } from './StatusBadge';

interface ReleaseSmartLinkCardProps {
  release: Release;
  onOpenSmartLink: (slug: string) => void;
  onCopied?: (url: string) => void;
  compact?: boolean;
}

const PRIORITY_STORE_ORDER = [
  'Spotify',
  'Apple Music',
  'Audiomack',
  'Boomplay',
  'YouTube Music',
  'TikTok',
];

function getLiveDspUrl(release: Release, storeName: string): string | null {
  if (release.status !== 'Live' || !release.dspLinks) return null;
  const normalized = storeName.toLowerCase();
  if (normalized === 'spotify') {
    return sanitizeExternalUrl(release.dspLinks.spotify);
  }
  if (normalized === 'apple music' || normalized === 'itunes store') {
    return sanitizeExternalUrl(release.dspLinks.appleMusic);
  }
  if (normalized === 'audiomack') {
    return sanitizeExternalUrl(release.dspLinks.audiomack);
  }
  if (normalized === 'boomplay') {
    return sanitizeExternalUrl(release.dspLinks.boomplay);
  }
  if (normalized === 'youtube music' || normalized === 'youtube content id') {
    return sanitizeExternalUrl(release.dspLinks.youtubeMusic);
  }
  return null;
}

export const ReleaseSmartLinkCard: React.FC<ReleaseSmartLinkCardProps> = ({
  release,
  onOpenSmartLink,
  onCopied,
  compact = false,
}) => {
  const { addToast } = useStore();
  const [copied, setCopied] = useState(false);
  const [preSavedSpotify, setPreSavedSpotify] = useState(false);
  const [preSavedApple, setPreSavedApple] = useState(false);

  const isFuture = isReleaseInFuture(release.releaseDate, release.status);
  const countdown = formatReleaseDateCountdown(release.releaseDate);

  const shareUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/release/${release.slug}`
      : `/release/${release.slug}`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      onCopied?.(shareUrl);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(true);
      onCopied?.(shareUrl);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleSpotifyPreSave = () => {
    setPreSavedSpotify(true);
    addToast({
      title: 'Spotify Pre-Save Confirmed',
      description: `"${release.title}" will automatically land in your Spotify library on ${countdown.formattedDate}.`,
      variant: 'success',
    });
  };

  const handleApplePreAdd = () => {
    setPreSavedApple(true);
    addToast({
      title: 'Apple Music Pre-Add Confirmed',
      description: `"${release.title}" has been queued to download to your Apple Music library on ${countdown.formattedDate}.`,
      variant: 'success',
    });
  };

  // Prioritize flagship stores present on the release, then fill with remaining selected stores
  const orderedStores = [
    ...PRIORITY_STORE_ORDER.filter((s) => release.stores.includes(s)),
    ...release.stores.filter((s) => !PRIORITY_STORE_ORDER.includes(s)),
  ];
  const maxPills = compact ? 6 : 8;
  const visibleStores = orderedStores.slice(0, maxPills);
  const remainingCount = Math.max(0, orderedStores.length - visibleStores.length);

  const preSaveStatus = (() => {
    if (release.status === 'Live') {
      return {
        label: 'Live on Stores',
        cls: 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300',
      };
    }
    if (release.status === 'Taken Down') {
      return {
        label: 'Taken Down',
        cls: 'bg-[#1C2026] border-[#2A303C] text-[#94A3B8]',
      };
    }
    if (release.status === 'Action Required') {
      return {
        label: 'Pre-Save Paused',
        cls: 'bg-red-500/15 border-red-500/35 text-red-300',
      };
    }
    if (isFuture) {
      return {
        label: `Pre-Save Active · ${countdown.countdownLabel}`,
        cls: 'bg-[#007BFF]/15 border-[#007BFF]/40 text-[#60A5FA]',
      };
    }
    if (
      release.status === 'Approved' ||
      release.status === 'Processing' ||
      Boolean(release.preSaveDate)
    ) {
      return {
        label: 'Pre-Save Active',
        cls: 'bg-[#007BFF]/15 border-[#007BFF]/40 text-[#60A5FA]',
      };
    }
    return {
      label: 'Pre-Save Ready',
      cls: 'bg-amber-500/15 border-amber-500/35 text-amber-300',
    };
  })();

  const genreText = formatGenreLabel(
    release.primaryGenre || release.genre,
    release.secondaryGenre
  );
  const pLineCredit = formatSingleLinePLabel(release);

  return (
    <div className="rounded-xl border border-[#2A303C] bg-[#121418] p-3.5 space-y-3">
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#F8FAFC]">
          <Link2 className="w-3.5 h-3.5 text-[#007BFF]" />
          <span>{isFuture ? 'Pre-Save Smart Link' : 'Smart Link'}</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span
            className={`px-2 py-0.5 rounded border text-[10px] font-semibold whitespace-nowrap ${preSaveStatus.cls}`}
          >
            {preSaveStatus.label}
          </span>
          {!compact && <StatusBadge status={release.status} compact />}
        </div>
      </div>

      {/* Countdown Strip for Scheduled Future Releases */}
      {isFuture && (
        <div className="rounded-lg border border-[#007BFF]/30 bg-[#007BFF]/10 p-2.5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Calendar className="w-3.5 h-3.5 text-[#007BFF] shrink-0" />
            <span className="text-xs font-semibold text-[#F8FAFC] truncate">
              Drops on {countdown.formattedDate}
            </span>
          </div>
          <span className="px-2 py-0.5 rounded border border-[#007BFF]/40 bg-[#121418] text-[10px] font-mono-tabular font-bold text-[#60A5FA] shrink-0">
            {countdown.daysRemaining === 0
              ? 'Drops Tonight'
              : `${countdown.daysRemaining}d to go`}
          </span>
        </div>
      )}

      {/* Artwork + Release Credit Summary */}
      <div className="flex items-center gap-3 min-w-0">
        <div
          className={`${
            compact ? 'w-12 h-12' : 'w-14 h-14'
          } rounded-lg overflow-hidden border border-[#2A303C] bg-[#1C2026] shrink-0 relative`}
        >
          <img
            src={release.coverArtUrl}
            alt={`${release.title} cover art`}
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
          {isFuture && (
            <div className="absolute top-1 right-1 px-1 py-0.2 rounded bg-black/80 text-[8px] font-bold text-[#60A5FA]">
              PRE
            </div>
          )}
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-bold text-[#F8FAFC] truncate">
            {release.title}
          </p>
          <p className="text-[11px] text-[#94A3B8] truncate">
            {release.primaryArtist}
            {release.featuredArtists ? ` feat. ${release.featuredArtists}` : ''}
          </p>
          <div className="flex items-center gap-2 mt-0.5 text-[10px] text-[#94A3B8] min-w-0">
            <span className="truncate">{genreText}</span>
            <span className="shrink-0 text-[#475569]">·</span>
            <span className="text-[#CBD5E1] font-medium whitespace-nowrap truncate">
              {pLineCredit}
            </span>
          </div>
        </div>
      </div>

      {/* Interactive Pre-Save Action Buttons (Future Releases) */}
      {isFuture && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
          <button
            type="button"
            onClick={handleSpotifyPreSave}
            className={`flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap ${
              preSavedSpotify
                ? 'border border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                : 'bg-[#1DB954] hover:bg-[#1aa34a] text-black font-bold'
            }`}
          >
            {preSavedSpotify ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-400" />
                <span>Pre-Saved on Spotify ✓</span>
              </>
            ) : (
              <span>Pre-Save on Spotify</span>
            )}
          </button>

          <button
            type="button"
            onClick={handleApplePreAdd}
            className={`flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap ${
              preSavedApple
                ? 'border border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                : 'bg-[#FA243C] hover:bg-[#d91f34] text-[#F8FAFC] font-bold'
            }`}
          >
            {preSavedApple ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-400" />
                <span>Pre-Added on Apple ✓</span>
              </>
            ) : (
              <span>Pre-Add on Apple Music</span>
            )}
          </button>
        </div>
      )}

      {/* Shareable Smart Link URL + Copy Smart Link */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-2 rounded-lg border border-[#2A303C] bg-[#1C2026] p-2">
        <span className="text-[11px] text-[#CBD5E1] font-mono-tabular truncate flex-1 px-1">
          {shareUrl}
        </span>
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={handleCopy}
            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              copied
                ? 'border-emerald-500/45 bg-emerald-500/15 text-emerald-300'
                : 'border-[#2A303C] bg-[#121418] hover:border-[#007BFF] text-[#F8FAFC]'
            }`}
          >
            {copied ? (
              <>
                <Check className="w-3 h-3 text-emerald-400" />
                <span>Copied!</span>
              </>
            ) : (
              <>
                <Copy className="w-3 h-3 text-[#007BFF]" />
                <span>Copy Smart Link</span>
              </>
            )}
          </button>
          <button
            type="button"
            onClick={() => onOpenSmartLink(release.slug)}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-[#007BFF] hover:bg-[#0056D2] text-[11px] font-semibold text-[#F8FAFC] cursor-pointer whitespace-nowrap"
          >
            <span>{isFuture ? 'Open Pre-Save' : 'Open'}</span>
            <ExternalLink className="w-3 h-3" />
          </button>
        </div>
      </div>

      {/* Store Destination Pills (Listen Now / Available Stores) */}
      {visibleStores.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          {visibleStores.map((storeName) => {
            const liveUrl = getLiveDspUrl(release, storeName);
            if (liveUrl) {
              return (
                <a
                  key={storeName}
                  href={liveUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border border-[#007BFF]/40 bg-[#007BFF]/10 hover:bg-[#007BFF]/20 text-[10px] font-medium text-[#60A5FA]"
                >
                  <span>{storeName}</span>
                  <ExternalLink className="w-2.5 h-2.5" />
                </a>
              );
            }
            return (
              <span
                key={storeName}
                className="px-2 py-0.5 rounded-md border border-[#2A303C] bg-[#1C2026] text-[10px] font-medium text-[#CBD5E1]"
              >
                {storeName}
              </span>
            );
          })}
          {remainingCount > 0 && (
            <span className="px-2 py-0.5 rounded-md border border-[#2A303C] bg-[#1C2026] text-[10px] font-medium text-[#94A3B8]">
              +{remainingCount} more
            </span>
          )}
        </div>
      )}
    </div>
  );
};
