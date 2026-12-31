import {
  DeleteObjectCommand,
  GetObjectCommand,
  HeadBucketCommand,
  HeadObjectCommand,
  ListObjectsV2Command,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { getR2Config } from './r2Config.js';
import { sanitizeDownloadFilename } from './validation.js';

let cachedClient = null;
let cachedSignature = '';

export function createR2S3Client(config = getR2Config()) {
  if (!config.configured) {
    throw new Error(
      `Cloudflare R2 is not configured. Missing server env vars: ${config.missingVars.join(', ')}`
    );
  }
  const sig = `${config.endpoint}|${config.region}|${config.bucketName}|${config.forcePathStyle}|${config.accessKeyId.slice(0, 4)}`;
  if (cachedClient && cachedSignature === sig) {
    return { client: cachedClient, config };
  }
  cachedClient = new S3Client({
    region: config.region,
    endpoint: config.endpoint,
    forcePathStyle: config.forcePathStyle,
    credentials: {
      accessKeyId: config.accessKeyId,
      secretAccessKey: config.secretAccessKey,
    },
    requestChecksumCalculation: 'WHEN_REQUIRED',
    responseChecksumValidation: 'WHEN_REQUIRED',
  });
  cachedSignature = sig;
  return { client: cachedClient, config };
}

export function resetR2ClientCache() {
  cachedClient = null;
  cachedSignature = '';
}

export async function testR2Connection(clientOverride) {
  const { client, config } = clientOverride || createR2S3Client();
  await client.send(new HeadBucketCommand({ Bucket: config.bucketName }));
  return { ok: true, bucketName: config.bucketName, region: config.region };
}

export async function createPresignedUploadUrl(
  { key, contentType, contentLength, expiresIn = 300 },
  clientOverride
) {
  const { client, config } = clientOverride || createR2S3Client();
  const cmd = new PutObjectCommand({
    Bucket: config.bucketName,
    Key: key,
    ContentType: contentType,
    ContentLength: contentLength,
  });
  const uploadUrl = await getSignedUrl(client, cmd, { expiresIn });
  return { uploadUrl, expiresIn, bucketName: config.bucketName };
}

export async function createPresignedReadUrl(
  { key, expiresIn = 120, disposition = 'inline', filename = '' },
  clientOverride
) {
  const { client, config } = clientOverride || createR2S3Client();
  const safeName = filename ? sanitizeDownloadFilename(filename) : '';
  const responseDisposition =
    disposition === 'attachment'
      ? `attachment${safeName ? `; filename="${safeName}"` : ''}`
      : safeName
        ? `inline; filename="${safeName}"`
        : 'inline';

  const cmd = new GetObjectCommand({
    Bucket: config.bucketName,
    Key: key,
    ResponseContentDisposition: responseDisposition,
  });
  return getSignedUrl(client, cmd, { expiresIn });
}

export async function headR2Object(key, clientOverride) {
  const { client, config } = clientOverride || createR2S3Client();
  try {
    const res = await client.send(
      new HeadObjectCommand({
        Bucket: config.bucketName,
        Key: key,
      })
    );
    return {
      exists: true,
      contentLength: Number(res.ContentLength || 0),
      contentType: String(res.ContentType || ''),
      etag: String(res.ETag || '').replace(/"/g, ''),
      lastModified: res.LastModified ? res.LastModified.toISOString() : '',
    };
  } catch (err) {
    const status = err?.$metadata?.httpStatusCode;
    const name = err?.name || err?.Code || '';
    if (status === 404 || name === 'NotFound' || name === 'NoSuchKey') {
      return { exists: false };
    }
    throw err;
  }
}

export async function putR2Buffer({ key, body, contentType }, clientOverride) {
  const { client, config } = clientOverride || createR2S3Client();
  await client.send(
    new PutObjectCommand({
      Bucket: config.bucketName,
      Key: key,
      Body: body,
      ContentType: contentType,
      ContentLength: body.length,
    })
  );
  return headR2Object(key, { client, config });
}

export async function deleteR2Object(key, clientOverride) {
  const { client, config } = clientOverride || createR2S3Client();
  await client.send(
    new DeleteObjectCommand({
      Bucket: config.bucketName,
      Key: key,
    })
  );
  const check = await headR2Object(key, { client, config });
  return { deleted: !check.exists };
}

export async function listR2Objects({ prefix = '', maxKeys = 100, continuationToken } = {}, clientOverride) {
  const { client, config } = clientOverride || createR2S3Client();
  const safeLimit = Math.min(Math.max(Number(maxKeys) || 50, 1), 100);
  const res = await client.send(
    new ListObjectsV2Command({
      Bucket: config.bucketName,
      Prefix: prefix || undefined,
      MaxKeys: safeLimit,
      ContinuationToken: continuationToken || undefined,
    })
  );
  return {
    objects: (res.Contents || []).map((item) => ({
      key: item.Key || '',
      size: Number(item.Size || 0),
      etag: String(item.ETag || '').replace(/"/g, ''),
      lastModified: item.LastModified ? item.LastModified.toISOString() : '',
    })),
    isTruncated: Boolean(res.IsTruncated),
    nextContinuationToken: res.NextContinuationToken || null,
  };
}
