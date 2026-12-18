import React, { useMemo, useState } from 'react';
import {
  Check,
  Code2,
  Copy,
  Download,
  FileJson,
  ShieldCheck,
  X,
} from 'lucide-react';
import { Release, ReleaseTicket } from '../types';
import {
  buildDdexErn43Xml,
  buildReleaseDeliveryManifest,
  evaluateReleasePreflightQC,
  getReleaseStoreDeliveries,
} from '../utils/dspDelivery';

interface DeliveryPayloadModalProps {
  release: Release | null;
  allReleases?: Release[];
  tickets: ReleaseTicket[];
  onClose: () => void;
  onCopied?: (format: string) => void;
}

export const DeliveryPayloadModal: React.FC<DeliveryPayloadModalProps> = ({
  release,
  allReleases = [],
  tickets,
  onClose,
  onCopied,
}) => {
  const [activeFormat, setActiveFormat] = useState<'xml' | 'json'>('xml');
  const [copied, setCopied] = useState(false);

  const computed = useMemo(() => {
    if (!release) return null;
    const qc = evaluateReleasePreflightQC(release, allReleases);
    const storeDeliveries = getReleaseStoreDeliveries(release, tickets);
    const manifestObj = buildReleaseDeliveryManifest(
      release,
      qc,
      storeDeliveries
    );
    const jsonText = JSON.stringify(manifestObj, null, 2);
    const xmlText = buildDdexErn43Xml(release, storeDeliveries);
    return { qc, jsonText, xmlText };
  }, [release, allReleases, tickets]);

  if (!release || !computed) return null;

  const activePayload =
    activeFormat === 'xml' ? computed.xmlText : computed.jsonText;

  const handleCopy = async () => {
    try {
      await navigator.clipboard?.writeText(activePayload);
    } catch {
      // Clipboard fallback ignored
    }
    setCopied(true);
    onCopied?.(activeFormat === 'xml' ? 'DDEX ERN 4.3 XML' : 'Manifest JSON');
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownload = (format: 'xml' | 'json') => {
    const content = format === 'xml' ? computed.xmlText : computed.jsonText;
    const mimeType =
      format === 'xml' ? 'application/xml;charset=utf-8' : 'application/json;charset=utf-8';
    const fileName =
      format === 'xml'
        ? `${release.slug || release.id}-ddex-ern-4.3.xml`
        : `${release.slug || release.id}-delivery-manifest.json`;

    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = fileName;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    URL.revokeObjectURL(url);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="delivery-payload-modal-title"
    >
      <div className="w-full max-w-4xl rounded-xl border border-[#2A303C] bg-[#1C2026] overflow-hidden my-6 flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="px-6 py-4 border-b border-[#2A303C] flex items-center justify-between gap-4 shrink-0">
          <div className="min-w-0">
            <h2
              id="delivery-payload-modal-title"
              className="text-base sm:text-lg font-bold text-[#F8FAFC] truncate"
            >
              Delivery Payload &amp; Manifest Inspector — {release.title}
            </h2>
            <p className="text-xs text-[#94A3B8] mt-0.5 truncate font-mono-tabular">
              {release.primaryArtist} · UPC {release.upc || 'Unassigned'} ·{' '}
              {release.stores.length} Store(s)
              {release.lastDeliveryBatchId
                ? ` · Batch ${release.lastDeliveryBatchId}`
                : ''}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close payload inspector"
            className="p-2 rounded-lg text-[#94A3B8] hover:text-[#F8FAFC] hover:bg-[#121418] cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Standard Notice & Toolbar */}
        <div className="px-6 py-3.5 border-b border-[#2A303C] bg-[#121418] flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-1 p-1 rounded-lg border border-[#2A303C] bg-[#1C2026]">
            <button
              type="button"
              onClick={() => setActiveFormat('xml')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeFormat === 'xml'
                  ? 'bg-[#007BFF] text-[#F8FAFC]'
                  : 'text-[#94A3B8] hover:text-[#F8FAFC]'
              }`}
            >
              <Code2 className="w-3.5 h-3.5" />
              <span>DDEX ERN 4.3 XML Preview</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveFormat('json')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeFormat === 'json'
                  ? 'bg-[#007BFF] text-[#F8FAFC]'
                  : 'text-[#94A3B8] hover:text-[#F8FAFC]'
              }`}
            >
              <FileJson className="w-3.5 h-3.5" />
              <span>Release Delivery Manifest (JSON)</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#2A303C] bg-[#1C2026] hover:border-[#007BFF] text-xs font-semibold text-[#F8FAFC] whitespace-nowrap shrink-0 cursor-pointer"
            >
              {copied ? (
                <Check className="w-3.5 h-3.5 text-emerald-400" />
              ) : (
                <Copy className="w-3.5 h-3.5 text-[#60A5FA]" />
              )}
              <span>{copied ? 'Payload Copied' : 'Copy Payload'}</span>
            </button>
            <button
              type="button"
              onClick={() => handleDownload('json')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#2A303C] bg-[#1C2026] hover:border-[#007BFF] text-xs font-semibold text-[#F8FAFC] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-[#60A5FA]" />
              <span>Download JSON</span>
            </button>
            <button
              type="button"
              onClick={() => handleDownload('xml')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#007BFF] hover:bg-[#0056D2] text-xs font-semibold text-[#F8FAFC] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download XML</span>
            </button>
          </div>
        </div>

        {/* Format Label Banner */}
        <div className="px-6 py-2.5 border-b border-[#2A303C] bg-[#1C2026] flex flex-wrap items-center justify-between gap-2 text-[11px] shrink-0">
          <div className="flex items-center gap-2 text-[#CBD5E1]">
            <ShieldCheck className="w-3.5 h-3.5 text-[#007BFF] shrink-0" />
            <span>
              {activeFormat === 'xml'
                ? 'Structured DDEX ERN 4.3-style XML delivery preview & export format for DSP / aggregator ingestion.'
                : 'Structured JSON Release Delivery Manifest including UPC, ISRCs, credits, splits, profile mapping, and store targets.'}
            </span>
          </div>
          <span
            className={`px-2 py-0.5 rounded border text-[10px] font-semibold whitespace-nowrap ${
              computed.qc.qcReady
                ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                : 'border-amber-500/40 bg-amber-500/15 text-amber-300'
            }`}
          >
            {computed.qc.qcReady
              ? `QC Ready (${computed.qc.passedCount}/${computed.qc.totalCount})`
              : `Needs Attention (${computed.qc.passedCount}/${computed.qc.totalCount})`}
          </span>
        </div>

        {/* Code Body */}
        <div className="flex-1 overflow-auto p-6 bg-[#121418]">
          <pre className="text-xs leading-relaxed text-[#CBD5E1] font-mono-tabular whitespace-pre overflow-x-auto">
            {activePayload}
          </pre>
        </div>
      </div>
    </div>
  );
};
