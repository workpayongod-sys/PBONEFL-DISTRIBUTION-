import React, { useState } from 'react';
import { LogOut, Menu, User, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { AppView, CurrencyCode } from '../types';
import { CURRENCY_CONFIG } from '../utils/currency';

const BRAND_LOGO_URL =
  '/assets/aistudio/file_0000000055a881f4836ecd91b6e6f2da_813959f5.png';

export const TopNav: React.FC = () => {
  const {
    activeView,
    setActiveView,
    navigateToUpload,
    currency,
    setCurrency,
    currentUser,
    openAuthModal,
    logoutUser,
  } = useStore();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems: { id: AppView; label: string }[] = [
    { id: 'landing', label: 'Public Landing' },
    { id: 'artist', label: 'Artist Dashboard' },
    { id: 'admin', label: 'Admin Panel' },
  ];

  const handleNavClick = (view: AppView) => {
    setActiveView(view);
    setMobileOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <header className="sticky top-0 z-40 border-b border-[#2A303C] bg-[#121418]/95 backdrop-blur-md">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-6">
        {/* Zone 1: Brand wordmark + PBONEFL Logo */}
        <button
          type="button"
          onClick={() => handleNavClick('landing')}
          className="flex items-center gap-3 text-left whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007BFF] rounded-md"
        >
          <img
            src={BRAND_LOGO_URL}
            alt="PBONEFL Distribution Logo"
            className="w-9 h-9 rounded-lg object-cover border border-[#2A303C] bg-black shrink-0"
          />
          <span className="text-base sm:text-lg font-bold tracking-tight text-[#F8FAFC] whitespace-nowrap shrink-0">
            PBONEFL DISTRIBUTION
          </span>
        </button>

        {/* Zone 2: Single-line navigation links */}
        <nav
          aria-label="Primary Workspace Navigation"
          className="hidden md:flex items-center gap-7"
        >
          {navItems.map((item) => {
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.id)}
                className={`relative py-5 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:text-[#F8FAFC] ${
                  isActive
                    ? 'text-[#F8FAFC]'
                    : 'text-[#94A3B8] hover:text-[#F8FAFC]'
                }`}
              >
                {item.label}
                {isActive && (
                  <span className="absolute inset-x-0 bottom-0 h-0.5 bg-[#007BFF] shadow-[0_0_8px_rgba(0,123,255,0.65)]" />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Currency Selector, Auth & Primary Action */}
        <div className="flex items-center gap-2.5 shrink-0">
          <select
            aria-label="Select global currency"
            value={currency}
            onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
            className="hidden sm:block rounded-lg border border-[#2A303C] bg-[#1C2026] px-2.5 py-2 text-xs font-medium text-[#F8FAFC] focus:outline-none focus:border-[#007BFF] cursor-pointer"
          >
            {(Object.keys(CURRENCY_CONFIG) as CurrencyCode[]).map((code) => (
              <option key={code} value={code}>
                {CURRENCY_CONFIG[code].label}
              </option>
            ))}
          </select>

          {currentUser ? (
            <div className="hidden sm:flex items-center gap-2">
              <button
                type="button"
                onClick={() => handleNavClick('artist')}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#2A303C] bg-[#1C2026] hover:border-[#007BFF] text-xs font-medium text-[#F8FAFC] max-w-[150px] cursor-pointer"
              >
                <User className="w-3.5 h-3.5 text-[#007BFF] shrink-0" />
                <span className="truncate">{currentUser.displayName}</span>
              </button>
              <button
                type="button"
                onClick={logoutUser}
                aria-label="Sign Out"
                title="Sign Out"
                className="p-2 rounded-lg border border-[#2A303C] bg-[#1C2026] text-[#94A3B8] hover:text-[#F8FAFC] cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => openAuthModal('login')}
              className="hidden sm:inline-flex items-center px-3.5 py-2 rounded-lg border border-[#2A303C] bg-[#1C2026] hover:border-[#007BFF] text-xs font-semibold text-[#F8FAFC] whitespace-nowrap shrink-0 cursor-pointer"
            >
              Sign In
            </button>
          )}

          <button
            type="button"
            onClick={navigateToUpload}
            className="hidden sm:inline-flex items-center justify-center px-4 py-2 text-sm font-semibold text-[#F8FAFC] bg-[#007BFF] hover:bg-[#0056D2] rounded-lg shadow-[0_0_20px_rgba(0,123,255,0.28)] transition-all whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007BFF]"
          >
            Start Distributing
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={
              mobileOpen ? 'Close navigation menu' : 'Open navigation menu'
            }
            className="md:hidden inline-flex items-center justify-center w-10 h-10 rounded-lg border border-[#2A303C] bg-[#1C2026] text-[#F8FAFC] cursor-pointer"
          >
            {mobileOpen ? (
              <X className="w-5 h-5" />
            ) : (
              <Menu className="w-5 h-5" />
            )}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileOpen && (
        <div className="md:hidden border-t border-[#2A303C] bg-[#1C2026] px-4 py-3 space-y-2">
          <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[#2A303C]">
            <div className="flex items-center gap-2 min-w-0">
              <img
                src={BRAND_LOGO_URL}
                alt="PBONEFL Distribution Logo"
                className="w-7 h-7 rounded-md object-cover border border-[#2A303C] bg-black shrink-0"
              />
              <span className="text-xs font-bold tracking-tight text-[#F8FAFC] truncate">
                PBONEFL DISTRIBUTION
              </span>
            </div>

            <select
              aria-label="Select currency on mobile"
              value={currency}
              onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
              className="rounded-lg border border-[#2A303C] bg-[#121418] px-2.5 py-1.5 text-xs font-medium text-[#F8FAFC] shrink-0"
            >
              {(Object.keys(CURRENCY_CONFIG) as CurrencyCode[]).map((code) => (
                <option key={code} value={code}>
                  {CURRENCY_CONFIG[code].label}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center justify-end pb-1">
            {currentUser ? (
              <button
                type="button"
                onClick={() => {
                  logoutUser();
                  setMobileOpen(false);
                }}
                className="text-xs font-medium text-[#94A3B8] hover:text-[#F8FAFC] cursor-pointer"
              >
                Sign Out ({currentUser.displayName})
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  openAuthModal('login');
                }}
                className="text-xs font-semibold text-[#60A5FA] cursor-pointer"
              >
                Sign In / Register
              </button>
            )}
          </div>

          {navItems.map((item) => {
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.id)}
                className={`w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-[#007BFF]/15 text-[#F8FAFC] border border-[#007BFF]/40'
                    : 'text-[#94A3B8] hover:text-[#F8FAFC] hover:bg-[#121418]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => {
              setMobileOpen(false);
              navigateToUpload();
            }}
            className="w-full mt-2 px-4 py-2.5 rounded-lg text-sm font-semibold text-[#F8FAFC] bg-[#007BFF] hover:bg-[#0056D2] cursor-pointer"
          >
            Start Distributing
          </button>
        </div>
      )}
    </header>
  );
};
