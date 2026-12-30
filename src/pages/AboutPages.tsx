import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, User } from 'lucide-react';
import { usePortal } from '../contexts/PortalContext';
import { Reveal } from '../components/MotionPrimitives';
import { SectionRenderer } from '../components/SectionRenderer';
import { safeUrl } from '../lib/utils';

const EXTRA_SECTION_TYPES = new Set(['banner', 'rich_text', 'cta', 'testimonials', 'gallery']);

export const AboutPage: React.FC = () => {
  const { settings, pageText, getPageLayout } = usePortal();
  const portraitSrc = safeUrl(settings.portraitUrl);
  const extraSections = (getPageLayout('about')?.publishedSections || []).filter(
    (s) => s.visible !== false && EXTRA_SECTION_TYPES.has(s.type)
  );

  return (
    <div className="max-w-[1280px] mx-auto px-5 md:px-8 py-14">
      <div className="pb-8 border-b border-[#E4E9F2] mb-10">
        <p className="text-xs uppercase tracking-[0.18em] text-[#E6007E] font-semibold mb-2">
          {pageText('about.eyebrow')}
        </p>
        <h1 className="font-serif-display text-4xl md:text-5xl font-semibold text-[#071B63]">
          About {settings.leaderName}
        </h1>
        <p className="text-base text-[#68738A] mt-2">
          {settings.position} · {settings.constituency}, {settings.county}
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
        <div className="lg:col-span-4">
          <div className="aspect-[3/4] bg-navy-gradient rounded-2xl border border-[#E4E9F2] shadow-md overflow-hidden flex items-center justify-center relative">
            <div className="absolute -top-12 -right-12 w-40 h-40 rounded-full bg-[#E6007E]/25 blur-3xl pointer-events-none" />
            {portraitSrc ? (
              <img
                src={portraitSrc}
                alt={settings.leaderName}
                className="w-full h-full object-cover relative z-10"
                referrerPolicy="no-referrer"
              />
            ) : (
              <div className="text-center p-8 relative z-10">
                <div className="w-20 h-20 rounded-full bg-white/10 border border-white/20 flex items-center justify-center mx-auto mb-4">
                  <User className="w-10 h-10 text-[#FF8ACA]" strokeWidth={1.25} />
                </div>
                <p className="font-serif-display text-xl text-white">{pageText('about.portraitPlaceholderTitle')}</p>
                <p className="text-xs text-white/70 mt-2">
                  {pageText('about.portraitPlaceholderNote')}
                </p>
              </div>
            )}
          </div>
        </div>

        <div className="lg:col-span-8 space-y-8">
          <div className="bg-white border border-[#E4E9F2] rounded-xl shadow-sm p-8">
            <h2 className="font-serif-display text-3xl font-semibold text-[#071B63] mb-4">
              {pageText('about.bioHeading')}
            </h2>
            <p className="text-base text-[#17213A] leading-[1.8] whitespace-pre-line">
              {settings.biography}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="bg-white border border-[#E4E9F2] border-t-4 border-t-[#1554C7] rounded-xl shadow-sm p-7">
              <h3 className="text-xs uppercase tracking-[0.16em] text-[#1554C7] font-sans font-semibold mb-3">
                {pageText('about.visionLabel')}
              </h3>
              <p className="text-sm text-[#17213A] leading-relaxed">{settings.vision}</p>
            </div>
            <div className="bg-white border border-[#E4E9F2] border-t-4 border-t-[#E6007E] rounded-xl shadow-sm p-7">
              <h3 className="text-xs uppercase tracking-[0.16em] text-[#E6007E] font-sans font-semibold mb-3">
                {pageText('about.missionLabel')}
              </h3>
              <p className="text-sm text-[#17213A] leading-relaxed">{settings.mission}</p>
            </div>
          </div>

          <div className="flex flex-wrap gap-4">
            <Link
              to="/leadership-journey"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#E6007E] text-white text-sm font-semibold hover:bg-[#C8006D] shadow-sm transition-colors"
            >
              {pageText('about.ctaPrimary')} <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              to="/development-agenda"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg border border-[#1554C7] text-[#1554C7] text-sm font-semibold hover:bg-[#F5F7FC] transition-colors"
            >
              {pageText('about.ctaSecondary')}
            </Link>
          </div>
        </div>
      </div>

      {extraSections.length > 0 && (
        <div className="mt-12">
          <SectionRenderer sections={extraSections} />
        </div>
      )}
    </div>
  );
};

export const LeadershipJourneyPage: React.FC = () => {
  const { settings, activities, locationNameBySlug, pageText } = usePortal();
  return (
    <div className="max-w-[1280px] mx-auto px-5 md:px-8 py-14">
      <div className="pb-8 border-b border-[#E4E9F2] mb-10">
        <p className="text-xs uppercase tracking-[0.18em] text-[#E6007E] font-semibold mb-2">
          {pageText('journey.eyebrow')}
        </p>
        <h1 className="font-serif-display text-4xl md:text-5xl font-semibold text-[#071B63]">
          {pageText('journey.title')}
        </h1>
      </div>

      <div className="bg-white border border-[#E4E9F2] rounded-xl shadow-sm p-8 max-w-4xl mb-12">
        <p className="text-base text-[#17213A] leading-[1.85] whitespace-pre-line">
          {settings.leadershipJourney}
        </p>
      </div>

      <h2 className="font-serif-display text-3xl font-semibold text-[#071B63] mb-5">
        {pageText('journey.engagementsHeading')}
      </h2>
      {activities.length === 0 ? (
        <div className="bg-white border border-[#E4E9F2] rounded-xl shadow-sm p-8 text-sm text-[#68738A]">
          {pageText('journey.emptyState')}
        </div>
      ) : (
        <div className="divide-y divide-[#E4E9F2] bg-white border border-[#E4E9F2] rounded-xl shadow-sm overflow-hidden max-w-4xl">
          {activities.map((a) => (
            <div key={a.id} className="p-6 hover:bg-[#F5F7FC]/50 transition-colors">
              <p className="text-xs text-[#E6007E] font-semibold mb-1">
                {a.activityDate} · {locationNameBySlug(a.locationSlug)} · {a.category}
              </p>
              <h3 className="font-serif-display text-2xl font-semibold text-[#071B63] mb-1.5">
                {a.title}
              </h3>
              <p className="text-sm text-[#68738A]">{a.description}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export const DevelopmentAgendaPage: React.FC = () => {
  const { settings, projects, pageText, getPageLayout } = usePortal();
  const proposals = projects.filter(
    (p) => p.status === 'proposed' || p.ownershipType === 'future_proposal'
  );
  const extraSections = (getPageLayout('agenda')?.publishedSections || []).filter(
    (s) => s.visible !== false && EXTRA_SECTION_TYPES.has(s.type)
  );

  return (
    <div className="max-w-[1280px] mx-auto px-5 md:px-8 py-14">
      <div className="pb-8 border-b border-[#E4E9F2] mb-10">
        <p className="text-xs uppercase tracking-[0.18em] text-[#E6007E] font-semibold mb-2">
          {pageText('agenda.eyebrow')}
        </p>
        <h1 className="font-serif-display text-4xl md:text-5xl font-semibold text-[#071B63] mb-3">
          {pageText('agenda.title')}
        </h1>
        <p className="text-base text-[#68738A] max-w-3xl">
          {pageText('agenda.intro')}
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-14">
        {(settings.priorities || []).map((item, idx) => (
          <div key={item.id} className="bg-white border border-[#E4E9F2] rounded-xl shadow-sm p-7 hover:border-[#1554C7]/40 transition-colors">
            <p className="font-mono-data text-xs font-semibold text-[#7025D6] mb-3">
              {String(idx + 1).padStart(2, '0')} · {item.sector}
            </p>
            <h2 className="font-serif-display text-2xl font-semibold text-[#071B63] mb-2.5">
              {item.title}
            </h2>
            <p className="text-sm text-[#68738A] leading-relaxed">{item.summary}</p>
          </div>
        ))}
      </div>

      <h2 className="font-serif-display text-3xl font-semibold text-[#071B63] mb-5">
        {pageText('agenda.proposalsHeading')} ({proposals.length})
      </h2>
      {proposals.length === 0 ? (
        <div className="bg-white border border-[#E4E9F2] rounded-xl shadow-sm p-8 text-sm text-[#68738A]">
          {pageText('agenda.proposalsEmpty')}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {proposals.map((p) => (
            <Link key={p.id} to={`/projects/${p.id}`} className="bg-white border border-[#E4E9F2] rounded-xl shadow-sm p-6 hover:border-[#1554C7] transition-colors block">
              <p className="text-xs font-semibold text-[#E6007E] mb-1">Future Proposal · {p.category}</p>
              <h3 className="font-serif-display text-2xl font-semibold text-[#071B63] mb-2">{p.title}</h3>
              <p className="text-sm text-[#68738A] line-clamp-2">{p.description}</p>
            </Link>
          ))}
        </div>
      )}

      {(settings.faqs || []).length > 0 && (
        <Reveal className="mt-16">
          <h2 className="font-serif-display text-3xl font-semibold text-[#071B63] mb-5">
            {pageText('agenda.faqHeading')}
          </h2>
          <div className="divide-y divide-[#E4E9F2] bg-white border border-[#E4E9F2] rounded-xl shadow-sm overflow-hidden max-w-4xl">
            {(settings.faqs || []).map((faq) => (
              <div key={faq.id} className="p-6">
                <h3 className="font-semibold text-[#071B63] text-base mb-1.5">{faq.question}</h3>
                <p className="text-sm text-[#68738A] leading-relaxed">{faq.answer}</p>
              </div>
            ))}
          </div>
        </Reveal>
      )}

      {extraSections.length > 0 && (
        <div className="mt-12">
          <SectionRenderer sections={extraSections} />
        </div>
      )}
    </div>
  );
};
