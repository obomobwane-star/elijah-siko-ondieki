import {
  getAllowedOriginsForRequest,
  getFirebasePublicConfig,
  getMaxSizeBytesMap,
  getR2Config,
  getR2CorsPolicyDocument,
} from './r2Config.js';
import { verifyAdminRequest } from './auth.js';
import {
  createPresignedReadUrl,
  createPresignedUploadUrl,
  deleteR2Object,
  headR2Object,
  listR2Objects,
  putR2Buffer,
  testR2Connection,
} from './r2Client.js';
import {
  ALLOWED_CATEGORIES,
  buildPublicMediaUrl,
  generateObjectKey,
  isAllowedMimeForCategory,
  isPublicObjectKey,
  isValidObjectKey,
  validateFirebaseMigrationUrl,
  validateUploadRequest,
} from './validation.js';

export function sendJson(res, statusCode, payload, extraHeaders = {}) {
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cache-Control', 'no-store');
  for (const [k, v] of Object.entries(extraHeaders)) {
    res.setHeader(k, v);
  }
  res.end(JSON.stringify(payload));
}

export function applyApiCors(req, res, methods = 'GET,POST,DELETE,OPTIONS') {
  const origin = req.headers?.origin;
  const host = req.headers?.['x-forwarded-host'] || req.headers?.host || '';
  const allowed = getAllowedOriginsForRequest();

  let allowOrigin = '';
  if (typeof origin === 'string' && origin.length > 0) {
    if (allowed.has(origin)) {
      allowOrigin = origin;
    } else if (host) {
      try {
        const parsed = new URL(origin);
        if (parsed.host === String(host).split(',')[0].trim()) {
          allowOrigin = origin;
        }
      } catch {
        // Ignore invalid origin
      }
    }
  }

  if (allowOrigin) {
    res.setHeader('Access-Control-Allow-Origin', allowOrigin);
    res.setHeader('Vary', 'Origin');
  }
  res.setHeader('Access-Control-Allow-Methods', methods);
  res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type');

  if (req.method === 'OPTIONS') {
    res.statusCode = allowOrigin ? 204 : 403;
    res.end();
    return true;
  }
  return false;
}

export async function readJsonBody(req, maxBytes = 64 * 1024) {
  if (req.body && typeof req.body === 'object' && !Buffer.isBuffer(req.body)) {
    return req.body;
  }
  if (typeof req.body === 'string') {
    return req.body ? JSON.parse(req.body) : {};
  }
  const chunks = [];
  let total = 0;
  for await (const chunk of req) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    total += buf.length;
    if (total > maxBytes) {
      throw new Error('Request body too large.');
    }
    chunks.push(buf);
  }
  const raw = Buffer.concat(chunks).toString('utf8').trim();
  return raw ? JSON.parse(raw) : {};
}

export function getQueryParams(req) {
  if (req.query && typeof req.query === 'object') {
    return req.query;
  }
  const url = new URL(req.url || '/', 'http://localhost');
  const out = {};
  url.searchParams.forEach((v, k) => {
    out[k] = v;
  });
  return out;
}

function handleServerError(res, err, fallbackMessage) {
  const status = err?.$metadata?.httpStatusCode;
  if (status === 403) {
    return sendJson(res, 502, {
      error: 'Cloudflare R2 rejected credentials or bucket permissions. Check R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, and bucket scope.',
    });
  }
  if (status === 404) {
    return sendJson(res, 404, { error: 'Requested R2 bucket or object was not found.' });
  }
  console.error('[R2 API]', fallbackMessage, err?.name || err?.message || 'error');
  return sendJson(res, 500, { error: fallbackMessage });
}

function ensureConfigured(res, configOverride) {
  const cfg = configOverride || getR2Config();
  if (!cfg.configured) {
    sendJson(res, 503, {
      error: 'Cloudflare R2 storage is not configured in this server environment.',
      missingVars: cfg.missingVars,
    });
    return null;
  }
  return cfg;
}

export async function handleStatus(req, res, deps = {}) {
  if (applyApiCors(req, res, 'GET,OPTIONS')) return;
  if (req.method !== 'GET') return sendJson(res, 405, { error: 'Method not allowed.' });

  const auth = await verifyAdminRequest(req, deps.authOptions);
  if (!auth.ok) return sendJson(res, auth.status, { error: auth.error });

  const cfg = deps.r2Config || getR2Config();
  const maxBytes = getMaxSizeBytesMap();
  const query = getQueryParams(req);

  const response = {
    configured: cfg.configured,
    provider: 'cloudflare-r2',
    bucketName: cfg.bucketName,
    region: cfg.region,
    missingVars: cfg.missingVars,
    maxSizesMb: Object.fromEntries(
      Object.entries(maxBytes).map(([k, v]) => [k, Math.round(v / (1024 * 1024))])
    ),
    corsPolicy: getR2CorsPolicyDocument(),
    connectionVerified: false,
    connectionError: null,
  };

  if (cfg.configured && query.verify === 'true') {
    try {
      await testR2Connection(deps.clientOverride);
      response.connectionVerified = true;
    } catch (err) {
      response.connectionVerified = false;
      response.connectionError =
        err?.$metadata?.httpStatusCode === 403
          ? 'Credentials rejected by R2 bucket (HTTP 403).'
          : err?.$metadata?.httpStatusCode === 404
            ? `Bucket "${cfg.bucketName}" not found in R2.`
            : 'Unable to reach Cloudflare R2 endpoint.';
    }
  }

  return sendJson(res, 200, response);
}

export async function handlePresignUpload(req, res, deps = {}) {
  if (applyApiCors(req, res, 'POST,OPTIONS')) return;
  if (req.method !== 'POST') return sendJson(res, 405, { error: 'Method not allowed.' });

  const auth = await verifyAdminRequest(req, {
    ...(deps.authOptions || {}),
    requiredRoles: ['super_admin', 'editor', 'contributor'],
  });
  if (!auth.ok) return sendJson(res, auth.status, { error: auth.error });

  const cfg = ensureConfigured(res, deps.r2Config);
  if (!cfg) return;

  let body;
  try {
    body = await readJsonBody(req);
  } catch {
    return sendJson(res, 400, { error: 'Invalid JSON request body.' });
  }

  const validation = validateUploadRequest(body);
  if (!validation.ok) return sendJson(res, validation.status, { error: validation.error });

  // Contributors cannot upload branding assets or publish directly to public/branding
  if (auth.user.role === 'contributor' && validation.category === 'branding') {
    return sendJson(res, 403, { error: 'Only Editors and Super Admins can upload branding assets.' });
  }

  try {
    const objectKey = generateObjectKey(validation);
    const { uploadUrl, expiresIn, bucketName } = await createPresignedUploadUrl(
      {
        key: objectKey,
        contentType: validation.contentType,
        contentLength: validation.size,
        expiresIn: 300,
      },
      deps.clientOverride
    );

    return sendJson(res, 200, {
      uploadUrl,
      objectKey,
      publicUrl: validation.visibility === 'public' ? buildPublicMediaUrl(objectKey) : '',
      visibility: validation.visibility,
      category: validation.category,
      contentType: validation.contentType,
      size: validation.size,
      expiresIn,
      bucketName,
      storageProvider: 'cloudflare-r2',
      uploadedBy: auth.user.uid,
    });
  } catch (err) {
    return handleServerError(res, err, 'Failed to generate upload URL.');
  }
}

export async function handleVerifyUpload(req, res, deps = {}) {
  if (applyApiCors(req, res, 'POST,OPTIONS')) return;
  if (req.method !== 'POST') return sendJson(res, 405, { error: 'Method not allowed.' });

  const auth = await verifyAdminRequest(req, {
    ...(deps.authOptions || {}),
    requiredRoles: ['super_admin', 'editor', 'contributor'],
  });
  if (!auth.ok) return sendJson(res, auth.status, { error: auth.error });

  const cfg = ensureConfigured(res, deps.r2Config);
  if (!cfg) return;

  let body;
  try {
    body = await readJsonBody(req);
  } catch {
    return sendJson(res, 400, { error: 'Invalid JSON request body.' });
  }

  const objectKey = typeof body.objectKey === 'string' ? body.objectKey.trim() : '';
  if (!isValidObjectKey(objectKey)) {
    return sendJson(res, 400, { error: 'Invalid R2 object key.' });
  }

  const parts = objectKey.split('/');
  const visibility = parts[0];
  const category = parts[1];
  if (!ALLOWED_CATEGORIES.includes(category)) {
    return sendJson(res, 400, { error: 'Invalid media category in object key.' });
  }

  try {
    const info = await headR2Object(objectKey, deps.clientOverride);
    if (!info.exists) {
      return sendJson(res, 404, {
        verified: false,
        error: 'Uploaded object was not found in Cloudflare R2. Upload may have failed or been canceled.',
      });
    }

    const maxBytes = getMaxSizeBytesMap()[category];
    if (info.contentLength <= 0 || info.contentLength > maxBytes) {
      await deleteR2Object(objectKey, deps.clientOverride).catch(() => null);
      return sendJson(res, 400, {
        verified: false,
        error: 'Uploaded object size violated security limits and was removed.',
      });
    }

    if (info.contentType && !isAllowedMimeForCategory(category, info.contentType)) {
      await deleteR2Object(objectKey, deps.clientOverride).catch(() => null);
      return sendJson(res, 400, {
        verified: false,
        error: `Uploaded object MIME type "${info.contentType}" is not allowed and was removed.`,
      });
    }

    return sendJson(res, 200, {
      verified: true,
      objectKey,
      visibility,
      category,
      size: info.contentLength,
      contentType: info.contentType,
      etag: info.etag,
      lastModified: info.lastModified,
      publicUrl: visibility === 'public' ? buildPublicMediaUrl(objectKey) : '',
      storageProvider: 'cloudflare-r2',
      verifiedBy: auth.user.uid,
    });
  } catch (err) {
    return handleServerError(res, err, 'Failed to verify uploaded object in R2.');
  }
}

export async function handlePublicMedia(req, res, deps = {}) {
  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    res.end();
    return;
  }
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    return sendJson(res, 405, { error: 'Method not allowed.' });
  }

  const query = getQueryParams(req);
  const key = typeof query.key === 'string' ? query.key.trim() : '';

  if (!isValidObjectKey(key)) {
    return sendJson(res, 400, { error: 'Invalid media key.' });
  }
  // Strictly block private files from ever being served through the public endpoint.
  if (!isPublicObjectKey(key)) {
    return sendJson(res, 403, { error: 'Access denied. Private documents require administrator authentication.' });
  }

  const cfg = ensureConfigured(res, deps.r2Config);
  if (!cfg) return;

  try {
    const signedUrl = await createPresignedReadUrl(
      { key, expiresIn: 3600, disposition: 'inline' },
      deps.clientOverride
    );
    res.statusCode = 302;
    res.setHeader('Location', signedUrl);
    res.setHeader('Cache-Control', 'private, max-age=300');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.end();
  } catch (err) {
    return handleServerError(res, err, 'Failed to deliver media asset.');
  }
}

export async function handleSignedReadUrl(req, res, deps = {}) {
  if (applyApiCors(req, res, 'GET,OPTIONS')) return;
  if (req.method !== 'GET') return sendJson(res, 405, { error: 'Method not allowed.' });

  const auth = await verifyAdminRequest(req, {
    ...(deps.authOptions || {}),
    requiredRoles: ['super_admin', 'editor', 'contributor'],
  });
  if (!auth.ok) return sendJson(res, auth.status, { error: auth.error });

  const cfg = ensureConfigured(res, deps.r2Config);
  if (!cfg) return;

  const query = getQueryParams(req);
  const key = typeof query.key === 'string' ? query.key.trim() : '';
  const disposition = query.disposition === 'attachment' ? 'attachment' : 'inline';
  const filename = typeof query.filename === 'string' ? query.filename : '';

  if (!isValidObjectKey(key)) {
    return sendJson(res, 400, { error: 'Invalid R2 object key.' });
  }

  try {
    const info = await headR2Object(key, deps.clientOverride);
    if (!info.exists) {
      return sendJson(res, 404, { error: 'Object not found in Cloudflare R2.' });
    }
    const url = await createPresignedReadUrl(
      { key, expiresIn: 120, disposition, filename },
      deps.clientOverride
    );
    return sendJson(res, 200, {
      url,
      objectKey: key,
      expiresIn: 120,
      size: info.contentLength,
      contentType: info.contentType,
      etag: info.etag,
    });
  } catch (err) {
    return handleServerError(res, err, 'Failed to generate authenticated file access URL.');
  }
}

export async function handleReplaceObject(req, res, deps = {}) {
  if (applyApiCors(req, res, 'POST,OPTIONS')) return;
  if (req.method !== 'POST') return sendJson(res, 405, { error: 'Method not allowed.' });

  const auth = await verifyAdminRequest(req, {
    ...(deps.authOptions || {}),
    requiredRoles: ['super_admin', 'editor'],
  });
  if (!auth.ok) return sendJson(res, auth.status, { error: auth.error });

  const cfg = ensureConfigured(res, deps.r2Config);
  if (!cfg) return;

  let body;
  try {
    body = await readJsonBody(req);
  } catch {
    return sendJson(res, 400, { error: 'Invalid JSON request body.' });
  }

  const oldObjectKey = typeof body.oldObjectKey === 'string' ? body.oldObjectKey.trim() : '';
  const newObjectKey = typeof body.newObjectKey === 'string' ? body.newObjectKey.trim() : '';

  if (!isValidObjectKey(oldObjectKey) || !isValidObjectKey(newObjectKey)) {
    return sendJson(res, 400, { error: 'Valid oldObjectKey and newObjectKey are required.' });
  }
  if (oldObjectKey === newObjectKey) {
    return sendJson(res, 400, { error: 'Replacement object key must be different from the old key.' });
  }

  try {
    const newInfo = await headR2Object(newObjectKey, deps.clientOverride);
    if (!newInfo.exists) {
      return sendJson(res, 404, {
        error: 'Replacement object was not found in R2. Original file was kept untouched.',
      });
    }

    const del = await deleteR2Object(oldObjectKey, deps.clientOverride);
    const parts = newObjectKey.split('/');
    const visibility = parts[0];
    return sendJson(res, 200, {
      replaced: true,
      oldObjectKey,
      oldDeleted: del.deleted,
      newObjectKey,
      size: newInfo.contentLength,
      contentType: newInfo.contentType,
      etag: newInfo.etag,
      publicUrl: visibility === 'public' ? buildPublicMediaUrl(newObjectKey) : '',
    });
  } catch (err) {
    return handleServerError(res, err, 'Failed to replace R2 object.');
  }
}

export async function handleDeleteObject(req, res, deps = {}) {
  if (applyApiCors(req, res, 'DELETE,POST,OPTIONS')) return;
  if (req.method !== 'DELETE' && req.method !== 'POST') {
    return sendJson(res, 405, { error: 'Method not allowed.' });
  }

  const auth = await verifyAdminRequest(req, {
    ...(deps.authOptions || {}),
    requiredRoles: ['super_admin', 'editor'],
  });
  if (!auth.ok) return sendJson(res, auth.status, { error: auth.error });

  const cfg = ensureConfigured(res, deps.r2Config);
  if (!cfg) return;

  let body = {};
  if (
    req.body !== undefined ||
    req.method === 'POST' ||
    req.headers?.['content-type']?.includes('application/json')
  ) {
    try {
      body = await readJsonBody(req);
    } catch {
      body = {};
    }
  }
  const query = getQueryParams(req);
  const objectKey = String(body.objectKey || query.key || '').trim();

  if (!isValidObjectKey(objectKey)) {
    return sendJson(res, 400, { error: 'Valid R2 objectKey is required.' });
  }

  try {
    const result = await deleteR2Object(objectKey, deps.clientOverride);
    if (!result.deleted) {
      return sendJson(res, 502, {
        deleted: false,
        error: 'Delete request completed but object still appears in R2.',
      });
    }
    return sendJson(res, 200, {
      deleted: true,
      objectKey,
      deletedBy: auth.user.uid,
    });
  } catch (err) {
    return handleServerError(res, err, 'Failed to delete object from Cloudflare R2.');
  }
}

export async function handleListObjects(req, res, deps = {}) {
  if (applyApiCors(req, res, 'GET,OPTIONS')) return;
  if (req.method !== 'GET') return sendJson(res, 405, { error: 'Method not allowed.' });

  const auth = await verifyAdminRequest(req, {
    ...(deps.authOptions || {}),
    requiredRoles: ['super_admin', 'editor'],
  });
  if (!auth.ok) return sendJson(res, auth.status, { error: auth.error });

  const cfg = ensureConfigured(res, deps.r2Config);
  if (!cfg) return;

  const query = getQueryParams(req);
  const prefix = typeof query.prefix === 'string' ? query.prefix.trim() : '';
  if (prefix && (prefix.includes('..') || !/^(public|private)(\/[a-z0-9/_-]*)?$/.test(prefix))) {
    return sendJson(res, 400, { error: 'Invalid prefix filter.' });
  }

  try {
    const listing = await listR2Objects(
      {
        prefix,
        maxKeys: query.maxKeys ? Number(query.maxKeys) : 50,
        continuationToken:
          typeof query.continuationToken === 'string' ? query.continuationToken : undefined,
      },
      deps.clientOverride
    );
    return sendJson(res, 200, { ...listing, bucketName: cfg.bucketName });
  } catch (err) {
    return handleServerError(res, err, 'Failed to list objects in R2.');
  }
}

export async function handleMigrateUrl(req, res, deps = {}) {
  if (applyApiCors(req, res, 'POST,OPTIONS')) return;
  if (req.method !== 'POST') return sendJson(res, 405, { error: 'Method not allowed.' });

  const auth = await verifyAdminRequest(req, {
    ...(deps.authOptions || {}),
    requiredRoles: ['super_admin'],
  });
  if (!auth.ok) return sendJson(res, auth.status, { error: auth.error });

  const cfg = ensureConfigured(res, deps.r2Config);
  if (!cfg) return;

  let body;
  try {
    body = await readJsonBody(req);
  } catch {
    return sendJson(res, 400, { error: 'Invalid JSON request body.' });
  }

  const { storageBucket } = getFirebasePublicConfig();
  const urlCheck = validateFirebaseMigrationUrl(body.sourceUrl, storageBucket);
  if (!urlCheck.ok) return sendJson(res, 400, { error: urlCheck.error });

  const category = typeof body.category === 'string' ? body.category.trim().toLowerCase() : 'images';
  const visibility = body.visibility === 'private' ? 'private' : 'public';
  const filename = typeof body.filename === 'string' && body.filename.trim() ? body.filename.trim() : 'migrated-file';
  const fetchImpl = deps.fetchImpl || fetch;

  try {
    const sourceResp = await fetchImpl(urlCheck.url, {
      method: 'GET',
      redirect: 'error',
      signal: AbortSignal.timeout(20000),
    });
    if (!sourceResp.ok) {
      return sendJson(res, 502, {
        error: `Failed to fetch source file from Firebase Storage (HTTP ${sourceResp.status}).`,
      });
    }
    const contentType = (sourceResp.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
    const maxBytes = getMaxSizeBytesMap()[category] || getMaxSizeBytesMap().images;
    const arrayBuf = await sourceResp.arrayBuffer();
    const buffer = Buffer.from(arrayBuf);
    if (buffer.length === 0 || buffer.length > maxBytes) {
      return sendJson(res, 413, {
        error: `Source file size (${buffer.length} bytes) exceeds the ${Math.round(maxBytes / (1024 * 1024))} MB limit for "${category}".`,
      });
    }

    const mimeCheck = validateUploadRequest({
      filename,
      contentType,
      size: buffer.length,
      category,
      visibility,
    });
    if (!mimeCheck.ok) return sendJson(res, mimeCheck.status, { error: mimeCheck.error });

    const objectKey = generateObjectKey(mimeCheck);
    const verified = await putR2Buffer(
      { key: objectKey, body: buffer, contentType: mimeCheck.contentType },
      deps.clientOverride
    );
    if (!verified.exists) {
      return sendJson(res, 502, { error: 'Migrated object could not be verified in R2.' });
    }

    return sendJson(res, 200, {
      migrated: true,
      objectKey,
      publicUrl: visibility === 'public' ? buildPublicMediaUrl(objectKey) : '',
      sourceUrl: urlCheck.url,
      size: verified.contentLength,
      contentType: verified.contentType,
      etag: verified.etag,
      visibility,
      category,
      storageProvider: 'cloudflare-r2',
      originalPreserved: true,
    });
  } catch (err) {
    return handleServerError(res, err, 'Failed to migrate file to Cloudflare R2.');
  }
}
