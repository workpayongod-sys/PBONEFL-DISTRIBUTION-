const synthUrlCache = new Map<number, string>();

/**
 * Generates a real playable 16-bit PCM WAV Blob URL using subtle studio synth chords
 * so pre-populated releases and quick-test uploads play authentic audio in any browser.
 */
export function getSynthesizedTrackUrl(seed: number = 1): string {
  if (synthUrlCache.has(seed)) {
    return synthUrlCache.get(seed)!;
  }

  const sampleRate = 22050;
  const durationSec = 10;
  const numSamples = sampleRate * durationSec;
  const buffer = new ArrayBuffer(44 + numSamples * 2);
  const view = new DataView(buffer);

  const writeString = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  // WAV header
  writeString(0, 'RIFF');
  view.setUint32(4, 36 + numSamples * 2, true);
  writeString(8, 'WAVE');
  writeString(12, 'fmt ');
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // PCM format
  view.setUint16(22, 1, true); // Mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeString(36, 'data');
  view.setUint32(40, numSamples * 2, true);

  // Chord progressions tailored by seed
  const progressions: number[][][] = [
    [
      [220.0, 261.63, 329.63, 392.0], // Am7
      [174.61, 220.0, 261.63, 349.23], // Fmaj7
      [196.0, 246.94, 293.66, 392.0], // G6
      [164.81, 196.0, 246.94, 329.63], // Em7
    ],
    [
      [146.83, 220.0, 261.63, 329.63], // Dm9
      [196.0, 246.94, 293.66, 349.23], // G7
      [130.81, 196.0, 246.94, 329.63], // Cmaj7
      [220.0, 261.63, 329.63, 392.0], // Am7
    ],
    [
      [164.81, 246.94, 293.66, 369.99], // Em9
      [130.81, 196.0, 246.94, 329.63], // Cmaj7
      [220.0, 261.63, 329.63, 392.0], // Am7
      [185.0, 246.94, 293.66, 369.99], // Bm7
    ],
  ];

  const chords = progressions[Math.abs(seed) % progressions.length];
  const barLength = durationSec / chords.length;

  for (let i = 0; i < numSamples; i++) {
    const t = i / sampleRate;
    const chordIdx = Math.min(chords.length - 1, Math.floor(t / barLength));
    const localT = t - chordIdx * barLength;
    const freqs = chords[chordIdx];

    // Smooth pad envelope per chord bar + gentle rhythmic pulse
    const attack = Math.min(1, localT / 0.12);
    const release = Math.min(1, (barLength - localT) / 0.18);
    const pulse = 0.72 + 0.28 * Math.sin(2 * Math.PI * 2.0 * t);

    let sample = 0;
    for (let f = 0; f < freqs.length; f++) {
      const freq = freqs[f];
      sample += Math.sin(2 * Math.PI * freq * t) * 0.22;
      sample += Math.sin(2 * Math.PI * (freq * 0.5) * t) * 0.08;
    }

    // Subtle soft kick pulse every 0.5s
    const beatT = t % 0.5;
    if (beatT < 0.09) {
      const kickEnv = Math.exp(-beatT * 38);
      const kickFreq = 58 + 75 * Math.exp(-beatT * 45);
      sample += Math.sin(2 * Math.PI * kickFreq * beatT) * kickEnv * 0.25;
    }

    const fadeGlobal =
      Math.min(1, t / 0.05) * Math.min(1, (durationSec - t) / 0.08);
    const val = Math.max(-0.95, Math.min(0.95, sample * attack * release * pulse * fadeGlobal));
    view.setInt16(44 + i * 2, val * 32767, true);
  }

  const blob = new Blob([buffer], { type: 'audio/wav' });
  const url = URL.createObjectURL(blob);
  synthUrlCache.set(seed, url);
  return url;
}

export function formatDuration(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

export function formatNumber(num: number): string {
  return new Intl.NumberFormat('en-US').format(Math.round(num));
}

export function formatCompactNumber(num: number): string {
  if (num >= 1_000_000) return `${(num / 1_000_000).toFixed(2)}M`;
  if (num >= 1_000) return `${(num / 1_000).toFixed(1)}K`;
  return String(num);
}

export function generateISRC(index = 1): string {
  const yr = '26';
  const rand = Math.floor(10000 + Math.random() * 89999);
  const suffix = String((rand + index) % 100000).padStart(5, '0');
  return `US-PB8-${yr}-${suffix}`;
}

export function generateUPC(): string {
  const prefix = '198588';
  const body = Array.from({ length: 6 }, () => Math.floor(Math.random() * 10)).join('');
  return `${prefix}${body}`;
}

export const RELEASE_VERSION_OPTIONS = [
  'Original',
  'Remix',
  'Acoustic',
  'Live',
  'Instrumental',
  'Deluxe',
  'Sped Up',
  'Slowed + Reverb',
] as const;

export const RELEASE_CONTRIBUTOR_ROLES = [
  'Primary Artist',
  'Featured Artist',
  'Remixer',
  'Producer',
  'Songwriter',
  'Vocalist',
  'Instrumentalist',
] as const;

export const METADATA_LANGUAGE_OPTIONS: string[] = [
  'English',
  'Yoruba',
  'Igbo',
  'Hausa',
  'Nigerian Pidgin',
  'French',
  'Spanish',
  'Portuguese',
  'Swahili',
  'Instrumental / No Lyrics',
  'Zulu',
  'Twi',
  'Arabic',
  'Patois',
  'Korean',
  'Japanese',
  'Hindi',
  'German',
  'Italian',
  'Other',
];

export const RELEASE_TIME_OPTIONS: string[] = [
  '00:00',
  '06:00',
  '12:00',
  '18:00',
];

export const RELEASE_TIMEZONE_OPTIONS: string[] = [
  "Drop at Midnight in Listener's Timezone",
  'Global Midnight UTC',
  'Listener Local Time (Midnight)',
  'UTC',
  'WAT (UTC+1)',
  'GMT (UTC+0)',
  'EST (UTC-5)',
  'PST (UTC-8)',
];

export function isReleaseInFuture(
  releaseDate?: string,
  status?: string
): boolean {
  if (!releaseDate || status === 'Live') return false;
  const todayIso = new Date().toISOString().slice(0, 10);
  return releaseDate > todayIso;
}

export function formatReleaseDateCountdown(releaseDate?: string): {
  isFuture: boolean;
  daysRemaining: number;
  formattedDate: string;
  countdownLabel: string;
} {
  if (!releaseDate) {
    return {
      isFuture: false,
      daysRemaining: 0,
      formattedDate: 'Release Date Pending',
      countdownLabel: 'Release Date Pending',
    };
  }
  const todayIso = new Date().toISOString().slice(0, 10);
  const isFuture = releaseDate > todayIso;

  const dateObj = new Date(releaseDate + 'T00:00:00');
  const formattedDate = !isNaN(dateObj.getTime())
    ? dateObj.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      })
    : releaseDate;

  const todayMidnight = new Date(todayIso + 'T00:00:00').getTime();
  const targetMidnight = !isNaN(dateObj.getTime())
    ? dateObj.getTime()
    : new Date().getTime();
  const diffDays = Math.max(
    0,
    Math.ceil((targetMidnight - todayMidnight) / 86400000)
  );

  let countdownLabel = `Drops on ${formattedDate}`;
  if (isFuture) {
    if (diffDays === 0) {
      countdownLabel = `Drops Tonight at Midnight (${formattedDate})`;
    } else if (diffDays === 1) {
      countdownLabel = `Drops Tomorrow (${formattedDate})`;
    } else {
      countdownLabel = `Drops on ${formattedDate} (${diffDays} days to go)`;
    }
  }

  return {
    isFuture,
    daysRemaining: diffDays,
    formattedDate,
    countdownLabel,
  };
}

export const LOSSLESS_TRACK_FORMATS = new Set(['WAV', 'FLAC', 'AIFF', 'ALAC']);

export function isLosslessTrackFormat(
  format?: string,
  explicitFlag?: boolean
): boolean {
  if (!format) return Boolean(explicitFlag);
  const normalized = format.trim().toUpperCase();
  if (!LOSSLESS_TRACK_FORMATS.has(normalized)) return false;
  return explicitFlag !== false;
}

export const TRACK_VERSION_TAGS = [
  'Original',
  'Radio Edit',
  'Clean',
  'Remix',
  'Acoustic',
  'Live',
  'Instrumental',
  'Sped Up',
  'Slowed + Reverb',
] as const;

export const AI_PROVENANCE_OPTIONS = [
  'Human-Created / No AI Used',
  'AI-Assisted Production/Tools',
  'AI-Generated Audio/Vocals',
] as const;

export const AI_DISCLOSURE_OPTIONS = AI_PROVENANCE_OPTIONS;

export const ARTWORK_AI_OPTIONS = [
  'Human-Created',
  'AI-Assisted/Generated',
] as const;

export function getNormalizedAiDisclosureLabel(
  val?: string
): 'Human-Created / No AI Used' | 'AI-Assisted Production/Tools' | 'AI-Generated Audio/Vocals' {
  if (!val) return 'Human-Created / No AI Used';
  const lower = val.toLowerCase();
  if (lower.includes('generated')) return 'AI-Generated Audio/Vocals';
  if (lower.includes('assisted')) return 'AI-Assisted Production/Tools';
  return 'Human-Created / No AI Used';
}

export function analyzeLyricsCompliance(
  plainLyrics?: string,
  syncedLyrics?: string
): {
  hasSectionHeadersInPlain: boolean;
  lrcTimestampLines: number;
  lrcNonEmptyLines: number;
  lrcValid: boolean;
} {
  const plain = plainLyrics || '';
  const hasSectionHeadersInPlain =
    /^\s*\[(?:verse|chorus|bridge|intro|outro|hook|pre-chorus|refrain)[^\]]*\]/im.test(
      plain
    );
  const lrcLines = (syncedLyrics || '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  const lrcTimestampLines = lrcLines.filter((l) =>
    /^\[\d{1,2}:\d{2}(?:[.:]\d{1,3})?\]/.test(l)
  ).length;
  return {
    hasSectionHeadersInPlain,
    lrcTimestampLines,
    lrcNonEmptyLines: lrcLines.length,
    lrcValid:
      lrcLines.length === 0 || lrcTimestampLines === lrcLines.length,
  };
}

export const PRO_SOCIETY_OPTIONS: string[] = [
  'Independent / None',
  'ASCAP',
  'BMI',
  'SESAC',
  'PRS',
  'COSON',
  'MCSN',
  'SOCAN',
  'SACEM',
  'GEMA',
  'APRA AMCOS',
  'SAMRO',
];

export function formatProSummary(
  proSociety?: string,
  publisherName?: string,
  ipiNumber?: string,
  isniNumber?: string
): string {
  const parts: string[] = [];
  if (proSociety && proSociety !== 'Independent / None') {
    parts.push(`PRO: ${proSociety}`);
  } else if (proSociety === 'Independent / None') {
    parts.push('PRO: Independent / None');
  }
  if (publisherName?.trim()) parts.push(`Publisher: ${publisherName.trim()}`);
  if (ipiNumber?.trim()) parts.push(`IPI: ${ipiNumber.trim()}`);
  if (isniNumber?.trim()) parts.push(`ISNI: ${isniNumber.trim()}`);
  return parts.join(' · ');
}

export function detectExplicitTitleTag(title: string): {
  hasTag: boolean;
  cleanedTitle: string;
  matchedTag?: string;
} {
  const raw = title || '';
  const tagRegex =
    /(?:\s*[-–—]?\s*(?:\[(?:explicit|clean|dirty)\]|\((?:explicit|clean|dirty)\))|\s+[-–—]\s+(?:explicit|clean))/gi;
  const matches = raw.match(tagRegex);
  if (!matches || matches.length === 0) {
    return { hasTag: false, cleanedTitle: raw };
  }
  const cleanedTitle = raw.replace(tagRegex, '').replace(/\s{2,}/g, ' ').trim();
  return {
    hasTag: true,
    cleanedTitle: cleanedTitle || raw.trim(),
    matchedTag: matches[0].trim(),
  };
}

export interface DspTitleValidationResult {
  valid: boolean;
  hasExplicitTag: boolean;
  hasFeaturedTag: boolean;
  matchedText?: string;
  cleanedTitle: string;
  errorMessage?: string;
}

export function validateDspTitleStyle(title: string): DspTitleValidationResult {
  const raw = title || '';
  const explicitRegex =
    /(?:\s*[-–—]?\s*(?:\[(?:explicit|clean|dirty)\]|\((?:explicit|clean|dirty)\))|\s+[-–—]\s+(?:explicit|clean))/gi;
  const featuredRegex =
    /\s*(?:\(\s*(?:feat\.?|ft\.?|featuring)\b[^)]*\)|\[\s*(?:feat\.?|ft\.?|featuring)\b[^\]]*\]|\s+(?:feat\.?|ft\.?|featuring)\s+.+$)/gi;

  const explicitMatches = raw.match(explicitRegex);
  const featuredMatches = raw.match(featuredRegex);

  const hasExplicitTag = Boolean(explicitMatches && explicitMatches.length > 0);
  const hasFeaturedTag = Boolean(featuredMatches && featuredMatches.length > 0);

  if (!hasExplicitTag && !hasFeaturedTag) {
    return {
      valid: true,
      hasExplicitTag: false,
      hasFeaturedTag: false,
      cleanedTitle: raw,
    };
  }

  let cleaned = raw.replace(explicitRegex, '').replace(featuredRegex, '');
  cleaned = cleaned.replace(/\s{2,}/g, ' ').replace(/\s*[-–—]\s*$/, '').trim();

  const reasons: string[] = [];
  if (hasExplicitTag) {
    reasons.push(
      'remove [Explicit]/[Clean] tags (use the Explicit Content selector instead)'
    );
  }
  if (hasFeaturedTag) {
    reasons.push(
      'remove feat./ft./featuring text (add featured artists via the Artist Role field instead)'
    );
  }

  const matchedText = [
    explicitMatches?.[0]?.trim(),
    featuredMatches?.[0]?.trim(),
  ]
    .filter(Boolean)
    .join(', ');

  return {
    valid: false,
    hasExplicitTag,
    hasFeaturedTag,
    matchedText,
    cleanedTitle: cleaned || raw.trim(),
    errorMessage: `DSP style-guide rule: ${reasons.join(' and ')}.`,
  };
}

export const TRACK_LANGUAGES: string[] = [
  'English',
  'Yoruba',
  'Igbo',
  'Hausa',
  'Nigerian Pidgin',
  'French',
  'Spanish',
  'Portuguese',
  'Swahili',
  'Zulu',
  'Twi',
  'Arabic',
  'Patois',
  'Korean',
  'Japanese',
  'Hindi',
  'German',
  'Italian',
  'Other',
];

export function formatSampleRate(sampleRateHz?: number): string {
  if (!sampleRateHz || !Number.isFinite(sampleRateHz)) return '44.1 kHz';
  const khz = sampleRateHz / 1000;
  return Number.isInteger(khz) ? `${khz} kHz` : `${khz.toFixed(1)} kHz`;
}

export function formatChannelLabel(channels?: number): string {
  if (!channels) return 'Stereo';
  if (channels === 1) return 'Mono';
  if (channels === 2) return 'Stereo';
  return `${channels}ch`;
}

export function parseMmSsToSeconds(value: string): number | null {
  const clean = value.trim();
  const match = clean.match(/^(\d{1,3}):([0-5]\d)$/);
  if (!match) return null;
  const mins = Number(match[1]);
  const secs = Number(match[2]);
  if (!Number.isFinite(mins) || !Number.isFinite(secs)) return null;
  return mins * 60 + secs;
}

export interface InspectedAudioMetadata {
  durationSec: number;
  sampleRateHz: number;
  channels: number;
}

async function readContainerAudioHeader(
  file: File
): Promise<{ sampleRateHz?: number; channels?: number }> {
  try {
    const headerSlice = await file.slice(0, 4096).arrayBuffer();
    const view = new DataView(headerSlice);
    if (headerSlice.byteLength < 36) return {};

    // RIFF / WAVE header
    const riff =
      String.fromCharCode(
        view.getUint8(0),
        view.getUint8(1),
        view.getUint8(2),
        view.getUint8(3)
      ) === 'RIFF';
    const wave =
      String.fromCharCode(
        view.getUint8(8),
        view.getUint8(9),
        view.getUint8(10),
        view.getUint8(11)
      ) === 'WAVE';

    if (riff && wave) {
      let offset = 12;
      while (offset + 8 <= headerSlice.byteLength) {
        const chunkId = String.fromCharCode(
          view.getUint8(offset),
          view.getUint8(offset + 1),
          view.getUint8(offset + 2),
          view.getUint8(offset + 3)
        );
        const chunkSize = view.getUint32(offset + 4, true);
        if (chunkId === 'fmt ' && offset + 24 <= headerSlice.byteLength) {
          const channels = view.getUint16(offset + 10, true);
          const sampleRateHz = view.getUint32(offset + 12, true);
          return {
            channels: channels > 0 ? channels : undefined,
            sampleRateHz: sampleRateHz >= 8000 ? sampleRateHz : undefined,
          };
        }
        if (chunkSize === 0) break;
        offset += 8 + chunkSize + (chunkSize % 2);
      }
    }

    // fLaC STREAMINFO header
    const flac =
      String.fromCharCode(
        view.getUint8(0),
        view.getUint8(1),
        view.getUint8(2),
        view.getUint8(3)
      ) === 'fLaC';
    if (flac && headerSlice.byteLength >= 26) {
      // Metadata block header (4 bytes) + 10 bytes min/max block/frame sizes -> bytes 18..20 hold 20-bit sampleRate + 3-bit (channels-1)
      const b18 = view.getUint8(18);
      const b19 = view.getUint8(19);
      const b20 = view.getUint8(20);
      const sampleRateHz = (b18 << 12) | (b19 << 4) | (b20 >> 4);
      const channels = ((b20 >> 1) & 0x07) + 1;
      return {
        sampleRateHz: sampleRateHz >= 8000 ? sampleRateHz : undefined,
        channels: channels > 0 ? channels : undefined,
      };
    }

    // FORM / AIFF header
    const form =
      String.fromCharCode(
        view.getUint8(0),
        view.getUint8(1),
        view.getUint8(2),
        view.getUint8(3)
      ) === 'FORM';
    const aiff =
      String.fromCharCode(
        view.getUint8(8),
        view.getUint8(9),
        view.getUint8(10),
        view.getUint8(11)
      ) === 'AIFF';
    if (form && aiff) {
      let offset = 12;
      while (offset + 8 <= headerSlice.byteLength) {
        const chunkId = String.fromCharCode(
          view.getUint8(offset),
          view.getUint8(offset + 1),
          view.getUint8(offset + 2),
          view.getUint8(offset + 3)
        );
        const chunkSize = view.getUint32(offset + 4, false);
        if (chunkId === 'COMM' && offset + 10 <= headerSlice.byteLength) {
          const channels = view.getInt16(offset + 8, false);
          return {
            channels: channels > 0 ? channels : undefined,
          };
        }
        if (chunkSize === 0) break;
        offset += 8 + chunkSize + (chunkSize % 2);
      }
    }
  } catch {
    // Ignore header parse errors and rely on AudioContext/audio element
  }
  return {};
}

export async function inspectAudioFile(
  file: File,
  objectUrl: string
): Promise<InspectedAudioMetadata> {
  const headerInfo = await readContainerAudioHeader(file);

  const htmlDurationPromise = new Promise<number>((resolve) => {
    const audioEl = new Audio();
    audioEl.preload = 'metadata';
    audioEl.src = objectUrl;
    audioEl.onloadedmetadata = () => {
      resolve(
        Number.isFinite(audioEl.duration) && audioEl.duration > 0
          ? Math.round(audioEl.duration)
          : 0
      );
    };
    audioEl.onerror = () => resolve(0);
  });

  // Web Audio API AudioContext inspection (capped at 120MB to protect browser memory on huge masters)
  const MAX_DECODE_BYTES = 120 * 1024 * 1024;
  if (file.size <= MAX_DECODE_BYTES) {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;

    if (AudioCtx) {
      let ctx: AudioContext | null = null;
      try {
        ctx = headerInfo.sampleRateHz
          ? new AudioCtx({ sampleRate: headerInfo.sampleRateHz })
          : new AudioCtx();
        const arrayBuf = await file.arrayBuffer();
        const decoded = await ctx.decodeAudioData(arrayBuf.slice(0));
        const durationSec = Math.max(
          1,
          Math.round(decoded.duration || (await htmlDurationPromise) || 180)
        );
        return {
          durationSec,
          sampleRateHz: headerInfo.sampleRateHz || decoded.sampleRate || 44100,
          channels: headerInfo.channels || decoded.numberOfChannels || 2,
        };
      } catch {
        // Fallback below if codec isn't supported by decodeAudioData
      } finally {
        if (ctx) {
          ctx.close().catch(() => {});
        }
      }
    }
  }

  const fallbackDuration = await htmlDurationPromise;
  return {
    durationSec: fallbackDuration > 0 ? fallbackDuration : 185,
    sampleRateHz: headerInfo.sampleRateHz || 44100,
    channels: headerInfo.channels || 2,
  };
}
