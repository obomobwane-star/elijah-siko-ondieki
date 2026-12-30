import React, { useMemo, useState } from 'react';
import { Download, ExternalLink } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { usePortal } from '../contexts/PortalContext';
import { exportToCsv, exportToPdf, formatDate, safeUrl } from '../lib/utils';
import { OWNERSHIP_LABELS, PROJECT_CATEGORIES, STATUS_LABELS, type ProjectStatus } from '../lib/types';

export const ReportsPage: React.FC = () => {
  const {
    locations,
    projects,
    activities,
    newsArticles,
    mediaItems,
    reports,
    locationNameBySlug,
  } = usePortal();

  const [locationSlug, setLocationSlug] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  const filteredProjects = useMemo(() => {
    return projects.filter((p) => {
      if (locationSlug && p.locationSlug !== locationSlug) return false;
      if (statusFilter && p.status !== statusFilter) return false;
      if (categoryFilter && p.category !== categoryFilter) return false;
      const d = p.startDate || p.createdAt.slice(0, 10);
      if (fromDate && d < fromDate) return false;
      if (toDate && d > toDate) return false;
      return true;
    });
  }, [projects, locationSlug, statusFilter, categoryFilter, fromDate, toDate]);

  const byLocationChart = useMemo(() => {
    return locations.map((loc) => ({
      name: loc.name.replace(' Location', ''),
      Projects: projects.filter((p) => p.locationSlug === loc.slug).length,
      Activities: activities.filter((a) => a.locationSlug === loc.slug).length,
      News: newsArticles.filter(
        (n) => n.primaryLocationSlug === loc.slug || n.locationSlugs?.includes(loc.slug)
      ).length,
    }));
  }, [locations, projects, activities, newsArticles]);

  const handleExportCsv = () => {
    exportToCsv(
      'esise-ward-projects-report.csv',
      ['Ref', 'Title', 'Location', 'Category', 'Status', 'Involvement', 'Verified Cost', 'Start Date'],
      filteredProjects.map((p) => [
        p.refNumber,
        p.title,
        locationNameBySlug(p.locationSlug),
        p.category,
        STATUS_LABELS[p.status],
        OWNERSHIP_LABELS[p.ownershipType],
        p.verifiedCost || 'Not verified',
        p.startDate || '',
      ])
    );
  };

  const handleExportPdf = () => {
    exportToPdf(
      'Esise Ward — Projects & Development Report',
      `Filter: ${locationSlug ? locationNameBySlug(locationSlug) : 'All Locations'} · ${statusFilter || 'All Statuses'}`,
      ['Ref', 'Title', 'Location', 'Category', 'Status', 'Involvement'],
      filteredProjects.map((p) => [
        p.refNumber,
        p.title,
        locationNameBySlug(p.locationSlug),
        p.category,
        STATUS_LABELS[p.status],
        OWNERSHIP_LABELS[p.ownershipType],
      ]),
      'esise-ward-projects-report.pdf'
    );
  };

  return (
    <div className="max-w-[1280px] mx-auto px-5 md:px-8 py-12 md:py-16">
      <div className="pb-8 border-b border-[#E4E9F2] mb-10 flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-[0.18em] text-[#E6007E] font-semibold mb-2">
            Verified Database Analytics
          </p>
          <h1 className="font-serif-display text-4xl md:text-5xl font-semibold text-[#071B63] mb-2">
            Reports &amp; Publications
          </h1>
          <p className="text-sm text-[#68738A] max-w-2xl">
            All metrics, charts, CSV sheets, and PDF exports below are calculated strictly from live stored records. No fabricated impact numbers are generated.
          </p>
        </div>
        <div className="flex flex-wrap gap-3 shrink-0">
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-[#1554C7] text-[#1554C7] text-xs font-semibold hover:bg-[#F5F7FC] transition-colors"
          >
            <Download className="w-4 h-4" /> Export CSV
          </button>
          <button
            type="button"
            onClick={handleExportPdf}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#071B63] text-white text-xs font-semibold hover:bg-[#1554C7] transition-colors"
          >
            <Download className="w-4 h-4" /> Export PDF
          </button>
        </div>
      </div>

      {/* Real Database Counts */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4 mb-10">
        {[
          { label: 'Total Projects', val: projects.length },
          { label: 'Completed', val: projects.filter((p) => p.status === 'completed').length },
          { label: 'Activities', val: activities.length },
          { label: 'Published News', val: newsArticles.filter((n) => n.status === 'published').length },
          { label: 'Media Items', val: mediaItems.length },
        ].map((k) => (
          <div key={k.label} className="bg-white border border-[#E4E9F2] rounded-xl p-5 shadow-xs">
            <p className="font-mono-data text-3xl font-semibold text-[#071B63] tabular-nums">{k.val}</p>
            <p className="text-xs uppercase tracking-[0.12em] text-[#68738A] mt-1 font-medium">{k.label}</p>
          </div>
        ))}
      </div>

      {/* Chart */}
      <section className="bg-white border border-[#E4E9F2] rounded-xl p-6 mb-10 shadow-xs">
        <h2 className="font-serif-display text-2xl font-semibold text-[#071B63] mb-5">
          Records by Esise Ward Location
        </h2>
        <div className="h-[280px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={byLocationChart}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E4E9F2" />
              <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#071B63' }} />
              <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#68738A' }} />
              <Tooltip />
              <Bar dataKey="Projects" fill="#1554C7" radius={[4, 4, 0, 0]} />
              <Bar dataKey="Activities" fill="#E6007E" radius={[4, 4, 0, 0]} />
              <Bar dataKey="News" fill="#7025D6" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* Filterable Report Table */}
      <section className="bg-white border border-[#E4E9F2] rounded-xl shadow-sm overflow-hidden mb-12">
        <div className="p-5 border-b border-[#E4E9F2] bg-[#F5F7FC]/60 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <select
            value={locationSlug}
            onChange={(e) => setLocationSlug(e.target.value)}
            className="px-3 py-2 border border-[#E4E9F2] rounded-lg text-sm bg-white text-[#17213A] focus:outline-none focus:border-[#1554C7] focus:ring-2 focus:ring-[#1554C7]/15"
          >
            <option value="">All Locations</option>
            {locations.map((l) => (
              <option key={l.id} value={l.slug}>{l.name}</option>
            ))}
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 border border-[#E4E9F2] rounded-lg text-sm bg-white text-[#17213A] focus:outline-none focus:border-[#1554C7] focus:ring-2 focus:ring-[#1554C7]/15"
          >
            <option value="">All Statuses</option>
            {(Object.keys(STATUS_LABELS) as ProjectStatus[]).map((s) => (
              <option key={s} value={s}>{STATUS_LABELS[s]}</option>
            ))}
          </select>
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="px-3 py-2 border border-[#E4E9F2] rounded-lg text-sm bg-white text-[#17213A] focus:outline-none focus:border-[#1554C7] focus:ring-2 focus:ring-[#1554C7]/15"
          >
            <option value="">All Categories</option>
            {PROJECT_CATEGORIES.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
          <input
            type="date"
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
            className="px-3 py-2 border border-[#E4E9F2] rounded-lg text-sm bg-white text-[#17213A] focus:outline-none focus:border-[#1554C7] focus:ring-2 focus:ring-[#1554C7]/15"
            aria-label="From date"
          />
          <input
            type="date"
            value={toDate}
            onChange={(e) => setToDate(e.target.value)}
            className="px-3 py-2 border border-[#E4E9F2] rounded-lg text-sm bg-white text-[#17213A] focus:outline-none focus:border-[#1554C7] focus:ring-2 focus:ring-[#1554C7]/15"
            aria-label="To date"
          />
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#E4E9F2] bg-[#F5F7FC] text-xs uppercase tracking-wider text-[#68738A]">
                <th className="py-3.5 px-4 font-semibold">Ref</th>
                <th className="py-3.5 px-4 font-semibold">Project Title</th>
                <th className="py-3.5 px-4 font-semibold">Location</th>
                <th className="py-3.5 px-4 font-semibold">Status</th>
                <th className="py-3.5 px-4 font-semibold">Involvement</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E4E9F2] text-sm">
              {filteredProjects.map((p) => (
                <tr key={p.id} className="hover:bg-[#F5F7FC]/70 transition-colors">
                  <td className="py-3 px-4 font-mono-data text-xs text-[#68738A]">{p.refNumber}</td>
                  <td className="py-3 px-4 font-medium text-[#071B63]">{p.title}</td>
                  <td className="py-3 px-4 text-[#17213A]">{locationNameBySlug(p.locationSlug)}</td>
                  <td className="py-3 px-4 text-[#68738A]">{STATUS_LABELS[p.status]}</td>
                  <td className="py-3 px-4 text-[#68738A]">{OWNERSHIP_LABELS[p.ownershipType]}</td>
                </tr>
              ))}
              {filteredProjects.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-[#68738A]">
                    No project records match the selected filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Published Documents */}
      <section>
        <h2 className="font-serif-display text-3xl font-semibold text-[#071B63] mb-5">
          Published Reports &amp; Documents
        </h2>
        {reports.length === 0 ? (
          <div className="bg-white border border-[#E4E9F2] rounded-xl p-8 text-sm text-[#68738A] shadow-sm">
            No uploaded publications yet. Administrators can publish annual reports, briefs, and PDF links from the dashboard.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {reports.map((rep) => (
              <div key={rep.id} className="bg-white border border-[#E4E9F2] rounded-xl p-6 shadow-sm hover:border-[#1554C7]/40 transition-colors">
                <p className="text-xs uppercase tracking-wider font-semibold text-[#E6007E] mb-1.5">
                  {rep.reportType} · {rep.periodLabel || formatDate(rep.publishedAt || rep.createdAt)}
                </p>
                <h3 className="font-serif-display text-2xl font-semibold text-[#071B63] mb-2">
                  {rep.title}
                </h3>
                <p className="text-sm text-[#68738A] mb-4 leading-relaxed">{rep.summary}</p>
                {rep.fileUrl && safeUrl(rep.fileUrl) && (
                  <a
                    href={safeUrl(rep.fileUrl)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#1554C7] hover:text-[#E6007E] underline underline-offset-4 transition-colors"
                  >
                    Open Document <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
