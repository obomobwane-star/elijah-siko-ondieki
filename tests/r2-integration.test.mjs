import assert from 'node:assert/strict';
import http from 'node:http';
import { createLocalJWKSet, exportJWK, generateKeyPair, SignJWT } from 'jose';
import { S3Client } from '@aws-sdk/client-s3';
import {
  handleDeleteObject,
  handleMigrateUrl,
  handlePresignUpload,
  handlePublicMedia,
  handleReplaceObject,
  handleSignedReadUrl,
  handleStatus,
  handleVerifyUpload,
} from '../api/_lib/handlers.js';
import { validateFirebaseMigrationUrl, isValidObjectKey, isPublicObjectKey } from '../api/_lib/validation.js';
import { getR2CorsPolicyDocument } from '../api/_lib/r2Config.js';

const TEST_PROJECT = 'test-elijah-project';
const TEST_BUCKET = 'elijah-siko-media-test';

function createMockRes() {
  const headers = {};
  let body = '';
  let statusCode = 200;
  let resolveDone;
  const done = new Promise((r) => { resolveDone = r; });
  return {
    get statusCode() { return statusCode; },
    set statusCode(v) { statusCode = v; },
    headers,
    setHeader(k, v) { headers[k.toLowerCase()] = v; },
    getHeader(k) { return headers[k.toLowerCase()]; },
    end(chunk) {
      if (chunk) body += Buffer.isBuffer(chunk) ? chunk.toString('utf8') : String(chunk);
      resolveDone();
    },
    get text() { return body; },
    get json() { return body ? JSON.parse(body) : {}; },
    done,
  };
}

function createMockReq({ method = 'GET', url = '/', headers = {}, body = undefined } = {}) {
  return { method, url, headers, body };
}

// Lightweight local S3-compatible HTTP server so AWS SDK v3 presigned PUT/GET/Head/Delete run end-to-end
function startLocalS3Server() {
  const store = new Map();
  const server = http.createServer(async (req, res) => {
    const parsed = new URL(req.url || '/', 'http://127.0.0.1');
    // path-style: /<bucket>/<key...>
    const parts = parsed.pathname.split('/').filter(Boolean);
    const key = decodeURIComponent(parts.slice(1).join('/'));

    if (req.method === 'HEAD') {
      if (!key) {
        res.statusCode = 200;
        return res.end();
      }
      const item = store.get(key);
      if (!item) {
        res.statusCode = 404;
        return res.end();
      }
      res.statusCode = 200;
      res.setHeader('Content-Length', String(item.data.length));
      res.setHeader('Content-Type', item.contentType || 'application/octet-stream');
      res.setHeader('ETag', `"${item.etag}"`);
      res.setHeader('Last-Modified', item.lastModified.toUTCString());
      return res.end();
    }

    if (req.method === 'PUT') {
      const chunks = [];
      for await (const c of req) chunks.push(c);
      const data = Buffer.concat(chunks);
      const etag = `etag-${data.length}-${Date.now()}`;
      store.set(key, {
        data,
        contentType: req.headers['content-type'] || 'application/octet-stream',
        etag,
        lastModified: new Date(),
      });
      res.statusCode = 200;
      res.setHeader('ETag', `"${etag}"`);
      return res.end();
    }

    if (req.method === 'GET') {
      const item = store.get(key);
      if (!item) {
        res.statusCode = 404;
        res.end('<Error><Code>NoSuchKey</Code></Error>');
        return;
      }
      res.statusCode = 200;
      res.setHeader('Content-Type', item.contentType);
      res.setHeader('Content-Length', String(item.data.length));
      res.setHeader('ETag', `"${item.etag}"`);
      return res.end(item.data);
    }

    if (req.method === 'DELETE') {
      store.delete(key);
      res.statusCode = 204;
      return res.end();
    }

    res.statusCode = 405;
    res.end();
  });

  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve({
        server,
        store,
        endpoint: `http://127.0.0.1:${addr.port}`,
        close: () => new Promise((r) => server.close(r)),
      });
    });
  });
}

async function runTests() {
  const results = [];
  const check = async (name, fn) => {
    try {
      await fn();
      results.push({ name, pass: true });
      console.log(`PASS: ${name}`);
    } catch (err) {
      results.push({ name, pass: false, error: err.message });
      console.error(`FAIL: ${name} -> ${err.message}`);
    }
  };

  // Generate real RS256 keypair simulating Google SecureToken JWKS
  const { publicKey, privateKey } = await generateKeyPair('RS256');
  const pubJwk = await exportJWK(publicKey);
  pubJwk.kid = 'test-key-1';
  pubJwk.alg = 'RS256';
  pubJwk.use = 'sig';
  const jwks = createLocalJWKSet({ keys: [pubJwk] });

  const signToken = async (claims, opts = {}) => {
    const jwt = new SignJWT(claims)
      .setProtectedHeader({ alg: 'RS256', kid: 'test-key-1' })
      .setIssuedAt()
      .setIssuer(`https://securetoken.google.com/${TEST_PROJECT}`)
      .setAudience(TEST_PROJECT)
      .setSubject(claims.sub || 'uid-test-1');
    if (opts.expired) {
      jwt.setExpirationTime(Math.floor(Date.now() / 1000) - 60);
    } else {
      jwt.setExpirationTime('1h');
    }
    return jwt.sign(privateKey);
  };

  const superAdminToken = await signToken({
    sub: 'uid-super',
    email: 'mosiriagrow@gmail.com',
    email_verified: true,
    firebase: { sign_in_provider: 'password' },
  });
  const editorToken = await signToken({
    sub: 'uid-editor',
    email: 'editor@example.com',
    email_verified: true,
    role: 'editor',
    firebase: { sign_in_provider: 'password' },
  });
  const contributorToken = await signToken({
    sub: 'uid-contrib',
    email: 'contrib@example.com',
    email_verified: true,
    role: 'contributor',
    firebase: { sign_in_provider: 'password' },
  });
  const unverifiedSuperToken = await signToken({
    sub: 'uid-spoof',
    email: 'mosiriagrow@gmail.com',
    email_verified: false,
    firebase: { sign_in_provider: 'password' },
  });
  const anonToken = await signToken({
    sub: 'uid-anon',
    email_verified: true,
    firebase: { sign_in_provider: 'anonymous' },
  });
  const expiredToken = await signToken(
    { sub: 'uid-super', email: 'mosiriagrow@gmail.com', email_verified: true },
    { expired: true }
  );
  const firestoreActiveEditorToken = await signToken({
    sub: 'uid-fs-editor',
    email: 'fseditor@example.com',
    email_verified: true,
    firebase: { sign_in_provider: 'password' },
  });
  const firestoreSuspendedToken = await signToken({
    sub: 'uid-fs-suspended',
    email: 'suspended@example.com',
    email_verified: true,
    firebase: { sign_in_provider: 'password' },
  });

  const mockFetch = async (url) => {
    const s = String(url);
    if (s.endsWith('/users/uid-fs-editor')) {
      return {
        ok: true,
        json: async () => ({
          fields: {
            role: { stringValue: 'editor' },
            active: { booleanValue: true },
          },
        }),
      };
    }
    if (s.endsWith('/users/uid-fs-suspended')) {
      return {
        ok: true,
        json: async () => ({
          fields: {
            role: { stringValue: 'editor' },
            active: { booleanValue: false },
          },
        }),
      };
    }
    return { ok: false, status: 404, json: async () => ({}) };
  };

  const s3Local = await startLocalS3Server();
  const s3Client = new S3Client({
    region: 'auto',
    endpoint: s3Local.endpoint,
    forcePathStyle: true,
    credentials: {
      accessKeyId: 'TEST_FAKE_ACCESS_KEY',
      secretAccessKey: 'TEST_FAKE_SECRET_KEY',
    },
    requestChecksumCalculation: 'WHEN_REQUIRED',
    responseChecksumValidation: 'WHEN_REQUIRED',
  });

  const testR2Config = {
    configured: true,
    missingVars: [],
    accountId: 'test-acct',
    accessKeyId: 'TEST_FAKE_ACCESS_KEY',
    secretAccessKey: 'TEST_FAKE_SECRET_KEY',
    bucketName: TEST_BUCKET,
    endpoint: s3Local.endpoint,
    region: 'auto',
    forcePathStyle: true,
  };

  const deps = {
    r2Config: testR2Config,
    clientOverride: { client: s3Client, config: testR2Config },
    authOptions: {
      jwks,
      projectId: TEST_PROJECT,
      firestoreDatabaseId: '(default)',
      fetchImpl: mockFetch,
    },
  };

  try {
    let uploadedImageKey = '';
    let uploadedVideoKey = '';
    let uploadedPdfKey = '';
    let privateDocKey = '';

    await check('Status endpoint verifies R2 connection without leaking secrets', async () => {
      const req = createMockReq({
        method: 'GET',
        url: '/api/r2/status?verify=true',
        headers: { authorization: `Bearer ${superAdminToken}`, origin: 'https://www.elijahsiko.co.ke' },
      });
      const res = createMockRes();
      await handleStatus(req, res, deps);
      await res.done;
      assert.equal(res.statusCode, 200);
      assert.equal(res.json.connectionVerified, true);
      assert.equal(res.json.bucketName, TEST_BUCKET);
      assert.equal(res.text.includes('TEST_FAKE_SECRET_KEY'), false);
      assert.equal(res.text.includes('TEST_FAKE_ACCESS_KEY'), false);
      assert.equal(res.getHeader('access-control-allow-origin'), 'https://www.elijahsiko.co.ke');
    });

    await check('CORS rejects unknown origins and never uses wildcard *', async () => {
      const req = createMockReq({
        method: 'OPTIONS',
        url: '/api/r2/presign-upload',
        headers: { origin: 'https://evil-attacker.example' },
      });
      const res = createMockRes();
      await handlePresignUpload(req, res, deps);
      assert.equal(res.statusCode, 403);
      assert.equal(res.getHeader('access-control-allow-origin'), undefined);
      const policy = getR2CorsPolicyDocument();
      assert.equal(policy[0].AllowedOrigins.includes('*'), false);
      assert.deepEqual(policy[0].AllowedOrigins, [
        'https://www.elijahsiko.co.ke',
        'https://elijahsiko.co.ke',
        'https://elijah-siko-ondieki.vercel.app',
      ]);
    });

    await check('Unauthenticated upload request rejected with 401', async () => {
      const res = createMockRes();
      await handlePresignUpload(createMockReq({ method: 'POST', body: {} }), res, deps);
      assert.equal(res.statusCode, 401);
    });

    await check('Expired Firebase ID token rejected with 401', async () => {
      const res = createMockRes();
      await handlePresignUpload(
        createMockReq({ method: 'POST', headers: { authorization: `Bearer ${expiredToken}` }, body: {} }),
        res,
        deps
      );
      assert.equal(res.statusCode, 401);
    });

    await check('Unverified email spoofing super_admin rejected with 403', async () => {
      const res = createMockRes();
      await handlePresignUpload(
        createMockReq({ method: 'POST', headers: { authorization: `Bearer ${unverifiedSuperToken}` }, body: {} }),
        res,
        deps
      );
      assert.equal(res.statusCode, 403);
    });

    await check('Anonymous user rejected with 403', async () => {
      const res = createMockRes();
      await handlePresignUpload(
        createMockReq({ method: 'POST', headers: { authorization: `Bearer ${anonToken}` }, body: {} }),
        res,
        deps
      );
      assert.equal(res.statusCode, 403);
    });

    await check('Firestore REST fallback allows active editor & blocks suspended editor', async () => {
      const okRes = createMockRes();
      await handleStatus(
        createMockReq({ method: 'GET', headers: { authorization: `Bearer ${firestoreActiveEditorToken}` } }),
        okRes,
        deps
      );
      assert.equal(okRes.statusCode, 200);

      const badRes = createMockRes();
      await handleStatus(
        createMockReq({ method: 'GET', headers: { authorization: `Bearer ${firestoreSuspendedToken}` } }),
        badRes,
        deps
      );
      assert.equal(badRes.statusCode, 403);
    });

    await check('Contributor blocked from branding upload and delete', async () => {
      const brandRes = createMockRes();
      await handlePresignUpload(
        createMockReq({
          method: 'POST',
          headers: { authorization: `Bearer ${contributorToken}` },
          body: { filename: 'logo.png', contentType: 'image/png', size: 1024, category: 'branding', visibility: 'public' },
        }),
        brandRes,
        deps
      );
      assert.equal(brandRes.statusCode, 403);

      const delRes = createMockRes();
      await handleDeleteObject(
        createMockReq({
          method: 'DELETE',
          headers: { authorization: `Bearer ${contributorToken}` },
          body: { objectKey: 'public/images/2026/12/12345678-1234-1234-1234-1234567890ab-test.jpg' },
        }),
        delRes,
        deps
      );
      assert.equal(delRes.statusCode, 403);
    });

    await check('Invalid/executable/SVG/double-extension uploads rejected with 400', async () => {
      const badCases = [
        { filename: 'malware.exe', contentType: 'application/octet-stream', size: 500, category: 'documents' },
        { filename: 'script.sh', contentType: 'text/plain', size: 500, category: 'documents' },
        { filename: 'xss.svg', contentType: 'image/svg+xml', size: 500, category: 'images' },
        { filename: 'shell.php.jpg', contentType: 'image/jpeg', size: 500, category: 'images' },
        { filename: 'mismatch.png', contentType: 'image/jpeg', size: 500, category: 'images' },
        { filename: 'page.html', contentType: 'text/html', size: 500, category: 'documents' },
      ];
      for (const body of badCases) {
        const res = createMockRes();
        await handlePresignUpload(
          createMockReq({ method: 'POST', headers: { authorization: `Bearer ${editorToken}` }, body }),
          res,
          deps
        );
        assert.equal(res.statusCode, 400, `Expected 400 for ${body.filename}, got ${res.statusCode}`);
      }
    });

    await check('Oversized files rejected with 413', async () => {
      const cases = [
        { filename: 'big.jpg', contentType: 'image/jpeg', size: 16 * 1024 * 1024, category: 'images' },
        { filename: 'biglogo.png', contentType: 'image/png', size: 6 * 1024 * 1024, category: 'branding' },
        { filename: 'big.pdf', contentType: 'application/pdf', size: 26 * 1024 * 1024, category: 'documents' },
        { filename: 'big.mp4', contentType: 'video/mp4', size: 101 * 1024 * 1024, category: 'videos' },
      ];
      for (const body of cases) {
        const res = createMockRes();
        await handlePresignUpload(
          createMockReq({ method: 'POST', headers: { authorization: `Bearer ${editorToken}` }, body }),
          res,
          deps
        );
        assert.equal(res.statusCode, 413, `Expected 413 for ${body.filename}, got ${res.statusCode}`);
      }
    });

    await check('Full image presign -> direct PUT -> HeadObject verify -> public 302 retrieval', async () => {
      const payloadBytes = Buffer.from('FAKE_JPEG_HEADER_DATA_12345');
      const pRes = createMockRes();
      await handlePresignUpload(
        createMockReq({
          method: 'POST',
          headers: { authorization: `Bearer ${superAdminToken}` },
          body: {
            filename: 'Mecheo School Banner.jpg',
            contentType: 'image/jpeg',
            size: payloadBytes.length,
            category: 'images',
            visibility: 'public',
          },
        }),
        pRes,
        deps
      );
      assert.equal(pRes.statusCode, 200);
      uploadedImageKey = pRes.json.objectKey;
      assert.equal(isPublicObjectKey(uploadedImageKey), true);
      assert.ok(pRes.json.publicUrl.startsWith('/api/r2/media?key=public%2F'));

      // Real HTTP PUT to presigned S3 URL
      const putResp = await fetch(pRes.json.uploadUrl, {
        method: 'PUT',
        headers: { 'Content-Type': 'image/jpeg' },
        body: payloadBytes,
      });
      assert.equal(putResp.status, 200);

      // Verify uploaded object exists via HeadObject
      const vRes = createMockRes();
      await handleVerifyUpload(
        createMockReq({
          method: 'POST',
          headers: { authorization: `Bearer ${superAdminToken}` },
          body: { objectKey: uploadedImageKey },
        }),
        vRes,
        deps
      );
      assert.equal(vRes.statusCode, 200);
      assert.equal(vRes.json.verified, true);
      assert.equal(vRes.json.size, payloadBytes.length);

      // Public media endpoint redirects to signed GetObject URL returning exact bytes
      const mRes = createMockRes();
      await handlePublicMedia(
        createMockReq({ method: 'GET', url: `/api/r2/media?key=${encodeURIComponent(uploadedImageKey)}` }),
        mRes,
        deps
      );
      assert.equal(mRes.statusCode, 302);
      assert.equal(mRes.getHeader('x-content-type-options'), 'nosniff');
      const fetched = await fetch(mRes.getHeader('location'));
      assert.equal(fetched.status, 200);
      assert.deepEqual(Buffer.from(await fetched.arrayBuffer()), payloadBytes);
    });

    await check('Verify-upload returns 404 when object does not exist in R2', async () => {
      const missingKey = 'public/images/2026/12/00000000-0000-0000-0000-000000000000-missing.jpg';
      const vRes = createMockRes();
      await handleVerifyUpload(
        createMockReq({
          method: 'POST',
          headers: { authorization: `Bearer ${superAdminToken}` },
          body: { objectKey: missingKey },
        }),
        vRes,
        deps
      );
      assert.equal(vRes.statusCode, 404);
      assert.equal(vRes.json.verified, false);
    });

    await check('Video upload (MP4) presign + PUT + verify succeeds', async () => {
      const bytes = Buffer.from('FAKE_MP4_STREAM_PAYLOAD');
      const pRes = createMockRes();
      await handlePresignUpload(
        createMockReq({
          method: 'POST',
          headers: { authorization: `Bearer ${editorToken}` },
          body: { filename: 'ward-briefing.mp4', contentType: 'video/mp4', size: bytes.length, category: 'videos', visibility: 'public' },
        }),
        pRes,
        deps
      );
      assert.equal(pRes.statusCode, 200);
      uploadedVideoKey = pRes.json.objectKey;
      const putResp = await fetch(pRes.json.uploadUrl, { method: 'PUT', headers: { 'Content-Type': 'video/mp4' }, body: bytes });
      assert.equal(putResp.status, 200);
      const vRes = createMockRes();
      await handleVerifyUpload(
        createMockReq({ method: 'POST', headers: { authorization: `Bearer ${editorToken}` }, body: { objectKey: uploadedVideoKey } }),
        vRes,
        deps
      );
      assert.equal(vRes.statusCode, 200);
      assert.equal(vRes.json.verified, true);
    });

    await check('Private PDF upload has NO publicUrl, is blocked on /api/r2/media (403), and works via signed-url', async () => {
      const pdfBytes = Buffer.from('%PDF-1.7 test confidential report');
      const pRes = createMockRes();
      await handlePresignUpload(
        createMockReq({
          method: 'POST',
          headers: { authorization: `Bearer ${superAdminToken}` },
          body: { filename: 'audit-memo.pdf', contentType: 'application/pdf', size: pdfBytes.length, category: 'documents', visibility: 'private' },
        }),
        pRes,
        deps
      );
      assert.equal(pRes.statusCode, 200);
      assert.equal(pRes.json.publicUrl, '');
      privateDocKey = pRes.json.objectKey;
      assert.ok(privateDocKey.startsWith('private/documents/'));

      const putResp = await fetch(pRes.json.uploadUrl, { method: 'PUT', headers: { 'Content-Type': 'application/pdf' }, body: pdfBytes });
      assert.equal(putResp.status, 200);

      // Anonymous public endpoint MUST reject private key!
      const pubRes = createMockRes();
      await handlePublicMedia(
        createMockReq({ method: 'GET', url: `/api/r2/media?key=${encodeURIComponent(privateDocKey)}` }),
        pubRes,
        deps
      );
      assert.equal(pubRes.statusCode, 403);

      // Unauthenticated signed-url MUST reject!
      const unauthSigned = createMockRes();
      await handleSignedReadUrl(
        createMockReq({ method: 'GET', url: `/api/r2/signed-url?key=${encodeURIComponent(privateDocKey)}` }),
        unauthSigned,
        deps
      );
      assert.equal(unauthSigned.statusCode, 401);

      // Authenticated admin signed-url returns ephemeral URL & exact PDF bytes
      const sRes = createMockRes();
      await handleSignedReadUrl(
        createMockReq({
          method: 'GET',
          url: `/api/r2/signed-url?key=${encodeURIComponent(privateDocKey)}&disposition=attachment&filename=audit-memo.pdf`,
          headers: { authorization: `Bearer ${superAdminToken}` },
        }),
        sRes,
        deps
      );
      assert.equal(sRes.statusCode, 200);
      assert.equal(sRes.json.expiresIn, 120);
      const getResp = await fetch(sRes.json.url);
      assert.equal(getResp.status, 200);
      assert.deepEqual(Buffer.from(await getResp.arrayBuffer()), pdfBytes);
    });

    await check('Path traversal keys rejected', async () => {
      assert.equal(isValidObjectKey('../etc/passwd'), false);
      assert.equal(isValidObjectKey('public/images/2026/12/../../secret.pdf'), false);
      const pubRes = createMockRes();
      await handlePublicMedia(createMockReq({ method: 'GET', url: '/api/r2/media?key=..%2Fsecret.txt' }), pubRes, deps);
      assert.equal(pubRes.statusCode, 400);
    });

    await check('Replace protects old object if new object is missing, then swaps when verified', async () => {
      // Attempt replace with missing new key -> 404 & old image remains!
      const failRep = createMockRes();
      await handleReplaceObject(
        createMockReq({
          method: 'POST',
          headers: { authorization: `Bearer ${editorToken}` },
          body: {
            oldObjectKey: uploadedImageKey,
            newObjectKey: 'public/images/2026/12/11111111-1111-1111-1111-111111111111-nope.jpg',
          },
        }),
        failRep,
        deps
      );
      assert.equal(failRep.statusCode, 404);
      assert.equal(s3Local.store.has(uploadedImageKey), true);

      // Upload new replacement image
      const newBytes = Buffer.from('NEW_JPEG_REPLACEMENT_BYTES');
      const pRes = createMockRes();
      await handlePresignUpload(
        createMockReq({
          method: 'POST',
          headers: { authorization: `Bearer ${editorToken}` },
          body: { filename: 'replacement.jpg', contentType: 'image/jpeg', size: newBytes.length, category: 'images', visibility: 'public' },
        }),
        pRes,
        deps
      );
      await fetch(pRes.json.uploadUrl, { method: 'PUT', headers: { 'Content-Type': 'image/jpeg' }, body: newBytes });
      const newKey = pRes.json.objectKey;

      const okRep = createMockRes();
      await handleReplaceObject(
        createMockReq({
          method: 'POST',
          headers: { authorization: `Bearer ${editorToken}` },
          body: { oldObjectKey: uploadedImageKey, newObjectKey: newKey },
        }),
        okRep,
        deps
      );
      assert.equal(okRep.statusCode, 200);
      assert.equal(okRep.json.oldDeleted, true);
      assert.equal(s3Local.store.has(uploadedImageKey), false);
      assert.equal(s3Local.store.has(newKey), true);
      uploadedImageKey = newKey;
    });

    await check('Delete removes object and confirms absence via HeadObject', async () => {
      for (const k of [uploadedImageKey, uploadedVideoKey, privateDocKey]) {
        const dRes = createMockRes();
        await handleDeleteObject(
          createMockReq({
            method: 'DELETE',
            headers: { authorization: `Bearer ${superAdminToken}` },
            body: { objectKey: k },
          }),
          dRes,
          deps
        );
        assert.equal(dRes.statusCode, 200);
        assert.equal(dRes.json.deleted, true);
        assert.equal(s3Local.store.has(k), false);
      }
      assert.equal(s3Local.store.size, 0);
    });

    await check('Migration SSRF guard rejects non-Firebase hosts, HTTP, metadata IP, and wrong bucket', async () => {
      assert.equal(validateFirebaseMigrationUrl('http://169.254.169.254/latest/meta-data/', 'gen-lang-client-0004561926.firebasestorage.app').ok, false);
      assert.equal(validateFirebaseMigrationUrl('https://evil.example/file.jpg', 'gen-lang-client-0004561926.firebasestorage.app').ok, false);
      assert.equal(validateFirebaseMigrationUrl('https://firebasestorage.googleapis.com/v0/b/other-bucket.appspot.com/o/a.jpg', 'gen-lang-client-0004561926.firebasestorage.app').ok, false);
      assert.equal(validateFirebaseMigrationUrl('https://firebasestorage.googleapis.com/v0/b/gen-lang-client-0004561926.firebasestorage.app/o/images%2Fa.jpg', 'gen-lang-client-0004561926.firebasestorage.app').ok, true);

      const mRes = createMockRes();
      await handleMigrateUrl(
        createMockReq({
          method: 'POST',
          headers: { authorization: `Bearer ${editorToken}` },
          body: { sourceUrl: 'https://firebasestorage.googleapis.com/v0/b/gen-lang-client-0004561926.firebasestorage.app/o/a.jpg' },
        }),
        mRes,
        deps
      );
      assert.equal(mRes.statusCode, 403); // Super Admin only
    });
  } finally {
    await s3Local.close();
  }

  const failed = results.filter((r) => !r.pass);
  console.log(`\nSummary: ${results.length - failed.length}/${results.length} tests passed.`);
  if (failed.length > 0) process.exit(1);
}

runTests().catch((err) => {
  console.error(err);
  process.exit(1);
});
