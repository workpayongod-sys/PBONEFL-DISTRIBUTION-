import React, { useEffect, useMemo, useState } from 'react';
import {
  BadgeCheck,
  Check,
  Clock,
  Copy,
  ExternalLink,
  HelpCircle,
  Mail,
  MessageSquare,
  Send,
  Star,
  X,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { SupportDepartment } from '../types';
import { SUPPORT_DEPARTMENTS, SUPPORT_EMAIL } from './PlatformFooter';

export const SupportHubModal: React.FC = () => {
  const {
    supportHubOpen,
    supportHubTab,
    supportHubCategory,
    openSupportHub,
    closeSupportHub,
    currentUser,
    currentArtist,
    releases,
    supportTickets,
    platformRatings,
    submitSupportTicket,
    submitPlatformRating,
    addToast,
  } = useStore();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [category, setCategory] = useState<SupportDepartment>(supportHubCategory);
  const [releaseIdentifier, setReleaseIdentifier] = useState('');
  const [message, setMessage] = useState('');
  const [copiedEmail, setCopiedEmail] = useState(false);

  // Rating Form State
  const [starHover, setStarHover] = useState<number | null>(null);
  const [starRating, setStarRating] = useState<number>(5);
  const [reviewerName, setReviewerName] = useState('');
  const [reviewerRole, setReviewerRole] = useState('');
  const [reviewFeedback, setReviewFeedback] = useState('');

  useEffect(() => {
    setCategory(supportHubCategory);
  }, [supportHubCategory]);

  useEffect(() => {
    if (!supportHubOpen) return;
    if (currentUser) {
      setName((prev) => prev || currentUser.fullLegalName || currentUser.displayName);
      setEmail((prev) => prev || currentUser.email);
      setReviewerName((prev) => prev || currentArtist?.name || currentUser.displayName);
      setReviewerRole((prev) => prev || currentArtist?.labelName || 'Independent Artist');
    }
  }, [supportHubOpen, currentUser, currentArtist]);

  const myReleases = useMemo(() => {
    if (!currentUser) return [];
    return releases.filter((r) => r.artistId === currentUser.id);
  }, [releases, currentUser]);

  const mySubmittedTickets = useMemo(() => {
    if (currentUser) {
      return supportTickets.filter(
        (t) =>
          t.userId === currentUser.id ||
          t.email.toLowerCase() === currentUser.email.toLowerCase()
      );
    }
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail) return [];
    return supportTickets.filter(
      (t) => t.email.toLowerCase() === cleanEmail
    );
  }, [supportTickets, currentUser, email]);

  const ratingStats = useMemo(() => {
    if (platformRatings.length === 0) {
      return { average: 0, count: 0 };
    }
    const sum = platformRatings.reduce((acc, r) => acc + r.rating, 0);
    return {
      average: Number((sum / platformRatings.length).toFixed(1)),
      count: platformRatings.length,
    };
  }, [platformRatings]);

  if (!supportHubOpen) return null;

  const handleCopyEmail = async () => {
    try {
      await navigator.clipboard.writeText(SUPPORT_EMAIL);
    } catch {
      // Ignore clipboard permission errors
    }
    setCopiedEmail(true);
    addToast({
      title: 'Support Email Copied',
      description: SUPPORT_EMAIL,
      variant: 'success',
    });
    setTimeout(() => setCopiedEmail(false), 2200);
  };

  const prefilledMailtoHref = (() => {
    const subject = `[PBONEFL Support · ${category}]${
      releaseIdentifier.trim() ? ` (${releaseIdentifier.trim()})` : ''
    }`;
    const bodyLines = [
      `Name: ${name.trim() || 'Artist / Visitor'}`,
      `Reply Email: ${email.trim() || 'Not provided'}`,
      `Department: ${category}`,
      releaseIdentifier.trim()
        ? `Release UPC / ISRC: ${releaseIdentifier.trim()}`
        : null,
      '',
      message.trim() || 'Hello PBONEFL Distribution Support Team,',
    ].filter((l) => l !== null);
    return `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(
      subject
    )}&body=${encodeURIComponent(bodyLines.join('\n'))}`;
  })();

  const handleSubmitTicket = (e: React.FormEvent) => {
    e.preventDefault();
    const created = submitSupportTicket({
      name,
      email,
      category,
      releaseIdentifier,
      message,
    });
    if (created) {
      setReleaseIdentifier('');
      setMessage('');
    }
  };

  const handleSubmitRating = (e: React.FormEvent) => {
    e.preventDefault();
    const ok = submitPlatformRating({
      authorName: reviewerName,
      authorEmail: email || currentUser?.email,
      roleLabel: reviewerRole,
      rating: starRating,
      feedback: reviewFeedback,
    });
    if (ok) {
      setReviewFeedback('');
      setStarRating(5);
    }
  };

  const displayStars = starHover ?? starRating;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="support-hub-title"
      onClick={closeSupportHub}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-3xl max-h-[90vh] flex flex-col rounded-xl border border-[#2A303C] bg-[#1C2026] shadow-2xl overflow-hidden"
      >
        {/* Modal Header */}
        <div className="px-6 py-4 border-b border-[#2A303C] bg-[#121418] flex items-start justify-between gap-4 shrink-0">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#60A5FA]">
              <HelpCircle className="w-4 h-4 shrink-0" />
              <span>PBONEFL Distribution Support &amp; Artist Feedback</span>
            </div>
            <h2
              id="support-hub-title"
              className="text-lg font-bold text-[#F8FAFC] mt-0.5"
            >
              Contact Support &amp; Rate Platform
            </h2>
          </div>
          <button
            type="button"
            onClick={closeSupportHub}
            aria-label="Close support hub"
            className="p-1.5 rounded-lg text-[#94A3B8] hover:text-[#F8FAFC] hover:bg-[#1C2026] cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Direct Business Email & Response Hours Strip */}
          <div className="rounded-xl border border-[#2A303C] bg-[#121418] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="min-w-0 space-y-1">
              <p className="text-[11px] font-medium text-[#94A3B8]">
                Official Distribution Support Email
              </p>
              <p className="text-sm font-bold text-[#F8FAFC] font-mono-tabular break-all">
                {SUPPORT_EMAIL}
              </p>
              <p className="text-[11px] text-[#94A3B8] inline-flex items-center gap-1.5 font-mono-tabular">
                <Clock className="w-3.5 h-3.5 text-[#007BFF]" />
                <span>Mon–Fri · 09:00–18:00 WAT/UTC · Reply &lt; 24h</span>
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <a
                href={`mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(
                  `[PBONEFL Support · ${category}]`
                )}`}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#007BFF] hover:bg-[#0056D2] text-xs font-semibold text-[#F8FAFC] whitespace-nowrap transition-colors"
              >
                <Mail className="w-3.5 h-3.5" />
                <span>Email Support</span>
              </a>
              <button
                type="button"
                onClick={handleCopyEmail}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#2A303C] bg-[#1C2026] hover:border-[#007BFF] text-xs font-semibold text-[#F8FAFC] whitespace-nowrap cursor-pointer transition-colors"
              >
                {copiedEmail ? (
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                ) : (
                  <Copy className="w-3.5 h-3.5 text-[#60A5FA]" />
                )}
                <span>{copiedEmail ? 'Copied!' : 'Copy Email'}</span>
              </button>
            </div>
          </div>

          {/* Segmented Mode Switcher */}
          <div className="flex items-center gap-1 p-1 rounded-lg border border-[#2A303C] bg-[#121418] w-fit">
            <button
              type="button"
              onClick={() => openSupportHub('support', category)}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                supportHubTab === 'support'
                  ? 'bg-[#007BFF] text-[#F8FAFC]'
                  : 'text-[#94A3B8] hover:text-[#F8FAFC]'
              }`}
            >
              <MessageSquare className="w-3.5 h-3.5" />
              <span>Support / Inquiry Ticket</span>
            </button>
            <button
              type="button"
              onClick={() => openSupportHub('rate')}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                supportHubTab === 'rate'
                  ? 'bg-[#007BFF] text-[#F8FAFC]'
                  : 'text-[#94A3B8] hover:text-[#F8FAFC]'
              }`}
            >
              <Star className="w-3.5 h-3.5" />
              <span>
                Artist Rating &amp; Review ({ratingStats.count})
              </span>
            </button>
          </div>

          {/* TAB 1: SUPPORT / INQUIRY TICKET */}
          {supportHubTab === 'support' && (
            <div className="space-y-6">
              {/* Department Quick Selector */}
              <div className="space-y-2">
                <p className="text-xs font-medium text-[#94A3B8]">
                  Department Routing
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {SUPPORT_DEPARTMENTS.map((dept) => {
                    const selected = category === dept.id;
                    return (
                      <button
                        key={dept.id}
                        type="button"
                        onClick={() => setCategory(dept.id)}
                        className={`text-left rounded-lg border p-3 transition-colors cursor-pointer ${
                          selected
                            ? 'border-[#007BFF] bg-[#007BFF]/12'
                            : 'border-[#2A303C] bg-[#121418] hover:border-[#3A4252]'
                        }`}
                      >
                        <p
                          className={`text-xs font-semibold ${
                            selected ? 'text-[#60A5FA]' : 'text-[#F8FAFC]'
                          }`}
                        >
                          {dept.id}
                        </p>
                        <p className="text-[11px] text-[#94A3B8] mt-0.5">
                          {dept.description}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Ticket Form */}
              <form onSubmit={handleSubmitTicket} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                      Full Name *
                    </label>
                    <input
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Your full name or artist name"
                      className="w-full rounded-lg border border-[#2A303C] bg-[#121418] px-3.5 py-2.5 text-sm text-[#F8FAFC] placeholder-[#64748B] focus:outline-none focus:border-[#007BFF]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                      Reply Email *
                    </label>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@domain.com"
                      className="w-full rounded-lg border border-[#2A303C] bg-[#121418] px-3.5 py-2.5 text-sm text-[#F8FAFC] placeholder-[#64748B] focus:outline-none focus:border-[#007BFF]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                      Category *
                    </label>
                    <select
                      value={category}
                      onChange={(e) =>
                        setCategory(e.target.value as SupportDepartment)
                      }
                      className="w-full rounded-lg border border-[#2A303C] bg-[#121418] px-3.5 py-2.5 text-sm text-[#F8FAFC] focus:outline-none focus:border-[#007BFF]"
                    >
                      {SUPPORT_DEPARTMENTS.map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.id}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                      Release UPC or Track ISRC (Optional)
                    </label>
                    <input
                      type="text"
                      list="pbonefl-support-release-ids"
                      value={releaseIdentifier}
                      onChange={(e) => setReleaseIdentifier(e.target.value)}
                      placeholder="e.g. 198588... or US-PB8-26-..."
                      className="w-full rounded-lg border border-[#2A303C] bg-[#121418] px-3.5 py-2.5 text-sm text-[#F8FAFC] font-mono-tabular placeholder-[#64748B] focus:outline-none focus:border-[#007BFF]"
                    />
                    {myReleases.length > 0 && (
                      <datalist id="pbonefl-support-release-ids">
                        {myReleases.map((rel) => (
                          <option
                            key={rel.id}
                            value={rel.upc || rel.tracks[0]?.isrc || rel.title}
                          >
                            {rel.title} ({rel.upc || 'No UPC'})
                          </option>
                        ))}
                      </datalist>
                    )}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                    Message *
                  </label>
                  <textarea
                    rows={4}
                    required
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="Describe your question, royalty statement inquiry, metadata correction, or rights issue..."
                    className="w-full rounded-lg border border-[#2A303C] bg-[#121418] px-3.5 py-2.5 text-sm text-[#F8FAFC] placeholder-[#64748B] focus:outline-none focus:border-[#007BFF]"
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <a
                    href={prefilledMailtoHref}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg border border-[#2A303C] bg-[#121418] hover:border-[#007BFF] text-xs font-semibold text-[#CBD5E1] hover:text-[#F8FAFC] whitespace-nowrap transition-colors"
                  >
                    <ExternalLink className="w-3.5 h-3.5 text-[#60A5FA]" />
                    <span>Open in Email App</span>
                  </a>

                  <button
                    type="submit"
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#007BFF] hover:bg-[#0056D2] text-xs font-semibold text-[#F8FAFC] whitespace-nowrap cursor-pointer transition-colors"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>Submit Support Ticket</span>
                  </button>
                </div>
              </form>

              {/* Submitted Support Tickets History for Current Artist/Email */}
              {mySubmittedTickets.length > 0 && (
                <div className="pt-4 border-t border-[#2A303C] space-y-2.5">
                  <p className="text-xs font-semibold text-[#F8FAFC]">
                    Your Submitted Support Tickets ({mySubmittedTickets.length})
                  </p>
                  <div className="space-y-2 max-h-52 overflow-y-auto">
                    {mySubmittedTickets.map((tkt) => (
                      <div
                        key={tkt.id}
                        className="rounded-lg border border-[#2A303C] bg-[#121418] p-3 text-xs space-y-1.5"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-semibold text-[#F8FAFC]">
                            {tkt.category}
                            {tkt.releaseIdentifier ? (
                              <span className="font-mono-tabular text-[#94A3B8] font-normal ml-2">
                                · {tkt.releaseIdentifier}
                              </span>
                            ) : null}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded border text-[10px] font-semibold ${
                              tkt.status === 'Resolved'
                                ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300'
                                : tkt.status === 'In Review'
                                  ? 'border-amber-500/35 bg-amber-500/10 text-amber-300'
                                  : 'border-[#007BFF]/35 bg-[#007BFF]/15 text-[#60A5FA]'
                            }`}
                          >
                            {tkt.status}
                          </span>
                        </div>
                        <p className="text-[#CBD5E1]">{tkt.message}</p>
                        <p className="text-[10px] text-[#64748B] font-mono-tabular">
                          ID: {tkt.id.slice(0, 12).toUpperCase()} ·{' '}
                          {tkt.createdAt.slice(0, 16).replace('T', ' ')}
                        </p>
                        {tkt.adminNote && (
                          <p className="text-[11px] text-[#60A5FA] pt-1 border-t border-[#2A303C]/70">
                            Support Note: {tkt.adminNote}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 2: VERIFIED ARTIST RATING & REVIEW */}
          {supportHubTab === 'rate' && (
            <div className="space-y-6">
              <form
                onSubmit={handleSubmitRating}
                className="rounded-xl border border-[#2A303C] bg-[#121418] p-5 space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold text-[#F8FAFC]">
                      Rate PBONEFL Distribution
                    </h3>
                    <p className="text-xs text-[#94A3B8] mt-0.5">
                      Share real feedback on delivery speed, royalty payouts,
                      and artist tools.
                    </p>
                  </div>
                  {currentUser && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-300">
                      <BadgeCheck className="w-3.5 h-3.5" />
                      <span>Verified Artist Account</span>
                    </span>
                  )}
                </div>

                {/* 1-5 Star Selector */}
                <div>
                  <label className="block text-xs font-medium text-[#94A3B8] mb-2">
                    Your Rating
                  </label>
                  <div className="flex flex-wrap items-center gap-2">
                    {[1, 2, 3, 4, 5].map((value) => {
                      const filled = value <= displayStars;
                      return (
                        <button
                          key={value}
                          type="button"
                          onMouseEnter={() => setStarHover(value)}
                          onMouseLeave={() => setStarHover(null)}
                          onClick={() => setStarRating(value)}
                          aria-label={`Rate ${value} out of 5 stars`}
                          className={`p-2 rounded-lg border transition-colors cursor-pointer ${
                            filled
                              ? 'border-amber-400/50 bg-amber-400/12 text-amber-300'
                              : 'border-[#2A303C] bg-[#1C2026] text-[#64748B] hover:text-[#CBD5E1]'
                          }`}
                        >
                          <Star
                            className={`w-5 h-5 ${
                              filled ? 'fill-amber-400 text-amber-400' : ''
                            }`}
                          />
                        </button>
                      );
                    })}
                    <span className="ml-2 text-xs font-mono-tabular font-semibold text-[#F8FAFC]">
                      {displayStars} / 5
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                      Your Name / Artist Name *
                    </label>
                    <input
                      type="text"
                      required
                      value={reviewerName}
                      onChange={(e) => setReviewerName(e.target.value)}
                      placeholder="Stage name or full name"
                      className="w-full rounded-lg border border-[#2A303C] bg-[#1C2026] px-3.5 py-2.5 text-sm text-[#F8FAFC] placeholder-[#64748B] focus:outline-none focus:border-[#007BFF]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                      Role / Label Imprint (Optional)
                    </label>
                    <input
                      type="text"
                      value={reviewerRole}
                      onChange={(e) => setReviewerRole(e.target.value)}
                      placeholder="e.g. Independent Artist, Producer, Label"
                      className="w-full rounded-lg border border-[#2A303C] bg-[#1C2026] px-3.5 py-2.5 text-sm text-[#F8FAFC] placeholder-[#64748B] focus:outline-none focus:border-[#007BFF]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                    Review &amp; Feedback *
                  </label>
                  <textarea
                    rows={3}
                    required
                    value={reviewFeedback}
                    onChange={(e) => setReviewFeedback(e.target.value)}
                    placeholder="What stood out about releasing or managing royalties on PBONEFL?"
                    className="w-full rounded-lg border border-[#2A303C] bg-[#1C2026] px-3.5 py-2.5 text-sm text-[#F8FAFC] placeholder-[#64748B] focus:outline-none focus:border-[#007BFF]"
                  />
                </div>

                <div className="flex justify-end">
                  <button
                    type="submit"
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#007BFF] hover:bg-[#0056D2] text-xs font-semibold text-[#F8FAFC] cursor-pointer transition-colors"
                  >
                    <Star className="w-3.5 h-3.5" />
                    <span>Submit Rating &amp; Review</span>
                  </button>
                </div>
              </form>

              {/* Submitted Reviews List (Zero Dummy Data) */}
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h4 className="text-xs font-semibold text-[#F8FAFC]">
                    Submitted Artist Reviews ({ratingStats.count})
                  </h4>
                  {ratingStats.count > 0 && (
                    <span className="text-xs font-mono-tabular font-semibold text-amber-300">
                      Average: {ratingStats.average} / 5.0
                    </span>
                  )}
                </div>

                {platformRatings.length === 0 ? (
                  <div className="rounded-xl border border-[#2A303C] bg-[#121418] p-8 text-center">
                    <Star className="w-7 h-7 text-[#64748B] mx-auto mb-2" />
                    <p className="text-xs font-semibold text-[#F8FAFC]">
                      No artist ratings submitted yet
                    </p>
                    <p className="text-[11px] text-[#94A3B8] mt-1">
                      Submit a verified rating above to record the first real
                      review.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2.5 max-h-64 overflow-y-auto">
                    {platformRatings.map((rev) => (
                      <div
                        key={rev.id}
                        className="rounded-lg border border-[#2A303C] bg-[#121418] p-3.5 space-y-1.5"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2 text-xs">
                            <span className="font-semibold text-[#F8FAFC]">
                              {rev.authorName}
                            </span>
                            {rev.roleLabel && (
                              <span className="text-[#94A3B8]">
                                · {rev.roleLabel}
                              </span>
                            )}
                            {rev.verifiedArtist && (
                              <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-300">
                                <BadgeCheck className="w-3 h-3" />
                                <span>Verified Artist</span>
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-1">
                            {[1, 2, 3, 4, 5].map((n) => (
                              <Star
                                key={n}
                                className={`w-3.5 h-3.5 ${
                                  n <= rev.rating
                                    ? 'fill-amber-400 text-amber-400'
                                    : 'text-[#2A303C]'
                                }`}
                              />
                            ))}
                          </div>
                        </div>
                        <p className="text-xs text-[#CBD5E1] leading-relaxed">
                          {rev.feedback}
                        </p>
                        <p className="text-[10px] text-[#64748B] font-mono-tabular">
                          {rev.createdAt.slice(0, 16).replace('T', ' ')}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
