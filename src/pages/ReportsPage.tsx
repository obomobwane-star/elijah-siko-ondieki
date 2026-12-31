import React, { useMemo, useState } from 'react';
import { Download, ExternalLink, FileText } from 'lucide-react';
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
import { AnimatedCounter, Reveal } from '../components/MotionPrimitives';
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
    pageText,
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

  const kpiAccents = ['#111827', '#3156A6', '#8B5CF6', '#F4726B', '#C6A46A'];

  return (
    <div>
      {/* Soft Ivory / Vibrant Gradient Analytics Masthead */}
      <section className="surface-ivory border-b border-[#ECE7DC] relative overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -right-24 w-96 h-96 rounded-full opacity-16 blur-3xl ig-gradient"
        />
        <div className="relative max-w-[1160px] mx-auto px-5 sm:px-8 lg:px-10 py-14 sm:py-20">
          <Reveal>
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
              <div>
                <p className="text-[11px] uppercase tracking-[0.2em] text-[#8B5CF6] font-semibold mb-3">
                  {pageText('reports.eyebrow')}
                </p>
                <h1 className="type-display font-semibold text-[#111827] mb-3">
                  {pageText('reports.title')}
                </h1>
                <p className="text-base sm:text-lg text-[#6B7280] max-w-2xl leading-relaxed">
                  {pageText('reports.intro')}
                </p>
              </div>
              <div className="flex flex-wrap gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={handleExportCsv}
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-full border border-[#E5E7EB] bg-white text-[#111827] text-xs font-semibold hover:border-[#8B5CF6]/40 transition-colors min-h-[44px]"
                >
                  <Download className="w-4 h-4 text-[#3156A6]" /> Export CSV
                </button>
                <button
                  type="button"
                  onClick={handleExportPdf}
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-full ig-gradient text-white text-xs font-semibold hover:opacity-95 transition-opacity shadow-ig-glow min-h-[44px]"
                >
                  <Download className="w-4 h-4" /> Export PDF
                </button>
              </div>
            </div>
          </Reveal>

          {/* KPI Strip */}
          <div className="mt-12 grid grid-cols-2 md:grid-cols-5 gap-4">
            {[
              { label: 'Total Projects', val: projects.length },
              { label: 'Completed', val: projects.filter((p) => p.status === 'completed').length },
              { label: 'Activities', val: activities.length },
              { label: 'Published News', val: newsArticles.filter((n) => n.status === 'published').length },
              { label: 'Media Items', val: mediaItems.length },
            ].map((k, idx) => (
              <div
                key={k.label}
                className="bg-white border border-[#E5E7EB] rounded-2xl p-5 sm:p-6 shadow-sm card-ig-hover overflow-hidden relative"
              >
                <span
                  aria-hidden="true"
                  className="absolute top-0 left-0 right-0 h-1"
                  style={{ backgroundColor: kpiAccents[idx] }}
                />
                <p className="font-mono-data text-3xl sm:text-4xl font-semibold text-[#111827] tabular-nums">
                  <AnimatedCounter value={k.val} />
                </p>
                <p className="text-[11px] uppercase tracking-[0.14em] text-[#6B7280] mt-2 font-semibold">
                  {k.label}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Pure White Chart, Filterable Table & Documents */}
      <section className="bg-white">
        <div className="max-w-[1160px] mx-auto px-5 sm:px-8 lg:px-10 py-14 sm:py-20 space-y-12">
          {/* Published Documents first for quick discovery */}
          <div>
            <h2 className="type-section font-semibold text-[#111827] mb-6">
              {pageText('reports.documentsHeading')}
            </h2>
            {reports.length === 0 ? (
              <div className="bg-[#F1F2F4] rounded-3xl p-10 text-sm text-[#6B7280]">
                {pageText('reports.documentsEmpty')}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {reports.map((rep) => (
                  <div
                    key={rep.id}
                    className="bg-white border border-[#E5E7EB] rounded-3xl p-7 card-ig-hover flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-center gap-3 mb-4">
                        <div className="w-10 h-10 rounded-2xl ig-gradient flex items-center justify-center text-white shrink-0">
                          <FileText className="w-5 h-5" />
                        </div>
                        <p className="text-[11px] uppercase tracking-[0.14em] font-semibold text-[#8B5CF6]">
                          {rep.reportType} · {rep.periodLabel || formatDate(rep.publishedAt || rep.createdAt)}
                        </p>
                      </div>
                      <h3 className="type-editorial-serif text-2xl text-[#111827] mb-2">
                        {rep.title}
                      </h3>
                      <p className="text-sm text-[#6B7280] mb-5 leading-relaxed">{rep.summary}</p>
                    </div>
                    {rep.fileUrl && safeUrl(rep.fileUrl) && (
                      <a
                        href={safeUrl(rep.fileUrl)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex self-start items-center gap-2 px-5 py-2.5 rounded-full bg-[#F1F2F4] hover:bg-[#111827] hover:text-white text-xs font-semibold text-[#111827] transition-colors"
                      >
                        Download / Open <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Chart */}
          <div className="bg-white border border-[#E5E7EB] rounded-3xl p-6 sm:p-8 shadow-sm">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6">
              <h2 className="type-editorial-serif text-2xl sm:text-3xl text-[#111827]">
                {pageText('reports.chartHeading')}
              </h2>
              <div className="flex items-center gap-4 text-[11px] font-semibold text-[#6B7280]">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#111827]" /> Projects
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#8B5CF6]" /> Activities
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#F4726B]" /> News
                </span>
              </div>
            </div>
            <div className="h-[300px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={byLocationChart}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" vertical={false} />
                  <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#111827' }} axisLine={{ stroke: '#E5E7EB' }} tickLine={false} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#6B7280' }} axisLine={false} tickLine={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#FFFFFF',
                      borderColor: '#E5E7EB',
                      borderRadius: '14px',
                      fontSize: '12px',
                      boxShadow: '0 8px 24px rgba(17,24,39,0.08)',
                    }}
                  />
                  <Bar dataKey="Projects" fill="#111827" radius={[8, 8, 0, 0]} />
                  <Bar dataKey="Activities" fill="#8B5CF6" radius={[8, 8, 0, 0]} />
                  <Bar dataKey="News" fill="#F4726B" radius={[8, 8, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Filterable Report Table */}
          <div className="bg-white border border-[#E5E7EB] rounded-3xl overflow-hidden shadow-sm">
            <div className="p-4 sm:p-5 border-b border-[#E5E7EB] bg-[#F1F2F4] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
              <select
                value={locationSlug}
                onChange={(e) => setLocationSlug(e.target.value)}
                className="px-3.5 py-2.5 bg-white border border-[#E5E7EB] rounded-xl text-sm text-[#111827] focus:outline-none focus:border-[#8B5CF6] min-h-[42px]"
              >
                <option value="">All Locations</option>
                {locations.map((l) => (
                  <option key={l.id} value={l.slug}>{l.name}</option>
                ))}
              </select>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="px-3.5 py-2.5 bg-white border border-[#E5E7EB] rounded-xl text-sm text-[#111827] focus:outline-none focus:border-[#8B5CF6] min-h-[42px]"
              >
                <option value="">All Statuses</option>
                {(Object.keys(STATUS_LABELS) as ProjectStatus[]).map((s) => (
                  <option key={s} value={s}>{STATUS_LABELS[s]}</option>
                ))}
              </select>
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="px-3.5 py-2.5 bg-white border border-[#E5E7EB] rounded-xl text-sm text-[#111827] focus:outline-none focus:border-[#8B5CF6] min-h-[42px]"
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
                className="px-3.5 py-2.5 bg-white border border-[#E5E7EB] rounded-xl text-sm text-[#111827] focus:outline-none focus:border-[#8B5CF6] min-h-[42px]"
                aria-label="From date"
              />
              <input
                type="date"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
                className="px-3.5 py-2.5 bg-white border border-[#E5E7EB] rounded-xl text-sm text-[#111827] focus:outline-none focus:border-[#8B5CF6] min-h-[42px]"
                aria-label="To date"
              />
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#E5E7EB] bg-[#FAF9F6] text-[11px] uppercase tracking-[0.12em] text-[#6B7280]">
                    <th className="py-4 px-5 font-semibold">Ref</th>
                    <th className="py-4 px-5 font-semibold">Project Title</th>
                    <th className="py-4 px-5 font-semibold">Location</th>
                    <th className="py-4 px-5 font-semibold">Status</th>
                    <th className="py-4 px-5 font-semibold">Involvement</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E7EB] text-sm">
                  {filteredProjects.map((p) => (
                    <tr key={p.id} className="hover:bg-[#F1F2F4]/60 transition-colors">
                      <td className="py-3.5 px-5 font-mono-data text-xs text-[#6B7280] tabular-nums">{p.refNumber}</td>
                      <td className="py-3.5 px-5 font-medium text-[#111827]">{p.title}</td>
                      <td className="py-3.5 px-5 text-[#374151]">{locationNameBySlug(p.locationSlug)}</td>
                      <td className="py-3.5 px-5 text-[#6B7280]">{STATUS_LABELS[p.status]}</td>
                      <td className="py-3.5 px-5 text-[#6B7280]">{OWNERSHIP_LABELS[p.ownershipType]}</td>
                    </tr>
                  ))}
                  {filteredProjects.length === 0 && (
                    <tr>
                      <td colSpan={5} className="py-12 text-center text-[#6B7280]">
                        No project records match the selected filters.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
