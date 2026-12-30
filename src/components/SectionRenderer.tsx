import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowRight,
  Calendar,
  ChevronDown,
  FileText,
  FolderKanban,
  MapPin,
  MessageSquarePlus,
  Newspaper,
  Pin,
  Quote,
} from 'lucide-react';
import { EDITORIAL_ASSETS } from '../lib/assets';
import { EsiseWardMap } from './EsiseWardMap';
import { ImageWithFallback } from './ImageWithFallback';
import {
  AnimatedCounter,
  EASE_PREMIUM,
  HoverCard,
  Reveal,
  StaggerGrid,
  StaggerItem,
} from './MotionPrimitives';
import { isArticlePubliclyVisible, usePortal } from '../contexts/PortalContext';
import {
  OWNERSHIP_LABELS,
  STATUS_LABELS,
  type PageSection,
  type PageSectionBackground,
} from '../lib/types';
import { formatDate, statusBadgeClass } from '../lib/utils';

function bgClasses(bg?: PageSectionBackground) {
  switch (bg) {
    case 'navy':
      return {
        wrap: 'bg-[#071B63] text-white border-[#0F2B8A]',
        kicker: 'text-[#F5B0D6]',
        heading: 'text-white',
        sub: 'text-[#D6E0FA]',
        muted: 'text-[#9DB2E6]',
        link: 'text-[#FFFFFF] hover:text-[#F5B0D6]',
      };
    case 'brand_gradient':
      return {
        wrap: 'bg-brand-gradient text-white border-transparent',
        kicker: 'text-white/85',
        heading: 'text-white',
        sub: 'text-white/90',
        muted: 'text-white/75',
        link: 'text-white hover:underline',
      };
    case 'accent_gradient':
      return {
        wrap: 'bg-accent-gradient text-white border-transparent',
        kicker: 'text-white/85',
        heading: 'text-white',
        sub: 'text-white/90',
        muted: 'text-white/75',
        link: 'text-white hover:underline',
      };
    case 'light':
      return {
        wrap: 'bg-[#F5F7FC] text-[#17213A] border-[#E4E9F2]',
        kicker: 'text-[#E6007E]',
        heading: 'text-[#071B63]',
        sub: 'text-[#68738A]',
        muted: 'text-[#68738A]',
        link: 'text-[#1554C7] hover:text-[#071B63]',
      };
    case 'image':
      return {
        wrap: 'bg-[#041142] text-white border-[#0F2B8A]',
        kicker: 'text-[#F5B0D6]',
        heading: 'text-white',
        sub: 'text-[#D6E0FA]',
        muted: 'text-[#9DB2E6]',
        link: 'text-white hover:text-[#F5B0D6]',
      };
    case 'white':
    default:
      return {
        wrap: 'bg-white text-[#17213A] border-[#E4E9F2]',
        kicker: 'text-[#E6007E]',
        heading: 'text-[#071B63]',
        sub: 'text-[#68738A]',
        muted: 'text-[#68738A]',
        link: 'text-[#1554C7] hover:text-[#071B63]',
      };
  }
}

function FaqAccordion({ section }: { section: PageSection }) {
  const { settings } = usePortal();
  const [openId, setOpenId] = useState<string | null>(settings.faqs?.[0]?.id || null);
  const style = bgClasses(section.background);
  const faqs = settings.faqs || [];

  return (
    <section className={`border-b py-16 md:py-20 ${style.wrap}`}>
      <div className="mx-auto max-w-4xl px-5 md:px-8">
        <Reveal>
          <div className={section.align === 'center' ? 'text-center' : ''}>
            {section.kicker && (
              <p className={`text-[11px] uppercase tracking-[0.22em] font-semibold ${style.kicker}`}>
                {section.kicker}
              </p>
            )}
            <h2 className={`mt-1.5 font-serif text-3xl md:text-4xl font-semibold ${style.heading}`}>
              {section.heading || 'Frequently Asked Questions'}
            </h2>
            {section.subheading && (
              <p className={`mt-3 text-sm leading-relaxed ${style.sub}`}>{section.subheading}</p>
            )}
          </div>
        </Reveal>

        {faqs.length === 0 ? (
          <div className="mt-8 rounded-[2px] border border-dashed border-[#E4E9F2] bg-[#F5F7FC]/60 p-8 text-center text-sm text-[#68738A]">
            No FAQs published yet. Administrators can add verified questions and answers in Website CMS settings.
          </div>
        ) : (
          <div className="mt-8 divide-y divide-[#E4E9F2] rounded-[2px] border border-[#E4E9F2] bg-white text-[#17213A]">
            {faqs.map((faq) => {
              const isOpen = openId === faq.id;
              return (
                <div key={faq.id}>
                  <button
                    type="button"
                    onClick={() => setOpenId(isOpen ? null : faq.id)}
                    className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left hover:bg-[#F5F7FC] transition-colors"
                  >
                    <span className="font-medium text-sm text-[#071B63]">{faq.question}</span>
                    <ChevronDown
                      className={`h-4 w-4 shrink-0 text-[#68738A] transition-transform duration-200 ${
                        isOpen ? 'rotate-180 text-[#1554C7]' : ''
                      }`}
                    />
                  </button>
                  <AnimatePresence initial={false}>
                    {isOpen && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.22, ease: EASE_PREMIUM }}
                        className="overflow-hidden"
                      >
                        <div className="border-t border-[#E4E9F2] bg-[#F5F7FC]/40 px-5 py-4 text-sm leading-relaxed text-[#68738A]">
                          {faq.answer}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}

interface SectionRendererProps {
  sections: PageSection[];
  previewMode?: boolean;
  onSelectSection?: (sectionId: string) => void;
  selectedSectionId?: string | null;
}

export const SectionRenderer: React.FC<SectionRendererProps> = ({
  sections,
  previewMode = false,
  onSelectSection,
  selectedSectionId,
}) => {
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
  } = usePortal();

  const publishedProjects = useMemo(
    () => projects.filter((p) => p.isPublished),
    [projects]
  );
  const publishedNews = useMemo(
    () =>
      newsArticles
        .filter((n) => isArticlePubliclyVisible(n))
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
  const publishedActivities = useMemo(
    () => activities.filter((a) => a.isPublished),
    [activities]
  );
  const publishedPhotos = useMemo(
    () => mediaItems.filter((m) => m.isPublished && m.mediaType === 'photo'),
    [mediaItems]
  );
  const publishedReports = useMemo(
    () => reports.filter((r) => r.isPublished),
    [reports]
  );

  const visibleSections = previewMode
    ? sections.filter((s) => s.visible)
    : sections.filter((s) => s.visible);

  const wrapPreview = (section: PageSection, node: React.ReactNode) => {
    if (!previewMode) return <React.Fragment key={section.id}>{node}</React.Fragment>;
    const active = selectedSectionId === section.id;
    return (
      <div
        key={section.id}
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          onSelectSection?.(section.id);
        }}
        className={`relative cursor-pointer transition-all ${
          active
            ? 'ring-2 ring-inset ring-[#E6007E]'
            : 'hover:ring-2 hover:ring-inset hover:ring-[#1554C7]/60'
        }`}
      >
        <div className="pointer-events-none">{node}</div>
        <span
          className={`absolute left-2 top-2 z-30 rounded-[2px] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-white ${
            active ? 'bg-[#E6007E]' : 'bg-[#071B63]/85'
          }`}
        >
          {section.type.replace(/_/g, ' ')}
        </span>
      </div>
    );
  };

  return (
    <div>
      {visibleSections.map((section) => {
        const style = bgClasses(section.background);

        if (section.type === 'hero') {
          const heroImg = section.imageUrl || settings.heroImageUrl || EDITORIAL_ASSETS.heroHighlands;
          const primaryLabel = section.ctaLabel || settings.heroPrimaryCtaLabel || 'Explore Esise Ward Map';
          const primaryUrl = section.ctaUrl || settings.heroPrimaryCtaUrl || '/esise-ward';
          const secondaryLabel =
            section.secondaryCtaLabel || settings.heroSecondaryCtaLabel || 'Development Agenda';
          const secondaryUrl =
            section.secondaryCtaUrl || settings.heroSecondaryCtaUrl || '/development-agenda';

          return wrapPreview(
            section,
            <section className="relative bg-[#041142] text-white overflow-hidden">
              <motion.div
                initial={previewMode ? false : { scale: 1.04 }}
                animate={{ scale: 1 }}
                transition={{ duration: 1.1, ease: EASE_PREMIUM }}
                className="absolute inset-0"
              >
                <ImageWithFallback
                  src={heroImg}
                  alt="Highlands landscape in Borabu Constituency, Nyamira County"
                  className="h-full w-full object-cover object-center opacity-50"
                />
                <div className="absolute inset-0 bg-gradient-to-r from-[#041142]/95 via-[#071B63]/85 to-[#7025D6]/35" />
                <motion.div
                  animate={
                    previewMode
                      ? undefined
                      : { x: [0, 18, 0], y: [0, -12, 0] }
                  }
                  transition={{ duration: 14, repeat: Infinity, ease: 'easeInOut' }}
                  className="pointer-events-none absolute -right-24 top-12 h-72 w-72 rounded-full bg-[#E6007E]/18 blur-3xl"
                />
                <motion.div
                  animate={
                    previewMode
                      ? undefined
                      : { x: [0, -16, 0], y: [0, 14, 0] }
                  }
                  transition={{ duration: 18, repeat: Infinity, ease: 'easeInOut' }}
                  className="pointer-events-none absolute left-1/3 -bottom-24 h-80 w-80 rounded-full bg-[#1554C7]/25 blur-3xl"
                />
              </motion.div>

              <div className="relative mx-auto max-w-7xl px-5 md:px-8 py-20 md:py-28 lg:py-32">
                <div className={`max-w-3xl ${section.align === 'center' ? 'mx-auto text-center' : ''}`}>
                  <motion.div
                    initial={previewMode ? false : { opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.5, ease: EASE_PREMIUM }}
                    className={`flex items-center gap-3 text-[11px] uppercase tracking-[0.24em] text-[#F5B0D6] font-semibold ${
                      section.align === 'center' ? 'justify-center' : ''
                    }`}
                  >
                    <span className="h-[2px] w-8 bg-accent-gradient" />
                    <span>{section.kicker || `Official Leadership Portfolio · ${settings.wardName}`}</span>
                  </motion.div>

                  <motion.h1
                    initial={previewMode ? false : { opacity: 0, y: 16 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.65, delay: 0.08, ease: EASE_PREMIUM }}
                    className="mt-4 font-serif text-4xl sm:text-5xl lg:text-6xl font-semibold tracking-tight leading-[1.06] text-white"
                  >
                    {section.heading || settings.leaderName}
                  </motion.h1>

                  <motion.p
                    initial={previewMode ? false : { opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.55, delay: 0.16, ease: EASE_PREMIUM }}
                    className="mt-2.5 text-base sm:text-lg text-[#D6E0FA] font-medium"
                  >
                    {settings.position} · {settings.constituency}, {settings.county}
                  </motion.p>

                  <motion.p
                    initial={previewMode ? false : { opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.55, delay: 0.24, ease: EASE_PREMIUM }}
                    className="mt-5 text-[15px] leading-relaxed text-[#E4E9F2] max-w-2xl"
                  >
                    {section.subheading || settings.tagline}
                  </motion.p>

                  <motion.div
                    initial={previewMode ? false : { opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.55, delay: 0.32, ease: EASE_PREMIUM }}
                    className={`mt-8 flex flex-wrap gap-3 ${
                      section.align === 'center' ? 'justify-center' : ''
                    }`}
                  >
                    <Link
                      to={primaryUrl}
                      className="inline-flex items-center gap-2 bg-accent-gradient text-white px-5 py-3 text-xs font-semibold uppercase tracking-[0.14em] hover:opacity-95 transition-opacity rounded-[2px] shadow-sm"
                    >
                      <MapPin className="h-4 w-4" />
                      {primaryLabel}
                    </Link>
                    <Link
                      to={secondaryUrl}
                      className="inline-flex items-center gap-2 border border-white/40 bg-[#071B63]/40 text-white px-5 py-3 text-xs font-semibold uppercase tracking-[0.14em] hover:bg-white/15 transition-colors rounded-[2px]"
                    >
                      {secondaryLabel}
                      <ArrowRight className="h-4 w-4" />
                    </Link>
                  </motion.div>
                </div>
              </div>
            </section>
          );
        }

        if (section.type === 'stats') {
          const items = [
            { label: 'Locations', value: locations.length, sub: 'Mecheo · Ekerubo · Esise' },
            { label: 'Sub-locations', value: subLocations.length, sub: 'Initial hierarchy' },
            { label: 'Polling Centres', value: pollingCentres.length, sub: 'Imported directory' },
            { label: 'Published Projects', value: publishedProjects.length, sub: 'Verified in database' },
            { label: 'News Articles', value: publishedNews.length, sub: 'Location-linked' },
            { label: 'Activities', value: publishedActivities.length, sub: 'Community register' },
          ];
          return wrapPreview(
            section,
            <section className={`border-b ${style.wrap}`}>
              <div className="mx-auto max-w-7xl px-5 md:px-8">
                <StaggerGrid className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 divide-y sm:divide-y-0 sm:divide-x divide-[#E4E9F2]">
                  {items.map((item) => (
                    <StaggerItem key={item.label} className="py-6 px-4 text-center sm:text-left">
                      <p className="font-mono-data text-3xl font-medium text-[#071B63] tabular-nums">
                        {previewMode ? item.value : <AnimatedCounter value={item.value} />}
                      </p>
                      <p className="mt-1 text-xs font-semibold uppercase tracking-[0.14em] text-[#1554C7]">
                        {item.label}
                      </p>
                      <p className="mt-0.5 text-[11px] text-[#68738A]">{item.sub}</p>
                    </StaggerItem>
                  ))}
                </StaggerGrid>
              </div>
            </section>
          );
        }

        if (section.type === 'bio') {
          return wrapPreview(
            section,
            <section className={`border-b py-16 md:py-20 ${style.wrap}`}>
              <div className="mx-auto max-w-7xl px-5 md:px-8">
                <Reveal>
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-start">
                    <div className="lg:col-span-4">
                      <div className="overflow-hidden border border-[#E4E9F2] bg-white rounded-[2px]">
                        <ImageWithFallback
                          src={settings.portraitUrl || EDITORIAL_ASSETS.communityCivicHall}
                          alt={settings.leaderName}
                          className="aspect-[4/5] w-full object-cover"
                        />
                        <div className="p-4 border-t border-[#E4E9F2] bg-white">
                          <p className="font-serif text-xl text-[#071B63] leading-snug">
                            {settings.leaderName}
                          </p>
                          <p className="text-xs text-[#68738A] mt-0.5">{settings.position}</p>
                          {!settings.portraitUrl && (
                            <p className="text-[11px] text-[#68738A] mt-2 italic">
                              Official portrait can be uploaded via the Website CMS.
                            </p>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="lg:col-span-8 space-y-6">
                      <div>
                        <p className={`text-[11px] uppercase tracking-[0.22em] font-semibold ${style.kicker}`}>
                          {section.kicker || 'Leadership Mandate'}
                        </p>
                        <h2 className={`mt-2 font-serif text-3xl md:text-4xl font-semibold ${style.heading}`}>
                          {section.heading || `About ${settings.leaderName}`}
                        </h2>
                        <p className={`mt-4 text-[15px] leading-relaxed ${style.sub}`}>
                          {section.body || settings.biography}
                        </p>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-4 border-t border-[#E4E9F2]">
                        <div>
                          <h3 className={`text-xs uppercase tracking-[0.18em] font-semibold ${style.kicker}`}>
                            Vision
                          </h3>
                          <p className={`mt-2 text-sm leading-relaxed ${style.sub}`}>{settings.vision}</p>
                        </div>
                        <div>
                          <h3 className={`text-xs uppercase tracking-[0.18em] font-semibold ${style.kicker}`}>
                            Mission
                          </h3>
                          <p className={`mt-2 text-sm leading-relaxed ${style.sub}`}>{settings.mission}</p>
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-3 pt-2">
                        <Link
                          to={section.ctaUrl || '/about'}
                          className={`inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.16em] ${style.link}`}
                        >
                          {section.ctaLabel || 'Full Biography'} <ArrowRight className="h-3.5 w-3.5" />
                        </Link>
                        <Link
                          to={section.secondaryCtaUrl || '/leadership-journey'}
                          className={`inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.16em] ${style.link}`}
                        >
                          {section.secondaryCtaLabel || 'Leadership Journey'} <ArrowRight className="h-3.5 w-3.5" />
                        </Link>
                      </div>
                    </div>
                  </div>
                </Reveal>
              </div>
            </section>
          );
        }

        if (section.type === 'map') {
          return wrapPreview(
            section,
            <section className={`border-b py-16 md:py-20 ${style.wrap}`}>
              <div className="mx-auto max-w-7xl px-5 md:px-8">
                <Reveal>
                  <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
                    <div>
                      <p className={`text-[11px] uppercase tracking-[0.22em] font-semibold ${style.kicker}`}>
                        {section.kicker || 'Geographical Architecture'}
                      </p>
                      <h2 className={`mt-1.5 font-serif text-3xl md:text-4xl font-semibold ${style.heading}`}>
                        {section.heading || 'Explore Esise Ward by Location'}
                      </h2>
                      <p className={`mt-2 text-sm max-w-2xl ${style.sub}`}>
                        {section.subheading ||
                          'Every project, news report, community activity, and photograph published on this platform is anchored to Mecheo, Ekerubo, or Esise Location.'}
                      </p>
                    </div>
                    <Link
                      to={section.ctaUrl || '/esise-ward'}
                      className={`inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.16em] shrink-0 ${style.link}`}
                    >
                      {section.ctaLabel || 'Full Ward Directory'} <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </Reveal>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
                  <div className="lg:col-span-7">
                    <EsiseWardMap heightClass="h-[420px]" />
                  </div>
                  <StaggerGrid className="lg:col-span-5 flex flex-col gap-4">
                    {locations.map((loc) => {
                      const locSubs = subLocations.filter((s) => s.locationSlug === loc.slug);
                      const locProjects = publishedProjects.filter((p) => p.locationSlug === loc.slug).length;
                      const locNews = publishedNews.filter(
                        (n) => n.primaryLocationSlug === loc.slug || (n.locationSlugs || []).includes(loc.slug)
                      ).length;
                      const locActs = publishedActivities.filter((a) => a.locationSlug === loc.slug).length;

                      return (
                        <StaggerItem key={loc.id}>
                          <HoverCard>
                            <Link
                              to={`/esise-ward/${loc.slug}`}
                              className="group flex gap-4 border border-[#E4E9F2] bg-white p-3.5 rounded-[2px] hover:border-[#1554C7] transition-colors"
                            >
                              <div className="h-24 w-24 shrink-0 overflow-hidden bg-[#F5F7FC] rounded-[2px]">
                                <ImageWithFallback
                                  src={loc.imageUrl || EDITORIAL_ASSETS.locationEsise}
                                  alt={loc.name}
                                  className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-300"
                                />
                              </div>
                              <div className="flex-1 min-w-0">
                                <div className="flex items-start justify-between gap-2">
                                  <h3 className="font-serif text-xl text-[#071B63] leading-tight group-hover:text-[#1554C7]">
                                    {loc.name}
                                  </h3>
                                  <ArrowRight className="h-4 w-4 text-[#68738A] shrink-0 group-hover:text-[#1554C7] group-hover:translate-x-0.5 transition-all" />
                                </div>
                                <p className="text-[11px] text-[#68738A] mt-1">
                                  {locSubs.map((s) => s.name.replace(' Sub-location', '')).join(' · ') ||
                                    'Sub-locations pending'}
                                </p>
                                <div className="mt-2.5 flex flex-wrap gap-x-3 gap-y-1 text-[11px] font-mono-data text-[#17213A]">
                                  <span>{locProjects} Projects</span>
                                  <span>{locNews} News</span>
                                  <span>{locActs} Activities</span>
                                </div>
                              </div>
                            </Link>
                          </HoverCard>
                        </StaggerItem>
                      );
                    })}
                  </StaggerGrid>
                </div>
              </div>
            </section>
          );
        }

        if (section.type === 'projects') {
          return wrapPreview(
            section,
            <section className={`border-b py-16 md:py-20 ${style.wrap}`}>
              <div className="mx-auto max-w-7xl px-5 md:px-8">
                <Reveal>
                  <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
                    <div>
                      <p className={`text-[11px] uppercase tracking-[0.22em] font-semibold ${style.kicker}`}>
                        {section.kicker || 'Development Tracking'}
                      </p>
                      <h2 className={`mt-1.5 font-serif text-3xl md:text-4xl font-semibold ${style.heading}`}>
                        {section.heading || 'Verified Projects & Initiatives'}
                      </h2>
                    </div>
                    <Link
                      to={section.ctaUrl || '/projects'}
                      className={`inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.16em] ${style.link}`}
                    >
                      {section.ctaLabel || 'View All Projects'} <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </Reveal>

                {publishedProjects.length === 0 ? (
                  <div className="border border-dashed border-[#E4E9F2] bg-white p-10 text-center rounded-[2px]">
                    <FolderKanban className="mx-auto h-8 w-8 text-[#68738A]" />
                    <h3 className="mt-3 font-serif text-2xl text-[#071B63]">No Published Projects Yet</h3>
                    <p className="mt-2 text-sm text-[#68738A] max-w-xl mx-auto">
                      This portal does not display fabricated or placeholder projects. Administrators can log
                      verified initiatives with clear ownership attribution, location links, and supporting documentation.
                    </p>
                  </div>
                ) : (
                  <StaggerGrid className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {publishedProjects.slice(0, 6).map((proj) => (
                      <StaggerItem key={proj.id}>
                        <HoverCard className="h-full">
                          <Link
                            to={`/projects/${proj.id}`}
                            className="group flex h-full flex-col border border-[#E4E9F2] bg-white rounded-[2px] overflow-hidden hover:border-[#1554C7] transition-colors"
                          >
                            <div className="aspect-[16/10] bg-[#F5F7FC] overflow-hidden">
                              <ImageWithFallback
                                src={proj.coverImageUrl || EDITORIAL_ASSETS.communityCivicHall}
                                alt={proj.title}
                                className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-300"
                              />
                            </div>
                            <div className="p-5 flex-1 flex flex-col">
                              <div className="flex items-center justify-between gap-2 text-[11px]">
                                <span className={`px-2 py-0.5 rounded-[2px] font-semibold uppercase tracking-wider ${statusBadgeClass(proj.status)}`}>
                                  {STATUS_LABELS[proj.status]}
                                </span>
                                <span className="font-mono-data text-[#68738A]">{proj.refNumber}</span>
                              </div>
                              <h3 className="mt-3 font-serif text-xl text-[#071B63] leading-snug group-hover:text-[#1554C7]">
                                {proj.title}
                              </h3>
                              <p className="mt-2 text-xs text-[#68738A] line-clamp-2 flex-1">
                                {proj.description}
                              </p>
                              <div className="mt-4 pt-3 border-t border-[#E4E9F2] flex items-center justify-between text-[11px] text-[#68738A]">
                                <span className="inline-flex items-center gap-1">
                                  <MapPin className="h-3.5 w-3.5 text-[#1554C7]" />
                                  {locationNameBySlug(proj.locationSlug)}
                                </span>
                                <span className="truncate max-w-[140px]">
                                  {OWNERSHIP_LABELS[proj.ownershipType]}
                                </span>
                              </div>
                            </div>
                          </Link>
                        </HoverCard>
                      </StaggerItem>
                    ))}
                  </StaggerGrid>
                )}
              </div>
            </section>
          );
        }

        if (section.type === 'news_activities') {
          return wrapPreview(
            section,
            <section className={`border-b py-16 md:py-20 ${style.wrap}`}>
              <div className="mx-auto max-w-7xl px-5 md:px-8 grid grid-cols-1 lg:grid-cols-12 gap-12">
                <Reveal className="lg:col-span-7">
                  <div className="flex items-end justify-between gap-4 mb-6 pb-3 border-b border-[#E4E9F2]">
                    <div>
                      <p className={`text-[11px] uppercase tracking-[0.22em] font-semibold ${style.kicker}`}>
                        {section.kicker || 'Digital Newsroom'}
                      </p>
                      <h2 className={`mt-1 font-serif text-3xl font-semibold ${style.heading}`}>
                        {section.heading || 'Latest News & Announcements'}
                      </h2>
                    </div>
                    <Link
                      to="/news"
                      className={`text-xs font-semibold uppercase tracking-[0.14em] shrink-0 ${style.link}`}
                    >
                      All News
                    </Link>
                  </div>

                  {publishedNews.length === 0 ? (
                    <div className="border border-dashed border-[#E4E9F2] bg-[#F5F7FC]/60 p-8 text-center rounded-[2px]">
                      <Newspaper className="mx-auto h-7 w-7 text-[#68738A]" />
                      <p className="mt-2 font-serif text-xl text-[#071B63]">Newsroom Ready</p>
                      <p className="mt-1 text-xs text-[#68738A]">
                        Verified articles, captions, videos, and announcements published via the Publishing Studio will appear here.
                      </p>
                    </div>
                  ) : (
                    <div className="divide-y divide-[#E4E9F2]">
                      {publishedNews.slice(0, 4).map((article) => (
                        <article key={article.id} className="py-5 first:pt-0">
                          <Link
                            to={`/news/${article.slug}`}
                            className="group grid grid-cols-1 sm:grid-cols-12 gap-4 items-start"
                          >
                            {article.coverImageUrl && (
                              <div className="sm:col-span-4 aspect-[16/10] bg-[#F5F7FC] overflow-hidden rounded-[2px]">
                                <ImageWithFallback
                                  src={article.coverImageUrl}
                                  alt={article.coverAltText || article.title}
                                  className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-300"
                                />
                              </div>
                            )}
                            <div className={article.coverImageUrl ? 'sm:col-span-8' : 'sm:col-span-12'}>
                              <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#68738A]">
                                {article.isPinned && (
                                  <span className="inline-flex items-center gap-1 rounded-[2px] bg-[#E6007E]/10 px-1.5 py-0.5 font-semibold text-[#E6007E]">
                                    <Pin className="h-3 w-3" /> Pinned
                                  </span>
                                )}
                                <span className="font-semibold uppercase tracking-wider text-[#1554C7]">
                                  {article.category}
                                </span>
                                <span>·</span>
                                <span>{locationNameBySlug(article.primaryLocationSlug)}</span>
                                <span>·</span>
                                <span className="font-mono-data">
                                  {formatDate(article.publishedAt || article.createdAt)}
                                </span>
                              </div>
                              <h3 className="mt-1.5 font-serif text-xl text-[#071B63] leading-snug group-hover:text-[#1554C7]">
                                {article.title}
                              </h3>
                              <p className="mt-1.5 text-xs text-[#68738A] line-clamp-2">
                                {article.summary}
                              </p>
                            </div>
                          </Link>
                        </article>
                      ))}
                    </div>
                  )}
                </Reveal>

                <Reveal delay={0.1} className="lg:col-span-5">
                  <div className="flex items-end justify-between gap-4 mb-6 pb-3 border-b border-[#E4E9F2]">
                    <div>
                      <p className={`text-[11px] uppercase tracking-[0.22em] font-semibold ${style.kicker}`}>
                        Community Register
                      </p>
                      <h2 className={`mt-1 font-serif text-3xl font-semibold ${style.heading}`}>
                        Recent Activities
                      </h2>
                    </div>
                    <Link
                      to="/activities"
                      className={`text-xs font-semibold uppercase tracking-[0.14em] shrink-0 ${style.link}`}
                    >
                      View Register
                    </Link>
                  </div>

                  {publishedActivities.length === 0 ? (
                    <div className="border border-dashed border-[#E4E9F2] bg-[#F5F7FC]/60 p-8 text-center rounded-[2px]">
                      <Calendar className="mx-auto h-7 w-7 text-[#68738A]" />
                      <p className="mt-2 font-serif text-xl text-[#071B63]">Activity Register Open</p>
                      <p className="mt-1 text-xs text-[#68738A]">
                        Public participation forums, school visits, and community meetings recorded in the CMS will be listed chronologically.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {publishedActivities.slice(0, 5).map((act) => (
                        <HoverCard key={act.id} className="border border-[#E4E9F2] bg-[#F5F7FC]/60 p-4 rounded-[2px]">
                          <div className="flex items-center justify-between gap-2 text-[11px] text-[#68738A]">
                            <span className="font-mono-data font-medium text-[#1554C7]">
                              {formatDate(act.activityDate)}
                            </span>
                            <span>{locationNameBySlug(act.locationSlug)}</span>
                          </div>
                          <h3 className="mt-1 font-serif text-lg text-[#071B63] leading-snug">{act.title}</h3>
                          <p className="mt-1 text-xs text-[#68738A] line-clamp-2">{act.description}</p>
                        </HoverCard>
                      ))}
                    </div>
                  )}
                </Reveal>
              </div>
            </section>
          );
        }

        if (section.type === 'priorities') {
          return wrapPreview(
            section,
            <section className={`border-b py-16 md:py-20 ${style.wrap}`}>
              <div className="mx-auto max-w-7xl px-5 md:px-8">
                <Reveal>
                  <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
                    <div>
                      <p className={`text-[11px] uppercase tracking-[0.22em] font-semibold ${style.kicker}`}>
                        {section.kicker || 'Development Agenda'}
                      </p>
                      <h2 className={`mt-1.5 font-serif text-3xl md:text-4xl font-semibold ${style.heading}`}>
                        {section.heading || 'Key Priority Focus Areas'}
                      </h2>
                    </div>
                    <Link
                      to={section.ctaUrl || '/development-agenda'}
                      className={`inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.16em] ${style.link}`}
                    >
                      {section.ctaLabel || 'Read Full Agenda'} <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </Reveal>
                <StaggerGrid className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {(settings.priorities || []).map((item, idx) => (
                    <StaggerItem key={item.id}>
                      <HoverCard
                        className={`h-full border p-6 rounded-[2px] ${
                          section.background === 'navy'
                            ? 'border-[#1554C7]/45 bg-[#041142]/45 hover:border-[#E6007E]/60'
                            : 'border-[#E4E9F2] bg-white hover:border-[#1554C7]'
                        } transition-colors`}
                      >
                        <div className="flex items-center justify-between text-[11px]">
                          <span className={`font-mono-data ${style.kicker}`}>
                            {String(idx + 1).padStart(2, '0')}
                          </span>
                          <span className={`uppercase tracking-[0.16em] ${style.muted}`}>{item.sector}</span>
                        </div>
                        <h3 className={`mt-3 font-serif text-2xl leading-snug ${style.heading}`}>
                          {item.title}
                        </h3>
                        <p className={`mt-2 text-sm leading-relaxed ${style.sub}`}>{item.summary}</p>
                      </HoverCard>
                    </StaggerItem>
                  ))}
                </StaggerGrid>
              </div>
            </section>
          );
        }

        if (section.type === 'gallery') {
          return wrapPreview(
            section,
            <section className={`border-b py-16 md:py-20 ${style.wrap}`}>
              <div className="mx-auto max-w-7xl px-5 md:px-8">
                <Reveal>
                  <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
                    <div>
                      <p className={`text-[11px] uppercase tracking-[0.22em] font-semibold ${style.kicker}`}>
                        {section.kicker || 'Visual Archive'}
                      </p>
                      <h2 className={`mt-1.5 font-serif text-3xl md:text-4xl font-semibold ${style.heading}`}>
                        {section.heading || 'Photographs & Video Gallery'}
                      </h2>
                    </div>
                    <div className="flex gap-5 text-xs font-semibold uppercase tracking-[0.16em]">
                      <Link to={section.ctaUrl || '/photo-gallery'} className={style.link}>
                        {section.ctaLabel || 'All Photos'}
                      </Link>
                      <Link to="/video-gallery" className={style.link}>
                        Videos
                      </Link>
                    </div>
                  </div>
                </Reveal>
                {publishedPhotos.length > 0 ? (
                  <StaggerGrid className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    {publishedPhotos.slice(0, 4).map((photo) => (
                      <StaggerItem key={photo.id}>
                        <Link
                          to="/photo-gallery"
                          className="group block overflow-hidden border border-[#E4E9F2] rounded-[2px]"
                        >
                          <div className="aspect-[4/3] overflow-hidden bg-[#F5F7FC]">
                            <ImageWithFallback
                              src={photo.url}
                              alt={photo.title}
                              className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-300"
                            />
                          </div>
                          <div className="p-3 bg-white">
                            <p className="text-xs font-medium text-[#071B63] truncate">{photo.title}</p>
                            <p className="text-[11px] text-[#68738A] mt-0.5">
                              {locationNameBySlug(photo.locationSlug)}
                            </p>
                          </div>
                        </Link>
                      </StaggerItem>
                    ))}
                  </StaggerGrid>
                ) : (
                  <StaggerGrid className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    {[
                      { src: EDITORIAL_ASSETS.heroHighlands, label: 'Borabu Highlands Overview' },
                      { src: EDITORIAL_ASSETS.locationMecheo, label: 'Mecheo Location Reference' },
                      { src: EDITORIAL_ASSETS.locationEkerubo, label: 'Ekerubo Location Reference' },
                      { src: EDITORIAL_ASSETS.locationEsise, label: 'Esise Location Reference' },
                    ].map((ref) => (
                      <StaggerItem key={ref.label}>
                        <div className="overflow-hidden border border-[#E4E9F2] rounded-[2px] bg-white">
                          <div className="aspect-[4/3] overflow-hidden">
                            <ImageWithFallback
                              src={ref.src}
                              alt={ref.label}
                              className="h-full w-full object-cover"
                            />
                          </div>
                          <div className="p-3">
                            <p className="text-xs font-medium text-[#071B63] truncate">{ref.label}</p>
                            <p className="text-[11px] text-[#68738A]">Representative highland imagery</p>
                          </div>
                        </div>
                      </StaggerItem>
                    ))}
                  </StaggerGrid>
                )}
              </div>
            </section>
          );
        }

        if (section.type === 'reports_contact') {
          return wrapPreview(
            section,
            <section className={`py-16 md:py-20 ${style.wrap}`}>
              <div className="mx-auto max-w-7xl px-5 md:px-8 grid grid-cols-1 md:grid-cols-2 gap-8">
                <Reveal>
                  <HoverCard className="h-full border border-[#E4E9F2] bg-white p-7 rounded-[2px] flex flex-col">
                    <FileText className="h-7 w-7 text-[#1554C7]" />
                    <h3 className="mt-4 font-serif text-2xl text-[#071B63]">
                      Reports & Public Accountability
                    </h3>
                    <p className="mt-2 text-sm text-[#68738A] leading-relaxed flex-1">
                      Access database-driven location summaries, project status breakdowns, downloadable PDF
                      reports, and official publications ({publishedReports.length} published documents).
                    </p>
                    <Link
                      to="/reports"
                      className="mt-6 inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.16em] text-[#1554C7] hover:text-[#071B63]"
                    >
                      Open Reports Center <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </HoverCard>
                </Reveal>
                <Reveal delay={0.08}>
                  <HoverCard className="h-full border border-[#071B63] bg-navy-gradient text-white p-7 rounded-[2px] flex flex-col">
                    <MessageSquarePlus className="h-7 w-7 text-[#F5B0D6]" />
                    <h3 className="mt-4 font-serif text-2xl text-white">
                      Share Community Ideas & Concerns
                    </h3>
                    <p className="mt-2 text-sm text-[#D6E0FA] leading-relaxed flex-1">
                      Residents across Mecheo, Ekerubo, and Esise locations can submit observations,
                      suggestions, or concerns directly to the office. Submissions remain strictly private to
                      authorized administrators.
                    </p>
                    <Link
                      to="/contact"
                      className="mt-6 inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.16em] text-[#F5B0D6] hover:text-white"
                    >
                      Submit Feedback <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </HoverCard>
                </Reveal>
              </div>
            </section>
          );
        }

        if (section.type === 'banner' || section.type === 'cta') {
          return wrapPreview(
            section,
            <section
              className={`relative border-b py-14 md:py-20 overflow-hidden ${style.wrap}`}
            >
              {section.background === 'image' && section.imageUrl && (
                <>
                  <ImageWithFallback
                    src={section.imageUrl}
                    alt={section.heading || 'Banner'}
                    className="absolute inset-0 h-full w-full object-cover opacity-35"
                  />
                  <div className="absolute inset-0 bg-[#041142]/75" />
                </>
              )}
              <div className={`relative mx-auto max-w-5xl px-5 md:px-8 ${section.align === 'center' ? 'text-center' : ''}`}>
                <Reveal>
                  {section.kicker && (
                    <p className={`text-[11px] uppercase tracking-[0.22em] font-semibold ${style.kicker}`}>
                      {section.kicker}
                    </p>
                  )}
                  <h2 className={`mt-2 font-serif text-3xl md:text-4xl font-semibold ${style.heading}`}>
                    {section.heading || 'Section Heading'}
                  </h2>
                  {(section.subheading || section.body) && (
                    <p className={`mt-3 text-sm md:text-base leading-relaxed max-w-2xl ${section.align === 'center' ? 'mx-auto' : ''} ${style.sub}`}>
                      {section.subheading || section.body}
                    </p>
                  )}
                  {(section.ctaLabel || section.secondaryCtaLabel) && (
                    <div className={`mt-7 flex flex-wrap gap-3 ${section.align === 'center' ? 'justify-center' : ''}`}>
                      {section.ctaLabel && (
                        <Link
                          to={section.ctaUrl || '/contact'}
                          className={`inline-flex items-center gap-2 rounded-[2px] px-5 py-2.5 text-xs font-semibold uppercase tracking-[0.14em] transition-opacity hover:opacity-90 ${
                            section.background === 'white' || section.background === 'light'
                              ? 'bg-[#1554C7] text-white'
                              : 'bg-white text-[#071B63]'
                          }`}
                        >
                          {section.ctaLabel} <ArrowRight className="h-3.5 w-3.5" />
                        </Link>
                      )}
                      {section.secondaryCtaLabel && (
                        <Link
                          to={section.secondaryCtaUrl || '/esise-ward'}
                          className={`inline-flex items-center gap-2 rounded-[2px] border px-5 py-2.5 text-xs font-semibold uppercase tracking-[0.14em] ${
                            section.background === 'white' || section.background === 'light'
                              ? 'border-[#E4E9F2] text-[#071B63] hover:bg-[#F5F7FC]'
                              : 'border-white/40 text-white hover:bg-white/10'
                          }`}
                        >
                          {section.secondaryCtaLabel}
                        </Link>
                      )}
                    </div>
                  )}
                </Reveal>
              </div>
            </section>
          );
        }

        if (section.type === 'rich_text') {
          return wrapPreview(
            section,
            <section className={`border-b py-14 md:py-18 ${style.wrap}`}>
              <div className={`mx-auto max-w-4xl px-5 md:px-8 ${section.align === 'center' ? 'text-center' : ''}`}>
                <Reveal>
                  {section.kicker && (
                    <p className={`text-[11px] uppercase tracking-[0.22em] font-semibold ${style.kicker}`}>
                      {section.kicker}
                    </p>
                  )}
                  <h2 className={`mt-2 font-serif text-3xl md:text-4xl font-semibold ${style.heading}`}>
                    {section.heading || 'Information Block'}
                  </h2>
                  {section.subheading && (
                    <p className={`mt-2 text-base font-medium ${style.sub}`}>{section.subheading}</p>
                  )}
                  {section.body && (
                    <div className={`mt-5 space-y-3 text-[15px] leading-relaxed whitespace-pre-line ${style.sub}`}>
                      {section.body}
                    </div>
                  )}
                  {section.imageUrl && (
                    <div className="mt-6 overflow-hidden rounded-[2px] border border-[#E4E9F2]">
                      <ImageWithFallback
                        src={section.imageUrl}
                        alt={section.heading || 'Section image'}
                        className="w-full max-h-[420px] object-cover"
                      />
                    </div>
                  )}
                </Reveal>
              </div>
            </section>
          );
        }

        if (section.type === 'faq') {
          return wrapPreview(section, <FaqAccordion section={section} />);
        }

        if (section.type === 'testimonials') {
          const items = settings.testimonials || [];
          return wrapPreview(
            section,
            <section className={`border-b py-16 md:py-20 ${style.wrap}`}>
              <div className="mx-auto max-w-7xl px-5 md:px-8">
                <Reveal>
                  <div className={section.align === 'center' ? 'text-center' : ''}>
                    <p className={`text-[11px] uppercase tracking-[0.22em] font-semibold ${style.kicker}`}>
                      {section.kicker || 'Verified Voices'}
                    </p>
                    <h2 className={`mt-1.5 font-serif text-3xl md:text-4xl font-semibold ${style.heading}`}>
                      {section.heading || 'Community Remarks'}
                    </h2>
                  </div>
                </Reveal>
                {items.length === 0 ? (
                  <div className="mt-8 rounded-[2px] border border-dashed border-[#E4E9F2] bg-[#F5F7FC]/60 p-8 text-center text-sm text-[#68738A]">
                    No verified testimonials have been added yet. Only genuine community quotes may be published via Website CMS settings.
                  </div>
                ) : (
                  <StaggerGrid className="mt-8 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {items.map((t) => (
                      <StaggerItem key={t.id}>
                        <div className="h-full rounded-[2px] border border-[#E4E9F2] bg-white p-6 text-[#17213A]">
                          <Quote className="h-6 w-6 text-[#1554C7]/60" />
                          <p className="mt-3 text-sm leading-relaxed text-[#17213A]">“{t.quote}”</p>
                          <div className="mt-4 pt-3 border-t border-[#E4E9F2]">
                            <p className="font-semibold text-xs text-[#071B63]">{t.author}</p>
                            <p className="text-[11px] text-[#68738A]">{t.role}</p>
                          </div>
                        </div>
                      </StaggerItem>
                    ))}
                  </StaggerGrid>
                )}
              </div>
            </section>
          );
        }

        return null;
      })}
    </div>
  );
};
