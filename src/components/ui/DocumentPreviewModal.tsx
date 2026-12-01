'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  X,
  FileText,
  Download,
  ChevronLeft,
  ChevronRight,
  Image as ImageIcon,
  FileSpreadsheet,
  CheckCircle2,
} from 'lucide-react';
import type { AttachedDocument } from '@/components/ui/DocumentUploadField';

export interface OpenDocumentPreviewPayload {
  url?: string | null;
  name?: string;
  subtitle?: string;
  documents?: AttachedDocument[];
  initialIndex?: number;
}

function convertDataUrlToBlobUrl(url: string): { blobUrl: string; revoke: boolean; mime: string } {
  if (!url.startsWith('data:')) {
    return { blobUrl: url, revoke: false, mime: '' };
  }
  try {
    const parts = url.split(',');
    const mimeMatch = parts[0].match(/:(.*?);/);
    const mime = mimeMatch ? mimeMatch[1] : 'application/pdf';
    const bstr = atob(parts[1] || '');
    let n = bstr.length;
    const u8arr = new Uint8Array(n);
    while (n--) {
      u8arr[n] = bstr.charCodeAt(n);
    }
    const blob = new Blob([u8arr], { type: mime });
    return { blobUrl: URL.createObjectURL(blob), revoke: true, mime };
  } catch {
    return { blobUrl: url, revoke: false, mime: '' };
  }
}

export default function DocumentPreviewModal() {
  const [payload, setPayload] = useState<OpenDocumentPreviewPayload | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [resolvedUrl, setResolvedUrl] = useState<string>('');
  const [resolvedMime, setResolvedMime] = useState<string>('');

  useEffect(() => {
    const handleOpen = (e: Event) => {
      const detail = (e as CustomEvent<OpenDocumentPreviewPayload>).detail;
      if (!detail) return;
      setPayload(detail);
      setActiveIndex(typeof detail.initialIndex === 'number' ? detail.initialIndex : 0);
    };
    window.addEventListener('samko:open-document-preview', handleOpen);
    return () => window.removeEventListener('samko:open-document-preview', handleOpen);
  }, []);

  useEffect(() => {
    if (!payload) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPayload(null);
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [payload]);

  const docs: AttachedDocument[] = useMemo(() => {
    if (!payload) return [];
    if (Array.isArray(payload.documents) && payload.documents.length > 0) {
      return payload.documents;
    }
    return [
      {
        name: payload.name || 'Document',
        url: payload.url || null,
      },
    ];
  }, [payload]);

  const safeIndex = activeIndex >= 0 && activeIndex < docs.length ? activeIndex : 0;
  const activeDoc = docs[safeIndex] || { name: 'Document', url: null };
  const rawUrl = activeDoc.url || '';

  useEffect(() => {
    if (!payload) {
      setResolvedUrl('');
      setResolvedMime('');
      return;
    }
    if (!rawUrl || rawUrl === '#') {
      setResolvedUrl('');
      setResolvedMime('');
      return;
    }
    const { blobUrl, revoke, mime } = convertDataUrlToBlobUrl(rawUrl);
    setResolvedUrl(blobUrl);
    setResolvedMime(mime);
    return () => {
      if (revoke) {
        try {
          URL.revokeObjectURL(blobUrl);
        } catch {}
      }
    };
  }, [payload, rawUrl]);

  if (!payload) return null;

  const lowerName = (activeDoc.name || '').toLowerCase();
  const lowerUrl = rawUrl.toLowerCase();
  const isImage =
    resolvedMime.startsWith('image/') ||
    lowerUrl.startsWith('data:image/') ||
    /\.(png|jpe?g|webp|gif|svg|bmp)$/i.test(lowerName) ||
    /\.(png|jpe?g|webp|gif|svg|bmp)(\?|$)/i.test(lowerUrl);

  const isPdf =
    resolvedMime === 'application/pdf' ||
    lowerUrl.startsWith('data:application/pdf') ||
    /\.pdf$/i.test(lowerName) ||
    /\.pdf(\?|$)/i.test(lowerUrl) ||
    (rawUrl.startsWith('blob:') && !isImage);

  const isTextOrHtml =
    resolvedMime.startsWith('text/') ||
    /\.(txt|csv|html?)$/i.test(lowerName);

  const canRenderIframe = Boolean(resolvedUrl) && (isPdf || isTextOrHtml);

  const handleDownload = () => {
    const target = resolvedUrl || rawUrl;
    if (!target) return;
    const link = document.createElement('a');
    link.href = target;
    link.download = activeDoc.name || 'document';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div
      className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-150"
      onClick={() => setPayload(null)}
    >
      <div
        className="w-full max-w-4xl max-h-[90vh] flex flex-col rounded-2xl border border-border-strong overflow-hidden shadow-2xl"
        style={{ background: 'var(--card)', borderColor: 'var(--border-strong)' }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div
          className="flex items-center justify-between gap-3 px-5 py-3.5 border-b border-border flex-shrink-0"
          style={{ background: 'var(--surface2)' }}
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl flex items-center justify-center bg-amber-500/15 text-amber-400 border border-amber-500/25 flex-shrink-0">
              {isImage ? <ImageIcon size={17} /> : <FileText size={17} />}
            </div>
            <div className="min-w-0">
              <h3 className="font-head font-bold text-sm sm:text-base text-foreground truncate" title={activeDoc.name}>
                {activeDoc.name}
              </h3>
              <p className="text-[11px] text-muted-foreground truncate">
                {payload.subtitle ? `${payload.subtitle} · ` : ''}
                {activeDoc.size ? `${activeDoc.size} · ` : ''}
                {docs.length > 1 ? `File ${safeIndex + 1} of ${docs.length}` : 'Document Preview'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-shrink-0">
            {docs.length > 1 && (
              <div className="flex items-center gap-1 mr-1">
                <button
                  type="button"
                  onClick={() => setActiveIndex((prev) => (prev - 1 + docs.length) % docs.length)}
                  className="p-1.5 rounded-lg border border-border hover:border-primary text-muted-foreground hover:text-foreground cursor-pointer transition-colors"
                  style={{ background: 'var(--surface)' }}
                  title="Previous file"
                >
                  <ChevronLeft size={14} />
                </button>
                <button
                  type="button"
                  onClick={() => setActiveIndex((prev) => (prev + 1) % docs.length)}
                  className="p-1.5 rounded-lg border border-border hover:border-primary text-muted-foreground hover:text-foreground cursor-pointer transition-colors"
                  style={{ background: 'var(--surface)' }}
                  title="Next file"
                >
                  <ChevronRight size={14} />
                </button>
              </div>
            )}

            {(resolvedUrl || rawUrl) && (
              <button
                type="button"
                onClick={handleDownload}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-border hover:border-primary text-xs font-semibold text-foreground hover:text-primary cursor-pointer transition-colors"
                style={{ background: 'var(--surface)' }}
                title="Download file"
              >
                <Download size={13} />
                <span>Download</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setPayload(null)}
              className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-white/10 transition-colors cursor-pointer"
              title="Close preview"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Multi-file switcher bar */}
        {docs.length > 1 && (
          <div
            className="flex items-center gap-1.5 px-5 py-2 border-b border-border overflow-x-auto flex-shrink-0"
            style={{ background: 'var(--surface)' }}
          >
            {docs.map((d, idx) => (
              <button
                key={d.id || `${d.name}-${idx}`}
                type="button"
                onClick={() => setActiveIndex(idx)}
                className={`px-2.5 py-1 rounded-md text-xs font-semibold truncate max-w-[200px] cursor-pointer transition-colors flex-shrink-0 ${
                  idx === safeIndex
                    ? 'bg-primary text-black'
                    : 'bg-surface2 border border-border text-muted-foreground hover:text-foreground'
                }`}
                title={d.name}
              >
                {d.name}
              </button>
            ))}
          </div>
        )}

        {/* Body */}
        <div className="flex-1 min-h-[340px] max-h-[70vh] overflow-auto bg-zinc-950 flex items-center justify-center p-4">
          {isImage && resolvedUrl ? (
            <img
              src={resolvedUrl}
              alt={activeDoc.name}
              className="max-h-[64vh] max-w-full object-contain rounded-lg shadow-2xl"
            />
          ) : canRenderIframe ? (
            <iframe
              src={isPdf ? `${resolvedUrl}#toolbar=1` : resolvedUrl}
              title={activeDoc.name}
              className="w-full h-[64vh] rounded-lg border border-border/40 bg-white"
            />
          ) : (
            <div
              className="w-full max-w-md rounded-2xl border border-border p-6 text-center space-y-3"
              style={{ background: 'var(--surface2)' }}
            >
              <div className="w-12 h-12 rounded-2xl mx-auto flex items-center justify-center bg-amber-500/15 text-amber-400 border border-amber-500/25">
                {/\.(xlsx?|csv)$/i.test(lowerName) ? <FileSpreadsheet size={24} /> : <FileText size={24} />}
              </div>
              <div>
                <h4 className="font-head font-bold text-sm text-foreground break-words">
                  {activeDoc.name}
                </h4>
                {activeDoc.size && (
                  <p className="text-[11px] font-mono text-muted-foreground mt-1">{activeDoc.size}</p>
                )}
              </div>
              <p className="text-xs text-muted-foreground leading-relaxed">
                {rawUrl
                  ? 'Inline preview is unavailable for this file format. Click Download to save and open a copy.'
                  : 'Samko Central System Document Record — Active Verified Reference.'}
              </p>
              <div className="inline-flex items-center gap-1.5 text-[11px] text-emerald-400 font-medium">
                <CheckCircle2 size={12} /> Verified Record
              </div>
              {rawUrl && (
                <div className="pt-2">
                  <button
                    type="button"
                    onClick={handleDownload}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold cursor-pointer"
                    style={{ background: 'var(--primary)', color: '#000' }}
                  >
                    <Download size={13} /> Download File
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div
          className="flex items-center justify-end gap-2 px-5 py-3 border-t border-border flex-shrink-0"
          style={{ background: 'var(--surface2)' }}
        >
          <button
            type="button"
            onClick={() => setPayload(null)}
            className="px-4 py-1.5 rounded-lg text-xs font-semibold border border-border hover:bg-surface cursor-pointer transition-colors"
            style={{ background: 'var(--surface)', color: 'var(--text2)' }}
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
