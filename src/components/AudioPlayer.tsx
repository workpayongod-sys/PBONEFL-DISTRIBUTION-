import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Pause, Play, Volume2 } from 'lucide-react';
import { formatDuration, getSynthesizedTrackUrl } from '../utils/audioSynth';

interface AudioPlayerProps {
  title: string;
  subtitle?: string;
  audioUrl?: string;
  synthSeed?: number;
  durationSec?: number;
  compact?: boolean;
}

export const AudioPlayer: React.FC<AudioPlayerProps> = ({
  title,
  subtitle,
  audioUrl,
  synthSeed = 1,
  durationSec = 10,
  compact = false,
}) => {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [actualDuration, setActualDuration] = useState<number>(durationSec);

  const resolvedSrc = useMemo(() => {
    if (audioUrl) return audioUrl;
    return getSynthesizedTrackUrl(synthSeed);
  }, [audioUrl, synthSeed]);

  useEffect(() => {
    setIsPlaying(false);
    setCurrentTime(0);
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
  }, [resolvedSrc]);

  const togglePlay = () => {
    const el = audioRef.current;
    if (!el) return;
    if (isPlaying) {
      el.pause();
      setIsPlaying(false);
    } else {
      el.play()
        .then(() => setIsPlaying(true))
        .catch(() => setIsPlaying(false));
    }
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const next = Number(e.target.value);
    setCurrentTime(next);
    if (audioRef.current) {
      audioRef.current.currentTime = next;
    }
  };

  const displayDuration =
    audioUrl && actualDuration > 0 ? actualDuration : actualDuration || durationSec;

  const progressPct =
    displayDuration > 0 ? Math.min(100, (currentTime / displayDuration) * 100) : 0;

  return (
    <div
      className={`flex items-center gap-3 rounded-lg border border-[#2A303C] bg-[#121418] ${
        compact ? 'px-3 py-2' : 'px-4 py-3'
      }`}
    >
      <audio
        ref={audioRef}
        src={resolvedSrc}
        preload="metadata"
        onLoadedMetadata={(e) => {
          const d = e.currentTarget.duration;
          if (Number.isFinite(d) && d > 0) {
            setActualDuration(d);
          }
        }}
        onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
        onEnded={() => {
          setIsPlaying(false);
          setCurrentTime(0);
        }}
      />

      <button
        type="button"
        onClick={togglePlay}
        aria-label={isPlaying ? `Pause ${title}` : `Play ${title}`}
        className={`flex items-center justify-center rounded-full shrink-0 transition-colors cursor-pointer ${
          compact ? 'w-8 h-8' : 'w-9 h-9'
        } ${
          isPlaying
            ? 'bg-[#007BFF] text-[#F8FAFC] shadow-[0_0_12px_rgba(0,123,255,0.45)]'
            : 'bg-[#1C2026] text-[#F8FAFC] border border-[#2A303C] hover:border-[#007BFF] hover:text-[#007BFF]'
        }`}
      >
        {isPlaying ? (
          <Pause className="w-3.5 h-3.5" />
        ) : (
          <Play className="w-3.5 h-3.5 translate-x-[1px]" />
        )}
      </button>

      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-2 mb-1">
          <div className="min-w-0">
            <p className="text-xs font-medium text-[#F8FAFC] truncate">{title}</p>
            {subtitle && (
              <p className="text-[11px] text-[#94A3B8] truncate">{subtitle}</p>
            )}
          </div>
          <div className="flex items-center gap-1.5 shrink-0 text-[11px] text-[#94A3B8] font-mono-tabular">
            <Volume2 className="w-3 h-3 text-[#94A3B8]" aria-hidden="true" />
            <span>
              {formatDuration(currentTime)} / {formatDuration(displayDuration)}
            </span>
          </div>
        </div>

        <div className="relative flex items-center h-3">
          <div className="w-full h-1 rounded-full bg-[#2A303C] overflow-hidden">
            <div
              className="h-full bg-[#007BFF] transition-[width] duration-100"
              style={{ width: `${progressPct}%` }}
            />
          </div>
          <input
            type="range"
            min={0}
            max={displayDuration || 10}
            step={0.1}
            value={currentTime}
            onChange={handleSeek}
            aria-label={`Seek ${title}`}
            className="absolute inset-0 w-full opacity-0 cursor-pointer"
          />
        </div>
      </div>
    </div>
  );
};
