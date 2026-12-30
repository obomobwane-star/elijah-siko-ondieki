import React, { useRef, useState } from 'react';
import { FolderOpen, Image as ImageIcon, Loader2, Upload, X } from 'lucide-react';
import { uploadPortalMedia } from '../lib/firebase';
import { formatFirebaseError, safeUrl } from '../lib/utils';
import { ASSET_OPTIONS } from '../lib/assets';
import { usePortal } from '../contexts/PortalContext';

interface MediaUploadInputProps {
  label: string;
  value: string;
  onChange: (url: string) => void;
  folder?: 'images' | 'videos' | 'documents' | 'branding';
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
  maxMb = 10,
}) => {
  const { mediaItems } = usePortal();
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [libraryOpen, setLibraryOpen] = useState(false);

  const libraryItems = mediaItems.filter((m) =>
    mediaKind === 'video' ? m.mediaType === 'video' : m.mediaType === 'photo'
  );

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
      const res = await uploadPortalMedia(file, folder, (pct) => setProgress(pct));
      onChange(res.url);
      setSuccessMsg(`Uploaded to Firebase Storage (${(res.size / 1024).toFixed(0)} KB). Save this form to apply.`);
    } catch (err) {
      setError(formatFirebaseError(err, 'Upload failed.'));
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const previewUrl = safeUrl(value);

  return (
    <div className="space-y-1.5">
      <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#68738A]">
        {label}
      </label>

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
              {progress}%
            </>
          ) : (
            <>
              <Upload className="h-3.5 w-3.5" />
              Upload
            </>
          )}
        </button>

        {showLibrary && mediaKind !== 'document' && (
          <button
            type="button"
            onClick={() => setLibraryOpen(true)}
            className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-[2px] border border-[#E4E9F2] bg-white text-xs font-semibold text-[#17213A] hover:border-[#1554C7] hover:text-[#1554C7] shrink-0"
            title="Reuse existing Media Library file"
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
                <ImageIcon className="h-4 w-4 text-[#1554C7]" />
                Select from Media Library
              </h3>
              <button
                type="button"
                onClick={() => setLibraryOpen(false)}
                className="text-xs font-semibold text-[#68738A] hover:text-[#071B63]"
              >
                Close
              </button>
            </div>
            {libraryItems.length === 0 ? (
              <p className="py-10 text-center text-xs text-[#68738A]">
                No uploaded {mediaKind} items in the Media Library yet. Use the Upload button or add items in Photo / Video Gallery.
              </p>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 max-h-80 overflow-y-auto">
                {libraryItems.map((item) => (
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
                        alt={item.altText || item.title}
                        className="h-24 w-full object-cover bg-[#F5F7FC]"
                        referrerPolicy="no-referrer"
                      />
                    ) : (
                      <div className="h-24 w-full bg-[#071B63] text-white text-[10px] flex items-center justify-center p-2 text-center">
                        Video: {item.title}
                      </div>
                    )}
                    <p className="p-2 text-[11px] font-medium text-[#071B63] truncate">
                      {item.title}
                    </p>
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
