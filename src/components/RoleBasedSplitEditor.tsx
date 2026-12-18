import React, { useState } from 'react';
import {
  CheckCircle2,
  Clock,
  History,
  Lock,
  Plus,
  Scale,
  Trash2,
  UserCheck,
  Users,
} from 'lucide-react';
import {
  ArtistAccount,
  CollaboratorSplit,
  SplitAuditLogEntry,
  SplitCollaboratorRole,
  SplitConfirmationStatus,
  TrackItem,
  UserAccount,
} from '../types';
import {
  autoBalanceCompositionSplits,
  autoBalanceMasterSplits,
  getCompositionSplitTotal,
  getMasterSplitTotal,
  normalizeCanonicalRole,
  resolveCollaboratorWalletAccount,
  resolveSplitConfirmationStatus,
  ROLE_SPLIT_CATEGORIES,
} from '../utils/royaltySplits';
import { PRO_SOCIETY_OPTIONS } from '../utils/audioSynth';

export interface SuggestedTrackCollaborator {
  name: string;
  role: SplitCollaboratorRole;
}

interface RoleBasedSplitEditorProps {
  splits: CollaboratorSplit[];
  onChange: (nextSplits: CollaboratorSplit[]) => void;
  primaryArtistName: string;
  primaryArtistEmail: string;
  releaseOwnerId: string;
  artists: ArtistAccount[];
  users: UserAccount[];
  suggestedCollaborators?: SuggestedTrackCollaborator[];
  splitAuditLog?: SplitAuditLogEntry[];
  splitsLockedAfterPayout?: boolean;
  tracks?: TrackItem[];
  onUpdateTrackIswc?: (trackId: string, iswc: string) => void;
}

const CONFIRMATION_BADGE_STYLES: Record<SplitConfirmationStatus, string> = {
  'Active / Confirmed':
    'border-emerald-500/35 bg-emerald-500/15 text-emerald-300',
  'Pending Confirmation':
    'border-amber-500/35 bg-amber-500/15 text-amber-300',
  'Locked After Payout':
    'border-[#007BFF]/40 bg-[#007BFF]/15 text-[#60A5FA]',
};

export const RoleBasedSplitEditor: React.FC<RoleBasedSplitEditorProps> = ({
  splits,
  onChange,
  primaryArtistName,
  primaryArtistEmail,
  releaseOwnerId,
  artists,
  users,
  suggestedCollaborators = [],
  splitAuditLog = [],
  splitsLockedAfterPayout = false,
  tracks = [],
  onUpdateTrackIswc,
}) => {
  const [expandedProIds, setExpandedProIds] = useState<Record<string, boolean>>(
    {}
  );
  const isLocked = Boolean(splitsLockedAfterPayout);
  const totalMasterPct = getMasterSplitTotal(splits);
  const totalCompPct = getCompositionSplitTotal(splits);
  const roundedMaster = Math.round(totalMasterPct * 100) / 100;
  const isBalanced = Math.abs(roundedMaster - 100) < 0.01;
  const isOver = roundedMaster > 100.005;

  const statusBadgeText = isBalanced
    ? 'Balanced at 100%'
    : isOver
      ? 'Over 100%'
      : 'Under 100%';

  const statusBadgeClass = isBalanced
    ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
    : isOver
      ? 'border-rose-500/45 bg-rose-500/15 text-rose-300'
      : 'border-amber-500/45 bg-amber-500/15 text-amber-300';

  const progressBarColor = isBalanced
    ? 'bg-emerald-500'
    : isOver
      ? 'bg-rose-500'
      : 'bg-[#007BFF]';

  const addCollaboratorSplit = (
    prefill?: Partial<
      Pick<CollaboratorSplit, 'name' | 'role' | 'email' | 'percentage'>
    >
  ) => {
    const remaining = Number(Math.max(0, 100 - totalMasterPct).toFixed(2));
    const remainingComp = Number(Math.max(0, 100 - totalCompPct).toFixed(2));
    onChange([
      ...splits,
      {
        id: `split-${Date.now().toString(36)}-${Math.random()
          .toString(36)
          .slice(2, 6)}`,
        name: prefill?.name || '',
        email: prefill?.email || '',
        role: prefill?.role || 'Producer',
        percentage:
          prefill?.percentage !== undefined
            ? prefill.percentage
            : remaining > 0
              ? remaining
              : 0,
        compositionPercentage: remainingComp > 0 ? remainingComp : 0,
      },
    ]);
  };

  const updateSplitField = (
    id: string,
    field: keyof CollaboratorSplit,
    value: string | number
  ) => {
    onChange(splits.map((s) => (s.id === id ? { ...s, [field]: value } : s)));
  };

  const removeSplit = (id: string) => {
    if (splits.length <= 1) return;
    onChange(splits.filter((s) => s.id !== id));
  };

  const handleRolePercentageInput = (
    roleDef: (typeof ROLE_SPLIT_CATEGORIES)[number],
    rawValue: string
  ) => {
    const parsed = Number(rawValue);
    const cleanPct = Number.isNaN(parsed)
      ? 0
      : Number(Math.max(0, Math.min(100, parsed)).toFixed(2));

    const matchingIndices = splits
      .map((s, idx) =>
        roleDef.aliases.includes(s.role) ||
        normalizeCanonicalRole(s.role) === roleDef.role
          ? idx
          : -1
      )
      .filter((idx) => idx !== -1);

    if (matchingIndices.length === 0) {
      if (cleanPct > 0) {
        addCollaboratorSplit({
          role: roleDef.role,
          percentage: cleanPct,
          name:
            roleDef.role === 'Primary Artist' ? primaryArtistName : '',
          email:
            roleDef.role === 'Primary Artist' ? primaryArtistEmail : '',
        });
      }
      return;
    }

    if (matchingIndices.length === 1) {
      const targetIdx = matchingIndices[0];
      onChange(
        splits.map((s, idx) =>
          idx === targetIdx ? { ...s, percentage: cleanPct } : s
        )
      );
      return;
    }

    // Multiple collaborators in the same role: adjust the delta onto the first collaborator
    // or proportionally scale so the role sum matches cleanPct
    const currentRoleSum = matchingIndices.reduce(
      (sum, idx) => sum + (Number(splits[idx].percentage) || 0),
      0
    );
    if (currentRoleSum <= 0) {
      const firstIdx = matchingIndices[0];
      onChange(
        splits.map((s, idx) =>
          idx === firstIdx ? { ...s, percentage: cleanPct } : s
        )
      );
      return;
    }

    const ratio = cleanPct / currentRoleSum;
    let running = 0;
    const updated = splits.map((s, idx) => ({ ...s }));
    matchingIndices.forEach((matchIdx, pos) => {
      if (pos === matchingIndices.length - 1) {
        updated[matchIdx].percentage = Number(
          Math.max(0, cleanPct - running).toFixed(2)
        );
      } else {
        const nextVal = Number((updated[matchIdx].percentage * ratio).toFixed(2));
        updated[matchIdx].percentage = nextVal;
        running += nextVal;
      }
    });
    onChange(updated);
  };

  return (
    <div className="space-y-5">
      {isLocked && (
        <div className="rounded-xl border border-[#007BFF]/40 bg-[#007BFF]/10 px-4 py-3 flex items-start gap-2.5 text-xs text-[#E2E8F0]">
          <Lock className="w-4 h-4 text-[#60A5FA] shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold text-[#F8FAFC]">
              Splits Locked After Payout
            </p>
            <p className="text-[11px] text-[#CBD5E1] mt-0.5">
              Royalty disbursements have already settled against this release. Split
              percentages and payees are locked to preserve payout accounting integrity.
            </p>
          </div>
        </div>
      )}

      {/* Live Master Split Total (must equal 100%) Progress Bar & Auto-Balance */}
      <div
        className={`rounded-xl border p-4 space-y-3 ${
          isBalanced
            ? 'border-emerald-500/35 bg-emerald-500/10'
            : isOver
              ? 'border-rose-500/45 bg-rose-500/10'
              : 'border-amber-500/40 bg-amber-500/10'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Users
              className={`w-4 h-4 ${
                isBalanced
                  ? 'text-emerald-400'
                  : isOver
                    ? 'text-rose-400'
                    : 'text-amber-400'
              }`}
            />
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-bold text-[#F8FAFC]">
                  Master Split Total (must equal 100%):{' '}
                  <span className="font-mono-tabular">{roundedMaster}%</span>
                </span>
                <span
                  className={`px-2 py-0.5 rounded border text-[10px] font-semibold whitespace-nowrap ${statusBadgeClass}`}
                >
                  {statusBadgeText}
                </span>
              </div>
              <p className="text-[11px] text-[#CBD5E1] mt-0.5">
                {isBalanced
                  ? 'All incoming release royalties will automatically split across collaborator wallets at these exact percentages.'
                  : isOver
                    ? `Exceeds 100% by ${Number((roundedMaster - 100).toFixed(2))}%. Reduce shares or auto-balance.`
                    : `${Number((100 - roundedMaster).toFixed(2))}% remaining to allocate.`}
              </p>
            </div>
          </div>

          {!isLocked && (
            <div className="flex flex-wrap items-center gap-2">
              {!isBalanced && (
                <button
                  type="button"
                  onClick={() => onChange(autoBalanceMasterSplits(splits))}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#007BFF] hover:bg-[#0056D2] text-xs font-semibold text-[#F8FAFC] whitespace-nowrap cursor-pointer"
                >
                  <Scale className="w-3.5 h-3.5" />
                  <span>Auto-Balance Remaining %</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => addCollaboratorSplit()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#2A303C] bg-[#121418] hover:border-[#007BFF] text-xs font-semibold text-[#F8FAFC] whitespace-nowrap cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5 text-[#007BFF]" />
                <span>Add Collaborator</span>
              </button>
            </div>
          )}
        </div>

        <div className="h-2 w-full rounded-full bg-[#121418] overflow-hidden border border-[#2A303C]">
          <div
            className={`h-full transition-all duration-200 ${progressBarColor}`}
            style={{ width: `${Math.min(100, Math.max(0, roundedMaster))}%` }}
          />
        </div>

        {/* Composition Split Total summary */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px] text-[#94A3B8]">
          <span>
            Songwriting / Composition Share Total:{' '}
            <strong className="text-[#F8FAFC] font-mono-tabular">
              {totalCompPct}%
            </strong>{' '}
            / 100%{' '}
            {totalCompPct === 0
              ? '(Optional publishing split sheet)'
              : Math.abs(totalCompPct - 100) < 0.01
                ? '· Balanced at 100%'
                : '· Adjust to 100% or 0%'}
          </span>
          {totalCompPct !== 0 && Math.abs(totalCompPct - 100) >= 0.01 && (
            <button
              type="button"
              onClick={() => onChange(autoBalanceCompositionSplits(splits))}
              className="text-[#60A5FA] hover:text-[#F8FAFC] font-semibold cursor-pointer"
            >
              Auto-Balance Composition %
            </button>
          )}
        </div>
      </div>

      {/* Role-Based Percentage Matrix (8 Music Roles) */}
      <div className="rounded-xl border border-[#2A303C] bg-[#121418] p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-xs font-semibold text-[#F8FAFC]">
              Role-Based Percentage Allocation
            </p>
            <p className="text-[11px] text-[#94A3B8] mt-0.5">
              Enter Master Split % directly by music role, or click + Add on any
              role for multiple collaborators (e.g. two producers).
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {ROLE_SPLIT_CATEGORIES.map((roleDef) => {
            const matching = splits.filter(
              (s) =>
                roleDef.aliases.includes(s.role) ||
                normalizeCanonicalRole(s.role) === roleDef.role
            );
            const rolePct = Number(
              matching
                .reduce((sum, s) => sum + (Number(s.percentage) || 0), 0)
                .toFixed(2)
            );
            return (
              <div
                key={roleDef.role}
                className={`rounded-lg border p-3 space-y-2 transition-colors ${
                  rolePct > 0
                    ? 'border-[#007BFF]/45 bg-[#1C2026]'
                    : 'border-[#2A303C] bg-[#1C2026]/65'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <label
                      htmlFor={`role-pct-${roleDef.role}`}
                      className="block text-xs font-semibold text-[#F8FAFC] truncate"
                    >
                      {roleDef.label}
                    </label>
                    <p className="text-[10px] text-[#94A3B8] truncate">
                      {matching.length > 0
                        ? `${matching.length} payee${matching.length === 1 ? '' : 's'}`
                        : roleDef.shortDesc}
                    </p>
                  </div>
                  {!isLocked && (
                    <button
                      type="button"
                      onClick={() =>
                        addCollaboratorSplit({
                          role: roleDef.role,
                          name:
                            roleDef.role === 'Primary Artist' &&
                            matching.length === 0
                              ? primaryArtistName
                              : '',
                          email:
                            roleDef.role === 'Primary Artist' &&
                            matching.length === 0
                              ? primaryArtistEmail
                              : '',
                        })
                      }
                      className="inline-flex items-center gap-0.5 px-2 py-1 rounded border border-[#2A303C] bg-[#121418] hover:border-[#007BFF] text-[10px] font-semibold text-[#60A5FA] hover:text-[#F8FAFC] shrink-0 cursor-pointer"
                    >
                      <Plus className="w-3 h-3" />
                      <span>Add</span>
                    </button>
                  )}
                </div>

                <div className="relative">
                  <input
                    id={`role-pct-${roleDef.role}`}
                    type="number"
                    min={0}
                    max={100}
                    step="0.01"
                    disabled={isLocked}
                    value={rolePct}
                    onChange={(e) =>
                      handleRolePercentageInput(roleDef, e.target.value)
                    }
                    className="w-full rounded-md border border-[#2A303C] bg-[#121418] px-3 py-1.5 pr-7 text-xs font-semibold text-[#F8FAFC] font-mono-tabular disabled:opacity-60 focus:outline-none focus:border-[#007BFF]"
                  />
                  <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[11px] text-[#94A3B8] font-mono-tabular">
                    %
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Quick-Add Credited Collaborators from Track Metadata */}
      {!isLocked && suggestedCollaborators.length > 0 && (
        <div className="rounded-lg border border-[#2A303C] bg-[#121418] p-3.5 space-y-2">
          <p className="text-[11px] font-medium text-[#94A3B8]">
            Quick-Add Credited Team Members from Your Tracks:
          </p>
          <div className="flex flex-wrap gap-2">
            {suggestedCollaborators.map((item) => (
              <button
                key={`${item.name}-${item.role}`}
                type="button"
                onClick={() =>
                  addCollaboratorSplit({
                    name: item.name,
                    role: item.role,
                  })
                }
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-[#007BFF]/40 bg-[#007BFF]/10 hover:bg-[#007BFF]/20 text-[11px] font-medium text-[#60A5FA] cursor-pointer"
              >
                <Plus className="w-3 h-3" />
                <span>
                  {item.name} ({item.role})
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Collaborator Roster Rows */}
      <div className="space-y-2.5">
        <p className="text-xs font-semibold text-[#F8FAFC]">
          Collaborator Wallet &amp; Split Roster ({splits.length})
        </p>

        {splits.map((split, idx) => {
          const matchedWallet = resolveCollaboratorWalletAccount(
            split,
            idx === 0,
            releaseOwnerId,
            artists,
            users
          );
          const confirmationStatus = resolveSplitConfirmationStatus(
            split,
            matchedWallet,
            isLocked
          );
          return (
            <div
              key={split.id}
              className="rounded-lg border border-[#2A303C] bg-[#121418] p-4 space-y-2.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 pb-1">
                <span className="text-[11px] font-semibold text-[#94A3B8]">
                  Payee #{idx + 1} · {split.role}
                </span>
                <span
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[10px] font-semibold ${CONFIRMATION_BADGE_STYLES[confirmationStatus]}`}
                >
                  {confirmationStatus === 'Locked After Payout' ? (
                    <Lock className="w-3 h-3" />
                  ) : confirmationStatus === 'Active / Confirmed' ? (
                    <CheckCircle2 className="w-3 h-3" />
                  ) : (
                    <Clock className="w-3 h-3" />
                  )}
                  <span>{confirmationStatus}</span>
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
                <div className="sm:col-span-3">
                  <label className="block text-[11px] text-[#94A3B8] mb-1">
                    Collaborator Name *
                  </label>
                  <input
                    type="text"
                    disabled={isLocked}
                    value={split.name}
                    onChange={(e) =>
                      updateSplitField(split.id, 'name', e.target.value)
                    }
                    placeholder="Full or stage name"
                    className="w-full rounded-md border border-[#2A303C] bg-[#1C2026] px-3 py-2 text-xs text-[#F8FAFC] disabled:opacity-60 focus:outline-none focus:border-[#007BFF]"
                  />
                </div>

                <div className="sm:col-span-3">
                  <label className="block text-[11px] text-[#94A3B8] mb-1">
                    Email / Account ID {idx > 0 ? '*' : ''}
                  </label>
                  <input
                    type="text"
                    disabled={isLocked}
                    value={split.email}
                    onChange={(e) =>
                      updateSplitField(split.id, 'email', e.target.value)
                    }
                    placeholder="email@example.com or @username"
                    className="w-full rounded-md border border-[#2A303C] bg-[#1C2026] px-3 py-2 text-xs text-[#F8FAFC] disabled:opacity-60 focus:outline-none focus:border-[#007BFF]"
                  />
                </div>

                <div className="sm:col-span-3">
                  <label className="block text-[11px] text-[#94A3B8] mb-1">
                    Role
                  </label>
                  <select
                    value={split.role}
                    disabled={idx === 0 || isLocked}
                    onChange={(e) =>
                      updateSplitField(
                        split.id,
                        'role',
                        e.target.value as SplitCollaboratorRole
                      )
                    }
                    className="w-full rounded-md border border-[#2A303C] bg-[#1C2026] px-2.5 py-2 text-xs text-[#F8FAFC] disabled:opacity-75 focus:outline-none focus:border-[#007BFF]"
                  >
                    <option value="Primary Artist">Primary Artist</option>
                    <option value="Featured Artist">Featured Artist</option>
                    <option value="Producer">Producer</option>
                    <option value="Songwriter">Songwriter</option>
                    <option value="Vocalist / Singer">Vocalist / Singer</option>
                    <option value="Instrumentalist">Instrumentalist</option>
                    <option value="Engineer / Mixing & Mastering">
                      Engineer / Mixing &amp; Mastering
                    </option>
                    <option value="Record Label / Imprint">
                      Record Label / Imprint
                    </option>
                    {split.role === 'Co-Writer' && (
                      <option value="Co-Writer">Co-Writer</option>
                    )}
                    {split.role === 'Mixing / Mastering Engineer' && (
                      <option value="Mixing / Mastering Engineer">
                        Mixing / Mastering Engineer
                      </option>
                    )}
                    {split.role === 'Co-Owner' && (
                      <option value="Co-Owner">Co-Owner</option>
                    )}
                  </select>
                </div>

                <div className="sm:col-span-1">
                  <label className="block text-[11px] text-[#94A3B8] mb-1 truncate">
                    Master %
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    step="0.01"
                    disabled={isLocked}
                    value={split.percentage}
                    onChange={(e) => {
                      const parsed = Number(e.target.value);
                      updateSplitField(
                        split.id,
                        'percentage',
                        Number.isNaN(parsed)
                          ? 0
                          : Number(Math.max(0, Math.min(100, parsed)).toFixed(2))
                      );
                    }}
                    className="w-full rounded-md border border-[#2A303C] bg-[#1C2026] px-2 py-2 text-xs text-[#F8FAFC] font-mono-tabular disabled:opacity-60 focus:outline-none focus:border-[#007BFF]"
                  />
                </div>

                <div className="sm:col-span-1">
                  <label
                    className="block text-[11px] text-[#94A3B8] mb-1 truncate"
                    title="Songwriting / Composition Share %"
                  >
                    Comp. %
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    step="0.01"
                    disabled={isLocked}
                    value={split.compositionPercentage ?? 0}
                    onChange={(e) => {
                      const parsed = Number(e.target.value);
                      updateSplitField(
                        split.id,
                        'compositionPercentage',
                        Number.isNaN(parsed)
                          ? 0
                          : Number(Math.max(0, Math.min(100, parsed)).toFixed(2))
                      );
                    }}
                    className="w-full rounded-md border border-[#2A303C] bg-[#1C2026] px-2 py-2 text-xs text-[#F8FAFC] font-mono-tabular disabled:opacity-60 focus:outline-none focus:border-[#007BFF]"
                  />
                </div>

                <div className="sm:col-span-1 flex justify-end">
                  {idx > 0 && !isLocked && (
                    <button
                      type="button"
                      onClick={() => removeSplit(split.id)}
                      aria-label="Remove collaborator"
                      className="p-2 text-[#94A3B8] hover:text-rose-400 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>

              {/* Optional Songwriting / Publishing PRO, Publisher, IPI & ISNI Details */}
              {(split.role === 'Songwriter' ||
                split.role === 'Co-Writer' ||
                (split.compositionPercentage ?? 0) > 0 ||
                Boolean(
                  split.proSociety ||
                    split.publisherName ||
                    split.ipiNumber ||
                    split.isniNumber
                ) ||
                Boolean(expandedProIds[split.id])) && (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 pt-2 border-t border-[#2A303C]/60">
                  <div>
                    <label className="block text-[10px] text-[#94A3B8] mb-1">
                      PRO / Performing Rights Society (Optional)
                    </label>
                    <select
                      disabled={isLocked}
                      value={split.proSociety || ''}
                      onChange={(e) =>
                        updateSplitField(split.id, 'proSociety', e.target.value)
                      }
                      className="w-full rounded-md border border-[#2A303C] bg-[#1C2026] px-2.5 py-1.5 text-xs text-[#F8FAFC] disabled:opacity-60 focus:outline-none focus:border-[#007BFF]"
                    >
                      <option value="">Select PRO / Society...</option>
                      {PRO_SOCIETY_OPTIONS.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[10px] text-[#94A3B8] mb-1">
                      Publisher Name (Optional)
                    </label>
                    <input
                      type="text"
                      disabled={isLocked}
                      value={split.publisherName || ''}
                      onChange={(e) =>
                        updateSplitField(
                          split.id,
                          'publisherName',
                          e.target.value
                        )
                      }
                      placeholder="e.g. Sony Music Publishing"
                      className="w-full rounded-md border border-[#2A303C] bg-[#1C2026] px-2.5 py-1.5 text-xs text-[#F8FAFC] placeholder-[#64748B] disabled:opacity-60 focus:outline-none focus:border-[#007BFF]"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] text-[#94A3B8] mb-1">
                      IPI / CAE Number (Optional)
                    </label>
                    <input
                      type="text"
                      disabled={isLocked}
                      value={split.ipiNumber || ''}
                      onChange={(e) =>
                        updateSplitField(split.id, 'ipiNumber', e.target.value)
                      }
                      placeholder="11-digit IPI / CAE"
                      className="w-full rounded-md border border-[#2A303C] bg-[#1C2026] px-2.5 py-1.5 text-xs text-[#F8FAFC] font-mono-tabular placeholder-[#64748B] disabled:opacity-60 focus:outline-none focus:border-[#007BFF]"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] text-[#94A3B8] mb-1">
                      ISNI (16-digit Creator ID, Optional)
                    </label>
                    <input
                      type="text"
                      disabled={isLocked}
                      value={split.isniNumber || ''}
                      onChange={(e) =>
                        updateSplitField(split.id, 'isniNumber', e.target.value)
                      }
                      placeholder="0000 0001 2345 6789"
                      className="w-full rounded-md border border-[#2A303C] bg-[#1C2026] px-2.5 py-1.5 text-xs text-[#F8FAFC] font-mono-tabular placeholder-[#64748B] disabled:opacity-60 focus:outline-none focus:border-[#007BFF]"
                    />
                  </div>
                </div>
              )}

              {/* Wallet Routing Status */}
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] pt-1 border-t border-[#2A303C]/60">
                {matchedWallet ? (
                  <span className="inline-flex items-center gap-1.5 text-emerald-300">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                    <span>
                      Auto-Credits Wallet:{' '}
                      <strong className="text-[#F8FAFC]">
                        {matchedWallet.name}
                      </strong>{' '}
                      ({matchedWallet.email})
                    </span>
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 text-[#94A3B8]">
                    <UserCheck className="w-3.5 h-3.5 text-[#60A5FA]" />
                    <span>
                      {split.email.trim()
                        ? `Share queued automatically for ${split.email.trim()} upon signup`
                        : 'Enter an Email or @username to link a collaborator wallet'}
                    </span>
                  </span>
                )}
                <div className="flex flex-wrap items-center gap-2.5">
                  {split.role !== 'Songwriter' &&
                    split.role !== 'Co-Writer' &&
                    (split.compositionPercentage ?? 0) === 0 &&
                    !split.proSociety &&
                    !split.publisherName &&
                    !split.ipiNumber &&
                    !split.isniNumber &&
                    !isLocked && (
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedProIds((prev) => ({
                            ...prev,
                            [split.id]: !prev[split.id],
                          }))
                        }
                        className="text-[11px] text-[#60A5FA] hover:text-[#F8FAFC] cursor-pointer"
                      >
                        {expandedProIds[split.id]
                          ? 'Hide Publishing IDs'
                          : '+ PRO / IPI / ISNI'}
                      </button>
                    )}
                  <span className="text-[#94A3B8] font-mono-tabular">
                    {split.percentage}% Master · {split.compositionPercentage ?? 0}%
                    Songwriting
                  </span>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Optional Track ISWC (Musical Work Code) quick editor when passed from UploadWizard */}
      {tracks.length > 0 && onUpdateTrackIswc && (
        <div className="rounded-xl border border-[#2A303C] bg-[#121418] p-4 space-y-2.5">
          <div>
            <p className="text-xs font-semibold text-[#F8FAFC]">
              Musical Work Codes (ISWC — Optional)
            </p>
            <p className="text-[11px] text-[#94A3B8] mt-0.5">
              Enter each track&apos;s International Standard Musical Work Code if
              registered with a PRO or publishing administrator.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {tracks.map((trk) => (
              <div
                key={trk.id}
                className="flex items-center justify-between gap-3 rounded-lg border border-[#2A303C] bg-[#1C2026] px-3 py-2"
              >
                <span className="text-xs text-[#F8FAFC] truncate">
                  {trk.trackNumber}. {trk.title || 'Untitled Track'}
                </span>
                <input
                  type="text"
                  value={trk.iswc || ''}
                  onChange={(e) => onUpdateTrackIswc(trk.id, e.target.value)}
                  placeholder="T-000.000.000-0"
                  className="w-40 rounded border border-[#2A303C] bg-[#121418] px-2.5 py-1 text-xs text-[#F8FAFC] font-mono-tabular placeholder-[#64748B] focus:outline-none focus:border-[#007BFF]"
                />
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Immutable Split Change Log */}
      {splitAuditLog.length > 0 && (
        <div className="rounded-xl border border-[#2A303C] bg-[#121418] p-4 space-y-2.5">
          <div className="flex items-center gap-2">
            <History className="w-3.5 h-3.5 text-[#007BFF]" />
            <p className="text-xs font-semibold text-[#F8FAFC]">
              Immutable Split Change Log ({splitAuditLog.length})
            </p>
          </div>
          <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
            {splitAuditLog.map((entry) => (
              <div
                key={entry.id}
                className="rounded-lg border border-[#2A303C] bg-[#1C2026] px-3 py-2 text-[11px]"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold text-[#F8FAFC]">
                    {entry.action} · {entry.actorName}
                  </span>
                  <span className="text-[#94A3B8] font-mono-tabular">
                    {entry.timestamp.slice(0, 16).replace('T', ' ')}
                  </span>
                </div>
                <p className="text-[#CBD5E1] mt-1">{entry.summary}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
