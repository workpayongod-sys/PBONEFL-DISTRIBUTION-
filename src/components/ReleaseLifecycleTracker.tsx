import React from 'react';
import {
  CheckCircle2,
  Clock,
  FileEdit,
  Globe2,
  AlertTriangle,
  Ban,
} from 'lucide-react';
import { ReleaseStatus } from '../types';

export type LifecycleViewStatus = 'Draft' | ReleaseStatus;

interface ReleaseLifecycleTrackerProps {
  status: LifecycleViewStatus;
  dispatchedStoreCount?: number;
  totalStoreCount?: number;
  compact?: boolean;
}

const STAGES = [
  { key: 'draft', label: 'Draft' },
  { key: 'qc', label: 'In QC Review' },
  { key: 'dispatched', label: 'Approved & Dispatched' },
  { key: 'live', label: 'Live on Stores' },
] as const;

function getCompletedStageIndex(status: LifecycleViewStatus): number {
  switch (status) {
    case 'Draft':
      return 0;
    case 'In Review':
      return 1;
    case 'Processing':
    case 'Approved':
      return 2;
    case 'Live':
      return 3;
    case 'Action Required':
    case 'Taken Down':
      return 1;
    default:
      return 0;
  }
}

export const ReleaseLifecycleTracker: React.FC<ReleaseLifecycleTrackerProps> = ({
  status,
  dispatchedStoreCount,
  totalStoreCount,
  compact = false,
}) => {
  const activeIdx = getCompletedStageIndex(status);
  const isActionRequired = status === 'Action Required';
  const isTakenDown = status === 'Taken Down';

  if (compact) {
    return (
      <div className="space-y-1.5">
        <div className="grid grid-cols-4 gap-1.5">
          {STAGES.map((stage, idx) => {
            const reached = !isActionRequired && !isTakenDown && idx <= activeIdx;
            const current = !isActionRequired && !isTakenDown && idx === activeIdx;
            const alertAtQc =
              (isActionRequired || isTakenDown) && idx === 1;

            return (
              <div key={stage.key} className="space-y-1">
                <div
                  className={`h-1.5 rounded-full transition-colors ${
                    alertAtQc
                      ? isTakenDown
                        ? 'bg-[#EF4444]'
                        : 'bg-[#F59E0B]'
                      : reached
                        ? current && stage.key !== 'live'
                          ? 'bg-[#007BFF]'
                          : 'bg-[#10B981]'
                        : 'bg-[#2A303C]'
                  }`}
                />
                <div className="text-[10px] leading-tight truncate text-[#94A3B8]">
                  {alertAtQc ? status : stage.label}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-lg border border-[#2A303C] bg-[#121418] p-3.5 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-medium text-[#94A3B8]">
          Release Lifecycle
        </span>
        <div className="flex items-center gap-2 text-xs font-mono-tabular">
          {typeof dispatchedStoreCount === 'number' &&
            typeof totalStoreCount === 'number' &&
            totalStoreCount > 0 && (
              <span className="text-[#94A3B8]">
                {dispatchedStoreCount}/{totalStoreCount} stores synced
              </span>
            )}
          <span
            className={`px-2 py-0.5 rounded border ${
              isTakenDown
                ? 'border-[#EF4444]/40 bg-[#EF4444]/10 text-[#EF4444]'
                : isActionRequired
                  ? 'border-[#F59E0B]/40 bg-[#F59E0B]/10 text-[#F59E0B]'
                  : status === 'Live'
                    ? 'border-[#10B981]/40 bg-[#10B981]/10 text-[#10B981]'
                    : 'border-[#007BFF]/40 bg-[#007BFF]/10 text-[#007BFF]'
            }`}
          >
            {status === 'Approved' || status === 'Processing'
              ? 'Approved & Dispatched'
              : status === 'Live'
                ? 'Live on Stores'
                : status === 'In Review'
                  ? 'In QC Review'
                  : status}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {STAGES.map((stage, idx) => {
          const reached = !isActionRequired && !isTakenDown && idx <= activeIdx;
          const isCurrent =
            !isActionRequired && !isTakenDown && idx === activeIdx;
          const isAlertNode = (isActionRequired || isTakenDown) && idx === 1;

          let Icon = FileEdit;
          if (stage.key === 'qc') Icon = Clock;
          if (stage.key === 'dispatched') Icon = CheckCircle2;
          if (stage.key === 'live') Icon = Globe2;
          if (isAlertNode) Icon = isTakenDown ? Ban : AlertTriangle;

          return (
            <div
              key={stage.key}
              className={`rounded-md border px-2.5 py-2 flex items-center gap-2 ${
                isAlertNode
                  ? isTakenDown
                    ? 'border-[#EF4444]/50 bg-[#EF4444]/10 text-[#EF4444]'
                    : 'border-[#F59E0B]/50 bg-[#F59E0B]/10 text-[#F59E0B]'
                  : isCurrent
                    ? stage.key === 'live'
                      ? 'border-[#10B981]/50 bg-[#10B981]/10 text-[#10B981]'
                      : 'border-[#007BFF]/60 bg-[#007BFF]/10 text-[#F8FAFC]'
                    : reached
                      ? 'border-[#10B981]/30 bg-[#1C2026] text-[#F8FAFC]'
                      : 'border-[#2A303C] bg-[#1C2026]/50 text-[#94A3B8]'
              }`}
            >
              <Icon
                className={`w-3.5 h-3.5 shrink-0 ${
                  isAlertNode
                    ? isTakenDown
                      ? 'text-[#EF4444]'
                      : 'text-[#F59E0B]'
                    : reached
                      ? stage.key === 'live' || !isCurrent
                        ? 'text-[#10B981]'
                        : 'text-[#007BFF]'
                      : 'text-[#64748B]'
                }`}
              />
              <span className="text-[11px] font-medium truncate">
                {isAlertNode ? status : stage.label}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
};
