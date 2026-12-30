import React, { useMemo, useState } from 'react';
import { usePortal } from '../contexts/PortalContext';
import { GeoFilterBar } from '../components/GeoFilterBar';
import { ImageWithFallback } from '../components/ImageWithFallback';
import { formatDate } from '../lib/utils';
import { ACTIVITY_CATEGORIES } from '../lib/types';

export const ActivitiesPage: React.FC = () => {
  const { activities, locationNameBySlug, subLocationNameBySlug, pollingCentreNameById } =
    usePortal();

  const [locationSlug, setLocationSlug] = useState('');
  const [subLocationSlug, setSubLocationSlug] = useState('');
  const [pollingCentreId, setPollingCentreId] = useState('');
  const [category, setCategory] = useState('');

  const filtered = useMemo(() => {
    return activities.filter((a) => {
      if (!a.isPublished) return false;
      if (locationSlug && a.locationSlug !== locationSlug) return false;
      if (subLocationSlug && a.subLocationSlug !== subLocationSlug) return false;
      if (pollingCentreId && a.pollingCentreId !== pollingCentreId) return false;
      if (category && a.category !== category) return false;
      return true;
    });
  }, [activities, locationSlug, subLocationSlug, pollingCentreId, category]);

  return (
    <div className="max-w-[1280px] mx-auto px-5 md:px-8 py-12 md:py-16">
      <div className="pb-8 border-b border-[#E4E9F2] mb-8">
        <p className="text-xs uppercase tracking-[0.18em] text-[#E6007E] font-semibold mb-2">
          Chronological Register
        </p>
        <h1 className="font-serif-display text-4xl md:text-5xl font-semibold text-[#071B63] mb-3">
          Community Activities
        </h1>
        <p className="text-base text-[#68738A] max-w-3xl">
          Documented public participation forums, community meetings, school visits, agricultural engagements, youth and women programs across Esise Ward.
        </p>
      </div>

      <div className="space-y-4 mb-10">
        <GeoFilterBar
          locationSlug={locationSlug}
          subLocationSlug={subLocationSlug}
          pollingCentreId={pollingCentreId}
          onChangeLocation={setLocationSlug}
          onChangeSubLocation={setSubLocationSlug}
          onChangePollingCentre={setPollingCentreId}
        />

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setCategory('')}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg border transition-colors ${
              category === ''
                ? 'bg-[#1554C7] text-white border-[#1554C7] shadow-sm'
                : 'bg-white text-[#17213A] border-[#E4E9F2] hover:border-[#1554C7]'
            }`}
          >
            All Categories
          </button>
          {ACTIVITY_CATEGORIES.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setCategory(c)}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg border transition-colors ${
                category === c
                  ? 'bg-[#1554C7] text-white border-[#1554C7] shadow-sm'
                  : 'bg-white text-[#17213A] border-[#E4E9F2] hover:border-[#1554C7]'
              }`}
            >
              {c}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="bg-white border border-[#E4E9F2] rounded-xl shadow-sm p-12 text-center">
          <p className="font-serif-display text-2xl text-[#071B63] mb-2">
            No Recorded Activities Match
          </p>
          <p className="text-sm text-[#68738A]">
            Community activities logged in the administration dashboard will display here in chronological order.
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {filtered.map((a) => (
            <article key={a.id} className="bg-white border border-[#E4E9F2] rounded-xl shadow-sm p-6 md:p-8 grid grid-cols-1 lg:grid-cols-12 gap-6 hover:border-[#1554C7]/40 transition-colors">
              <div className="lg:col-span-3 border-b lg:border-b-0 lg:border-r border-[#E4E9F2] pb-4 lg:pb-0 lg:pr-6">
                <p className="font-mono-data text-sm font-semibold text-[#071B63] mb-1">
                  {formatDate(a.activityDate)}
                </p>
                <p className="text-xs text-[#E6007E] font-semibold mb-2">{a.category}</p>
                <p className="text-xs text-[#1554C7] font-medium">
                  {locationNameBySlug(a.locationSlug)}
                  {a.subLocationSlug ? ` / ${subLocationNameBySlug(a.subLocationSlug)}` : ''}
                </p>
                {a.pollingCentreId && pollingCentreNameById(a.pollingCentreId) && (
                  <p className="text-xs text-[#68738A] mt-1">
                    {pollingCentreNameById(a.pollingCentreId)}
                  </p>
                )}
              </div>
              <div className="lg:col-span-9 space-y-4">
                <h2 className="font-serif-display text-2xl md:text-3xl font-semibold text-[#071B63]">
                  {a.title}
                </h2>
                <p className="text-sm text-[#17213A] leading-relaxed whitespace-pre-line">
                  {a.description}
                </p>
                {(a.participantsSummary || a.outcomes) && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-[#E4E9F2] text-sm">
                    {a.participantsSummary && (
                      <div>
                        <p className="text-xs uppercase tracking-wider font-semibold text-[#68738A] mb-1">Participants</p>
                        <p className="text-[#17213A]">{a.participantsSummary}</p>
                      </div>
                    )}
                    {a.outcomes && (
                      <div>
                        <p className="text-xs uppercase tracking-wider font-semibold text-[#68738A] mb-1">Outcomes</p>
                        <p className="text-[#17213A]">{a.outcomes}</p>
                      </div>
                    )}
                  </div>
                )}
                {(a.imageUrls || []).length > 0 && (
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 pt-2">
                    {(a.imageUrls || []).map((url, idx) => (
                      <ImageWithFallback key={idx} src={url} alt={`${a.title} ${idx + 1}`} className="rounded-lg overflow-hidden border border-[#E4E9F2]" />
                    ))}
                  </div>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
};
