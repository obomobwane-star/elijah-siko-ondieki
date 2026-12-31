import React, { useState } from 'react';
import { deleteDoc, doc, setDoc } from 'firebase/firestore';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { usePortal } from '../../contexts/PortalContext';
import { db } from '../../lib/firebase';
import { formatFirebaseError, makeDocId, parseCsvLineList, safeUrl, slugify } from '../../lib/utils';
import { MediaUploadInput } from '../../components/MediaUploadInput';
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
  'w-full px-3 py-2 border border-[#E4E9F2] rounded-lg text-sm bg-white text-[#17213A] focus:outline-none focus:border-[#1554C7] focus:ring-2 focus:ring-[#1554C7]/15';
const labelCls = 'block text-xs font-semibold text-[#17213A] mb-1';
const btnPrimary =
  'px-4 py-2 rounded-lg bg-[#1554C7] text-white text-xs font-semibold hover:bg-[#071B63] disabled:opacity-60 transition-colors shadow-sm';
const btnSecondary =
  'px-4 py-2 rounded-lg border border-[#E4E9F2] text-[#17213A] text-xs font-medium hover:border-[#1554C7] hover:text-[#1554C7] bg-white transition-colors';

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
    return <p className="text-sm text-slate-600 bg-white border border-[#E4E9F2] rounded-xl shadow-sm p-6">Contributors have read-only access to Projects. Editors and Super Admins can create, update, or publish projects.</p>;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-serif-display text-3xl font-semibold text-[#071B63]">Projects Management</h2>
        <button type="button" onClick={openNew} className={`${btnPrimary} inline-flex items-center gap-1.5`}>
          <Plus className="w-3.5 h-3.5" /> New Project
        </button>
      </div>

      {msg && <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-900 text-sm">{msg}</div>}
      {err && <div className="p-3 bg-red-50 border border-red-200 text-red-900 text-sm">{err}</div>}

      {showForm && (
        <form onSubmit={handleSave} className="bg-white border border-[#E4E9F2] rounded-xl shadow-sm p-6 space-y-4">
          <h3 className="font-serif-display text-2xl font-semibold text-[#071B63]">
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
        <form onSubmit={handleAddUpdate} className="bg-white border border-[#E6007E] rounded-xl shadow-sm p-5 space-y-3">
          <h3 className="font-semibold text-sm text-[#071B63]">Add Progress Update</h3>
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

      <div className="bg-white border border-[#E4E9F2] rounded-xl shadow-sm overflow-x-auto">
        <table className="w-full text-left border-collapse text-sm">
          <thead>
            <tr className="border-b border-[#E4E9F2] bg-[#F5F7FC] text-xs uppercase tracking-wider text-slate-500">
              <th className="py-3 px-4">Ref</th>
              <th className="py-3 px-4">Title</th>
              <th className="py-3 px-4">Location</th>
              <th className="py-3 px-4">Status</th>
              <th className="py-3 px-4">Visibility</th>
              <th className="py-3 px-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E4E9F2]">
            {projects.map((p) => (
              <tr key={p.id}>
                <td className="py-3 px-4 font-mono-data text-xs">{p.refNumber}</td>
                <td className="py-3 px-4 font-medium text-[#071B63]">{p.title}</td>
                <td className="py-3 px-4 text-slate-600">{locationNameBySlug(p.locationSlug)}</td>
                <td className="py-3 px-4 text-slate-600">{STATUS_LABELS[p.status]}</td>
                <td className="py-3 px-4 text-xs text-slate-600">{p.isPublished ? 'Published' : 'Draft'}</td>
                <td className="py-3 px-4 text-right whitespace-nowrap space-x-2">
                  <button type="button" onClick={() => setUpdProjectId(p.id)} className="text-xs text-[#E6007E] font-medium hover:underline">+ Update</button>
                  <button type="button" onClick={() => openEdit(p)} className="p-1.5 text-slate-600 hover:text-[#071B63]" aria-label="Edit"><Pencil className="w-4 h-4 inline" /></button>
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
        <h2 className="font-serif-display text-3xl font-semibold text-[#071B63]">News &amp; Blog CMS</h2>
        <button type="button" onClick={openNew} className={`${btnPrimary} inline-flex items-center gap-1.5`}>
          <Plus className="w-3.5 h-3.5" /> New Article
        </button>
      </div>
      {msg && <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-900 text-sm">{msg}</div>}
      {err && <div className="p-3 bg-red-50 border border-red-200 text-red-900 text-sm">{err}</div>}

      {showForm && (
        <form onSubmit={handleSave} className="bg-white border border-[#E4E9F2] rounded-xl shadow-sm p-6 space-y-4">
          <h3 className="font-serif-display text-2xl font-semibold text-[#071B63]">{editingId ? 'Edit Article' : 'Compose Article'}</h3>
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

      <div className="bg-white border border-[#E4E9F2] rounded-xl shadow-sm overflow-x-auto">
        <table className="w-full text-left border-collapse text-sm">
          <thead>
            <tr className="border-b border-[#E4E9F2] bg-[#F5F7FC] text-xs uppercase tracking-wider text-slate-500">
              <th className="py-3 px-4">Headline</th>
              <th className="py-3 px-4">Location</th>
              <th className="py-3 px-4">Category</th>
              <th className="py-3 px-4">Status</th>
              <th className="py-3 px-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E4E9F2]">
            {newsArticles.map((n) => (
              <tr key={n.id}>
                <td className="py-3 px-4 font-medium text-[#071B63]">{n.title}</td>
                <td className="py-3 px-4 text-slate-600">{locationNameBySlug(n.primaryLocationSlug)}</td>
                <td className="py-3 px-4 text-slate-600">{n.category}</td>
                <td className="py-3 px-4 text-xs uppercase tracking-wider text-slate-600">{n.status}</td>
                <td className="py-3 px-4 text-right whitespace-nowrap space-x-2">
                  {(isEditor || (n.authorId === user?.uid && n.status === 'draft')) && (
                    <button type="button" onClick={() => openEdit(n)} className="p-1.5 text-slate-600 hover:text-[#071B63]"><Pencil className="w-4 h-4 inline" /></button>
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
    return <p className="text-sm text-slate-600 bg-white border border-[#E4E9F2] rounded-xl shadow-sm p-6">Editors and Super Admins manage the Community Activities Register.</p>;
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
        <h2 className="font-serif-display text-3xl font-semibold text-[#071B63]">Community Activities</h2>
        <button type="button" onClick={openNew} className={`${btnPrimary} inline-flex items-center gap-1.5`}><Plus className="w-3.5 h-3.5" /> Log Activity</button>
      </div>
      {msg && <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-900 text-sm">{msg}</div>}
      {err && <div className="p-3 bg-red-50 border border-red-200 text-red-900 text-sm">{err}</div>}
      {showForm && (
        <form onSubmit={handleSave} className="bg-white border border-[#E4E9F2] rounded-xl shadow-sm p-6 space-y-4">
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
      <div className="bg-white border border-[#E4E9F2] rounded-xl shadow-sm overflow-x-auto">
        <table className="w-full text-left border-collapse text-sm">
          <thead><tr className="border-b border-[#E4E9F2] bg-[#F5F7FC] text-xs uppercase tracking-wider text-slate-500"><th className="py-3 px-4">Date</th><th className="py-3 px-4">Title</th><th className="py-3 px-4">Category</th><th className="py-3 px-4">Location</th><th className="py-3 px-4 text-right">Actions</th></tr></thead>
          <tbody className="divide-y divide-[#E4E9F2]">
            {activities.map((a) => (
              <tr key={a.id}>
                <td className="py-3 px-4 font-mono-data text-xs">{a.activityDate}</td>
                <td className="py-3 px-4 font-medium text-[#071B63]">{a.title}</td>
                <td className="py-3 px-4 text-slate-600">{a.category}</td>
                <td className="py-3 px-4 text-slate-600">{locationNameBySlug(a.locationSlug)}</td>
                <td className="py-3 px-4 text-right whitespace-nowrap space-x-2">
                  <button type="button" onClick={() => openEdit(a)} className="p-1.5 text-slate-600 hover:text-[#071B63]"><Pencil className="w-4 h-4 inline" /></button>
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

  if (!isSuperAdmin) return <p className="text-sm text-slate-600 bg-white border border-[#E4E9F2] rounded-xl shadow-sm p-6">Only Super Admin can modify administrative Locations.</p>;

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
        <h2 className="font-serif-display text-3xl font-semibold text-[#071B63]">Locations</h2>
        <button type="button" onClick={() => { setErr(null); setMsg(null); setEditing({ id: '', name: '', slug: '', wardName: 'Esise Ward', constituency: 'Borabu Constituency', county: 'Nyamira County', description: '', imageUrl: '', verified: false, lat: null, lng: null, order: locations.length + 1, createdAt: '', updatedAt: '' }); }} className={btnPrimary}>+ Add Location</button>
      </div>
      {msg && <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-900 text-sm">{msg}</div>}
      {err && <div className="p-3 bg-red-50 border border-red-200 text-red-900 text-sm">{err}</div>}
      {editing && (
        <form onSubmit={save} className="bg-white border border-[#E4E9F2] rounded-xl shadow-sm p-6 space-y-4">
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
      <div className="bg-white border border-[#E4E9F2] rounded-xl shadow-sm overflow-x-auto">
        <table className="w-full text-left border-collapse text-sm">
          <thead><tr className="border-b border-[#E4E9F2] bg-[#F5F7FC] text-xs uppercase tracking-wider text-slate-500"><th className="py-3 px-4">Location</th><th className="py-3 px-4">Slug</th><th className="py-3 px-4">Coordinates</th><th className="py-3 px-4">Verified</th><th className="py-3 px-4 text-right">Edit</th></tr></thead>
          <tbody className="divide-y divide-[#E4E9F2]">
            {locations.map((loc) => (
              <tr key={loc.id}>
                <td className="py-3 px-4 font-medium text-[#071B63]">{loc.name}</td>
                <td className="py-3 px-4 font-mono-data text-xs">{loc.slug}</td>
                <td className="py-3 px-4 text-xs text-slate-600">{typeof loc.lat === 'number' && typeof loc.lng === 'number' ? `${loc.lat}, ${loc.lng}` : 'Pending'}</td>
                <td className="py-3 px-4 text-xs">{loc.verified ? 'Yes' : 'Preliminary'}</td>
                <td className="py-3 px-4 text-right"><button type="button" onClick={() => { setErr(null); setMsg(null); setEditing(loc); }} className="p-1.5 text-slate-600 hover:text-[#071B63]"><Pencil className="w-4 h-4 inline" /></button></td>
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

  if (!isSuperAdmin) return <p className="text-sm text-slate-600 bg-white border border-[#E4E9F2] rounded-xl shadow-sm p-6">Only Super Admin can manage Sub-locations.</p>;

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
        <h2 className="font-serif-display text-3xl font-semibold text-[#071B63]">Sub-locations</h2>
        <button type="button" onClick={() => { setErr(null); setMsg(null); setEditing({ id: '', name: '', slug: '', locationId: locations[0]?.id || 'loc-mecheo', locationSlug: locations[0]?.slug || 'mecheo', description: '', verified: false, lat: null, lng: null, createdAt: '', updatedAt: '' }); }} className={btnPrimary}>+ Add Sub-location</button>
      </div>
      {msg && <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-900 text-sm">{msg}</div>}
      {err && <div className="p-3 bg-red-50 border border-red-200 text-red-900 text-sm">{err}</div>}
      {editing && (
        <form onSubmit={save} className="bg-white border border-[#E4E9F2] rounded-xl shadow-sm p-6 space-y-4">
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
      <div className="bg-white border border-[#E4E9F2] rounded-xl shadow-sm overflow-x-auto">
        <table className="w-full text-left border-collapse text-sm">
          <thead><tr className="border-b border-[#E4E9F2] bg-[#F5F7FC] text-xs uppercase tracking-wider text-slate-500"><th className="py-3 px-4">Sub-location</th><th className="py-3 px-4">Parent Location</th><th className="py-3 px-4">Verified</th><th className="py-3 px-4 text-right">Edit</th></tr></thead>
          <tbody className="divide-y divide-[#E4E9F2]">
            {subLocations.map((s) => (
              <tr key={s.id}><td className="py-3 px-4 font-medium text-[#071B63]">{s.name}</td><td className="py-3 px-4 text-slate-600">{locationNameBySlug(s.locationSlug)}</td><td className="py-3 px-4 text-xs">{s.verified ? 'Yes' : 'Preliminary'}</td><td className="py-3 px-4 text-right"><button type="button" onClick={() => { setErr(null); setMsg(null); setEditing(s); }} className="p-1.5 text-slate-600 hover:text-[#071B63]"><Pencil className="w-4 h-4 inline" /></button></td></tr>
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

  if (!isSuperAdmin) return <p className="text-sm text-slate-600 bg-white border border-[#E4E9F2] rounded-xl shadow-sm p-6">Only Super Admin can manage Polling Centres.</p>;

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
        <h2 className="font-serif-display text-3xl font-semibold text-[#071B63]">Polling Centres ({pollingCentres.length})</h2>
        <button type="button" onClick={() => { setErr(null); setMsg(null); setEditing({ id: '', name: '', code: '', locationSlug: '', subLocationSlug: '', centreType: 'primary_school', verified: false, coordinatesVerified: false, lat: null, lng: null, notes: '', createdAt: '', updatedAt: '' }); }} className={btnPrimary}>+ Add Centre</button>
      </div>
      {msg && <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-900 text-sm">{msg}</div>}
      {err && <div className="p-3 bg-red-50 border border-red-200 text-red-900 text-sm">{err}</div>}
      {editing && (
        <form onSubmit={save} className="bg-white border border-[#E4E9F2] rounded-xl shadow-sm p-6 space-y-4">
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
      <div className="bg-white border border-[#E4E9F2] rounded-xl shadow-sm overflow-x-auto">
        <table className="w-full text-left border-collapse text-sm">
          <thead><tr className="border-b border-[#E4E9F2] bg-[#F5F7FC] text-xs uppercase tracking-wider text-slate-500"><th className="py-3 px-4">Centre Name</th><th className="py-3 px-4">Location</th><th className="py-3 px-4">GPS</th><th className="py-3 px-4 text-right">Edit</th></tr></thead>
          <tbody className="divide-y divide-[#E4E9F2]">
            {pollingCentres.map((pc) => (
              <tr key={pc.id}><td className="py-3 px-4 font-medium text-[#071B63]">{pc.name}</td><td className="py-3 px-4 text-slate-600">{pc.locationSlug ? locationNameBySlug(pc.locationSlug) : 'Unassigned'}</td><td className="py-3 px-4 text-xs text-slate-600">{pc.coordinatesVerified ? `${pc.lat}, ${pc.lng}` : 'Pending'}</td><td className="py-3 px-4 text-right"><button type="button" onClick={() => { setErr(null); setMsg(null); setEditing(pc); }} className="p-1.5 text-slate-600 hover:text-[#071B63]"><Pencil className="w-4 h-4 inline" /></button></td></tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

/* ==================== MEDIA & REPORTS MODULES ==================== */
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
    linkedEntityId: '', capturedDate: new Date().toISOString().slice(0, 10), isPublished: isEditor,
  });

  const list = mediaItems.filter((m) => m.mediaType === filterType);

  const openNew = () => {
    setEditingId(null);
    setForm({
      title: '', caption: '', altText: '', url: '', album: '',
      locationSlug: locations[0]?.slug || 'mecheo',
      linkedEntityType: 'none', linkedEntityId: '',
      capturedDate: new Date().toISOString().slice(0, 10), isPublished: isEditor,
    });
    setErr(null);
    setMsg(null);
    setShowForm(true);
  };

  const openEdit = (m: MediaItemRecord) => {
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
      capturedDate: m.capturedDate || new Date().toISOString().slice(0, 10),
      isPublished: m.isPublished,
    });
    setErr(null);
    setMsg(null);
    setShowForm(true);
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
        capturedDate: form.capturedDate,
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

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="font-serif-display text-3xl font-semibold text-[#071B63]">
          {filterType === 'photo' ? 'Photo Gallery Library' : 'Video Gallery Library'}
        </h2>
        <button type="button" onClick={openNew} className={btnPrimary}>+ Add {filterType === 'photo' ? 'Photo' : 'Video'}</button>
      </div>
      {msg && <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-900 text-sm">{msg}</div>}
      {err && <div className="p-3 bg-red-50 border border-red-200 text-red-900 text-sm">{err}</div>}
      {showForm && (
        <form onSubmit={handleSave} className="bg-white border border-[#E4E9F2] rounded-xl shadow-sm p-6 space-y-4">
          <h3 className="font-serif-display text-2xl font-semibold text-[#071B63]">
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
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div><label className={labelCls}>Album</label><input className={inputCls} value={form.album} onChange={(e) => setForm({ ...form, album: e.target.value })} /></div>
            <div><label className={labelCls}>Captured Date</label><input type="date" className={inputCls} value={form.capturedDate} onChange={(e) => setForm({ ...form, capturedDate: e.target.value })} /></div>
            <div><label className={labelCls}>Linked Content Type</label><select className={inputCls} value={form.linkedEntityType} onChange={(e) => setForm({ ...form, linkedEntityType: e.target.value as 'none' | 'project' | 'news' | 'activity' })}><option value="none">None</option><option value="project">Project</option><option value="news">News</option><option value="activity">Activity</option></select></div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div><label className={labelCls}>Caption</label><input className={inputCls} value={form.caption} onChange={(e) => setForm({ ...form, caption: e.target.value })} /></div>
            <div><label className={labelCls}>Alt Text (Accessibility &amp; SEO)</label><input className={inputCls} placeholder="Describe what is shown in the image" value={form.altText} onChange={(e) => setForm({ ...form, altText: e.target.value })} /></div>
          </div>
          {isEditor && <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form.isPublished} onChange={(e) => setForm({ ...form, isPublished: e.target.checked })} /> Published</label>}
          <div className="flex gap-2"><button type="submit" disabled={busy} className={btnPrimary}>{busy ? 'Saving...' : 'Save Media'}</button><button type="button" onClick={() => setShowForm(false)} className={btnSecondary}>Cancel</button></div>
        </form>
      )}
      <div className="bg-white border border-[#E4E9F2] rounded-xl shadow-sm overflow-x-auto">
        <table className="w-full text-left border-collapse text-sm">
          <thead><tr className="border-b border-[#E4E9F2] bg-[#F5F7FC] text-xs uppercase tracking-wider text-slate-500"><th className="py-3 px-4">Title</th><th className="py-3 px-4">Location</th><th className="py-3 px-4">Album</th><th className="py-3 px-4">Date</th><th className="py-3 px-4">Status</th><th className="py-3 px-4 text-right">Actions</th></tr></thead>
          <tbody className="divide-y divide-[#E4E9F2]">
            {list.map((m) => (
              <tr key={m.id}>
                <td className="py-3 px-4 font-medium text-[#071B63]">{m.title}</td>
                <td className="py-3 px-4 text-slate-600">{locationNameBySlug(m.locationSlug)}</td>
                <td className="py-3 px-4 text-slate-600">{m.album || '—'}</td>
                <td className="py-3 px-4 text-xs">{m.capturedDate || '—'}</td>
                <td className="py-3 px-4 text-xs">{m.isPublished ? 'Published' : 'Draft'}</td>
                <td className="py-3 px-4 text-right whitespace-nowrap space-x-1">
                  {isEditor && <button type="button" onClick={() => openEdit(m)} className="p-1.5 text-slate-600 hover:text-[#071B63]" aria-label="Edit"><Pencil className="w-4 h-4 inline" /></button>}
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

  if (!isEditor) return <p className="text-sm text-slate-600 bg-white border border-[#E4E9F2] rounded-xl shadow-sm p-6">Editors and Super Admins manage Reports &amp; Documents.</p>;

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
        <h2 className="font-serif-display text-3xl font-semibold text-[#071B63]">
          {defaultType === 'document' ? 'Official Documents' : 'Reports & Publications'}
        </h2>
        <button type="button" onClick={openNew} className={btnPrimary}>+ Add Entry</button>
      </div>
      {msg && <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-900 text-sm">{msg}</div>}
      {err && <div className="p-3 bg-red-50 border border-red-200 text-red-900 text-sm">{err}</div>}
      {showForm && (
        <form onSubmit={handleSave} className="bg-white border border-[#E4E9F2] rounded-xl shadow-sm p-6 space-y-4">
          <h3 className="font-serif-display text-2xl font-semibold text-[#071B63]">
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
      <div className="bg-white border border-[#E4E9F2] rounded-xl shadow-sm overflow-x-auto">
        <table className="w-full text-left border-collapse text-sm">
          <thead><tr className="border-b border-[#E4E9F2] bg-[#F5F7FC] text-xs uppercase tracking-wider text-slate-500"><th className="py-3 px-4">Title</th><th className="py-3 px-4">Type</th><th className="py-3 px-4">Period</th><th className="py-3 px-4">Status</th><th className="py-3 px-4 text-right">Actions</th></tr></thead>
          <tbody className="divide-y divide-[#E4E9F2]">
            {reports.map((r) => (
              <tr key={r.id}>
                <td className="py-3 px-4 font-medium text-[#071B63]">{r.title}</td>
                <td className="py-3 px-4 text-slate-600">{r.reportType}</td>
                <td className="py-3 px-4 text-slate-600">{r.periodLabel || '—'}</td>
                <td className="py-3 px-4 text-xs">{r.isPublished ? 'Published' : 'Draft'}</td>
                <td className="py-3 px-4 text-right whitespace-nowrap space-x-1">
                  <button type="button" onClick={() => openEdit(r)} className="p-1.5 text-slate-600 hover:text-[#071B63]" aria-label="Edit"><Pencil className="w-4 h-4 inline" /></button>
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
