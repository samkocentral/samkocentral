'use client';

import React, { useState, useMemo } from 'react';
import { X, UploadCloud, FileText, Trash2, Building2, Tag } from 'lucide-react';
import { TASK_PROPERTIES } from '@/data/tasksData';
import { useLiveProperties } from '@/hooks/useLiveProperties';
import { toast } from 'sonner';
import CustomDropdown from '@/components/ui/CustomDropdown';
import ConfirmDeleteModal from '@/components/modals/ConfirmDeleteModal';

interface UploadDocumentModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultProperty?: string;
}

export default function UploadDocumentModal({
  isOpen,
  onClose,
  defaultProperty,
}: UploadDocumentModalProps) {
  const { properties: liveProperties } = useLiveProperties();
  const propertyOptions = useMemo(() => {
    const liveNames = liveProperties.map((p) => p.name).filter(Boolean);
    const combined = Array.from(new Set([...liveNames, ...TASK_PROPERTIES])).sort();
    return combined;
  }, [liveProperties]);

  const [property, setProperty] = useState(
    defaultProperty && defaultProperty !== 'ALL' ? defaultProperty : 'Crowne Plaza Kingston-South'
  );
  const [category, setCategory] = useState('Gas Safety');
  const [docTitle, setDocTitle] = useState('');
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [pendingDeleteIdx, setPendingDeleteIdx] = useState<number | null>(null);
  const [isUploading, setIsUploading] = useState(false);

  if (!isOpen) return null;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    e.target.value = '';
    setSelectedFiles((prev) => [...prev, ...files]);
    if (!docTitle) {
      setDocTitle(
        files.length === 1
          ? files[0].name.replace(/\.[^/.]+$/, '')
          : `${files.length} Documents (${files[0].name.replace(/\.[^/.]+$/, '')})`
      );
    }
  };

  const handleUpload = (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedFiles.length === 0 && !docTitle) {
      toast.error('Please select at least one file or provide a title');
      return;
    }

    setIsUploading(true);

    setTimeout(() => {
      setIsUploading(false);
      const summary =
        selectedFiles.length > 1
          ? `${selectedFiles.length} documents archived to ${property}`
          : `"${docTitle || selectedFiles[0]?.name}" archived to ${property}`;
      toast.success(
        selectedFiles.length > 1 ? 'Documents uploaded successfully' : 'Document uploaded successfully',
        { description: summary }
      );
      setSelectedFiles([]);
      setDocTitle('');
      onClose();
    }, 600);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fadeIn"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-2xl border shadow-2xl overflow-hidden transition-all text-foreground"
        style={{
          background: 'var(--card)',
          borderColor: 'var(--border-strong)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div
          className="p-5 border-b flex items-center justify-between"
          style={{ background: 'var(--surface2)', borderColor: 'var(--border)' }}
        >
          <div className="flex items-center gap-2.5">
            <div
              className="w-8 h-8 rounded-lg flex items-center justify-center border"
              style={{
                background: 'rgba(232,201,122,0.15)',
                color: 'var(--primary)',
                borderColor: 'rgba(232,201,122,0.3)',
              }}
            >
              <UploadCloud size={18} />
            </div>
            <div>
              <h2 className="text-base font-bold text-foreground">Upload Document</h2>
              <p className="text-xs text-muted-foreground mt-0.5">
                Attach proof of compliance, certificate, or maintenance invoice
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-surface3 transition-all"
          >
            <X size={18} />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleUpload}>
          <div className="p-5 space-y-4">
            {/* Property */}
            <div>
              <label className="block text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-1.5 flex items-center gap-1.5">
                <Building2 size={13} className="text-primary" />
                <span>Property</span>
              </label>
              <CustomDropdown
                value={property}
                onChange={(val) => setProperty(val)}
                options={propertyOptions.map((prop: string) => ({ value: prop, label: prop }))}
                placeholder="Select Property"
                variant="form"
                width="100%"
                searchable
              />
            </div>

            {/* Category */}
            <div>
              <label className="block text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-1.5 flex items-center gap-1.5">
                <Tag size={13} className="text-primary" />
                <span>Document Category</span>
              </label>
              <CustomDropdown
                value={category}
                onChange={(val) => setCategory(val)}
                options={[
                  { value: 'Gas Safety', label: 'Gas Safety (CP12)' },
                  { value: 'Electrical', label: 'Electrical (EICR / PAT)' },
                  { value: 'Fire Safety', label: 'Fire Safety & Risk Assessment' },
                  { value: 'Water Hygiene', label: 'Water Hygiene / Legionella' },
                  { value: 'LOLER Lifts', label: 'Lifts & Lifting (LOLER)' },
                  { value: 'Maintenance Sign-off', label: 'Maintenance Sign-off Sheet' },
                ]}
                variant="form"
                width="100%"
                searchable
              />
            </div>

            {/* Document Title */}
            <div>
              <label className="block text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-1.5 flex items-center gap-1.5">
                <FileText size={13} className="text-primary" />
                <span>Document Name / Reference</span>
              </label>
              <input
                type="text"
                value={docTitle}
                onChange={(e) => setDocTitle(e.target.value)}
                placeholder="e.g. CP12 Certificate - 2026 British Gas"
                className="w-full text-xs rounded-lg px-3.5 py-2.5 bg-surface2 text-foreground border border-border focus:border-primary outline-none transition-all placeholder:text-muted-foreground"
              />
            </div>

            {/* Dropzone */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                  Select Files (Multiple Supported)
                </label>
                {selectedFiles.length > 0 && (
                  <span className="text-[11px] font-mono text-amber-400">
                    {selectedFiles.length} {selectedFiles.length === 1 ? 'file' : 'files'}
                  </span>
                )}
              </div>
              {selectedFiles.length > 0 && (
                <div className="space-y-1.5 mb-2 max-h-32 overflow-y-auto pr-1">
                  {selectedFiles.map((f, idx) => (
                    <div
                      key={`${f.name}-${idx}`}
                      className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg border border-border bg-surface2 text-xs"
                    >
                      <span className="truncate font-medium text-foreground">{f.name}</span>
                      <button
                        type="button"
                        onClick={() => setPendingDeleteIdx(idx)}
                        className="text-rose-400 hover:text-rose-300 cursor-pointer flex-shrink-0"
                        title="Remove file"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
              <label className="flex flex-col items-center justify-center p-5 border-2 border-dashed border-border hover:border-primary/50 rounded-xl cursor-pointer bg-surface2/50 hover:bg-surface2 transition-all">
                <UploadCloud size={26} className="text-muted-foreground mb-2" />
                <span className="text-xs font-semibold text-foreground">
                  {selectedFiles.length > 0
                    ? 'Click to add more files'
                    : 'Click or select files to upload'}
                </span>
                <span className="text-[11px] text-muted-foreground mt-1">
                  PDF, XLSX, DOCX, or PNG (up to 25MB · Multiple files)
                </span>
                <input
                  type="file"
                  multiple
                  onChange={handleFileChange}
                  className="hidden"
                  accept=".pdf,.xlsx,.xls,.docx,.doc,.png,.jpg,.jpeg"
                />
              </label>
            </div>
          </div>

          {/* Footer */}
          <div
            className="p-4 border-t flex items-center justify-end gap-2.5"
            style={{ background: 'var(--surface2)', borderColor: 'var(--border)' }}
          >
            <button
              type="button"
              onClick={onClose}
              className="samko-btn-ghost"
              style={{ padding: '7px 16px', fontSize: 12 }}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isUploading}
              className="samko-btn-primary flex items-center gap-1.5"
              style={{
                padding: '7px 20px',
                fontSize: 12,
                fontWeight: 700,
                boxShadow: '0 2px 10px rgba(232,201,122,0.25)',
              }}
            >
              <UploadCloud size={14} />
              <span>{isUploading ? 'Uploading...' : 'Upload Document'}</span>
            </button>
          </div>
        </form>
      </div>

      <ConfirmDeleteModal
        isOpen={pendingDeleteIdx !== null}
        onClose={() => setPendingDeleteIdx(null)}
        onConfirm={() => {
          if (pendingDeleteIdx !== null) {
            setSelectedFiles((prev) => prev.filter((_, i) => i !== pendingDeleteIdx));
            setPendingDeleteIdx(null);
          }
        }}
        title="Delete Attached File?"
        itemName={
          pendingDeleteIdx !== null ? selectedFiles[pendingDeleteIdx]?.name || 'File' : 'File'
        }
        customWarning={`Are you sure you want to remove "${
          pendingDeleteIdx !== null ? selectedFiles[pendingDeleteIdx]?.name || 'this file' : 'this file'
        }" from the upload list?`}
        confirmButtonText="Delete File"
      />
    </div>
  );
}
