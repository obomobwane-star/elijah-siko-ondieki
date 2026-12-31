import React, { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, BadgeCheck, ChevronLeft, ChevronRight, MapPin, Play } from 'lucide-react';
import { usePortal } from '../contexts/PortalContext';
import {
  buildUnifiedFeedItems,
  formatNairobiDateTime,
  isDirectVideoUrl,
} from '../lib/community';
import { CommentSection } from '../components/CommentSection';
import { PublicationActionBar } from '../components/PublicationActionBar';
import { formatDate, getVideoEmbedUrl, safeUrl } from '../lib/utils';

export const PostDetailPage: React.FC = () => {
  const { postId } = useParams<{ postId: string }>();
  const { newsArticles, mediaItems, activities, projects, loadingData, locationNameBySlug, settings } =
    usePortal();

  const [slideIdx, setSlideIdx] = useState(0);

  const allItems = useMemo(
    () =>
      buildUnifiedFeedItems({
        newsArticles,
        mediaItems,
        activities,
        projects,
        defaultAuthorName: settings.leaderName,
      }),
    [newsArticles, mediaItems, activities, projects, settings.leaderName]
  );

  const item = useMemo(
    () => allItems.find((i) => i.id === postId || (i.slug && i.slug === postId)),
    [allItems, postId]
  );

  if (loadingData && !item) {
    return (
      <div className="min-h-[100svh] bg-[#FAF9F6] py-12 px-4">
        <div className="max-w-3xl mx-auto animate-pulse space-y-6">
          <div className="h-64 rounded-3xl bg-[#E5E7EB]" />
          <div className="h-8 w-2/3 rounded bg-[#E5E7EB]" />
        </div>
      </div>
    );
  }

  if (!item) {
    return (
      <div className="min-h-[100svh] bg-[#FAF9F6] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white border border-[#E5E7EB] rounded-3xl p-10 text-center">
          <h1 className="font-display text-2xl font-bold text-[#111827] mb-2">Post not found</h1>
          <p className="text-sm text-[#6B7280] mb-6">
            This post may have been archived or is not currently published.
          </p>
          <Link
            to="/feed"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full ig-gradient text-white text-xs font-semibold"
          >
            <ArrowLeft className="w-4 h-4" /> Back to Feed
          </Link>
        </div>
      </div>
    );
  }

  const activeSlide = item.media[slideIdx] || item.media[0];
  const embedUrl = item.videoUrl ? getVideoEmbedUrl(item.videoUrl) : null;
  const directVideo = item.videoUrl ? isDirectVideoUrl(item.videoUrl) : false;
  const avatarUrl = safeUrl(settings.portraitUrl) || safeUrl(settings.logoUrl);
  const exactTimestamp = formatNairobiDateTime(item.publishedAt);

  return (
    <div className="min-h-[100svh] bg-[#FAF9F6] py-10 sm:py-14 px-4 sm:px-6 lg:px-8">
      <div className="max-w-3xl mx-auto space-y-5">
        <Link
          to="/feed"
          className="inline-flex items-center gap-2 text-xs font-semibold text-[#6B7280] hover:text-[#111827]"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Community Feed
        </Link>

        <article className="bg-white border border-[#E5E7EB] rounded-3xl overflow-hidden shadow-sm">
          {/* Publisher Header */}
          <div className="px-5 py-4 border-b border-[#F1F2F4] flex items-center justify-between gap-3">
            <Link
              to={`/profile/${item.publisherSlug}`}
              className="inline-flex items-center gap-3 min-w-0 group"
            >
              <span className="w-10 h-10 rounded-full p-[2px] story-ring shrink-0">
                <span className="w-full h-full rounded-full bg-white p-[1.5px] overflow-hidden flex items-center justify-center">
                  {avatarUrl ? (
                    <img
                      src={avatarUrl}
                      alt={item.authorName}
                      referrerPolicy="no-referrer"
                      className="w-full h-full rounded-full object-cover object-top"
                    />
                  ) : (
                    <span className="w-full h-full rounded-full bg-[#111827] text-white text-[11px] font-bold flex items-center justify-center">
                      ES
                    </span>
                  )}
                </span>
              </span>
              <span className="min-w-0">
                <span className="flex items-center gap-1 text-sm font-semibold text-[#111827] group-hover:text-[#3156A6] truncate">
                  {item.authorName}
                  {item.authorVerified && <BadgeCheck className="w-4 h-4 text-[#3156A6] shrink-0" />}
                </span>
                <span className="block text-[11px] text-[#6B7280] truncate">
                  {exactTimestamp || formatDate(item.publishedAt)}
                </span>
              </span>
            </Link>
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#8B5CF6] bg-[#EDE9FE] px-2.5 py-1 rounded-full shrink-0">
              {item.category}
            </span>
          </div>

          {item.publicationType === 'video' && item.videoUrl ? (
            <div className="aspect-video w-full bg-[#0B1220]">
              {embedUrl ? (
                <iframe
                  src={embedUrl}
                  title={item.title}
                  className="w-full h-full"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                />
              ) : directVideo ? (
                <video controls playsInline className="w-full h-full object-contain bg-black">
                  <source src={safeUrl(item.videoUrl)} />
                </video>
              ) : (
                <div className="w-full h-full flex items-center justify-center text-white">
                  <Play className="w-10 h-10" />
                </div>
              )}
            </div>
          ) : activeSlide ? (
            <div className="relative bg-[#111827]">
              <img
                src={safeUrl(activeSlide.url)}
                alt={activeSlide.alt || item.title}
                referrerPolicy="no-referrer"
                className="w-full max-h-[70vh] object-contain mx-auto"
              />
              {item.media.length > 1 && (
                <>
                  <span className="absolute top-3 right-3 px-2.5 py-1 rounded-full bg-black/65 text-white text-xs font-mono-data">
                    {slideIdx + 1} / {item.media.length}
                  </span>
                  <button
                    type="button"
                    onClick={() => setSlideIdx((prev) => (prev - 1 + item.media.length) % item.media.length)}
                    aria-label="Previous photo"
                    className="absolute left-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-black/60 text-white flex items-center justify-center"
                  >
                    <ChevronLeft className="w-5 h-5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setSlideIdx((prev) => (prev + 1) % item.media.length)}
                    aria-label="Next photo"
                    className="absolute right-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-black/60 text-white flex items-center justify-center"
                  >
                    <ChevronRight className="w-5 h-5" />
                  </button>
                </>
              )}
            </div>
          ) : null}

          <div className="p-6 sm:p-8">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#6B7280] mb-2">
              <span className="inline-flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5 text-[#F4726B]" />
                {locationNameBySlug(item.locationSlug)}
              </span>
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#111827] leading-snug">
              {item.title}
            </h1>
            {item.caption && (
              <p className="mt-3 text-sm sm:text-base text-[#374151] leading-relaxed whitespace-pre-wrap">
                {item.caption}
              </p>
            )}
          </div>
        </article>

        <PublicationActionBar
          publicationId={item.id}
          publicationType={item.publicationType}
          title={item.title}
          caption={item.caption}
          href={item.href}
          thumbnailUrl={item.media[0]?.url}
        />

        <CommentSection
          publicationId={item.id}
          publicationType={item.publicationType}
          publicationTitle={item.title}
          title="Community Discussion"
        />
      </div>
    </div>
  );
};
