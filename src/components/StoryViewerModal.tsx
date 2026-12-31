import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  BadgeCheck,
  ChevronLeft,
  ChevronRight,
  MapPin,
  Music2,
  Pause,
  Play,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { StoryRecord } from '../lib/types';
import { formatNairobiDateTime, formatRelativeTime } from '../lib/communityHelpers';
import { getFreeMusicTrack, musicEngine } from '../lib/musicLibrary';
import { usePortal } from '../contexts/PortalContext';
import { safeUrl } from '../lib/utils';

interface StoryViewerModalProps {
  stories: StoryRecord[];
  initialIndex: number;
  onClose: () => void;
  onStoryViewed?: (storyId: string) => void;
}

const PHOTO_DURATION_MS = 6000;
const FALLBACK_VIDEO_DURATION_MS = 15000;

export const StoryViewerModal: React.FC<StoryViewerModalProps> = ({
  stories,
  initialIndex,
  onClose,
  onStoryViewed,
}) => {
  const { locationNameBySlug, settings } = usePortal();
  const [index, setIndex] = useState(Math.max(0, Math.min(initialIndex, stories.length - 1)));
  const [paused, setPaused] = useState(false);
  const [muted, setMuted] = useState(false);
  const [autoplayBlocked, setAutoplayBlocked] = useState(false);
  const [progress, setProgress] = useState(0);
  const [durationMs, setDurationMs] = useState(PHOTO_DURATION_MS);

  const touchStartX = useRef<number | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const lastTickRef = useRef<number>(Date.now());
  const activeStory = stories[index];
  const freeTrack = activeStory ? getFreeMusicTrack(activeStory.musicTrackId) : undefined;
  const hasMusic = Boolean(activeStory?.musicUrl || freeTrack);
  const musicLabel = activeStory?.musicTitle || freeTrack?.title || '';
  const musicArtistLabel = activeStory?.musicArtist || freeTrack?.artist || '';

  const goNext = useCallback(() => {
    setProgress(0);
    if (index < stories.length - 1) {
      setIndex((i) => i + 1);
    } else {
      onClose();
    }
  }, [index, stories.length, onClose]);

  const goPrev = useCallback(() => {
    setProgress(0);
    if (index > 0) {
      setIndex((i) => i - 1);
    }
  }, [index]);

  // Mark story viewed when index changes
  useEffect(() => {
    if (!activeStory) return;
    setProgress(0);
    setDurationMs(
      activeStory.mediaType === 'video' ? FALLBACK_VIDEO_DURATION_MS : PHOTO_DURATION_MS
    );
    onStoryViewed?.(activeStory.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeStory?.id]);

  // Progress timer (respects pause/resume)
  useEffect(() => {
    if (!activeStory || paused) return;
    lastTickRef.current = Date.now();
    const timer = window.setInterval(() => {
      const now = Date.now();
      const delta = now - lastTickRef.current;
      lastTickRef.current = now;
      setProgress((prev) => {
        const next = prev + (delta / durationMs) * 100;
        if (next >= 100) {
          window.clearInterval(timer);
          window.setTimeout(() => goNext(), 0);
          return 100;
        }
        return next;
      });
    }, 60);
    return () => window.clearInterval(timer);
  }, [activeStory, paused, durationMs, goNext]);

  // Sync video play/pause and mute
  useEffect(() => {
    const vid = videoRef.current;
    if (!vid) return;
    vid.muted = muted;
    if (paused) {
      vid.pause();
    } else {
      void vid.play().catch(() => {
        // Autoplay policy fallback — user can tap play/resume
      });
    }
  }, [paused, muted, activeStory?.id]);

  // Sync background music playback for attached free track or custom URL
  useEffect(() => {
    if (!activeStory || paused || muted || !hasMusic) {
      musicEngine.stop();
      return;
    }
    let cancelled = false;
    setAutoplayBlocked(false);

    if (activeStory.musicUrl) {
      const cleanUrl = safeUrl(activeStory.musicUrl);
      if (cleanUrl) {
        void musicEngine.playAudioUrl(cleanUrl, `story:${activeStory.id}`, 0.45).then((ok) => {
          if (!cancelled && !ok) setAutoplayBlocked(true);
        });
      }
    } else if (freeTrack) {
      const ok = musicEngine.playSynthTrack(freeTrack, 0.14);
      if (!ok) setAutoplayBlocked(true);
    }

    return () => {
      cancelled = true;
      musicEngine.stop();
    };
  }, [activeStory?.id, activeStory?.musicUrl, freeTrack, hasMusic, paused, muted]);

  const handleRetryAudio = () => {
    if (!activeStory) return;
    setMuted(false);
    setAutoplayBlocked(false);
    if (activeStory.musicUrl) {
      const cleanUrl = safeUrl(activeStory.musicUrl);
      if (cleanUrl) void musicEngine.playAudioUrl(cleanUrl, `story:${activeStory.id}`, 0.45);
    } else if (freeTrack) {
      musicEngine.playSynthTrack(freeTrack, 0.14);
    }
  };

  // Keyboard navigation
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      else if (e.key === 'ArrowRight') goNext();
      else if (e.key === 'ArrowLeft') goPrev();
      else if (e.key === ' ') {
        e.preventDefault();
        setPaused((p) => !p);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, goNext, goPrev]);

  if (!activeStory) return null;

  const avatar =
    safeUrl(activeStory.publisherAvatarUrl) ||
    safeUrl(settings.portraitUrl) ||
    safeUrl(settings.logoUrl);

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-[170] bg-black/96 backdrop-blur-xl flex items-center justify-center p-0 sm:p-4"
        role="dialog"
        aria-modal="true"
        aria-label={`Story by ${activeStory.publisherName}`}
        onTouchStart={(e) => {
          touchStartX.current = e.touches[0]?.clientX ?? null;
        }}
        onTouchEnd={(e) => {
          const start = touchStartX.current;
          const end = e.changedTouches[0]?.clientX ?? null;
          touchStartX.current = null;
          if (start === null || end === null) return;
          const diff = end - start;
          if (diff < -50) goNext();
          else if (diff > 50) goPrev();
        }}
      >
        <div className="relative w-full h-full sm:w-[430px] sm:h-[86vh] sm:max-h-[820px] bg-[#0B1220] sm:rounded-3xl overflow-hidden shadow-2xl flex flex-col">
          {/* Segmented Progress Indicators */}
          <div className="absolute top-0 left-0 right-0 z-20 px-3 pt-3 flex items-center gap-1.5">
            {stories.map((st, idx) => (
              <div key={st.id} className="h-[3px] flex-1 bg-white/25 rounded-full overflow-hidden">
                <div
                  className="h-full bg-white rounded-full transition-[width] duration-75"
                  style={{
                    width: idx < index ? '100%' : idx === index ? `${Math.min(100, progress)}%` : '0%',
                  }}
                />
              </div>
            ))}
          </div>

          {/* Publisher Header */}
          <div className="absolute top-6 left-0 right-0 z-20 px-3.5 py-2 flex items-center justify-between gap-2 bg-gradient-to-b from-black/70 to-transparent">
            <Link
              to="/profile"
              onClick={onClose}
              className="flex items-center gap-2.5 min-w-0"
            >
              <span className="w-9 h-9 rounded-full p-[1.5px] story-ring shrink-0">
                <span className="w-full h-full rounded-full bg-[#111827] flex items-center justify-center overflow-hidden">
                  {avatar ? (
                    <img
                      src={avatar}
                      alt={activeStory.publisherName}
                      className="w-full h-full object-cover object-top"
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    <span className="text-[10px] font-bold text-white">ES</span>
                  )}
                </span>
              </span>
              <div className="min-w-0">
                <p className="text-xs font-bold text-white flex items-center gap-1 truncate">
                  {activeStory.publisherName}
                  {activeStory.publisherVerified && (
                    <BadgeCheck className="w-3.5 h-3.5 text-[#38BDF8] shrink-0" />
                  )}
                </p>
                <p className="text-[10.5px] text-white/80 truncate">
                  {formatRelativeTime(activeStory.createdAt)} · {formatNairobiDateTime(activeStory.createdAt)}
                </p>
              </div>
            </Link>

            <div className="flex items-center gap-1.5 shrink-0">
              {(hasMusic || activeStory.mediaType === 'video') && (
                <button
                  type="button"
                  onClick={() => {
                    if (autoplayBlocked && !muted) {
                      handleRetryAudio();
                    } else {
                      setMuted((m) => !m);
                    }
                  }}
                  aria-label={muted ? 'Unmute audio' : 'Mute audio'}
                  className="w-9 h-9 rounded-full bg-black/45 hover:bg-black/70 text-white flex items-center justify-center"
                >
                  {muted || autoplayBlocked ? (
                    <VolumeX className="w-4 h-4" />
                  ) : (
                    <Volume2 className="w-4 h-4" />
                  )}
                </button>
              )}
              <button
                type="button"
                onClick={() => setPaused((p) => !p)}
                aria-label={paused ? 'Resume story' : 'Pause story'}
                className="w-9 h-9 rounded-full bg-black/45 hover:bg-black/70 text-white flex items-center justify-center"
              >
                {paused ? <Play className="w-4 h-4 fill-white ml-0.5" /> : <Pause className="w-4 h-4" />}
              </button>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close story viewer"
                className="w-9 h-9 rounded-full bg-black/45 hover:bg-black/70 text-white flex items-center justify-center"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Story Media */}
          <div className="relative flex-1 flex items-center justify-center bg-black overflow-hidden">
            {activeStory.mediaType === 'video' ? (
              <video
                ref={videoRef}
                key={activeStory.id}
                src={safeUrl(activeStory.mediaUrl)}
                poster={safeUrl(activeStory.thumbnailUrl) || undefined}
                playsInline
                autoPlay
                muted={muted}
                onLoadedMetadata={(e) => {
                  const dur = e.currentTarget.duration;
                  if (Number.isFinite(dur) && dur > 0) {
                    setDurationMs(Math.min(60000, Math.round(dur * 1000)));
                  }
                }}
                onEnded={goNext}
                className="w-full h-full object-contain"
              />
            ) : (
              <motion.img
                key={activeStory.id}
                initial={{ opacity: 0.4, scale: 1.02 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.25 }}
                src={safeUrl(activeStory.mediaUrl)}
                alt={activeStory.caption || activeStory.publisherName}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover sm:object-contain"
              />
            )}

            {/* Left / Right Tap Navigation Zones */}
            <button
              type="button"
              onClick={goPrev}
              aria-label="Previous story"
              className="absolute inset-y-20 left-0 w-1/3 z-10 cursor-pointer focus:outline-none"
            />
            <button
              type="button"
              onClick={goNext}
              aria-label="Next story"
              className="absolute inset-y-20 right-0 w-1/3 z-10 cursor-pointer focus:outline-none"
            />
          </div>

          {/* Caption & Exact Timestamp Footer */}
          <div className="absolute bottom-0 left-0 right-0 z-20 p-5 bg-gradient-to-t from-black/88 via-black/55 to-transparent text-white">
            {activeStory.locationSlug && (
              <p className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#F5ECD9] mb-1">
                <MapPin className="w-3 h-3 text-[#F4726B]" />
                {locationNameBySlug(activeStory.locationSlug)}
              </p>
            )}
            {activeStory.caption && (
              <p className="text-sm leading-relaxed text-white/95">{activeStory.caption}</p>
            )}
            {hasMusic && (
              <button
                type="button"
                onClick={() => {
                  if (muted || autoplayBlocked) handleRetryAudio();
                  else setMuted(true);
                }}
                className="mt-2.5 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 hover:bg-white/25 backdrop-blur-md text-[11px] font-medium text-white max-w-full transition-colors"
              >
                <Music2 className="w-3.5 h-3.5 text-[#F4726B] shrink-0" />
                <span className="truncate">
                  {musicLabel}
                  {musicArtistLabel ? ` · ${musicArtistLabel}` : ''}
                </span>
                {(muted || autoplayBlocked) && (
                  <span className="text-[10px] text-[#F5ECD9] font-semibold shrink-0 ml-1">
                    Tap for sound
                  </span>
                )}
              </button>
            )}
            <p className="text-[10.5px] font-mono-data text-white/65 mt-2">
              Published: {formatNairobiDateTime(activeStory.createdAt)} · {index + 1} / {stories.length}
            </p>
          </div>
        </div>

        {/* Desktop Outside Prev/Next Buttons */}
        {stories.length > 1 && (
          <>
            <button
              type="button"
              onClick={goPrev}
              disabled={index === 0}
              aria-label="Previous story"
              className="hidden sm:flex fixed left-6 top-1/2 -translate-y-1/2 w-12 h-12 rounded-full bg-white/12 hover:bg-white/25 text-white items-center justify-center disabled:opacity-30"
            >
              <ChevronLeft className="w-6 h-6" />
            </button>
            <button
              type="button"
              onClick={goNext}
              aria-label="Next story"
              className="hidden sm:flex fixed right-6 top-1/2 -translate-y-1/2 w-12 h-12 rounded-full bg-white/12 hover:bg-white/25 text-white items-center justify-center"
            >
              <ChevronRight className="w-6 h-6" />
            </button>
          </>
        )}
      </motion.div>
    </AnimatePresence>
  );
};
