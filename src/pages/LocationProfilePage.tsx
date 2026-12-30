import React from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, FileText } from 'lucide-react';
import { isArticlePubliclyVisible, usePortal } from '../contexts/PortalContext';
import { EsiseWardMap } from '../components/EsiseWardMap';
import { ImageWithFallback } from '../components/ImageWithFallback';
import { AnimatedCounter } from '../components/MotionPrimitives';
import { locationFallbackImage } from '../lib/assets';
import { formatDate } from '../lib/utils';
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
  } = usePortal();

  const location = locations.find((l) => l.slug === locationSlug);
  const subLocation = subLocationSlug
    ? subLocations.find((s) => s.slug === subLocationSlug && s.locationSlug === locationSlug)
    : undefined;

  if (!location) {
    return (
      <div className="max-w-[1280px] mx-auto px-5 md:px-8 py-20 text-center">
        <h1 className="font-serif-display text-4xl font-semibold text-[#071B63] mb-3">
          Location Not Found
        </h1>
        <p className="text-[#68738A] mb-6">
          This geographical record does not exist in Esise Ward.
        </p>
        <Link to="/esise-ward" className="inline-block px-5 py-2.5 rounded-lg bg-[#1554C7] hover:bg-[#071B63] text-white text-sm font-semibold transition-colors">
          Back to Esise Ward
        </Link>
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

  return (
    <div>
      <section className="bg-navy-gradient text-white relative overflow-hidden">
        <div className="absolute -top-24 -right-24 w-72 h-72 rounded-full bg-[#E6007E]/20 blur-3xl pointer-events-none" />
        <div className="max-w-[1280px] mx-auto px-5 md:px-8 py-14 md:py-16 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center relative z-10">
          <div className="lg:col-span-7">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#FF8ACA] font-semibold uppercase tracking-[0.16em] mb-4">
              <Link to="/esise-ward" className="hover:text-white inline-flex items-center gap-1 transition-colors">
                <ArrowLeft className="w-3.5 h-3.5" /> Esise Ward
              </Link>
              <span className="text-white/40">/</span>
              {subLocation ? (
                <>
                  <Link to={`/esise-ward/${location.slug}`} className="hover:text-white transition-colors">
                    {location.name}
                  </Link>
                  <span className="text-white/40">/</span>
                  <span>{subLocation.name}</span>
                </>
              ) : (
                <span>{location.name}</span>
              )}
            </div>
            <h1 className="font-serif-display text-4xl md:text-5xl font-semibold text-white mb-4">
              {pageTitle}
            </h1>
            <p className="text-sm text-white/85 leading-relaxed max-w-2xl mb-4">
              {pageDesc}
            </p>
            <p className="text-xs text-white/70">
              {location.county} · {location.constituency} · {location.wardName} ·{' '}
              {(subLocation ? subLocation.verified : location.verified)
                ? 'Verified Administrative Record'
                : 'Preliminary Unverified Record'}
            </p>
          </div>
          <div className="lg:col-span-5">
            <ImageWithFallback
              src={location.imageUrl || locationFallbackImage(location.slug)}
              alt={pageTitle}
              aspectClass="aspect-[4/3]"
              className="border border-white/20 rounded-xl overflow-hidden shadow-lg"
            />
          </div>
        </div>
      </section>

      {/* Dynamic Statistics */}
      <section className="bg-white border-b border-[#E4E9F2]">
        <div className="max-w-[1280px] mx-auto px-5 md:px-8 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 divide-y sm:divide-y-0 sm:divide-x divide-[#E4E9F2]">
          {[
            { label: 'Projects', val: locProjects.length },
            { label: 'Proposals', val: locProposals.length },
            { label: 'News Articles', val: locNews.length },
            { label: 'Activities', val: locActivities.length },
            { label: 'Polling Centres', val: locCentres.length },
            { label: 'Reports', val: locReports.length },
          ].map((stat) => (
            <div key={stat.label} className="py-5 px-4 first:pl-0">
              <p className="font-mono-data text-2xl font-semibold text-[#071B63] tabular-nums">
                <AnimatedCounter value={stat.val} />
              </p>
              <p className="text-xs uppercase tracking-[0.12em] text-[#68738A] mt-1">
                {stat.label}
              </p>
            </div>
          ))}
        </div>
      </section>

      <div className="max-w-[1280px] mx-auto px-5 md:px-8 py-14 space-y-16">
        {!subLocation && childSubs.length > 0 && (
          <section>
            <h2 className="font-serif-display text-3xl font-semibold text-[#071B63] mb-5">
              Sub-locations in {location.name}
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {childSubs.map((sub) => (
                <Link
                  key={sub.id}
                  to={`/esise-ward/${location.slug}/${sub.slug}`}
                  className="bg-white border border-[#E4E9F2] rounded-xl shadow-sm hover:border-[#1554C7] p-6 transition-all"
                >
                  <p className="text-xs font-medium text-[#7025D6] mb-1">
                    {sub.verified ? 'Verified' : 'Preliminary Record'}
                  </p>
                  <h3 className="font-serif-display text-2xl font-semibold text-[#071B63] mb-2">
                    {sub.name}
                  </h3>
                  <p className="text-sm text-[#68738A] mb-3">{sub.description}</p>
                  <span className="text-xs font-semibold text-[#1554C7] hover:text-[#E6007E] inline-flex items-center gap-1">
                    Open sub-location profile <ArrowRight className="w-3.5 h-3.5" />
                  </span>
                </Link>
              ))}
            </div>
          </section>
        )}

        <section>
          <h2 className="font-serif-display text-3xl font-semibold text-[#071B63] mb-5">
            {pageTitle} Map View
          </h2>
          <EsiseWardMap heightClass="h-[380px]" focusLocationSlug={location.slug} />
        </section>

        {/* Projects */}
        <section>
          <div className="flex items-end justify-between border-b border-[#071B63]/20 pb-3 mb-6">
            <h2 className="font-serif-display text-3xl font-semibold text-[#071B63]">
              Projects &amp; Development Proposals
            </h2>
            <Link to={`/projects?location=${location.slug}`} className="text-xs font-semibold text-[#1554C7] hover:text-[#E6007E] uppercase tracking-wider transition-colors">
              Filter in Register
            </Link>
          </div>
          {locProjects.length === 0 ? (
            <p className="text-sm text-[#68738A] bg-white border border-[#E4E9F2] rounded-xl shadow-sm p-6">
              No projects or proposals have been assigned to {pageTitle} yet.
            </p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {locProjects.map((p) => (
                <Link
                  key={p.id}
                  to={`/projects/${p.id}`}
                  className="bg-white border border-[#E4E9F2] rounded-xl shadow-sm hover:border-[#1554C7] p-5 transition-all block"
                >
                  <p className="text-xs text-[#68738A] mb-1">
                    {p.refNumber} · {STATUS_LABELS[p.status]}
                  </p>
                  <h3 className="font-serif-display text-xl font-semibold text-[#071B63] mb-1">
                    {p.title}
                  </h3>
                  <p className="text-xs font-semibold text-[#E6007E] mb-2">{OWNERSHIP_LABELS[p.ownershipType]}</p>
                  <p className="text-sm text-[#68738A] line-clamp-2">{p.description}</p>
                </Link>
              ))}
            </div>
          )}
        </section>

        {/* News & Activities */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-10">
          <section>
            <h2 className="font-serif-display text-3xl font-semibold text-[#071B63] border-b border-[#071B63]/20 pb-3 mb-5">
              News Articles
            </h2>
            {locNews.length === 0 ? (
              <p className="text-sm text-[#68738A] bg-white border border-[#E4E9F2] rounded-xl shadow-sm p-6">
                No news articles linked to {pageTitle} yet.
              </p>
            ) : (
              <div className="divide-y divide-[#E4E9F2] bg-white border border-[#E4E9F2] rounded-xl shadow-sm overflow-hidden">
                {locNews.map((n) => (
                  <Link key={n.id} to={`/news/${n.slug}`} className="block p-5 hover:bg-[#F5F7FC] transition-colors">
                    <p className="text-xs text-[#68738A] mb-1">
                      {n.category} · {formatDate(n.publishedAt || n.createdAt)}
                    </p>
                    <h3 className="font-serif-display text-xl font-semibold text-[#071B63]">
                      {n.title}
                    </h3>
                    <p className="text-sm text-[#68738A] mt-1 line-clamp-2">{n.summary}</p>
                  </Link>
                ))}
              </div>
            )}
          </section>

          <section>
            <h2 className="font-serif-display text-3xl font-semibold text-[#071B63] border-b border-[#071B63]/20 pb-3 mb-5">
              Community Activities
            </h2>
            {locActivities.length === 0 ? (
              <p className="text-sm text-[#68738A] bg-white border border-[#E4E9F2] rounded-xl shadow-sm p-6">
                No community activities recorded for {pageTitle} yet.
              </p>
            ) : (
              <div className="divide-y divide-[#E4E9F2] bg-white border border-[#E4E9F2] rounded-xl shadow-sm overflow-hidden">
                {locActivities.map((a) => (
                  <div key={a.id} className="p-5">
                    <p className="text-xs text-[#68738A] mb-1">
                      {formatDate(a.activityDate)} · {a.category}
                    </p>
                    <h3 className="font-semibold text-[#071B63]">{a.title}</h3>
                    <p className="text-sm text-[#68738A] mt-1">{a.description}</p>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* Polling Centres + Reports */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-10">
          <section>
            <h2 className="font-serif-display text-3xl font-semibold text-[#071B63] border-b border-[#071B63]/20 pb-3 mb-5">
              Assigned Polling Centres
            </h2>
            {locCentres.length === 0 ? (
              <p className="text-sm text-[#68738A] bg-white border border-[#E4E9F2] rounded-xl shadow-sm p-6">
                No polling centres have been assigned to {pageTitle} yet. Administrators can map the 23 preliminary centres in the Admin Dashboard.
              </p>
            ) : (
              <ul className="divide-y divide-[#E4E9F2] bg-white border border-[#E4E9F2] rounded-xl shadow-sm overflow-hidden">
                {locCentres.map((pc) => (
                  <li key={pc.id} className="p-4 flex items-center justify-between text-sm">
                    <span className="font-medium text-[#071B63]">{pc.name}</span>
                    <span className="text-xs text-[#68738A]">
                      {pc.coordinatesVerified ? 'GPS Verified' : 'Pending GPS'}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section>
            <h2 className="font-serif-display text-3xl font-semibold text-[#071B63] border-b border-[#071B63]/20 pb-3 mb-5">
              Reports &amp; Publications
            </h2>
            {locReports.length === 0 ? (
              <p className="text-sm text-[#68738A] bg-white border border-[#E4E9F2] rounded-xl shadow-sm p-6">
                No reports assigned to {pageTitle} yet.
              </p>
            ) : (
              <ul className="divide-y divide-[#E4E9F2] bg-white border border-[#E4E9F2] rounded-xl shadow-sm overflow-hidden">
                {locReports.map((r) => (
                  <li key={r.id} className="p-4 flex items-start justify-between gap-3">
                    <div>
                      <p className="font-medium text-[#071B63]">{r.title}</p>
                      <p className="text-xs text-[#68738A] mt-0.5">{r.summary}</p>
                    </div>
                    <FileText className="w-4 h-4 text-[#E6007E] shrink-0 mt-1" />
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        {/* Media */}
        {(locPhotos.length > 0 || locVideos.length > 0) && (
          <section>
            <h2 className="font-serif-display text-3xl font-semibold text-[#071B63] border-b border-[#071B63]/20 pb-3 mb-6">
              Photographs &amp; Videos
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {locPhotos.map((m) => (
                <div key={m.id} className="bg-white border border-[#E4E9F2] rounded-xl overflow-hidden shadow-sm">
                  <ImageWithFallback src={m.url} alt={m.title} />
                  <p className="p-3 text-sm font-medium text-[#071B63] truncate">{m.title}</p>
                </div>
              ))}
              {locVideos.map((v) => (
                <Link key={v.id} to="/video-gallery" className="bg-white border border-[#E4E9F2] rounded-xl shadow-sm p-4 block hover:border-[#1554C7] transition-colors">
                  <p className="text-xs uppercase tracking-wider font-semibold text-[#E6007E] mb-1">Video</p>
                  <p className="text-sm font-medium text-[#071B63]">{v.title}</p>
                </Link>
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
};
