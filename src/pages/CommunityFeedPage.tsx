import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BadgeCheck,
  ChevronLeft,
  ChevronRight,
  Compass,
  Images,
  Music2,
  Pause,
  Play,
  PlaySquare,
  Search,
  UserRound,
  VolumeX,
  X,
} from 'lucide-react';
import { usePortal } from '../contexts/PortalContext';
import {
  buildPublicationKey,
  buildUnifiedFeedItems,
  useCommunityCounts,
  type UnifiedFeedItem,
} from '../lib/community';
import { FREE_MUSIC_TRACKS, musicEngine } from '../lib/musicLibrary';
import { FeedCard } from '../components/FeedCard';
import { StoriesBar } from '../components/StoriesBar';
import { Reveal } from '../components/MotionPrimitives';
import { safeUrl } from '../lib/utils';
import type { PublicationType } from '../lib/types';

type FeedFilter = 'all' | Extract<PublicationType, 'news' | 'photo' | 'video' | 'activity' | 'project'>;

const FILTERS: Array<{ id: FeedFilter; label: string }> = [
  { id: 'all', label: 'All Updates' },
  { id: 'news', label: 'News' },
  { id: 'photo', label: 'Photos' },
  { id: 'video', label: 'Videos' },
  { id: 'activity', label: 'Activities' },
  { id: 'project', label: 'Projects' },
];

export const CommunityFeedPage: React.FC = () => {
  const { newsArticles, mediaItems, activities, projects, loadingData, user, settings } =
    usePortal();
  const { commentCountByKey, actualLikesByKey, actualLovesByKey, userReactionByKey } =
    useCommunityCounts(user?.emailVerified ? user.uid : null);

  const [filter, setFilter] = useState<FeedFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [visibleCount, setVisibleCount] = useState(8);
  const [lightbox, setLightbox] = useState<{ item: UnifiedFeedItem; index: number } | null>(null);
  const [playingTrackId, setPlayingTrackId] = useState<string | null>(null);
  const [showMobileMusic, setShowMobileMusic] = useState(false);
  const sentinelRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    return () => {
      musicEngine.stop();
    };
  }, []);

  const handleToggleFeedMusic = (trackId: string) => {
    if (playingTrackId === trackId) {
      musicEngine.stop();
      setPlayingTrackId(null);
      return;
    }
    const found = FREE_MUSIC_TRACKS.find((t) => t.id === trackId);
    if (!found) return;
    const ok = musicEngine.playSynthTrack(found, 0.12);
    setPlayingTrackId(ok ? trackId : null);
  };

  const activeFeedTrack = FREE_MUSIC_TRACKS.find((t) => t.id === playingTrackId) || null;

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

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allItems.filter((item) => {
      if (filter !== 'all' && item.publicationType !== filter) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.caption.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q)
      );
    });
  }, [allItems, filter, searchQuery]);

  const displayedItems = filteredItems.slice(0, visibleCount);
  const hasMore = visibleCount < filteredItems.length;

  useEffect(() => {
    setVisibleCount(8);
  }, [filter, searchQuery]);

  // Smooth infinite scrolling sentinel with button fallback
  useEffect(() => {
    if (!hasMore || !sentinelRef.current || typeof IntersectionObserver === 'undefined') return;
    const obs = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setVisibleCount((prev) => prev + 6);
        }
      },
      { rootMargin: '220px' }
    );
    obs.observe(sentinelRef.current);
    return () => obs.disconnect();
  }, [hasMore]);

  useEffect(() => {
    if (!lightbox) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightbox(null);
      else if (e.key === 'ArrowRight' && lightbox.item.media.length > 1) {
        setLightbox((prev) =>
          prev
            ? { ...prev, index: (prev.index + 1) % prev.item.media.length }
            : null
        );
      } else if (e.key === 'ArrowLeft' && lightbox.item.media.length > 1) {
        setLightbox((prev) =>
          prev
            ? {
                ...prev,
                index: (prev.index - 1 + prev.item.media.length) % prev.item.media.length,
              }
            : null
        );
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [lightbox]);

  const leaderAvatar = safeUrl(settings.portraitUrl) || safeUrl(settings.logoUrl);

  return (
    <div className="min-h-[100svh] bg-[#FAF9F6] py-8 sm:py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-[1100px] mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Main Centered Chronological Mixed Feed Column */}
        <div className="lg:col-span-8 space-y-5">
          <Reveal>
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-1">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#8B5CF6]">
                  {settings.wardName} Community
                </p>
                <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#111827] tracking-tight mt-1">
                  Community Feed
                </h1>
                <p className="text-sm text-[#6B7280] mt-1">
                  Stories, photos, videos, news, activities, and project updates in true newest-first order.
                </p>
              </div>
              <p className="text-xs font-mono-data text-[#6B7280] tabular-nums shrink-0">
                {filteredItems.length} {filteredItems.length === 1 ? 'post' : 'posts'}
              </p>
            </div>
          </Reveal>

          {/* Instagram-Style Circular Stories Bar */}
          <StoriesBar />

          {/* Mobile Free Background Music Toggle (Off by Default) */}
          <div className="lg:hidden bg-white border border-[#E5E7EB] rounded-2xl p-3 shadow-sm">
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setShowMobileMusic((prev) => !prev)}
                className="flex items-center gap-2 min-w-0 text-left flex-1"
              >
                <span className="w-8 h-8 rounded-full ig-gradient text-white flex items-center justify-center shrink-0">
                  <Music2 className="w-4 h-4" />
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-[#111827] truncate">
                    {activeFeedTrack ? `Playing: ${activeFeedTrack.title}` : 'Free Background Music'}
                  </p>
                  <p className="text-[10.5px] text-[#6B7280]">
                    {activeFeedTrack ? activeFeedTrack.mood : 'Tap to choose an optional soundtrack'}
                  </p>
                </div>
              </button>
              {activeFeedTrack && (
                <button
                  type="button"
                  onClick={() => {
                    musicEngine.stop();
                    setPlayingTrackId(null);
                  }}
                  aria-label="Stop music"
                  className="w-8 h-8 rounded-full bg-[#F1F2F4] text-[#111827] flex items-center justify-center shrink-0"
                >
                  <VolumeX className="w-4 h-4" />
                </button>
              )}
            </div>
            {showMobileMusic && (
              <div className="mt-3 pt-3 border-t border-[#F1F2F4] grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-52 overflow-y-auto">
                {FREE_MUSIC_TRACKS.map((track) => {
                  const playing = playingTrackId === track.id;
                  return (
                    <button
                      key={track.id}
                      type="button"
                      onClick={() => handleToggleFeedMusic(track.id)}
                      className={`flex items-center gap-2.5 px-2.5 py-2 rounded-xl border text-left transition-colors ${
                        playing
                          ? 'bg-[#FAF5FF] border-[#8B5CF6]'
                          : 'bg-[#FAF9F6] border-[#E5E7EB]'
                      }`}
                    >
                      <span
                        className="w-7 h-7 rounded-full text-white flex items-center justify-center shrink-0"
                        style={{ backgroundColor: track.accentColor }}
                      >
                        {playing ? (
                          <Pause className="w-3 h-3" />
                        ) : (
                          <Play className="w-3 h-3 ml-0.5 fill-white" />
                        )}
                      </span>
                      <span className="min-w-0">
                        <span className="block text-[11.5px] font-semibold text-[#111827] truncate">
                          {track.title}
                        </span>
                        <span className="block text-[10px] text-[#6B7280]">{track.mood}</span>
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Filter Bar & Search */}
          <div className="bg-white border border-[#E5E7EB] rounded-2xl p-3 sm:p-4 space-y-3 shadow-sm">
            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
              {FILTERS.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setFilter(f.id)}
                  className={`px-4 py-2 rounded-full text-xs font-semibold shrink-0 transition-all min-h-[36px] ${
                    filter === f.id
                      ? 'ig-gradient text-white shadow-sm'
                      : 'bg-[#F1F2F4] text-[#374151] hover:bg-[#E5E7EB]'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
            <div className="relative">
              <Search className="w-4 h-4 text-[#9CA3AF] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search posts, news, projects, activities..."
                className="w-full min-h-[42px] pl-10 pr-4 rounded-xl bg-[#FAF9F6] border border-[#E5E7EB] text-sm text-[#111827] placeholder:text-[#9CA3AF] focus:outline-none focus:ring-2 focus:ring-[#8B5CF6]/30 focus:border-[#8B5CF6]"
              />
            </div>
          </div>

          {/* Loading Skeletons */}
          {loadingData && (
            <div className="space-y-6">
              {[1, 2].map((n) => (
                <div
                  key={n}
                  className="bg-white border border-[#E5E7EB] rounded-3xl p-5 space-y-4 animate-pulse"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-[#F1F2F4]" />
                    <div className="space-y-2 flex-1">
                      <div className="h-3 w-36 rounded bg-[#F1F2F4]" />
                      <div className="h-2.5 w-24 rounded bg-[#F1F2F4]" />
                    </div>
                  </div>
                  <div className="aspect-[16/10] w-full rounded-2xl bg-[#F1F2F4]" />
                  <div className="h-4 w-2/3 rounded bg-[#F1F2F4]" />
                  <div className="h-3 w-full rounded bg-[#F1F2F4]" />
                </div>
              ))}
            </div>
          )}

          {/* Empty State */}
          {!loadingData && displayedItems.length === 0 && (
            <div className="bg-white border border-[#E5E7EB] rounded-3xl p-12 text-center">
              <Compass className="w-10 h-10 text-[#9CA3AF] mx-auto mb-3" />
              <h2 className="font-display text-xl font-bold text-[#111827]">No matching posts yet</h2>
              <p className="text-sm text-[#6B7280] mt-1 max-w-md mx-auto">
                {searchQuery || filter !== 'all'
                  ? 'Try clearing your search or switching to All Updates.'
                  : 'Published news, photos, videos, activities, and projects will appear here chronologically.'}
              </p>
              {(searchQuery || filter !== 'all') && (
                <button
                  type="button"
                  onClick={() => {
                    setFilter('all');
                    setSearchQuery('');
                  }}
                  className="mt-4 px-5 py-2.5 rounded-full bg-[#111827] text-white text-xs font-semibold"
                >
                  Reset filters
                </button>
              )}
            </div>
          )}

          {/* Mixed Chronological Feed Cards */}
          {!loadingData && displayedItems.length > 0 && (
            <div className="space-y-6">
              {displayedItems.map((item) => {
                const key = buildPublicationKey(item.publicationType, item.id);
                return (
                  <FeedCard
                    key={item.key}
                    item={item}
                    actualLikes={actualLikesByKey[key] || 0}
                    actualLoves={actualLovesByKey[key] || 0}
                    activeReaction={userReactionByKey[key] || null}
                    commentCount={commentCountByKey[key] || 0}
                    onOpenLightbox={(idx) => {
                      if (item.media.length > 0) setLightbox({ item, index: idx });
                    }}
                  />
                );
              })}

              {hasMore && (
                <div ref={sentinelRef} className="pt-2 text-center">
                  <button
                    type="button"
                    onClick={() => setVisibleCount((prev) => prev + 6)}
                    className="px-7 py-3 rounded-full bg-white border border-[#D1D5DB] hover:border-[#8B5CF6] text-sm font-semibold text-[#111827] transition-colors shadow-sm"
                  >
                    Load more posts ({filteredItems.length - visibleCount} remaining)
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Supplementary Right Sidebar (Desktop) */}
        <aside className="hidden lg:block lg:col-span-4 space-y-5">
          <div className="sticky top-6 space-y-5">
            {/* Publisher Profile Quick Card */}
            <Link
              to="/profile"
              className="block bg-white border border-[#E5E7EB] rounded-3xl p-5 shadow-sm hover:border-[#8B5CF6]/40 transition-colors group"
            >
              <div className="flex items-center gap-3.5">
                <span className="w-14 h-14 rounded-full p-[2.5px] story-ring shrink-0 group-hover:scale-105 transition-transform">
                  <span className="w-full h-full rounded-full bg-white p-[2px] flex items-center justify-center overflow-hidden">
                    {leaderAvatar ? (
                      <img
                        src={leaderAvatar}
                        alt={settings.leaderName}
                        className="w-full h-full rounded-full object-cover object-top"
                        referrerPolicy="no-referrer"
                      />
                    ) : (
                      <span className="w-full h-full rounded-full bg-[#111827] text-white text-xs font-bold flex items-center justify-center">
                        ES
                      </span>
                    )}
                  </span>
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-bold text-[#111827] flex items-center gap-1 truncate">
                    {settings.leaderName}
                    <BadgeCheck className="w-4 h-4 text-[#0284C7] shrink-0" />
                  </p>
                  <p className="text-xs text-[#6B7280] truncate">{settings.position}</p>
                  <p className="text-[11px] font-semibold text-[#8B5CF6] mt-0.5">
                    View Profile &amp; Posts &rarr;
                  </p>
                </div>
              </div>
            </Link>

            <div className="bg-white border border-[#E5E7EB] rounded-3xl p-5 shadow-sm">
              <h2 className="font-display text-lg font-bold text-[#111827] mb-3">
                Explore Channels
              </h2>
              <div className="space-y-2">
                <Link
                  to="/photos"
                  className="flex items-center gap-3 p-3 rounded-2xl bg-[#FAF9F6] hover:bg-[#F1F2F4] transition-colors"
                >
                  <span className="w-10 h-10 rounded-xl ig-gradient text-white flex items-center justify-center shrink-0">
                    <Images className="w-5 h-5" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-[#111827]">Photo Feed</p>
                    <p className="text-xs text-[#6B7280] truncate">Multi-photo posts &amp; lightbox</p>
                  </div>
                </Link>
                <Link
                  to="/videos"
                  className="flex items-center gap-3 p-3 rounded-2xl bg-[#FAF9F6] hover:bg-[#F1F2F4] transition-colors"
                >
                  <span className="w-10 h-10 rounded-xl bg-[#3156A6] text-white flex items-center justify-center shrink-0">
                    <PlaySquare className="w-5 h-5" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-[#111827]">Video Feed</p>
                    <p className="text-xs text-[#6B7280] truncate">Speeches &amp; community clips</p>
                  </div>
                </Link>
                <Link
                  to="/profile"
                  className="flex items-center gap-3 p-3 rounded-2xl bg-[#FAF9F6] hover:bg-[#F1F2F4] transition-colors"
                >
                  <span className="w-10 h-10 rounded-xl bg-[#111827] text-white flex items-center justify-center shrink-0">
                    <UserRound className="w-5 h-5" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-[#111827]">Publisher Profile</p>
                    <p className="text-xs text-[#6B7280] truncate">Bio &amp; chronological posts</p>
                  </div>
                </Link>
              </div>
            </div>

            {/* Free Background Music Mini-Player (Off by Default) */}
            <div className="bg-white border border-[#E5E7EB] rounded-3xl p-5 shadow-sm space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-lg font-bold text-[#111827] inline-flex items-center gap-2">
                  <Music2 className="w-4 h-4 text-[#8B5CF6]" />
                  Free Music
                </h2>
                {activeFeedTrack && (
                  <button
                    type="button"
                    onClick={() => {
                      musicEngine.stop();
                      setPlayingTrackId(null);
                    }}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#6B7280] hover:text-[#111827]"
                  >
                    <VolumeX className="w-3.5 h-3.5" /> Mute
                  </button>
                )}
              </div>
              <p className="text-[11px] text-[#6B7280]">
                {activeFeedTrack
                  ? `Now playing: ${activeFeedTrack.title} · ${activeFeedTrack.mood}`
                  : 'Optional royalty-free background loops while you browse.'}
              </p>
              <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
                {FREE_MUSIC_TRACKS.map((track) => {
                  const playing = playingTrackId === track.id;
                  return (
                    <button
                      key={track.id}
                      type="button"
                      onClick={() => handleToggleFeedMusic(track.id)}
                      className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl border text-left transition-colors ${
                        playing
                          ? 'bg-[#FAF5FF] border-[#8B5CF6] shadow-sm'
                          : 'bg-[#FAF9F6] border-transparent hover:border-[#E5E7EB]'
                      }`}
                    >
                      <span
                        className="w-7 h-7 rounded-full text-white flex items-center justify-center shrink-0"
                        style={{ backgroundColor: track.accentColor }}
                      >
                        {playing ? (
                          <Pause className="w-3 h-3" />
                        ) : (
                          <Play className="w-3 h-3 ml-0.5 fill-white" />
                        )}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-xs font-semibold text-[#111827] truncate">
                          {track.title}
                        </span>
                        <span className="block text-[10px] text-[#6B7280] truncate">
                          {track.mood} · {track.durationLabel}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="bg-white border border-[#E5E7EB] rounded-3xl p-5 shadow-sm">
              <h2 className="font-display text-lg font-bold text-[#111827] mb-2">
                Community Guidelines
              </h2>
              <p className="text-xs text-[#6B7280] leading-relaxed">
                Every post is sorted chronologically by its publication timestamp. Please keep
                comments respectful and constructive for everyone across {settings.wardName}.
              </p>
            </div>
          </div>
        </aside>
      </div>

      {/* Full-Screen Lightbox */}
      {lightbox && (
        <div
          className="fixed inset-0 z-[140] bg-[#111827]/94 backdrop-blur-xl flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setLightbox(null)}
        >
          <button
            type="button"
            onClick={() => setLightbox(null)}
            aria-label="Close lightbox"
            className="absolute top-4 right-4 z-10 w-11 h-11 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center"
          >
            <X className="w-5 h-5" />
          </button>
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-w-4xl w-full bg-[#0B1220] rounded-3xl overflow-hidden border border-white/12 shadow-2xl"
          >
            <div className="relative flex items-center justify-center min-h-[300px] max-h-[75vh]">
              <img
                src={safeUrl(lightbox.item.media[lightbox.index]?.url)}
                alt={lightbox.item.media[lightbox.index]?.alt || lightbox.item.title}
                referrerPolicy="no-referrer"
                className="max-h-[75vh] w-full object-contain"
              />
              {lightbox.item.media.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={() =>
                      setLightbox((prev) =>
                        prev
                          ? {
                              ...prev,
                              index: (prev.index - 1 + prev.item.media.length) % prev.item.media.length,
                            }
                          : null
                      )
                    }
                    aria-label="Previous photo"
                    className="absolute left-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-black/60 text-white flex items-center justify-center"
                  >
                    <ChevronLeft className="w-5 h-5" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setLightbox((prev) =>
                        prev
                          ? { ...prev, index: (prev.index + 1) % prev.item.media.length }
                          : null
                      )
                    }
                    aria-label="Next photo"
                    className="absolute right-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-black/60 text-white flex items-center justify-center"
                  >
                    <ChevronRight className="w-5 h-5" />
                  </button>
                </>
              )}
            </div>
            <div className="p-5 text-white border-t border-white/10">
              <p className="font-display text-lg font-bold">{lightbox.item.title}</p>
              {lightbox.item.caption && (
                <p className="text-xs text-white/75 mt-1 leading-relaxed">{lightbox.item.caption}</p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
