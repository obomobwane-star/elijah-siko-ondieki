import React, { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, ChevronLeft, ChevronRight, ExternalLink, MapPin, Pin, Search, Star, X } from 'lucide-react';
import { isArticlePubliclyVisible, usePortal } from '../contexts/PortalContext';
import { ImageWithFallback } from '../components/ImageWithFallback';
import { Reveal, StaggerGrid, StaggerItem } from '../components/MotionPrimitives';
import { CommentSection } from '../components/CommentSection';
import { PublicationActionBar } from '../components/PublicationActionBar';
import { EDITORIAL_ASSETS, locationFallbackImage } from '../lib/assets';
import { formatDate, getVideoEmbedUrl, safeUrl } from '../lib/utils';
import { NEWS_CATEGORIES } from '../lib/types';

export const NewsListPage: React.FC = () => {
  const { locationSlug: routeLocSlug } = useParams();
  const { newsArticles, locations, locationNameBySlug, pageText } = usePortal();

  const [category, setCategory] = useState('');
  const [selectedLoc, setSelectedLoc] = useState(routeLocSlug || '');
  const [search, setSearch] = useState('');
  const [visibleCount, setVisibleCount] = useState(10);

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

  const leadArticle = filtered.length > 0 ? filtered[0] : null;
  const secondaryArticles = filtered.length > 1 ? filtered.slice(1, visibleCount) : [];

  return (
    <div className="bg-[#FAF9F6] min-h-full">
      {/* Instagram Story-Driven Newsroom Masthead */}
      <section className="bg-white border-b border-[#E5E7EB]">
        <div className="max-w-[1200px] mx-auto px-5 sm:px-8 py-12 sm:py-16">
          <Reveal>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#8B5CF6] mb-3">
              {pageText('news.eyebrow')}
            </p>
            <h1 className="type-display text-[#111827] max-w-4xl mb-3">
              {activeLoc ? `${locationNameBySlug(activeLoc)} News` : pageText('news.title')}
            </h1>
            <p className="text-sm sm:text-base text-[#6B7280] max-w-2xl leading-relaxed">
              {pageText('news.intro')}
            </p>
          </Reveal>

          {/* Story-Ring Location Filters */}
          <div className="mt-8 flex items-center gap-4 overflow-x-auto no-scrollbar pb-2">
            <Link
              to="/news"
              onClick={() => { setSelectedLoc(''); setVisibleCount(10); }}
              className="flex flex-col items-center gap-1.5 shrink-0 group"
            >
              <span
                className={`w-15 h-15 rounded-full p-[2.5px] transition-transform group-hover:scale-105 ${
                  !activeLoc ? 'story-ring' : 'bg-[#E5E7EB]'
                }`}
              >
                <span className="w-full h-full rounded-full bg-white p-[2px] flex items-center justify-center">
                  <span className="w-full h-full rounded-full bg-[#F1F2F4] flex items-center justify-center text-[11px] font-bold text-[#111827]">
                    ALL
                  </span>
                </span>
              </span>
              <span className={`text-[11px] ${!activeLoc ? 'font-bold text-[#111827]' : 'text-[#6B7280]'}`}>
                All Areas
              </span>
            </Link>
            {locations.map((loc) => {
              const isActive = activeLoc === loc.slug;
              return (
                <Link
                  key={loc.id}
                  to={`/news/location/${loc.slug}`}
                  onClick={() => { setSelectedLoc(loc.slug); setVisibleCount(10); }}
                  className="flex flex-col items-center gap-1.5 shrink-0 group"
                >
                  <span
                    className={`w-15 h-15 rounded-full p-[2.5px] transition-transform group-hover:scale-105 ${
                      isActive ? 'story-ring' : 'bg-[#E5E7EB]'
                    }`}
                  >
                    <span className="w-full h-full rounded-full bg-white p-[2px] block overflow-hidden">
                      <img
                        src={safeUrl(loc.imageUrl || locationFallbackImage(loc.slug))}
                        alt={loc.name}
                        referrerPolicy="no-referrer"
                        className="w-full h-full rounded-full object-cover"
                      />
                    </span>
                  </span>
                  <span className={`text-[11px] ${isActive ? 'font-bold text-[#111827]' : 'text-[#6B7280]'}`}>
                    {loc.name.replace(' Location', '')}
                  </span>
                </Link>
              );
            })}
          </div>

          {/* Search & Category Controls */}
          <div className="mt-6 grid grid-cols-1 md:grid-cols-3 gap-3 bg-[#F1F2F4] rounded-2xl p-3">
            <div className="relative md:col-span-2">
              <Search className="w-4 h-4 text-[#6B7280] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search headlines, captions, summaries, hashtags, or tags..."
                className="w-full pl-10 pr-4 py-2.5 bg-white border border-transparent rounded-xl text-sm text-[#111827] placeholder:text-[#9CA3AF] focus:outline-none focus:border-[#8B5CF6]/50 min-h-[42px]"
              />
            </div>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="px-4 py-2.5 bg-white border border-transparent rounded-xl text-sm text-[#111827] focus:outline-none focus:border-[#8B5CF6]/50 min-h-[42px]"
            >
              <option value="">All News Categories</option>
              {NEWS_CATEGORIES.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>
        </div>
      </section>

      {/* Feed Body */}
      <section className="max-w-[1200px] mx-auto px-5 sm:px-8 py-12 sm:py-16">
        {!leadArticle ? (
          <div className="bg-white border border-dashed border-[#D1D5DB] rounded-3xl p-14 text-center">
            <p className="font-display text-2xl font-bold text-[#111827] mb-2">
              {pageText('news.emptyTitle')}
            </p>
            <p className="text-sm text-[#6B7280] max-w-md mx-auto">
              {pageText('news.emptyBody')}
            </p>
          </div>
        ) : (
          <div className="space-y-10">
            {/* Lead Story */}
            <Reveal>
              <Link
                to={`/news/${leadArticle.slug}`}
                className="card-ig-hover grid grid-cols-1 lg:grid-cols-12 gap-0 bg-white border border-[#E5E7EB] rounded-3xl overflow-hidden group"
              >
                <div className="lg:col-span-7 overflow-hidden bg-[#111827]">
                  <ImageWithFallback
                    src={leadArticle.coverImageUrl || EDITORIAL_ASSETS.communityCivicHall}
                    alt={leadArticle.coverAltText || leadArticle.title}
                    aspectClass="aspect-[16/10]"
                    imgClassName="transition-transform duration-700 group-hover:scale-[1.04]"
                  />
                </div>
                <div className="lg:col-span-5 p-7 sm:p-9 flex flex-col justify-between">
                  <div>
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-semibold mb-3">
                      {leadArticle.isPinned && (
                        <span className="inline-flex items-center gap-1 text-[#F4726B]">
                          <Pin className="h-3 w-3" /> Pinned ·
                        </span>
                      )}
                      {leadArticle.isFeatured && (
                        <span className="inline-flex items-center gap-1 text-[#8B5CF6]">
                          <Star className="h-3 w-3" /> Featured ·
                        </span>
                      )}
                      <span className="text-[#3156A6]">
                        {leadArticle.category} · {locationNameBySlug(leadArticle.primaryLocationSlug)}
                      </span>
                    </div>
                    <h2 className="type-editorial-serif text-3xl sm:text-4xl text-[#111827] leading-tight mb-3 group-hover:text-[#3156A6] transition-colors">
                      {leadArticle.title}
                    </h2>
                    {leadArticle.caption && (
                      <p className="text-sm italic text-[#C6A46A] mb-3">{leadArticle.caption}</p>
                    )}
                    <p className="text-sm sm:text-base text-[#4B5563] leading-relaxed line-clamp-3">
                      {leadArticle.summary}
                    </p>
                  </div>
                  <div className="mt-6 pt-4 border-t border-[#E5E7EB] flex items-center justify-between text-xs">
                    <span className="text-[#6B7280]">
                      By <strong className="text-[#111827]">{leadArticle.authorName}</strong> ·{' '}
                      {formatDate(leadArticle.publishedAt || leadArticle.createdAt)}
                    </span>
                    <span className="inline-flex items-center gap-1 font-bold text-[#111827] group-hover:text-[#8B5CF6]">
                      Read More <ArrowRight className="w-3.5 h-3.5" />
                    </span>
                  </div>
                </div>
              </Link>
            </Reveal>

            {/* Secondary Grid */}
            {secondaryArticles.length > 0 && (
              <StaggerGrid className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {secondaryArticles.map((n) => (
                  <StaggerItem key={n.id}>
                    <Link
                      to={`/news/${n.slug}`}
                      className="card-ig-hover flex flex-col h-full bg-white border border-[#E5E7EB] rounded-3xl overflow-hidden group"
                    >
                      <div className="overflow-hidden bg-[#F1F2F4]">
                        <ImageWithFallback
                          src={n.coverImageUrl || EDITORIAL_ASSETS.communityCivicHall}
                          alt={n.coverAltText || n.title}
                          aspectClass="aspect-[4/3]"
                          imgClassName="transition-transform duration-500 group-hover:scale-[1.05]"
                        />
                      </div>
                      <div className="p-6 flex-1 flex flex-col">
                        <div className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-[11px] font-semibold mb-2">
                          {n.isPinned && (
                            <span className="inline-flex items-center gap-1 text-[#F4726B]">
                              <Pin className="h-3 w-3" /> Pinned ·
                            </span>
                          )}
                          {n.isFeatured && (
                            <span className="inline-flex items-center gap-1 text-[#8B5CF6]">
                              <Star className="h-3 w-3" /> Featured ·
                            </span>
                          )}
                          <span className="text-[#3156A6]">
                            {n.category} · {locationNameBySlug(n.primaryLocationSlug)}
                          </span>
                        </div>
                        <h3 className="font-display text-lg font-bold text-[#111827] mb-2 leading-snug group-hover:text-[#3156A6] transition-colors">
                          {n.title}
                        </h3>
                        <p className="text-sm text-[#6B7280] line-clamp-3 flex-1 leading-relaxed">
                          {n.summary}
                        </p>
                        {(n.hashtags || []).length > 0 && (
                          <div className="mt-3 flex flex-wrap gap-2">
                            {n.hashtags!.slice(0, 3).map((tag) => (
                              <span key={tag} className="text-[11px] text-[#8B5CF6] font-semibold">
                                #{tag}
                              </span>
                            ))}
                          </div>
                        )}
                        <div className="mt-4 pt-3.5 border-t border-[#F1F2F4] flex items-center justify-between text-xs text-[#6B7280]">
                          <span>{formatDate(n.publishedAt || n.createdAt)}</span>
                          <span className="text-[#111827] font-bold group-hover:text-[#8B5CF6] inline-flex items-center gap-1">
                            Read <ArrowRight className="w-3.5 h-3.5" />
                          </span>
                        </div>
                      </div>
                    </Link>
                  </StaggerItem>
                ))}
              </StaggerGrid>
            )}

            {filtered.length > visibleCount && (
              <div className="text-center pt-4">
                <button
                  type="button"
                  onClick={() => setVisibleCount((c) => c + 9)}
                  className="px-7 py-3 rounded-full bg-[#111827] hover:bg-[#3156A6] text-white text-sm font-semibold transition-colors min-h-[44px]"
                >
                  Load More Stories ({filtered.length - visibleCount} remaining)
                </button>
              </div>
            )}
          </div>
        )}
      </section>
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
      <div className="max-w-[740px] mx-auto px-5 sm:px-8 py-28 text-center">
        <h1 className="type-editorial-serif text-4xl text-[#111827] mb-5">
          Article Not Found
        </h1>
        <Link
          to="/news"
          className="inline-flex items-center px-6 py-3 rounded-full bg-[#111827] hover:bg-[#3156A6] text-white text-sm font-semibold transition-colors"
        >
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
    <article className="bg-[#FAF9F6] min-h-full">
      <section className="bg-white border-b border-[#E5E7EB]">
        <div className="max-w-[840px] mx-auto px-5 sm:px-8 pt-10 pb-12 sm:pt-14 sm:pb-14">
          <Link
            to="/news"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#6B7280] hover:text-[#111827] mb-7 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> {pageText('news.detailBack')}
          </Link>

          <Reveal>
            <header>
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-bold uppercase tracking-wider mb-4">
                {article.isPinned && (
                  <span className="inline-flex items-center gap-1 text-[#F4726B]">
                    <Pin className="h-3.5 w-3.5" /> Pinned ·
                  </span>
                )}
                <span className="text-[#8B5CF6]">
                  {article.category}{article.subCategory ? ` / ${article.subCategory}` : ''}
                </span>
                <span className="text-[#9CA3AF]">·</span>
                <span className="text-[#6B7280]">{formatDate(article.publishedAt || article.createdAt)}</span>
              </div>
              <h1 className="type-editorial-serif text-3xl sm:text-4xl md:text-[3rem] text-[#111827] leading-[1.12] mb-4">
                {article.title}
              </h1>
              {article.caption && (
                <p className="text-base italic text-[#C6A46A] mb-4">{article.caption}</p>
              )}
              <p className="text-base sm:text-lg text-[#4B5563] leading-relaxed mb-6">
                {article.summary}
              </p>
              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-[#6B7280] pt-5 border-t border-[#E5E7EB]">
                <span className="font-bold text-[#111827]">By {article.authorName}</span>
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="h-3.5 w-3.5 text-[#F4726B]" />
                  {locDetail}
                </span>
              </div>
            </header>
          </Reveal>
        </div>
      </section>

      <section className="max-w-[960px] mx-auto px-5 sm:px-8 py-12 sm:py-16">
        {article.coverImageUrl && (
          <figure className="mb-10">
            <ImageWithFallback
              src={article.coverImageUrl}
              alt={article.coverAltText || article.title}
              aspectClass="aspect-[16/9]"
              className="rounded-3xl overflow-hidden shadow-apple-md"
              eager
            />
            {article.coverCaption && (
              <figcaption className="text-xs text-[#6B7280] italic mt-3 text-center">
                {article.coverCaption}
              </figcaption>
            )}
          </figure>
        )}

        <div className="bg-white border border-[#E5E7EB] rounded-3xl p-7 sm:p-11 shadow-apple-sm mb-12">
          <div className="max-w-[70ch] mx-auto text-[16px] sm:text-[17px] text-[#374151] leading-[1.85] whitespace-pre-line">
            {article.content}
          </div>

          {(article.ctaLabel && article.ctaUrl) || article.externalUrl ? (
            <div className="max-w-[70ch] mx-auto mt-8 pt-6 border-t border-[#E5E7EB] flex flex-wrap gap-3">
              {article.ctaLabel && article.ctaUrl && (
                article.ctaUrl.startsWith('http') ? (
                  <a
                    href={safeUrl(article.ctaUrl)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 rounded-full ig-gradient px-6 py-3 text-xs font-semibold text-white shadow-ig-glow min-h-[42px]"
                  >
                    {article.ctaLabel} <ArrowRight className="h-3.5 w-3.5" />
                  </a>
                ) : (
                  <Link
                    to={article.ctaUrl}
                    className="inline-flex items-center gap-2 rounded-full ig-gradient px-6 py-3 text-xs font-semibold text-white shadow-ig-glow min-h-[42px]"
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
                  className="inline-flex items-center gap-2 rounded-full border border-[#E5E7EB] bg-white px-5 py-3 text-xs font-semibold text-[#111827] hover:bg-[#F1F2F4] min-h-[42px]"
                >
                  External Reference <ExternalLink className="h-3.5 w-3.5" />
                </a>
              )}
            </div>
          ) : null}
        </div>

        {embedUrl && (
          <div className="aspect-video w-full bg-[#111827] mb-12 rounded-3xl overflow-hidden shadow-apple-md">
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
            <div className="flex items-center justify-between gap-2 mb-5">
              <h2 className="font-display text-2xl font-bold text-[#111827]">
                {pageText('news.galleryHeading')}
              </h2>
              <span className="text-xs font-mono-data text-[#8B5CF6] font-bold tabular-nums">
                {galleryUrls.length} {galleryUrls.length === 1 ? 'photo' : 'photos'}
              </span>
            </div>
            <figure>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 sm:gap-3.5">
                {galleryUrls.map((url, idx) => (
                  <button
                    key={`${url}-${idx}`}
                    type="button"
                    onClick={() => setLightboxIdx(idx)}
                    className="group block w-full text-left rounded-2xl overflow-hidden bg-[#F1F2F4] focus:outline-none focus:ring-2 focus:ring-[#8B5CF6]"
                    aria-label={`View photo ${idx + 1} of ${galleryUrls.length}`}
                  >
                    <ImageWithFallback
                      src={url}
                      alt={`${article.title} photo ${idx + 1}`}
                      aspectClass="aspect-square"
                      imgClassName="transition-transform duration-500 group-hover:scale-[1.06]"
                    />
                  </button>
                ))}
              </div>
              {article.galleryCaption && (
                <figcaption className="mt-4 pt-3 border-t border-[#E5E7EB] text-sm italic text-[#6B7280]">
                  {article.galleryCaption}
                </figcaption>
              )}
            </figure>
          </section>
        )}

        {((article.hashtags || []).length > 0 || (article.tags || []).length > 0) && (
          <div className="pb-8 border-b border-[#E5E7EB] mb-10 space-y-2">
            {(article.hashtags || []).length > 0 && (
              <div className="flex flex-wrap gap-2">
                {article.hashtags!.map((h) => (
                  <span key={h} className="text-xs font-semibold text-[#8B5CF6] bg-[#EDE9FE] px-3 py-1 rounded-full">
                    #{h}
                  </span>
                ))}
              </div>
            )}
            {(article.tags || []).length > 0 && (
              <p className="text-xs text-[#6B7280]">Tags: {(article.tags || []).join(' · ')}</p>
            )}
          </div>
        )}

        <div className="mb-10 space-y-5" id="comments">
          <PublicationActionBar
            publicationId={article.id}
            publicationType="news"
            title={article.title}
            caption={article.caption || article.summary}
            href={`/news/${article.slug || article.id}`}
            thumbnailUrl={article.coverImageUrl || galleryUrls[0]}
          />
          <CommentSection
            publicationId={article.id}
            publicationType="news"
            publicationTitle={article.title}
            title="Community Comments"
          />
        </div>

        {relatedActivities.length > 0 && (
          <div className="mb-10">
            <h2 className="font-display text-xl font-bold text-[#111827] mb-4">Linked Community Activities</h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {relatedActivities.map((a) => (
                <Link key={a.id} to={`/activities/${a.id}`} className="card-ig-hover rounded-2xl border border-[#E5E7EB] bg-white p-5">
                  <p className="text-[11px] font-mono-data text-[#C6A46A] font-semibold">{formatDate(a.activityDate)}</p>
                  <p className="mt-1.5 text-sm font-bold text-[#111827]">{a.title}</p>
                </Link>
              ))}
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="bg-white border border-[#E5E7EB] rounded-3xl p-6">
            <h2 className="font-display text-xl font-bold text-[#111827] mb-4">
              {pageText('news.relatedProjectsHeading')}
            </h2>
            {relatedProjects.length === 0 ? (
              <p className="text-sm text-[#6B7280]">No linked projects in this location yet.</p>
            ) : (
              <ul className="divide-y divide-[#F1F2F4]">
                {relatedProjects.map((p) => (
                  <li key={p.id}>
                    <Link
                      to={`/projects/${p.slug || p.id}`}
                      className="flex items-center justify-between gap-3 py-3.5 hover:text-[#3156A6] text-sm font-semibold text-[#111827] transition-colors"
                    >
                      <span className="truncate">{p.title}</span>
                      <ArrowRight className="w-3.5 h-3.5 text-[#9CA3AF] shrink-0" />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div className="bg-white border border-[#E5E7EB] rounded-3xl p-6">
            <h2 className="font-display text-xl font-bold text-[#111827] mb-4">
              {pageText('news.relatedNewsHeading')}
            </h2>
            {relatedNews.length === 0 ? (
              <p className="text-sm text-[#6B7280]">No other articles in this location yet.</p>
            ) : (
              <ul className="divide-y divide-[#F1F2F4]">
                {relatedNews.map((n) => (
                  <li key={n.id}>
                    <Link
                      to={`/news/${n.slug}`}
                      className="flex items-center justify-between gap-3 py-3.5 hover:text-[#3156A6] text-sm font-semibold text-[#111827] transition-colors"
                    >
                      <span className="truncate">{n.title}</span>
                      <ArrowRight className="w-3.5 h-3.5 text-[#9CA3AF] shrink-0" />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </section>

      {/* Lightbox */}
      {lightboxIdx !== null && galleryUrls[lightboxIdx] && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Article gallery photo viewer"
          className="fixed inset-0 z-[140] flex items-center justify-center bg-[#111827]/92 backdrop-blur-xl p-3 sm:p-6"
          onClick={() => setLightboxIdx(null)}
        >
          <button
            type="button"
            onClick={() => setLightboxIdx(null)}
            className="absolute top-4 right-4 z-10 w-11 h-11 rounded-full bg-white/10 text-white hover:bg-white/20 flex items-center justify-center"
            aria-label="Close photo viewer"
          >
            <X className="h-5 w-5" />
          </button>
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-5xl rounded-3xl bg-white overflow-hidden shadow-apple-dark grid grid-cols-1 md:grid-cols-12"
          >
            <div className="md:col-span-8 relative bg-[#111827] flex items-center justify-center min-h-[280px] max-h-[76vh]">
              <img
                src={safeUrl(galleryUrls[lightboxIdx])}
                alt={`${article.title} photo ${lightboxIdx + 1}`}
                className="max-h-[76vh] w-full object-contain"
                referrerPolicy="no-referrer"
              />
              {galleryUrls.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={() => setLightboxIdx((lightboxIdx - 1 + galleryUrls.length) % galleryUrls.length)}
                    className="absolute left-3 top-1/2 -translate-y-1/2 rounded-full bg-black/55 p-2.5 text-white hover:bg-black/80"
                    aria-label="Previous photo"
                  >
                    <ChevronLeft className="h-5 w-5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setLightboxIdx((lightboxIdx + 1) % galleryUrls.length)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full bg-black/55 p-2.5 text-white hover:bg-black/80"
                    aria-label="Next photo"
                  >
                    <ChevronRight className="h-5 w-5" />
                  </button>
                </>
              )}
            </div>
            <div className="md:col-span-4 p-6 flex flex-col justify-between bg-white border-t md:border-t-0 md:border-l border-[#E5E7EB]">
              <div>
                <p className="text-[11px] font-mono-data uppercase tracking-wider text-[#8B5CF6] font-bold mb-2 tabular-nums">
                  Photo {lightboxIdx + 1} of {galleryUrls.length}
                </p>
                <h3 className="type-editorial-serif text-xl text-[#111827] mb-2 leading-snug">
                  {article.title}
                </h3>
                {article.galleryCaption && (
                  <p className="text-sm italic text-[#6B7280] leading-relaxed">
                    {article.galleryCaption}
                  </p>
                )}
              </div>
              <p className="text-xs text-[#6B7280] pt-4 mt-6 border-t border-[#E5E7EB]">
                {locationNameBySlug(article.primaryLocationSlug)} · {formatDate(article.publishedAt || article.createdAt)}
              </p>
            </div>
          </div>
        </div>
      )}
    </article>
  );
};
