import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowUpRight,
  BadgeCheck,
  ChevronLeft,
  ChevronRight,
  MapPin,
  MessageCircle,
  Play,
  Share2,
} from 'lucide-react';
import { usePortal } from '../contexts/PortalContext';
import {
  formatNairobiDateTime,
  formatRelativeTime,
  isDirectVideoUrl,
  type UnifiedFeedItem,
} from '../lib/community';
import { getVideoEmbedUrl, safeUrl } from '../lib/utils';
import type { ReactionType } from '../lib/types';
import { CommentSection } from './CommentSection';
import { ReactionButtons } from './ReactionButtons';
import { ShareSheetModal } from './ShareSheetModal';

interface FeedCardProps {
  item: UnifiedFeedItem;
  actualLikes: number;
  actualLoves: number;
  activeReaction: ReactionType | null;
  commentCount: number;
  onOpenLightbox?: (mediaIndex: number) => void;
}

const TYPE_LABELS: Record<UnifiedFeedItem['publicationType'], string> = {
  news: 'News',
  photo: 'Photo Post',
  video: 'Video',
  activity: 'Activity',
  project: 'Project Update',
  post: 'Post',
};

export const FeedCard: React.FC<FeedCardProps> = ({
  item,
  actualLikes,
  actualLoves,
  activeReaction,
  commentCount,
  onOpenLightbox,
}) => {
  const { settings, locationNameBySlug } = usePortal();
  const [slideIdx, setSlideIdx] = useState(0);
  const [showComments, setShowComments] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);

  const avatarSrc = safeUrl(settings.portraitUrl) || safeUrl(settings.logoUrl);
  const hasMultipleMedia = item.media.length > 1;
  const activeSlide = item.media[slideIdx] || item.media[0];
  const embedUrl = item.videoUrl ? getVideoEmbedUrl(item.videoUrl) : null;
  const directVideo = item.videoUrl ? isDirectVideoUrl(item.videoUrl) : false;
  const exactTime = formatNairobiDateTime(item.publishedAt);

  return (
    <>
      <article className="bg-white border border-[#E5E7EB] rounded-3xl overflow-hidden shadow-sm hover:shadow-md transition-shadow">
        {/* Author / Publisher Header — clicking profile avatar/name opens Publisher Profile */}
        <div className="px-4 sm:px-5 py-3.5 flex items-center justify-between gap-3">
          <Link to="/profile" className="flex items-center gap-3 min-w-0 group">
            <span className="w-10 h-10 rounded-full p-[2px] story-ring shrink-0 group-hover:scale-105 transition-transform">
              <span className="w-full h-full rounded-full bg-white p-[1.5px] flex items-center justify-center overflow-hidden">
                {avatarSrc ? (
                  <img
                    src={avatarSrc}
                    alt={item.authorName}
                    className="w-full h-full rounded-full object-cover object-top"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <span className="w-full h-full rounded-full bg-[#111827] text-white text-[10px] font-bold flex items-center justify-center">
                    ES
                  </span>
                )}
              </span>
            </span>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <p className="text-[13.5px] font-bold text-[#111827] truncate group-hover:text-[#3156A6] transition-colors">
                  {item.authorName}
                </p>
                {item.authorVerified && (
                  <BadgeCheck
                    className="w-4 h-4 text-[#0284C7] shrink-0"
                    aria-label="Verified official publisher"
                  />
                )}
                <span className="text-[11px] font-semibold text-[#8B5CF6] shrink-0">
                  · {TYPE_LABELS[item.publicationType]}
                </span>
              </div>
              <p
                className="text-[11.5px] text-[#6B7280] flex items-center gap-1.5 truncate"
                title={exactTime || undefined}
              >
                <span className="inline-flex items-center gap-1">
                  <MapPin className="w-3 h-3 text-[#F4726B]" />
                  {locationNameBySlug(item.locationSlug)}
                </span>
                <span>·</span>
                <span>{formatRelativeTime(item.publishedAt)}</span>
              </p>
            </div>
          </Link>

          <Link
            to={item.href}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#F1F2F4] hover:bg-[#111827] hover:text-white text-[11.5px] font-semibold text-[#111827] transition-colors shrink-0"
          >
            View <ArrowUpRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {/* Media Area: Video OR Photo Carousel */}
        {item.publicationType === 'video' && item.videoUrl ? (
          <div className="relative bg-[#0B1220] aspect-video w-full overflow-hidden">
            {embedUrl ? (
              <iframe
                src={embedUrl}
                title={item.title}
                className="w-full h-full"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
            ) : directVideo ? (
              <video
                controls
                playsInline
                preload="metadata"
                poster={activeSlide ? safeUrl(activeSlide.url) : undefined}
                className="w-full h-full object-contain bg-black"
              >
                <source src={safeUrl(item.videoUrl)} />
              </video>
            ) : (
              <Link
                to={item.href}
                className="w-full h-full flex flex-col items-center justify-center gap-3 text-white hover:opacity-90 transition-opacity"
              >
                <span className="w-16 h-16 rounded-full ig-gradient flex items-center justify-center shadow-ig-glow">
                  <Play className="w-7 h-7 fill-white ml-0.5" />
                </span>
                <span className="text-xs font-semibold">Watch Video</span>
              </Link>
            )}
          </div>
        ) : activeSlide ? (
          <div className="relative bg-[#111827] overflow-hidden">
            <button
              type="button"
              onClick={() => onOpenLightbox?.(slideIdx)}
              className="block w-full focus:outline-none group"
              aria-label={`View media for ${item.title}`}
            >
              <img
                src={safeUrl(activeSlide.url)}
                alt={activeSlide.alt || item.title}
                referrerPolicy="no-referrer"
                loading="lazy"
                className={`w-full object-cover transition-transform duration-500 group-hover:scale-[1.02] ${
                  item.publicationType === 'photo'
                    ? 'aspect-square'
                    : 'aspect-[4/3] sm:aspect-[16/10]'
                }`}
              />
            </button>

            {hasMultipleMedia && (
              <>
                <span className="absolute top-3 right-3 px-2.5 py-1 rounded-full bg-black/65 text-white text-[11px] font-mono-data">
                  {slideIdx + 1}/{item.media.length}
                </span>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setSlideIdx((prev) => (prev - 1 + item.media.length) % item.media.length);
                  }}
                  aria-label="Previous photo"
                  className="absolute left-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-black/55 hover:bg-black/80 text-white flex items-center justify-center transition-colors"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setSlideIdx((prev) => (prev + 1) % item.media.length);
                  }}
                  aria-label="Next photo"
                  className="absolute right-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-black/55 hover:bg-black/80 text-white flex items-center justify-center transition-colors"
                >
                  <ChevronRight className="w-5 h-5" />
                </button>
                <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex items-center gap-1.5">
                  {item.media.map((_, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setSlideIdx(idx);
                      }}
                      aria-label={`Show photo ${idx + 1}`}
                      className={`h-1.5 rounded-full transition-all ${
                        idx === slideIdx ? 'w-5 bg-white' : 'w-1.5 bg-white/55'
                      }`}
                    />
                  ))}
                </div>
              </>
            )}
          </div>
        ) : null}

        {/* Actions Row: Like, Love, Comment, Share */}
        <div className="px-4 sm:px-5 pt-3.5 pb-2 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <ReactionButtons
              publicationId={item.id}
              publicationType={item.publicationType}
              actualLikes={actualLikes}
              actualLoves={actualLoves}
              activeReaction={activeReaction}
              compact
            />

            <button
              type="button"
              onClick={() => setShowComments((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#F1F2F4] hover:bg-[#E5E7EB] text-[12px] font-semibold text-[#374151] transition-colors min-h-[34px]"
            >
              <MessageCircle className="w-3.5 h-3.5 text-[#8B5CF6]" />
              <span className="tabular-nums">{commentCount}</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => setShareOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#F1F2F4] hover:bg-[#111827] hover:text-white text-[12px] font-semibold text-[#111827] transition-colors min-h-[34px]"
          >
            <Share2 className="w-3.5 h-3.5" />
            <span>Share</span>
          </button>
        </div>

        {/* Caption & Title */}
        <div className="px-4 sm:px-5 pb-4">
          <Link to={item.href} className="block group">
            <h3 className="font-display text-lg font-bold text-[#111827] leading-snug group-hover:text-[#3156A6] transition-colors">
              {item.title}
            </h3>
          </Link>
          {item.caption && (
            <p className="mt-1.5 text-[13.5px] text-[#4B5563] leading-relaxed line-clamp-3">
              {item.caption}
            </p>
          )}
          <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#9CA3AF]">
            <span>{exactTime || formatRelativeTime(item.publishedAt)}</span>
            {!showComments && commentCount > 0 && (
              <button
                type="button"
                onClick={() => setShowComments(true)}
                className="font-semibold text-[#6B7280] hover:text-[#111827]"
              >
                View all {commentCount} {commentCount === 1 ? 'comment' : 'comments'}
              </button>
            )}
          </div>
        </div>

        {/* Expandable Inline Comment Thread */}
        {showComments && (
          <div className="px-4 sm:px-5 pb-4">
            <CommentSection
              publicationId={item.id}
              publicationType={item.publicationType}
              publicationTitle={item.title}
              compact
              title="Comments"
            />
          </div>
        )}
      </article>

      <ShareSheetModal
        open={shareOpen}
        onClose={() => setShareOpen(false)}
        title={item.title}
        caption={item.caption}
        href={item.href}
        thumbnailUrl={activeSlide?.url}
      />
    </>
  );
};
