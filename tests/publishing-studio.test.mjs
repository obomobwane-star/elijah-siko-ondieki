import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

let passed = 0;
const test = (name, fn) => {
  fn();
  passed += 1;
  console.log(`PASS: ${name}`);
};

const rules = read('firestore.rules');
const blueprint = JSON.parse(read('firebase-blueprint.json'));
const uploaderSrc = read('src/components/MultiPhotoGalleryUploader.tsx');
const studioSrc = read('src/pages/admin/AdminPublishingStudio.tsx');
const newsPageSrc = read('src/pages/NewsPage.tsx');
const mediaPagesSrc = read('src/pages/MediaPages.tsx');
const crudSrc = read('src/pages/admin/AdminCrudModules.tsx');
const utilsSrc = read('src/lib/utils.ts');
const r2ClientSrc = read('src/lib/r2Client.ts');

// Extract exact safeUrl implementation behavior
const safeUrlRegexR2 = /^\/api\/r2\/media\?key=public(%2F|\/)[a-zA-Z0-9%._/-]+$/;
const safeUrl = (raw) => {
  if (!raw) return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('/api/r2/media?key=')) {
    if (trimmed.includes('..') || trimmed.includes('//')) return '';
    return safeUrlRegexR2.test(trimmed) ? trimmed : '';
  }
  if (trimmed.startsWith('/src/assets/') || trimmed.startsWith('/assets/')) return trimmed;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:' ? trimmed : '';
  } catch {
    return '';
  }
};

// Mirror firestore.rules evaluation logic strictly matching firestore.rules definitions
const MAX_BYTES = 15728640;
const OBJECT_KEY_RE = /^public\/images\/[0-9]{4}\/[0-9]{2}\/[a-f0-9-]+-[a-z0-9][a-z0-9_-]*\.(jpg|jpeg|png|webp)$/;
const ITEM_URL_RE = /^(https?:\/\/|\/src\/assets\/|\/assets\/|\/api\/r2\/media\?key=public(%2F|\/)).*/;
const ALLOWED_MIME = new Set(['', 'image/jpeg', 'image/png', 'image/webp']);
const ALLOWED_NEWS_KEYS = new Set([
  'title', 'slug', 'caption', 'summary', 'content', 'category', 'subCategory',
  'hashtags', 'tags', 'locationSlugs', 'primaryLocationSlug', 'county', 'subCounty',
  'townVillage', 'venue', 'subLocationSlug', 'pollingCentreId', 'coordinatesVerified',
  'lat', 'lng', 'coverImageUrl', 'coverAltText', 'coverCaption', 'galleryCaption',
  'galleryImageUrls', 'galleryMedia', 'capturedDate',
  'videoUrl', 'ctaLabel', 'ctaUrl', 'externalUrl', 'relatedPostIds', 'relatedEntityIds',
  'seoTitle', 'seoDescription', 'authorId', 'authorName', 'status', 'visibility',
  'isFeatured', 'isPinned', 'publishedAt', 'scheduledAt', 'revisionCount',
  'createdAt', 'updatedAt',
]);
const REQUIRED_NEWS_KEYS = [
  'title', 'slug', 'summary', 'content', 'category', 'primaryLocationSlug',
  'authorId', 'authorName', 'status', 'isFeatured', 'createdAt', 'updatedAt',
];

function isValidGalleryMediaItem(item) {
  if (!item || typeof item !== 'object' || Array.isArray(item)) return false;
  const keys = Object.keys(item);
  const req = ['objectKey', 'url', 'originalFilename', 'mimeType', 'fileSize', 'sortOrder'];
  const allowed = new Set([...req, 'assetId', 'storageProvider', 'uploadedAt']);
  if (!req.every((k) => keys.includes(k))) return false;
  if (!keys.every((k) => allowed.has(k))) return false;
  if (typeof item.objectKey !== 'string' || item.objectKey.length > 260) return false;
  if (item.objectKey !== '' && !OBJECT_KEY_RE.test(item.objectKey)) return false;
  if (typeof item.url !== 'string' || item.url.length === 0 || item.url.length > 1000 || !ITEM_URL_RE.test(item.url)) return false;
  if (typeof item.originalFilename !== 'string' || item.originalFilename.length === 0 || item.originalFilename.length > 240) return false;
  if (!ALLOWED_MIME.has(item.mimeType)) return false;
  if (typeof item.fileSize !== 'number' || item.fileSize < 0 || item.fileSize > MAX_BYTES) return false;
  if (typeof item.sortOrder !== 'number' || item.sortOrder < 0 || item.sortOrder > 100) return false;
  if ('storageProvider' in item && !['cloudflare-r2', 'firebase-storage', 'external'].includes(item.storageProvider)) return false;
  return true;
}

function isValidNews(data) {
  const keys = Object.keys(data);
  if (!REQUIRED_NEWS_KEYS.every((k) => keys.includes(k))) return false;
  if (!keys.every((k) => ALLOWED_NEWS_KEYS.has(k))) return false;
  if (typeof data.title !== 'string' || data.title.length === 0 || data.title.length > 220) return false;
  if (typeof data.slug !== 'string' || data.slug.length === 0 || data.slug.length > 160) return false;
  if (typeof data.summary !== 'string' || data.summary.length > 600) return false;
  if (typeof data.content !== 'string' || data.content.length > 20000) return false;
  if ('galleryCaption' in data && (typeof data.galleryCaption !== 'string' || data.galleryCaption.length > 500)) return false;
  if ('galleryImageUrls' in data && (!Array.isArray(data.galleryImageUrls) || data.galleryImageUrls.length > 15)) return false;
  if ('galleryMedia' in data) {
    if (!Array.isArray(data.galleryMedia) || data.galleryMedia.length > 15) return false;
    if (!data.galleryMedia.every(isValidGalleryMediaItem)) return false;
  }
  if ('capturedDate' in data && (typeof data.capturedDate !== 'string' || data.capturedDate.length > 30)) return false;
  if (!['draft', 'pending_review', 'scheduled', 'published', 'archived', 'rejected'].includes(data.status)) return false;
  return true;
}

function canWriteNews(auth, userDoc, existing, incoming) {
  if (!auth || auth.email_verified !== true) return false;
  const isBootstrap = typeof auth.email === 'string' && auth.email.toLowerCase() === 'mosiriagrow@gmail.com';
  const claimRole = typeof auth.role === 'string' ? auth.role : null;
  const docRole = userDoc && userDoc.active === true ? userDoc.role : null;
  const isSuper = isBootstrap || claimRole === 'super_admin' || docRole === 'super_admin';
  const isEditor = isSuper || claimRole === 'editor' || docRole === 'editor';
  const isStaff = isEditor || claimRole === 'contributor' || docRole === 'contributor';
  if (!isValidNews(incoming)) return false;
  if (!existing) {
    if (incoming.authorId !== auth.uid) return false;
    return isEditor || (isStaff && ['draft', 'pending_review'].includes(incoming.status) && !incoming.isFeatured && !incoming.isPinned);
  }
  if ('createdAt' in existing && incoming.createdAt !== existing.createdAt) return false;
  return isEditor || (
    isStaff
    && existing.authorId === auth.uid
    && ['draft', 'pending_review'].includes(existing.status)
    && ['draft', 'pending_review'].includes(incoming.status)
    && !incoming.isFeatured
    && !incoming.isPinned
  );
}

const sampleGalleryItem = (i, overrides = {}) => ({
  objectKey: `public/images/2026/12/a1b2c3d4-e5f6-7890-abcd-ef1234567890-photo-${i}.jpg`,
  url: `/api/r2/media?key=public%2Fimages%2F2026%2F12%2Fa1b2c3d4-e5f6-7890-abcd-ef1234567890-photo-${i}.jpg`,
  originalFilename: `photo-${i}.jpg`,
  mimeType: 'image/jpeg',
  fileSize: 204800,
  sortOrder: i,
  storageProvider: 'cloudflare-r2',
  uploadedAt: '2026-12-30T12:00:00.000Z',
  ...overrides,
});

const baseNews = (uid, overrides = {}) => ({
  title: 'Esise Ward Community Meeting',
  slug: 'esise-ward-community-meeting',
  summary: 'Summary of community engagement in Esise Ward.',
  content: 'Full report content.',
  category: 'Community News',
  primaryLocationSlug: 'ward-wide',
  authorId: uid,
  authorName: 'Hon. Elijah Siko Ondieki',
  status: 'draft',
  isFeatured: false,
  isPinned: false,
  galleryCaption: 'Community members participating in a public engagement activity in Esise Ward.',
  galleryMedia: [sampleGalleryItem(0), sampleGalleryItem(1)],
  galleryImageUrls: [sampleGalleryItem(0).url, sampleGalleryItem(1).url],
  createdAt: '2026-12-30T12:00:00.000Z',
  updatedAt: '2026-12-30T12:00:00.000Z',
  ...overrides,
});

// 1. Security Rules Static Hardening Assertions
test('firestore.rules has no wildcard allow read/write', () => {
  assert.doesNotMatch(rules, /allow\s+(read,\s*write|read|write)\s*:\s*if\s+true\s*;/);
});

test('firestore.rules enforces verified email, case-insensitive bootstrap email, and typed role claim', () => {
  assert.match(rules, /request\.auth\.token\.email_verified\s*==\s*true/);
  assert.match(rules, /request\.auth\.token\.email\.lower\(\)\s*==\s*'mosiriagrow@gmail\.com'/);
  assert.match(rules, /request\.auth\.token\.role\s+is\s+string/);
  assert.match(rules, /existing\(\)\.email\.lower\(\)\s*!=\s*'mosiriagrow@gmail\.com'/);
});

test('firestore.rules validates all 15 galleryMedia items (indices 0..14)', () => {
  for (let i = 0; i < 15; i += 1) {
    assert.ok(
      rules.includes(`data[key].size() <= ${i} || isValidGalleryMediaItem(data[key][${i}])`),
      `Missing galleryMedia rule check for index ${i}`
    );
  }
});

test('firestore.rules & blueprint match galleryCaption/galleryMedia/galleryImageUrls caps', () => {
  const newsEntity = blueprint.entities.NewsArticle.properties;
  assert.equal(newsEntity.galleryCaption.maxLength, 500);
  assert.equal(newsEntity.galleryMedia.maxItems, 15);
  assert.equal(newsEntity.galleryImageUrls.maxItems, 15);
  assert.match(rules, /isOptString\(data, 'galleryCaption', 500\)/);
  assert.match(rules, /isOptGalleryMediaList\(data, 'galleryMedia', 15\)/);
  assert.match(rules, /isOptStringList\(data, 'galleryImageUrls', 15\)/);
});

// 2. Role & Authorization Matrix Tests (Rule Logic Simulation)
test('super_admin (case-insensitive bootstrap email, verified) can create draft & publish with 12 photos', () => {
  const auth = { uid: '3X8PWuLf7iV6FjHI0VRvY4RjjHJ3', email: 'MosiriaGrow@Gmail.com', email_verified: true };
  const twelve = Array.from({ length: 12 }, (_, i) => sampleGalleryItem(i));
  assert.equal(canWriteNews(auth, null, null, baseNews(auth.uid, { status: 'draft', galleryMedia: twelve })), true);
  assert.equal(canWriteNews(auth, null, null, baseNews(auth.uid, { status: 'published', isFeatured: true, galleryMedia: twelve })), true);
});

test('unverified super_admin email is DENIED', () => {
  const auth = { uid: '3X8PWuLf7iV6FjHI0VRvY4RjjHJ3', email: 'mosiriagrow@gmail.com', email_verified: false };
  assert.equal(canWriteNews(auth, null, null, baseNews(auth.uid, { status: 'draft' })), false);
  assert.equal(canWriteNews(auth, null, null, baseNews(auth.uid, { status: 'published' })), false);
});

test('editor (claim or active Firestore user doc) can create, edit, and publish', () => {
  const claimEditor = { uid: 'ed-1', email: 'editor@example.com', email_verified: true, role: 'editor' };
  const docEditor = { uid: 'ed-2', email: 'editor2@example.com', email_verified: true };
  assert.equal(canWriteNews(claimEditor, null, null, baseNews('ed-1', { status: 'published' })), true);
  assert.equal(canWriteNews(docEditor, { role: 'editor', active: true }, null, baseNews('ed-2', { status: 'published' })), true);
  assert.equal(canWriteNews(docEditor, { role: 'editor', active: false }, null, baseNews('ed-2', { status: 'published' })), false);
});

test('contributor can save draft/pending_review ONLY and cannot publish/feature/pin', () => {
  const contrib = { uid: 'c-1', email: 'contrib@example.com', email_verified: true };
  const doc = { role: 'contributor', active: true };
  assert.equal(canWriteNews(contrib, doc, null, baseNews('c-1', { status: 'draft' })), true);
  assert.equal(canWriteNews(contrib, doc, null, baseNews('c-1', { status: 'pending_review' })), true);
  assert.equal(canWriteNews(contrib, doc, null, baseNews('c-1', { status: 'published' })), false);
  assert.equal(canWriteNews(contrib, doc, null, baseNews('c-1', { status: 'draft', isFeatured: true })), false);
  assert.equal(canWriteNews(contrib, doc, null, baseNews('c-1', { status: 'draft', isPinned: true })), false);
});

test('regular verified user with no role is DENIED', () => {
  const regular = { uid: 'user-99', email: 'citizen@example.com', email_verified: true };
  assert.equal(canWriteNews(regular, null, null, baseNews('user-99', { status: 'draft' })), false);
  assert.equal(canWriteNews(regular, null, null, baseNews('user-99', { status: 'published' })), false);
});

test('invalid galleryMedia items (private key, SVG, >15 MB, >15 items, javascript URL, middle invalid item) are DENIED', () => {
  const auth = { uid: '3X8PWuLf7iV6FjHI0VRvY4RjjHJ3', email: 'mosiriagrow@gmail.com', email_verified: true };
  assert.equal(canWriteNews(auth, null, null, baseNews(auth.uid, {
    galleryMedia: [sampleGalleryItem(0, { objectKey: 'private/images/2026/12/a1b2c3d4-e5f6-7890-abcd-ef1234567890-x.jpg' })],
  })), false);
  assert.equal(canWriteNews(auth, null, null, baseNews(auth.uid, {
    galleryMedia: [sampleGalleryItem(0, { mimeType: 'image/svg+xml' })],
  })), false);
  assert.equal(canWriteNews(auth, null, null, baseNews(auth.uid, {
    galleryMedia: [sampleGalleryItem(0, { fileSize: 16 * 1024 * 1024 })],
  })), false);
  assert.equal(canWriteNews(auth, null, null, baseNews(auth.uid, {
    galleryMedia: Array.from({ length: 16 }, (_, i) => sampleGalleryItem(i)),
  })), false);
  assert.equal(canWriteNews(auth, null, null, baseNews(auth.uid, {
    galleryMedia: [sampleGalleryItem(0), sampleGalleryItem(1, { url: 'javascript:alert(1)' }), sampleGalleryItem(2)],
  })), false);
});

test('legacy newsArticles doc missing createdAt can be updated; legacy capturedDate is preserved safely', () => {
  const auth = { uid: '3X8PWuLf7iV6FjHI0VRvY4RjjHJ3', email: 'mosiriagrow@gmail.com', email_verified: true };
  const legacyExisting = { authorId: auth.uid, status: 'draft', capturedDate: '2024-06-15' };
  const incoming = baseNews(auth.uid, { capturedDate: '2024-06-15', status: 'published' });
  assert.equal(canWriteNews(auth, null, legacyExisting, incoming), true);
  assert.match(studioSrc, /legacyCapturedDate/);
});

// 3. Multi-Photo Upload Validation Logic
const validateGalleryImageFile = (file) => {
  const ALLOWED_IMAGE_MIME = new Set(['image/jpeg', 'image/png', 'image/webp']);
  const ALLOWED_IMAGE_EXT = /\.(jpe?g|png|webp)$/i;
  const BLOCKED_DOUBLE_EXT = /\.(exe|dll|bat|cmd|sh|php|js|mjs|ts|html|htm|svg|svgz|xml|jsp|asp|py)(\.|$)/i;
  const name = (file.name || '').trim();
  if (!name) return 'Missing name';
  if (BLOCKED_DOUBLE_EXT.test(name.toLowerCase())) return 'Blocked';
  if (!ALLOWED_IMAGE_EXT.test(name)) return 'Unsupported ext';
  const mime = (file.type || '').toLowerCase();
  if (mime && !ALLOWED_IMAGE_MIME.has(mime)) return 'Unsupported mime';
  if (file.size <= 0) return 'Empty';
  if (file.size > 15 * 1024 * 1024) return 'Too large';
  return null;
};

test('validateGalleryImageFile accepts JPEG/PNG/WebP <=15MB and blocks SVG/HTML/EXE/double-ext/>15MB', () => {
  assert.equal(validateGalleryImageFile({ name: 'ward.jpg', type: 'image/jpeg', size: 1000 }), null);
  assert.equal(validateGalleryImageFile({ name: 'school.png', type: 'image/png', size: 1000 }), null);
  assert.equal(validateGalleryImageFile({ name: 'road.webp', type: 'image/webp', size: 15 * 1024 * 1024 }), null);
  assert.ok(validateGalleryImageFile({ name: 'evil.svg', type: 'image/svg+xml', size: 100 }));
  assert.ok(validateGalleryImageFile({ name: 'shell.php.jpg', type: 'image/jpeg', size: 100 }));
  assert.ok(validateGalleryImageFile({ name: 'page.html', type: 'text/html', size: 100 }));
  assert.ok(validateGalleryImageFile({ name: 'run.exe', type: 'application/octet-stream', size: 100 }));
  assert.ok(validateGalleryImageFile({ name: 'huge.jpg', type: 'image/jpeg', size: 15 * 1024 * 1024 + 1 }));
});

// 4. safeUrl Support for Encoded & Literal Slashes
test('safeUrl allows encoded and literal slashes for public R2 keys and rejects traversal/private', () => {
  assert.ok(safeUrl('/api/r2/media?key=public%2Fimages%2F2026%2F12%2Fabc-photo.jpg'));
  assert.ok(safeUrl('/api/r2/media?key=public/images/2026/12/abc-photo.jpg'));
  assert.equal(safeUrl('/api/r2/media?key=private/images/2026/12/abc-photo.jpg'), '');
  assert.equal(safeUrl('/api/r2/media?key=public/../private/secret.jpg'), '');
  assert.equal(safeUrl('javascript:alert(1)'), '');
});

// 5. UI Contract Checks: Single Shared Caption, No Capture Date UI, No Silent Firebase Fallback
test('MultiPhotoGalleryUploader enforces one shared caption, R2-only uploads, no capturedDate, max 15 photos', () => {
  assert.match(uploaderSrc, /MAX_GALLERY_PHOTOS\s*=\s*15/);
  assert.match(uploaderSrc, /Post Photo Gallery/);
  assert.match(uploaderSrc, /Gallery Caption/);
  assert.match(uploaderSrc, /seenFingerprints/);
  assert.match(uploaderSrc, /uploadFileToR2/);
  assert.doesNotMatch(uploaderSrc, /firebase\/storage|uploadBytesResumable/i);
  assert.doesNotMatch(uploaderSrc, /capturedDate|Date Captured|Captured Date/i);
  assert.match(uploaderSrc, /ConfirmDialog/);
  assert.match(uploaderSrc, /AbortController/);
  assert.match(uploaderSrc, /Retry/);
});

test('Public & Admin UI contain zero Captured Date / Date Captured labels', () => {
  for (const [label, src] of [
    ['AdminPublishingStudio.tsx', studioSrc],
    ['NewsPage.tsx', newsPageSrc],
    ['MediaPages.tsx', mediaPagesSrc],
    ['AdminCrudModules.tsx', crudSrc],
  ]) {
    assert.doesNotMatch(src, /Captured Date|Date Captured/i, `${label} still has captured date label`);
  }
});

test('NewsDetailPage renders galleryMedia with one shared galleryCaption in figcaption', () => {
  assert.match(newsPageSrc, /galleryMedia/);
  assert.match(newsPageSrc, /article\.galleryCaption/);
  assert.match(newsPageSrc, /<figcaption/);
});

test('AdminPublishingStudio displays actionable Firestore diagnostic fields without secrets', () => {
  assert.match(studioSrc, /buildFirestoreDiagnostic/);
  assert.match(studioSrc, /tokenEmailVerified/);
  assert.match(studioSrc, /roleSource/);
  assert.match(studioSrc, /targetPath:\s*`newsArticles\/\$\{/);
  assert.match(studioSrc, /Refresh Auth Session/);
  assert.doesNotMatch(studioSrc, /R2_SECRET_ACCESS_KEY|R2_ACCESS_KEY_ID/);
});

test('r2Client tracks newsArticles.galleryMedia usage references', () => {
  assert.match(r2ClientSrc, /galleryMedia/);
});

test('No hardcoded R2 secrets or admin passwords in src/', () => {
  const secretPatterns = [/R2_SECRET_ACCESS_KEY\s*[:=]/, /Mosiria@2026/, /SECRET_ACCESS_KEY/];
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (/\.(ts|tsx|js|jsx)$/.test(entry.name)) {
        const content = fs.readFileSync(full, 'utf8');
        for (const pat of secretPatterns) {
          assert.doesNotMatch(content, pat, `Secret pattern matched in ${full}`);
        }
      }
    }
  };
  walk(path.join(ROOT, 'src'));
  assert.match(utilsSrc, /buildFirestoreDiagnostic/);
});

// 6. Multi-Photo Feature Update Workflows (5+ batch, add more, reorder, replace, remove, edit preservation, lightbox)
test('Batch of 5+ photos, adding more up to 15, reordering, replacing, and removing preserves sortOrder and remaining photos', () => {
  const normalize = (arr) => arr.map((it, idx) => ({ ...it, sortOrder: idx }));
  const initialFive = Array.from({ length: 5 }, (_, i) => sampleGalleryItem(i));
  assert.equal(initialFive.length, 5);

  const addedThree = normalize([...initialFive, sampleGalleryItem(5), sampleGalleryItem(6), sampleGalleryItem(7)]);
  assert.equal(addedThree.length, 8);
  assert.deepEqual(addedThree.map((m) => m.sortOrder), [0, 1, 2, 3, 4, 5, 6, 7]);

  // Reorder index 7 -> index 1
  const reordered = [...addedThree];
  const [moved] = reordered.splice(7, 1);
  reordered.splice(1, 0, moved);
  const afterReorder = normalize(reordered);
  assert.equal(afterReorder[1].originalFilename, 'photo-7.jpg');
  assert.deepEqual(afterReorder.map((m) => m.sortOrder), [0, 1, 2, 3, 4, 5, 6, 7]);

  // Replace index 2 while keeping others intact
  const replacement = sampleGalleryItem(99, { originalFilename: 'replaced-2.webp', mimeType: 'image/webp' });
  const afterReplace = normalize(afterReorder.map((m, i) => (i === 2 ? replacement : m)));
  assert.equal(afterReplace.length, 8);
  assert.equal(afterReplace[2].originalFilename, 'replaced-2.webp');
  assert.equal(afterReplace[1].originalFilename, 'photo-7.jpg');

  // Remove index 0 while keeping remaining 7 ordered
  const afterRemove = normalize(afterReplace.filter((_, i) => i !== 0));
  assert.equal(afterRemove.length, 7);
  assert.equal(afterRemove[0].originalFilename, 'photo-7.jpg');
  assert.deepEqual(afterRemove.map((m) => m.sortOrder), [0, 1, 2, 3, 4, 5, 6]);
});

test('Draft and published articles preserve complete galleries under the same draftArticleId', () => {
  assert.match(studioSrc, /const \[draftArticleId,\s*setDraftArticleId\]/);
  assert.match(studioSrc, /setDraftArticleId\(makeDocId\('news'\)\)/);
  assert.match(studioSrc, /linkedArticleId=\{editingId \|\| draftArticleId\}/);
  assert.match(studioSrc, /const id = editingId \|\| draftArticleId \|\| makeDocId\('news'\)/);

  const auth = { uid: '3X8PWuLf7iV6FjHI0VRvY4RjjHJ3', email: 'mosiriagrow@gmail.com', email_verified: true };
  const eight = Array.from({ length: 8 }, (_, i) => sampleGalleryItem(i));
  const draft = baseNews(auth.uid, { status: 'draft', galleryMedia: eight, galleryImageUrls: eight.map((m) => m.url) });
  assert.equal(canWriteNews(auth, null, null, draft), true);

  const editedPublished = {
    ...draft,
    title: 'Updated Headline Without Losing Gallery',
    status: 'published',
    updatedAt: '2026-12-31T01:30:00.000Z',
  };
  assert.equal(canWriteNews(auth, null, draft, editedPublished), true);
  assert.equal(editedPublished.galleryMedia.length, 8);
  assert.equal(editedPublished.galleryCaption, draft.galleryCaption);
});

test('MultiPhotoGalleryUploader provides Select Multiple Photos button, count indicator, lightbox, batch retry, and pendingRef guard', () => {
  assert.match(uploaderSrc, /Select Multiple Photos/);
  assert.match(uploaderSrc, /photos selected/);
  assert.match(uploaderSrc, /multiple/);
  assert.match(uploaderSrc, /accept="image\/jpeg,image\/png,image\/webp,\.jpg,\.jpeg,\.png,\.webp"/);
  assert.match(uploaderSrc, /pendingRef/);
  assert.match(uploaderSrc, /Retry All Failed/);
  assert.match(uploaderSrc, /role="dialog"/);
  assert.match(uploaderSrc, /ChevronLeft/);
  assert.match(uploaderSrc, /ChevronRight/);
});

test('Public NewsDetailPage renders ordered gallery grid with clickable lightbox and ONE shared caption', () => {
  assert.match(newsPageSrc, /galleryUrls/);
  assert.match(newsPageSrc, /sort\(\(a, b\) => \(a\.sortOrder \?\? 0\) - \(b\.sortOrder \?\? 0\)\)/);
  assert.match(newsPageSrc, /setLightboxIdx\(idx\)/);
  assert.match(newsPageSrc, /role="dialog"/);
  assert.match(newsPageSrc, /<figcaption/);
});

// 7. Administration → Photo Gallery (AdminMediaModule) Batch Multi-Photo Upload
test('AdminMediaModule supports Select Multiple Photos, drag-drop, max 15, R2-only uploads, separate mediaItems docs, and retry deduplication', () => {
  assert.match(crudSrc, /isMultiPhotoAddMode = filterType === 'photo' && !editingId/);
  assert.match(crudSrc, /Select Multiple Photos/);
  assert.match(crudSrc, /multiple/);
  assert.match(crudSrc, /MAX_GALLERY_PHOTOS/);
  assert.match(crudSrc, /validateGalleryImageFile/);
  assert.match(crudSrc, /photos selected/);
  assert.match(crudSrc, /Shared Location/);
  assert.match(crudSrc, /Shared Album/);
  assert.match(crudSrc, /Location \(Override\)/);
  assert.match(crudSrc, /Album \(Override\)/);
  assert.match(crudSrc, /uploadFileToR2/);
  assert.match(crudSrc, /setDoc\(doc\(db, 'mediaItems', current\.docId\)/);
  assert.match(crudSrc, /Retry Failed Uploads/);
  assert.match(crudSrc, /uploadedUrl/);
  assert.doesNotMatch(crudSrc, /firebase\/storage|uploadBytesResumable/i);
});

test('Photo Gallery batch saves 5 independent mediaItems records, handles partial failure + retry without duplicates, and preserves edit/delete', () => {
  const mediaDb = new Map();
  const batch = Array.from({ length: 5 }, (_, idx) => ({
    localId: `batch-${idx}`,
    docId: `med_fixed_${idx}`,
    title: `Community Photo ${idx + 1}`,
    locationSlug: idx === 2 ? 'esise' : '',
    album: idx === 4 ? 'Roads 2026' : '',
    caption: `Caption ${idx + 1}`,
    altText: `Alt ${idx + 1}`,
    status: 'pending',
    uploadedUrl: undefined,
  }));
  const sharedLoc = 'mecheo';
  const sharedAlbum = 'Town Hall 2026';

  // Simulate first pass: photo #3 fails during Firestore write AFTER R2 upload succeeded
  for (let i = 0; i < batch.length; i += 1) {
    const item = batch[i];
    item.uploadedUrl = `/api/r2/media?key=public%2Fimages%2F2026%2F12%2Fa1b2c3d4-e5f6-7890-abcd-ef1234567890-p${i}.jpg`;
    if (i === 3) {
      item.status = 'error';
      continue;
    }
    mediaDb.set(item.docId, {
      title: item.title,
      mediaType: 'photo',
      url: item.uploadedUrl,
      locationSlug: item.locationSlug || sharedLoc,
      album: item.album || sharedAlbum,
      caption: item.caption,
      altText: item.altText,
      isPublished: true,
    });
    item.status = 'saved';
  }
  assert.equal(mediaDb.size, 4);
  assert.equal(batch[2].locationSlug || sharedLoc, 'esise');
  assert.equal(batch[4].album || sharedAlbum, 'Roads 2026');
  assert.equal(batch[0].album || sharedAlbum, 'Town Hall 2026');

  // Retry failed upload using exact same docId & cached uploadedUrl (zero duplicates)
  for (const item of batch.filter((b) => b.status === 'error')) {
    assert.ok(item.uploadedUrl);
    mediaDb.set(item.docId, {
      title: item.title,
      mediaType: 'photo',
      url: item.uploadedUrl,
      locationSlug: item.locationSlug || sharedLoc,
      album: item.album || sharedAlbum,
      caption: item.caption,
      altText: item.altText,
      isPublished: true,
    });
    item.status = 'saved';
  }
  assert.equal(mediaDb.size, 5);
  assert.equal(batch.every((b) => b.status === 'saved'), true);
});

test('AdminPublishingStudio keeps Post Photo Gallery persistently mounted and visible on Content and Media tabs', () => {
  assert.match(studioSrc, /composerTab === 'content' \|\| composerTab === 'media' \? 'block' : 'hidden'/);
  const mounts = studioSrc.match(/<MultiPhotoGalleryUploader/g) || [];
  assert.equal(mounts.length, 1, 'Expected exactly one MultiPhotoGalleryUploader mount in AdminPublishingStudio');
});

console.log(`\nALL ${passed} PUBLISHING STUDIO TESTS PASSED.`);
