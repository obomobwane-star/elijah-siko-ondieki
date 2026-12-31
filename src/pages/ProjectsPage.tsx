import React, { useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, ExternalLink, FolderKanban, Search } from 'lucide-react';
import { usePortal } from '../contexts/PortalContext';
import { GeoFilterBar } from '../components/GeoFilterBar';
import { ImageWithFallback } from '../components/ImageWithFallback';
import { Reveal, StaggerGrid, StaggerItem } from '../components/MotionPrimitives';
import { PublicationActionBar } from '../components/PublicationActionBar';
import { CommentSection } from '../components/CommentSection';
import { formatDate, safeUrl, statusBadgeClass } from '../lib/utils';
import {
  OWNERSHIP_LABELS,
  PROJECT_CATEGORIES,
  STATUS_LABELS,
  type OwnershipType,
  type ProjectStatus,
} from '../lib/types';

export const ProjectsPage: React.FC = () => {
  const { projects, locationNameBySlug, subLocationNameBySlug, pageText } = usePortal();
  const [params] = useSearchParams();

  const [locationSlug, setLocationSlug] = useState(params.get('location') || '');
  const [subLocationSlug, setSubLocationSlug] = useState('');
  const [pollingCentreId, setPollingCentreId] = useState('');
  const [category, setCategory] = useState('');
  const [status, setStatus] = useState('');
  const [ownership, setOwnership] = useState('');
  const [search, setSearch] = useState('');
  const [visibleCount, setVisibleCount] = useState(9);

  const filtered = useMemo(() => {
    return projects.filter((p) => {
      if (!p.isPublished) return false;
      if (locationSlug && p.locationSlug !== locationSlug) return false;
      if (subLocationSlug && p.subLocationSlug !== subLocationSlug) return false;
      if (pollingCentreId && p.pollingCentreId !== pollingCentreId) return false;
      if (category && p.category !== category) return false;
      if (status && p.status !== status) return false;
      if (ownership && p.ownershipType !== ownership) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          p.title.toLowerCase().includes(q) ||
          p.refNumber.toLowerCase().includes(q) ||
          p.description.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [projects, locationSlug, subLocationSlug, pollingCentreId, category, status, ownership, search]);

  const shown = filtered.slice(0, visibleCount);

  return (
    <div className="bg-[#FAF9F6] min-h-full">
      <section className="surface-midnight text-white">
        <div className="max-w-[1200px] mx-auto px-5 sm:px-8 py-12 sm:py-16">
          <Reveal>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#C6A46A] mb-3 inline-flex items-center gap-2">
              <FolderKanban className="w-4 h-4 text-[#8B5CF6]" /> {pageText('projects.eyebrow')}
            </p>
            <h1 className="type-display text-white max-w-4xl mb-3">
              {pageText('projects.title')}
            </h1>
            <p className="text-sm sm:text-base text-white/75 max-w-2xl leading-relaxed">
              {pageText('projects.intro')}
            </p>
          </Reveal>
        </div>
      </section>

      <section className="max-w-[1200px] mx-auto px-5 sm:px-8 py-10 sm:py-14 space-y-7">
        <div className="space-y-3.5">
          <GeoFilterBar
            locationSlug={locationSlug}
            subLocationSlug={subLocationSlug}
            pollingCentreId={pollingCentreId}
            onChangeLocation={setLocationSlug}
            onChangeSubLocation={setSubLocationSlug}
            onChangePollingCentre={setPollingCentreId}
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 bg-white border border-[#E5E7EB] rounded-2xl p-3.5 shadow-apple-sm">
            <div className="relative">
              <Search className="w-4 h-4 text-[#6B7280] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search title or ref #..."
                className="w-full pl-10 pr-4 py-2.5 bg-[#F1F2F4] border border-transparent rounded-xl text-sm text-[#111827] placeholder:text-[#9CA3AF] focus:outline-none focus:bg-white focus:border-[#8B5CF6]/50 min-h-[42px]"
              />
            </div>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="px-3.5 py-2.5 bg-[#F1F2F4] border border-transparent rounded-xl text-sm text-[#111827] focus:outline-none focus:bg-white focus:border-[#8B5CF6]/50 min-h-[42px]"
            >
              <option value="">All Categories</option>
              {PROJECT_CATEGORIES.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              className="px-3.5 py-2.5 bg-[#F1F2F4] border border-transparent rounded-xl text-sm text-[#111827] focus:outline-none focus:bg-white focus:border-[#8B5CF6]/50 min-h-[42px]"
            >
              <option value="">All Statuses</option>
              {(Object.keys(STATUS_LABELS) as ProjectStatus[]).map((k) => (
                <option key={k} value={k}>{STATUS_LABELS[k]}</option>
              ))}
            </select>
            <select
              value={ownership}
              onChange={(e) => setOwnership(e.target.value)}
              className="px-3.5 py-2.5 bg-[#F1F2F4] border border-transparent rounded-xl text-sm text-[#111827] focus:outline-none focus:bg-white focus:border-[#8B5CF6]/50 min-h-[42px]"
            >
              <option value="">All Involvement Types</option>
              {(Object.keys(OWNERSHIP_LABELS) as OwnershipType[]).map((k) => (
                <option key={k} value={k}>{OWNERSHIP_LABELS[k]}</option>
              ))}
            </select>
          </div>
        </div>

        {shown.length === 0 ? (
          <div className="bg-white border border-dashed border-[#D1D5DB] rounded-3xl p-14 text-center">
            <FolderKanban className="w-8 h-8 text-[#9CA3AF] mx-auto mb-3" />
            <p className="font-display text-xl font-bold text-[#111827] mb-1.5">
              {pageText('projects.emptyTitle')}
            </p>
            <p className="text-sm text-[#6B7280] max-w-lg mx-auto">
              {pageText('projects.emptyBody')}
            </p>
          </div>
        ) : (
          <>
            <StaggerGrid className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {shown.map((p) => (
                <StaggerItem key={p.id}>
                  <Link
                    to={`/projects/${p.slug || p.id}`}
                    className="card-ig-hover bg-white border border-[#E5E7EB] rounded-3xl overflow-hidden flex flex-col h-full group"
                  >
                    <div className="overflow-hidden bg-[#F1F2F4]">
                      <ImageWithFallback
                        src={p.coverImageUrl}
                        alt={p.title}
                        fallbackLabel={p.category}
                        aspectClass="aspect-[4/3]"
                        imgClassName="transition-transform duration-500 group-hover:scale-[1.05]"
                      />
                    </div>
                    <div className="p-6 flex-1 flex flex-col">
                      <div className="flex items-center justify-between gap-2 mb-2.5">
                        <span className="font-mono-data text-[11px] text-[#6B7280]">{p.refNumber}</span>
                        <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${statusBadgeClass(p.status)}`}>
                          {STATUS_LABELS[p.status]}
                        </span>
                      </div>
                      <h2 className="font-display text-lg font-bold text-[#111827] mb-1.5 group-hover:text-[#3156A6] transition-colors leading-snug">
                        {p.title}
                      </h2>
                      <p className="text-xs text-[#C6A46A] font-semibold mb-1">
                        {OWNERSHIP_LABELS[p.ownershipType]} · {p.category}
                      </p>
                      <p className="text-xs text-[#3156A6] font-medium mb-3">
                        {locationNameBySlug(p.locationSlug)}
                        {p.subLocationSlug ? ` / ${subLocationNameBySlug(p.subLocationSlug)}` : ''}
                      </p>
                      <p className="text-sm text-[#6B7280] line-clamp-3 flex-1 leading-relaxed">
                        {p.description}
                      </p>
                      <span className="mt-4 pt-3.5 border-t border-[#F1F2F4] inline-flex items-center gap-1.5 text-xs font-bold text-[#111827] group-hover:text-[#8B5CF6]">
                        View Project Dossier <ArrowRight className="w-3.5 h-3.5" />
                      </span>
                    </div>
                  </Link>
                </StaggerItem>
              ))}
            </StaggerGrid>

            {filtered.length > visibleCount && (
              <div className="text-center pt-4">
                <button
                  type="button"
                  onClick={() => setVisibleCount((c) => c + 9)}
                  className="px-7 py-3 rounded-full bg-[#111827] hover:bg-[#3156A6] text-white text-sm font-semibold transition-colors min-h-[44px]"
                >
                  Load More Projects ({filtered.length - visibleCount} remaining)
                </button>
              </div>
            )}
          </>
        )}
      </section>
    </div>
  );
};

export const ProjectDetailPage: React.FC = () => {
  const { projectId } = useParams();
  const {
    projects,
    projectUpdates,
    newsArticles,
    locationNameBySlug,
    subLocationNameBySlug,
    pollingCentreNameById,
    pageText,
  } = usePortal();

  const project = projects.find((p) => p.id === projectId || p.slug === projectId);

  if (!project) {
    return (
      <div className="max-w-[920px] mx-auto px-5 py-28 text-center">
        <h1 className="type-editorial-serif text-4xl text-[#111827] mb-5">
          Project Not Found
        </h1>
        <Link
          to="/projects"
          className="inline-flex items-center px-6 py-3 rounded-full bg-[#111827] hover:bg-[#3156A6] text-white text-sm font-semibold transition-colors"
        >
          Return to Projects Register
        </Link>
      </div>
    );
  }

  const updates = projectUpdates.filter((u) => u.projectId === project.id);
  const relatedNews = newsArticles
    .filter((n) => n.primaryLocationSlug === project.locationSlug && n.status === 'published')
    .slice(0, 4);

  const photoGroups = [
    { label: 'Before Photographs', urls: project.beforeImageUrls || [] },
    { label: 'During Implementation', urls: project.duringImageUrls || [] },
    { label: 'After Photographs', urls: project.afterImageUrls || [] },
  ].filter((g) => g.urls.length > 0);

  return (
    <div className="bg-[#FAF9F6] min-h-full">
      <section className="bg-white border-b border-[#E5E7EB]">
        <div className="max-w-[1200px] mx-auto px-5 sm:px-8 py-10 sm:py-14">
          <Link
            to="/projects"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#6B7280] hover:text-[#111827] mb-7 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> {pageText('projects.detailBack')}
          </Link>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
            <div className="lg:col-span-7">
              <div className="flex flex-wrap items-center gap-2.5 mb-3">
                <span className="font-mono-data text-xs font-bold text-[#6B7280]">Ref {project.refNumber}</span>
                <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wider ${statusBadgeClass(project.status)}`}>
                  {STATUS_LABELS[project.status]}
                </span>
                <span className="text-xs font-semibold text-[#8B5CF6]">{project.category}</span>
              </div>
              <h1 className="type-display text-[#111827] mb-3">{project.title}</h1>
              <p className="text-sm font-semibold text-[#3156A6] mb-5">
                Involvement Classification: {OWNERSHIP_LABELS[project.ownershipType]}
              </p>
              <p className="text-[15px] sm:text-base text-[#374151] leading-[1.85] whitespace-pre-line mb-8">
                {project.description}
              </p>

              {project.coverImageUrl && (
                <ImageWithFallback
                  src={project.coverImageUrl}
                  alt={project.title}
                  aspectClass="aspect-[16/10]"
                  className="rounded-3xl overflow-hidden shadow-apple-md"
                  eager
                />
              )}
            </div>

            <aside className="lg:col-span-5">
              <div className="bg-[#FAF9F6] border border-[#E5E7EB] rounded-3xl p-6 sm:p-8 shadow-apple-sm lg:sticky lg:top-6">
                <h2 className="font-display text-xl font-bold text-[#111827] mb-4 pb-3 border-b border-[#E5E7EB]">
                  {pageText('projects.metadataHeading')}
                </h2>
                <dl className="divide-y divide-[#E5E7EB] text-sm">
                  {[
                    ['Location', locationNameBySlug(project.locationSlug)],
                    ['Sub-location', project.subLocationSlug ? subLocationNameBySlug(project.subLocationSlug) : 'Not specified'],
                    ['Polling Centre', pollingCentreNameById(project.pollingCentreId) || 'Not specified'],
                    ['GPS Coordinates', typeof project.lat === 'number' && typeof project.lng === 'number' ? `${project.lat}, ${project.lng} (${project.coordinatesVerified ? 'Verified' : 'Preliminary'})` : 'Pending verification'],
                    ['Start Date', formatDate(project.startDate)],
                    ['Completion Date', formatDate(project.completionDate)],
                    ['Responsible Organization', project.responsibleOrg || 'Not specified'],
                    ['Portfolio Owner Role', project.myRole || 'Not specified'],
                    ['Verified Cost', project.verifiedCost || 'Not published / unverified'],
                    ['Funding Source', project.fundingSource || 'Not specified'],
                    ['Beneficiaries (Verified)', project.beneficiaryInfo || 'Not published / unverified'],
                  ].map(([label, val]) => (
                    <div key={label} className="py-3 grid grid-cols-5 gap-3">
                      <dt className="col-span-2 text-[#6B7280] text-xs">{label}</dt>
                      <dd className="col-span-3 font-semibold text-[#111827] text-xs sm:text-sm break-words">{val}</dd>
                    </div>
                  ))}
                </dl>

                {(project.documentUrls || []).length > 0 && (
                  <div className="mt-5 pt-4 border-t border-[#E5E7EB]">
                    <h3 className="text-[11px] uppercase tracking-wider text-[#6B7280] font-bold mb-2.5">
                      Supporting Documents
                    </h3>
                    <ul className="space-y-2">
                      {(project.documentUrls || []).map((u, i) => {
                        const clean = safeUrl(u);
                        if (!clean) return null;
                        return (
                          <li key={i}>
                            <a
                              href={clean}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-sm font-semibold text-[#3156A6] hover:text-[#8B5CF6] inline-flex items-center gap-1.5"
                            >
                              Supporting Document {i + 1}
                              <ExternalLink className="w-3.5 h-3.5" />
                            </a>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                )}
              </div>
            </aside>
          </div>
        </div>
      </section>

      <section className="max-w-[1200px] mx-auto px-5 sm:px-8 py-12 sm:py-16 space-y-12">
        {photoGroups.length > 0 && (
          <div className="space-y-8">
            <h2 className="type-section text-[#111827]">Project Photographs</h2>
            {photoGroups.map((group) => (
              <div key={group.label}>
                <h3 className="text-xs uppercase tracking-wider text-[#8B5CF6] font-bold mb-3.5">
                  {group.label}
                </h3>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {group.urls.map((u, i) => (
                    <ImageWithFallback
                      key={i}
                      src={u}
                      alt={`${project.title} - ${group.label} ${i + 1}`}
                      aspectClass="aspect-square"
                      className="rounded-2xl overflow-hidden bg-[#F1F2F4]"
                    />
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-7 bg-white border border-[#E5E7EB] rounded-3xl p-6 sm:p-8">
            <h2 className="font-display text-2xl font-bold text-[#111827] mb-5">
              {pageText('projects.progressHeading')}
            </h2>
            {updates.length === 0 ? (
              <p className="text-sm text-[#6B7280]">{pageText('projects.progressEmpty')}</p>
            ) : (
              <div className="divide-y divide-[#F1F2F4]">
                {updates.map((u) => (
                  <div key={u.id} className="py-4 first:pt-0 last:pb-0">
                    <p className="text-xs font-mono-data text-[#8B5CF6] font-semibold mb-1">
                      {formatDate(u.updateDate)} · {STATUS_LABELS[u.status]}
                    </p>
                    <h3 className="font-bold text-[#111827] mb-1">{u.title}</h3>
                    <p className="text-sm text-[#6B7280] leading-relaxed">{u.summary}</p>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="lg:col-span-5 bg-white border border-[#E5E7EB] rounded-3xl p-6 sm:p-8">
            <h2 className="font-display text-2xl font-bold text-[#111827] mb-5">
              {pageText('projects.relatedNewsHeading')}
            </h2>
            {relatedNews.length === 0 ? (
              <p className="text-sm text-[#6B7280]">
                No related news published for {locationNameBySlug(project.locationSlug)} yet.
              </p>
            ) : (
              <div className="divide-y divide-[#F1F2F4]">
                {relatedNews.map((n) => (
                  <Link key={n.id} to={`/news/${n.slug}`} className="block py-4 first:pt-0 last:pb-0 hover:text-[#3156A6] transition-colors">
                    <p className="text-xs text-[#6B7280] mb-1">{formatDate(n.publishedAt || n.createdAt)}</p>
                    <h3 className="font-semibold text-[#111827]">{n.title}</h3>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="space-y-5" id="comments">
          <PublicationActionBar
            publicationId={project.id}
            publicationType="project"
            title={project.title}
            caption={project.description}
            href={`/projects/${project.slug || project.id}`}
            thumbnailUrl={project.coverImageUrl || (project.afterImageUrls || [])[0]}
          />
          <CommentSection
            publicationId={project.id}
            publicationType="project"
            publicationTitle={project.title}
            title="Project Discussion"
          />
        </div>
      </section>
    </div>
  );
};
