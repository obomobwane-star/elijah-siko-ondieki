import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ChevronLeft,
  ChevronRight,
  Heart,
  Images,
  Layers,
  MapPin,
  MessageCircle,
  Share2,
  ThumbsUp,
  X,
} from 'lucide-react';
import { usePortal } from '../contexts/PortalContext';
import {
  buildPublicationKey,
  collectArticlePhotos,
  DEFAULT_LIKES_BASELINE,
  DEFAULT_LOVES_BASELINE,
  formatCompactCount,
  formatRelativeTime,
  getPostReactionBaseline,
  isNewsPubliclyFeedEligible,
  useCommunityCounts,
} from '../lib/community';
import { CommentSection } from '../components/CommentSection';
import { ReactionButtons } from '../components/ReactionButtons';
import { ShareSheetModal } from '../components/ShareSheetModal';
import { Reveal } from '../components/MotionPrimitives';
import { safeUrl } from '../lib/utils';
import type { PublicationType } from '../lib/types';

interface PhotoPublicationPost {
  key: string;
  id: string;
  publicationType: PublicationType;
  title: string;
  caption: string;
  locationSlug: string;
  publishedAt: string;
  sortTime: number;
  href: string;
  photos: Array<{ url: string; alt: string }>;
}

export const PhotoFeedPage: React.FC = () => {
  const { newsArticles, mediaItems, locations, locationNameBySlug, loadingData, user, settings } =
    usePortal();
  const { commentCountByKey, actualLikesByKey, actualLovesByKey, userReactionByKey } =
    useCommunityCounts(user?.emailVerified ? user.uid : null);

  const [locFilter, setLocFilter] = useState('');
  const [selectedPost, setSelectedPost] = useState<PhotoPublicationPost | null>(null);
  const [lightboxIdx, setLightboxIdx] = useState(0);
  const [sharePost, setSharePost] = useState<PhotoPublicationPost | null>(null);

  const showBaselines = settings.showBaselineCounters !== false;
  const likesFloor =
    typeof settings.defaultLikesBaseline === 'number'
      ? settings.defaultLikesBaseline
      : DEFAULT_LIKES_BASELINE;
  const lovesFloor =
    typeof settings.defaultLovesBaseline === 'number'
      ? settings.defaultLovesBaseline
      : DEFAULT_LOVES_BASELINE;

  const posts = useMemo<PhotoPublicationPost[]>(() => {
    const result: PhotoPublicationPost[] = [];

    for (const article of newsArticles) {
      if (!isNewsPubliclyFeedEligible(article)) continue;
      const media = collectArticlePhotos(article);
      if (media.length === 0) continue;
      const publishedAt = article.publishedAt || article.createdAt || article.updatedAt || '';
      const sortTime = Date.parse(publishedAt) || 0;
      result.push({
        key: buildPublicationKey('news', article.id),
        id: article.id,
        publicationType: 'news',
        title: article.title,
        caption: article.galleryCaption?.trim() || article.caption?.trim() || article.summary || '',
        locationSlug: article.primaryLocationSlug || 'ward-wide',
        publishedAt,
        sortTime,
        href: `/news/${article.slug || article.id}`,
        photos: media.map((m) => ({ url: m.url, alt: m.alt || article.title })),
      });
    }

    for (const m of mediaItems) {
      if (!m.isPublished || m.mediaType !== 'photo') continue;
      const publishedAt = m.createdAt || '';
      const sortTime = Date.parse(publishedAt) || 0;
      result.push({
        key: buildPublicationKey('photo', m.id),
        id: m.id,
        publicationType: 'photo',
        title: m.title,
        caption: m.caption || '',
        locationSlug: m.locationSlug || 'ward-wide',
        publishedAt,
        sortTime,
        href: `/posts/${m.id}`,
        photos: [{ url: m.url, alt: m.altText || m.title }],
      });
    }

    const filtered = locFilter ? result.filter((p) => p.locationSlug === locFilter) : result;
    return filtered.sort((a, b) => b.sortTime - a.sortTime);
  }, [newsArticles, mediaItems, locFilter]);

  useEffect(() => {
    if (!selectedPost) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelectedPost(null);
      else if (e.key === 'ArrowRight' && selectedPost.photos.length > 1) {
        setLightboxIdx((prev) => (prev + 1) % selectedPost.photos.length);
      } else if (e.key === 'ArrowLeft' && selectedPost.photos.length > 1) {
        setLightboxIdx((prev) => (prev - 1 + selectedPost.photos.length) % selectedPost.photos.length);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selectedPost]);

  return (
    <div className="min-h-[100svh] bg-[#FAF9F6] py-10 sm:py-14 px-4 sm:px-6 lg:px-8">
      <div className="max-w-[1160px] mx-auto">
        <Reveal>
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-[#E5E7EB] mb-6">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#8B5CF6]">
                {settings.wardName} Visual Stream
              </p>
              <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#111827] mt-1">
                Photo Feed
              </h1>
              <p className="text-sm text-[#6B7280] mt-1 max-w-2xl">
                Every photo set shares one caption and one discussion thread attached to its
                publication.
              </p>
            </div>
            <Link
              to="/gallery"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#3156A6] hover:text-[#8B5CF6] shrink-0"
            >
              Classic Gallery View &rarr;
            </Link>
          </div>
        </Reveal>

        {/* Location Filter */}
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-2 mb-8">
          <button
            type="button"
            onClick={() => setLocFilter('')}
            className={`px-4 py-2 rounded-full text-xs font-semibold shrink-0 transition-all min-h-[36px] ${
              !locFilter
                ? 'ig-gradient text-white shadow-sm'
                : 'bg-white border border-[#E5E7EB] text-[#374151] hover:bg-[#F1F2F4]'
            }`}
          >
            All Locations
          </button>
          {locations.map((loc) => (
            <button
              key={loc.id}
              type="button"
              onClick={() => setLocFilter(loc.slug)}
              className={`px-4 py-2 rounded-full text-xs font-semibold shrink-0 transition-all min-h-[36px] ${
                locFilter === loc.slug
                  ? 'ig-gradient text-white shadow-sm'
                  : 'bg-white border border-[#E5E7EB] text-[#374151] hover:bg-[#F1F2F4]'
              }`}
            >
              {loc.name}
            </button>
          ))}
        </div>

        {loadingData && (
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 sm:gap-5">
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <div key={n} className="aspect-square rounded-2xl bg-[#E5E7EB]/60 animate-pulse" />
            ))}
          </div>
        )}

        {!loadingData && posts.length === 0 && (
          <div className="bg-white border border-[#E5E7EB] rounded-3xl p-14 text-center">
            <Images className="w-10 h-10 text-[#9CA3AF] mx-auto mb-3" />
            <h2 className="font-display text-xl font-bold text-[#111827]">No photo posts yet</h2>
            <p className="text-sm text-[#6B7280] mt-1">
              Published photo posts and multi-photo stories will appear here.
            </p>
          </div>
        )}

        {!loadingData && posts.length > 0 && (
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 sm:gap-5">
            {posts.map((post) => {
              const cover = post.photos[0];
              const countLikes =
                getPostReactionBaseline(post.key, 'like', {
                  minFloor: likesFloor,
                  showBaseline: showBaselines,
                }) + (actualLikesByKey[post.key] || 0);
              const countLoves =
                getPostReactionBaseline(post.key, 'love', {
                  minFloor: lovesFloor,
                  showBaseline: showBaselines,
                }) + (actualLovesByKey[post.key] || 0);
              const countComments = commentCountByKey[post.key] || 0;
              return (
                <button
                  key={post.key}
                  type="button"
                  onClick={() => {
                    setSelectedPost(post);
                    setLightboxIdx(0);
                  }}
                  aria-label={`Open photo post ${post.title}`}
                  className="group relative aspect-square rounded-2xl overflow-hidden bg-[#111827] text-left focus:outline-none focus:ring-2 focus:ring-[#8B5CF6] shadow-sm"
                >
                  <img
                    src={safeUrl(cover.url)}
                    alt={cover.alt}
                    referrerPolicy="no-referrer"
                    loading="lazy"
                    className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                  {post.photos.length > 1 && (
                    <span className="absolute top-2.5 right-2.5 inline-flex items-center gap-1 px-2 py-1 rounded-full bg-black/65 text-white text-[10px] font-semibold">
                      <Layers className="w-3 h-3" />
                      {post.photos.length}
                    </span>
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-200 p-3 sm:p-4 flex flex-col justify-end text-white">
                    <div className="flex flex-wrap items-center gap-3 text-[11px] font-semibold mb-1.5">
                      <span className="inline-flex items-center gap-1">
                        <ThumbsUp className="w-3 h-3" /> {formatCompactCount(countLikes)}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Heart className="w-3 h-3 fill-white" /> {formatCompactCount(countLoves)}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <MessageCircle className="w-3 h-3 fill-white" /> {countComments}
                      </span>
                    </div>
                    <p className="text-xs font-semibold line-clamp-1">{post.title}</p>
                    <p className="text-[10px] text-white/75 line-clamp-1">
                      {locationNameBySlug(post.locationSlug)} · {formatRelativeTime(post.publishedAt)}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Split Lightbox with Carousel, Single Shared Caption, Reactions, Share & Comments */}
      {selectedPost && (
        <div
          className="fixed inset-0 z-[140] bg-[#111827]/92 backdrop-blur-xl flex items-center justify-center p-3 sm:p-6"
          role="dialog"
          aria-modal="true"
          onClick={() => setSelectedPost(null)}
        >
          <button
            type="button"
            onClick={() => setSelectedPost(null)}
            aria-label="Close photo lightbox"
            className="absolute top-4 right-4 z-10 w-11 h-11 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center"
          >
            <X className="w-5 h-5" />
          </button>

          <div
            onClick={(e) => e.stopPropagation()}
            className="max-w-5xl w-full max-h-[90vh] bg-white rounded-3xl overflow-hidden shadow-2xl grid grid-cols-1 lg:grid-cols-12"
          >
            {/* Left Media Carousel */}
            <div className="lg:col-span-7 relative bg-[#0B1220] flex items-center justify-center min-h-[260px] max-h-[55vh] lg:max-h-[90vh]">
              <img
                src={safeUrl(selectedPost.photos[lightboxIdx]?.url)}
                alt={selectedPost.photos[lightboxIdx]?.alt || selectedPost.title}
                referrerPolicy="no-referrer"
                className="w-full h-full max-h-[55vh] lg:max-h-[90vh] object-contain"
              />
              {selectedPost.photos.length > 1 && (
                <>
                  <span className="absolute top-3 left-3 px-2.5 py-1 rounded-full bg-black/65 text-white text-[11px] font-mono-data">
                    {lightboxIdx + 1} / {selectedPost.photos.length}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setLightboxIdx((prev) => (prev - 1 + selectedPost.photos.length) % selectedPost.photos.length)
                    }
                    aria-label="Previous photo"
                    className="absolute left-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-black/55 hover:bg-black/80 text-white flex items-center justify-center"
                  >
                    <ChevronLeft className="w-5 h-5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setLightboxIdx((prev) => (prev + 1) % selectedPost.photos.length)}
                    aria-label="Next photo"
                    className="absolute right-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-black/55 hover:bg-black/80 text-white flex items-center justify-center"
                  >
                    <ChevronRight className="w-5 h-5" />
                  </button>
                </>
              )}
            </div>

            {/* Right Single Shared Caption + Reactions + Share + Parent Comments */}
            <div className="lg:col-span-5 flex flex-col max-h-[45vh] lg:max-h-[90vh] overflow-y-auto p-5 space-y-4">
              <div className="pb-4 border-b border-[#E5E7EB] space-y-3">
                <div className="flex items-center justify-between gap-2 text-xs text-[#6B7280]">
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-[#F4726B]" />
                    {locationNameBySlug(selectedPost.locationSlug)}
                  </span>
                  <span>{formatRelativeTime(selectedPost.publishedAt)}</span>
                </div>
                <h2 className="font-display text-xl font-bold text-[#111827] leading-snug">
                  {selectedPost.title}
                </h2>
                {selectedPost.caption && (
                  <p className="text-sm text-[#4B5563] leading-relaxed">
                    {selectedPost.caption}
                  </p>
                )}

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <ReactionButtons
                    publicationId={selectedPost.id}
                    publicationType={selectedPost.publicationType}
                    actualLikes={actualLikesByKey[selectedPost.key] || 0}
                    actualLoves={actualLovesByKey[selectedPost.key] || 0}
                    activeReaction={userReactionByKey[selectedPost.key] || null}
                    compact
                  />
                  <button
                    type="button"
                    onClick={() => setSharePost(selectedPost)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#F1F2F4] hover:bg-[#E5E7EB] text-[#111827] text-xs font-semibold min-h-[34px]"
                  >
                    <Share2 className="w-3.5 h-3.5" /> Share
                  </button>
                </div>

                <div>
                  <Link
                    to={selectedPost.href}
                    className="text-xs font-semibold text-[#3156A6] hover:text-[#8B5CF6]"
                  >
                    Open full publication &rarr;
                  </Link>
                </div>
              </div>

              <CommentSection
                publicationId={selectedPost.id}
                publicationType={selectedPost.publicationType}
                publicationTitle={selectedPost.title}
                compact
                title="Discussion"
              />
            </div>
          </div>
        </div>
      )}

      {sharePost && (
        <ShareSheetModal
          open={Boolean(sharePost)}
          onClose={() => setSharePost(null)}
          title={sharePost.title}
          caption={sharePost.caption}
          href={sharePost.href}
          thumbnailUrl={sharePost.photos[0]?.url}
        />
      )}
    </div>
  );
};
