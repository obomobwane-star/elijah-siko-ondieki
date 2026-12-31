import React from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, FileText, MapPin } from 'lucide-react';
import { isArticlePubliclyVisible, usePortal } from '../contexts/PortalContext';
import { EsiseWardMap } from '../components/EsiseWardMap';
import { ImageWithFallback } from '../components/ImageWithFallback';
import { AnimatedCounter, ParallaxStage, Reveal } from '../components/MotionPrimitives';
import { locationFallbackImage } from '../lib/assets';
import { formatDate, safeUrl } from '../lib/utils';
import { OWNERSHIP_LABELS, STATUS_LABELS } from '../lib/types';

export const LocationProfilePage: React.FC = () => {
  const { locationSlug, subLocationSlug } = useParams();
  const {
    locations,
    subLocations,
    pollingCentres,
    projects,
    newsArticles,
    activities,
    mediaItems,
    reports,
    pageText,
  } = usePortal();

  const location = locations.find((l) => l.slug === locationSlug);
  const subLocation = subLocationSlug
    ? subLocations.find((s) => s.slug === subLocationSlug && s.locationSlug === locationSlug)
    : undefined;

  if (!location) {
    return (
      <div className="surface-midnight min-h-[70svh] flex items-center justify-center px-5 text-center text-white">
        <div>
          <h1 className="type-editorial-serif text-4xl sm:text-5xl text-white mb-4">
            Location Not Found
          </h1>
          <p className="text-white/70 mb-8 max-w-md mx-auto">
            This geographical record does not exist in Esise Ward.
          </p>
          <Link
            to="/locations"
            className="inline-flex items-center px-6 py-3 rounded-full ig-gradient text-white text-sm font-semibold hover:opacity-95 transition-opacity"
          >
            Back to Locations
          </Link>
        </div>
      </div>
    );
  }

  const childSubs = subLocations.filter((s) => s.locationSlug === location.slug);

  const matchGeo = (locSlug?: string, subSlug?: string) => {
    if (subLocation) {
      return subSlug === subLocation.slug;
    }
    return locSlug === location.slug;
  };

  const locProjects = projects.filter((p) => matchGeo(p.locationSlug, p.subLocationSlug));
  const locProposals = locProjects.filter((p) => p.status === 'proposed' || p.ownershipType === 'future_proposal');
  const locNews = newsArticles.filter(
    (n) =>
      isArticlePubliclyVisible(n) &&
      (subLocation
        ? n.subLocationSlug === subLocation.slug
        : n.primaryLocationSlug === location.slug || n.locationSlugs?.includes(location.slug))
  );
  const locActivities = activities.filter((a) => matchGeo(a.locationSlug, a.subLocationSlug));
  const locCentres = pollingCentres.filter((pc) => matchGeo(pc.locationSlug, pc.subLocationSlug));
  const locPhotos = mediaItems.filter((m) => m.mediaType === 'photo' && m.locationSlug === location.slug);
  const locVideos = mediaItems.filter((m) => m.mediaType === 'video' && m.locationSlug === location.slug);
  const locReports = reports.filter((r) => r.locationSlug === location.slug);

  const pageTitle = subLocation ? subLocation.name : location.name;
  const pageDesc = subLocation ? subLocation.description : location.description;
  const heroBg = safeUrl(location.imageUrl || locationFallbackImage(location.slug));

  return (
    <div>
      {/* Vibrant Location Hero Banner */}
      <section className="surface-ig-hero text-white relative overflow-hidden">
        {heroBg && (
          <ParallaxStage offset={36} className="absolute inset-0">
            <img
              src={heroBg}
              alt={pageTitle}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover opacity-30"
            />
          </ParallaxStage>
        )}
        <div
          aria-hidden="true"
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(135deg, rgba(17,24,39,0.88) 0%, rgba(49,86,166,0.72) 48%, rgba(139,92,246,0.62) 82%, rgba(244,114,107,0.48) 100%)',
          }}
        />

        <div className="relative max-w-[1160px] mx-auto px-5 sm:px-8 lg:px-10 py-14 sm:py-20">
          {/* Breadcrumb */}
          <div className="flex flex-wrap items-center gap-2 text-xs text-white/75 font-medium mb-8">
            <Link to="/locations" className="hover:text-white inline-flex items-center gap-1 transition-colors">
              <ArrowLeft className="w-3.5 h-3.5" /> Esise Ward
            </Link>
            <span className="text-white/35">/</span>
            {subLocation ? (
              <>
                <Link to={`/locations/${location.slug}`} className="hover:text-white transition-colors">
                  {location.name}
                </Link>
                <span className="text-white/35">/</span>
                <span className="text-[#F5ECD9]">{subLocation.name}</span>
              </>
            ) : (
              <span className="text-[#F5ECD9]">{location.name}</span>
            )}
          </div>

          <Reveal>
            <p className="text-[11px] uppercase tracking-[0.22em] text-[#F5ECD9] font-semibold mb-4 inline-flex items-center gap-2">
              <MapPin className="w-3.5 h-3.5" />
              {location.county} · {location.constituency} · {location.wardName}
            </p>
            <h1 className="type-display font-semibold text-white max-w-4xl mb-4">
              {pageTitle}
            </h1>
            <p className="text-base sm:text-lg text-white/85 leading-relaxed max-w-2xl mb-4">
              {pageDesc}
            </p>
            <p className="text-xs text-white/65 tracking-wide">
              {(subLocation ? subLocation.verified : location.verified)
                ? 'Verified Administrative Record'
                : 'Preliminary Unverified Record'}
            </p>
          </Reveal>

          {/* Inline Counts Strip */}
          <div className="mt-10 pt-8 border-t border-white/18 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-5">
            {[
              { label: 'Projects', val: locProjects.length },
              { label: 'Proposals', val: locProposals.length },
              { label: 'News Articles', val: locNews.length },
              { label: 'Activities', val: locActivities.length },
              { label: 'Polling Centres', val: locCentres.length },
              { label: 'Reports', val: locReports.length },
            ].map((stat) => (
              <div key={stat.label}>
                <p className="font-mono-data text-2xl sm:text-3xl font-semibold text-white tabular-nums">
                  <AnimatedCounter value={stat.val} />
                </p>
                <p className="text-[11px] uppercase tracking-[0.14em] text-white/70 mt-1">
                  {stat.label}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Pure White Sub-Locations & Focused Map */}
      <section className="bg-white border-b border-[#E5E7EB]">
        <div className="max-w-[1160px] mx-auto px-5 sm:px-8 lg:px-10 py-14 sm:py-18 space-y-12">
          {!subLocation && childSubs.length > 0 && (
            <div>
              <h2 className="type-section font-semibold text-[#111827] mb-6">
                {pageText('location.subLocationsHeading')} in {location.name}
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {childSubs.map((sub) => (
                  <Link
                    key={sub.id}
                    to={`/locations/${location.slug}/${sub.slug}`}
                    className="bg-[#FAF9F6] border border-[#E5E7EB] rounded-3xl p-7 card-ig-hover group"
                  >
                    <p className="text-[11px] uppercase tracking-[0.16em] font-semibold text-[#8B5CF6] mb-2">
                      {sub.verified ? 'Verified' : 'Preliminary Record'}
                    </p>
                    <h3 className="text-2xl font-semibold text-[#111827] mb-2 group-hover:text-[#3156A6] transition-colors">
                      {sub.name}
                    </h3>
                    <p className="text-sm text-[#6B7280] mb-4 leading-relaxed">{sub.description}</p>
                    <span className="text-xs font-semibold text-[#3156A6] inline-flex items-center gap-1.5">
                      Open profile <ArrowRight className="w-3.5 h-3.5" />
                    </span>
                  </Link>
                ))}
              </div>
            </div>
          )}

          <div>
            <h2 className="type-section font-semibold text-[#111827] mb-6">
              {pageTitle} {pageText('location.mapHeading')}
            </h2>
            <div className="rounded-3xl overflow-hidden shadow-md border border-[#E5E7EB]">
              <EsiseWardMap heightClass="h-[380px] sm:h-[420px]" focusLocationSlug={location.slug} />
            </div>
          </div>
        </div>
      </section>

      {/* Soft Ivory Projects Grid */}
      <section className="surface-ivory border-b border-[#ECE7DC]">
        <div className="max-w-[1160px] mx-auto px-5 sm:px-8 lg:px-10 py-14 sm:py-18">
          <div className="flex items-end justify-between border-b border-[#ECE7DC] pb-4 mb-8">
            <h2 className="type-section font-semibold text-[#111827]">
              {pageText('location.projectsHeading')}
            </h2>
            <Link
              to={`/projects?location=${location.slug}`}
              className="text-xs font-semibold text-[#3156A6] hover:text-[#8B5CF6] transition-colors"
            >
              Filter in Register →
            </Link>
          </div>
          {locProjects.length === 0 ? (
            <p className="text-sm text-[#6B7280] bg-white border border-[#E5E7EB] rounded-3xl p-8">
              {pageText('location.projectsEmpty')}
            </p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {locProjects.map((p) => (
                <Link
                  key={p.id}
                  to={`/projects/${p.id}`}
                  className="bg-white border border-[#E5E7EB] rounded-3xl p-6 card-ig-hover block group"
                >
                  <p className="text-[11px] font-mono-data text-[#6B7280] mb-2">
                    {p.refNumber} · {STATUS_LABELS[p.status]}
                  </p>
                  <h3 className="text-lg font-semibold text-[#111827] mb-1.5 group-hover:text-[#3156A6] transition-colors leading-snug">
                    {p.title}
                  </h3>
                  <p className="text-xs font-semibold text-[#9A7B42] mb-2.5">{OWNERSHIP_LABELS[p.ownershipType]}</p>
                  <p className="text-sm text-[#6B7280] line-clamp-2 leading-relaxed">{p.description}</p>
                </Link>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Pure White News, Activities, Polling Centres & Reports */}
      <section className="bg-white border-b border-[#E5E7EB]">
        <div className="max-w-[1160px] mx-auto px-5 sm:px-8 lg:px-10 py-14 sm:py-18 space-y-12">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-10">
            <div>
              <h2 className="type-editorial-serif text-2xl sm:text-3xl text-[#111827] border-b border-[#E5E7EB] pb-3 mb-5">
                {pageText('location.newsHeading')}
              </h2>
              {locNews.length === 0 ? (
                <p className="text-sm text-[#6B7280] bg-[#F1F2F4] rounded-2xl p-6">
                  {pageText('location.newsEmpty')}
                </p>
              ) : (
                <div className="divide-y divide-[#E5E7EB]">
                  {locNews.map((n) => (
                    <Link key={n.id} to={`/news/${n.slug}`} className="block py-5 group">
                      <p className="text-[11px] uppercase tracking-[0.12em] text-[#8B5CF6] font-semibold mb-1">
                        {n.category} · {formatDate(n.publishedAt || n.createdAt)}
                      </p>
                      <h3 className="text-lg font-semibold text-[#111827] group-hover:text-[#3156A6] transition-colors">
                        {n.title}
                      </h3>
                      <p className="text-sm text-[#6B7280] mt-1 line-clamp-2">{n.summary}</p>
                    </Link>
                  ))}
                </div>
              )}
            </div>

            <div>
              <h2 className="type-editorial-serif text-2xl sm:text-3xl text-[#111827] border-b border-[#E5E7EB] pb-3 mb-5">
                {pageText('location.activitiesHeading')}
              </h2>
              {locActivities.length === 0 ? (
                <p className="text-sm text-[#6B7280] bg-[#F1F2F4] rounded-2xl p-6">
                  {pageText('location.activitiesEmpty')}
                </p>
              ) : (
                <div className="divide-y divide-[#E5E7EB]">
                  {locActivities.map((a) => (
                    <Link key={a.id} to={`/activities/${a.id}`} className="block py-5 group">
                      <p className="text-[11px] font-mono-data text-[#F4726B] font-semibold mb-1">
                        {formatDate(a.activityDate)} · {a.category}
                      </p>
                      <h3 className="font-semibold text-[#111827] group-hover:text-[#3156A6] text-base transition-colors">
                        {a.title}
                      </h3>
                      <p className="text-sm text-[#6B7280] mt-1 leading-relaxed line-clamp-2">{a.description}</p>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-10">
            <div>
              <div className="flex items-end justify-between border-b border-[#E5E7EB] pb-3 mb-5">
                <h2 className="type-editorial-serif text-2xl sm:text-3xl text-[#111827]">
                  {pageText('location.pollingHeading')}
                </h2>
                <Link to="/polling-centres" className="text-xs font-semibold text-[#3156A6] hover:text-[#8B5CF6]">
                  View all →
                </Link>
              </div>
              {locCentres.length === 0 ? (
                <p className="text-sm text-[#6B7280] bg-[#F1F2F4] rounded-2xl p-6">
                  {pageText('location.pollingEmpty')}
                </p>
              ) : (
                <ul className="divide-y divide-[#E5E7EB]">
                  {locCentres.map((pc) => (
                    <li key={pc.id} className="py-3.5 flex items-center justify-between text-sm">
                      <span className="font-medium text-[#111827]">{pc.name}</span>
                      <span className="text-xs text-[#6B7280]">
                        {pc.coordinatesVerified ? 'GPS Verified' : 'Pending GPS'}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div>
              <h2 className="type-editorial-serif text-2xl sm:text-3xl text-[#111827] border-b border-[#E5E7EB] pb-3 mb-5">
                {pageText('location.reportsHeading')}
              </h2>
              {locReports.length === 0 ? (
                <p className="text-sm text-[#6B7280] bg-[#F1F2F4] rounded-2xl p-6">
                  {pageText('location.reportsEmpty')}
                </p>
              ) : (
                <ul className="divide-y divide-[#E5E7EB]">
                  {locReports.map((r) => (
                    <li key={r.id} className="py-4 flex items-start justify-between gap-3">
                      <div>
                        <p className="font-semibold text-[#111827]">{r.title}</p>
                        <p className="text-xs text-[#6B7280] mt-0.5">{r.summary}</p>
                      </div>
                      <FileText className="w-4 h-4 text-[#3156A6] shrink-0 mt-1" />
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Warm Grey Media Strip */}
      {(locPhotos.length > 0 || locVideos.length > 0) && (
        <section className="surface-warm-grey">
          <div className="max-w-[1160px] mx-auto px-5 sm:px-8 lg:px-10 py-14 sm:py-18">
            <h2 className="type-section font-semibold text-[#111827] mb-6">
              {pageText('location.mediaHeading')}
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
              {locPhotos.map((m) => (
                <Link
                  key={m.id}
                  to="/gallery"
                  className="bg-white border border-[#E5E7EB] rounded-2xl overflow-hidden card-ig-hover group"
                >
                  <ImageWithFallback
                    src={m.url}
                    alt={m.title}
                    aspectClass="aspect-square"
                    className="transition-transform duration-500 group-hover:scale-[1.05]"
                  />
                  <p className="p-3 text-xs font-medium text-[#111827] truncate">{m.title}</p>
                </Link>
              ))}
              {locVideos.map((v) => (
                <Link
                  key={v.id}
                  to="/videos"
                  className="surface-ig-hero text-white rounded-2xl p-5 flex flex-col justify-center hover:opacity-95 transition-opacity"
                >
                  <p className="text-[11px] uppercase tracking-[0.16em] font-semibold text-[#F5ECD9] mb-1.5">
                    Video
                  </p>
                  <p className="text-sm font-semibold text-white">{v.title}</p>
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}
    </div>
  );
};
