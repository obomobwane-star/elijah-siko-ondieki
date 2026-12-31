import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { doc, setDoc } from 'firebase/firestore';
import {
  AlertTriangle,
  ArrowRightLeft,
  CheckCircle2,
  Cloud,
  Copy,
  Download,
  ExternalLink,
  Eye,
  FileText,
  Film,
  Image as ImageIcon,
  Loader2,
  Lock,
  Pencil,
  RefreshCw,
  RotateCcw,
  Search,
  Trash2,
  UploadCloud,
  X,
  XCircle,
} from 'lucide-react';
import { usePortal } from '../../contexts/PortalContext';
import { db } from '../../lib/firebase';
import {
  deleteR2Asset,
  findAssetUsageReferences,
  formatBytes,
  getR2SignedReadUrl,
  getR2Status,
  inferCategoryFromMime,
  migrateFirebaseUrlToR2,
  replaceR2AssetFile,
  uploadFileToR2,
  type R2StatusResponse,
  type R2UploadStage,
} from '../../lib/r2Client';
import { formatDate, formatFirebaseError, safeUrl } from '../../lib/utils';
import { ConfirmDialog } from '../../components/MotionPrimitives';
import type {
  R2LinkedEntityType,
  R2MediaAssetRecord,
  R2MediaCategory,
  R2MediaVisibility,
} from '../../lib/types';

interface UploadQueueItem {
  id: string;
  file: File;
  category: R2MediaCategory;
  visibility: R2MediaVisibility;
  title: string;
  linkedEntityType: R2LinkedEntityType;
  linkedEntityId: string;
  stage: R2UploadStage['stage'] | 'queued' | 'error' | 'canceled';
  progress: number;
  error?: string;
  objectKey?: string;
  controller?: AbortController;
}

interface FirebaseMigrationCandidate {
  id: string;
  label: string;
  sourceCollection: 'mediaItems' | 'reports' | 'settings';
  sourceField: string;
  docId: string;
  url: string;
  filename: string;
  category: R2MediaCategory;
  linkedEntityType: R2LinkedEntityType;
}

const inputCls =
  'w-full px-3 py-2 border border-[#E5E7EB] rounded-lg text-sm bg-white text-[#111827] focus:outline-none focus:border-[#3156A6] focus:ring-2 focus:ring-[#3156A6]/15';
const labelCls = 'block text-xs font-semibold text-[#111827] mb-1';
const btnPrimary =
  'px-4 py-2 rounded-lg bg-[#3156A6] text-white text-xs font-semibold hover:bg-[#111827] disabled:opacity-60 transition-colors shadow-sm inline-flex items-center gap-1.5';
const btnSecondary =
  'px-4 py-2 rounded-lg border border-[#E5E7EB] text-[#111827] text-xs font-medium hover:border-[#3156A6] hover:text-[#3156A6] bg-white transition-colors inline-flex items-center gap-1.5';

const R2_CORS_JSON = `[
  {
    "AllowedOrigins": [
      "https://www.elijahsiko.co.ke",
      "https://elijahsiko.co.ke",
      "https://elijah-siko-ondieki.vercel.app"
    ],
    "AllowedMethods": ["GET", "PUT", "HEAD"],
    "AllowedHeaders": ["Content-Type", "Content-Length", "Cache-Control", "If-Match", "If-None-Match"],
    "ExposeHeaders": ["ETag", "Content-Length", "Content-Type"],
    "MaxAgeSeconds": 3600
  }
]`;

const ACCEPT_ALL =
  'image/jpeg,image/png,image/webp,image/gif,image/avif,image/x-icon,video/mp4,video/webm,video/quicktime,application/pdf,.doc,.docx,.xls,.xlsx,.txt,.csv';

function stageLabel(stage: UploadQueueItem['stage']): string {
  switch (stage) {
    case 'queued': return 'Queued';
    case 'presigning': return 'Requesting secure upload URL...';
    case 'uploading': return 'Uploading directly to Cloudflare R2...';
    case 'verifying': return 'Verifying object in R2...';
    case 'saving': return 'Saving metadata to Firestore...';
    case 'done': return 'Uploaded & verified';
    case 'canceled': return 'Canceled';
    case 'error': return 'Failed';
  }
}

export const AdminMediaManagerModule: React.FC = () => {
  const {
    r2Assets,
    mediaItems,
    reports,
    settings,
    pageLayouts,
    projects,
    newsArticles,
    activities,
    isSuperAdmin,
    isEditor,
    refreshData,
    logAudit,
  } = usePortal();

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const replaceInputRef = useRef<HTMLInputElement | null>(null);

  const [status, setStatus] = useState<R2StatusResponse | null>(null);
  const [statusLoading, setStatusLoading] = useState(false);
  const [statusErr, setStatusErr] = useState<string | null>(null);

  const [uploadCategory, setUploadCategory] = useState<R2MediaCategory>('images');
  const [uploadVisibility, setUploadVisibility] = useState<R2MediaVisibility>('public');
  const [linkedEntityType, setLinkedEntityType] = useState<R2LinkedEntityType>('none');
  const [linkedEntityId, setLinkedEntityId] = useState('');
  const [dragActive, setDragActive] = useState(false);
  const [queue, setQueue] = useState<UploadQueueItem[]>([]);

  const [searchTerm, setSearchTerm] = useState('');
  const [catFilter, setCatFilter] = useState<string>('all');
  const [visFilter, setVisFilter] = useState<string>('all');
  const [providerFilter, setProviderFilter] = useState<string>('all');

  const [notice, setNotice] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null);
  const [editing, setEditing] = useState<R2MediaAssetRecord | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);

  const [previewAsset, setPreviewAsset] = useState<R2MediaAssetRecord | null>(null);
  const [previewSignedUrl, setPreviewSignedUrl] = useState<string | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<{
    asset: R2MediaAssetRecord;
    refs: string[];
  } | null>(null);
  const [deleting, setDeleting] = useState(false);

  const [replaceTarget, setReplaceTarget] = useState<R2MediaAssetRecord | null>(null);
  const [replacingId, setReplacingId] = useState<string | null>(null);

  const [showCorsPanel, setShowCorsPanel] = useState(false);
  const [showMigrationPanel, setShowMigrationPanel] = useState(false);
  const [migratingKey, setMigratingKey] = useState<string | null>(null);

  const loadStatus = useCallback(async (verify = false) => {
    setStatusLoading(true);
    setStatusErr(null);
    try {
      const res = await getR2Status(verify);
      setStatus(res);
    } catch (err) {
      setStatusErr(err instanceof Error ? err.message : 'Unable to check R2 status.');
    } finally {
      setStatusLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadStatus(false);
  }, [loadStatus]);

  const usageContext = useMemo(
    () => ({ settings, pageLayouts, projects, newsArticles, activities, mediaItems, reports }),
    [settings, pageLayouts, projects, newsArticles, activities, mediaItems, reports]
  );

  const filteredAssets = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    return r2Assets.filter((a) => {
      if (catFilter !== 'all' && a.mediaCategory !== catFilter) return false;
      if (visFilter !== 'all' && a.visibility !== visFilter) return false;
      if (providerFilter !== 'all' && a.storageProvider !== providerFilter) return false;
      if (term) {
        const hay = `${a.title} ${a.originalFilename} ${a.objectKey} ${a.altText || ''} ${a.mimeType}`.toLowerCase();
        if (!hay.includes(term)) return false;
      }
      return true;
    });
  }, [r2Assets, searchTerm, catFilter, visFilter, providerFilter]);

  const migrationCandidates = useMemo<FirebaseMigrationCandidate[]>(() => {
    const isFbUrl = (u?: string) =>
      Boolean(
        u &&
          (u.startsWith('https://firebasestorage.googleapis.com/') ||
            u.startsWith('https://storage.googleapis.com/'))
      );
    const items: FirebaseMigrationCandidate[] = [];
    for (const m of mediaItems) {
      if (isFbUrl(m.url)) {
        const guessedName = decodeURIComponent(m.url.split('/').pop()?.split('?')[0] || `${m.id}.jpg`);
        items.push({
          id: `media-${m.id}`,
          label: `Gallery (${m.mediaType}): ${m.title}`,
          sourceCollection: 'mediaItems',
          sourceField: 'url',
          docId: m.id,
          url: m.url,
          filename: guessedName.split('/').pop() || `${m.id}.jpg`,
          category: m.mediaType === 'video' ? 'videos' : 'images',
          linkedEntityType: 'none',
        });
      }
    }
    for (const r of reports) {
      if (isFbUrl(r.fileUrl)) {
        const guessedName = decodeURIComponent((r.fileUrl || '').split('/').pop()?.split('?')[0] || `${r.id}.pdf`);
        items.push({
          id: `report-${r.id}`,
          label: `Report: ${r.title}`,
          sourceCollection: 'reports',
          sourceField: 'fileUrl',
          docId: r.id,
          url: r.fileUrl || '',
          filename: guessedName.split('/').pop() || `${r.id}.pdf`,
          category: 'documents',
          linkedEntityType: 'report',
        });
      }
    }
    (['portraitUrl', 'heroImageUrl', 'logoUrl', 'faviconUrl'] as const).forEach((field) => {
      const val = settings[field];
      if (isFbUrl(val)) {
        const guessedName = decodeURIComponent((val || '').split('/').pop()?.split('?')[0] || `${field}.jpg`);
        items.push({
          id: `settings-${field}`,
          label: `Website Settings: ${field}`,
          sourceCollection: 'settings',
          sourceField: field,
          docId: 'site',
          url: val || '',
          filename: guessedName.split('/').pop() || `${field}.jpg`,
          category: 'branding',
          linkedEntityType: 'settings',
        });
      }
    });
    return items;
  }, [mediaItems, reports, settings]);

  const runQueueItem = useCallback(
    async (item: UploadQueueItem) => {
      const controller = new AbortController();
      setQueue((prev) =>
        prev.map((q) =>
          q.id === item.id ? { ...q, stage: 'presigning', progress: 2, error: undefined, controller } : q
        )
      );
      try {
        const result = await uploadFileToR2({
          file: item.file,
          category: item.category,
          visibility: item.visibility,
          title: item.title,
          linkedEntityType: item.linkedEntityType,
          linkedEntityId: item.linkedEntityId,
          signal: controller.signal,
          onStage: ({ stage, progress }) => {
            setQueue((prev) =>
              prev.map((q) => (q.id === item.id ? { ...q, stage, progress } : q))
            );
          },
        });
        await logAudit(
          'r2_upload',
          'r2MediaAsset',
          result.assetId,
          `Uploaded ${item.file.name} (${item.visibility}/${item.category}) to Cloudflare R2`
        );
        setQueue((prev) =>
          prev.map((q) =>
            q.id === item.id
              ? { ...q, stage: 'done', progress: 100, objectKey: result.objectKey, controller: undefined }
              : q
          )
        );
        await refreshData();
        setNotice({
          tone: 'ok',
          text: `"${item.file.name}" uploaded, verified in R2, and saved to Firestore.`,
        });
      } catch (err) {
        const canceled = err instanceof DOMException && err.name === 'AbortError';
        const message = canceled
          ? 'Upload canceled.'
          : err instanceof Error
            ? err.message
            : 'Upload failed.';
        setQueue((prev) =>
          prev.map((q) =>
            q.id === item.id
              ? { ...q, stage: canceled ? 'canceled' : 'error', error: message, controller: undefined }
              : q
          )
        );
        if (!canceled) {
          setNotice({ tone: 'err', text: `${item.file.name}: ${message}` });
        }
      }
    },
    [logAudit, refreshData]
  );

  const enqueueFiles = (files: FileList | File[]) => {
    const arr = Array.from(files);
    if (arr.length === 0) return;
    setNotice(null);
    const newItems: UploadQueueItem[] = arr.map((file) => {
      const inferred = inferCategoryFromMime(file.type, file.name);
      const effectiveCategory: R2MediaCategory =
        uploadCategory === 'branding' && inferred === 'images' ? 'branding' : inferred;
      return {
        id: `q-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        file,
        category: effectiveCategory,
        visibility: uploadVisibility,
        title: file.name.replace(/\.[^.]+$/, ''),
        linkedEntityType,
        linkedEntityId,
        stage: 'queued',
        progress: 0,
      };
    });
    setQueue((prev) => [...newItems, ...prev]);
    newItems.forEach((item) => {
      void runQueueItem(item);
    });
  };

  const handleOpenPreview = async (asset: R2MediaAssetRecord) => {
    setPreviewAsset(asset);
    setPreviewSignedUrl(null);
    if (asset.visibility === 'public' && asset.publicUrl) {
      setPreviewSignedUrl(asset.publicUrl);
      return;
    }
    setPreviewLoading(true);
    try {
      const signed = await getR2SignedReadUrl(asset.objectKey, 'inline', asset.originalFilename);
      setPreviewSignedUrl(signed.url);
    } catch (err) {
      setNotice({
        tone: 'err',
        text: err instanceof Error ? err.message : 'Unable to open private file.',
      });
    } finally {
      setPreviewLoading(false);
    }
  };

  const handleDownload = async (asset: R2MediaAssetRecord) => {
    try {
      const signed = await getR2SignedReadUrl(asset.objectKey, 'attachment', asset.originalFilename);
      const a = document.createElement('a');
      a.href = signed.url;
      a.download = asset.originalFilename;
      a.rel = 'noopener noreferrer';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    } catch (err) {
      setNotice({
        tone: 'err',
        text: err instanceof Error ? err.message : 'Unable to generate download URL.',
      });
    }
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing || !isEditor) return;
    setSavingEdit(true);
    setNotice(null);
    try {
      const updated = {
        objectKey: editing.objectKey,
        originalFilename: editing.originalFilename,
        title: editing.title.trim().slice(0, 160),
        caption: (editing.caption || '').trim().slice(0, 500),
        altText: (editing.altText || '').trim().slice(0, 240),
        mimeType: editing.mimeType,
        fileSize: editing.fileSize,
        uploadedAt: editing.uploadedAt,
        uploadedBy: editing.uploadedBy,
        mediaCategory: editing.mediaCategory,
        visibility: editing.visibility,
        storageProvider: editing.storageProvider,
        publicUrl: editing.visibility === 'public' ? editing.publicUrl || '' : '',
        previousUrl: editing.previousUrl || '',
        etag: editing.etag || '',
        linkedEntityType: editing.linkedEntityType || 'none',
        linkedEntityId: (editing.linkedEntityId || '').trim().slice(0, 128),
        status: editing.status,
        createdAt: editing.createdAt,
        updatedAt: new Date().toISOString(),
      };
      await setDoc(doc(db, 'r2MediaAssets', editing.id), updated);
      await logAudit('r2_update_meta', 'r2MediaAsset', editing.id, `Updated metadata for ${editing.title}`);
      await refreshData();
      setEditing(null);
      setNotice({ tone: 'ok', text: 'Media metadata updated in Firestore.' });
    } catch (err) {
      setNotice({ tone: 'err', text: formatFirebaseError(err, 'updating media metadata') });
    } finally {
      setSavingEdit(false);
    }
  };

  const handleReplaceFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    const target = replaceTarget;
    e.target.value = '';
    setReplaceTarget(null);
    if (!file || !target) return;
    setReplacingId(target.id);
    setNotice(null);
    try {
      const replaced = await replaceR2AssetFile(target, file);
      await logAudit(
        'r2_replace',
        'r2MediaAsset',
        target.id,
        `Replaced ${target.objectKey} with ${replaced.objectKey}`
      );
      await refreshData();
      setNotice({
        tone: 'ok',
        text: `File replaced and verified in R2. Note: if a CMS item references the old URL, update it with the new URL.`,
      });
    } catch (err) {
      setNotice({
        tone: 'err',
        text: err instanceof Error ? err.message : 'File replacement failed; original object was kept untouched.',
      });
    } finally {
      setReplacingId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget || !isEditor) return;
    const { asset } = deleteTarget;
    setDeleteTarget(null);
    setDeleting(true);
    setNotice(null);
    try {
      await deleteR2Asset(asset);
      await logAudit('r2_delete', 'r2MediaAsset', asset.id, `Deleted R2 object ${asset.objectKey}`);
      await refreshData();
      setNotice({ tone: 'ok', text: `"${asset.title}" deleted from Cloudflare R2 and Firestore.` });
    } catch (err) {
      setNotice({
        tone: 'err',
        text: err instanceof Error ? err.message : 'Failed to delete asset.',
      });
    } finally {
      setDeleting(false);
    }
  };

  const handleMigrateCandidate = async (cand: FirebaseMigrationCandidate) => {
    if (!isSuperAdmin) return;
    setMigratingKey(cand.id);
    setNotice(null);
    try {
      const asset = await migrateFirebaseUrlToR2({
        sourceUrl: cand.url,
        filename: cand.filename,
        category: cand.category,
        visibility: 'public',
        title: cand.label.replace(/^(Gallery|Report|Website Settings)[^:]*:\s*/, ''),
        linkedEntityType: cand.linkedEntityType,
        linkedEntityId: cand.docId,
      });
      await logAudit(
        'r2_migrate',
        'r2MediaAsset',
        asset.id,
        `Copied ${cand.sourceCollection}/${cand.docId} to R2 (Firebase original preserved)`
      );
      await refreshData();
      setNotice({
        tone: 'ok',
        text: `Copied "${cand.label}" to Cloudflare R2 and verified. The original Firebase Storage file was preserved untouched.`,
      });
    } catch (err) {
      setNotice({
        tone: 'err',
        text: err instanceof Error ? err.message : 'Migration failed.',
      });
    } finally {
      setMigratingKey(null);
    }
  };

  const copyText = (text: string, label: string) => {
    void navigator.clipboard.writeText(text).then(
      () => setNotice({ tone: 'ok', text: `${label} copied to clipboard.` }),
      () => setNotice({ tone: 'err', text: `Unable to copy ${label}.` })
    );
  };

  const stats = useMemo(() => {
    const totalBytes = r2Assets.reduce((sum, a) => sum + (Number(a.fileSize) || 0), 0);
    return {
      total: r2Assets.length,
      publicCount: r2Assets.filter((a) => a.visibility === 'public').length,
      privateCount: r2Assets.filter((a) => a.visibility === 'private').length,
      totalBytes,
    };
  }, [r2Assets]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-[0.16em] text-[#9A7B42] font-semibold mb-1">
            Cloudflare R2 Object Storage
          </p>
          <h2 className="font-serif-display text-3xl font-semibold text-[#111827]">
            Media Manager
          </h2>
          <p className="text-xs text-[#6B7280] mt-1">
            Upload, verify, organize, replace, and delete images, videos, and private documents securely using short-lived presigned URLs.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => setShowCorsPanel((v) => !v)} className={btnSecondary}>
            <Cloud className="w-3.5 h-3.5" /> CORS Policy
          </button>
          {isSuperAdmin && (
            <button type="button" onClick={() => setShowMigrationPanel((v) => !v)} className={btnSecondary}>
              <ArrowRightLeft className="w-3.5 h-3.5" /> Firebase Migration ({migrationCandidates.length})
            </button>
          )}
          <button
            type="button"
            disabled={statusLoading}
            onClick={() => void loadStatus(true)}
            className={btnPrimary}
          >
            {statusLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
            Test R2 Connection
          </button>
        </div>
      </div>

      {/* Connection Status Card */}
      <div className="bg-white border border-[#E5E7EB] rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            {status?.configured ? (
              status.connectionVerified ? (
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
                  <CheckCircle2 className="w-4 h-4" /> Connected &amp; Verified
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#3156A6]">
                  <Cloud className="w-4 h-4" /> Configured (click Test R2 Connection to verify live bucket access)
                </span>
              )
            ) : (
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700">
                <AlertTriangle className="w-4 h-4" /> Server R2 environment variables not configured in this runtime
              </span>
            )}
          </div>
          <p className="text-xs text-[#6B7280]">
            Bucket: <span className="font-mono-data text-[#111827]">{status?.bucketName || 'elijah-siko-media'}</span> · Region:{' '}
            <span className="font-mono-data text-[#111827]">{status?.region || 'auto'}</span> · Private bucket mode (no public bucket access required)
          </p>
          {status?.missingVars && status.missingVars.length > 0 && (
            <p className="text-xs text-amber-800">
              Missing server variables: <span className="font-mono-data">{status.missingVars.join(', ')}</span>
            </p>
          )}
          {status?.connectionError && (
            <p className="text-xs text-red-700">{status.connectionError}</p>
          )}
          {statusErr && <p className="text-xs text-red-700">{statusErr}</p>}
        </div>
        <div className="flex gap-5 text-center">
          <div>
            <p className="font-mono-data text-lg font-semibold text-[#111827]">{stats.total}</p>
            <p className="text-[10px] uppercase tracking-wider text-[#6B7280]">Assets</p>
          </div>
          <div>
            <p className="font-mono-data text-lg font-semibold text-emerald-700">{stats.publicCount}</p>
            <p className="text-[10px] uppercase tracking-wider text-[#6B7280]">Public</p>
          </div>
          <div>
            <p className="font-mono-data text-lg font-semibold text-[#6D28D9]">{stats.privateCount}</p>
            <p className="text-[10px] uppercase tracking-wider text-[#6B7280]">Private</p>
          </div>
          <div>
            <p className="font-mono-data text-lg font-semibold text-[#3156A6]">{formatBytes(stats.totalBytes)}</p>
            <p className="text-[10px] uppercase tracking-wider text-[#6B7280]">Tracked</p>
          </div>
        </div>
      </div>

      {notice && (
        <div
          className={`p-3.5 rounded-xl border text-sm flex items-center justify-between gap-3 ${
            notice.tone === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-red-50 border-red-200 text-red-900'
          }`}
        >
          <span>{notice.text}</span>
          <button type="button" onClick={() => setNotice(null)} className="text-xs opacity-70 hover:opacity-100">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* CORS Policy Helper */}
      {showCorsPanel && (
        <div className="bg-white border border-[#E5E7EB] rounded-xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-serif-display text-xl font-semibold text-[#111827]">
              Cloudflare R2 Bucket CORS Policy
            </h3>
            <button
              type="button"
              onClick={() => copyText(R2_CORS_JSON, 'CORS policy JSON')}
              className={btnSecondary}
            >
              <Copy className="w-3.5 h-3.5" /> Copy JSON
            </button>
          </div>
          <p className="text-xs text-[#6B7280]">
            Paste this exact policy into <strong>Cloudflare Dashboard → R2 → elijah-siko-media → Settings → CORS Policy</strong>. It allows direct browser uploads only from your verified domains (no wildcard origins).
          </p>
          <pre className="bg-[#111827] text-[#DCE6FF] text-xs p-4 rounded-lg overflow-x-auto font-mono-data">
            {R2_CORS_JSON}
          </pre>
        </div>
      )}

      {/* Super Admin Migration Tool */}
      {showMigrationPanel && isSuperAdmin && (
        <div className="bg-white border border-[#E5E7EB] rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-serif-display text-xl font-semibold text-[#111827]">
                Explicit Firebase Storage &rarr; R2 Copy Tool
              </h3>
              <p className="text-xs text-[#6B7280] mt-0.5">
                Copies selected Firebase Storage assets into Cloudflare R2 and verifies them. Original Firebase Storage files are never deleted automatically, so rollback is always preserved.
              </p>
            </div>
            <button type="button" onClick={() => setShowMigrationPanel(false)} className="text-xs text-[#6B7280]">
              Close
            </button>
          </div>
          {migrationCandidates.length === 0 ? (
            <p className="text-xs text-[#6B7280] py-4 text-center">
              No Firebase Storage URLs found in current Gallery, Reports, or Website Settings records.
            </p>
          ) : (
            <div className="divide-y divide-[#E5E7EB] border border-[#E5E7EB] rounded-lg max-h-72 overflow-y-auto">
              {migrationCandidates.map((cand) => {
                const alreadyCopied = r2Assets.some((a) => a.previousUrl === cand.url);
                return (
                  <div key={cand.id} className="p-3 flex flex-wrap items-center justify-between gap-3 text-xs">
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold text-[#111827] truncate">{cand.label}</p>
                      <p className="text-[#6B7280] truncate">{cand.filename} · {cand.category}</p>
                    </div>
                    {alreadyCopied ? (
                      <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
                        <CheckCircle2 className="w-3.5 h-3.5" /> Copied to R2
                      </span>
                    ) : (
                      <button
                        type="button"
                        disabled={Boolean(migratingKey) || !status?.configured}
                        onClick={() => void handleMigrateCandidate(cand)}
                        className={btnPrimary}
                      >
                        {migratingKey === cand.id ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <ArrowRightLeft className="w-3.5 h-3.5" />
                        )}
                        Copy &amp; Verify in R2
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Multi-file Upload Zone */}
      <div className="bg-white border border-[#E5E7EB] rounded-xl p-6 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <label className={labelCls}>Default Category</label>
            <select
              className={inputCls}
              value={uploadCategory}
              onChange={(e) => setUploadCategory(e.target.value as R2MediaCategory)}
            >
              <option value="images">Images (max {status?.maxSizesMb?.images ?? 15} MB)</option>
              <option value="branding" disabled={!isEditor}>Branding (max {status?.maxSizesMb?.branding ?? 5} MB)</option>
              <option value="videos">Videos (max {status?.maxSizesMb?.videos ?? 100} MB)</option>
              <option value="documents">Documents / PDF (max {status?.maxSizesMb?.documents ?? 25} MB)</option>
            </select>
          </div>
          <div>
            <label className={labelCls}>Visibility</label>
            <select
              className={inputCls}
              value={uploadVisibility}
              onChange={(e) => setUploadVisibility(e.target.value as R2MediaVisibility)}
            >
              <option value="public">Public (approved website media)</option>
              <option value="private">Private (admin authenticated only)</option>
            </select>
          </div>
          <div>
            <label className={labelCls}>Associated CMS Entity</label>
            <select
              className={inputCls}
              value={linkedEntityType}
              onChange={(e) => setLinkedEntityType(e.target.value as R2LinkedEntityType)}
            >
              <option value="none">None / General Library</option>
              <option value="page">Website Page</option>
              <option value="banner">Hero / Banner</option>
              <option value="project">Project</option>
              <option value="news">News Article</option>
              <option value="activity">Community Activity</option>
              <option value="report">Report / Publication</option>
              <option value="settings">Website Settings</option>
            </select>
          </div>
          <div>
            <label className={labelCls}>Entity ID (optional)</label>
            <input
              className={inputCls}
              placeholder="e.g. proj-123"
              value={linkedEntityId}
              onChange={(e) => setLinkedEntityId(e.target.value)}
            />
          </div>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept={ACCEPT_ALL}
          className="hidden"
          onChange={(e) => {
            if (e.target.files) enqueueFiles(e.target.files);
            e.target.value = '';
          }}
        />
        <input
          ref={replaceInputRef}
          type="file"
          accept={ACCEPT_ALL}
          className="hidden"
          onChange={(e) => void handleReplaceFileSelected(e)}
        />

        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragActive(true);
          }}
          onDragLeave={() => setDragActive(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragActive(false);
            if (e.dataTransfer.files) enqueueFiles(e.dataTransfer.files);
          }}
          onClick={() => fileInputRef.current?.click()}
          className={`border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition-colors ${
            dragActive
              ? 'border-[#3156A6] bg-[#F1F2F4]'
              : 'border-[#CBD5E1] hover:border-[#3156A6] bg-[#F1F2F4]/50'
          }`}
        >
          <UploadCloud className="w-8 h-8 mx-auto text-[#3156A6] mb-2" />
          <p className="text-sm font-semibold text-[#111827]">
            Drag and drop files here, or click to select multiple files
          </p>
          <p className="text-xs text-[#6B7280] mt-1">
            Allowed: JPG, PNG, WebP, GIF, AVIF, MP4, WebM, MOV, PDF, DOC, DOCX, XLS, XLSX, TXT, CSV. Executables, HTML, and SVG are blocked.
          </p>
          {uploadVisibility === 'private' && (
            <p className="text-xs font-medium text-[#6D28D9] mt-2 inline-flex items-center gap-1">
              <Lock className="w-3.5 h-3.5" /> Private files never receive a public URL and require verified admin sign-in to access.
            </p>
          )}
        </div>

        {/* Upload Queue */}
        {queue.length > 0 && (
          <div className="space-y-2 pt-2">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#6B7280]">
                Upload Queue ({queue.length})
              </p>
              <button
                type="button"
                onClick={() => setQueue((prev) => prev.filter((q) => q.stage === 'uploading' || q.stage === 'presigning' || q.stage === 'verifying' || q.stage === 'saving'))}
                className="text-xs text-[#3156A6] hover:underline"
              >
                Clear finished
              </button>
            </div>
            {queue.map((item) => {
              const active =
                item.stage === 'presigning' ||
                item.stage === 'uploading' ||
                item.stage === 'verifying' ||
                item.stage === 'saving';
              return (
                <div key={item.id} className="border border-[#E5E7EB] rounded-lg p-3 bg-white space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold text-[#111827] truncate">
                        {item.file.name}{' '}
                        <span className="font-normal text-[#6B7280]">
                          ({formatBytes(item.file.size)} · {item.visibility}/{item.category})
                        </span>
                      </p>
                      <p
                        className={`text-[11px] ${
                          item.stage === 'done'
                            ? 'text-emerald-700'
                            : item.stage === 'error'
                              ? 'text-red-700'
                              : item.stage === 'canceled'
                                ? 'text-amber-700'
                                : 'text-[#6B7280]'
                        }`}
                      >
                        {item.error || stageLabel(item.stage)}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {active && (
                        <button
                          type="button"
                          onClick={() => item.controller?.abort()}
                          className="text-xs text-red-700 hover:underline inline-flex items-center gap-1"
                        >
                          <XCircle className="w-3.5 h-3.5" /> Cancel
                        </button>
                      )}
                      {(item.stage === 'error' || item.stage === 'canceled') && (
                        <button
                          type="button"
                          onClick={() => void runQueueItem(item)}
                          className="text-xs text-[#3156A6] font-semibold hover:underline inline-flex items-center gap-1"
                        >
                          <RotateCcw className="w-3.5 h-3.5" /> Retry
                        </button>
                      )}
                      <span className="font-mono-data text-[11px] text-[#111827] w-9 text-right">
                        {item.progress}%
                      </span>
                    </div>
                  </div>
                  <div className="h-1.5 w-full bg-[#E5E7EB] rounded-full overflow-hidden">
                    <div
                      className={`h-full transition-all duration-150 ${
                        item.stage === 'done'
                          ? 'bg-emerald-600'
                          : item.stage === 'error'
                            ? 'bg-red-600'
                            : item.stage === 'canceled'
                              ? 'bg-amber-500'
                              : 'bg-[#3156A6]'
                      }`}
                      style={{ width: `${item.progress}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Filters */}
      <div className="bg-white border border-[#E5E7EB] rounded-xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="relative">
          <Search className="w-4 h-4 text-[#6B7280] absolute left-3 top-2.5" />
          <input
            type="text"
            placeholder="Search filename, title, key..."
            className={`${inputCls} pl-9`}
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
        <select className={inputCls} value={catFilter} onChange={(e) => setCatFilter(e.target.value)}>
          <option value="all">All Categories</option>
          <option value="images">Images</option>
          <option value="branding">Branding</option>
          <option value="videos">Videos</option>
          <option value="documents">Documents</option>
        </select>
        <select className={inputCls} value={visFilter} onChange={(e) => setVisFilter(e.target.value)}>
          <option value="all">All Visibility</option>
          <option value="public">Public only</option>
          <option value="private">Private only</option>
        </select>
        <select className={inputCls} value={providerFilter} onChange={(e) => setProviderFilter(e.target.value)}>
          <option value="all">All Providers</option>
          <option value="cloudflare-r2">Cloudflare R2</option>
          <option value="firebase-storage">Firebase Storage</option>
        </select>
      </div>

      {/* Assets Table */}
      <div className="bg-white border border-[#E5E7EB] rounded-xl overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="border-b border-[#E5E7EB] bg-[#F1F2F4] text-[11px] uppercase tracking-wider text-[#6B7280]">
              <th className="py-3 px-4">Preview &amp; File</th>
              <th className="py-3 px-4">Category / Visibility</th>
              <th className="py-3 px-4">Size &amp; Type</th>
              <th className="py-3 px-4">Uploaded</th>
              <th className="py-3 px-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E5E7EB]">
            {filteredAssets.map((asset) => {
              const isImage = asset.mimeType.startsWith('image/');
              const isVideo = asset.mimeType.startsWith('video/');
              return (
                <tr key={asset.id} className="hover:bg-[#F1F2F4]/60">
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-3 min-w-[220px]">
                      <div className="w-12 h-12 rounded-lg border border-[#E5E7EB] bg-[#F1F2F4] flex items-center justify-center overflow-hidden shrink-0">
                        {asset.visibility === 'public' && isImage && asset.publicUrl ? (
                          <img
                            src={safeUrl(asset.publicUrl)}
                            alt={asset.altText || asset.title}
                            className="w-full h-full object-cover"
                            referrerPolicy="no-referrer"
                          />
                        ) : isVideo ? (
                          <Film className="w-5 h-5 text-[#3156A6]" />
                        ) : isImage ? (
                          <ImageIcon className="w-5 h-5 text-[#6D28D9]" />
                        ) : (
                          <FileText className="w-5 h-5 text-[#111827]" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="font-semibold text-[#111827] truncate max-w-[260px]">{asset.title}</p>
                        <p className="text-[11px] text-[#6B7280] truncate max-w-[260px]">{asset.originalFilename}</p>
                        <p className="font-mono-data text-[10px] text-[#6B7280] truncate max-w-[260px]" title={asset.objectKey}>
                          {asset.objectKey}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="py-3 px-4 whitespace-nowrap">
                    <p className="font-medium text-[#111827] capitalize">{asset.mediaCategory}</p>
                    <p className={`text-[11px] font-semibold mt-0.5 ${asset.visibility === 'private' ? 'text-[#6D28D9]' : 'text-emerald-700'}`}>
                      {asset.visibility === 'private' ? 'Private (Auth)' : 'Public (Proxy)'}
                    </p>
                    <p className="text-[10px] text-[#6B7280]">{asset.storageProvider}</p>
                  </td>
                  <td className="py-3 px-4 whitespace-nowrap">
                    <p className="font-mono-data text-[#111827]">{formatBytes(asset.fileSize)}</p>
                    <p className="text-[11px] text-[#6B7280]">{asset.mimeType}</p>
                  </td>
                  <td className="py-3 px-4 whitespace-nowrap">
                    <p className="text-[#111827]">{formatDate(asset.uploadedAt)}</p>
                    <p className="font-mono-data text-[10px] text-[#6B7280] truncate max-w-[120px]" title={asset.uploadedBy}>
                      UID: {asset.uploadedBy}
                    </p>
                  </td>
                  <td className="py-3 px-4 text-right whitespace-nowrap space-x-1">
                    <button
                      type="button"
                      onClick={() => void handleOpenPreview(asset)}
                      className="p-1.5 text-[#3156A6] hover:bg-[#F1F2F4] rounded"
                      title="Preview"
                    >
                      <Eye className="w-4 h-4 inline" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDownload(asset)}
                      className="p-1.5 text-[#111827] hover:bg-[#F1F2F4] rounded"
                      title="Download (signed URL)"
                    >
                      <Download className="w-4 h-4 inline" />
                    </button>
                    {asset.visibility === 'public' && asset.publicUrl && (
                      <button
                        type="button"
                        onClick={() => copyText(asset.publicUrl || '', 'Public media URL')}
                        className="p-1.5 text-[#111827] hover:bg-[#F1F2F4] rounded"
                        title="Copy public URL"
                      >
                        <Copy className="w-4 h-4 inline" />
                      </button>
                    )}
                    {isEditor && (
                      <>
                        <button
                          type="button"
                          onClick={() => setEditing(asset)}
                          className="p-1.5 text-slate-600 hover:text-[#111827] rounded"
                          title="Edit metadata"
                        >
                          <Pencil className="w-4 h-4 inline" />
                        </button>
                        <button
                          type="button"
                          disabled={replacingId === asset.id}
                          onClick={() => {
                            setReplaceTarget(asset);
                            replaceInputRef.current?.click();
                          }}
                          className="p-1.5 text-[#6D28D9] hover:bg-[#F1F2F4] rounded"
                          title="Replace file"
                        >
                          {replacingId === asset.id ? (
                            <Loader2 className="w-4 h-4 inline animate-spin" />
                          ) : (
                            <RefreshCw className="w-4 h-4 inline" />
                          )}
                        </button>
                        <button
                          type="button"
                          disabled={deleting}
                          onClick={() => {
                            const refs = findAssetUsageReferences(asset, usageContext);
                            setDeleteTarget({ asset, refs });
                          }}
                          className="p-1.5 text-red-600 hover:text-red-800 rounded"
                          title="Delete file"
                        >
                          <Trash2 className="w-4 h-4 inline" />
                        </button>
                      </>
                    )}
                  </td>
                </tr>
              );
            })}
            {filteredAssets.length === 0 && (
              <tr>
                <td colSpan={5} className="py-10 text-center text-[#6B7280]">
                  {r2Assets.length === 0
                    ? 'No Cloudflare R2 assets uploaded yet. Drag files into the upload zone above to begin.'
                    : 'No assets match the current search or filter criteria.'}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Preview Modal */}
      {previewAsset && (
        <div
          className="fixed inset-0 z-[130] flex items-center justify-center bg-[#0B1220]/75 p-4"
          onClick={() => setPreviewAsset(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-3xl bg-white rounded-xl border border-[#E5E7EB] p-5 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-[#E5E7EB] pb-3">
              <div className="min-w-0">
                <h3 className="font-serif-display text-2xl font-semibold text-[#111827] truncate">
                  {previewAsset.title}
                </h3>
                <p className="text-xs text-[#6B7280]">
                  {previewAsset.originalFilename} · {formatBytes(previewAsset.fileSize)} · {previewAsset.visibility}
                </p>
              </div>
              <button type="button" onClick={() => setPreviewAsset(null)} className="text-[#6B7280] hover:text-[#111827]">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="min-h-[220px] flex items-center justify-center bg-[#F1F2F4] rounded-lg p-4 overflow-hidden">
              {previewLoading ? (
                <Loader2 className="w-6 h-6 animate-spin text-[#3156A6]" />
              ) : !previewSignedUrl ? (
                <p className="text-xs text-[#6B7280]">Unable to load preview.</p>
              ) : previewAsset.mimeType.startsWith('image/') ? (
                <img
                  src={previewSignedUrl}
                  alt={previewAsset.altText || previewAsset.title}
                  className="max-h-[420px] w-auto object-contain rounded"
                  referrerPolicy="no-referrer"
                />
              ) : previewAsset.mimeType.startsWith('video/') ? (
                <video
                  src={previewSignedUrl}
                  controls
                  className="max-h-[420px] w-full rounded bg-black"
                />
              ) : previewAsset.mimeType === 'application/pdf' ? (
                <iframe
                  src={previewSignedUrl}
                  title={previewAsset.title}
                  className="w-full h-[420px] rounded border border-[#E5E7EB]"
                />
              ) : (
                <a
                  href={previewSignedUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={btnPrimary}
                >
                  <ExternalLink className="w-3.5 h-3.5" /> Open Document
                </a>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Edit Metadata Modal */}
      {editing && (
        <div
          className="fixed inset-0 z-[130] flex items-center justify-center bg-[#0B1220]/70 p-4"
          onClick={() => setEditing(null)}
        >
          <form
            onSubmit={handleSaveEdit}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg bg-white rounded-xl border border-[#E5E7EB] p-6 space-y-4 shadow-2xl"
          >
            <h3 className="font-serif-display text-2xl font-semibold text-[#111827]">
              Edit Asset Metadata
            </h3>
            <div>
              <label className={labelCls}>Title *</label>
              <input
                required
                className={inputCls}
                value={editing.title}
                onChange={(e) => setEditing({ ...editing, title: e.target.value })}
              />
            </div>
            <div>
              <label className={labelCls}>Alt Text (SEO &amp; Accessibility)</label>
              <input
                className={inputCls}
                value={editing.altText || ''}
                onChange={(e) => setEditing({ ...editing, altText: e.target.value })}
              />
            </div>
            <div>
              <label className={labelCls}>Caption</label>
              <textarea
                rows={2}
                className={inputCls}
                value={editing.caption || ''}
                onChange={(e) => setEditing({ ...editing, caption: e.target.value })}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>Linked CMS Type</label>
                <select
                  className={inputCls}
                  value={editing.linkedEntityType || 'none'}
                  onChange={(e) =>
                    setEditing({ ...editing, linkedEntityType: e.target.value as R2LinkedEntityType })
                  }
                >
                  <option value="none">None</option>
                  <option value="page">Website Page</option>
                  <option value="banner">Hero / Banner</option>
                  <option value="project">Project</option>
                  <option value="news">News</option>
                  <option value="activity">Activity</option>
                  <option value="report">Report</option>
                  <option value="settings">Settings</option>
                </select>
              </div>
              <div>
                <label className={labelCls}>Linked ID</label>
                <input
                  className={inputCls}
                  value={editing.linkedEntityId || ''}
                  onChange={(e) => setEditing({ ...editing, linkedEntityId: e.target.value })}
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setEditing(null)} className={btnSecondary}>
                Cancel
              </button>
              <button type="submit" disabled={savingEdit} className={btnPrimary}>
                {savingEdit ? 'Saving...' : 'Save Metadata'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Safe Delete Confirmation with CMS Usage Warning */}
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete R2 Media Asset"
        description={
          deleteTarget
            ? deleteTarget.refs.length > 0
              ? `WARNING: "${deleteTarget.asset.title}" is currently referenced by: ${deleteTarget.refs.join(', ')}. Deleting it from Cloudflare R2 may cause broken links in those items. Delete anyway?`
              : `Permanently delete "${deleteTarget.asset.title}" (${deleteTarget.asset.objectKey}) from Cloudflare R2 and Firestore?`
            : ''
        }
        confirmLabel={deleteTarget && deleteTarget.refs.length > 0 ? 'Delete Anyway' : 'Delete Permanently'}
        destructive
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => void handleConfirmDelete()}
      />
    </div>
  );
};
