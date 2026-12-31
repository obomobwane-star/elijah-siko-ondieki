import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Compass, MapPin, Search, ShieldCheck } from 'lucide-react';
import { usePortal } from '../contexts/PortalContext';
import { AnimatedCounter, Reveal } from '../components/MotionPrimitives';

export const PollingCentresPage: React.FC = () => {
  const { pollingCentres, locations, locationNameBySlug, subLocationNameBySlug } = usePortal();
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [locFilter, setLocFilter] = useState('');

  const filtered = useMemo(() => {
    return pollingCentres.filter((pc) => {
      if (typeFilter && pc.centreType !== typeFilter) return false;
      if (locFilter && pc.locationSlug !== locFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          pc.name.toLowerCase().includes(q) ||
          (pc.code || '').toLowerCase().includes(q) ||
          (pc.locationSlug || '').toLowerCase().includes(q) ||
          (pc.notes || '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [pollingCentres, typeFilter, locFilter, search]);

  const schoolCount = pollingCentres.filter((p) => p.centreType === 'primary_school').length;
  const teaCount = pollingCentres.filter((p) => p.centreType === 'tea_buying_centre').length;
  const gpsCount = pollingCentres.filter((p) => p.coordinatesVerified).length;

  return (
    <div className="bg-[#FAF9F6] min-h-full">
      {/* Independent Royal-Violet Hero */}
      <section className="surface-royal text-white relative overflow-hidden">
        <div
          aria-hidden="true"
          className="animate-float-slow pointer-events-none absolute -top-20 -right-16 w-[320px] h-[320px] rounded-full opacity-25 blur-3xl"
          style={{ background: 'radial-gradient(circle, #F4726B 0%, transparent 70%)' }}
        />
        <div className="relative max-w-[1200px] mx-auto px-5 sm:px-8 py-14 sm:py-18">
          <Link
            to="/locations"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-white/80 hover:text-white mb-6 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Back to Locations
          </Link>
          <Reveal>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#C6A46A] mb-3 inline-flex items-center gap-2">
              <Compass className="w-4 h-4" /> Electoral Geography Directory
            </p>
            <h1 className="type-display text-white max-w-3xl mb-3">
              Polling Centres across Esise Ward
            </h1>
            <p className="text-sm sm:text-base text-white/80 max-w-2xl leading-relaxed">
              Browse primary schools, tea buying centres, and community venues recorded in the database. Preliminary entries pending field GPS confirmation are clearly labelled.
            </p>
          </Reveal>

          <div className="mt-9 grid grid-cols-2 sm:grid-cols-4 gap-4 max-w-3xl">
            {[
              { label: 'Total Centres', value: pollingCentres.length },
              { label: 'Primary Schools', value: schoolCount },
              { label: 'Tea Buying Centres', value: teaCount },
              { label: 'GPS Verified', value: gpsCount },
            ].map((stat) => (
              <div key={stat.label} className="glass-card-dark rounded-2xl p-4">
                <p className="font-display text-2xl sm:text-3xl font-bold text-white tabular-nums">
                  <AnimatedCounter value={stat.value} />
                </p>
                <p className="text-[11px] text-white/70 uppercase tracking-wider mt-0.5">{stat.label}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Search & Filter Controls */}
      <section className="max-w-[1200px] mx-auto px-5 sm:px-8 py-10 sm:py-14 space-y-6">
        <div className="bg-white border border-[#E5E7EB] rounded-2xl p-4 shadow-apple-sm grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="relative lg:col-span-2">
            <Search className="w-4 h-4 text-[#6B7280] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search centre name, code, or notes..."
              className="w-full pl-10 pr-4 py-2.5 bg-[#F1F2F4] border border-transparent rounded-xl text-sm text-[#111827] placeholder:text-[#9CA3AF] focus:outline-none focus:bg-white focus:border-[#8B5CF6]/50 min-h-[42px]"
            />
          </div>
          <select
            value={locFilter}
            onChange={(e) => setLocFilter(e.target.value)}
            className="px-3.5 py-2.5 bg-[#F1F2F4] border border-transparent rounded-xl text-sm text-[#111827] focus:outline-none focus:bg-white focus:border-[#8B5CF6]/50 min-h-[42px]"
          >
            <option value="">All Locations</option>
            {locations.map((loc) => (
              <option key={loc.id} value={loc.slug}>{loc.name}</option>
            ))}
          </select>
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="px-3.5 py-2.5 bg-[#F1F2F4] border border-transparent rounded-xl text-sm text-[#111827] focus:outline-none focus:bg-white focus:border-[#8B5CF6]/50 min-h-[42px]"
          >
            <option value="">All Centre Types</option>
            <option value="primary_school">Primary Schools</option>
            <option value="tea_buying_centre">Tea Buying Centres</option>
            <option value="other">Other Venues</option>
          </select>
        </div>

        {/* Interactive Polling Centre Cards */}
        {filtered.length === 0 ? (
          <div className="bg-white border border-dashed border-[#D1D5DB] rounded-3xl p-12 text-center">
            <Compass className="w-8 h-8 text-[#9CA3AF] mx-auto mb-3" />
            <p className="font-display text-lg font-bold text-[#111827]">No polling centres match your filter</p>
            <p className="text-sm text-[#6B7280] mt-1">Try adjusting your search query or location filter.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filtered.map((pc, idx) => (
              <article
                key={pc.id}
                className="card-ig-hover bg-white border border-[#E5E7EB] rounded-2xl p-5 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <span className="font-mono-data text-xs font-bold text-[#8B5CF6]">
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                        pc.coordinatesVerified
                          ? 'bg-emerald-50 text-emerald-700'
                          : pc.verified
                            ? 'bg-[#EDE9FE] text-[#8B5CF6]'
                            : 'bg-[#F1F2F4] text-[#6B7280]'
                      }`}
                    >
                      <ShieldCheck className="w-3 h-3" />
                      {pc.coordinatesVerified ? 'GPS Verified' : pc.verified ? 'Verified' : 'Preliminary'}
                    </span>
                  </div>
                  <h2 className="font-display text-base font-bold text-[#111827] leading-snug mb-1.5">
                    {pc.name}
                  </h2>
                  <p className="text-xs font-medium text-[#3156A6]">
                    {pc.centreType === 'tea_buying_centre'
                      ? 'Tea Buying Centre'
                      : pc.centreType === 'primary_school'
                        ? 'Primary School'
                        : 'Community Venue'}
                  </p>
                  {pc.notes && (
                    <p className="text-xs text-[#6B7280] mt-2 line-clamp-2 leading-relaxed">{pc.notes}</p>
                  )}
                </div>

                <div className="mt-4 pt-3 border-t border-[#F1F2F4] flex items-center justify-between text-xs text-[#6B7280]">
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-[#F4726B]" />
                    {pc.locationSlug ? (
                      <Link
                        to={`/locations/${pc.locationSlug}`}
                        className="font-semibold text-[#111827] hover:text-[#3156A6]"
                      >
                        {locationNameBySlug(pc.locationSlug)}
                        {pc.subLocationSlug ? ` / ${subLocationNameBySlug(pc.subLocationSlug)}` : ''}
                      </Link>
                    ) : (
                      <span>Pending assignment</span>
                    )}
                  </span>
                  {pc.code && <span className="font-mono-data text-[11px]">{pc.code}</span>}
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
