import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BadgeCheck,
  BarChart3,
  Building2,
  CheckCircle2,
  Clock,
  CreditCard,
  Disc,
  DollarSign,
  Download,
  Edit3,
  ExternalLink,
  FileText,
  Globe,
  HelpCircle,
  LayoutDashboard,
  Link2,
  Lock,
  LogIn,
  LogOut,
  Mail,
  Music,
  Percent,
  Plus,
  Receipt,
  RefreshCw,
  Search,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
  UploadCloud,
  UserPlus,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatGenreLabel, normalizeGenrePair } from '../data/seedData';
import {
  ArtistAccount,
  ArtistProfile,
  ArtistTab,
  GenderOption,
  PlanTier,
  Release,
  ReleaseEditOrTakedownType,
  ReleaseStatus,
  ReleaseTicket,
} from '../types';
import {
  formatDuration,
  formatNumber,
  formatProSummary,
  getNormalizedAiDisclosureLabel,
} from '../utils/audioSynth';
import {
  convertUsdToCurrency,
  COUNTRIES_LIST,
  downloadInvoiceReceipt,
  downloadLedgerCsv,
  formatBalance,
  formatMoney,
  PLAN_DEFINITIONS,
  sanitizeExternalUrl,
  validateAndNormalizeDspInput,
} from '../utils/currency';
import {
  buildQuarterlyAccountingSummaries,
  downloadQuarterlyAccountingCsv,
  getPlanEntitlements,
} from '../utils/entitlements';
import {
  getMappingBadgeClass,
  resolveArtistStoreMappings,
  STORE_MAPPING_PLATFORMS,
} from '../utils/profileMapping';
import {
  resolveCollaboratorWalletAccount,
  resolveSplitConfirmationStatus,
} from '../utils/royaltySplits';
import { AudioPlayer } from './AudioPlayer';
import { ClaimProfileDrawerModal } from './ClaimProfileDrawerModal';
import { DspVerificationHub } from './DspVerificationHub';
import { GenreSelector } from './GenreSelector';
import { ImportCatalogModal } from './ImportCatalogModal';
import { PlanUpgradeGate } from './PlanUpgradeGate';
import { PlatformFooter } from './PlatformFooter';
import { ReleaseLifecycleTracker } from './ReleaseLifecycleTracker';
import { ReleaseSmartLinkCard } from './ReleaseSmartLinkCard';
import { SplitRoyaltiesModal } from './SplitRoyaltiesModal';
import { StatusBadge } from './StatusBadge';
import { UploadWizard } from './UploadWizard';

const EMPTY_PROFILE_FORM = {
  stageName: '',
  primaryGenre: 'Afrobeats / African',
  secondaryGenre: '',
  bio: '',
  avatarUrl: '',
  bannerUrl: '',
  spotifyUrl: '',
  appleMusicUrl: '',
  audiomackUrl: '',
  boomplayUrl: '',
  youtubeUrl: '',
  tiktokUrl: '',
  instagramUrl: '',
  websiteUrl: '',
};

export const ArtistDashboard: React.FC = () => {
  const {
    currentUser,
    openAuthModal,
    logoutUser,
    updateUserAccount,
    artistTab,
    setArtistTab,
    currency,
    openCheckoutModal,
    releases,
    artists,
    users,
    currentArtist,
    artistProfiles,
    promptProfileCreation,
    setPromptProfileCreation,
    createArtistProfile,
    updateArtistProfileItem,
    deleteArtistProfileItem,
    transactions,
    invoices,
    bankTransferSubmissions,
    tickets,
    verificationRequests,
    submitVerificationRequest,
    deleteRelease,
    resubmitRelease,
    toggleReleaseLegacy,
    toggleReleaseSyncLicensing,
    updateReleaseMonetization,
    openImportCatalogModal,
    openClaimProfileModal,
    submitReleaseTicket,
    withdrawFunds,
    updateArtistProfile,
    resetWorkspaceData,
    navigateToSmartLink,
    openSupportHub,
    addToast,
  } = useStore();

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | ReleaseStatus>('All');
  const [inspectReleaseRaw, setInspectRelease] = useState<Release | null>(null);
  const inspectRelease = inspectReleaseRaw
    ? releases.find((r) => r.id === inspectReleaseRaw.id) ?? inspectReleaseRaw
    : null;
  const [splitModalReleaseRaw, setSplitModalRelease] =
    useState<Release | null>(null);
  const splitModalRelease = splitModalReleaseRaw
    ? releases.find((r) => r.id === splitModalReleaseRaw.id) ??
      splitModalReleaseRaw
    : null;
  const [showAllInspectStores, setShowAllInspectStores] = useState(false);

  useEffect(() => {
    setShowAllInspectStores(false);
  }, [inspectRelease?.id]);
  const [expandedLyricsTrackId, setExpandedLyricsTrackId] = useState<
    string | null
  >(null);

  // Ticket Request Modal (Edit or Takedown)
  const [ticketModal, setTicketModal] = useState<{
    release: Release;
    type: ReleaseEditOrTakedownType;
  } | null>(null);
  const [ticketCategory, setTicketCategory] = useState('Release Title / Capitalization');
  const [ticketScope, setTicketScope] = useState('All Stores & Platforms');
  const [ticketDetails, setTicketDetails] = useState('');
  const [ticketConfirmed, setTicketConfirmed] = useState(false);

  // OAC & DSP Verification Form State keyed by profileId
  const [oacTopicInputs, setOacTopicInputs] = useState<Record<string, string>>({});
  const [oacPersonalInputs, setOacPersonalInputs] = useState<Record<string, string>>({});

  // Artist Profile Editor State
  const [profileFormOpen, setProfileFormOpen] = useState(false);
  const [editingProfileId, setEditingProfileId] = useState<string | null>(null);
  const [profileDisambiguateSeparate, setProfileDisambiguateSeparate] =
    useState(false);
  const [profileForm, setProfileForm] = useState(EMPTY_PROFILE_FORM);

  // Withdraw Modal state
  const [withdrawOpen, setWithdrawOpen] = useState(false);
  const [withdrawAmount, setWithdrawAmount] = useState('0');
  const [withdrawMethod, setWithdrawMethod] = useState<
    ArtistAccount['payoutMethod']
  >(currentArtist?.payoutMethod || 'Bank Wire (ACH/SWIFT)');
  const [withdrawDest, setWithdrawDest] = useState(
    currentArtist?.payoutDestination || ''
  );

  // Settings form state
  const [profileName, setProfileName] = useState(currentArtist?.name || '');
  const [legalFullName, setLegalFullName] = useState(
    currentUser?.fullLegalName || ''
  );
  const [accountDob, setAccountDob] = useState(currentUser?.dateOfBirth || '');
  const [accountGender, setAccountGender] = useState<GenderOption>(
    currentUser?.gender || ''
  );
  const [accountCountry, setAccountCountry] = useState(
    currentUser?.country || ''
  );
  const [accountPhone, setAccountPhone] = useState(
    currentUser?.phoneNumber || ''
  );
  const [profileLabel, setProfileLabel] = useState(
    currentArtist?.labelName || 'Independent'
  );
  const [profileEmail, setProfileEmail] = useState(currentArtist?.email || '');
  const initialAccountGenres = normalizeGenrePair(
    currentArtist?.primaryGenre,
    currentArtist?.secondaryGenre
  );
  const [profileGenre, setProfileGenre] = useState(
    initialAccountGenres.primaryGenre
  );
  const [profileSecondaryGenre, setProfileSecondaryGenre] = useState(
    initialAccountGenres.secondaryGenre
  );
  const [profileBio, setProfileBio] = useState(currentArtist?.bio || '');
  const [profilePayoutMethod, setProfilePayoutMethod] = useState(
    currentArtist?.payoutMethod || 'Bank Wire (ACH/SWIFT)'
  );
  const [profilePayoutDest, setProfilePayoutDest] = useState(
    currentArtist?.payoutDestination || ''
  );
  const [profileSubLabels, setProfileSubLabels] = useState<string[]>(
    currentArtist?.subLabels || []
  );
  const [newSubLabelInput, setNewSubLabelInput] = useState('');

  useEffect(() => {
    if (!currentArtist) return;
    const syncedGenres = normalizeGenrePair(
      currentArtist.primaryGenre,
      currentArtist.secondaryGenre
    );
    setProfileName(currentUser?.username || currentArtist.name);
    setLegalFullName(currentUser?.fullLegalName || '');
    setAccountDob(currentUser?.dateOfBirth || '');
    setAccountGender(currentUser?.gender || '');
    setAccountCountry(currentUser?.country || '');
    setAccountPhone(currentUser?.phoneNumber || '');
    setProfileLabel(currentArtist.labelName);
    setProfileEmail(currentArtist.email);
    setProfileGenre(syncedGenres.primaryGenre);
    setProfileSecondaryGenre(syncedGenres.secondaryGenre);
    setProfileBio(currentArtist.bio);
    setProfilePayoutMethod(currentArtist.payoutMethod);
    setProfilePayoutDest(currentArtist.payoutDestination);
    setProfileSubLabels(currentArtist.subLabels || []);
    setWithdrawMethod(currentArtist.payoutMethod);
    setWithdrawDest(currentArtist.payoutDestination);
  }, [currentArtist, currentUser]);

  const artistReleases = useMemo(
    () =>
      currentArtist
        ? releases.filter((r) => r.artistId === currentArtist.id)
        : [],
    [releases, currentArtist]
  );

  const myProfiles = useMemo(
    () =>
      currentArtist
        ? artistProfiles.filter((p) => p.ownerUserId === currentArtist.id)
        : [],
    [artistProfiles, currentArtist]
  );

  const profileFormMappingResolution = useMemo(
    () =>
      resolveArtistStoreMappings({
        artistName: profileForm.stageName,
        links: profileForm,
        workspaceProfiles: myProfiles,
        workspaceReleases: artistReleases,
        excludeProfileId: editingProfileId,
        includeTargetProfileId: editingProfileId,
        disambiguateSeparate: profileDisambiguateSeparate,
      }),
    [
      profileForm,
      myProfiles,
      artistReleases,
      editingProfileId,
      profileDisambiguateSeparate,
    ]
  );

  useEffect(() => {
    if (
      promptProfileCreation &&
      artistTab === 'profiles' &&
      myProfiles.length === 0 &&
      currentArtist
    ) {
      setEditingProfileId(null);
      const defaultGenres = normalizeGenrePair(
        currentArtist.primaryGenre,
        currentArtist.secondaryGenre
      );
      setProfileForm({
        ...EMPTY_PROFILE_FORM,
        stageName: currentUser?.username || currentArtist.name || '',
        primaryGenre: defaultGenres.primaryGenre,
        secondaryGenre: defaultGenres.secondaryGenre,
      });
      setProfileFormOpen(true);
      setPromptProfileCreation(false);
    }
  }, [
    promptProfileCreation,
    artistTab,
    myProfiles.length,
    currentArtist,
    currentUser,
    setPromptProfileCreation,
  ]);

  const artistTransactions = useMemo(
    () =>
      currentArtist
        ? transactions.filter((t) => t.artistId === currentArtist.id)
        : [],
    [transactions, currentArtist]
  );

  const artistInvoices = useMemo(
    () =>
      currentArtist
        ? invoices.filter((inv) => inv.artistId === currentArtist.id)
        : [],
    [invoices, currentArtist]
  );

  const artistBankTransfers = useMemo(
    () =>
      currentArtist
        ? bankTransferSubmissions.filter(
            (sub) => sub.artistId === currentArtist.id
          )
        : [],
    [bankTransferSubmissions, currentArtist]
  );

  const artistTickets = useMemo(
    () =>
      currentArtist
        ? tickets.filter((t) => t.artistId === currentArtist.id)
        : [],
    [tickets, currentArtist]
  );

  const kpis = useMemo(() => {
    const totalStreams = artistReleases.reduce((s, r) => s + r.totalStreams, 0);
    const liveCount = artistReleases.filter((r) => r.status === 'Live').length;
    const pendingCount = artistReleases.filter(
      (r) =>
        r.status === 'In Review' ||
        r.status === 'Processing' ||
        r.status === 'Approved'
    ).length;
    return {
      totalStreams,
      liveCount,
      pendingCount,
      availableBalance: currentArtist?.availableBalance || 0,
    };
  }, [artistReleases, currentArtist]);

  const filteredReleases = useMemo(() => {
    return artistReleases.filter((rel) => {
      const matchesStatus =
        statusFilter === 'All' || rel.status === statusFilter;
      const q = searchQuery.trim().toLowerCase();
      const matchesSearch =
        !q ||
        rel.title.toLowerCase().includes(q) ||
        rel.primaryArtist.toLowerCase().includes(q) ||
        rel.upc.includes(q) ||
        rel.genre.toLowerCase().includes(q) ||
        (rel.primaryGenre || '').toLowerCase().includes(q) ||
        (rel.secondaryGenre || '').toLowerCase().includes(q);
      return matchesStatus && matchesSearch;
    });
  }, [artistReleases, statusFilter, searchQuery]);

  const platformBreakdown = useMemo(() => {
    const totals: Record<string, number> = {};
    artistReleases.forEach((rel) => {
      Object.entries(rel.dspBreakdown || {}).forEach(([store, count]) => {
        totals[store] = (totals[store] || 0) + count;
      });
    });
    const entries = Object.entries(totals).sort((a, b) => b[1] - a[1]);
    const grandTotal = entries.reduce((sum, [, c]) => sum + c, 0);
    return entries.map(([store, streams]) => ({
      store,
      streams,
      pct: grandTotal > 0 ? Math.round((streams / grandTotal) * 100) : 0,
    }));
  }, [artistReleases]);

  // Auth Gate when signed out
  if (!currentUser || !currentArtist) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-16 sm:py-24">
        <div className="rounded-2xl border border-[#2A303C] bg-[#1C2026] p-8 sm:p-10 text-center shadow-2xl">
          <div className="w-12 h-12 rounded-xl bg-[#007BFF]/15 border border-[#007BFF]/40 flex items-center justify-center mx-auto mb-5">
            <Music className="w-6 h-6 text-[#007BFF]" />
          </div>
          <h1 className="text-2xl font-bold text-[#F8FAFC]">
            Sign In to Your Artist Workspace
          </h1>
          <p className="text-sm text-[#94A3B8] mt-2 max-w-md mx-auto leading-relaxed">
            Create an artist account or sign in to build artist profiles, manage
            releases, track royalties, and distribute to global streaming
            platforms.
          </p>

          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => openAuthModal('signup')}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#007BFF] hover:bg-[#0056D2] text-sm font-semibold text-[#F8FAFC] shadow-[0_0_20px_rgba(0,123,255,0.28)] cursor-pointer"
            >
              <UserPlus className="w-4 h-4" />
              <span>Create Artist Account</span>
            </button>
            <button
              type="button"
              onClick={() => openAuthModal('login')}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg border border-[#2A303C] bg-[#121418] hover:border-[#007BFF] text-sm font-medium text-[#F8FAFC] cursor-pointer"
            >
              <LogIn className="w-4 h-4" />
              <span>Sign In</span>
            </button>
            <button
              type="button"
              onClick={() => openSupportHub('support')}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-[#2A303C] bg-[#121418] hover:border-[#007BFF]/50 text-sm font-medium text-[#94A3B8] hover:text-[#F8FAFC] cursor-pointer"
            >
              <HelpCircle className="w-4 h-4 text-[#007BFF]" />
              <span>Help &amp; Support</span>
            </button>
          </div>
        </div>
        <div className="mt-10">
          <PlatformFooter compact />
        </div>
      </div>
    );
  }

  const entitlements = getPlanEntitlements(currentArtist);
  const maxProfiles = entitlements.maxProfiles;
  const atProfileLimit = myProfiles.length >= maxProfiles;

  const sidebarItems: { id: ArtistTab; label: string; icon: React.ReactNode }[] = [
    {
      id: 'overview',
      label: 'Overview',
      icon: <LayoutDashboard className="w-4 h-4 shrink-0" />,
    },
    {
      id: 'releases',
      label: 'My Releases',
      icon: <Disc className="w-4 h-4 shrink-0" />,
    },
    {
      id: 'upload',
      label: 'Upload New Release',
      icon: <UploadCloud className="w-4 h-4 shrink-0" />,
    },
    {
      id: 'profiles',
      label: 'Artist Profiles',
      icon: <Users className="w-4 h-4 shrink-0" />,
    },
    {
      id: 'dsp-access',
      label: 'DSP Verification',
      icon: <BadgeCheck className="w-4 h-4 shrink-0" />,
    },
    {
      id: 'analytics',
      label: 'Analytics & Streams',
      icon: <BarChart3 className="w-4 h-4 shrink-0" />,
    },
    {
      id: 'royalties',
      label: 'Royalties & Payouts',
      icon: <Wallet className="w-4 h-4 shrink-0" />,
    },
    {
      id: 'billing',
      label: 'Billing & Invoices',
      icon: <Receipt className="w-4 h-4 shrink-0" />,
    },
    {
      id: 'settings',
      label: 'Settings',
      icon: <Settings className="w-4 h-4 shrink-0" />,
    },
  ];

  const handleImageUpload = (
    file: File | undefined,
    field: 'avatarUrl' | 'bannerUrl'
  ) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      addToast({
        title: 'Invalid Image File',
        description: 'Select a PNG or JPG image.',
        variant: 'warning',
      });
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setProfileForm((prev) => ({ ...prev, [field]: reader.result as string }));
      }
    };
    reader.readAsDataURL(file);
  };

  const openCreateProfileForm = () => {
    if (atProfileLimit) {
      addToast({
        title: 'Profile Limit Reached',
        description: `Upgrade your plan to create more than ${maxProfiles} artist profile(s).`,
        variant: 'warning',
      });
      openCheckoutModal(
        currentArtist.plan === 'Starter Artist' ? 'Pro Label' : 'Enterprise'
      );
      return;
    }
    setEditingProfileId(null);
    setProfileDisambiguateSeparate(false);
    const defaultGenres = normalizeGenrePair(
      currentArtist.primaryGenre,
      currentArtist.secondaryGenre
    );
    setProfileForm({
      ...EMPTY_PROFILE_FORM,
      stageName:
        myProfiles.length === 0
          ? currentUser?.username || currentArtist.name
          : '',
      primaryGenre: defaultGenres.primaryGenre,
      secondaryGenre: defaultGenres.secondaryGenre,
    });
    setProfileFormOpen(true);
  };

  const openEditProfileForm = (prof: ArtistProfile) => {
    const normalizedGenres = normalizeGenrePair(
      prof.primaryGenre,
      prof.secondaryGenre
    );
    setEditingProfileId(prof.id);
    setProfileDisambiguateSeparate(Boolean(prof.disambiguateSeparate));
    setProfileForm({
      stageName: prof.stageName,
      primaryGenre: normalizedGenres.primaryGenre,
      secondaryGenre: normalizedGenres.secondaryGenre,
      bio: prof.bio,
      avatarUrl: prof.avatarUrl,
      bannerUrl: prof.bannerUrl,
      spotifyUrl: prof.spotifyUrl,
      appleMusicUrl: prof.appleMusicUrl,
      audiomackUrl: prof.audiomackUrl,
      boomplayUrl: prof.boomplayUrl,
      youtubeUrl: prof.youtubeUrl,
      tiktokUrl: prof.tiktokUrl || '',
      instagramUrl: prof.instagramUrl || '',
      websiteUrl: prof.websiteUrl,
    });
    setProfileFormOpen(true);
  };

  const handleSaveArtistProfile = (e: React.FormEvent) => {
    e.preventDefault();
    if (!profileForm.stageName.trim()) {
      addToast({
        title: 'Stage Name Required',
        description: 'Enter an artist stage name.',
        variant: 'warning',
      });
      return;
    }

    const spotifyCheck = validateAndNormalizeDspInput(
      'spotify',
      profileForm.spotifyUrl
    );
    const appleCheck = validateAndNormalizeDspInput(
      'appleMusic',
      profileForm.appleMusicUrl
    );
    const audiomackCheck = validateAndNormalizeDspInput(
      'audiomack',
      profileForm.audiomackUrl
    );
    const boomplayCheck = validateAndNormalizeDspInput(
      'boomplay',
      profileForm.boomplayUrl
    );
    const youtubeCheck = validateAndNormalizeDspInput(
      'youtube',
      profileForm.youtubeUrl
    );
    const tiktokCheck = validateAndNormalizeDspInput(
      'tiktok',
      profileForm.tiktokUrl
    );
    const instagramCheck = validateAndNormalizeDspInput(
      'instagram',
      profileForm.instagramUrl
    );
    const websiteCheck = validateAndNormalizeDspInput(
      'website',
      profileForm.websiteUrl
    );

    const checks = [
      spotifyCheck,
      appleCheck,
      audiomackCheck,
      boomplayCheck,
      youtubeCheck,
      tiktokCheck,
      instagramCheck,
      websiteCheck,
    ];
    const failed = checks.find((c) => !c.valid);
    if (failed) {
      addToast({
        title: 'Invalid Store Link or ID',
        description: failed.error,
        variant: 'warning',
      });
      return;
    }

    const normalizedLinks = {
      spotifyUrl: spotifyCheck.normalized,
      appleMusicUrl: appleCheck.normalized,
      audiomackUrl: audiomackCheck.normalized,
      boomplayUrl: boomplayCheck.normalized,
      youtubeUrl: youtubeCheck.normalized,
      tiktokUrl: tiktokCheck.normalized,
      instagramUrl: instagramCheck.normalized,
      websiteUrl: websiteCheck.normalized,
    };

    const resolvedModes = resolveArtistStoreMappings({
      artistName: profileForm.stageName.trim(),
      links: normalizedLinks,
      workspaceProfiles: myProfiles,
      workspaceReleases: artistReleases,
      excludeProfileId: editingProfileId,
      includeTargetProfileId: editingProfileId,
      disambiguateSeparate: profileDisambiguateSeparate,
    });

    const payload = {
      stageName: profileForm.stageName.trim(),
      primaryGenre: profileForm.primaryGenre,
      secondaryGenre: profileForm.secondaryGenre.trim(),
      bio: profileForm.bio.trim(),
      avatarUrl: profileForm.avatarUrl,
      bannerUrl: profileForm.bannerUrl,
      ...normalizedLinks,
      disambiguateSeparate: profileDisambiguateSeparate,
      storeMappingModes: resolvedModes.perStore,
    };

    if (editingProfileId) {
      updateArtistProfileItem(editingProfileId, payload);
      setProfileFormOpen(false);
    } else {
      const ok = createArtistProfile(payload);
      if (ok) {
        setProfileFormOpen(false);
      }
    }
  };

  const handleSubmitTicket = (e: React.FormEvent) => {
    e.preventDefault();
    if (!ticketModal || !ticketDetails.trim()) return;
    if (ticketModal.type === 'Takedown' && !ticketConfirmed) {
      addToast({
        title: 'Confirmation Required',
        description:
          'Confirm that you understand store takedowns take 3–7 business days.',
        variant: 'warning',
      });
      return;
    }
    const structuredSummary =
      ticketModal.type === 'Takedown'
        ? `[Scope: ${ticketScope}] [Reason: ${ticketCategory}] ${ticketDetails.trim()}`
        : `[Target: ${ticketCategory}] ${ticketDetails.trim()}`;
    submitReleaseTicket(
      ticketModal.release.id,
      ticketModal.type,
      structuredSummary
    );
    setTicketModal(null);
    setTicketDetails('');
    setTicketConfirmed(false);
  };

  const handleWithdrawSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const numeric = Number(withdrawAmount);
    const ok = withdrawFunds(
      currentArtist.id,
      numeric,
      withdrawMethod,
      withdrawDest
    );
    if (ok) {
      setWithdrawOpen(false);
    }
  };

  const handleSaveSettings = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanUserSaved = updateUserAccount({
      fullLegalName: legalFullName,
      username: profileName.trim() || 'Artist Account',
      dateOfBirth: accountDob,
      gender: accountGender,
      country: accountCountry,
      phoneNumber: accountPhone,
    });
    if (!cleanUserSaved) return;
    updateArtistProfile(currentArtist.id, {
      name: profileName.trim() || 'Artist Account',
      labelName: entitlements.canCustomRecordLabel
        ? profileLabel.trim() || 'Independent'
        : profileName.trim() || currentArtist.name,
      subLabels: entitlements.canSubLabelsAndBulkModeration
        ? profileSubLabels
        : currentArtist.subLabels,
      email: profileEmail.trim(),
      primaryGenre: profileGenre,
      secondaryGenre: profileSecondaryGenre.trim(),
      bio: profileBio,
      payoutMethod: profilePayoutMethod,
      payoutDestination: profilePayoutDest.trim(),
    });
  };

  const activePlanLabel = entitlements.tierLabel;
  const slotUsageLabel = `${myProfiles.length} / ${
    maxProfiles === Infinity ? 'Unlimited' : maxProfiles
  }`;
  const quarterlyAccountingSummaries = buildQuarterlyAccountingSummaries(
    artistInvoices,
    artistTransactions
  );
  const collaboratorSplitPayouts = artistTransactions.filter(
    (tx) =>
      tx.type === 'Split Payout' ||
      (tx.splitBreakdown && tx.splitBreakdown.length > 0)
  );

  return (
    <div>
    <div className="max-w-[1440px] mx-auto flex flex-col lg:flex-row min-h-[calc(100vh-4rem)]">
      {/* Left Sidebar Navigation (Desktop) */}
      <aside className="hidden lg:flex lg:w-64 xl:w-68 shrink-0 flex-col justify-between border-r border-[#2A303C] bg-[#121418] p-5">
        <div>
          <p className="text-[11px] font-medium text-[#94A3B8] px-3 mb-3">
            Artist Workspace
          </p>
          <nav className="space-y-1">
            {sidebarItems.map((item) => {
              const active = artistTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setArtistTab(item.id)}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-[#007BFF]/15 text-[#F8FAFC] border border-[#007BFF]/35 shadow-[0_0_16px_rgba(0,123,255,0.12)]'
                      : 'text-[#94A3B8] hover:text-[#F8FAFC] hover:bg-[#1C2026] border border-transparent'
                  }`}
                >
                  <span className={active ? 'text-[#007BFF]' : 'text-[#94A3B8]'}>
                    {item.icon}
                  </span>
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Account Summary */}
        <div className="pt-5 border-t border-[#2A303C] space-y-3">
          <div className="rounded-lg border border-[#2A303C] bg-[#1C2026] p-3.5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold text-[#F8FAFC] truncate">
                {currentArtist.name}
              </p>
              <span
                className={`px-1.5 py-0.5 rounded border text-[10px] font-medium whitespace-nowrap shrink-0 ${
                  entitlements.isActivePaid
                    ? 'border-[#007BFF]/45 bg-[#007BFF]/15 text-[#60A5FA]'
                    : 'border-amber-500/40 bg-amber-500/10 text-amber-300'
                }`}
              >
                {activePlanLabel}
              </span>
            </div>
            <div className="mt-2 flex items-center justify-between text-[11px] text-[#94A3B8]">
              <span className="truncate">{currentArtist.labelName}</span>
              <span className="font-mono-tabular whitespace-nowrap shrink-0">
                {slotUsageLabel} slots
              </span>
            </div>
            <div className="mt-3 pt-2.5 border-t border-[#2A303C] flex items-center justify-between">
              <span className="text-[11px] text-[#94A3B8]">Balance</span>
              <span className="text-sm font-bold text-[#F8FAFC] font-mono-tabular">
                {formatBalance(currentArtist.availableBalance, currency)}
              </span>
            </div>
            {currentArtist.subscriptionStatus !== 'Active' ? (
              <button
                type="button"
                onClick={() => openCheckoutModal('Starter Artist')}
                className="mt-3 w-full py-1.5 rounded-md bg-[#007BFF] hover:bg-[#0056D2] text-[11px] font-semibold text-[#F8FAFC] cursor-pointer"
              >
                Activate Plan
              </button>
            ) : (
              entitlements.activeTier !== 'Enterprise' && (
                <button
                  type="button"
                  onClick={() =>
                    openCheckoutModal(
                      entitlements.activeTier === 'Starter Artist'
                        ? 'Pro Label'
                        : 'Enterprise'
                    )
                  }
                  className="mt-3 w-full py-1.5 rounded-md border border-[#2A303C] bg-[#121418] hover:border-[#007BFF] text-[11px] font-medium text-[#CBD5E1] hover:text-[#F8FAFC] cursor-pointer"
                >
                  Upgrade to{' '}
                  {entitlements.activeTier === 'Starter Artist'
                    ? 'Pro Label'
                    : 'Enterprise'}
                </button>
              )
            )}
          </div>

          <button
            type="button"
            onClick={() => openSupportHub('support')}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg border border-[#2A303C] bg-[#1C2026] hover:border-[#007BFF]/50 text-xs font-medium text-[#CBD5E1] hover:text-[#F8FAFC] cursor-pointer"
          >
            <HelpCircle className="w-3.5 h-3.5 text-[#007BFF]" />
            <span>Help &amp; Support</span>
          </button>

          <button
            type="button"
            onClick={logoutUser}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg border border-[#2A303C] bg-[#1C2026] hover:border-red-500/40 text-xs font-medium text-[#94A3B8] hover:text-red-300 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Mobile / Tablet Sub-Nav */}
      <div className="lg:hidden border-b border-[#2A303C] bg-[#16191E] px-4 py-3 space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <span className="text-xs font-semibold text-[#F8FAFC] truncate block">
              {currentArtist.name}
            </span>
            <span className="text-[11px] text-[#94A3B8] font-mono-tabular">
              {activePlanLabel} · {slotUsageLabel} slots
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <span className="text-xs font-semibold text-[#F8FAFC] font-mono-tabular">
              {formatBalance(currentArtist.availableBalance, currency)}
            </span>
            <button
              type="button"
              onClick={() => openSupportHub('support')}
              aria-label="Help and Support"
              className="inline-flex items-center gap-1 px-2 py-1 rounded border border-[#2A303C] bg-[#1C2026] text-[11px] font-medium text-[#CBD5E1] hover:text-[#F8FAFC] cursor-pointer"
            >
              <HelpCircle className="w-3.5 h-3.5 text-[#007BFF]" />
              <span>Support</span>
            </button>
            <button
              type="button"
              onClick={logoutUser}
              aria-label="Sign out"
              className="p-1.5 rounded border border-[#2A303C] text-[#94A3B8] hover:text-[#F8FAFC] cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {sidebarItems.map((item) => {
            const active = artistTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setArtistTab(item.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-[#007BFF] text-[#F8FAFC]'
                    : 'bg-[#1C2026] text-[#94A3B8] border border-[#2A303C]'
                }`}
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Workspace Viewport */}
      <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8">
        {/* TAB: OVERVIEW */}
        {artistTab === 'overview' && (
          <div className="space-y-8">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h1 className="text-xl sm:text-2xl font-bold text-[#F8FAFC]">
                  Catalog Overview
                </h1>
                <p className="text-sm text-[#94A3B8] mt-1">
                  {currentArtist.name} · {currentArtist.labelName} ·{' '}
                  <span className="text-[#F8FAFC] font-medium">
                    {activePlanLabel}
                  </span>{' '}
                  ·{' '}
                  <span className="font-mono-tabular">
                    {slotUsageLabel} artist slots
                  </span>
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setArtistTab('profiles')}
                  className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-lg border border-[#2A303C] bg-[#1C2026] hover:border-[#007BFF] text-xs font-semibold text-[#F8FAFC] whitespace-nowrap cursor-pointer"
                >
                  <Users className="w-4 h-4 text-[#007BFF]" />
                  <span>Artist Profiles ({slotUsageLabel})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setArtistTab('upload')}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#007BFF] hover:bg-[#0056D2] text-sm font-semibold text-[#F8FAFC] shadow-[0_0_20px_rgba(0,123,255,0.28)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>New Release</span>
                </button>
              </div>
            </div>

            {/* Account Onboarding Completion Notice if needed */}
            {!currentUser.profileCompleted && (
              <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-start gap-3">
                  <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
                  <div>
                    <p className="text-sm font-semibold text-[#F8FAFC]">
                      Complete Your Distribution Account Details
                    </p>
                    <p className="text-xs text-[#CBD5E1] mt-0.5">
                      Add your full legal name, date of birth, gender, and
                      country for royalties and songwriter credit compliance.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => openAuthModal('onboarding')}
                  className="px-4 py-2 rounded-lg bg-[#007BFF] hover:bg-[#0056D2] text-xs font-semibold text-[#F8FAFC] whitespace-nowrap cursor-pointer"
                >
                  Complete Account Details
                </button>
              </div>
            )}

            {/* Guided First Artist Profile Prompt */}
            {myProfiles.length === 0 && (
              <div className="rounded-xl border border-[#2A303C] bg-[#1C2026] p-5 flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-start gap-3">
                  <Users className="w-5 h-5 text-[#007BFF] shrink-0 mt-0.5" />
                  <div>
                    <p className="text-sm font-semibold text-[#F8FAFC]">
                      Next Step: Create Your First Artist Profile
                    </p>
                    <p className="text-xs text-[#94A3B8] mt-0.5">
                      Set your stage name, profile photo, and existing Spotify,
                      Apple Music, Audiomack, Boomplay, or YouTube links so
                      releases map cleanly to your store pages.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setArtistTab('profiles');
                    openCreateProfileForm();
                  }}
                  className="px-4 py-2 rounded-lg bg-[#007BFF] hover:bg-[#0056D2] text-xs font-semibold text-[#F8FAFC] whitespace-nowrap cursor-pointer"
                >
                  Create Artist Profile
                </button>
              </div>
            )}

            {/* Plan Gating Notice if Inactive */}
            {currentArtist.subscriptionStatus !== 'Active' && (
              <div className="rounded-xl border border-[#007BFF]/40 bg-[#007BFF]/10 p-4 flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-start gap-3">
                  <CreditCard className="w-5 h-5 text-[#60A5FA] shrink-0 mt-0.5" />
                  <div>
                    <p className="text-sm font-semibold text-[#F8FAFC]">
                      Distribution Plan Required to Submit Releases
                    </p>
                    <p className="text-xs text-[#CBD5E1] mt-0.5">
                      Select Starter Artist, Pro Label, or Enterprise via Paystack
                      or Stripe to unlock global DSP submissions.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => openCheckoutModal('Starter Artist')}
                  className="px-4 py-2 rounded-lg bg-[#007BFF] hover:bg-[#0056D2] text-xs font-semibold text-[#F8FAFC] whitespace-nowrap cursor-pointer"
                >
                  Select & Pay for Plan
                </button>
              </div>
            )}

            {/* 4 KPI Summary Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
              <div className="rounded-xl border border-[#2A303C] bg-[#1C2026] p-5">
                <p className="text-xs font-medium text-[#94A3B8]">
                  Total Streams
                </p>
                <p className="text-2xl sm:text-3xl font-bold text-[#F8FAFC] font-mono-tabular mt-2">
                  {formatNumber(kpis.totalStreams)}
                </p>
                <p className="text-xs text-[#94A3B8] mt-2">
                  {kpis.totalStreams > 0
                    ? 'Across active live releases'
                    : 'No live stream data yet'}
                </p>
              </div>

              <div className="rounded-xl border border-[#2A303C] bg-[#1C2026] p-5">
                <p className="text-xs font-medium text-[#94A3B8]">
                  Live Releases
                </p>
                <p className="text-2xl sm:text-3xl font-bold text-[#F8FAFC] font-mono-tabular mt-2">
                  {kpis.liveCount}
                </p>
                <p className="text-xs text-[#94A3B8] mt-2">
                  {kpis.liveCount > 0
                    ? 'Active across selected stores'
                    : 'No releases live yet'}
                </p>
              </div>

              <div className="rounded-xl border border-[#2A303C] bg-[#1C2026] p-5">
                <p className="text-xs font-medium text-[#94A3B8]">
                  Pending Review
                </p>
                <p className="text-2xl sm:text-3xl font-bold text-[#F8FAFC] font-mono-tabular mt-2">
                  {kpis.pendingCount}
                </p>
                <p className="text-xs text-[#94A3B8] mt-2">
                  {kpis.pendingCount > 0
                    ? 'Awaiting moderation or delivery'
                    : 'No submissions pending'}
                </p>
              </div>

              <div className="rounded-xl border border-[#2A303C] bg-[#1C2026] p-5">
                <p className="text-xs font-medium text-[#94A3B8]">
                  Available Balance
                </p>
                <p className="text-2xl sm:text-3xl font-bold text-[#60A5FA] font-mono-tabular mt-2">
                  {formatBalance(kpis.availableBalance, currency)}
                </p>
                <button
                  type="button"
                  onClick={() => setArtistTab('royalties')}
                  className="text-xs font-medium text-[#94A3B8] hover:text-[#F8FAFC] mt-2 cursor-pointer"
                >
                  Open payout wallet →
                </button>
              </div>
            </div>

            {/* Action Required Alert if any release was flagged */}
            {artistReleases.some((r) => r.status === 'Action Required') && (
              <div className="rounded-xl border border-red-500/35 bg-red-500/10 p-4 flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-start gap-3">
                  <AlertTriangle className="w-5 h-5 text-red-400 shrink-0 mt-0.5" />
                  <div>
                    <p className="text-sm font-semibold text-[#F8FAFC]">
                      Release Moderation Feedback Requires Attention
                    </p>
                    <p className="text-xs text-[#CBD5E1] mt-0.5">
                      One or more releases require updates before delivery.
                      Inspect the moderation note to resubmit.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setStatusFilter('Action Required');
                    setArtistTab('releases');
                  }}
                  className="px-3.5 py-2 rounded-lg bg-[#1C2026] border border-red-500/40 text-xs font-semibold text-red-300 hover:text-[#F8FAFC] cursor-pointer"
                >
                  Inspect Flagged Releases
                </button>
              </div>
            )}

            {/* Recent Releases Table / Clean Empty State */}
            <div className="rounded-xl border border-[#2A303C] bg-[#1C2026] overflow-hidden">
              <div className="px-5 py-4 border-b border-[#2A303C] flex items-center justify-between gap-4">
                <div>
                  <h2 className="text-base font-semibold text-[#F8FAFC]">
                    Recent Releases
                  </h2>
                  <p className="text-xs text-[#94A3B8]">
                    Your submitted singles, EPs, and albums appear here.
                  </p>
                </div>
                {artistReleases.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setArtistTab('releases')}
                    className="text-xs font-medium text-[#60A5FA] hover:text-[#F8FAFC] cursor-pointer"
                  >
                    View All Releases →
                  </button>
                )}
              </div>

              {artistReleases.length === 0 ? (
                <div className="p-12 text-center">
                  <Music className="w-9 h-9 text-[#64748B] mx-auto mb-3" />
                  <p className="text-sm font-semibold text-[#F8FAFC]">
                    No releases submitted yet
                  </p>
                  <p className="text-xs text-[#94A3B8] mt-1 max-w-sm mx-auto mb-5">
                    Upload your first single, EP, or album with cover art and
                    audio masters to begin distribution.
                  </p>
                  <button
                    type="button"
                    onClick={() => setArtistTab('upload')}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#007BFF] hover:bg-[#0056D2] text-xs font-semibold text-[#F8FAFC] cursor-pointer"
                  >
                    <UploadCloud className="w-4 h-4" />
                    <span>Upload Your First Release</span>
                  </button>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-[#2A303C] text-[11px] font-medium text-[#94A3B8]">
                        <th className="py-3 px-5">Release</th>
                        <th className="py-3 px-4">Type</th>
                        <th className="py-3 px-4">UPC</th>
                        <th className="py-3 px-4">Release Date</th>
                        <th className="py-3 px-4 text-right">Streams</th>
                        <th className="py-3 px-4">Status</th>
                        <th className="py-3 px-5 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#2A303C]">
                      {artistReleases.slice(0, 6).map((rel) => (
                        <tr
                          key={rel.id}
                          onClick={() => setInspectRelease(rel)}
                          className="hover:bg-[#232830] transition-colors cursor-pointer"
                        >
                          <td className="py-3 px-5">
                            <div className="flex items-center gap-3 min-w-[200px]">
                              <img
                                src={rel.coverArtUrl}
                                alt={rel.title}
                                referrerPolicy="no-referrer"
                                className="w-10 h-10 rounded-md object-cover border border-[#2A303C] shrink-0 bg-[#121418]"
                              />
                              <div className="min-w-0">
                                <p className="text-sm font-semibold text-[#F8FAFC] truncate">
                                  {rel.title}
                                </p>
                                <p className="text-xs text-[#94A3B8] truncate">
                                  {rel.primaryArtist}
                                  {rel.featuredArtists
                                    ? ` feat. ${rel.featuredArtists}`
                                    : ''}
                                </p>
                              </div>
                            </div>
                          </td>
                          <td className="py-3 px-4 text-xs text-[#CBD5E1] whitespace-nowrap">
                            {rel.type} · {rel.tracks.length} trk
                          </td>
                          <td className="py-3 px-4 text-xs text-[#94A3B8] font-mono-tabular whitespace-nowrap">
                            {rel.upc}
                          </td>
                          <td className="py-3 px-4 text-xs text-[#94A3B8] font-mono-tabular whitespace-nowrap">
                            {rel.releaseDate}
                          </td>
                          <td className="py-3 px-4 text-sm font-semibold text-[#F8FAFC] font-mono-tabular text-right whitespace-nowrap">
                            {formatNumber(rel.totalStreams)}
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap">
                            <StatusBadge status={rel.status} compact />
                          </td>
                          <td className="py-3 px-5 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-2">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  navigateToSmartLink(rel.slug);
                                }}
                                className="text-xs font-medium text-[#94A3B8] hover:text-[#F8FAFC] cursor-pointer"
                              >
                                Smart Link
                              </button>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setInspectRelease(rel);
                                }}
                                className="text-xs font-medium text-[#60A5FA] hover:text-[#F8FAFC] cursor-pointer"
                              >
                                Inspect
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB: MY RELEASES */}
        {artistTab === 'releases' && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h1 className="text-xl sm:text-2xl font-bold text-[#F8FAFC]">
                  My Releases
                </h1>
                <p className="text-sm text-[#94A3B8] mt-1">
                  Manage singles, EPs, albums, Smart Links, and takedown or edit
                  requests.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={openImportCatalogModal}
                  className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-lg border border-[#2A303C] bg-[#1C2026] hover:border-[#007BFF] text-xs font-semibold text-[#F8FAFC] cursor-pointer"
                >
                  <UploadCloud className="w-4 h-4 text-[#007BFF]" />
                  <span>Import Existing Release (ISRC / UPC)</span>
                </button>
                <button
                  type="button"
                  onClick={() => setArtistTab('upload')}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#007BFF] hover:bg-[#0056D2] text-sm font-semibold text-[#F8FAFC] cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>Upload New Release</span>
                </button>
              </div>
            </div>

            {artistReleases.length === 0 ? (
              <div className="rounded-xl border border-[#2A303C] bg-[#1C2026] p-12 text-center">
                <Disc className="w-10 h-10 text-[#64748B] mx-auto mb-3" />
                <p className="text-base font-semibold text-[#F8FAFC]">
                  No releases submitted yet
                </p>
                <p className="text-xs text-[#94A3B8] mt-1 max-w-md mx-auto mb-5">
                  Once you submit a release through the Upload New Release
                  wizard or import an existing catalog, it will appear here with
                  live moderation status and a shareable Smart Link.
                </p>
                <div className="flex flex-wrap items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={() => setArtistTab('upload')}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#007BFF] hover:bg-[#0056D2] text-xs font-semibold text-[#F8FAFC] cursor-pointer"
                  >
                    <UploadCloud className="w-4 h-4" />
                    <span>Upload Your First Release</span>
                  </button>
                  <button
                    type="button"
                    onClick={openImportCatalogModal}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-[#2A303C] bg-[#121418] hover:border-[#007BFF] text-xs font-semibold text-[#F8FAFC] cursor-pointer"
                  >
                    <span>Import Existing Release (ISRC / UPC)</span>
                  </button>
                </div>
              </div>
            ) : (
              <>
                {/* Search & Status Filters */}
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {(
                      [
                        'All',
                        'Live',
                        'In Review',
                        'Processing',
                        'Approved',
                        'Action Required',
                        'Taken Down',
                      ] as const
                    ).map((st) => {
                      const active = statusFilter === st;
                      return (
                        <button
                          key={st}
                          type="button"
                          onClick={() => setStatusFilter(st)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                            active
                              ? 'bg-[#007BFF] text-[#F8FAFC]'
                              : 'bg-[#1C2026] text-[#94A3B8] border border-[#2A303C] hover:text-[#F8FAFC]'
                          }`}
                        >
                          {st}
                        </button>
                      );
                    })}
                  </div>

                  <div className="relative w-full md:w-72">
                    <Search className="w-4 h-4 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search title, genre, or UPC..."
                      className="w-full rounded-lg border border-[#2A303C] bg-[#1C2026] pl-9 pr-3.5 py-2 text-xs text-[#F8FAFC] placeholder-[#64748B] focus:outline-none focus:border-[#007BFF]"
                    />
                  </div>
                </div>

                {filteredReleases.length === 0 ? (
                  <div className="rounded-xl border border-[#2A303C] bg-[#1C2026] p-12 text-center">
                    <p className="text-sm font-medium text-[#F8FAFC]">
                      No releases match your filter
                    </p>
                    <p className="text-xs text-[#94A3B8] mt-1">
                      Try clearing your search query or switching status filter.
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
                    {filteredReleases.map((rel) => (
                      <div
                        key={rel.id}
                        className="rounded-xl border border-[#2A303C] bg-[#1C2026] p-5 flex flex-col justify-between gap-4 hover:border-[#3A4252] transition-colors"
                      >
                        <div>
                          <div className="flex items-start gap-4">
                            <img
                              src={rel.coverArtUrl}
                              alt={rel.title}
                              referrerPolicy="no-referrer"
                              className="w-20 h-20 rounded-lg object-cover border border-[#2A303C] shrink-0 bg-[#121418]"
                            />
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-1.5 mb-1.5">
                                <StatusBadge status={rel.status} compact />
                                {rel.leaveALegacy && (
                                  <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/35 text-[10px] font-semibold text-emerald-300">
                                    Legacy Protected
                                  </span>
                                )}
                                {rel.isCatalogTransfer && (
                                  <span className="px-1.5 py-0.5 rounded bg-[#007BFF]/15 border border-[#007BFF]/35 text-[10px] font-semibold text-[#60A5FA]">
                                    Catalog Transfer
                                  </span>
                                )}
                              </div>
                              <h3 className="text-base font-bold text-[#F8FAFC] truncate">
                                {rel.title}
                              </h3>
                              <p className="text-xs text-[#94A3B8] truncate">
                                {rel.primaryArtist}
                                {rel.featuredArtists
                                  ? ` feat. ${rel.featuredArtists}`
                                  : ''}
                              </p>
                              <p className="text-[11px] text-[#94A3B8] font-mono-tabular mt-1">
                                {rel.type} ·{' '}
                                {formatGenreLabel(
                                  rel.primaryGenre || rel.genre,
                                  rel.secondaryGenre
                                )}{' '}
                                · {rel.releaseDate}
                              </p>
                              <div className="flex flex-wrap items-center gap-1.5 text-[10px] mt-1">
                                <span
                                  className={`px-1.5 py-0.5 rounded border font-medium ${
                                    rel.youtubeContentId
                                      ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                                      : 'bg-[#121418] border-[#2A303C] text-[#94A3B8]'
                                  }`}
                                >
                                  {rel.youtubeContentId
                                    ? 'Content ID Active'
                                    : 'Content ID Off'}
                                </span>
                                {rel.syncLicensing && (
                                  <span className="px-1.5 py-0.5 rounded border border-[#007BFF]/35 bg-[#007BFF]/12 text-[#60A5FA] font-medium">
                                    Sync Opt-In
                                  </span>
                                )}
                                <span className="px-1.5 py-0.5 rounded border border-[#2A303C] bg-[#121418] text-[#94A3B8]">
                                  {getNormalizedAiDisclosureLabel(
                                    rel.releaseAiDisclosure ||
                                      rel.tracks[0]?.aiDisclosure
                                  ) === 'Human-Created / No AI Used'
                                    ? 'Human-Created'
                                    : getNormalizedAiDisclosureLabel(
                                        rel.releaseAiDisclosure ||
                                          rel.tracks[0]?.aiDisclosure
                                      )}
                                </span>
                              </div>
                            </div>
                          </div>

                          {rel.feedbackNote && (
                            <div className="mt-4 rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-300 leading-relaxed">
                              <strong className="font-semibold text-red-200">
                                Moderation Note:{' '}
                              </strong>
                              {rel.feedbackNote}
                            </div>
                          )}

                          {/* Release Lifecycle Status Pipeline */}
                          <div className="mt-4">
                            <ReleaseLifecycleTracker
                              status={rel.status}
                              compact
                            />
                          </div>

                          {/* Release Smart Link / Pre-Save Card */}
                          <div className="mt-3">
                            <ReleaseSmartLinkCard
                              release={rel}
                              compact
                              onOpenSmartLink={navigateToSmartLink}
                              onCopied={(url) =>
                                addToast({
                                  title: 'Smart Link Copied',
                                  description: url,
                                  variant: 'success',
                                })
                              }
                            />
                          </div>
                        </div>

                        <div className="pt-4 border-t border-[#2A303C] flex flex-wrap items-center justify-between gap-2">
                          <div className="font-mono-tabular">
                            <p className="text-[11px] text-[#94A3B8]">
                              Total Streams
                            </p>
                            <p className="text-sm font-semibold text-[#F8FAFC]">
                              {formatNumber(rel.totalStreams)}
                            </p>
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5">
                            {rel.status === 'Action Required' && (
                              <button
                                type="button"
                                onClick={() => resubmitRelease(rel.id)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-[#007BFF] hover:bg-[#0056D2] text-xs font-medium text-[#F8FAFC] cursor-pointer"
                              >
                                <RefreshCw className="w-3 h-3" />
                                <span>Resubmit</span>
                              </button>
                            )}
                            {(rel.status === 'Live' ||
                              rel.status === 'Approved') && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setTicketCategory('Release Title / Credits');
                                    setTicketDetails('');
                                    setTicketConfirmed(false);
                                    setTicketModal({
                                      release: rel,
                                      type: 'Metadata Edit',
                                    });
                                  }}
                                  className="px-2 py-1.5 rounded-md border border-[#2A303C] bg-[#121418] hover:border-[#007BFF] text-[11px] font-medium text-[#CBD5E1] hover:text-[#F8FAFC] cursor-pointer"
                                >
                                  Request Metadata Edit
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setTicketCategory(
                                      'Re-uploading / Switching Master'
                                    );
                                    setTicketScope('All Stores & Platforms');
                                    setTicketDetails('');
                                    setTicketConfirmed(false);
                                    setTicketModal({
                                      release: rel,
                                      type: 'Takedown',
                                    });
                                  }}
                                  className="px-2 py-1.5 rounded-md border border-red-500/30 bg-red-500/10 hover:bg-red-500/20 text-[11px] font-medium text-red-300 cursor-pointer"
                                >
                                  Request Takedown
                                </button>
                              </>
                            )}
                            <button
                              type="button"
                              onClick={() => {
                                if (
                                  !entitlements.canRoyaltySplits &&
                                  !rel.splitsLockedAfterPayout
                                ) {
                                  openCheckoutModal('Pro Label');
                                  return;
                                }
                                setSplitModalRelease(rel);
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-[#007BFF]/45 bg-[#007BFF]/10 hover:bg-[#007BFF]/20 text-xs font-medium text-[#60A5FA] hover:text-[#F8FAFC] whitespace-nowrap cursor-pointer"
                            >
                              {rel.splitsLockedAfterPayout ||
                              !entitlements.canRoyaltySplits ? (
                                <Lock className="w-3 h-3" />
                              ) : (
                                <Percent className="w-3 h-3" />
                              )}
                              <span>
                                {rel.splitsLockedAfterPayout
                                  ? 'View Splits (Locked)'
                                  : !entitlements.canRoyaltySplits
                                    ? 'Splits (Pro Label)'
                                    : 'Split Royalties'}
                              </span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setInspectRelease(rel)}
                              className="px-3 py-1.5 rounded-md border border-[#2A303C] bg-[#121418] hover:border-[#007BFF] text-xs font-medium text-[#F8FAFC] whitespace-nowrap cursor-pointer"
                            >
                              Details & Audio
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {/* TAB: UPLOAD WIZARD */}
        {artistTab === 'upload' && <UploadWizard />}

        {/* TAB: ARTIST PROFILES */}
        {artistTab === 'profiles' && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h1 className="text-xl sm:text-2xl font-bold text-[#F8FAFC]">
                  Artist Profiles & Store Mapping
                </h1>
                <p className="text-sm text-[#94A3B8] mt-1">
                  Manage artist stage names, artwork, and official DSP profile
                  URLs for accurate store mapping during release submission.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <span className="text-xs font-mono-tabular text-[#94A3B8] px-3 py-1.5 rounded-lg border border-[#2A303C] bg-[#1C2026]">
                  {myProfiles.length} /{' '}
                  {maxProfiles === Infinity ? 'Unlimited' : maxProfiles} Profiles
                </span>
                <button
                  type="button"
                  onClick={() => openClaimProfileModal()}
                  className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-lg border border-[#2A303C] bg-[#1C2026] hover:border-[#007BFF] text-xs font-semibold text-[#F8FAFC] cursor-pointer"
                >
                  <BadgeCheck className="w-4 h-4 text-[#007BFF]" />
                  <span>Claim / Link Artist Profile</span>
                </button>
                <button
                  type="button"
                  onClick={openCreateProfileForm}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#007BFF] hover:bg-[#0056D2] text-sm font-semibold text-[#F8FAFC] cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>
                    {atProfileLimit ? 'Upgrade to Add Profile' : 'New Artist Profile'}
                  </span>
                </button>
              </div>
            </div>

            {atProfileLimit && (
              <PlanUpgradeGate
                requiredPlan={
                  entitlements.activeTier === 'Pro Label'
                    ? 'Enterprise'
                    : 'Pro Label'
                }
                featureTitle={`Artist Profile Slot Limit Reached (${slotUsageLabel})`}
                description={
                  entitlements.activeTier === 'Pro Label'
                    ? 'Pro Label supports up to 5 artist profiles. Upgrade to Enterprise for unlimited artist profiles and sub-labels.'
                    : 'Your current plan includes 1 artist profile identity. Upgrade to Pro Label for up to 5 artist profiles and custom label imprints.'
                }
                onUpgrade={openCheckoutModal}
              />
            )}

            {profileFormOpen && (
              <form
                onSubmit={handleSaveArtistProfile}
                className="rounded-xl border border-[#007BFF]/45 bg-[#1C2026] p-6 space-y-5"
              >
                <div className="flex items-center justify-between pb-4 border-b border-[#2A303C]">
                  <h2 className="text-base font-bold text-[#F8FAFC]">
                    {editingProfileId
                      ? 'Edit Artist Profile'
                      : 'Create Artist Profile'}
                  </h2>
                  <button
                    type="button"
                    onClick={() => setProfileFormOpen(false)}
                    className="text-[#94A3B8] hover:text-[#F8FAFC] cursor-pointer"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                {/* Avatar & Banner Upload */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <div className="rounded-lg border border-[#2A303C] bg-[#121418] p-4 flex items-center gap-4">
                    <div className="w-16 h-16 rounded-full border border-[#2A303C] bg-[#1C2026] overflow-hidden shrink-0 flex items-center justify-center">
                      {profileForm.avatarUrl ? (
                        <img
                          src={profileForm.avatarUrl}
                          alt="Artist avatar"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <Users className="w-6 h-6 text-[#64748B]" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-semibold text-[#F8FAFC]">
                        Profile Avatar
                      </p>
                      <p className="text-[11px] text-[#94A3B8] mb-2">
                        Square JPG or PNG
                      </p>
                      <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-[#2A303C] bg-[#1C2026] hover:border-[#007BFF] text-xs font-medium text-[#F8FAFC] cursor-pointer">
                        <Upload className="w-3.5 h-3.5 text-[#007BFF]" />
                        <span>Upload Avatar</span>
                        <input
                          type="file"
                          accept="image/*"
                          onChange={(e) =>
                            handleImageUpload(e.target.files?.[0], 'avatarUrl')
                          }
                          className="hidden"
                        />
                      </label>
                    </div>
                  </div>

                  <div className="rounded-lg border border-[#2A303C] bg-[#121418] p-4 flex items-center gap-4">
                    <div className="w-24 h-16 rounded-lg border border-[#2A303C] bg-[#1C2026] overflow-hidden shrink-0 flex items-center justify-center">
                      {profileForm.bannerUrl ? (
                        <img
                          src={profileForm.bannerUrl}
                          alt="Profile banner"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <Globe className="w-6 h-6 text-[#64748B]" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-semibold text-[#F8FAFC]">
                        Banner Image
                      </p>
                      <p className="text-[11px] text-[#94A3B8] mb-2">
                        Wide header artwork
                      </p>
                      <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-[#2A303C] bg-[#1C2026] hover:border-[#007BFF] text-xs font-medium text-[#F8FAFC] cursor-pointer">
                        <Upload className="w-3.5 h-3.5 text-[#007BFF]" />
                        <span>Upload Banner</span>
                        <input
                          type="file"
                          accept="image/*"
                          onChange={(e) =>
                            handleImageUpload(e.target.files?.[0], 'bannerUrl')
                          }
                          className="hidden"
                        />
                      </label>
                    </div>
                  </div>
                </div>

                <div className="space-y-4">
                  <div>
                    <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                      Artist Stage Name *
                    </label>
                    <input
                      type="text"
                      required
                      value={profileForm.stageName}
                      onChange={(e) =>
                        setProfileForm((p) => ({
                          ...p,
                          stageName: e.target.value,
                        }))
                      }
                      placeholder="Official artist name on DSPs"
                      className="w-full rounded-lg border border-[#2A303C] bg-[#121418] px-3.5 py-2.5 text-sm text-[#F8FAFC] placeholder-[#64748B] focus:outline-none focus:border-[#007BFF]"
                    />
                  </div>
                  <GenreSelector
                    primaryGenre={profileForm.primaryGenre}
                    secondaryGenre={profileForm.secondaryGenre}
                    onPrimaryChange={(nextPrimary) =>
                      setProfileForm((p) => ({
                        ...p,
                        primaryGenre: nextPrimary,
                      }))
                    }
                    onSecondaryChange={(nextSecondary) =>
                      setProfileForm((p) => ({
                        ...p,
                        secondaryGenre: nextSecondary,
                      }))
                    }
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                    Artist Biography
                  </label>
                  <textarea
                    rows={3}
                    value={profileForm.bio}
                    onChange={(e) =>
                      setProfileForm((p) => ({ ...p, bio: e.target.value }))
                    }
                    placeholder="Short biography for editorial and DSP profile mapping..."
                    className="w-full rounded-lg border border-[#2A303C] bg-[#121418] px-3.5 py-2.5 text-sm text-[#F8FAFC] placeholder-[#64748B] focus:outline-none focus:border-[#007BFF]"
                  />
                </div>

                <div className="pt-2 border-t border-[#2A303C] space-y-4">
                  <div>
                    <p className="text-xs font-semibold text-[#F8FAFC] mb-1">
                      DSP Profile Links &amp; Automatic Store Mapping (Optional)
                    </p>
                    <p className="text-[11px] text-[#94A3B8]">
                      Paste Profile Link / URI if you have them, or leave blank.
                      Without a link, stores automatically match an active
                      exact-name profile or switch to{' '}
                      <span className="text-amber-300 font-medium">
                        New Claimable Profile (Will Create on Delivery)
                      </span>
                      .
                    </p>
                  </div>

                  {/* Active Exact-Name Match vs. Disambiguation Banner */}
                  {profileForm.stageName.trim() &&
                    profileFormMappingResolution.hasExactNameMatch &&
                    profileFormMappingResolution.primaryMatch && (
                      <div className="rounded-lg border border-[#007BFF]/45 bg-[#007BFF]/10 p-3.5 space-y-2.5">
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <p className="text-xs font-bold text-[#F8FAFC]">
                              Active Exact-Name Profile Found:{' '}
                              <span className="text-[#60A5FA]">
                                {
                                  profileFormMappingResolution.primaryMatch
                                    .stageName
                                }
                              </span>
                            </p>
                            <p className="text-[11px] text-[#CBD5E1] mt-0.5">
                              Map directly to this active profile or choose to
                              create a separate profile record for name
                              disambiguation.
                            </p>
                          </div>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              const match =
                                profileFormMappingResolution.primaryMatch;
                              if (match) {
                                openEditProfileForm(match);
                                setProfileDisambiguateSeparate(false);
                              }
                            }}
                            className={`px-3 py-1.5 rounded-md border text-[11px] font-semibold cursor-pointer ${
                              !profileDisambiguateSeparate
                                ? 'bg-[#007BFF] border-[#007BFF] text-[#F8FAFC]'
                                : 'bg-[#121418] border-[#2A303C] text-[#CBD5E1] hover:border-[#007BFF]'
                            }`}
                          >
                            Map to Active Profile
                          </button>
                          <button
                            type="button"
                            onClick={() => setProfileDisambiguateSeparate(true)}
                            className={`px-3 py-1.5 rounded-md border text-[11px] font-semibold cursor-pointer ${
                              profileDisambiguateSeparate
                                ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                                : 'bg-[#121418] border-[#2A303C] text-[#CBD5E1] hover:border-amber-400'
                            }`}
                          >
                            Create Separate Profile Record (Disambiguate)
                          </button>
                        </div>
                      </div>
                    )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <label className="text-[11px] font-medium text-[#94A3B8]">
                          Spotify Artist URL, URI, or ID (Optional)
                        </label>
                        <span
                          className={`px-1.5 py-0.5 rounded border text-[9px] font-semibold ${getMappingBadgeClass(
                            profileFormMappingResolution.perStore.spotify
                              .statusLabel
                          )}`}
                        >
                          {
                            profileFormMappingResolution.perStore.spotify
                              .statusLabel
                          }
                        </span>
                      </div>
                      <input
                        type="text"
                        value={profileForm.spotifyUrl}
                        onChange={(e) =>
                          setProfileForm((p) => ({
                            ...p,
                            spotifyUrl: e.target.value,
                          }))
                        }
                        placeholder="https://open.spotify.com/artist/... or 22-char ID"
                        className="w-full rounded-lg border border-[#2A303C] bg-[#121418] px-3 py-2 text-xs text-[#F8FAFC] placeholder-[#64748B] focus:outline-none focus:border-[#007BFF]"
                      />
                      <p className="text-[10px] text-[#64748B] mt-1">
                        {profileFormMappingResolution.perStore.spotify.mode ===
                        'new_claimable'
                          ? 'New Claimable Profile (Will Create on Delivery)'
                          : profileFormMappingResolution.perStore.spotify
                                .mode === 'exact_match'
                            ? 'Matched to existing active exact-name profile'
                            : 'Example: spotify:artist:0TnOYISbd1XYRBk9myaseg'}
                      </p>
                    </div>
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <label className="text-[11px] font-medium text-[#94A3B8]">
                          Apple Music Artist URL or ID (Optional)
                        </label>
                        <span
                          className={`px-1.5 py-0.5 rounded border text-[9px] font-semibold ${getMappingBadgeClass(
                            profileFormMappingResolution.perStore.appleMusic
                              .statusLabel
                          )}`}
                        >
                          {
                            profileFormMappingResolution.perStore.appleMusic
                              .statusLabel
                          }
                        </span>
                      </div>
                      <input
                        type="text"
                        value={profileForm.appleMusicUrl}
                        onChange={(e) =>
                          setProfileForm((p) => ({
                            ...p,
                            appleMusicUrl: e.target.value,
                          }))
                        }
                        placeholder="https://music.apple.com/artist/... or numeric ID"
                        className="w-full rounded-lg border border-[#2A303C] bg-[#121418] px-3 py-2 text-xs text-[#F8FAFC] placeholder-[#64748B] focus:outline-none focus:border-[#007BFF]"
                      />
                      <p className="text-[10px] text-[#64748B] mt-1">
                        {profileFormMappingResolution.perStore.appleMusic
                          .mode === 'new_claimable'
                          ? 'New Claimable Profile (Will Create on Delivery)'
                          : 'Example: https://music.apple.com/artist/123456789'}
                      </p>
                    </div>
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <label className="text-[11px] font-medium text-[#94A3B8]">
                          Audiomack Profile URL or Handle (Optional)
                        </label>
                        <span
                          className={`px-1.5 py-0.5 rounded border text-[9px] font-semibold ${getMappingBadgeClass(
                            profileFormMappingResolution.perStore.audiomack
                              .statusLabel
                          )}`}
                        >
                          {
                            profileFormMappingResolution.perStore.audiomack
                              .statusLabel
                          }
                        </span>
                      </div>
                      <input
                        type="text"
                        value={profileForm.audiomackUrl}
                        onChange={(e) =>
                          setProfileForm((p) => ({
                            ...p,
                            audiomackUrl: e.target.value,
                          }))
                        }
                        placeholder="https://audiomack.com/handle or @handle"
                        className="w-full rounded-lg border border-[#2A303C] bg-[#121418] px-3 py-2 text-xs text-[#F8FAFC] placeholder-[#64748B] focus:outline-none focus:border-[#007BFF]"
                      />
                    </div>
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <label className="text-[11px] font-medium text-[#94A3B8]">
                          Boomplay Artist URL or ID (Optional)
                        </label>
                        <span
                          className={`px-1.5 py-0.5 rounded border text-[9px] font-semibold ${getMappingBadgeClass(
                            profileFormMappingResolution.perStore.boomplay
                              .statusLabel
                          )}`}
                        >
                          {
                            profileFormMappingResolution.perStore.boomplay
                              .statusLabel
                          }
                        </span>
                      </div>
                      <input
                        type="text"
                        value={profileForm.boomplayUrl}
                        onChange={(e) =>
                          setProfileForm((p) => ({
                            ...p,
                            boomplayUrl: e.target.value,
                          }))
                        }
                        placeholder="https://www.boomplay.com/artists/... or numeric ID"
                        className="w-full rounded-lg border border-[#2A303C] bg-[#121418] px-3 py-2 text-xs text-[#F8FAFC] placeholder-[#64748B] focus:outline-none focus:border-[#007BFF]"
                      />
                    </div>
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <label className="text-[11px] font-medium text-[#94A3B8]">
                          YouTube Official Artist Channel (OAC) URL (Optional)
                        </label>
                        <span
                          className={`px-1.5 py-0.5 rounded border text-[9px] font-semibold ${getMappingBadgeClass(
                            profileFormMappingResolution.perStore.youtube
                              .statusLabel
                          )}`}
                        >
                          {
                            profileFormMappingResolution.perStore.youtube
                              .statusLabel
                          }
                        </span>
                      </div>
                      <input
                        type="text"
                        value={profileForm.youtubeUrl}
                        onChange={(e) =>
                          setProfileForm((p) => ({
                            ...p,
                            youtubeUrl: e.target.value,
                          }))
                        }
                        placeholder="https://www.youtube.com/@handle"
                        className="w-full rounded-lg border border-[#2A303C] bg-[#121418] px-3 py-2 text-xs text-[#F8FAFC] placeholder-[#64748B] focus:outline-none focus:border-[#007BFF]"
                      />
                    </div>
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <label className="text-[11px] font-medium text-[#94A3B8]">
                          TikTok Profile URL or @Handle (Optional)
                        </label>
                        <span
                          className={`px-1.5 py-0.5 rounded border text-[9px] font-semibold ${getMappingBadgeClass(
                            profileFormMappingResolution.perStore.tiktok
                              .statusLabel
                          )}`}
                        >
                          {
                            profileFormMappingResolution.perStore.tiktok
                              .statusLabel
                          }
                        </span>
                      </div>
                      <input
                        type="text"
                        value={profileForm.tiktokUrl}
                        onChange={(e) =>
                          setProfileForm((p) => ({
                            ...p,
                            tiktokUrl: e.target.value,
                          }))
                        }
                        placeholder="https://www.tiktok.com/@handle or @handle"
                        className="w-full rounded-lg border border-[#2A303C] bg-[#121418] px-3 py-2 text-xs text-[#F8FAFC] placeholder-[#64748B] focus:outline-none focus:border-[#007BFF]"
                      />
                    </div>
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <label className="text-[11px] font-medium text-[#94A3B8]">
                          Instagram Profile URL or @Handle (Optional)
                        </label>
                        <span
                          className={`px-1.5 py-0.5 rounded border text-[9px] font-semibold ${getMappingBadgeClass(
                            profileFormMappingResolution.perStore.instagram
                              .statusLabel
                          )}`}
                        >
                          {
                            profileFormMappingResolution.perStore.instagram
                              .statusLabel
                          }
                        </span>
                      </div>
                      <input
                        type="text"
                        value={profileForm.instagramUrl}
                        onChange={(e) =>
                          setProfileForm((p) => ({
                            ...p,
                            instagramUrl: e.target.value,
                          }))
                        }
                        placeholder="https://www.instagram.com/handle or @handle"
                        className="w-full rounded-lg border border-[#2A303C] bg-[#121418] px-3 py-2 text-xs text-[#F8FAFC] placeholder-[#64748B] focus:outline-none focus:border-[#007BFF]"
                      />
                    </div>
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <label className="text-[11px] font-medium text-[#94A3B8]">
                          Official Website URL (Optional)
                        </label>
                        <span
                          className={`px-1.5 py-0.5 rounded border text-[9px] font-semibold ${getMappingBadgeClass(
                            profileFormMappingResolution.perStore.website
                              .statusLabel
                          )}`}
                        >
                          {
                            profileFormMappingResolution.perStore.website
                              .statusLabel
                          }
                        </span>
                      </div>
                      <input
                        type="url"
                        value={profileForm.websiteUrl}
                        onChange={(e) =>
                          setProfileForm((p) => ({
                            ...p,
                            websiteUrl: e.target.value,
                          }))
                        }
                        placeholder="https://..."
                        className="w-full rounded-lg border border-[#2A303C] bg-[#121418] px-3 py-2 text-xs text-[#F8FAFC] placeholder-[#64748B] focus:outline-none focus:border-[#007BFF]"
                      />
                    </div>
                  </div>
                  <p className="text-[11px] text-[#64748B]">
                    Note: Final verification badges and profile ownership
                    approvals are granted directly by each respective store
                    (Spotify for Artists, Apple Music for Artists, Audiomack,
                    and Boomplay).
                  </p>
                </div>

                <div className="pt-3 flex items-center justify-end gap-3">
                  <button
                    type="button"
                    onClick={() => setProfileFormOpen(false)}
                    className="px-4 py-2 rounded-lg border border-[#2A303C] bg-[#121418] text-xs font-medium text-[#94A3B8] hover:text-[#F8FAFC] cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 rounded-lg bg-[#007BFF] hover:bg-[#0056D2] text-xs font-semibold text-[#F8FAFC] cursor-pointer"
                  >
                    {editingProfileId ? 'Save Changes' : 'Create Profile'}
                  </button>
                </div>
              </form>
            )}

            {myProfiles.length === 0 && !profileFormOpen ? (
              <div className="rounded-xl border border-[#2A303C] bg-[#1C2026] p-12 text-center">
                <Users className="w-10 h-10 text-[#64748B] mx-auto mb-3" />
                <p className="text-base font-semibold text-[#F8FAFC]">
                  No artist profiles created yet
                </p>
                <p className="text-xs text-[#94A3B8] mt-1.5 max-w-md mx-auto mb-5">
                  Add your stage name, bio, avatar, and existing Spotify, Apple
                  Music, Audiomack, Boomplay, or YouTube links to auto-populate
                  future releases.
                </p>
                <button
                  type="button"
                  onClick={openCreateProfileForm}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#007BFF] hover:bg-[#0056D2] text-xs font-semibold text-[#F8FAFC] cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>Create First Artist Profile</span>
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {myProfiles.map((prof) => {
                  const mappedLinks = [
                    { label: 'Spotify', url: prof.spotifyUrl },
                    { label: 'Apple Music', url: prof.appleMusicUrl },
                    { label: 'Audiomack', url: prof.audiomackUrl },
                    { label: 'Boomplay', url: prof.boomplayUrl },
                    { label: 'YouTube', url: prof.youtubeUrl },
                    { label: 'TikTok', url: prof.tiktokUrl || '' },
                    { label: 'Instagram', url: prof.instagramUrl || '' },
                    { label: 'Website', url: prof.websiteUrl },
                  ].filter((l) => Boolean(l.url));

                  return (
                    <div
                      key={prof.id}
                      className="rounded-xl border border-[#2A303C] bg-[#1C2026] overflow-hidden flex flex-col justify-between"
                    >
                      <div>
                        <div className="h-24 bg-[#121418] border-b border-[#2A303C] relative">
                          {prof.bannerUrl && (
                            <img
                              src={prof.bannerUrl}
                              alt={`${prof.stageName} banner`}
                              className="w-full h-full object-cover opacity-80"
                            />
                          )}
                        </div>
                        <div className="px-5 pb-5">
                          <div className="-mt-8 flex items-end justify-between gap-4">
                            <div className="w-16 h-16 rounded-full border-2 border-[#1C2026] bg-[#121418] overflow-hidden shrink-0 flex items-center justify-center">
                              {prof.avatarUrl ? (
                                <img
                                  src={prof.avatarUrl}
                                  alt={prof.stageName}
                                  className="w-full h-full object-cover"
                                />
                              ) : (
                                <Music className="w-6 h-6 text-[#007BFF]" />
                              )}
                            </div>
                            <div className="flex items-center gap-2 pb-1">
                              <button
                                type="button"
                                onClick={() =>
                                  openClaimProfileModal({ profileId: prof.id })
                                }
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-[#007BFF]/40 bg-[#007BFF]/10 hover:bg-[#007BFF]/20 text-xs font-medium text-[#60A5FA] cursor-pointer"
                              >
                                <BadgeCheck className="w-3.5 h-3.5" />
                                <span>Claim / Link</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => openEditProfileForm(prof)}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-[#2A303C] bg-[#121418] hover:border-[#007BFF] text-xs font-medium text-[#F8FAFC] cursor-pointer"
                              >
                                <Edit3 className="w-3 h-3 text-[#007BFF]" />
                                <span>Edit</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => deleteArtistProfileItem(prof.id)}
                                className="p-1.5 rounded-md border border-[#2A303C] bg-[#121418] text-[#94A3B8] hover:text-red-400 cursor-pointer"
                                title="Delete profile"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>

                          <h3 className="text-base font-bold text-[#F8FAFC] mt-3">
                            {prof.stageName}
                          </h3>
                          <p className="text-xs text-[#60A5FA]">
                            {formatGenreLabel(
                              prof.primaryGenre,
                              prof.secondaryGenre
                            )}
                          </p>
                          {prof.bio && (
                            <p className="text-xs text-[#94A3B8] mt-2 line-clamp-2 leading-relaxed">
                              {prof.bio}
                            </p>
                          )}

                          {/* Per-Store Mapping Statuses */}
                          {(() => {
                            const cardRes = resolveArtistStoreMappings({
                              artistName: prof.stageName,
                              links: prof,
                              workspaceProfiles: myProfiles,
                              workspaceReleases: artistReleases,
                              excludeProfileId: prof.id,
                              includeTargetProfileId: prof.id,
                              disambiguateSeparate: prof.disambiguateSeparate,
                            });
                            return (
                              <div className="mt-4 pt-3 border-t border-[#2A303C] space-y-2">
                                <p className="text-[11px] font-medium text-[#94A3B8]">
                                  Per-Store Mapping Status
                                </p>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                                  {STORE_MAPPING_PLATFORMS.filter(
                                    (p) => p.isCoreDsp
                                  ).map((plat) => {
                                    const st =
                                      prof.storeMappingModes?.[plat.key] ||
                                      cardRes.perStore[plat.key];
                                    return (
                                      <div
                                        key={plat.key}
                                        className="flex items-center justify-between gap-2 rounded-md border border-[#2A303C] bg-[#121418] px-2.5 py-1.5"
                                      >
                                        <span className="text-[11px] font-medium text-[#F8FAFC]">
                                          {plat.label}
                                        </span>
                                        <span
                                          className={`px-1.5 py-0.5 rounded border text-[9px] font-semibold whitespace-nowrap ${getMappingBadgeClass(
                                            st.statusLabel
                                          )}`}
                                        >
                                          {st.statusLabel}
                                        </span>
                                      </div>
                                    );
                                  })}
                                </div>
                              </div>
                            );
                          })()}

                          <div className="mt-4 pt-3 border-t border-[#2A303C]">
                            <p className="text-[11px] font-medium text-[#94A3B8] mb-2">
                              Saved Store &amp; Social URLs ({mappedLinks.length})
                            </p>
                            {mappedLinks.length === 0 ? (
                              <p className="text-xs text-[#64748B]">
                                No links pasted — stores marked{' '}
                                <span className="text-amber-300">
                                  New Claimable Profile (Will Create on
                                  Delivery)
                                </span>
                                .
                              </p>
                            ) : (
                              <div className="flex flex-wrap gap-2">
                                {mappedLinks.map((lnk) => {
                                  const safeHref =
                                    lnk.url.startsWith('http://') ||
                                    lnk.url.startsWith('https://')
                                      ? sanitizeExternalUrl(lnk.url)
                                      : null;
                                  return safeHref ? (
                                    <a
                                      key={lnk.label}
                                      href={safeHref}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-[#2A303C] bg-[#121418] hover:border-[#007BFF] text-[11px] text-[#CBD5E1] hover:text-[#F8FAFC]"
                                    >
                                      <Link2 className="w-3 h-3 text-[#007BFF]" />
                                      <span>{lnk.label}</span>
                                    </a>
                                  ) : (
                                    <span
                                      key={lnk.label}
                                      title={lnk.url}
                                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-[#2A303C] bg-[#121418] text-[11px] text-[#CBD5E1]"
                                    >
                                      <Link2 className="w-3 h-3 text-[#007BFF]" />
                                      <span>{lnk.label}</span>
                                    </span>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* TAB: DSP VERIFICATION & SPECIAL ACCESS */}
        {artistTab === 'dsp-access' && <DspVerificationHub />}

        {/* TAB: ANALYTICS & STREAMS */}
        {artistTab === 'analytics' && (
          <div className="space-y-8">
            <div>
              <h1 className="text-xl sm:text-2xl font-bold text-[#F8FAFC]">
                Analytics & Streams
              </h1>
              <p className="text-sm text-[#94A3B8] mt-1">
                Verified streaming reports across Spotify, Apple Music,
                Boomplay, and partner DSPs.
              </p>
            </div>

            {kpis.liveCount === 0 || kpis.totalStreams === 0 ? (
              <div className="rounded-xl border border-[#2A303C] bg-[#1C2026] p-12 text-center">
                <BarChart3 className="w-10 h-10 text-[#64748B] mx-auto mb-3" />
                <p className="text-base font-semibold text-[#F8FAFC]">
                  No stream data available until your first release goes live
                </p>
                <p className="text-xs text-[#94A3B8] mt-1.5 max-w-md mx-auto mb-5">
                  {kpis.liveCount === 0
                    ? 'Submit a release and wait for it to reach Live status. Store streaming breakdowns will appear here once plays are reported.'
                    : 'Your release is live. DSP stream counts and territory reports will populate here as stores report plays.'}
                </p>
                <div className="flex flex-wrap items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={() => setArtistTab('upload')}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#007BFF] hover:bg-[#0056D2] text-xs font-semibold text-[#F8FAFC] cursor-pointer"
                  >
                    <UploadCloud className="w-4 h-4" />
                    <span>Upload New Release</span>
                  </button>
                  {artistReleases.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setArtistTab('releases')}
                      className="px-4 py-2.5 rounded-lg border border-[#2A303C] bg-[#121418] text-xs font-medium text-[#F8FAFC] cursor-pointer"
                    >
                      View Release Status
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
                <div className="xl:col-span-7 rounded-xl border border-[#2A303C] bg-[#1C2026] p-6">
                  <h2 className="text-base font-semibold text-[#F8FAFC] mb-1">
                    Streams by Release
                  </h2>
                  <p className="text-xs text-[#94A3B8] mb-6">
                    Reported totals across live catalog releases
                  </p>
                  <div className="space-y-4">
                    {artistReleases
                      .filter((r) => r.status === 'Live')
                      .map((rel) => {
                        const pct =
                          kpis.totalStreams > 0
                            ? Math.round(
                                (rel.totalStreams / kpis.totalStreams) * 100
                              )
                            : 0;
                        return (
                          <div key={rel.id}>
                            <div className="flex items-center justify-between text-xs mb-1.5">
                              <span className="font-medium text-[#F8FAFC] truncate">
                                {rel.title}
                              </span>
                              <span className="text-[#94A3B8] font-mono-tabular">
                                {formatNumber(rel.totalStreams)} ({pct}%)
                              </span>
                            </div>
                            <div className="h-2 w-full rounded-full bg-[#121418] overflow-hidden">
                              <div
                                className="h-full rounded-full bg-[#007BFF]"
                                style={{ width: `${Math.max(pct, 2)}%` }}
                              />
                            </div>
                          </div>
                        );
                      })}
                  </div>
                </div>

                <div className="xl:col-span-5 rounded-xl border border-[#2A303C] bg-[#1C2026] p-6">
                  <h2 className="text-base font-semibold text-[#F8FAFC] mb-1">
                    Streams by Platform
                  </h2>
                  <p className="text-xs text-[#94A3B8] mb-6">
                    DSP distribution for live releases
                  </p>
                  <div className="space-y-4">
                    {platformBreakdown.map((row) => (
                      <div key={row.store}>
                        <div className="flex items-center justify-between text-xs mb-1.5">
                          <span className="font-medium text-[#F8FAFC]">
                            {row.store}
                          </span>
                          <span className="text-[#94A3B8] font-mono-tabular">
                            {formatNumber(row.streams)} ({row.pct}%)
                          </span>
                        </div>
                        <div className="h-2 w-full rounded-full bg-[#121418] overflow-hidden">
                          <div
                            className="h-full rounded-full bg-[#007BFF]"
                            style={{ width: `${Math.max(row.pct, 2)}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB: ROYALTIES & PAYOUTS */}
        {artistTab === 'royalties' && (
          <div className="space-y-8">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h1 className="text-xl sm:text-2xl font-bold text-[#F8FAFC]">
                  Royalties & Payout Wallet
                </h1>
                <p className="text-sm text-[#94A3B8] mt-1">
                  Monitor cleared royalty balances, collaborator splits, and
                  withdrawal requests.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2.5">
                {entitlements.canSplitPayoutsAndCsvExport ? (
                  <button
                    type="button"
                    onClick={() =>
                      downloadLedgerCsv(artistTransactions, currentArtist.name)
                    }
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-[#2A303C] bg-[#1C2026] hover:border-[#007BFF] text-xs font-semibold text-[#F8FAFC] whitespace-nowrap cursor-pointer"
                  >
                    <Download className="w-4 h-4 text-[#007BFF]" />
                    <span>Export CSV</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => openCheckoutModal('Enterprise')}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-[#2A303C] bg-[#1C2026] hover:border-[#007BFF] text-xs font-semibold text-[#94A3B8] hover:text-[#F8FAFC] whitespace-nowrap cursor-pointer"
                  >
                    <Lock className="w-3.5 h-3.5 text-[#007BFF]" />
                    <span>Export CSV (Enterprise)</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setWithdrawAmount(
                      currentArtist.availableBalance > 0
                        ? String(currentArtist.availableBalance)
                        : '0'
                    );
                    setWithdrawMethod(
                      !entitlements.canWireAndWisePayouts &&
                        (currentArtist.payoutMethod ===
                          'Bank Wire (ACH/SWIFT)' ||
                          currentArtist.payoutMethod === 'Wise Transfer')
                        ? 'PayPal'
                        : currentArtist.payoutMethod
                    );
                    setWithdrawDest(currentArtist.payoutDestination);
                    setWithdrawOpen(true);
                  }}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#007BFF] hover:bg-[#0056D2] text-sm font-semibold text-[#F8FAFC] shadow-[0_0_20px_rgba(0,123,255,0.28)] cursor-pointer"
                >
                  <DollarSign className="w-4 h-4" />
                  <span>Withdraw Funds</span>
                </button>
              </div>
            </div>

            {/* Wallet Summary Strip */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="rounded-xl border border-[#007BFF]/45 bg-[#1C2026] p-5">
                <p className="text-xs font-medium text-[#94A3B8]">
                  Available for Withdrawal
                </p>
                <p className="text-3xl font-bold text-[#F8FAFC] font-mono-tabular mt-2">
                  {formatBalance(currentArtist.availableBalance, currency)}
                </p>
                <p className="text-xs text-[#94A3B8] mt-2">
                  {currentArtist.availableBalance > 0
                    ? 'Cleared for withdrawal'
                    : 'No cleared funds available'}
                </p>
              </div>

              <div className="rounded-xl border border-[#2A303C] bg-[#1C2026] p-5">
                <p className="text-xs font-medium text-[#94A3B8]">
                  Pending Clearance
                </p>
                <p className="text-3xl font-bold text-[#F8FAFC] font-mono-tabular mt-2">
                  {formatBalance(currentArtist.pendingBalance, currency)}
                </p>
                <p className="text-xs text-[#94A3B8] mt-2">
                  Awaiting DSP accounting cycle
                </p>
              </div>

              <div className="rounded-xl border border-[#2A303C] bg-[#1C2026] p-5">
                <p className="text-xs font-medium text-[#94A3B8]">
                  Lifetime Royalties Earned
                </p>
                <p className="text-3xl font-bold text-[#60A5FA] font-mono-tabular mt-2">
                  {formatBalance(currentArtist.lifetimeEarnings, currency)}
                </p>
                <p className="text-xs text-[#94A3B8] mt-2">
                  Default: {currentArtist.payoutMethod}
                </p>
              </div>
            </div>

            {/* Release Royalty Splits Overview */}
            <div className="rounded-xl border border-[#2A303C] bg-[#1C2026] overflow-hidden">
              <div className="px-6 py-4 border-b border-[#2A303C] flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-semibold text-[#F8FAFC]">
                    Release Royalty Splits
                  </h2>
                  <p className="text-xs text-[#94A3B8] mt-0.5">
                    Whenever royalties drop to any release below, funds are
                    automatically split and credited to each collaborator&apos;s
                    wallet according to their saved Master %.
                  </p>
                </div>
              </div>
              {artistReleases.length === 0 ? (
                <div className="p-8 text-center">
                  <p className="text-xs text-[#94A3B8]">
                    Upload a release to configure role-based collaborator royalty
                    splits.
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-[#2A303C]">
                  {artistReleases.map((rel) => {
                    const splitList = rel.splits || [];
                    const totalPct = splitList.reduce(
                      (s, sp) => s + (Number(sp.percentage) || 0),
                      0
                    );
                    const balanced = Math.abs(totalPct - 100) < 0.01;
                    return (
                      <div
                        key={rel.id}
                        className="px-6 py-4 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:bg-[#232830]/60 transition-colors"
                      >
                        <div className="flex items-start gap-3.5 min-w-0">
                          <img
                            src={rel.coverArtUrl}
                            alt={rel.title}
                            className="w-11 h-11 rounded-lg object-cover border border-[#2A303C] shrink-0"
                          />
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <p className="text-sm font-semibold text-[#F8FAFC] truncate">
                                {rel.title}
                              </p>
                              <span
                                className={`text-[11px] font-mono-tabular font-medium px-2 py-0.5 rounded border ${
                                  balanced
                                    ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-400'
                                    : 'border-amber-500/35 bg-amber-500/10 text-amber-300'
                                }`}
                              >
                                {totalPct}% Master
                              </span>
                              {rel.splitsLockedAfterPayout && (
                                <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded border border-[#2A303C] bg-[#121418] text-[#94A3B8]">
                                  <Lock className="w-2.5 h-2.5 text-[#60A5FA]" />
                                  <span>Locked After Payout</span>
                                </span>
                              )}
                            </div>
                            <p className="text-xs text-[#94A3B8] mt-0.5">
                              {rel.primaryArtist}
                              {rel.tracks[0]?.isrc
                                ? ` · ISRC: ${rel.tracks[0].isrc}`
                                : ''}
                            </p>
                            {splitList.length > 0 && (
                              <div className="flex flex-wrap items-center gap-1.5 mt-2">
                                {splitList.map((sp, idx) => {
                                  const matchedWallet =
                                    resolveCollaboratorWalletAccount(
                                      sp,
                                      idx === 0,
                                      rel.artistId,
                                      artists,
                                      users
                                    );
                                  const confStatus =
                                    resolveSplitConfirmationStatus(
                                      sp,
                                      matchedWallet,
                                      rel.splitsLockedAfterPayout
                                    );
                                  return (
                                    <span
                                      key={sp.id}
                                      className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded border border-[#2A303C] bg-[#121418] text-[11px] text-[#CBD5E1]"
                                    >
                                      <span className="font-medium text-[#F8FAFC]">
                                        {sp.name}
                                      </span>
                                      <span className="text-[#94A3B8]">
                                        ({sp.role})
                                      </span>
                                      <span className="font-mono-tabular text-[#60A5FA] font-semibold">
                                        {sp.percentage}%
                                      </span>
                                      <span
                                        className={`text-[9px] font-semibold px-1.5 py-0.2 rounded border ${
                                          confStatus === 'Locked After Payout'
                                            ? 'border-[#2A303C] bg-[#1C2026] text-[#94A3B8]'
                                            : confStatus ===
                                                'Active / Confirmed'
                                              ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300'
                                              : 'border-amber-500/35 bg-amber-500/10 text-amber-300'
                                        }`}
                                      >
                                        {confStatus}
                                      </span>
                                    </span>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        </div>
                        <div className="flex items-center gap-3 shrink-0">
                          <div className="text-right font-mono-tabular">
                            <p className="text-[11px] text-[#94A3B8]">
                              Release Gross
                            </p>
                            <p className="text-xs font-semibold text-[#F8FAFC]">
                              {formatBalance(rel.revenueUsd || 0, currency)}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              if (
                                !entitlements.canRoyaltySplits &&
                                !rel.splitsLockedAfterPayout
                              ) {
                                openCheckoutModal('Pro Label');
                                return;
                              }
                              setSplitModalRelease(rel);
                            }}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#007BFF]/50 bg-[#007BFF]/12 hover:bg-[#007BFF]/25 text-xs font-semibold text-[#60A5FA] hover:text-[#F8FAFC] whitespace-nowrap cursor-pointer"
                          >
                            {rel.splitsLockedAfterPayout ||
                            !entitlements.canRoyaltySplits ? (
                              <Lock className="w-3.5 h-3.5" />
                            ) : (
                              <Percent className="w-3.5 h-3.5" />
                            )}
                            <span>
                              {rel.splitsLockedAfterPayout
                                ? 'View Splits (Locked)'
                                : !entitlements.canRoyaltySplits
                                  ? 'Splits (Pro Label)'
                                  : 'Split Royalties'}
                            </span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Enterprise Collaborator Split Payouts & CSV Ledger Summary */}
            {entitlements.canSplitPayoutsAndCsvExport ? (
              <div className="rounded-xl border border-[#2A303C] bg-[#1C2026] overflow-hidden">
                <div className="px-6 py-4 border-b border-[#2A303C] flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-base font-semibold text-[#F8FAFC]">
                      Collaborator Split Payouts
                    </h2>
                    <p className="text-xs text-[#94A3B8] mt-0.5">
                      Automated collaborator disbursement audit and multi-party
                      payout breakdown.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      downloadLedgerCsv(
                        collaboratorSplitPayouts.length > 0
                          ? collaboratorSplitPayouts
                          : artistTransactions,
                        `${currentArtist.name}-splits`
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-[#2A303C] bg-[#121418] hover:border-[#007BFF] text-xs font-medium text-[#F8FAFC] whitespace-nowrap cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5 text-[#007BFF]" />
                    <span>Export Split Payouts CSV</span>
                  </button>
                </div>
                {collaboratorSplitPayouts.length === 0 ? (
                  <div className="p-8 text-center">
                    <p className="text-xs text-[#94A3B8]">
                      No collaborator split disbursements recorded yet. Split
                      allocations appear here as royalty statements settle.
                    </p>
                  </div>
                ) : (
                  <div className="divide-y divide-[#2A303C]">
                    {collaboratorSplitPayouts.map((tx) => (
                      <div
                        key={tx.id}
                        className="px-6 py-3.5 flex flex-wrap items-center justify-between gap-3"
                      >
                        <div>
                          <p className="text-xs font-semibold text-[#F8FAFC]">
                            {tx.releaseTitle || tx.description}
                          </p>
                          <p className="text-[11px] text-[#94A3B8] font-mono-tabular mt-0.5">
                            {tx.date} · {tx.collaboratorName || currentArtist.name}{' '}
                            {tx.role ? `(${tx.role})` : ''} · Ref:{' '}
                            {tx.reference}
                          </p>
                        </div>
                        <span className="text-sm font-bold font-mono-tabular text-[#10B981]">
                          +{formatBalance(tx.amount, currency)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <PlanUpgradeGate
                requiredPlan="Enterprise"
                featureTitle="Collaborator Split Payouts & CSV Ledger Export"
                description="Export full CSV royalty ledgers, view automated collaborator split payout logs, and unlock Bank Wire (ACH/SWIFT) and Wise Transfer withdrawals with Enterprise."
                onUpgrade={openCheckoutModal}
              />
            )}

            {/* Transaction History Ledger */}
            <div className="rounded-xl border border-[#2A303C] bg-[#1C2026] overflow-hidden">
              <div className="px-6 py-4 border-b border-[#2A303C]">
                <h2 className="text-base font-semibold text-[#F8FAFC]">
                  Transaction & Settlement History
                </h2>
              </div>
              {artistTransactions.length === 0 ? (
                <div className="p-12 text-center">
                  <Wallet className="w-9 h-9 text-[#64748B] mx-auto mb-3" />
                  <p className="text-sm font-semibold text-[#F8FAFC]">
                    No transactions recorded yet
                  </p>
                  <p className="text-xs text-[#94A3B8] mt-1 max-w-md mx-auto">
                    Royalty settlements, automatic collaborator splits, and
                    withdrawal requests will appear here once activity occurs.
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-[#2A303C] text-[11px] font-medium text-[#94A3B8]">
                        <th className="py-3 px-6">Date / Timestamp</th>
                        <th className="py-3 px-4">Type</th>
                        <th className="py-3 px-4">Release / Split Details</th>
                        <th className="py-3 px-4">Reference</th>
                        <th className="py-3 px-4">Status</th>
                        <th className="py-3 px-6 text-right">
                          Credited Amount
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#2A303C]">
                      {artistTransactions.map((tx) => {
                        const formattedTs = tx.timestamp
                          ? new Date(tx.timestamp).toLocaleString(undefined, {
                              month: 'short',
                              day: 'numeric',
                              hour: '2-digit',
                              minute: '2-digit',
                            })
                          : null;
                        return (
                          <tr key={tx.id} className="hover:bg-[#232830]">
                            <td className="py-3 px-6 text-xs text-[#94A3B8] font-mono-tabular whitespace-nowrap align-top">
                              <div>{tx.date}</div>
                              {formattedTs && (
                                <div className="text-[11px] text-[#64748B] mt-0.5">
                                  {formattedTs}
                                </div>
                              )}
                            </td>
                            <td className="py-3 px-4 text-xs font-medium text-[#F8FAFC] whitespace-nowrap align-top">
                              <span
                                className={
                                  tx.type === 'Adjustment'
                                    ? 'text-amber-300'
                                    : tx.type === 'Split Payout'
                                      ? 'text-[#60A5FA]'
                                      : ''
                                }
                              >
                                {tx.type}
                              </span>
                            </td>
                            <td className="py-3 px-4 text-xs text-[#CBD5E1] align-top">
                              <div className="font-medium text-[#F8FAFC]">
                                {tx.description}
                              </div>
                              {(tx.releaseTitle ||
                                tx.isrc ||
                                tx.role ||
                                typeof tx.splitPercentage === 'number') && (
                                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-1 text-[11px] text-[#94A3B8]">
                                  {tx.releaseTitle && (
                                    <span>Release: {tx.releaseTitle}</span>
                                  )}
                                  {tx.isrc && (
                                    <span className="font-mono-tabular">
                                      ISRC: {tx.isrc}
                                    </span>
                                  )}
                                  {tx.role && <span>Role: {tx.role}</span>}
                                  {typeof tx.splitPercentage === 'number' && (
                                    <span className="font-mono-tabular text-[#60A5FA] font-semibold">
                                      Split: {tx.splitPercentage}%
                                    </span>
                                  )}
                                  {typeof tx.grossAmount === 'number' && (
                                    <span className="font-mono-tabular">
                                      Gross:{' '}
                                      {tx.grossAmount < 0 ? '-' : ''}
                                      {formatBalance(
                                        Math.abs(tx.grossAmount),
                                        currency
                                      )}
                                    </span>
                                  )}
                                </div>
                              )}
                              {tx.splitBreakdown &&
                                tx.splitBreakdown.length > 0 && (
                                  <div className="flex flex-wrap gap-1.5 mt-2">
                                    {tx.splitBreakdown.map((item, idx) => (
                                      <span
                                        key={`${tx.id}-sb-${idx}`}
                                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[10px] font-mono-tabular ${
                                          item.amountUsd < 0
                                            ? 'border-amber-500/35 bg-amber-500/10 text-amber-200'
                                            : item.claimStatus ===
                                                'Credited to Wallet'
                                              ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                                              : 'border-amber-500/30 bg-amber-500/10 text-amber-200'
                                        }`}
                                      >
                                        <span className="font-sans font-medium">
                                          {item.collaboratorName} ({item.role})
                                        </span>
                                        <span>
                                          {item.splitPercentage}% ·{' '}
                                          {item.amountUsd < 0 ? '-' : ''}
                                          {formatBalance(
                                            Math.abs(item.amountUsd),
                                            currency
                                          )}
                                        </span>
                                      </span>
                                    ))}
                                  </div>
                                )}
                            </td>
                            <td className="py-3 px-4 text-xs text-[#94A3B8] font-mono-tabular whitespace-nowrap align-top">
                              {tx.reference}
                            </td>
                            <td className="py-3 px-4 whitespace-nowrap align-top">
                              <span
                                className={`text-xs font-medium ${
                                  tx.status === 'Completed'
                                    ? 'text-emerald-400'
                                    : 'text-[#60A5FA]'
                                }`}
                              >
                                {tx.status}
                              </span>
                            </td>
                            <td
                              className={`py-3 px-6 text-sm font-semibold font-mono-tabular text-right whitespace-nowrap align-top ${
                                tx.type === 'Adjustment' && tx.amount < 0
                                  ? 'text-amber-300'
                                  : tx.amount >= 0
                                    ? 'text-emerald-400'
                                    : 'text-[#F8FAFC]'
                              }`}
                            >
                              {tx.amount >= 0 ? '+' : '-'}
                              {formatBalance(Math.abs(tx.amount), currency)}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB: BILLING & INVOICES */}
        {artistTab === 'billing' && (
          <div className="space-y-8">
            <div>
              <h1 className="text-xl sm:text-2xl font-bold text-[#F8FAFC]">
                Billing & Invoices
              </h1>
              <p className="text-sm text-[#94A3B8] mt-1">
                Manage your annual distribution subscription and download
                payment receipts.
              </p>
            </div>

            {/* Active Plan Card */}
            <div className="rounded-xl border border-[#2A303C] bg-[#1C2026] p-6 flex flex-col md:flex-row md:items-center justify-between gap-6">
              <div>
                <p className="text-xs font-medium text-[#94A3B8]">
                  Current Subscription
                </p>
                <div className="flex flex-wrap items-center gap-3 mt-1.5">
                  <h2 className="text-xl font-bold text-[#F8FAFC]">
                    {activePlanLabel}
                  </h2>
                  <span
                    className={`px-2.5 py-0.5 rounded text-[11px] font-semibold ${
                      currentArtist.subscriptionStatus === 'Active'
                        ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                        : 'bg-amber-500/15 text-amber-400 border border-amber-500/30'
                    }`}
                  >
                    {currentArtist.subscriptionStatus}
                  </span>
                  <span className="px-2.5 py-0.5 rounded border border-[#2A303C] bg-[#121418] text-[11px] font-mono-tabular text-[#CBD5E1]">
                    Artist Slots: {slotUsageLabel}
                  </span>
                </div>
                <p className="text-xs text-[#94A3B8] mt-2">
                  {currentArtist.subscriptionStatus === 'Active'
                    ? `Activated ${currentArtist.subscriptionActivatedAt} · Renews ${currentArtist.subscriptionExpiresAt}`
                    : 'Activate a plan to unlock release distribution to global stores.'}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                {PLAN_DEFINITIONS.map((planDef) => {
                  const isCurrent =
                    currentArtist.subscriptionStatus === 'Active' &&
                    currentArtist.plan === planDef.tier;
                  const converted = formatMoney(
                    convertUsdToCurrency(planDef.priceUsd, currency),
                    currency
                  );
                  return (
                    <button
                      key={planDef.tier}
                      type="button"
                      disabled={isCurrent}
                      onClick={() => openCheckoutModal(planDef.tier as PlanTier)}
                      className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                        isCurrent
                          ? 'border border-emerald-500/30 bg-emerald-500/10 text-emerald-300 cursor-default'
                          : 'bg-[#007BFF] hover:bg-[#0056D2] text-[#F8FAFC]'
                      }`}
                    >
                      {isCurrent
                        ? `${planDef.tier} (Current)`
                        : `${
                            currentArtist.subscriptionStatus === 'Active'
                              ? 'Switch to'
                              : 'Select'
                          } ${planDef.tier} · ${converted}`}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Bank Transfer Verifications */}
            {artistBankTransfers.length > 0 && (
              <div className="rounded-xl border border-[#2A303C] bg-[#1C2026] overflow-hidden">
                <div className="px-6 py-4 border-b border-[#2A303C] flex items-center justify-between gap-3">
                  <div>
                    <h2 className="text-base font-semibold text-[#F8FAFC]">
                      Bank Transfer Verifications
                    </h2>
                    <p className="text-xs text-[#94A3B8] mt-0.5">
                      Direct transfer confirmations submitted for plan activation.
                    </p>
                  </div>
                  <span className="text-xs font-mono-tabular text-[#94A3B8]">
                    {artistBankTransfers.length} submission
                    {artistBankTransfers.length === 1 ? '' : 's'}
                  </span>
                </div>
                <div className="divide-y divide-[#2A303C]">
                  {artistBankTransfers.map((sub) => (
                    <div
                      key={sub.id}
                      className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-semibold text-[#F8FAFC]">
                            {sub.plan}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded text-[11px] font-semibold border ${
                              sub.status === 'Approved'
                                ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                                : sub.status === 'Rejected'
                                  ? 'bg-red-500/10 border-red-500/30 text-red-300'
                                  : 'bg-amber-500/10 border-amber-500/30 text-amber-300'
                            }`}
                          >
                            {sub.status}
                          </span>
                        </div>
                        <p className="text-xs text-[#94A3B8]">
                          {sub.receivingBankName} ({sub.receivingRegion}) · Ref:{' '}
                          <code className="text-[#60A5FA] font-mono-tabular">
                            {sub.transferReference}
                          </code>{' '}
                          · Submitted{' '}
                          <span className="font-mono-tabular">
                            {sub.createdAt}
                          </span>
                        </p>
                        {sub.adminNote && (
                          <p className="text-xs text-[#CBD5E1]">
                            Note: {sub.adminNote}
                          </p>
                        )}
                      </div>
                      <div className="text-left sm:text-right shrink-0">
                        <p className="text-sm font-bold text-[#F8FAFC] font-mono-tabular">
                          {formatMoney(sub.amount, sub.currency)}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Invoices Table */}
            <div className="rounded-xl border border-[#2A303C] bg-[#1C2026] overflow-hidden">
              <div className="px-6 py-4 border-b border-[#2A303C]">
                <h2 className="text-base font-semibold text-[#F8FAFC]">
                  Payment Receipts & Invoices
                </h2>
              </div>

              {artistInvoices.length === 0 ? (
                <div className="p-12 text-center">
                  <Receipt className="w-9 h-9 text-[#64748B] mx-auto mb-3" />
                  <p className="text-sm font-semibold text-[#F8FAFC]">
                    No billing invoices yet
                  </p>
                  <p className="text-xs text-[#94A3B8] mt-1 max-w-md mx-auto">
                    Your Paystack, Flutterwave, Stripe, and verified bank
                    transfer receipts will appear here after checkout.
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-[#2A303C] text-[11px] font-medium text-[#94A3B8]">
                        <th className="py-3 px-6">Invoice #</th>
                        <th className="py-3 px-4">Date</th>
                        <th className="py-3 px-4">Plan</th>
                        <th className="py-3 px-4">Gateway & Method</th>
                        <th className="py-3 px-4 text-right">Amount</th>
                        <th className="py-3 px-4">Status</th>
                        <th className="py-3 px-6 text-right">Receipt</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#2A303C]">
                      {artistInvoices.map((inv) => (
                        <tr key={inv.id} className="hover:bg-[#232830]">
                          <td className="py-3 px-6 text-xs font-semibold text-[#F8FAFC] font-mono-tabular whitespace-nowrap">
                            {inv.invoiceNumber}
                          </td>
                          <td className="py-3 px-4 text-xs text-[#94A3B8] font-mono-tabular whitespace-nowrap">
                            {inv.date}
                          </td>
                          <td className="py-3 px-4 text-xs font-medium text-[#F8FAFC] whitespace-nowrap">
                            {inv.plan}
                          </td>
                          <td className="py-3 px-4 text-xs text-[#CBD5E1]">
                            {inv.gateway} · {inv.paymentChannel}
                          </td>
                          <td className="py-3 px-4 text-sm font-semibold text-[#F8FAFC] font-mono-tabular text-right whitespace-nowrap">
                            {formatMoney(inv.amount, inv.currency)}
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap">
                            <span className="text-xs font-medium text-emerald-400">
                              {inv.status}
                            </span>
                          </td>
                          <td className="py-3 px-6 text-right whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => downloadInvoiceReceipt(inv)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-[#2A303C] bg-[#121418] hover:border-[#007BFF] text-xs font-medium text-[#F8FAFC] cursor-pointer"
                            >
                              <Download className="w-3.5 h-3.5 text-[#007BFF]" />
                              <span>Download Receipt</span>
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Quarterly Accounting & Tax Invoice Exports */}
            <div className="rounded-xl border border-[#2A303C] bg-[#1C2026] overflow-hidden">
              <div className="px-6 py-4 border-b border-[#2A303C] flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-semibold text-[#F8FAFC]">
                    Quarterly Accounting &amp; Tax Invoice Exports
                  </h2>
                  <p className="text-xs text-[#94A3B8] mt-0.5">
                    Real quarterly cashflow and tax-ready CSV summaries generated
                    from your invoices and royalty ledger.
                  </p>
                </div>
              </div>
              {!entitlements.canQuarterlyTaxExports ? (
                <div className="p-6">
                  <PlanUpgradeGate
                    requiredPlan="Enterprise"
                    featureTitle="Quarterly Accounting & Tax Invoice Exports"
                    description="Download quarterly Q1–Q4 accounting packages combining subscription invoices, royalty disbursements, split allocations, and withdrawals on Enterprise."
                    onUpgrade={openCheckoutModal}
                  />
                </div>
              ) : quarterlyAccountingSummaries.length === 0 ? (
                <div className="p-8 text-center">
                  <FileText className="w-8 h-8 text-[#64748B] mx-auto mb-2" />
                  <p className="text-sm font-semibold text-[#F8FAFC]">
                    No quarterly accounting records yet
                  </p>
                  <p className="text-xs text-[#94A3B8] mt-1">
                    Quarterly summaries populate automatically once subscription
                    invoices or royalty transactions are recorded.
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-[#2A303C]">
                  {quarterlyAccountingSummaries.map((q) => (
                    <div
                      key={q.key}
                      className="px-6 py-4 flex flex-col md:flex-row md:items-center justify-between gap-4"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-bold text-[#F8FAFC] font-mono-tabular">
                            {q.label}
                          </span>
                          <span className="text-[11px] text-[#94A3B8] font-mono-tabular">
                            {q.invoiceCount} invoice
                            {q.invoiceCount === 1 ? '' : 's'}
                          </span>
                        </div>
                        <div className="flex flex-wrap gap-4 text-xs text-[#94A3B8] font-mono-tabular">
                          <span>
                            Plan Spend:{' '}
                            <strong className="text-[#F8FAFC]">
                              {formatBalance(q.subscriptionSpendUsd, currency)}
                            </strong>
                          </span>
                          <span>
                            Royalty Credits:{' '}
                            <strong className="text-[#10B981]">
                              {formatBalance(q.royaltyCreditsUsd, currency)}
                            </strong>
                          </span>
                          <span>
                            Withdrawals:{' '}
                            <strong className="text-[#F8FAFC]">
                              {formatBalance(q.withdrawalsUsd, currency)}
                            </strong>
                          </span>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          downloadQuarterlyAccountingCsv(
                            q,
                            artistInvoices,
                            artistTransactions,
                            currentArtist.name,
                            currency
                          )
                        }
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#2A303C] bg-[#121418] hover:border-[#007BFF] text-xs font-semibold text-[#F8FAFC] whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5 text-[#007BFF]" />
                        <span>Export {q.label} Statement (CSV)</span>
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB: SETTINGS */}
        {artistTab === 'settings' && (
          <div className="max-w-3xl space-y-6">
            <div>
              <h1 className="text-xl sm:text-2xl font-bold text-[#F8FAFC]">
                Artist & Label Settings
              </h1>
              <p className="text-sm text-[#94A3B8] mt-1">
                Configure your artist identity, imprint details, and default
                payout destination.
              </p>
            </div>

            <form
              onSubmit={handleSaveSettings}
              className="rounded-xl border border-[#2A303C] bg-[#1C2026] p-6 space-y-5"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                    Full Legal Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={legalFullName}
                    onChange={(e) => setLegalFullName(e.target.value)}
                    placeholder="Birth / legal full name"
                    className="w-full rounded-lg border border-[#2A303C] bg-[#121418] px-3.5 py-2.5 text-sm text-[#F8FAFC] focus:outline-none focus:border-[#007BFF]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                    Display / Account Username *
                  </label>
                  <input
                    type="text"
                    required
                    value={profileName}
                    onChange={(e) => setProfileName(e.target.value)}
                    className="w-full rounded-lg border border-[#2A303C] bg-[#121418] px-3.5 py-2.5 text-sm text-[#F8FAFC] focus:outline-none focus:border-[#007BFF]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                    Date of Birth *
                  </label>
                  <input
                    type="date"
                    required
                    value={accountDob}
                    onChange={(e) => setAccountDob(e.target.value)}
                    className="w-full rounded-lg border border-[#2A303C] bg-[#121418] px-3.5 py-2.5 text-sm text-[#F8FAFC] font-mono-tabular focus:outline-none focus:border-[#007BFF]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                    Gender *
                  </label>
                  <select
                    required
                    value={accountGender}
                    onChange={(e) =>
                      setAccountGender(e.target.value as GenderOption)
                    }
                    className="w-full rounded-lg border border-[#2A303C] bg-[#121418] px-3.5 py-2.5 text-sm text-[#F8FAFC] focus:outline-none focus:border-[#007BFF]"
                  >
                    <option value="">Select gender</option>
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                    <option value="Non-binary">Non-binary</option>
                    <option value="Prefer not to say">Prefer not to say</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                    Country / Region *
                  </label>
                  <select
                    required
                    value={accountCountry}
                    onChange={(e) => setAccountCountry(e.target.value)}
                    className="w-full rounded-lg border border-[#2A303C] bg-[#121418] px-3.5 py-2.5 text-sm text-[#F8FAFC] focus:outline-none focus:border-[#007BFF]"
                  >
                    <option value="">Select country</option>
                    {COUNTRIES_LIST.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                    Phone Number
                  </label>
                  <input
                    type="tel"
                    value={accountPhone}
                    onChange={(e) => setAccountPhone(e.target.value)}
                    placeholder="Include country code"
                    className="w-full rounded-lg border border-[#2A303C] bg-[#121418] px-3.5 py-2.5 text-sm text-[#F8FAFC] placeholder-[#64748B] focus:outline-none focus:border-[#007BFF]"
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <label className="text-xs font-medium text-[#94A3B8]">
                      Record Label / Imprint Name
                    </label>
                    {!entitlements.canCustomRecordLabel && (
                      <button
                        type="button"
                        onClick={() => openCheckoutModal('Pro Label')}
                        className="inline-flex items-center gap-1 text-[11px] font-medium text-[#60A5FA] hover:text-[#F8FAFC] whitespace-nowrap cursor-pointer"
                      >
                        <Lock className="w-3 h-3" />
                        <span>Custom Label (Pro Label)</span>
                      </button>
                    )}
                  </div>
                  <input
                    type="text"
                    value={
                      entitlements.canCustomRecordLabel
                        ? profileLabel
                        : profileName || currentArtist.name
                    }
                    disabled={!entitlements.canCustomRecordLabel}
                    onChange={(e) => setProfileLabel(e.target.value)}
                    className="w-full rounded-lg border border-[#2A303C] bg-[#121418] px-3.5 py-2.5 text-sm text-[#F8FAFC] disabled:opacity-65 disabled:cursor-not-allowed focus:outline-none focus:border-[#007BFF]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                    Contact Email
                  </label>
                  <input
                    type="email"
                    required
                    value={profileEmail}
                    onChange={(e) => setProfileEmail(e.target.value)}
                    className="w-full rounded-lg border border-[#2A303C] bg-[#121418] px-3.5 py-2.5 text-sm text-[#F8FAFC] focus:outline-none focus:border-[#007BFF]"
                  />
                </div>
                <div className="sm:col-span-2">
                  <GenreSelector
                    primaryGenre={profileGenre}
                    secondaryGenre={profileSecondaryGenre}
                    onPrimaryChange={setProfileGenre}
                    onSecondaryChange={setProfileSecondaryGenre}
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                    Default Payout Method
                  </label>
                  <select
                    value={profilePayoutMethod}
                    onChange={(e) =>
                      setProfilePayoutMethod(
                        e.target.value as ArtistAccount['payoutMethod']
                      )
                    }
                    className="w-full rounded-lg border border-[#2A303C] bg-[#121418] px-3.5 py-2.5 text-sm text-[#F8FAFC] focus:outline-none focus:border-[#007BFF]"
                  >
                    <option value="Bank Wire (ACH/SWIFT)">
                      Bank Wire (ACH/SWIFT)
                      {!entitlements.canWireAndWisePayouts
                        ? ' (Enterprise)'
                        : ''}
                    </option>
                    <option value="Wise Transfer">
                      Wise Transfer
                      {!entitlements.canWireAndWisePayouts
                        ? ' (Enterprise)'
                        : ''}
                    </option>
                    <option value="PayPal">PayPal</option>
                    <option value="Mobile Money">Mobile Money</option>
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                    Payout Account / Destination
                  </label>
                  <input
                    type="text"
                    value={profilePayoutDest}
                    onChange={(e) => setProfilePayoutDest(e.target.value)}
                    placeholder="Account number, IBAN, or email"
                    className="w-full rounded-lg border border-[#2A303C] bg-[#121418] px-3.5 py-2.5 text-sm text-[#F8FAFC] placeholder-[#64748B] focus:outline-none focus:border-[#007BFF]"
                  />
                </div>
              </div>

              {!entitlements.canWireAndWisePayouts &&
                (profilePayoutMethod === 'Bank Wire (ACH/SWIFT)' ||
                  profilePayoutMethod === 'Wise Transfer') && (
                  <PlanUpgradeGate
                    compact
                    requiredPlan="Enterprise"
                    featureTitle="Multi-Currency Bank Wire & Wise Payouts"
                    description="PayPal and Mobile Money work on all plans. Upgrade to Enterprise for Bank Wire (ACH/SWIFT) and Wise Transfer withdrawals."
                    onUpgrade={openCheckoutModal}
                  />
                )}

              {/* Enterprise Sub-Labels Management */}
              <div className="rounded-lg border border-[#2A303C] bg-[#121418] p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Building2 className="w-4 h-4 text-[#007BFF]" />
                    <span className="text-xs font-semibold text-[#F8FAFC]">
                      Sub-Labels &amp; Imprint Roster
                    </span>
                  </div>
                  <span className="text-[11px] font-mono-tabular text-[#94A3B8]">
                    {entitlements.canSubLabelsAndBulkModeration
                      ? `${profileSubLabels.length} configured`
                      : 'Enterprise'}
                  </span>
                </div>
                {entitlements.canSubLabelsAndBulkModeration ? (
                  <>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={newSubLabelInput}
                        onChange={(e) => setNewSubLabelInput(e.target.value)}
                        placeholder="Add sub-label imprint name (e.g. Echo Division)"
                        className="flex-1 rounded-lg border border-[#2A303C] bg-[#1C2026] px-3 py-2 text-xs text-[#F8FAFC] placeholder-[#64748B] focus:outline-none focus:border-[#007BFF]"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const trimmed = newSubLabelInput.trim();
                          if (!trimmed) return;
                          if (
                            profileSubLabels.some(
                              (s) => s.toLowerCase() === trimmed.toLowerCase()
                            )
                          ) {
                            return;
                          }
                          setProfileSubLabels((prev) => [...prev, trimmed]);
                          setNewSubLabelInput('');
                        }}
                        className="px-3.5 py-2 rounded-lg bg-[#007BFF] hover:bg-[#0056D2] text-xs font-semibold text-[#F8FAFC] whitespace-nowrap cursor-pointer"
                      >
                        Add Imprint
                      </button>
                    </div>
                    {profileSubLabels.length > 0 && (
                      <div className="flex flex-wrap gap-2">
                        {profileSubLabels.map((sub) => (
                          <span
                            key={sub}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-[#2A303C] bg-[#1C2026] text-xs text-[#F8FAFC]"
                          >
                            <span>{sub}</span>
                            <button
                              type="button"
                              onClick={() =>
                                setProfileSubLabels((prev) =>
                                  prev.filter((item) => item !== sub)
                                )
                              }
                              aria-label={`Remove ${sub}`}
                              className="text-[#94A3B8] hover:text-red-400 cursor-pointer"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </span>
                        ))}
                      </div>
                    )}
                  </>
                ) : (
                  <PlanUpgradeGate
                    compact
                    requiredPlan="Enterprise"
                    featureTitle="Multiple Sub-Labels & Roster Imprints"
                    description="Manage unlimited artist profiles and sub-label imprints under one Enterprise label hub."
                    onUpgrade={openCheckoutModal}
                  />
                )}
              </div>

              <div>
                <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                  Account Bio
                </label>
                <textarea
                  rows={3}
                  value={profileBio}
                  onChange={(e) => setProfileBio(e.target.value)}
                  placeholder="Optional artist or label description..."
                  className="w-full rounded-lg border border-[#2A303C] bg-[#121418] px-3.5 py-2.5 text-sm text-[#F8FAFC] placeholder-[#64748B] focus:outline-none focus:border-[#007BFF]"
                />
              </div>

              <div className="pt-4 border-t border-[#2A303C] flex flex-wrap items-center justify-between gap-4">
                <button
                  type="button"
                  onClick={resetWorkspaceData}
                  className="text-xs font-medium text-[#94A3B8] hover:text-red-400 transition-colors cursor-pointer"
                >
                  Clear All Releases & Reset to Zero
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-lg bg-[#007BFF] hover:bg-[#0056D2] text-sm font-semibold text-[#F8FAFC] cursor-pointer"
                >
                  Save Profile Changes
                </button>
              </div>
            </form>

            {/* Dedicated Account Operations Contact Card */}
            {entitlements.hasDedicatedOpsContact ? (
              <div className="rounded-xl border border-[#007BFF]/40 bg-[#1C2026] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <Mail className="w-4 h-4 text-[#007BFF]" />
                    <h3 className="text-sm font-bold text-[#F8FAFC]">
                      Dedicated Account Operations Contact
                    </h3>
                    <span className="px-2 py-0.5 rounded border border-[#007BFF]/40 bg-[#007BFF]/15 text-[10px] font-semibold text-[#60A5FA]">
                      Enterprise SLA
                    </span>
                  </div>
                  <p className="text-xs text-[#CBD5E1]">
                    Direct Label &amp; Catalog Desk:{' '}
                    <span className="font-mono-tabular text-[#F8FAFC]">
                      ops@pbonefldistribution.com
                    </span>{' '}
                    · Priority QC &amp; DSP Escalations (Mon–Sat, &lt; 2h
                    response)
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => openSupportHub('support', 'Release & Metadata Edit')}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#007BFF] hover:bg-[#0056D2] text-xs font-semibold text-[#F8FAFC] whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Mail className="w-3.5 h-3.5" />
                  <span>Priority Ops Desk</span>
                </button>
              </div>
            ) : (
              <PlanUpgradeGate
                compact
                requiredPlan="Enterprise"
                featureTitle="Dedicated Account Operations Contact"
                description="Priority catalog escalation desk and direct label operations support."
                onUpgrade={openCheckoutModal}
              />
            )}
          </div>
        )}
      </main>

      {/* Release Inspection Modal */}
      {inspectRelease && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
          onClick={() => setInspectRelease(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-xl border border-[#2A303C] bg-[#1C2026] p-6 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-4 pb-4 border-b border-[#2A303C]">
              <div className="flex items-center gap-4 min-w-0">
                <img
                  src={inspectRelease.coverArtUrl}
                  alt={inspectRelease.title}
                  referrerPolicy="no-referrer"
                  className="w-16 h-16 rounded-lg object-cover border border-[#2A303C] shrink-0"
                />
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <StatusBadge status={inspectRelease.status} compact />
                    {inspectRelease.leaveALegacy && (
                      <span className="px-2 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/35 text-[10px] font-semibold text-emerald-300">
                        Legacy Protected
                      </span>
                    )}
                    <span
                      className={`px-2 py-0.5 rounded border text-[10px] font-semibold ${
                        inspectRelease.youtubeContentId
                          ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300'
                          : 'bg-[#121418] border-[#2A303C] text-[#94A3B8]'
                      }`}
                    >
                      {inspectRelease.youtubeContentId
                        ? 'Content ID Active'
                        : 'Content ID Off'}
                    </span>
                    {inspectRelease.syncLicensing && (
                      <span className="px-2 py-0.5 rounded bg-[#007BFF]/15 border border-[#007BFF]/35 text-[10px] font-semibold text-[#60A5FA]">
                        Sync Licensing Opt-In
                      </span>
                    )}
                    {inspectRelease.isCatalogTransfer && (
                      <span className="px-2 py-0.5 rounded bg-[#007BFF]/15 border border-[#007BFF]/35 text-[10px] font-semibold text-[#60A5FA]">
                        Catalog Transfer
                      </span>
                    )}
                    <span className="px-2 py-0.5 rounded border border-[#2A303C] bg-[#121418] text-[10px] font-medium text-[#CBD5E1]">
                      {getNormalizedAiDisclosureLabel(
                        inspectRelease.releaseAiDisclosure ||
                          inspectRelease.tracks[0]?.aiDisclosure
                      )}
                    </span>
                  </div>
                  <h3 className="text-lg font-bold text-[#F8FAFC] mt-1.5 truncate">
                    {inspectRelease.title}
                  </h3>
                  <p className="text-xs text-[#94A3B8]">
                    {inspectRelease.primaryArtist}
                    {inspectRelease.featuredArtists
                      ? ` feat. ${inspectRelease.featuredArtists}`
                      : ''}{' '}
                    · {inspectRelease.type} ·{' '}
                    {formatGenreLabel(
                      inspectRelease.primaryGenre || inspectRelease.genre,
                      inspectRelease.secondaryGenre
                    )}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setInspectRelease(null)}
                aria-label="Close release modal"
                className="text-[#94A3B8] hover:text-[#F8FAFC] p-1 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="mt-4">
              <ReleaseLifecycleTracker
                status={inspectRelease.status}
                dispatchedStoreCount={
                  inspectRelease.storeDeliveries
                    ? Object.values(inspectRelease.storeDeliveries).filter(
                        (d) =>
                          d.status === 'Delivered' ||
                          d.status === 'Delivering' ||
                          d.status === 'Live'
                      ).length
                    : undefined
                }
                totalStoreCount={inspectRelease.stores.length}
              />
            </div>

            {inspectRelease.feedbackNote && (
              <div className="mt-4 rounded-lg border border-red-500/35 bg-red-500/10 p-3.5 text-xs text-red-200 leading-relaxed">
                <strong className="font-semibold block text-red-300 mb-0.5">
                  Admin Moderation Feedback:
                </strong>
                {inspectRelease.feedbackNote}
              </div>
            )}

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 py-4 border-b border-[#2A303C] mt-2">
              <div>
                <p className="text-[11px] text-[#94A3B8]">UPC</p>
                <p className="text-xs font-medium text-[#F8FAFC] font-mono-tabular mt-0.5">
                  {inspectRelease.upc}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-[#94A3B8]">Release Date</p>
                <p className="text-xs font-medium text-[#F8FAFC] font-mono-tabular mt-0.5">
                  {inspectRelease.releaseDate}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-[#94A3B8]">Total Streams</p>
                <p className="text-xs font-medium text-[#F8FAFC] font-mono-tabular mt-0.5">
                  {formatNumber(inspectRelease.totalStreams)}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-[#94A3B8]">Territories</p>
                <p className="text-xs font-medium text-[#F8FAFC] mt-0.5">
                  {inspectRelease.worldwide
                    ? 'Worldwide'
                    : `${inspectRelease.territories.length} Regions`}{' '}
                  ·{' '}
                  {inspectRelease.explicitStatus ??
                    (inspectRelease.explicit ? 'Explicit' : 'Clean')}
                </p>
              </div>
            </div>

            {(inspectRelease.focusTrackName ||
              inspectRelease.editorialMood ||
              inspectRelease.editorialNotes) && (
              <div className="mt-4 rounded-lg border border-[#2A303C] bg-[#121418] p-3.5 space-y-1.5">
                <p className="text-xs font-semibold text-[#F8FAFC]">
                  Editorial Playlist Pitching Notes
                </p>
                <div className="flex flex-wrap gap-4 text-xs text-[#CBD5E1]">
                  {inspectRelease.focusTrackName && (
                    <span>
                      <span className="text-[#94A3B8]">Focus Track: </span>
                      {inspectRelease.focusTrackName}
                    </span>
                  )}
                  {inspectRelease.editorialMood && (
                    <span>
                      <span className="text-[#94A3B8]">Mood: </span>
                      {inspectRelease.editorialMood}
                    </span>
                  )}
                </div>
                {inspectRelease.editorialNotes && (
                  <p className="text-xs text-[#94A3B8]">
                    {inspectRelease.editorialNotes}
                  </p>
                )}
              </div>
            )}

            {/* Selected Stores & Territories */}
            <div className="mt-4 rounded-lg border border-[#2A303C] bg-[#121418] p-3 space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-[11px] font-semibold text-[#F8FAFC]">
                  Selected Stores ({inspectRelease.stores.length})
                </p>
                <span className="text-[11px] text-[#60A5FA]">
                  {inspectRelease.worldwide
                    ? 'Worldwide Distribution'
                    : inspectRelease.territories.join(', ')}
                </span>
              </div>
              <p className="text-xs text-[#CBD5E1] leading-relaxed">
                {inspectRelease.stores.slice(0, 10).join(' · ')}
                {inspectRelease.stores.length > 10
                  ? ` · + ${inspectRelease.stores.length - 10} more partner platforms`
                  : ''}
              </p>
              {inspectRelease.stores.length > 10 && (
                <div>
                  <button
                    type="button"
                    onClick={() => setShowAllInspectStores((prev) => !prev)}
                    className="text-[11px] font-medium text-[#60A5FA] hover:text-[#F8FAFC] cursor-pointer"
                  >
                    {showAllInspectStores
                      ? 'Hide full store list'
                      : `View all ${inspectRelease.stores.length} stores`}
                  </button>
                  {showAllInspectStores && (
                    <div className="mt-2 max-h-36 overflow-y-auto rounded-md border border-[#2A303C] bg-[#1C2026] p-2.5 text-[11px] text-[#CBD5E1] leading-relaxed">
                      {inspectRelease.stores.join(' · ')}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Release Smart Link / Pre-Save Card */}
            <div className="mt-4">
              <ReleaseSmartLinkCard
                release={inspectRelease}
                onOpenSmartLink={(slug) => {
                  setInspectRelease(null);
                  navigateToSmartLink(slug);
                }}
                onCopied={(url) =>
                  addToast({
                    title: 'Smart Link Copied',
                    description: url,
                    variant: 'success',
                  })
                }
              />
            </div>

            {/* Catalog Protection & Monetization Controls on Release */}
            <div className="mt-4 rounded-lg border border-[#2A303C] bg-[#121418] p-3.5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#F8FAFC] inline-flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-[#007BFF]" />
                  <span>Catalog Protection &amp; Social Monetization</span>
                </span>
                {inspectRelease.isCatalogTransfer && (
                  <span className="text-[11px] text-[#60A5FA]">
                    Migrated
                    {inspectRelease.previousDistributor
                      ? ` from ${inspectRelease.previousDistributor}`
                      : ''}
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <label className="flex items-start justify-between gap-3 rounded-md border border-[#2A303C] bg-[#1C2026] p-3 cursor-pointer">
                  <div>
                    <span className="block text-xs font-semibold text-[#F8FAFC]">
                      Leave a Legacy
                    </span>
                    <span className="block text-[11px] text-[#94A3B8] mt-0.5">
                      Keep live indefinitely even if plan lapses
                    </span>
                  </div>
                  <input
                    type="checkbox"
                    checked={Boolean(inspectRelease.leaveALegacy)}
                    onChange={(e) =>
                      toggleReleaseLegacy(inspectRelease.id, e.target.checked)
                    }
                    className="w-4 h-4 accent-[#007BFF] mt-0.5 shrink-0"
                  />
                </label>

                <div className="rounded-md border border-[#2A303C] bg-[#1C2026] p-3 space-y-2">
                  <label
                    className={`flex items-center justify-between gap-2 ${
                      entitlements.canContentIdAndTikTok
                        ? 'cursor-pointer'
                        : 'opacity-60 cursor-not-allowed'
                    }`}
                  >
                    <span className="text-xs font-semibold text-[#F8FAFC]">
                      YouTube Content ID
                    </span>
                    <input
                      type="checkbox"
                      checked={
                        entitlements.canContentIdAndTikTok &&
                        Boolean(inspectRelease.youtubeContentId)
                      }
                      disabled={!entitlements.canContentIdAndTikTok}
                      onChange={(e) =>
                        updateReleaseMonetization(inspectRelease.id, {
                          youtubeContentId: e.target.checked,
                          socialMonetization: Boolean(
                            inspectRelease.socialMonetization ?? true
                          ),
                        })
                      }
                      className="w-4 h-4 accent-[#007BFF]"
                    />
                  </label>
                  <label
                    className={`flex items-center justify-between gap-2 ${
                      entitlements.canContentIdAndTikTok
                        ? 'cursor-pointer'
                        : 'opacity-60 cursor-not-allowed'
                    }`}
                  >
                    <span className="text-[11px] text-[#CBD5E1]">
                      TikTok / Reels / Shorts Monetization
                    </span>
                    <input
                      type="checkbox"
                      checked={
                        entitlements.canContentIdAndTikTok &&
                        (inspectRelease.socialMonetization ?? true)
                      }
                      disabled={!entitlements.canContentIdAndTikTok}
                      onChange={(e) =>
                        updateReleaseMonetization(inspectRelease.id, {
                          youtubeContentId: Boolean(
                            inspectRelease.youtubeContentId
                          ),
                          socialMonetization: e.target.checked,
                        })
                      }
                      className="w-4 h-4 accent-[#007BFF]"
                    />
                  </label>
                  {!entitlements.canContentIdAndTikTok && (
                    <button
                      type="button"
                      onClick={() => openCheckoutModal('Pro Label')}
                      className="text-[10px] font-semibold text-[#60A5FA] hover:text-[#F8FAFC] cursor-pointer"
                    >
                      Unlock on Pro Label →
                    </button>
                  )}
                </div>

                <label className="flex items-start justify-between gap-3 rounded-md border border-[#2A303C] bg-[#1C2026] p-3 cursor-pointer">
                  <div>
                    <span className="block text-xs font-semibold text-[#F8FAFC]">
                      Sync Licensing
                    </span>
                    <span className="block text-[11px] text-[#94A3B8] mt-0.5">
                      Opt in for TV, film, games &amp; ad placements
                    </span>
                  </div>
                  <input
                    type="checkbox"
                    checked={Boolean(inspectRelease.syncLicensing)}
                    onChange={(e) =>
                      toggleReleaseSyncLicensing(
                        inspectRelease.id,
                        e.target.checked
                      )
                    }
                    className="w-4 h-4 accent-[#007BFF] mt-0.5 shrink-0"
                  />
                </label>
              </div>

              <div className="rounded-md border border-[#2A303C] bg-[#1C2026] px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                <span className="inline-flex items-center gap-1.5 text-[#CBD5E1]">
                  <Sparkles className="w-3.5 h-3.5 text-[#60A5FA]" />
                  <span>
                    Audio Provenance:{' '}
                    <strong className="text-[#F8FAFC]">
                      {getNormalizedAiDisclosureLabel(
                        inspectRelease.releaseAiDisclosure ||
                          inspectRelease.tracks[0]?.aiDisclosure
                      )}
                    </strong>
                  </span>
                </span>
                <span className="text-[#94A3B8]">
                  Artwork:{' '}
                  <strong className="text-[#F8FAFC]">
                    {inspectRelease.artworkAiDisclosure || 'Human-Created'}
                  </strong>{' '}
                  · AI Training:{' '}
                  <strong
                    className={
                      inspectRelease.aiTrainingOptIn
                        ? 'text-amber-300'
                        : 'text-emerald-300'
                    }
                  >
                    {inspectRelease.aiTrainingOptIn
                      ? 'Opted In'
                      : 'Opted Out (Protected)'}
                  </strong>
                </span>
              </div>

              <p className="text-[11px] text-amber-200/90 leading-relaxed">
                Do not enable YouTube Content ID if your track uses
                non-exclusive lease beats or public-domain / CC samples.
              </p>
            </div>

            {/* Collaborator Royalty Splits */}
            <div className="mt-4">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                <div className="flex items-center gap-2">
                  <p className="text-xs font-medium text-[#94A3B8]">
                    Collaborator Royalty Splits
                  </p>
                  {inspectRelease.splitsLockedAfterPayout && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-[#2A303C] bg-[#121418] text-[10px] font-semibold text-[#94A3B8]">
                      <Lock className="w-2.5 h-2.5 text-[#60A5FA]" />
                      <span>Locked After Payout</span>
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    if (
                      !entitlements.canRoyaltySplits &&
                      !inspectRelease.splitsLockedAfterPayout
                    ) {
                      openCheckoutModal('Pro Label');
                      return;
                    }
                    setSplitModalRelease(inspectRelease);
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-[#007BFF]/50 bg-[#007BFF]/12 hover:bg-[#007BFF]/25 text-[11px] font-semibold text-[#60A5FA] hover:text-[#F8FAFC] cursor-pointer"
                >
                  {inspectRelease.splitsLockedAfterPayout ||
                  !entitlements.canRoyaltySplits ? (
                    <Lock className="w-3 h-3" />
                  ) : (
                    <Percent className="w-3 h-3" />
                  )}
                  <span>
                    {inspectRelease.splitsLockedAfterPayout
                      ? 'View Splits (Locked)'
                      : !entitlements.canRoyaltySplits
                        ? 'Splits (Pro Label)'
                        : 'Split Royalties'}
                  </span>
                </button>
              </div>
              {inspectRelease.splits && inspectRelease.splits.length > 0 ? (
                <div className="rounded-lg border border-[#2A303C] bg-[#121418] divide-y divide-[#2A303C]">
                  {inspectRelease.splits.map((sp, idx) => {
                    const proLine = formatProSummary(
                      sp.proSociety,
                      sp.publisherName,
                      sp.ipiNumber,
                      sp.isniNumber
                    );
                    const matchedWallet = resolveCollaboratorWalletAccount(
                      sp,
                      idx === 0,
                      inspectRelease.artistId,
                      artists,
                      users
                    );
                    const confStatus = resolveSplitConfirmationStatus(
                      sp,
                      matchedWallet,
                      inspectRelease.splitsLockedAfterPayout
                    );
                    return (
                      <div
                        key={sp.id}
                        className="px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 text-xs"
                      >
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-medium text-[#F8FAFC]">
                              {sp.name}
                            </span>
                            <span className="text-[#94A3B8]">
                              ({sp.role}
                              {sp.email ? ` · ${sp.email}` : ''})
                            </span>
                            <span
                              className={`px-1.5 py-0.5 rounded border text-[9px] font-semibold ${
                                confStatus === 'Locked After Payout'
                                  ? 'border-[#2A303C] bg-[#1C2026] text-[#94A3B8]'
                                  : confStatus === 'Active / Confirmed'
                                    ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300'
                                    : 'border-amber-500/35 bg-amber-500/10 text-amber-300'
                              }`}
                            >
                              {confStatus}
                            </span>
                          </div>
                          {proLine && (
                            <span className="block text-[10px] text-[#60A5FA] mt-0.5">
                              {proLine}
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-3 font-mono-tabular shrink-0">
                          <span className="font-semibold text-[#60A5FA]">
                            Master: {sp.percentage}%
                          </span>
                          {(sp.compositionPercentage ?? 0) > 0 && (
                            <span className="font-semibold text-emerald-400">
                              Comp: {sp.compositionPercentage}%
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="rounded-lg border border-dashed border-[#2A303C] bg-[#121418] px-3.5 py-3 text-xs text-[#94A3B8]">
                  No splits configured yet (100% defaults to Primary Artist).
                  Click &ldquo;Split Royalties&rdquo; to allocate shares by
                  role.
                </div>
              )}

              {inspectRelease.splitAuditLog &&
                inspectRelease.splitAuditLog.length > 0 && (
                  <div className="mt-3 rounded-lg border border-[#2A303C] bg-[#121418] p-3 space-y-1.5">
                    <p className="text-[11px] font-semibold text-[#94A3B8] flex items-center gap-1.5">
                      <Clock className="w-3 h-3 text-[#60A5FA]" />
                      <span>
                        Immutable Split Change Log (
                        {inspectRelease.splitAuditLog.length})
                      </span>
                    </p>
                    <div className="space-y-1 max-h-32 overflow-y-auto">
                      {inspectRelease.splitAuditLog.map((entry) => (
                        <div
                          key={entry.id}
                          className="text-[11px] text-[#CBD5E1] flex flex-wrap items-center justify-between gap-2 border-t border-[#2A303C]/60 pt-1 first:border-t-0 first:pt-0"
                        >
                          <span>
                            <strong className="text-[#F8FAFC]">
                              {entry.action}
                            </strong>{' '}
                            · {entry.summary}
                          </span>
                          <span className="text-[10px] text-[#64748B] font-mono-tabular">
                            {entry.actorName} ·{' '}
                            {entry.timestamp.slice(0, 16).replace('T', ' ')}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
            </div>

            {/* Master Tracks, Credits & Lyrics */}
            <div className="mt-5 space-y-3">
              <p className="text-xs font-medium text-[#94A3B8]">
                Master Tracks & Credits ({inspectRelease.tracks.length})
              </p>
              {inspectRelease.tracks.map((trk) => {
                const hasLyrics = Boolean(
                  trk.plainLyrics?.trim() || trk.syncedLyrics?.trim()
                );
                const expanded = expandedLyricsTrackId === trk.id;
                const trkProLine =
                  formatProSummary(
                    trk.proSociety,
                    trk.publisherName,
                    trk.ipiNumber,
                    trk.isniNumber
                  ) || trk.proIpiInfo;
                return (
                  <div
                    key={trk.id}
                    className="rounded-lg border border-[#2A303C] bg-[#121418] p-3 space-y-2"
                  >
                    <AudioPlayer
                      title={`${trk.trackNumber}. ${trk.title}`}
                      subtitle={`ISRC: ${trk.isrc}${trk.iswc ? ` · ISWC: ${trk.iswc}` : ''} · ${trk.format} · ${trk.fileSizeLabel}`}
                      audioUrl={trk.audioUrl}
                      synthSeed={trk.synthSeed || trk.trackNumber}
                      durationSec={trk.durationSec}
                      compact
                    />
                    <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
                      {trk.tiktokStartSec !== undefined && (
                        <span className="px-2 py-0.5 rounded border border-[#2A303C] bg-[#1C2026] text-[#60A5FA] font-mono-tabular">
                          Clip Start: {formatDuration(trk.tiktokStartSec)}
                        </span>
                      )}
                      {trk.iswc && (
                        <span className="px-2 py-0.5 rounded border border-[#2A303C] bg-[#1C2026] text-[#CBD5E1] font-mono-tabular">
                          ISWC: {trk.iswc}
                        </span>
                      )}
                      {trk.isniNumber && (
                        <span className="px-2 py-0.5 rounded border border-[#2A303C] bg-[#1C2026] text-[#CBD5E1] font-mono-tabular">
                          ISNI: {trk.isniNumber}
                        </span>
                      )}
                      <span className="px-2 py-0.5 rounded border border-[#2A303C] bg-[#1C2026] text-[#94A3B8]">
                        {getNormalizedAiDisclosureLabel(trk.aiDisclosure)}
                      </span>
                    </div>
                    {(trk.featuredArtists ||
                      trk.producers ||
                      trk.coProducers ||
                      trk.mixingEngineer ||
                      trk.masteringEngineer ||
                      trk.songwriters ||
                      trkProLine) && (
                      <div className="text-[11px] text-[#94A3B8] space-y-0.5">
                        {trk.featuredArtists && (
                          <p>Featured: {trk.featuredArtists}</p>
                        )}
                        {trk.producers && <p>Producer(s): {trk.producers}</p>}
                        {trk.coProducers && (
                          <p>Co-Prod / Exec: {trk.coProducers}</p>
                        )}
                        {trk.mixingEngineer && (
                          <p>Mixing Engineer: {trk.mixingEngineer}</p>
                        )}
                        {trk.masteringEngineer && (
                          <p>Mastering Engineer: {trk.masteringEngineer}</p>
                        )}
                        {trk.songwriters && (
                          <p>Songwriters: {trk.songwriters}</p>
                        )}
                        {trkProLine && (
                          <p className="text-[#60A5FA]">
                            PRO / Publishing: {trkProLine}
                          </p>
                        )}
                      </div>
                    )}
                    {hasLyrics && (
                      <div>
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedLyricsTrackId(expanded ? null : trk.id)
                          }
                          className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#60A5FA] hover:text-[#F8FAFC] cursor-pointer"
                        >
                          <FileText className="w-3 h-3" />
                          <span>
                            {expanded
                              ? 'Hide Lyrics'
                              : trk.syncedLyrics?.trim()
                                ? 'View Synced (.LRC) / Lyrics'
                                : 'View Lyrics'}
                          </span>
                        </button>
                        {expanded && (
                          <pre className="mt-2 rounded border border-[#2A303C] bg-[#1C2026] p-3 text-xs text-[#CBD5E1] whitespace-pre-wrap max-h-40 overflow-y-auto font-mono-tabular">
                            {trk.syncedLyrics?.trim() || trk.plainLyrics}
                          </pre>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Tickets submitted for this release */}
            {artistTickets.some((t) => t.releaseId === inspectRelease.id) && (
              <div className="mt-5 space-y-2">
                <p className="text-xs font-medium text-[#94A3B8]">
                  Support & Change Requests
                </p>
                {artistTickets
                  .filter((t) => t.releaseId === inspectRelease.id)
                  .map((tkt) => (
                    <div
                      key={tkt.id}
                      className="rounded-lg border border-[#2A303C] bg-[#121418] p-3 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-[#F8FAFC]">
                          {tkt.type} Request
                        </span>
                        <span className="text-[11px] text-[#60A5FA]">
                          {tkt.status} · {tkt.createdAt}
                        </span>
                      </div>
                      <p className="text-[#CBD5E1] mt-1">{tkt.details}</p>
                      {tkt.adminResponse && (
                        <p className="text-[#94A3B8] mt-1.5 pt-1.5 border-t border-[#2A303C]">
                          Admin Response: {tkt.adminResponse}
                        </p>
                      )}
                    </div>
                  ))}
              </div>
            )}

            <div className="mt-6 pt-4 border-t border-[#2A303C] flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    deleteRelease(inspectRelease.id);
                    setInspectRelease(null);
                  }}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-red-400 hover:text-red-300 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Remove Release</span>
                </button>

                {(inspectRelease.status === 'Live' ||
                  inspectRelease.status === 'Approved') && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setTicketCategory('Release Title / Credits');
                        setTicketDetails('');
                        setTicketConfirmed(false);
                        setTicketModal({
                          release: inspectRelease,
                          type: 'Metadata Edit',
                        });
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#2A303C] bg-[#121418] hover:border-[#007BFF] text-xs font-medium text-[#F8FAFC] cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5 text-[#007BFF]" />
                      <span>Request Metadata Edit</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setTicketCategory('Re-uploading / Switching Master');
                        setTicketScope('All Stores & Platforms');
                        setTicketDetails('');
                        setTicketConfirmed(false);
                        setTicketModal({
                          release: inspectRelease,
                          type: 'Takedown',
                        });
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-red-500/35 bg-red-500/10 hover:bg-red-500/20 text-xs font-medium text-red-300 cursor-pointer"
                    >
                      <ShieldAlert className="w-3.5 h-3.5" />
                      <span>Request Takedown</span>
                    </button>
                  </>
                )}
              </div>

              <div className="flex items-center gap-2.5">
                {inspectRelease.status === 'Action Required' && (
                  <button
                    type="button"
                    onClick={() => {
                      resubmitRelease(inspectRelease.id);
                      setInspectRelease(null);
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#007BFF] hover:bg-[#0056D2] text-xs font-semibold text-[#F8FAFC] cursor-pointer"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Resubmit for Review</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setInspectRelease(null)}
                  className="px-4 py-2 rounded-lg border border-[#2A303C] bg-[#121418] text-xs font-medium text-[#F8FAFC] cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Metadata Edit / Takedown Ticket Modal */}
      {ticketModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
          onClick={() => setTicketModal(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-xl border border-[#2A303C] bg-[#1C2026] p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between pb-4 border-b border-[#2A303C]">
              <h3 className="text-base font-bold text-[#F8FAFC]">
                Submit {ticketModal.type} Request
              </h3>
              <button
                type="button"
                onClick={() => setTicketModal(null)}
                className="text-[#94A3B8] hover:text-[#F8FAFC] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmitTicket} className="mt-4 space-y-4">
              <div>
                <p className="text-xs text-[#94A3B8]">
                  Release:{' '}
                  <strong className="text-[#F8FAFC]">
                    {ticketModal.release.title}
                  </strong>{' '}
                  <span className="font-mono-tabular">
                    ({ticketModal.release.upc})
                  </span>
                </p>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                  Request Type
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {(['Metadata Edit', 'Takedown'] as const).map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => {
                        setTicketConfirmed(false);
                        setTicketCategory(
                          t === 'Takedown'
                            ? 'Re-uploading / Switching Master'
                            : 'Release Title / Credits'
                        );
                        setTicketModal((prev) =>
                          prev ? { ...prev, type: t } : prev
                        );
                      }}
                      className={`px-3 py-2 rounded-lg text-xs font-semibold border cursor-pointer ${
                        ticketModal.type === t
                          ? 'border-[#007BFF] bg-[#007BFF]/15 text-[#F8FAFC]'
                          : 'border-[#2A303C] bg-[#121418] text-[#94A3B8]'
                      }`}
                    >
                      {t}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                  {ticketModal.type === 'Takedown'
                    ? 'Takedown Reason *'
                    : 'Field(s) to Update *'}
                </label>
                <select
                  value={ticketCategory}
                  onChange={(e) => setTicketCategory(e.target.value)}
                  className="w-full rounded-lg border border-[#2A303C] bg-[#121418] px-3.5 py-2 text-xs text-[#F8FAFC] focus:outline-none focus:border-[#007BFF]"
                >
                  {ticketModal.type === 'Takedown' ? (
                    <>
                      <option value="Re-uploading / Switching Master">
                        Re-uploading / Switching Master Audio
                      </option>
                      <option value="Rights or Licensing Change">
                        Rights or Licensing Change
                      </option>
                      <option value="Artist Retiring Release">
                        Artist Retiring Release
                      </option>
                      <option value="Distributor Transfer">
                        Moving to Another Distributor
                      </option>
                      <option value="Other">Other</option>
                    </>
                  ) : (
                    <>
                      <option value="Release Title / Credits">
                        Release Title / Producer &amp; Songwriter Credits
                      </option>
                      <option value="Artist Mapping / Featured Artist">
                        Artist Mapping / Featured Artist
                      </option>
                      <option value="Cover Artwork Replacement">
                        Cover Artwork Replacement
                      </option>
                      <option value="Genre / Release Date">
                        Genre / Release Date
                      </option>
                      <option value="Audio Swap / Explicit Flag">
                        Audio Swap / Explicit Flag
                      </option>
                    </>
                  )}
                </select>
              </div>

              {ticketModal.type === 'Takedown' && (
                <div>
                  <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                    Takedown Scope *
                  </label>
                  <select
                    value={ticketScope}
                    onChange={(e) => setTicketScope(e.target.value)}
                    className="w-full rounded-lg border border-[#2A303C] bg-[#121418] px-3.5 py-2 text-xs text-[#F8FAFC] focus:outline-none focus:border-[#007BFF]"
                  >
                    <option value="All Stores & Platforms">
                      All Stores &amp; Platforms ({ticketModal.release.stores.length})
                    </option>
                    <option value="YouTube Content ID Only">
                      YouTube Content ID Only
                    </option>
                    <option value="Specific Stores (Specified Below)">
                      Specific Stores (Specified Below)
                    </option>
                  </select>
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                  {ticketModal.type === 'Takedown'
                    ? 'Takedown Details & Notes *'
                    : 'Exact Requested Changes *'}
                </label>
                <textarea
                  rows={4}
                  required
                  value={ticketDetails}
                  onChange={(e) => setTicketDetails(e.target.value)}
                  placeholder={
                    ticketModal.type === 'Takedown'
                      ? 'Confirm reason for removal and any specific stores if partial takedown...'
                      : 'Specify exact current vs. new title, artist credit, songwriter, or release date updates...'
                  }
                  className="w-full rounded-lg border border-[#2A303C] bg-[#121418] px-3.5 py-2.5 text-sm text-[#F8FAFC] placeholder-[#64748B] focus:outline-none focus:border-[#007BFF]"
                />
              </div>

              {ticketModal.type === 'Takedown' && (
                <label className="flex items-start gap-2.5 rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-[11px] text-red-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={ticketConfirmed}
                    onChange={(e) => setTicketConfirmed(e.target.checked)}
                    className="mt-0.5 accent-[#007BFF]"
                  />
                  <span>
                    I confirm this takedown request and understand DSP removal
                    typically takes 3–7 business days.
                  </span>
                </label>
              )}

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setTicketModal(null)}
                  className="px-4 py-2 rounded-lg border border-[#2A303C] bg-[#121418] text-xs font-medium text-[#94A3B8] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-[#007BFF] hover:bg-[#0056D2] text-xs font-semibold text-[#F8FAFC] cursor-pointer"
                >
                  Send to Admin Queue
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Catalog Migration / Import Existing Release Modal */}
      <ImportCatalogModal />

      {/* Claim / Link Artist Profile Drawer */}
      <ClaimProfileDrawerModal />

      {/* Withdraw Funds Modal */}
      {withdrawOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
          onClick={() => setWithdrawOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-xl border border-[#2A303C] bg-[#1C2026] p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between pb-4 border-b border-[#2A303C]">
              <div className="flex items-center gap-2.5">
                <CreditCard className="w-5 h-5 text-[#007BFF]" />
                <h3 className="text-base font-bold text-[#F8FAFC]">
                  Withdraw Royalty Funds
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setWithdrawOpen(false)}
                aria-label="Close withdraw modal"
                className="text-[#94A3B8] hover:text-[#F8FAFC] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleWithdrawSubmit} className="mt-5 space-y-4">
              <div className="rounded-lg border border-[#2A303C] bg-[#121418] px-4 py-3 flex items-center justify-between">
                <span className="text-xs text-[#94A3B8]">
                  Available Balance
                </span>
                <span className="text-base font-bold text-[#F8FAFC] font-mono-tabular">
                  {formatBalance(currentArtist.availableBalance, currency)}
                </span>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-medium text-[#94A3B8]">
                    Withdrawal Amount (USD)
                  </label>
                  {currentArtist.availableBalance > 0 && (
                    <button
                      type="button"
                      onClick={() =>
                        setWithdrawAmount(
                          String(currentArtist.availableBalance)
                        )
                      }
                      className="text-[11px] font-medium text-[#60A5FA] hover:text-[#F8FAFC] cursor-pointer"
                    >
                      Withdraw Max
                    </button>
                  )}
                </div>
                <input
                  type="number"
                  step="0.01"
                  min="1"
                  max={currentArtist.availableBalance || undefined}
                  value={withdrawAmount}
                  onChange={(e) => setWithdrawAmount(e.target.value)}
                  disabled={currentArtist.availableBalance <= 0}
                  className="w-full rounded-lg border border-[#2A303C] bg-[#121418] px-3.5 py-2.5 text-sm text-[#F8FAFC] font-mono-tabular disabled:opacity-50 focus:outline-none focus:border-[#007BFF]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                  Payout Method
                </label>
                <select
                  value={withdrawMethod}
                  onChange={(e) =>
                    setWithdrawMethod(
                      e.target.value as ArtistAccount['payoutMethod']
                    )
                  }
                  className="w-full rounded-lg border border-[#2A303C] bg-[#121418] px-3.5 py-2.5 text-sm text-[#F8FAFC] focus:outline-none focus:border-[#007BFF]"
                >
                  <option value="Bank Wire (ACH/SWIFT)">
                    Bank Wire (ACH/SWIFT)
                    {!entitlements.canWireAndWisePayouts ? ' (Enterprise)' : ''}
                  </option>
                  <option value="Wise Transfer">
                    Wise Transfer
                    {!entitlements.canWireAndWisePayouts ? ' (Enterprise)' : ''}
                  </option>
                  <option value="PayPal">PayPal</option>
                  <option value="Mobile Money">Mobile Money</option>
                </select>
              </div>

              {!entitlements.canWireAndWisePayouts &&
                (withdrawMethod === 'Bank Wire (ACH/SWIFT)' ||
                  withdrawMethod === 'Wise Transfer') && (
                  <PlanUpgradeGate
                    compact
                    requiredPlan="Enterprise"
                    featureTitle="Bank Wire & Wise Transfer Payouts"
                    description="Switch payout method to PayPal or Mobile Money, or upgrade to Enterprise."
                    onUpgrade={openCheckoutModal}
                  />
                )}

              <div>
                <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                  Destination Account / Email
                </label>
                <input
                  type="text"
                  required
                  value={withdrawDest}
                  onChange={(e) => setWithdrawDest(e.target.value)}
                  placeholder="Enter bank account, Wise, or PayPal email"
                  className="w-full rounded-lg border border-[#2A303C] bg-[#121418] px-3.5 py-2.5 text-sm text-[#F8FAFC] placeholder-[#64748B] focus:outline-none focus:border-[#007BFF]"
                />
              </div>

              <div className="pt-3 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setWithdrawOpen(false)}
                  className="px-4 py-2 rounded-lg border border-[#2A303C] bg-[#121418] text-xs font-medium text-[#94A3B8] hover:text-[#F8FAFC] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={
                    currentArtist.availableBalance <= 0 ||
                    (!entitlements.canWireAndWisePayouts &&
                      (withdrawMethod === 'Bank Wire (ACH/SWIFT)' ||
                        withdrawMethod === 'Wise Transfer'))
                  }
                  className="px-5 py-2.5 rounded-lg bg-[#007BFF] hover:bg-[#0056D2] disabled:opacity-50 disabled:cursor-not-allowed text-xs font-semibold text-[#F8FAFC] cursor-pointer"
                >
                  Confirm Payout
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      <SplitRoyaltiesModal
        release={splitModalRelease}
        onClose={() => setSplitModalRelease(null)}
      />
    </div>
    <PlatformFooter compact />
    </div>
  );
};
