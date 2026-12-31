import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const ALLOWED_CORS_ORIGINS = [
  'https://www.elijahsiko.co.ke',
  'https://elijahsiko.co.ke',
  'https://elijah-siko-ondieki.vercel.app',
];

export const BOOTSTRAP_SUPER_ADMIN_EMAIL = 'mosiriagrow@gmail.com';

let cachedFirebaseConfig = null;

export function getFirebasePublicConfig() {
  if (cachedFirebaseConfig) return cachedFirebaseConfig;
  const candidates = [
    path.resolve(__dirname, '../../firebase-applet-config.json'),
    path.resolve(process.cwd(), 'firebase-applet-config.json'),
  ];
  for (const file of candidates) {
    if (fs.existsSync(file)) {
      const raw = JSON.parse(fs.readFileSync(file, 'utf8'));
      cachedFirebaseConfig = {
        projectId: String(raw.projectId || ''),
        firestoreDatabaseId: String(raw.firestoreDatabaseId || '(default)'),
        storageBucket: String(raw.storageBucket || ''),
      };
      return cachedFirebaseConfig;
    }
  }
  return {
    projectId: process.env.FIREBASE_PROJECT_ID || '',
    firestoreDatabaseId: process.env.FIREBASE_DATABASE_ID || '(default)',
    storageBucket: process.env.FIREBASE_STORAGE_BUCKET || '',
  };
}

function readPositiveInt(envVal, fallback) {
  const parsed = Number(envVal);
  return Number.isFinite(parsed) && parsed > 0 ? Math.floor(parsed) : fallback;
}

export function getMaxSizeBytesMap() {
  return {
    branding: readPositiveInt(process.env.R2_MAX_BRANDING_MB, 5) * 1024 * 1024,
    images: readPositiveInt(process.env.R2_MAX_IMAGE_MB, 15) * 1024 * 1024,
    documents: readPositiveInt(process.env.R2_MAX_DOCUMENT_MB, 25) * 1024 * 1024,
    videos: readPositiveInt(process.env.R2_MAX_VIDEO_MB, 100) * 1024 * 1024,
  };
}

export function getR2Config(env = process.env) {
  const accountId = (env.R2_ACCOUNT_ID || '').trim();
  const accessKeyId = (env.R2_ACCESS_KEY_ID || '').trim();
  const secretAccessKey = (env.R2_SECRET_ACCESS_KEY || '').trim();
  const bucketName = (env.R2_BUCKET_NAME || '').trim();
  const region = (env.R2_REGION || 'auto').trim() || 'auto';
  const rawEndpoint = (env.R2_ENDPOINT || '').trim();
  const endpoint =
    rawEndpoint || (accountId ? `https://${accountId}.r2.cloudflarestorage.com` : '');

  const missingVars = [];
  if (!accountId && !rawEndpoint) missingVars.push('R2_ACCOUNT_ID');
  if (!accessKeyId) missingVars.push('R2_ACCESS_KEY_ID');
  if (!secretAccessKey) missingVars.push('R2_SECRET_ACCESS_KEY');
  if (!bucketName) missingVars.push('R2_BUCKET_NAME');
  if (!endpoint) missingVars.push('R2_ENDPOINT');

  return {
    configured: missingVars.length === 0,
    missingVars,
    accountId,
    accessKeyId,
    secretAccessKey,
    bucketName: bucketName || 'elijah-siko-media',
    endpoint,
    region,
    forcePathStyle: Boolean(env.R2_FORCE_PATH_STYLE === 'true'),
  };
}

export function getAllowedOriginsForRequest(env = process.env) {
  const origins = new Set(ALLOWED_CORS_ORIGINS);
  if (env.APP_URL) {
    try {
      origins.add(new URL(env.APP_URL).origin);
    } catch {
      // Ignore malformed APP_URL
    }
  }
  if (env.VERCEL_URL) {
    origins.add(`https://${env.VERCEL_URL}`);
  }
  return origins;
}

export function getR2CorsPolicyDocument() {
  return [
    {
      AllowedOrigins: [...ALLOWED_CORS_ORIGINS],
      AllowedMethods: ['GET', 'PUT', 'HEAD'],
      AllowedHeaders: ['Content-Type', 'Content-Length', 'Cache-Control', 'If-Match', 'If-None-Match'],
      ExposeHeaders: ['ETag', 'Content-Length', 'Content-Type'],
      MaxAgeSeconds: 3600,
    },
  ];
}
