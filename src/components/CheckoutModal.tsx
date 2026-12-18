import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  Check,
  CheckCircle2,
  Copy,
  CreditCard,
  ExternalLink,
  FlaskConical,
  Globe,
  Lock,
  ShieldCheck,
  Upload,
  UserPlus,
  X,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { normalizePaymentConfig } from '../data/seedData';
import {
  CurrencyCode,
  PayerRegionOption,
  PaymentGateway,
  ReceivingBankRegionKey,
} from '../types';
import {
  convertUsdToCurrency,
  CURRENCY_CONFIG,
  formatMoney,
  PLAN_DEFINITIONS,
  sanitizeExternalUrl,
} from '../utils/currency';

interface PaystackHandler {
  openIframe: () => void;
}

declare global {
  interface Window {
    PaystackPop?: {
      setup: (options: {
        key: string;
        email: string;
        amount: number;
        currency: string;
        ref: string;
        channels?: string[];
        metadata?: Record<string, unknown>;
        callback: (response: { reference?: string; trxref?: string }) => void;
        onClose: () => void;
      }) => PaystackHandler;
    };
    FlutterwaveCheckout?: (options: {
      public_key: string;
      tx_ref: string;
      amount: number;
      currency: string;
      payment_options?: string;
      customer: {
        email: string;
        name?: string;
      };
      customizations?: {
        title: string;
        description: string;
      };
      callback: (response: {
        status?: string;
        transaction_id?: number | string;
        tx_ref?: string;
      }) => void;
      onclose?: () => void;
    }) => void;
  }
}

const PAYER_REGIONS: Array<{
  id: PayerRegionOption;
  defaultCurrency: CurrencyCode;
  defaultBankRegion: ReceivingBankRegionKey;
  subtitle: string;
}> = [
  {
    id: 'Nigeria',
    defaultCurrency: 'NGN',
    defaultBankRegion: 'NG',
    subtitle: 'NGN Bank Transfer, Verve, Visa, Mastercard',
  },
  {
    id: 'United States',
    defaultCurrency: 'USD',
    defaultBankRegion: 'US',
    subtitle: 'USD ACH/Wire, Visa, Mastercard, Amex',
  },
  {
    id: 'United Kingdom',
    defaultCurrency: 'GBP',
    defaultBankRegion: 'UK',
    subtitle: 'GBP Faster Payments, UK Debit & Credit Cards',
  },
  {
    id: 'European Union',
    defaultCurrency: 'EUR',
    defaultBankRegion: 'EU',
    subtitle: 'EUR SEPA Transfer, EU Visa & Mastercard',
  },
  {
    id: 'Ghana / Kenya / South Africa',
    defaultCurrency: 'USD',
    defaultBankRegion: 'US',
    subtitle: 'Mobile Money, African Cards & USD Wire',
  },
  {
    id: 'Rest of World',
    defaultCurrency: 'USD',
    defaultBankRegion: 'US',
    subtitle: 'International Cards & Global Wire',
  },
];

let paystackScriptPromise: Promise<void> | null = null;
let flutterwaveScriptPromise: Promise<void> | null = null;

function loadExternalScript(
  src: string,
  checkLoaded: () => boolean,
  cacheRef: 'paystack' | 'flutterwave'
): Promise<void> {
  if (typeof window !== 'undefined' && checkLoaded()) {
    return Promise.resolve();
  }
  const cached =
    cacheRef === 'paystack' ? paystackScriptPromise : flutterwaveScriptPromise;
  if (cached) return cached;

  const promise = new Promise<void>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(
      `script[src="${src}"]`
    );
    if (existing) {
      existing.addEventListener('load', () => resolve());
      existing.addEventListener('error', () =>
        reject(new Error(`Failed to load ${src}`))
      );
      return;
    }
    const script = document.createElement('script');
    script.src = src;
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => {
      if (cacheRef === 'paystack') paystackScriptPromise = null;
      else flutterwaveScriptPromise = null;
      reject(new Error(`Failed to load checkout SDK (${src}).`));
    };
    document.body.appendChild(script);
  });

  if (cacheRef === 'paystack') paystackScriptPromise = promise;
  else flutterwaveScriptPromise = promise;
  return promise;
}

function extractStripeReference(rawInput: string): string | null {
  const trimmed = rawInput.trim();
  if (!trimmed) return null;
  if (trimmed.includes('session_id=')) {
    try {
      const parsed = new URL(trimmed);
      const sessionId = parsed.searchParams.get('session_id')?.trim();
      if (sessionId && /^cs_(live|test)_[A-Za-z0-9_]{8,}$/.test(sessionId)) {
        return sessionId;
      }
    } catch {
      // Fall through
    }
  }
  if (/^(cs_(live|test)|pi|ch)_[A-Za-z0-9_]{8,}$/.test(trimmed)) {
    return trimmed;
  }
  return null;
}

function currencyToBankRegion(currency: CurrencyCode): ReceivingBankRegionKey {
  if (currency === 'NGN') return 'NG';
  if (currency === 'GBP') return 'UK';
  if (currency === 'EUR') return 'EU';
  return 'US';
}

export const CheckoutModal: React.FC = () => {
  const {
    checkoutPlan,
    closeCheckoutModal,
    requireAuthForCheckout,
    completeCheckout,
    submitBankTransferConfirmation,
    currency,
    setCurrency,
    currentUser,
    paymentConfig,
    addToast,
  } = useStore();

  const normalizedConfig = useMemo(
    () => normalizePaymentConfig(paymentConfig),
    [paymentConfig]
  );

  const [paymentTab, setPaymentTab] = useState<'card' | 'bank'>('card');
  const [payerCountry, setPayerCountry] = useState<PayerRegionOption>(() => {
    if (currency === 'NGN') return 'Nigeria';
    if (currency === 'GBP') return 'United Kingdom';
    if (currency === 'EUR') return 'European Union';
    return 'United States';
  });
  const [cardProvider, setCardProvider] = useState<
    'Paystack' | 'Flutterwave' | 'Stripe'
  >(() => (currency === 'NGN' ? 'Paystack' : 'Flutterwave'));
  const [useSandboxCard, setUseSandboxCard] = useState(
    normalizedConfig.checkoutMode !== 'Live'
  );
  const [billingEmail, setBillingEmail] = useState(currentUser?.email || '');
  const [stripeSessionRef, setStripeSessionRef] = useState('');
  const [processing, setProcessing] = useState(false);

  // Bank transfer state
  const [bankRegion, setBankRegion] = useState<ReceivingBankRegionKey>(() =>
    currencyToBankRegion(currency)
  );
  const [senderName, setSenderName] = useState(
    currentUser?.fullLegalName || currentUser?.displayName || ''
  );
  const [transferReference, setTransferReference] = useState('');
  const [receiptFileName, setReceiptFileName] = useState('');
  const [receiptDataUrl, setReceiptDataUrl] = useState('');
  const [copiedField, setCopiedField] = useState<string | null>(null);

  useEffect(() => {
    if (currentUser?.email) {
      setBillingEmail(currentUser.email);
    }
    if (currentUser?.fullLegalName || currentUser?.displayName) {
      setSenderName(
        currentUser.fullLegalName || currentUser.displayName || ''
      );
    }
  }, [currentUser]);

  useEffect(() => {
    setStripeSessionRef('');
    setTransferReference('');
    setReceiptFileName('');
    setReceiptDataUrl('');
    setProcessing(false);
    setUseSandboxCard(normalizedConfig.checkoutMode !== 'Live');
  }, [checkoutPlan, normalizedConfig.checkoutMode]);

  useEffect(() => {
    setBankRegion(currencyToBankRegion(currency));
  }, [currency]);

  if (!checkoutPlan) return null;

  const planDef = PLAN_DEFINITIONS.find((p) => p.tier === checkoutPlan)!;
  const convertedAmount = convertUsdToCurrency(planDef.priceUsd, currency);
  const formattedPrice = formatMoney(convertedAmount, currency);

  const paystackKey = normalizedConfig.paystackPublicKey.trim();
  const flutterwaveKey = (normalizedConfig.flutterwavePublicKey || '').trim();
  const stripeKey = normalizedConfig.stripePublishableKey.trim();
  const safeStripeLink = sanitizeExternalUrl(normalizedConfig.stripePaymentLink);

  const isPaystackReady = paystackKey.startsWith('pk_');
  const isFlutterwaveReady = flutterwaveKey.startsWith('FLWPUBK');
  const isStripeReady =
    stripeKey.startsWith('pk_') || Boolean(safeStripeLink);

  const activeBankAccount = normalizedConfig.receivingBanks?.[bankRegion];
  const bankRegionCurrency: CurrencyCode =
    activeBankAccount?.currency ||
    (bankRegion === 'NG'
      ? 'NGN'
      : bankRegion === 'UK'
        ? 'GBP'
        : bankRegion === 'EU'
          ? 'EUR'
          : 'USD');
  const bankRegionAmount = convertUsdToCurrency(
    planDef.priceUsd,
    bankRegionCurrency
  );
  const formattedBankAmount = formatMoney(
    bankRegionAmount,
    bankRegionCurrency
  );

  const handlePayerCountryChange = (nextCountry: PayerRegionOption) => {
    setPayerCountry(nextCountry);
    const meta = PAYER_REGIONS.find((r) => r.id === nextCountry);
    if (meta) {
      setCurrency(meta.defaultCurrency);
      setBankRegion(meta.defaultBankRegion);
      if (
        nextCountry === 'Nigeria' ||
        nextCountry === 'Ghana / Kenya / South Africa'
      ) {
        setCardProvider('Paystack');
      } else {
        setCardProvider('Flutterwave');
      }
    }
  };

  const handleCopy = async (label: string, value: string) => {
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(label);
      setTimeout(() => setCopiedField(null), 1800);
      addToast({
        title: `${label} Copied`,
        description: value,
        variant: 'success',
      });
    } catch {
      addToast({
        title: 'Copy Failed',
        description: 'Select and copy the value manually.',
        variant: 'warning',
      });
    }
  };

  const handleReceiptUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      addToast({
        title: 'Receipt File Too Large',
        description: 'Upload a transfer receipt image or PDF under 2 MB.',
        variant: 'warning',
      });
      return;
    }
    setReceiptFileName(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setReceiptDataUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleCardSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) {
      requireAuthForCheckout(checkoutPlan, 'signup');
      return;
    }

    if (!billingEmail.trim()) {
      addToast({
        title: 'Receipt Email Required',
        description: 'Enter a valid email address for your payment receipt.',
        variant: 'warning',
      });
      return;
    }

    const canRunSandbox =
      useSandboxCard && normalizedConfig.checkoutMode !== 'Live';

    if (canRunSandbox) {
      setProcessing(true);
      const ref = `PB-SANDBOX-${Date.now().toString(36).toUpperCase()}`;
      setTimeout(() => {
        setProcessing(false);
        completeCheckout(
          checkoutPlan,
          'Sandbox Test',
          `${cardProvider} Sandbox Test Card (${payerCountry})`,
          ref
        );
      }, 350);
      return;
    }

    if (cardProvider === 'Paystack') {
      if (!isPaystackReady) {
        addToast({
          title: 'Paystack Key Not Configured',
          description:
            'Add a Paystack Public Key (pk_...) in Admin Panel → Payment Setup & Transfers, or enable Sandbox Test Checkout.',
          variant: 'warning',
        });
        return;
      }

      setProcessing(true);
      try {
        await loadExternalScript(
          'https://js.paystack.co/v1/inline.js',
          () => Boolean(window.PaystackPop),
          'paystack'
        );
        if (!window.PaystackPop) {
          throw new Error('Paystack Inline SDK is unavailable.');
        }

        const txRef = `PB-${Date.now()}-${Math.random()
          .toString(36)
          .slice(2, 6)
          .toUpperCase()}`;
        const handler = window.PaystackPop.setup({
          key: paystackKey,
          email: billingEmail.trim(),
          amount: Math.round(convertedAmount * 100),
          currency,
          ref: txRef,
          channels: ['card'],
          metadata: {
            plan: checkoutPlan,
            user_id: currentUser.id,
            payer_country: payerCountry,
          },
          callback: (response) => {
            setProcessing(false);
            const verifiedRef = response?.reference || response?.trxref;
            if (verifiedRef) {
              completeCheckout(
                checkoutPlan,
                'Paystack',
                `Paystack Card (${payerCountry})`,
                verifiedRef
              );
            } else {
              addToast({
                title: 'Payment Not Verified',
                description:
                  'Paystack did not return a verified transaction reference.',
                variant: 'error',
              });
            }
          },
          onClose: () => {
            setProcessing(false);
            addToast({
              title: 'Checkout Cancelled',
              description:
                'Paystack checkout closed before transaction completion.',
              variant: 'info',
            });
          },
        });
        handler.openIframe();
      } catch (err) {
        setProcessing(false);
        addToast({
          title: 'Paystack Checkout Error',
          description:
            err instanceof Error
              ? err.message
              : 'Could not initialize Paystack checkout.',
          variant: 'error',
        });
      }
      return;
    }

    if (cardProvider === 'Flutterwave') {
      if (!isFlutterwaveReady) {
        addToast({
          title: 'Flutterwave Key Not Configured',
          description:
            'Add a Flutterwave Public Key (FLWPUBK...) in Admin Panel → Payment Setup & Transfers, or enable Sandbox Test Checkout.',
          variant: 'warning',
        });
        return;
      }

      setProcessing(true);
      try {
        await loadExternalScript(
          'https://checkout.flutterwave.com/v3.js',
          () => Boolean(window.FlutterwaveCheckout),
          'flutterwave'
        );
        if (!window.FlutterwaveCheckout) {
          throw new Error('Flutterwave Inline SDK is unavailable.');
        }

        const txRef = `PB-FLW-${Date.now()}-${Math.random()
          .toString(36)
          .slice(2, 6)
          .toUpperCase()}`;
        window.FlutterwaveCheckout({
          public_key: flutterwaveKey,
          tx_ref: txRef,
          amount: convertedAmount,
          currency,
          payment_options: 'card, ussd, mobilemoney',
          customer: {
            email: billingEmail.trim(),
            name: currentUser.fullLegalName || currentUser.displayName,
          },
          customizations: {
            title: 'PBONEFL DISTRIBUTION',
            description: `${checkoutPlan} Annual Plan (${currency})`,
          },
          callback: (response) => {
            setProcessing(false);
            if (
              response?.status === 'successful' ||
              response?.status === 'completed'
            ) {
              const verifiedRef = String(
                response.transaction_id || response.tx_ref || txRef
              );
              completeCheckout(
                checkoutPlan,
                'Flutterwave',
                `Flutterwave Card (${payerCountry})`,
                verifiedRef
              );
            } else {
              addToast({
                title: 'Payment Not Completed',
                description:
                  'Flutterwave did not confirm a successful payment.',
                variant: 'warning',
              });
            }
          },
          onclose: () => {
            setProcessing(false);
          },
        });
      } catch (err) {
        setProcessing(false);
        addToast({
          title: 'Flutterwave Checkout Error',
          description:
            err instanceof Error
              ? err.message
              : 'Could not initialize Flutterwave checkout.',
          variant: 'error',
        });
      }
      return;
    }

    // Stripe flow
    if (!isStripeReady) {
      addToast({
        title: 'Stripe Not Configured',
        description:
          'Add a Stripe Publishable Key and Payment Link in Admin Panel → Payment Setup & Transfers.',
        variant: 'warning',
      });
      return;
    }

    const verifiedStripeRef = extractStripeReference(stripeSessionRef);
    if (!verifiedStripeRef) {
      addToast({
        title: 'Verified Stripe Reference Required',
        description:
          'Complete payment via the Stripe Checkout link first, then paste your Stripe Session ID (cs_...) or Payment Intent (pi_...).',
        variant: 'warning',
      });
      return;
    }

    completeCheckout(
      checkoutPlan,
      'Stripe',
      `Stripe Card (${payerCountry})`,
      verifiedStripeRef
    );
  };

  const handleBankTransferSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) {
      requireAuthForCheckout(checkoutPlan, 'signup');
      return;
    }
    submitBankTransferConfirmation({
      plan: checkoutPlan,
      payerCountry,
      currency: bankRegionCurrency,
      receivingRegion: bankRegion,
      senderName,
      transferReference,
      receiptFileName: receiptFileName || undefined,
      receiptDataUrl: receiptDataUrl || undefined,
    });
  };

  const selectedProviderReady =
    cardProvider === 'Paystack'
      ? isPaystackReady
      : cardProvider === 'Flutterwave'
        ? isFlutterwaveReady
        : isStripeReady;

  const isSandboxModeAvailable = normalizedConfig.checkoutMode !== 'Live';

  const renderCopyRow = (label: string, value: string | undefined) => {
    if (!value) return null;
    const isCopied = copiedField === label;
    return (
      <div className="flex items-center justify-between gap-3 rounded-lg border border-[#2A303C] bg-[#1C2026] px-3.5 py-2.5">
        <div className="min-w-0">
          <p className="text-[11px] text-[#94A3B8]">{label}</p>
          <p className="text-sm font-semibold text-[#F8FAFC] font-mono-tabular truncate">
            {value}
          </p>
        </div>
        <button
          type="button"
          onClick={() => handleCopy(label, value)}
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-[#2A303C] bg-[#121418] hover:border-[#007BFF] text-[11px] font-semibold text-[#F8FAFC] shrink-0 cursor-pointer"
        >
          {isCopied ? (
            <>
              <Check className="w-3.5 h-3.5 text-emerald-400" />
              <span>Copied</span>
            </>
          ) : (
            <>
              <Copy className="w-3.5 h-3.5 text-[#007BFF]" />
              <span>Copy</span>
            </>
          )}
        </button>
      </div>
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
      onClick={closeCheckoutModal}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl max-h-[92vh] overflow-y-auto rounded-xl border border-[#2A303C] bg-[#1C2026] p-5 sm:p-6 shadow-2xl"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-[#2A303C]">
          <div>
            <p className="text-xs font-medium text-[#60A5FA]">
              Global &amp; Nigerian Annual Plan Checkout
            </p>
            <h2 className="text-xl font-bold text-[#F8FAFC] mt-0.5">
              {planDef.tier}
            </h2>
            <p className="text-xs text-[#94A3B8] mt-0.5">{planDef.audience}</p>
          </div>
          <button
            type="button"
            onClick={closeCheckoutModal}
            aria-label="Close checkout modal"
            className="text-[#94A3B8] hover:text-[#F8FAFC] p-1 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Account Required Notice if signed out */}
        {!currentUser && (
          <div className="mt-4 rounded-xl border border-[#007BFF]/40 bg-[#007BFF]/10 p-3.5 flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs text-[#E2E8F0]">
              <p className="font-semibold text-[#F8FAFC]">
                Sign in or create an artist account to activate {planDef.tier}
              </p>
              <p className="text-[#CBD5E1] mt-0.5">
                Preview Nigeria &amp; global card or bank details below, then
                link your artist account.
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => requireAuthForCheckout(checkoutPlan, 'login')}
                className="px-3 py-1.5 rounded-lg border border-[#2A303C] bg-[#121418] text-xs font-semibold text-[#F8FAFC] hover:border-[#007BFF] cursor-pointer"
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => requireAuthForCheckout(checkoutPlan, 'signup')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#007BFF] hover:bg-[#0056D2] text-xs font-semibold text-[#F8FAFC] cursor-pointer"
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>Create Account</span>
              </button>
            </div>
          </div>
        )}

        {/* Plan Amount + Payer Country + Currency */}
        <div className="mt-4 rounded-xl border border-[#2A303C] bg-[#121418] p-4 grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
          <div className="sm:col-span-5">
            <p className="text-xs text-[#94A3B8]">Total Due Today (Annual)</p>
            <p className="text-2xl font-bold text-[#F8FAFC] font-mono-tabular mt-0.5">
              {paymentTab === 'bank' ? formattedBankAmount : formattedPrice}{' '}
              <span className="text-xs font-normal text-[#94A3B8]">
                {paymentTab === 'bank' ? bankRegionCurrency : currency} / year
              </span>
            </p>
          </div>

          <div className="sm:col-span-4">
            <label
              htmlFor="checkout-payer-country"
              className="block text-[11px] font-medium text-[#94A3B8] mb-1"
            >
              Payer Country / Region
            </label>
            <select
              id="checkout-payer-country"
              value={payerCountry}
              onChange={(e) =>
                handlePayerCountryChange(e.target.value as PayerRegionOption)
              }
              className="w-full rounded-lg border border-[#2A303C] bg-[#1C2026] px-3 py-2 text-xs font-medium text-[#F8FAFC] focus:outline-none focus:border-[#007BFF]"
            >
              {PAYER_REGIONS.map((region) => (
                <option key={region.id} value={region.id}>
                  {region.id}
                </option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-3">
            <label
              htmlFor="checkout-currency"
              className="block text-[11px] font-medium text-[#94A3B8] mb-1"
            >
              Currency
            </label>
            <select
              id="checkout-currency"
              value={currency}
              onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
              className="w-full rounded-lg border border-[#2A303C] bg-[#1C2026] px-3 py-2 text-xs font-medium text-[#F8FAFC] focus:outline-none focus:border-[#007BFF]"
            >
              {(Object.keys(CURRENCY_CONFIG) as CurrencyCode[]).map((code) => (
                <option key={code} value={code}>
                  {CURRENCY_CONFIG[code].label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Payment Method Tabs */}
        <div className="mt-5 grid grid-cols-2 gap-2 p-1 rounded-xl border border-[#2A303C] bg-[#121418]">
          <button
            type="button"
            onClick={() => setPaymentTab('card')}
            className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
              paymentTab === 'card'
                ? 'bg-[#007BFF] text-[#F8FAFC]'
                : 'text-[#94A3B8] hover:text-[#F8FAFC]'
            }`}
          >
            <CreditCard className="w-4 h-4 shrink-0" />
            <span>Card Payment</span>
          </button>
          <button
            type="button"
            onClick={() => setPaymentTab('bank')}
            className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
              paymentTab === 'bank'
                ? 'bg-[#007BFF] text-[#F8FAFC]'
                : 'text-[#94A3B8] hover:text-[#F8FAFC]'
            }`}
          >
            <Building2 className="w-4 h-4 shrink-0" />
            <span>Direct Bank Transfer</span>
          </button>
        </div>

        {/* TAB 1: CARD PAYMENT */}
        {paymentTab === 'card' && (
          <form onSubmit={handleCardSubmit} className="mt-5 space-y-4">
            <div className="rounded-lg border border-[#2A303C] bg-[#121418] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="text-[#CBD5E1]">
                Visa, Mastercard, Verve &amp; Amex · Never stores raw card
                numbers in browser storage
              </span>
              <span className="text-[11px] font-mono-tabular text-[#60A5FA]">
                {normalizedConfig.checkoutMode === 'Live'
                  ? 'LIVE GATEWAY'
                  : 'SANDBOX ENABLED'}
              </span>
            </div>

            {/* Gateway Adapter Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <button
                type="button"
                onClick={() => setCardProvider('Paystack')}
                className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                  cardProvider === 'Paystack'
                    ? 'border-[#007BFF] bg-[#007BFF]/12'
                    : 'border-[#2A303C] bg-[#121418] hover:border-[#3A4252]'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-[#F8FAFC]">
                    Paystack
                  </span>
                  {isPaystackReady && (
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                  )}
                </div>
                <p className="text-[11px] text-[#94A3B8] mt-1">
                  NGN &amp; African Cards (Verve, Visa, Mastercard)
                </p>
              </button>

              <button
                type="button"
                onClick={() => setCardProvider('Flutterwave')}
                className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                  cardProvider === 'Flutterwave'
                    ? 'border-[#007BFF] bg-[#007BFF]/12'
                    : 'border-[#2A303C] bg-[#121418] hover:border-[#3A4252]'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-[#F8FAFC]">
                    Flutterwave
                  </span>
                  {isFlutterwaveReady && (
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                  )}
                </div>
                <p className="text-[11px] text-[#94A3B8] mt-1">
                  Nigeria &amp; Worldwide Cards (NGN, USD, GBP, EUR)
                </p>
              </button>

              <button
                type="button"
                onClick={() => setCardProvider('Stripe')}
                className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                  cardProvider === 'Stripe'
                    ? 'border-[#007BFF] bg-[#007BFF]/12'
                    : 'border-[#2A303C] bg-[#121418] hover:border-[#3A4252]'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-[#F8FAFC]">
                    Stripe
                  </span>
                  {isStripeReady ? (
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                  ) : (
                    <Globe className="w-3.5 h-3.5 text-[#64748B]" />
                  )}
                </div>
                <p className="text-[11px] text-[#94A3B8] mt-1">
                  Global Cards, Apple Pay &amp; Google Pay
                </p>
              </button>
            </div>

            {/* Live Key Status or Sandbox Mode Switch */}
            {isSandboxModeAvailable && (
              <div className="rounded-xl border border-[#2A303C] bg-[#121418] p-3.5 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-start gap-2.5 min-w-0">
                  <FlaskConical className="w-4 h-4 text-[#007BFF] shrink-0 mt-0.5" />
                  <div className="text-xs">
                    <p className="font-semibold text-[#F8FAFC]">
                      Sandbox Test Checkout
                    </p>
                    <p className="text-[11px] text-[#94A3B8] mt-0.5">
                      {useSandboxCard
                        ? 'Simulates a verified card payment callback before adding live merchant keys.'
                        : `Using configured ${cardProvider} public key overlay.`}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setUseSandboxCard((prev) => !prev)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                    useSandboxCard
                      ? 'border-[#007BFF] bg-[#007BFF]/15 text-[#F8FAFC]'
                      : 'border-[#2A303C] bg-[#1C2026] text-[#94A3B8] hover:text-[#F8FAFC]'
                  }`}
                >
                  {useSandboxCard ? 'Sandbox Test: ON' : 'Use Live Key'}
                </button>
              </div>
            )}

            {!useSandboxCard && !selectedProviderReady && (
              <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-3.5 py-2.5 flex items-start gap-2.5 text-xs text-amber-200">
                <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <span>
                  {cardProvider} Public Key is not configured yet. Add your{' '}
                  {cardProvider} key in{' '}
                  <strong>Admin Panel → Payment Setup &amp; Transfers</strong>,
                  or switch to <strong>Direct Bank Transfer</strong>.
                </span>
              </div>
            )}

            {!useSandboxCard &&
              cardProvider === 'Stripe' &&
              isStripeReady && (
                <div className="space-y-3 rounded-xl border border-[#2A303C] bg-[#121418] p-3.5">
                  {safeStripeLink && (
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <p className="text-xs text-[#CBD5E1]">
                        Complete payment on Stripe Hosted Checkout, then paste
                        your session ID below.
                      </p>
                      <a
                        href={safeStripeLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#007BFF] hover:bg-[#0056D2] text-xs font-semibold text-[#F8FAFC] shrink-0"
                      >
                        <span>Open Stripe Checkout</span>
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    </div>
                  )}
                  <div>
                    <label className="block text-xs font-medium text-[#94A3B8] mb-1">
                      Stripe Session ID / Payment Reference *
                    </label>
                    <input
                      type="text"
                      required
                      value={stripeSessionRef}
                      onChange={(e) => setStripeSessionRef(e.target.value)}
                      placeholder="cs_live_... or pi_..."
                      className="w-full rounded-lg border border-[#2A303C] bg-[#1C2026] px-3 py-2 text-xs text-[#F8FAFC] font-mono-tabular placeholder-[#64748B] focus:outline-none focus:border-[#007BFF]"
                    />
                  </div>
                </div>
              )}

            <div>
              <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                Receipt &amp; Billing Email *
              </label>
              <input
                type="email"
                required
                value={billingEmail}
                onChange={(e) => setBillingEmail(e.target.value)}
                placeholder="artist@example.com"
                className="w-full rounded-lg border border-[#2A303C] bg-[#121418] px-3.5 py-2.5 text-sm text-[#F8FAFC] placeholder-[#64748B] focus:outline-none focus:border-[#007BFF]"
              />
            </div>

            <div className="pt-4 border-t border-[#2A303C] flex flex-wrap items-center justify-between gap-3">
              <span className="inline-flex items-center gap-1.5 text-[11px] text-[#94A3B8]">
                <Lock className="w-3.5 h-3.5 text-emerald-400" />
                <span>
                  {useSandboxCard && isSandboxModeAvailable
                    ? 'Sandbox test callback unlocks plan immediately'
                    : `Opens ${cardProvider} secure inline checkout`}
                </span>
              </span>

              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={closeCheckoutModal}
                  className="px-4 py-2.5 rounded-lg border border-[#2A303C] bg-[#121418] text-xs font-medium text-[#94A3B8] hover:text-[#F8FAFC] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={
                    processing ||
                    (!useSandboxCard &&
                      isSandboxModeAvailable === false &&
                      !selectedProviderReady) ||
                    (!useSandboxCard && !selectedProviderReady)
                  }
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#007BFF] hover:bg-[#0056D2] disabled:opacity-50 disabled:cursor-not-allowed text-xs font-semibold text-[#F8FAFC] shadow-[0_0_20px_rgba(0,123,255,0.3)] cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>
                    {!currentUser
                      ? `Continue & Activate ${planDef.tier}`
                      : processing
                        ? 'Processing...'
                        : useSandboxCard && isSandboxModeAvailable
                          ? `Run Sandbox Test Payment (${formattedPrice})`
                          : cardProvider === 'Stripe'
                            ? `Verify & Activate ${planDef.tier}`
                            : `Pay ${formattedPrice} with ${cardProvider}`}
                  </span>
                </button>
              </div>
            </div>
          </form>
        )}

        {/* TAB 2: DIRECT BANK TRANSFER */}
        {paymentTab === 'bank' && (
          <form onSubmit={handleBankTransferSubmit} className="mt-5 space-y-4">
            {/* Receiving Bank Region Selector */}
            <div>
              <p className="text-xs font-medium text-[#94A3B8] mb-2">
                Receiving Bank Account Region
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {(
                  [
                    { key: 'NG', label: 'Nigeria (NGN)' },
                    { key: 'US', label: 'United States (USD)' },
                    { key: 'UK', label: 'United Kingdom (GBP)' },
                    { key: 'EU', label: 'European Union (EUR)' },
                  ] as const
                ).map((reg) => {
                  const bankCfg = normalizedConfig.receivingBanks?.[reg.key];
                  const active = bankRegion === reg.key;
                  return (
                    <button
                      key={reg.key}
                      type="button"
                      onClick={() => setBankRegion(reg.key)}
                      className={`px-3 py-2 rounded-lg border text-xs font-semibold transition-colors cursor-pointer text-left ${
                        active
                          ? 'border-[#007BFF] bg-[#007BFF]/15 text-[#F8FAFC]'
                          : 'border-[#2A303C] bg-[#121418] text-[#94A3B8] hover:text-[#F8FAFC]'
                      }`}
                    >
                      <div className="truncate">{reg.label}</div>
                      {!bankCfg?.enabled && (
                        <div className="text-[10px] font-normal text-amber-400">
                          Unavailable
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {!activeBankAccount || !activeBankAccount.enabled ? (
              <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 text-xs text-amber-200 flex items-start gap-2.5">
                <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold">
                    Receiving account for {bankRegion} is currently disabled
                  </p>
                  <p className="text-amber-100/80 mt-1">
                    Choose another receiving bank region above, enable this
                    account in Admin Panel → Payment Setup &amp; Transfers, or
                    switch to Card Payment.
                  </p>
                </div>
              </div>
            ) : (
              <>
                {/* Country-Aware Receiving Account Card */}
                <div className="rounded-xl border border-[#2A303C] bg-[#121418] p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-[#2A303C]">
                    <div>
                      <p className="text-xs font-bold text-[#F8FAFC]">
                        {bankRegion === 'NG'
                          ? 'Nigeria Local Transfer (NIBSS / NIP)'
                          : bankRegion === 'US'
                            ? 'United States Receiving Account (ACH / Wire)'
                            : bankRegion === 'UK'
                              ? 'United Kingdom Account (Faster Payments)'
                              : 'European Union Account (SEPA Transfer)'}
                      </p>
                      <p className="text-[11px] text-[#94A3B8] mt-0.5">
                        Transfer the exact amount below, then submit your
                        reference for fast admin activation.
                      </p>
                    </div>
                    <span className="text-sm font-bold text-[#60A5FA] font-mono-tabular">
                      {formattedBankAmount}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {renderCopyRow('Bank Name', activeBankAccount.bankName)}
                    {renderCopyRow(
                      bankRegion === 'NG'
                        ? 'Account Name'
                        : 'Beneficiary Name',
                      activeBankAccount.accountName
                    )}
                    {bankRegion === 'NG' && (
                      <>
                        {renderCopyRow(
                          '10-Digit Account Number',
                          activeBankAccount.accountNumber
                        )}
                        {renderCopyRow(
                          'Exact NGN Amount',
                          formattedBankAmount
                        )}
                      </>
                    )}
                    {bankRegion === 'US' && (
                      <>
                        {renderCopyRow(
                          'Routing Number (ABA)',
                          activeBankAccount.routingNumber
                        )}
                        {renderCopyRow(
                          'Account Number',
                          activeBankAccount.accountNumber
                        )}
                        {renderCopyRow(
                          'Account Type',
                          activeBankAccount.accountType || 'Checking'
                        )}
                        {renderCopyRow(
                          'Exact USD Amount',
                          formattedBankAmount
                        )}
                      </>
                    )}
                    {bankRegion === 'UK' && (
                      <>
                        {renderCopyRow(
                          'Sort Code',
                          activeBankAccount.sortCode
                        )}
                        {renderCopyRow(
                          'Account Number',
                          activeBankAccount.accountNumber
                        )}
                        {renderCopyRow(
                          'Exact GBP Amount',
                          formattedBankAmount
                        )}
                      </>
                    )}
                    {bankRegion === 'EU' && (
                      <>
                        {renderCopyRow('IBAN', activeBankAccount.iban)}
                        {renderCopyRow('BIC / SWIFT', activeBankAccount.bicSwift)}
                        {renderCopyRow(
                          'Exact EUR Amount',
                          formattedBankAmount
                        )}
                      </>
                    )}
                  </div>

                  {activeBankAccount.instructions && (
                    <p className="text-[11px] text-[#94A3B8] pt-1">
                      Note: {activeBankAccount.instructions}
                    </p>
                  )}
                </div>

                {/* Confirm Transfer & Submit Reference Form */}
                <div className="rounded-xl border border-[#2A303C] bg-[#121418] p-4 space-y-3.5">
                  <p className="text-xs font-bold text-[#F8FAFC]">
                    Confirm Transfer &amp; Submit Reference
                  </p>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-medium text-[#94A3B8] mb-1">
                        Sender Name *
                      </label>
                      <input
                        type="text"
                        required
                        value={senderName}
                        onChange={(e) => setSenderName(e.target.value)}
                        placeholder="Account holder who sent transfer"
                        className="w-full rounded-lg border border-[#2A303C] bg-[#1C2026] px-3 py-2 text-xs text-[#F8FAFC] placeholder-[#64748B] focus:outline-none focus:border-[#007BFF]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-[#94A3B8] mb-1">
                        Transfer Reference / Session ID *
                      </label>
                      <input
                        type="text"
                        required
                        value={transferReference}
                        onChange={(e) => setTransferReference(e.target.value)}
                        placeholder="e.g. 000014261126091234567890"
                        className="w-full rounded-lg border border-[#2A303C] bg-[#1C2026] px-3 py-2 text-xs text-[#F8FAFC] font-mono-tabular placeholder-[#64748B] focus:outline-none focus:border-[#007BFF]"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-medium text-[#94A3B8] mb-1">
                      Payment Receipt Screenshot / PDF (Optional)
                    </label>
                    <label className="flex items-center justify-between gap-3 rounded-lg border border-dashed border-[#2A303C] bg-[#1C2026] px-3.5 py-2.5 text-xs text-[#94A3B8] hover:border-[#007BFF] cursor-pointer">
                      <span className="inline-flex items-center gap-2 truncate">
                        <Upload className="w-4 h-4 text-[#007BFF] shrink-0" />
                        <span className="truncate">
                          {receiptFileName ||
                            'Attach transfer receipt (PNG, JPG, or PDF)'}
                        </span>
                      </span>
                      <span className="text-[11px] font-semibold text-[#60A5FA] shrink-0">
                        Choose File
                      </span>
                      <input
                        type="file"
                        accept="image/*,.pdf"
                        onChange={handleReceiptUpload}
                        className="sr-only"
                      />
                    </label>
                  </div>
                </div>
              </>
            )}

            <div className="pt-4 border-t border-[#2A303C] flex flex-wrap items-center justify-between gap-3">
              <span className="inline-flex items-center gap-1.5 text-[11px] text-[#94A3B8]">
                <Lock className="w-3.5 h-3.5 text-[#007BFF]" />
                <span>
                  Submits as Pending Transfer Verification for admin approval
                </span>
              </span>

              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={closeCheckoutModal}
                  className="px-4 py-2.5 rounded-lg border border-[#2A303C] bg-[#121418] text-xs font-medium text-[#94A3B8] hover:text-[#F8FAFC] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!activeBankAccount || !activeBankAccount.enabled}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#007BFF] hover:bg-[#0056D2] disabled:opacity-50 disabled:cursor-not-allowed text-xs font-semibold text-[#F8FAFC] shadow-[0_0_20px_rgba(0,123,255,0.3)] cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>
                    {!currentUser
                      ? 'Sign In & Submit Transfer'
                      : 'Confirm Transfer & Submit Reference'}
                  </span>
                </button>
              </div>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
