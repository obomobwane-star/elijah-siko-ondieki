import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Eye,
  FolderOpen,
  GripVertical,
  ImagePlus,
  Loader2,
  RefreshCw,
  RotateCcw,
  Trash2,
  Upload,
  X,
  XCircle,
} from 'lucide-react';
import { formatBytes, replaceR2AssetFile, uploadFileToR2 } from '../lib/r2Client';
import { safeUrl } from '../lib/utils';
import { usePortal } from '../contexts/PortalContext';
import { ConfirmDialog } from './MotionPrimitives';
import type { GalleryMediaItem } from '../lib/types';

export const MAX_GALLERY_PHOTOS = 15;
export const MAX_GALLERY_FILE_BYTES = 15 * 1024 * 1024;
const ALLOWED_IMAGE_MIME = new Set(['image/jpeg', 'image/png', 'image/webp']);
const ALLOWED_IMAGE_EXT = /\.(jpe?g|png|webp)$/i;
const BLOCKED_DOUBLE_EXT = /\.(exe|dll|bat|cmd|sh|php|js|mjs|ts|html|htm|svg|svgz|xml|jsp|asp|py)(\.|$)/i;

interface PendingUploadItem {
  localId: string;
  file: File;
  previewUrl: string;
  progress: number;
  stage: 'queued' | 'presigning' | 'uploading' | 'verifying' | 'saving' | 'error';
  error?: string;
}

interface MultiPhotoGalleryUploaderProps {
  items: GalleryMediaItem[];
  onChange: (items: GalleryMediaItem[]) => void;
  sharedCaption: string;
  onSharedCaptionChange: (caption: string) => void;
  linkedArticleId?: string;
  maxPhotos?: number;
  onBusyChange?: (busy: boolean) => void;
}

export function validateGalleryImageFile(file: File): string | null {
  const name = (file.name || '').trim();
  if (!name) return 'File must have a valid filename.';
  if (BLOCKED_DOUBLE_EXT.test(name.toLowerCase())) {
    return `"${name}" is blocked for security reasons. Only JPEG, PNG, and WebP images are accepted.`;
  }
  if (!ALLOWED_IMAGE_EXT.test(name)) {
    return `"${name}" is not supported. Allowed formats: JPEG (.jpg/.jpeg), PNG (.png), WebP (.webp).`;
  }
  const mime = (file.type || '').toLowerCase();
  if (mime && !ALLOWED_IMAGE_MIME.has(mime)) {
    return `"${name}" has unsupported MIME type (${mime}). Use JPEG, PNG, or WebP.`;
  }
  if (file.size <= 0) {
    return `"${name}" appears to be empty.`;
  }
  if (file.size > MAX_GALLERY_FILE_BYTES) {
    return `"${name}" is ${formatBytes(file.size)}. Maximum allowed size per photo is 15 MB.`;
  }
  return null;
}

export const MultiPhotoGalleryUploader: React.FC<MultiPhotoGalleryUploaderProps> = ({
  items,
  onChange,
  sharedCaption,
  onSharedCaptionChange,
  linkedArticleId = '',
  maxPhotos = MAX_GALLERY_PHOTOS,
  onBusyChange,
}) => {
  const { r2Assets, refreshData } = usePortal();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const replaceInputRef = useRef<HTMLInputElement | null>(null);
  const abortMapRef = useRef<Map<string, AbortController>>(new Map());
  const previewUrlsRef = useRef<Set<string>>(new Set());

  const [pending, setPending] = useState<PendingUploadItem[]>([]);
  const [dragActive, setDragActive] = useState(false);
  const [draggedIndex, setDraggedIndex] = useState<number | null>(null);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);
  const [replaceTargetIdx, setReplaceTargetIdx] = useState<number | null>(null);
  const [replacingIdx, setReplacingIdx] = useState<number | null>(null);
  const [removeTargetIdx, setRemoveTargetIdx] = useState<number | null>(null);
  const [previewIdx, setPreviewIdx] = useState<number | null>(null);
  const [pendingPreviewUrl, setPendingPreviewUrl] = useState<{ url: string; name: string; size: number } | null>(null);
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const itemsRef = useRef<GalleryMediaItem[]>(items);
  const pendingRef = useRef<PendingUploadItem[]>(pending);
  useEffect(() => {
    itemsRef.current = items;
  }, [items]);
  useEffect(() => {
    pendingRef.current = pending;
  }, [pending]);

  const updatePending = (updater: (prev: PendingUploadItem[]) => PendingUploadItem[]) => {
    const next = updater(pendingRef.current);
    pendingRef.current = next;
    setPending(next);
  };

  useEffect(() => {
    if (previewIdx === null && !pendingPreviewUrl) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setPreviewIdx(null);
        setPendingPreviewUrl(null);
      } else if (e.key === 'ArrowRight' && previewIdx !== null) {
        setPreviewIdx((prev) => (prev === null || itemsRef.current.length === 0 ? null : (prev + 1) % itemsRef.current.length));
      } else if (e.key === 'ArrowLeft' && previewIdx !== null) {
        setPreviewIdx((prev) =>
          prev === null || itemsRef.current.length === 0 ? null : (prev - 1 + itemsRef.current.length) % itemsRef.current.length
        );
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [previewIdx, pendingPreviewUrl]);

  const isUploading =
    pending.some((p) => p.stage !== 'error') || replacingIdx !== null;

  useEffect(() => {
    onBusyChange?.(isUploading);
  }, [isUploading, onBusyChange]);

  useEffect(() => {
    const urls = previewUrlsRef.current;
    const aborts = abortMapRef.current;
    return () => {
      aborts.forEach((ctrl) => ctrl.abort());
      aborts.clear();
      urls.forEach((url) => URL.revokeObjectURL(url));
      urls.clear();
    };
  }, []);

  const r2ImageLibrary = useMemo(
    () =>
      r2Assets.filter(
        (a) =>
          a.visibility === 'public' &&
          a.status === 'ready' &&
          a.mediaCategory === 'images' &&
          Boolean(a.publicUrl) &&
          ALLOWED_IMAGE_MIME.has((a.mimeType || '').toLowerCase())
      ),
    [r2Assets]
  );

  const commitItems = (next: GalleryMediaItem[]) => {
    const normalized = next.map((item, idx) => ({
      ...item,
      sortOrder: idx,
    }));
    itemsRef.current = normalized;
    onChange(normalized);
  };

  const revokePreview = (previewUrl: string) => {
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
      previewUrlsRef.current.delete(previewUrl);
    }
  };

  const uploadSinglePending = async (entry: PendingUploadItem) => {
    const controller = new AbortController();
    abortMapRef.current.set(entry.localId, controller);

    updatePending((prev) =>
      prev.map((p) =>
        p.localId === entry.localId
          ? { ...p, stage: 'presigning', progress: 5, error: undefined }
          : p
      )
    );

    try {
      const uploaded = await uploadFileToR2({
        file: entry.file,
        category: 'images',
        visibility: 'public',
        title: entry.file.name.replace(/\.[^.]+$/, '').slice(0, 160),
        caption: sharedCaption.trim().slice(0, 500),
        linkedEntityType: 'news',
        linkedEntityId: linkedArticleId,
        signal: controller.signal,
        saveMetadata: true,
        onStage: ({ stage, progress }) => {
          updatePending((prev) =>
            prev.map((p) =>
              p.localId === entry.localId
                ? {
                    ...p,
                    stage: stage === 'done' ? 'saving' : stage,
                    progress,
                  }
                : p
            )
          );
        },
      });

      const nextPhoto: GalleryMediaItem = {
        objectKey: uploaded.objectKey,
        url: uploaded.publicUrl,
        originalFilename: entry.file.name.slice(0, 240),
        mimeType: uploaded.contentType || entry.file.type || 'image/jpeg',
        fileSize: uploaded.size || entry.file.size,
        sortOrder: itemsRef.current.length,
        assetId: uploaded.assetId,
        storageProvider: 'cloudflare-r2',
        uploadedAt: new Date().toISOString(),
      };

      commitItems([...itemsRef.current, nextPhoto]);
      revokePreview(entry.previewUrl);
      updatePending((prev) => prev.filter((p) => p.localId !== entry.localId));
      void refreshData();
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        revokePreview(entry.previewUrl);
        updatePending((prev) => prev.filter((p) => p.localId !== entry.localId));
      } else {
        updatePending((prev) =>
          prev.map((p) =>
            p.localId === entry.localId
              ? {
                  ...p,
                  stage: 'error',
                  error:
                    err instanceof Error
                      ? err.message
                      : 'Cloudflare R2 upload failed. Check R2 configuration and retry.',
                }
              : p
          )
        );
      }
    } finally {
      abortMapRef.current.delete(entry.localId);
    }
  };

  const enqueueFiles = (fileList: FileList | File[]) => {
    setFeedback(null);
    const incomingFiles = Array.from(fileList);
    if (incomingFiles.length === 0) return;

    const currentCount = itemsRef.current.length + pendingRef.current.length;
    const availableSlots = Math.max(0, maxPhotos - currentCount);
    if (availableSlots <= 0) {
      setFeedback(`Maximum of ${maxPhotos} photos per publication reached.`);
      return;
    }

    const rejected: string[] = [];
    const acceptedEntries: PendingUploadItem[] = [];
    const seenFingerprints = new Set<string>([
      ...itemsRef.current.map((it) => `${(it.originalFilename || '').toLowerCase()}|${it.fileSize || 0}`),
      ...pendingRef.current.map((p) => `${(p.file.name || '').toLowerCase()}|${p.file.size || 0}`),
    ]);

    for (const file of incomingFiles) {
      if (acceptedEntries.length >= availableSlots) {
        rejected.push(`"${file.name}" skipped (limit of ${maxPhotos} photos reached).`);
        continue;
      }
      const err = validateGalleryImageFile(file);
      if (err) {
        rejected.push(err);
        continue;
      }
      const fp = `${(file.name || '').toLowerCase()}|${file.size || 0}`;
      if (seenFingerprints.has(fp)) {
        rejected.push(`"${file.name}" is already selected or attached to this post (duplicate skipped).`);
        continue;
      }
      seenFingerprints.add(fp);
      const previewUrl = URL.createObjectURL(file);
      previewUrlsRef.current.add(previewUrl);
      acceptedEntries.push({
        localId: `up-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        file,
        previewUrl,
        progress: 0,
        stage: 'queued',
      });
    }

    if (rejected.length > 0) {
      setFeedback(rejected.join(' '));
    }

    if (acceptedEntries.length > 0) {
      updatePending((prev) => [...prev, ...acceptedEntries]);
      // Upload with bounded concurrency (max 3 simultaneously)
      void (async () => {
        const queue = [...acceptedEntries];
        const workers = Array.from({ length: Math.min(3, queue.length) }, async () => {
          while (queue.length > 0) {
            const next = queue.shift();
            if (next) await uploadSinglePending(next);
          }
        });
        await Promise.all(workers);
      })();
    }
  };

  const handleDropZone = (e: React.DragEvent) => {
    e.preventDefault();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      enqueueFiles(e.dataTransfer.files);
    }
  };

  const cancelPending = (localId: string) => {
    const ctrl = abortMapRef.current.get(localId);
    if (ctrl) {
      ctrl.abort();
    } else {
      const target = pendingRef.current.find((p) => p.localId === localId);
      if (target) revokePreview(target.previewUrl);
      updatePending((prev) => prev.filter((p) => p.localId !== localId));
    }
  };

  const retryPending = (entry: PendingUploadItem) => {
    void uploadSinglePending(entry);
  };

  const retryAllFailed = () => {
    const failed = pendingRef.current.filter((p) => p.stage === 'error');
    if (failed.length === 0) return;
    void (async () => {
      const queue = [...failed];
      const workers = Array.from({ length: Math.min(3, queue.length) }, async () => {
        while (queue.length > 0) {
          const next = queue.shift();
          if (next) await uploadSinglePending(next);
        }
      });
      await Promise.all(workers);
    })();
  };

  const moveItem = (fromIdx: number, toIdx: number) => {
    if (toIdx < 0 || toIdx >= items.length || fromIdx === toIdx) return;
    const copy = [...items];
    const [moved] = copy.splice(fromIdx, 1);
    copy.splice(toIdx, 0, moved);
    commitItems(copy);
  };

  const handleReplaceFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    const targetIdx = replaceTargetIdx;
    e.target.value = '';
    setReplaceTargetIdx(null);
    if (!file || targetIdx === null || !items[targetIdx]) return;

    const validationError = validateGalleryImageFile(file);
    if (validationError) {
      setFeedback(validationError);
      return;
    }

    const currentItem = items[targetIdx];
    setFeedback(null);
    setReplacingIdx(targetIdx);

    try {
      const existingAsset = currentItem.assetId
        ? r2Assets.find((a) => a.id === currentItem.assetId)
        : currentItem.objectKey
          ? r2Assets.find((a) => a.objectKey === currentItem.objectKey)
          : undefined;

      let replacement: GalleryMediaItem;
      if (existingAsset && existingAsset.storageProvider === 'cloudflare-r2') {
        const updatedAsset = await replaceR2AssetFile(existingAsset, file);
        replacement = {
          objectKey: updatedAsset.objectKey,
          url: updatedAsset.publicUrl || '',
          originalFilename: updatedAsset.originalFilename,
          mimeType: updatedAsset.mimeType,
          fileSize: updatedAsset.fileSize,
          sortOrder: targetIdx,
          assetId: updatedAsset.id,
          storageProvider: 'cloudflare-r2',
          uploadedAt: updatedAsset.uploadedAt,
        };
      } else {
        const uploaded = await uploadFileToR2({
          file,
          category: 'images',
          visibility: 'public',
          title: file.name.replace(/\.[^.]+$/, '').slice(0, 160),
          caption: sharedCaption.trim().slice(0, 500),
          linkedEntityType: 'news',
          linkedEntityId: linkedArticleId,
          saveMetadata: true,
        });
        replacement = {
          objectKey: uploaded.objectKey,
          url: uploaded.publicUrl,
          originalFilename: file.name.slice(0, 240),
          mimeType: uploaded.contentType || file.type || 'image/jpeg',
          fileSize: uploaded.size || file.size,
          sortOrder: targetIdx,
          assetId: uploaded.assetId,
          storageProvider: 'cloudflare-r2',
          uploadedAt: new Date().toISOString(),
        };
      }

      const next = [...itemsRef.current];
      next[targetIdx] = replacement;
      commitItems(next);
      void refreshData();
      setFeedback(`Replaced photo #${targetIdx + 1} via Cloudflare R2. Save the publication to keep this change.`);
    } catch (err) {
      setFeedback(
        err instanceof Error
          ? err.message
          : 'Failed to replace photo in Cloudflare R2.'
      );
    } finally {
      setReplacingIdx(null);
    }
  };

  const confirmRemoveItem = () => {
    if (removeTargetIdx === null) return;
    const next = itemsRef.current.filter((_, idx) => idx !== removeTargetIdx);
    commitItems(next);
    setRemoveTargetIdx(null);
  };

  const addFromLibrary = (assetId: string) => {
    const asset = r2ImageLibrary.find((a) => a.id === assetId);
    if (!asset || !asset.publicUrl) return;
    if (itemsRef.current.length + pending.length >= maxPhotos) {
      setFeedback(`Maximum of ${maxPhotos} photos per publication reached.`);
      return;
    }
    if (itemsRef.current.some((it) => it.objectKey === asset.objectKey || it.url === asset.publicUrl)) {
      setFeedback(`"${asset.originalFilename}" is already attached to this gallery.`);
      return;
    }
    commitItems([
      ...itemsRef.current,
      {
        objectKey: asset.objectKey,
        url: asset.publicUrl,
        originalFilename: asset.originalFilename,
        mimeType: asset.mimeType,
        fileSize: asset.fileSize,
        sortOrder: itemsRef.current.length,
        assetId: asset.id,
        storageProvider: 'cloudflare-r2',
        uploadedAt: asset.uploadedAt || new Date().toISOString(),
      },
    ]);
    setFeedback(null);
  };

  const totalCount = items.length + pending.length;
  const failedCount = pending.filter((p) => p.stage === 'error').length;

  return (
    <div className="space-y-4 rounded-[2px] border border-[#E4E9F2] bg-[#F5F7FC]/60 p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#071B63]">
              Post Photo Gallery
            </p>
            <span
              className={`inline-flex items-center rounded-[2px] px-2 py-0.5 text-[11px] font-semibold font-mono-data ${
                totalCount >= maxPhotos
                  ? 'bg-amber-100 text-amber-900'
                  : 'bg-[#071B63]/10 text-[#071B63]'
              }`}
            >
              {totalCount}/{maxPhotos} photos selected
            </span>
          </div>
          <p className="text-[11px] text-[#68738A] mt-0.5">
            Select multiple photos at once (Ctrl / Shift) or drag &amp; drop. Uploads directly to Cloudflare R2 (JPEG, PNG, WebP · max 15 MB each).
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setLibraryOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-[2px] border border-[#E4E9F2] bg-white px-3 py-1.5 text-xs font-semibold text-[#17213A] hover:border-[#1554C7] hover:text-[#1554C7]"
          >
            <FolderOpen className="h-3.5 w-3.5" /> R2 Library
          </button>
          <button
            type="button"
            disabled={totalCount >= maxPhotos}
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-[2px] bg-[#071B63] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#1554C7] disabled:opacity-50"
          >
            <ImagePlus className="h-3.5 w-3.5" /> {items.length > 0 ? 'Select Multiple Photos (+ More)' : 'Select Multiple Photos'}
          </button>
        </div>
      </div>

      {/* Hidden inputs */}
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
        onChange={(e) => {
          if (e.target.files) enqueueFiles(e.target.files);
          e.target.value = '';
        }}
        className="hidden"
      />
      <input
        ref={replaceInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
        onChange={(e) => void handleReplaceFile(e)}
        className="hidden"
      />

      {/* Gallery Caption — ONE shared caption for the entire photo collection */}
      <div className="rounded-[2px] border border-[#1554C7]/25 bg-white p-3">
        <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#071B63] mb-1">
          Gallery Caption
        </label>
        <input
          type="text"
          maxLength={500}
          value={sharedCaption}
          onChange={(e) => onSharedCaptionChange(e.target.value)}
          placeholder="e.g. Together, we continue working towards a better community."
          className="w-full px-3 py-2 border border-[#E4E9F2] rounded-[2px] text-xs bg-white text-[#17213A] focus:outline-none focus:border-[#1554C7] focus:ring-2 focus:ring-[#1554C7]/15"
        />
        <p className="mt-1 text-[10px] text-[#68738A]">
          One shared caption applies to all photos in this post&apos;s gallery and is displayed once beneath the collection.
        </p>
      </div>

      {/* Drag & Drop Zone */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragActive(true);
        }}
        onDragLeave={() => setDragActive(false)}
        onDrop={handleDropZone}
        onClick={() => totalCount < maxPhotos && fileInputRef.current?.click()}
        className={`cursor-pointer rounded-[2px] border-2 border-dashed p-5 text-center transition-colors ${
          dragActive
            ? 'border-[#1554C7] bg-[#1554C7]/5'
            : 'border-[#CBD5E1] bg-white hover:border-[#1554C7]'
        }`}
      >
        <Upload className="mx-auto h-5 w-5 text-[#1554C7]" />
        <p className="mt-1.5 text-xs font-semibold text-[#071B63]">
          Drag &amp; drop multiple photos here, or click to browse
        </p>
        <p className="mt-0.5 text-[11px] text-[#68738A]">
          Uploads directly to Cloudflare R2 · JPEG, PNG, or WebP · Up to 15 MB per photo · Max {maxPhotos} photos
        </p>
      </div>

      {feedback && (
        <div className="rounded-[2px] border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-950">
          {feedback}
        </div>
      )}

      {/* Pending / Failed Uploads Queue */}
      {pending.length > 0 && (
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#68738A]">
              Upload Queue ({pending.length})
            </p>
            {failedCount >= 2 && (
              <button
                type="button"
                onClick={retryAllFailed}
                className="inline-flex items-center gap-1 rounded-[2px] bg-red-700 px-2.5 py-1 text-[10px] font-semibold text-white hover:bg-red-800"
              >
                <RotateCcw className="h-3 w-3" /> Retry All Failed ({failedCount})
              </button>
            )}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {pending.map((p) => (
              <div
                key={p.localId}
                className={`rounded-[2px] border bg-white overflow-hidden ${
                  p.stage === 'error' ? 'border-red-300' : 'border-[#E4E9F2]'
                }`}
              >
                <div
                  className="relative aspect-[4/3] bg-[#F5F7FC] cursor-pointer group"
                  onClick={() => setPendingPreviewUrl({ url: p.previewUrl, name: p.file.name, size: p.file.size })}
                  title="Click to preview photo"
                >
                  <img
                    src={p.previewUrl}
                    alt={p.file.name}
                    className="h-full w-full object-cover"
                  />
                  <span className="opacity-0 group-hover:opacity-100 transition-opacity absolute inset-0 bg-[#041142]/35 flex items-center justify-center text-white">
                    <Eye className="h-5 w-5" />
                  </span>
                  <div className="absolute inset-x-0 bottom-0 bg-[#041142]/80 px-2 py-1 text-[10px] text-white flex items-center justify-between gap-2">
                    <span className="truncate">{p.file.name}</span>
                    <span className="shrink-0 font-mono-data">{formatBytes(p.file.size)}</span>
                  </div>
                </div>
                <div className="p-2.5 space-y-2">
                  {p.stage === 'error' ? (
                    <>
                      <p className="text-[11px] text-red-700 leading-snug">{p.error}</p>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => retryPending(p)}
                          className="inline-flex items-center gap-1 rounded-[2px] bg-[#071B63] px-2.5 py-1 text-[10px] font-semibold text-white hover:bg-[#1554C7]"
                        >
                          <RotateCcw className="h-3 w-3" /> Retry
                        </button>
                        <button
                          type="button"
                          onClick={() => cancelPending(p.localId)}
                          className="inline-flex items-center gap-1 rounded-[2px] border border-[#E4E9F2] px-2 py-1 text-[10px] font-semibold text-[#68738A] hover:text-red-700"
                        >
                          <Trash2 className="h-3 w-3" /> Remove
                        </button>
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="flex items-center justify-between text-[10px] font-semibold text-[#1554C7]">
                        <span className="inline-flex items-center gap-1">
                          <Loader2 className="h-3 w-3 animate-spin" />
                          {p.stage === 'presigning'
                            ? 'Preparing...'
                            : p.stage === 'uploading'
                              ? `Uploading ${p.progress}%`
                              : p.stage === 'verifying'
                                ? 'Verifying in R2...'
                                : p.stage === 'saving'
                                  ? 'Saving metadata...'
                                  : 'Queued...'}
                        </span>
                        <button
                          type="button"
                          onClick={() => cancelPending(p.localId)}
                          className="text-red-700 hover:underline inline-flex items-center gap-0.5"
                        >
                          <XCircle className="h-3 w-3" /> Cancel
                        </button>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-[#E4E9F2] overflow-hidden">
                        <div
                          className="h-full bg-[#1554C7] transition-all duration-150"
                          style={{ width: `${Math.max(4, p.progress)}%` }}
                        />
                      </div>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Uploaded & Saved Gallery Grid */}
      {items.length > 0 && (
        <div className="space-y-2">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#071B63]">
            Attached Photographs ({items.length}) — Ordered Display
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {items.map((item, idx) => (
              <div
                key={`${item.objectKey || item.url}-${idx}`}
                draggable
                onDragStart={() => setDraggedIndex(idx)}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragOverIndex(idx);
                }}
                onDragLeave={() => setDragOverIndex(null)}
                onDrop={(e) => {
                  e.preventDefault();
                  if (draggedIndex !== null && draggedIndex !== idx) {
                    moveItem(draggedIndex, idx);
                  }
                  setDraggedIndex(null);
                  setDragOverIndex(null);
                }}
                onDragEnd={() => {
                  setDraggedIndex(null);
                  setDragOverIndex(null);
                }}
                className={`rounded-[2px] border bg-white overflow-hidden transition-all ${
                  dragOverIndex === idx
                    ? 'border-[#1554C7] ring-2 ring-[#1554C7]/25'
                    : 'border-[#E4E9F2]'
                }`}
              >
                <div
                  className="relative aspect-[4/3] bg-[#F5F7FC] cursor-pointer group"
                  onClick={() => setPreviewIdx(idx)}
                  title="Click to preview photo"
                >
                  <img
                    src={safeUrl(item.url)}
                    alt={`${item.originalFilename || `Photo ${idx + 1}`}`}
                    className="h-full w-full object-cover"
                    referrerPolicy="no-referrer"
                  />
                  <span className="opacity-0 group-hover:opacity-100 transition-opacity absolute inset-0 bg-[#041142]/35 flex items-center justify-center text-white">
                    <span className="inline-flex items-center gap-1 rounded-[2px] bg-[#071B63]/90 px-2 py-1 text-[10px] font-semibold">
                      <Eye className="h-3 w-3" /> Preview
                    </span>
                  </span>
                  <span className="absolute top-2 left-2 inline-flex items-center gap-1 rounded-[2px] bg-[#071B63]/90 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                    <GripVertical className="h-3 w-3 cursor-grab" /> #{idx + 1}
                  </span>
                  {item.storageProvider === 'cloudflare-r2' && (
                    <span className="absolute top-2 right-2 inline-flex items-center gap-1 rounded-[2px] bg-emerald-700/90 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                      <CheckCircle2 className="h-2.5 w-2.5" /> R2
                    </span>
                  )}
                  {replacingIdx === idx && (
                    <div className="absolute inset-0 bg-[#041142]/70 flex items-center justify-center text-white text-xs font-semibold gap-2">
                      <Loader2 className="h-4 w-4 animate-spin" /> Replacing...
                    </div>
                  )}
                </div>

                <div className="p-2.5 space-y-2">
                  <div className="min-w-0">
                    <p className="text-[11px] font-medium text-[#17213A] truncate" title={item.originalFilename}>
                      {item.originalFilename}
                    </p>
                    <p className="text-[10px] text-[#68738A] font-mono-data">
                      {item.fileSize > 0 ? formatBytes(item.fileSize) : 'Existing photo'}
                      {item.mimeType ? ` · ${item.mimeType.replace('image/', '').toUpperCase()}` : ''}
                    </p>
                  </div>

                  <div className="flex items-center justify-between gap-1 border-t border-[#E4E9F2] pt-2">
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => moveItem(idx, idx - 1)}
                        className="p-1 rounded-[2px] border border-[#E4E9F2] text-[#071B63] hover:border-[#1554C7] disabled:opacity-35"
                        title="Move Left"
                        aria-label={`Move photo ${idx + 1} left`}
                      >
                        <ArrowLeft className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === items.length - 1}
                        onClick={() => moveItem(idx, idx + 1)}
                        className="p-1 rounded-[2px] border border-[#E4E9F2] text-[#071B63] hover:border-[#1554C7] disabled:opacity-35"
                        title="Move Right"
                        aria-label={`Move photo ${idx + 1} right`}
                      >
                        <ArrowRight className="h-3 w-3" />
                      </button>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={replacingIdx !== null}
                        onClick={() => {
                          setReplaceTargetIdx(idx);
                          replaceInputRef.current?.click();
                        }}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-[2px] border border-[#E4E9F2] text-[10px] font-semibold text-[#1554C7] hover:border-[#1554C7]"
                        title="Replace photo"
                      >
                        <RefreshCw className="h-2.5 w-2.5" /> Replace
                      </button>
                      <button
                        type="button"
                        disabled={replacingIdx !== null}
                        onClick={() => setRemoveTargetIdx(idx)}
                        className="p-1 rounded-[2px] border border-[#E4E9F2] text-red-700 hover:border-red-300 hover:bg-red-50"
                        title="Remove photo"
                        aria-label={`Remove photo ${idx + 1}`}
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
          {sharedCaption.trim() && (
            <p className="text-xs italic text-[#17213A] bg-white border border-[#E4E9F2] rounded-[2px] px-3 py-2">
              Shared gallery caption preview: {sharedCaption.trim()}
            </p>
          )}
        </div>
      )}

      {/* Existing R2 Library Picker Modal */}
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
              <h3 className="font-serif text-xl text-[#071B63]">
                Add Photos from Cloudflare R2 Library
              </h3>
              <button
                type="button"
                onClick={() => setLibraryOpen(false)}
                className="text-xs font-semibold text-[#68738A] hover:text-[#071B63]"
              >
                Done
              </button>
            </div>
            {r2ImageLibrary.length === 0 ? (
              <p className="py-8 text-center text-xs text-[#68738A]">
                No public JPEG, PNG, or WebP photos found in Cloudflare R2 yet. Upload photos directly above.
              </p>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 max-h-80 overflow-y-auto">
                {r2ImageLibrary.map((asset) => {
                  const alreadyAdded = items.some((i) => i.objectKey === asset.objectKey);
                  return (
                    <button
                      key={asset.id}
                      type="button"
                      disabled={alreadyAdded}
                      onClick={() => addFromLibrary(asset.id)}
                      className={`text-left rounded-[2px] border overflow-hidden ${
                        alreadyAdded
                          ? 'border-emerald-300 bg-emerald-50 opacity-75 cursor-default'
                          : 'border-[#E4E9F2] bg-white hover:border-[#1554C7]'
                      }`}
                    >
                      <img
                        src={safeUrl(asset.publicUrl)}
                        alt={asset.originalFilename}
                        className="h-24 w-full object-cover bg-[#F5F7FC]"
                        referrerPolicy="no-referrer"
                      />
                      <div className="p-2">
                        <p className="text-[11px] font-medium text-[#071B63] truncate">
                          {asset.originalFilename}
                        </p>
                        <p className="text-[10px] text-[#68738A] font-mono-data">
                          {alreadyAdded ? 'Already attached' : formatBytes(asset.fileSize)}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      <ConfirmDialog
        open={removeTargetIdx !== null}
        title="Remove Photograph from Publication?"
        description={
          removeTargetIdx !== null && items[removeTargetIdx]
            ? `Remove "${items[removeTargetIdx].originalFilename}" from this publication gallery? The underlying R2 file remains safely in Media Manager until you delete it there.`
            : ''
        }
        confirmLabel="Remove Photo"
        destructive
        onCancel={() => setRemoveTargetIdx(null)}
        onConfirm={confirmRemoveItem}
      />

      {/* Full-Size Gallery Photo Preview Lightbox */}
      {previewIdx !== null && items[previewIdx] && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Gallery photo preview"
          className="fixed inset-0 z-[140] flex items-center justify-center bg-[#041142]/90 p-4"
          onClick={() => setPreviewIdx(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-4xl rounded-[4px] bg-white p-4 shadow-2xl"
          >
            <div className="flex items-center justify-between gap-3 border-b border-[#E4E9F2] pb-2.5 mb-3">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[#071B63] truncate">
                  Photo {previewIdx + 1} of {items.length} — {items[previewIdx].originalFilename}
                </p>
                <p className="text-[10px] font-mono-data text-[#68738A]">
                  {items[previewIdx].fileSize > 0 ? formatBytes(items[previewIdx].fileSize) : 'Existing photo'}
                  {items[previewIdx].mimeType ? ` · ${items[previewIdx].mimeType}` : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewIdx(null)}
                className="p-1.5 rounded-[2px] border border-[#E4E9F2] text-[#68738A] hover:text-[#071B63]"
                aria-label="Close preview"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="relative bg-[#F5F7FC] rounded-[2px] overflow-hidden flex items-center justify-center max-h-[65vh]">
              <img
                src={safeUrl(items[previewIdx].url)}
                alt={items[previewIdx].originalFilename || `Photo ${previewIdx + 1}`}
                className="max-h-[65vh] w-auto object-contain"
                referrerPolicy="no-referrer"
              />
              {items.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={() => setPreviewIdx((previewIdx - 1 + items.length) % items.length)}
                    className="absolute left-3 top-1/2 -translate-y-1/2 rounded-full bg-[#071B63]/85 p-2 text-white hover:bg-[#1554C7]"
                    aria-label="Previous photo"
                  >
                    <ChevronLeft className="h-5 w-5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewIdx((previewIdx + 1) % items.length)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full bg-[#071B63]/85 p-2 text-white hover:bg-[#1554C7]"
                    aria-label="Next photo"
                  >
                    <ChevronRight className="h-5 w-5" />
                  </button>
                </>
              )}
            </div>
            {sharedCaption.trim() && (
              <p className="mt-3 text-xs italic text-[#17213A] border-l-2 border-[#1554C7] pl-3">
                {sharedCaption.trim()}
              </p>
            )}
          </div>
        </div>
      )}

      {/* Pending Local Photo Preview Modal */}
      {pendingPreviewUrl && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Selected photo preview"
          className="fixed inset-0 z-[140] flex items-center justify-center bg-[#041142]/90 p-4"
          onClick={() => setPendingPreviewUrl(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-3xl rounded-[4px] bg-white p-4 shadow-2xl"
          >
            <div className="flex items-center justify-between gap-3 border-b border-[#E4E9F2] pb-2.5 mb-3">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[#071B63] truncate">{pendingPreviewUrl.name}</p>
                <p className="text-[10px] font-mono-data text-[#68738A]">{formatBytes(pendingPreviewUrl.size)} · Selected for upload</p>
              </div>
              <button
                type="button"
                onClick={() => setPendingPreviewUrl(null)}
                className="p-1.5 rounded-[2px] border border-[#E4E9F2] text-[#68738A] hover:text-[#071B63]"
                aria-label="Close preview"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="bg-[#F5F7FC] rounded-[2px] overflow-hidden flex items-center justify-center max-h-[65vh]">
              <img
                src={pendingPreviewUrl.url}
                alt={pendingPreviewUrl.name}
                className="max-h-[65vh] w-auto object-contain"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
