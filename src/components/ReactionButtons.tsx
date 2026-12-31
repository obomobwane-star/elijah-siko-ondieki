import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { AlertCircle, Heart, ThumbsUp } from 'lucide-react';
import { usePortal } from '../contexts/PortalContext';
import {
  buildPublicationKey,
  DEFAULT_LIKES_BASELINE,
  DEFAULT_LOVES_BASELINE,
  getPostReactionBaseline,
  setPublicationReaction,
} from '../lib/community';
import type { PublicationType, ReactionType } from '../lib/types';

interface ReactionButtonsProps {
  publicationId: string;
  publicationType: PublicationType;
  actualLikes: number;
  actualLoves: number;
  activeReaction: ReactionType | null;
  dark?: boolean;
  compact?: boolean;
}

export const ReactionButtons: React.FC<ReactionButtonsProps> = ({
  publicationId,
  publicationType,
  actualLikes,
  actualLoves,
  activeReaction,
  dark = false,
  compact = false,
}) => {
  const { user, settings, openCommunityAuth } = usePortal();
  const [busy, setBusy] = useState(false);
  const [optimistic, setOptimistic] = useState<ReactionType | null | undefined>(undefined);
  const [burst, setBurst] = useState<ReactionType | null>(null);
  const [reactionError, setReactionError] = useState<string | null>(null);

  // Clear optimistic override once real-time Firestore snapshot catches up
  useEffect(() => {
    if (optimistic !== undefined && activeReaction === optimistic) {
      setOptimistic(undefined);
    }
  }, [activeReaction, optimistic]);

  const showBaseline = settings.showBaselineCounters !== false;
  const pubKey = buildPublicationKey(publicationType, publicationId);
  const likesBaseline = getPostReactionBaseline(pubKey, 'like', {
    minFloor: settings.defaultLikesBaseline ?? DEFAULT_LIKES_BASELINE,
    showBaseline,
  });
  const lovesBaseline = getPostReactionBaseline(pubKey, 'love', {
    minFloor: settings.defaultLovesBaseline ?? DEFAULT_LOVES_BASELINE,
    showBaseline,
  });

  const effectiveReaction = optimistic === undefined ? activeReaction : optimistic;

  let displayActualLikes = actualLikes;
  let displayActualLoves = actualLoves;
  if (optimistic !== undefined && optimistic !== activeReaction) {
    if (activeReaction === 'like') displayActualLikes = Math.max(0, displayActualLikes - 1);
    if (activeReaction === 'love') displayActualLoves = Math.max(0, displayActualLoves - 1);
    if (optimistic === 'like') displayActualLikes += 1;
    if (optimistic === 'love') displayActualLoves += 1;
  }

  const totalLikes = likesBaseline + displayActualLikes;
  const totalLoves = lovesBaseline + displayActualLoves;

  const formatReactionError = (err: unknown): string => {
    const code = typeof err === 'object' && err !== null ? String((err as { code?: unknown }).code || '') : '';
    const msg = err instanceof Error ? err.message : String(err || '');
    if (code === 'permission-denied' || msg.includes('Missing or insufficient permissions')) {
      return 'Reaction could not be saved because Firestore rules for publicationReactions are not deployed yet.';
    }
    if (code === 'unavailable' || msg.toLowerCase().includes('offline')) {
      return 'Offline — check your connection and try again.';
    }
    return 'Could not save your reaction right now. Please try again.';
  };

  const handleReact = async (type: ReactionType) => {
    setReactionError(null);
    if (!user) {
      openCommunityAuth(`Sign in to ${type === 'love' ? 'love' : 'like'} this post.`);
      return;
    }
    if (!user.emailVerified) {
      openCommunityAuth('Please verify your email address before reacting to posts.');
      return;
    }
    if (busy) return;

    const next = effectiveReaction === type ? null : type;
    setOptimistic(next);
    if (next) {
      setBurst(next);
      window.setTimeout(() => setBurst(null), 420);
    }
    setBusy(true);

    try {
      const saved = await setPublicationReaction({
        user,
        publicationId,
        publicationType,
        reactionType: type,
      });
      setOptimistic(saved);
      window.setTimeout(() => {
        setOptimistic((current) => (current === saved ? undefined : current));
      }, 4000);
    } catch (err) {
      console.error('[reactions] save failed:', err);
      setOptimistic(undefined);
      setReactionError(formatReactionError(err));
    } finally {
      setBusy(false);
    }
  };

  const baseCls = compact
    ? 'px-2.5 py-1.5 text-[12px] min-h-[34px]'
    : 'px-3.5 py-2 text-[13px] min-h-[38px]';

  const inactiveCls = dark
    ? 'bg-white/10 text-white/90 hover:bg-white/18'
    : 'bg-[#F1F2F4] text-[#374151] hover:bg-[#E5E7EB]';

  return (
    <div className="inline-flex flex-col gap-1.5">
      <div className="inline-flex items-center gap-2">
        <motion.button
          type="button"
          whileTap={{ scale: 0.9 }}
          animate={burst === 'like' ? { scale: [1, 1.18, 1] } : { scale: 1 }}
          transition={{ duration: 0.28 }}
          onClick={() => void handleReact('like')}
          disabled={busy}
          aria-pressed={effectiveReaction === 'like'}
          aria-label={`Like (${totalLikes.toLocaleString()} total${showBaseline ? `, ${displayActualLikes} verified reactions` : ''})`}
          title={
            showBaseline
              ? `${totalLikes.toLocaleString()} total (${displayActualLikes} verified member reactions)`
              : `${displayActualLikes} likes`
          }
          className={`inline-flex items-center gap-1.5 rounded-full font-semibold transition-colors disabled:opacity-75 ${baseCls} ${
            effectiveReaction === 'like'
              ? 'bg-[#3156A6] text-white shadow-sm'
              : inactiveCls
          }`}
        >
          <ThumbsUp
            className={`${compact ? 'w-3.5 h-3.5' : 'w-4 h-4'} ${
              effectiveReaction === 'like' ? 'fill-white' : ''
            }`}
          />
          <span className="tabular-nums">{totalLikes.toLocaleString()}</span>
        </motion.button>

        <motion.button
          type="button"
          whileTap={{ scale: 0.9 }}
          animate={burst === 'love' ? { scale: [1, 1.22, 1] } : { scale: 1 }}
          transition={{ duration: 0.3 }}
          onClick={() => void handleReact('love')}
          disabled={busy}
          aria-pressed={effectiveReaction === 'love'}
          aria-label={`Love (${totalLoves.toLocaleString()} total${showBaseline ? `, ${displayActualLoves} verified reactions` : ''})`}
          title={
            showBaseline
              ? `${totalLoves.toLocaleString()} total (${displayActualLoves} verified member reactions)`
              : `${displayActualLoves} loves`
          }
          className={`inline-flex items-center gap-1.5 rounded-full font-semibold transition-colors disabled:opacity-75 ${baseCls} ${
            effectiveReaction === 'love'
              ? 'bg-[#E11D48] text-white shadow-sm'
              : inactiveCls
          }`}
        >
          <Heart
            className={`${compact ? 'w-3.5 h-3.5' : 'w-4 h-4'} ${
              effectiveReaction === 'love' ? 'fill-white' : ''
            }`}
          />
          <span className="tabular-nums">{totalLoves.toLocaleString()}</span>
        </motion.button>
      </div>

      {reactionError && (
        <p
          role="alert"
          className={`inline-flex items-center gap-1 text-[11px] leading-snug max-w-[260px] ${
            dark ? 'text-amber-200' : 'text-red-600'
          }`}
        >
          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
          <span>{reactionError}</span>
        </p>
      )}
    </div>
  );
};
