import type {
  ActivityRecord,
  MediaItemRecord,
  NewsArticleRecord,
  ProjectRecord,
  PublicationType,
  StoryRecord,
} from './types';

export interface UnifiedFeedMedia {
  url: string;
  alt?: string;
  type: 'photo' | 'video';
}

export interface UnifiedFeedItem {
  key: string;
  id: string;
  publicationType: PublicationType;
  title: string;
  caption: string;
  category: string;
  locationSlug: string;
  publishedAt: string;
  sortTime: number;
  authorName: string;
  authorVerified: boolean;
  publisherSlug: string;
  href: string;
  media: UnifiedFeedMedia[];
  videoUrl?: string;
  isFeatured?: boolean;
  isPinned?: boolean;
  slug?: string;
}

export const MAX_COMMENT_LENGTH = 2000;
export const MAX_REPORT_REASON_LENGTH = 500;
export const MIN_REACTION_BASELINE = 400;
export const DEFAULT_LIKES_BASELINE = 400;
export const DEFAULT_LOVES_BASELINE = 400;
export const DEFAULT_STORY_EXPIRY_HOURS = 24;
export const NAIROBI_TIMEZONE = 'Africa/Nairobi';

/**
 * Deterministic per-post pseudo-random baseline starting at least at `minFloor` (>= 400).
 * Unique per post and reaction type, stable across reloads and devices, and kept strictly
 * separate from verified Firestore reaction records.
 */
export function getPostReactionBaseline(
  publicationKey: string,
  reactionType: 'like' | 'love',
  options?: { minFloor?: number; showBaseline?: boolean }
): number {
  if (options?.showBaseline === false) return 0;
  const rawFloor = typeof options?.minFloor === 'number' && Number.isFinite(options.minFloor)
    ? Math.round(options.minFloor)
    : MIN_REACTION_BASELINE;
  const floor = Math.max(MIN_REACTION_BASELINE, rawFloor);
  const spread = reactionType === 'like' ? 1450 : 1050;
  const seedInput = `esise:${reactionType}:${publicationKey}`;
  let h = 2166136261;
  for (let i = 0; i < seedInput.length; i += 1) {
    h ^= seedInput.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  // Final avalanche mix (mulberry32-style) so adjacent IDs scatter evenly
  let t = (h >>> 0) + 0x6d2b79f5;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  const unit = ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  return floor + Math.floor(unit * (spread + 1));
}

export function formatCompactCount(rawValue: number): string {
  const n = Math.max(0, Math.round(Number.isFinite(rawValue) ? rawValue : 0));
  if (n < 1000) return String(n);
  if (n < 1_000_000) {
    const rounded = Math.round(n / 100) / 10;
    return `${rounded % 1 === 0 ? rounded.toFixed(0) : rounded.toFixed(1)}K`;
  }
  const roundedM = Math.round(n / 100_000) / 10;
  return `${roundedM % 1 === 0 ? roundedM.toFixed(0) : roundedM.toFixed(1)}M`;
}

export function timestampToMillis(value: unknown): number {
  if (!value) return 0;
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string') {
    const parsed = Date.parse(value);
    return Number.isNaN(parsed) ? 0 : parsed;
  }
  if (typeof value === 'object') {
    const maybe = value as { toMillis?: () => number; toDate?: () => Date; seconds?: number; nanoseconds?: number };
    if (typeof maybe.toMillis === 'function') {
      try {
        return maybe.toMillis();
      } catch {
        return 0;
      }
    }
    if (typeof maybe.toDate === 'function') {
      try {
        return maybe.toDate().getTime();
      } catch {
        return 0;
      }
    }
    if (typeof maybe.seconds === 'number') {
      return maybe.seconds * 1000 + Math.floor((maybe.nanoseconds || 0) / 1e6);
    }
  }
  return 0;
}

export function formatRelativeTime(value: unknown, nowMs = Date.now()): string {
  const ms = timestampToMillis(value);
  if (!ms) return 'Just now';
  const diffSec = Math.max(0, Math.floor((nowMs - ms) / 1000));
  if (diffSec < 60) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 7) return `${diffDay}d ago`;
  return new Date(ms).toLocaleDateString('en-KE', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: NAIROBI_TIMEZONE,
  });
}

export function formatNairobiDateTime(value: unknown): string {
  const ms = timestampToMillis(value);
  if (!ms) return '';
  try {
    return `${new Intl.DateTimeFormat('en-KE', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
      timeZone: NAIROBI_TIMEZONE,
    }).format(new Date(ms))} EAT`;
  } catch {
    return new Date(ms).toISOString();
  }
}

export function isStoryActiveAndUnexpired(story: StoryRecord, nowMs = Date.now()): boolean {
  if (!story.isActive) return false;
  const expiresMs = timestampToMillis(story.expiresAt);
  if (!expiresMs) return false;
  return expiresMs > nowMs;
}

export function sortStoriesNewestFirst(stories: StoryRecord[]): StoryRecord[] {
  return [...stories].sort((a, b) => timestampToMillis(b.createdAt) - timestampToMillis(a.createdAt));
}

export function sanitizeIdSegment(raw: string): string {
  return String(raw || '')
    .replace(/[^a-zA-Z0-9_-]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}

function stableShortHash(input: string): string {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(36);
}

export function buildPublicationKey(pubType: PublicationType, pubId: string): string {
  return `${pubType}:${pubId}`;
}

export function buildLikeId(pubType: PublicationType, pubId: string, uid: string): string {
  const safePub = sanitizeIdSegment(pubId);
  const safeUid = sanitizeIdSegment(uid);
  const candidate = `like_${pubType}_${safePub}_${safeUid}`;
  if (candidate.length <= 128 && /^[a-zA-Z0-9_-]{1,128}$/.test(candidate)) {
    return candidate;
  }
  const pubHash = stableShortHash(`${pubType}:${pubId}`);
  const uidPart = safeUid.slice(0, 48);
  return `like_${pubType}_${pubHash}_${uidPart}`.slice(0, 128);
}

export function buildReactionId(pubType: PublicationType, pubId: string, uid: string): string {
  const safePub = sanitizeIdSegment(pubId);
  const safeUid = sanitizeIdSegment(uid);
  const candidate = `rxn_${pubType}_${safePub}_${safeUid}`;
  if (candidate.length <= 128 && /^[a-zA-Z0-9_-]{1,128}$/.test(candidate)) {
    return candidate;
  }
  const pubHash = stableShortHash(`${pubType}:${pubId}`);
  const uidPart = safeUid.slice(0, 48);
  return `rxn_${pubType}_${pubHash}_${uidPart}`.slice(0, 128);
}

export function buildReportId(commentId: string, uid: string): string {
  return `${commentId}_${uid}`;
}

export function buildStoryViewId(storyId: string, uid: string): string {
  return `${storyId}_${uid}`;
}

export function validateCommentText(text: string): { ok: boolean; cleaned: string; error?: string } {
  const cleaned = String(text || '').trim();
  if (!cleaned) {
    return { ok: false, cleaned: '', error: 'Please write a comment before posting.' };
  }
  if (cleaned.length > MAX_COMMENT_LENGTH) {
    return {
      ok: false,
      cleaned,
      error: `Comments must be ${MAX_COMMENT_LENGTH} characters or fewer.`,
    };
  }
  return { ok: true, cleaned };
}

export function validateReportReason(reason: string): { ok: boolean; cleaned: string; error?: string } {
  const cleaned = String(reason || '').trim();
  if (!cleaned) {
    return { ok: false, cleaned: '', error: 'Please share a brief reason for reporting this comment.' };
  }
  if (cleaned.length > MAX_REPORT_REASON_LENGTH) {
    return {
      ok: false,
      cleaned,
      error: `Reason must be ${MAX_REPORT_REASON_LENGTH} characters or fewer.`,
    };
  }
  return { ok: true, cleaned };
}

export function getPublicationUrl(pubType: PublicationType, pubId: string, slug?: string): string {
  switch (pubType) {
    case 'news':
      return `/news/${slug || pubId}`;
    case 'activity':
      return `/activities/${pubId}`;
    case 'video':
      return `/videos/${pubId}`;
    case 'project':
      return `/projects/${slug || pubId}`;
    case 'photo':
      return `/posts/${pubId}`;
    default:
      return `/posts/${pubId}`;
  }
}

export function slugifyPublisherName(name: string): string {
  const clean = String(name || '')
    .toLowerCase()
    .replace(/^hon\.?\s*/i, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  return clean || 'elijah-siko-ondieki';
}

export function buildShareLinks(params: {
  title: string;
  caption?: string;
  permanentUrl: string;
}) {
  const cleanCaption = (params.caption || '').trim().slice(0, 280);
  const cleanTitle = (params.title || '').trim();
  const bodyText = cleanCaption || cleanTitle;
  const message = [bodyText, params.permanentUrl].filter(Boolean).join('\n\n');
  const encodedMsg = encodeURIComponent(message);
  const encodedUrl = encodeURIComponent(params.permanentUrl);
  const encodedText = encodeURIComponent(bodyText);
  return {
    message,
    whatsappUrl: `https://wa.me/?text=${encodedMsg}`,
    facebookUrl: `https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}&quote=${encodedText}`,
    telegramUrl: `https://t.me/share/url?url=${encodedUrl}&text=${encodedText}`,
  };
}

export function isDirectVideoUrl(url?: string): boolean {
  if (!url) return false;
  const trimmed = url.trim().toLowerCase();
  if (trimmed.includes('youtube.com') || trimmed.includes('youtu.be') || trimmed.includes('vimeo.com')) {
    return false;
  }
  return (
    trimmed.endsWith('.mp4') ||
    trimmed.endsWith('.webm') ||
    trimmed.endsWith('.ogg') ||
    trimmed.endsWith('.mov') ||
    trimmed.includes('.mp4?') ||
    trimmed.includes('.webm?') ||
    trimmed.includes('/api/r2/media?key=public')
  );
}

export function isNewsPubliclyFeedEligible(article: NewsArticleRecord, nowMs = Date.now()): boolean {
  if (article.status !== 'published') return false;
  if (article.visibility === 'staff_only' || article.visibility === 'unlisted') return false;
  if (article.scheduledAt) {
    const sched = Date.parse(article.scheduledAt);
    if (!Number.isNaN(sched) && sched > nowMs) return false;
  }
  return true;
}

export function collectArticlePhotos(article: NewsArticleRecord): UnifiedFeedMedia[] {
  const seen = new Set<string>();
  const out: UnifiedFeedMedia[] = [];

  const pushUnique = (url?: string, alt?: string) => {
    const clean = (url || '').trim();
    if (!clean || seen.has(clean)) return;
    seen.add(clean);
    out.push({ url: clean, alt: alt || article.title, type: 'photo' });
  };

  if (Array.isArray(article.galleryMedia) && article.galleryMedia.length > 0) {
    const ordered = [...article.galleryMedia].sort(
      (a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0)
    );
    for (const item of ordered) {
      pushUnique(item.url, article.title);
    }
  }
  if (Array.isArray(article.galleryImageUrls)) {
    for (const u of article.galleryImageUrls) {
      pushUnique(u, article.title);
    }
  }
  if (out.length === 0 && article.coverImageUrl) {
    pushUnique(article.coverImageUrl, article.coverAltText || article.title);
  } else if (article.coverImageUrl && !seen.has(article.coverImageUrl.trim())) {
    out.unshift({
      url: article.coverImageUrl.trim(),
      alt: article.coverAltText || article.title,
      type: 'photo',
    });
  }
  return out;
}

export function buildUnifiedFeedItems(input: {
  newsArticles: NewsArticleRecord[];
  mediaItems: MediaItemRecord[];
  activities: ActivityRecord[];
  projects?: ProjectRecord[];
  defaultAuthorName?: string;
  nowMs?: number;
}): UnifiedFeedItem[] {
  const nowMs = input.nowMs ?? Date.now();
  const defaultAuthor = input.defaultAuthorName || 'Elijah Siko Ondieki';
  const defaultSlug = slugifyPublisherName(defaultAuthor);
  const items: UnifiedFeedItem[] = [];
  const seenKeys = new Set<string>();

  const pushUnique = (item: UnifiedFeedItem) => {
    if (seenKeys.has(item.key)) return;
    seenKeys.add(item.key);
    items.push(item);
  };

  // Published News Articles & Announcements
  for (const article of input.newsArticles || []) {
    if (!isNewsPubliclyFeedEligible(article, nowMs)) continue;
    const publishedAt = article.publishedAt || article.createdAt || article.updatedAt || '';
    const photos = collectArticlePhotos(article);
    const caption = article.caption?.trim() || article.galleryCaption?.trim() || article.summary || '';
    const authorName = article.authorName || defaultAuthor;
    pushUnique({
      key: buildPublicationKey('news', article.id),
      id: article.id,
      publicationType: 'news',
      title: article.title,
      caption,
      category: article.category || 'News',
      locationSlug: article.primaryLocationSlug || 'ward-wide',
      publishedAt,
      sortTime: timestampToMillis(publishedAt),
      authorName,
      authorVerified: true,
      publisherSlug: slugifyPublisherName(authorName),
      href: getPublicationUrl('news', article.id, article.slug),
      media: photos,
      videoUrl: article.videoUrl || undefined,
      isFeatured: Boolean(article.isFeatured),
      isPinned: Boolean(article.isPinned),
      slug: article.slug,
    });
  }

  // Published Media Items (Photos & Videos)
  for (const m of input.mediaItems || []) {
    if (!m.isPublished) continue;
    const pubType: PublicationType = m.mediaType === 'video' ? 'video' : 'photo';
    const publishedAt = m.createdAt || '';
    const isVideo = pubType === 'video';
    pushUnique({
      key: buildPublicationKey(pubType, m.id),
      id: m.id,
      publicationType: pubType,
      title: m.title,
      caption: m.caption || '',
      category: m.category || m.album || (isVideo ? 'Video' : 'Photo'),
      locationSlug: m.locationSlug || 'ward-wide',
      publishedAt,
      sortTime: timestampToMillis(publishedAt),
      authorName: defaultAuthor,
      authorVerified: true,
      publisherSlug: defaultSlug,
      href: getPublicationUrl(pubType, m.id),
      media: isVideo
        ? m.thumbnailUrl
          ? [{ url: m.thumbnailUrl, alt: m.altText || m.title, type: 'video' }]
          : []
        : [{ url: m.url, alt: m.altText || m.title, type: 'photo' }],
      videoUrl: isVideo ? m.url : undefined,
    });
  }

  // Published Community Activities
  for (const act of input.activities || []) {
    if (!act.isPublished) continue;
    const publishedAt = act.activityDate || act.createdAt || act.updatedAt || '';
    const media: UnifiedFeedMedia[] = (act.imageUrls || [])
      .filter((u) => Boolean(u && u.trim()))
      .map((url) => ({ url: url.trim(), alt: act.title, type: 'photo' }));
    pushUnique({
      key: buildPublicationKey('activity', act.id),
      id: act.id,
      publicationType: 'activity',
      title: act.title,
      caption: act.description || '',
      category: act.category || 'Activity',
      locationSlug: act.locationSlug || 'ward-wide',
      publishedAt,
      sortTime: timestampToMillis(publishedAt),
      authorName: defaultAuthor,
      authorVerified: true,
      publisherSlug: defaultSlug,
      href: getPublicationUrl('activity', act.id),
      media,
    });
  }

  // Published Project Updates
  for (const proj of input.projects || []) {
    if (!proj.isPublished) continue;
    const publishedAt = proj.updatedAt || proj.createdAt || '';
    const projImages = [
      proj.coverImageUrl,
      ...(proj.afterImageUrls || []),
      ...(proj.duringImageUrls || []),
      ...(proj.beforeImageUrls || []),
    ].filter((u): u is string => Boolean(u && u.trim()));
    const seenProj = new Set<string>();
    const media: UnifiedFeedMedia[] = [];
    for (const url of projImages) {
      const clean = url.trim();
      if (seenProj.has(clean)) continue;
      seenProj.add(clean);
      media.push({ url: clean, alt: proj.title, type: 'photo' });
    }
    pushUnique({
      key: buildPublicationKey('project', proj.id),
      id: proj.id,
      publicationType: 'project',
      title: proj.title,
      caption: proj.description || '',
      category: proj.category || 'Project Update',
      locationSlug: proj.locationSlug || 'ward-wide',
      publishedAt,
      sortTime: timestampToMillis(publishedAt),
      authorName: defaultAuthor,
      authorVerified: true,
      publisherSlug: defaultSlug,
      href: getPublicationUrl('project', proj.id, proj.slug),
      media,
      slug: proj.slug,
    });
  }

  // Strict chronological newest-first order (never grouped by content type)
  return items.sort((a, b) => {
    if (b.sortTime !== a.sortTime) return b.sortTime - a.sortTime;
    return b.id.localeCompare(a.id);
  });
}
