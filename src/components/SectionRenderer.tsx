import React, { useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AnimatePresence,
  motion,
  useReducedMotion,
  useScroll,
  useTransform,
} from 'framer-motion';
import {
  ArrowRight,
  ChevronDown,
  ChevronRight,
  FileText,
  FolderKanban,
  MessageSquarePlus,
  Newspaper,
  Pin,
  Quote,
} from 'lucide-react';
import { EDITORIAL_ASSETS, locationFallbackImage } from '../lib/assets';
import { EsiseWardMap } from './EsiseWardMap';
import { ImageWithFallback } from './ImageWithFallback';
import {
  AnimatedCounter,
  EASE_PREMIUM,
  HoverCard,
  ImageMaskReveal,
  MagneticButton,
  ParallaxStage,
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
import { formatDate, safeUrl } from '../lib/utils';

function bgClasses(bg?: PageSectionBackground) {
  switch (bg) {
    case 'navy':
    case 'brand_gradient':
      return {
        wrap: 'surface-midnight text-[#F1F2F4] border-white/10',
        kicker: 'text-[#C6A46A]',
        heading: 'text-white',
        sub: 'text-white/75',
        muted: 'text-white/55',
        link: 'text-[#F5ECD9] hover:text-white',
        card: 'glass-card-dark text-white',
      };
    case 'accent_gradient':
      return {
        wrap: 'surface-royal text-white border-white/10',
        kicker: 'text-[#F5ECD9]',
        heading: 'text-white',
        sub: 'text-white/80',
        muted: 'text-white/60',
        link: 'text-[#F5ECD9] hover:text-white',
        card: 'glass-card-dark text-white',
      };
    case 'image':
      return {
        wrap: 'surface-midnight text-white border-white/10',
        kicker: 'text-[#F5ECD9]',
        heading: 'text-white',
        sub: 'text-white/85',
        muted: 'text-white/60',
        link: 'text-[#F5ECD9] hover:text-white',
        card: 'glass-card-dark text-white',
      };
    case 'light':
      return {
        wrap: 'surface-ivory text-[#111827] border-[#ECE7DC]',
        kicker: 'text-[#9A7B42]',
        heading: 'text-[#111827]',
        sub: 'text-[#5C5852]',
        muted: 'text-[#868077]',
        link: 'text-[#3156A6] hover:text-[#111827]',
        card: 'bg-white border-[#ECE7DC] text-[#111827]',
      };
    case 'white':
    default:
      return {
        wrap: 'bg-white text-[#111827] border-[#E5E7EB]',
        kicker: 'text-[#3156A6]',
        heading: 'text-[#111827]',
        sub: 'text-[#6B7280]',
        muted: 'text-[#9CA3AF]',
        link: 'text-[#3156A6] hover:text-[#111827]',
        card: 'bg-[#F1F2F4] border-[#E5E7EB] text-[#111827]',
      };
  }
}

/* Dedicated Cinematic Hero with scroll-linked parallax & authentic portrait handling */
const CinematicHero: React.FC<{
  section: PageSection;
  previewMode: boolean;
}> = ({ section, previewMode }) => {
  const { settings } = usePortal();
  const heroRef = useRef<HTMLElement | null>(null);
  const prefersReduced = useReducedMotion();
  const { scrollYProgress } = useScroll({
    target: heroRef,
    offset: ['start start', 'end start'],
  });
  const bgY = useTransform(scrollYProgress, [0, 1], ['0%', '14%']);
  const bgScale = useTransform(scrollYProgress, [0, 1], [1, 1.07]);

  const heroImg = section.imageUrl || settings.heroImageUrl || EDITORIAL_ASSETS.heroHighlands;
  const authenticPortrait = safeUrl(settings.portraitUrl);
  const primaryLabel = section.ctaLabel || settings.heroPrimaryCtaLabel || 'Explore Esise Ward';
  const primaryUrl = section.ctaUrl || settings.heroPrimaryCtaUrl || '/esise-ward';
  const secondaryLabel =
    section.secondaryCtaLabel || settings.heroSecondaryCtaLabel || 'Development Agenda';
  const secondaryUrl =
    section.secondaryCtaUrl || settings.heroSecondaryCtaUrl || '/development-agenda';

  return (
    <section
      ref={heroRef}
      className={`relative overflow-hidden surface-midnight text-white flex flex-col justify-center ${
        previewMode ? 'min-h-[540px]' : 'min-h-[calc(100svh-52px)]'
      }`}
    >
      {/* Atmospheric Backdrop with Scroll Parallax */}
      <motion.div
        style={prefersReduced || previewMode ? undefined : { y: bgY, scale: bgScale }}
        className="absolute inset-0 will-change-transform pointer-events-none"
        aria-hidden="true"
      >
        <img
          src={safeUrl(heroImg)}
          alt=""
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover opacity-35"
          loading="eager"
          decoding="sync"
        />
      </motion.div>

      {/* Controlled Midnight Navy Key-Lighting Scrims */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(ellipse 68% 60% at 76% 42%, rgba(15, 58, 142, 0.34) 0%, rgba(5, 14, 30, 0.15) 55%, rgba(5, 14, 30, 0.92) 100%), linear-gradient(180deg, rgba(5, 14, 30, 0.72) 0%, rgba(5, 14, 30, 0.38) 46%, rgba(5, 14, 30, 0.94) 100%)',
        }}
        aria-hidden="true"
      />

      {/* Main Composition */}
      <div className="relative z-10 mx-auto w-full max-w-[1280px] px-5 sm:px-8 py-14 sm:py-20 lg:py-24">
        <div
          className={`grid grid-cols-1 gap-10 lg:gap-14 items-center ${
            authenticPortrait ? 'lg:grid-cols-12' : 'max-w-4xl mx-auto text-center'
          }`}
        >
          {/* Editorial Copy Column */}
          <div className={authenticPortrait ? 'lg:col-span-7 text-left' : 'text-center'}>
            <motion.p
              initial={previewMode || prefersReduced ? false : { opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, ease: EASE_PREMIUM }}
              className={`text-[12px] sm:text-[13px] font-medium tracking-[0.16em] uppercase text-[#C6A46A] mb-5 ${
                authenticPortrait ? '' : 'mx-auto'
              }`}
            >
              {section.kicker || `${settings.wardName} · ${settings.constituency} · ${settings.county}`}
            </motion.p>

            <motion.h1
              initial={previewMode || prefersReduced ? false : { opacity: 0, y: 22 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.85, delay: 0.08, ease: EASE_PREMIUM }}
              className="type-hero text-white"
            >
              {section.heading || settings.leaderName}
            </motion.h1>

            <motion.div
              initial={previewMode || prefersReduced ? false : { scaleX: 0, opacity: 0 }}
              animate={{ scaleX: 1, opacity: 1 }}
              transition={{ duration: 0.75, delay: 0.22, ease: EASE_PREMIUM }}
              style={{ transformOrigin: authenticPortrait ? '0% 50%' : '50% 50%' }}
              className={`h-[1px] w-20 bg-[#C6A46A]/80 my-6 sm:my-7 ${authenticPortrait ? '' : 'mx-auto'}`}
              aria-hidden="true"
            />

            <motion.p
              initial={previewMode || prefersReduced ? false : { opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.75, delay: 0.24, ease: EASE_PREMIUM }}
              className={`type-lead text-white/80 max-w-2xl ${authenticPortrait ? '' : 'mx-auto'}`}
            >
              {section.subheading || settings.tagline}
            </motion.p>

            <motion.p
              initial={previewMode || prefersReduced ? false : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.65, delay: 0.34, ease: EASE_PREMIUM }}
              className="mt-3 text-[13px] text-white/55 font-normal tracking-wide"
            >
              {settings.position}
            </motion.p>

            <motion.div
              initial={previewMode || prefersReduced ? false : { opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.7, delay: 0.42, ease: EASE_PREMIUM }}
              className={`mt-9 flex flex-wrap items-center gap-5 ${
                authenticPortrait ? 'justify-start' : 'justify-center'
              }`}
            >
              <MagneticButton>
                <Link
                  to={primaryUrl}
                  className="inline-flex items-center justify-center gap-2 rounded-full bg-white text-[#111827] px-7 py-3.5 text-[14px] font-medium hover:bg-[#F5ECD9] transition-colors shadow-apple-md whitespace-nowrap"
                >
                  {primaryLabel}
                </Link>
              </MagneticButton>
              <Link
                to={secondaryUrl}
                className="inline-flex items-center gap-1 text-[14px] font-medium text-[#F5ECD9] hover:text-white transition-colors whitespace-nowrap group"
              >
                {secondaryLabel}
                <ChevronRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
              </Link>
            </motion.div>
          </div>

          {/* Authentic Portrait Frame (Rendered ONLY when an authentic uploaded portrait exists) */}
          {authenticPortrait && (
            <motion.div
              initial={
                previewMode || prefersReduced
                  ? false
                  : { opacity: 0, clipPath: 'inset(6% 0% 0% 0% round 24px)', scale: 1.03 }
              }
              animate={{ opacity: 1, clipPath: 'inset(0% 0% 0% 0% round 24px)', scale: 1 }}
              transition={{ duration: 0.95, delay: 0.16, ease: EASE_PREMIUM }}
              className="lg:col-span-5"
            >
              <ParallaxStage offset={previewMode ? 0 : 18}>
                <div className="relative mx-auto max-w-[380px] lg:max-w-none rounded-3xl overflow-hidden border border-white/15 bg-[#1E293B] shadow-apple-dark">
                  <ImageWithFallback
                    src={authenticPortrait}
                    alt={settings.leaderName}
                    aspectClass="aspect-[3/4]"
                    imgClassName="object-top"
                    eager
                    dark
                  />
                  <div
                    className="absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-[#111827]/85 via-[#111827]/25 to-transparent pointer-events-none"
                    aria-hidden="true"
                  />
                </div>
              </ParallaxStage>
            </motion.div>
          )}
        </div>
      </div>

      {/* Subtle Scroll Cue */}
      {!previewMode && (
        <motion.div
          initial={prefersReduced ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.9, duration: 0.6 }}
          className="hidden sm:flex absolute bottom-6 left-1/2 -translate-x-1/2 flex-col items-center gap-1.5 text-white/45 pointer-events-none"
          aria-hidden="true"
        >
          <span className="text-[10px] uppercase tracking-[0.2em]">Scroll</span>
          <motion.div
            animate={prefersReduced ? undefined : { y: [0, 5, 0] }}
            transition={{ repeat: Infinity, duration: 2.2, ease: 'easeInOut' }}
            className="w-[1px] h-6 bg-gradient-to-b from-[#C6A46A]/80 to-transparent"
          />
        </motion.div>
      )}
    </section>
  );
};

function FaqAccordion({ section }: { section: PageSection }) {
  const { settings } = usePortal();
  const [openId, setOpenId] = useState<string | null>(settings.faqs?.[0]?.id || null);
  const style = bgClasses(section.background);
  const faqs = settings.faqs || [];

  return (
    <section className={`border-b py-20 md:py-24 ${style.wrap}`}>
      <div className="mx-auto max-w-3xl px-5 sm:px-8">
        <Reveal>
          <div className={section.align === 'center' ? 'text-center' : ''}>
            {section.kicker && (
              <p className={`text-xs font-semibold uppercase tracking-[0.14em] ${style.kicker}`}>
                {section.kicker}
              </p>
            )}
            <h2 className={`mt-2 type-section ${style.heading}`}>
              {section.heading || 'Frequently Asked Questions'}
            </h2>
            {section.subheading && (
              <p className={`mt-3 text-[15px] leading-relaxed ${style.sub}`}>{section.subheading}</p>
            )}
          </div>
        </Reveal>

        {faqs.length === 0 ? (
          <div className="mt-8 rounded-2xl border border-dashed border-[#D1D5DB] bg-white/60 p-8 text-center text-sm text-[#6B7280]">
            No FAQs published yet. Administrators can add verified questions and answers in Website CMS settings.
          </div>
        ) : (
          <div className="mt-10 divide-y divide-[#E5E7EB] rounded-2xl border border-[#E5E7EB] bg-white text-[#111827] overflow-hidden shadow-apple-sm">
            {faqs.map((faq) => {
              const isOpen = openId === faq.id;
              return (
                <div key={faq.id}>
                  <button
                    type="button"
                    onClick={() => setOpenId(isOpen ? null : faq.id)}
                    className="flex w-full items-center justify-between gap-4 px-6 py-5 text-left hover:bg-[#F1F2F4]/60 transition-colors"
                  >
                    <span className="font-medium text-[15px] text-[#111827]">{faq.question}</span>
                    <ChevronDown
                      className={`h-4 w-4 shrink-0 text-[#6B7280] transition-transform duration-200 ${
                        isOpen ? 'rotate-180 text-[#3156A6]' : ''
                      }`}
                    />
                  </button>
                  <AnimatePresence initial={false}>
                    {isOpen && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.24, ease: EASE_PREMIUM }}
                        className="overflow-hidden"
                      >
                        <div className="border-t border-[#F1F2F4] bg-[#FAF9F6] px-6 py-5 text-[15px] leading-relaxed text-[#5C5852]">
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

  const visibleSections = sections.filter((s) => s.visible);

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
            ? 'ring-2 ring-inset ring-[#C6A46A]'
            : 'hover:ring-2 hover:ring-inset hover:ring-[#3156A6]/60'
        }`}
      >
        <div className="pointer-events-none">{node}</div>
        <span
          className={`absolute left-3 top-3 z-30 rounded-lg px-2.5 py-1 text-[10px] font-semibold text-white uppercase tracking-wider ${
            active ? 'bg-[#C6A46A] text-[#111827]' : 'bg-[#111827]/85'
          }`}
        >
          {section.type.replace(/_/g, ' ')}
        </span>
      </div>
    );
  };

  return (
    <div className="bg-white">
      {visibleSections.map((section) => {
        const style = bgClasses(section.background);

        if (section.type === 'hero') {
          return wrapPreview(section, <CinematicHero section={section} previewMode={previewMode} />);
        }

        if (section.type === 'stats') {
          const items = [
            { label: 'Locations', value: locations.length },
            { label: 'Sub-locations', value: subLocations.length },
            { label: 'Polling Centres', value: pollingCentres.length },
            { label: 'Projects', value: publishedProjects.length },
            { label: 'News Reports', value: publishedNews.length },
            { label: 'Activities', value: publishedActivities.length },
          ];
          return wrapPreview(
            section,
            <section className="bg-white border-b border-[#E5E7EB]">
              <div className="mx-auto max-w-[1200px] px-5 sm:px-8 py-12 md:py-16">
                <StaggerGrid className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-y-8 gap-x-6 lg:divide-x divide-[#E5E7EB]">
                  {items.map((item) => (
                    <StaggerItem key={item.label} className="text-center lg:first:pl-0">
                      <p className="font-display text-[38px] sm:text-[44px] font-light tracking-[-0.04em] text-[#111827] tabular-nums leading-none">
                        {previewMode ? item.value : <AnimatedCounter value={item.value} />}
                      </p>
                      <p className="mt-2.5 text-[12px] text-[#6B7280] font-medium tracking-[0.02em]">
                        {item.label}
                      </p>
                    </StaggerItem>
                  ))}
                </StaggerGrid>
              </div>
            </section>
          );
        }

        if (section.type === 'bio') {
          const portraitSrc = safeUrl(settings.portraitUrl);
          return wrapPreview(
            section,
            <section className="surface-ivory border-b border-[#ECE7DC] py-20 md:py-28">
              <div className="mx-auto max-w-[1200px] px-5 sm:px-8">
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-16 items-center">
                  <div className="lg:col-span-5">
                    <ImageMaskReveal>
                      <div className="overflow-hidden rounded-2xl border border-[#ECE7DC] bg-[#EFECE4] shadow-apple-md">
                        <ImageWithFallback
                          src={portraitSrc || EDITORIAL_ASSETS.communityCivicHall}
                          alt={portraitSrc ? settings.leaderName : 'Esise Ward community civic setting'}
                          aspectClass="aspect-[4/5]"
                          imgClassName={portraitSrc ? 'object-top' : 'object-center'}
                        />
                      </div>
                    </ImageMaskReveal>
                  </div>

                  <Reveal className="lg:col-span-7 space-y-6">
                    <p className="text-[12px] font-semibold uppercase tracking-[0.16em] text-[#9A7B42]">
                      {section.kicker || 'Leadership Mandate'}
                    </p>
                    <h2 className="type-editorial-serif text-[clamp(2rem,3.6vw,3.15rem)] font-medium text-[#111827]">
                      {section.heading || `About ${settings.leaderName}`}
                    </h2>
                    <div className="gold-rule max-w-[120px]" aria-hidden="true" />
                    <p className="text-[16px] sm:text-[17px] leading-[1.78] text-[#4A463F] max-w-[62ch]">
                      {section.body || settings.biography}
                    </p>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-8 pt-7 border-t border-[#ECE7DC]">
                      <div>
                        <h3 className="text-[12px] font-semibold uppercase tracking-[0.12em] text-[#3156A6]">
                          Vision
                        </h3>
                        <p className="mt-2 text-[14px] leading-relaxed text-[#5C5852]">
                          {settings.vision}
                        </p>
                      </div>
                      <div>
                        <h3 className="text-[12px] font-semibold uppercase tracking-[0.12em] text-[#111827]">
                          Mission
                        </h3>
                        <p className="mt-2 text-[14px] leading-relaxed text-[#5C5852]">
                          {settings.mission}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-6 pt-3">
                      <MagneticButton>
                        <Link
                          to={section.ctaUrl || '/about'}
                          className="inline-flex items-center gap-2 rounded-full bg-[#111827] text-white px-6 py-3 text-[13px] font-medium hover:bg-[#3156A6] transition-colors"
                        >
                          {section.ctaLabel || 'Read Full Biography'}
                          <ArrowRight className="h-3.5 w-3.5" />
                        </Link>
                      </MagneticButton>
                      <Link
                        to={section.secondaryCtaUrl || '/leadership-journey'}
                        className="inline-flex items-center gap-1 text-[13px] font-medium text-[#3156A6] hover:text-[#111827] transition-colors"
                      >
                        {section.secondaryCtaLabel || 'Leadership Journey'}
                        <ChevronRight className="h-4 w-4" />
                      </Link>
                    </div>
                  </Reveal>
                </div>
              </div>
            </section>
          );
        }

        if (section.type === 'priorities') {
          return wrapPreview(
            section,
            <section className="surface-royal text-white py-20 md:py-28">
              <div className="mx-auto max-w-[1200px] px-5 sm:px-8">
                <Reveal>
                  <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12 md:mb-14">
                    <div className="max-w-2xl">
                      <p className="text-[12px] font-semibold uppercase tracking-[0.16em] text-[#F5ECD9]">
                        {section.kicker || 'Development Agenda'}
                      </p>
                      <h2 className="mt-3 type-display text-white">
                        {section.heading || 'Key Priority Focus Areas'}
                      </h2>
                    </div>
                    <Link
                      to={section.ctaUrl || '/development-agenda'}
                      className="inline-flex items-center gap-1 text-[14px] font-medium text-[#F5ECD9] hover:text-white shrink-0 transition-colors"
                    >
                      {section.ctaLabel || 'Explore Full Agenda'}
                      <ChevronRight className="h-4 w-4" />
                    </Link>
                  </div>
                </Reveal>

                <StaggerGrid className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                  {(settings.priorities || []).map((item, idx) => (
                    <StaggerItem key={item.id}>
                      <HoverCard className="h-full glass-card-dark rounded-2xl p-7 flex flex-col justify-between transition-colors hover:bg-white/[0.08]">
                        <div>
                          <p className="text-[12px] font-mono-data text-[#C6A46A] tracking-wider">
                            {String(idx + 1).padStart(2, '0')} · {item.sector}
                          </p>
                          <h3 className="mt-4 font-display text-[22px] font-semibold tracking-tight text-white leading-snug">
                            {item.title}
                          </h3>
                          <p className="mt-3 text-[14px] leading-relaxed text-white/75">
                            {item.summary}
                          </p>
                        </div>
                      </HoverCard>
                    </StaggerItem>
                  ))}
                </StaggerGrid>
              </div>
            </section>
          );
        }

        if (section.type === 'map') {
          return wrapPreview(
            section,
            <section className="surface-warm-grey border-b border-[#E5E7EB] py-20 md:py-28">
              <div className="mx-auto max-w-[1200px] px-5 sm:px-8">
                <Reveal>
                  <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
                    <div className="max-w-2xl">
                      <p className="text-[12px] font-semibold uppercase tracking-[0.16em] text-[#3156A6]">
                        {section.kicker || 'Geographical Architecture'}
                      </p>
                      <h2 className="mt-2.5 type-display text-[#111827]">
                        {section.heading || 'Explore Esise Ward by Location'}
                      </h2>
                      <p className="mt-3 text-[15px] leading-relaxed text-[#6B7280]">
                        {section.subheading ||
                          'Every project, news report, community activity, and photograph published here is anchored to Mecheo, Ekerubo, or Esise Location.'}
                      </p>
                    </div>
                    <Link
                      to={section.ctaUrl || '/esise-ward'}
                      className="inline-flex items-center gap-1 text-[14px] font-medium text-[#3156A6] hover:text-[#111827] shrink-0 transition-colors"
                    >
                      {section.ctaLabel || 'Full Ward Directory'}
                      <ChevronRight className="h-4 w-4" />
                    </Link>
                  </div>
                </Reveal>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
                  <Reveal className="lg:col-span-7">
                    <EsiseWardMap heightClass="h-[420px]" />
                  </Reveal>
                  <StaggerGrid className="lg:col-span-5 flex flex-col gap-3.5">
                    {locations.map((loc, idx) => {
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
                              className="group flex items-center gap-4 border border-[#E5E7EB] bg-white p-4 sm:p-5 rounded-2xl shadow-apple-sm hover:shadow-apple-md transition-all"
                            >
                              <div className="h-[72px] w-[72px] shrink-0 rounded-xl overflow-hidden bg-[#F1F2F4]">
                                <img
                                  src={loc.imageUrl || locationFallbackImage(loc.slug)}
                                  alt={loc.name}
                                  className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                                  referrerPolicy="no-referrer"
                                />
                              </div>
                              <div className="flex-1 min-w-0">
                                <p className="text-[11px] font-mono-data text-[#9A7B42]">
                                  0{idx + 1} · {loc.verified ? 'Verified' : 'Preliminary'}
                                </p>
                                <div className="flex items-center justify-between gap-2 mt-0.5">
                                  <h3 className="font-display text-[19px] font-semibold tracking-tight text-[#111827] group-hover:text-[#3156A6] truncate transition-colors">
                                    {loc.name}
                                  </h3>
                                  <ChevronRight className="h-4 w-4 text-[#9CA3AF] shrink-0 group-hover:text-[#111827] group-hover:translate-x-0.5 transition-all" />
                                </div>
                                <p className="text-[12px] text-[#6B7280] mt-0.5 truncate">
                                  {locSubs.map((s) => s.name.replace(' Sub-location', '')).join(' · ') ||
                                    'Sub-locations pending'}
                                </p>
                                <p className="mt-1.5 text-[11px] font-mono-data text-[#9CA3AF] tabular-nums">
                                  {locProjects} Projects · {locNews} News · {locActs} Activities
                                </p>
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
            <section className="bg-white border-b border-[#E5E7EB] py-20 md:py-28">
              <div className="mx-auto max-w-[1200px] px-5 sm:px-8">
                <Reveal>
                  <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-5 mb-12">
                    <div className="max-w-2xl">
                      <p className="text-[12px] font-semibold uppercase tracking-[0.16em] text-[#3156A6]">
                        {section.kicker || 'Development Tracking'}
                      </p>
                      <h2 className="mt-2.5 type-display text-[#111827]">
                        {section.heading || 'Verified Projects & Initiatives'}
                      </h2>
                    </div>
                    <Link
                      to={section.ctaUrl || '/projects'}
                      className="inline-flex items-center gap-1 text-[14px] font-medium text-[#3156A6] hover:text-[#111827] whitespace-nowrap transition-colors"
                    >
                      {section.ctaLabel || 'View All Projects'}
                      <ChevronRight className="h-4 w-4" />
                    </Link>
                  </div>
                </Reveal>

                {publishedProjects.length === 0 ? (
                  <div className="border border-dashed border-[#D1D5DB] bg-[#F1F2F4] p-12 text-center rounded-2xl">
                    <FolderKanban className="mx-auto h-7 w-7 text-[#9CA3AF]" strokeWidth={1.5} />
                    <h3 className="mt-3 text-base font-semibold text-[#111827]">No Published Projects Yet</h3>
                    <p className="mt-1.5 text-sm text-[#6B7280] max-w-lg mx-auto">
                      This portal does not display placeholder projects. Administrators can log verified initiatives with location links and documentation.
                    </p>
                  </div>
                ) : (
                  <StaggerGrid className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7">
                    {publishedProjects.slice(0, 6).map((proj) => (
                      <StaggerItem key={proj.id}>
                        <HoverCard className="h-full">
                          <Link
                            to={`/projects/${proj.id}`}
                            className="group flex h-full flex-col rounded-2xl overflow-hidden bg-[#F1F2F4] border border-[#E5E7EB] transition-shadow hover:shadow-apple-md"
                          >
                            <div className="overflow-hidden">
                              <ImageWithFallback
                                src={proj.coverImageUrl || EDITORIAL_ASSETS.communityCivicHall}
                                alt={proj.title}
                                aspectClass="aspect-[4/3]"
                                imgClassName="transition-transform duration-700 group-hover:scale-[1.04]"
                              />
                            </div>
                            <div className="p-6 flex-1 flex flex-col">
                              <p className="text-[11px] font-mono-data text-[#6B7280] tabular-nums">
                                {proj.refNumber} · {STATUS_LABELS[proj.status]}
                              </p>
                              <h3 className="mt-2 font-display text-[21px] font-semibold tracking-tight text-[#111827] leading-snug group-hover:text-[#3156A6] transition-colors">
                                {proj.title}
                              </h3>
                              <p className="mt-2 text-[14px] text-[#6B7280] line-clamp-2 flex-1 leading-relaxed">
                                {proj.description}
                              </p>
                              <div className="mt-5 pt-4 border-t border-[#E5E7EB] flex items-center justify-between text-[12px] text-[#6B7280]">
                                <span className="font-medium text-[#111827]">
                                  {locationNameBySlug(proj.locationSlug)}
                                </span>
                                <span className="truncate max-w-[160px]">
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
          const leadArticle = publishedNews[0];
          const secondaryArticles = publishedNews.slice(1, 4);

          return wrapPreview(
            section,
            <section className="surface-ivory border-b border-[#ECE7DC] py-20 md:py-28">
              <div className="mx-auto max-w-[1200px] px-5 sm:px-8">
                <Reveal>
                  <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-5 mb-12">
                    <div>
                      <p className="text-[12px] font-semibold uppercase tracking-[0.16em] text-[#9A7B42]">
                        {section.kicker || 'Digital Newsroom'}
                      </p>
                      <h2 className="mt-2.5 type-editorial-serif text-[clamp(2rem,3.6vw,3.1rem)] font-medium text-[#111827]">
                        {section.heading || 'Dispatches & Community Chronicle'}
                      </h2>
                    </div>
                    <Link
                      to="/news"
                      className="inline-flex items-center gap-1 text-[14px] font-medium text-[#3156A6] hover:text-[#111827] shrink-0 transition-colors"
                    >
                      All News <ChevronRight className="w-4 h-4" />
                    </Link>
                  </div>
                </Reveal>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12">
                  {/* Editorial Newsroom */}
                  <div className="lg:col-span-8 space-y-8">
                    {publishedNews.length === 0 ? (
                      <div className="border border-dashed border-[#D6CEBE] bg-white/60 p-12 text-center rounded-2xl">
                        <Newspaper className="mx-auto h-7 w-7 text-[#868077]" strokeWidth={1.5} />
                        <p className="mt-3 font-medium text-base text-[#111827]">Newsroom Ready</p>
                        <p className="mt-1.5 text-sm text-[#6B7280] max-w-sm mx-auto">
                          Verified articles, galleries, videos, and announcements published via the Publishing Studio will appear here.
                        </p>
                      </div>
                    ) : (
                      <>
                        {leadArticle && (
                          <Reveal>
                            <Link
                              to={`/news/${leadArticle.slug}`}
                              className="group block bg-white border border-[#ECE7DC] rounded-2xl overflow-hidden shadow-apple-sm hover:shadow-apple-md transition-all"
                            >
                              <div className="overflow-hidden">
                                <ImageWithFallback
                                  src={leadArticle.coverImageUrl || EDITORIAL_ASSETS.communityCivicHall}
                                  alt={leadArticle.coverAltText || leadArticle.title}
                                  aspectClass="aspect-[16/9]"
                                  imgClassName="transition-transform duration-700 group-hover:scale-[1.03]"
                                />
                              </div>
                              <div className="p-6 sm:p-8">
                                <div className="flex flex-wrap items-center gap-2 text-[12px] text-[#6B7280] mb-3">
                                  {leadArticle.isPinned && (
                                    <span className="inline-flex items-center gap-1 font-semibold text-[#9A7B42]">
                                      <Pin className="h-3 w-3" /> Pinned ·
                                    </span>
                                  )}
                                  <span>{leadArticle.category}</span>
                                  <span>·</span>
                                  <span>{locationNameBySlug(leadArticle.primaryLocationSlug)}</span>
                                  <span>·</span>
                                  <span className="tabular-nums">
                                    {formatDate(leadArticle.publishedAt || leadArticle.createdAt)}
                                  </span>
                                </div>
                                <h3 className="type-editorial-serif text-2xl sm:text-3xl font-medium text-[#111827] group-hover:text-[#3156A6] transition-colors">
                                  {leadArticle.title}
                                </h3>
                                <p className="mt-3 text-[15px] leading-relaxed text-[#5C5852] line-clamp-2 max-w-[65ch]">
                                  {leadArticle.summary}
                                </p>
                              </div>
                            </Link>
                          </Reveal>
                        )}

                        {secondaryArticles.length > 0 && (
                          <div className="divide-y divide-[#ECE7DC] border-t border-[#ECE7DC]">
                            {secondaryArticles.map((article) => (
                              <Link
                                key={article.id}
                                to={`/news/${article.slug}`}
                                className="group py-6 flex flex-col sm:flex-row gap-5 items-start sm:items-center"
                              >
                                {article.coverImageUrl && (
                                  <div className="w-full sm:w-36 shrink-0 rounded-xl overflow-hidden bg-[#EFECE4]">
                                    <ImageWithFallback
                                      src={article.coverImageUrl}
                                      alt={article.coverAltText || article.title}
                                      aspectClass="aspect-[4/3]"
                                      imgClassName="transition-transform duration-500 group-hover:scale-105"
                                    />
                                  </div>
                                )}
                                <div className="flex-1 min-w-0">
                                  <p className="text-[12px] text-[#6B7280] tabular-nums">
                                    {article.category} · {locationNameBySlug(article.primaryLocationSlug)} · {formatDate(article.publishedAt || article.createdAt)}
                                  </p>
                                  <h4 className="mt-1 font-serif-display text-xl font-medium text-[#111827] group-hover:text-[#3156A6] transition-colors leading-snug">
                                    {article.title}
                                  </h4>
                                  <p className="mt-1 text-[14px] text-[#5C5852] line-clamp-1">
                                    {article.summary}
                                  </p>
                                </div>
                              </Link>
                            ))}
                          </div>
                        )}
                      </>
                    )}
                  </div>

                  {/* Community Activities Column */}
                  <Reveal delay={0.1} className="lg:col-span-4">
                    <div className="lg:sticky lg:top-20 bg-white border border-[#ECE7DC] rounded-2xl p-6 sm:p-7 shadow-apple-sm">
                      <div className="flex items-center justify-between gap-2 pb-4 mb-4 border-b border-[#ECE7DC]">
                        <div>
                          <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#9A7B42]">
                            Field Record
                          </p>
                          <h3 className="font-display text-lg font-semibold text-[#111827] mt-0.5">
                            Recent Activities
                          </h3>
                        </div>
                        <Link
                          to="/activities"
                          className="text-xs font-medium text-[#3156A6] hover:text-[#111827]"
                        >
                          View all
                        </Link>
                      </div>

                      {publishedActivities.length === 0 ? (
                        <p className="py-6 text-sm text-[#6B7280] leading-relaxed">
                          Public participation forums and community visits logged by the office will appear here.
                        </p>
                      ) : (
                        <div className="divide-y divide-[#ECE7DC]">
                          {publishedActivities.slice(0, 5).map((act) => (
                            <div key={act.id} className="py-4 first:pt-0 last:pb-0">
                              <p className="text-[11px] font-mono-data text-[#9A7B42] tabular-nums">
                                {formatDate(act.activityDate)} · {locationNameBySlug(act.locationSlug)}
                              </p>
                              <h4 className="mt-1 text-[14px] font-semibold text-[#111827] leading-snug">
                                {act.title}
                              </h4>
                              <p className="mt-1 text-[13px] text-[#5C5852] line-clamp-2 leading-relaxed">
                                {act.description}
                              </p>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </Reveal>
                </div>
              </div>
            </section>
          );
        }

        if (section.type === 'gallery') {
          const galleryItems =
            publishedPhotos.length > 0
              ? publishedPhotos.slice(0, 6).map((photo) => ({
                  id: photo.id,
                  src: photo.url,
                  title: photo.title,
                  subtitle: locationNameBySlug(photo.locationSlug),
                }))
              : [
                  { id: 'ref-1', src: EDITORIAL_ASSETS.heroHighlands, title: 'Borabu Highlands Overview', subtitle: 'Nyamira County' },
                  { id: 'ref-2', src: EDITORIAL_ASSETS.locationMecheo, title: 'Mecheo Location', subtitle: 'Representative highland imagery' },
                  { id: 'ref-3', src: EDITORIAL_ASSETS.locationEkerubo, title: 'Ekerubo Location', subtitle: 'Representative highland imagery' },
                  { id: 'ref-4', src: EDITORIAL_ASSETS.locationEsise, title: 'Esise Location', subtitle: 'Representative highland imagery' },
                  { id: 'ref-5', src: EDITORIAL_ASSETS.communityCivicHall, title: 'Community Courtyard', subtitle: 'Representative civic imagery' },
                  { id: 'ref-6', src: EDITORIAL_ASSETS.locationMecheo, title: 'Esise Ward Tea Corridor', subtitle: 'Borabu Constituency' },
                ];

          return wrapPreview(
            section,
            <section className="surface-midnight text-white py-20 md:py-28">
              <div className="mx-auto max-w-[1200px] px-5 sm:px-8">
                <Reveal>
                  <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-5 mb-12">
                    <div>
                      <p className="text-[12px] font-semibold uppercase tracking-[0.16em] text-[#C6A46A]">
                        {section.kicker || 'Visual Archive'}
                      </p>
                      <h2 className="mt-2.5 type-display text-white">
                        {section.heading || 'Photography & Field Film'}
                      </h2>
                    </div>
                    <div className="flex items-center gap-6 text-[14px] font-medium">
                      <Link
                        to={section.ctaUrl || '/photo-gallery'}
                        className="text-[#F5ECD9] hover:text-white inline-flex items-center gap-1 transition-colors"
                      >
                        {section.ctaLabel || 'Photo Gallery'} <ChevronRight className="w-4 h-4" />
                      </Link>
                      <Link
                        to="/video-gallery"
                        className="text-white/65 hover:text-white transition-colors"
                      >
                        Videos
                      </Link>
                    </div>
                  </div>
                </Reveal>

                <StaggerGrid className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 sm:gap-4">
                  {galleryItems.map((item) => (
                    <StaggerItem key={item.id}>
                      <Link
                        to="/photo-gallery"
                        className="group relative block overflow-hidden rounded-xl sm:rounded-2xl bg-[#1E293B] aspect-square border border-white/10"
                      >
                        <ImageWithFallback
                          src={item.src}
                          alt={item.title}
                          aspectClass="aspect-square"
                          dark
                          imgClassName="transition-transform duration-700 group-hover:scale-105"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-[#111827]/85 via-[#111827]/20 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex flex-col justify-end p-4 sm:p-5">
                          <p className="text-sm font-medium text-white truncate">{item.title}</p>
                          <p className="text-xs text-white/70 truncate mt-0.5">{item.subtitle}</p>
                        </div>
                      </Link>
                    </StaggerItem>
                  ))}
                </StaggerGrid>
              </div>
            </section>
          );
        }

        if (section.type === 'reports_contact') {
          return wrapPreview(
            section,
            <section className="surface-warm-grey py-20 md:py-28">
              <div className="mx-auto max-w-[1200px] px-5 sm:px-8 grid grid-cols-1 md:grid-cols-2 gap-6">
                <Reveal>
                  <HoverCard className="h-full border border-[#E5E7EB] bg-white p-8 sm:p-10 rounded-2xl flex flex-col shadow-apple-sm">
                    <FileText className="h-6 w-6 text-[#3156A6]" strokeWidth={1.6} />
                    <h3 className="mt-5 font-display text-2xl sm:text-3xl font-semibold tracking-tight text-[#111827]">
                      Reports &amp; Accountability
                    </h3>
                    <p className="mt-3 text-[15px] text-[#6B7280] leading-relaxed flex-1">
                      Access database-driven location summaries, project breakdowns, downloadable PDF and CSV reports, and official publications ({publishedReports.length} published documents).
                    </p>
                    <Link
                      to="/reports"
                      className="mt-8 inline-flex items-center gap-1.5 text-[14px] font-medium text-[#3156A6] hover:text-[#111827] transition-colors"
                    >
                      Open Reports Center <ChevronRight className="h-4 w-4" />
                    </Link>
                  </HoverCard>
                </Reveal>
                <Reveal delay={0.08}>
                  <HoverCard className="h-full surface-midnight text-white p-8 sm:p-10 rounded-2xl flex flex-col shadow-apple-md">
                    <MessageSquarePlus className="h-6 w-6 text-[#C6A46A]" strokeWidth={1.6} />
                    <h3 className="mt-5 font-display text-2xl sm:text-3xl font-semibold tracking-tight text-white">
                      Community Dialogue
                    </h3>
                    <p className="mt-3 text-[15px] text-white/75 leading-relaxed flex-1">
                      Residents across Mecheo, Ekerubo, and Esise locations can share observations, proposals, or concerns directly with the office. Submissions remain strictly private.
                    </p>
                    <Link
                      to="/contact"
                      className="mt-8 inline-flex items-center gap-1.5 text-[14px] font-medium text-[#F5ECD9] hover:text-white transition-colors"
                    >
                      Send a Message <ChevronRight className="h-4 w-4" />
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
            <section className={`relative border-b py-20 md:py-24 overflow-hidden ${style.wrap}`}>
              {section.background === 'image' && section.imageUrl && (
                <>
                  <ImageWithFallback
                    src={section.imageUrl}
                    alt={section.heading || 'Banner'}
                    className="absolute inset-0 h-full w-full opacity-35"
                    aspectClass="h-full w-full"
                    dark
                  />
                  <div className="absolute inset-0 bg-[#111827]/70" />
                </>
              )}
              <div className={`relative mx-auto max-w-4xl px-5 sm:px-8 ${section.align === 'center' ? 'text-center' : ''}`}>
                <Reveal>
                  {section.kicker && (
                    <p className={`text-xs font-semibold uppercase tracking-[0.16em] ${style.kicker}`}>
                      {section.kicker}
                    </p>
                  )}
                  <h2 className={`mt-2.5 type-display ${style.heading}`}>
                    {section.heading || 'Section Heading'}
                  </h2>
                  {(section.subheading || section.body) && (
                    <p className={`mt-4 text-[16px] leading-relaxed max-w-2xl ${section.align === 'center' ? 'mx-auto' : ''} ${style.sub}`}>
                      {section.subheading || section.body}
                    </p>
                  )}
                  {(section.ctaLabel || section.secondaryCtaLabel) && (
                    <div className={`mt-8 flex flex-wrap gap-4 ${section.align === 'center' ? 'justify-center' : ''}`}>
                      {section.ctaLabel && (
                        <Link
                          to={section.ctaUrl || '/contact'}
                          className={`inline-flex items-center gap-2 rounded-full px-6 py-3 text-sm font-medium transition-colors ${
                            section.background === 'white' || section.background === 'light'
                              ? 'bg-[#111827] text-white hover:bg-[#3156A6]'
                              : 'bg-white text-[#111827] hover:bg-[#F5ECD9]'
                          }`}
                        >
                          {section.ctaLabel} <ArrowRight className="h-4 w-4" />
                        </Link>
                      )}
                      {section.secondaryCtaLabel && (
                        <Link
                          to={section.secondaryCtaUrl || '/esise-ward'}
                          className={`inline-flex items-center gap-2 rounded-full px-6 py-3 text-sm font-medium transition-colors ${
                            section.background === 'white' || section.background === 'light'
                              ? 'border border-[#D1D5DB] text-[#111827] hover:bg-[#F1F2F4]'
                              : 'border border-white/25 text-white hover:bg-white/10'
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
            <section className={`border-b py-20 md:py-24 ${style.wrap}`}>
              <div className={`mx-auto max-w-3xl px-5 sm:px-8 ${section.align === 'center' ? 'text-center' : ''}`}>
                <Reveal>
                  {section.kicker && (
                    <p className={`text-xs font-semibold uppercase tracking-[0.14em] ${style.kicker}`}>
                      {section.kicker}
                    </p>
                  )}
                  <h2 className={`mt-2 type-editorial-serif text-3xl sm:text-4xl font-medium ${style.heading}`}>
                    {section.heading || 'Information Block'}
                  </h2>
                  {section.subheading && (
                    <p className={`mt-3 text-base font-medium ${style.sub}`}>{section.subheading}</p>
                  )}
                  {section.body && (
                    <div className={`mt-5 space-y-4 text-[16px] leading-[1.8] whitespace-pre-line ${style.sub}`}>
                      {section.body}
                    </div>
                  )}
                  {section.imageUrl && (
                    <div className="mt-8 overflow-hidden rounded-2xl border border-[#E5E7EB]">
                      <ImageWithFallback
                        src={section.imageUrl}
                        alt={section.heading || 'Section image'}
                        aspectClass="aspect-[16/9]"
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
            <section className={`border-b py-20 md:py-24 ${style.wrap}`}>
              <div className="mx-auto max-w-[1200px] px-5 sm:px-8">
                <Reveal>
                  <div className={section.align === 'center' ? 'text-center' : ''}>
                    <p className={`text-xs font-semibold uppercase tracking-[0.14em] ${style.kicker}`}>
                      {section.kicker || 'Verified Voices'}
                    </p>
                    <h2 className={`mt-2 type-section ${style.heading}`}>
                      {section.heading || 'Community Remarks'}
                    </h2>
                  </div>
                </Reveal>
                {items.length === 0 ? (
                  <div className="mt-8 rounded-2xl border border-dashed border-[#D1D5DB] bg-white/60 p-8 text-center text-sm text-[#6B7280]">
                    No verified testimonials have been added yet. Only genuine community quotes may be published via Website CMS settings.
                  </div>
                ) : (
                  <StaggerGrid className="mt-10 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {items.map((t) => (
                      <StaggerItem key={t.id}>
                        <div className={`h-full rounded-2xl border p-7 ${style.card}`}>
                          <Quote className={`h-5 w-5 ${style.kicker}`} strokeWidth={1.6} />
                          <p className={`mt-4 font-serif-display italic text-[17px] leading-relaxed ${style.heading}`}>
                            “{t.quote}”
                          </p>
                          <div className="mt-5 pt-4 border-t border-current/10">
                            <p className={`font-semibold text-xs ${style.heading}`}>{t.author}</p>
                            <p className={`text-[11px] mt-0.5 ${style.muted}`}>{t.role}</p>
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
