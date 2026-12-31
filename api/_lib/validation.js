import crypto from 'crypto';
import { getMaxSizeBytesMap } from './r2Config.js';

export const ALLOWED_CATEGORIES = ['images', 'branding', 'videos', 'documents'];
export const ALLOWED_VISIBILITIES = ['public', 'private'];

export const ALLOWED_MIME_BY_CATEGORY = {
  images: {
    'image/jpeg': ['.jpg', '.jpeg'],
    'image/png': ['.png'],
    'image/webp': ['.webp'],
    'image/gif': ['.gif'],
    'image/avif': ['.avif'],
  },
  branding: {
    'image/jpeg': ['.jpg', '.jpeg'],
    'image/png': ['.png'],
    'image/webp': ['.webp'],
    'image/avif': ['.avif'],
    'image/x-icon': ['.ico'],
    'image/vnd.microsoft.icon': ['.ico'],
  },
  videos: {
    'video/mp4': ['.mp4'],
    'video/webm': ['.webm'],
    'video/quicktime': ['.mov'],
  },
  documents: {
    'application/pdf': ['.pdf'],
    'application/msword': ['.doc'],
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document': ['.docx'],
    'application/vnd.ms-excel': ['.xls'],
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': ['.xlsx'],
    'text/plain': ['.txt'],
    'text/csv': ['.csv'],
  },
};

export const BLOCKED_EXTENSIONS = new Set([
  '.exe',
  '.dll',
  '.bat',
  '.cmd',
  '.com',
  '.msi',
  '.scr',
  '.ps1',
  '.sh',
  '.bash',
  '.zsh',
  '.php',
  '.phtml',
  '.jsp',
  '.asp',
  '.aspx',
  '.py',
  '.rb',
  '.pl',
  '.js',
  '.mjs',
  '.cjs',
  '.ts',
  '.jsx',
  '.tsx',
  '.html',
  '.htm',
  '.xhtml',
  '.svg',
  '.svgz',
  '.xml',
  '.jar',
  '.war',
  '.apk',
  '.ipa',
  '.dmg',
  '.pkg',
  '.deb',
  '.rpm',
  '.iso',
  '.zip',
  '.rar',
  '.7z',
  '.tar',
  '.gz',
  '.htaccess',
]);

const OBJECT_KEY_REGEX =
  /^(public|private)\/(images|branding|videos|documents)\/\d{4}\/\d{2}\/[a-f0-9-]{36}-[a-z0-9][a-z0-9_-]{0,60}\.[a-z0-9]{2,5}$/;

export function isValidObjectKey(key) {
  if (typeof key !== 'string') return false;
  if (key.length === 0 || key.length > 260) return false;
  if (key.includes('..') || key.includes('\\') || key.includes('\0') || key.startsWith('/')) {
    return false;
  }
  return OBJECT_KEY_REGEX.test(key);
}

export function isPublicObjectKey(key) {
  return isValidObjectKey(key) && key.startsWith('public/');
}

export function sanitizeBaseFilename(filename) {
  const withoutPath = String(filename || '').split(/[\\/]/).pop() || '';
  const dotIdx = withoutPath.lastIndexOf('.');
  const stem = dotIdx > 0 ? withoutPath.slice(0, dotIdx) : withoutPath;
  const clean = stem
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return clean || 'asset';
}

export function getExtension(filename) {
  const base = String(filename || '').split(/[\\/]/).pop() || '';
  const parts = base.toLowerCase().split('.');
  if (parts.length < 2) return '';
  return `.${parts[parts.length - 1]}`;
}

export function hasBlockedDoubleExtension(filename) {
  const base = String(filename || '').split(/[\\/]/).pop() || '';
  const parts = base.toLowerCase().split('.');
  if (parts.length <= 2) return false;
  for (let i = 1; i < parts.length; i += 1) {
    if (BLOCKED_EXTENSIONS.has(`.${parts[i]}`)) return true;
  }
  return false;
}

export function isAllowedMimeForCategory(category, contentType) {
  const map = ALLOWED_MIME_BY_CATEGORY[category];
  if (!map) return false;
  return Object.prototype.hasOwnProperty.call(map, String(contentType || '').toLowerCase());
}

export function validateUploadRequest(input) {
  const filename = typeof input?.filename === 'string' ? input.filename.trim() : '';
  const contentType =
    typeof input?.contentType === 'string' ? input.contentType.split(';')[0].trim().toLowerCase() : '';
  const size = Number(input?.size);
  const category = typeof input?.category === 'string' ? input.category.trim().toLowerCase() : '';
  const visibility =
    typeof input?.visibility === 'string' ? input.visibility.trim().toLowerCase() : 'public';

  if (!filename || filename.length > 240) {
    return { ok: false, status: 400, error: 'A valid filename is required (max 240 characters).' };
  }
  if (!ALLOWED_CATEGORIES.includes(category)) {
    return {
      ok: false,
      status: 400,
      error: `Invalid media category. Allowed: ${ALLOWED_CATEGORIES.join(', ')}.`,
    };
  }
  if (!ALLOWED_VISIBILITIES.includes(visibility)) {
    return {
      ok: false,
      status: 400,
      error: 'Invalid visibility. Allowed: public, private.',
    };
  }

  const ext = getExtension(filename);
  if (!ext || BLOCKED_EXTENSIONS.has(ext) || hasBlockedDoubleExtension(filename)) {
    return {
      ok: false,
      status: 400,
      error: `File type "${ext || 'unknown'}" is blocked for security reasons.`,
    };
  }

  const mimeMap = ALLOWED_MIME_BY_CATEGORY[category];
  const allowedExts = mimeMap[contentType];
  if (!allowedExts) {
    return {
      ok: false,
      status: 400,
      error: `MIME type "${contentType || 'unknown'}" is not permitted for category "${category}".`,
    };
  }
  if (!allowedExts.includes(ext)) {
    return {
      ok: false,
      status: 400,
      error: `File extension "${ext}" does not match declared MIME type "${contentType}".`,
    };
  }

  if (!Number.isFinite(size) || size <= 0) {
    return { ok: false, status: 400, error: 'File size must be greater than 0 bytes.' };
  }
  const maxBytes = getMaxSizeBytesMap()[category];
  if (size > maxBytes) {
    const maxMb = (maxBytes / (1024 * 1024)).toFixed(0);
    const actualMb = (size / (1024 * 1024)).toFixed(2);
    return {
      ok: false,
      status: 413,
      error: `File is ${actualMb} MB, exceeding the ${maxMb} MB limit for "${category}".`,
    };
  }

  const normalizedExt = allowedExts[0];
  return {
    ok: true,
    filename,
    contentType,
    size: Math.floor(size),
    category,
    visibility,
    ext: normalizedExt,
    safeStem: sanitizeBaseFilename(filename),
  };
}

export function generateObjectKey({ visibility, category, safeStem, ext, now = new Date() }) {
  const year = String(now.getUTCFullYear());
  const month = String(now.getUTCMonth() + 1).padStart(2, '0');
  const uuid = crypto.randomUUID();
  const key = `${visibility}/${category}/${year}/${month}/${uuid}-${safeStem}${ext}`;
  if (!isValidObjectKey(key)) {
    throw new Error('Generated object key failed safety validation.');
  }
  return key;
}

export function buildPublicMediaUrl(objectKey) {
  if (!isPublicObjectKey(objectKey)) return '';
  return `/api/r2/media?key=${encodeURIComponent(objectKey)}`;
}

export function sanitizeDownloadFilename(filename) {
  const base = String(filename || 'download').split(/[\\/]/).pop() || 'download';
  return base.replace(/[^a-zA-Z0-9._\- ]/g, '_').slice(0, 120) || 'download';
}

export function validateFirebaseMigrationUrl(rawUrl, configuredStorageBucket) {
  let parsed;
  try {
    parsed = new URL(String(rawUrl || '').trim());
  } catch {
    return { ok: false, error: 'Invalid source URL.' };
  }
  if (parsed.protocol !== 'https:') {
    return { ok: false, error: 'Only HTTPS Firebase Storage URLs can be migrated.' };
  }
  const host = parsed.hostname.toLowerCase();
  if (host !== 'firebasestorage.googleapis.com' && host !== 'storage.googleapis.com') {
    return {
      ok: false,
      error: 'Only official Firebase Storage URLs (firebasestorage.googleapis.com / storage.googleapis.com) are allowed.',
    };
  }
  const allowedBuckets = new Set();
  if (configuredStorageBucket) {
    allowedBuckets.add(configuredStorageBucket.toLowerCase());
    const prefix = configuredStorageBucket.split('.')[0];
    if (prefix) {
      allowedBuckets.add(`${prefix}.appspot.com`.toLowerCase());
      allowedBuckets.add(`${prefix}.firebasestorage.app`.toLowerCase());
    }
  }
  const pathLower = decodeURIComponent(parsed.pathname).toLowerCase();
  const matchesBucket = Array.from(allowedBuckets).some((b) => pathLower.includes(`/${b}/`));
  if (allowedBuckets.size > 0 && !matchesBucket) {
    return {
      ok: false,
      error: 'Source URL does not belong to this platform’s configured Firebase Storage bucket.',
    };
  }
  return { ok: true, url: parsed.toString() };
}
