import { deleteDoc, doc, setDoc } from 'firebase/firestore';
import { auth, db } from './firebase';
import { makeDocId } from './utils';
import type {
  ActivityRecord,
  MediaItemRecord,
  NewsArticleRecord,
  PageLayoutRecord,
  ProjectRecord,
  R2LinkedEntityType,
  R2MediaAssetRecord,
  R2MediaCategory,
  R2MediaVisibility,
  ReportRecord,
  SiteSettings,
} from './types';

export interface R2StatusResponse {
  configured: boolean;
  provider: string;
  bucketName: string;
  region: string;
  missingVars: string[];
  maxSizesMb: Record<R2MediaCategory, number>;
  corsPolicy: unknown[];
  connectionVerified: boolean;
  connectionError: string | null;
}

export interface R2UploadStage {
  stage: 'presigning' | 'uploading' | 'verifying' | 'saving' | 'done';
  progress: number;
}

export interface R2UploadParams {
  file: File;
  category: R2MediaCategory;
  visibility: R2MediaVisibility;
  title?: string;
  caption?: string;
  altText?: string;
  linkedEntityType?: R2LinkedEntityType;
  linkedEntityId?: string;
  signal?: AbortSignal;
  onStage?: (info: R2UploadStage) => void;
  saveMetadata?: boolean;
}

export interface R2VerifiedUploadResult {
  assetId: string;
  objectKey: string;
  publicUrl: string;
  contentType: string;
  size: number;
  etag: string;
  category: R2MediaCategory;
  visibility: R2MediaVisibility;
  metadata?: R2MediaAssetRecord;
}

async function getAuthHeader(): Promise<Record<string, string>> {
  const current = auth.currentUser;
  if (!current) {
    throw new Error('You must be signed in as an administrator to manage Cloudflare R2 files.');
  }
  const token = await current.getIdToken();
  return {
    Authorization: `Bearer ${token}`,
  };
}

async function parseApiResponse<T>(resp: Response, fallback: string): Promise<T> {
  const text = await resp.text();
  let json: Record<string, unknown> = {};
  if (text) {
    try {
      json = JSON.parse(text) as Record<string, unknown>;
    } catch {
      if (!resp.ok) throw new Error(`${fallback} (HTTP ${resp.status}).`);
      throw new Error('Unexpected non-JSON response from server API.');
    }
  }
  if (!resp.ok) {
    const errMsg = typeof json.error === 'string' ? json.error : fallback;
    throw new Error(errMsg);
  }
  return json as T;
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function inferCategoryFromMime(mimeType: string, filename = ''): R2MediaCategory {
  const lower = (mimeType || '').toLowerCase();
  const name = filename.toLowerCase();
  if (lower.startsWith('video/') || /\.(mp4|webm|mov)$/.test(name)) return 'videos';
  if (lower.startsWith('image/') || /\.(jpg|jpeg|png|webp|gif|avif|ico)$/.test(name)) return 'images';
  return 'documents';
}

export async function getR2Status(verify = false): Promise<R2StatusResponse> {
  const headers = await getAuthHeader();
  const resp = await fetch(`/api/r2/status${verify ? '?verify=true' : ''}`, {
    method: 'GET',
    headers,
    cache: 'no-store',
  });
  return parseApiResponse<R2StatusResponse>(resp, 'Unable to read Cloudflare R2 status');
}

function putFileWithProgress(
  uploadUrl: string,
  file: File,
  contentType: string,
  onProgress: (pct: number) => void,
  signal?: AbortSignal
): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException('Upload canceled by user.', 'AbortError'));
      return;
    }

    const xhr = new XMLHttpRequest();
    xhr.open('PUT', uploadUrl, true);
    xhr.setRequestHeader('Content-Type', contentType);

    const onAbort = () => {
      xhr.abort();
      reject(new DOMException('Upload canceled by user.', 'AbortError'));
    };

    if (signal) {
      signal.addEventListener('abort', onAbort, { once: true });
    }

    xhr.upload.onprogress = (ev) => {
      if (ev.lengthComputable && ev.total > 0) {
        onProgress(Math.round((ev.loaded / ev.total) * 100));
      }
    };

    xhr.onload = () => {
      if (signal) signal.removeEventListener('abort', onAbort);
      if (xhr.status >= 200 && xhr.status < 300) {
        onProgress(100);
        resolve();
      } else {
        reject(
          new Error(
            `Direct upload to Cloudflare R2 failed (HTTP ${xhr.status}). Check R2 bucket CORS policy and retry.`
          )
        );
      }
    };

    xhr.onerror = () => {
      if (signal) signal.removeEventListener('abort', onAbort);
      reject(
        new Error(
          'Network or CORS error while uploading directly to Cloudflare R2. Verify bucket CORS allows this site origin.'
        )
      );
    };

    xhr.onabort = () => {
      if (signal) signal.removeEventListener('abort', onAbort);
      reject(new DOMException('Upload canceled by user.', 'AbortError'));
    };

    xhr.send(file);
  });
}

export async function uploadFileToR2(params: R2UploadParams): Promise<R2VerifiedUploadResult> {
  const {
    file,
    category,
    visibility,
    title,
    caption = '',
    altText = '',
    linkedEntityType = 'none',
    linkedEntityId = '',
    signal,
    onStage,
    saveMetadata = true,
  } = params;

  const user = auth.currentUser;
  if (!user) {
    throw new Error('You must be signed in as an administrator to upload files.');
  }

  const contentType = file.type || '';
  onStage?.({ stage: 'presigning', progress: 5 });

  const authHeaders = await getAuthHeader();
  const presignResp = await fetch('/api/r2/presign-upload', {
    method: 'POST',
    headers: { ...authHeaders, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      filename: file.name,
      contentType,
      size: file.size,
      category,
      visibility,
    }),
    signal,
  });

  const presign = await parseApiResponse<{
    uploadUrl: string;
    objectKey: string;
    publicUrl: string;
    contentType: string;
    size: number;
    visibility: R2MediaVisibility;
    category: R2MediaCategory;
  }>(presignResp, 'Failed to request upload URL');

  onStage?.({ stage: 'uploading', progress: 10 });
  await putFileWithProgress(
    presign.uploadUrl,
    file,
    presign.contentType,
    (pct) => onStage?.({ stage: 'uploading', progress: Math.max(10, Math.min(88, Math.round(10 + pct * 0.78))) }),
    signal
  );

  onStage?.({ stage: 'verifying', progress: 92 });
  const verifyResp = await fetch('/api/r2/verify-upload', {
    method: 'POST',
    headers: { ...authHeaders, 'Content-Type': 'application/json' },
    body: JSON.stringify({ objectKey: presign.objectKey }),
    signal,
  });

  const verified = await parseApiResponse<{
    verified: boolean;
    objectKey: string;
    publicUrl: string;
    contentType: string;
    size: number;
    etag: string;
    visibility: R2MediaVisibility;
    category: R2MediaCategory;
  }>(verifyResp, 'Upload verification failed in Cloudflare R2');

  if (!verified.verified) {
    throw new Error('Cloudflare R2 did not confirm the uploaded object exists.');
  }

  const assetId = makeDocId('r2');
  const now = new Date().toISOString();
  const cleanTitle = (title?.trim() || file.name.replace(/\.[^.]+$/, '') || 'Uploaded Asset').slice(0, 160);

  let metadata: R2MediaAssetRecord | undefined;
  if (saveMetadata) {
    onStage?.({ stage: 'saving', progress: 96 });
    const record: Omit<R2MediaAssetRecord, 'id'> = {
      objectKey: verified.objectKey,
      originalFilename: file.name.slice(0, 240),
      title: cleanTitle,
      caption: caption.trim().slice(0, 500),
      altText: altText.trim().slice(0, 240),
      mimeType: verified.contentType || presign.contentType,
      fileSize: verified.size,
      uploadedAt: now,
      uploadedBy: user.uid,
      mediaCategory: verified.category,
      visibility: verified.visibility,
      storageProvider: 'cloudflare-r2',
      publicUrl: verified.visibility === 'public' ? verified.publicUrl : '',
      etag: (verified.etag || '').slice(0, 128),
      linkedEntityType,
      linkedEntityId: linkedEntityId.trim().slice(0, 128),
      status: 'ready',
      createdAt: now,
      updatedAt: now,
    };
    await setDoc(doc(db, 'r2MediaAssets', assetId), record);
    metadata = { id: assetId, ...record };
  }

  onStage?.({ stage: 'done', progress: 100 });
  return {
    assetId,
    objectKey: verified.objectKey,
    publicUrl: verified.visibility === 'public' ? verified.publicUrl : '',
    contentType: verified.contentType || presign.contentType,
    size: verified.size,
    etag: verified.etag || '',
    category: verified.category,
    visibility: verified.visibility,
    metadata,
  };
}

export async function getR2SignedReadUrl(
  objectKey: string,
  disposition: 'inline' | 'attachment' = 'inline',
  filename = ''
): Promise<{ url: string; expiresIn: number; size: number; contentType: string }> {
  const headers = await getAuthHeader();
  const q = new URLSearchParams({ key: objectKey, disposition });
  if (filename) q.set('filename', filename);
  const resp = await fetch(`/api/r2/signed-url?${q.toString()}`, {
    method: 'GET',
    headers,
    cache: 'no-store',
  });
  return parseApiResponse(resp, 'Unable to generate temporary access URL');
}

export async function replaceR2AssetFile(
  existing: R2MediaAssetRecord,
  newFile: File,
  signal?: AbortSignal,
  onStage?: (info: R2UploadStage) => void
): Promise<R2MediaAssetRecord> {
  // Step 1: Upload and verify the replacement object FIRST without touching the existing object
  const uploaded = await uploadFileToR2({
    file: newFile,
    category: existing.mediaCategory,
    visibility: existing.visibility,
    title: existing.title,
    caption: existing.caption,
    altText: existing.altText,
    linkedEntityType: existing.linkedEntityType,
    linkedEntityId: existing.linkedEntityId,
    signal,
    onStage,
    saveMetadata: false,
  });

  // Step 2: Atomically verify new object exists and delete old object from R2
  const headers = await getAuthHeader();
  const replaceResp = await fetch('/api/r2/replace', {
    method: 'POST',
    headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      oldObjectKey: existing.objectKey,
      newObjectKey: uploaded.objectKey,
    }),
    signal,
  });
  const replaced = await parseApiResponse<{
    replaced: boolean;
    newObjectKey: string;
    publicUrl: string;
    size: number;
    contentType: string;
    etag: string;
  }>(replaceResp, 'Failed to swap replacement object in R2');

  // Step 3: Update the Firestore record keeping previousUrl for traceability
  const now = new Date().toISOString();
  const updated: Omit<R2MediaAssetRecord, 'id'> = {
    objectKey: replaced.newObjectKey,
    originalFilename: newFile.name.slice(0, 240),
    title: existing.title,
    caption: existing.caption || '',
    altText: existing.altText || '',
    mimeType: replaced.contentType || uploaded.contentType,
    fileSize: replaced.size,
    uploadedAt: now,
    uploadedBy: existing.uploadedBy,
    mediaCategory: existing.mediaCategory,
    visibility: existing.visibility,
    storageProvider: 'cloudflare-r2',
    publicUrl: existing.visibility === 'public' ? replaced.publicUrl : '',
    previousUrl: existing.publicUrl || '',
    etag: (replaced.etag || '').slice(0, 128),
    linkedEntityType: existing.linkedEntityType || 'none',
    linkedEntityId: existing.linkedEntityId || '',
    status: 'ready',
    createdAt: existing.createdAt,
    updatedAt: now,
  };

  await setDoc(doc(db, 'r2MediaAssets', existing.id), updated);
  return { id: existing.id, ...updated };
}

export async function deleteR2Asset(asset: R2MediaAssetRecord): Promise<void> {
  if (asset.storageProvider === 'cloudflare-r2' && asset.objectKey) {
    const headers = await getAuthHeader();
    const resp = await fetch('/api/r2/object', {
      method: 'DELETE',
      headers: { ...headers, 'Content-Type': 'application/json' },
      body: JSON.stringify({ objectKey: asset.objectKey }),
    });
    await parseApiResponse<{ deleted: boolean }>(resp, 'Failed to delete file from Cloudflare R2');
  }
  await deleteDoc(doc(db, 'r2MediaAssets', asset.id));
}

export async function migrateFirebaseUrlToR2(params: {
  sourceUrl: string;
  filename: string;
  category: R2MediaCategory;
  visibility: R2MediaVisibility;
  title: string;
  linkedEntityType?: R2LinkedEntityType;
  linkedEntityId?: string;
}): Promise<R2MediaAssetRecord> {
  const user = auth.currentUser;
  if (!user) throw new Error('Administrator sign-in required.');
  const headers = await getAuthHeader();
  const resp = await fetch('/api/r2/migrate-url', {
    method: 'POST',
    headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      sourceUrl: params.sourceUrl,
      filename: params.filename,
      category: params.category,
      visibility: params.visibility,
    }),
  });
  const res = await parseApiResponse<{
    migrated: boolean;
    objectKey: string;
    publicUrl: string;
    sourceUrl: string;
    size: number;
    contentType: string;
    etag: string;
    visibility: R2MediaVisibility;
    category: R2MediaCategory;
  }>(resp, 'Migration to Cloudflare R2 failed');

  const assetId = makeDocId('r2');
  const now = new Date().toISOString();
  const record: Omit<R2MediaAssetRecord, 'id'> = {
    objectKey: res.objectKey,
    originalFilename: params.filename.slice(0, 240),
    title: params.title.slice(0, 160),
    caption: 'Migrated from Firebase Storage (original file preserved)',
    altText: '',
    mimeType: res.contentType,
    fileSize: res.size,
    uploadedAt: now,
    uploadedBy: user.uid,
    mediaCategory: res.category,
    visibility: res.visibility,
    storageProvider: 'cloudflare-r2',
    publicUrl: res.visibility === 'public' ? res.publicUrl : '',
    previousUrl: res.sourceUrl.slice(0, 1000),
    etag: (res.etag || '').slice(0, 128),
    linkedEntityType: params.linkedEntityType || 'none',
    linkedEntityId: params.linkedEntityId || '',
    status: 'ready',
    createdAt: now,
    updatedAt: now,
  };
  await setDoc(doc(db, 'r2MediaAssets', assetId), record);
  return { id: assetId, ...record };
}

export function findAssetUsageReferences(
  asset: R2MediaAssetRecord,
  data: {
    settings: SiteSettings;
    pageLayouts: PageLayoutRecord[];
    projects: ProjectRecord[];
    newsArticles: NewsArticleRecord[];
    activities: ActivityRecord[];
    mediaItems: MediaItemRecord[];
    reports: ReportRecord[];
  }
): string[] {
  const needles = [asset.publicUrl, asset.objectKey].filter(
    (s): s is string => typeof s === 'string' && s.length > 0
  );
  if (needles.length === 0) return [];
  const matches = (str?: string | null) =>
    Boolean(str && needles.some((n) => str.includes(n)));

  const refs: string[] = [];
  if (
    matches(data.settings.heroImageUrl) ||
    matches(data.settings.portraitUrl) ||
    matches(data.settings.logoUrl) ||
    matches(data.settings.faviconUrl)
  ) {
    refs.push('Website Settings (branding/hero)');
  }
  for (const layout of data.pageLayouts) {
    const allSections = [...(layout.draftSections || []), ...(layout.publishedSections || [])];
    if (allSections.some((s) => matches(s.imageUrl))) {
      refs.push(`Page Builder: ${layout.title}`);
    }
  }
  for (const p of data.projects) {
    if (
      matches(p.coverImageUrl) ||
      p.beforeImageUrls?.some(matches) ||
      p.duringImageUrls?.some(matches) ||
      p.afterImageUrls?.some(matches) ||
      p.documentUrls?.some(matches)
    ) {
      refs.push(`Project: ${p.title}`);
    }
  }
  for (const n of data.newsArticles) {
    if (
      matches(n.coverImageUrl) ||
      matches(n.videoUrl) ||
      n.galleryImageUrls?.some(matches) ||
      n.galleryMedia?.some((m) => matches(m.url) || matches(m.objectKey))
    ) {
      refs.push(`News: ${n.title}`);
    }
  }
  for (const a of data.activities) {
    if (a.imageUrls?.some(matches) || a.documentUrls?.some(matches)) {
      refs.push(`Activity: ${a.title}`);
    }
  }
  for (const m of data.mediaItems) {
    if (matches(m.url) || matches(m.thumbnailUrl)) {
      refs.push(`Gallery: ${m.title}`);
    }
  }
  for (const r of data.reports) {
    if (matches(r.fileUrl)) {
      refs.push(`Report: ${r.title}`);
    }
  }
  return Array.from(new Set(refs));
}
