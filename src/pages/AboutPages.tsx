import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ChevronDown, Compass, Sparkles } from 'lucide-react';
import { usePortal } from '../contexts/PortalContext';
import {
  ImageMaskReveal,
  MagneticButton,
  Reveal,
  StaggerGrid,
  StaggerItem,
} from '../components/MotionPrimitives';
import { SectionRenderer } from '../components/SectionRenderer';
import { formatDate, safeUrl } from '../lib/utils';

const EXTRA_SECTION_TYPES = new Set(['banner', 'rich_text', 'cta', 'testimonials', 'gallery']);

export const AboutPage: React.FC = () => {
  const { settings, pageText, getPageLayout } = usePortal();
  const portraitSrc = safeUrl(settings.portraitUrl);
  const extraSections = (getPageLayout('about')?.publishedSections || []).filter(
    (s) => s.visible !== false && EXTRA_SECTION_TYPES.has(s.type)
  );

  return (
    <div>
      {/* Vibrant Soft-Ivory Profile Masthead + Biography */}
      <section className="surface-ivory border-b border-[#ECE7DC] relative overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -right-24 w-96 h-96 rounded-full opacity-20 blur-3xl ig-gradient"
        />
        <div className="relative max-w-[1160px] mx-auto px-5 sm:px-8 lg:px-10 py-14 sm:py-20">
          <Reveal>
            <p className="inline-flex items-center gap-2 text-[11px] uppercase tracking-[0.2em] text-[#8B5CF6] font-semibold mb-4">
              <Sparkles className="w-3.5 h-3.5 text-[#F4726B]" />
              {pageText('about.eyebrow')}
            </p>
            <h1 className="type-display font-semibold text-[#111827] max-w-4xl mb-4">
              About <span className="ig-gradient-text">{settings.leaderName}</span>
            </h1>
            <p className="text-base sm:text-lg text-[#6B7280] max-w-2xl leading-relaxed">
              {settings.position} · {settings.constituency}, {settings.county}
            </p>
            <div className="h-[3px] w-16 rounded-full ig-gradient mt-7" />
          </Reveal>

          <div className="mt-12 sm:mt-16 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-start">
            {portraitSrc ? (
              <div className="lg:col-span-5">
                <div className="story-ring rounded-[28px] p-[3px] shadow-ig-glow">
                  <ImageMaskReveal className="rounded-[25px] overflow-hidden bg-white">
                    <div className="aspect-[3/4] w-full">
                      <img
                        src={portraitSrc}
                        alt={settings.leaderName}
                        className="w-full h-full object-cover object-top"
                        referrerPolicy="no-referrer"
                      />
                    </div>
                  </ImageMaskReveal>
                </div>
                <p className="mt-3 text-xs text-[#6B7280] tracking-wide">
                  Official Portrait · {settings.wardName}, {settings.constituency}
                </p>
              </div>
            ) : (
              <div className="lg:col-span-4">
                <Reveal>
                  <div className="rounded-3xl border border-[#E5E7EB] bg-white p-8 sm:p-9 shadow-sm">
                    <div className="w-12 h-12 rounded-2xl ig-gradient flex items-center justify-center text-white mb-5">
                      <Compass className="w-6 h-6" />
                    </div>
                    <p className="text-[11px] uppercase tracking-[0.2em] text-[#9A7B42] font-semibold mb-3">
                      Public Office
                    </p>
                    <p className="type-editorial-serif text-2xl sm:text-3xl text-[#111827] leading-snug mb-4">
                      {pageText('about.portraitPlaceholderTitle')}
                    </p>
                    <div className="h-px bg-[#E5E7EB] my-5" />
                    <p className="text-xs text-[#6B7280] leading-relaxed">
                      {pageText('about.portraitPlaceholderNote')}
                    </p>
                  </div>
                </Reveal>
              </div>
            )}

            <div className={portraitSrc ? 'lg:col-span-7' : 'lg:col-span-8'}>
              <Reveal delay={0.08}>
                <div className="bg-white rounded-3xl border border-[#E5E7EB] p-7 sm:p-10 shadow-sm">
                  <h2 className="type-editorial-serif text-2xl sm:text-3xl text-[#111827] leading-tight mb-6">
                    {pageText('about.bioHeading')}
                  </h2>
                  <div className="max-w-[65ch] text-[15.5px] sm:text-[16.5px] text-[#374151] leading-[1.85] whitespace-pre-line">
                    {settings.biography}
                  </div>

                  <div className="mt-9 flex flex-wrap gap-3">
                    <MagneticButton>
                      <Link
                        to="/leadership-journey"
                        className="inline-flex items-center gap-2 px-6 py-3.5 rounded-full ig-gradient text-white text-sm font-semibold hover:opacity-95 transition-opacity shadow-ig-glow min-h-[44px]"
                      >
                        {pageText('about.ctaPrimary')} <ArrowRight className="w-4 h-4" />
                      </Link>
                    </MagneticButton>
                    <Link
                      to="/vision"
                      className="inline-flex items-center gap-2 px-6 py-3.5 rounded-full border border-[#E5E7EB] bg-[#F1F2F4] text-[#111827] text-sm font-semibold hover:bg-white hover:border-[#8B5CF6]/40 transition-colors min-h-[44px]"
                    >
                      {pageText('about.ctaSecondary')}
                    </Link>
                  </div>
                </div>
              </Reveal>
            </div>
          </div>
        </div>
      </section>

      {/* Pure White Vision & Mission Cards */}
      <section className="bg-white border-b border-[#E5E7EB]">
        <div className="max-w-[1160px] mx-auto px-5 sm:px-8 lg:px-10 py-16 sm:py-20">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <Reveal>
              <div className="h-full rounded-3xl border border-[#E5E7EB] bg-[#FAF9F6] p-8 sm:p-10 card-ig-hover">
                <div className="w-10 h-1 rounded-full bg-[#3156A6] mb-5" />
                <p className="text-[11px] uppercase tracking-[0.2em] text-[#3156A6] font-semibold mb-4">
                  {pageText('about.visionLabel')}
                </p>
                <p className="type-editorial-serif text-xl sm:text-2xl text-[#111827] leading-[1.48]">
                  {settings.vision}
                </p>
              </div>
            </Reveal>
            <Reveal delay={0.08}>
              <div className="h-full rounded-3xl border border-[#E5E7EB] bg-[#FAF9F6] p-8 sm:p-10 card-ig-hover">
                <div className="w-10 h-1 rounded-full bg-[#F4726B] mb-5" />
                <p className="text-[11px] uppercase tracking-[0.2em] text-[#F4726B] font-semibold mb-4">
                  {pageText('about.missionLabel')}
                </p>
                <p className="type-editorial-serif text-xl sm:text-2xl text-[#111827] leading-[1.48]">
                  {settings.mission}
                </p>
              </div>
            </Reveal>
          </div>
        </div>
      </section>

      {extraSections.length > 0 && <SectionRenderer sections={extraSections} />}
    </div>
  );
};

export const LeadershipJourneyPage: React.FC = () => {
  const { settings, activities, locationNameBySlug, pageText } = usePortal();

  return (
    <div>
      {/* Signature Gradient Hero Banner */}
      <section className="surface-ig-hero text-white relative overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 right-10 w-80 h-80 rounded-full bg-[#F4726B]/25 blur-3xl animate-float-slow"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 left-10 w-80 h-80 rounded-full bg-[#3156A6]/35 blur-3xl animate-float-delayed"
        />
        <div className="relative max-w-[1000px] mx-auto px-5 sm:px-8 lg:px-10 py-16 sm:py-22">
          <Reveal>
            <p className="text-[11px] uppercase tracking-[0.22em] text-[#F5ECD9] font-semibold mb-4">
              {pageText('journey.eyebrow')}
            </p>
            <h1 className="type-display font-semibold text-white max-w-3xl">
              {pageText('journey.title')}
            </h1>
            <div className="h-[3px] w-16 rounded-full bg-[#C6A46A] mt-7" />
          </Reveal>
        </div>
      </section>

      {/* Soft Ivory Narrative Essay */}
      <section className="surface-ivory border-b border-[#ECE7DC]">
        <div className="max-w-[840px] mx-auto px-5 sm:px-8 py-14 sm:py-18">
          <Reveal>
            <div className="bg-white rounded-3xl border border-[#E5E7EB] p-7 sm:p-11 shadow-sm">
              <p className="text-[16px] sm:text-[17.5px] text-[#374151] leading-[1.9] whitespace-pre-line">
                {settings.leadershipJourney}
              </p>
            </div>
          </Reveal>
        </div>
      </section>

      {/* Pure White Chronological Engagement Timeline */}
      <section className="bg-white">
        <div className="max-w-[1000px] mx-auto px-5 sm:px-8 lg:px-10 py-16 sm:py-22">
          <Reveal className="mb-10 flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#E5E7EB] pb-6">
            <h2 className="type-section font-semibold text-[#111827]">
              {pageText('journey.engagementsHeading')}
            </h2>
            <p className="font-mono-data text-xs uppercase tracking-[0.14em] text-[#8B5CF6] font-semibold tabular-nums">
              {activities.length} {activities.length === 1 ? 'entry' : 'entries'}
            </p>
          </Reveal>

          {activities.length === 0 ? (
            <div className="rounded-3xl border border-[#E5E7EB] bg-[#F1F2F4] p-10 text-sm text-[#6B7280]">
              {pageText('journey.emptyState')}
            </div>
          ) : (
            <div className="space-y-4">
              {activities.map((a, idx) => (
                <Reveal key={a.id} delay={Math.min(idx * 0.04, 0.2)}>
                  <Link
                    to={`/activities/${a.id}`}
                    className="block rounded-3xl border border-[#E5E7EB] bg-white p-6 sm:p-7 card-ig-hover group"
                  >
                    <div className="grid grid-cols-1 md:grid-cols-12 gap-4 md:gap-6 items-start">
                      <div className="md:col-span-3 flex md:flex-col items-baseline gap-2 md:gap-1">
                        <span className="font-mono-data text-[11px] font-semibold text-[#8B5CF6] tracking-[0.12em] uppercase tabular-nums">
                          {formatDate(a.activityDate)}
                        </span>
                        <span className="text-xs text-[#6B7280]">
                          {locationNameBySlug(a.locationSlug)}
                        </span>
                      </div>
                      <div className="md:col-span-9">
                        <p className="text-[11px] uppercase tracking-[0.14em] text-[#F4726B] font-semibold mb-1.5">
                          {a.category}
                        </p>
                        <h3 className="text-xl sm:text-2xl font-semibold text-[#111827] mb-2 leading-snug group-hover:text-[#3156A6] transition-colors">
                          {a.title}
                        </h3>
                        <p className="text-sm sm:text-[15px] text-[#6B7280] leading-relaxed max-w-[65ch] line-clamp-3">
                          {a.description}
                        </p>
                        <span className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-[#3156A6]">
                          View activity details <ArrowRight className="w-3.5 h-3.5" />
                        </span>
                      </div>
                    </div>
                  </Link>
                </Reveal>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
};

export const DevelopmentAgendaPage: React.FC = () => {
  const { settings, projects, pageText, getPageLayout } = usePortal();
  const [openFaq, setOpenFaq] = React.useState<string | null>(null);
  const proposals = projects.filter(
    (p) => p.status === 'proposed' || p.ownershipType === 'future_proposal'
  );
  const extraSections = (getPageLayout('agenda')?.publishedSections || []).filter(
    (s) => s.visible !== false && EXTRA_SECTION_TYPES.has(s.type)
  );

  return (
    <div>
      {/* Vibrant Signature Gradient Vision Masthead */}
      <section className="surface-ig-hero text-white relative overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-20 -right-16 w-96 h-96 rounded-full bg-[#C6A46A]/20 blur-3xl animate-float-slow"
        />
        <div className="relative max-w-[1160px] mx-auto px-5 sm:px-8 lg:px-10 py-16 sm:py-22">
          <Reveal>
            <p className="text-[11px] uppercase tracking-[0.22em] text-[#F5ECD9] font-semibold mb-4">
              {pageText('agenda.eyebrow')}
            </p>
            <h1 className="type-display font-semibold text-white max-w-4xl mb-5">
              {pageText('agenda.title')}
            </h1>
            <p className="text-base sm:text-lg text-white/82 max-w-2xl leading-relaxed">
              {pageText('agenda.intro')}
            </p>
            <div className="h-[3px] w-16 rounded-full bg-[#C6A46A] mt-7" />
          </Reveal>

          <StaggerGrid className="mt-12 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {(settings.priorities || []).map((item, idx) => (
              <StaggerItem key={item.id}>
                <div className="bg-white/10 backdrop-blur-md border border-white/16 rounded-3xl p-7 h-full flex flex-col hover:bg-white/15 transition-colors">
                  <p className="font-mono-data text-xs font-semibold text-[#F5ECD9] tracking-[0.14em] uppercase mb-4 tabular-nums">
                    {String(idx + 1).padStart(2, '0')} · {item.sector}
                  </p>
                  <h2 className="text-xl sm:text-2xl font-semibold text-white tracking-tight mb-3 leading-snug">
                    {item.title}
                  </h2>
                  <p className="text-sm text-white/78 leading-relaxed flex-1">
                    {item.summary}
                  </p>
                </div>
              </StaggerItem>
            ))}
          </StaggerGrid>
        </div>
      </section>

      {/* Warm Grey Future Proposals Showcase */}
      <section className="surface-warm-grey border-b border-[#E5E7EB]">
        <div className="max-w-[1160px] mx-auto px-5 sm:px-8 lg:px-10 py-16 sm:py-22">
          <Reveal className="mb-10 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <p className="text-[11px] uppercase tracking-[0.2em] text-[#8B5CF6] font-semibold mb-2">
                Forward Pipeline
              </p>
              <h2 className="type-section font-semibold text-[#111827]">
                {pageText('agenda.proposalsHeading')}{' '}
                <span className="font-mono-data text-lg text-[#6B7280] font-normal tabular-nums">
                  ({proposals.length})
                </span>
              </h2>
            </div>
            <Link
              to="/projects"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#3156A6] hover:text-[#8B5CF6] transition-colors"
            >
              Browse full register <ArrowRight className="w-4 h-4" />
            </Link>
          </Reveal>

          {proposals.length === 0 ? (
            <div className="bg-white rounded-3xl border border-[#E5E7EB] p-10 text-sm text-[#6B7280]">
              {pageText('agenda.proposalsEmpty')}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {proposals.map((p) => (
                <Link
                  key={p.id}
                  to={`/projects/${p.id}`}
                  className="bg-white border border-[#E5E7EB] rounded-3xl p-7 card-ig-hover flex flex-col group"
                >
                  <span className="inline-flex self-start px-3 py-1 rounded-full bg-[#EDE9FE] text-[#8B5CF6] text-[11px] uppercase tracking-[0.12em] font-semibold mb-3">
                    Future Proposal · {p.category}
                  </span>
                  <h3 className="text-xl sm:text-2xl font-semibold text-[#111827] tracking-tight mb-2.5 group-hover:text-[#3156A6] transition-colors leading-snug">
                    {p.title}
                  </h3>
                  <p className="text-sm text-[#6B7280] line-clamp-3 leading-relaxed flex-1">
                    {p.description}
                  </p>
                  <span className="mt-5 inline-flex items-center gap-1.5 text-xs font-semibold text-[#3156A6] group-hover:text-[#8B5CF6] transition-colors">
                    Inspect proposal <ArrowRight className="w-3.5 h-3.5" />
                  </span>
                </Link>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Pure White FAQ Accordion */}
      {(settings.faqs || []).length > 0 && (
        <section className="bg-white">
          <div className="max-w-[900px] mx-auto px-5 sm:px-8 py-16 sm:py-22">
            <Reveal className="mb-10">
              <p className="text-[11px] uppercase tracking-[0.2em] text-[#F4726B] font-semibold mb-2">
                Clarifications
              </p>
              <h2 className="type-section font-semibold text-[#111827]">
                {pageText('agenda.faqHeading')}
              </h2>
            </Reveal>
            <div className="space-y-3">
              {(settings.faqs || []).map((faq) => {
                const isOpen = openFaq === faq.id;
                return (
                  <div
                    key={faq.id}
                    className={`rounded-2xl border transition-colors ${
                      isOpen ? 'border-[#8B5CF6]/40 bg-[#FAF9F6]' : 'border-[#E5E7EB] bg-white'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setOpenFaq(isOpen ? null : faq.id)}
                      aria-expanded={isOpen}
                      className="w-full px-6 py-5 flex items-center justify-between gap-4 text-left group min-h-[52px]"
                    >
                      <span className="font-semibold text-[#111827] text-base leading-snug group-hover:text-[#3156A6] transition-colors">
                        {faq.question}
                      </span>
                      <ChevronDown
                        className={`w-5 h-5 text-[#9CA3AF] shrink-0 transition-transform duration-300 ${
                          isOpen ? 'rotate-180 text-[#8B5CF6]' : ''
                        }`}
                      />
                    </button>
                    {isOpen && (
                      <p className="px-6 pb-5 text-sm sm:text-[15px] text-[#6B7280] leading-relaxed max-w-[65ch]">
                        {faq.answer}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {extraSections.length > 0 && <SectionRenderer sections={extraSections} />}
    </div>
  );
};
