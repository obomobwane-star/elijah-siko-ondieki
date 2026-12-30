import React from 'react';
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
    'w-full bg-white border border-[#E4E9F2] rounded-lg px-3 py-2.5 text-sm text-[#17213A] focus:outline-none focus:border-[#1554C7] transition-colors';

  return (
    <div className="bg-[#F5F7FC] border border-[#E4E9F2] rounded-xl p-4 md:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <p className="text-xs uppercase tracking-[0.14em] text-[#071B63] font-semibold">
          Geographical Hierarchy Filter
        </p>
        <p className="text-xs text-[#68738A]">
          Nyamira County / Borabu Constituency / Esise Ward
        </p>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div>
          <label className="block text-xs text-[#68738A] mb-1.5 font-medium">Location</label>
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
          <label className="block text-xs text-[#68738A] mb-1.5 font-medium">Sub-location</label>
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
          <label className="block text-xs text-[#68738A] mb-1.5 font-medium">Polling Centre</label>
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
