import React, { useState } from 'react';
import { MessageCircle, Share2 } from 'lucide-react';
import { usePortal } from '../contexts/PortalContext';
import { buildPublicationKey, useCommunityCounts } from '../lib/community';
import type { PublicationType } from '../lib/types';
import { ReactionButtons } from './ReactionButtons';
import { ShareSheetModal } from './ShareSheetModal';

interface PublicationActionBarProps {
  publicationId: string;
  publicationType: PublicationType;
  title: string;
  caption?: string;
  href?: string;
  thumbnailUrl?: string;
  commentsAnchorId?: string;
  dark?: boolean;
}

export const PublicationActionBar: React.FC<PublicationActionBarProps> = ({
  publicationId,
  publicationType,
  title,
  caption,
  href,
  thumbnailUrl,
  commentsAnchorId = 'comments',
  dark = false,
}) => {
  const { user } = usePortal();
  const { actualLikesByKey, actualLovesByKey, userReactionByKey, commentCountByKey } =
    useCommunityCounts(user?.emailVerified ? user.uid : null);
  const [shareOpen, setShareOpen] = useState(false);

  const key = buildPublicationKey(publicationType, publicationId);
  const actualLikes = actualLikesByKey[key] || 0;
  const actualLoves = actualLovesByKey[key] || 0;
  const activeReaction = userReactionByKey[key] || null;
  const commentCount = commentCountByKey[key] || 0;
  const sharePath = href || (typeof window !== 'undefined' ? window.location.pathname : '/feed');

  return (
    <>
      <div
        className={`flex flex-wrap items-center gap-2.5 py-4 px-5 rounded-2xl border shadow-sm ${
          dark
            ? 'bg-white/6 border-white/12 text-white'
            : 'bg-white border-[#E5E7EB] text-[#111827]'
        }`}
      >
        <ReactionButtons
          publicationId={publicationId}
          publicationType={publicationType}
          actualLikes={actualLikes}
          actualLoves={actualLoves}
          activeReaction={activeReaction}
          dark={dark}
        />

        <a
          href={`#${commentsAnchorId}`}
          className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-[13px] font-semibold transition-colors min-h-[38px] ${
            dark
              ? 'bg-white/10 text-white hover:bg-white/20'
              : 'bg-[#F1F2F4] text-[#111827] hover:bg-[#E5E7EB]'
          }`}
        >
          <MessageCircle className="w-4 h-4 text-[#8B5CF6]" />
          <span className="tabular-nums">{commentCount}</span>
          <span className="hidden sm:inline">{commentCount === 1 ? 'Comment' : 'Comments'}</span>
        </a>

        <button
          type="button"
          onClick={() => setShareOpen(true)}
          className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-[13px] font-semibold transition-colors min-h-[38px] ml-auto ${
            dark
              ? 'bg-white/12 text-white hover:bg-white/22'
              : 'bg-[#111827] text-white hover:bg-[#3156A6]'
          }`}
        >
          <Share2 className="w-4 h-4" />
          <span>Share</span>
        </button>
      </div>

      <ShareSheetModal
        open={shareOpen}
        onClose={() => setShareOpen(false)}
        title={title}
        caption={caption}
        href={sharePath}
        thumbnailUrl={thumbnailUrl}
      />
    </>
  );
};
