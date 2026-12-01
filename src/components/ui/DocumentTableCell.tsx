'use client';

import React from 'react';
import { FileText, Eye } from 'lucide-react';
import { openDocumentPreview, AttachedDocument, getRecordDocuments } from '@/components/ui/DocumentUploadField';

interface DocumentTableCellProps {
  documentName?: string | null;
  documentUrl?: string | null;
  documents?: AttachedDocument[] | null;
  fallbackText?: string;
  className?: string;
  onView?: (doc?: AttachedDocument) => void;
}

export default function DocumentTableCell({
  documentName,
  documentUrl,
  documents,
  fallbackText = '—',
  className = '',
  onView,
}: DocumentTableCellProps) {
  const resolvedDocs = getRecordDocuments({ documents, documentName, documentUrl });

  if (resolvedDocs.length === 0) {
    return (
      <span className={`text-muted-foreground/60 font-mono text-xs select-none ${className}`}>
        {fallbackText}
      </span>
    );
  }

  const primaryDoc = resolvedDocs[0];
  const extraCount = resolvedDocs.length - 1;
  const displayName = primaryDoc.name;
  const tooltipText =
    extraCount > 0
      ? `View ${resolvedDocs.length} Documents:\n${resolvedDocs.map((d) => `• ${d.name}`).join('\n')}`
      : `View Document: ${displayName}`;

  const handleClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();
    if (onView) {
      onView(primaryDoc);
      return;
    }
    openDocumentPreview({
      documents: resolvedDocs,
      initialIndex: 0,
      url: primaryDoc.url,
      name: primaryDoc.name || 'Document',
    });
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-amber-500/10 hover:bg-amber-500/20 text-amber-400 hover:text-amber-300 border border-amber-500/25 text-[11px] font-semibold transition-all max-w-[195px] group cursor-pointer ${className}`}
      title={tooltipText}
    >
      <FileText size={11} className="flex-shrink-0 text-amber-400 group-hover:scale-110 transition-transform" />
      <span className="truncate">{displayName}</span>
      {extraCount > 0 && (
        <span className="text-[10px] font-mono px-1 rounded bg-amber-500/20 text-amber-300 flex-shrink-0">
          +{extraCount}
        </span>
      )}
      <span className="inline-flex items-center gap-0.5 text-[10px] opacity-80 group-hover:opacity-100 flex-shrink-0 border-l border-amber-500/30 pl-1.5 ml-0.5">
        <Eye size={10} />
        {extraCount > 0 ? `View (${resolvedDocs.length})` : 'View'}
      </span>
    </button>
  );
}
