import React, { useMemo, useState } from 'react';
import { collection, deleteDoc, doc, getDocs, query, setDoc, where } from 'firebase/firestore';
import {
  Archive,
  Copy,
  Download,
  Edit3,
  Eye,
  History,
  MapPin,
  Pin,
  Plus,
  RotateCcw,
  Search,
  Send,
  Star,
  Trash2,
} from 'lucide-react';
import { usePortal } from '../../contexts/PortalContext';
import { db } from '../../lib/firebase';
import { EDITORIAL_ASSETS } from '../../lib/assets';
import {
  NEWS_CATEGORIES,
  NEWS_STATUS_LABELS,
  type ArticleRevisionRecord,
  type NewsArticleRecord,
  type NewsStatus,
  type NewsVisibility,
} from '../../lib/types';
import { exportRowsToCsv, formatDate, makeDocId, safeUrl, slugify, toEmbedVideoUrl } from '../../lib/utils';
import { ConfirmDialog } from '../../components/MotionPrimitives';
import { ImageWithFallback } from '../../components/ImageWithFallback';

const inputCls =
  'w-full px-3 py-2 border border-[#E4E9F2] rounded-[2px] text-xs bg-white text-[#17213A] focus:outline-none focus:border-[#1554C7] focus:ring-2 focus:ring-[#1554C7]/15';
const labelCls = 'block text-[11px] font-semibold uppercase tracking-wider text-[#68738A] mb-1';

type ComposerTab = 'content' | 'media' | 'location' | 'classification' | 'publish_seo';

const STATUS_BADGE: Record<NewsStatus, string> = {
  draft: 'bg-slate-100 text-slate-700',
  pending_review: 'bg-amber-100 text-amber-800',
  scheduled: 'bg-indigo-100 text-indigo-800',
  published: 'bg-emerald-100 text-emerald-800',
  archived: 'bg-stone-200 text-stone-700',
  rejected: 'bg-red-100 text-red-700',
};

function createBlankForm(authorId: string, authorName: string): Partial<NewsArticleRecord> {
  return {
    title: '',
    slug: '',
    caption: '',
    summary: '',
    content: '',
    coverImageUrl: '',
    coverAltText: '',
    coverCaption: '',
    galleryImageUrls: [],
    videoUrl: '',
    primaryLocationSlug: 'ward-wide',
    locationSlugs: ['ward-wide'],
    county: 'Nyamira County',
    subCounty: 'Borabu',
    townVillage: '',
    venue: '',
    subLocationSlug: '',
    pollingCentreId: '',
    coordinatesVerified: false,
    lat: null,
    lng: null,
    category: NEWS_CATEGORIES[0],
    subCategory: '',
    hashtags: [],
    tags: [],
    authorId,
    authorName,
    publishedAt: '',
    scheduledAt: '',
    isFeatured: false,
    isPinned: false,
    visibility: 'public',
    seoTitle: '',
    seoDescription: '',
    relatedPostIds: [],
    relatedEntityIds: [],
    ctaLabel: '',
    ctaUrl: '',
    externalUrl: '',
    status: 'draft',
    revisionCount: 0,
  };
}

export const AdminPublishingStudio: React.FC = () => {
  const {
    user,
    isEditor,
    locations,
    subLocations,
    pollingCentres,
    newsArticles,
    projects,
    activities,
    refreshData,
    logAudit,
    locationNameBySlug,
  } = usePortal();

  const [composerOpen, setComposerOpen] = useState(false);
  const [composerTab, setComposerTab] = useState<ComposerTab>('content');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<Partial<NewsArticleRecord>>(() =>
    createBlankForm(user?.uid || '', user?.displayName || user?.email || 'Author')
  );
  const [galleryText, setGalleryText] = useState('');
  const [tagsText, setTagsText] = useState('');
  const [hashtagsText, setHashtagsText] = useState('');
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null);

  // Filters
  const [search, setSearch] = useState('');
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [filterLocation, setFilterLocation] = useState<string>('all');
  const [filterCategory, setFilterCategory] = useState<string>('all');
  const [filterFeaturedOnly, setFilterFeaturedOnly] = useState(false);

  // Modals
  const [previewArticle, setPreviewArticle] = useState<NewsArticleRecord | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<NewsArticleRecord | null>(null);
  const [revisionArticle, setRevisionArticle] = useState<NewsArticleRecord | null>(null);
  const [revisions, setRevisions] = useState<ArticleRevisionRecord[]>([]);
  const [loadingRevs, setLoadingRevs] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return newsArticles.filter((n) => {
      if (filterStatus !== 'all' && n.status !== filterStatus) return false;
      if (filterLocation !== 'all' && n.primaryLocationSlug !== filterLocation && !(n.locationSlugs || []).includes(filterLocation)) return false;
      if (filterCategory !== 'all' && n.category !== filterCategory) return false;
      if (filterFeaturedOnly && !n.isFeatured && !n.isPinned) return false;
      if (q) {
        const hay = `${n.title} ${n.summary} ${n.caption || ''} ${(n.hashtags || []).join(' ')} ${(n.tags || []).join(' ')} ${n.authorName}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [newsArticles, search, filterStatus, filterLocation, filterCategory, filterFeaturedOnly]);

  const openNew = () => {
    setEditingId(null);
    setForm(createBlankForm(user?.uid || '', user?.displayName || user?.email || 'Author'));
    setGalleryText('');
    setTagsText('');
    setHashtagsText('');
    setComposerTab('content');
    setComposerOpen(true);
    setNotice(null);
  };

  const openEdit = (article: NewsArticleRecord) => {
    setEditingId(article.id);
    setForm({ ...article });
    setGalleryText((article.galleryImageUrls || []).join('\n'));
    setTagsText((article.tags || []).join(', '));
    setHashtagsText((article.hashtags || []).join(', '));
    setComposerTab('content');
    setComposerOpen(true);
    setNotice(null);
  };

  const applyFormat = (snippet: string) => {
    setForm((prev) => ({
      ...prev,
      content: `${prev.content || ''}${prev.content ? '\n\n' : ''}${snippet}`,
    }));
  };

  const saveArticle = async (e: React.FormEvent, overrideStatus?: NewsStatus) => {
    e.preventDefault();
    if (!user) return;
    setSaving(true);
    setNotice(null);

    const now = new Date().toISOString();
    const id = editingId || makeDocId('news');
    const finalStatus: NewsStatus = !isEditor
      ? overrideStatus === 'pending_review' || form.status === 'pending_review'
        ? 'pending_review'
        : 'draft'
      : overrideStatus || form.status || 'draft';

    const existing = editingId ? newsArticles.find((a) => a.id === editingId) : undefined;
    const nextRevision = (existing?.revisionCount || 0) + 1;

    const locationSlugs = Array.from(
      new Set([form.primaryLocationSlug || 'ward-wide', ...(form.locationSlugs || [])])
    ).filter(Boolean);

    const tags = tagsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 15);
    const hashtags = hashtagsText
      .split(',')
      .map((s) => s.trim().replace(/^#/, ''))
      .filter(Boolean)
      .slice(0, 20);
    const galleryImageUrls = galleryText
      .split('\n')
      .map((s) => safeUrl(s.trim()))
      .filter(Boolean)
      .slice(0, 12);

    const payload: Omit<NewsArticleRecord, 'id'> = {
      title: (form.title || '').trim().slice(0, 220),
      slug: (form.slug ? slugify(form.slug) : slugify(form.title || id)).slice(0, 160),
      caption: (form.caption || '').trim().slice(0, 500),
      summary: (form.summary || '').trim().slice(0, 600),
      content: (form.content || '').slice(0, 20000),
      category: form.category || NEWS_CATEGORIES[0],
      subCategory: (form.subCategory || '').trim().slice(0, 80),
      hashtags,
      tags,
      primaryLocationSlug: form.primaryLocationSlug || 'ward-wide',
      locationSlugs,
      county: (form.county || 'Nyamira County').trim().slice(0, 80),
      subCounty: (form.subCounty || 'Borabu').trim().slice(0, 80),
      townVillage: (form.townVillage || '').trim().slice(0, 120),
      venue: (form.venue || '').trim().slice(0, 160),
      subLocationSlug: form.subLocationSlug || '',
      pollingCentreId: form.pollingCentreId || '',
      coordinatesVerified: Boolean(form.coordinatesVerified),
      lat: form.lat !== null && form.lat !== undefined && !Number.isNaN(Number(form.lat)) ? Number(form.lat) : null,
      lng: form.lng !== null && form.lng !== undefined && !Number.isNaN(Number(form.lng)) ? Number(form.lng) : null,
      coverImageUrl: safeUrl(form.coverImageUrl),
      coverAltText: (form.coverAltText || '').trim().slice(0, 240),
      coverCaption: (form.coverCaption || '').trim().slice(0, 300),
      galleryImageUrls,
      videoUrl: safeUrl(form.videoUrl),
      ctaLabel: (form.ctaLabel || '').trim().slice(0, 60),
      ctaUrl: (form.ctaUrl || '').trim().slice(0, 240),
      externalUrl: safeUrl(form.externalUrl),
      relatedPostIds: (form.relatedPostIds || []).slice(0, 8),
      relatedEntityIds: (form.relatedEntityIds || []).slice(0, 8),
      seoTitle: (form.seoTitle || '').trim().slice(0, 160),
      seoDescription: (form.seoDescription || '').trim().slice(0, 320),
      authorId: existing?.authorId || user.uid,
      authorName: (form.authorName || user.displayName || user.email || 'Author').slice(0, 120),
      status: finalStatus,
      visibility: (form.visibility || 'public') as NewsVisibility,
      isFeatured: isEditor ? Boolean(form.isFeatured) : false,
      isPinned: isEditor ? Boolean(form.isPinned) : false,
      publishedAt:
        finalStatus === 'published'
          ? form.publishedAt || existing?.publishedAt || now
          : form.publishedAt || existing?.publishedAt || '',
      scheduledAt: form.scheduledAt || '',
      revisionCount: nextRevision,
      createdAt: existing?.createdAt || now,
      updatedAt: now,
    };

    try {
      await setDoc(doc(db, 'newsArticles', id), payload);

      // Best-effort revision snapshot
      const revId = makeDocId('rev');
      await setDoc(doc(db, 'articleRevisions', revId), {
        articleId: id,
        version: nextRevision,
        title: payload.title,
        summary: payload.summary,
        status: payload.status,
        authorId: user.uid,
        authorEmail: user.email || 'unknown',
        snapshot: payload,
        createdAt: now,
      }).catch(() => undefined);

      await logAudit(
        editingId ? 'update' : 'create',
        'news',
        id,
        `${editingId ? 'Updated' : 'Created'} post "${payload.title}" (${payload.status})`
      );
      await refreshData();
      setComposerOpen(false);
      setNotice({
        tone: 'ok',
        text: `"${payload.title}" saved as ${NEWS_STATUS_LABELS[payload.status]}.`,
      });
    } catch (err) {
      const text = err instanceof Error ? err.message : 'Unable to save post.';
      setNotice({
        tone: 'err',
        text: text.includes('Missing or insufficient permissions')
          ? 'Updated Firestore schema rules for the 30-field Publishing Studio are saved locally and await your authorization to deploy.'
          : text,
      });
    } finally {
      setSaving(false);
    }
  };

  const quickPatch = async (article: NewsArticleRecord, patch: Partial<NewsArticleRecord>, actionLabel: string) => {
    if (!isEditor) return;
    try {
      await setDoc(doc(db, 'newsArticles', article.id), {
        ...article,
        ...patch,
        updatedAt: new Date().toISOString(),
      });
      await logAudit(actionLabel, 'news', article.id, `${actionLabel} on "${article.title}"`);
      await refreshData();
      setNotice({ tone: 'ok', text: `Updated "${article.title}".` });
    } catch (err) {
      setNotice({
        tone: 'err',
        text: err instanceof Error ? err.message : 'Unable to update post.',
      });
    }
  };

  const duplicateArticle = async (article: NewsArticleRecord) => {
    if (!user) return;
    const now = new Date().toISOString();
    const copyId = makeDocId('news');
    const copyPayload = {
      ...article,
      title: `${article.title} (Copy)`,
      slug: `${article.slug}-copy-${Date.now().toString(36).slice(-4)}`,
      status: 'draft' as NewsStatus,
      isFeatured: false,
      isPinned: false,
      publishedAt: '',
      authorId: user.uid,
      createdAt: now,
      updatedAt: now,
      revisionCount: 1,
    };
    delete (copyPayload as { id?: string }).id;
    try {
      await setDoc(doc(db, 'newsArticles', copyId), copyPayload);
      await logAudit('duplicate', 'news', copyId, `Duplicated "${article.title}"`);
      await refreshData();
      setNotice({ tone: 'ok', text: `Created draft copy of "${article.title}".` });
    } catch (err) {
      setNotice({ tone: 'err', text: err instanceof Error ? err.message : 'Unable to duplicate.' });
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget || !isEditor) return;
    try {
      await deleteDoc(doc(db, 'newsArticles', deleteTarget.id));
      await logAudit('delete', 'news', deleteTarget.id, `Deleted post "${deleteTarget.title}"`);
      await refreshData();
      setNotice({ tone: 'ok', text: `Deleted "${deleteTarget.title}".` });
    } catch (err) {
      setNotice({ tone: 'err', text: err instanceof Error ? err.message : 'Unable to delete.' });
    } finally {
      setDeleteTarget(null);
    }
  };

  const openRevisions = async (article: NewsArticleRecord) => {
    setRevisionArticle(article);
    setLoadingRevs(true);
    setRevisions([]);
    try {
      const snap = await getDocs(
        query(collection(db, 'articleRevisions'), where('articleId', '==', article.id))
      );
      setRevisions(
        snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<ArticleRevisionRecord, 'id'>) }))
          .sort((a, b) => (b.version || 0) - (a.version || 0))
      );
    } catch {
      setRevisions([]);
    } finally {
      setLoadingRevs(false);
    }
  };

  const exportCsv = () => {
    exportRowsToCsv(
      'esise-ward-publishing-export.csv',
      filtered.map((n) => ({
        Title: n.title,
        Status: n.status,
        Visibility: n.visibility || 'public',
        Category: n.category,
        SubCategory: n.subCategory || '',
        PrimaryLocation: locationNameBySlug(n.primaryLocationSlug),
        County: n.county || '',
        TownVillage: n.townVillage || '',
        Venue: n.venue || '',
        Author: n.authorName,
        Featured: n.isFeatured ? 'Yes' : 'No',
        Pinned: n.isPinned ? 'Yes' : 'No',
        PublishedAt: n.publishedAt || '',
        ScheduledAt: n.scheduledAt || '',
        Hashtags: (n.hashtags || []).join(' '),
        Slug: n.slug,
      }))
    );
  };

  const filteredSubLocs = subLocations.filter(
    (s) => !form.primaryLocationSlug || form.primaryLocationSlug === 'ward-wide' || s.locationSlug === form.primaryLocationSlug
  );

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border border-[#E4E9F2] bg-white p-5 rounded-[2px]">
        <div>
          <p className="text-[11px] uppercase tracking-[0.2em] font-semibold text-[#E6007E]">
            Advanced Publishing Studio · 30 Fields
          </p>
          <h2 className="mt-1 font-serif text-2xl text-[#071B63]">
            Newsroom, Articles, Media & Announcements
          </h2>
          <p className="text-xs text-[#68738A] mt-0.5">
            Full lifecycle publishing with location tagging, verified coordinates, scheduling, revisions, SEO, and CSV export.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={exportCsv}
            className="inline-flex items-center gap-1.5 rounded-[2px] border border-[#E4E9F2] bg-white px-3 py-2 text-xs font-semibold text-[#17213A] hover:bg-[#F5F7FC]"
          >
            <Download className="h-3.5 w-3.5" /> Export CSV
          </button>
          <button
            type="button"
            onClick={openNew}
            className="inline-flex items-center gap-1.5 rounded-[2px] bg-accent-gradient px-4 py-2 text-xs font-semibold uppercase tracking-wider text-white hover:opacity-95"
          >
            <Plus className="h-4 w-4" /> New Post
          </button>
        </div>
      </div>

      {notice && (
        <div
          className={`rounded-[2px] border px-4 py-2.5 text-xs font-medium ${
            notice.tone === 'ok'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
              : 'border-amber-300 bg-amber-50 text-amber-900'
          }`}
        >
          {notice.text}
        </div>
      )}

      {/* Composer Panel */}
      {composerOpen && (
        <form onSubmit={(e) => void saveArticle(e)} className="border border-[#1554C7]/40 bg-white rounded-[2px] p-5 space-y-5 shadow-sm">
          <div className="flex items-center justify-between border-b border-[#E4E9F2] pb-3">
            <h3 className="font-serif text-2xl text-[#071B63]">
              {editingId ? 'Edit Publication' : 'Compose New Publication'}
            </h3>
            <button
              type="button"
              onClick={() => setComposerOpen(false)}
              className="text-xs font-semibold text-[#68738A] hover:text-[#071B63]"
            >
              Cancel
            </button>
          </div>

          {/* 5 Composer Tabs */}
          <div className="flex flex-wrap gap-1.5 border-b border-[#E4E9F2] pb-2">
            {([
              ['content', '1. Content & CTA'],
              ['media', '2. Media & Video'],
              ['location', '3. Location & GPS'],
              ['classification', '4. Tags & Relations'],
              ['publish_seo', '5. Status, Schedule & SEO'],
            ] as const).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setComposerTab(id)}
                className={`rounded-[2px] px-3 py-1.5 text-xs font-semibold ${
                  composerTab === id
                    ? 'bg-[#071B63] text-white'
                    : 'border border-[#E4E9F2] bg-[#F5F7FC] text-[#17213A]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {composerTab === 'content' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className={labelCls}>Title *</label>
                  <input
                    required
                    className={inputCls}
                    value={form.title || ''}
                    onChange={(e) => setForm({ ...form, title: e.target.value })}
                    placeholder="Official headline"
                  />
                </div>
                <div>
                  <label className={labelCls}>Custom URL Slug</label>
                  <input
                    className={inputCls}
                    value={form.slug || ''}
                    onChange={(e) => setForm({ ...form, slug: e.target.value })}
                    placeholder="auto-generated-from-title"
                  />
                </div>
              </div>
              <div>
                <label className={labelCls}>Main Caption / Social Lead</label>
                <input
                  className={inputCls}
                  value={form.caption || ''}
                  onChange={(e) => setForm({ ...form, caption: e.target.value })}
                  placeholder="Concise caption shown under media or in cards"
                />
              </div>
              <div>
                <label className={labelCls}>Short Description / Summary *</label>
                <textarea
                  required
                  rows={2}
                  className={inputCls}
                  value={form.summary || ''}
                  onChange={(e) => setForm({ ...form, summary: e.target.value })}
                  placeholder="1-2 sentence factual summary"
                />
              </div>
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                  <label className={labelCls}>Full Article / Message Body *</label>
                  <div className="flex gap-1">
                    {[
                      ['Heading', '## Subheading'],
                      ['Bullet List', '- Point one\n- Point two'],
                      ['Quote', '> Key verified statement'],
                    ].map(([label, snip]) => (
                      <button
                        key={label}
                        type="button"
                        onClick={() => applyFormat(snip)}
                        className="rounded-[2px] border border-[#E4E9F2] bg-[#F5F7FC] px-2 py-0.5 text-[10px] font-semibold text-[#071B63] hover:border-[#1554C7]"
                      >
                        + {label}
                      </button>
                    ))}
                  </div>
                </div>
                <textarea
                  required
                  rows={8}
                  className={inputCls}
                  value={form.content || ''}
                  onChange={(e) => setForm({ ...form, content: e.target.value })}
                  placeholder="Write the complete verified article or public notice..."
                />
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-2 border-t border-[#E4E9F2]">
                <div>
                  <label className={labelCls}>Optional CTA Button Label</label>
                  <input className={inputCls} value={form.ctaLabel || ''} onChange={(e) => setForm({ ...form, ctaLabel: e.target.value })} placeholder="e.g. View Project" />
                </div>
                <div>
                  <label className={labelCls}>CTA Button Destination URL</label>
                  <input className={inputCls} value={form.ctaUrl || ''} onChange={(e) => setForm({ ...form, ctaUrl: e.target.value })} placeholder="/projects or https://..." />
                </div>
                <div>
                  <label className={labelCls}>External Reference Link</label>
                  <input className={inputCls} value={form.externalUrl || ''} onChange={(e) => setForm({ ...form, externalUrl: e.target.value })} placeholder="https://..." />
                </div>
              </div>
            </div>
          )}

          {composerTab === 'media' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className={labelCls}>Cover Photograph URL</label>
                  <input className={inputCls} value={form.coverImageUrl || ''} onChange={(e) => setForm({ ...form, coverImageUrl: e.target.value })} placeholder="https://..." />
                  <div className="mt-1.5 flex flex-wrap gap-1">
                    {[
                      ['Highlands', EDITORIAL_ASSETS.heroHighlands],
                      ['Mecheo', EDITORIAL_ASSETS.locationMecheo],
                      ['Ekerubo', EDITORIAL_ASSETS.locationEkerubo],
                      ['Esise', EDITORIAL_ASSETS.locationEsise],
                    ].map(([name, url]) => (
                      <button
                        key={name}
                        type="button"
                        onClick={() => setForm({ ...form, coverImageUrl: url })}
                        className="rounded-[2px] border border-[#E4E9F2] bg-[#F5F7FC] px-2 py-0.5 text-[10px] text-[#071B63]"
                      >
                        {name}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="aspect-[16/9] border border-[#E4E9F2] bg-[#F5F7FC] overflow-hidden rounded-[2px] flex items-center justify-center">
                  {form.coverImageUrl ? (
                    <ImageWithFallback src={form.coverImageUrl} alt={form.coverAltText || 'Cover'} className="h-full w-full object-cover" />
                  ) : (
                    <span className="text-xs text-[#68738A]">Cover preview</span>
                  )}
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div><label className={labelCls}>Image Alt Text (Accessibility)</label><input className={inputCls} value={form.coverAltText || ''} onChange={(e) => setForm({ ...form, coverAltText: e.target.value })} placeholder="Describe what is visible in the photo" /></div>
                <div><label className={labelCls}>Cover Photo Caption</label><input className={inputCls} value={form.coverCaption || ''} onChange={(e) => setForm({ ...form, coverCaption: e.target.value })} placeholder="Photo credit / date / context" /></div>
              </div>
              <div>
                <label className={labelCls}>Multiple Gallery Photos (one URL per line, max 12)</label>
                <textarea rows={4} className={inputCls} value={galleryText} onChange={(e) => setGalleryText(e.target.value)} placeholder="https://example.com/photo-1.jpg" />
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div><label className={labelCls}>Video Attachment URL (YouTube / Vimeo)</label><input className={inputCls} value={form.videoUrl || ''} onChange={(e) => setForm({ ...form, videoUrl: e.target.value })} placeholder="https://youtube.com/watch?v=..." /></div>
                {form.videoUrl && toEmbedVideoUrl(form.videoUrl) && (
                  <div className="aspect-video border border-[#E4E9F2] rounded-[2px] overflow-hidden">
                    <iframe src={toEmbedVideoUrl(form.videoUrl)} title="Video preview" className="h-full w-full" allowFullScreen />
                  </div>
                )}
              </div>
            </div>
          )}

          {composerTab === 'location' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className={labelCls}>Primary Esise Ward Location *</label>
                  <select className={inputCls} value={form.primaryLocationSlug || 'ward-wide'} onChange={(e) => setForm({ ...form, primaryLocationSlug: e.target.value })}>
                    <option value="ward-wide">Esise Ward (All Locations)</option>
                    {locations.map((loc) => <option key={loc.id} value={loc.slug}>{loc.name}</option>)}
                  </select>
                </div>
                <div>
                  <label className={labelCls}>Sub-location</label>
                  <select className={inputCls} value={form.subLocationSlug || ''} onChange={(e) => setForm({ ...form, subLocationSlug: e.target.value })}>
                    <option value="">None / Unspecified</option>
                    {filteredSubLocs.map((sub) => <option key={sub.id} value={sub.slug}>{sub.name}</option>)}
                  </select>
                </div>
                <div>
                  <label className={labelCls}>Polling Centre</label>
                  <select className={inputCls} value={form.pollingCentreId || ''} onChange={(e) => setForm({ ...form, pollingCentreId: e.target.value })}>
                    <option value="">None / Unspecified</option>
                    {pollingCentres.map((pc) => <option key={pc.id} value={pc.id}>{pc.name}</option>)}
                  </select>
                </div>
              </div>

              <div>
                <label className={labelCls}>Additional Linked Locations</label>
                <div className="flex flex-wrap gap-3 pt-1">
                  {locations.map((loc) => {
                    const checked = (form.locationSlugs || []).includes(loc.slug);
                    return (
                      <label key={loc.id} className="inline-flex items-center gap-1.5 text-xs text-[#17213A]">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) => {
                            const next = new Set(form.locationSlugs || []);
                            if (e.target.checked) next.add(loc.slug);
                            else next.delete(loc.slug);
                            setForm({ ...form, locationSlugs: Array.from(next) });
                          }}
                        />
                        {loc.name}
                      </label>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-4 gap-3 pt-3 border-t border-[#E4E9F2]">
                <div><label className={labelCls}>County</label><input className={inputCls} value={form.county || ''} onChange={(e) => setForm({ ...form, county: e.target.value })} /></div>
                <div><label className={labelCls}>Sub-County</label><input className={inputCls} value={form.subCounty || ''} onChange={(e) => setForm({ ...form, subCounty: e.target.value })} /></div>
                <div><label className={labelCls}>Town / Village</label><input className={inputCls} value={form.townVillage || ''} onChange={(e) => setForm({ ...form, townVillage: e.target.value })} /></div>
                <div><label className={labelCls}>Specific Venue / Place</label><input className={inputCls} value={form.venue || ''} onChange={(e) => setForm({ ...form, venue: e.target.value })} /></div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-3 border-t border-[#E4E9F2] items-end">
                <div><label className={labelCls}>Verified Latitude (optional)</label><input type="number" step="any" className={inputCls} value={form.lat ?? ''} onChange={(e) => setForm({ ...form, lat: e.target.value === '' ? null : Number(e.target.value) })} placeholder="-0.7100" /></div>
                <div><label className={labelCls}>Verified Longitude (optional)</label><input type="number" step="any" className={inputCls} value={form.lng ?? ''} onChange={(e) => setForm({ ...form, lng: e.target.value === '' ? null : Number(e.target.value) })} placeholder="35.0200" /></div>
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#071B63] pb-2">
                  <input type="checkbox" checked={Boolean(form.coordinatesVerified)} onChange={(e) => setForm({ ...form, coordinatesVerified: e.target.checked })} />
                  Coordinates verified on ground
                </label>
              </div>
              <p className="text-[11px] text-[#68738A]">Leave coordinates blank unless verified. Never enter approximate or guessed GPS positions.</p>
            </div>
          )}

          {composerTab === 'classification' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className={labelCls}>Category *</label>
                  <select className={inputCls} value={form.category || NEWS_CATEGORIES[0]} onChange={(e) => setForm({ ...form, category: e.target.value })}>
                    {NEWS_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
                <div><label className={labelCls}>Subcategory</label><input className={inputCls} value={form.subCategory || ''} onChange={(e) => setForm({ ...form, subCategory: e.target.value })} /></div>
                <div><label className={labelCls}>Author Name</label><input className={inputCls} value={form.authorName || ''} onChange={(e) => setForm({ ...form, authorName: e.target.value })} /></div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div><label className={labelCls}>Hashtags (comma separated)</label><input className={inputCls} value={hashtagsText} onChange={(e) => setHashtagsText(e.target.value)} placeholder="EsiseWard, Borabu, PublicParticipation" /></div>
                <div><label className={labelCls}>Search Tags (comma separated)</label><input className={inputCls} value={tagsText} onChange={(e) => setTagsText(e.target.value)} placeholder="roads, water, education" /></div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-3 border-t border-[#E4E9F2]">
                <div>
                  <label className={labelCls}>Related Posts</label>
                  <div className="max-h-32 overflow-y-auto border border-[#E4E9F2] rounded-[2px] p-2 space-y-1">
                    {newsArticles.filter((n) => n.id !== editingId).slice(0, 20).map((n) => {
                      const checked = (form.relatedPostIds || []).includes(n.id);
                      return (
                        <label key={n.id} className="flex items-center gap-2 text-xs text-[#17213A]">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={(e) => {
                              const next = new Set(form.relatedPostIds || []);
                              if (e.target.checked) next.add(n.id);
                              else next.delete(n.id);
                              setForm({ ...form, relatedPostIds: Array.from(next) });
                            }}
                          />
                          <span className="truncate">{n.title}</span>
                        </label>
                      );
                    })}
                    {newsArticles.filter((n) => n.id !== editingId).length === 0 && (
                      <p className="text-[11px] text-[#68738A]">No other posts yet.</p>
                    )}
                  </div>
                </div>
                <div>
                  <label className={labelCls}>Related Projects / Activities</label>
                  <div className="max-h-32 overflow-y-auto border border-[#E4E9F2] rounded-[2px] p-2 space-y-1">
                    {[
                      ...projects.map((p) => ({ id: `project:${p.id}`, label: `Project: ${p.title}` })),
                      ...activities.map((a) => ({ id: `activity:${a.id}`, label: `Activity: ${a.title}` })),
                    ].slice(0, 20).map((item) => {
                      const checked = (form.relatedEntityIds || []).includes(item.id);
                      return (
                        <label key={item.id} className="flex items-center gap-2 text-xs text-[#17213A]">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={(e) => {
                              const next = new Set(form.relatedEntityIds || []);
                              if (e.target.checked) next.add(item.id);
                              else next.delete(item.id);
                              setForm({ ...form, relatedEntityIds: Array.from(next) });
                            }}
                          />
                          <span className="truncate">{item.label}</span>
                        </label>
                      );
                    })}
                    {projects.length === 0 && activities.length === 0 && (
                      <p className="text-[11px] text-[#68738A]">No projects or activities yet.</p>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {composerTab === 'publish_seo' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                <div>
                  <label className={labelCls}>Post Status</label>
                  <select className={inputCls} value={form.status || 'draft'} onChange={(e) => setForm({ ...form, status: e.target.value as NewsStatus })}>
                    <option value="draft">Draft</option>
                    <option value="pending_review">Pending Review</option>
                    {isEditor && <option value="scheduled">Scheduled</option>}
                    {isEditor && <option value="published">Published</option>}
                    {isEditor && <option value="archived">Archived</option>}
                    {isEditor && <option value="rejected">Rejected</option>}
                  </select>
                </div>
                <div>
                  <label className={labelCls}>Visibility</label>
                  <select className={inputCls} value={form.visibility || 'public'} onChange={(e) => setForm({ ...form, visibility: e.target.value as NewsVisibility })}>
                    <option value="public">Public (Listed)</option>
                    <option value="unlisted">Unlisted (Direct Link)</option>
                    <option value="staff_only">Staff Only</option>
                  </select>
                </div>
                <div>
                  <label className={labelCls}>Publication Date</label>
                  <input type="datetime-local" className={inputCls} value={form.publishedAt ? form.publishedAt.slice(0, 16) : ''} onChange={(e) => setForm({ ...form, publishedAt: e.target.value ? new Date(e.target.value).toISOString() : '' })} />
                </div>
                <div>
                  <label className={labelCls}>Scheduled Date & Time</label>
                  <input type="datetime-local" className={inputCls} value={form.scheduledAt ? form.scheduledAt.slice(0, 16) : ''} onChange={(e) => setForm({ ...form, scheduledAt: e.target.value ? new Date(e.target.value).toISOString() : '' })} />
                </div>
              </div>

              {isEditor && (
                <div className="flex flex-wrap gap-6 pt-2">
                  <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#071B63]">
                    <input type="checkbox" checked={Boolean(form.isFeatured)} onChange={(e) => setForm({ ...form, isFeatured: e.target.checked })} />
                    Featured Post (Highlighted)
                  </label>
                  <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#E6007E]">
                    <input type="checkbox" checked={Boolean(form.isPinned)} onChange={(e) => setForm({ ...form, isPinned: e.target.checked })} />
                    Pinned Post (Always on Top)
                  </label>
                </div>
              )}

              <div className="pt-3 border-t border-[#E4E9F2] space-y-3">
                <div><label className={labelCls}>SEO Meta Title</label><input className={inputCls} value={form.seoTitle || ''} onChange={(e) => setForm({ ...form, seoTitle: e.target.value })} placeholder={form.title || 'SEO Title'} /></div>
                <div><label className={labelCls}>SEO Meta Description</label><textarea rows={2} className={inputCls} value={form.seoDescription || ''} onChange={(e) => setForm({ ...form, seoDescription: e.target.value })} placeholder={form.summary || 'SEO Description'} /></div>
                <div className="rounded-[2px] border border-[#E4E9F2] bg-[#F5F7FC] p-3">
                  <p className="text-[10px] uppercase tracking-wider font-semibold text-[#68738A]">Search Preview</p>
                  <p className="text-sm font-medium text-[#1554C7] mt-1">{form.seoTitle || form.title || 'Post Title'}</p>
                  <p className="text-[11px] text-emerald-700">/news/{form.slug || slugify(form.title || 'post-slug')}</p>
                  <p className="text-xs text-[#68738A] mt-0.5 line-clamp-2">{form.seoDescription || form.summary}</p>
                </div>
              </div>
            </div>
          )}

          {/* Composer Actions */}
          <div className="flex flex-wrap items-center justify-end gap-2 border-t border-[#E4E9F2] pt-4">
            <button
              type="button"
              disabled={saving}
              onClick={(e) => void saveArticle(e, 'draft')}
              className="rounded-[2px] border border-[#E4E9F2] bg-white px-4 py-2 text-xs font-semibold text-[#17213A] hover:bg-[#F5F7FC]"
            >
              Save Draft
            </button>
            {!isEditor && (
              <button
                type="button"
                disabled={saving}
                onClick={(e) => void saveArticle(e, 'pending_review')}
                className="rounded-[2px] bg-[#1554C7] px-4 py-2 text-xs font-semibold text-white hover:bg-[#071B63]"
              >
                Submit for Review
              </button>
            )}
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-[2px] bg-accent-gradient px-5 py-2 text-xs font-semibold uppercase tracking-wider text-white hover:opacity-95 disabled:opacity-50"
            >
              <Send className="h-3.5 w-3.5" />
              {saving ? 'Saving...' : 'Save Post'}
            </button>
          </div>
        </form>
      )}

      {/* Search & Filters */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 border border-[#E4E9F2] bg-white p-4 rounded-[2px]">
        <div className="relative lg:col-span-2">
          <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-[#68738A]" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search title, caption, hashtags, author..."
            className={`${inputCls} pl-8`}
          />
        </div>
        <select value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)} className={inputCls}>
          <option value="all">All Statuses</option>
          {(Object.keys(NEWS_STATUS_LABELS) as NewsStatus[]).map((st) => (
            <option key={st} value={st}>{NEWS_STATUS_LABELS[st]}</option>
          ))}
        </select>
        <select value={filterLocation} onChange={(e) => setFilterLocation(e.target.value)} className={inputCls}>
          <option value="all">All Locations</option>
          <option value="ward-wide">Esise Ward (All)</option>
          {locations.map((l) => <option key={l.id} value={l.slug}>{l.name}</option>)}
        </select>
        <div className="flex gap-2">
          <select value={filterCategory} onChange={(e) => setFilterCategory(e.target.value)} className={inputCls}>
            <option value="all">All Categories</option>
            {NEWS_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
          <button
            type="button"
            onClick={() => setFilterFeaturedOnly((v) => !v)}
            className={`px-2.5 rounded-[2px] border ${filterFeaturedOnly ? 'border-[#E6007E] bg-[#E6007E] text-white' : 'border-[#E4E9F2] text-[#68738A]'}`}
            title="Featured / Pinned only"
          >
            <Star className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Posts Table */}
      <div className="border border-[#E4E9F2] bg-white rounded-[2px] overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="border-b border-[#E4E9F2] bg-[#F5F7FC] text-[10px] uppercase tracking-wider text-[#68738A]">
              <th className="py-3 px-4 font-semibold">Post</th>
              <th className="py-3 px-3 font-semibold">Status</th>
              <th className="py-3 px-3 font-semibold">Location</th>
              <th className="py-3 px-3 font-semibold">Category</th>
              <th className="py-3 px-3 font-semibold">Date</th>
              <th className="py-3 px-4 font-semibold text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E4E9F2]">
            {filtered.map((n) => (
              <tr key={n.id} className="hover:bg-[#F5F7FC]/60">
                <td className="py-3 px-4 max-w-xs">
                  <div className="flex items-start gap-2.5">
                    {n.coverImageUrl && (
                      <img src={n.coverImageUrl} alt="" className="h-10 w-14 rounded-[2px] object-cover shrink-0 border border-[#E4E9F2]" />
                    )}
                    <div className="min-w-0">
                      <p className="font-semibold text-[#071B63] truncate flex items-center gap-1">
                        {n.isPinned && <Pin className="h-3 w-3 text-[#E6007E] shrink-0" />}
                        {n.isFeatured && <Star className="h-3 w-3 text-amber-500 shrink-0" />}
                        <span className="truncate">{n.title}</span>
                      </p>
                      <p className="text-[11px] text-[#68738A] truncate mt-0.5">
                        {n.authorName} · v{n.revisionCount || 1}
                      </p>
                    </div>
                  </div>
                </td>
                <td className="py-3 px-3">
                  <span className={`inline-block rounded-[2px] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${STATUS_BADGE[n.status] || 'bg-slate-100'}`}>
                    {NEWS_STATUS_LABELS[n.status] || n.status}
                  </span>
                </td>
                <td className="py-3 px-3 text-[#17213A]">
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3 w-3 text-[#1554C7]" />
                    {locationNameBySlug(n.primaryLocationSlug)}
                  </span>
                </td>
                <td className="py-3 px-3 text-[#68738A]">{n.category}</td>
                <td className="py-3 px-3 font-mono-data text-[#68738A] whitespace-nowrap">
                  {formatDate(n.publishedAt || n.scheduledAt || n.createdAt)}
                </td>
                <td className="py-3 px-4">
                  <div className="flex items-center justify-end gap-1">
                    <button type="button" onClick={() => setPreviewArticle(n)} className="p-1.5 text-[#68738A] hover:text-[#1554C7]" title="Preview"><Eye className="h-3.5 w-3.5" /></button>
                    <button type="button" onClick={() => openEdit(n)} className="p-1.5 text-[#68738A] hover:text-[#071B63]" title="Edit"><Edit3 className="h-3.5 w-3.5" /></button>
                    <button type="button" onClick={() => void duplicateArticle(n)} className="p-1.5 text-[#68738A] hover:text-[#1554C7]" title="Duplicate"><Copy className="h-3.5 w-3.5" /></button>
                    <button type="button" onClick={() => void openRevisions(n)} className="p-1.5 text-[#68738A] hover:text-[#7025D6]" title="Revisions"><History className="h-3.5 w-3.5" /></button>
                    {isEditor && (
                      <>
                        <button type="button" onClick={() => void quickPatch(n, { isFeatured: !n.isFeatured }, 'toggle_feature')} className={`p-1.5 ${n.isFeatured ? 'text-amber-500' : 'text-[#68738A] hover:text-amber-500'}`} title="Toggle Feature"><Star className="h-3.5 w-3.5" /></button>
                        <button type="button" onClick={() => void quickPatch(n, { isPinned: !n.isPinned }, 'toggle_pin')} className={`p-1.5 ${n.isPinned ? 'text-[#E6007E]' : 'text-[#68738A] hover:text-[#E6007E]'}`} title="Toggle Pin"><Pin className="h-3.5 w-3.5" /></button>
                        {n.status !== 'published' ? (
                          <button type="button" onClick={() => void quickPatch(n, { status: 'published', publishedAt: new Date().toISOString() }, 'publish')} className="p-1.5 text-emerald-700 hover:bg-emerald-50 rounded-[2px]" title="Publish Now"><Send className="h-3.5 w-3.5" /></button>
                        ) : (
                          <button type="button" onClick={() => void quickPatch(n, { status: 'draft' }, 'unpublish')} className="px-1.5 py-0.5 text-[10px] font-semibold text-amber-800 hover:bg-amber-50 rounded-[2px]" title="Unpublish">Unpub</button>
                        )}
                        <button type="button" onClick={() => void quickPatch(n, { status: n.status === 'archived' ? 'draft' : 'archived' }, n.status === 'archived' ? 'restore' : 'archive')} className="p-1.5 text-[#68738A] hover:text-[#071B63]" title={n.status === 'archived' ? 'Restore' : 'Archive'}>
                          {n.status === 'archived' ? <RotateCcw className="h-3.5 w-3.5" /> : <Archive className="h-3.5 w-3.5" />}
                        </button>
                        <button type="button" onClick={() => setDeleteTarget(n)} className="p-1.5 text-[#68738A] hover:text-red-700" title="Delete"><Trash2 className="h-3.5 w-3.5" /></button>
                      </>
                    )}
                  </div>
                </td>
              </tr>
            ))}
            {filtered.length === 0 && (
              <tr>
                <td colSpan={6} className="py-10 text-center text-[#68738A]">
                  No posts match your current filters. Click <strong>New Post</strong> to publish verified news or updates.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Preview Modal */}
      {previewArticle && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center bg-[#041142]/75 p-4" onClick={() => setPreviewArticle(null)}>
          <div onClick={(e) => e.stopPropagation()} className="max-h-[88vh] w-full max-w-3xl overflow-y-auto rounded-[4px] bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#E4E9F2] pb-3">
              <span className={`rounded-[2px] px-2 py-0.5 text-[10px] font-semibold uppercase ${STATUS_BADGE[previewArticle.status]}`}>
                Preview · {NEWS_STATUS_LABELS[previewArticle.status]}
              </span>
              <button type="button" onClick={() => setPreviewArticle(null)} className="text-xs font-semibold text-[#68738A]">Close</button>
            </div>
            {previewArticle.coverImageUrl && (
              <div className="mt-4 overflow-hidden rounded-[2px] border border-[#E4E9F2]">
                <ImageWithFallback src={previewArticle.coverImageUrl} alt={previewArticle.coverAltText || previewArticle.title} className="w-full max-h-80 object-cover" />
              </div>
            )}
            <h2 className="mt-4 font-serif text-3xl text-[#071B63]">{previewArticle.title}</h2>
            {previewArticle.caption && <p className="mt-1 text-sm italic text-[#1554C7]">{previewArticle.caption}</p>}
            <p className="mt-2 text-xs text-[#68738A]">
              {previewArticle.category} · {locationNameBySlug(previewArticle.primaryLocationSlug)}
              {previewArticle.venue ? ` · ${previewArticle.venue}` : ''} · {previewArticle.authorName}
            </p>
            <p className="mt-4 text-sm font-medium text-[#17213A]">{previewArticle.summary}</p>
            <div className="mt-4 text-sm text-[#17213A] whitespace-pre-line leading-relaxed">{previewArticle.content}</div>
            {(previewArticle.hashtags || []).length > 0 && (
              <div className="mt-4 flex flex-wrap gap-1.5">
                {previewArticle.hashtags!.map((h) => (
                  <span key={h} className="rounded-[2px] bg-[#F5F7FC] px-2 py-0.5 text-[11px] font-medium text-[#1554C7]">#{h}</span>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Revisions Drawer Modal */}
      {revisionArticle && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center bg-[#041142]/75 p-4" onClick={() => setRevisionArticle(null)}>
          <div onClick={(e) => e.stopPropagation()} className="w-full max-w-lg rounded-[4px] bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#E4E9F2] pb-3">
              <h3 className="font-serif text-2xl text-[#071B63]">Revision History</h3>
              <button type="button" onClick={() => setRevisionArticle(null)} className="text-xs font-semibold text-[#68738A]">Close</button>
            </div>
            <p className="mt-2 text-xs text-[#68738A]">{revisionArticle.title}</p>
            {loadingRevs ? (
              <p className="py-6 text-center text-xs text-[#68738A]">Loading revisions...</p>
            ) : revisions.length === 0 ? (
              <p className="py-6 text-center text-xs text-[#68738A]">No archived revisions recorded yet (saved on updates after rules deploy).</p>
            ) : (
              <div className="mt-4 max-h-72 space-y-2 overflow-y-auto">
                {revisions.map((r) => (
                  <div key={r.id} className="rounded-[2px] border border-[#E4E9F2] p-3 flex items-center justify-between gap-2">
                    <div>
                      <p className="text-xs font-semibold text-[#071B63]">v{r.version} · {r.title}</p>
                      <p className="text-[11px] text-[#68738A]">{new Date(r.createdAt).toLocaleString()} · {r.authorEmail} · {r.status}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingId(revisionArticle.id);
                        setForm({ ...revisionArticle, ...r.snapshot });
                        setGalleryText((r.snapshot.galleryImageUrls || []).join('\n'));
                        setTagsText((r.snapshot.tags || []).join(', '));
                        setHashtagsText((r.snapshot.hashtags || []).join(', '));
                        setRevisionArticle(null);
                        setComposerOpen(true);
                      }}
                      className="rounded-[2px] border border-[#1554C7] px-2.5 py-1 text-[11px] font-semibold text-[#1554C7]"
                    >
                      Restore
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Publication?"
        description={`Are you sure you want to permanently delete "${deleteTarget?.title || ''}"? This cannot be undone.`}
        confirmLabel="Delete Permanently"
        onConfirm={() => void handleConfirmDelete()}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};
