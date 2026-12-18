import React from 'react';
import {
  ArrowRight,
  Check,
  Globe2,
  HelpCircle,
  Music2,
  ShieldCheck,
  TrendingUp,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { CurrencyCode } from '../types';
import {
  CURRENCY_CONFIG,
  formatPlanPrice,
  PLAN_DEFINITIONS,
} from '../utils/currency';
import { PlatformFooter } from './PlatformFooter';

const BRAND_LOGO_URL =
  '/assets/aistudio/file_0000000055a881f4836ecd91b6e6f2da_813959f5.png';

const EQUALIZER_BARS = [
  { height: 22, delay: '0ms' },
  { height: 40, delay: '140ms' },
  { height: 30, delay: '280ms' },
  { height: 48, delay: '90ms' },
  { height: 26, delay: '220ms' },
  { height: 44, delay: '360ms' },
  { height: 34, delay: '180ms' },
  { height: 20, delay: '310ms' },
  { height: 38, delay: '60ms' },
  { height: 28, delay: '250ms' },
];

const DSP_PARTNERS = [
  { name: 'Spotify', category: 'Streaming' },
  { name: 'Apple Music', category: 'Streaming' },
  { name: 'Boomplay', category: 'Streaming' },
  { name: 'Audiomack', category: 'Streaming' },
  { name: 'Deezer', category: 'Streaming' },
  { name: 'Tidal', category: 'Lossless' },
  { name: 'YouTube Music', category: 'Audio & Content ID' },
  { name: 'TikTok', category: 'Short-Form Video' },
];

export const LandingPage: React.FC = () => {
  const {
    setActiveView,
    navigateToUpload,
    currency,
    setCurrency,
    openCheckoutModal,
    openSupportHub,
  } = useStore();

  return (
    <div className="bg-[#121418] text-[#F8FAFC]">
      {/* 1. Hero Section */}
      <section className="border-b border-[#2A303C]">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center">
              <h1
                className="font-bold tracking-tight text-[#F8FAFC] leading-[1.08] mb-6 max-w-2xl"
                style={{
                  fontSize: 'clamp(2.25rem, 4vw, 3.65rem)',
                  textWrap: 'balance',
                }}
              >
                Distribute Your Music Globally. Keep Control of Your Sound.
              </h1>

              <p className="text-base sm:text-lg text-[#94A3B8] leading-relaxed max-w-xl mb-8">
                Deliver singles, EPs, and albums directly to Spotify, Apple
                Music, Boomplay, Audiomack, TikTok, and YouTube Music. Manage
                artist profiles, collaborator splits, synced lyrics, and royalty
                payouts in one workspace.
              </p>

              <div className="flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  onClick={navigateToUpload}
                  className="inline-flex items-center gap-2 px-6 py-3.5 text-sm font-semibold text-[#F8FAFC] bg-[#007BFF] hover:bg-[#0056D2] rounded-lg shadow-[0_0_24px_rgba(0,123,255,0.35)] transition-all whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007BFF]"
                >
                  <span>Start Distributing</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>

                <button
                  type="button"
                  onClick={() => setActiveView('artist')}
                  className="inline-flex items-center gap-2 px-5 py-3.5 text-sm font-medium text-[#F8FAFC] bg-[#1C2026] hover:bg-[#242932] border border-[#2A303C] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>Open Artist Dashboard</span>
                </button>

                <button
                  type="button"
                  onClick={() => openSupportHub('support')}
                  className="inline-flex items-center gap-2 px-4 py-3.5 text-sm font-medium text-[#94A3B8] hover:text-[#F8FAFC] bg-transparent hover:bg-[#1C2026] border border-[#2A303C] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <HelpCircle className="w-4 h-4 text-[#007BFF]" aria-hidden="true" />
                  <span>Help &amp; Support</span>
                </button>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="group relative h-full min-h-[320px] sm:min-h-[380px] rounded-xl overflow-hidden border border-[#2A303C] hover:border-[#007BFF]/60 bg-gradient-to-br from-[#1C2026] via-[#121418] to-[#0B1626] p-6 sm:p-8 flex flex-col justify-between transition-all duration-300 shadow-[0_0_40px_rgba(0,123,255,0.08)] hover:shadow-[0_0_52px_rgba(0,123,255,0.18)]">
                {/* Ambient top glow */}
                <div
                  className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 w-80 h-48 rounded-full bg-[#007BFF]/15 blur-3xl transition-opacity duration-300 group-hover:bg-[#007BFF]/25"
                  aria-hidden="true"
                />

                {/* Top showcase bar */}
                <div className="relative flex items-center justify-between gap-3">
                  <span className="text-[11px] font-semibold tracking-wider uppercase text-[#60A5FA]">
                    PBONEFL DISTRIBUTION
                  </span>
                  <span className="text-[11px] font-medium text-[#94A3B8]">
                    Global DSP Delivery
                  </span>
                </div>

                {/* Center Brand Showcase & Equalizer */}
                <div className="relative my-6 flex flex-col items-center justify-center text-center">
                  <div className="relative p-3 rounded-2xl border border-[#2A303C] group-hover:border-[#007BFF]/50 bg-[#121418]/90 backdrop-blur-md shadow-[0_0_30px_rgba(0,123,255,0.16)] transition-transform duration-300 group-hover:scale-[1.03]">
                    <img
                      src={BRAND_LOGO_URL}
                      alt="PBONEFL Distribution Logo"
                      className="w-28 h-28 sm:w-32 sm:h-32 rounded-xl object-cover bg-black"
                    />
                  </div>

                  {/* Animated Electric Blue Equalizer Bars */}
                  <div
                    className="mt-6 h-12 flex items-end justify-center gap-1.5"
                    aria-hidden="true"
                  >
                    {EQUALIZER_BARS.map((bar, idx) => (
                      <span
                        key={idx}
                        className="w-1.5 rounded-full bg-gradient-to-t from-[#0056D2] to-[#38BDF8] animate-pbonefl-eq origin-bottom"
                        style={{
                          height: `${bar.height}px`,
                          animationDelay: bar.delay,
                        }}
                      />
                    ))}
                  </div>
                </div>

                {/* Bottom Platform Indicators */}
                <div className="relative grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-4 border-t border-[#2A303C]">
                  <div className="rounded-lg border border-[#2A303C] bg-[#121418]/80 px-3 py-2 text-center">
                    <p className="text-xs font-semibold text-[#F8FAFC]">
                      Direct DSP Delivery
                    </p>
                  </div>
                  <div className="rounded-lg border border-[#2A303C] bg-[#121418]/80 px-3 py-2 text-center">
                    <p className="text-xs font-semibold text-[#F8FAFC]">
                      100% Artist Royalties
                    </p>
                  </div>
                  <div className="rounded-lg border border-[#2A303C] bg-[#121418]/80 px-3 py-2 text-center">
                    <p className="text-xs font-semibold text-[#F8FAFC]">
                      ISRC &amp; UPC Enabled
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. DSP Partner Bar */}
      <section className="border-b border-[#2A303C] bg-[#16191E]">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-2 mb-6">
            <h2 className="text-xs font-medium text-[#94A3B8]">
              Supported Digital Stores & Platforms
            </h2>
            <p className="text-xs text-[#94A3B8]">
              Select individual stores or distribute to all supported partners
              per release
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3">
            {DSP_PARTNERS.map((dsp) => (
              <div
                key={dsp.name}
                className="flex flex-col justify-between rounded-lg border border-[#2A303C] bg-[#1C2026] px-3.5 py-3 transition-colors hover:border-[#3A4252]"
              >
                <div className="flex items-center gap-2">
                  <Music2
                    className="w-3.5 h-3.5 text-[#94A3B8] shrink-0"
                    aria-hidden="true"
                  />
                  <span className="text-sm font-semibold text-[#E2E8F0] truncate">
                    {dsp.name}
                  </span>
                </div>
                <span className="text-[11px] text-[#94A3B8] mt-1.5 truncate">
                  {dsp.category}
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 3. Multi-Currency Tiered Pricing Section */}
      <section id="pricing" className="border-b border-[#2A303C]">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-20">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12">
            <div className="max-w-2xl">
              <h2
                className="text-2xl sm:text-3xl font-bold tracking-tight text-[#F8FAFC]"
                style={{ textWrap: 'balance' }}
              >
                Distribution Plans
              </h2>
              <p className="text-sm sm:text-base text-[#94A3B8] mt-2 leading-relaxed">
                Select a plan in USD, NGN, GBP, or EUR. Pay via card (Paystack,
                Flutterwave, Stripe) or Direct Bank Transfer.
              </p>
            </div>

            {/* Pricing Currency Switcher */}
            <div className="flex items-center gap-1.5 p-1 rounded-lg border border-[#2A303C] bg-[#1C2026] self-start">
              {(Object.keys(CURRENCY_CONFIG) as CurrencyCode[]).map((code) => {
                const active = currency === code;
                return (
                  <button
                    key={code}
                    type="button"
                    onClick={() => setCurrency(code)}
                    className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-[#007BFF] text-[#F8FAFC]'
                        : 'text-[#94A3B8] hover:text-[#F8FAFC]'
                    }`}
                  >
                    {CURRENCY_CONFIG[code].label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-stretch">
            {PLAN_DEFINITIONS.map((tier) => (
              <div
                key={tier.tier}
                className={`rounded-xl border p-6 sm:p-7 flex flex-col justify-between transition-colors ${
                  tier.featured
                    ? 'border-[#007BFF] bg-[#1C2026] shadow-[0_0_32px_rgba(0,123,255,0.12)]'
                    : 'border-[#2A303C] bg-[#1C2026]'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <h3 className="text-lg font-bold text-[#F8FAFC]">
                      {tier.tier}
                    </h3>
                    {tier.featured && (
                      <span className="text-xs font-semibold text-[#60A5FA]">
                        Recommended
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-[#94A3B8] mb-6">{tier.audience}</p>

                  <div className="flex items-baseline gap-1 pb-6 border-b border-[#2A303C]">
                    <span className="text-3xl sm:text-4xl font-bold text-[#F8FAFC] font-mono-tabular">
                      {formatPlanPrice(tier.priceUsd, currency)}
                    </span>
                    <span className="text-sm text-[#94A3B8]">/year</span>
                  </div>

                  <ul className="mt-6 space-y-3">
                    {tier.limits.map((item) => (
                      <li
                        key={item}
                        className="flex items-start gap-2.5 text-sm text-[#CBD5E1]"
                      >
                        <Check
                          className="w-4 h-4 text-[#007BFF] shrink-0 mt-0.5"
                          aria-hidden="true"
                        />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <button
                  type="button"
                  onClick={() => openCheckoutModal(tier.tier)}
                  className={`mt-8 w-full py-3 px-4 rounded-lg text-sm font-semibold transition-colors cursor-pointer ${
                    tier.featured
                      ? 'bg-[#007BFF] hover:bg-[#0056D2] text-[#F8FAFC]'
                      : 'bg-[#121418] hover:bg-[#242932] text-[#F8FAFC] border border-[#2A303C]'
                  }`}
                >
                  {tier.ctaLabel}
                </button>
              </div>
            ))}
          </div>

          <div className="mt-12 grid grid-cols-1 md:grid-cols-3 gap-6 pt-10 border-t border-[#2A303C]">
            <div className="flex items-start gap-3.5">
              <Globe2
                className="w-5 h-5 text-[#007BFF] shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <div>
                <h4 className="text-sm font-semibold text-[#F8FAFC]">
                  Smart Links & Store Mapping
                </h4>
                <p className="text-xs text-[#94A3B8] mt-1 leading-relaxed">
                  Save your Spotify, Apple Music, Boomplay, and Audiomack artist
                  URLs and get a shareable /release/ page for every drop.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3.5">
              <TrendingUp
                className="w-5 h-5 text-[#007BFF] shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <div>
                <h4 className="text-sm font-semibold text-[#F8FAFC]">
                  Collaborator Royalty Splits
                </h4>
                <p className="text-xs text-[#94A3B8] mt-1 leading-relaxed">
                  Route revenue percentages directly to producers, songwriters,
                  and featured artists during release setup.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3.5">
              <ShieldCheck
                className="w-5 h-5 text-[#007BFF] shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <div>
                <h4 className="text-sm font-semibold text-[#F8FAFC]">
                  Paystack & Stripe Billing
                </h4>
                <p className="text-xs text-[#94A3B8] mt-1 leading-relaxed">
                  Supports local African cards, mobile money, and bank transfers
                  alongside global cards in USD, GBP, EUR, and NGN.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 4. Platform Footer & Support Hub */}
      <PlatformFooter />
    </div>
  );
};
