import React from 'react';
import {
  AlertTriangle,
  Archive,
  CheckCircle2,
  Clock,
  Loader2,
} from 'lucide-react';
import { ReleaseStatus } from '../types';

interface StatusBadgeProps {
  status: ReleaseStatus;
  compact?: boolean;
}

export const StatusBadge: React.FC<StatusBadgeProps> = ({
  status,
  compact = false,
}) => {
  const styles: Record<
    ReleaseStatus,
    { container: string; icon: React.ReactNode; label: string }
  > = {
    'In Review': {
      container: 'bg-amber-500/12 text-amber-400 border-amber-500/30',
      icon: <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />,
      label: 'In Review',
    },
    Processing: {
      container: 'bg-[#007BFF]/15 text-[#60A5FA] border-[#007BFF]/35',
      icon: <Loader2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />,
      label: 'Processing',
    },
    Approved: {
      container: 'bg-[#007BFF]/15 text-[#60A5FA] border-[#007BFF]/35',
      icon: <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />,
      label: 'Approved',
    },
    Live: {
      container: 'bg-emerald-500/12 text-emerald-400 border-emerald-500/30',
      icon: <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />,
      label: 'Live',
    },
    'Action Required': {
      container: 'bg-red-500/12 text-red-400 border-red-500/30',
      icon: <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />,
      label: 'Action Required',
    },
    'Taken Down': {
      container: 'bg-slate-500/15 text-slate-300 border-slate-500/35',
      icon: <Archive className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />,
      label: 'Taken Down',
    },
  };

  const config = styles[status];

  return (
    <span
      className={`inline-flex items-center gap-1.5 border rounded-md font-medium whitespace-nowrap shrink-0 ${
        compact ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-1 text-xs'
      } ${config.container}`}
    >
      {config.icon}
      <span>{config.label}</span>
    </span>
  );
};
