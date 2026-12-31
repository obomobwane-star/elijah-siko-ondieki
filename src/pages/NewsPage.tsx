import React, { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, ChevronLeft, ChevronRight, ExternalLink, MapPin, Pin, Search, Star, X } from 'lucide-react';
import { isArticlePubliclyVisible, usePortal } from '../contexts/PortalContext';
import { ImageWithFallback } from '../components/ImageWithFallback';
import { HoverCard, Reveal, StaggerGrid, StaggerItem } from '../components/MotionPrimitives';
import { EDITORIAL_ASSETS } from '../lib/assets';
import { formatDate, getVideoEmbedUrl, safeUrl } from '../lib/utils';
import { NEWS_CATEGORIES } from '../lib/types';

export const NewsListPage: React.FC = () => {
  const { locationSlug: routeLocSlug } = useParams();
  const { newsArticles, locations, locationNameBySlug, pageText } = usePortal();

  const [category, setCategory] = useState('');
  const [selectedLoc, setSelectedLoc] = useState(routeLocSlug || '');
  const [search, setSearch] = useState('');

  const activeLoc = routeLocSlug || selectedLoc;

  const filtered = useMemo(() => {
    return newsArticles
      .filter((n) => {
        if (!isArticlePubliclyVisible(n)) return false;
        if (n.visibility === 'unlisted') return false;
        if (
          activeLoc &&
          n.primaryLocationSlug !== activeLoc &&
          !n.locationSlugs?.includes(activeLoc)
        ) {
          return false;
        }
        if (category && n.category !== category) return false;
        if (search.trim()) {
          const q = search.toLowerCase();
          return (
            n.title.toLowerCase().includes(q) ||
            n.summary.toLowerCase().includes(q) ||
            (n.caption || '').toLowerCase().includes(q) ||
            (n.tags || []).some((t) => t.toLowerCase().includes(q)) ||
            (n.hashtags || []).some((h) => h.toLowerCase().includes(q))
          );
        }
        return true;
      })
      .sort((a, b) => {
        if ((b.isPinned ? 1 : 0) !== (a.isPinned ? 1 : 0)) {
          return (b.isPinned ? 1 : 0) - (a.isPinned ? 1 : 0);
        }
        if ((b.isFeatured ? 1 : 0) !== (a.isFeatured ? 1 : 0)) {
          return (b.isFeatured ? 1 : 0) - (a.isFeatured ? 1 : 0);
        }
        return (b.publishedAt || b.createdAt).localeCompare(a.publishedAt || a.createdAt);
      });
  }, [newsArticles, activeLoc, category, search]);

  return (
    <div className="max-w-[1280px] mx-auto px-5 md:px-8 py-12 md:py-16">
      <Reveal>
        <div className="pb-8 border-b border-[#E4E9F2] mb-8">
          <p className="text-xs uppercase tracking-[0.18em] text-[#E6007E] font-semibold mb-2">
            {pageText('news.eyebrow')}
          </p>
          <h1 className="font-serif-display text-4xl md:text-5xl font-semibold text-[#071B63] mb-3">
            {activeLoc ? `${locationNameBySlug(activeLoc)} News` : pageText('news.title')}
          </h1>
          <p className="text-base text-[#68738A] max-w-3xl">
            {pageText('news.intro')}
          </p>
        </div>
      </Reveal>

      <div className="flex flex-wrap items-center gap-2 mb-6">
        <Link
          to="/news"
          onClick={() => setSelectedLoc('')}
          className={`px-4 py-2 text-xs font-semibold rounded-lg border transition-colors ${
            !activeLoc
              ? 'bg-[#1554C7] text-white border-[#1554C7] shadow-sm'
              : 'bg-white text-[#17213A] border-[#E4E9F2] hover:border-[#1554C7]'
          }`}
        >
          All Locations
        </Link>
        {locations.map((loc) => (
          <Link
            key={loc.id}
            to={`/news/location/${loc.slug}`}
            onClick={() => setSelectedLoc(loc.slug)}
            className={`px-4 py-2 text-xs font-semibold rounded-lg border transition-colors ${
              activeLoc === loc.slug
                ? 'bg-[#1554C7] text-white border-[#1554C7] shadow-sm'
                : 'bg-white text-[#17213A] border-[#E4E9F2] hover:border-[#1554C7]'
            }`}
          >
            {loc.name}
          </Link>
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 bg-white border border-[#E4E9F2] rounded-xl shadow-sm p-4 mb-10">
        <div className="relative md:col-span-2">
          <Search className="w-4 h-4 text-[#68738A] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search headlines, captions, summaries, hashtags, or tags..."
            className="w-full pl-9 pr-3 py-2 border border-[#E4E9F2] rounded-lg text-sm text-[#17213A] focus:outline-none focus:border-[#1554C7] focus:ring-2 focus:ring-[#1554C7]/15"
          />
        </div>
        <select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className="px-3 py-2 border border-[#E4E9F2] rounded-lg text-sm bg-white text-[#17213A] focus:outline-none focus:border-[#1554C7] focus:ring-2 focus:ring-[#1554C7]/15"
        >
          <option value="">All News Categories</option>
          {NEWS_CATEGORIES.map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>
      </div>

      {filtered.length === 0 ? (
        <div className="bg-white border border-[#E4E9F2] rounded-xl shadow-sm p-12 text-center">
          <p className="font-serif-display text-2xl text-[#071B63] mb-2">
            {pageText('news.emptyTitle')}
          </p>
          <p className="text-sm text-[#68738A]">
            {pageText('news.emptyBody')}
          </p>
        </div>
      ) : (
        <StaggerGrid className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filtered.map((n) => (
            <StaggerItem key={n.id}>
              <HoverCard className="h-full">
                <Link
                  to={`/news/${n.slug}`}
                  className="bg-white border border-[#E4E9F2] rounded-xl overflow-hidden shadow-sm hover:border-[#1554C7] hover:shadow-md transition-all flex flex-col h-full"
                >
                  <ImageWithFallback
                    src={n.coverImageUrl || EDITORIAL_ASSETS.communityCivicHall}
                    alt={n.coverAltText || n.title}
                  />
                  <div className="p-6 flex-1 flex flex-col">
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px] mb-2">
                      {n.isPinned && (
                        <span className="inline-flex items-center gap-1 rounded-[2px] bg-[#E6007E]/10 px-1.5 py-0.5 font-semibold text-[#E6007E]">
                          <Pin className="h-3 w-3" /> Pinned
                        </span>
                      )}
                      {n.isFeatured && (
                        <span className="inline-flex items-center gap-1 rounded-[2px] bg-amber-100 px-1.5 py-0.5 font-semibold text-amber-800">
                          <Star className="h-3 w-3" /> Featured
                        </span>
                      )}
                      <span className="text-[#68738A]">
                        {n.category} · {locationNameBySlug(n.primaryLocationSlug)} · {formatDate(n.publishedAt || n.createdAt)}
                      </span>
                    </div>
                    <h2 className="font-serif-display text-2xl font-semibold text-[#071B63] mb-2 leading-snug">
                      {n.title}
                    </h2>
                    {n.caption && (
                      <p className="text-xs italic text-[#1554C7] mb-2 line-clamp-1">{n.caption}</p>
                    )}
                    <p className="text-sm text-[#68738A] line-clamp-3 flex-1">{n.summary}</p>
                    {(n.hashtags || []).length > 0 && (
                      <div className="mt-3 flex flex-wrap gap-1.5">
                        {n.hashtags!.slice(0, 3).map((tag) => (
                          <span key={tag} className="text-[11px] text-[#7025D6] font-medium">#{tag}</span>
                        ))}
                      </div>
                    )}
                    <p className="text-xs text-[#1554C7] font-semibold mt-4">By {n.authorName}</p>
                  </div>
                </Link>
              </HoverCard>
            </StaggerItem>
          ))}
        </StaggerGrid>
      )}
    </div>
  );
};

export const NewsDetailPage: React.FC = () => {
  const { slug } = useParams();
  const { newsArticles, projects, activities, locationNameBySlug, pollingCentreNameById, pageText } = usePortal();
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);

  const article = newsArticles.find((n) => n.slug === slug || n.id === slug);

  const galleryUrls = useMemo(() => {
    if (!article) return [];
    return Array.isArray(article.galleryMedia) && article.galleryMedia.length > 0
      ? [...article.galleryMedia]
          .filter((m) => m && m.url && safeUrl(m.url))
          .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0))
          .map((m) => m.url)
      : (article.galleryImageUrls || []).filter((u) => Boolean(safeUrl(u)));
  }, [article]);

  useEffect(() => {
    if (lightboxIdx === null) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxIdx(null);
      else if (e.key === 'ArrowRight' && galleryUrls.length > 1) {
        setLightboxIdx((prev) => (prev === null ? null : (prev + 1) % galleryUrls.length));
      } else if (e.key === 'ArrowLeft' && galleryUrls.length > 1) {
        setLightboxIdx((prev) => (prev === null ? null : (prev - 1 + galleryUrls.length) % galleryUrls.length));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [lightboxIdx, galleryUrls.length]);

  if (!article) {
    return (
      <div className="max-w-[1280px] mx-auto px-5 md:px-8 py-20 text-center">
        <h1 className="font-serif-display text-4xl font-semibold text-[#071B63] mb-3">
          Article Not Found
        </h1>
        <Link to="/news" className="inline-block px-5 py-2.5 rounded-lg bg-[#1554C7] hover:bg-[#071B63] text-white text-sm font-semibold transition-colors">
          Back to Newsroom
        </Link>
      </div>
    );
  }

  const embedUrl = getVideoEmbedUrl(article.videoUrl);
  const explicitProjectIds = (article.relatedEntityIds || [])
    .filter((id) => id.startsWith('project:'))
    .map((id) => id.replace('project:', ''));
  const explicitActivityIds = (article.relatedEntityIds || [])
    .filter((id) => id.startsWith('activity:'))
    .map((id) => id.replace('activity:', ''));

  const relatedProjects = projects
    .filter(
      (p) =>
        p.isPublished &&
        (explicitProjectIds.includes(p.id) || p.locationSlug === article.primaryLocationSlug)
    )
    .slice(0, 4);

  const relatedActivities = activities
    .filter((a) => a.isPublished && explicitActivityIds.includes(a.id))
    .slice(0, 3);

  const relatedNews = newsArticles
    .filter(
      (n) =>
        n.id !== article.id &&
        isArticlePubliclyVisible(n) &&
        ((article.relatedPostIds || []).includes(n.id) ||
          n.primaryLocationSlug === article.primaryLocationSlug)
    )
    .slice(0, 4);

  const locDetail = [
    locationNameBySlug(article.primaryLocationSlug),
    article.townVillage,
    article.venue,
    article.pollingCentreId ? pollingCentreNameById(article.pollingCentreId) : '',
    article.subCounty,
    article.county,
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <article className="max-w-[1000px] mx-auto px-5 md:px-8 py-12 md:py-16">
      <Link
        to="/news"
        className="inline-flex items-center gap-1.5 text-xs uppercase tracking-[0.14em] text-[#1554C7] hover:text-[#E6007E] font-semibold mb-6 transition-colors"
      >
        <ArrowLeft className="w-3.5 h-3.5" /> {pageText('news.detailBack')}
      </Link>

      <Reveal>
        <header className="mb-8 pb-6 border-b border-[#E4E9F2]">
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#E6007E] font-semibold uppercase tracking-[0.12em] mb-3">
            {article.isPinned && (
              <span className="inline-flex items-center gap-1 rounded-[2px] bg-[#E6007E]/10 px-2 py-0.5">
                <Pin className="h-3 w-3" /> Pinned
              </span>
            )}
            <span>{article.category}{article.subCategory ? ` / ${article.subCategory}` : ''}</span>
            <span>·</span>
            <span>{formatDate(article.publishedAt || article.createdAt)}</span>
          </div>
          <h1 className="font-serif-display text-4xl md:text-5xl font-semibold text-[#071B63] leading-tight mb-3">
            {article.title}
          </h1>
          {article.caption && (
            <p className="text-base italic text-[#1554C7] mb-3">{article.caption}</p>
          )}
          <p className="text-lg text-[#68738A] leading-relaxed mb-4">{article.summary}</p>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#68738A]">
            <span className="font-medium text-[#17213A]">By {article.authorName}</span>
            <span className="inline-flex items-center gap-1">
              <MapPin className="h-3.5 w-3.5 text-[#1554C7]" />
              {locDetail}
            </span>
          </div>
        </header>
      </Reveal>

      {article.coverImageUrl && (
        <figure className="mb-10">
          <ImageWithFallback
            src={article.coverImageUrl}
            alt={article.coverAltText || article.title}
            aspectClass="aspect-[16/9]"
            className="rounded-xl overflow-hidden border border-[#E4E9F2]"
          />
          {article.coverCaption && (
            <figcaption className="text-xs text-[#68738A] italic mt-2">
              {article.coverCaption}
            </figcaption>
          )}
        </figure>
      )}

      <div className="max-w-[72ch] text-base text-[#17213A] leading-[1.85] whitespace-pre-line mb-10">
        {article.content}
      </div>

      {(article.ctaLabel && article.ctaUrl) || article.externalUrl ? (
        <div className="mb-10 flex flex-wrap gap-3">
          {article.ctaLabel && article.ctaUrl && (
            article.ctaUrl.startsWith('http') ? (
              <a
                href={safeUrl(article.ctaUrl)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-[2px] bg-accent-gradient px-5 py-2.5 text-xs font-semibold uppercase tracking-wider text-white hover:opacity-95"
              >
                {article.ctaLabel} <ArrowRight className="h-3.5 w-3.5" />
              </a>
            ) : (
              <Link
                to={article.ctaUrl}
                className="inline-flex items-center gap-2 rounded-[2px] bg-accent-gradient px-5 py-2.5 text-xs font-semibold uppercase tracking-wider text-white hover:opacity-95"
              >
                {article.ctaLabel} <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            )
          )}
          {article.externalUrl && safeUrl(article.externalUrl) && (
            <a
              href={safeUrl(article.externalUrl)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-[2px] border border-[#E4E9F2] px-4 py-2.5 text-xs font-semibold text-[#1554C7] hover:bg-[#F5F7FC]"
            >
              External Reference <ExternalLink className="h-3.5 w-3.5" />
            </a>
          )}
        </div>
      ) : null}

      {embedUrl && (
        <div className="aspect-video w-full bg-black mb-10 border border-[#E4E9F2] rounded-xl overflow-hidden shadow-sm">
          <iframe
            src={embedUrl}
            title={article.title}
            className="w-full h-full"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
          />
        </div>
      )}

      {galleryUrls.length > 0 && (
        <section className="mb-12">
          <div className="flex items-center justify-between gap-2 mb-4">
            <h2 className="font-serif-display text-2xl font-semibold text-[#071B63]">
              {pageText('news.galleryHeading')}
            </h2>
            <span className="text-xs font-mono-data text-[#68738A]">
              {galleryUrls.length} {galleryUrls.length === 1 ? 'photo' : 'photos'}
            </span>
          </div>
          <figure>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {galleryUrls.map((url, idx) => (
                <button
                  key={`${url}-${idx}`}
                  type="button"
                  onClick={() => setLightboxIdx(idx)}
                  className="group block w-full text-left rounded-xl overflow-hidden border border-[#E4E9F2] hover:border-[#1554C7] focus:outline-none focus:ring-2 focus:ring-[#1554C7]/30 transition-colors"
                  aria-label={`View photo ${idx + 1} of ${galleryUrls.length}`}
                >
                  <ImageWithFallback
                    src={url}
                    alt={`${article.title} photo ${idx + 1}`}
                    aspectClass="aspect-[4/3]"
                    className="transition-transform duration-300 group-hover:scale-[1.03]"
                  />
                </button>
              ))}
            </div>
            {article.galleryCaption && (
              <figcaption className="mt-3 text-sm italic text-[#68738A] border-l-2 border-[#1554C7] pl-3">
                {article.galleryCaption}
              </figcaption>
            )}
          </figure>
        </section>
      )}

      {lightboxIdx !== null && galleryUrls[lightboxIdx] && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Article gallery photo viewer"
          className="fixed inset-0 z-[140] flex items-center justify-center bg-[#041142]/92 p-4"
          onClick={() => setLightboxIdx(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-5xl rounded-xl bg-white p-4 shadow-2xl"
          >
            <div className="flex items-center justify-between gap-3 border-b border-[#E4E9F2] pb-2.5 mb-3">
              <p className="text-xs font-semibold text-[#071B63]">
                {article.title} · Photo {lightboxIdx + 1} of {galleryUrls.length}
              </p>
              <button
                type="button"
                onClick={() => setLightboxIdx(null)}
                className="p-1.5 rounded-lg border border-[#E4E9F2] text-[#68738A] hover:text-[#071B63]"
                aria-label="Close photo viewer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="relative bg-[#F5F7FC] rounded-lg overflow-hidden flex items-center justify-center max-h-[70vh]">
              <img
                src={safeUrl(galleryUrls[lightboxIdx])}
                alt={`${article.title} photo ${lightboxIdx + 1}`}
                className="max-h-[70vh] w-auto object-contain"
                referrerPolicy="no-referrer"
              />
              {galleryUrls.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={() => setLightboxIdx((lightboxIdx - 1 + galleryUrls.length) % galleryUrls.length)}
                    className="absolute left-3 top-1/2 -translate-y-1/2 rounded-full bg-[#071B63]/85 p-2.5 text-white hover:bg-[#1554C7]"
                    aria-label="Previous photo"
                  >
                    <ChevronLeft className="h-5 w-5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setLightboxIdx((lightboxIdx + 1) % galleryUrls.length)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full bg-[#071B63]/85 p-2.5 text-white hover:bg-[#1554C7]"
                    aria-label="Next photo"
                  >
                    <ChevronRight className="h-5 w-5" />
                  </button>
                </>
              )}
            </div>
            {article.galleryCaption && (
              <p className="mt-3 text-sm italic text-[#68738A] border-l-2 border-[#1554C7] pl-3">
                {article.galleryCaption}
              </p>
            )}
          </div>
        </div>
      )}

      {((article.hashtags || []).length > 0 || (article.tags || []).length > 0) && (
        <div className="pb-8 border-b border-[#E4E9F2] mb-10 space-y-2">
          {(article.hashtags || []).length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {article.hashtags!.map((h) => (
                <span key={h} className="rounded-[2px] bg-[#F5F7FC] px-2.5 py-1 text-xs font-medium text-[#7025D6]">
                  #{h}
                </span>
              ))}
            </div>
          )}
          {(article.tags || []).length > 0 && (
            <p className="text-xs text-[#68738A]">
              Tags: {(article.tags || []).join(' · ')}
            </p>
          )}
        </div>
      )}

      {relatedActivities.length > 0 && (
        <div className="mb-8">
          <h2 className="font-serif-display text-2xl font-semibold text-[#071B63] mb-3">
            Linked Community Activities
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {relatedActivities.map((a) => (
              <div key={a.id} className="rounded-xl border border-[#E4E9F2] bg-[#F5F7FC]/60 p-4">
                <p className="text-[11px] font-mono-data text-[#1554C7]">{formatDate(a.activityDate)}</p>
                <p className="mt-1 text-sm font-semibold text-[#071B63]">{a.title}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        <div>
          <h2 className="font-serif-display text-2xl font-semibold text-[#071B63] mb-4">
            {pageText('news.relatedProjectsHeading')}
          </h2>
          {relatedProjects.length === 0 ? (
            <p className="text-sm text-[#68738A]">No linked projects in this location yet.</p>
          ) : (
            <ul className="divide-y divide-[#E4E9F2] border border-[#E4E9F2] rounded-xl overflow-hidden bg-white shadow-sm">
              {relatedProjects.map((p) => (
                <li key={p.id}>
                  <Link to={`/projects/${p.id}`} className="block p-4 hover:bg-[#F5F7FC] text-sm font-medium text-[#071B63] transition-colors">
                    {p.title}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div>
          <h2 className="font-serif-display text-2xl font-semibold text-[#071B63] mb-4">
            {pageText('news.relatedNewsHeading')}
          </h2>
          {relatedNews.length === 0 ? (
            <p className="text-sm text-[#68738A]">No other articles in this location yet.</p>
          ) : (
            <ul className="divide-y divide-[#E4E9F2] border border-[#E4E9F2] rounded-xl overflow-hidden bg-white shadow-sm">
              {relatedNews.map((n) => (
                <li key={n.id}>
                  <Link to={`/news/${n.slug}`} className="block p-4 hover:bg-[#F5F7FC] text-sm font-medium text-[#071B63] transition-colors">
                    {n.title}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </article>
  );
};
