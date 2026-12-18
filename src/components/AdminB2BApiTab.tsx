import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Code2,
  Copy,
  Download,
  FileCode,
  Lock,
  Play,
  Send,
  Server,
  ShieldCheck,
  Trash2,
  Webhook,
  XCircle,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import {
  B2BDispatchLogEntry,
  B2BDispatchStatus,
  B2BProviderAdapter,
  B2BWebhookEventType,
  DSPName,
} from '../types';
import {
  buildDdexErn43Xml,
  getReleaseStoreDeliveries,
  getStoreDeliveryStatusStyle,
} from '../utils/dspDelivery';

const PROVIDER_ADAPTERS: Array<{
  id: B2BProviderAdapter;
  protocol: string;
  authSummary: string;
  description: string;
}> = [
  {
    id: 'LabelGrid REST API (v1)',
    protocol: 'JSON REST + Webhooks',
    authSummary: 'Server Bearer Token',
    description:
      'Automated JSON release ingestion, ISRC/UPC assignment, and asynchronous DSP delivery webhooks.',
  },
  {
    id: 'SonoSuite B2B Pipe',
    protocol: 'REST + ERN Sync',
    authSummary: 'Server Bearer Token',
    description:
      'White-label B2B aggregator pipeline for catalog routing, QC gates, and DSP takedown sync.',
  },
  {
    id: 'EVEARA White-Label API',
    protocol: 'REST v1 + HMAC Hooks',
    authSummary: 'Server Bearer Token',
    description:
      'Direct white-label API integration for multi-territory DSP delivery and split metadata.',
  },
  {
    id: 'Manual DDEX ERN 4.3 Package Export',
    protocol: 'DDEX ERN 4.3 XML',
    authSummary: 'SFTP / AS2 Package',
    description:
      'Generates signed DDEX ERN 4.3 XML and JSON release manifests for direct SFTP/AS2 batch upload.',
  },
];

const WEBHOOK_EVENT_TYPES: Array<{
  id: B2BWebhookEventType;
  label: string;
  targetStatusLabel: string;
}> = [
  {
    id: 'delivery.completed',
    label: 'delivery.completed',
    targetStatusLabel: 'Syncs store status -> Delivered',
  },
  {
    id: 'delivery.failed',
    label: 'delivery.failed',
    targetStatusLabel: 'Syncs store status -> Failed',
  },
  {
    id: 'takedown.completed',
    label: 'takedown.completed',
    targetStatusLabel: 'Syncs store status -> Taken Down',
  },
];

export const AdminB2BApiTab: React.FC = () => {
  const {
    releases,
    tickets,
    b2bConfig,
    b2bDispatchLogs,
    b2bWebhookEvents,
    updateB2BConfig,
    triggerB2BRelayTest,
    updateB2BDispatchStatus,
    simulateB2BWebhookEvent,
    clearB2BLogs,
    addToast,
  } = useStore();

  const [relayEndpointInput, setRelayEndpointInput] = useState(
    b2bConfig.relayEndpointUrl
  );
  const [webhookCallbackInput, setWebhookCallbackInput] = useState(
    b2bConfig.webhookCallbackUrl
  );
  const [copiedWebhook, setCopiedWebhook] = useState(false);
  const [copiedPayload, setCopiedPayload] = useState(false);

  const [selectedReleaseId, setSelectedReleaseId] = useState(
    releases[0]?.id || ''
  );
  const [selectedTargetStore, setSelectedTargetStore] = useState<string>('ALL');
  const [inspectedDispatch, setInspectedDispatch] =
    useState<B2BDispatchLogEntry | null>(null);

  // Webhook simulator & feed state
  const [simEventType, setSimEventType] =
    useState<B2BWebhookEventType>('delivery.completed');
  const [simReleaseId, setSimReleaseId] = useState(releases[0]?.id || '');
  const [simStoreTarget, setSimStoreTarget] = useState<string>('ALL');
  const [simFailureReason, setSimFailureReason] = useState(
    'DSP ingestion rejected: audio checksum or cover dimensions mismatch.'
  );
  const [eventFilter, setEventFilter] = useState<'All' | B2BWebhookEventType>(
    'All'
  );
  const [expandedWebhookId, setExpandedWebhookId] = useState<string | null>(
    null
  );

  useEffect(() => {
    setRelayEndpointInput(b2bConfig.relayEndpointUrl);
    setWebhookCallbackInput(b2bConfig.webhookCallbackUrl);
  }, [b2bConfig.relayEndpointUrl, b2bConfig.webhookCallbackUrl]);

  useEffect(() => {
    if (releases.length > 0 && !releases.some((r) => r.id === selectedReleaseId)) {
      setSelectedReleaseId(releases[0].id);
    }
    if (releases.length > 0 && !releases.some((r) => r.id === simReleaseId)) {
      setSimReleaseId(releases[0].id);
    }
  }, [releases, selectedReleaseId, simReleaseId]);

  const selectedRelease = useMemo(
    () => releases.find((r) => r.id === selectedReleaseId) || null,
    [releases, selectedReleaseId]
  );

  const simRelease = useMemo(
    () => releases.find((r) => r.id === simReleaseId) || null,
    [releases, simReleaseId]
  );

  useEffect(() => {
    setSelectedTargetStore('ALL');
  }, [selectedReleaseId]);

  useEffect(() => {
    setSimStoreTarget('ALL');
  }, [simReleaseId]);

  const activePayloadText = useMemo(() => {
    if (inspectedDispatch) return inspectedDispatch.payloadJson;
    if (b2bDispatchLogs.length > 0) return b2bDispatchLogs[0].payloadJson;
    return '';
  }, [inspectedDispatch, b2bDispatchLogs]);

  const activeDispatchRecord = useMemo(() => {
    if (inspectedDispatch) {
      return (
        b2bDispatchLogs.find((d) => d.id === inspectedDispatch.id) ||
        inspectedDispatch
      );
    }
    return b2bDispatchLogs[0] || null;
  }, [inspectedDispatch, b2bDispatchLogs]);

  const handleCopyText = async (
    text: string,
    kind: 'webhook' | 'payload'
  ) => {
    try {
      await navigator.clipboard.writeText(text);
      if (kind === 'webhook') {
        setCopiedWebhook(true);
        setTimeout(() => setCopiedWebhook(false), 2000);
      } else {
        setCopiedPayload(true);
        setTimeout(() => setCopiedPayload(false), 2000);
      }
      addToast({
        title:
          kind === 'webhook'
            ? 'Webhook Callback URL Copied'
            : 'Dispatch JSON Payload Copied',
        variant: 'success',
      });
    } catch {
      addToast({
        title: 'Copy Failed',
        description: 'Select and copy the text manually.',
        variant: 'warning',
      });
    }
  };

  const handleSaveRelayUrls = (e: React.FormEvent) => {
    e.preventDefault();
    updateB2BConfig({
      relayEndpointUrl: relayEndpointInput,
      webhookCallbackUrl: webhookCallbackInput,
    });
  };

  const handleTestRelay = () => {
    if (!selectedRelease) return;
    const storeList: DSPName[] | undefined =
      selectedTargetStore === 'ALL' ? undefined : [selectedTargetStore];
    const created = triggerB2BRelayTest(selectedRelease.id, storeList);
    if (created) {
      setInspectedDispatch(created);
    }
  };

  const handleDownloadDdexXml = () => {
    if (!selectedRelease) return;
    const deliveries = getReleaseStoreDeliveries(selectedRelease, tickets);
    const xml = buildDdexErn43Xml(selectedRelease, deliveries);
    const blob = new Blob([xml], { type: 'application/xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${selectedRelease.slug || selectedRelease.id}-ddex-ern-4.3.xml`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    addToast({
      title: 'DDEX ERN 4.3 Package Exported',
      description: `Downloaded XML manifest for "${selectedRelease.title}".`,
      variant: 'success',
    });
  };

  const handleSimulateWebhook = (e: React.FormEvent) => {
    e.preventDefault();
    if (!simRelease) return;
    const targetStores: DSPName[] | undefined =
      simStoreTarget === 'ALL' ? undefined : [simStoreTarget];
    simulateB2BWebhookEvent({
      eventType: simEventType,
      releaseId: simRelease.id,
      targetStores,
      failureReason: simEventType === 'delivery.failed' ? simFailureReason : undefined,
    });
  };

  const filteredWebhookEvents = useMemo(() => {
    if (eventFilter === 'All') return b2bWebhookEvents;
    return b2bWebhookEvents.filter((ev) => ev.eventType === eventFilter);
  }, [b2bWebhookEvents, eventFilter]);

  const dispatchStatusClass = (status: B2BDispatchStatus) => {
    if (status === 'Delivered') {
      return 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300';
    }
    if (status === 'Sandbox Verified') {
      return 'border-[#007BFF]/45 bg-[#007BFF]/15 text-[#60A5FA]';
    }
    return 'border-amber-500/40 bg-amber-500/15 text-amber-300';
  };

  const webhookEventClass = (eventType: B2BWebhookEventType) => {
    if (eventType === 'delivery.completed') {
      return 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300';
    }
    if (eventType === 'delivery.failed') {
      return 'border-red-500/45 bg-red-500/15 text-red-300';
    }
    return 'border-amber-500/40 bg-amber-500/15 text-amber-300';
  };

  return (
    <div className="space-y-6">
      {/* Live Production Warning Banner */}
      {b2bConfig.environment === 'Live' && (
        <div
          role="alert"
          className="rounded-xl border border-amber-500/50 bg-amber-500/10 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-bold text-amber-200">
                Live Production Mode Active
              </p>
              <p className="text-xs text-amber-100/80 mt-0.5 leading-relaxed">
                Dispatches target live DSP ingestion pipelines via your backend
                relay. Verify server-side{' '}
                <span className="font-mono-tabular">B2B_API_BEARER_TOKEN</span>{' '}
                and{' '}
                <span className="font-mono-tabular">
                  B2B_WEBHOOK_SIGNING_SECRET
                </span>{' '}
                before queuing production releases.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => updateB2BConfig({ environment: 'Sandbox' })}
            className="px-3.5 py-2 rounded-lg border border-amber-400/50 bg-[#121418] text-xs font-semibold text-amber-200 hover:bg-amber-500/20 whitespace-nowrap shrink-0 cursor-pointer"
          >
            Return to Sandbox
          </button>
        </div>
      )}

      {/* Row 1: Adapter + Environment & Secure Backend Relay Config */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left: Provider Adapter & Environment Switcher */}
        <div className="xl:col-span-6 rounded-xl border border-[#2A303C] bg-[#1C2026] p-5 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-[#2A303C]">
            <div>
              <h2 className="text-base font-bold text-[#F8FAFC]">
                Provider Adapter &amp; Environment
              </h2>
              <p className="text-xs text-[#94A3B8] mt-1">
                Select your B2B distribution gateway adapter and active dispatch
                environment.
              </p>
            </div>

            {/* Sandbox vs Live Production Toggle */}
            <div
              role="group"
              aria-label="API Environment Switcher"
              className="inline-flex items-center p-1 rounded-lg border border-[#2A303C] bg-[#121418]"
            >
              <button
                type="button"
                onClick={() => updateB2BConfig({ environment: 'Sandbox' })}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  b2bConfig.environment === 'Sandbox'
                    ? 'bg-[#007BFF] text-[#F8FAFC]'
                    : 'text-[#94A3B8] hover:text-[#F8FAFC]'
                }`}
              >
                Sandbox (Test Mode)
              </button>
              <button
                type="button"
                onClick={() => updateB2BConfig({ environment: 'Live' })}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  b2bConfig.environment === 'Live'
                    ? 'bg-amber-500 text-[#121418]'
                    : 'text-[#94A3B8] hover:text-[#F8FAFC]'
                }`}
              >
                Live Production
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {PROVIDER_ADAPTERS.map((item) => {
              const active = b2bConfig.adapter === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => updateB2BConfig({ adapter: item.id })}
                  className={`text-left rounded-lg border p-3.5 transition-colors cursor-pointer ${
                    active
                      ? 'border-[#007BFF] bg-[#007BFF]/10'
                      : 'border-[#2A303C] bg-[#121418] hover:border-[#475569]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-xs font-bold text-[#F8FAFC]">
                      {item.id}
                    </span>
                    {active && (
                      <CheckCircle2 className="w-4 h-4 text-[#007BFF] shrink-0" />
                    )}
                  </div>
                  <p className="text-[11px] text-[#60A5FA] font-mono-tabular mt-1">
                    {item.protocol} · {item.authSummary}
                  </p>
                  <p className="text-[11px] text-[#94A3B8] mt-1.5 leading-relaxed">
                    {item.description}
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Right: Secure Backend Relay Configuration */}
        <form
          onSubmit={handleSaveRelayUrls}
          className="xl:col-span-6 rounded-xl border border-[#2A303C] bg-[#1C2026] p-5 sm:p-6 space-y-4"
        >
          <div className="flex items-start gap-3 pb-4 border-b border-[#2A303C]">
            <Server className="w-5 h-5 text-[#007BFF] shrink-0 mt-0.5" />
            <div>
              <h2 className="text-base font-bold text-[#F8FAFC]">
                Secure Backend Relay Configuration
              </h2>
              <p className="text-xs text-[#94A3B8] mt-1">
                Route dispatches and signed webhooks through your server-side
                API relay.
              </p>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
              Backend Relay Endpoint URL
            </label>
            <input
              type="url"
              required
              value={relayEndpointInput}
              onChange={(e) => setRelayEndpointInput(e.target.value)}
              placeholder="https://api.pbonefldistribution.com/v1/dispatch"
              className="w-full rounded-lg border border-[#2A303C] bg-[#121418] px-3.5 py-2.5 text-xs sm:text-sm text-[#F8FAFC] font-mono-tabular placeholder-[#64748B] focus:outline-none focus:border-[#007BFF]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
              Webhook Callback URL (Paste into {b2bConfig.adapter} Dashboard)
            </label>
            <div className="flex items-center gap-2">
              <input
                type="url"
                required
                value={webhookCallbackInput}
                onChange={(e) => setWebhookCallbackInput(e.target.value)}
                placeholder="https://api.pbonefldistribution.com/api/webhooks/b2b-dsp"
                className="flex-1 min-w-0 rounded-lg border border-[#2A303C] bg-[#121418] px-3.5 py-2.5 text-xs sm:text-sm text-[#F8FAFC] font-mono-tabular placeholder-[#64748B] focus:outline-none focus:border-[#007BFF]"
              />
              <button
                type="button"
                onClick={() => handleCopyText(webhookCallbackInput, 'webhook')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg border border-[#2A303C] bg-[#121418] hover:border-[#007BFF] text-xs font-semibold text-[#F8FAFC] whitespace-nowrap shrink-0 cursor-pointer"
              >
                {copiedWebhook ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5 text-[#007BFF]" />
                    <span>Copy URL</span>
                  </>
                )}
              </button>
            </div>
          </div>

          <div className="rounded-lg border border-[#2A303C] bg-[#121418] p-3.5 flex items-start gap-3">
            <Lock className="w-4 h-4 text-[#007BFF] shrink-0 mt-0.5" />
            <div className="text-xs text-[#CBD5E1] leading-relaxed">
              <p className="font-semibold text-[#F8FAFC]">
                Server-Side Credential Isolation Enforced
              </p>
              <p className="text-[#94A3B8] mt-1">
                Secret Bearer API tokens (
                <span className="font-mono-tabular text-[#CBD5E1]">
                  B2B_API_BEARER_TOKEN
                </span>
                ) and webhook HMAC signing secrets (
                <span className="font-mono-tabular text-[#CBD5E1]">
                  B2B_WEBHOOK_SIGNING_SECRET
                </span>
                ) are stored strictly in server environment variables and are
                never exposed or saved in browser storage.
              </p>
            </div>
          </div>

          <div className="pt-1 flex items-center justify-between gap-3">
            <span className="text-[11px] text-[#64748B] font-mono-tabular">
              {b2bConfig.updatedAt
                ? `Last saved: ${b2bConfig.updatedAt
                    .slice(0, 19)
                    .replace('T', ' ')}`
                : 'Default relay template active'}
            </span>
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-[#007BFF] hover:bg-[#0056D2] text-xs font-semibold text-[#F8FAFC] whitespace-nowrap cursor-pointer"
            >
              Save Relay Endpoints
            </button>
          </div>
        </form>
      </div>

      {/* Row 2: Connection & Payload Preview + Dispatch Log */}
      <div className="rounded-xl border border-[#2A303C] bg-[#1C2026] p-5 sm:p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-[#2A303C]">
          <div>
            <h2 className="text-base font-bold text-[#F8FAFC]">
              Connection &amp; Payload Preview
            </h2>
            <p className="text-xs text-[#94A3B8] mt-1">
              Build and inspect the exact JSON dispatch payload (metadata,
              ISRC/UPC, lossless audio &amp; cover art references, territories,
              AI provenance, and ℗/© lines) before live relay.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {b2bConfig.adapter === 'Manual DDEX ERN 4.3 Package Export' &&
              selectedRelease && (
                <button
                  type="button"
                  onClick={handleDownloadDdexXml}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#2A303C] bg-[#121418] hover:border-[#007BFF] text-xs font-semibold text-[#F8FAFC] cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5 text-[#007BFF]" />
                  <span>Download DDEX ERN 4.3 XML</span>
                </button>
              )}

            {(b2bDispatchLogs.length > 0 || b2bWebhookEvents.length > 0) && (
              <button
                type="button"
                onClick={clearB2BLogs}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#2A303C] bg-[#121418] hover:border-red-500/40 text-xs font-medium text-[#94A3B8] hover:text-red-300 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Clear Logs</span>
              </button>
            )}
          </div>
        </div>

        {releases.length === 0 ? (
          <div className="rounded-lg border border-[#2A303C] bg-[#121418] p-8 text-center">
            <FileCode className="w-8 h-8 text-[#64748B] mx-auto mb-2.5" />
            <p className="text-sm font-semibold text-[#F8FAFC]">
              No catalog releases available for payload inspection
            </p>
            <p className="text-xs text-[#94A3B8] mt-1">
              Once an artist submits a release in the Artist Dashboard, select it
              here to test the B2B relay and inspect the full JSON payload.
            </p>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
              <div className="md:col-span-5">
                <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                  Target Catalog Release
                </label>
                <select
                  value={selectedReleaseId}
                  onChange={(e) => setSelectedReleaseId(e.target.value)}
                  className="w-full rounded-lg border border-[#2A303C] bg-[#121418] px-3.5 py-2.5 text-xs sm:text-sm text-[#F8FAFC] focus:outline-none focus:border-[#007BFF]"
                >
                  {releases.map((rel) => (
                    <option key={rel.id} value={rel.id}>
                      {rel.title} — {rel.primaryArtist} (UPC:{' '}
                      {rel.upc || 'Unassigned'})
                    </option>
                  ))}
                </select>
              </div>

              <div className="md:col-span-4">
                <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                  DSP Target Scope
                </label>
                <select
                  value={selectedTargetStore}
                  onChange={(e) => setSelectedTargetStore(e.target.value)}
                  className="w-full rounded-lg border border-[#2A303C] bg-[#121418] px-3.5 py-2.5 text-xs sm:text-sm text-[#F8FAFC] focus:outline-none focus:border-[#007BFF]"
                >
                  <option value="ALL">
                    All Selected DSPs ({selectedRelease?.stores.length || 0})
                  </option>
                  {(selectedRelease?.stores || []).map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>

              <div className="md:col-span-3">
                <button
                  type="button"
                  onClick={handleTestRelay}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#007BFF] hover:bg-[#0056D2] text-xs sm:text-sm font-semibold text-[#F8FAFC] whitespace-nowrap cursor-pointer"
                >
                  <Send className="w-4 h-4 shrink-0" />
                  <span>Test Relay &amp; Inspect Payload</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
              {/* Payload JSON Inspector */}
              <div className="xl:col-span-7 rounded-lg border border-[#2A303C] bg-[#121418] overflow-hidden">
                <div className="px-4 py-3 border-b border-[#2A303C] flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-semibold text-[#F8FAFC]">
                    <Code2 className="w-4 h-4 text-[#007BFF]" />
                    <span>JSON Dispatch Payload Inspector</span>
                    {activeDispatchRecord && (
                      <span className="text-[11px] font-mono-tabular text-[#94A3B8]">
                        · {activeDispatchRecord.batchId}
                      </span>
                    )}
                  </div>

                  {activePayloadText && (
                    <button
                      type="button"
                      onClick={() =>
                        handleCopyText(activePayloadText, 'payload')
                      }
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded border border-[#2A303C] bg-[#1C2026] hover:border-[#007BFF] text-[11px] font-medium text-[#CBD5E1] cursor-pointer"
                    >
                      {copiedPayload ? (
                        <>
                          <Check className="w-3 h-3 text-emerald-400" />
                          <span>Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3 h-3 text-[#007BFF]" />
                          <span>Copy JSON</span>
                        </>
                      )}
                    </button>
                  )}
                </div>

                {activePayloadText ? (
                  <pre className="p-4 text-[11px] leading-relaxed font-mono-tabular text-[#CBD5E1] overflow-x-auto max-h-[380px] overflow-y-auto">
                    {activePayloadText}
                  </pre>
                ) : (
                  <div className="p-8 text-center text-xs text-[#94A3B8]">
                    Click <span className="font-semibold text-[#F8FAFC]">Test Relay &amp; Inspect Payload</span> to generate and verify the live dispatch manifest.
                  </div>
                )}
              </div>

              {/* Dispatch Status Log */}
              <div className="xl:col-span-5 rounded-lg border border-[#2A303C] bg-[#121418] overflow-hidden">
                <div className="px-4 py-3 border-b border-[#2A303C] flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#F8FAFC]">
                    Relay Dispatch Log ({b2bDispatchLogs.length})
                  </span>
                  <span className="text-[11px] text-[#94A3B8] font-mono-tabular">
                    {b2bConfig.environment === 'Live' ? 'LIVE' : 'SANDBOX'}
                  </span>
                </div>

                {b2bDispatchLogs.length === 0 ? (
                  <div className="p-8 text-center text-xs text-[#94A3B8]">
                    No relay tests or dispatches logged yet.
                  </div>
                ) : (
                  <div className="divide-y divide-[#2A303C] max-h-[380px] overflow-y-auto">
                    {b2bDispatchLogs.map((log) => {
                      const isInspected = activeDispatchRecord?.id === log.id;
                      return (
                        <div
                          key={log.id}
                          className={`p-3.5 space-y-2 transition-colors ${
                            isInspected ? 'bg-[#007BFF]/5' : ''
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <p className="text-xs font-semibold text-[#F8FAFC] truncate">
                                {log.releaseTitle}
                              </p>
                              <p className="text-[11px] text-[#94A3B8] font-mono-tabular truncate">
                                {log.batchId} · {log.storeCount} DSPs ·{' '}
                                {log.environment}
                              </p>
                            </div>
                            <span
                              className={`inline-flex px-2 py-0.5 rounded border text-[11px] font-semibold whitespace-nowrap shrink-0 ${dispatchStatusClass(
                                log.status
                              )}`}
                            >
                              {log.status}
                            </span>
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                            <span className="text-[#64748B] truncate">
                              {log.adapter} ·{' '}
                              <span className="font-mono-tabular">
                                {log.createdAt.slice(0, 19).replace('T', ' ')}
                              </span>
                            </span>

                            <div className="flex items-center gap-2 shrink-0">
                              <button
                                type="button"
                                onClick={() => setInspectedDispatch(log)}
                                className="text-[#60A5FA] hover:underline font-medium cursor-pointer"
                              >
                                Inspect
                              </button>
                              {log.status !== 'Delivered' && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    updateB2BDispatchStatus(log.id, 'Delivered')
                                  }
                                  className="text-emerald-300 hover:underline font-medium cursor-pointer"
                                >
                                  Mark Delivered
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </>
        )}
      </div>

      {/* Row 3: Webhook Event Simulator & Delivery Status Sync Feed */}
      <div className="rounded-xl border border-[#2A303C] bg-[#1C2026] p-5 sm:p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-[#2A303C]">
          <div className="flex items-start gap-3">
            <Webhook className="w-5 h-5 text-[#007BFF] shrink-0 mt-0.5" />
            <div>
              <h2 className="text-base font-bold text-[#F8FAFC]">
                Webhook Event Feed &amp; Delivery Status Sync
              </h2>
              <p className="text-xs text-[#94A3B8] mt-1">
                Simulate incoming DSP lifecycle webhooks in Sandbox mode or
                monitor verified delivery callbacks synced to release store
                statuses.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                'All',
                'delivery.completed',
                'delivery.failed',
                'takedown.completed',
              ] as const
            ).map((ev) => (
              <button
                key={ev}
                type="button"
                onClick={() => setEventFilter(ev)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                  eventFilter === ev
                    ? 'bg-[#007BFF] text-[#F8FAFC]'
                    : 'bg-[#121418] text-[#94A3B8] border border-[#2A303C] hover:text-[#F8FAFC]'
                }`}
              >
                {ev}
              </button>
            ))}
          </div>
        </div>

        {/* Sandbox Incoming Webhook Simulator */}
        <form
          onSubmit={handleSimulateWebhook}
          className="rounded-lg border border-[#2A303C] bg-[#121418] p-4 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#007BFF]" />
              <span className="text-xs font-bold text-[#F8FAFC]">
                Incoming Webhook Simulator ({b2bConfig.environment} Mode)
              </span>
            </div>
            <span className="text-[11px] text-[#94A3B8]">
              Updates per-store delivery records directly on the selected release
            </span>
          </div>

          {releases.length === 0 ? (
            <p className="text-xs text-[#94A3B8]">
              Submit a release in the Artist Dashboard to simulate incoming
              DSP delivery webhooks.
            </p>
          ) : (
            <>
              <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
                <div className="md:col-span-3">
                  <label className="block text-[11px] font-medium text-[#94A3B8] mb-1">
                    Webhook Event Type
                  </label>
                  <select
                    value={simEventType}
                    onChange={(e) =>
                      setSimEventType(e.target.value as B2BWebhookEventType)
                    }
                    className="w-full rounded-lg border border-[#2A303C] bg-[#1C2026] px-3 py-2 text-xs text-[#F8FAFC] font-mono-tabular focus:outline-none focus:border-[#007BFF]"
                  >
                    {WEBHOOK_EVENT_TYPES.map((evt) => (
                      <option key={evt.id} value={evt.id}>
                        {evt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="md:col-span-4">
                  <label className="block text-[11px] font-medium text-[#94A3B8] mb-1">
                    Release
                  </label>
                  <select
                    value={simReleaseId}
                    onChange={(e) => setSimReleaseId(e.target.value)}
                    className="w-full rounded-lg border border-[#2A303C] bg-[#1C2026] px-3 py-2 text-xs text-[#F8FAFC] focus:outline-none focus:border-[#007BFF]"
                  >
                    {releases.map((rel) => (
                      <option key={rel.id} value={rel.id}>
                        {rel.title} — {rel.primaryArtist}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="md:col-span-3">
                  <label className="block text-[11px] font-medium text-[#94A3B8] mb-1">
                    Affected Store(s)
                  </label>
                  <select
                    value={simStoreTarget}
                    onChange={(e) => setSimStoreTarget(e.target.value)}
                    className="w-full rounded-lg border border-[#2A303C] bg-[#1C2026] px-3 py-2 text-xs text-[#F8FAFC] focus:outline-none focus:border-[#007BFF]"
                  >
                    <option value="ALL">
                      All Release Stores ({simRelease?.stores.length || 0})
                    </option>
                    {(simRelease?.stores || []).map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="md:col-span-2">
                  <button
                    type="submit"
                    disabled={b2bConfig.environment !== 'Sandbox'}
                    className="w-full inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#007BFF] hover:bg-[#0056D2] disabled:opacity-45 disabled:cursor-not-allowed text-xs font-semibold text-[#F8FAFC] whitespace-nowrap cursor-pointer"
                  >
                    <Play className="w-3.5 h-3.5" />
                    <span>Simulate Event</span>
                  </button>
                </div>
              </div>

              {simEventType === 'delivery.failed' && (
                <div>
                  <label className="block text-[11px] font-medium text-[#94A3B8] mb-1">
                    DSP Rejection / Failure Reason
                  </label>
                  <input
                    type="text"
                    value={simFailureReason}
                    onChange={(e) => setSimFailureReason(e.target.value)}
                    placeholder="Enter DSP ingestion failure reason..."
                    className="w-full rounded-lg border border-[#2A303C] bg-[#1C2026] px-3 py-2 text-xs text-[#F8FAFC] placeholder-[#64748B] focus:outline-none focus:border-[#007BFF]"
                  />
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                <p className="text-[#94A3B8]">
                  Selected callback effect:{' '}
                  <span className="font-mono-tabular text-[#CBD5E1]">
                    {
                      WEBHOOK_EVENT_TYPES.find((evt) => evt.id === simEventType)
                        ?.targetStatusLabel
                    }
                  </span>
                </p>
                {b2bConfig.environment !== 'Sandbox' && (
                  <button
                    type="button"
                    onClick={() => updateB2BConfig({ environment: 'Sandbox' })}
                    className="font-semibold text-amber-300 hover:underline cursor-pointer"
                  >
                    Switch to Sandbox (Test Mode) to run webhook simulations
                  </button>
                )}
              </div>
            </>
          )}
        </form>

        {/* Webhook Event Feed */}
        {filteredWebhookEvents.length === 0 ? (
          <div className="rounded-lg border border-[#2A303C] bg-[#121418] p-10 text-center">
            <Webhook className="w-9 h-9 text-[#64748B] mx-auto mb-2.5" />
            <p className="text-sm font-semibold text-[#F8FAFC]">
              No webhook events recorded yet
            </p>
            <p className="text-xs text-[#94A3B8] mt-1 max-w-lg mx-auto">
              Incoming <span className="font-mono-tabular">delivery.completed</span>,{' '}
              <span className="font-mono-tabular">delivery.failed</span>, and{' '}
              <span className="font-mono-tabular">takedown.completed</span>{' '}
              events from your provider callback or Sandbox simulator will appear
              here.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {filteredWebhookEvents.map((ev) => {
              const isExpanded = expandedWebhookId === ev.id;
              return (
                <div
                  key={ev.id}
                  className="rounded-lg border border-[#2A303C] bg-[#121418] p-4 space-y-3"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[11px] font-mono-tabular font-semibold ${webhookEventClass(
                            ev.eventType
                          )}`}
                        >
                          {ev.eventType === 'delivery.completed' ? (
                            <CheckCircle2 className="w-3 h-3" />
                          ) : ev.eventType === 'delivery.failed' ? (
                            <XCircle className="w-3 h-3" />
                          ) : (
                            <AlertTriangle className="w-3 h-3" />
                          )}
                          {ev.eventType}
                        </span>
                        <span
                          className={`inline-flex px-2 py-0.5 rounded border text-[11px] font-semibold ${getStoreDeliveryStatusStyle(
                            ev.syncedStoreStatus
                          )}`}
                        >
                          Store Status: {ev.syncedStoreStatus}
                        </span>
                        <span className="text-[11px] text-[#94A3B8] font-mono-tabular">
                          {ev.environment} · {ev.batchId}
                        </span>
                      </div>

                      <p className="text-xs font-semibold text-[#F8FAFC]">
                        {ev.releaseTitle}{' '}
                        <span className="text-[#94A3B8] font-normal font-mono-tabular">
                          (UPC: {ev.upc})
                        </span>
                      </p>
                      <p className="text-xs text-[#CBD5E1]">{ev.summary}</p>
                    </div>

                    <div className="flex flex-col items-end gap-1.5 shrink-0">
                      <span className="text-[11px] text-[#94A3B8] font-mono-tabular">
                        {ev.receivedAt.slice(0, 19).replace('T', ' ')}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedWebhookId(isExpanded ? null : ev.id)
                        }
                        className="text-[11px] font-semibold text-[#60A5FA] hover:underline cursor-pointer"
                      >
                        {isExpanded ? 'Hide Raw Payload' : 'Inspect Webhook JSON'}
                      </button>
                    </div>
                  </div>

                  {isExpanded && (
                    <div className="pt-2 border-t border-[#2A303C] space-y-2">
                      <p className="text-[11px] text-[#94A3B8] font-mono-tabular">
                        X-PBONEFL-Signature: {ev.signatureHeader}
                      </p>
                      <pre className="rounded border border-[#2A303C] bg-[#1C2026] p-3 text-[11px] font-mono-tabular text-[#CBD5E1] overflow-x-auto">
                        {ev.rawPayloadJson}
                      </pre>
                    </div>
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
