import React, { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, ExternalLink, MapPin, Play, X } from 'lucide-react';
import { usePortal } from '../contexts/PortalContext';
import { ImageWithFallback } from '../components/ImageWithFallback';
import { Reveal } from '../components/MotionPrimitives';
import { EDITORIAL_ASSETS } from '../lib/assets';
import { formatDate, getVideoEmbedUrl, safeUrl } from '../lib/utils';

export const PhotoGalleryPage: React.FC = () => {
  const { mediaItems, locations, locationNameBySlug, pageText } = usePortal();
  const [locFilter, setLocFilter] = useState('');
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);

  const photos = useMemo(() => {
    const dbPhotos = mediaItems.filter((m) => m.isPublished && m.mediaType === 'photo');
    const source =
      dbPhotos.length > 0
        ? dbPhotos
        : [
            {
              id: 'ref-1',
              title: 'Borabu Highlands Reference Landscape',
              caption: 'Representative sunrise view of Nyamira County highlands.',
              url: EDITORIAL_ASSETS.heroHighlands,
              locationSlug: 'ward-wide',
              album: 'Reference Landscapes',
            },
            {
              id: 'ref-2',
              title: 'Mecheo Representative Countryside',
              caption: 'Representative tea corridor imagery pending verified field photographs.',
              url: EDITORIAL_ASSETS.locationMecheo,
              locationSlug: 'mecheo',
              album: 'Reference Landscapes',
            },
            {
              id: 'ref-3',
              title: 'Ekerubo Representative Tea Valley',
              caption: 'Representative smallholder terrain pending verified field photographs.',
              url: EDITORIAL_ASSETS.locationEkerubo,
              locationSlug: 'ekerubo',
              album: 'Reference Landscapes',
            },
            {
              id: 'ref-4',
              title: 'Esise Representative Ridge',
              caption: 'Representative highland community view pending verified field photographs.',
              url: EDITORIAL_ASSETS.locationEsise,
              locationSlug: 'esise',
              album: 'Reference Landscapes',
            },
          ];

    return locFilter ? source.filter((p) => p.locationSlug === locFilter) : source;
  }, [mediaItems, locFilter]);

  useEffect(() => {
    if (lightboxIdx === null) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxIdx(null);
      else if (e.key === 'ArrowRight' && photos.length > 1) {
        setLightboxIdx((prev) => (prev === null ? null : (prev + 1) % photos.length));
      } else if (e.key === 'ArrowLeft' && photos.length > 1) {
        setLightboxIdx((prev) => (prev === null ? null : (prev - 1 + photos.length) % photos.length));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [lightboxIdx, photos.length]);

  const activePhoto = lightboxIdx !== null ? photos[lightboxIdx] : null;

  return (
    <div className="surface-midnight min-h-[100svh] text-white relative overflow-hidden">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 right-0 w-[28rem] h-[28rem] rounded-full bg-[#8B5CF6]/18 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute bottom-10 left-0 w-[24rem] h-[24rem] rounded-full bg-[#F4726B]/12 blur-3xl"
      />

      <div className="relative max-w-[1240px] mx-auto px-5 sm:px-8 lg:px-10 py-14 sm:py-18">
        <Reveal>
          <div className="pb-8 border-b border-white/10 mb-8 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <p className="text-[11px] uppercase tracking-[0.22em] text-[#F5ECD9] font-semibold mb-3">
                {pageText('photos.eyebrow')}
              </p>
              <h1 className="type-display font-semibold text-white mb-3">
                {pageText('photos.title')}
              </h1>
              <p className="text-base text-white/70 max-w-2xl leading-relaxed">
                {pageText('photos.intro')}
              </p>
            </div>
            <p className="text-xs font-mono-data text-[#F5ECD9] shrink-0 tabular-nums uppercase tracking-[0.14em]">
              {photos.length} {photos.length === 1 ? 'photo' : 'photos'}
            </p>
          </div>
        </Reveal>

        {/* Location Filter Strip */}
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-2 mb-10">
          <button
            type="button"
            onClick={() => setLocFilter('')}
            className={`px-4 py-2 text-xs font-semibold rounded-full shrink-0 transition-all min-h-[38px] ${
              !locFilter
                ? 'ig-gradient text-white shadow-ig-glow'
                : 'bg-white/10 text-white/80 hover:bg-white/18 hover:text-white'
            }`}
          >
            All Locations
          </button>
          {locations.map((loc) => (
            <button
              key={loc.id}
              type="button"
              onClick={() => setLocFilter(loc.slug)}
              className={`px-4 py-2 text-xs font-semibold rounded-full shrink-0 transition-all min-h-[38px] ${
                locFilter === loc.slug
                  ? 'ig-gradient text-white shadow-ig-glow'
                  : 'bg-white/10 text-white/80 hover:bg-white/18 hover:text-white'
              }`}
            >
              {loc.name}
            </button>
          ))}
        </div>

        {/* Instagram-inspired 3-column Square Gallery Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 sm:gap-5">
          {photos.map((photo, idx) => (
            <button
              key={photo.id}
              type="button"
              onClick={() => setLightboxIdx(idx)}
              className="group relative block w-full overflow-hidden rounded-2xl bg-[#1F2937] focus:outline-none focus:ring-2 focus:ring-[#8B5CF6] shadow-lg"
              aria-label={`Open ${photo.title}`}
            >
              <ImageWithFallback
                src={photo.url}
                alt={('altText' in photo && photo.altText) || photo.title}
                aspectClass="aspect-square"
                dark
                className="transition-transform duration-700 group-hover:scale-[1.06]"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#111827]/90 via-[#111827]/20 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex flex-col justify-end p-4 sm:p-5 text-left">
                <p className="text-xs sm:text-sm font-semibold text-white line-clamp-1">
                  {photo.title}
                </p>
                <p className="text-[11px] text-[#F5ECD9] line-clamp-1 mt-0.5">
                  {locationNameBySlug(photo.locationSlug)}
                  {'createdAt' in photo && photo.createdAt ? ` · ${formatDate(photo.createdAt)}` : ''}
                </p>
              </div>
            </button>
          ))}
        </div>

        {photos.length === 0 && (
          <div className="bg-white/6 border border-white/12 rounded-3xl p-14 text-center mt-6">
            <p className="text-sm text-white/70">No photos found for this location yet.</p>
          </div>
        )}
      </div>

      {/* Split-Screen Lightbox Modal */}
      {activePhoto && lightboxIdx !== null && (
        <div
          className="fixed inset-0 z-[140] bg-[#111827]/94 backdrop-blur-xl flex items-center justify-center p-3 sm:p-6"
          role="dialog"
          aria-modal="true"
          onClick={() => setLightboxIdx(null)}
        >
          <button
            type="button"
            onClick={() => setLightboxIdx(null)}
            className="absolute top-4 right-4 z-10 w-11 h-11 rounded-full bg-white/12 text-white hover:bg-white/24 flex items-center justify-center transition-colors"
            aria-label="Close lightbox"
          >
            <X className="w-5 h-5" />
          </button>

          <div
            onClick={(e) => e.stopPropagation()}
            className="max-w-5xl w-full bg-[#1E293B] border border-white/12 rounded-3xl overflow-hidden shadow-2xl grid grid-cols-1 md:grid-cols-12"
          >
            <div className="md:col-span-8 relative bg-[#0B1220] flex items-center justify-center min-h-[280px] max-h-[78vh]">
              <img
                src={safeUrl(activePhoto.url)}
                alt={('altText' in activePhoto && activePhoto.altText) || activePhoto.title}
                referrerPolicy="no-referrer"
                className="w-full max-h-[78vh] object-contain"
              />
              {photos.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={() => setLightboxIdx((lightboxIdx - 1 + photos.length) % photos.length)}
                    className="absolute left-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-black/55 text-white hover:bg-black/80 flex items-center justify-center transition-colors"
                    aria-label="Previous photo"
                  >
                    <ChevronLeft className="w-5 h-5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setLightboxIdx((lightboxIdx + 1) % photos.length)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-black/55 text-white hover:bg-black/80 flex items-center justify-center transition-colors"
                    aria-label="Next photo"
                  >
                    <ChevronRight className="w-5 h-5" />
                  </button>
                </>
              )}
            </div>

            <div className="md:col-span-4 p-6 sm:p-7 flex flex-col justify-between bg-[#1E293B] text-white border-t md:border-t-0 md:border-l border-white/10">
              <div>
                <div className="flex items-center justify-between gap-2 pb-4 mb-5 border-b border-white/10">
                  <span className="inline-flex items-center gap-1.5 text-xs font-medium text-white/90">
                    <MapPin className="w-3.5 h-3.5 text-[#F4726B]" />
                    {locationNameBySlug(activePhoto.locationSlug)}
                  </span>
                  <span className="text-[11px] font-mono-data text-[#F5ECD9] tabular-nums">
                    {lightboxIdx + 1} / {photos.length}
                  </span>
                </div>
                <h2 className="type-editorial-serif text-2xl text-white leading-snug">
                  {activePhoto.title}
                </h2>
                {activePhoto.caption && (
                  <p className="text-sm text-white/75 mt-3 leading-relaxed">
                    {activePhoto.caption}
                  </p>
                )}
              </div>

              <div className="pt-4 mt-6 border-t border-white/10 space-y-1 text-xs text-white/65">
                {activePhoto.album && (
                  <p>
                    Album: <span className="font-medium text-white">{activePhoto.album}</span>
                  </p>
                )}
                {'createdAt' in activePhoto && activePhoto.createdAt && (
                  <p>Published {formatDate(activePhoto.createdAt)}</p>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export const VideoGalleryPage: React.FC = () => {
  const { mediaItems, locationNameBySlug, pageText } = usePortal();
  const videos = mediaItems.filter((m) => m.isPublished && m.mediaType === 'video');

  return (
    <div className="surface-midnight min-h-[100svh] text-white relative overflow-hidden">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 left-10 w-[26rem] h-[26rem] rounded-full bg-[#3156A6]/24 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute bottom-10 right-0 w-[24rem] h-[24rem] rounded-full bg-[#8B5CF6]/18 blur-3xl"
      />

      <div className="relative max-w-[1240px] mx-auto px-5 sm:px-8 lg:px-10 py-14 sm:py-18">
        <Reveal>
          <div className="pb-8 border-b border-white/10 mb-10 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <p className="text-[11px] uppercase tracking-[0.22em] text-[#F5ECD9] font-semibold mb-3">
                {pageText('videos.eyebrow')}
              </p>
              <h1 className="type-display font-semibold text-white mb-3">
                {pageText('videos.title')}
              </h1>
              <p className="text-base text-white/70 max-w-2xl leading-relaxed">
                {pageText('videos.intro')}
              </p>
            </div>
            <p className="text-xs font-mono-data text-[#F5ECD9] shrink-0 tabular-nums uppercase tracking-[0.14em]">
              {videos.length} {videos.length === 1 ? 'video' : 'videos'}
            </p>
          </div>
        </Reveal>

        {videos.length === 0 ? (
          <div className="bg-white/6 border border-white/12 rounded-3xl p-16 text-center">
            <div className="w-16 h-16 rounded-full ig-gradient flex items-center justify-center mx-auto mb-5 shadow-ig-glow">
              <Play className="w-6 h-6 text-white fill-white ml-0.5" />
            </div>
            <p className="type-editorial-serif text-2xl sm:text-3xl text-white mb-2">
              {pageText('videos.emptyTitle')}
            </p>
            <p className="text-sm text-white/68 max-w-md mx-auto">
              {pageText('videos.emptyBody')}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-7">
            {videos.map((v) => {
              const embed = getVideoEmbedUrl(v.url);
              return (
                <article
                  key={v.id}
                  className="bg-[#1E293B] border border-white/12 rounded-3xl overflow-hidden shadow-xl hover:border-[#8B5CF6]/50 transition-colors"
                >
                  {embed ? (
                    <div className="aspect-video w-full bg-[#0B1220]">
                      <iframe
                        src={embed}
                        title={v.title}
                        className="w-full h-full"
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                        allowFullScreen
                      />
                    </div>
                  ) : (
                    <div className="aspect-video bg-[#0B1220] flex items-center justify-center p-6 text-center">
                      <a
                        href={safeUrl(v.url)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-2 px-6 py-3 rounded-full ig-gradient text-white text-sm font-semibold hover:opacity-95 transition-opacity shadow-ig-glow"
                      >
                        Open external video <ExternalLink className="w-4 h-4" />
                      </a>
                    </div>
                  )}
                  <div className="p-6 sm:p-7">
                    <p className="text-[11px] uppercase tracking-[0.14em] text-[#F4726B] font-semibold mb-2">
                      {locationNameBySlug(v.locationSlug)}
                      {v.createdAt ? ` · ${formatDate(v.createdAt)}` : ''}
                    </p>
                    <h2 className="type-editorial-serif text-2xl text-white leading-snug">
                      {v.title}
                    </h2>
                    {v.caption && (
                      <p className="text-sm text-white/70 mt-2 leading-relaxed">{v.caption}</p>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
