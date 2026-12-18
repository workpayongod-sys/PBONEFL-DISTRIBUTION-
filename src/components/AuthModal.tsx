import React, { useEffect, useState } from 'react';
import {
  Calendar,
  Eye,
  EyeOff,
  Globe,
  Lock,
  Mail,
  Phone,
  ShieldCheck,
  User,
  UserCheck,
  X,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { GenderOption } from '../types';
import { COUNTRIES_LIST } from '../utils/currency';

const BRAND_LOGO_URL =
  '/assets/aistudio/file_0000000055a881f4836ecd91b6e6f2da_813959f5.png';

export const AuthModal: React.FC = () => {
  const {
    authModalOpen,
    authModalMode,
    closeAuthModal,
    registerUser,
    loginUser,
    googleSignIn,
    completeAccountOnboarding,
    currentUser,
  } = useStore();

  const [mode, setMode] = useState<'login' | 'signup' | 'onboarding'>(
    authModalMode
  );
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Registration & Onboarding Distribution Account Fields
  const [fullLegalName, setFullLegalName] = useState('');
  const [username, setUsername] = useState('');
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [gender, setGender] = useState<GenderOption>('');
  const [country, setCountry] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');

  // Google Sign-In Step
  const [googlePromptOpen, setGooglePromptOpen] = useState(false);
  const [googleEmail, setGoogleEmail] = useState('');
  const [googleName, setGoogleName] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setMode(authModalMode);
    setGooglePromptOpen(false);
    setShowPassword(false);
    if (authModalMode === 'onboarding' && currentUser) {
      setFullLegalName(currentUser.fullLegalName || currentUser.displayName || '');
      setUsername(currentUser.username || currentUser.displayName || '');
      setDateOfBirth(currentUser.dateOfBirth || '');
      setGender(currentUser.gender || '');
      setCountry(currentUser.country || '');
      setPhoneNumber(currentUser.phoneNumber || '');
    }
  }, [authModalMode, authModalOpen, currentUser]);

  if (!authModalOpen) return null;

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      if (mode === 'signup') {
        await registerUser({
          email,
          password,
          fullLegalName,
          username,
          dateOfBirth,
          gender,
          country,
          phoneNumber,
        });
      } else if (mode === 'login') {
        await loginUser(email, password);
      } else {
        completeAccountOnboarding({
          fullLegalName,
          username,
          dateOfBirth,
          gender,
          country,
          phoneNumber,
        });
      }
    } finally {
      setBusy(false);
    }
  };

  const handleGoogleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!googleEmail.trim()) return;
    const status = googleSignIn(
      googleEmail,
      googleName || googleEmail.split('@')[0]
    );
    if (status === 'needs_onboarding') {
      setGooglePromptOpen(false);
      setMode('onboarding');
      setFullLegalName(googleName.trim());
      setUsername(
        googleName.trim() || googleEmail.trim().split('@')[0] || ''
      );
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
      onClick={closeAuthModal}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg max-h-[92vh] overflow-y-auto rounded-xl border border-[#2A303C] bg-[#1C2026] p-6 shadow-2xl"
      >
        <div className="flex items-center justify-between pb-4 border-b border-[#2A303C]">
          <div className="flex items-center gap-2.5">
            <img
              src={BRAND_LOGO_URL}
              alt="PBONEFL Distribution Logo"
              className="w-7 h-7 rounded-md object-cover border border-[#2A303C] bg-black shrink-0"
            />
            <div>
              <h2 className="text-base font-bold text-[#F8FAFC]">
                {mode === 'onboarding'
                  ? 'Complete Distribution Account'
                  : mode === 'signup'
                    ? 'Create Artist Account'
                    : 'Sign In to PBONEFL'}
              </h2>
              {mode === 'onboarding' && currentUser && (
                <p className="text-[11px] text-[#94A3B8]">
                  Signed in as {currentUser.email}
                </p>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={closeAuthModal}
            aria-label="Close authentication modal"
            className="text-[#94A3B8] hover:text-[#F8FAFC] p-1 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Mode Switcher (hidden during post-Google onboarding completion) */}
        {mode !== 'onboarding' && (
          <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-[#121418] border border-[#2A303C] mt-5">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setGooglePromptOpen(false);
              }}
              className={`py-2 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                mode === 'login'
                  ? 'bg-[#007BFF] text-[#F8FAFC]'
                  : 'text-[#94A3B8] hover:text-[#F8FAFC]'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('signup');
                setGooglePromptOpen(false);
              }}
              className={`py-2 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                mode === 'signup'
                  ? 'bg-[#007BFF] text-[#F8FAFC]'
                  : 'text-[#94A3B8] hover:text-[#F8FAFC]'
              }`}
            >
              Create Account
            </button>
          </div>
        )}

        {!googlePromptOpen ? (
          <>
            <form onSubmit={handleAuthSubmit} className="mt-5 space-y-4">
              {mode === 'onboarding' && (
                <div className="rounded-lg border border-[#007BFF]/35 bg-[#007BFF]/10 px-3.5 py-2.5 flex items-start gap-2.5 text-xs text-[#CBD5E1]">
                  <ShieldCheck className="w-4 h-4 text-[#60A5FA] shrink-0 mt-0.5" />
                  <span>
                    Provide your legal identity details for royalty reporting,
                    tax/payout compliance, and songwriter credits before
                    creating your Artist Profile.
                  </span>
                </div>
              )}

              {(mode === 'signup' || mode === 'onboarding') && (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                        Full Legal Name *
                      </label>
                      <div className="relative">
                        <UserCheck className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          required
                          value={fullLegalName}
                          onChange={(e) => setFullLegalName(e.target.value)}
                          placeholder="Birth / legal full name"
                          className="w-full rounded-lg border border-[#2A303C] bg-[#121418] pl-9 pr-3.5 py-2.5 text-sm text-[#F8FAFC] placeholder-[#64748B] focus:outline-none focus:border-[#007BFF]"
                        />
                      </div>
                      <p className="text-[11px] text-[#64748B] mt-1">
                        Used for royalties, payouts &amp; song credits
                      </p>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                        Display / Account Username *
                      </label>
                      <div className="relative">
                        <User className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          required
                          value={username}
                          onChange={(e) => setUsername(e.target.value)}
                          placeholder="Account or label handle"
                          className="w-full rounded-lg border border-[#2A303C] bg-[#121418] pl-9 pr-3.5 py-2.5 text-sm text-[#F8FAFC] placeholder-[#64748B] focus:outline-none focus:border-[#007BFF]"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                        Date of Birth *
                      </label>
                      <div className="relative">
                        <Calendar className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          type="date"
                          required
                          value={dateOfBirth}
                          onChange={(e) => setDateOfBirth(e.target.value)}
                          className="w-full rounded-lg border border-[#2A303C] bg-[#121418] pl-9 pr-3.5 py-2.5 text-sm text-[#F8FAFC] font-mono-tabular focus:outline-none focus:border-[#007BFF]"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                        Gender *
                      </label>
                      <select
                        required
                        value={gender}
                        onChange={(e) =>
                          setGender(e.target.value as GenderOption)
                        }
                        className="w-full rounded-lg border border-[#2A303C] bg-[#121418] px-3.5 py-2.5 text-sm text-[#F8FAFC] focus:outline-none focus:border-[#007BFF]"
                      >
                        <option value="">Select gender</option>
                        <option value="Male">Male</option>
                        <option value="Female">Female</option>
                        <option value="Non-binary">Non-binary</option>
                        <option value="Prefer not to say">
                          Prefer not to say
                        </option>
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                        Country / Region *
                      </label>
                      <div className="relative">
                        <Globe className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
                        <select
                          required
                          value={country}
                          onChange={(e) => setCountry(e.target.value)}
                          className="w-full rounded-lg border border-[#2A303C] bg-[#121418] pl-9 pr-3.5 py-2.5 text-sm text-[#F8FAFC] focus:outline-none focus:border-[#007BFF]"
                        >
                          <option value="">Select country</option>
                          {COUNTRIES_LIST.map((c) => (
                            <option key={c} value={c}>
                              {c}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                        Phone Number (optional)
                      </label>
                      <div className="relative">
                        <Phone className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          type="tel"
                          value={phoneNumber}
                          onChange={(e) => setPhoneNumber(e.target.value)}
                          placeholder="Include country code"
                          className="w-full rounded-lg border border-[#2A303C] bg-[#121418] pl-9 pr-3.5 py-2.5 text-sm text-[#F8FAFC] placeholder-[#64748B] focus:outline-none focus:border-[#007BFF]"
                        />
                      </div>
                    </div>
                  </div>
                </>
              )}

              {mode !== 'onboarding' && (
                <>
                  <div>
                    <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                      Email Address *
                    </label>
                    <div className="relative">
                      <Mail className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="you@example.com"
                        className="w-full rounded-lg border border-[#2A303C] bg-[#121418] pl-9 pr-3.5 py-2.5 text-sm text-[#F8FAFC] placeholder-[#64748B] focus:outline-none focus:border-[#007BFF]"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                      Password *
                    </label>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type={showPassword ? 'text' : 'password'}
                        required
                        minLength={6}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Minimum 6 characters"
                        className="w-full rounded-lg border border-[#2A303C] bg-[#121418] pl-9 pr-10 py-2.5 text-sm text-[#F8FAFC] placeholder-[#64748B] focus:outline-none focus:border-[#007BFF]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={
                          showPassword ? 'Hide password' : 'Show password'
                        }
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-[#64748B] hover:text-[#F8FAFC] cursor-pointer"
                      >
                        {showPassword ? (
                          <EyeOff className="w-4 h-4" />
                        ) : (
                          <Eye className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </div>
                </>
              )}

              <button
                type="submit"
                disabled={busy}
                className="w-full py-2.5 px-4 rounded-lg bg-[#007BFF] hover:bg-[#0056D2] disabled:opacity-60 text-sm font-semibold text-[#F8FAFC] shadow-[0_0_20px_rgba(0,123,255,0.28)] transition-colors cursor-pointer"
              >
                {busy
                  ? 'Saving Account...'
                  : mode === 'onboarding'
                    ? 'Save Details & Continue to Artist Profile'
                    : mode === 'signup'
                      ? 'Create Artist Account'
                      : 'Sign In'}
              </button>
            </form>

            {mode !== 'onboarding' && (
              <>
                <div className="relative my-5">
                  <div className="absolute inset-0 flex items-center">
                    <div className="w-full border-t border-[#2A303C]" />
                  </div>
                  <div className="relative flex justify-center text-xs">
                    <span className="bg-[#1C2026] px-3 text-[#94A3B8]">
                      or
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setGooglePromptOpen(true)}
                  className="w-full py-2.5 px-4 rounded-lg border border-[#2A303C] bg-[#121418] hover:border-[#007BFF] text-sm font-medium text-[#F8FAFC] flex items-center justify-center gap-2.5 transition-colors cursor-pointer"
                >
                  <svg
                    className="w-4 h-4"
                    viewBox="0 0 24 24"
                    aria-hidden="true"
                  >
                    <path
                      fill="#EA4335"
                      d="M12 10.2v3.9h5.4c-.2 1.3-1.5 3.8-5.4 3.8-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.7 3.3 14.6 2.4 12 2.4 6.7 2.4 2.4 6.7 2.4 12s4.3 9.6 9.6 9.6c5.5 0 9.2-3.9 9.2-9.4 0-.6-.1-1.1-.2-1.6H12z"
                    />
                  </svg>
                  <span>Continue with Google</span>
                </button>
              </>
            )}
          </>
        ) : (
          <form onSubmit={handleGoogleSubmit} className="mt-5 space-y-4">
            <div className="rounded-lg border border-[#2A303C] bg-[#121418] p-3.5">
              <p className="text-xs font-semibold text-[#F8FAFC]">
                Continue with Google
              </p>
              <p className="text-xs text-[#94A3B8] mt-1 leading-relaxed">
                Enter your Google account email to sign in or register. First-time
                Google accounts will complete legal distribution details on the
                next step.
              </p>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                Google Email *
              </label>
              <input
                type="email"
                required
                value={googleEmail}
                onChange={(e) => setGoogleEmail(e.target.value)}
                placeholder="name@gmail.com"
                className="w-full rounded-lg border border-[#2A303C] bg-[#121418] px-3.5 py-2.5 text-sm text-[#F8FAFC] placeholder-[#64748B] focus:outline-none focus:border-[#007BFF]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                Google Full Name
              </label>
              <input
                type="text"
                value={googleName}
                onChange={(e) => setGoogleName(e.target.value)}
                placeholder="Your full name"
                className="w-full rounded-lg border border-[#2A303C] bg-[#121418] px-3.5 py-2.5 text-sm text-[#F8FAFC] placeholder-[#64748B] focus:outline-none focus:border-[#007BFF]"
              />
            </div>
            <div className="flex items-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => setGooglePromptOpen(false)}
                className="flex-1 py-2.5 rounded-lg border border-[#2A303C] bg-[#121418] text-xs font-medium text-[#94A3B8] hover:text-[#F8FAFC] cursor-pointer"
              >
                Back
              </button>
              <button
                type="submit"
                className="flex-1 py-2.5 rounded-lg bg-[#007BFF] hover:bg-[#0056D2] text-xs font-semibold text-[#F8FAFC] cursor-pointer"
              >
                Continue with Google
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
