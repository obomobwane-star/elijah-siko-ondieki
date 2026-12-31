import React from 'react';
import { SlidersHorizontal } from 'lucide-react';
import { usePortal } from '../contexts/PortalContext';

interface Props {
  locationSlug: string;
  subLocationSlug: string;
  pollingCentreId: string;
  onChangeLocation: (slug: string) => void;
  onChangeSubLocation: (slug: string) => void;
  onChangePollingCentre: (id: string) => void;
}

export const GeoFilterBar: React.FC<Props> = ({
  locationSlug,
  subLocationSlug,
  pollingCentreId,
  onChangeLocation,
  onChangeSubLocation,
  onChangePollingCentre,
}) => {
  const { locations, subLocations, pollingCentres } = usePortal();

  const visibleSubs = locationSlug
    ? subLocations.filter((s) => s.locationSlug === locationSlug)
    : subLocations;

  const visibleCentres = pollingCentres.filter((pc) => {
    if (subLocationSlug && pc.subLocationSlug) {
      return pc.subLocationSlug === subLocationSlug;
    }
    if (locationSlug && pc.locationSlug) {
      return pc.locationSlug === locationSlug;
    }
    return true;
  });

  const selectClass =
    'w-full bg-[#F1F2F4] border border-transparent rounded-xl px-3.5 py-2.5 text-sm text-[#111827] focus:bg-white focus:border-[#8B5CF6]/50 focus:outline-none transition-colors min-h-[42px]';

  const hasFilter = Boolean(locationSlug || subLocationSlug || pollingCentreId);

  return (
    <div className="bg-white border border-[#E5E7EB] rounded-2xl p-4 sm:p-5 shadow-apple-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3.5">
        <p className="inline-flex items-center gap-2 text-xs font-bold text-[#111827]">
          <SlidersHorizontal className="w-3.5 h-3.5 text-[#8B5CF6]" />
          Filter by Location
        </p>
        <div className="flex items-center gap-3 text-xs text-[#6B7280]">
          <span>Nyamira County · Borabu · Esise Ward</span>
          {hasFilter && (
            <button
              type="button"
              onClick={() => {
                onChangeLocation('');
                onChangeSubLocation('');
                onChangePollingCentre('');
              }}
              className="text-[#8B5CF6] font-semibold hover:text-[#111827] transition-colors whitespace-nowrap"
            >
              Reset
            </button>
          )}
        </div>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <div>
          <label className="block text-[11px] font-medium text-[#6E6E73] mb-1.5">Location</label>
          <select
            value={locationSlug}
            onChange={(e) => {
              onChangeLocation(e.target.value);
              onChangeSubLocation('');
              onChangePollingCentre('');
            }}
            className={selectClass}
          >
            <option value="">All Esise Ward Locations</option>
            {locations.map((loc) => (
              <option key={loc.id} value={loc.slug}>
                {loc.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-[11px] font-medium text-[#6E6E73] mb-1.5">Sub-location</label>
          <select
            value={subLocationSlug}
            onChange={(e) => {
              onChangeSubLocation(e.target.value);
              onChangePollingCentre('');
            }}
            className={selectClass}
          >
            <option value="">All Sub-locations</option>
            {visibleSubs.map((sub) => (
              <option key={sub.id} value={sub.slug}>
                {sub.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-[11px] font-medium text-[#6E6E73] mb-1.5">Polling Centre</label>
          <select
            value={pollingCentreId}
            onChange={(e) => onChangePollingCentre(e.target.value)}
            className={selectClass}
          >
            <option value="">All Polling Centres ({visibleCentres.length})</option>
            {visibleCentres.map((pc) => (
              <option key={pc.id} value={pc.id}>
                {pc.name}
              </option>
            ))}
          </select>
        </div>
      </div>
    </div>
  );
};
