'use client';

import React, { useRef, useState } from 'react';
import { UploadCloud, FileText, Eye, Trash2, RefreshCw, CheckCircle2, Plus } from 'lucide-react';
import ConfirmDeleteModal from '@/components/modals/ConfirmDeleteModal';

/**
 * Opens any document or attached document list inside the in-app DocumentPreviewModal
 * dialog box on the same page instead of opening a new browser tab.
 */
export function openDocumentPreview(options: {
  url?: string | null;
  name?: string;
  subtitle?: string;
  documents?: AttachedDocument[];
  initialIndex?: number;
}) {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent('samko:open-document-preview', { detail: options }));
}

/**
 * Opens a document inside the in-app DocumentPreviewModal dialog box (same tab).
 * Preserved export name for backwards compatibility with existing callers.
 */
export function openDocumentInNewTab(url?: string | null, name: string = 'Document') {
  openDocumentPreview({ url, name });
}

export interface AttachedDocument {
  id?: string;
  name: string;
  url?: string | null;
  size?: string | null;
  type?: string;
  uploadedAt?: string;
}

/**
 * Normalizes single-document and multi-document fields on any record into a deduplicated list.
 */
export function getRecordDocuments(record: any): AttachedDocument[] {
  if (!record) return [];
  const docs: AttachedDocument[] = [];
  const seen = new Set<string>();

  const pushDoc = (doc?: Partial<AttachedDocument> | null) => {
    if (!doc) return;
    const rawName = typeof doc.name === 'string' ? doc.name.trim() : '';
    const rawUrl = typeof doc.url === 'string' ? doc.url.trim() : '';
    if (!rawName && !rawUrl) return;
    const name = rawName || rawUrl.split('/').pop() || 'Attached Document';
    const key = `${name.toLowerCase()}::${rawUrl}`;
    if (seen.has(key)) return;
    seen.add(key);
    docs.push({
      id: doc.id,
      name,
      url: doc.url ?? null,
      size: doc.size ?? null,
      type: doc.type,
      uploadedAt: doc.uploadedAt,
    });
  };

  if (Array.isArray(record.documents)) {
    record.documents.forEach((d: any) => {
      if (typeof d === 'string') {
        pushDoc({ name: d });
      } else if (d && typeof d === 'object') {
        pushDoc({
          id: d.id,
          name: d.name || d.documentName || d.fileName || d.title,
          url: d.url || d.documentUrl || d.fileUrl,
          size: d.size || d.documentSize || d.fileSize,
          type: d.type,
          uploadedAt: d.uploadedAt,
        });
      }
    });
  }

  const primaryName =
    record.documentName ||
    record.document ||
    record.certificateName ||
    record.billDocument ||
    record.fileName;
  const primaryUrl =
    record.documentUrl ||
    record.certificateUrl ||
    record.billDocumentUrl ||
    record.fileUrl;
  const primarySize = record.documentSize || record.fileSize;

  if (primaryName || primaryUrl) {
    pushDoc({
      name: typeof primaryName === 'string' ? primaryName : undefined,
      url: typeof primaryUrl === 'string' ? primaryUrl : null,
      size: typeof primarySize === 'string' ? primarySize : null,
    });
  }

  return docs;
}

function compressImageDataUrl(dataUrl: string, mimeType: string): Promise<string> {
  return new Promise((resolve) => {
    if (typeof window === 'undefined' || !mimeType.startsWith('image/') || mimeType.includes('svg') || mimeType.includes('gif')) {
      resolve(dataUrl);
      return;
    }
    const img = new Image();
    img.onload = () => {
      try {
        const maxDim = 1600;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          const ratio = Math.min(maxDim / width, maxDim / height);
          width = Math.round(width * ratio);
          height = Math.round(height * ratio);
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(dataUrl);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const compressed = canvas.toDataURL('image/jpeg', 0.8);
        resolve(compressed.length < dataUrl.length ? compressed : dataUrl);
      } catch {
        resolve(dataUrl);
      }
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
}

function readFileAsAttachedDoc(file: File): Promise<{ doc: AttachedDocument; file: File }> {
  return new Promise((resolve) => {
    const reader = new FileReader();
    const size = file.size >= 1024 * 1024
      ? `${(file.size / (1024 * 1024)).toFixed(2)} MB`
      : `${Math.max(1, Math.round(file.size / 1024))} KB`;

    reader.onload = async (event) => {
      const rawDataUrl = (event.target?.result as string) || URL.createObjectURL(file);
      const dataUrl =
        file.type.startsWith('image/') && file.size > 150 * 1024
          ? await compressImageDataUrl(rawDataUrl, file.type)
          : rawDataUrl;
      resolve({
        doc: {
          id: `doc-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          name: file.name,
          url: dataUrl,
          size,
          type: file.type,
          uploadedAt: new Date().toISOString().split('T')[0],
        },
        file,
      });
    };

    reader.onerror = () => {
      resolve({
        doc: {
          id: `doc-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          name: file.name,
          url: URL.createObjectURL(file),
          size,
          type: file.type,
          uploadedAt: new Date().toISOString().split('T')[0],
        },
        file,
      });
    };

    reader.readAsDataURL(file);
  });
}

export interface DocumentUploadFieldProps {
  label?: string;
  documentName?: string | null;
  documentUrl?: string | null;
  documentSize?: string | null;
  documents?: AttachedDocument[] | null;
  onDocumentsChange?: (docs: AttachedDocument[]) => void;
  multiple?: boolean;
  onUpload?: (fileData: { name: string; url: string; size?: string; file?: File }) => void;
  onRemove?: () => void;
  onView?: (doc?: AttachedDocument) => void;
  accept?: string;
  helperText?: string;
  className?: string;
  disabled?: boolean;
}

export default function DocumentUploadField({
  label = 'Attach Documents / Specifications / Invoices (Optional)',
  documentName,
  documentUrl,
  documentSize,
  documents,
  onDocumentsChange,
  multiple,
  onUpload,
  onRemove,
  onView,
  accept = '.pdf,.doc,.docx,.xls,.xlsx,.png,.jpg,.jpeg',
  helperText = 'PDF, Word, Excel, or Images up to 25MB (Multiple files supported)',
  className = '',
  disabled = false,
}: DocumentUploadFieldProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [pendingDelete, setPendingDelete] = useState<{ index: number; name: string } | null>(null);
  const isMulti = Boolean(onDocumentsChange || multiple);

  const resolvedDocs: AttachedDocument[] = Array.isArray(documents)
    ? documents
    : documentName || documentUrl
      ? [
          {
            name:
              documentName ||
              (typeof documentUrl === 'string' ? documentUrl.split('/').pop() : 'Attached Document') ||
              'Attached Document',
            url: documentUrl || null,
            size: documentSize || '1.0 MB',
          },
        ]
      : [];

  const handleFilesSelected = async (e: React.ChangeEvent<HTMLInputElement>, replaceIndex?: number) => {
    const fileList = e.target.files;
    if (!fileList || fileList.length === 0) return;

    const files = Array.from(fileList);
    e.target.value = '';

    const results = await Promise.all(files.map(readFileAsAttachedDoc));
    const uploadedDocs = results.map((r) => r.doc);

    if (onDocumentsChange) {
      if (typeof replaceIndex === 'number' && replaceIndex >= 0 && replaceIndex < resolvedDocs.length) {
        const nextDocs = [...resolvedDocs];
        nextDocs.splice(replaceIndex, 1, ...uploadedDocs);
        onDocumentsChange(nextDocs);
      } else {
        onDocumentsChange([...resolvedDocs, ...uploadedDocs]);
      }
      return;
    }

    if (onUpload && results[0]) {
      const first = results[0];
      onUpload({ name: first.doc.name, url: first.doc.url || '', size: first.doc.size || undefined, file: first.file });
    }
  };

  const handleViewDoc = (doc: AttachedDocument, index: number) => {
    if (onView) {
      onView(doc);
      return;
    }
    openDocumentPreview({
      documents: resolvedDocs,
      initialIndex: index,
      url: doc.url,
      name: doc.name || 'Document',
    });
  };

  const handleRemoveDoc = (index: number) => {
    if (onDocumentsChange) {
      const nextDocs = resolvedDocs.filter((_, i) => i !== index);
      onDocumentsChange(nextDocs);
      return;
    }
    onRemove?.();
  };

  const hasDocuments = resolvedDocs.length > 0;

  return (
    <div className={`space-y-2 ${className}`}>
      {label && (
        <div className="flex items-center justify-between gap-2">
          <label className="block text-xs font-semibold text-muted-foreground uppercase tracking-wide">
            {label}
          </label>
          {hasDocuments && (
            <span className="text-[10.5px] font-mono font-semibold text-amber-400">
              {resolvedDocs.length} {resolvedDocs.length === 1 ? 'file' : 'files'} attached
            </span>
          )}
        </div>
      )}

      {hasDocuments && (
        <div className="space-y-2">
          {resolvedDocs.map((doc, idx) => {
            const displayName =
              doc.name || (typeof doc.url === 'string' ? doc.url.split('/').pop() : 'Attached Document') || 'Attached Document';
            const displaySize = doc.size || 'Document';
            return (
              <div
                key={doc.id || `${displayName}-${idx}`}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 rounded-xl border border-border bg-surface2 transition-all"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-9 h-9 rounded-lg flex items-center justify-center bg-primary/10 text-primary border border-primary/20 flex-shrink-0">
                    <FileText size={18} />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-xs text-foreground truncate block" title={displayName}>
                        {displayName}
                      </span>
                      <span className="text-[10px] font-mono font-medium px-1.5 py-0.5 rounded bg-surface border border-border text-muted-foreground flex-shrink-0">
                        {displaySize}
                      </span>
                    </div>
                    <span className="text-[10.5px] text-emerald-400 font-medium flex items-center gap-1 mt-0.5">
                      <CheckCircle2 size={11} /> Attached & Ready
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 flex-shrink-0">
                  <button
                    type="button"
                    onClick={() => handleViewDoc(doc, idx)}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-border hover:border-primary text-foreground hover:text-primary bg-surface hover:bg-surface3 text-xs font-semibold transition-all cursor-pointer shadow-sm active:scale-95"
                    title="Preview document in dialog"
                  >
                    <Eye size={13} className="text-primary" />
                    <span>View</span>
                  </button>

                  <label
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-border hover:border-amber-400 text-foreground hover:text-amber-400 bg-surface hover:bg-surface3 text-xs font-semibold transition-all cursor-pointer shadow-sm active:scale-95 ${
                      disabled ? 'opacity-50 pointer-events-none' : ''
                    }`}
                    title="Replace this file"
                  >
                    <RefreshCw size={13} className="text-amber-400" />
                    <span>Replace</span>
                    <input
                      type="file"
                      accept={accept}
                      onChange={(e) => handleFilesSelected(e, idx)}
                      className="hidden"
                      disabled={disabled}
                    />
                  </label>

                  <button
                    type="button"
                    onClick={() => setPendingDelete({ index: idx, name: displayName })}
                    disabled={disabled}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-rose-500/25 hover:border-rose-500/50 text-rose-400 hover:text-rose-300 hover:bg-rose-500/10 bg-surface text-xs font-semibold transition-all cursor-pointer shadow-sm active:scale-95"
                    title="Delete / Remove attached document"
                  >
                    <Trash2 size={13} />
                    <span>Delete</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {(isMulti || !hasDocuments) && (
        <label
          className={`flex items-center justify-between gap-3 ${
            hasDocuments ? 'p-2.5' : 'p-3'
          } rounded-xl border border-dashed border-border hover:border-primary/60 bg-surface2/60 hover:bg-surface2 transition-all cursor-pointer group ${
            disabled ? 'opacity-50 pointer-events-none' : ''
          }`}
        >
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg flex items-center justify-center bg-surface border border-border group-hover:border-primary/40 text-primary transition-colors flex-shrink-0">
              {hasDocuments ? <Plus size={16} /> : <UploadCloud size={16} />}
            </div>
            <div>
              <span className="text-xs font-semibold text-foreground group-hover:text-primary transition-colors block">
                {hasDocuments ? 'Add More Documents' : isMulti ? 'Upload Documents / Certificates' : 'Upload Document / Certificate'}
              </span>
              <span className="text-[10.5px] text-muted-foreground">{helperText}</span>
            </div>
          </div>
          <span className="px-2.5 py-1 rounded-lg border border-border text-xs font-semibold text-muted-foreground group-hover:text-foreground bg-surface group-hover:border-primary/40 transition-colors">
            {isMulti ? 'Browse Files' : 'Browse File'}
          </span>
          <input
            ref={fileInputRef}
            type="file"
            accept={accept}
            multiple={isMulti}
            onChange={(e) => handleFilesSelected(e)}
            className="hidden"
            disabled={disabled}
          />
        </label>
      )}

      <ConfirmDeleteModal
        isOpen={Boolean(pendingDelete)}
        onClose={() => setPendingDelete(null)}
        onConfirm={() => {
          if (pendingDelete !== null) {
            handleRemoveDoc(pendingDelete.index);
            setPendingDelete(null);
          }
        }}
        title="Delete Attached Document?"
        itemName={pendingDelete?.name || 'Document'}
        customWarning={`Are you sure you want to remove "${pendingDelete?.name || 'this document'}" from the attached documents?`}
        confirmButtonText="Delete Document"
      />
    </div>
  );
}
