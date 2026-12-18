import React, { useState } from 'react';
import {
  Check,
  Clock,
  Copy,
  HelpCircle,
  Mail,
  MessageSquare,
  Star,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { SupportDepartment } from '../types';

const BRAND_LOGO_URL =
  '/assets/aistudio/file_0000000055a881f4836ecd91b6e6f2da_813959f5.png';

export const SUPPORT_EMAIL = 'support@pbonefldistribution.com';

export const SUPPORT_DEPARTMENTS: {
  id: SupportDepartment;
  description: string;
}[] = [
  {
    id: 'General Support',
    description: 'Account setup, onboarding & distribution plans',
  },
  {
    id: 'Royalties & Payouts',
    description: 'Statements, withdrawals, splits & tax compliance',
  },
  {
    id: 'Release & Metadata Edit',
    description: 'UPC/ISRC updates, takedowns & DSP delivery',
  },
  {
    id: 'Copyright / Rights',
    description: 'Content ID, DMCA claims & publishing clearances',
  },
];

interface PlatformFooterProps {
  compact?: boolean;
}

export const PlatformFooter: React.FC<PlatformFooterProps> = ({
  compact = false,
}) => {
  const { setActiveView, openSupportHub, platformRatings, addToast } =
    useStore();
  const [copied, setCopied] = useState(false);

  const handleCopyEmail = async () => {
    try {
      await navigator.clipboard.writeText(SUPPORT_EMAIL);
    } catch {
      // Clipboard fallback ignored cleanly in restricted environments
    }
    setCopied(true);
    addToast({
      title: 'Support Email Copied',
      description: SUPPORT_EMAIL,
      variant: 'success',
    });
    setTimeout(() => setCopied(false), 2200);
  };

  const avgRating =
    platformRatings.length > 0
      ? (
          platformRatings.reduce((sum, r) => sum + r.rating, 0) /
          platformRatings.length
        ).toFixed(1)
      : null;

  return (
    <footer className="border-t border-[#2A303C] bg-[#121418]">
      <div
        className={`max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 ${
          compact ? 'py-8' : 'py-12'
        } space-y-8`}
      >
        {/* Direct Support & Department Routing Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          {/* Left: Official Support Contact & Hours */}
          <div className="lg:col-span-5 rounded-xl border border-[#2A303C] bg-[#1C2026] p-5 sm:p-6 flex flex-col justify-between gap-4">
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#60A5FA]">
                  <HelpCircle className="w-4 h-4" />
                  <span>Artist Support Desk</span>
                </span>
                <span className="inline-flex items-center gap-1 text-[11px] text-[#94A3B8] font-mono-tabular">
                  <Clock className="w-3.5 h-3.5 text-[#007BFF]" />
                  <span>Mon–Fri · 09:00–18:00 WAT/UTC</span>
                </span>
              </div>

              <p className="text-sm font-bold text-[#F8FAFC] font-mono-tabular break-all">
                {SUPPORT_EMAIL}
              </p>
              <p className="text-xs text-[#94A3B8] leading-relaxed">
                Direct artist support for release delivery, royalty statements,
                and rights clearance. Typical response time is within 24
                business hours.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 pt-2">
              <a
                href={`mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(
                  '[PBONEFL Support] Artist Inquiry'
                )}`}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#007BFF] hover:bg-[#0056D2] text-xs font-semibold text-[#F8FAFC] whitespace-nowrap shrink-0 transition-colors"
              >
                <Mail className="w-3.5 h-3.5" />
                <span>Email Support</span>
              </a>

              <button
                type="button"
                onClick={handleCopyEmail}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#2A303C] bg-[#121418] hover:border-[#007BFF] text-xs font-semibold text-[#F8FAFC] whitespace-nowrap shrink-0 cursor-pointer transition-colors"
              >
                {copied ? (
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                ) : (
                  <Copy className="w-3.5 h-3.5 text-[#60A5FA]" />
                )}
                <span>{copied ? 'Copied Email' : 'Copy Email'}</span>
              </button>

              <button
                type="button"
                onClick={() => openSupportHub('support')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#007BFF]/45 bg-[#007BFF]/10 hover:bg-[#007BFF]/20 text-xs font-semibold text-[#60A5FA] hover:text-[#F8FAFC] whitespace-nowrap shrink-0 cursor-pointer transition-colors"
              >
                <MessageSquare className="w-3.5 h-3.5" />
                <span>Help &amp; Support</span>
              </button>
            </div>
          </div>

          {/* Right: Department Routing & Artist Rating Trigger */}
          <div className="lg:col-span-7 rounded-xl border border-[#2A303C] bg-[#1C2026] p-5 sm:p-6 flex flex-col justify-between gap-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-[#F8FAFC]">
                  Department Routing &amp; Artist Feedback
                </h3>
                <p className="text-xs text-[#94A3B8] mt-0.5">
                  Select a support desk below to open an inquiry ticket routed
                  to the right team.
                </p>
              </div>
              <button
                type="button"
                onClick={() => openSupportHub('rate')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#2A303C] bg-[#121418] hover:border-[#007BFF] text-xs font-semibold text-[#F8FAFC] whitespace-nowrap shrink-0 cursor-pointer transition-colors"
              >
                <Star className="w-3.5 h-3.5 text-amber-400" />
                <span>
                  {avgRating
                    ? `Rate PBONEFL (${avgRating}/5 · ${platformRatings.length})`
                    : 'Rate PBONEFL'}
                </span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {SUPPORT_DEPARTMENTS.map((dept) => (
                <button
                  key={dept.id}
                  type="button"
                  onClick={() => openSupportHub('support', dept.id)}
                  className="text-left rounded-lg border border-[#2A303C] bg-[#121418] hover:border-[#007BFF] px-3.5 py-2.5 transition-colors cursor-pointer group"
                >
                  <p className="text-xs font-semibold text-[#F8FAFC] group-hover:text-[#60A5FA] transition-colors">
                    {dept.id}
                  </p>
                  <p className="text-[11px] text-[#94A3B8] mt-0.5">
                    {dept.description}
                  </p>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Bottom Brand & Navigation Bar */}
        <div className="pt-6 border-t border-[#2A303C] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <img
              src={BRAND_LOGO_URL}
              alt="PBONEFL Distribution Logo"
              referrerPolicy="no-referrer"
              className="w-8 h-8 rounded-md object-cover border border-[#2A303C] bg-black shrink-0"
            />
            <span className="text-sm font-bold text-[#F8FAFC]">
              PBONEFL DISTRIBUTION
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-6 text-xs text-[#94A3B8]">
            <button
              type="button"
              onClick={() => openSupportHub('support')}
              className="hover:text-[#F8FAFC] transition-colors cursor-pointer"
            >
              Help &amp; Support
            </button>
            <button
              type="button"
              onClick={() => openSupportHub('rate')}
              className="hover:text-[#F8FAFC] transition-colors cursor-pointer"
            >
              Artist Ratings
            </button>
            {!compact && (
              <a
                href="#pricing"
                className="hover:text-[#F8FAFC] transition-colors"
              >
                Pricing
              </a>
            )}
            <button
              type="button"
              onClick={() => {
                setActiveView('artist');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="hover:text-[#F8FAFC] transition-colors cursor-pointer"
            >
              Artist Dashboard
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveView('admin');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="hover:text-[#F8FAFC] transition-colors cursor-pointer"
            >
              Admin Panel
            </button>
            <span>© 2026 PBONEFL Distribution</span>
          </div>
        </div>
      </div>
    </footer>
  );
};
