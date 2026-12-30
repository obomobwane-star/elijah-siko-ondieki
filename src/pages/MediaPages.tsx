import React, { useMemo, useState } from 'react';
import { X } from 'lucide-react';
import { usePortal } from '../contexts/PortalContext';
import { ImageWithFallback } from '../components/ImageWithFallback';
import { EDITORIAL_ASSETS } from '../lib/assets';
import { formatDate, getVideoEmbedUrl, safeUrl } from '../lib/utils';

export const PhotoGalleryPage: React.FC = () => {
  const { mediaItems, locations, locationNameBySlug } = usePortal();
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
              capturedDate: '',
              album: 'Reference Landscapes',
            },
            {
              id: 'ref-2',
              title: 'Mecheo Representative Countryside',
              caption: 'Representative tea corridor imagery pending verified field photographs.',
              url: EDITORIAL_ASSETS.locationMecheo,
              locationSlug: 'mecheo',
              capturedDate: '',
              album: 'Reference Landscapes',
            },
            {
              id: 'ref-3',
              title: 'Ekerubo Representative Tea Valley',
              caption: 'Representative smallholder terrain pending verified field photographs.',
              url: EDITORIAL_ASSETS.locationEkerubo,
              locationSlug: 'ekerubo',
              capturedDate: '',
              album: 'Reference Landscapes',
            },
            {
              id: 'ref-4',
              title: 'Esise Representative Ridge',
              caption: 'Representative highland community view pending verified field photographs.',
              url: EDITORIAL_ASSETS.locationEsise,
              locationSlug: 'esise',
              capturedDate: '',
              album: 'Reference Landscapes',
            },
          ];

    return locFilter ? source.filter((p) => p.locationSlug === locFilter) : source;
  }, [mediaItems, locFilter]);

  const activePhoto = lightboxIdx !== null ? photos[lightboxIdx] : null;

  return (
    <div className="max-w-[1280px] mx-auto px-5 md:px-8 py-12 md:py-16">
      <div className="pb-8 border-b border-[#E4E9F2] mb-8">
        <p className="text-xs uppercase tracking-[0.18em] text-[#E6007E] font-semibold mb-2">
          Visual Archive
        </p>
        <h1 className="font-serif-display text-4xl md:text-5xl font-semibold text-[#071B63] mb-3">
          Photo Gallery
        </h1>
        <p className="text-base text-[#68738A] max-w-3xl">
          Every uploaded photograph is traceable to its album, date, linked record, and location inside Esise Ward.
        </p>
      </div>

      <div className="flex flex-wrap gap-2 mb-8">
        <button
          type="button"
          onClick={() => setLocFilter('')}
          className={`px-4 py-2 text-xs font-semibold rounded-lg border transition-colors ${
            !locFilter
              ? 'bg-[#1554C7] text-white border-[#1554C7] shadow-sm'
              : 'bg-white text-[#17213A] border-[#E4E9F2] hover:border-[#1554C7]'
          }`}
        >
          All Locations
        </button>
        {locations.map((loc) => (
          <button
            key={loc.id}
            type="button"
            onClick={() => setLocFilter(loc.slug)}
            className={`px-4 py-2 text-xs font-semibold rounded-lg border transition-colors ${
              locFilter === loc.slug
                ? 'bg-[#1554C7] text-white border-[#1554C7] shadow-sm'
                : 'bg-white text-[#17213A] border-[#E4E9F2] hover:border-[#1554C7]'
            }`}
          >
            {loc.name}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
        {photos.map((photo, idx) => (
          <button
            key={photo.id}
            type="button"
            onClick={() => setLightboxIdx(idx)}
            className="text-left bg-white border border-[#E4E9F2] rounded-xl overflow-hidden shadow-sm hover:border-[#1554C7] hover:shadow-md transition-all block"
          >
            <ImageWithFallback src={photo.url} alt={photo.title} />
            <div className="p-4">
              <p className="text-sm font-semibold text-[#071B63] truncate">{photo.title}</p>
              <p className="text-xs text-[#68738A] mt-1">
                {locationNameBySlug(photo.locationSlug)}
                {photo.capturedDate ? ` · ${formatDate(photo.capturedDate)}` : ''}
              </p>
            </div>
          </button>
        ))}
      </div>

      {activePhoto && (
        <div
          className="fixed inset-0 z-50 bg-[#041142]/92 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <button
            type="button"
            onClick={() => setLightboxIdx(null)}
            className="absolute top-5 right-5 w-11 h-11 rounded-lg bg-white/10 text-white hover:bg-white/20 flex items-center justify-center transition-colors"
            aria-label="Close lightbox"
          >
            <X className="w-5 h-5" />
          </button>
          <div className="max-w-4xl w-full bg-white rounded-2xl overflow-hidden shadow-2xl">
            <img
              src={safeUrl(activePhoto.url)}
              alt={activePhoto.title}
              referrerPolicy="no-referrer"
              className="w-full max-h-[70vh] object-contain bg-[#041142]"
            />
            <div className="p-5">
              <h2 className="font-serif-display text-2xl font-semibold text-[#071B63]">
                {activePhoto.title}
              </h2>
              {activePhoto.caption && (
                <p className="text-sm text-[#68738A] mt-1">{activePhoto.caption}</p>
              )}
              <p className="text-xs text-[#68738A] mt-2">
                Location: <span className="font-medium text-[#1554C7]">{locationNameBySlug(activePhoto.locationSlug)}</span>
                {activePhoto.album ? ` · Album: ${activePhoto.album}` : ''}
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export const VideoGalleryPage: React.FC = () => {
  const { mediaItems, locationNameBySlug } = usePortal();
  const videos = mediaItems.filter((m) => m.isPublished && m.mediaType === 'video');

  return (
    <div className="max-w-[1280px] mx-auto px-5 md:px-8 py-12 md:py-16">
      <div className="pb-8 border-b border-[#E4E9F2] mb-10">
        <p className="text-xs uppercase tracking-[0.18em] text-[#E6007E] font-semibold mb-2">
          Media Archive
        </p>
        <h1 className="font-serif-display text-4xl md:text-5xl font-semibold text-[#071B63] mb-3">
          Video Gallery
        </h1>
        <p className="text-base text-[#68738A] max-w-3xl">
          Recorded public forums, site updates, and community addresses linked to Esise Ward locations.
        </p>
      </div>

      {videos.length === 0 ? (
        <div className="bg-white border border-[#E4E9F2] rounded-xl shadow-sm p-12 text-center">
          <p className="font-serif-display text-2xl text-[#071B63] mb-2">
            No Videos Published Yet
          </p>
          <p className="text-sm text-[#68738A]">
            Administrators can add YouTube or Vimeo video entries through the Media Library dashboard.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          {videos.map((v) => {
            const embed = getVideoEmbedUrl(v.url);
            return (
              <div key={v.id} className="bg-white border border-[#E4E9F2] rounded-xl shadow-sm overflow-hidden">
                {embed ? (
                  <div className="aspect-video w-full bg-black">
                    <iframe
                      src={embed}
                      title={v.title}
                      className="w-full h-full"
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                      allowFullScreen
                    />
                  </div>
                ) : (
                  <div className="aspect-video bg-navy-gradient flex items-center justify-center p-6 text-center">
                    <a
                      href={safeUrl(v.url)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-sm font-semibold text-[#FF8ACA] hover:text-white underline"
                    >
                      Open external video link
                    </a>
                  </div>
                )}
                <div className="p-5">
                  <p className="text-xs text-[#68738A] mb-1">
                    {locationNameBySlug(v.locationSlug)}
                    {v.capturedDate ? ` · ${formatDate(v.capturedDate)}` : ''}
                  </p>
                  <h2 className="font-serif-display text-2xl font-semibold text-[#071B63]">
                    {v.title}
                  </h2>
                  {v.caption && <p className="text-sm text-[#68738A] mt-1">{v.caption}</p>}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
