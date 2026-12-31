import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  ArrowRight,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Compass,
  Download,
  ExternalLink,
  FileText,
  FolderKanban,
  Images,
  LayoutGrid,
  MapPin,
  MessageCircle,
  Newspaper,
  Pin,
  Play,
  PlaySquare,
  Sparkles,
  Star,
  X,
} from 'lucide-react';
import { isArticlePubliclyVisible, usePortal } from '../contexts/PortalContext';
import { buildUnifiedFeedItems, formatRelativeTime } from '../lib/communityHelpers';
import { EsiseWardMap } from '../components/EsiseWardMap';
import { StoriesBar } from '../components/StoriesBar';
import { ImageWithFallback } from '../components/ImageWithFallback';
import {
  AnimatedCounter,
  EASE_PREMIUM,
  ImageMaskReveal,
  MagneticButton,
  Reveal,
  StaggerGrid,
  StaggerItem,
} from '../components/MotionPrimitives';
import { SectionRenderer } from '../components/SectionRenderer';
import { EDITORIAL_ASSETS, locationFallbackImage } from '../lib/assets';
import { OWNERSHIP_LABELS, STATUS_LABELS } from '../lib/types';
import { formatDate, getVideoEmbedUrl, safeUrl, statusBadgeClass } from '../lib/utils';

const EXTRA_SECTION_TYPES = new Set(['banner', 'rich_text', 'cta', 'testimonials', 'faq']);

export const HomePage: React.FC = () => {
  const {
    settings,
    locations,
    subLocations,
    pollingCentres,
    projects,
    newsArticles,
    activities,
    mediaItems,
    reports,
    locationNameBySlug,
    getPageLayout,
  } = usePortal();

  const prefersReduced = useReducedMotion();
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);

  const publishedNews = useMemo(
    () =>
      newsArticles
        .filter((n) => isArticlePubliclyVisible(n) && n.visibility !== 'unlisted')
        .sort((a, b) => {
          if ((b.isPinned ? 1 : 0) !== (a.isPinned ? 1 : 0)) {
            return (b.isPinned ? 1 : 0) - (a.isPinned ? 1 : 0);
          }
          if ((b.isFeatured ? 1 : 0) !== (a.isFeatured ? 1 : 0)) {
            return (b.isFeatured ? 1 : 0) - (a.isFeatured ? 1 : 0);
          }
          return (b.publishedAt || b.createdAt).localeCompare(a.publishedAt || a.createdAt);
        }),
    [newsArticles]
  );

  const publishedProjects = useMemo(
    () => projects.filter((p) => p.isPublished),
    [projects]
  );

  const publishedActivities = useMemo(
    () => activities.filter((a) => a.isPublished),
    [activities]
  );

  const publishedPhotos = useMemo(
    () => mediaItems.filter((m) => m.isPublished && m.mediaType === 'photo'),
    [mediaItems]
  );

  const publishedVideos = useMemo(
    () => mediaItems.filter((m) => m.isPublished && m.mediaType === 'video'),
    [mediaItems]
  );

  const publishedReports = useMemo(
    () => reports.filter((r) => r.isPublished),
    [reports]
  );

  const previewPhotos = useMemo(() => {
    if (publishedPhotos.length > 0) {
      return publishedPhotos.slice(0, 6);
    }
    return [];
  }, [publishedPhotos]);

  const communityFeedPreview = useMemo(
    () =>
      buildUnifiedFeedItems({
        newsArticles,
        mediaItems,
        activities,
        projects,
        defaultAuthorName: settings.leaderName,
      }).slice(0, 3),
    [newsArticles, mediaItems, activities, projects, settings.leaderName]
  );

  useEffect(() => {
    if (lightboxIdx === null || previewPhotos.length === 0) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxIdx(null);
      else if (e.key === 'ArrowRight' && previewPhotos.length > 1) {
        setLightboxIdx((prev) => (prev === null ? null : (prev + 1) % previewPhotos.length));
      } else if (e.key === 'ArrowLeft' && previewPhotos.length > 1) {
        setLightboxIdx((prev) =>
          prev === null ? null : (prev - 1 + previewPhotos.length) % previewPhotos.length
        );
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [lightboxIdx, previewPhotos.length]);

  const portraitSrc = safeUrl(settings.portraitUrl);
  const heroBg = safeUrl(settings.heroImageUrl) || EDITORIAL_ASSETS.heroHighlands;
  const socialEntries = [
    { label: 'Facebook', url: safeUrl(settings.socialLinks?.facebook) },
    { label: 'X', url: safeUrl(settings.socialLinks?.twitter) },
    { label: 'YouTube', url: safeUrl(settings.socialLinks?.youtube) },
    { label: 'Instagram', url: safeUrl(settings.socialLinks?.instagram) },
    { label: 'WhatsApp', url: safeUrl(settings.socialLinks?.whatsapp) },
  ].filter((s) => Boolean(s.url));

  const extraSections = (getPageLayout('home')?.publishedSections || []).filter(
    (s) => s.visible !== false && EXTRA_SECTION_TYPES.has(s.type)
  );

  const storyHighlights = [
    ...locations.map((loc) => ({
      id: `loc-${loc.id}`,
      label: loc.name.replace(' Location', ''),
      to: `/locations/${loc.slug}`,
      img: safeUrl(loc.imageUrl) || locationFallbackImage(loc.slug),
      ring: 'story-ring',
    })),
    {
      id: 'hl-news',
      label: 'News',
      to: '/news',
      icon: Newspaper,
      ring: 'story-ring',
    },
    {
      id: 'hl-projects',
      label: 'Projects',
      to: '/projects',
      icon: FolderKanban,
      ring: 'story-ring-gold',
    },
    {
      id: 'hl-gallery',
      label: 'Gallery',
      to: '/gallery',
      icon: Images,
      ring: 'story-ring',
    },
    {
      id: 'hl-videos',
      label: 'Videos',
      to: '/videos',
      icon: PlaySquare,
      ring: 'story-ring-gold',
    },
    {
      id: 'hl-centres',
      label: 'Centres',
      to: '/polling-centres',
      icon: Compass,
      ring: 'story-ring',
    },
  ];

  const leadStory = publishedNews[0];
  const secondaryStories = publishedNews.slice(1, 4);
  const activeLightboxPhoto = lightboxIdx !== null ? previewPhotos[lightboxIdx] : null;

  return (
    <div className="bg-[#FAF9F6]">
      {/* A. INSTAGRAM-INSPIRED HERO */}
      <section className="relative surface-ig-hero text-white overflow-hidden">
        {/* Background Atmospheric Image */}
        <img
          src={heroBg}
          alt=""
          aria-hidden="true"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover opacity-22 pointer-events-none"
        />

        {/* Subtle Floating Decorative Gradient Orbs */}
        <div
          aria-hidden="true"
          className="animate-float-slow pointer-events-none absolute -top-24 -right-24 w-[380px] h-[380px] rounded-full opacity-35 blur-3xl"
          style={{ background: 'radial-gradient(circle, #8B5CF6 0%, transparent 70%)' }}
        />
        <div
          aria-hidden="true"
          className="animate-float-delayed pointer-events-none absolute -bottom-28 -left-16 w-[340px] h-[340px] rounded-full opacity-30 blur-3xl"
          style={{ background: 'radial-gradient(circle, #F4726B 0%, transparent 70%)' }}
        />

        <div className="relative max-w-[1200px] mx-auto px-5 sm:px-8 pt-12 pb-12 sm:pt-16 sm:pb-16 lg:py-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            {/* Hero Editorial + Profile Identity */}
            <div className={portraitSrc ? 'lg:col-span-7' : 'lg:col-span-8'}>
              <motion.div
                initial={prefersReduced ? false : { opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, ease: EASE_PREMIUM }}
                className="inline-flex items-center gap-2.5 px-3.5 py-1.5 rounded-full glass-card-dark text-xs font-medium text-white/90 mb-6"
              >
                <span className="w-2 h-2 rounded-full bg-[#F4726B]" />
                <span>
                  {settings.wardName} · {settings.constituency} · {settings.county}
                </span>
              </motion.div>

              <motion.h1
                initial={prefersReduced ? false : { opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.7, delay: 0.08, ease: EASE_PREMIUM }}
                className="type-hero text-white"
              >
                {settings.leaderName}
              </motion.h1>

              <motion.p
                initial={prefersReduced ? false : { opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.65, delay: 0.16, ease: EASE_PREMIUM }}
                className="mt-4 text-base sm:text-lg font-medium text-[#C6A46A]"
              >
                {settings.position}
              </motion.p>

              <motion.p
                initial={prefersReduced ? false : { opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.65, delay: 0.22, ease: EASE_PREMIUM }}
                className="mt-4 type-lead text-white/80 max-w-2xl"
              >
                {settings.tagline}
              </motion.p>

              <motion.div
                initial={prefersReduced ? false : { opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.65, delay: 0.3, ease: EASE_PREMIUM }}
                className="mt-8 flex flex-wrap items-center gap-3.5"
              >
                <MagneticButton>
                  <Link
                    to="/locations"
                    className="inline-flex items-center gap-2 px-7 py-3.5 rounded-full ig-gradient text-white text-sm font-semibold shadow-ig-glow hover:opacity-95 transition-opacity min-h-[46px] group"
                  >
                    Explore Esise Ward
                    <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
                  </Link>
                </MagneticButton>
                <Link
                  to="/about"
                  className="inline-flex items-center gap-2 px-7 py-3.5 rounded-full bg-white/10 hover:bg-white/18 border border-white/20 text-white text-sm font-semibold backdrop-blur-md transition-colors min-h-[46px]"
                >
                  Learn More
                </Link>
              </motion.div>

              {/* Real Database Stats Strip */}
              <motion.div
                initial={prefersReduced ? false : { opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.65, delay: 0.38, ease: EASE_PREMIUM }}
                className="mt-10 pt-7 border-t border-white/12 grid grid-cols-2 sm:grid-cols-4 gap-5 max-w-xl"
              >
                {[
                  { label: 'Projects', value: publishedProjects.length },
                  { label: 'News Posts', value: publishedNews.length },
                  { label: 'Activities', value: publishedActivities.length },
                  { label: 'Polling Centres', value: pollingCentres.length },
                ].map((stat) => (
                  <div key={stat.label}>
                    <p className="font-display text-2xl sm:text-3xl font-bold text-white tabular-nums">
                      <AnimatedCounter value={stat.value} />
                    </p>
                    <p className="text-[11px] uppercase tracking-[0.12em] text-white/60 mt-0.5">
                      {stat.label}
                    </p>
                  </div>
                ))}
              </motion.div>
            </div>

            {/* Right Visual Column: Authentic Portrait OR Floating Platform Highlight Card */}
            <div className={portraitSrc ? 'lg:col-span-5' : 'lg:col-span-4'}>
              {portraitSrc ? (
                <motion.div
                  initial={prefersReduced ? false : { opacity: 0, scale: 0.96, y: 16 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  transition={{ duration: 0.8, delay: 0.14, ease: EASE_PREMIUM }}
                  className="relative mx-auto max-w-[380px] lg:max-w-none"
                >
                  <div className="p-[3px] rounded-[28px] story-ring shadow-apple-dark">
                    <div className="rounded-[25px] overflow-hidden bg-[#111827] relative">
                      <ImageWithFallback
                        src={portraitSrc}
                        alt={settings.leaderName}
                        aspectClass="aspect-[3/4]"
                        imgClassName="object-top"
                        eager
                        dark
                      />
                      <div
                        className="absolute inset-x-0 bottom-0 p-5 bg-gradient-to-t from-[#111827]/90 via-[#111827]/35 to-transparent"
                      >
                        <p className="text-xs font-semibold text-[#C6A46A] uppercase tracking-wider">
                          Official Profile
                        </p>
                        <p className="text-sm font-semibold text-white mt-0.5">
                          {settings.wardName} · {settings.county}
                        </p>
                      </div>
                    </div>
                  </div>
                </motion.div>
              ) : (
                <motion.div
                  initial={prefersReduced ? false : { opacity: 0, scale: 0.96, y: 16 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  transition={{ duration: 0.8, delay: 0.18, ease: EASE_PREMIUM }}
                  className="glass-card-dark rounded-3xl p-6 sm:p-7 space-y-5 shadow-apple-dark"
                >
                  <div className="flex items-center gap-3.5">
                    <span className="w-12 h-12 rounded-2xl ig-gradient flex items-center justify-center text-white shadow-ig-glow shrink-0">
                      <Sparkles className="w-6 h-6" />
                    </span>
                    <div>
                      <p className="text-sm font-bold text-white">Esise Ward Hub</p>
                      <p className="text-xs text-white/65">
                        {locations.length} Locations · {subLocations.length} Sub-locations
                      </p>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3 text-xs">
                    <Link
                      to="/news"
                      className="rounded-2xl bg-white/8 hover:bg-white/14 p-3.5 transition-colors border border-white/10"
                    >
                      <Newspaper className="w-4 h-4 text-[#F4726B] mb-2" />
                      <p className="font-semibold text-white">Newsroom</p>
                      <p className="text-white/60 tabular-nums mt-0.5">{publishedNews.length} published</p>
                    </Link>
                    <Link
                      to="/projects"
                      className="rounded-2xl bg-white/8 hover:bg-white/14 p-3.5 transition-colors border border-white/10"
                    >
                      <FolderKanban className="w-4 h-4 text-[#8B5CF6] mb-2" />
                      <p className="font-semibold text-white">Projects</p>
                      <p className="text-white/60 tabular-nums mt-0.5">{publishedProjects.length} active</p>
                    </Link>
                    <Link
                      to="/gallery"
                      className="rounded-2xl bg-white/8 hover:bg-white/14 p-3.5 transition-colors border border-white/10"
                    >
                      <Images className="w-4 h-4 text-[#C6A46A] mb-2" />
                      <p className="font-semibold text-white">Gallery</p>
                      <p className="text-white/60 tabular-nums mt-0.5">{publishedPhotos.length} photos</p>
                    </Link>
                    <Link
                      to="/documents"
                      className="rounded-2xl bg-white/8 hover:bg-white/14 p-3.5 transition-colors border border-white/10"
                    >
                      <FileText className="w-4 h-4 text-[#60A5FA] mb-2" />
                      <p className="font-semibold text-white">Documents</p>
                      <p className="text-white/60 tabular-nums mt-0.5">{publishedReports.length} reports</p>
                    </Link>
                  </div>
                </motion.div>
              )}
            </div>
          </div>

          {/* Instagram Story Highlights Strip */}
          <div className="mt-12 pt-8 border-t border-white/12 flex items-center gap-4 sm:gap-5 overflow-x-auto no-scrollbar pb-1">
            {storyHighlights.map((hl) => {
              const Icon = 'icon' in hl ? hl.icon : null;
              return (
                <Link
                  key={hl.id}
                  to={hl.to}
                  className="flex flex-col items-center gap-2 shrink-0 group"
                >
                  <span className={`w-16 h-16 sm:w-[70px] sm:h-[70px] rounded-full p-[2.5px] ${hl.ring} transition-transform duration-300 group-hover:scale-105`}>
                    <span className="w-full h-full rounded-full bg-[#111827] p-[2.5px] flex items-center justify-center overflow-hidden">
                      {'img' in hl && hl.img ? (
                        <img
                          src={hl.img}
                          alt={hl.label}
                          className="w-full h-full rounded-full object-cover"
                          referrerPolicy="no-referrer"
                        />
                      ) : Icon ? (
                        <span className="w-full h-full rounded-full bg-white/10 flex items-center justify-center text-white group-hover:bg-white/18 transition-colors">
                          <Icon className="w-6 h-6" strokeWidth={1.8} />
                        </span>
                      ) : null}
                    </span>
                  </span>
                  <span className="text-[11px] font-medium text-white/80 group-hover:text-white transition-colors">
                    {hl.label}
                  </span>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      {/* B. FEATURED PROFILE SECTION (Soft Ivory) */}
      <section className="surface-ivory border-b border-[#ECE7DC] py-16 sm:py-22">
        <div className="max-w-[1200px] mx-auto px-5 sm:px-8">
          <div className="bg-white border border-[#E5E7EB] rounded-3xl p-7 sm:p-10 lg:p-12 shadow-apple-sm grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
            <div className="lg:col-span-4 flex flex-col items-center text-center lg:items-start lg:text-left">
              <ImageMaskReveal>
                <div className="w-40 h-40 sm:w-48 sm:h-48 rounded-full p-[4px] story-ring shadow-ig-glow">
                  <div className="w-full h-full rounded-full bg-white p-[3px] overflow-hidden">
                    <img
                      src={portraitSrc || EDITORIAL_ASSETS.communityCivicHall}
                      alt={portraitSrc ? settings.leaderName : 'Esise Ward community setting'}
                      className={`w-full h-full rounded-full object-cover ${portraitSrc ? 'object-top' : 'object-center'}`}
                      referrerPolicy="no-referrer"
                    />
                  </div>
                </div>
              </ImageMaskReveal>
              <p className="mt-5 font-display text-xl font-bold text-[#111827]">{settings.leaderName}</p>
              <p className="text-xs font-medium text-[#6B7280] mt-1">{settings.position}</p>
              {socialEntries.length > 0 && (
                <div className="mt-4 flex flex-wrap justify-center lg:justify-start gap-2">
                  {socialEntries.map((s) => (
                    <a
                      key={s.label}
                      href={s.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3 py-1 rounded-full bg-[#F1F2F4] hover:bg-[#3156A6] hover:text-white text-[11px] font-semibold text-[#111827] transition-colors"
                    >
                      {s.label}
                    </a>
                  ))}
                </div>
              )}
            </div>

            <Reveal className="lg:col-span-8 space-y-5">
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#8B5CF6]">
                Featured Profile
              </p>
              <h2 className="type-editorial-serif text-3xl sm:text-4xl text-[#111827]">
                Leadership grounded in listening, transparency, and community service.
              </h2>
              <p className="text-[15px] sm:text-base text-[#374151] leading-relaxed line-clamp-4">
                {settings.biography}
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                <div className="rounded-2xl bg-[#FAF9F6] border border-[#ECE7DC] p-4">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#3156A6] mb-1">Vision</p>
                  <p className="text-xs sm:text-sm text-[#374151] leading-relaxed line-clamp-3">{settings.vision}</p>
                </div>
                <div className="rounded-2xl bg-[#FAF9F6] border border-[#ECE7DC] p-4">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#F4726B] mb-1">Mission</p>
                  <p className="text-xs sm:text-sm text-[#374151] leading-relaxed line-clamp-3">{settings.mission}</p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-3 pt-2">
                <Link
                  to="/about"
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[#111827] hover:bg-[#3156A6] text-white text-sm font-semibold transition-colors min-h-[44px] group"
                >
                  View Full Profile
                  <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
                </Link>
                <Link
                  to="/vision"
                  className="inline-flex items-center gap-1.5 px-5 py-3 rounded-full bg-[#F1F2F4] hover:bg-[#E5E7EB] text-[#111827] text-sm font-semibold transition-colors min-h-[44px]"
                >
                  Vision &amp; Agenda
                </Link>
              </div>
            </Reveal>
          </div>
        </div>
      </section>

      {/* C. LATEST NEWS & PUBLICATIONS (Pure White) */}
      <section className="bg-white border-b border-[#E5E7EB] py-16 sm:py-22">
        <div className="max-w-[1200px] mx-auto px-5 sm:px-8">
          <Reveal className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#F4726B] mb-2">
                Newsroom &amp; Dispatches
              </p>
              <h2 className="type-section text-[#111827]">Latest News &amp; Publications</h2>
            </div>
            <Link
              to="/news"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#3156A6] hover:text-[#8B5CF6] transition-colors group shrink-0"
            >
              View All News
              <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
            </Link>
          </Reveal>

          {!leadStory ? (
            <div className="rounded-3xl border border-dashed border-[#D1D5DB] bg-[#FAF9F6] p-12 text-center">
              <Newspaper className="w-8 h-8 text-[#9CA3AF] mx-auto mb-3" />
              <p className="font-display text-lg font-bold text-[#111827]">No published articles yet</p>
              <p className="text-sm text-[#6B7280] mt-1 max-w-md mx-auto">
                Articles published in the Publishing Studio appear here automatically.
              </p>
            </div>
          ) : (
            <div className="space-y-7">
              {/* Featured Lead Editorial Story */}
              <Reveal>
                <Link
                  to={`/news/${leadStory.slug}`}
                  className="card-ig-hover grid grid-cols-1 lg:grid-cols-12 gap-0 bg-[#FAF9F6] border border-[#E5E7EB] rounded-3xl overflow-hidden group"
                >
                  <div className="lg:col-span-7 overflow-hidden bg-[#111827]">
                    <ImageWithFallback
                      src={leadStory.coverImageUrl || EDITORIAL_ASSETS.communityCivicHall}
                      alt={leadStory.coverAltText || leadStory.title}
                      aspectClass="aspect-[16/10]"
                      imgClassName="transition-transform duration-700 group-hover:scale-[1.04]"
                    />
                  </div>
                  <div className="lg:col-span-5 p-7 sm:p-9 flex flex-col justify-between">
                    <div>
                      <div className="flex flex-wrap items-center gap-2 text-xs font-semibold mb-3">
                        {leadStory.isPinned && (
                          <span className="inline-flex items-center gap-1 text-[#F4726B]">
                            <Pin className="w-3 h-3" /> Pinned ·
                          </span>
                        )}
                        {leadStory.isFeatured && (
                          <span className="inline-flex items-center gap-1 text-[#8B5CF6]">
                            <Star className="w-3 h-3" /> Featured ·
                          </span>
                        )}
                        <span className="text-[#3156A6]">{leadStory.category}</span>
                      </div>
                      <h3 className="type-editorial-serif text-2xl sm:text-3xl text-[#111827] leading-tight group-hover:text-[#3156A6] transition-colors">
                        {leadStory.title}
                      </h3>
                      <p className="mt-3 text-sm sm:text-[15px] text-[#4B5563] leading-relaxed line-clamp-3">
                        {leadStory.summary}
                      </p>
                    </div>
                    <div className="mt-6 pt-4 border-t border-[#E5E7EB] flex items-center justify-between text-xs">
                      <span className="text-[#6B7280]">
                        {formatDate(leadStory.publishedAt || leadStory.createdAt)} · {locationNameBySlug(leadStory.primaryLocationSlug)}
                      </span>
                      <span className="inline-flex items-center gap-1 font-bold text-[#111827] group-hover:text-[#8B5CF6]">
                        Read More <ArrowRight className="w-3.5 h-3.5" />
                      </span>
                    </div>
                  </div>
                </Link>
              </Reveal>

              {/* Secondary News Cards */}
              {secondaryStories.length > 0 && (
                <StaggerGrid className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  {secondaryStories.map((article) => (
                    <StaggerItem key={article.id}>
                      <Link
                        to={`/news/${article.slug}`}
                        className="card-ig-hover flex flex-col h-full bg-white border border-[#E5E7EB] rounded-3xl overflow-hidden group"
                      >
                        <div className="overflow-hidden bg-[#F1F2F4]">
                          <ImageWithFallback
                            src={article.coverImageUrl || EDITORIAL_ASSETS.communityCivicHall}
                            alt={article.coverAltText || article.title}
                            aspectClass="aspect-[4/3]"
                            imgClassName="transition-transform duration-500 group-hover:scale-[1.05]"
                          />
                        </div>
                        <div className="p-5 sm:p-6 flex flex-col flex-1">
                          <p className="text-[11px] font-bold uppercase tracking-wider text-[#8B5CF6] mb-2">
                            {article.category} · {formatDate(article.publishedAt || article.createdAt)}
                          </p>
                          <h3 className="font-display text-lg font-bold text-[#111827] leading-snug group-hover:text-[#3156A6] transition-colors line-clamp-2">
                            {article.title}
                          </h3>
                          <p className="mt-2 text-sm text-[#6B7280] line-clamp-2 flex-1 leading-relaxed">
                            {article.summary}
                          </p>
                          <span className="mt-4 pt-3 border-t border-[#F1F2F4] inline-flex items-center gap-1 text-xs font-semibold text-[#111827] group-hover:text-[#8B5CF6]">
                            Read More <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
                          </span>
                        </div>
                      </Link>
                    </StaggerItem>
                  ))}
                </StaggerGrid>
              )}
            </div>
          )}
        </div>
      </section>

      {/* COMMUNITY FEED PREVIEW STRIP */}
      <section className="bg-[#FAF9F6] border-b border-[#E5E7EB] py-14 sm:py-20">
        <div className="max-w-[1200px] mx-auto px-5 sm:px-8">
          <Reveal className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-9">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#8B5CF6] mb-2">
                Live Community Stream
              </p>
              <h2 className="type-section text-[#111827]">Join the Community Feed</h2>
              <p className="text-sm text-[#6B7280] mt-1.5 max-w-xl">
                Browse the latest published stories, multi-photo posts, videos, and activities — and
                share your comments with neighbours across {settings.wardName}.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <Link
                to="/feed"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full ig-gradient text-white text-xs font-semibold shadow-sm hover:opacity-95 transition-opacity min-h-[40px]"
              >
                <LayoutGrid className="w-3.5 h-3.5" /> Open Feed
              </Link>
              <Link
                to="/photos"
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-white border border-[#E5E7EB] hover:border-[#8B5CF6] text-xs font-semibold text-[#111827] min-h-[40px]"
              >
                Photos
              </Link>
              <Link
                to="/videos"
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-white border border-[#E5E7EB] hover:border-[#8B5CF6] text-xs font-semibold text-[#111827] min-h-[40px]"
              >
                Videos
              </Link>
            </div>
          </Reveal>

          <div className="mb-8">
            <StoriesBar />
          </div>

          {communityFeedPreview.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-[#D1D5DB] bg-white p-10 text-center">
              <MessageCircle className="w-8 h-8 text-[#9CA3AF] mx-auto mb-2.5" />
              <p className="font-display text-lg font-bold text-[#111827]">
                The community feed is ready for updates
              </p>
              <p className="text-xs text-[#6B7280] mt-1">
                Once articles, photos, videos, or activities are published, they appear here automatically.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {communityFeedPreview.map((post) => {
                const thumb = post.media[0]?.url;
                return (
                  <Link
                    key={post.key}
                    to={post.href}
                    className="card-ig-hover flex flex-col bg-white border border-[#E5E7EB] rounded-3xl overflow-hidden group"
                  >
                    <div className="aspect-[4/3] bg-[#111827] overflow-hidden relative">
                      {thumb ? (
                        <img
                          src={safeUrl(thumb)}
                          alt={post.title}
                          referrerPolicy="no-referrer"
                          loading="lazy"
                          className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-white/60">
                          <LayoutGrid className="w-8 h-8" />
                        </div>
                      )}
                      <span className="absolute top-3 left-3 px-2.5 py-1 rounded-full bg-black/65 text-white text-[10px] font-semibold uppercase tracking-wider">
                        {post.publicationType}
                      </span>
                    </div>
                    <div className="p-5 flex flex-col flex-1">
                      <p className="text-[11px] font-medium text-[#6B7280] mb-1.5">
                        {locationNameBySlug(post.locationSlug)} · {formatRelativeTime(post.publishedAt)}
                      </p>
                      <h3 className="font-display text-base font-bold text-[#111827] leading-snug group-hover:text-[#3156A6] line-clamp-2">
                        {post.title}
                      </h3>
                      {post.caption && (
                        <p className="mt-1.5 text-xs text-[#6B7280] line-clamp-2 flex-1">
                          {post.caption}
                        </p>
                      )}
                      <span className="mt-4 pt-3 border-t border-[#F1F2F4] inline-flex items-center gap-1.5 text-xs font-semibold text-[#8B5CF6]">
                        <MessageCircle className="w-3.5 h-3.5" /> View &amp; Join Discussion
                      </span>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* D. FEATURED PHOTO GALLERY — Instagram 3-Column Square Grid (Warm Grey) */}
      <section className="surface-warm-grey border-b border-[#E5E7EB] py-16 sm:py-22">
        <div className="max-w-[1200px] mx-auto px-5 sm:px-8">
          <Reveal className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#8B5CF6] mb-2">
                Visual Storytelling
              </p>
              <h2 className="type-section text-[#111827]">Featured Photo Gallery</h2>
            </div>
            <Link
              to="/gallery"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#3156A6] hover:text-[#8B5CF6] transition-colors group shrink-0"
            >
              View Full Gallery
              <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
            </Link>
          </Reveal>

          {previewPhotos.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-[#D1D5DB] bg-white p-12 text-center">
              <Images className="w-8 h-8 text-[#9CA3AF] mx-auto mb-3" />
              <p className="font-display text-lg font-bold text-[#111827]">Gallery ready for field photographs</p>
              <p className="text-sm text-[#6B7280] mt-1 max-w-md mx-auto">
                Published photographs uploaded via Cloudflare R2 Media Manager appear here automatically in a 3-column grid.
              </p>
              <Link
                to="/gallery"
                className="mt-5 inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#111827] text-white text-xs font-semibold hover:bg-[#3156A6] transition-colors"
              >
                Open Gallery <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 sm:gap-4">
              {previewPhotos.map((photo, idx) => (
                <button
                  key={photo.id}
                  type="button"
                  onClick={() => setLightboxIdx(idx)}
                  className="group relative block w-full overflow-hidden rounded-2xl bg-[#111827] focus:outline-none focus:ring-2 focus:ring-[#8B5CF6]"
                  aria-label={`Open ${photo.title}`}
                >
                  <ImageWithFallback
                    src={photo.url}
                    alt={photo.altText || photo.title}
                    aspectClass="aspect-square"
                    imgClassName="transition-transform duration-500 group-hover:scale-[1.06]"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#111827]/85 via-[#111827]/15 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-250 flex flex-col justify-end p-4 text-left">
                    <p className="text-xs sm:text-sm font-semibold text-white line-clamp-1">{photo.title}</p>
                    <p className="text-[11px] text-[#C6A46A] line-clamp-1 mt-0.5">
                      {locationNameBySlug(photo.locationSlug)}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* E. LATEST VIDEOS (Midnight Navy Screening Band) */}
      <section className="surface-midnight text-white py-16 sm:py-22">
        <div className="max-w-[1200px] mx-auto px-5 sm:px-8">
          <Reveal className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#C6A46A] mb-2">
                Speeches &amp; Highlights
              </p>
              <h2 className="type-section text-white">Latest Videos</h2>
            </div>
            <Link
              to="/videos"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#F4726B] hover:text-white transition-colors group shrink-0"
            >
              Watch All Videos
              <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
            </Link>
          </Reveal>

          {publishedVideos.length === 0 ? (
            <div className="glass-card-dark rounded-3xl p-12 text-center">
              <div className="w-14 h-14 rounded-2xl ig-gradient flex items-center justify-center mx-auto mb-4 shadow-ig-glow">
                <Play className="w-6 h-6 text-white fill-white" />
              </div>
              <p className="font-display text-lg font-bold text-white">No published videos yet</p>
              <p className="text-sm text-white/70 mt-1 max-w-md mx-auto">
                Videos published in the Media Library appear here with embedded playback and captions.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {publishedVideos.slice(0, 3).map((vid) => {
                const embed = getVideoEmbedUrl(vid.url);
                return (
                  <Link
                    key={vid.id}
                    to="/videos"
                    className="group rounded-3xl overflow-hidden glass-card-dark hover:border-[#8B5CF6]/55 transition-all duration-300 flex flex-col"
                  >
                    <div className="relative aspect-video bg-[#0B1220] overflow-hidden">
                      {vid.thumbnailUrl ? (
                        <img
                          src={safeUrl(vid.thumbnailUrl)}
                          alt={vid.title}
                          className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105 opacity-85"
                          referrerPolicy="no-referrer"
                        />
                      ) : embed ? (
                        <iframe
                          src={embed}
                          title={vid.title}
                          className="w-full h-full pointer-events-none"
                          loading="lazy"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center bg-[#1E293B]" />
                      )}
                      <div className="absolute inset-0 bg-[#111827]/35 group-hover:bg-[#111827]/20 flex items-center justify-center transition-colors">
                        <span className="w-13 h-13 rounded-full ig-gradient flex items-center justify-center text-white shadow-ig-glow transition-transform duration-300 group-hover:scale-110">
                          <Play className="w-5 h-5 fill-white ml-0.5" />
                        </span>
                      </div>
                    </div>
                    <div className="p-5 flex-1 flex flex-col">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-[#C6A46A] mb-1.5">
                        {locationNameBySlug(vid.locationSlug)}
                      </p>
                      <h3 className="font-display text-base font-bold text-white line-clamp-2 group-hover:text-[#F4726B] transition-colors">
                        {vid.title}
                      </h3>
                      {vid.caption && (
                        <p className="text-xs text-white/65 mt-2 line-clamp-2">{vid.caption}</p>
                      )}
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* F. COMMUNITY ACTIVITIES (Soft Ivory) */}
      <section className="surface-ivory border-b border-[#ECE7DC] py-16 sm:py-22">
        <div className="max-w-[1200px] mx-auto px-5 sm:px-8">
          <Reveal className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#3156A6] mb-2">
                On The Ground
              </p>
              <h2 className="type-section text-[#111827]">Community Activities</h2>
            </div>
            <Link
              to="/activities"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#3156A6] hover:text-[#8B5CF6] transition-colors group shrink-0"
            >
              View All Activities
              <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
            </Link>
          </Reveal>

          {publishedActivities.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-[#D1D5DB] bg-white p-12 text-center">
              <Calendar className="w-8 h-8 text-[#9CA3AF] mx-auto mb-3" />
              <p className="font-display text-lg font-bold text-[#111827]">No community activities logged yet</p>
              <p className="text-sm text-[#6B7280] mt-1">
                Public forums, school visits, and community meetings will appear here automatically.
              </p>
            </div>
          ) : (
            <StaggerGrid className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {publishedActivities.slice(0, 3).map((act) => (
                <StaggerItem key={act.id}>
                  <Link
                    to={`/activities/${act.id}`}
                    className="card-ig-hover flex flex-col h-full bg-white border border-[#E5E7EB] rounded-3xl overflow-hidden group"
                  >
                    <div className="overflow-hidden bg-[#F1F2F4]">
                      <ImageWithFallback
                        src={(act.imageUrls || [])[0] || EDITORIAL_ASSETS.communityCivicHall}
                        alt={act.title}
                        aspectClass="aspect-[4/3]"
                        imgClassName="transition-transform duration-500 group-hover:scale-[1.05]"
                      />
                    </div>
                    <div className="p-6 flex flex-col flex-1">
                      <p className="text-[11px] font-mono-data font-semibold text-[#C6A46A] mb-1.5">
                        {formatDate(act.activityDate)} · {act.category}
                      </p>
                      <h3 className="font-display text-lg font-bold text-[#111827] leading-snug group-hover:text-[#3156A6] transition-colors">
                        {act.title}
                      </h3>
                      <p className="mt-2 text-sm text-[#6B7280] line-clamp-2 flex-1 leading-relaxed">
                        {act.description}
                      </p>
                      <div className="mt-4 pt-3 border-t border-[#F1F2F4] flex items-center justify-between text-xs">
                        <span className="inline-flex items-center gap-1 text-[#6B7280]">
                          <MapPin className="w-3.5 h-3.5 text-[#F4726B]" />
                          {locationNameBySlug(act.locationSlug)}
                        </span>
                        <span className="font-semibold text-[#111827] group-hover:text-[#8B5CF6] inline-flex items-center gap-1">
                          Read More <ArrowRight className="w-3.5 h-3.5" />
                        </span>
                      </div>
                    </div>
                  </Link>
                </StaggerItem>
              ))}
            </StaggerGrid>
          )}
        </div>
      </section>

      {/* G. DEVELOPMENT PROJECTS (Pure White) */}
      <section className="bg-white border-b border-[#E5E7EB] py-16 sm:py-22">
        <div className="max-w-[1200px] mx-auto px-5 sm:px-8">
          <Reveal className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#3156A6] mb-2">
                Public Register
              </p>
              <h2 className="type-section text-[#111827]">Development Projects</h2>
            </div>
            <Link
              to="/projects"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#3156A6] hover:text-[#8B5CF6] transition-colors group shrink-0"
            >
              View All Projects
              <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
            </Link>
          </Reveal>

          {publishedProjects.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-[#D1D5DB] bg-[#FAF9F6] p-12 text-center">
              <FolderKanban className="w-8 h-8 text-[#9CA3AF] mx-auto mb-3" />
              <p className="font-display text-lg font-bold text-[#111827]">No published projects yet</p>
              <p className="text-sm text-[#6B7280] mt-1">
                Verified projects published in the database appear here with real status indicators.
              </p>
            </div>
          ) : (
            <StaggerGrid className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {publishedProjects.slice(0, 6).map((proj) => (
                <StaggerItem key={proj.id}>
                  <Link
                    to={`/projects/${proj.slug || proj.id}`}
                    className="card-ig-hover flex flex-col h-full bg-[#FAF9F6] border border-[#E5E7EB] rounded-3xl overflow-hidden group"
                  >
                    <div className="overflow-hidden bg-[#E5E7EB]">
                      <ImageWithFallback
                        src={proj.coverImageUrl || EDITORIAL_ASSETS.communityCivicHall}
                        alt={proj.title}
                        aspectClass="aspect-[4/3]"
                        imgClassName="transition-transform duration-500 group-hover:scale-[1.05]"
                      />
                    </div>
                    <div className="p-6 flex flex-col flex-1">
                      <div className="flex items-center justify-between gap-2 mb-2.5">
                        <span className="font-mono-data text-[11px] font-medium text-[#6B7280]">
                          {proj.refNumber}
                        </span>
                        <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${statusBadgeClass(proj.status)}`}>
                          {STATUS_LABELS[proj.status]}
                        </span>
                      </div>
                      <h3 className="font-display text-lg font-bold text-[#111827] leading-snug group-hover:text-[#3156A6] transition-colors">
                        {proj.title}
                      </h3>
                      <p className="mt-2 text-sm text-[#6B7280] line-clamp-2 flex-1 leading-relaxed">
                        {proj.description}
                      </p>
                      <div className="mt-4 pt-3 border-t border-[#E5E7EB] flex items-center justify-between text-xs">
                        <span className="font-semibold text-[#111827]">{locationNameBySlug(proj.locationSlug)}</span>
                        <span className="text-[#6B7280] truncate max-w-[140px]">{OWNERSHIP_LABELS[proj.ownershipType]}</span>
                      </div>
                    </div>
                  </Link>
                </StaggerItem>
              ))}
            </StaggerGrid>
          )}
        </div>
      </section>

      {/* H. LOCATIONS & COMMUNITY (Warm Grey) */}
      <section className="surface-warm-grey border-b border-[#E5E7EB] py-16 sm:py-22">
        <div className="max-w-[1200px] mx-auto px-5 sm:px-8">
          <Reveal className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#8B5CF6] mb-2">
                Esise Ward Geography
              </p>
              <h2 className="type-section text-[#111827]">Locations &amp; Community</h2>
            </div>
            <Link
              to="/locations"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#3156A6] hover:text-[#8B5CF6] transition-colors group shrink-0"
            >
              Explore Locations
              <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
            </Link>
          </Reveal>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
            <div className="lg:col-span-7 rounded-3xl overflow-hidden shadow-apple-md bg-white border border-[#E5E7EB]">
              <EsiseWardMap heightClass="h-[420px]" />
            </div>
            <div className="lg:col-span-5 space-y-4">
              {locations.map((loc, idx) => {
                const subs = subLocations.filter((s) => s.locationSlug === loc.slug);
                return (
                  <Link
                    key={loc.id}
                    to={`/locations/${loc.slug}`}
                    className="card-ig-hover flex items-center gap-4 bg-white border border-[#E5E7EB] rounded-2xl p-4 group"
                  >
                    <div className="w-16 h-16 rounded-full p-[2.5px] story-ring shrink-0">
                      <div className="w-full h-full rounded-full bg-white p-[1.5px] overflow-hidden">
                        <img
                          src={safeUrl(loc.imageUrl) || locationFallbackImage(loc.slug)}
                          alt={loc.name}
                          className="w-full h-full rounded-full object-cover"
                          referrerPolicy="no-referrer"
                        />
                      </div>
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-mono-data text-[11px] font-semibold text-[#C6A46A]">
                        0{idx + 1} · {loc.verified ? 'Verified' : 'Preliminary'}
                      </p>
                      <h3 className="font-display text-lg font-bold text-[#111827] group-hover:text-[#3156A6] transition-colors truncate">
                        {loc.name}
                      </h3>
                      <p className="text-xs text-[#6B7280] truncate">
                        {subs.map((s) => s.name.replace(' Sub-location', '')).join(' · ') || 'Sub-locations pending'}
                      </p>
                    </div>
                    <ChevronRight className="w-5 h-5 text-[#9CA3AF] group-hover:text-[#8B5CF6] shrink-0 transition-transform group-hover:translate-x-0.5" />
                  </Link>
                );
              })}

              <Link
                to="/polling-centres"
                className="flex items-center justify-between gap-4 rounded-2xl bg-[#111827] text-white p-5 hover:bg-[#3156A6] transition-colors group"
              >
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#C6A46A]">
                    Electoral Directory
                  </p>
                  <p className="font-display text-base font-bold mt-0.5">
                    Discover {pollingCentres.length} Polling Centres
                  </p>
                </div>
                <Compass className="w-6 h-6 text-[#F4726B] shrink-0 transition-transform group-hover:rotate-12" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* I. DOCUMENTS & PUBLICATIONS (Soft Ivory) */}
      <section className="surface-ivory border-b border-[#ECE7DC] py-16 sm:py-22">
        <div className="max-w-[1200px] mx-auto px-5 sm:px-8">
          <Reveal className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#C6A46A] mb-2">
                Accountability Archive
              </p>
              <h2 className="type-section text-[#111827]">Documents &amp; Publications</h2>
            </div>
            <Link
              to="/documents"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#3156A6] hover:text-[#8B5CF6] transition-colors group shrink-0"
            >
              View All Publications
              <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
            </Link>
          </Reveal>

          {publishedReports.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-[#D1D5DB] bg-white p-12 text-center">
              <FileText className="w-8 h-8 text-[#9CA3AF] mx-auto mb-3" />
              <p className="font-display text-lg font-bold text-[#111827]">No documents published yet</p>
              <p className="text-sm text-[#6B7280] mt-1">
                Reports, briefs, and PDF publications appear here with CSV/PDF exports available in the Reports section.
              </p>
              <Link
                to="/documents"
                className="mt-5 inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#111827] text-white text-xs font-semibold hover:bg-[#3156A6] transition-colors"
              >
                Open Reports &amp; Exports
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {publishedReports.slice(0, 6).map((doc) => {
                const cleanUrl = safeUrl(doc.fileUrl);
                return (
                  <div
                    key={doc.id}
                    className="card-ig-hover bg-white border border-[#E5E7EB] rounded-3xl p-6 flex flex-col justify-between"
                  >
                    <div>
                      <div className="w-11 h-11 rounded-2xl ig-gradient-soft flex items-center justify-center mb-4">
                        <FileText className="w-5 h-5 text-[#3156A6]" />
                      </div>
                      <p className="text-[11px] font-bold uppercase tracking-wider text-[#C6A46A] mb-1.5">
                        {doc.reportType} · {doc.periodLabel || formatDate(doc.publishedAt || doc.createdAt)}
                      </p>
                      <h3 className="font-display text-lg font-bold text-[#111827] leading-snug mb-2">
                        {doc.title}
                      </h3>
                      <p className="text-sm text-[#6B7280] line-clamp-3 leading-relaxed">
                        {doc.summary}
                      </p>
                    </div>
                    <div className="mt-5 pt-4 border-t border-[#F1F2F4]">
                      {cleanUrl ? (
                        <a
                          href={cleanUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 text-xs font-bold text-[#3156A6] hover:text-[#8B5CF6] transition-colors"
                        >
                          <Download className="w-3.5 h-3.5" />
                          Download Document
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      ) : (
                        <Link
                          to="/documents"
                          className="inline-flex items-center gap-1.5 text-xs font-bold text-[#111827] hover:text-[#8B5CF6]"
                        >
                          View in Archive <ArrowRight className="w-3.5 h-3.5" />
                        </Link>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* Extra Page Builder Sections (if admin adds banner/rich_text/cta/testimonials/faq) */}
      {extraSections.length > 0 && <SectionRenderer sections={extraSections} />}

      {/* J. FINAL ENGAGEMENT SECTION */}
      <section className="surface-ig-hero text-white relative overflow-hidden py-18 sm:py-24">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-20 left-1/3 w-[420px] h-[420px] rounded-full opacity-25 blur-3xl"
          style={{ background: 'radial-gradient(circle, #8B5CF6 0%, transparent 70%)' }}
        />
        <div className="relative max-w-[900px] mx-auto px-5 sm:px-8 text-center">
          <Reveal>
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#C6A46A] mb-4">
              Engage &amp; Participate
            </p>
            <h2 className="type-display text-white mb-5">
              Every voice across {settings.wardName} shapes what we build next.
            </h2>
            <p className="text-base sm:text-lg text-white/78 max-w-2xl mx-auto leading-relaxed mb-9">
              Share a development suggestion, project observation, or community concern directly with the office of {settings.leaderName}.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3.5">
              <MagneticButton>
                <Link
                  to="/contact"
                  className="inline-flex items-center gap-2 px-8 py-4 rounded-full ig-gradient text-white text-sm font-semibold shadow-ig-glow hover:opacity-95 transition-opacity min-h-[48px] group"
                >
                  Contact the Office
                  <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
                </Link>
              </MagneticButton>
              <Link
                to="/locations"
                className="inline-flex items-center gap-2 px-8 py-4 rounded-full bg-white/10 hover:bg-white/18 border border-white/20 text-white text-sm font-semibold backdrop-blur-md transition-colors min-h-[48px]"
              >
                Explore Esise Ward
              </Link>
            </div>
          </Reveal>
        </div>
      </section>

      {/* Lightbox for Featured Photo Gallery */}
      <AnimatePresence>
        {activeLightboxPhoto && lightboxIdx !== null && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            role="dialog"
            aria-modal="true"
            aria-label="Featured photo viewer"
            className="fixed inset-0 z-[140] bg-[#111827]/92 backdrop-blur-xl flex items-center justify-center p-3 sm:p-6"
            onClick={() => setLightboxIdx(null)}
          >
            <button
              type="button"
              onClick={() => setLightboxIdx(null)}
              className="absolute top-4 right-4 z-10 w-11 h-11 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center"
              aria-label="Close photo viewer"
            >
              <X className="w-5 h-5" />
            </button>
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              transition={{ duration: 0.22, ease: EASE_PREMIUM }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-5xl bg-white rounded-3xl overflow-hidden shadow-apple-dark grid grid-cols-1 md:grid-cols-12"
            >
              <div className="md:col-span-8 relative bg-[#111827] flex items-center justify-center min-h-[280px] max-h-[76vh]">
                <img
                  src={safeUrl(activeLightboxPhoto.url)}
                  alt={activeLightboxPhoto.altText || activeLightboxPhoto.title}
                  className="max-h-[76vh] w-full object-contain"
                  referrerPolicy="no-referrer"
                />
                {previewPhotos.length > 1 && (
                  <>
                    <button
                      type="button"
                      onClick={() => setLightboxIdx((lightboxIdx - 1 + previewPhotos.length) % previewPhotos.length)}
                      className="absolute left-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-black/55 hover:bg-black/80 text-white flex items-center justify-center"
                      aria-label="Previous photo"
                    >
                      <ChevronLeft className="w-5 h-5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setLightboxIdx((lightboxIdx + 1) % previewPhotos.length)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-black/55 hover:bg-black/80 text-white flex items-center justify-center"
                      aria-label="Next photo"
                    >
                      <ChevronRight className="w-5 h-5" />
                    </button>
                  </>
                )}
              </div>
              <div className="md:col-span-4 p-6 flex flex-col justify-between">
                <div>
                  <p className="text-xs font-mono-data font-bold text-[#8B5CF6] mb-2">
                    {lightboxIdx + 1} / {previewPhotos.length}
                  </p>
                  <h3 className="font-display text-xl font-bold text-[#111827] mb-2">
                    {activeLightboxPhoto.title}
                  </h3>
                  {activeLightboxPhoto.caption && (
                    <p className="text-sm text-[#6B7280] leading-relaxed">{activeLightboxPhoto.caption}</p>
                  )}
                </div>
                <div className="pt-4 mt-6 border-t border-[#E5E7EB] flex items-center justify-between text-xs text-[#6B7280]">
                  <span>{locationNameBySlug(activeLightboxPhoto.locationSlug)}</span>
                  <Link
                    to="/gallery"
                    onClick={() => setLightboxIdx(null)}
                    className="font-semibold text-[#3156A6] hover:text-[#8B5CF6]"
                  >
                    Full Gallery &rarr;
                  </Link>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
