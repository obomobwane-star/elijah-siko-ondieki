import React, { useEffect, useRef, useState } from 'react';
import { deleteDoc, doc, setDoc } from 'firebase/firestore';
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  GripVertical,
  ImagePlus,
  Loader2,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  Trash2,
  Upload,
  XCircle,
} from 'lucide-react';
import { usePortal } from '../../contexts/PortalContext';
import { db } from '../../lib/firebase';
import { formatFirebaseError, makeDocId, parseCsvLineList, safeUrl, slugify } from '../../lib/utils';
import { formatBytes, uploadFileToR2 } from '../../lib/r2Client';
import { MediaUploadInput } from '../../components/MediaUploadInput';
import { MAX_GALLERY_PHOTOS, validateGalleryImageFile } from '../../components/MultiPhotoGalleryUploader';
import { ConfirmDialog } from '../../components/MotionPrimitives';
import {
  ACTIVITY_CATEGORIES,
  NEWS_CATEGORIES,
  OWNERSHIP_LABELS,
  PROJECT_CATEGORIES,
  STATUS_LABELS,
  type ActivityRecord,
  type CentreType,
  type LocationRecord,
  type MediaItemRecord,
  type NewsArticleRecord,
  type NewsStatus,
  type OwnershipType,
  type PollingCentreRecord,
  type ProjectRecord,
  type ProjectStatus,
  type ReportRecord,
  type SubLocationRecord,
} from '../../lib/types';

const inputCls =
  'w-full px-3 py-2 border border-[#E5E7EB] rounded-lg text-sm bg-white text-[#111827] focus:outline-none focus:border-[#3156A6] focus:ring-2 focus:ring-[#3156A6]/15';
const labelCls = 'block text-xs font-semibold text-[#111827] mb-1';
const btnPrimary =
  'px-4 py-2 rounded-lg bg-[#3156A6] text-white text-xs font-semibold hover:bg-[#111827] disabled:opacity-60 transition-colors shadow-sm';
const btnSecondary =
  'px-4 py-2 rounded-lg border border-[#E5E7EB] text-[#111827] text-xs font-medium hover:border-[#3156A6] hover:text-[#3156A6] bg-white transition-colors';

function parseOptCoord(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const num = Number(trimmed);
  return Number.isFinite(num) ? num : null;
}

/* ==================== PROJECTS MODULE ==================== */
export const AdminProjectsModule: React.FC = () => {
  const { projects, locations, subLocations, pollingCentres, user, isEditor, refreshData, logAudit, locationNameBySlug } = usePortal();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; title: string } | null>(null);

  const [form, setForm] = useState({
    refNumber: '',
    title: '',
    description: '',
    category: PROJECT_CATEGORIES[0],
    locationSlug: 'mecheo',
    subLocationSlug: '',
    pollingCentreId: '',
    lat: '',
    lng: '',
    coordinatesVerified: false,
    startDate: '',
    completionDate: '',
    status: 'proposed' as ProjectStatus,
    ownershipType: 'future_proposal' as OwnershipType,
    responsibleOrg: '',
    myRole: '',
    verifiedCost: '',
    fundingSource: '',
    beneficiaryInfo: '',
    coverImageUrl: '',
    beforeUrls: '',
    duringUrls: '',
    afterUrls: '',
    documentUrls: '',
    isPublished: true,
  });

  // Progress update sub-form
  const [updProjectId, setUpdProjectId] = useState<string | null>(null);
  const [updTitle, setUpdTitle] = useState('');
  const [updSummary, setUpdSummary] = useState('');
  const [updStatus, setUpdStatus] = useState<ProjectStatus>('ongoing');
  const [updDate, setUpdDate] = useState(new Date().toISOString().slice(0, 10));

  const openNew = () => {
    setEditingId(null);
    setForm({
      refNumber: `ESW-${new Date().getFullYear()}-${String(projects.length + 1).padStart(3, '0')}`,
      title: '',
      description: '',
      category: PROJECT_CATEGORIES[0],
      locationSlug: locations[0]?.slug || 'mecheo',
      subLocationSlug: '',
      pollingCentreId: '',
      lat: '',
      lng: '',
      coordinatesVerified: false,
      startDate: '',
      completionDate: '',
      status: 'proposed',
      ownershipType: 'future_proposal',
      responsibleOrg: '',
      myRole: '',
      verifiedCost: '',
      fundingSource: '',
      beneficiaryInfo: '',
      coverImageUrl: '',
      beforeUrls: '',
      duringUrls: '',
      afterUrls: '',
      documentUrls: '',
      isPublished: true,
    });
    setShowForm(true);
    setErr(null);
    setMsg(null);
  };

  const openEdit = (p: ProjectRecord) => {
    setEditingId(p.id);
    setForm({
      refNumber: p.refNumber,
      title: p.title,
      description: p.description,
      category: p.category,
      locationSlug: p.locationSlug,
      subLocationSlug: p.subLocationSlug || '',
      pollingCentreId: p.pollingCentreId || '',
      lat: p.lat !== null && p.lat !== undefined ? String(p.lat) : '',
      lng: p.lng !== null && p.lng !== undefined ? String(p.lng) : '',
      coordinatesVerified: Boolean(p.coordinatesVerified),
      startDate: p.startDate || '',
      completionDate: p.completionDate || '',
      status: p.status,
      ownershipType: p.ownershipType,
      responsibleOrg: p.responsibleOrg || '',
      myRole: p.myRole || '',
      verifiedCost: p.verifiedCost || '',
      fundingSource: p.fundingSource || '',
      beneficiaryInfo: p.beneficiaryInfo || '',
      coverImageUrl: p.coverImageUrl || '',
      beforeUrls: (p.beforeImageUrls || []).join('\n'),
      duringUrls: (p.duringImageUrls || []).join('\n'),
      afterUrls: (p.afterImageUrls || []).join('\n'),
      documentUrls: (p.documentUrls || []).join('\n'),
      isPublished: p.isPublished,
    });
    setShowForm(true);
    setErr(null);
    setMsg(null);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !isEditor) return;
    setBusy(true);
    setErr(null);
    setMsg(null);
    const id = editingId || makeDocId('proj');
    const existing = editingId ? projects.find((p) => p.id === editingId) : undefined;
    const now = new Date().toISOString();

    const payload = {
      refNumber: form.refNumber.trim().slice(0, 60),
      title: form.title.trim().slice(0, 200),
      slug: slugify(form.title) || id,
      description: form.description.trim().slice(0, 6000),
      category: form.category,
      locationSlug: form.locationSlug,
      subLocationSlug: form.subLocationSlug,
      pollingCentreId: form.pollingCentreId,
      coordinatesVerified: form.coordinatesVerified,
      lat: parseOptCoord(form.lat),
      lng: parseOptCoord(form.lng),
      startDate: form.startDate,
      completionDate: form.completionDate,
      status: form.status,
      ownershipType: form.ownershipType,
      responsibleOrg: form.responsibleOrg.trim().slice(0, 160),
      myRole: form.myRole.trim().slice(0, 400),
      verifiedCost: form.verifiedCost.trim().slice(0, 80),
      fundingSource: form.fundingSource.trim().slice(0, 160),
      beneficiaryInfo: form.beneficiaryInfo.trim().slice(0, 400),
      coverImageUrl: safeUrl(form.coverImageUrl),
      beforeImageUrls: parseCsvLineList(form.beforeUrls).map(safeUrl).filter(Boolean).slice(0, 10),
      duringImageUrls: parseCsvLineList(form.duringUrls).map(safeUrl).filter(Boolean).slice(0, 10),
      afterImageUrls: parseCsvLineList(form.afterUrls).map(safeUrl).filter(Boolean).slice(0, 10),
      documentUrls: parseCsvLineList(form.documentUrls).map(safeUrl).filter(Boolean).slice(0, 10),
      isPublished: form.isPublished,
      authorId: existing?.authorId || user.uid,
      createdAt: existing?.createdAt || now,
      updatedAt: now,
    };

    try {
      await setDoc(doc(db, 'projects', id), payload);
      await logAudit(editingId ? 'update' : 'create', 'project', id, `${editingId ? 'Updated' : 'Created'} project: ${payload.title}`);
      await refreshData();
      setMsg('Project saved to Firestore.');
      setShowForm(false);
    } catch (error) {
      setErr(formatFirebaseError(error, 'saving the project'));
    } finally {
      setBusy(false);
    }
  };

  const confirmDelete = async () => {
    if (!isEditor || !deleteTarget) return;
    const { id, title } = deleteTarget;
    setDeleteTarget(null);
    setBusy(true);
    setErr(null);
    setMsg(null);
    try {
      await deleteDoc(doc(db, 'projects', id));
      await logAudit('delete', 'project', id, `Deleted project: ${title}`);
      await refreshData();
      setMsg('Project deleted.');
    } catch (error) {
      setErr(formatFirebaseError(error, 'deleting the project'));
    } finally {
      setBusy(false);
    }
  };

  const handleAddUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !updProjectId || !isEditor) return;
    setBusy(true);
    setErr(null);
    setMsg(null);
    const updId = makeDocId('pupd');
    try {
      await setDoc(doc(db, 'projectUpdates', updId), {
        projectId: updProjectId,
        title: updTitle.trim().slice(0, 160),
        summary: updSummary.trim().slice(0, 2000),
        status: updStatus,
        updateDate: updDate,
        authorId: user.uid,
        createdAt: new Date().toISOString(),
      });
      await logAudit('create', 'projectUpdate', updId, `Added progress update to ${updProjectId}`);
      await refreshData();
      setUpdProjectId(null);
      setUpdTitle('');
      setUpdSummary('');
      setMsg('Progress update recorded.');
    } catch (error) {
      setErr(formatFirebaseError(error, 'saving the progress update'));
    } finally {
      setBusy(false);
    }
  };

  if (!isEditor) {
    return <p className="text-sm text-slate-600 bg-white border border-[#E5E7EB] rounded-xl shadow-sm p-6">Contributors have read-only access to Projects. Editors and Super Admins can create, update, or publish projects.</p>;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-serif-display text-3xl font-semibold text-[#111827]">Projects Management</h2>
        <button type="button" onClick={openNew} className={`${btnPrimary} inline-flex items-center gap-1.5`}>
          <Plus className="w-3.5 h-3.5" /> New Project
        </button>
      </div>

      {msg && <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-900 text-sm">{msg}</div>}
      {err && <div className="p-3 bg-red-50 border border-red-200 text-red-900 text-sm">{err}</div>}

      {showForm && (
        <form onSubmit={handleSave} className="bg-white border border-[#E5E7EB] rounded-xl shadow-sm p-6 space-y-4">
          <h3 className="font-serif-display text-2xl font-semibold text-[#111827]">
            {editingId ? 'Edit Project' : 'Create Project / Proposal'}
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div><label className={labelCls}>Reference Number *</label><input required className={inputCls} value={form.refNumber} onChange={(e) => setForm({ ...form, refNumber: e.target.value })} /></div>
            <div className="md:col-span-2"><label className={labelCls}>Project Title *</label><input required className={inputCls} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></div>
          </div>
          <div><label className={labelCls}>Description *</label><textarea required rows={3} className={inputCls} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div><label className={labelCls}>Category</label><select className={inputCls} value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>{PROJECT_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}</select></div>
            <div><label className={labelCls}>Status</label><select className={inputCls} value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as ProjectStatus })}>{(Object.keys(STATUS_LABELS) as ProjectStatus[]).map((s) => <option key={s} value={s}>{STATUS_LABELS[s]}</option>)}</select></div>
            <div><label className={labelCls}>Involvement Type</label><select className={inputCls} value={form.ownershipType} onChange={(e) => setForm({ ...form, ownershipType: e.target.value as OwnershipType })}>{(Object.keys(OWNERSHIP_LABELS) as OwnershipType[]).map((o) => <option key={o} value={o}>{OWNERSHIP_LABELS[o]}</option>)}</select></div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div><label className={labelCls}>Location *</label><select className={inputCls} value={form.locationSlug} onChange={(e) => setForm({ ...form, locationSlug: e.target.value, subLocationSlug: '' })}>{locations.map((l) => <option key={l.id} value={l.slug}>{l.name}</option>)}</select></div>
            <div><label className={labelCls}>Sub-location</label><select className={inputCls} value={form.subLocationSlug} onChange={(e) => setForm({ ...form, subLocationSlug: e.target.value })}><option value="">None</option>{subLocations.filter((s) => s.locationSlug === form.locationSlug).map((s) => <option key={s.id} value={s.slug}>{s.name}</option>)}</select></div>
            <div><label className={labelCls}>Polling Centre</label><select className={inputCls} value={form.pollingCentreId} onChange={(e) => setForm({ ...form, pollingCentreId: e.target.value })}><option value="">None</option>{pollingCentres.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div><label className={labelCls}>Latitude</label><input className={inputCls} placeholder="-0.71" value={form.lat} onChange={(e) => setForm({ ...form, lat: e.target.value })} /></div>
            <div><label className={labelCls}>Longitude</label><input className={inputCls} placeholder="35.02" value={form.lng} onChange={(e) => setForm({ ...form, lng: e.target.value })} /></div>
            <div><label className={labelCls}>Start Date</label><input type="date" className={inputCls} value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })} /></div>
            <div><label className={labelCls}>Completion Date</label><input type="date" className={inputCls} value={form.completionDate} onChange={(e) => setForm({ ...form, completionDate: e.target.value })} /></div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div><label className={labelCls}>Responsible Organization</label><input className={inputCls} value={form.responsibleOrg} onChange={(e) => setForm({ ...form, responsibleOrg: e.target.value })} /></div>
            <div><label className={labelCls}>My Role / Involvement</label><input className={inputCls} value={form.myRole} onChange={(e) => setForm({ ...form, myRole: e.target.value })} /></div>
            <div><label className={labelCls}>Verified Cost (leave blank if unverified)</label><input className={inputCls} value={form.verifiedCost} onChange={(e) => setForm({ ...form, verifiedCost: e.target.value })} /></div>
            <div><label className={labelCls}>Funding Source</label><input className={inputCls} value={form.fundingSource} onChange={(e) => setForm({ ...form, fundingSource: e.target.value })} /></div>
          </div>
          <div><label className={labelCls}>Beneficiary Info (verified only)</label><input className={inputCls} value={form.beneficiaryInfo} onChange={(e) => setForm({ ...form, beneficiaryInfo: e.target.value })} /></div>
          <MediaUploadInput
            label="Cover Image"
            value={form.coverImageUrl}
            onChange={(url) => setForm({ ...form, coverImageUrl: url })}
            folder="images"
            showPresets
            maxMb={10}
          />
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div><label className={labelCls}>Before Photo URLs (one per line)</label><textarea rows={2} className={inputCls} value={form.beforeUrls} onChange={(e) => setForm({ ...form, beforeUrls: e.target.value })} /></div>
            <div><label className={labelCls}>During Photo URLs (one per line)</label><textarea rows={2} className={inputCls} value={form.duringUrls} onChange={(e) => setForm({ ...form, duringUrls: e.target.value })} /></div>
            <div><label className={labelCls}>After Photo URLs (one per line)</label><textarea rows={2} className={inputCls} value={form.afterUrls} onChange={(e) => setForm({ ...form, afterUrls: e.target.value })} /></div>
            <div><label className={labelCls}>Supporting Document URLs (one per line)</label><textarea rows={2} className={inputCls} value={form.documentUrls} onChange={(e) => setForm({ ...form, documentUrls: e.target.value })} /></div>
          </div>
          <div className="flex flex-wrap gap-6 text-sm">
            <label className="flex items-center gap-2"><input type="checkbox" checked={form.coordinatesVerified} onChange={(e) => setForm({ ...form, coordinatesVerified: e.target.checked })} /> GPS coordinates verified</label>
            <label className="flex items-center gap-2"><input type="checkbox" checked={form.isPublished} onChange={(e) => setForm({ ...form, isPublished: e.target.checked })} /> Published to public portal</label>
          </div>
          <div className="flex gap-3 pt-2">
            <button type="submit" disabled={busy} className={btnPrimary}>{busy ? 'Saving...' : 'Save Project'}</button>
            <button type="button" onClick={() => setShowForm(false)} className={btnSecondary}>Cancel</button>
          </div>
        </form>
      )}

      {updProjectId && (
        <form onSubmit={handleAddUpdate} className="bg-white border border-[#9A7B42] rounded-xl shadow-sm p-5 space-y-3">
          <h3 className="font-semibold text-sm text-[#111827]">Add Progress Update</h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <input required placeholder="Update headline" className={inputCls} value={updTitle} onChange={(e) => setUpdTitle(e.target.value)} />
            <select className={inputCls} value={updStatus} onChange={(e) => setUpdStatus(e.target.value as ProjectStatus)}>{(Object.keys(STATUS_LABELS) as ProjectStatus[]).map((s) => <option key={s} value={s}>{STATUS_LABELS[s]}</option>)}</select>
            <input type="date" required className={inputCls} value={updDate} onChange={(e) => setUpdDate(e.target.value)} />
          </div>
          <textarea required rows={2} placeholder="Progress summary..." className={inputCls} value={updSummary} onChange={(e) => setUpdSummary(e.target.value)} />
          <div className="flex gap-2">
            <button type="submit" className={btnPrimary}>Save Update</button>
            <button type="button" onClick={() => setUpdProjectId(null)} className={btnSecondary}>Cancel</button>
          </div>
        </form>
      )}

      <div className="bg-white border border-[#E5E7EB] rounded-xl shadow-sm overflow-x-auto">
        <table className="w-full text-left border-collapse text-sm">
          <thead>
            <tr className="border-b border-[#E5E7EB] bg-[#F1F2F4] text-xs uppercase tracking-wider text-slate-500">
              <th className="py-3 px-4">Ref</th>
              <th className="py-3 px-4">Title</th>
              <th className="py-3 px-4">Location</th>
              <th className="py-3 px-4">Status</th>
              <th className="py-3 px-4">Visibility</th>
              <th className="py-3 px-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E5E7EB]">
            {projects.map((p) => (
              <tr key={p.id}>
                <td className="py-3 px-4 font-mono-data text-xs">{p.refNumber}</td>
                <td className="py-3 px-4 font-medium text-[#111827]">{p.title}</td>
                <td className="py-3 px-4 text-slate-600">{locationNameBySlug(p.locationSlug)}</td>
                <td className="py-3 px-4 text-slate-600">{STATUS_LABELS[p.status]}</td>
                <td className="py-3 px-4 text-xs text-slate-600">{p.isPublished ? 'Published' : 'Draft'}</td>
                <td className="py-3 px-4 text-right whitespace-nowrap space-x-2">
                  <button type="button" onClick={() => setUpdProjectId(p.id)} className="text-xs text-[#9A7B42] font-medium hover:underline">+ Update</button>
                  <button type="button" onClick={() => openEdit(p)} className="p-1.5 text-slate-600 hover:text-[#111827]" aria-label="Edit"><Pencil className="w-4 h-4 inline" /></button>
                  <button type="button" onClick={() => setDeleteTarget({ id: p.id, title: p.title })} className="p-1.5 text-red-600 hover:text-red-800" aria-label="Delete"><Trash2 className="w-4 h-4 inline" /></button>
                </td>
              </tr>
            ))}
            {projects.length === 0 && (
              <tr><td colSpan={6} className="py-8 text-center text-slate-500">No projects recorded yet. Click "New Project" to add one.</td></tr>
            )}
          </tbody>
        </table>
      </div>
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Project"
        description={deleteTarget ? `Permanently delete project "${deleteTarget.title}"?` : ''}
        confirmLabel="Delete Project"
        destructive
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => void confirmDelete()}
      />
    </div>
  );
};

/* ==================== NEWS MODULE ==================== */
export const AdminNewsModule: React.FC = () => {
  const { newsArticles, locations, user, isEditor, refreshData, logAudit, locationNameBySlug } = usePortal();
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; title: string } | null>(null);

  const [form, setForm] = useState({
    title: '',
    summary: '',
    content: '',
    category: NEWS_CATEGORIES[0],
    primaryLocationSlug: 'mecheo',
    tags: '',
    coverImageUrl: '',
    coverCaption: '',
    galleryUrls: '',
    videoUrl: '',
    seoTitle: '',
    seoDescription: '',
    status: 'draft' as NewsStatus,
    isFeatured: false,
    publishedAt: new Date().toISOString().slice(0, 10),
    lat: '',
    lng: '',
  });

  const openNew = () => {
    setEditingId(null);
    setForm({
      title: '', summary: '', content: '', category: NEWS_CATEGORIES[0],
      primaryLocationSlug: locations[0]?.slug || 'mecheo', tags: '', coverImageUrl: '',
      coverCaption: '', galleryUrls: '', videoUrl: '', seoTitle: '', seoDescription: '',
      status: isEditor ? 'published' : 'draft', isFeatured: false,
      publishedAt: new Date().toISOString().slice(0, 10), lat: '', lng: '',
    });
    setShowForm(true);
    setErr(null); setMsg(null);
  };

  const openEdit = (n: NewsArticleRecord) => {
    setEditingId(n.id);
    setForm({
      title: n.title, summary: n.summary, content: n.content, category: n.category,
      primaryLocationSlug: n.primaryLocationSlug, tags: (n.tags || []).join(', '),
      coverImageUrl: n.coverImageUrl || '', coverCaption: n.coverCaption || '',
      galleryUrls: (n.galleryImageUrls || []).join('\n'), videoUrl: n.videoUrl || '',
      seoTitle: n.seoTitle || '', seoDescription: n.seoDescription || '',
      status: n.status, isFeatured: n.isFeatured,
      publishedAt: (n.publishedAt || n.createdAt).slice(0, 10),
      lat: n.lat !== null && n.lat !== undefined ? String(n.lat) : '',
      lng: n.lng !== null && n.lng !== undefined ? String(n.lng) : '',
    });
    setShowForm(true);
    setErr(null); setMsg(null);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setErr(null); setMsg(null);
    const id = editingId || makeDocId('news');
    const existing = editingId ? newsArticles.find((n) => n.id === editingId) : undefined;
    const now = new Date().toISOString();
    const safeStatus: NewsStatus = isEditor ? form.status : 'draft';
    const payload = {
      title: form.title.trim().slice(0, 220),
      slug: existing?.slug || `${slugify(form.title) || id}-${id.slice(-4)}`,
      summary: form.summary.trim().slice(0, 600),
      content: form.content.trim().slice(0, 20000),
      category: form.category,
      tags: parseCsvLineList(form.tags).slice(0, 10),
      locationSlugs: [form.primaryLocationSlug],
      primaryLocationSlug: form.primaryLocationSlug,
      subLocationSlug: '',
      pollingCentreId: '',
      coordinatesVerified: false,
      lat: parseOptCoord(form.lat),
      lng: parseOptCoord(form.lng),
      coverImageUrl: safeUrl(form.coverImageUrl),
      coverCaption: form.coverCaption.trim().slice(0, 300),
      galleryImageUrls: parseCsvLineList(form.galleryUrls).map(safeUrl).filter(Boolean).slice(0, 12),
      videoUrl: safeUrl(form.videoUrl),
      seoTitle: form.seoTitle.trim().slice(0, 160),
      seoDescription: form.seoDescription.trim().slice(0, 320),
      authorId: existing?.authorId || user.uid,
      authorName: existing?.authorName || user.displayName || user.email || 'Editorial Team',
      status: safeStatus,
      isFeatured: isEditor ? form.isFeatured : false,
      publishedAt: form.publishedAt,
      createdAt: existing?.createdAt || now,
      updatedAt: now,
    };

    setBusy(true);
    try {
      await setDoc(doc(db, 'newsArticles', id), payload);
      await logAudit(editingId ? 'update' : 'create', 'news', id, `${editingId ? 'Updated' : 'Created'} article: ${payload.title} (${safeStatus})`);
      await refreshData();
      setShowForm(false);
      setMsg('Article saved.');
    } catch (error) {
      setErr(formatFirebaseError(error, 'saving the article'));
    } finally {
      setBusy(false);
    }
  };

  const confirmDelete = async () => {
    if (!isEditor || !deleteTarget) return;
    const { id, title } = deleteTarget;
    setDeleteTarget(null);
    setBusy(true);
    setErr(null);
    setMsg(null);
    try {
      await deleteDoc(doc(db, 'newsArticles', id));
      await logAudit('delete', 'news', id, `Deleted article: ${title}`);
      await refreshData();
      setMsg('Article deleted.');
    } catch (error) {
      setErr(formatFirebaseError(error, 'deleting the article'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-serif-display text-3xl font-semibold text-[#111827]">News &amp; Blog CMS</h2>
        <button type="button" onClick={openNew} className={`${btnPrimary} inline-flex items-center gap-1.5`}>
          <Plus className="w-3.5 h-3.5" /> New Article
        </button>
      </div>
      {msg && <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-900 text-sm">{msg}</div>}
      {err && <div className="p-3 bg-red-50 border border-red-200 text-red-900 text-sm">{err}</div>}

      {showForm && (
        <form onSubmit={handleSave} className="bg-white border border-[#E5E7EB] rounded-xl shadow-sm p-6 space-y-4">
          <h3 className="font-serif-display text-2xl font-semibold text-[#111827]">{editingId ? 'Edit Article' : 'Compose Article'}</h3>
          <div><label className={labelCls}>Headline *</label><input required className={inputCls} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div><label className={labelCls}>Category</label><select className={inputCls} value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>{NEWS_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}</select></div>
            <div><label className={labelCls}>Primary Location *</label><select className={inputCls} value={form.primaryLocationSlug} onChange={(e) => setForm({ ...form, primaryLocationSlug: e.target.value })}>{locations.map((l) => <option key={l.id} value={l.slug}>{l.name}</option>)}</select></div>
            <div>
              <label className={labelCls}>Publication Status</label>
              <select className={inputCls} disabled={!isEditor} value={isEditor ? form.status : 'draft'} onChange={(e) => setForm({ ...form, status: e.target.value as NewsStatus })}>
                <option value="draft">Draft</option>
                <option value="scheduled">Scheduled</option>
                <option value="published">Published</option>
              </select>
            </div>
          </div>
          <div><label className={labelCls}>Summary *</label><textarea required rows={2} className={inputCls} value={form.summary} onChange={(e) => setForm({ ...form, summary: e.target.value })} /></div>
          <div><label className={labelCls}>Full Article Content *</label><textarea required rows={7} className={inputCls} value={form.content} onChange={(e) => setForm({ ...form, content: e.target.value })} /></div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <MediaUploadInput
              label="Cover Image"
              value={form.coverImageUrl}
              onChange={(url) => setForm({ ...form, coverImageUrl: url })}
              folder="images"
              showPresets
              maxMb={10}
            />
            <div><label className={labelCls}>Cover Caption</label><input className={inputCls} value={form.coverCaption} onChange={(e) => setForm({ ...form, coverCaption: e.target.value })} /></div>
            <div><label className={labelCls}>Tags (comma-separated, max 10)</label><input className={inputCls} value={form.tags} onChange={(e) => setForm({ ...form, tags: e.target.value })} /></div>
            <div><label className={labelCls}>Video Embed URL (YouTube/Vimeo)</label><input className={inputCls} value={form.videoUrl} onChange={(e) => setForm({ ...form, videoUrl: e.target.value })} /></div>
            <div><label className={labelCls}>Publication Date</label><input type="date" className={inputCls} value={form.publishedAt} onChange={(e) => setForm({ ...form, publishedAt: e.target.value })} /></div>
            <div><label className={labelCls}>Gallery Photo URLs (one per line)</label><textarea rows={1} className={inputCls} value={form.galleryUrls} onChange={(e) => setForm({ ...form, galleryUrls: e.target.value })} /></div>
            <div><label className={labelCls}>SEO Title</label><input className={inputCls} value={form.seoTitle} onChange={(e) => setForm({ ...form, seoTitle: e.target.value })} /></div>
            <div><label className={labelCls}>SEO Description</label><input className={inputCls} value={form.seoDescription} onChange={(e) => setForm({ ...form, seoDescription: e.target.value })} /></div>
          </div>
          {isEditor && (
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form.isFeatured} onChange={(e) => setForm({ ...form, isFeatured: e.target.checked })} /> Feature this article</label>
          )}
          <div className="flex gap-3">
            <button type="submit" disabled={busy} className={btnPrimary}>{busy ? 'Saving...' : 'Save Article'}</button>
            <button type="button" onClick={() => setShowForm(false)} className={btnSecondary}>Cancel</button>
          </div>
        </form>
      )}

      <div className="bg-white border border-[#E5E7EB] rounded-xl shadow-sm overflow-x-auto">
        <table className="w-full text-left border-collapse text-sm">
          <thead>
            <tr className="border-b border-[#E5E7EB] bg-[#F1F2F4] text-xs uppercase tracking-wider text-slate-500">
              <th className="py-3 px-4">Headline</th>
              <th className="py-3 px-4">Location</th>
              <th className="py-3 px-4">Category</th>
              <th className="py-3 px-4">Status</th>
              <th className="py-3 px-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E5E7EB]">
            {newsArticles.map((n) => (
              <tr key={n.id}>
                <td className="py-3 px-4 font-medium text-[#111827]">{n.title}</td>
                <td className="py-3 px-4 text-slate-600">{locationNameBySlug(n.primaryLocationSlug)}</td>
                <td className="py-3 px-4 text-slate-600">{n.category}</td>
                <td className="py-3 px-4 text-xs uppercase tracking-wider text-slate-600">{n.status}</td>
                <td className="py-3 px-4 text-right whitespace-nowrap space-x-2">
                  {(isEditor || (n.authorId === user?.uid && n.status === 'draft')) && (
                    <button type="button" onClick={() => openEdit(n)} className="p-1.5 text-slate-600 hover:text-[#111827]"><Pencil className="w-4 h-4 inline" /></button>
                  )}
                  {isEditor && (
                    <button type="button" onClick={() => setDeleteTarget({ id: n.id, title: n.title })} className="p-1.5 text-red-600 hover:text-red-800"><Trash2 className="w-4 h-4 inline" /></button>
                  )}
                </td>
              </tr>
            ))}
            {newsArticles.length === 0 && (
              <tr><td colSpan={5} className="py-8 text-center text-slate-500">No news articles yet.</td></tr>
            )}
          </tbody>
        </table>
      </div>
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Article"
        description={deleteTarget ? `Permanently delete article "${deleteTarget.title}"?` : ''}
        confirmLabel="Delete Article"
        destructive
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => void confirmDelete()}
      />
    </div>
  );
};

/* ==================== ACTIVITIES MODULE ==================== */
export const AdminActivitiesModule: React.FC = () => {
  const { activities, locations, subLocations, pollingCentres, user, isEditor, refreshData, logAudit, locationNameBySlug } = usePortal();
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; title: string } | null>(null);

  const [form, setForm] = useState({
    title: '', category: ACTIVITY_CATEGORIES[0], activityDate: new Date().toISOString().slice(0, 10),
    locationSlug: 'mecheo', subLocationSlug: '', pollingCentreId: '',
    description: '', participantsSummary: '', outcomes: '', imageUrls: '', documentUrls: '',
    lat: '', lng: '', isPublished: true,
  });

  if (!isEditor) {
    return <p className="text-sm text-slate-600 bg-white border border-[#E5E7EB] rounded-xl shadow-sm p-6">Editors and Super Admins manage the Community Activities Register.</p>;
  }

  const openNew = () => {
    setEditingId(null);
    setForm({
      title: '', category: ACTIVITY_CATEGORIES[0], activityDate: new Date().toISOString().slice(0, 10),
      locationSlug: locations[0]?.slug || 'mecheo', subLocationSlug: '', pollingCentreId: '',
      description: '', participantsSummary: '', outcomes: '', imageUrls: '', documentUrls: '',
      lat: '', lng: '', isPublished: true,
    });
    setShowForm(true); setMsg(null); setErr(null);
  };

  const openEdit = (a: ActivityRecord) => {
    setEditingId(a.id);
    setForm({
      title: a.title, category: a.category, activityDate: a.activityDate,
      locationSlug: a.locationSlug, subLocationSlug: a.subLocationSlug || '',
      pollingCentreId: a.pollingCentreId || '', description: a.description,
      participantsSummary: a.participantsSummary || '', outcomes: a.outcomes || '',
      imageUrls: (a.imageUrls || []).join('\n'), documentUrls: (a.documentUrls || []).join('\n'),
      lat: a.lat !== null && a.lat !== undefined ? String(a.lat) : '',
      lng: a.lng !== null && a.lng !== undefined ? String(a.lng) : '',
      isPublished: a.isPublished,
    });
    setShowForm(true); setMsg(null); setErr(null);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setBusy(true);
    setErr(null);
    setMsg(null);
    const id = editingId || makeDocId('act');
    const existing = editingId ? activities.find((a) => a.id === editingId) : undefined;
    const now = new Date().toISOString();
    try {
      await setDoc(doc(db, 'activities', id), {
        title: form.title.trim().slice(0, 200),
        category: form.category,
        activityDate: form.activityDate,
        locationSlug: form.locationSlug,
        subLocationSlug: form.subLocationSlug,
        pollingCentreId: form.pollingCentreId,
        coordinatesVerified: false,
        lat: parseOptCoord(form.lat),
        lng: parseOptCoord(form.lng),
        description: form.description.trim().slice(0, 4000),
        participantsSummary: form.participantsSummary.trim().slice(0, 300),
        outcomes: form.outcomes.trim().slice(0, 2000),
        imageUrls: parseCsvLineList(form.imageUrls).map(safeUrl).filter(Boolean).slice(0, 12),
        documentUrls: parseCsvLineList(form.documentUrls).map(safeUrl).filter(Boolean).slice(0, 10),
        isPublished: form.isPublished,
        authorId: existing?.authorId || user.uid,
        createdAt: existing?.createdAt || now,
        updatedAt: now,
      });
      await logAudit(editingId ? 'update' : 'create', 'activity', id, `Saved activity: ${form.title}`);
      await refreshData();
      setShowForm(false);
      setMsg('Community activity saved to Firestore.');
    } catch (error) {
      setErr(formatFirebaseError(error, 'saving the activity'));
    } finally {
      setBusy(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    const { id, title } = deleteTarget;
    setDeleteTarget(null);
    setBusy(true);
    setErr(null);
    setMsg(null);
    try {
      await deleteDoc(doc(db, 'activities', id));
      await logAudit('delete', 'activity', id, `Deleted activity: ${title}`);
      await refreshData();
      setMsg('Activity deleted.');
    } catch (error) {
      setErr(formatFirebaseError(error, 'deleting the activity'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-serif-display text-3xl font-semibold text-[#111827]">Community Activities</h2>
        <button type="button" onClick={openNew} className={`${btnPrimary} inline-flex items-center gap-1.5`}><Plus className="w-3.5 h-3.5" /> Log Activity</button>
      </div>
      {msg && <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-900 text-sm">{msg}</div>}
      {err && <div className="p-3 bg-red-50 border border-red-200 text-red-900 text-sm">{err}</div>}
      {showForm && (
        <form onSubmit={handleSave} className="bg-white border border-[#E5E7EB] rounded-xl shadow-sm p-6 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="md:col-span-2"><label className={labelCls}>Title *</label><input required className={inputCls} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></div>
            <div><label className={labelCls}>Date *</label><input type="date" required className={inputCls} value={form.activityDate} onChange={(e) => setForm({ ...form, activityDate: e.target.value })} /></div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div><label className={labelCls}>Category</label><select className={inputCls} value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>{ACTIVITY_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}</select></div>
            <div><label className={labelCls}>Location</label><select className={inputCls} value={form.locationSlug} onChange={(e) => setForm({ ...form, locationSlug: e.target.value, subLocationSlug: '' })}>{locations.map((l) => <option key={l.id} value={l.slug}>{l.name}</option>)}</select></div>
            <div><label className={labelCls}>Sub-location</label><select className={inputCls} value={form.subLocationSlug} onChange={(e) => setForm({ ...form, subLocationSlug: e.target.value })}><option value="">None</option>{subLocations.filter((s) => s.locationSlug === form.locationSlug).map((s) => <option key={s.id} value={s.slug}>{s.name}</option>)}</select></div>
            <div><label className={labelCls}>Polling Centre</label><select className={inputCls} value={form.pollingCentreId} onChange={(e) => setForm({ ...form, pollingCentreId: e.target.value })}><option value="">None</option>{pollingCentres.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></div>
          </div>
          <div><label className={labelCls}>Description *</label><textarea required rows={3} className={inputCls} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div><label className={labelCls}>Participants Summary</label><input className={inputCls} value={form.participantsSummary} onChange={(e) => setForm({ ...form, participantsSummary: e.target.value })} /></div>
            <div><label className={labelCls}>Outcomes</label><input className={inputCls} value={form.outcomes} onChange={(e) => setForm({ ...form, outcomes: e.target.value })} /></div>
            <div><label className={labelCls}>Photo URLs (one per line)</label><textarea rows={2} className={inputCls} value={form.imageUrls} onChange={(e) => setForm({ ...form, imageUrls: e.target.value })} /></div>
            <div><label className={labelCls}>Document URLs (one per line)</label><textarea rows={2} className={inputCls} value={form.documentUrls} onChange={(e) => setForm({ ...form, documentUrls: e.target.value })} /></div>
          </div>
          <div className="grid grid-cols-2 gap-4 max-w-md">
            <div><label className={labelCls}>Latitude</label><input className={inputCls} value={form.lat} onChange={(e) => setForm({ ...form, lat: e.target.value })} /></div>
            <div><label className={labelCls}>Longitude</label><input className={inputCls} value={form.lng} onChange={(e) => setForm({ ...form, lng: e.target.value })} /></div>
          </div>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form.isPublished} onChange={(e) => setForm({ ...form, isPublished: e.target.checked })} /> Published</label>
          <div className="flex gap-3"><button type="submit" disabled={busy} className={btnPrimary}>{busy ? 'Saving...' : 'Save Activity'}</button><button type="button" onClick={() => setShowForm(false)} className={btnSecondary}>Cancel</button></div>
        </form>
      )}
      <div className="bg-white border border-[#E5E7EB] rounded-xl shadow-sm overflow-x-auto">
        <table className="w-full text-left border-collapse text-sm">
          <thead><tr className="border-b border-[#E5E7EB] bg-[#F1F2F4] text-xs uppercase tracking-wider text-slate-500"><th className="py-3 px-4">Date</th><th className="py-3 px-4">Title</th><th className="py-3 px-4">Category</th><th className="py-3 px-4">Location</th><th className="py-3 px-4 text-right">Actions</th></tr></thead>
          <tbody className="divide-y divide-[#E5E7EB]">
            {activities.map((a) => (
              <tr key={a.id}>
                <td className="py-3 px-4 font-mono-data text-xs">{a.activityDate}</td>
                <td className="py-3 px-4 font-medium text-[#111827]">{a.title}</td>
                <td className="py-3 px-4 text-slate-600">{a.category}</td>
                <td className="py-3 px-4 text-slate-600">{locationNameBySlug(a.locationSlug)}</td>
                <td className="py-3 px-4 text-right whitespace-nowrap space-x-2">
                  <button type="button" onClick={() => openEdit(a)} className="p-1.5 text-slate-600 hover:text-[#111827]"><Pencil className="w-4 h-4 inline" /></button>
                  <button type="button" onClick={() => setDeleteTarget({ id: a.id, title: a.title })} className="p-1.5 text-red-600 hover:text-red-800"><Trash2 className="w-4 h-4 inline" /></button>
                </td>
              </tr>
            ))}
            {activities.length === 0 && <tr><td colSpan={5} className="py-8 text-center text-slate-500">No activities logged yet.</td></tr>}
          </tbody>
        </table>
      </div>
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Activity"
        description={deleteTarget ? `Permanently delete activity "${deleteTarget.title}"?` : ''}
        confirmLabel="Delete Activity"
        destructive
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => void confirmDelete()}
      />
    </div>
  );
};

/* ==================== GEOGRAPHY MODULES ==================== */
export const AdminLocationsModule: React.FC = () => {
  const { locations, isSuperAdmin, refreshData, logAudit } = usePortal();
  const [editing, setEditing] = useState<LocationRecord | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  if (!isSuperAdmin) return <p className="text-sm text-slate-600 bg-white border border-[#E5E7EB] rounded-xl shadow-sm p-6">Only Super Admin can modify administrative Locations.</p>;

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    const cleanName = editing.name.trim();
    const cleanSlug = slugify(editing.slug || cleanName);
    if (!cleanName || !cleanSlug) {
      setErr('Location name and a valid URL slug are required.');
      return;
    }
    setBusy(true);
    setErr(null);
    setMsg(null);
    const id = editing.id || makeDocId('loc');
    const now = new Date().toISOString();
    try {
      await setDoc(doc(db, 'locations', id), {
        name: cleanName.slice(0, 120),
        slug: cleanSlug.slice(0, 80),
        wardName: 'Esise Ward',
        constituency: 'Borabu Constituency',
        county: 'Nyamira County',
        description: (editing.description || '').slice(0, 2000),
        imageUrl: safeUrl(editing.imageUrl),
        verified: editing.verified,
        lat: editing.lat ?? null,
        lng: editing.lng ?? null,
        order: Number(editing.order) || 1,
        createdAt: editing.createdAt || now,
        updatedAt: now,
      });
      await logAudit('save', 'location', id, `Saved location ${cleanName}`);
      await refreshData();
      setEditing(null);
      setMsg('Location saved to Firestore.');
    } catch (error) {
      setErr(formatFirebaseError(error, 'saving the location'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="font-serif-display text-3xl font-semibold text-[#111827]">Locations</h2>
        <button type="button" onClick={() => { setErr(null); setMsg(null); setEditing({ id: '', name: '', slug: '', wardName: 'Esise Ward', constituency: 'Borabu Constituency', county: 'Nyamira County', description: '', imageUrl: '', verified: false, lat: null, lng: null, order: locations.length + 1, createdAt: '', updatedAt: '' }); }} className={btnPrimary}>+ Add Location</button>
      </div>
      {msg && <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-900 text-sm">{msg}</div>}
      {err && <div className="p-3 bg-red-50 border border-red-200 text-red-900 text-sm">{err}</div>}
      {editing && (
        <form onSubmit={save} className="bg-white border border-[#E5E7EB] rounded-xl shadow-sm p-6 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div><label className={labelCls}>Name *</label><input required className={inputCls} value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} /></div>
            <div><label className={labelCls}>Slug *</label><input required className={inputCls} value={editing.slug} onChange={(e) => setEditing({ ...editing, slug: slugify(e.target.value) })} /></div>
            <div><label className={labelCls}>Order</label><input type="number" className={inputCls} value={editing.order} onChange={(e) => setEditing({ ...editing, order: Number(e.target.value) })} /></div>
          </div>
          <div><label className={labelCls}>Description</label><textarea rows={2} className={inputCls} value={editing.description || ''} onChange={(e) => setEditing({ ...editing, description: e.target.value })} /></div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div><label className={labelCls}>Latitude</label><input className={inputCls} value={editing.lat ?? ''} onChange={(e) => setEditing({ ...editing, lat: parseOptCoord(e.target.value) })} /></div>
            <div><label className={labelCls}>Longitude</label><input className={inputCls} value={editing.lng ?? ''} onChange={(e) => setEditing({ ...editing, lng: parseOptCoord(e.target.value) })} /></div>
          </div>
          <MediaUploadInput
            label="Location Photograph"
            value={editing.imageUrl || ''}
            onChange={(url) => setEditing({ ...editing, imageUrl: url })}
            folder="images"
            showPresets
            maxMb={10}
          />
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={editing.verified} onChange={(e) => setEditing({ ...editing, verified: e.target.checked })} /> Verified administrative record</label>
          <div className="flex gap-2"><button type="submit" disabled={busy} className={btnPrimary}>{busy ? 'Saving...' : 'Save Location'}</button><button type="button" onClick={() => setEditing(null)} className={btnSecondary}>Cancel</button></div>
        </form>
      )}
      <div className="bg-white border border-[#E5E7EB] rounded-xl shadow-sm overflow-x-auto">
        <table className="w-full text-left border-collapse text-sm">
          <thead><tr className="border-b border-[#E5E7EB] bg-[#F1F2F4] text-xs uppercase tracking-wider text-slate-500"><th className="py-3 px-4">Location</th><th className="py-3 px-4">Slug</th><th className="py-3 px-4">Coordinates</th><th className="py-3 px-4">Verified</th><th className="py-3 px-4 text-right">Edit</th></tr></thead>
          <tbody className="divide-y divide-[#E5E7EB]">
            {locations.map((loc) => (
              <tr key={loc.id}>
                <td className="py-3 px-4 font-medium text-[#111827]">{loc.name}</td>
                <td className="py-3 px-4 font-mono-data text-xs">{loc.slug}</td>
                <td className="py-3 px-4 text-xs text-slate-600">{typeof loc.lat === 'number' && typeof loc.lng === 'number' ? `${loc.lat}, ${loc.lng}` : 'Pending'}</td>
                <td className="py-3 px-4 text-xs">{loc.verified ? 'Yes' : 'Preliminary'}</td>
                <td className="py-3 px-4 text-right"><button type="button" onClick={() => { setErr(null); setMsg(null); setEditing(loc); }} className="p-1.5 text-slate-600 hover:text-[#111827]"><Pencil className="w-4 h-4 inline" /></button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export const AdminSubLocationsModule: React.FC = () => {
  const { subLocations, locations, isSuperAdmin, refreshData, logAudit, locationNameBySlug } = usePortal();
  const [editing, setEditing] = useState<SubLocationRecord | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  if (!isSuperAdmin) return <p className="text-sm text-slate-600 bg-white border border-[#E5E7EB] rounded-xl shadow-sm p-6">Only Super Admin can manage Sub-locations.</p>;

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    const parent = locations.find((l) => l.slug === editing.locationSlug) || locations[0];
    if (!parent) {
      setErr('Add or import at least one parent Location before creating a sub-location.');
      return;
    }
    const cleanName = editing.name.trim();
    const cleanSlug = slugify(editing.slug || cleanName);
    if (!cleanName || !cleanSlug) {
      setErr('Sub-location name and a valid slug are required.');
      return;
    }
    setBusy(true);
    setErr(null);
    setMsg(null);
    const id = editing.id || makeDocId('sub');
    const now = new Date().toISOString();
    try {
      await setDoc(doc(db, 'subLocations', id), {
        name: cleanName.slice(0, 120),
        slug: cleanSlug.slice(0, 80),
        locationId: parent.id,
        locationSlug: parent.slug,
        description: (editing.description || '').slice(0, 2000),
        verified: editing.verified,
        lat: editing.lat ?? null,
        lng: editing.lng ?? null,
        createdAt: editing.createdAt || now,
        updatedAt: now,
      });
      await logAudit('save', 'subLocation', id, `Saved sub-location ${cleanName}`);
      await refreshData();
      setEditing(null);
      setMsg('Sub-location saved to Firestore.');
    } catch (error) {
      setErr(formatFirebaseError(error, 'saving the sub-location'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="font-serif-display text-3xl font-semibold text-[#111827]">Sub-locations</h2>
        <button type="button" onClick={() => { setErr(null); setMsg(null); setEditing({ id: '', name: '', slug: '', locationId: locations[0]?.id || 'loc-mecheo', locationSlug: locations[0]?.slug || 'mecheo', description: '', verified: false, lat: null, lng: null, createdAt: '', updatedAt: '' }); }} className={btnPrimary}>+ Add Sub-location</button>
      </div>
      {msg && <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-900 text-sm">{msg}</div>}
      {err && <div className="p-3 bg-red-50 border border-red-200 text-red-900 text-sm">{err}</div>}
      {editing && (
        <form onSubmit={save} className="bg-white border border-[#E5E7EB] rounded-xl shadow-sm p-6 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div><label className={labelCls}>Name *</label><input required className={inputCls} value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} /></div>
            <div><label className={labelCls}>Slug *</label><input required className={inputCls} value={editing.slug} onChange={(e) => setEditing({ ...editing, slug: slugify(e.target.value) })} /></div>
            <div><label className={labelCls}>Parent Location</label><select className={inputCls} value={editing.locationSlug} onChange={(e) => setEditing({ ...editing, locationSlug: e.target.value })}>{locations.map((l) => <option key={l.id} value={l.slug}>{l.name}</option>)}</select></div>
          </div>
          <div><label className={labelCls}>Description</label><textarea rows={2} className={inputCls} value={editing.description || ''} onChange={(e) => setEditing({ ...editing, description: e.target.value })} /></div>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={editing.verified} onChange={(e) => setEditing({ ...editing, verified: e.target.checked })} /> Verified</label>
          <div className="flex gap-2"><button type="submit" disabled={busy} className={btnPrimary}>{busy ? 'Saving...' : 'Save Sub-location'}</button><button type="button" onClick={() => setEditing(null)} className={btnSecondary}>Cancel</button></div>
        </form>
      )}
      <div className="bg-white border border-[#E5E7EB] rounded-xl shadow-sm overflow-x-auto">
        <table className="w-full text-left border-collapse text-sm">
          <thead><tr className="border-b border-[#E5E7EB] bg-[#F1F2F4] text-xs uppercase tracking-wider text-slate-500"><th className="py-3 px-4">Sub-location</th><th className="py-3 px-4">Parent Location</th><th className="py-3 px-4">Verified</th><th className="py-3 px-4 text-right">Edit</th></tr></thead>
          <tbody className="divide-y divide-[#E5E7EB]">
            {subLocations.map((s) => (
              <tr key={s.id}><td className="py-3 px-4 font-medium text-[#111827]">{s.name}</td><td className="py-3 px-4 text-slate-600">{locationNameBySlug(s.locationSlug)}</td><td className="py-3 px-4 text-xs">{s.verified ? 'Yes' : 'Preliminary'}</td><td className="py-3 px-4 text-right"><button type="button" onClick={() => { setErr(null); setMsg(null); setEditing(s); }} className="p-1.5 text-slate-600 hover:text-[#111827]"><Pencil className="w-4 h-4 inline" /></button></td></tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export const AdminPollingCentresModule: React.FC = () => {
  const { pollingCentres, locations, subLocations, isSuperAdmin, refreshData, logAudit, locationNameBySlug } = usePortal();
  const [editing, setEditing] = useState<PollingCentreRecord | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  if (!isSuperAdmin) return <p className="text-sm text-slate-600 bg-white border border-[#E5E7EB] rounded-xl shadow-sm p-6">Only Super Admin can manage Polling Centres.</p>;

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setBusy(true);
    setErr(null);
    setMsg(null);
    const id = editing.id || makeDocId('pc');
    const now = new Date().toISOString();
    const loc = locations.find((l) => l.slug === editing.locationSlug);
    const sub = subLocations.find((s) => s.slug === editing.subLocationSlug);
    try {
      await setDoc(doc(db, 'pollingCentres', id), {
        name: editing.name.trim().slice(0, 160),
        code: (editing.code || '').slice(0, 40),
        locationId: loc?.id || '',
        locationSlug: editing.locationSlug || '',
        subLocationId: sub?.id || '',
        subLocationSlug: editing.subLocationSlug || '',
        centreType: editing.centreType,
        verified: editing.verified,
        coordinatesVerified: editing.coordinatesVerified,
        lat: editing.lat ?? null,
        lng: editing.lng ?? null,
        notes: (editing.notes || '').slice(0, 1000),
        createdAt: editing.createdAt || now,
        updatedAt: now,
      });
      await logAudit('save', 'pollingCentre', id, `Updated polling centre ${editing.name}`);
      await refreshData();
      setEditing(null);
      setMsg('Polling centre saved to Firestore.');
    } catch (error) {
      setErr(formatFirebaseError(error, 'saving the polling centre'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="font-serif-display text-3xl font-semibold text-[#111827]">Polling Centres ({pollingCentres.length})</h2>
        <button type="button" onClick={() => { setErr(null); setMsg(null); setEditing({ id: '', name: '', code: '', locationSlug: '', subLocationSlug: '', centreType: 'primary_school', verified: false, coordinatesVerified: false, lat: null, lng: null, notes: '', createdAt: '', updatedAt: '' }); }} className={btnPrimary}>+ Add Centre</button>
      </div>
      {msg && <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-900 text-sm">{msg}</div>}
      {err && <div className="p-3 bg-red-50 border border-red-200 text-red-900 text-sm">{err}</div>}
      {editing && (
        <form onSubmit={save} className="bg-white border border-[#E5E7EB] rounded-xl shadow-sm p-6 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="md:col-span-2"><label className={labelCls}>Centre Name *</label><input required className={inputCls} value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} /></div>
            <div><label className={labelCls}>Type</label><select className={inputCls} value={editing.centreType} onChange={(e) => setEditing({ ...editing, centreType: e.target.value as CentreType })}><option value="primary_school">Primary School</option><option value="tea_buying_centre">Tea Buying Centre</option><option value="other">Other</option></select></div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div><label className={labelCls}>Location</label><select className={inputCls} value={editing.locationSlug || ''} onChange={(e) => setEditing({ ...editing, locationSlug: e.target.value, subLocationSlug: '' })}><option value="">Unassigned</option>{locations.map((l) => <option key={l.id} value={l.slug}>{l.name}</option>)}</select></div>
            <div><label className={labelCls}>Sub-location</label><select className={inputCls} value={editing.subLocationSlug || ''} onChange={(e) => setEditing({ ...editing, subLocationSlug: e.target.value })}><option value="">Unassigned</option>{subLocations.filter((s) => !editing.locationSlug || s.locationSlug === editing.locationSlug).map((s) => <option key={s.id} value={s.slug}>{s.name}</option>)}</select></div>
            <div><label className={labelCls}>Latitude</label><input className={inputCls} value={editing.lat ?? ''} onChange={(e) => setEditing({ ...editing, lat: parseOptCoord(e.target.value) })} /></div>
            <div><label className={labelCls}>Longitude</label><input className={inputCls} value={editing.lng ?? ''} onChange={(e) => setEditing({ ...editing, lng: parseOptCoord(e.target.value) })} /></div>
          </div>
          <div className="flex gap-6 text-sm">
            <label className="flex items-center gap-2"><input type="checkbox" checked={editing.verified} onChange={(e) => setEditing({ ...editing, verified: e.target.checked })} /> Admin verified</label>
            <label className="flex items-center gap-2"><input type="checkbox" checked={editing.coordinatesVerified} onChange={(e) => setEditing({ ...editing, coordinatesVerified: e.target.checked })} /> GPS coordinates verified (shows on map)</label>
          </div>
          <div className="flex gap-2"><button type="submit" disabled={busy} className={btnPrimary}>{busy ? 'Saving...' : 'Save Centre'}</button><button type="button" onClick={() => setEditing(null)} className={btnSecondary}>Cancel</button></div>
        </form>
      )}
      <div className="bg-white border border-[#E5E7EB] rounded-xl shadow-sm overflow-x-auto">
        <table className="w-full text-left border-collapse text-sm">
          <thead><tr className="border-b border-[#E5E7EB] bg-[#F1F2F4] text-xs uppercase tracking-wider text-slate-500"><th className="py-3 px-4">Centre Name</th><th className="py-3 px-4">Location</th><th className="py-3 px-4">GPS</th><th className="py-3 px-4 text-right">Edit</th></tr></thead>
          <tbody className="divide-y divide-[#E5E7EB]">
            {pollingCentres.map((pc) => (
              <tr key={pc.id}><td className="py-3 px-4 font-medium text-[#111827]">{pc.name}</td><td className="py-3 px-4 text-slate-600">{pc.locationSlug ? locationNameBySlug(pc.locationSlug) : 'Unassigned'}</td><td className="py-3 px-4 text-xs text-slate-600">{pc.coordinatesVerified ? `${pc.lat}, ${pc.lng}` : 'Pending'}</td><td className="py-3 px-4 text-right"><button type="button" onClick={() => { setErr(null); setMsg(null); setEditing(pc); }} className="p-1.5 text-slate-600 hover:text-[#111827]"><Pencil className="w-4 h-4 inline" /></button></td></tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

/* ==================== MEDIA & REPORTS MODULES ==================== */
interface BatchPhotoQueueItem {
  localId: string;
  docId: string;
  file: File;
  previewUrl: string;
  title: string;
  locationSlug: string;
  album: string;
  caption: string;
  altText: string;
  status: 'pending' | 'uploading' | 'saving' | 'saved' | 'error';
  progress: number;
  error?: string;
  uploadedUrl?: string;
}

function defaultTitleFromFilename(name: string): string {
  return name
    .replace(/\.[^.]+$/, '')
    .replace(/[-_]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 160) || 'Esise Ward Photograph';
}

export const AdminMediaModule: React.FC<{ filterType: 'photo' | 'video' }> = ({ filterType }) => {
  const { mediaItems, locations, user, isEditor, refreshData, logAudit, locationNameBySlug } = usePortal();
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<MediaItemRecord | null>(null);
  const [form, setForm] = useState({
    title: '', caption: '', altText: '', url: '', album: '', locationSlug: 'mecheo',
    linkedEntityType: 'none' as 'none' | 'project' | 'news' | 'activity',
    linkedEntityId: '', isPublished: isEditor,
  });

  // Batch multi-photo state (used for Photo Gallery → Add Photo)
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const replaceInputRef = useRef<HTMLInputElement | null>(null);
  const previewUrlsRef = useRef<Set<string>>(new Set());
  const batchRef = useRef<BatchPhotoQueueItem[]>([]);
  const [batchItems, setBatchItems] = useState<BatchPhotoQueueItem[]>([]);
  const [batchLocationSlug, setBatchLocationSlug] = useState<string>(() => locations[0]?.slug || 'ward-wide');
  const [batchAlbum, setBatchAlbum] = useState('');
  const [batchLinkedEntityType, setBatchLinkedEntityType] = useState<'none' | 'project' | 'news' | 'activity'>('none');
  const [batchPublished, setBatchPublished] = useState<boolean>(isEditor);
  const [batchDragging, setBatchDragging] = useState(false);
  const [draggedIdx, setDraggedIdx] = useState<number | null>(null);
  const [dragOverIdx, setDragOverIdx] = useState<number | null>(null);
  const [replaceTargetId, setReplaceTargetId] = useState<string | null>(null);
  const [batchUploading, setBatchUploading] = useState(false);
  const [batchNotice, setBatchNotice] = useState<string | null>(null);

  const isMultiPhotoAddMode = filterType === 'photo' && !editingId;
  const list = mediaItems.filter((m) => m.mediaType === filterType);

  const syncBatch = (updater: (prev: BatchPhotoQueueItem[]) => BatchPhotoQueueItem[]) => {
    const next = updater(batchRef.current);
    batchRef.current = next;
    setBatchItems(next);
  };

  const revokePreview = (url: string) => {
    if (url) {
      URL.revokeObjectURL(url);
      previewUrlsRef.current.delete(url);
    }
  };

  const clearAllBatchItems = () => {
    batchRef.current.forEach((item) => revokePreview(item.previewUrl));
    batchRef.current = [];
    setBatchItems([]);
    setBatchNotice(null);
  };

  useEffect(() => {
    const urls = previewUrlsRef.current;
    return () => {
      urls.forEach((url) => URL.revokeObjectURL(url));
      urls.clear();
    };
  }, []);

  const openNew = () => {
    setEditingId(null);
    clearAllBatchItems();
    const defaultLoc = locations[0]?.slug || 'ward-wide';
    setBatchLocationSlug(defaultLoc);
    setBatchAlbum('');
    setBatchLinkedEntityType('none');
    setBatchPublished(isEditor);
    setForm({
      title: '', caption: '', altText: '', url: '', album: '',
      locationSlug: defaultLoc,
      linkedEntityType: 'none', linkedEntityId: '',
      isPublished: isEditor,
    });
    setErr(null);
    setMsg(null);
    setShowForm(true);
  };

  const openEdit = (m: MediaItemRecord) => {
    clearAllBatchItems();
    setEditingId(m.id);
    setForm({
      title: m.title,
      caption: m.caption || '',
      altText: m.altText || '',
      url: m.url,
      album: m.album || '',
      locationSlug: m.locationSlug || 'ward-wide',
      linkedEntityType: m.linkedEntityType || 'none',
      linkedEntityId: m.linkedEntityId || '',
      isPublished: m.isPublished,
    });
    setErr(null);
    setMsg(null);
    setShowForm(true);
  };

  const closeForm = () => {
    if (batchUploading) return;
    clearAllBatchItems();
    setShowForm(false);
    setEditingId(null);
  };

  const addBatchFiles = (fileList: FileList | File[]) => {
    setErr(null);
    setBatchNotice(null);
    const incoming = Array.from(fileList);
    if (incoming.length === 0) return;

    const remaining = Math.max(0, MAX_GALLERY_PHOTOS - batchRef.current.length);
    if (remaining <= 0) {
      setBatchNotice(`Maximum of ${MAX_GALLERY_PHOTOS} photos per upload batch reached.`);
      return;
    }

    const rejected: string[] = [];
    const accepted: BatchPhotoQueueItem[] = [];

    for (const file of incoming) {
      if (accepted.length >= remaining) {
        rejected.push(`"${file.name}" skipped (limit of ${MAX_GALLERY_PHOTOS} photos per batch reached).`);
        continue;
      }
      const validationErr = validateGalleryImageFile(file);
      if (validationErr) {
        rejected.push(validationErr);
        continue;
      }
      const previewUrl = URL.createObjectURL(file);
      previewUrlsRef.current.add(previewUrl);
      accepted.push({
        localId: `batch-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        docId: makeDocId('med'),
        file,
        previewUrl,
        title: defaultTitleFromFilename(file.name),
        locationSlug: '',
        album: '',
        caption: '',
        altText: '',
        status: 'pending',
        progress: 0,
      });
    }

    if (rejected.length > 0) {
      setBatchNotice(rejected.join(' '));
    }
    if (accepted.length > 0) {
      syncBatch((prev) => [...prev, ...accepted]);
    }
  };

  const handleReplaceBatchFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    const targetId = replaceTargetId;
    e.target.value = '';
    setReplaceTargetId(null);
    if (!file || !targetId) return;

    const validationErr = validateGalleryImageFile(file);
    if (validationErr) {
      setBatchNotice(validationErr);
      return;
    }

    const newPreview = URL.createObjectURL(file);
    previewUrlsRef.current.add(newPreview);
    syncBatch((prev) =>
      prev.map((item) => {
        if (item.localId !== targetId) return item;
        revokePreview(item.previewUrl);
        return {
          ...item,
          file,
          previewUrl: newPreview,
          title: item.title || defaultTitleFromFilename(file.name),
          status: 'pending',
          progress: 0,
          error: undefined,
          uploadedUrl: undefined,
        };
      })
    );
    setBatchNotice(null);
  };

  const removeBatchItem = (localId: string) => {
    const target = batchRef.current.find((i) => i.localId === localId);
    if (target) revokePreview(target.previewUrl);
    syncBatch((prev) => prev.filter((i) => i.localId !== localId));
  };

  const moveBatchItem = (fromIdx: number, toIdx: number) => {
    if (toIdx < 0 || toIdx >= batchRef.current.length || fromIdx === toIdx) return;
    syncBatch((prev) => {
      const next = [...prev];
      const [moved] = next.splice(fromIdx, 1);
      next.splice(toIdx, 0, moved);
      return next;
    });
  };

  const updateBatchField = (
    localId: string,
    field: 'title' | 'locationSlug' | 'album' | 'caption' | 'altText',
    value: string
  ) => {
    syncBatch((prev) =>
      prev.map((item) => (item.localId === localId ? { ...item, [field]: value } : item))
    );
  };

  const runBatchUpload = async (onlyFailed = false, targetLocalId?: string) => {
    if (!user || batchUploading) return;
    const targets = batchRef.current.filter((item) => {
      if (targetLocalId) return item.localId === targetLocalId && item.status !== 'saved';
      return onlyFailed ? item.status === 'error' : item.status === 'pending' || item.status === 'error';
    });
    if (targets.length === 0) {
      setBatchNotice(onlyFailed ? 'No failed uploads to retry.' : 'Select at least one photograph before uploading.');
      return;
    }

    setErr(null);
    setMsg(null);
    setBatchNotice(null);
    setBatchUploading(true);

    const baseTimeMs = Date.now();
    let savedCount = 0;
    let failedCount = 0;

    // Upload sequentially/bounded concurrency of 3 to preserve order & stay responsive
    const queue = [...targets];
    const indexById = new Map(batchRef.current.map((item, idx) => [item.localId, idx]));

    const worker = async () => {
      while (queue.length > 0) {
        const snapshot = queue.shift();
        if (!snapshot) break;
        const current = batchRef.current.find((i) => i.localId === snapshot.localId);
        if (!current || current.status === 'saved') continue;

        const itemIdx = indexById.get(current.localId) ?? 0;
        const effectiveTitle = (current.title.trim() || defaultTitleFromFilename(current.file.name)).slice(0, 160);
        const effectiveLocation = (current.locationSlug || batchLocationSlug || 'ward-wide').slice(0, 80);
        const effectiveAlbum = (current.album.trim() || batchAlbum.trim()).slice(0, 120);
        const effectiveCaption = current.caption.trim().slice(0, 500);
        const effectiveAlt = current.altText.trim().slice(0, 240);

        try {
          // Deduplication: reuse already-verified R2 URL if only Firestore save failed earlier
          let finalUrl = current.uploadedUrl || '';

          if (!finalUrl) {
            syncBatch((prev) =>
              prev.map((i) =>
                i.localId === current.localId
                  ? { ...i, status: 'uploading', progress: 5, error: undefined }
                  : i
              )
            );
            const uploaded = await uploadFileToR2({
              file: current.file,
              category: 'images',
              visibility: 'public',
              title: effectiveTitle,
              caption: effectiveCaption,
              altText: effectiveAlt,
              linkedEntityType: batchLinkedEntityType,
              linkedEntityId: '',
              saveMetadata: true,
              onStage: ({ progress }) => {
                syncBatch((prev) =>
                  prev.map((i) =>
                    i.localId === current.localId
                      ? { ...i, status: 'uploading', progress: Math.min(88, progress) }
                      : i
                  )
                );
              },
            });
            finalUrl = safeUrl(uploaded.publicUrl);
            if (!finalUrl) {
              throw new Error('Cloudflare R2 returned an invalid public media URL.');
            }
            // Cache verified URL immediately so retry never re-uploads to R2
            syncBatch((prev) =>
              prev.map((i) =>
                i.localId === current.localId
                  ? { ...i, uploadedUrl: finalUrl, progress: 92, status: 'saving' }
                  : i
              )
            );
          } else {
            syncBatch((prev) =>
              prev.map((i) =>
                i.localId === current.localId
                  ? { ...i, status: 'saving', progress: 92, error: undefined }
                  : i
              )
            );
          }

          // Idempotent write to the exact same Firestore docId generated once on selection
          await setDoc(doc(db, 'mediaItems', current.docId), {
            title: effectiveTitle,
            caption: effectiveCaption,
            altText: effectiveAlt,
            mediaType: 'photo',
            url: finalUrl,
            thumbnailUrl: '',
            album: effectiveAlbum,
            category: '',
            locationSlug: effectiveLocation,
            linkedEntityType: batchLinkedEntityType,
            linkedEntityId: '',
            isPublished: isEditor ? batchPublished : false,
            uploadedBy: user.uid,
            createdAt: new Date(baseTimeMs + itemIdx).toISOString(),
          });

          try {
            await logAudit(
              'create',
              'media',
              current.docId,
              `Added photo via batch upload: ${effectiveTitle}`
            );
          } catch {
            // Non-blocking audit log failure must not mark a saved media item as failed
          }

          syncBatch((prev) =>
            prev.map((i) =>
              i.localId === current.localId
                ? { ...i, status: 'saved', progress: 100, error: undefined }
                : i
            )
          );
          savedCount += 1;
        } catch (uploadErr) {
          failedCount += 1;
          syncBatch((prev) =>
            prev.map((i) =>
              i.localId === current.localId
                ? {
                    ...i,
                    status: 'error',
                    error: formatFirebaseError(
                      uploadErr,
                      'uploading/saving photograph to Cloudflare R2 & Firestore'
                    ),
                  }
                : i
            )
          );
        }
      }
    };

    const workers = Array.from({ length: Math.min(3, queue.length) }, () => worker());
    await Promise.all(workers);

    try {
      await refreshData();
    } catch {
      // ignore refresh hiccup; items already saved
    }

    setBatchUploading(false);

    if (failedCount === 0 && savedCount > 0) {
      setMsg(`${savedCount} ${savedCount === 1 ? 'photograph' : 'photographs'} uploaded to Cloudflare R2 and saved to the Photo Gallery Library.`);
      clearAllBatchItems();
      setShowForm(false);
    } else if (savedCount > 0 && failedCount > 0) {
      setMsg(`${savedCount} photograph${savedCount === 1 ? '' : 's'} saved to the Photo Gallery Library.`);
      setErr(`${failedCount} upload${failedCount === 1 ? '' : 's'} failed. Click "Retry Failed Uploads" to resume without creating duplicates.`);
    } else if (failedCount > 0) {
      setErr(`${failedCount} upload${failedCount === 1 ? '' : 's'} failed. Review the error messages below and click "Retry Failed Uploads".`);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setErr(null);
    setMsg(null);
    const cleanUrl = safeUrl(form.url);
    if (!cleanUrl) {
      setErr(
        filterType === 'photo'
          ? 'Please upload a photograph or provide a valid https:// or / image URL.'
          : 'Please upload a video or provide a valid https:// YouTube, Vimeo, or video URL.'
      );
      return;
    }
    setBusy(true);
    const id = editingId || makeDocId('med');
    const existing = editingId ? mediaItems.find((m) => m.id === editingId) : undefined;
    try {
      await setDoc(doc(db, 'mediaItems', id), {
        title: form.title.trim().slice(0, 160),
        caption: form.caption.trim().slice(0, 500),
        altText: form.altText.trim().slice(0, 240),
        mediaType: filterType,
        url: cleanUrl,
        thumbnailUrl: existing?.thumbnailUrl || '',
        album: form.album.trim().slice(0, 120),
        category: existing?.category || '',
        locationSlug: form.locationSlug,
        linkedEntityType: form.linkedEntityType,
        linkedEntityId: form.linkedEntityId.trim().slice(0, 128),
        ...(existing?.capturedDate ? { capturedDate: existing.capturedDate } : {}),
        isPublished: isEditor ? form.isPublished : false,
        uploadedBy: existing?.uploadedBy || user.uid,
        createdAt: existing?.createdAt || new Date().toISOString(),
      });
      await logAudit(editingId ? 'update' : 'create', 'media', id, `${editingId ? 'Updated' : 'Added'} ${filterType}: ${form.title}`);
      await refreshData();
      setShowForm(false);
      setEditingId(null);
      setMsg(`${filterType === 'photo' ? 'Photograph' : 'Video'} saved to Firestore.`);
    } catch (error) {
      setErr(formatFirebaseError(error, `saving the ${filterType}`));
    } finally {
      setBusy(false);
    }
  };

  const confirmDelete = async () => {
    if (!isEditor || !deleteTarget) return;
    const target = deleteTarget;
    setDeleteTarget(null);
    setBusy(true);
    setErr(null);
    setMsg(null);
    try {
      await deleteDoc(doc(db, 'mediaItems', target.id));
      await logAudit('delete', 'media', target.id, `Deleted ${target.mediaType}: ${target.title}`);
      await refreshData();
      setMsg('Media item deleted.');
    } catch (error) {
      setErr(formatFirebaseError(error, `deleting the ${target.mediaType}`));
    } finally {
      setBusy(false);
    }
  };

  const pendingOrErrorCount = batchItems.filter((i) => i.status === 'pending' || i.status === 'error').length;
  const failedBatchCount = batchItems.filter((i) => i.status === 'error').length;
  const savedBatchCount = batchItems.filter((i) => i.status === 'saved').length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-serif-display text-3xl font-semibold text-[#111827]">
          {filterType === 'photo' ? 'Photo Gallery Library' : 'Video Gallery Library'}
        </h2>
        <button type="button" onClick={openNew} className={btnPrimary}>
          + Add {filterType === 'photo' ? 'Photo' : 'Video'}
        </button>
      </div>
      {msg && <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-900 text-sm">{msg}</div>}
      {err && <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-900 text-sm">{err}</div>}

      {/* MULTI-PHOTO BATCH ADD FLOW (Administration → Photo Gallery → Add Photo) */}
      {showForm && isMultiPhotoAddMode && (
        <div className="bg-white border border-[#E5E7EB] rounded-xl shadow-sm p-6 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#E5E7EB] pb-3">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-serif-display text-2xl font-semibold text-[#111827]">
                  Add Photographs to Gallery
                </h3>
                <span
                  className={`inline-flex items-center rounded-md px-2.5 py-0.5 text-xs font-semibold font-mono-data ${
                    batchItems.length >= MAX_GALLERY_PHOTOS
                      ? 'bg-amber-100 text-amber-900'
                      : 'bg-[#111827]/10 text-[#111827]'
                  }`}
                >
                  {batchItems.length}/{MAX_GALLERY_PHOTOS} photos selected
                </span>
              </div>
              <p className="text-xs text-[#6B7280] mt-1">
                Select up to {MAX_GALLERY_PHOTOS} JPEG, JPG, PNG, or WebP images (max 15 MB each). Each photo uploads directly to Cloudflare R2 and is saved as its own Photo Gallery Library record.
              </p>
            </div>
            <button
              type="button"
              disabled={batchUploading}
              onClick={closeForm}
              className="text-xs font-semibold text-[#6B7280] hover:text-[#111827] disabled:opacity-50"
            >
              Cancel
            </button>
          </div>

          {/* Hidden multi-file and per-item replace inputs */}
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
            onChange={(e) => {
              if (e.target.files) addBatchFiles(e.target.files);
              e.target.value = '';
            }}
            className="hidden"
          />
          <input
            ref={replaceInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
            onChange={handleReplaceBatchFile}
            className="hidden"
          />

          {/* Shared Batch Defaults */}
          <div className="rounded-lg border border-[#E5E7EB] bg-[#F1F2F4]/70 p-4 space-y-3">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#111827]">
              Shared Batch Defaults (Optional per-photo overrides below)
            </p>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className={labelCls}>Shared Location *</label>
                <select
                  className={inputCls}
                  disabled={batchUploading}
                  value={batchLocationSlug}
                  onChange={(e) => setBatchLocationSlug(e.target.value)}
                >
                  <option value="ward-wide">Esise Ward (All)</option>
                  {locations.map((l) => (
                    <option key={l.id} value={l.slug}>{l.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className={labelCls}>Shared Album</label>
                <input
                  className={inputCls}
                  disabled={batchUploading}
                  value={batchAlbum}
                  onChange={(e) => setBatchAlbum(e.target.value)}
                  placeholder="e.g. Public Participation 2026"
                />
              </div>
              <div>
                <label className={labelCls}>Linked Content Type</label>
                <select
                  className={inputCls}
                  disabled={batchUploading}
                  value={batchLinkedEntityType}
                  onChange={(e) => setBatchLinkedEntityType(e.target.value as 'none' | 'project' | 'news' | 'activity')}
                >
                  <option value="none">None</option>
                  <option value="project">Project</option>
                  <option value="news">News</option>
                  <option value="activity">Activity</option>
                </select>
              </div>
            </div>
            {isEditor && (
              <label className="inline-flex items-center gap-2 text-xs font-medium text-[#111827]">
                <input
                  type="checkbox"
                  disabled={batchUploading}
                  checked={batchPublished}
                  onChange={(e) => setBatchPublished(e.target.checked)}
                />
                Publish uploaded photographs immediately to the public Photo Gallery
              </label>
            )}
          </div>

          {/* Drag-and-Drop Area + Prominent Select Multiple Photos Button */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              if (!batchUploading) setBatchDragging(true);
            }}
            onDragLeave={() => setBatchDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setBatchDragging(false);
              if (!batchUploading && e.dataTransfer.files?.length) {
                addBatchFiles(e.dataTransfer.files);
              }
            }}
            className={`rounded-xl border-2 border-dashed p-6 text-center transition-colors ${
              batchDragging
                ? 'border-[#3156A6] bg-[#3156A6]/5'
                : 'border-[#CBD5E1] bg-[#F1F2F4]/40 hover:border-[#3156A6]'
            }`}
          >
            <Upload className="mx-auto h-6 w-6 text-[#3156A6]" />
            <p className="mt-2 text-sm font-semibold text-[#111827]">
              Drag &amp; drop multiple photographs here
            </p>
            <p className="mt-0.5 text-xs text-[#6B7280]">
              Use Ctrl+A, Ctrl, or Shift in the file picker to select multiple photos at once. Add more anytime up to {MAX_GALLERY_PHOTOS} photos (max 15 MB each).
            </p>
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                disabled={batchUploading || batchItems.length >= MAX_GALLERY_PHOTOS}
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-2 rounded-lg bg-[#111827] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#3156A6] disabled:opacity-50 shadow-sm"
              >
                <ImagePlus className="h-4 w-4" />
                {batchItems.length > 0 ? 'Select Multiple Photos (+ Add More)' : 'Select Multiple Photos'}
              </button>
              {batchItems.length > 0 && !batchUploading && (
                <button
                  type="button"
                  onClick={clearAllBatchItems}
                  className={btnSecondary}
                >
                  Clear Selection
                </button>
              )}
            </div>
          </div>

          {batchNotice && (
            <div className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-950">
              {batchNotice}
            </div>
          )}

          {/* Selected Photos Queue with Individual Metadata, Reorder, Replace, Remove & Progress */}
          {batchItems.length > 0 && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-semibold uppercase tracking-wider text-[#111827]">
                  Selected Photographs ({batchItems.length})
                  {savedBatchCount > 0 ? ` · ${savedBatchCount} saved` : ''}
                  {failedBatchCount > 0 ? ` · ${failedBatchCount} failed` : ''}
                </p>
                <span className="text-[11px] text-[#6B7280]">
                  Drag cards or use arrows to reorder before uploading
                </span>
              </div>

              <div className="space-y-3">
                {batchItems.map((item, idx) => {
                  const locked = batchUploading || item.status === 'saved';
                  return (
                    <div
                      key={item.localId}
                      draggable={!locked}
                      onDragStart={() => setDraggedIdx(idx)}
                      onDragOver={(e) => {
                        e.preventDefault();
                        if (!locked) setDragOverIdx(idx);
                      }}
                      onDragLeave={() => setDragOverIdx(null)}
                      onDrop={(e) => {
                        e.preventDefault();
                        if (!locked && draggedIdx !== null && draggedIdx !== idx) {
                          moveBatchItem(draggedIdx, idx);
                        }
                        setDraggedIdx(null);
                        setDragOverIdx(null);
                      }}
                      onDragEnd={() => {
                        setDraggedIdx(null);
                        setDragOverIdx(null);
                      }}
                      className={`rounded-xl border p-3.5 transition-all ${
                        item.status === 'saved'
                          ? 'border-emerald-300 bg-emerald-50/40'
                          : item.status === 'error'
                            ? 'border-red-300 bg-red-50/40'
                            : dragOverIdx === idx
                              ? 'border-[#3156A6] bg-[#3156A6]/5 ring-2 ring-[#3156A6]/20'
                              : 'border-[#E5E7EB] bg-white'
                      }`}
                    >
                      <div className="grid grid-cols-1 lg:grid-cols-[160px_1fr] gap-4">
                        {/* Thumbnail + Order & File Actions */}
                        <div className="space-y-2">
                          <div className="relative aspect-[4/3] rounded-lg overflow-hidden bg-[#F1F2F4] border border-[#E5E7EB]">
                            <img
                              src={item.previewUrl}
                              alt={item.title || item.file.name}
                              className="h-full w-full object-cover"
                            />
                            <span className="absolute top-1.5 left-1.5 inline-flex items-center gap-0.5 rounded bg-[#111827]/90 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                              <GripVertical className="h-3 w-3" /> #{idx + 1}
                            </span>
                            {item.status === 'saved' && (
                              <span className="absolute top-1.5 right-1.5 inline-flex items-center gap-1 rounded bg-emerald-700 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                                <CheckCircle2 className="h-3 w-3" /> Saved
                              </span>
                            )}
                            {item.status === 'error' && (
                              <span className="absolute top-1.5 right-1.5 inline-flex items-center gap-1 rounded bg-red-700 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                                <XCircle className="h-3 w-3" /> Failed
                              </span>
                            )}
                          </div>

                          <div className="text-[10px] text-[#6B7280] font-mono-data truncate" title={item.file.name}>
                            {item.file.name} · {formatBytes(item.file.size)}
                          </div>

                          <div className="flex items-center justify-between gap-1">
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                disabled={locked || idx === 0}
                                onClick={() => moveBatchItem(idx, idx - 1)}
                                className="p-1 rounded border border-[#E5E7EB] text-[#111827] hover:border-[#3156A6] disabled:opacity-35"
                                title="Move Up"
                                aria-label={`Move photo ${idx + 1} up`}
                              >
                                <ArrowUp className="h-3 w-3" />
                              </button>
                              <button
                                type="button"
                                disabled={locked || idx === batchItems.length - 1}
                                onClick={() => moveBatchItem(idx, idx + 1)}
                                className="p-1 rounded border border-[#E5E7EB] text-[#111827] hover:border-[#3156A6] disabled:opacity-35"
                                title="Move Down"
                                aria-label={`Move photo ${idx + 1} down`}
                              >
                                <ArrowDown className="h-3 w-3" />
                              </button>
                            </div>
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                disabled={locked}
                                onClick={() => {
                                  setReplaceTargetId(item.localId);
                                  replaceInputRef.current?.click();
                                }}
                                className="inline-flex items-center gap-1 px-1.5 py-1 rounded border border-[#E5E7EB] text-[10px] font-semibold text-[#3156A6] hover:border-[#3156A6] disabled:opacity-35"
                                title="Replace image"
                              >
                                <RefreshCw className="h-2.5 w-2.5" /> Replace
                              </button>
                              <button
                                type="button"
                                disabled={batchUploading || item.status === 'saved'}
                                onClick={() => removeBatchItem(item.localId)}
                                className="p-1 rounded border border-[#E5E7EB] text-red-600 hover:bg-red-50 disabled:opacity-35"
                                title="Remove photo"
                                aria-label={`Remove photo ${idx + 1}`}
                              >
                                <Trash2 className="h-3 w-3" />
                              </button>
                            </div>
                          </div>
                        </div>

                        {/* Individual Per-Photo Metadata Fields + Progress */}
                        <div className="space-y-3">
                          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                            <div>
                              <label className={labelCls}>Title *</label>
                              <input
                                className={inputCls}
                                maxLength={160}
                                disabled={locked}
                                value={item.title}
                                onChange={(e) => updateBatchField(item.localId, 'title', e.target.value)}
                                placeholder="Photograph title"
                              />
                            </div>
                            <div>
                              <label className={labelCls}>Location (Override)</label>
                              <select
                                className={inputCls}
                                disabled={locked}
                                value={item.locationSlug}
                                onChange={(e) => updateBatchField(item.localId, 'locationSlug', e.target.value)}
                              >
                                <option value="">
                                  Use batch ({locationNameBySlug(batchLocationSlug)})
                                </option>
                                <option value="ward-wide">Esise Ward (All)</option>
                                {locations.map((l) => (
                                  <option key={l.id} value={l.slug}>{l.name}</option>
                                ))}
                              </select>
                            </div>
                            <div>
                              <label className={labelCls}>Album (Override)</label>
                              <input
                                className={inputCls}
                                maxLength={120}
                                disabled={locked}
                                value={item.album}
                                onChange={(e) => updateBatchField(item.localId, 'album', e.target.value)}
                                placeholder={batchAlbum ? `Use batch (${batchAlbum})` : 'Optional album'}
                              />
                            </div>
                          </div>
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                            <div>
                              <label className={labelCls}>Caption</label>
                              <input
                                className={inputCls}
                                maxLength={500}
                                disabled={locked}
                                value={item.caption}
                                onChange={(e) => updateBatchField(item.localId, 'caption', e.target.value)}
                                placeholder="Caption for this photograph"
                              />
                            </div>
                            <div>
                              <label className={labelCls}>Alt Text (Accessibility &amp; SEO)</label>
                              <input
                                className={inputCls}
                                maxLength={240}
                                disabled={locked}
                                value={item.altText}
                                onChange={(e) => updateBatchField(item.localId, 'altText', e.target.value)}
                                placeholder="Describe what is shown in this photo"
                              />
                            </div>
                          </div>

                          {/* Upload Progress / Status / Retry */}
                          {(item.status === 'uploading' || item.status === 'saving') && (
                            <div className="space-y-1">
                              <div className="flex items-center justify-between text-[11px] font-semibold text-[#3156A6]">
                                <span className="inline-flex items-center gap-1.5">
                                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                  {item.status === 'saving'
                                    ? 'Saving media record to Firestore...'
                                    : `Uploading to Cloudflare R2 (${item.progress}%)...`}
                                </span>
                                <span className="font-mono-data">{item.progress}%</span>
                              </div>
                              <div className="h-1.5 w-full rounded-full bg-[#E5E7EB] overflow-hidden">
                                <div
                                  className="h-full bg-[#3156A6] transition-all duration-150"
                                  style={{ width: `${Math.max(4, item.progress)}%` }}
                                />
                              </div>
                            </div>
                          )}

                          {item.status === 'saved' && (
                            <p className="text-[11px] font-semibold text-emerald-700 inline-flex items-center gap-1">
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              Uploaded to Cloudflare R2 and saved to Photo Gallery Library.
                            </p>
                          )}

                          {item.status === 'error' && (
                            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-red-200 bg-white px-3 py-2">
                              <p className="text-[11px] text-red-700 flex-1 min-w-[200px]">
                                {item.error || 'Upload failed.'}
                                {item.uploadedUrl ? ' (Image is already in R2 — retry will only save the Firestore record.)' : ''}
                              </p>
                              <button
                                type="button"
                                disabled={batchUploading}
                                onClick={() => void runBatchUpload(true, item.localId)}
                                className="inline-flex items-center gap-1 rounded bg-red-700 px-2.5 py-1 text-[10px] font-semibold text-white hover:bg-red-800 disabled:opacity-50"
                              >
                                <RotateCcw className="h-3 w-3" /> Retry
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Action Bar */}
          <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#E5E7EB]">
            <button
              type="button"
              disabled={batchUploading || pendingOrErrorCount === 0}
              onClick={() => void runBatchUpload(false)}
              className={btnPrimary}
            >
              {batchUploading
                ? 'Uploading & Saving...'
                : pendingOrErrorCount > 0
                  ? `Upload & Save ${pendingOrErrorCount} Photo${pendingOrErrorCount === 1 ? '' : 's'}`
                  : 'Upload & Save Photos'}
            </button>
            {failedBatchCount > 0 && !batchUploading && (
              <button
                type="button"
                onClick={() => void runBatchUpload(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-red-700 text-white text-xs font-semibold hover:bg-red-800 transition-colors"
              >
                <RotateCcw className="h-3.5 w-3.5" /> Retry Failed Uploads ({failedBatchCount})
              </button>
            )}
            <button
              type="button"
              disabled={batchUploading}
              onClick={closeForm}
              className={btnSecondary}
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* SINGLE-ITEM EDIT OR VIDEO FORM (Preserved) */}
      {showForm && !isMultiPhotoAddMode && (
        <form onSubmit={handleSave} className="bg-white border border-[#E5E7EB] rounded-xl shadow-sm p-6 space-y-4">
          <h3 className="font-serif-display text-2xl font-semibold text-[#111827]">
            {editingId ? `Edit ${filterType === 'photo' ? 'Photograph' : 'Video'}` : `Add ${filterType === 'photo' ? 'Photograph' : 'Video'}`}
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div><label className={labelCls}>Title *</label><input required className={inputCls} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></div>
            <div><label className={labelCls}>Location *</label><select className={inputCls} value={form.locationSlug} onChange={(e) => setForm({ ...form, locationSlug: e.target.value })}><option value="ward-wide">Esise Ward (All)</option>{locations.map((l) => <option key={l.id} value={l.slug}>{l.name}</option>)}</select></div>
          </div>
          <MediaUploadInput
            label={filterType === 'photo' ? 'Photograph File or URL *' : 'Video File or YouTube / Vimeo URL *'}
            value={form.url}
            onChange={(url) => setForm({ ...form, url })}
            folder={filterType === 'photo' ? 'images' : 'videos'}
            mediaKind={filterType === 'photo' ? 'image' : 'video'}
            accept={filterType === 'photo' ? 'image/*' : 'video/*'}
            showPresets={filterType === 'photo'}
            maxMb={filterType === 'photo' ? 15 : 100}
          />
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div><label className={labelCls}>Album</label><input className={inputCls} value={form.album} onChange={(e) => setForm({ ...form, album: e.target.value })} /></div>
            <div><label className={labelCls}>Linked Content Type</label><select className={inputCls} value={form.linkedEntityType} onChange={(e) => setForm({ ...form, linkedEntityType: e.target.value as 'none' | 'project' | 'news' | 'activity' })}><option value="none">None</option><option value="project">Project</option><option value="news">News</option><option value="activity">Activity</option></select></div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div><label className={labelCls}>Caption</label><input className={inputCls} value={form.caption} onChange={(e) => setForm({ ...form, caption: e.target.value })} /></div>
            <div><label className={labelCls}>Alt Text (Accessibility &amp; SEO)</label><input className={inputCls} placeholder="Describe what is shown in the image" value={form.altText} onChange={(e) => setForm({ ...form, altText: e.target.value })} /></div>
          </div>
          {isEditor && <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form.isPublished} onChange={(e) => setForm({ ...form, isPublished: e.target.checked })} /> Published</label>}
          <div className="flex gap-2"><button type="submit" disabled={busy} className={btnPrimary}>{busy ? 'Saving...' : 'Save Media'}</button><button type="button" onClick={closeForm} className={btnSecondary}>Cancel</button></div>
        </form>
      )}

      <div className="bg-white border border-[#E5E7EB] rounded-xl shadow-sm overflow-x-auto">
        <table className="w-full text-left border-collapse text-sm">
          <thead>
            <tr className="border-b border-[#E5E7EB] bg-[#F1F2F4] text-xs uppercase tracking-wider text-slate-500">
              <th className="py-3 px-4">Title</th>
              <th className="py-3 px-4">Location</th>
              <th className="py-3 px-4">Album</th>
              <th className="py-3 px-4">Uploaded</th>
              <th className="py-3 px-4">Status</th>
              <th className="py-3 px-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E5E7EB]">
            {list.map((m) => (
              <tr key={m.id}>
                <td className="py-3 px-4 font-medium text-[#111827]">
                  <div className="flex items-center gap-2.5">
                    {filterType === 'photo' && safeUrl(m.url) && (
                      <img
                        src={safeUrl(m.url)}
                        alt={m.altText || m.title}
                        className="h-9 w-12 rounded object-cover border border-[#E5E7EB] shrink-0 bg-[#F1F2F4]"
                        referrerPolicy="no-referrer"
                      />
                    )}
                    <span className="truncate max-w-[260px]">{m.title}</span>
                  </div>
                </td>
                <td className="py-3 px-4 text-slate-600">{locationNameBySlug(m.locationSlug)}</td>
                <td className="py-3 px-4 text-slate-600">{m.album || '—'}</td>
                <td className="py-3 px-4 text-xs">{m.createdAt ? m.createdAt.slice(0, 10) : '—'}</td>
                <td className="py-3 px-4 text-xs">{m.isPublished ? 'Published' : 'Draft'}</td>
                <td className="py-3 px-4 text-right whitespace-nowrap space-x-1">
                  {isEditor && <button type="button" onClick={() => openEdit(m)} className="p-1.5 text-slate-600 hover:text-[#111827]" aria-label="Edit"><Pencil className="w-4 h-4 inline" /></button>}
                  {isEditor && <button type="button" onClick={() => setDeleteTarget(m)} className="p-1.5 text-red-600 hover:text-red-800" aria-label="Delete"><Trash2 className="w-4 h-4 inline" /></button>}
                </td>
              </tr>
            ))}
            {list.length === 0 && <tr><td colSpan={6} className="py-8 text-center text-slate-500">No {filterType}s uploaded yet.</td></tr>}
          </tbody>
        </table>
      </div>
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={`Delete ${filterType === 'photo' ? 'Photograph' : 'Video'}`}
        description={deleteTarget ? `Permanently delete "${deleteTarget.title}" from the gallery?` : ''}
        confirmLabel="Delete"
        destructive
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => void confirmDelete()}
      />
    </div>
  );
};

export const AdminReportsModule: React.FC<{ defaultType?: ReportRecord['reportType'] }> = ({ defaultType = 'annual' }) => {
  const { reports, locations, user, isEditor, refreshData, logAudit } = usePortal();
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ReportRecord | null>(null);
  const [form, setForm] = useState({
    title: '', reportType: defaultType, summary: '', periodLabel: '', locationSlug: '',
    fileUrl: '', isPublished: true,
  });

  if (!isEditor) return <p className="text-sm text-slate-600 bg-white border border-[#E5E7EB] rounded-xl shadow-sm p-6">Editors and Super Admins manage Reports &amp; Documents.</p>;

  const openNew = () => {
    setEditingId(null);
    setForm({ title: '', reportType: defaultType, summary: '', periodLabel: '', locationSlug: '', fileUrl: '', isPublished: true });
    setErr(null);
    setMsg(null);
    setShowForm(true);
  };

  const openEdit = (r: ReportRecord) => {
    setEditingId(r.id);
    setForm({
      title: r.title,
      reportType: r.reportType,
      summary: r.summary,
      periodLabel: r.periodLabel || '',
      locationSlug: r.locationSlug || '',
      fileUrl: r.fileUrl || '',
      isPublished: r.isPublished,
    });
    setErr(null);
    setMsg(null);
    setShowForm(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setBusy(true);
    setErr(null);
    setMsg(null);
    const id = editingId || makeDocId('rep');
    const existing = editingId ? reports.find((r) => r.id === editingId) : undefined;
    const now = new Date().toISOString();
    try {
      await setDoc(doc(db, 'reports', id), {
        title: form.title.trim().slice(0, 200),
        reportType: form.reportType,
        summary: form.summary.trim().slice(0, 2000),
        periodLabel: form.periodLabel.trim().slice(0, 80),
        locationSlug: form.locationSlug,
        fileUrl: safeUrl(form.fileUrl),
        isPublished: form.isPublished,
        publishedAt: existing?.publishedAt || now.slice(0, 10),
        authorId: existing?.authorId || user.uid,
        createdAt: existing?.createdAt || now,
        updatedAt: now,
      });
      await logAudit(editingId ? 'update' : 'create', 'report', id, `${editingId ? 'Updated' : 'Published'} report: ${form.title}`);
      await refreshData();
      setShowForm(false);
      setEditingId(null);
      setMsg('Report saved to Firestore.');
    } catch (error) {
      setErr(formatFirebaseError(error, 'saving the report'));
    } finally {
      setBusy(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    const target = deleteTarget;
    setDeleteTarget(null);
    setBusy(true);
    setErr(null);
    setMsg(null);
    try {
      await deleteDoc(doc(db, 'reports', target.id));
      await logAudit('delete', 'report', target.id, `Deleted report: ${target.title}`);
      await refreshData();
      setMsg('Report deleted.');
    } catch (error) {
      setErr(formatFirebaseError(error, 'deleting the report'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="font-serif-display text-3xl font-semibold text-[#111827]">
          {defaultType === 'document' ? 'Official Documents' : 'Reports & Publications'}
        </h2>
        <button type="button" onClick={openNew} className={btnPrimary}>+ Add Entry</button>
      </div>
      {msg && <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-900 text-sm">{msg}</div>}
      {err && <div className="p-3 bg-red-50 border border-red-200 text-red-900 text-sm">{err}</div>}
      {showForm && (
        <form onSubmit={handleSave} className="bg-white border border-[#E5E7EB] rounded-xl shadow-sm p-6 space-y-4">
          <h3 className="font-serif-display text-2xl font-semibold text-[#111827]">
            {editingId ? 'Edit Report / Document' : 'Add Report / Document'}
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="md:col-span-2"><label className={labelCls}>Title *</label><input required className={inputCls} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></div>
            <div><label className={labelCls}>Type</label><select className={inputCls} value={form.reportType} onChange={(e) => setForm({ ...form, reportType: e.target.value as ReportRecord['reportType'] })}><option value="annual">Annual Report</option><option value="monthly">Monthly Report</option><option value="project">Project Report</option><option value="location">Location Report</option><option value="priority">Priority Brief</option><option value="publication">Publication</option><option value="document">Official Document</option></select></div>
          </div>
          <div><label className={labelCls}>Summary *</label><textarea required rows={2} className={inputCls} value={form.summary} onChange={(e) => setForm({ ...form, summary: e.target.value })} /></div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div><label className={labelCls}>Period Label</label><input className={inputCls} placeholder="e.g. Q1 2026" value={form.periodLabel} onChange={(e) => setForm({ ...form, periodLabel: e.target.value })} /></div>
            <div><label className={labelCls}>Location (optional)</label><select className={inputCls} value={form.locationSlug} onChange={(e) => setForm({ ...form, locationSlug: e.target.value })}><option value="">Ward-wide</option>{locations.map((l) => <option key={l.id} value={l.slug}>{l.name}</option>)}</select></div>
          </div>
          <MediaUploadInput
            label="Document File (PDF/DOC/XLS/CSV) or URL"
            value={form.fileUrl}
            onChange={(url) => setForm({ ...form, fileUrl: url })}
            folder="documents"
            mediaKind="document"
            accept=".pdf,.doc,.docx,.xls,.xlsx,.txt,.csv,application/pdf"
            maxMb={25}
          />
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={form.isPublished} onChange={(e) => setForm({ ...form, isPublished: e.target.checked })} />
            Published to public portal
          </label>
          <div className="flex gap-2"><button type="submit" disabled={busy} className={btnPrimary}>{busy ? 'Saving...' : 'Save Entry'}</button><button type="button" onClick={() => setShowForm(false)} className={btnSecondary}>Cancel</button></div>
        </form>
      )}
      <div className="bg-white border border-[#E5E7EB] rounded-xl shadow-sm overflow-x-auto">
        <table className="w-full text-left border-collapse text-sm">
          <thead><tr className="border-b border-[#E5E7EB] bg-[#F1F2F4] text-xs uppercase tracking-wider text-slate-500"><th className="py-3 px-4">Title</th><th className="py-3 px-4">Type</th><th className="py-3 px-4">Period</th><th className="py-3 px-4">Status</th><th className="py-3 px-4 text-right">Actions</th></tr></thead>
          <tbody className="divide-y divide-[#E5E7EB]">
            {reports.map((r) => (
              <tr key={r.id}>
                <td className="py-3 px-4 font-medium text-[#111827]">{r.title}</td>
                <td className="py-3 px-4 text-slate-600">{r.reportType}</td>
                <td className="py-3 px-4 text-slate-600">{r.periodLabel || '—'}</td>
                <td className="py-3 px-4 text-xs">{r.isPublished ? 'Published' : 'Draft'}</td>
                <td className="py-3 px-4 text-right whitespace-nowrap space-x-1">
                  <button type="button" onClick={() => openEdit(r)} className="p-1.5 text-slate-600 hover:text-[#111827]" aria-label="Edit"><Pencil className="w-4 h-4 inline" /></button>
                  <button type="button" onClick={() => setDeleteTarget(r)} className="p-1.5 text-red-600 hover:text-red-800" aria-label="Delete"><Trash2 className="w-4 h-4 inline" /></button>
                </td>
              </tr>
            ))}
            {reports.length === 0 && <tr><td colSpan={5} className="py-8 text-center text-slate-500">No reports or documents yet.</td></tr>}
          </tbody>
        </table>
      </div>
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Entry"
        description={deleteTarget ? `Permanently delete "${deleteTarget.title}"?` : ''}
        confirmLabel="Delete"
        destructive
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => void confirmDelete()}
      />
    </div>
  );
};
