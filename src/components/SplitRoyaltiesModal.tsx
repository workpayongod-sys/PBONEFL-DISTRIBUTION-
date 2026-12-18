import React, { useEffect, useState } from 'react';
import { Save, Users, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { CollaboratorSplit, Release } from '../types';
import { getMasterSplitTotal } from '../utils/royaltySplits';
import { RoleBasedSplitEditor } from './RoleBasedSplitEditor';

interface SplitRoyaltiesModalProps {
  release: Release | null;
  onClose: () => void;
}

export const SplitRoyaltiesModal: React.FC<SplitRoyaltiesModalProps> = ({
  release,
  onClose,
}) => {
  const {
    currentArtist,
    artists,
    users,
    updateReleaseSplits,
    addToast,
  } = useStore();

  const [draftSplits, setDraftSplits] = useState<CollaboratorSplit[]>([]);

  useEffect(() => {
    if (!release) return;
    if (release.splits && release.splits.length > 0) {
      setDraftSplits(release.splits.map((s) => ({ ...s })));
    } else {
      setDraftSplits([
        {
          id: `split-primary-${Date.now().toString(36)}`,
          name: release.primaryArtist || currentArtist?.name || 'Primary Artist',
          email: currentArtist?.email || '',
          role: 'Primary Artist',
          percentage: 100,
          compositionPercentage: 100,
        },
      ]);
    }
  }, [release, currentArtist]);

  if (!release || !currentArtist) return null;

  const totalMaster = getMasterSplitTotal(draftSplits);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (Math.abs(totalMaster - 100) >= 0.01) {
      addToast({
        title: 'Master Split Total Must Equal 100%',
        description: `Currently ${totalMaster}%. Click "Auto-Balance Remaining %" or adjust percentages to 100%.`,
        variant: 'warning',
      });
      return;
    }
    if (draftSplits.some((s) => !s.name.trim())) {
      addToast({
        title: 'Collaborator Name Required',
        description: 'Enter a name for every collaborator in the split roster.',
        variant: 'warning',
      });
      return;
    }
    if (draftSplits.some((s, idx) => idx > 0 && !s.email.trim())) {
      addToast({
        title: 'Collaborator Email / Account ID Required',
        description:
          'Enter an email or @username for each additional collaborator so royalties route to their wallet.',
        variant: 'warning',
      });
      return;
    }

    const ok = updateReleaseSplits(release.id, draftSplits);
    if (ok) {
      onClose();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="split-royalties-modal-title"
    >
      <form
        onSubmit={handleSave}
        className="w-full max-w-4xl rounded-xl border border-[#2A303C] bg-[#1C2026] overflow-hidden my-6 flex flex-col max-h-[90vh]"
      >
        <div className="px-6 py-4 border-b border-[#2A303C] flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-lg border border-[#007BFF]/40 bg-[#007BFF]/15 flex items-center justify-center shrink-0">
              <Users className="w-4 h-4 text-[#60A5FA]" />
            </div>
            <div className="min-w-0">
              <h2
                id="split-royalties-modal-title"
                className="text-base sm:text-lg font-bold text-[#F8FAFC] truncate"
              >
                Split Royalties — {release.title}
              </h2>
              <p className="text-xs text-[#94A3B8] truncate font-mono-tabular">
                {release.primaryArtist} · UPC {release.upc || 'Pending'} ·
                Automatic payout splitting active
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close Split Royalties editor"
            className="p-2 rounded-lg text-[#94A3B8] hover:text-[#F8FAFC] hover:bg-[#121418] cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6">
          <RoleBasedSplitEditor
            splits={draftSplits}
            onChange={setDraftSplits}
            primaryArtistName={release.primaryArtist}
            primaryArtistEmail={currentArtist.email}
            releaseOwnerId={release.artistId}
            artists={artists}
            users={users}
            splitAuditLog={release.splitAuditLog || []}
            splitsLockedAfterPayout={Boolean(release.splitsLockedAfterPayout)}
          />
        </div>

        <div className="px-6 py-4 border-t border-[#2A303C] bg-[#121418] flex flex-wrap items-center justify-between gap-3 shrink-0">
          <p className="text-xs text-[#94A3B8]">
            {release.splitsLockedAfterPayout
              ? 'Splits are locked after payout settlement.'
              : 'Future royalty drops for this release will automatically divide and credit each collaborator’s wallet using these percentages.'}
          </p>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-[#2A303C] bg-[#1C2026] text-xs font-semibold text-[#CBD5E1] hover:text-[#F8FAFC] cursor-pointer"
            >
              {release.splitsLockedAfterPayout ? 'Close' : 'Cancel'}
            </button>
            {!release.splitsLockedAfterPayout && (
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-5 py-2 rounded-lg bg-[#007BFF] hover:bg-[#0056D2] text-xs font-semibold text-[#F8FAFC] cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                <span>Save Split Percentages</span>
              </button>
            )}
          </div>
        </div>
      </form>
    </div>
  );
};
