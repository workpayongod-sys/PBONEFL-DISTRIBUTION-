import React from 'react';
import { Lock, ArrowUpRight } from 'lucide-react';
import { PlanTier } from '../types';

interface PlanUpgradeGateProps {
  requiredPlan: Extract<PlanTier, 'Pro Label' | 'Enterprise'>;
  featureTitle: string;
  description: string;
  onUpgrade: (plan: PlanTier) => void;
  compact?: boolean;
}

export const PlanUpgradeGate: React.FC<PlanUpgradeGateProps> = ({
  requiredPlan,
  featureTitle,
  description,
  onUpgrade,
  compact = false,
}) => {
  if (compact) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#2A303C] bg-[#121418] px-3.5 py-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <Lock className="w-3.5 h-3.5 text-[#007BFF] shrink-0" />
          <div className="min-w-0">
            <span className="text-xs font-medium text-[#F8FAFC]">
              {featureTitle}
            </span>
            <span className="ml-2 text-[11px] text-[#94A3B8]">
              Requires {requiredPlan}
            </span>
          </div>
        </div>
        <button
          type="button"
          onClick={() => onUpgrade(requiredPlan)}
          className="inline-flex items-center gap-1.5 rounded-md bg-[#007BFF] hover:bg-[#0062CC] px-3 py-1.5 text-xs font-medium text-[#F8FAFC] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <span>Upgrade to {requiredPlan}</span>
          <ArrowUpRight className="w-3.5 h-3.5" />
        </button>
      </div>
    );
  }

  return (
    <div className="rounded-lg border border-[#2A303C] bg-[#121418] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
      <div className="flex items-start gap-3">
        <div className="w-8 h-8 rounded-md border border-[#2A303C] bg-[#1C2026] flex items-center justify-center shrink-0 mt-0.5">
          <Lock className="w-4 h-4 text-[#007BFF]" />
        </div>
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h4 className="text-sm font-semibold text-[#F8FAFC]">
              {featureTitle}
            </h4>
            <span className="text-[11px] font-mono-tabular px-2 py-0.5 rounded border border-[#2A303C] bg-[#1C2026] text-[#94A3B8]">
              {requiredPlan} Plan
            </span>
          </div>
          <p className="text-xs text-[#94A3B8] leading-relaxed">
            {description}
          </p>
        </div>
      </div>
      <button
        type="button"
        onClick={() => onUpgrade(requiredPlan)}
        className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#007BFF] hover:bg-[#0062CC] px-4 py-2 text-xs font-medium text-[#F8FAFC] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
      >
        <span>Upgrade Plan</span>
        <ArrowUpRight className="w-3.5 h-3.5" />
      </button>
    </div>
  );
};
