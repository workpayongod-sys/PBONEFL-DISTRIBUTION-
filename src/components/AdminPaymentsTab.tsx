import React, { useEffect, useMemo, useState } from 'react';
import {
  Building2,
  CheckCircle2,
  CreditCard,
  ExternalLink,
  FileText,
  FlaskConical,
  KeyRound,
  Search,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import {
  NIGERIAN_RECEIVING_BANKS,
  normalizePaymentConfig,
} from '../data/seedData';
import {
  BankTransferVerificationStatus,
  PaymentGatewayConfig,
  ReceivingBankAccount,
  ReceivingBankRegionKey,
} from '../types';
import { formatMoney, sanitizeExternalUrl } from '../utils/currency';

const BANK_REGIONS: Array<{
  key: ReceivingBankRegionKey;
  label: string;
  currency: 'NGN' | 'USD' | 'GBP' | 'EUR';
  railLabel: string;
}> = [
  { key: 'NG', label: 'Nigeria', currency: 'NGN', railLabel: 'NIP / Local Bank Transfer' },
  { key: 'US', label: 'United States', currency: 'USD', railLabel: 'ACH / Wire Transfer' },
  { key: 'UK', label: 'United Kingdom', currency: 'GBP', railLabel: 'Faster Payments' },
  { key: 'EU', label: 'European Union', currency: 'EUR', railLabel: 'SEPA Credit Transfer' },
];

export const AdminPaymentsTab: React.FC = () => {
  const {
    paymentConfig,
    updatePaymentConfig,
    bankTransferSubmissions,
    approveBankTransferSubmission,
    rejectBankTransferSubmission,
    addToast,
  } = useStore();

  const normalizedConfig = useMemo(
    () => normalizePaymentConfig(paymentConfig),
    [paymentConfig]
  );

  const [checkoutMode, setCheckoutMode] = useState<'Sandbox' | 'Live'>(
    normalizedConfig.checkoutMode || 'Sandbox'
  );
  const [paystackKey, setPaystackKey] = useState(
    normalizedConfig.paystackPublicKey
  );
  const [flutterwaveKey, setFlutterwaveKey] = useState(
    normalizedConfig.flutterwavePublicKey || ''
  );
  const [stripeKey, setStripeKey] = useState(
    normalizedConfig.stripePublishableKey
  );
  const [stripePaymentLink, setStripePaymentLink] = useState(
    normalizedConfig.stripePaymentLink || ''
  );
  const [receivingBanks, setReceivingBanks] = useState<
    Record<ReceivingBankRegionKey, ReceivingBankAccount>
  >(normalizedConfig.receivingBanks!);
  const [activeBankRegion, setActiveBankRegion] =
    useState<ReceivingBankRegionKey>('NG');

  const [transferFilter, setTransferFilter] = useState<
    'All' | BankTransferVerificationStatus
  >('All');
  const [transferSearch, setTransferSearch] = useState('');
  const [adminNotes, setAdminNotes] = useState<Record<string, string>>({});
  const [previewReceiptId, setPreviewReceiptId] = useState<string | null>(null);

  useEffect(() => {
    const fresh = normalizePaymentConfig(paymentConfig);
    setCheckoutMode(fresh.checkoutMode || 'Sandbox');
    setPaystackKey(fresh.paystackPublicKey);
    setFlutterwaveKey(fresh.flutterwavePublicKey || '');
    setStripeKey(fresh.stripePublishableKey);
    setStripePaymentLink(fresh.stripePaymentLink || '');
    if (fresh.receivingBanks) {
      setReceivingBanks(fresh.receivingBanks);
    }
  }, [paymentConfig]);

  const updateRegionBankField = <K extends keyof ReceivingBankAccount>(
    region: ReceivingBankRegionKey,
    field: K,
    value: ReceivingBankAccount[K]
  ) => {
    setReceivingBanks((prev) => ({
      ...prev,
      [region]: {
        ...prev[region],
        [field]: value,
      },
    }));
  };

  const handleSavePaymentSettings = (e: React.FormEvent) => {
    e.preventDefault();
    const psk = paystackKey.trim();
    const flw = flutterwaveKey.trim();
    const str = stripeKey.trim();
    const linkRaw = stripePaymentLink.trim();

    if (
      psk.startsWith('sk_') ||
      str.startsWith('sk_') ||
      str.startsWith('whsec_') ||
      flw.toUpperCase().startsWith('FLWSECK')
    ) {
      addToast({
        title: 'Secret Keys Blocked',
        description:
          'Never paste secret keys (sk_..., FLWSECK..., whsec_...) in browser settings. Enter only public/publishable keys.',
        variant: 'error',
      });
      return;
    }

    let cleanLink = '';
    if (linkRaw) {
      const sanitized = sanitizeExternalUrl(linkRaw);
      if (!sanitized) {
        addToast({
          title: 'Invalid Stripe Payment Link',
          description: 'Enter a valid https:// Stripe Checkout Payment Link URL.',
          variant: 'warning',
        });
        return;
      }
      cleanLink = sanitized;
    }

    const ngBank = receivingBanks.NG;
    if (
      ngBank.enabled &&
      ngBank.accountNumber.trim() &&
      !/^\d{10}$/.test(ngBank.accountNumber.trim())
    ) {
      addToast({
        title: 'Check Nigerian Account Number',
        description:
          'Nigerian NUBAN bank account numbers must be exactly 10 digits.',
        variant: 'warning',
      });
      return;
    }

    const nextConfig: PaymentGatewayConfig = normalizePaymentConfig({
      checkoutMode,
      paystackPublicKey: psk,
      flutterwavePublicKey: flw,
      stripePublishableKey: str,
      stripePaymentLink: cleanLink,
      receivingBanks,
    });

    updatePaymentConfig(nextConfig);
  };

  const pendingCount = useMemo(
    () =>
      bankTransferSubmissions.filter(
        (t) => t.status === 'Pending Transfer Verification'
      ).length,
    [bankTransferSubmissions]
  );

  const filteredTransfers = useMemo(() => {
    const q = transferSearch.trim().toLowerCase();
    return bankTransferSubmissions.filter((item) => {
      const matchesStatus =
        transferFilter === 'All' || item.status === transferFilter;
      const matchesQuery =
        !q ||
        item.artistName.toLowerCase().includes(q) ||
        item.artistEmail.toLowerCase().includes(q) ||
        item.senderName.toLowerCase().includes(q) ||
        item.transferReference.toLowerCase().includes(q) ||
        item.receivingBankName.toLowerCase().includes(q);
      return matchesStatus && matchesQuery;
    });
  }, [bankTransferSubmissions, transferFilter, transferSearch]);

  const currentBank = receivingBanks[activeBankRegion];
  const isCustomNgBank =
    activeBankRegion === 'NG' &&
    !NIGERIAN_RECEIVING_BANKS.includes(currentBank.bankName);

  return (
    <div className="space-y-6">
      <form onSubmit={handleSavePaymentSettings} className="space-y-6">
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          {/* LEFT: Gateway Mode & Public Keys */}
          <div className="xl:col-span-5 rounded-xl border border-[#2A303C] bg-[#1C2026] p-6 space-y-5">
            <div className="flex items-start gap-3 pb-4 border-b border-[#2A303C]">
              <CreditCard className="w-5 h-5 text-[#007BFF] shrink-0 mt-0.5" />
              <div>
                <h2 className="text-base font-bold text-[#F8FAFC]">
                  Payment Gateways &amp; Checkout Mode
                </h2>
                <p className="text-xs text-[#94A3B8] mt-0.5">
                  Configure Paystack, Flutterwave, and Stripe public keys or run
                  in Sandbox mode before going live.
                </p>
              </div>
            </div>

            {/* Sandbox vs Live Mode Switcher */}
            <div>
              <label className="block text-xs font-medium text-[#94A3B8] mb-2">
                Active Checkout Environment
              </label>
              <div className="grid grid-cols-2 gap-2 p-1 rounded-lg border border-[#2A303C] bg-[#121418]">
                <button
                  type="button"
                  onClick={() => setCheckoutMode('Sandbox')}
                  className={`inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                    checkoutMode === 'Sandbox'
                      ? 'bg-[#007BFF] text-[#F8FAFC]'
                      : 'text-[#94A3B8] hover:text-[#F8FAFC]'
                  }`}
                >
                  <FlaskConical className="w-3.5 h-3.5" />
                  <span>Test / Sandbox</span>
                </button>
                <button
                  type="button"
                  onClick={() => setCheckoutMode('Live')}
                  className={`inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                    checkoutMode === 'Live'
                      ? 'bg-emerald-600 text-[#F8FAFC]'
                      : 'text-[#94A3B8] hover:text-[#F8FAFC]'
                  }`}
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>Live Production</span>
                </button>
              </div>
              <p className="text-[11px] text-[#94A3B8] mt-1.5">
                {checkoutMode === 'Sandbox'
                  ? 'Sandbox test checkouts are enabled in the Plan Modal alongside any configured public keys.'
                  : 'Live mode prioritizes configured merchant public keys and requires live callbacks or verified bank transfers.'}
              </p>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                Paystack Public Key (NGN, Verve, Visa, Mastercard)
              </label>
              <div className="relative">
                <KeyRound className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={paystackKey}
                  onChange={(e) => setPaystackKey(e.target.value)}
                  placeholder="pk_live_... or pk_test_..."
                  className="w-full rounded-lg border border-[#2A303C] bg-[#121418] pl-9 pr-3.5 py-2.5 text-sm text-[#F8FAFC] font-mono-tabular placeholder-[#64748B] focus:outline-none focus:border-[#007BFF]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                Flutterwave Public Key (Pan-African Cards &amp; Mobile Money)
              </label>
              <div className="relative">
                <KeyRound className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={flutterwaveKey}
                  onChange={(e) => setFlutterwaveKey(e.target.value)}
                  placeholder="FLWPUBK_LIVE-... or FLWPUBK_TEST-..."
                  className="w-full rounded-lg border border-[#2A303C] bg-[#121418] pl-9 pr-3.5 py-2.5 text-sm text-[#F8FAFC] font-mono-tabular placeholder-[#64748B] focus:outline-none focus:border-[#007BFF]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                Stripe Publishable Key (US / UK / EU &amp; International Cards)
              </label>
              <div className="relative">
                <KeyRound className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={stripeKey}
                  onChange={(e) => setStripeKey(e.target.value)}
                  placeholder="pk_live_... or pk_test_..."
                  className="w-full rounded-lg border border-[#2A303C] bg-[#121418] pl-9 pr-3.5 py-2.5 text-sm text-[#F8FAFC] font-mono-tabular placeholder-[#64748B] focus:outline-none focus:border-[#007BFF]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                Stripe Hosted Payment Link URL (optional)
              </label>
              <div className="relative">
                <ExternalLink className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="url"
                  value={stripePaymentLink}
                  onChange={(e) => setStripePaymentLink(e.target.value)}
                  placeholder="https://buy.stripe.com/..."
                  className="w-full rounded-lg border border-[#2A303C] bg-[#121418] pl-9 pr-3.5 py-2.5 text-sm text-[#F8FAFC] font-mono-tabular placeholder-[#64748B] focus:outline-none focus:border-[#007BFF]"
                />
              </div>
            </div>

            <div className="rounded-lg border border-[#2A303C] bg-[#121418] px-3.5 py-2.5 text-[11px] text-[#94A3B8]">
              Security guard active: Secret keys (<code className="text-[#CBD5E1]">sk_</code>,{' '}
              <code className="text-[#CBD5E1]">FLWSECK</code>,{' '}
              <code className="text-[#CBD5E1]">whsec_</code>) are blocked from browser configuration.
            </div>
          </div>

          {/* RIGHT: Receiving Bank Accounts by Country / Region */}
          <div className="xl:col-span-7 rounded-xl border border-[#2A303C] bg-[#1C2026] p-6 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#2A303C]">
              <div className="flex items-start gap-3">
                <Building2 className="w-5 h-5 text-[#007BFF] shrink-0 mt-0.5" />
                <div>
                  <h2 className="text-base font-bold text-[#F8FAFC]">
                    Direct Receiving Bank Accounts
                  </h2>
                  <p className="text-xs text-[#94A3B8] mt-0.5">
                    Account details entered here populate immediately inside the
                    Plan Checkout Bank Transfer pop-up.
                  </p>
                </div>
              </div>
            </div>

            {/* Region Selector Tabs */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {BANK_REGIONS.map((reg) => {
                const active = activeBankRegion === reg.key;
                const enabled = receivingBanks[reg.key]?.enabled;
                return (
                  <button
                    key={reg.key}
                    type="button"
                    onClick={() => setActiveBankRegion(reg.key)}
                    className={`rounded-lg border p-3 text-left transition-colors cursor-pointer ${
                      active
                        ? 'border-[#007BFF] bg-[#007BFF]/10'
                        : 'border-[#2A303C] bg-[#121418] hover:border-[#3B4454]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-xs font-bold text-[#F8FAFC]">
                        {reg.label}
                      </span>
                      <span className="text-[10px] font-mono-tabular font-semibold text-[#60A5FA]">
                        {reg.currency}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#94A3B8] mt-1 truncate">
                      {enabled ? 'Enabled' : 'Disabled'}
                    </p>
                  </button>
                );
              })}
            </div>

            {/* Active Region Editor */}
            <div className="rounded-xl border border-[#2A303C] bg-[#121418] p-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#2A303C]">
                <div>
                  <h3 className="text-sm font-bold text-[#F8FAFC]">
                    {BANK_REGIONS.find((r) => r.key === activeBankRegion)?.label}{' '}
                    Receiving Account ({currentBank.currency})
                  </h3>
                  <p className="text-xs text-[#94A3B8]">
                    {
                      BANK_REGIONS.find((r) => r.key === activeBankRegion)
                        ?.railLabel
                    }
                  </p>
                </div>

                <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#F8FAFC] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={currentBank.enabled}
                    onChange={(e) =>
                      updateRegionBankField(
                        activeBankRegion,
                        'enabled',
                        e.target.checked
                      )
                    }
                    className="h-4 w-4 accent-[#007BFF] rounded"
                  />
                  <span>Accept {currentBank.currency} Bank Transfers</span>
                </label>
              </div>

              {activeBankRegion === 'NG' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                      Nigerian Receiving Bank
                    </label>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <select
                        value={
                          isCustomNgBank ? '__custom__' : currentBank.bankName
                        }
                        onChange={(e) => {
                          if (e.target.value === '__custom__') {
                            updateRegionBankField('NG', 'bankName', '');
                          } else {
                            updateRegionBankField(
                              'NG',
                              'bankName',
                              e.target.value
                            );
                          }
                        }}
                        className="rounded-lg border border-[#2A303C] bg-[#1C2026] px-3 py-2.5 text-sm text-[#F8FAFC] focus:outline-none focus:border-[#007BFF]"
                      >
                        {NIGERIAN_RECEIVING_BANKS.map((bank) => (
                          <option key={bank} value={bank}>
                            {bank}
                          </option>
                        ))}
                        <option value="__custom__">Custom Nigerian Bank</option>
                      </select>
                      <input
                        type="text"
                        value={currentBank.bankName}
                        onChange={(e) =>
                          updateRegionBankField('NG', 'bankName', e.target.value)
                        }
                        placeholder="Enter bank name (e.g. Providus Bank)"
                        className="rounded-lg border border-[#2A303C] bg-[#1C2026] px-3 py-2.5 text-sm text-[#F8FAFC] placeholder-[#64748B] focus:outline-none focus:border-[#007BFF]"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                      10-Digit NUBAN Account Number
                    </label>
                    <input
                      type="text"
                      maxLength={10}
                      value={currentBank.accountNumber}
                      onChange={(e) =>
                        updateRegionBankField(
                          'NG',
                          'accountNumber',
                          e.target.value.replace(/\D/g, '').slice(0, 10)
                        )
                      }
                      placeholder="0123456789"
                      className="w-full rounded-lg border border-[#2A303C] bg-[#1C2026] px-3 py-2.5 text-sm text-[#F8FAFC] font-mono-tabular placeholder-[#64748B] focus:outline-none focus:border-[#007BFF]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                      Account Name
                    </label>
                    <input
                      type="text"
                      value={currentBank.accountName}
                      onChange={(e) =>
                        updateRegionBankField(
                          'NG',
                          'accountName',
                          e.target.value
                        )
                      }
                      placeholder="PBONEFL DISTRIBUTION LTD"
                      className="w-full rounded-lg border border-[#2A303C] bg-[#1C2026] px-3 py-2.5 text-sm text-[#F8FAFC] placeholder-[#64748B] focus:outline-none focus:border-[#007BFF]"
                    />
                  </div>
                </div>
              )}

              {activeBankRegion === 'US' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                      US Bank Name
                    </label>
                    <input
                      type="text"
                      value={currentBank.bankName}
                      onChange={(e) =>
                        updateRegionBankField('US', 'bankName', e.target.value)
                      }
                      placeholder="Community Federal Savings Bank"
                      className="w-full rounded-lg border border-[#2A303C] bg-[#1C2026] px-3 py-2.5 text-sm text-[#F8FAFC] focus:outline-none focus:border-[#007BFF]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                      Beneficiary Account Name
                    </label>
                    <input
                      type="text"
                      value={currentBank.accountName}
                      onChange={(e) =>
                        updateRegionBankField(
                          'US',
                          'accountName',
                          e.target.value
                        )
                      }
                      placeholder="PBONEFL DISTRIBUTION LLC"
                      className="w-full rounded-lg border border-[#2A303C] bg-[#1C2026] px-3 py-2.5 text-sm text-[#F8FAFC] focus:outline-none focus:border-[#007BFF]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                      Routing Number (ABA)
                    </label>
                    <input
                      type="text"
                      value={currentBank.routingNumber || ''}
                      onChange={(e) =>
                        updateRegionBankField(
                          'US',
                          'routingNumber',
                          e.target.value
                        )
                      }
                      placeholder="026073150"
                      className="w-full rounded-lg border border-[#2A303C] bg-[#1C2026] px-3 py-2.5 text-sm text-[#F8FAFC] font-mono-tabular focus:outline-none focus:border-[#007BFF]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                      Account Number
                    </label>
                    <input
                      type="text"
                      value={currentBank.accountNumber}
                      onChange={(e) =>
                        updateRegionBankField(
                          'US',
                          'accountNumber',
                          e.target.value
                        )
                      }
                      placeholder="8310049271"
                      className="w-full rounded-lg border border-[#2A303C] bg-[#1C2026] px-3 py-2.5 text-sm text-[#F8FAFC] font-mono-tabular focus:outline-none focus:border-[#007BFF]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                      Account Type
                    </label>
                    <select
                      value={currentBank.accountType || 'Checking'}
                      onChange={(e) =>
                        updateRegionBankField(
                          'US',
                          'accountType',
                          e.target.value as 'Checking' | 'Savings'
                        )
                      }
                      className="w-full rounded-lg border border-[#2A303C] bg-[#1C2026] px-3 py-2.5 text-sm text-[#F8FAFC] focus:outline-none focus:border-[#007BFF]"
                    >
                      <option value="Checking">Checking</option>
                      <option value="Savings">Savings</option>
                    </select>
                  </div>
                </div>
              )}

              {activeBankRegion === 'UK' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                      UK Bank Name
                    </label>
                    <input
                      type="text"
                      value={currentBank.bankName}
                      onChange={(e) =>
                        updateRegionBankField('UK', 'bankName', e.target.value)
                      }
                      placeholder="ClearBank UK"
                      className="w-full rounded-lg border border-[#2A303C] bg-[#1C2026] px-3 py-2.5 text-sm text-[#F8FAFC] focus:outline-none focus:border-[#007BFF]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                      Beneficiary Account Name
                    </label>
                    <input
                      type="text"
                      value={currentBank.accountName}
                      onChange={(e) =>
                        updateRegionBankField(
                          'UK',
                          'accountName',
                          e.target.value
                        )
                      }
                      placeholder="PBONEFL DISTRIBUTION LTD"
                      className="w-full rounded-lg border border-[#2A303C] bg-[#1C2026] px-3 py-2.5 text-sm text-[#F8FAFC] focus:outline-none focus:border-[#007BFF]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                      Sort Code
                    </label>
                    <input
                      type="text"
                      value={currentBank.sortCode || ''}
                      onChange={(e) =>
                        updateRegionBankField('UK', 'sortCode', e.target.value)
                      }
                      placeholder="04-00-75"
                      className="w-full rounded-lg border border-[#2A303C] bg-[#1C2026] px-3 py-2.5 text-sm text-[#F8FAFC] font-mono-tabular focus:outline-none focus:border-[#007BFF]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                      UK Account Number
                    </label>
                    <input
                      type="text"
                      value={currentBank.accountNumber}
                      onChange={(e) =>
                        updateRegionBankField(
                          'UK',
                          'accountNumber',
                          e.target.value
                        )
                      }
                      placeholder="48291034"
                      className="w-full rounded-lg border border-[#2A303C] bg-[#1C2026] px-3 py-2.5 text-sm text-[#F8FAFC] font-mono-tabular focus:outline-none focus:border-[#007BFF]"
                    />
                  </div>
                </div>
              )}

              {activeBankRegion === 'EU' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                      European Bank Name
                    </label>
                    <input
                      type="text"
                      value={currentBank.bankName}
                      onChange={(e) =>
                        updateRegionBankField('EU', 'bankName', e.target.value)
                      }
                      placeholder="Banking Circle S.A."
                      className="w-full rounded-lg border border-[#2A303C] bg-[#1C2026] px-3 py-2.5 text-sm text-[#F8FAFC] focus:outline-none focus:border-[#007BFF]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                      Beneficiary Account Name
                    </label>
                    <input
                      type="text"
                      value={currentBank.accountName}
                      onChange={(e) =>
                        updateRegionBankField(
                          'EU',
                          'accountName',
                          e.target.value
                        )
                      }
                      placeholder="PBONEFL DISTRIBUTION EU"
                      className="w-full rounded-lg border border-[#2A303C] bg-[#1C2026] px-3 py-2.5 text-sm text-[#F8FAFC] focus:outline-none focus:border-[#007BFF]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                      IBAN
                    </label>
                    <input
                      type="text"
                      value={currentBank.iban || currentBank.accountNumber}
                      onChange={(e) => {
                        updateRegionBankField('EU', 'iban', e.target.value);
                        updateRegionBankField(
                          'EU',
                          'accountNumber',
                          e.target.value
                        );
                      }}
                      placeholder="LU28 0019 4006 4475 0000"
                      className="w-full rounded-lg border border-[#2A303C] bg-[#1C2026] px-3 py-2.5 text-sm text-[#F8FAFC] font-mono-tabular focus:outline-none focus:border-[#007BFF]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                      BIC / SWIFT Code
                    </label>
                    <input
                      type="text"
                      value={currentBank.bicSwift || ''}
                      onChange={(e) =>
                        updateRegionBankField('EU', 'bicSwift', e.target.value)
                      }
                      placeholder="BCIRLULL"
                      className="w-full rounded-lg border border-[#2A303C] bg-[#1C2026] px-3 py-2.5 text-sm text-[#F8FAFC] font-mono-tabular focus:outline-none focus:border-[#007BFF]"
                    />
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                  Payer Transfer Instructions (optional)
                </label>
                <input
                  type="text"
                  value={currentBank.instructions || ''}
                  onChange={(e) =>
                    updateRegionBankField(
                      activeBankRegion,
                      'instructions',
                      e.target.value
                    )
                  }
                  placeholder="Include your account email or transfer reference in payment narration."
                  className="w-full rounded-lg border border-[#2A303C] bg-[#1C2026] px-3 py-2 text-xs text-[#F8FAFC] placeholder-[#64748B] focus:outline-none focus:border-[#007BFF]"
                />
              </div>
            </div>

            <div className="pt-2 flex items-center justify-end">
              <button
                type="submit"
                className="px-5 py-2.5 rounded-lg bg-[#007BFF] hover:bg-[#0056D2] text-sm font-semibold text-[#F8FAFC] cursor-pointer"
              >
                Save Payment Gateways &amp; Receiving Accounts
              </button>
            </div>
          </div>
        </div>
      </form>

      {/* Incoming Bank Transfer Verifications */}
      <div className="rounded-xl border border-[#2A303C] bg-[#1C2026] p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-[#2A303C]">
          <div>
            <div className="flex items-center gap-2.5">
              <h2 className="text-base font-bold text-[#F8FAFC]">
                Bank Transfer Confirmations
              </h2>
              <span className="px-2 py-0.5 rounded text-[11px] font-semibold font-mono-tabular border border-[#2A303C] bg-[#121418] text-[#60A5FA]">
                {pendingCount} Pending
              </span>
            </div>
            <p className="text-xs text-[#94A3B8] mt-1">
              Verify incoming NGN, USD, GBP, and EUR bank transfers before
              activating artist distribution plans.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={transferSearch}
                onChange={(e) => setTransferSearch(e.target.value)}
                placeholder="Search artist, sender, or reference..."
                className="rounded-lg border border-[#2A303C] bg-[#121418] pl-8 pr-3 py-1.5 text-xs text-[#F8FAFC] placeholder-[#64748B] focus:outline-none focus:border-[#007BFF]"
              />
            </div>

            <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg border border-[#2A303C] bg-[#121418]">
              {(
                [
                  'All',
                  'Pending Transfer Verification',
                  'Approved',
                  'Rejected',
                ] as const
              ).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setTransferFilter(tab)}
                  className={`px-2.5 py-1 rounded text-[11px] font-semibold transition-colors cursor-pointer ${
                    transferFilter === tab
                      ? 'bg-[#007BFF] text-[#F8FAFC]'
                      : 'text-[#94A3B8] hover:text-[#F8FAFC]'
                  }`}
                >
                  {tab === 'Pending Transfer Verification' ? 'Pending' : tab}
                </button>
              ))}
            </div>
          </div>
        </div>

        {filteredTransfers.length === 0 ? (
          <div className="rounded-lg border border-[#2A303C] bg-[#121418] p-10 text-center">
            <Building2 className="w-8 h-8 text-[#64748B] mx-auto mb-2.5" />
            <p className="text-sm font-semibold text-[#F8FAFC]">
              No bank transfer submissions matching this view
            </p>
            <p className="text-xs text-[#94A3B8] mt-1">
              When an artist pays via Direct Bank Transfer and submits a
              reference, it appears here for verification.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {filteredTransfers.map((sub) => {
              const isPending = sub.status === 'Pending Transfer Verification';
              const isImageReceipt =
                sub.receiptDataUrl &&
                sub.receiptDataUrl.startsWith('data:image/');
              return (
                <div
                  key={sub.id}
                  className="rounded-xl border border-[#2A303C] bg-[#121418] p-4 space-y-3"
                >
                  <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-bold text-[#F8FAFC]">
                          {sub.artistName}
                        </span>
                        <span className="text-xs text-[#94A3B8]">
                          ({sub.artistEmail})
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

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#CBD5E1]">
                        <span>
                          Plan: <strong className="text-[#F8FAFC]">{sub.plan}</strong>
                        </span>
                        <span>
                          Region: <strong>{sub.payerCountry}</strong>
                        </span>
                        <span>
                          Bank:{' '}
                          <strong>
                            {sub.receivingBankName} ({sub.receivingRegion})
                          </strong>
                        </span>
                        <span className="font-mono-tabular text-[#94A3B8]">
                          Acct: {sub.receivingAccountNumber}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#94A3B8]">
                        <span>
                          Sender:{' '}
                          <strong className="text-[#F8FAFC]">
                            {sub.senderName}
                          </strong>
                        </span>
                        <span>
                          Ref / Session ID:{' '}
                          <code className="text-[#60A5FA] font-mono-tabular">
                            {sub.transferReference}
                          </code>
                        </span>
                        <span className="font-mono-tabular">
                          Submitted: {sub.createdAt}
                        </span>
                      </div>
                    </div>

                    <div className="text-left lg:text-right shrink-0">
                      <p className="text-lg font-bold text-[#F8FAFC] font-mono-tabular">
                        {formatMoney(sub.amount, sub.currency)}
                      </p>
                      {sub.currency !== 'USD' && (
                        <p className="text-[11px] text-[#94A3B8] font-mono-tabular">
                          ≈ ${sub.amountUsd.toFixed(2)} USD
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Receipt attachment */}
                  {sub.receiptFileName && (
                    <div className="flex flex-wrap items-center gap-3 rounded-lg border border-[#2A303C] bg-[#1C2026] px-3 py-2 text-xs">
                      <FileText className="w-4 h-4 text-[#60A5FA] shrink-0" />
                      <span className="text-[#CBD5E1] font-mono-tabular">
                        {sub.receiptFileName}
                      </span>
                      {isImageReceipt && (
                        <button
                          type="button"
                          onClick={() =>
                            setPreviewReceiptId(
                              previewReceiptId === sub.id ? null : sub.id
                            )
                          }
                          className="text-xs font-semibold text-[#60A5FA] hover:text-[#F8FAFC] cursor-pointer"
                        >
                          {previewReceiptId === sub.id
                            ? 'Hide Preview'
                            : 'View Receipt'}
                        </button>
                      )}
                      {sub.receiptDataUrl && (
                        <a
                          href={sub.receiptDataUrl}
                          download={sub.receiptFileName}
                          className="text-xs font-semibold text-[#CBD5E1] hover:text-[#F8FAFC]"
                        >
                          Download
                        </a>
                      )}
                    </div>
                  )}

                  {previewReceiptId === sub.id && isImageReceipt && (
                    <div className="rounded-lg border border-[#2A303C] bg-[#0B0D10] p-3">
                      <img
                        src={sub.receiptDataUrl}
                        alt={`Transfer receipt ${sub.transferReference}`}
                        className="max-h-72 rounded object-contain mx-auto"
                      />
                    </div>
                  )}

                  {/* Admin Action Controls */}
                  {isPending ? (
                    <div className="pt-2 border-t border-[#2A303C] flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                      <input
                        type="text"
                        value={adminNotes[sub.id] || ''}
                        onChange={(e) =>
                          setAdminNotes((prev) => ({
                            ...prev,
                            [sub.id]: e.target.value,
                          }))
                        }
                        placeholder="Optional verification note (e.g. Verified on GTBank NIP)"
                        className="flex-1 rounded-lg border border-[#2A303C] bg-[#1C2026] px-3 py-2 text-xs text-[#F8FAFC] placeholder-[#64748B] focus:outline-none focus:border-[#007BFF]"
                      />
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            approveBankTransferSubmission(
                              sub.id,
                              adminNotes[sub.id]
                            )
                          }
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-[#F8FAFC] cursor-pointer"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Approve &amp; Activate Artist Plan</span>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            rejectBankTransferSubmission(
                              sub.id,
                              adminNotes[sub.id]
                            )
                          }
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#2A303C] bg-[#1C2026] hover:border-red-500/50 text-xs font-semibold text-[#CBD5E1] hover:text-red-300 cursor-pointer"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          <span>Reject</span>
                        </button>
                      </div>
                    </div>
                  ) : (
                    (sub.adminNote || sub.reviewedAt) && (
                      <div className="pt-2 border-t border-[#2A303C] flex flex-wrap items-center justify-between gap-2 text-xs text-[#94A3B8]">
                        <span>
                          {sub.adminNote
                            ? `Review note: ${sub.adminNote}`
                            : 'Verification completed'}
                        </span>
                        {sub.reviewedAt && (
                          <span className="font-mono-tabular">
                            Reviewed {sub.reviewedAt}
                          </span>
                        )}
                      </div>
                    )
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
