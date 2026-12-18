import React, { useEffect, useState } from 'react';
import {
  GENRE_TAXONOMY,
  normalizeGenrePair,
  PRIMARY_GENRES,
} from '../data/seedData';

const CUSTOM_SENTINEL = '__CUSTOM__';

interface GenreSelectorProps {
  primaryGenre: string;
  secondaryGenre: string;
  onPrimaryChange: (nextPrimary: string) => void;
  onSecondaryChange: (nextSecondary: string) => void;
  primaryLabel?: string;
  secondaryLabel?: string;
  required?: boolean;
}

export const GenreSelector: React.FC<GenreSelectorProps> = ({
  primaryGenre,
  secondaryGenre,
  onPrimaryChange,
  onSecondaryChange,
  primaryLabel = 'Primary Genre *',
  secondaryLabel = 'Secondary / Sub-Genre (Optional)',
  required = true,
}) => {
  const normalized = normalizeGenrePair(primaryGenre, secondaryGenre);
  const subGenres = GENRE_TAXONOMY[normalized.primaryGenre] || [];

  const isPresetSubGenre =
    normalized.secondaryGenre !== '' &&
    subGenres.includes(normalized.secondaryGenre);
  const hasCustomTag =
    normalized.secondaryGenre !== '' && !isPresetSubGenre;

  const [customActive, setCustomActive] = useState<boolean>(hasCustomTag);

  useEffect(() => {
    if (normalized.secondaryGenre !== '' && !subGenres.includes(normalized.secondaryGenre)) {
      setCustomActive(true);
    } else if (normalized.secondaryGenre === '') {
      // keep user-selected customActive only if they explicitly picked Custom
    } else {
      setCustomActive(false);
    }
  }, [normalized.primaryGenre, normalized.secondaryGenre, subGenres]);

  const handlePrimarySelect = (nextPrimary: string) => {
    onPrimaryChange(nextPrimary);
    const nextOptions = GENRE_TAXONOMY[nextPrimary] || [];
    if (secondaryGenre && !nextOptions.includes(secondaryGenre)) {
      onSecondaryChange('');
      setCustomActive(false);
    }
  };

  const handleSecondarySelect = (val: string) => {
    if (val === CUSTOM_SENTINEL) {
      setCustomActive(true);
      if (isPresetSubGenre) {
        onSecondaryChange('');
      }
      return;
    }
    setCustomActive(false);
    onSecondaryChange(val);
  };

  const selectValue = customActive
    ? CUSTOM_SENTINEL
    : isPresetSubGenre
      ? normalized.secondaryGenre
      : '';

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
      <div>
        <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
          {primaryLabel}
        </label>
        <select
          required={required}
          value={normalized.primaryGenre}
          onChange={(e) => handlePrimarySelect(e.target.value)}
          className="w-full rounded-lg border border-[#2A303C] bg-[#121418] px-3.5 py-2.5 text-sm text-[#F8FAFC] focus:outline-none focus:border-[#007BFF]"
        >
          {PRIMARY_GENRES.map((g) => (
            <option key={g} value={g}>
              {g}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
          {secondaryLabel}
        </label>
        <select
          value={selectValue}
          onChange={(e) => handleSecondarySelect(e.target.value)}
          className="w-full rounded-lg border border-[#2A303C] bg-[#121418] px-3.5 py-2.5 text-sm text-[#F8FAFC] focus:outline-none focus:border-[#007BFF]"
        >
          <option value="">None / Not Applicable</option>
          {subGenres.map((sub) => (
            <option key={sub} value={sub}>
              {sub}
            </option>
          ))}
          <option value={CUSTOM_SENTINEL}>Custom Sub-Genre Tag...</option>
        </select>

        {customActive && (
          <div className="mt-2 flex items-center gap-2">
            <input
              type="text"
              value={secondaryGenre}
              onChange={(e) => onSecondaryChange(e.target.value)}
              placeholder={`Enter custom ${normalized.primaryGenre} sub-genre`}
              maxLength={60}
              className="flex-1 rounded-lg border border-[#2A303C] bg-[#121418] px-3 py-2 text-xs text-[#F8FAFC] placeholder-[#64748B] focus:outline-none focus:border-[#007BFF]"
            />
            <button
              type="button"
              onClick={() => {
                setCustomActive(false);
                onSecondaryChange('');
              }}
              className="px-2.5 py-2 rounded-lg border border-[#2A303C] bg-[#121418] text-[11px] text-[#94A3B8] hover:text-[#F8FAFC] cursor-pointer"
            >
              Clear
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
