import React, { useState } from 'react';
import {
  ArrowLeft,
  Calendar,
  Check,
  Clock,
  Copy,
  ExternalLink,
  FileText,
  Music2,
  Sparkles,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatGenreLabel } from '../data/seedData';
import {
  formatReleaseDateCountdown,
  isReleaseInFuture,
} from '../utils/audioSynth';
import { formatSingleLinePLabel, sanitizeExternalUrl } from '../utils/currency';
import { AudioPlayer } from './AudioPlayer';
import { StatusBadge } from './StatusBadge';

export const SmartLinkPage: React.FC<{ slug: string }> = ({ slug }) => {
  const { releases, closeSmartLink, addToast } = useStore();
  const [copied, setCopied] = useState(false);
  const [showLyricsTrackId, setShowLyricsTrackId] = useState<string | null>(
    null
  );
  const [preSavedStores, setPreSavedStores] = useState<Record<string, boolean>>(
    {}
  );

  const release = releases.find((r) => r.slug === slug);

  if (!release) {
    return (
      <div className="min-h-screen bg-[#121418] text-[#F8FAFC] flex items-center justify-center p-6">
        <div className="max-w-md w-full rounded-xl border border-[#2A303C] bg-[#1C2026] p-8 text-center">
          <img
            src="/assets/aistudio/file_0000000055a881f4836ecd91b6e6f2da_813959f5.png"
            alt="PBONEFL Distribution Logo"
            className="w-14 h-14 rounded-xl object-cover border border-[#2A303C] bg-black mx-auto mb-4"
          />
          <h1 className="text-xl font-bold text-[#F8FAFC]">
            Release Link Not Found
          </h1>
          <p className="text-xs text-[#94A3B8] mt-2 leading-relaxed">
            No release matches <span className="font-mono-tabular">/release/{slug}</span>.
            The release may have been removed or created in another browser
            session.
          </p>
          <button
            type="button"
            onClick={closeSmartLink}
            className="mt-6 inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#007BFF] hover:bg-[#0056D2] text-xs font-semibold text-[#F8FAFC] cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to PBONEFL Distribution</span>
          </button>
        </div>
      </div>
    );
  }

  const isFuture = isReleaseInFuture(release.releaseDate, release.status);
  const countdown = formatReleaseDateCountdown(release.releaseDate);

  const handlePreSave = (storeKey: string, storeName: string) => {
    setPreSavedStores((prev) => ({ ...prev, [storeKey]: true }));
    addToast({
      title: `${storeName} Pre-Save Confirmed!`,
      description: `"${release.title}" has been pre-saved. It will be added to your library automatically when it drops on ${countdown.formattedDate}.`,
      variant: 'success',
    });
  };

  const storeEntries: {
    key: keyof typeof release.dspLinks;
    storeName: string;
    preSaveAction: string;
    listenAction: string;
    brandColor: string;
    badgeText: string;
  }[] = [
    {
      key: 'spotify',
      storeName: 'Spotify',
      preSaveAction: 'Pre-Save on Spotify',
      listenAction: 'Listen on Spotify',
      brandColor: '#1DB954',
      badgeText: 'Spotify',
    },
    {
      key: 'appleMusic',
      storeName: 'Apple Music',
      preSaveAction: 'Pre-Add on Apple Music',
      listenAction: 'Listen on Apple Music',
      brandColor: '#FA243C',
      badgeText: 'Apple Music',
    },
    {
      key: 'boomplay',
      storeName: 'Boomplay',
      preSaveAction: 'Pre-Save on Boomplay',
      listenAction: 'Listen on Boomplay',
      brandColor: '#00A8FF',
      badgeText: 'Boomplay',
    },
    {
      key: 'audiomack',
      storeName: 'Audiomack',
      preSaveAction: 'Pre-Save on Audiomack',
      listenAction: 'Listen on Audiomack',
      brandColor: '#FFA200',
      badgeText: 'Audiomack',
    },
    {
      key: 'youtubeMusic',
      storeName: 'YouTube Music',
      preSaveAction: 'Set Reminder on YouTube Music',
      listenAction: 'Watch / Listen on YouTube Music',
      brandColor: '#FF0000',
      badgeText: 'YouTube',
    },
  ];

  const shareUrl = `${window.location.origin}/release/${release.slug}`;

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      addToast({
        title: 'Smart Link Copied',
        description: shareUrl,
        variant: 'success',
      });
      setTimeout(() => setCopied(false), 2000);
    } catch {
      addToast({
        title: 'Share URL Ready',
        description: shareUrl,
        variant: 'info',
      });
    }
  };

  return (
    <div className="min-h-screen bg-[#121418] text-[#F8FAFC] flex flex-col">
      {/* Top Bar */}
      <div className="border-b border-[#2A303C] bg-[#121418]/90 px-4 sm:px-8 h-14 flex items-center justify-between sticky top-0 z-20 backdrop-blur-md">
        <button
          type="button"
          onClick={closeSmartLink}
          className="inline-flex items-center gap-2 text-xs font-medium text-[#94A3B8] hover:text-[#F8FAFC] transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to PBONEFL Distribution</span>
        </button>

        <button
          type="button"
          onClick={handleCopyLink}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#2A303C] bg-[#1C2026] hover:border-[#007BFF] text-xs font-medium text-[#F8FAFC] cursor-pointer transition-colors"
        >
          {copied ? (
            <Check className="w-3.5 h-3.5 text-emerald-400" />
          ) : (
            <Copy className="w-3.5 h-3.5 text-[#007BFF]" />
          )}
          <span>{copied ? 'Copied' : 'Copy Share Link'}</span>
        </button>
      </div>

      {/* Centered Smart Link Card */}
      <main className="flex-1 flex items-center justify-center px-4 py-8 sm:py-12">
        <div className="w-full max-w-lg rounded-2xl border border-[#2A303C] bg-[#1C2026] overflow-hidden shadow-2xl">
          {/* Cover Art & Header */}
          <div className="p-6 sm:p-8 text-center border-b border-[#2A303C] bg-gradient-to-b from-[#222834] via-[#1C2026] to-[#121418]">
            <div className="w-48 h-48 sm:w-56 sm:h-56 mx-auto rounded-xl overflow-hidden border border-[#2A303C] shadow-2xl bg-[#121418] relative group">
              <img
                src={release.coverArtUrl}
                alt={release.title}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
              {isFuture && (
                <div className="absolute top-2.5 right-2.5 px-2 py-0.5 rounded-md border border-[#007BFF]/60 bg-[#121418]/90 text-[10px] font-bold text-[#60A5FA] backdrop-blur-sm">
                  PRE-SAVE
                </div>
              )}
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
              <StatusBadge status={release.status} compact />
              {isFuture ? (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded border border-[#007BFF]/45 bg-[#007BFF]/15 text-[11px] font-semibold text-[#60A5FA]">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#007BFF] animate-pulse" />
                  Pre-Save Mode Active
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded border border-emerald-500/40 bg-emerald-500/15 text-[11px] font-semibold text-emerald-400">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                  Live on Stores
                </span>
              )}
            </div>

            <h1 className="text-2xl font-bold text-[#F8FAFC] mt-3">
              {release.title}
            </h1>
            <p className="text-sm text-[#94A3B8] mt-1 font-medium">
              {release.primaryArtist}
              {release.featuredArtists ? ` feat. ${release.featuredArtists}` : ''}
            </p>
            <p className="text-xs text-[#64748B] font-mono-tabular mt-1.5">
              {release.type} ·{' '}
              {formatGenreLabel(
                release.primaryGenre || release.genre,
                release.secondaryGenre
              )}
            </p>

            {/* Countdown Banner in Pre-Save Mode */}
            {isFuture && (
              <div className="mt-4 rounded-xl border border-[#007BFF]/35 bg-[#121418] p-4 text-center space-y-1.5 shadow-inner">
                <div className="flex items-center justify-center gap-2 text-xs font-semibold text-[#F8FAFC]">
                  <Calendar className="w-4 h-4 text-[#007BFF]" />
                  <span>Drops on {countdown.formattedDate}</span>
                </div>
                <div className="flex items-center justify-center gap-2 pt-0.5">
                  <span className="px-3 py-1 rounded-md border border-[#2A303C] bg-[#1C2026] text-xs font-mono-tabular font-bold text-[#60A5FA]">
                    {countdown.daysRemaining === 0
                      ? 'Drops Tonight at Midnight'
                      : countdown.daysRemaining === 1
                      ? 'Drops Tomorrow'
                      : `${countdown.daysRemaining} Days to Go`}
                  </span>
                  {release.releaseTimezone && (
                    <span className="text-[11px] text-[#94A3B8] font-medium">
                      · {release.releaseTimezone}
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-[#94A3B8] pt-1">
                  Pre-save now to have &quot;{release.title}&quot; automatically added to your music library on release day.
                </p>
              </div>
            )}

            {!isFuture && (
              <p className="text-xs text-[#CBD5E1] font-mono-tabular mt-2">
                Released {countdown.formattedDate}
              </p>
            )}

            <p className="text-xs text-[#CBD5E1] font-medium mt-2 whitespace-nowrap truncate">
              {formatSingleLinePLabel(release)}
            </p>
          </div>

          {/* Audio Preview */}
          <div className="p-5 sm:p-6 border-b border-[#2A303C] space-y-3">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold text-[#94A3B8]">
                Audio Preview ({release.tracks.length}{' '}
                {release.tracks.length === 1 ? 'Track' : 'Tracks'})
              </p>
              <span className="text-[11px] text-[#60A5FA] font-medium">
                30s Master Sample
              </span>
            </div>
            {release.tracks.map((trk) => {
              const hasLyrics = Boolean(
                trk.plainLyrics?.trim() || trk.syncedLyrics?.trim()
              );
              const expanded = showLyricsTrackId === trk.id;
              return (
                <div key={trk.id} className="space-y-2">
                  <AudioPlayer
                    title={`${trk.trackNumber}. ${trk.title}`}
                    subtitle={
                      trk.songwriters
                        ? `Writers: ${trk.songwriters}`
                        : release.primaryArtist
                    }
                    audioUrl={trk.audioUrl}
                    synthSeed={trk.synthSeed || trk.trackNumber}
                    durationSec={trk.durationSec}
                    compact
                  />
                  {hasLyrics && (
                    <div>
                      <button
                        type="button"
                        onClick={() =>
                          setShowLyricsTrackId(expanded ? null : trk.id)
                        }
                        className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#60A5FA] hover:text-[#F8FAFC] cursor-pointer"
                      >
                        <FileText className="w-3 h-3" />
                        <span>
                          {expanded ? 'Hide Lyrics' : 'View Lyrics & Credits'}
                        </span>
                      </button>
                      {expanded && (
                        <div className="mt-2 rounded-lg border border-[#2A303C] bg-[#121418] p-3 text-xs text-[#CBD5E1] whitespace-pre-wrap max-h-40 overflow-y-auto font-mono-tabular">
                          {trk.syncedLyrics?.trim() || trk.plainLyrics}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Streaming Store Buttons / Pre-Save Mode vs Listen Now Mode */}
          <div className="p-5 sm:p-6 space-y-2.5">
            <div className="flex items-center justify-between mb-2">
              <p className="text-xs font-semibold text-[#94A3B8]">
                {isFuture ? 'Choose Your Music Service to Pre-Save' : 'Choose Your Music Service'}
              </p>
              {isFuture && (
                <span className="text-[10px] text-[#60A5FA] font-semibold">
                  Pre-Save Direct
                </span>
              )}
            </div>

            {storeEntries.map((entry) => {
              const rawUrl = release.dspLinks?.[entry.key];
              const safeUrl = sanitizeExternalUrl(rawUrl);
              const isPreSaved = Boolean(preSavedStores[entry.key]);

              // PRE-SAVE MODE (Scheduled in future)
              if (isFuture) {
                return (
                  <div
                    key={entry.key}
                    className="w-full flex items-center justify-between px-4 py-3 rounded-xl border border-[#2A303C] bg-[#121418] hover:border-[#007BFF] transition-all"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: entry.brandColor }}
                      />
                      <div className="min-w-0">
                        <span className="text-sm font-semibold text-[#F8FAFC] block truncate">
                          {entry.storeName}
                        </span>
                        <span className="text-[10px] text-[#94A3B8] block">
                          Auto-adds on {countdown.formattedDate}
                        </span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => handlePreSave(entry.key, entry.storeName)}
                      className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                        isPreSaved
                          ? 'border border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                          : entry.key === 'spotify'
                          ? 'bg-[#1DB954] hover:bg-[#1aa34a] text-black font-bold shadow-md'
                          : entry.key === 'appleMusic'
                          ? 'bg-[#FA243C] hover:bg-[#d91f34] text-[#F8FAFC] font-bold shadow-md'
                          : 'bg-[#007BFF] hover:bg-[#0056D2] text-[#F8FAFC]'
                      }`}
                    >
                      {isPreSaved ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-400" />
                          <span>Pre-Saved ✓</span>
                        </>
                      ) : (
                        <span>
                          {entry.key === 'appleMusic'
                            ? 'Pre-Add'
                            : 'Pre-Save'}
                        </span>
                      )}
                    </button>
                  </div>
                );
              }

              // STANDARD LISTEN NOW MODE (Today, past, or Live)
              if (safeUrl) {
                return (
                  <a
                    key={entry.key}
                    href={safeUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full flex items-center justify-between px-4 py-3 rounded-xl border border-[#2A303C] bg-[#121418] hover:border-[#007BFF] hover:bg-[#007BFF]/10 transition-colors"
                  >
                    <div className="flex items-center gap-3">
                      <div
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: entry.brandColor }}
                      />
                      <span className="text-sm font-semibold text-[#F8FAFC]">
                        {entry.listenAction}
                      </span>
                    </div>
                    <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md bg-[#007BFF] text-xs font-semibold text-[#F8FAFC]">
                      <span>Listen Now</span>
                      <ExternalLink className="w-3 h-3" />
                    </span>
                  </a>
                );
              }

              return (
                <div
                  key={entry.key}
                  className="w-full flex items-center justify-between px-4 py-3 rounded-xl border border-[#2A303C] bg-[#121418]/60 opacity-80"
                >
                  <div className="flex items-center gap-3">
                    <Music2 className="w-4 h-4 text-[#64748B]" />
                    <span className="text-sm font-medium text-[#CBD5E1]">
                      {entry.listenAction}
                    </span>
                  </div>
                  <span className="text-[11px] font-medium text-[#94A3B8]">
                    {release.status === 'Live'
                      ? 'Live on Store'
                      : 'In Delivery'}
                  </span>
                </div>
              );
            })}
          </div>

          <div className="px-6 py-4 border-t border-[#2A303C] bg-[#121418] text-center">
            <p className="text-[11px] text-[#94A3B8]">
              Distributed via PBONEFL DISTRIBUTION · UPC{' '}
              <span className="font-mono-tabular">{release.upc}</span>
            </p>
          </div>
        </div>
      </main>
    </div>
  );
};
