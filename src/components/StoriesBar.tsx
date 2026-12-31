import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Play, Plus } from 'lucide-react';
import { usePortal } from '../contexts/PortalContext';
import { formatRelativeTime, markStoryViewed, useActiveStories } from '../lib/community';
import { safeUrl } from '../lib/utils';
import { StoryViewerModal } from './StoryViewerModal';

interface StoriesBarProps {
  dark?: boolean;
}

export const StoriesBar: React.FC<StoriesBarProps> = ({ dark = false }) => {
  const { user, isEditor, settings } = usePortal();
  const { stories, viewedIds, loading, markLocalViewed } = useActiveStories(
    user?.emailVerified ? user.uid : null
  );
  const [viewerIndex, setViewerIndex] = useState<number | null>(null);

  const leaderAvatar = safeUrl(settings.portraitUrl) || safeUrl(settings.logoUrl);

  const handleOpenStory = (idx: number) => {
    setViewerIndex(idx);
    const target = stories[idx];
    if (target) {
      markLocalViewed(target.id);
      void markStoryViewed(target.id, user);
    }
  };

  if (!loading && stories.length === 0 && !isEditor) {
    return null;
  }

  return (
    <>
      <section
        aria-label="Active Stories"
        className={`rounded-3xl border px-4 py-4 sm:px-5 ${
          dark
            ? 'bg-white/6 border-white/10 text-white'
            : 'bg-white border-[#E5E7EB] text-[#111827] shadow-sm'
        }`}
      >
        <div className="flex items-center gap-4 overflow-x-auto no-scrollbar pb-1">
          {/* Publisher Profile Shortcut (opens profile, or Add Story for authorized editors) */}
          <Link
            to={isEditor ? '/admin/dashboard' : '/profile'}
            className="flex flex-col items-center gap-1.5 shrink-0 w-[74px] group"
            title={isEditor ? 'Add a new Story in Admin Dashboard' : `View ${settings.leaderName}'s profile`}
          >
            <div className="relative w-16 h-16 rounded-full p-[2.5px] bg-[#E5E7EB] group-hover:scale-105 transition-transform">
              <div className="w-full h-full rounded-full bg-white p-[2px] overflow-hidden flex items-center justify-center">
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
              </div>
              {isEditor && (
                <span className="absolute -bottom-0.5 -right-0.5 w-6 h-6 rounded-full ig-gradient border-2 border-white text-white flex items-center justify-center shadow-sm">
                  <Plus className="w-3.5 h-3.5" />
                </span>
              )}
            </div>
            <span
              className={`text-[11px] font-medium truncate w-full text-center ${
                dark ? 'text-white/85' : 'text-[#374151]'
              }`}
            >
              {isEditor ? 'Add Story' : 'Profile'}
            </span>
          </Link>

          {/* Loading Skeleton Circles */}
          {loading &&
            [1, 2, 3].map((n) => (
              <div key={n} className="flex flex-col items-center gap-1.5 shrink-0 w-[74px] animate-pulse">
                <div className={`w-16 h-16 rounded-full ${dark ? 'bg-white/10' : 'bg-[#F1F2F4]'}`} />
                <div className={`h-2.5 w-12 rounded ${dark ? 'bg-white/10' : 'bg-[#F1F2F4]'}`} />
              </div>
            ))}

          {/* Active Chronological Stories (newest first) */}
          {!loading &&
            stories.map((story, idx) => {
              const isViewed = viewedIds.has(story.id);
              const thumb =
                story.mediaType === 'video'
                  ? safeUrl(story.thumbnailUrl) || safeUrl(story.publisherAvatarUrl) || leaderAvatar
                  : safeUrl(story.mediaUrl) || safeUrl(story.publisherAvatarUrl) || leaderAvatar;

              return (
                <button
                  key={story.id}
                  type="button"
                  onClick={() => handleOpenStory(idx)}
                  aria-label={`View story from ${story.publisherName}, ${formatRelativeTime(story.createdAt)}`}
                  className="flex flex-col items-center gap-1.5 shrink-0 w-[74px] group focus:outline-none"
                >
                  <span
                    className={`relative w-16 h-16 rounded-full p-[2.5px] transition-transform group-hover:scale-105 ${
                      isViewed
                        ? dark
                          ? 'bg-white/25'
                          : 'bg-[#D1D5DB]'
                        : 'story-ring'
                    }`}
                  >
                    <span className="w-full h-full rounded-full bg-white p-[2px] flex items-center justify-center overflow-hidden">
                      {thumb ? (
                        <img
                          src={thumb}
                          alt={story.caption || story.publisherName}
                          referrerPolicy="no-referrer"
                          className="w-full h-full rounded-full object-cover"
                        />
                      ) : (
                        <span className="w-full h-full rounded-full bg-[#111827] text-white text-xs font-bold flex items-center justify-center">
                          ES
                        </span>
                      )}
                    </span>
                    {story.mediaType === 'video' && (
                      <span className="absolute -bottom-0.5 -right-0.5 w-5 h-5 rounded-full bg-[#111827] border-2 border-white text-white flex items-center justify-center">
                        <Play className="w-2.5 h-2.5 fill-white ml-0.5" />
                      </span>
                    )}
                  </span>
                  <span
                    className={`text-[11px] truncate w-full text-center ${
                      isViewed
                        ? dark
                          ? 'text-white/60 font-normal'
                          : 'text-[#6B7280] font-normal'
                        : dark
                          ? 'text-white font-semibold'
                          : 'text-[#111827] font-semibold'
                    }`}
                  >
                    {story.publisherName.replace(/^Hon\.?\s*/i, '').split(' ')[0]}
                  </span>
                </button>
              );
            })}
        </div>
      </section>

      {viewerIndex !== null && stories.length > 0 && (
        <StoryViewerModal
          stories={stories}
          initialIndex={viewerIndex}
          onClose={() => setViewerIndex(null)}
          onStoryViewed={(storyId) => {
            markLocalViewed(storyId);
            void markStoryViewed(storyId, user);
          }}
        />
      )}
    </>
  );
};
