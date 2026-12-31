import React, { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Calendar, MapPin, Users } from 'lucide-react';
import { usePortal } from '../contexts/PortalContext';
import { GeoFilterBar } from '../components/GeoFilterBar';
import { ImageWithFallback } from '../components/ImageWithFallback';
import { Reveal, StaggerGrid, StaggerItem } from '../components/MotionPrimitives';
import { CommentSection } from '../components/CommentSection';
import { PublicationActionBar } from '../components/PublicationActionBar';
import { EDITORIAL_ASSETS } from '../lib/assets';
import { formatDate } from '../lib/utils';
import { ACTIVITY_CATEGORIES } from '../lib/types';

export const ActivitiesPage: React.FC = () => {
  const { activities, locationNameBySlug, subLocationNameBySlug, pollingCentreNameById, pageText } =
    usePortal();

  const [locationSlug, setLocationSlug] = useState('');
  const [subLocationSlug, setSubLocationSlug] = useState('');
  const [pollingCentreId, setPollingCentreId] = useState('');
  const [category, setCategory] = useState('');
  const [visibleCount, setVisibleCount] = useState(9);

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

  const shown = filtered.slice(0, visibleCount);

  return (
    <div className="bg-[#FAF9F6] min-h-full">
      {/* Coral-Infused Soft Ivory Hero */}
      <section className="bg-white border-b border-[#E5E7EB]">
        <div className="max-w-[1200px] mx-auto px-5 sm:px-8 py-12 sm:py-16">
          <Reveal>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#F4726B] mb-3 inline-flex items-center gap-2">
              <Calendar className="w-4 h-4" /> {pageText('activities.eyebrow')}
            </p>
            <h1 className="type-display text-[#111827] max-w-3xl mb-3">
              {pageText('activities.title')}
            </h1>
            <p className="text-sm sm:text-base text-[#6B7280] max-w-2xl leading-relaxed">
              {pageText('activities.intro')}
            </p>
          </Reveal>

          <div className="mt-8 space-y-4">
            <GeoFilterBar
              locationSlug={locationSlug}
              subLocationSlug={subLocationSlug}
              pollingCentreId={pollingCentreId}
              onChangeLocation={setLocationSlug}
              onChangeSubLocation={setSubLocationSlug}
              onChangePollingCentre={setPollingCentreId}
            />

            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
              <button
                type="button"
                onClick={() => { setCategory(''); setVisibleCount(9); }}
                className={`px-4 py-2 text-xs font-semibold rounded-full shrink-0 transition-all min-h-[38px] ${
                  category === ''
                    ? 'ig-gradient text-white shadow-sm'
                    : 'bg-[#F1F2F4] text-[#374151] hover:bg-[#E5E7EB]'
                }`}
              >
                All Categories
              </button>
              {ACTIVITY_CATEGORIES.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => { setCategory(c); setVisibleCount(9); }}
                  className={`px-4 py-2 text-xs font-semibold rounded-full shrink-0 transition-all min-h-[38px] ${
                    category === c
                      ? 'ig-gradient text-white shadow-sm'
                      : 'bg-[#F1F2F4] text-[#374151] hover:bg-[#E5E7EB]'
                  }`}
                >
                  {c}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Large-Photo Activity Cards */}
      <section className="max-w-[1200px] mx-auto px-5 sm:px-8 py-12 sm:py-16">
        {shown.length === 0 ? (
          <div className="bg-white border border-dashed border-[#D1D5DB] rounded-3xl p-14 text-center">
            <Calendar className="w-8 h-8 text-[#9CA3AF] mx-auto mb-3" />
            <p className="font-display text-xl font-bold text-[#111827] mb-1.5">
              {pageText('activities.emptyTitle')}
            </p>
            <p className="text-sm text-[#6B7280]">
              {pageText('activities.emptyBody')}
            </p>
          </div>
        ) : (
          <>
            <StaggerGrid className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {shown.map((a) => (
                <StaggerItem key={a.id}>
                  <Link
                    to={`/activities/${a.id}`}
                    className="card-ig-hover flex flex-col h-full bg-white border border-[#E5E7EB] rounded-3xl overflow-hidden group"
                  >
                    <div className="overflow-hidden bg-[#F1F2F4]">
                      <ImageWithFallback
                        src={(a.imageUrls || [])[0] || EDITORIAL_ASSETS.communityCivicHall}
                        alt={a.title}
                        aspectClass="aspect-[4/3]"
                        imgClassName="transition-transform duration-500 group-hover:scale-[1.05]"
                      />
                    </div>
                    <div className="p-6 flex flex-col flex-1">
                      <p className="font-mono-data text-[11px] font-bold text-[#C6A46A] mb-1.5">
                        {formatDate(a.activityDate)} · {a.category}
                      </p>
                      <h2 className="font-display text-lg font-bold text-[#111827] leading-snug group-hover:text-[#3156A6] transition-colors">
                        {a.title}
                      </h2>
                      <p className="mt-2 text-sm text-[#6B7280] line-clamp-3 flex-1 leading-relaxed">
                        {a.description}
                      </p>
                      <div className="mt-4 pt-3.5 border-t border-[#F1F2F4] flex items-center justify-between text-xs">
                        <span className="inline-flex items-center gap-1 text-[#6B7280] truncate max-w-[170px]">
                          <MapPin className="w-3.5 h-3.5 text-[#F4726B] shrink-0" />
                          <span className="truncate">
                            {locationNameBySlug(a.locationSlug)}
                            {a.subLocationSlug ? ` / ${subLocationNameBySlug(a.subLocationSlug)}` : ''}
                            {a.pollingCentreId && pollingCentreNameById(a.pollingCentreId)
                              ? ` · ${pollingCentreNameById(a.pollingCentreId)}`
                              : ''}
                          </span>
                        </span>
                        <span className="font-bold text-[#111827] group-hover:text-[#8B5CF6] inline-flex items-center gap-1 shrink-0">
                          Read More <ArrowRight className="w-3.5 h-3.5" />
                        </span>
                      </div>
                    </div>
                  </Link>
                </StaggerItem>
              ))}
            </StaggerGrid>

            {filtered.length > visibleCount && (
              <div className="mt-10 text-center">
                <button
                  type="button"
                  onClick={() => setVisibleCount((c) => c + 9)}
                  className="px-7 py-3 rounded-full bg-[#111827] hover:bg-[#3156A6] text-white text-sm font-semibold transition-colors min-h-[44px]"
                >
                  Load More Activities ({filtered.length - visibleCount} remaining)
                </button>
              </div>
            )}
          </>
        )}
      </section>
    </div>
  );
};

export const ActivityDetailPage: React.FC = () => {
  const { slug } = useParams();
  const {
    activities,
    locationNameBySlug,
    subLocationNameBySlug,
    pollingCentreNameById,
  } = usePortal();

  const activity = activities.find((a) => a.id === slug);

  if (!activity) {
    return (
      <div className="max-w-[760px] mx-auto px-5 py-24 text-center">
        <h1 className="font-display text-3xl font-bold text-[#111827] mb-3">Activity Not Found</h1>
        <p className="text-sm text-[#6B7280] mb-6">This community activity record could not be found.</p>
        <Link
          to="/activities"
          className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[#111827] text-white text-sm font-semibold hover:bg-[#3156A6] transition-colors"
        >
          Back to Activities
        </Link>
      </div>
    );
  }

  const related = activities
    .filter((a) => a.id !== activity.id && a.isPublished && a.locationSlug === activity.locationSlug)
    .slice(0, 3);

  return (
    <article className="bg-[#FAF9F6] min-h-full">
      <section className="bg-white border-b border-[#E5E7EB]">
        <div className="max-w-[920px] mx-auto px-5 sm:px-8 py-10 sm:py-14">
          <Link
            to="/activities"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#6B7280] hover:text-[#111827] mb-7 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Back to Community Activities
          </Link>

          <Reveal>
            <p className="font-mono-data text-xs font-bold uppercase tracking-wider text-[#F4726B] mb-3">
              {formatDate(activity.activityDate)} · {activity.category}
            </p>
            <h1 className="type-editorial-serif text-3xl sm:text-4xl md:text-5xl text-[#111827] mb-5">
              {activity.title}
            </h1>
            <div className="flex flex-wrap items-center gap-4 text-xs font-medium text-[#6B7280]">
              <span className="inline-flex items-center gap-1.5 text-[#111827]">
                <MapPin className="w-4 h-4 text-[#F4726B]" />
                {locationNameBySlug(activity.locationSlug)}
                {activity.subLocationSlug ? ` / ${subLocationNameBySlug(activity.subLocationSlug)}` : ''}
                {activity.pollingCentreId && pollingCentreNameById(activity.pollingCentreId)
                  ? ` · ${pollingCentreNameById(activity.pollingCentreId)}`
                  : ''}
              </span>
            </div>
          </Reveal>
        </div>
      </section>

      <section className="max-w-[920px] mx-auto px-5 sm:px-8 py-10 sm:py-14 space-y-10">
        {(activity.imageUrls || []).length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {(activity.imageUrls || []).map((url, idx) => (
              <ImageWithFallback
                key={idx}
                src={url}
                alt={`${activity.title} ${idx + 1}`}
                aspectClass={idx === 0 && (activity.imageUrls || []).length === 1 ? 'aspect-[16/10]' : 'aspect-[4/3]'}
                className={`rounded-3xl overflow-hidden shadow-apple-sm ${
                  idx === 0 && (activity.imageUrls || []).length === 1 ? 'sm:col-span-2' : ''
                }`}
              />
            ))}
          </div>
        )}

        <div className="bg-white border border-[#E5E7EB] rounded-3xl p-7 sm:p-10 shadow-apple-sm space-y-7">
          <p className="text-base sm:text-[17px] text-[#374151] leading-[1.85] whitespace-pre-line">
            {activity.description}
          </p>

          {(activity.participantsSummary || activity.outcomes) && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-6 border-t border-[#E5E7EB]">
              {activity.participantsSummary && (
                <div className="rounded-2xl bg-[#FAF9F6] border border-[#ECE7DC] p-5">
                  <p className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#3156A6] mb-2">
                    <Users className="w-3.5 h-3.5" /> Participants
                  </p>
                  <p className="text-sm text-[#374151] leading-relaxed">{activity.participantsSummary}</p>
                </div>
              )}
              {activity.outcomes && (
                <div className="rounded-2xl bg-[#FAF9F6] border border-[#ECE7DC] p-5">
                  <p className="text-xs font-bold uppercase tracking-wider text-[#8B5CF6] mb-2">
                    Outcomes &amp; Next Steps
                  </p>
                  <p className="text-sm text-[#374151] leading-relaxed">{activity.outcomes}</p>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="space-y-5" id="comments">
          <PublicationActionBar
            publicationId={activity.id}
            publicationType="activity"
            title={activity.title}
            caption={activity.description}
            href={`/activities/${activity.id}`}
            thumbnailUrl={(activity.imageUrls || [])[0]}
          />
          <CommentSection
            publicationId={activity.id}
            publicationType="activity"
            publicationTitle={activity.title}
            title="Community Comments"
          />
        </div>

        {related.length > 0 && (
          <div>
            <h2 className="font-display text-2xl font-bold text-[#111827] mb-5">
              More in {locationNameBySlug(activity.locationSlug)}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {related.map((item) => (
                <Link
                  key={item.id}
                  to={`/activities/${item.id}`}
                  className="card-ig-hover bg-white border border-[#E5E7EB] rounded-2xl p-5"
                >
                  <p className="font-mono-data text-[11px] text-[#C6A46A] font-semibold mb-1">
                    {formatDate(item.activityDate)}
                  </p>
                  <h3 className="font-display text-sm font-bold text-[#111827] line-clamp-2">
                    {item.title}
                  </h3>
                </Link>
              ))}
            </div>
          </div>
        )}
      </section>
    </article>
  );
};
