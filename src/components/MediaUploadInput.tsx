import React, { useMemo, useRef, useState } from 'react';
import { Cloud, FileText, FolderOpen, Image as ImageIcon, Loader2, Upload, X, XCircle } from 'lucide-react';
import { uploadPortalMedia } from '../lib/firebase';
import { uploadFileToR2 } from '../lib/r2Client';
import { formatFirebaseError, safeUrl } from '../lib/utils';
import { ASSET_OPTIONS } from '../lib/assets';
import { usePortal } from '../contexts/PortalContext';
import type { R2MediaCategory } from '../lib/types';

interface MediaUploadInputProps {
  label: string;
  value: string;
  onChange: (url: string) => void;
  folder?: R2MediaCategory;
  accept?: string;
  showPresets?: boolean;
  showLibrary?: boolean;
  placeholder?: string;
  helperText?: string;
  mediaKind?: 'image' | 'video' | 'document';
  maxMb?: number;
}

export const MediaUploadInput: React.FC<MediaUploadInputProps> = ({
  label,
  value,
  onChange,
  folder = 'images',
  accept = 'image/*',
  showPresets = false,
  showLibrary = true,
  placeholder = 'https://... or upload a file',
  helperText,
  mediaKind = 'image',
  maxMb = 15,
}) => {
  const { mediaItems, r2Assets, refreshData } = usePortal();
  const fileRef = useRef<HTMLInputElement | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const [provider, setProvider] = useState<'r2' | 'firebase'>('r2');
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [stageText, setStageText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [libraryOpen, setLibraryOpen] = useState(false);

  const combinedLibrary = useMemo(() => {
    const r2Matches = r2Assets
      .filter((a) => a.visibility === 'public' && a.status === 'ready' && Boolean(a.publicUrl))
      .filter((a) => {
        if (mediaKind === 'video') return a.mediaCategory === 'videos';
        if (mediaKind === 'document') return a.mediaCategory === 'documents';
        return a.mediaCategory === 'images' || a.mediaCategory === 'branding';
      })
      .map((a) => ({
        id: `r2-${a.id}`,
        title: a.title,
        url: a.publicUrl || '',
        altText: a.altText || a.title,
        source: 'R2',
      }));

    const legacyMatches = mediaItems
      .filter((m) =>
        mediaKind === 'video'
          ? m.mediaType === 'video'
          : mediaKind === 'document'
            ? false
            : m.mediaType === 'photo'
      )
      .map((m) => ({
        id: `fb-${m.id}`,
        title: m.title,
        url: m.url,
        altText: m.altText || m.title,
        source: 'Library',
      }));

    return [...r2Matches, ...legacyMatches];
  }, [r2Assets, mediaItems, mediaKind]);

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setSuccessMsg(null);

    if (file.size > maxMb * 1024 * 1024) {
      setError(`File is ${(file.size / (1024 * 1024)).toFixed(1)} MB. Maximum allowed is ${maxMb} MB.`);
      e.target.value = '';
      return;
    }

    setUploading(true);
    setProgress(0);

    try {
      if (provider === 'r2') {
        const controller = new AbortController();
        abortRef.current = controller;
        const res = await uploadFileToR2({
          file,
          category: folder,
          visibility: 'public',
          signal: controller.signal,
          onStage: ({ stage, progress: pct }) => {
            setProgress(pct);
            setStageText(
              stage === 'presigning'
                ? 'Preparing...'
                : stage === 'uploading'
                  ? `Uploading ${pct}%`
                  : stage === 'verifying'
                    ? 'Verifying...'
                    : stage === 'saving'
                      ? 'Saving...'
                      : 'Done'
            );
          },
        });
        onChange(res.publicUrl);
        void refreshData();
        setSuccessMsg(
          `Uploaded & verified in Cloudflare R2 (${(res.size / 1024).toFixed(0)} KB). Save this form to apply.`
        );
      } else {
        setStageText('Uploading to Firebase...');
        const res = await uploadPortalMedia(file, folder, (pct) => setProgress(pct));
        onChange(res.url);
        setSuccessMsg(`Uploaded to Firebase Storage (${(res.size / 1024).toFixed(0)} KB). Save this form to apply.`);
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        setError('Upload canceled.');
      } else if (provider === 'r2') {
        setError(
          `${err instanceof Error ? err.message : 'Cloudflare R2 upload failed.'} (You can switch to Firebase Storage if R2 is not configured yet.)`
        );
      } else {
        setError(formatFirebaseError(err, 'Upload failed.'));
      }
    } finally {
      abortRef.current = null;
      setUploading(false);
      setStageText('');
      e.target.value = '';
    }
  };

  const previewUrl = safeUrl(value);

  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#68738A]">
          {label}
        </label>
        <div className="inline-flex items-center rounded-[2px] border border-[#E4E9F2] bg-[#F5F7FC] p-0.5 text-[10px] font-semibold">
          <button
            type="button"
            onClick={() => setProvider('r2')}
            className={`px-2 py-0.5 rounded-[2px] inline-flex items-center gap-1 transition-colors ${
              provider === 'r2' ? 'bg-[#071B63] text-white' : 'text-[#68738A] hover:text-[#071B63]'
            }`}
          >
            <Cloud className="w-2.5 h-2.5" /> R2
          </button>
          <button
            type="button"
            onClick={() => setProvider('firebase')}
            className={`px-2 py-0.5 rounded-[2px] transition-colors ${
              provider === 'firebase' ? 'bg-[#071B63] text-white' : 'text-[#68738A] hover:text-[#071B63]'
            }`}
          >
            Firebase
          </button>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        <input
          type="text"
          value={value}
          onChange={(e) => {
            setError(null);
            setSuccessMsg(null);
            onChange(e.target.value);
          }}
          placeholder={placeholder}
          className="flex-1 min-w-[200px] px-3 py-2 border border-[#E4E9F2] rounded-[2px] text-xs bg-white text-[#17213A] focus:outline-none focus:border-[#1554C7] focus:ring-2 focus:ring-[#1554C7]/15"
        />

        <input
          ref={fileRef}
          type="file"
          accept={accept}
          onChange={(e) => void handleFile(e)}
          className="hidden"
        />

        <button
          type="button"
          disabled={uploading}
          onClick={() => fileRef.current?.click()}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-[2px] bg-[#071B63] text-white text-xs font-semibold hover:bg-[#1554C7] disabled:opacity-60 transition-colors shrink-0"
        >
          {uploading ? (
            <>
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              {stageText || `${progress}%`}
            </>
          ) : (
            <>
              <Upload className="h-3.5 w-3.5" />
              Upload
            </>
          )}
        </button>

        {uploading && abortRef.current && (
          <button
            type="button"
            onClick={() => abortRef.current?.abort()}
            className="inline-flex items-center gap-1 px-2 py-2 rounded-[2px] border border-red-200 bg-red-50 text-red-700 text-xs font-semibold shrink-0"
            title="Cancel upload"
          >
            <XCircle className="h-3.5 w-3.5" />
          </button>
        )}

        {showLibrary && (
          <button
            type="button"
            onClick={() => setLibraryOpen(true)}
            className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-[2px] border border-[#E4E9F2] bg-white text-xs font-semibold text-[#17213A] hover:border-[#1554C7] hover:text-[#1554C7] shrink-0"
            title="Choose from R2 & Media Library"
          >
            <FolderOpen className="h-3.5 w-3.5" />
            Library
          </button>
        )}

        {value && (
          <button
            type="button"
            onClick={() => {
              onChange('');
              setSuccessMsg(null);
            }}
            className="px-2 py-2 rounded-[2px] border border-[#E4E9F2] text-[#68738A] hover:text-red-700 hover:border-red-200 bg-white shrink-0"
            title="Clear URL"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {showPresets && mediaKind === 'image' && (
        <div className="flex flex-wrap gap-1 pt-0.5">
          {ASSET_OPTIONS.map((a) => (
            <button
              key={a.label}
              type="button"
              onClick={() => {
                onChange(a.url);
                setError(null);
                setSuccessMsg(null);
              }}
              className="rounded-[2px] border border-[#E4E9F2] bg-[#F5F7FC] px-2 py-0.5 text-[10px] text-[#071B63] hover:border-[#1554C7]"
            >
              {a.label.split(' (')[0]}
            </button>
          ))}
        </div>
      )}

      {uploading && (
        <div className="w-full bg-[#E4E9F2] h-1.5 rounded-full overflow-hidden">
          <div
            className="bg-[#1554C7] h-full transition-all duration-150"
            style={{ width: `${progress}%` }}
          />
        </div>
      )}

      {successMsg && (
        <p className="text-[11px] font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-[2px] px-2.5 py-1.5">
          {successMsg}
        </p>
      )}
      {error && (
        <p className="text-[11px] font-medium text-red-800 bg-red-50 border border-red-200 rounded-[2px] px-2.5 py-1.5">
          {error}
        </p>
      )}
      {helperText && !error && !successMsg && (
        <p className="text-[11px] text-[#68738A]">{helperText}</p>
      )}

      {previewUrl && mediaKind === 'image' && (
        <div className="mt-1.5 inline-flex items-center gap-2 rounded-[2px] border border-[#E4E9F2] bg-[#F5F7FC] p-1.5">
          <img
            src={previewUrl}
            alt="Preview"
            className="h-12 w-20 object-cover rounded-[2px] border border-[#E4E9F2]"
            referrerPolicy="no-referrer"
          />
          <span className="text-[10px] text-[#68738A] max-w-[200px] truncate">
            {previewUrl}
          </span>
        </div>
      )}

      {libraryOpen && (
        <div
          className="fixed inset-0 z-[130] flex items-center justify-center bg-[#041142]/70 p-4"
          onClick={() => setLibraryOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl rounded-[4px] border border-[#E4E9F2] bg-white p-5 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-[#E4E9F2] pb-3 mb-4">
              <h3 className="font-serif text-xl text-[#071B63] inline-flex items-center gap-2">
                {mediaKind === 'document' ? (
                  <FileText className="h-4 w-4 text-[#1554C7]" />
                ) : (
                  <ImageIcon className="h-4 w-4 text-[#1554C7]" />
                )}
                Select from Media Manager &amp; Library
              </h3>
              <button
                type="button"
                onClick={() => setLibraryOpen(false)}
                className="text-xs font-semibold text-[#68738A] hover:text-[#071B63]"
              >
                Close
              </button>
            </div>
            {combinedLibrary.length === 0 ? (
              <p className="py-10 text-center text-xs text-[#68738A]">
                No public uploaded {mediaKind} items yet. Use Upload above or manage assets in Media Manager (R2).
              </p>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 max-h-80 overflow-y-auto">
                {combinedLibrary.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      onChange(item.url);
                      setLibraryOpen(false);
                      setError(null);
                    }}
                    className="text-left rounded-[2px] border border-[#E4E9F2] overflow-hidden hover:border-[#1554C7] bg-white"
                  >
                    {mediaKind === 'image' ? (
                      <img
                        src={safeUrl(item.url)}
                        alt={item.altText}
                        className="h-24 w-full object-cover bg-[#F5F7FC]"
                        referrerPolicy="no-referrer"
                      />
                    ) : mediaKind === 'video' ? (
                      <div className="h-24 w-full bg-[#071B63] text-white text-[10px] flex items-center justify-center p-2 text-center">
                        Video: {item.title}
                      </div>
                    ) : (
                      <div className="h-24 w-full bg-[#F5F7FC] text-[#071B63] text-[10px] flex flex-col items-center justify-center gap-1 p-2 text-center">
                        <FileText className="w-6 h-6 text-[#1554C7]" />
                        <span className="truncate w-full">{item.title}</span>
                      </div>
                    )}
                    <div className="p-2 flex items-center justify-between gap-1">
                      <p className="text-[11px] font-medium text-[#071B63] truncate">{item.title}</p>
                      <span className="text-[9px] uppercase tracking-wider font-semibold text-[#68738A] shrink-0">
                        {item.source}
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
