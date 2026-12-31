import React, { useMemo } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, BadgeCheck, ExternalLink, MapPin, Play } from 'lucide-react';
import { usePortal } from '../contexts/PortalContext';
import { formatNairobiDateTime, isDirectVideoUrl, slugifyPublisherName } from '../lib/community';
import { CommentSection } from '../components/CommentSection';
import { PublicationActionBar } from '../components/PublicationActionBar';
import { formatDate, getVideoEmbedUrl, safeUrl } from '../lib/utils';

export const VideoDetailPage: React.FC = () => {
  const { videoId } = useParams<{ videoId: string }>();
  const { mediaItems, locationNameBySlug, loadingData, settings } = usePortal();

  const video = useMemo(
    () => mediaItems.find((m) => m.id === videoId && m.mediaType === 'video' && m.isPublished),
    [mediaItems, videoId]
  );

  const related = useMemo(
    () =>
      mediaItems
        .filter((m) => m.isPublished && m.mediaType === 'video' && m.id !== videoId)
        .slice(0, 6),
    [mediaItems, videoId]
  );

  if (loadingData && !video) {
    return (
      <div className="surface-midnight min-h-[100svh] text-white py-14 px-5">
        <div className="max-w-[1160px] mx-auto animate-pulse space-y-6">
          <div className="aspect-video w-full rounded-3xl bg-white/10" />
          <div className="h-7 w-1/2 rounded bg-white/10" />
        </div>
      </div>
    );
  }

  if (!video) {
    return (
      <div className="surface-midnight min-h-[100svh] text-white flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white/6 border border-white/12 rounded-3xl p-10 text-center">
          <h1 className="font-display text-2xl font-bold mb-2">Video not found</h1>
          <p className="text-sm text-white/70 mb-6">
            This video may have been removed or is not publicly published.
          </p>
          <Link
            to="/videos"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full ig-gradient text-white text-xs font-semibold"
          >
            <ArrowLeft className="w-4 h-4" /> Back to Videos
          </Link>
        </div>
      </div>
    );
  }

  const embed = getVideoEmbedUrl(video.url);
  const directVideo = isDirectVideoUrl(video.url);
  const avatarUrl = safeUrl(settings.portraitUrl) || safeUrl(settings.logoUrl);
  const profilePath = `/profile/${slugifyPublisherName(settings.leaderName)}`;
  const publishedExact = formatNairobiDateTime(video.createdAt);

  return (
    <div className="surface-midnight min-h-[100svh] text-white py-10 sm:py-14 px-4 sm:px-6 lg:px-8">
      <div className="max-w-[1200px] mx-auto">
        <Link
          to="/videos"
          className="inline-flex items-center gap-2 text-xs font-semibold text-white/75 hover:text-white mb-6"
        >
          <ArrowLeft className="w-4 h-4" /> All Videos
        </Link>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-8 space-y-5">
            <div className="aspect-video w-full rounded-3xl overflow-hidden bg-[#0B1220] border border-white/12 shadow-2xl">
              {embed ? (
                <iframe
                  src={embed}
                  title={video.title}
                  className="w-full h-full"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                />
              ) : directVideo ? (
                <video
                  controls
                  playsInline
                  preload="metadata"
                  poster={safeUrl(video.thumbnailUrl) || undefined}
                  className="w-full h-full object-contain bg-black"
                >
                  <source src={safeUrl(video.url)} />
                </video>
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center gap-3">
                  <Play className="w-12 h-12 text-[#8B5CF6]" />
                  <a
                    href={safeUrl(video.url)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 px-6 py-3 rounded-full ig-gradient text-white text-sm font-semibold"
                  >
                    Watch external video <ExternalLink className="w-4 h-4" />
                  </a>
                </div>
              )}
            </div>

            <div className="bg-white/6 border border-white/10 rounded-3xl p-6 space-y-4">
              <div className="flex items-center justify-between gap-3 pb-3 border-b border-white/10">
                <Link to={profilePath} className="inline-flex items-center gap-3 group min-w-0">
                  <span className="w-10 h-10 rounded-full p-[2px] story-ring shrink-0">
                    <span className="w-full h-full rounded-full bg-[#111827] overflow-hidden flex items-center justify-center">
                      {avatarUrl ? (
                        <img
                          src={avatarUrl}
                          alt={settings.leaderName}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover object-top"
                        />
                      ) : (
                        <span className="text-[11px] font-bold text-white">ES</span>
                      )}
                    </span>
                  </span>
                  <span className="min-w-0">
                    <span className="flex items-center gap-1 text-sm font-semibold text-white group-hover:text-[#F4726B] truncate">
                      {settings.leaderName}
                      <BadgeCheck className="w-4 h-4 text-[#60A5FA] shrink-0" />
                    </span>
                    <span className="block text-[11px] text-white/65 truncate">
                      {publishedExact || formatDate(video.createdAt)}
                    </span>
                  </span>
                </Link>
                <span className="inline-flex items-center gap-1 text-xs text-[#F5ECD9] shrink-0">
                  <MapPin className="w-3.5 h-3.5 text-[#F4726B]" />
                  {locationNameBySlug(video.locationSlug)}
                </span>
              </div>

              <h1 className="font-display text-2xl sm:text-3xl font-bold text-white leading-snug">
                {video.title}
              </h1>
              {video.caption && (
                <p className="text-sm text-white/75 leading-relaxed whitespace-pre-wrap">
                  {video.caption}
                </p>
              )}
            </div>

            <PublicationActionBar
              dark
              publicationId={video.id}
              publicationType="video"
              title={video.title}
              caption={video.caption}
              href={`/videos/${video.id}`}
              thumbnailUrl={video.thumbnailUrl}
            />

            <CommentSection
              publicationId={video.id}
              publicationType="video"
              publicationTitle={video.title}
              dark
              title="Video Comments"
            />
          </div>

          <aside className="lg:col-span-4 space-y-4">
            <h2 className="font-display text-xl font-bold text-white">Related Videos</h2>
            {related.length === 0 ? (
              <p className="text-xs text-white/60">No other published videos yet.</p>
            ) : (
              <div className="space-y-3">
                {related.map((rv) => (
                  <Link
                    key={rv.id}
                    to={`/videos/${rv.id}`}
                    className="flex items-start gap-3 p-3 rounded-2xl bg-white/6 border border-white/10 hover:bg-white/10 transition-colors"
                  >
                    <div className="w-28 aspect-video rounded-xl bg-[#0B1220] shrink-0 overflow-hidden flex items-center justify-center">
                      {rv.thumbnailUrl ? (
                        <img
                          src={safeUrl(rv.thumbnailUrl)}
                          alt={rv.title}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <Play className="w-5 h-5 text-white/70" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-white line-clamp-2 leading-snug">
                        {rv.title}
                      </p>
                      <p className="text-[11px] text-white/60 mt-1">
                        {locationNameBySlug(rv.locationSlug)}
                      </p>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </aside>
        </div>
      </div>
    </div>
  );
};
