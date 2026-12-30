import React, { useEffect, useMemo, useState } from 'react';
import { doc, setDoc } from 'firebase/firestore';
import {
  ArrowDown,
  ArrowUp,
  Copy,
  Eye,
  EyeOff,
  GripVertical,
  History,
  LayoutTemplate,
  Monitor,
  Plus,
  RotateCcw,
  Save,
  Send,
  Smartphone,
  Trash2,
} from 'lucide-react';
import { db } from '../../lib/firebase';
import { EDITORIAL_ASSETS } from '../../lib/assets';
import { DEFAULT_PAGE_LAYOUTS } from '../../lib/baselineData';
import { formatFirebaseError, makeDocId } from '../../lib/utils';
import { usePortal } from '../../contexts/PortalContext';
import { SectionRenderer } from '../../components/SectionRenderer';
import { MediaUploadInput } from '../../components/MediaUploadInput';
import { ConfirmDialog } from '../../components/MotionPrimitives';
import type {
  PageLayoutRecord,
  PageLayoutVersion,
  PageSection,
  PageSectionBackground,
  PageSectionType,
} from '../../lib/types';

const SECTION_LIBRARY: Array<{
  type: PageSectionType;
  label: string;
  desc: string;
  defaultHeading: string;
  defaultBg: PageSectionBackground;
}> = [
  { type: 'hero', label: 'Hero Banner', desc: 'Large headline, tagline, background & dual CTAs', defaultHeading: 'Hon. Elijah Siko Ondieki', defaultBg: 'navy' },
  { type: 'stats', label: 'Live Statistics Strip', desc: 'Animated database-driven registry counters', defaultHeading: 'Database-Driven Portal Snapshot', defaultBg: 'white' },
  { type: 'bio', label: 'Leadership Profile', desc: 'Portrait, biography, vision & mission block', defaultHeading: 'About Hon. Elijah Siko Ondieki', defaultBg: 'light' },
  { type: 'map', label: 'Interactive Ward Map', desc: 'Leaflet map + Mecheo, Ekerubo, Esise cards', defaultHeading: 'Explore Esise Ward by Location', defaultBg: 'white' },
  { type: 'projects', label: 'Projects Showcase', desc: 'Recent published projects with location links', defaultHeading: 'Verified Projects & Initiatives', defaultBg: 'light' },
  { type: 'news_activities', label: 'News & Activities', desc: 'Newsroom articles + community register', defaultHeading: 'Latest News & Community Activities', defaultBg: 'white' },
  { type: 'priorities', label: 'Priority Agenda Grid', desc: 'Editable development priority items', defaultHeading: 'Key Priority Focus Areas', defaultBg: 'navy' },
  { type: 'gallery', label: 'Media Gallery Strip', desc: 'Published photo grid + archive links', defaultHeading: 'Photographs & Video Gallery', defaultBg: 'white' },
  { type: 'reports_contact', label: 'Reports & Feedback', desc: 'Dual cards linking Reports & Contact form', defaultHeading: 'Reports, Publications & Official Feedback', defaultBg: 'light' },
  { type: 'banner', label: 'Announcement Banner', desc: 'Full-width editorial banner with CTA', defaultHeading: 'Public Notice or Update', defaultBg: 'brand_gradient' },
  { type: 'rich_text', label: 'Rich Text Section', desc: 'Custom editorial text block + optional image', defaultHeading: 'Information Block', defaultBg: 'white' },
  { type: 'cta', label: 'Call to Action', desc: 'Focused conversion/participation block', defaultHeading: 'Engage with the Office', defaultBg: 'accent_gradient' },
  { type: 'faq', label: 'FAQ Accordion', desc: 'Renders FAQs managed in Website CMS', defaultHeading: 'Frequently Asked Questions', defaultBg: 'white' },
  { type: 'testimonials', label: 'Verified Remarks', desc: 'Displays only genuine quotes added in CMS', defaultHeading: 'Community Remarks', defaultBg: 'light' },
];

const BG_OPTIONS: Array<{ value: PageSectionBackground; label: string }> = [
  { value: 'white', label: 'White (#FFFFFF)' },
  { value: 'light', label: 'Soft Light (#F5F7FC)' },
  { value: 'navy', label: 'Deep Navy (#071B63)' },
  { value: 'brand_gradient', label: 'Royal Blue → Purple Gradient' },
  { value: 'accent_gradient', label: 'Magenta → Purple Gradient' },
  { value: 'image', label: 'Background Image Overlay' },
];

export const AdminPageBuilderModule: React.FC = () => {
  const { pageLayouts, user, isEditor, refreshData, logAudit } = usePortal();

  const [selectedPageId, setSelectedPageId] = useState<string>('home');
  const [localPages, setLocalPages] = useState<Record<string, PageLayoutRecord>>(() => {
    const map: Record<string, PageLayoutRecord> = {};
    for (const def of DEFAULT_PAGE_LAYOUTS) map[def.id] = def;
    for (const p of pageLayouts) map[p.id] = p;
    return map;
  });
  const [dirty, setDirty] = useState(false);

  const activePage = localPages[selectedPageId] || DEFAULT_PAGE_LAYOUTS[0];
  const [sections, setSections] = useState<PageSection[]>(activePage.draftSections || []);
  const [seoTitle, setSeoTitle] = useState(activePage.seoTitle || '');
  const [seoDescription, setSeoDescription] = useState(activePage.seoDescription || '');
  const [selectedSectionId, setSelectedSectionId] = useState<string | null>(
    activePage.draftSections?.[0]?.id || null
  );
  const [previewDevice, setPreviewDevice] = useState<'desktop' | 'mobile'>('desktop');
  const [showAddMenu, setShowAddMenu] = useState(false);
  const [showVersions, setShowVersions] = useState(false);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [lastPublishIntent, setLastPublishIntent] = useState<boolean>(false);
  const [msg, setMsg] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    if (!pageLayouts.length) return;
    setLocalPages((prev) => {
      const next: Record<string, PageLayoutRecord> = { ...prev };
      for (const def of DEFAULT_PAGE_LAYOUTS) {
        if (!next[def.id]) next[def.id] = def;
      }
      for (const p of pageLayouts) {
        next[p.id] = p;
      }
      return next;
    });
    if (!dirty) {
      const fresh = pageLayouts.find((p) => p.id === selectedPageId);
      if (fresh) {
        setSections(fresh.draftSections || fresh.publishedSections || []);
        setSeoTitle(fresh.seoTitle || '');
        setSeoDescription(fresh.seoDescription || '');
      }
    }
  }, [pageLayouts, selectedPageId, dirty]);

  const selectedSection = useMemo(
    () => sections.find((s) => s.id === selectedSectionId) || null,
    [sections, selectedSectionId]
  );

  const switchPage = (id: string) => {
    const next = localPages[id] || pageLayouts.find((p) => p.id === id) || DEFAULT_PAGE_LAYOUTS[0];
    setSelectedPageId(id);
    setSections(next.draftSections || next.publishedSections || []);
    setSeoTitle(next.seoTitle || '');
    setSeoDescription(next.seoDescription || '');
    setSelectedSectionId(next.draftSections?.[0]?.id || null);
    setDirty(false);
    setMsg(null);
  };

  const addSection = (type: PageSectionType) => {
    const meta = SECTION_LIBRARY.find((item) => item.type === type)!;
    const newSection: PageSection = {
      id: makeDocId('sec'),
      type,
      visible: true,
      kicker: meta.label,
      heading: meta.defaultHeading,
      subheading: '',
      body: '',
      background: meta.defaultBg,
      imageUrl: type === 'banner' || type === 'hero' ? EDITORIAL_ASSETS.heroHighlands : '',
      ctaLabel: type === 'cta' || type === 'banner' ? 'Learn More' : '',
      ctaUrl: type === 'cta' || type === 'banner' ? '/contact' : '',
      align: type === 'cta' ? 'center' : 'left',
    };
    setSections((prev) => [...prev, newSection]);
    setSelectedSectionId(newSection.id);
    setShowAddMenu(false);
    setDirty(true);
  };

  const updateSection = (id: string, patch: Partial<PageSection>) => {
    setDirty(true);
    setSections((prev) => prev.map((s) => (s.id === id ? { ...s, ...patch } : s)));
  };

  const moveSection = (from: number, to: number) => {
    if (to < 0 || to >= sections.length || from === to) return;
    setDirty(true);
    setSections((prev) => {
      const next = [...prev];
      const [moved] = next.splice(from, 1);
      next.splice(to, 0, moved);
      return next;
    });
  };

  const duplicateSection = (id: string) => {
    const idx = sections.findIndex((s) => s.id === id);
    if (idx === -1) return;
    const orig = sections[idx];
    const copy: PageSection = { ...orig, id: makeDocId('sec'), heading: `${orig.heading || 'Section'} (Copy)` };
    setDirty(true);
    setSections((prev) => {
      const next = [...prev];
      next.splice(idx + 1, 0, copy);
      return next;
    });
    setSelectedSectionId(copy.id);
  };

  const confirmDelete = () => {
    if (!deleteTargetId) return;
    setDirty(true);
    setSections((prev) => prev.filter((s) => s.id !== deleteTargetId));
    if (selectedSectionId === deleteTargetId) setSelectedSectionId(null);
    setDeleteTargetId(null);
  };

  const persistPage = async (publish: boolean) => {
    if (!isEditor) {
      setMsg({ tone: 'err', text: 'Only Editors and Super Admins can modify page layouts.' });
      return;
    }
    setLastPublishIntent(publish);
    setBusy(true);
    setMsg(null);
    const now = new Date().toISOString();
    const versionEntry: PageLayoutVersion = {
      id: makeDocId('ver'),
      label: publish ? 'Published snapshot' : 'Draft snapshot',
      savedAt: now,
      savedBy: user?.email || 'admin',
      sections,
    };
    const nextVersions = [versionEntry, ...(activePage.versions || [])].slice(0, 12);

    const payload: PageLayoutRecord = {
      id: activePage.id,
      slug: activePage.slug,
      title: activePage.title,
      status: publish ? 'published' : activePage.status,
      seoTitle: seoTitle.trim(),
      seoDescription: seoDescription.trim(),
      draftSections: sections,
      publishedSections: publish ? sections : activePage.publishedSections,
      versions: nextVersions,
      updatedAt: now,
      updatedBy: user?.email || user?.uid || 'admin',
    };

    try {
      await setDoc(doc(db, 'pageLayouts', payload.id), payload);
      setLocalPages((prev) => ({ ...prev, [payload.id]: payload }));
      setDirty(false);
      await logAudit(
        publish ? 'publish_page_layout' : 'save_page_draft',
        'pageLayout',
        payload.id,
        `${publish ? 'Published' : 'Saved draft for'} ${payload.title} (${sections.length} sections)`
      );
      await refreshData();
      setMsg({
        tone: 'ok',
        text: publish
          ? `${payload.title} published live to Firestore (${sections.filter((s) => s.visible).length} visible sections).`
          : `Draft saved to Firestore for ${payload.title}. Publish when ready to go live.`,
      });
    } catch (err) {
      setMsg({
        tone: 'err',
        text: formatFirebaseError(err, 'Unable to save page layout.'),
      });
    } finally {
      setBusy(false);
    }
  };

  const restoreVersion = (ver: PageLayoutVersion) => {
    setSections(ver.sections);
    setSelectedSectionId(ver.sections[0]?.id || null);
    setShowVersions(false);
    setMsg({ tone: 'ok', text: `Loaded snapshot from ${new Date(ver.savedAt).toLocaleString()}. Save or Publish to apply.` });
  };

  return (
    <div className="space-y-5">
      {/* Header Toolbar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border border-[#E4E9F2] bg-white p-5 rounded-[2px]">
        <div>
          <div className="flex items-center gap-2 text-[11px] uppercase tracking-[0.2em] font-semibold text-[#E6007E]">
            <LayoutTemplate className="h-3.5 w-3.5" />
            Visual Page Builder
          </div>
          <h2 className="mt-1 font-serif text-2xl text-[#071B63]">
            Build, Reorder & Preview Page Sections
          </h2>
          <p className="text-xs text-[#68738A] mt-0.5">
            Drag to reorder or use arrows. Save drafts safely, inspect Desktop/Mobile views, and restore past snapshots anytime.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={selectedPageId}
            onChange={(e) => switchPage(e.target.value)}
            className="rounded-[2px] border border-[#E4E9F2] bg-[#F5F7FC] px-3 py-2 text-xs font-semibold text-[#071B63]"
          >
            {DEFAULT_PAGE_LAYOUTS.map((p) => (
              <option key={p.id} value={p.id}>
                {p.title} ({p.slug})
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setShowVersions(true)}
            className="inline-flex items-center gap-1.5 rounded-[2px] border border-[#E4E9F2] bg-white px-3 py-2 text-xs font-semibold text-[#17213A] hover:bg-[#F5F7FC]"
          >
            <History className="h-3.5 w-3.5" />
            Versions ({activePage.versions?.length || 0})
          </button>

          <button
            type="button"
            disabled={busy || !isEditor}
            onClick={() => void persistPage(false)}
            className="inline-flex items-center gap-1.5 rounded-[2px] border border-[#1554C7] bg-white px-3 py-2 text-xs font-semibold text-[#1554C7] hover:bg-[#F5F7FC] disabled:opacity-50"
          >
            <Save className="h-3.5 w-3.5" />
            Save Draft
          </button>

          <button
            type="button"
            disabled={busy || !isEditor}
            onClick={() => void persistPage(true)}
            className="inline-flex items-center gap-1.5 rounded-[2px] bg-accent-gradient px-4 py-2 text-xs font-semibold text-white hover:opacity-95 disabled:opacity-50"
          >
            <Send className="h-3.5 w-3.5" />
            Publish Changes
          </button>
        </div>
      </div>

      {msg && (
        <div
          className={`flex flex-wrap items-center justify-between gap-3 rounded-[2px] border px-4 py-2.5 text-xs font-medium ${
            msg.tone === 'ok'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
              : 'border-red-300 bg-red-50 text-red-900'
          }`}
        >
          <span>{msg.text}</span>
          {msg.tone === 'err' && (
            <button
              type="button"
              onClick={() => void persistPage(lastPublishIntent)}
              className="rounded-[2px] border border-red-400 bg-white px-2.5 py-1 text-[11px] font-semibold text-red-800 hover:bg-red-100"
            >
              Retry
            </button>
          )}
        </div>
      )}

      {/* Main Builder Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Left: Section Stack */}
        <div className="xl:col-span-4 space-y-4">
          <div className="border border-[#E4E9F2] bg-white rounded-[2px] p-4">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#E4E9F2]">
              <h3 className="text-xs font-semibold uppercase tracking-[0.16em] text-[#071B63]">
                Page Sections ({sections.length})
              </h3>
              <button
                type="button"
                onClick={() => setShowAddMenu((v) => !v)}
                className="inline-flex items-center gap-1 rounded-[2px] bg-[#1554C7] px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-[#071B63]"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Section
              </button>
            </div>

            {showAddMenu && (
              <div className="mt-3 max-h-64 overflow-y-auto rounded-[2px] border border-[#1554C7]/30 bg-[#F5F7FC] p-2 space-y-1">
                {SECTION_LIBRARY.map((item) => (
                  <button
                    key={item.type}
                    type="button"
                    onClick={() => addSection(item.type)}
                    className="w-full rounded-[2px] bg-white px-3 py-2 text-left hover:border-[#1554C7] border border-[#E4E9F2] transition-colors"
                  >
                    <p className="text-xs font-semibold text-[#071B63]">{item.label}</p>
                    <p className="text-[11px] text-[#68738A]">{item.desc}</p>
                  </button>
                ))}
              </div>
            )}

            <div className="mt-3 space-y-2 max-h-[420px] overflow-y-auto pr-1">
              {sections.map((sec, idx) => {
                const selected = sec.id === selectedSectionId;
                return (
                  <div
                    key={sec.id}
                    draggable
                    onDragStart={() => setDragIndex(idx)}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={() => {
                      if (dragIndex !== null) moveSection(dragIndex, idx);
                      setDragIndex(null);
                    }}
                    onClick={() => setSelectedSectionId(sec.id)}
                    className={`group rounded-[2px] border p-2.5 cursor-pointer transition-colors ${
                      selected
                        ? 'border-[#1554C7] bg-[#F5F7FC]'
                        : 'border-[#E4E9F2] bg-white hover:border-[#1554C7]/50'
                    } ${!sec.visible ? 'opacity-60' : ''}`}
                  >
                    <div className="flex items-center gap-2">
                      <GripVertical className="h-4 w-4 shrink-0 text-[#68738A] cursor-grab" />
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-semibold text-[#071B63] truncate">
                          {sec.heading || sec.type.replace(/_/g, ' ')}
                        </p>
                        <p className="text-[10px] uppercase tracking-wider text-[#68738A]">
                          {sec.type.replace(/_/g, ' ')} · {sec.background || 'white'}
                        </p>
                      </div>
                    </div>
                    <div className="mt-2 flex items-center justify-end gap-1 border-t border-[#E4E9F2]/70 pt-1.5">
                      <button
                        type="button"
                        onClick={(e) => { e.stopPropagation(); moveSection(idx, idx - 1); }}
                        disabled={idx === 0}
                        className="p-1 text-[#68738A] hover:text-[#071B63] disabled:opacity-30"
                        title="Move up"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => { e.stopPropagation(); moveSection(idx, idx + 1); }}
                        disabled={idx === sections.length - 1}
                        className="p-1 text-[#68738A] hover:text-[#071B63] disabled:opacity-30"
                        title="Move down"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => { e.stopPropagation(); updateSection(sec.id, { visible: !sec.visible }); }}
                        className="p-1 text-[#68738A] hover:text-[#1554C7]"
                        title={sec.visible ? 'Hide section' : 'Show section'}
                      >
                        {sec.visible ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                      </button>
                      <button
                        type="button"
                        onClick={(e) => { e.stopPropagation(); duplicateSection(sec.id); }}
                        className="p-1 text-[#68738A] hover:text-[#1554C7]"
                        title="Duplicate section"
                      >
                        <Copy className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => { e.stopPropagation(); setDeleteTargetId(sec.id); }}
                        className="p-1 text-[#68738A] hover:text-red-700"
                        title="Delete section"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Section Inspector */}
          {selectedSection ? (
            <div className="border border-[#E4E9F2] bg-white rounded-[2px] p-4 space-y-3">
              <div className="flex items-center justify-between border-b border-[#E4E9F2] pb-2">
                <h3 className="text-xs font-semibold uppercase tracking-[0.16em] text-[#071B63]">
                  Edit: {selectedSection.type.replace(/_/g, ' ')}
                </h3>
                <button
                  type="button"
                  onClick={() => updateSection(selectedSection.id, { visible: !selectedSection.visible })}
                  className="text-[11px] font-semibold text-[#1554C7]"
                >
                  {selectedSection.visible ? 'Visible' : 'Hidden'}
                </button>
              </div>

              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#68738A] mb-1">
                  Kicker / Eyebrow
                </label>
                <input
                  value={selectedSection.kicker || ''}
                  onChange={(e) => updateSection(selectedSection.id, { kicker: e.target.value })}
                  className="w-full rounded-[2px] border border-[#E4E9F2] px-3 py-1.5 text-xs"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#68738A] mb-1">
                  Heading
                </label>
                <input
                  value={selectedSection.heading || ''}
                  onChange={(e) => updateSection(selectedSection.id, { heading: e.target.value })}
                  className="w-full rounded-[2px] border border-[#E4E9F2] px-3 py-1.5 text-xs"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#68738A] mb-1">
                  Subheading
                </label>
                <textarea
                  rows={2}
                  value={selectedSection.subheading || ''}
                  onChange={(e) => updateSection(selectedSection.id, { subheading: e.target.value })}
                  className="w-full rounded-[2px] border border-[#E4E9F2] px-3 py-1.5 text-xs"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#68738A] mb-1">
                  Body Copy (Optional)
                </label>
                <textarea
                  rows={3}
                  value={selectedSection.body || ''}
                  onChange={(e) => updateSection(selectedSection.id, { body: e.target.value })}
                  className="w-full rounded-[2px] border border-[#E4E9F2] px-3 py-1.5 text-xs"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#68738A] mb-1">
                    Background
                  </label>
                  <select
                    value={selectedSection.background || 'white'}
                    onChange={(e) =>
                      updateSection(selectedSection.id, {
                        background: e.target.value as PageSectionBackground,
                      })
                    }
                    className="w-full rounded-[2px] border border-[#E4E9F2] px-2 py-1.5 text-xs bg-white"
                  >
                    {BG_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#68738A] mb-1">
                    Alignment
                  </label>
                  <select
                    value={selectedSection.align || 'left'}
                    onChange={(e) =>
                      updateSection(selectedSection.id, {
                        align: e.target.value as 'left' | 'center',
                      })
                    }
                    className="w-full rounded-[2px] border border-[#E4E9F2] px-2 py-1.5 text-xs bg-white"
                  >
                    <option value="left">Left</option>
                    <option value="center">Center</option>
                  </select>
                </div>
              </div>

              <MediaUploadInput
                label="Section Image (Hero / Banner / Rich Text)"
                value={selectedSection.imageUrl || ''}
                onChange={(url) => updateSection(selectedSection.id, { imageUrl: url })}
                folder="images"
                showPresets
              />

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#68738A] mb-1">
                    Primary CTA Label
                  </label>
                  <input
                    value={selectedSection.ctaLabel || ''}
                    onChange={(e) => updateSection(selectedSection.id, { ctaLabel: e.target.value })}
                    className="w-full rounded-[2px] border border-[#E4E9F2] px-2.5 py-1.5 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#68738A] mb-1">
                    Primary CTA Link
                  </label>
                  <input
                    value={selectedSection.ctaUrl || ''}
                    onChange={(e) => updateSection(selectedSection.id, { ctaUrl: e.target.value })}
                    placeholder="/projects"
                    className="w-full rounded-[2px] border border-[#E4E9F2] px-2.5 py-1.5 text-xs"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#68738A] mb-1">
                    Secondary CTA Label
                  </label>
                  <input
                    value={selectedSection.secondaryCtaLabel || ''}
                    onChange={(e) =>
                      updateSection(selectedSection.id, { secondaryCtaLabel: e.target.value })
                    }
                    className="w-full rounded-[2px] border border-[#E4E9F2] px-2.5 py-1.5 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#68738A] mb-1">
                    Secondary CTA Link
                  </label>
                  <input
                    value={selectedSection.secondaryCtaUrl || ''}
                    onChange={(e) =>
                      updateSection(selectedSection.id, { secondaryCtaUrl: e.target.value })
                    }
                    placeholder="/contact"
                    className="w-full rounded-[2px] border border-[#E4E9F2] px-2.5 py-1.5 text-xs"
                  />
                </div>
              </div>
            </div>
          ) : (
            <div className="border border-dashed border-[#E4E9F2] bg-white rounded-[2px] p-6 text-center text-xs text-[#68738A]">
              Select a section from the stack or preview to edit its content and appearance.
            </div>
          )}

          {/* Page SEO */}
          <div className="border border-[#E4E9F2] bg-white rounded-[2px] p-4 space-y-2.5">
            <h3 className="text-xs font-semibold uppercase tracking-[0.16em] text-[#071B63]">
              Page SEO Metadata
            </h3>
            <input
              value={seoTitle}
              onChange={(e) => setSeoTitle(e.target.value)}
              placeholder="SEO Meta Title"
              className="w-full rounded-[2px] border border-[#E4E9F2] px-3 py-1.5 text-xs"
            />
            <textarea
              rows={2}
              value={seoDescription}
              onChange={(e) => setSeoDescription(e.target.value)}
              placeholder="SEO Meta Description"
              className="w-full rounded-[2px] border border-[#E4E9F2] px-3 py-1.5 text-xs"
            />
          </div>
        </div>

        {/* Right: Live Preview */}
        <div className="xl:col-span-8">
          <div className="border border-[#E4E9F2] bg-white rounded-[2px] overflow-hidden">
            <div className="flex items-center justify-between gap-2 border-b border-[#E4E9F2] bg-[#F5F7FC] px-4 py-2.5">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#071B63]">
                Live Preview — {activePage.title}
                <span className="text-[11px] font-normal text-[#68738A]">
                  (click any section to edit)
                </span>
              </div>
              <div className="inline-flex rounded-[2px] border border-[#E4E9F2] bg-white p-0.5">
                <button
                  type="button"
                  onClick={() => setPreviewDevice('desktop')}
                  className={`inline-flex items-center gap-1 rounded-[2px] px-2.5 py-1 text-[11px] font-semibold ${
                    previewDevice === 'desktop'
                      ? 'bg-[#071B63] text-white'
                      : 'text-[#68738A] hover:text-[#071B63]'
                  }`}
                >
                  <Monitor className="h-3.5 w-3.5" /> Desktop
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewDevice('mobile')}
                  className={`inline-flex items-center gap-1 rounded-[2px] px-2.5 py-1 text-[11px] font-semibold ${
                    previewDevice === 'mobile'
                      ? 'bg-[#071B63] text-white'
                      : 'text-[#68738A] hover:text-[#071B63]'
                  }`}
                >
                  <Smartphone className="h-3.5 w-3.5" /> Mobile
                </button>
              </div>
            </div>

            <div className="bg-[#E4E9F2]/40 p-4 overflow-y-auto max-h-[820px]">
              <div
                className={`mx-auto bg-white shadow-sm border border-[#E4E9F2] transition-all duration-300 ${
                  previewDevice === 'mobile' ? 'max-w-[390px]' : 'w-full'
                }`}
              >
                <SectionRenderer
                  sections={sections}
                  previewMode
                  selectedSectionId={selectedSectionId}
                  onSelectSection={(id) => setSelectedSectionId(id)}
                />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Version History Modal */}
      {showVersions && (
        <div
          className="fixed inset-0 z-[110] flex items-center justify-center bg-[#041142]/70 p-4"
          onClick={() => setShowVersions(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-[4px] border border-[#E4E9F2] bg-white p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-[#E4E9F2] pb-3">
              <h3 className="font-serif text-2xl text-[#071B63]">Version History</h3>
              <button
                type="button"
                onClick={() => setShowVersions(false)}
                className="text-xs font-semibold text-[#68738A] hover:text-[#071B63]"
              >
                Close
              </button>
            </div>
            {(activePage.versions || []).length === 0 ? (
              <p className="py-8 text-center text-sm text-[#68738A]">
                No saved snapshots yet. Save a draft or publish changes to create a restore point.
              </p>
            ) : (
              <div className="mt-4 max-h-80 space-y-2 overflow-y-auto">
                {activePage.versions.map((ver) => (
                  <div
                    key={ver.id}
                    className="flex items-center justify-between gap-3 rounded-[2px] border border-[#E4E9F2] p-3"
                  >
                    <div>
                      <p className="text-xs font-semibold text-[#071B63]">{ver.label}</p>
                      <p className="text-[11px] text-[#68738A]">
                        {new Date(ver.savedAt).toLocaleString()} · {ver.savedBy} · {ver.sections.length} sections
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => restoreVersion(ver)}
                      className="inline-flex items-center gap-1 rounded-[2px] border border-[#1554C7] px-2.5 py-1 text-[11px] font-semibold text-[#1554C7] hover:bg-[#F5F7FC]"
                    >
                      <RotateCcw className="h-3 w-3" /> Restore
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTargetId)}
        title="Remove Section?"
        description="This removes the section from the current draft layout. You can still restore an earlier version or avoid publishing if needed."
        confirmLabel="Remove Section"
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTargetId(null)}
      />
    </div>
  );
};
