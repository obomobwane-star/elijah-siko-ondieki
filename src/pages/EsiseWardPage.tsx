import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Search } from 'lucide-react';
import { usePortal } from '../contexts/PortalContext';
import { EsiseWardMap } from '../components/EsiseWardMap';
import { ImageWithFallback } from '../components/ImageWithFallback';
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
    <div className="max-w-[1280px] mx-auto px-5 md:px-8 py-12 md:py-16">
      <div className="mb-10 pb-8 border-b border-[#E4E9F2]">
        <p className="text-xs uppercase tracking-[0.18em] text-[#E6007E] font-semibold mb-2">
          Nyamira County · Borabu Constituency
        </p>
        <h1 className="font-serif-display text-4xl md:text-5xl font-semibold text-[#071B63] mb-4">
          Esise Ward Geographical Portal
        </h1>
        <p className="text-base text-[#68738A] max-w-3xl leading-relaxed">
          Explore the configurable administrative hierarchy of Esise Ward across {locations.length} locations, {subLocations.length} sub-locations, and {pollingCentres.length} identified polling centres. Preliminary records are clearly labeled until verified by an administrator.
        </p>
      </div>

      <section className="mb-14">
        <h2 className="font-serif-display text-2xl md:text-3xl font-semibold text-[#071B63] mb-5">
          Interactive Ward Map
        </h2>
        <EsiseWardMap heightClass="h-[500px]" />
      </section>

      <section className="mb-16">
        <h2 className="font-serif-display text-2xl md:text-3xl font-semibold text-[#071B63] mb-6">
          Administrative Locations &amp; Sub-locations
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {locations.map((loc) => {
            const subs = subLocations.filter((s) => s.locationSlug === loc.slug);
            const pCount = projects.filter((p) => p.locationSlug === loc.slug).length;
            const nCount = newsArticles.filter(
              (n) => n.primaryLocationSlug === loc.slug || n.locationSlugs?.includes(loc.slug)
            ).length;
            const aCount = activities.filter((a) => a.locationSlug === loc.slug).length;

            return (
              <div key={loc.id} className="bg-white border border-[#E4E9F2] rounded-xl overflow-hidden shadow-sm hover:shadow-md hover:border-[#1554C7]/40 transition-all flex flex-col">
                <Link to={`/esise-ward/${loc.slug}`}>
                  <ImageWithFallback
                    src={loc.imageUrl || locationFallbackImage(loc.slug)}
                    alt={loc.name}
                    aspectClass="aspect-[4/3]"
                  />
                </Link>
                <div className="p-6 flex-1 flex flex-col">
                  <p className="text-xs font-medium text-[#7025D6] mb-1">
                    {loc.verified ? 'Verified Location' : 'Preliminary Record'}
                  </p>
                  <Link
                    to={`/esise-ward/${loc.slug}`}
                    className="font-serif-display text-2xl font-semibold text-[#071B63] hover:text-[#1554C7] transition-colors mb-2"
                  >
                    {loc.name}
                  </Link>
                  <p className="text-xs text-[#68738A] tabular-nums mb-4">
                    {pCount} projects · {nCount} news · {aCount} activities
                  </p>

                  <div className="border-t border-[#E4E9F2] pt-4 mb-5 flex-1">
                    <p className="text-[11px] uppercase tracking-[0.14em] text-[#68738A] font-semibold mb-2">
                      Sub-locations
                    </p>
                    <ul className="space-y-2">
                      {subs.map((sub) => (
                        <li key={sub.id}>
                          <Link
                            to={`/esise-ward/${loc.slug}/${sub.slug}`}
                            className="text-sm font-medium text-[#17213A] hover:text-[#1554C7] inline-flex items-center gap-1.5 transition-colors"
                          >
                            {sub.name}
                            <ArrowRight className="w-3 h-3 text-[#E6007E]" />
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <Link
                    to={`/esise-ward/${loc.slug}`}
                    className="inline-flex items-center justify-center py-2.5 px-4 rounded-lg bg-[#1554C7] text-white text-xs font-semibold hover:bg-[#071B63] transition-colors shadow-sm"
                  >
                    Open {loc.name} Profile
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <section>
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-5">
          <div>
            <h2 className="font-serif-display text-2xl md:text-3xl font-semibold text-[#071B63]">
              Polling Centres Directory ({pollingCentres.length})
            </h2>
            <p className="text-sm text-[#68738A] mt-1">
              Initial preliminary list of identified polling centres. Administrative links and GPS coordinates are updated upon verification.
            </p>
          </div>
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative">
              <Search className="w-4 h-4 text-[#68738A] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={pcSearch}
                onChange={(e) => setPcSearch(e.target.value)}
                placeholder="Search polling centre..."
                className="pl-9 pr-3 py-2 border border-[#E4E9F2] rounded-lg bg-white text-sm text-[#17213A] focus:outline-none focus:border-[#1554C7] focus:ring-2 focus:ring-[#1554C7]/15 w-full sm:w-64"
              />
            </div>
            <select
              value={pcTypeFilter}
              onChange={(e) => setPcTypeFilter(e.target.value)}
              className="px-3 py-2 border border-[#E4E9F2] rounded-lg bg-white text-sm text-[#17213A] focus:outline-none focus:border-[#1554C7] focus:ring-2 focus:ring-[#1554C7]/15"
            >
              <option value="">All Centre Types</option>
              <option value="primary_school">Primary Schools</option>
              <option value="tea_buying_centre">Tea Buying Centres</option>
              <option value="other">Other</option>
            </select>
          </div>
        </div>

        <div className="bg-white border border-[#E4E9F2] rounded-xl shadow-sm overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#E4E9F2] bg-[#F5F7FC] text-xs uppercase tracking-wider text-[#68738A]">
                <th className="py-3.5 px-4 font-semibold">#</th>
                <th className="py-3.5 px-4 font-semibold">Polling Centre Name</th>
                <th className="py-3.5 px-4 font-semibold">Type</th>
                <th className="py-3.5 px-4 font-semibold">Location</th>
                <th className="py-3.5 px-4 font-semibold">Sub-location</th>
                <th className="py-3.5 px-4 font-semibold">Verification</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E4E9F2] text-sm">
              {filteredCentres.map((pc, idx) => (
                <tr key={pc.id} className="hover:bg-[#F5F7FC]/70 transition-colors">
                  <td className="py-3 px-4 font-mono-data text-xs text-[#68738A] tabular-nums">
                    {String(idx + 1).padStart(2, '0')}
                  </td>
                  <td className="py-3 px-4 font-medium text-[#071B63]">{pc.name}</td>
                  <td className="py-3 px-4 text-[#17213A]">
                    {pc.centreType === 'tea_buying_centre'
                      ? 'Tea Buying Centre'
                      : pc.centreType === 'primary_school'
                      ? 'Primary School'
                      : 'Other'}
                  </td>
                  <td className="py-3 px-4 text-[#68738A]">
                    {pc.locationSlug ? (
                      <Link
                        to={`/esise-ward/${pc.locationSlug}`}
                        className="text-[#1554C7] hover:text-[#E6007E] font-medium underline underline-offset-2"
                      >
                        {locationNameBySlug(pc.locationSlug)}
                      </Link>
                    ) : (
                      <span className="text-[#68738A]/80">Pending assignment</span>
                    )}
                  </td>
                  <td className="py-3 px-4 text-[#68738A]">
                    {pc.subLocationSlug ? subLocationNameBySlug(pc.subLocationSlug) : '—'}
                  </td>
                  <td className="py-3 px-4 text-xs font-medium text-[#68738A]">
                    {pc.coordinatesVerified ? 'GPS Verified' : pc.verified ? 'Admin Verified' : 'Preliminary'}
                  </td>
                </tr>
              ))}
              {filteredCentres.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-10 px-4 text-center text-[#68738A] text-sm">
                    No polling centres match your search filter.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
