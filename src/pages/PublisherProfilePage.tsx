import React, { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  BadgeCheck,
  Calendar,
  ExternalLink,
  FolderKanban,
  Grid3X3,
  Heart,
  Images,
  Layers,
  MapPin,
  MessageCircle,
  Play,
  ThumbsUp,
} from 'lucide-react';
import { usePortal } from '../contexts/PortalContext';
import {
  buildUnifiedFeedItems,
  DEFAULT_LIKES_BASELINE,
  DEFAULT_LOVES_BASELINE,
  formatCompactCount,
  getPostReactionBaseline,
  slugifyPublisherName,
  useCommunityCounts,
  type UnifiedFeedItem,
} from '../lib/community';
import { StoriesBar } from '../components/StoriesBar';
import { FeedCard } from '../components/FeedCard';
import { Reveal } from '../components/MotionPrimitives';
import { EDITORIAL_ASSETS } from '../lib/assets';
import { safeUrl } from '../lib/utils';

type ProfileTab = 'all' | 'photos' | 'videos' | 'projects';

export const PublisherProfilePage: React.FC = () => {
  const { publisherSlug } = useParams<{ publisherSlug?: string }>();
  const { settings, newsArticles, mediaItems, activities, projects, user } = usePortal();
  const {
    actualLikesByKey,
    actualLovesByKey,
    userReactionByKey,
    commentCountByKey,
  } = useCommunityCounts(user?.emailVerified ? user.uid : null);

  const [tab, setTab] = useState<ProfileTab>('all');

  const officialSlug = slugifyPublisherName(settings.leaderName);
  const portraitSrc = safeUrl(settings.portraitUrl);
  const showBaselines = settings.showBaselineCounters !== false;
  const likesFloor =
    typeof settings.defaultLikesBaseline === 'number'
      ? settings.defaultLikesBaseline
      : DEFAULT_LIKES_BASELINE;
  const lovesFloor =
    typeof settings.defaultLovesBaseline === 'number'
      ? settings.defaultLovesBaseline
      : DEFAULT_LOVES_BASELINE;

  const allItems = useMemo<UnifiedFeedItem[]>(() => {
    const unified = buildUnifiedFeedItems({
      newsArticles,
      mediaItems,
      activities,
      projects,
      defaultAuthorName: settings.leaderName,
    });
    if (!publisherSlug || publisherSlug === officialSlug) {
      return unified;
    }
    const matching = unified.filter((item) => item.publisherSlug === publisherSlug);
    return matching.length > 0 ? matching : unified;
  }, [newsArticles, mediaItems, activities, projects, settings.leaderName, publisherSlug, officialSlug]);

  const photoItems = useMemo(
    () => allItems.filter((item) => item.publicationType !== 'video' && item.media.some((m) => m.type === 'photo')),
    [allItems]
  );

  const videoItems = useMemo(
    () => allItems.filter((item) => item.publicationType === 'video' || Boolean(item.videoUrl)),
    [allItems]
  );

  const projectItems = useMemo(
    () => allItems.filter((item) => item.publicationType === 'project'),
    [allItems]
  );

  const socialEntries = useMemo(
    () =>
      [
        { label: 'Facebook', url: safeUrl(settings.socialLinks?.facebook) },
        { label: 'X', url: safeUrl(settings.socialLinks?.twitter) },
        { label: 'YouTube', url: safeUrl(settings.socialLinks?.youtube) },
        { label: 'Instagram', url: safeUrl(settings.socialLinks?.instagram) },
        { label: 'WhatsApp', url: safeUrl(settings.socialLinks?.whatsapp) },
      ].filter((s) => Boolean(s.url)),
    [settings.socialLinks]
  );

  const activeList =
    tab === 'photos'
      ? photoItems
      : tab === 'videos'
        ? videoItems
        : tab === 'projects'
          ? projectItems
          : allItems;

  return (
    <div className="min-h-[100svh] bg-[#FAF9F6] py-8 sm:py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-[1040px] mx-auto space-y-6">
        {/* Profile Header Card */}
        <Reveal>
          <section className="bg-white border border-[#E5E7EB] rounded-3xl p-6 sm:p-10 shadow-sm">
            <div className="flex flex-col sm:flex-row items-center sm:items-start gap-6 sm:gap-9">
              {/* Official Avatar with Story Ring */}
              <div className="w-28 h-28 sm:w-36 sm:h-36 rounded-full p-[3.5px] story-ring shrink-0 shadow-ig-glow">
                <div className="w-full h-full rounded-full bg-white p-[3px] overflow-hidden">
                  <img
                    src={portraitSrc || EDITORIAL_ASSETS.communityCivicHall}
                    alt={settings.leaderName}
                    referrerPolicy="no-referrer"
                    className={`w-full h-full rounded-full object-cover ${portraitSrc ? 'object-top' : 'object-center'}`}
                  />
                </div>
              </div>

              <div className="flex-1 min-w-0 text-center sm:text-left space-y-3">
                <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                  <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#111827]">
                    {settings.leaderName}
                  </h1>
                  <BadgeCheck className="w-6 h-6 text-[#3156A6] shrink-0" aria-label="Verified official profile" />
                </div>

                <p className="text-sm font-semibold text-[#8B5CF6]">{settings.position}</p>

                <p className="inline-flex items-center justify-center sm:justify-start gap-1.5 text-xs text-[#6B7280]">
                  <MapPin className="w-3.5 h-3.5 text-[#F4726B]" />
                  {settings.wardName} · {settings.constituency} · {settings.county}
                </p>

                {/* Stats Row */}
                <div className="grid grid-cols-4 gap-3 pt-2 max-w-md mx-auto sm:mx-0">
                  <div className="text-center sm:text-left">
                    <p className="font-display text-lg sm:text-xl font-bold text-[#111827] tabular-nums">
                      {allItems.length}
                    </p>
                    <p className="text-[11px] text-[#6B7280]">Posts</p>
                  </div>
                  <div className="text-center sm:text-left">
                    <p className="font-display text-lg sm:text-xl font-bold text-[#111827] tabular-nums">
                      {photoItems.length}
                    </p>
                    <p className="text-[11px] text-[#6B7280]">Photos</p>
                  </div>
                  <div className="text-center sm:text-left">
                    <p className="font-display text-lg sm:text-xl font-bold text-[#111827] tabular-nums">
                      {videoItems.length}
                    </p>
                    <p className="text-[11px] text-[#6B7280]">Videos</p>
                  </div>
                  <div className="text-center sm:text-left">
                    <p className="font-display text-lg sm:text-xl font-bold text-[#111827] tabular-nums">
                      {projectItems.length}
                    </p>
                    <p className="text-[11px] text-[#6B7280]">Projects</p>
                  </div>
                </div>

                <p className="text-sm text-[#374151] leading-relaxed max-w-2xl pt-1">
                  {settings.biography}
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 text-left">
                  <div className="rounded-2xl bg-[#FAF9F6] border border-[#ECE7DC] p-3.5">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-[#3156A6] mb-1">
                      Vision
                    </p>
                    <p className="text-xs text-[#4B5563] leading-relaxed line-clamp-3">
                      {settings.vision}
                    </p>
                  </div>
                  <div className="rounded-2xl bg-[#FAF9F6] border border-[#ECE7DC] p-3.5">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-[#F4726B] mb-1">
                      Mission
                    </p>
                    <p className="text-xs text-[#4B5563] leading-relaxed line-clamp-3">
                      {settings.mission}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 pt-2">
                  <Link
                    to="/feed"
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full ig-gradient text-white text-xs font-semibold min-h-[38px]"
                  >
                    Open Feed
                  </Link>
                  <Link
                    to="/about"
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#F1F2F4] hover:bg-[#E5E7EB] text-[#111827] text-xs font-semibold min-h-[38px]"
                  >
                    Full Biography
                  </Link>
                  <Link
                    to="/contact"
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-[#E5E7EB] bg-white hover:bg-[#F1F2F4] text-[#111827] text-xs font-semibold min-h-[38px]"
                  >
                    Contact Office
                  </Link>
                  {socialEntries.map((s) => (
                    <a
                      key={s.label}
                      href={s.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 px-3 py-2 rounded-full bg-[#F1F2F4] hover:bg-[#3156A6] hover:text-white text-[11px] font-semibold text-[#111827] transition-colors min-h-[38px]"
                    >
                      {s.label} <ExternalLink className="w-3 h-3" />
                    </a>
                  ))}
                </div>
              </div>
            </div>
          </section>
        </Reveal>

        {/* Active Circular Stories */}
        <StoriesBar />

        {/* Profile Tabs */}
        <div
          role="tablist"
          aria-label="Publisher content tabs"
          className="flex items-center justify-center gap-1.5 sm:gap-2 bg-white border border-[#E5E7EB] rounded-2xl p-1.5 shadow-sm overflow-x-auto no-scrollbar"
        >
          {(
            [
              { id: 'all', label: 'All Posts', icon: Grid3X3, count: allItems.length },
              { id: 'photos', label: 'Photos', icon: Images, count: photoItems.length },
              { id: 'videos', label: 'Videos', icon: Play, count: videoItems.length },
              { id: 'projects', label: 'Projects', icon: FolderKanban, count: projectItems.length },
            ] as const
          ).map((t) => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                role="tab"
                type="button"
                aria-selected={active}
                onClick={() => setTab(t.id)}
                className={`inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-semibold transition-all whitespace-nowrap min-h-[42px] ${
                  active
                    ? 'ig-gradient text-white shadow-sm'
                    : 'text-[#6B7280] hover:text-[#111827] hover:bg-[#F1F2F4]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{t.label}</span>
                <span className={`tabular-nums text-[11px] ${active ? 'text-white/85' : 'text-[#9CA3AF]'}`}>
                  {t.count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Content Body */}
        {activeList.length === 0 ? (
          <div className="bg-white border border-[#E5E7EB] rounded-3xl p-14 text-center">
            <Calendar className="w-9 h-9 text-[#9CA3AF] mx-auto mb-3" />
            <h2 className="font-display text-xl font-bold text-[#111827]">No publications in this tab yet</h2>
            <p className="text-sm text-[#6B7280] mt-1">
              New published updates will appear here automatically in chronological order.
            </p>
          </div>
        ) : tab === 'all' ? (
          <div className="max-w-[680px] mx-auto space-y-6">
            {activeList.map((item) => (
              <FeedCard
                key={item.key}
                item={item}
                actualLikes={actualLikesByKey[item.key] || 0}
                actualLoves={actualLovesByKey[item.key] || 0}
                activeReaction={userReactionByKey[item.key] || null}
                commentCount={commentCountByKey[item.key] || 0}
              />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 sm:gap-4">
            {activeList.map((item) => {
              const cover = item.media[0]?.url;
              const totalLikes =
                getPostReactionBaseline(item.key, 'like', {
                  minFloor: likesFloor,
                  showBaseline: showBaselines,
                }) + (actualLikesByKey[item.key] || 0);
              const totalLoves =
                getPostReactionBaseline(item.key, 'love', {
                  minFloor: lovesFloor,
                  showBaseline: showBaselines,
                }) + (actualLovesByKey[item.key] || 0);
              const totalComments = commentCountByKey[item.key] || 0;
              return (
                <Link
                  key={item.key}
                  to={item.href}
                  className="group relative aspect-square rounded-2xl overflow-hidden bg-[#111827] shadow-sm block"
                >
                  {cover ? (
                    <img
                      src={safeUrl(cover)}
                      alt={item.title}
                      referrerPolicy="no-referrer"
                      loading="lazy"
                      className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center p-4 text-center text-white/75">
                      {item.publicationType === 'video' ? (
                        <Play className="w-8 h-8 mb-2 text-[#8B5CF6]" />
                      ) : (
                        <FolderKanban className="w-8 h-8 mb-2 text-[#C6A46A]" />
                      )}
                      <span className="text-xs font-semibold line-clamp-2">{item.title}</span>
                    </div>
                  )}

                  {item.media.length > 1 && (
                    <span className="absolute top-2.5 right-2.5 inline-flex items-center gap-1 px-2 py-1 rounded-full bg-black/65 text-white text-[10px] font-semibold">
                      <Layers className="w-3 h-3" />
                      {item.media.length}
                    </span>
                  )}
                  {item.publicationType === 'video' && (
                    <span className="absolute top-2.5 right-2.5 w-7 h-7 rounded-full bg-black/65 text-white flex items-center justify-center">
                      <Play className="w-3.5 h-3.5 fill-white ml-0.5" />
                    </span>
                  )}

                  <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-200 p-3 sm:p-4 flex flex-col justify-end text-white">
                    <div className="flex flex-wrap items-center gap-3 text-[11px] font-semibold mb-1">
                      <span className="inline-flex items-center gap-1">
                        <ThumbsUp className="w-3 h-3" /> {formatCompactCount(totalLikes)}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Heart className="w-3 h-3 fill-white" /> {formatCompactCount(totalLoves)}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <MessageCircle className="w-3 h-3" /> {totalComments}
                      </span>
                    </div>
                    <p className="text-xs font-semibold line-clamp-2 leading-snug">{item.title}</p>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
