import React, { useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, ExternalLink, Search } from 'lucide-react';
import { usePortal } from '../contexts/PortalContext';
import { GeoFilterBar } from '../components/GeoFilterBar';
import { ImageWithFallback } from '../components/ImageWithFallback';
import { formatDate, safeUrl } from '../lib/utils';
import {
  OWNERSHIP_LABELS,
  PROJECT_CATEGORIES,
  STATUS_LABELS,
  type OwnershipType,
  type ProjectStatus,
} from '../lib/types';

export const ProjectsPage: React.FC = () => {
  const { projects, locationNameBySlug, subLocationNameBySlug } = usePortal();
  const [params] = useSearchParams();

  const [locationSlug, setLocationSlug] = useState(params.get('location') || '');
  const [subLocationSlug, setSubLocationSlug] = useState('');
  const [pollingCentreId, setPollingCentreId] = useState('');
  const [category, setCategory] = useState('');
  const [status, setStatus] = useState('');
  const [ownership, setOwnership] = useState('');
  const [search, setSearch] = useState('');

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

  return (
    <div className="max-w-[1280px] mx-auto px-5 md:px-8 py-12 md:py-16">
      <div className="pb-8 border-b border-[#E4E9F2] mb-8">
        <p className="text-xs uppercase tracking-[0.18em] text-[#E6007E] font-semibold mb-2">
          Public Accountability Register
        </p>
        <h1 className="font-serif-display text-4xl md:text-5xl font-semibold text-[#071B63] mb-3">
          Esise Ward Projects &amp; Proposals
        </h1>
        <p className="text-base text-[#68738A] max-w-3xl">
          Every entry clearly distinguishes between personally initiated work, supported work, government projects, community-led initiatives, and future proposals.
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

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 bg-white border border-[#E4E9F2] rounded-xl shadow-sm p-4">
          <div className="relative">
            <Search className="w-4 h-4 text-[#68738A] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search title or ref #..."
              className="w-full pl-9 pr-3 py-2 border border-[#E4E9F2] rounded-lg text-sm text-[#17213A] focus:outline-none focus:border-[#1554C7] focus:ring-2 focus:ring-[#1554C7]/15"
            />
          </div>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="px-3 py-2 border border-[#E4E9F2] rounded-lg text-sm bg-white text-[#17213A] focus:outline-none focus:border-[#1554C7] focus:ring-2 focus:ring-[#1554C7]/15"
          >
            <option value="">All Categories</option>
            {PROJECT_CATEGORIES.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="px-3 py-2 border border-[#E4E9F2] rounded-lg text-sm bg-white text-[#17213A] focus:outline-none focus:border-[#1554C7] focus:ring-2 focus:ring-[#1554C7]/15"
          >
            <option value="">All Statuses</option>
            {(Object.keys(STATUS_LABELS) as ProjectStatus[]).map((k) => (
              <option key={k} value={k}>{STATUS_LABELS[k]}</option>
            ))}
          </select>
          <select
            value={ownership}
            onChange={(e) => setOwnership(e.target.value)}
            className="px-3 py-2 border border-[#E4E9F2] rounded-lg text-sm bg-white text-[#17213A] focus:outline-none focus:border-[#1554C7] focus:ring-2 focus:ring-[#1554C7]/15"
          >
            <option value="">All Involvement Types</option>
            {(Object.keys(OWNERSHIP_LABELS) as OwnershipType[]).map((k) => (
              <option key={k} value={k}>{OWNERSHIP_LABELS[k]}</option>
            ))}
          </select>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="bg-white border border-[#E4E9F2] rounded-xl shadow-sm p-12 text-center">
          <p className="font-serif-display text-2xl text-[#071B63] mb-2">
            No Projects Match These Filters
          </p>
          <p className="text-sm text-[#68738A] max-w-lg mx-auto">
            Verified projects, ongoing initiatives, and future proposals published via the Administration Dashboard will appear here automatically.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filtered.map((p) => (
            <Link
              key={p.id}
              to={`/projects/${p.id}`}
              className="bg-white border border-[#E4E9F2] rounded-xl overflow-hidden shadow-sm hover:border-[#1554C7] hover:shadow-md transition-all flex flex-col"
            >
              <ImageWithFallback src={p.coverImageUrl} alt={p.title} fallbackLabel={p.category} />
              <div className="p-6 flex-1 flex flex-col">
                <p className="text-xs text-[#68738A] mb-1.5 font-mono-data">
                  {p.refNumber} · {STATUS_LABELS[p.status]}
                </p>
                <h2 className="font-serif-display text-2xl font-semibold text-[#071B63] mb-2">
                  {p.title}
                </h2>
                <p className="text-xs text-[#E6007E] font-semibold mb-2">
                  {OWNERSHIP_LABELS[p.ownershipType]} · {p.category}
                </p>
                <p className="text-xs text-[#1554C7] font-medium mb-3">
                  {locationNameBySlug(p.locationSlug)}
                  {p.subLocationSlug ? ` / ${subLocationNameBySlug(p.subLocationSlug)}` : ''}
                </p>
                <p className="text-sm text-[#68738A] line-clamp-3 flex-1">{p.description}</p>
              </div>
            </Link>
          ))}
        </div>
      )}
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
  } = usePortal();

  const project = projects.find((p) => p.id === projectId || p.slug === projectId);

  if (!project) {
    return (
      <div className="max-w-[1280px] mx-auto px-5 md:px-8 py-20 text-center">
        <h1 className="font-serif-display text-4xl font-semibold text-[#071B63] mb-3">
          Project Not Found
        </h1>
        <Link to="/projects" className="inline-block px-5 py-2.5 rounded-lg bg-[#1554C7] hover:bg-[#071B63] text-white text-sm font-semibold transition-colors">
          Return to Projects Register
        </Link>
      </div>
    );
  }

  const updates = projectUpdates.filter((u) => u.projectId === project.id);
  const relatedNews = newsArticles.filter(
    (n) => n.primaryLocationSlug === project.locationSlug && n.status === 'published'
  ).slice(0, 4);

  const photoGroups = [
    { label: 'Before Photographs', urls: project.beforeImageUrls || [] },
    { label: 'During Implementation', urls: project.duringImageUrls || [] },
    { label: 'After Photographs', urls: project.afterImageUrls || [] },
  ].filter((g) => g.urls.length > 0);

  return (
    <div className="max-w-[1280px] mx-auto px-5 md:px-8 py-12 md:py-16">
      <Link
        to="/projects"
        className="inline-flex items-center gap-1.5 text-xs uppercase tracking-[0.14em] text-[#1554C7] hover:text-[#E6007E] font-semibold mb-6 transition-colors"
      >
        <ArrowLeft className="w-3.5 h-3.5" /> Back to Projects Register
      </Link>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 pb-10 border-b border-[#E4E9F2]">
        <div className="lg:col-span-7">
          <p className="font-mono-data text-xs text-[#68738A] mb-2">
            Ref: {project.refNumber} · {STATUS_LABELS[project.status]} · {project.category}
          </p>
          <h1 className="font-serif-display text-4xl md:text-5xl font-semibold text-[#071B63] mb-4">
            {project.title}
          </h1>
          <p className="text-sm font-semibold text-[#E6007E] mb-6">
            Involvement Classification: {OWNERSHIP_LABELS[project.ownershipType]}
          </p>
          <p className="text-base text-[#17213A] leading-[1.8] whitespace-pre-line mb-8">
            {project.description}
          </p>

          {project.coverImageUrl && (
            <ImageWithFallback
              src={project.coverImageUrl}
              alt={project.title}
              aspectClass="aspect-[16/10]"
              className="border border-[#E4E9F2] rounded-xl overflow-hidden shadow-sm"
            />
          )}
        </div>

        <aside className="lg:col-span-5">
          <div className="bg-white border border-[#E4E9F2] rounded-xl shadow-sm p-6 md:p-8">
            <h2 className="font-serif-display text-2xl font-semibold text-[#071B63] mb-5 pb-3 border-b border-[#E4E9F2]">
              Record Metadata
            </h2>
            <dl className="divide-y divide-[#E4E9F2] text-sm">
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
                  <dt className="col-span-2 text-[#68738A]">{label}</dt>
                  <dd className="col-span-3 font-medium text-[#071B63] break-words">{val}</dd>
                </div>
              ))}
            </dl>

            {(project.documentUrls || []).length > 0 && (
              <div className="mt-6 pt-5 border-t border-[#E4E9F2]">
                <h3 className="text-xs uppercase tracking-[0.14em] text-[#68738A] font-semibold mb-3">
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
                          className="text-sm font-medium text-[#1554C7] hover:text-[#E6007E] inline-flex items-center gap-1.5 underline underline-offset-2 transition-colors"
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

      {photoGroups.length > 0 && (
        <section className="py-12 border-b border-[#E4E9F2] space-y-10">
          <h2 className="font-serif-display text-3xl font-semibold text-[#071B63]">
            Project Photographs
          </h2>
          {photoGroups.map((group) => (
            <div key={group.label}>
              <h3 className="text-xs uppercase tracking-[0.16em] text-[#E6007E] font-sans font-semibold mb-4">
                {group.label}
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                {group.urls.map((u, i) => (
                  <ImageWithFallback
                    key={i}
                    src={u}
                    alt={`${project.title} - ${group.label} ${i + 1}`}
                    className="border border-[#E4E9F2] rounded-xl overflow-hidden shadow-sm"
                  />
                ))}
              </div>
            </div>
          ))}
        </section>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 pt-12">
        <section className="lg:col-span-7">
          <h2 className="font-serif-display text-3xl font-semibold text-[#071B63] mb-5">
            Progress History
          </h2>
          {updates.length === 0 ? (
            <p className="text-sm text-[#68738A] bg-white border border-[#E4E9F2] rounded-xl shadow-sm p-6">
              No progress log entries recorded yet for this project.
            </p>
          ) : (
            <div className="divide-y divide-[#E4E9F2] bg-white border border-[#E4E9F2] rounded-xl shadow-sm overflow-hidden">
              {updates.map((u) => (
                <div key={u.id} className="p-5">
                  <p className="text-xs text-[#E6007E] font-semibold mb-1">
                    {formatDate(u.updateDate)} · {STATUS_LABELS[u.status]}
                  </p>
                  <h3 className="font-semibold text-[#071B63] mb-1">{u.title}</h3>
                  <p className="text-sm text-[#68738A]">{u.summary}</p>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="lg:col-span-5">
          <h2 className="font-serif-display text-3xl font-semibold text-[#071B63] mb-5">
            Related Location News
          </h2>
          {relatedNews.length === 0 ? (
            <p className="text-sm text-[#68738A] bg-white border border-[#E4E9F2] rounded-xl shadow-sm p-6">
              No related news published for {locationNameBySlug(project.locationSlug)} yet.
            </p>
          ) : (
            <div className="divide-y divide-[#E4E9F2] bg-white border border-[#E4E9F2] rounded-xl shadow-sm overflow-hidden">
              {relatedNews.map((n) => (
                <Link key={n.id} to={`/news/${n.slug}`} className="block p-5 hover:bg-[#F5F7FC] transition-colors">
                  <p className="text-xs text-[#68738A] mb-1">{formatDate(n.publishedAt || n.createdAt)}</p>
                  <h3 className="font-semibold text-[#071B63]">{n.title}</h3>
                </Link>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
