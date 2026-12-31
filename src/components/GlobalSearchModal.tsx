import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowRight,
  Calendar,
  FileText,
  FolderKanban,
  MapPin,
  Newspaper,
  Search,
  X,
} from 'lucide-react';
import { isArticlePubliclyVisible, usePortal } from '../contexts/PortalContext';
import { EASE_PREMIUM } from './MotionPrimitives';
import { formatDate } from '../lib/utils';

interface Props {
  open: boolean;
  onClose: () => void;
}

export const GlobalSearchModal: React.FC<Props> = ({ open, onClose }) => {
  const {
    locations,
    pollingCentres,
    projects,
    newsArticles,
    activities,
    reports,
    locationNameBySlug,
  } = usePortal();
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      const timer = window.setTimeout(() => inputRef.current?.focus(), 60);
      return () => window.clearTimeout(timer);
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    const matchedLocations = locations.filter(
      (l) => !q || l.name.toLowerCase().includes(q) || (l.description || '').toLowerCase().includes(q)
    );
    const matchedProjects = q
      ? projects
          .filter(
            (p) =>
              p.isPublished &&
              (p.title.toLowerCase().includes(q) ||
                p.refNumber.toLowerCase().includes(q) ||
                p.category.toLowerCase().includes(q) ||
                p.description.toLowerCase().includes(q))
          )
          .slice(0, 5)
      : projects.filter((p) => p.isPublished).slice(0, 3);
    const matchedNews = q
      ? newsArticles
          .filter(
            (n) =>
              isArticlePubliclyVisible(n) &&
              n.visibility !== 'unlisted' &&
              (n.title.toLowerCase().includes(q) ||
                n.summary.toLowerCase().includes(q) ||
                (n.caption || '').toLowerCase().includes(q) ||
                (n.hashtags || []).some((h) => h.toLowerCase().includes(q)))
          )
          .slice(0, 5)
      : newsArticles
          .filter((n) => isArticlePubliclyVisible(n) && n.visibility !== 'unlisted')
          .slice(0, 3);
    const matchedActivities = q
      ? activities
          .filter(
            (a) =>
              a.isPublished &&
              (a.title.toLowerCase().includes(q) ||
                a.description.toLowerCase().includes(q) ||
                a.category.toLowerCase().includes(q))
          )
          .slice(0, 4)
      : [];
    const matchedDocuments = q
      ? reports
          .filter(
            (r) =>
              r.isPublished &&
              (r.title.toLowerCase().includes(q) ||
                r.summary.toLowerCase().includes(q) ||
                r.reportType.toLowerCase().includes(q))
          )
          .slice(0, 4)
      : [];
    const matchedCentres = q
      ? pollingCentres
          .filter(
            (pc) =>
              pc.name.toLowerCase().includes(q) ||
              (pc.code || '').toLowerCase().includes(q)
          )
          .slice(0, 5)
      : [];

    return { matchedLocations, matchedProjects, matchedNews, matchedActivities, matchedDocuments, matchedCentres };
  }, [query, locations, projects, newsArticles, activities, reports, pollingCentres]);

  const totalMatches =
    results.matchedLocations.length +
    results.matchedProjects.length +
    results.matchedNews.length +
    results.matchedActivities.length +
    results.matchedDocuments.length +
    results.matchedCentres.length;

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          className="fixed inset-0 z-[120] bg-[#111827]/65 backdrop-blur-md flex items-start justify-center p-4 pt-14 md:pt-20"
          onClick={onClose}
          role="dialog"
          aria-modal="true"
          aria-label="Search Platform"
        >
          <motion.div
            initial={{ opacity: 0, y: -12, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.98 }}
            transition={{ duration: 0.24, ease: EASE_PREMIUM }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl bg-white rounded-3xl border border-[#E5E7EB] shadow-apple-dark overflow-hidden flex flex-col max-h-[80vh]"
          >
            <div className="flex items-center gap-3 px-5 py-4 border-b border-[#E5E7EB]">
              <span className="w-8 h-8 rounded-full ig-gradient-soft flex items-center justify-center shrink-0">
                <Search className="w-4 h-4 text-[#8B5CF6]" strokeWidth={2.2} />
              </span>
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search news, activities, projects, documents, locations..."
                className="flex-1 bg-transparent text-[15px] text-[#111827] placeholder:text-[#9CA3AF] focus:outline-none"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  className="text-xs font-semibold text-[#6B7280] hover:text-[#111827] px-2.5 py-1 rounded-full hover:bg-[#F1F2F4]"
                >
                  Clear
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                className="p-2 rounded-full text-[#6B7280] hover:bg-[#F1F2F4] hover:text-[#111827] transition-colors"
                aria-label="Close search"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="overflow-y-auto p-4 space-y-5">
              {totalMatches === 0 && (
                <div className="py-12 text-center">
                  <p className="text-sm font-semibold text-[#111827]">No results found for “{query}”</p>
                  <p className="text-xs text-[#6B7280] mt-1">
                    Try searching for Mecheo, Ekerubo, Esise, a project, article, or polling centre.
                  </p>
                </div>
              )}

              {results.matchedNews.length > 0 && (
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#6B7280] px-2.5 mb-2">
                    {query ? 'News & Publications' : 'Latest News'}
                  </p>
                  <div className="space-y-0.5">
                    {results.matchedNews.map((n) => (
                      <Link
                        key={n.id}
                        to={`/news/${n.slug}`}
                        onClick={onClose}
                        className="flex items-center gap-3 px-2.5 py-2.5 rounded-2xl hover:bg-[#F1F2F4] transition-colors"
                      >
                        <div className="w-9 h-9 rounded-xl bg-[#EDE9FE] flex items-center justify-center shrink-0">
                          <Newspaper className="w-4 h-4 text-[#8B5CF6]" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-semibold text-[#111827] truncate">{n.title}</p>
                          <p className="text-xs text-[#6B7280] truncate">
                            {n.category} · {locationNameBySlug(n.primaryLocationSlug)} · {formatDate(n.publishedAt || n.createdAt)}
                          </p>
                        </div>
                        <ArrowRight className="w-4 h-4 text-[#9CA3AF] shrink-0" />
                      </Link>
                    ))}
                  </div>
                </div>
              )}

              {results.matchedProjects.length > 0 && (
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#6B7280] px-2.5 mb-2">
                    {query ? 'Projects' : 'Featured Projects'}
                  </p>
                  <div className="space-y-0.5">
                    {results.matchedProjects.map((p) => (
                      <Link
                        key={p.id}
                        to={`/projects/${p.slug || p.id}`}
                        onClick={onClose}
                        className="flex items-center gap-3 px-2.5 py-2.5 rounded-2xl hover:bg-[#F1F2F4] transition-colors"
                      >
                        <div className="w-9 h-9 rounded-xl bg-[#3156A6]/12 flex items-center justify-center shrink-0">
                          <FolderKanban className="w-4 h-4 text-[#3156A6]" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-semibold text-[#111827] truncate">{p.title}</p>
                          <p className="text-xs text-[#6B7280] truncate">
                            {p.refNumber} · {locationNameBySlug(p.locationSlug)} · {p.category}
                          </p>
                        </div>
                        <ArrowRight className="w-4 h-4 text-[#9CA3AF] shrink-0" />
                      </Link>
                    ))}
                  </div>
                </div>
              )}

              {results.matchedActivities.length > 0 && (
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#6B7280] px-2.5 mb-2">Activities</p>
                  <div className="space-y-0.5">
                    {results.matchedActivities.map((a) => (
                      <Link
                        key={a.id}
                        to={`/activities/${a.id}`}
                        onClick={onClose}
                        className="flex items-center gap-3 px-2.5 py-2.5 rounded-2xl hover:bg-[#F1F2F4] transition-colors"
                      >
                        <div className="w-9 h-9 rounded-xl bg-[#FDECEC] flex items-center justify-center shrink-0">
                          <Calendar className="w-4 h-4 text-[#F4726B]" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-semibold text-[#111827] truncate">{a.title}</p>
                          <p className="text-xs text-[#6B7280] truncate">
                            {formatDate(a.activityDate)} · {locationNameBySlug(a.locationSlug)}
                          </p>
                        </div>
                        <ArrowRight className="w-4 h-4 text-[#9CA3AF] shrink-0" />
                      </Link>
                    ))}
                  </div>
                </div>
              )}

              {results.matchedDocuments.length > 0 && (
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#6B7280] px-2.5 mb-2">Documents &amp; Reports</p>
                  <div className="space-y-0.5">
                    {results.matchedDocuments.map((d) => (
                      <Link
                        key={d.id}
                        to="/documents"
                        onClick={onClose}
                        className="flex items-center gap-3 px-2.5 py-2.5 rounded-2xl hover:bg-[#F1F2F4] transition-colors"
                      >
                        <div className="w-9 h-9 rounded-xl bg-[#F5ECD9] flex items-center justify-center shrink-0">
                          <FileText className="w-4 h-4 text-[#9A7B42]" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-semibold text-[#111827] truncate">{d.title}</p>
                          <p className="text-xs text-[#6B7280] truncate">{d.reportType} · {d.summary}</p>
                        </div>
                        <ArrowRight className="w-4 h-4 text-[#9CA3AF] shrink-0" />
                      </Link>
                    ))}
                  </div>
                </div>
              )}

              {results.matchedLocations.length > 0 && (
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#6B7280] px-2.5 mb-2">Locations</p>
                  <div className="space-y-0.5">
                    {results.matchedLocations.map((loc) => (
                      <Link
                        key={loc.id}
                        to={`/locations/${loc.slug}`}
                        onClick={onClose}
                        className="flex items-center gap-3 px-2.5 py-2.5 rounded-2xl hover:bg-[#F1F2F4] transition-colors"
                      >
                        <div className="w-9 h-9 rounded-full bg-[#111827]/8 flex items-center justify-center shrink-0">
                          <MapPin className="w-4 h-4 text-[#111827]" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-semibold text-[#111827] truncate">{loc.name}</p>
                          <p className="text-xs text-[#6B7280] truncate">{loc.wardName} · {loc.constituency}</p>
                        </div>
                        <ArrowRight className="w-4 h-4 text-[#9CA3AF] shrink-0" />
                      </Link>
                    ))}
                  </div>
                </div>
              )}

              {results.matchedCentres.length > 0 && (
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#6B7280] px-2.5 mb-2">Polling Centres</p>
                  <div className="space-y-0.5">
                    {results.matchedCentres.map((pc) => (
                      <Link
                        key={pc.id}
                        to="/polling-centres"
                        onClick={onClose}
                        className="flex items-center gap-3 px-2.5 py-2.5 rounded-2xl hover:bg-[#F1F2F4] transition-colors"
                      >
                        <div className="w-9 h-9 rounded-full bg-[#F1F2F4] flex items-center justify-center shrink-0">
                          <MapPin className="w-4 h-4 text-[#6B7280]" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-semibold text-[#111827] truncate">{pc.name}</p>
                          <p className="text-xs text-[#6B7280] truncate">
                            {pc.locationSlug ? locationNameBySlug(pc.locationSlug) : 'Esise Ward'}
                          </p>
                        </div>
                        <ArrowRight className="w-4 h-4 text-[#9CA3AF] shrink-0" />
                      </Link>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
