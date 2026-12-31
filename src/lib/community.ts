import { useEffect, useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db } from './firebase';
import { makeDocId, safeUrl } from './utils';
import type {
  CommentRecord,
  CommentStatus,
  PublicationType,
  ReactionType,
  StoryRecord,
} from './types';
import {
  buildLikeId,
  buildPublicationKey,
  buildReactionId,
  buildReportId,
  buildStoryViewId,
  DEFAULT_STORY_EXPIRY_HOURS,
  isStoryActiveAndUnexpired,
  sortStoriesNewestFirst,
  timestampToMillis,
  validateCommentText,
  validateReportReason,
} from './communityHelpers';

export * from './communityHelpers';

const LOCAL_VIEWED_STORIES_KEY = 'esise_viewed_stories_v1';

function readLocalViewedStories(): Set<string> {
  try {
    const raw = window.localStorage.getItem(LOCAL_VIEWED_STORIES_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? new Set(parsed.filter((s) => typeof s === 'string')) : new Set();
  } catch {
    return new Set();
  }
}

function writeLocalViewedStory(storyId: string) {
  try {
    const next = readLocalViewedStories();
    next.add(storyId);
    window.localStorage.setItem(LOCAL_VIEWED_STORIES_KEY, JSON.stringify(Array.from(next).slice(-200)));
  } catch {
    // Ignore storage quota errors
  }
}

export async function createComment(params: {
  user: User;
  publicationId: string;
  publicationType: PublicationType;
  publicationTitle?: string;
  text: string;
  parentCommentId?: string;
}): Promise<CommentRecord> {
  if (!params.user.emailVerified) {
    throw new Error('Please verify your email address before posting a comment.');
  }
  const check = validateCommentText(params.text);
  if (!check.ok) throw new Error(check.error || 'Invalid comment.');

  const commentId = makeDocId('cmt');
  const displayName = (
    params.user.displayName?.trim() ||
    params.user.email?.split('@')[0] ||
    'Community Member'
  ).slice(0, 120);
  const safePhoto = safeUrl(params.user.photoURL || undefined);
  const cleanTitle = (params.publicationTitle || '').trim().slice(0, 220);
  const parentId = (params.parentCommentId || '').trim();

  const payload: Record<string, unknown> = {
    publicationId: params.publicationId,
    publicationType: params.publicationType,
    userId: params.user.uid,
    displayName,
    text: check.cleaned,
    parentCommentId: parentId,
    status: 'published',
    isEdited: false,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (cleanTitle) payload.publicationTitle = cleanTitle;
  if (safePhoto && safePhoto.startsWith('https://')) payload.photoURL = safePhoto;

  await setDoc(doc(db, 'comments', commentId), payload);

  return {
    id: commentId,
    publicationId: params.publicationId,
    publicationType: params.publicationType,
    publicationTitle: cleanTitle || undefined,
    userId: params.user.uid,
    displayName,
    photoURL: safePhoto && safePhoto.startsWith('https://') ? safePhoto : undefined,
    text: check.cleaned,
    parentCommentId: parentId,
    status: 'published',
    isEdited: false,
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };
}

export async function updateCommentText(commentId: string, text: string): Promise<string> {
  const check = validateCommentText(text);
  if (!check.ok) throw new Error(check.error || 'Invalid comment.');
  await updateDoc(doc(db, 'comments', commentId), {
    text: check.cleaned,
    isEdited: true,
    updatedAt: serverTimestamp(),
  });
  return check.cleaned;
}

export async function deleteComment(commentId: string): Promise<void> {
  await deleteDoc(doc(db, 'comments', commentId));
}

export async function reportComment(params: {
  user: User;
  commentId: string;
  publicationId: string;
  publicationType: PublicationType;
  reason: string;
}): Promise<void> {
  if (!params.user.emailVerified) {
    throw new Error('Please verify your email address before reporting a comment.');
  }
  const check = validateReportReason(params.reason);
  if (!check.ok) throw new Error(check.error || 'Invalid report reason.');

  const reportId = buildReportId(params.commentId, params.user.uid);
  const batch = writeBatch(db);

  batch.set(doc(db, 'commentReports', reportId), {
    commentId: params.commentId,
    publicationId: params.publicationId,
    publicationType: params.publicationType,
    reporterUid: params.user.uid,
    reason: check.cleaned,
    status: 'open',
    createdAt: serverTimestamp(),
  });

  batch.update(doc(db, 'comments', params.commentId), {
    status: 'reported',
    updatedAt: serverTimestamp(),
  });

  await batch.commit();
}

export async function moderateCommentStatus(
  commentId: string,
  nextStatus: CommentStatus
): Promise<void> {
  await updateDoc(doc(db, 'comments', commentId), {
    status: nextStatus,
    updatedAt: serverTimestamp(),
  });
}

export async function resolveCommentReportStatus(
  reportId: string,
  nextStatus: 'resolved' | 'dismissed'
): Promise<void> {
  await updateDoc(doc(db, 'commentReports', reportId), {
    status: nextStatus,
  });
}

// Legacy toggle kept intact for compatibility
export async function togglePublicationLike(params: {
  user: User;
  publicationId: string;
  publicationType: PublicationType;
  currentlyLiked: boolean;
}): Promise<boolean> {
  if (!params.user.emailVerified) {
    throw new Error('Please verify your email address to like posts.');
  }
  const likeId = buildLikeId(params.publicationType, params.publicationId, params.user.uid);
  const ref = doc(db, 'publicationLikes', likeId);
  if (params.currentlyLiked) {
    await deleteDoc(ref);
    return false;
  }
  await setDoc(ref, {
    publicationId: params.publicationId,
    publicationType: params.publicationType,
    userId: params.user.uid,
    createdAt: serverTimestamp(),
  });
  return true;
}

/**
 * Atomic Firestore transaction enforcing ONE active reaction ('like' or 'love')
 * per authenticated verified user per publication.
 * Clicking the same active reaction removes it; clicking the other switches it.
 */
export async function setPublicationReaction(params: {
  user: User;
  publicationId: string;
  publicationType: PublicationType;
  reactionType: ReactionType;
}): Promise<ReactionType | null> {
  if (!params.user.emailVerified) {
    throw new Error('Please verify your email address to react to posts.');
  }
  const reactionId = buildReactionId(params.publicationType, params.publicationId, params.user.uid);
  const reactionRef = doc(db, 'publicationReactions', reactionId);

  return runTransaction(db, async (tx) => {
    const snap = await tx.get(reactionRef);
    if (snap.exists()) {
      const current = (snap.data() as { reactionType?: ReactionType }).reactionType;
      if (current === params.reactionType) {
        tx.delete(reactionRef);
        return null;
      }
      tx.update(reactionRef, {
        reactionType: params.reactionType,
        updatedAt: serverTimestamp(),
      });
      return params.reactionType;
    }

    tx.set(reactionRef, {
      publicationId: params.publicationId,
      publicationType: params.publicationType,
      userId: params.user.uid,
      reactionType: params.reactionType,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return params.reactionType;
  });
}

export async function createStory(params: {
  user: User;
  publisherName: string;
  publisherAvatarUrl?: string;
  mediaType: 'photo' | 'video';
  mediaUrl: string;
  thumbnailUrl?: string;
  caption?: string;
  locationSlug?: string;
  musicTrackId?: string;
  musicTitle?: string;
  musicArtist?: string;
  musicUrl?: string;
  expiryHours?: number;
}): Promise<string> {
  const storyId = makeDocId('sty');
  const hours = Math.min(720, Math.max(1, Math.round(params.expiryHours || DEFAULT_STORY_EXPIRY_HOURS)));
  const expiresAt = Timestamp.fromMillis(Date.now() + hours * 60 * 60 * 1000);

  const payload: Record<string, unknown> = {
    publisherId: params.user.uid,
    publisherName: params.publisherName.trim().slice(0, 120) || 'Elijah Siko Ondieki',
    publisherVerified: true,
    mediaType: params.mediaType,
    mediaUrl: params.mediaUrl.trim(),
    isActive: true,
    expiresAt,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  const safeAvatar = safeUrl(params.publisherAvatarUrl || undefined);
  if (safeAvatar) payload.publisherAvatarUrl = safeAvatar;
  const safeThumb = safeUrl(params.thumbnailUrl || undefined);
  if (safeThumb) payload.thumbnailUrl = safeThumb;
  if (params.caption?.trim()) payload.caption = params.caption.trim().slice(0, 400);
  if (params.locationSlug?.trim()) payload.locationSlug = params.locationSlug.trim().slice(0, 80);
  if (params.musicTrackId?.trim()) payload.musicTrackId = params.musicTrackId.trim().slice(0, 80);
  if (params.musicTitle?.trim()) payload.musicTitle = params.musicTitle.trim().slice(0, 120);
  if (params.musicArtist?.trim()) payload.musicArtist = params.musicArtist.trim().slice(0, 120);
  const safeMusic = safeUrl(params.musicUrl || undefined);
  if (safeMusic) payload.musicUrl = safeMusic;

  await setDoc(doc(db, 'stories', storyId), payload);
  return storyId;
}

export async function setStoryActiveState(storyId: string, isActive: boolean): Promise<void> {
  await updateDoc(doc(db, 'stories', storyId), {
    isActive,
    updatedAt: serverTimestamp(),
  });
}

export async function deleteStory(storyId: string): Promise<void> {
  await deleteDoc(doc(db, 'stories', storyId));
}

export async function markStoryViewed(storyId: string, user?: User | null): Promise<void> {
  writeLocalViewedStory(storyId);
  if (!user || !user.emailVerified) return;
  const viewId = buildStoryViewId(storyId, user.uid);
  try {
    await setDoc(doc(db, 'storyViews', viewId), {
      storyId,
      userId: user.uid,
      viewedAt: serverTimestamp(),
    });
  } catch {
    // Already viewed or offline — local viewed state already saved
  }
}

export interface CommunityCountsState {
  commentCountByKey: Record<string, number>;
  likeCountByKey: Record<string, number>;
  actualLikesByKey: Record<string, number>;
  actualLovesByKey: Record<string, number>;
  likedKeys: Set<string>;
  userReactionByKey: Record<string, ReactionType | null>;
  ready: boolean;
}

export function useCommunityCounts(userUid?: string | null): CommunityCountsState {
  const [commentsData, setCommentsData] = useState<Array<{ key: string }>>([]);
  const [legacyLikesData, setLegacyLikesData] = useState<Array<{ key: string; userId: string }>>([]);
  const [reactionsData, setReactionsData] = useState<
    Array<{ key: string; userId: string; reactionType: ReactionType }>
  >([]);
  const [commentsReady, setCommentsReady] = useState(false);
  const [likesReady, setLikesReady] = useState(false);
  const [reactionsReady, setReactionsReady] = useState(false);

  useEffect(() => {
    const pubTypes: PublicationType[] = ['news', 'photo', 'video', 'activity', 'post', 'project'];

    const commentsQ = query(
      collection(db, 'comments'),
      where('status', '==', 'published'),
      limit(500)
    );
    const unsubComments = onSnapshot(
      commentsQ,
      (snap) => {
        setCommentsData(
          snap.docs.map((d) => {
            const data = d.data() as { publicationType?: PublicationType; publicationId?: string };
            return {
              key: buildPublicationKey(data.publicationType || 'post', data.publicationId || ''),
            };
          })
        );
        setCommentsReady(true);
      },
      () => setCommentsReady(true)
    );

    const likesQ = query(
      collection(db, 'publicationLikes'),
      where('publicationType', 'in', ['news', 'photo', 'video', 'activity', 'post']),
      limit(500)
    );
    const unsubLikes = onSnapshot(
      likesQ,
      (snap) => {
        setLegacyLikesData(
          snap.docs.map((d) => {
            const data = d.data() as {
              publicationType?: PublicationType;
              publicationId?: string;
              userId?: string;
            };
            return {
              key: buildPublicationKey(data.publicationType || 'post', data.publicationId || ''),
              userId: data.userId || '',
            };
          })
        );
        setLikesReady(true);
      },
      () => setLikesReady(true)
    );

    const reactionsQ = query(
      collection(db, 'publicationReactions'),
      where('publicationType', 'in', pubTypes),
      limit(1000)
    );
    const unsubReactions = onSnapshot(
      reactionsQ,
      (snap) => {
        setReactionsData(
          snap.docs.map((d) => {
            const data = d.data() as {
              publicationType?: PublicationType;
              publicationId?: string;
              userId?: string;
              reactionType?: ReactionType;
            };
            return {
              key: buildPublicationKey(data.publicationType || 'post', data.publicationId || ''),
              userId: data.userId || '',
              reactionType: data.reactionType === 'love' ? 'love' : 'like',
            };
          })
        );
        setReactionsReady(true);
      },
      () => setReactionsReady(true)
    );

    return () => {
      unsubComments();
      unsubLikes();
      unsubReactions();
    };
  }, []);

  return useMemo(() => {
    const commentCountByKey: Record<string, number> = {};
    for (const item of commentsData) {
      commentCountByKey[item.key] = (commentCountByKey[item.key] || 0) + 1;
    }

    const actualLikesByKey: Record<string, number> = {};
    const actualLovesByKey: Record<string, number> = {};
    const userReactionByKey: Record<string, ReactionType | null> = {};
    const reactedUsersByKey = new Map<string, Set<string>>();

    for (const rxn of reactionsData) {
      if (!reactedUsersByKey.has(rxn.key)) reactedUsersByKey.set(rxn.key, new Set());
      reactedUsersByKey.get(rxn.key)!.add(rxn.userId);
      if (rxn.reactionType === 'love') {
        actualLovesByKey[rxn.key] = (actualLovesByKey[rxn.key] || 0) + 1;
      } else {
        actualLikesByKey[rxn.key] = (actualLikesByKey[rxn.key] || 0) + 1;
      }
      if (userUid && rxn.userId === userUid) {
        userReactionByKey[rxn.key] = rxn.reactionType;
      }
    }

    // Fold legacy publicationLikes ONLY when the same user does not already have a publicationReactions record
    for (const like of legacyLikesData) {
      if (reactedUsersByKey.get(like.key)?.has(like.userId)) continue;
      actualLikesByKey[like.key] = (actualLikesByKey[like.key] || 0) + 1;
      if (userUid && like.userId === userUid && !userReactionByKey[like.key]) {
        userReactionByKey[like.key] = 'like';
      }
    }

    const likedKeys = new Set<string>();
    for (const [key, rxn] of Object.entries(userReactionByKey)) {
      if (rxn === 'like') likedKeys.add(key);
    }

    return {
      commentCountByKey,
      likeCountByKey: actualLikesByKey,
      actualLikesByKey,
      actualLovesByKey,
      likedKeys,
      userReactionByKey,
      ready: commentsReady && likesReady && reactionsReady,
    };
  }, [commentsData, legacyLikesData, reactionsData, userUid, commentsReady, likesReady, reactionsReady]);
}

export function useActiveStories(userUid?: string | null) {
  const [rawStories, setRawStories] = useState<StoryRecord[]>([]);
  const [remoteViewedIds, setRemoteViewedIds] = useState<Set<string>>(new Set());
  const [localTick, setLocalTick] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const q = query(collection(db, 'stories'), where('isActive', '==', true), limit(100));
    const unsub = onSnapshot(
      q,
      (snap) => {
        setRawStories(
          snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<StoryRecord, 'id'>) }))
        );
        setLoading(false);
      },
      () => setLoading(false)
    );
    return () => unsub();
  }, []);

  useEffect(() => {
    if (!userUid) {
      setRemoteViewedIds(new Set());
      return;
    }
    const q = query(collection(db, 'storyViews'), where('userId', '==', userUid), limit(200));
    const unsub = onSnapshot(
      q,
      (snap) => {
        setRemoteViewedIds(
          new Set(snap.docs.map((d) => (d.data() as { storyId?: string }).storyId || '').filter(Boolean))
        );
      },
      () => setRemoteViewedIds(new Set())
    );
    return () => unsub();
  }, [userUid]);

  const activeStories = useMemo(() => {
    const nowMs = Date.now();
    return sortStoriesNewestFirst(rawStories.filter((s) => isStoryActiveAndUnexpired(s, nowMs)));
  }, [rawStories]);

  const viewedIds = useMemo(() => {
    const local = typeof window !== 'undefined' ? readLocalViewedStories() : new Set<string>();
    const combined = new Set<string>(local);
    for (const id of remoteViewedIds) combined.add(id);
    return combined;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [remoteViewedIds, localTick]);

  const markLocalViewed = (storyId: string) => {
    writeLocalViewedStory(storyId);
    setLocalTick((t) => t + 1);
  };

  return { stories: activeStories, viewedIds, loading, markLocalViewed };
}

export function usePublicationComments(params: {
  publicationId: string;
  publicationType: PublicationType;
  isEditor: boolean;
  userUid?: string | null;
}) {
  const { publicationId, publicationType, isEditor, userUid } = params;
  const [publicComments, setPublicComments] = useState<CommentRecord[]>([]);
  const [ownComments, setOwnComments] = useState<CommentRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [retryTick, setRetryTick] = useState(0);

  useEffect(() => {
    if (!publicationId) {
      setPublicComments([]);
      setOwnComments([]);
      setLoading(false);
      return;
    }

    let cancelled = false;
    let activeBaseUnsub: (() => void) | undefined;
    let activeOwnUnsub: (() => void) | undefined;

    setLoading(true);
    setError(null);

    const mapAndFilter = (docs: Array<{ id: string; data: () => unknown }>): CommentRecord[] =>
      docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<CommentRecord, 'id'>) }))
        .filter((c) => !c.publicationType || c.publicationType === publicationType);

    const formatLoadError = (err: unknown): string => {
      const code = typeof err === 'object' && err !== null ? (err as { code?: string }).code || '' : '';
      const msg = err instanceof Error ? err.message : String(err || '');
      if (code === 'permission-denied' || msg.includes('Missing or insufficient permissions')) {
        return 'Comments could not be loaded because Firestore security rules for the comments collection are not yet deployed on the database.';
      }
      if (code === 'failed-precondition') {
        return 'Comments need a Firestore index or rule update before loading. Please tap Retry in a moment.';
      }
      if (code === 'unavailable' || msg.toLowerCase().includes('offline')) {
        return 'Cannot reach the comments service right now. Please check your internet connection and tap Retry.';
      }
      return 'Unable to load comments right now. Please tap Retry.';
    };

    const attachPublicQuery = () => {
      // Uses minimal 2-field filter (publicationId + status=='published') matching security rules strictly
      const publicQ = query(
        collection(db, 'comments'),
        where('publicationId', '==', publicationId),
        where('status', '==', 'published'),
        limit(200)
      );

      activeBaseUnsub = onSnapshot(
        publicQ,
        (snap) => {
          if (cancelled) return;
          setPublicComments(mapAndFilter(snap.docs));
          setError(null);
          setLoading(false);
        },
        (err) => {
          if (cancelled) return;
          console.error('[comments] public query error:', err);
          setError(formatLoadError(err));
          setLoading(false);
        }
      );
    };

    if (isEditor) {
      const editorQ = query(
        collection(db, 'comments'),
        where('publicationId', '==', publicationId),
        limit(200)
      );
      activeBaseUnsub = onSnapshot(
        editorQ,
        (snap) => {
          if (cancelled) return;
          setPublicComments(mapAndFilter(snap.docs));
          setError(null);
          setLoading(false);
        },
        (err) => {
          if (cancelled) return;
          const code = typeof err === 'object' && err !== null ? (err as { code?: string }).code || '' : '';
          // If editor role check failed in rules (e.g., claim propagation lag), fall back seamlessly to published comments
          if (code === 'permission-denied') {
            activeBaseUnsub?.();
            attachPublicQuery();
            return;
          }
          console.error('[comments] editor query error:', err);
          setError(formatLoadError(err));
          setLoading(false);
        }
      );
    } else {
      attachPublicQuery();
    }

    if (!isEditor && userUid) {
      const ownQ = query(
        collection(db, 'comments'),
        where('publicationId', '==', publicationId),
        where('userId', '==', userUid),
        limit(100)
      );
      activeOwnUnsub = onSnapshot(
        ownQ,
        (snap) => {
          if (cancelled) return;
          setOwnComments(mapAndFilter(snap.docs));
        },
        () => {
          if (cancelled) return;
          setOwnComments([]);
        }
      );
    } else {
      setOwnComments([]);
    }

    return () => {
      cancelled = true;
      activeBaseUnsub?.();
      activeOwnUnsub?.();
    };
  }, [publicationId, publicationType, isEditor, userUid, retryTick]);

  const comments = useMemo(() => {
    const merged = new Map<string, CommentRecord>();
    for (const c of publicComments) merged.set(c.id, c);
    for (const c of ownComments) merged.set(c.id, c);
    return Array.from(merged.values()).sort(
      (a, b) => timestampToMillis(a.createdAt) - timestampToMillis(b.createdAt)
    );
  }, [publicComments, ownComments]);

  const retry = () => setRetryTick((t) => t + 1);

  return { comments, loading, error, retry };
}
