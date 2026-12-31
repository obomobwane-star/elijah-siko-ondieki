import React, { useEffect, useMemo, useState } from 'react';
import { collection, doc, limit, onSnapshot, query, setDoc } from 'firebase/firestore';
import {
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  Flame,
  Heart,
  Image as ImageIcon,
  MessageCircle,
  Music2,
  Play,
  Plus,
  Save,
  ThumbsUp,
  Trash2,
} from 'lucide-react';
import { usePortal } from '../../contexts/PortalContext';
import { db } from '../../lib/firebase';
import {
  buildUnifiedFeedItems,
  createStory,
  DEFAULT_LIKES_BASELINE,
  DEFAULT_LOVES_BASELINE,
  DEFAULT_STORY_EXPIRY_HOURS,
  deleteStory,
  formatCompactCount,
  formatNairobiDateTime,
  getPostReactionBaseline,
  isStoryActiveAndUnexpired,
  MIN_REACTION_BASELINE,
  setStoryActiveState,
  sortStoriesNewestFirst,
  useCommunityCounts,
} from '../../lib/community';
import { DEFAULT_SITE_SETTINGS } from '../../lib/baselineData';
import { MediaUploadInput } from '../../components/MediaUploadInput';
import { EMPTY_MUSIC_SELECTION, MusicPicker, type MusicSelection } from '../../components/MusicPicker';
import { formatFirebaseError, safeUrl } from '../../lib/utils';
import type { StoryRecord } from '../../lib/types';

type SubTab = 'stories' | 'engagement';

export const AdminStoriesEngagementModule: React.FC = () => {
  const {
    user,
    isEditor,
    isSuperAdmin,
    settings,
    locations,
    locationNameBySlug,
    newsArticles,
    mediaItems,
    activities,
    projects,
    refreshData,
    logAudit,
  } = usePortal();

  const { actualLikesByKey, actualLovesByKey, commentCountByKey } = useCommunityCounts(
    user?.emailVerified ? user.uid : null
  );

  const [subTab, setSubTab] = useState<SubTab>('stories');
  const [stories, setStories] = useState<StoryRecord[]>([]);
  const [loadingStories, setLoadingStories] = useState(true);
  const [feedback, setFeedback] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null);

  // Create Story form state
  const [mediaType, setMediaType] = useState<'photo' | 'video'>('photo');
  const [mediaUrl, setMediaUrl] = useState('');
  const [thumbnailUrl, setThumbnailUrl] = useState('');
  const [caption, setCaption] = useState('');
  const [locationSlug, setLocationSlug] = useState('');
  const [expiryHours, setExpiryHours] = useState<number>(
    settings.storyExpiryHours || DEFAULT_STORY_EXPIRY_HOURS
  );
  const [music, setMusic] = useState<MusicSelection>(EMPTY_MUSIC_SELECTION);
  const [creatingStory, setCreatingStory] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [busyStoryId, setBusyStoryId] = useState<string | null>(null);

  // Engagement Baseline form state (enforced >= 400 floor)
  const [likesBaseline, setLikesBaseline] = useState<number>(
    Math.max(
      MIN_REACTION_BASELINE,
      typeof settings.defaultLikesBaseline === 'number'
        ? settings.defaultLikesBaseline
        : DEFAULT_LIKES_BASELINE
    )
  );
  const [lovesBaseline, setLovesBaseline] = useState<number>(
    Math.max(
      MIN_REACTION_BASELINE,
      typeof settings.defaultLovesBaseline === 'number'
        ? settings.defaultLovesBaseline
        : DEFAULT_LOVES_BASELINE
    )
  );
  const [defaultExpiry, setDefaultExpiry] = useState<number>(
    typeof settings.storyExpiryHours === 'number'
      ? settings.storyExpiryHours
      : DEFAULT_STORY_EXPIRY_HOURS
  );
  const [showBaselines, setShowBaselines] = useState<boolean>(
    settings.showBaselineCounters !== false
  );
  const [savingSettings, setSavingSettings] = useState(false);

  useEffect(() => {
    setLikesBaseline(
      Math.max(
        MIN_REACTION_BASELINE,
        typeof settings.defaultLikesBaseline === 'number'
          ? settings.defaultLikesBaseline
          : DEFAULT_LIKES_BASELINE
      )
    );
    setLovesBaseline(
      Math.max(
        MIN_REACTION_BASELINE,
        typeof settings.defaultLovesBaseline === 'number'
          ? settings.defaultLovesBaseline
          : DEFAULT_LOVES_BASELINE
      )
    );
    setDefaultExpiry(
      typeof settings.storyExpiryHours === 'number'
        ? settings.storyExpiryHours
        : DEFAULT_STORY_EXPIRY_HOURS
    );
    setShowBaselines(settings.showBaselineCounters !== false);
  }, [
    settings.defaultLikesBaseline,
    settings.defaultLovesBaseline,
    settings.storyExpiryHours,
    settings.showBaselineCounters,
  ]);

  useEffect(() => {
    if (!isEditor) {
      setLoadingStories(false);
      return;
    }
    const q = query(collection(db, 'stories'), limit(200));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<StoryRecord, 'id'>),
        }));
        setStories(sortStoriesNewestFirst(list));
        setLoadingStories(false);
      },
      () => {
        setLoadingStories(false);
      }
    );
    return () => unsub();
  }, [isEditor]);

  const feedItems = useMemo(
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

  const totalActualLikes = useMemo(
    () => Object.values(actualLikesByKey).reduce((acc, v) => acc + v, 0),
    [actualLikesByKey]
  );
  const totalActualLoves = useMemo(
    () => Object.values(actualLovesByKey).reduce((acc, v) => acc + v, 0),
    [actualLovesByKey]
  );
  const totalComments = useMemo(
    () => Object.values(commentCountByKey).reduce((acc, v) => acc + v, 0),
    [commentCountByKey]
  );

  const activeStoriesCount = useMemo(
    () => stories.filter((s) => isStoryActiveAndUnexpired(s)).length,
    [stories]
  );

  const handleCreateStory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    if (!mediaUrl.trim()) {
      setFeedback({ tone: 'err', text: 'Please upload or enter a Story photo or video URL.' });
      return;
    }
    setCreatingStory(true);
    setFeedback(null);
    try {
      const id = await createStory({
        user,
        publisherName: settings.leaderName,
        publisherAvatarUrl: settings.portraitUrl || settings.logoUrl,
        mediaType,
        mediaUrl,
        thumbnailUrl: mediaType === 'video' ? thumbnailUrl : undefined,
        caption,
        locationSlug,
        expiryHours,
        musicTrackId: music.musicTrackId || undefined,
        musicTitle: music.musicTitle || undefined,
        musicArtist: music.musicArtist || undefined,
        musicUrl: music.musicUrl || undefined,
      });
      await logAudit(
        'create_story',
        'story',
        id,
        `Published ${mediaType} story (${expiryHours}h expiry)${music.musicTitle ? ` with music "${music.musicTitle}"` : ''}${caption ? `: ${caption.slice(0, 60)}` : ''}`
      );
      setMediaUrl('');
      setThumbnailUrl('');
      setCaption('');
      setMusic(EMPTY_MUSIC_SELECTION);
      setFeedback({
        tone: 'ok',
        text: `Story published and will remain active for ${expiryHours} hours.`,
      });
    } catch (err) {
      setFeedback({ tone: 'err', text: formatFirebaseError(err, 'publishing the Story') });
    } finally {
      setCreatingStory(false);
    }
  };

  const handleToggleStoryActive = async (story: StoryRecord) => {
    setBusyStoryId(story.id);
    setFeedback(null);
    try {
      const next = !story.isActive;
      await setStoryActiveState(story.id, next);
      await logAudit(
        next ? 'activate_story' : 'deactivate_story',
        'story',
        story.id,
        `${next ? 'Reactivated' : 'Hidden'} story ${story.id}`
      );
      setFeedback({
        tone: 'ok',
        text: next ? 'Story is now active.' : 'Story hidden from public Stories bar.',
      });
    } catch (err) {
      setFeedback({ tone: 'err', text: formatFirebaseError(err, 'updating Story visibility') });
    } finally {
      setBusyStoryId(null);
    }
  };

  const handleDeleteStory = async (storyId: string) => {
    setBusyStoryId(storyId);
    setFeedback(null);
    try {
      await deleteStory(storyId);
      await logAudit('delete_story', 'story', storyId, `Deleted story ${storyId}`);
      setConfirmDeleteId(null);
      setFeedback({ tone: 'ok', text: 'Story permanently removed.' });
    } catch (err) {
      setFeedback({ tone: 'err', text: formatFirebaseError(err, 'deleting the Story') });
    } finally {
      setBusyStoryId(null);
    }
  };

  const handleSaveBaselines = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSuperAdmin) return;
    setSavingSettings(true);
    setFeedback(null);

    const safeLikes = Math.max(
      MIN_REACTION_BASELINE,
      Math.min(1000000, Math.round(Number(likesBaseline) || MIN_REACTION_BASELINE))
    );
    const safeLoves = Math.max(
      MIN_REACTION_BASELINE,
      Math.min(1000000, Math.round(Number(lovesBaseline) || MIN_REACTION_BASELINE))
    );
    const safeExpiry = Math.max(1, Math.min(720, Math.round(Number(defaultExpiry) || 24)));

    try {
      await setDoc(doc(db, 'settings', 'site'), {
        ...DEFAULT_SITE_SETTINGS,
        ...settings,
        defaultLikesBaseline: safeLikes,
        defaultLovesBaseline: safeLoves,
        storyExpiryHours: safeExpiry,
        showBaselineCounters: showBaselines,
        updatedAt: new Date().toISOString(),
      });
      await logAudit(
        'update_engagement_settings',
        'settings',
        'site',
        `Set baselines Likes=${safeLikes}, Loves=${safeLoves}, StoryExpiry=${safeExpiry}h, ShowBaselines=${showBaselines}`
      );
      await refreshData();
      setFeedback({
        tone: 'ok',
        text: 'Engagement baseline and Story expiry settings saved cleanly.',
      });
    } catch (err) {
      setFeedback({ tone: 'err', text: formatFirebaseError(err, 'saving engagement settings') });
    } finally {
      setSavingSettings(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-[11px] uppercase tracking-[0.18em] text-[#8B5CF6] font-semibold mb-1.5 inline-flex items-center gap-1.5">
            <Flame className="w-3.5 h-3.5 text-[#F4726B]" /> Advanced Social Suite
          </p>
          <h1 className="type-section font-semibold text-[#111827]">
            Stories &amp; Engagement
          </h1>
          <p className="text-sm text-[#6B7280] mt-1">
            Publish 24-hour circular Stories and monitor verified member reactions alongside configured display baselines.
          </p>
        </div>

        <div className="inline-flex bg-white border border-[#E5E7EB] rounded-2xl p-1 shrink-0">
          <button
            type="button"
            onClick={() => {
              setSubTab('stories');
              setFeedback(null);
            }}
            className={`px-4 py-2 rounded-xl text-xs font-semibold transition-colors min-h-[38px] ${
              subTab === 'stories'
                ? 'ig-gradient text-white shadow-sm'
                : 'text-[#6B7280] hover:text-[#111827]'
            }`}
          >
            Stories ({activeStoriesCount} live)
          </button>
          <button
            type="button"
            onClick={() => {
              setSubTab('engagement');
              setFeedback(null);
            }}
            className={`px-4 py-2 rounded-xl text-xs font-semibold transition-colors min-h-[38px] ${
              subTab === 'engagement'
                ? 'ig-gradient text-white shadow-sm'
                : 'text-[#6B7280] hover:text-[#111827]'
            }`}
          >
            Baselines &amp; Stats
          </button>
        </div>
      </div>

      {/* Compact Summary KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="bg-white border border-[#E5E7EB] rounded-2xl p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#6B7280]">
            Active Stories
          </p>
          <p className="font-mono-data text-2xl font-bold text-[#111827] mt-1 tabular-nums">
            {activeStoriesCount}
          </p>
          <p className="text-[11px] text-[#9CA3AF] mt-0.5">{stories.length} total stored</p>
        </div>
        <div className="bg-white border border-[#E5E7EB] rounded-2xl p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#3156A6] inline-flex items-center gap-1">
            <ThumbsUp className="w-3 h-3" /> Verified Likes
          </p>
          <p className="font-mono-data text-2xl font-bold text-[#111827] mt-1 tabular-nums">
            {totalActualLikes}
          </p>
          <p className="text-[11px] text-[#9CA3AF] mt-0.5">Actual Firestore records</p>
        </div>
        <div className="bg-white border border-[#E5E7EB] rounded-2xl p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#E11D48] inline-flex items-center gap-1">
            <Heart className="w-3 h-3" /> Verified Loves
          </p>
          <p className="font-mono-data text-2xl font-bold text-[#111827] mt-1 tabular-nums">
            {totalActualLoves}
          </p>
          <p className="text-[11px] text-[#9CA3AF] mt-0.5">Actual Firestore records</p>
        </div>
        <div className="bg-white border border-[#E5E7EB] rounded-2xl p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#8B5CF6] inline-flex items-center gap-1">
            <MessageCircle className="w-3 h-3" /> Published Comments
          </p>
          <p className="font-mono-data text-2xl font-bold text-[#111827] mt-1 tabular-nums">
            {totalComments}
          </p>
          <p className="text-[11px] text-[#9CA3AF] mt-0.5">Across all publications</p>
        </div>
      </div>

      {feedback && (
        <div
          className={`p-4 rounded-2xl border text-sm ${
            feedback.tone === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-red-50 border-red-200 text-red-900'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {subTab === 'stories' ? (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          {/* Create Story Form */}
          <form
            onSubmit={handleCreateStory}
            className="xl:col-span-5 bg-white border border-[#E5E7EB] rounded-3xl p-6 space-y-4 shadow-sm"
          >
            <div className="flex items-center gap-2 pb-3 border-b border-[#F1F2F4]">
              <Plus className="w-4 h-4 text-[#8B5CF6]" />
              <h2 className="font-display text-lg font-bold text-[#111827]">Publish New Story</h2>
            </div>

            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#6B7280] mb-1.5">
                Media Type
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setMediaType('photo')}
                  className={`inline-flex items-center justify-center gap-2 py-2.5 rounded-xl border text-xs font-semibold min-h-[40px] ${
                    mediaType === 'photo'
                      ? 'bg-[#111827] text-white border-[#111827]'
                      : 'bg-[#F1F2F4] text-[#374151] border-transparent hover:border-[#D1D5DB]'
                  }`}
                >
                  <ImageIcon className="w-3.5 h-3.5" /> Photo Story
                </button>
                <button
                  type="button"
                  onClick={() => setMediaType('video')}
                  className={`inline-flex items-center justify-center gap-2 py-2.5 rounded-xl border text-xs font-semibold min-h-[40px] ${
                    mediaType === 'video'
                      ? 'bg-[#111827] text-white border-[#111827]'
                      : 'bg-[#F1F2F4] text-[#374151] border-transparent hover:border-[#D1D5DB]'
                  }`}
                >
                  <Play className="w-3.5 h-3.5" /> Video Story
                </button>
              </div>
            </div>

            <MediaUploadInput
              label={mediaType === 'video' ? 'Story Video File / URL' : 'Story Photo File / URL'}
              value={mediaUrl}
              onChange={setMediaUrl}
              folder={mediaType === 'video' ? 'videos' : 'images'}
              accept={mediaType === 'video' ? 'video/*' : 'image/*'}
              mediaKind={mediaType === 'video' ? 'video' : 'image'}
              maxMb={mediaType === 'video' ? 50 : 15}
              helperText="Uploads securely to Cloudflare R2 (or switch to Firebase Storage)."
            />

            {mediaType === 'video' && (
              <MediaUploadInput
                label="Video Thumbnail (Optional)"
                value={thumbnailUrl}
                onChange={setThumbnailUrl}
                folder="images"
                accept="image/*"
                mediaKind="image"
                helperText="Shown inside the circular Story ring."
              />
            )}

            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#6B7280] mb-1.5">
                Caption (Optional, max 400 chars)
              </label>
              <textarea
                value={caption}
                onChange={(e) => setCaption(e.target.value)}
                maxLength={400}
                rows={3}
                placeholder="Brief update accompanying this Story..."
                className="w-full px-3.5 py-2.5 border border-[#E5E7EB] rounded-xl text-xs bg-white text-[#111827] focus:outline-none focus:border-[#8B5CF6]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#6B7280] mb-1.5">
                  Location
                </label>
                <select
                  value={locationSlug}
                  onChange={(e) => setLocationSlug(e.target.value)}
                  className="w-full px-3 py-2.5 border border-[#E5E7EB] rounded-xl text-xs bg-white text-[#111827] min-h-[40px]"
                >
                  <option value="">Ward-wide</option>
                  {locations.map((loc) => (
                    <option key={loc.id} value={loc.slug}>
                      {loc.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#6B7280] mb-1.5">
                  Expiry (Hours)
                </label>
                <input
                  type="number"
                  min={1}
                  max={720}
                  value={expiryHours}
                  onChange={(e) => setExpiryHours(Math.max(1, Number(e.target.value) || 24))}
                  className="w-full px-3 py-2.5 border border-[#E5E7EB] rounded-xl text-xs bg-white text-[#111827] min-h-[40px]"
                />
              </div>
            </div>

            <MusicPicker value={music} onChange={setMusic} />

            <button
              type="submit"
              disabled={creatingStory}
              className="w-full py-3 rounded-full ig-gradient text-white text-xs font-semibold hover:opacity-95 disabled:opacity-60 transition-opacity min-h-[44px]"
            >
              {creatingStory ? 'Publishing Story...' : 'Publish Story'}
            </button>
          </form>

          {/* Stories Inventory Table */}
          <div className="xl:col-span-7 bg-white border border-[#E5E7EB] rounded-3xl p-6 shadow-sm space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-[#F1F2F4]">
              <h2 className="font-display text-lg font-bold text-[#111827]">
                All Stories (Africa/Nairobi Time)
              </h2>
              <span className="text-xs text-[#6B7280] tabular-nums">{stories.length} records</span>
            </div>

            {loadingStories ? (
              <p className="text-xs text-[#6B7280] py-8 text-center">Loading Stories...</p>
            ) : stories.length === 0 ? (
              <div className="py-12 text-center">
                <Clock className="w-8 h-8 text-[#9CA3AF] mx-auto mb-2" />
                <p className="text-sm font-semibold text-[#111827]">No Stories published yet</p>
                <p className="text-xs text-[#6B7280] mt-1">
                  Publish a photo or video Story to show a circular highlight ring at the top of the Feed and Homepage.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-[#F1F2F4]">
                {stories.map((story) => {
                  const isLive = isStoryActiveAndUnexpired(story);
                  const thumb =
                    story.mediaType === 'video'
                      ? safeUrl(story.thumbnailUrl)
                      : safeUrl(story.mediaUrl);
                  return (
                    <div key={story.id} className="py-4 flex flex-col sm:flex-row sm:items-center gap-4">
                      <div className="w-16 h-16 rounded-2xl overflow-hidden bg-[#111827] shrink-0 flex items-center justify-center relative">
                        {thumb ? (
                          <img
                            src={thumb}
                            alt={story.caption || 'Story'}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <Play className="w-5 h-5 text-white/80" />
                        )}
                        {story.mediaType === 'video' && (
                          <span className="absolute bottom-1 right-1 px-1.5 py-0.5 rounded bg-black/75 text-white text-[9px] font-semibold">
                            VID
                          </span>
                        )}
                      </div>

                      <div className="flex-1 min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                              isLive
                                ? 'bg-emerald-100 text-emerald-800'
                                : !story.isActive
                                  ? 'bg-[#F1F2F4] text-[#6B7280]'
                                  : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            {isLive ? 'Active' : !story.isActive ? 'Hidden' : 'Expired'}
                          </span>
                          <span className="text-[11px] text-[#6B7280]">
                            {story.locationSlug ? locationNameBySlug(story.locationSlug) : 'Ward-wide'}
                          </span>
                        </div>
                        <p className="text-xs font-medium text-[#111827] line-clamp-2">
                          {story.caption || '(No caption)'}
                        </p>
                        {(story.musicTitle || story.musicTrackId || story.musicUrl) && (
                          <p className="inline-flex items-center gap-1 text-[11px] font-medium text-[#8B5CF6]">
                            <Music2 className="w-3 h-3" />
                            {story.musicTitle || 'Attached audio'}
                          </p>
                        )}
                        <p className="text-[11px] text-[#6B7280]">
                          Posted: {formatNairobiDateTime(story.createdAt) || 'Pending server time'}
                        </p>
                        <p className="text-[11px] text-[#9CA3AF]">
                          Expires: {formatNairobiDateTime(story.expiresAt) || '—'}
                        </p>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          disabled={busyStoryId === story.id}
                          onClick={() => void handleToggleStoryActive(story)}
                          className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-[#E5E7EB] bg-white hover:bg-[#F1F2F4] text-xs font-semibold text-[#111827] min-h-[36px]"
                          title={story.isActive ? 'Hide Story' : 'Activate Story'}
                        >
                          {story.isActive ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                          {story.isActive ? 'Hide' : 'Show'}
                        </button>

                        {confirmDeleteId === story.id ? (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={busyStoryId === story.id}
                              onClick={() => void handleDeleteStory(story.id)}
                              className="px-3 py-2 rounded-xl bg-red-600 text-white text-xs font-semibold min-h-[36px]"
                            >
                              Confirm
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="px-2.5 py-2 rounded-xl border border-[#E5E7EB] text-xs font-semibold text-[#6B7280] min-h-[36px]"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(story.id)}
                            className="inline-flex items-center justify-center p-2 rounded-xl border border-[#E5E7EB] text-red-600 hover:bg-red-50 min-h-[36px] min-w-[36px]"
                            aria-label="Delete story"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Baseline Configuration */}
          <form
            onSubmit={handleSaveBaselines}
            className="bg-white border border-[#E5E7EB] rounded-3xl p-6 shadow-sm space-y-5"
          >
            <div className="pb-3 border-b border-[#F1F2F4]">
              <h2 className="font-display text-lg font-bold text-[#111827]">
                Display Baseline Settings
              </h2>
              <p className="text-xs text-[#6B7280] mt-1">
                Every post receives a unique, stable seeded starting count of at least{' '}
                <strong>{MIN_REACTION_BASELINE}</strong> for both Likes and Loves. Real verified
                member reactions add directly on top — no fake reaction records are ever written to
                Firestore.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#6B7280] mb-1.5">
                  Minimum Likes Floor (&ge; {MIN_REACTION_BASELINE})
                </label>
                <input
                  type="number"
                  min={MIN_REACTION_BASELINE}
                  max={1000000}
                  disabled={!isSuperAdmin}
                  value={likesBaseline}
                  onChange={(e) => setLikesBaseline(Number(e.target.value))}
                  className="w-full px-3.5 py-2.5 border border-[#E5E7EB] rounded-xl text-sm font-mono-data bg-white text-[#111827] disabled:bg-[#F1F2F4] min-h-[42px]"
                />
                <p className="text-[11px] text-[#9CA3AF] mt-1">
                  Each post starts randomly between{' '}
                  <strong>{formatCompactCount(Math.max(MIN_REACTION_BASELINE, likesBaseline))}</strong>{' '}
                  and{' '}
                  <strong>{formatCompactCount(Math.max(MIN_REACTION_BASELINE, likesBaseline) + 1450)}</strong>
                </p>
              </div>
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#6B7280] mb-1.5">
                  Minimum Loves Floor (&ge; {MIN_REACTION_BASELINE})
                </label>
                <input
                  type="number"
                  min={MIN_REACTION_BASELINE}
                  max={1000000}
                  disabled={!isSuperAdmin}
                  value={lovesBaseline}
                  onChange={(e) => setLovesBaseline(Number(e.target.value))}
                  className="w-full px-3.5 py-2.5 border border-[#E5E7EB] rounded-xl text-sm font-mono-data bg-white text-[#111827] disabled:bg-[#F1F2F4] min-h-[42px]"
                />
                <p className="text-[11px] text-[#9CA3AF] mt-1">
                  Each post starts randomly between{' '}
                  <strong>{formatCompactCount(Math.max(MIN_REACTION_BASELINE, lovesBaseline))}</strong>{' '}
                  and{' '}
                  <strong>{formatCompactCount(Math.max(MIN_REACTION_BASELINE, lovesBaseline) + 1050)}</strong>
                </p>
              </div>
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#6B7280] mb-1.5">
                  Default Story Expiry (Hours)
                </label>
                <input
                  type="number"
                  min={1}
                  max={720}
                  disabled={!isSuperAdmin}
                  value={defaultExpiry}
                  onChange={(e) => setDefaultExpiry(Number(e.target.value))}
                  className="w-full px-3.5 py-2.5 border border-[#E5E7EB] rounded-xl text-sm font-mono-data bg-white text-[#111827] disabled:bg-[#F1F2F4] min-h-[42px]"
                />
                <p className="text-[11px] text-[#9CA3AF] mt-1">Standard Stories expire after 24h</p>
              </div>
            </div>

            <label className="inline-flex items-center gap-2.5 text-sm text-[#111827] cursor-pointer">
              <input
                type="checkbox"
                disabled={!isSuperAdmin}
                checked={showBaselines}
                onChange={(e) => setShowBaselines(e.target.checked)}
                className="w-4 h-4 rounded border-[#D1D5DB] text-[#8B5CF6]"
              />
              Include configured baselines in public reaction totals
            </label>

            <div className="flex items-center gap-3">
              {isSuperAdmin ? (
                <button
                  type="submit"
                  disabled={savingSettings}
                  className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full ig-gradient text-white text-xs font-semibold hover:opacity-95 disabled:opacity-60 min-h-[42px]"
                >
                  <Save className="w-3.5 h-3.5" />
                  {savingSettings ? 'Saving...' : 'Save Baseline Settings'}
                </button>
              ) : (
                <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-3.5 py-2">
                  Only Super Administrators can modify global baseline settings.
                </p>
              )}
            </div>
          </form>

          {/* Per-Publication Engagement Breakdown */}
          <div className="bg-white border border-[#E5E7EB] rounded-3xl p-6 shadow-sm space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#F1F2F4]">
              <div>
                <h2 className="font-display text-lg font-bold text-[#111827]">
                  Publication Engagement Breakdown
                </h2>
                <p className="text-xs text-[#6B7280]">
                  Audit actual verified member reactions separately from configured display baselines.
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full">
                <CheckCircle2 className="w-3.5 h-3.5" /> Live Firestore Data
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[#E5E7EB] text-[11px] uppercase tracking-wider text-[#6B7280]">
                    <th className="py-3 pr-4">Publication</th>
                    <th className="py-3 px-3">Type</th>
                    <th className="py-3 px-3 text-right">Actual Likes</th>
                    <th className="py-3 px-3 text-right">Actual Loves</th>
                    <th className="py-3 px-3 text-right">Seeded Baseline (&ge; {MIN_REACTION_BASELINE})</th>
                    <th className="py-3 px-3 text-right">Displayed Total</th>
                    <th className="py-3 pl-3 text-right">Comments</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F2F4]">
                  {feedItems.slice(0, 60).map((item) => {
                    const actualLikes = actualLikesByKey[item.key] || 0;
                    const actualLoves = actualLovesByKey[item.key] || 0;
                    const bLikes = getPostReactionBaseline(item.key, 'like', {
                      minFloor: likesBaseline,
                      showBaseline: showBaselines,
                    });
                    const bLoves = getPostReactionBaseline(item.key, 'love', {
                      minFloor: lovesBaseline,
                      showBaseline: showBaselines,
                    });
                    const cCount = commentCountByKey[item.key] || 0;
                    return (
                      <tr key={item.key} className="hover:bg-[#FAF9F6]">
                        <td className="py-3 pr-4 font-semibold text-[#111827] max-w-[260px] truncate">
                          {item.title}
                        </td>
                        <td className="py-3 px-3 uppercase text-[10px] font-bold text-[#8B5CF6]">
                          {item.publicationType}
                        </td>
                        <td className="py-3 px-3 text-right font-mono-data tabular-nums text-[#3156A6] font-semibold">
                          {actualLikes}
                        </td>
                        <td className="py-3 px-3 text-right font-mono-data tabular-nums text-[#E11D48] font-semibold">
                          {actualLoves}
                        </td>
                        <td className="py-3 px-3 text-right font-mono-data tabular-nums text-[#6B7280]">
                          {bLikes} / {bLoves}
                        </td>
                        <td className="py-3 px-3 text-right font-mono-data tabular-nums text-[#111827] font-bold">
                          {formatCompactCount(bLikes + actualLikes)} / {formatCompactCount(bLoves + actualLoves)}
                        </td>
                        <td className="py-3 pl-3 text-right font-mono-data tabular-nums text-[#374151]">
                          {cCount}
                        </td>
                      </tr>
                    );
                  })}
                  {feedItems.length === 0 && (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-[#6B7280]">
                        No published items yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
