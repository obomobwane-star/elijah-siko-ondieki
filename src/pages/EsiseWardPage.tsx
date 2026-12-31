import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, MapPin, Search, Vote } from 'lucide-react';
import { usePortal } from '../contexts/PortalContext';
import { EsiseWardMap } from '../components/EsiseWardMap';
import { ImageWithFallback } from '../components/ImageWithFallback';
import { Reveal, StaggerGrid, StaggerItem } from '../components/MotionPrimitives';
import { locationFallbackImage } from '../lib/assets';

export const EsiseWardPage: React.FC = () => {
  const {
    locations,
    subLocations,
    pollingCentres,
    projects,
    newsArticles,
    activities,
    locationNameBySlug,
    subLocationNameBySlug,
    pageText,
  } = usePortal();

  const [pcSearch, setPcSearch] = useState('');
  const [pcTypeFilter, setPcTypeFilter] = useState('');

  const filteredCentres = useMemo(() => {
    return pollingCentres.filter((pc) => {
      if (pcTypeFilter && pc.centreType !== pcTypeFilter) return false;
      if (pcSearch.trim()) {
        const q = pcSearch.toLowerCase();
        return (
          pc.name.toLowerCase().includes(q) ||
          (pc.code || '').toLowerCase().includes(q) ||
          (pc.locationSlug || '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [pollingCentres, pcSearch, pcTypeFilter]);

  return (
    <div>
      {/* Vibrant Gradient Masthead + Interactive Map */}
      <section className="surface-ig-hero text-white relative overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 right-0 w-96 h-96 rounded-full bg-[#F4726B]/22 blur-3xl animate-float-slow"
        />
        <div className="relative max-w-[1160px] mx-auto px-5 sm:px-8 lg:px-10 py-14 sm:py-20">
          <Reveal>
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
              <div>
                <p className="inline-flex items-center gap-2 text-[11px] uppercase tracking-[0.2em] text-[#F5ECD9] font-semibold mb-3">
                  <MapPin className="w-3.5 h-3.5" />
                  {pageText('ward.eyebrow')}
                </p>
                <h1 className="type-display font-semibold text-white max-w-4xl mb-4">
                  {pageText('ward.title')}
                </h1>
                <p className="text-base sm:text-lg text-white/82 max-w-2xl leading-relaxed">
                  {pageText('ward.intro')}
                </p>
              </div>
              <Link
                to="/polling-centres"
                className="inline-flex items-center gap-2 px-5 py-3 rounded-full bg-white text-[#111827] text-sm font-semibold hover:bg-[#FAF9F6] transition-colors shrink-0 min-h-[44px] shadow-md"
              >
                <Vote className="w-4 h-4 text-[#8B5CF6]" />
                Polling Centres ({pollingCentres.length})
              </Link>
            </div>
            <div className="mt-8 flex flex-wrap gap-3 text-xs font-mono-data">
              <span className="px-3.5 py-1.5 rounded-full bg-white/14 border border-white/18 text-white">
                {locations.length} locations
              </span>
              <span className="px-3.5 py-1.5 rounded-full bg-white/14 border border-white/18 text-white">
                {subLocations.length} sub-locations
              </span>
              <span className="px-3.5 py-1.5 rounded-full bg-white/14 border border-white/18 text-white">
                {pollingCentres.length} polling centres
              </span>
            </div>
          </Reveal>
        </div>
      </section>

      {/* Interactive Map Band */}
      <section className="surface-warm-grey border-b border-[#E5E7EB]">
        <div className="max-w-[1160px] mx-auto px-5 sm:px-8 lg:px-10 py-10 sm:py-14">
          <Reveal>
            <h2 className="sr-only">{pageText('ward.mapHeading')}</h2>
            <div className="rounded-3xl overflow-hidden shadow-md bg-white border border-[#E5E7EB]">
              <EsiseWardMap heightClass="h-[440px] sm:h-[500px]" />
            </div>
          </Reveal>
        </div>
      </section>

      {/* Story-Ring Location Cards */}
      <section className="bg-white border-b border-[#E5E7EB]">
        <div className="max-w-[1160px] mx-auto px-5 sm:px-8 lg:px-10 py-16 sm:py-22">
          <Reveal className="mb-10">
            <p className="text-[11px] uppercase tracking-[0.2em] text-[#9A7B42] font-semibold mb-2">
              Administrative Chapters
            </p>
            <h2 className="type-section font-semibold text-[#111827]">
              {pageText('ward.locationsHeading')}
            </h2>
          </Reveal>

          <StaggerGrid className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {locations.map((loc, idx) => {
              const subs = subLocations.filter((s) => s.locationSlug === loc.slug);
              const pCount = projects.filter((p) => p.locationSlug === loc.slug).length;
              const nCount = newsArticles.filter(
                (n) => n.primaryLocationSlug === loc.slug || n.locationSlugs?.includes(loc.slug)
              ).length;
              const aCount = activities.filter((a) => a.locationSlug === loc.slug).length;

              return (
                <StaggerItem key={loc.id}>
                  <article className="bg-white border border-[#E5E7EB] rounded-3xl overflow-hidden card-ig-hover flex flex-col h-full group">
                    <Link to={`/locations/${loc.slug}`} className="block overflow-hidden bg-[#F1F2F4] relative">
                      <ImageWithFallback
                        src={loc.imageUrl || locationFallbackImage(loc.slug)}
                        alt={loc.name}
                        aspectClass="aspect-[4/3]"
                        className="transition-transform duration-700 group-hover:scale-[1.05]"
                      />
                      <span className="absolute top-3.5 left-3.5 px-3 py-1 rounded-full bg-[#111827]/75 backdrop-blur-md text-white text-[11px] font-mono-data">
                        {String(idx + 1).padStart(2, '0')} · {loc.verified ? 'Verified' : 'Preliminary'}
                      </span>
                    </Link>

                    <div className="p-6 flex flex-col flex-1">
                      <div className="flex items-center gap-3 mb-3">
                        <div className="story-ring rounded-full p-[2px] shrink-0">
                          <div className="w-10 h-10 rounded-full bg-white flex items-center justify-center overflow-hidden">
                            <MapPin className="w-4 h-4 text-[#8B5CF6]" />
                          </div>
                        </div>
                        <Link
                          to={`/locations/${loc.slug}`}
                          className="text-xl sm:text-2xl font-semibold text-[#111827] group-hover:text-[#3156A6] transition-colors"
                        >
                          {loc.name}
                        </Link>
                      </div>

                      <p className="text-xs font-mono-data text-[#6B7280] tabular-nums pb-4 border-b border-[#E5E7EB]">
                        {pCount} projects · {nCount} news · {aCount} activities
                      </p>

                      <div className="pt-4 mb-6 flex-1">
                        <p className="text-[11px] uppercase tracking-[0.16em] text-[#9CA3AF] font-semibold mb-2.5">
                          Sub-locations
                        </p>
                        <ul className="space-y-2">
                          {subs.map((sub) => (
                            <li key={sub.id}>
                              <Link
                                to={`/locations/${loc.slug}/${sub.slug}`}
                                className="text-sm font-medium text-[#111827] hover:text-[#8B5CF6] inline-flex items-center gap-1.5 transition-colors"
                              >
                                {sub.name}
                                <ArrowRight className="w-3.5 h-3.5 text-[#9CA3AF]" />
                              </Link>
                            </li>
                          ))}
                        </ul>
                      </div>

                      <Link
                        to={`/locations/${loc.slug}`}
                        className="inline-flex items-center justify-center gap-2 py-3 px-5 rounded-full ig-gradient text-white text-xs font-semibold hover:opacity-95 transition-opacity min-h-[44px]"
                      >
                        Explore {loc.name} <ArrowRight className="w-3.5 h-3.5" />
                      </Link>
                    </div>
                  </article>
                </StaggerItem>
              );
            })}
          </StaggerGrid>
        </div>
      </section>

      {/* Soft Ivory Polling Centres Preview Register */}
      <section className="surface-ivory">
        <div className="max-w-[1160px] mx-auto px-5 sm:px-8 lg:px-10 py-16 sm:py-22">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-5 mb-8">
            <div>
              <p className="text-[11px] uppercase tracking-[0.2em] text-[#8B5CF6] font-semibold mb-2">
                Electoral Geography
              </p>
              <h2 className="type-section font-semibold text-[#111827]">
                {pageText('ward.pollingHeading')}{' '}
                <span className="font-mono-data text-lg text-[#6B7280] font-normal tabular-nums">
                  ({pollingCentres.length})
                </span>
              </h2>
              <p className="text-sm text-[#6B7280] mt-1.5 max-w-xl">
                {pageText('ward.pollingIntro')}
              </p>
            </div>
            <div className="flex flex-col sm:flex-row gap-2.5">
              <div className="relative">
                <Search className="w-4 h-4 text-[#9CA3AF] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={pcSearch}
                  onChange={(e) => setPcSearch(e.target.value)}
                  placeholder="Search polling centre..."
                  className="pl-10 pr-4 py-2.5 bg-white border border-[#E5E7EB] rounded-full text-sm text-[#111827] placeholder:text-[#9CA3AF] focus:outline-none focus:border-[#8B5CF6] w-full sm:w-64 transition-colors min-h-[42px]"
                />
              </div>
              <select
                value={pcTypeFilter}
                onChange={(e) => setPcTypeFilter(e.target.value)}
                className="px-4 py-2.5 bg-white border border-[#E5E7EB] rounded-full text-sm text-[#111827] focus:outline-none focus:border-[#8B5CF6] transition-colors min-h-[42px]"
              >
                <option value="">All Centre Types</option>
                <option value="primary_school">Primary Schools</option>
                <option value="tea_buying_centre">Tea Buying Centres</option>
                <option value="other">Other</option>
              </select>
            </div>
          </div>

          <div className="bg-white border border-[#E5E7EB] rounded-3xl overflow-x-auto shadow-sm">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E5E7EB] bg-[#FAF9F6] text-[11px] uppercase tracking-[0.12em] text-[#6B7280]">
                  <th className="py-4 px-5 font-semibold">#</th>
                  <th className="py-4 px-5 font-semibold">Polling Centre Name</th>
                  <th className="py-4 px-5 font-semibold">Type</th>
                  <th className="py-4 px-5 font-semibold">Location</th>
                  <th className="py-4 px-5 font-semibold">Sub-location</th>
                  <th className="py-4 px-5 font-semibold">Verification</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E7EB] text-sm">
                {filteredCentres.map((pc, idx) => (
                  <tr key={pc.id} className="hover:bg-[#F1F2F4]/60 transition-colors">
                    <td className="py-3.5 px-5 font-mono-data text-xs text-[#9CA3AF] tabular-nums">
                      {String(idx + 1).padStart(2, '0')}
                    </td>
                    <td className="py-3.5 px-5 font-medium text-[#111827]">{pc.name}</td>
                    <td className="py-3.5 px-5 text-[#374151]">
                      {pc.centreType === 'tea_buying_centre'
                        ? 'Tea Buying Centre'
                        : pc.centreType === 'primary_school'
                        ? 'Primary School'
                        : 'Other'}
                    </td>
                    <td className="py-3.5 px-5 text-[#6B7280]">
                      {pc.locationSlug ? (
                        <Link
                          to={`/locations/${pc.locationSlug}`}
                          className="text-[#3156A6] hover:text-[#8B5CF6] font-medium hover:underline underline-offset-2"
                        >
                          {locationNameBySlug(pc.locationSlug)}
                        </Link>
                      ) : (
                        <span className="text-[#9CA3AF]">Pending assignment</span>
                      )}
                    </td>
                    <td className="py-3.5 px-5 text-[#6B7280]">
                      {pc.subLocationSlug ? subLocationNameBySlug(pc.subLocationSlug) : '—'}
                    </td>
                    <td className="py-3.5 px-5 text-xs font-medium text-[#6B7280]">
                      {pc.coordinatesVerified ? 'GPS Verified' : pc.verified ? 'Admin Verified' : 'Preliminary'}
                    </td>
                  </tr>
                ))}
                {filteredCentres.length === 0 && (
                  <tr>
                    <td colSpan={6} className="py-12 px-5 text-center text-[#6B7280] text-sm">
                      {pageText('ward.pollingEmpty')}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          <div className="mt-6 text-right">
            <Link
              to="/polling-centres"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#3156A6] hover:text-[#8B5CF6] transition-colors"
            >
              Open full Polling Centres directory <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
};
