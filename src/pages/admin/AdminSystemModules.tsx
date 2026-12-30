import React, { useCallback, useEffect, useState } from 'react';
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { Trash2 } from 'lucide-react';
import { usePortal } from '../../contexts/PortalContext';
import { db, handleFirestoreError, OperationType } from '../../lib/firebase';
import { safeUrl } from '../../lib/utils';
import type {
  AuditLogRecord,
  ContactMessageRecord,
  UserAccount,
  UserRole,
} from '../../lib/types';

const inputCls =
  'w-full px-3 py-2 border border-[#E4E9F2] rounded-lg text-sm bg-white text-[#17213A] focus:outline-none focus:border-[#1554C7] focus:ring-2 focus:ring-[#1554C7]/15';
const labelCls = 'block text-xs font-semibold text-[#17213A] mb-1';
const btnPrimary =
  'px-4 py-2 rounded-lg bg-[#1554C7] text-white text-xs font-semibold hover:bg-[#071B63] disabled:opacity-60 transition-colors shadow-sm';

/* ==================== CONTACT MESSAGES ==================== */
export const AdminMessagesModule: React.FC = () => {
  const { isEditor, isSuperAdmin, locationNameBySlug, logAudit } = usePortal();
  const [messages, setMessages] = useState<ContactMessageRecord[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!isEditor) return;
    setLoading(true);
    try {
      const snap = await getDocs(collection(db, 'contactMessages'));
      setMessages(
        snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<ContactMessageRecord, 'id'>) }))
          .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''))
      );
    } catch (err) {
      try { handleFirestoreError(err, OperationType.LIST, 'contactMessages'); } catch { /* logged */ }
    } finally {
      setLoading(false);
    }
  }, [isEditor]);

  useEffect(() => { void load(); }, [load]);

  if (!isEditor) return <p className="text-sm text-[#68738A] bg-white border border-[#E4E9F2] rounded-xl shadow-sm p-6">Only Editors and Super Admins can view private community submissions.</p>;

  const updateStatus = async (m: ContactMessageRecord, status: ContactMessageRecord['status']) => {
    await updateDoc(doc(db, 'contactMessages', m.id), {
      status,
      updatedAt: new Date().toISOString(),
    });
    await logAudit('moderate', 'contactMessage', m.id, `Marked message from ${m.senderName} as ${status}`);
    await load();
  };

  const remove = async (m: ContactMessageRecord) => {
    if (!isSuperAdmin || !window.confirm('Delete this submission permanently?')) return;
    await deleteDoc(doc(db, 'contactMessages', m.id));
    await logAudit('delete', 'contactMessage', m.id, `Deleted message ${m.id}`);
    await load();
  };

  return (
    <div className="space-y-6">
      <h2 className="font-serif-display text-3xl font-semibold text-[#071B63]">Contact Messages (Private)</h2>
      {loading ? (
        <p className="text-sm text-[#68738A]">Loading submissions...</p>
      ) : messages.length === 0 ? (
        <div className="bg-white border border-[#E4E9F2] rounded-xl shadow-sm p-8 text-sm text-[#68738A]">No resident submissions received yet.</div>
      ) : (
        <div className="space-y-4">
          {messages.map((m) => (
            <div key={m.id} className="bg-white border border-[#E4E9F2] rounded-xl shadow-sm p-5 space-y-2 hover:border-[#1554C7]/40 transition-colors">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs text-[#E6007E] uppercase tracking-wider font-semibold">
                  {m.submissionType} · {locationNameBySlug(m.locationSlug)} · Status: {m.status}
                </p>
                <div className="flex items-center gap-2">
                  <select
                    value={m.status}
                    onChange={(e) => void updateStatus(m, e.target.value as ContactMessageRecord['status'])}
                    className="px-2.5 py-1 border border-[#E4E9F2] rounded-lg text-xs bg-white text-[#17213A] focus:outline-none focus:border-[#1554C7]"
                  >
                    <option value="new">New</option>
                    <option value="reviewed">Reviewed</option>
                    <option value="archived">Archived</option>
                  </select>
                  {isSuperAdmin && (
                    <button type="button" onClick={() => void remove(m)} className="p-1.5 text-red-600 hover:bg-red-50 rounded-lg transition-colors"><Trash2 className="w-4 h-4" /></button>
                  )}
                </div>
              </div>
              <h3 className="font-semibold text-[#071B63]">{m.subject}</h3>
              <p className="text-sm text-[#17213A] whitespace-pre-line">{m.message}</p>
              <p className="text-xs text-[#68738A] pt-2 border-t border-[#E4E9F2]">
                From: {m.senderName}{m.contactChannel ? ` · Contact: ${m.contactChannel}` : ''} · {m.createdAt.slice(0, 10)}
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

/* ==================== USERS & PERMISSIONS ==================== */
export const AdminUsersModule: React.FC = () => {
  const { isSuperAdmin, user, logAudit } = usePortal();
  const [users, setUsers] = useState<UserAccount[]>([]);
  const [uid, setUid] = useState('');
  const [email, setEmail] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [role, setRole] = useState<UserRole>('editor');
  const [msg, setMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!isSuperAdmin) return;
    const snap = await getDocs(collection(db, 'users'));
    setUsers(snap.docs.map((d) => d.data() as UserAccount));
  }, [isSuperAdmin]);

  useEffect(() => { void load(); }, [load]);

  if (!isSuperAdmin) return <p className="text-sm text-[#68738A] bg-white border border-[#E4E9F2] rounded-xl shadow-sm p-6">Only Super Admin can manage administrator roles and permissions.</p>;

  const isProtectedAccount = (targetEmail?: string) =>
    Boolean(targetEmail && targetEmail.toLowerCase() === 'mosiriagrow@gmail.com');

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    setError(null);
    const cleanEmail = email.trim();
    if (isProtectedAccount(cleanEmail) && role !== 'super_admin') {
      setError('The primary Super Administrator account cannot be downgraded.');
      return;
    }
    const now = new Date().toISOString();
    try {
      await setDoc(doc(db, 'users', uid.trim()), {
        uid: uid.trim(),
        email: cleanEmail,
        displayName: displayName.trim(),
        role,
        active: true,
        createdAt: now,
        updatedAt: now,
      });
      await logAudit('assign_role', 'user', uid.trim(), `Assigned ${role} role to ${cleanEmail}`);
      setUid(''); setEmail(''); setDisplayName('');
      setMsg('User role assigned.');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to assign role.');
    }
  };

  const toggleActive = async (u: UserAccount) => {
    if (isProtectedAccount(u.email)) {
      setError('The primary Super Administrator account is protected and cannot be suspended.');
      return;
    }
    await updateDoc(doc(db, 'users', u.uid), { active: !u.active, updatedAt: new Date().toISOString() });
    await logAudit('toggle_user', 'user', u.uid, `Set ${u.email} active=${!u.active}`);
    await load();
  };

  return (
    <div className="space-y-6">
      <h2 className="font-serif-display text-3xl font-semibold text-[#071B63]">Users &amp; Permissions</h2>
      {msg && <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-900 text-sm">{msg}</div>}
      {error && <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-800 text-sm">{error}</div>}
      <form onSubmit={handleSave} className="bg-white border border-[#E4E9F2] rounded-xl shadow-sm p-6 space-y-4">
        <p className="text-xs text-[#68738A]">
          Create the staff member’s Email/Password account in Firebase Authentication, then have them verify their email and sign in at <code className="bg-[#F5F7FC] text-[#1554C7] px-1.5 py-0.5 rounded">/admin/login</code> to view their Firebase UID. Enter it here to assign their role.
        </p>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
          <div><label className={labelCls}>Firebase UID *</label><input required className={inputCls} value={uid} onChange={(e) => setUid(e.target.value)} /></div>
          <div><label className={labelCls}>Account Email *</label><input required type="email" className={inputCls} value={email} onChange={(e) => setEmail(e.target.value)} /></div>
          <div><label className={labelCls}>Display Name *</label><input required className={inputCls} value={displayName} onChange={(e) => setDisplayName(e.target.value)} /></div>
          <div><label className={labelCls}>Role</label><select className={inputCls} value={role} onChange={(e) => setRole(e.target.value as UserRole)}><option value="super_admin">Super Admin</option><option value="editor">Editor</option><option value="contributor">Contributor (Drafts only)</option></select></div>
        </div>
        <button type="submit" className={btnPrimary}>Assign Role</button>
      </form>
      <div className="bg-white border border-[#E4E9F2] rounded-xl shadow-sm overflow-x-auto">
        <table className="w-full text-left border-collapse text-sm">
          <thead><tr className="border-b border-[#E4E9F2] bg-[#F5F7FC] text-xs uppercase tracking-wider text-[#68738A]"><th className="py-3.5 px-4 font-semibold">Name</th><th className="py-3.5 px-4 font-semibold">Email</th><th className="py-3.5 px-4 font-semibold">Role</th><th className="py-3.5 px-4 font-semibold">Status</th><th className="py-3.5 px-4 font-semibold text-right">Action</th></tr></thead>
          <tbody className="divide-y divide-[#E4E9F2]">
            {users.map((u) => {
              const protectedSuper = isProtectedAccount(u.email);
              return (
                <tr key={u.uid} className="hover:bg-[#F5F7FC]/70 transition-colors">
                  <td className="py-3 px-4 font-medium text-[#071B63]">{u.displayName}</td>
                  <td className="py-3 px-4 text-[#17213A]">{u.email}</td>
                  <td className="py-3 px-4 text-xs uppercase tracking-wider font-medium text-[#7025D6]">
                    {u.role.replace('_', ' ')}
                    {protectedSuper && <span className="ml-2 rounded bg-[#071B63]/10 px-1.5 py-0.5 text-[10px] font-semibold text-[#071B63]">Protected</span>}
                  </td>
                  <td className="py-3 px-4 text-xs text-[#68738A]">{u.active ? 'Active' : 'Suspended'}</td>
                  <td className="py-3 px-4 text-right">
                    {u.uid !== user?.uid && !protectedSuper && (
                      <button type="button" onClick={() => void toggleActive(u)} className="text-xs font-semibold text-[#E6007E] hover:underline">
                        {u.active ? 'Suspend' : 'Activate'}
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
            {users.length === 0 && <tr><td colSpan={5} className="py-10 text-center text-[#68738A]">Only the bootstrapped Super Admin currently holds access.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
};

/* ==================== WEBSITE SETTINGS ==================== */
export const AdminSettingsModule: React.FC = () => {
  const { settings, isSuperAdmin, refreshData, logAudit } = usePortal();
  const [form, setForm] = useState(settings);
  const [msg, setMsg] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => { setForm(settings); }, [settings]);

  if (!isSuperAdmin) return <p className="text-sm text-[#68738A] bg-white border border-[#E4E9F2] rounded-xl shadow-sm p-6">Only Super Admin can update Website Settings.</p>;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true); setMsg(null);
    await setDoc(doc(db, 'settings', 'site'), {
      siteTitle: form.siteTitle.slice(0, 120),
      leaderName: form.leaderName.slice(0, 120),
      position: form.position.slice(0, 120),
      wardName: form.wardName.slice(0, 80),
      constituency: form.constituency.slice(0, 80),
      county: form.county.slice(0, 80),
      tagline: (form.tagline || '').slice(0, 240),
      biography: (form.biography || '').slice(0, 6000),
      leadershipJourney: (form.leadershipJourney || '').slice(0, 6000),
      vision: (form.vision || '').slice(0, 2000),
      mission: (form.mission || '').slice(0, 2000),
      portraitUrl: safeUrl(form.portraitUrl),
      heroImageUrl: safeUrl(form.heroImageUrl),
      contactEmail: (form.contactEmail || '').slice(0, 160),
      contactPhone: (form.contactPhone || '').slice(0, 60),
      officeLocation: (form.officeLocation || '').slice(0, 240),
      priorities: (form.priorities || []).slice(0, 10),
      directoryImported: Boolean(form.directoryImported),
      updatedAt: new Date().toISOString(),
    });
    await logAudit('update', 'settings', 'site', 'Updated website settings and profile');
    await refreshData();
    setSaving(false);
    setMsg('Website settings saved and published.');
  };

  return (
    <form onSubmit={handleSave} className="space-y-6 max-w-4xl">
      <h2 className="font-serif-display text-3xl font-semibold text-[#071B63]">Website Settings &amp; Leader Profile</h2>
      {msg && <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-900 text-sm">{msg}</div>}
      <div className="bg-white border border-[#E4E9F2] rounded-xl shadow-sm p-6 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div><label className={labelCls}>Leader Name</label><input className={inputCls} value={form.leaderName} onChange={(e) => setForm({ ...form, leaderName: e.target.value })} /></div>
          <div><label className={labelCls}>Position</label><input className={inputCls} value={form.position} onChange={(e) => setForm({ ...form, position: e.target.value })} /></div>
          <div><label className={labelCls}>Official Portrait URL</label><input className={inputCls} placeholder="https://..." value={form.portraitUrl || ''} onChange={(e) => setForm({ ...form, portraitUrl: e.target.value })} /></div>
          <div><label className={labelCls}>Hero Banner URL</label><input className={inputCls} placeholder="https://..." value={form.heroImageUrl || ''} onChange={(e) => setForm({ ...form, heroImageUrl: e.target.value })} /></div>
        </div>
        <div><label className={labelCls}>Hero Tagline</label><input className={inputCls} value={form.tagline || ''} onChange={(e) => setForm({ ...form, tagline: e.target.value })} /></div>
        <div><label className={labelCls}>Verified Biography</label><textarea rows={4} className={inputCls} value={form.biography || ''} onChange={(e) => setForm({ ...form, biography: e.target.value })} /></div>
        <div><label className={labelCls}>Leadership Journey</label><textarea rows={4} className={inputCls} value={form.leadershipJourney || ''} onChange={(e) => setForm({ ...form, leadershipJourney: e.target.value })} /></div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div><label className={labelCls}>Vision</label><textarea rows={2} className={inputCls} value={form.vision || ''} onChange={(e) => setForm({ ...form, vision: e.target.value })} /></div>
          <div><label className={labelCls}>Mission</label><textarea rows={2} className={inputCls} value={form.mission || ''} onChange={(e) => setForm({ ...form, mission: e.target.value })} /></div>
          <div><label className={labelCls}>Office Email</label><input className={inputCls} value={form.contactEmail || ''} onChange={(e) => setForm({ ...form, contactEmail: e.target.value })} /></div>
          <div><label className={labelCls}>Office Phone</label><input className={inputCls} value={form.contactPhone || ''} onChange={(e) => setForm({ ...form, contactPhone: e.target.value })} /></div>
        </div>
        <div><label className={labelCls}>Office Address</label><input className={inputCls} value={form.officeLocation || ''} onChange={(e) => setForm({ ...form, officeLocation: e.target.value })} /></div>
        <button type="submit" disabled={saving} className={btnPrimary}>{saving ? 'Saving...' : 'Save Website Settings'}</button>
      </div>
    </form>
  );
};

/* ==================== AUDIT LOGS ==================== */
export const AdminAuditModule: React.FC = () => {
  const { isSuperAdmin } = usePortal();
  const [logs, setLogs] = useState<AuditLogRecord[]>([]);

  useEffect(() => {
    if (!isSuperAdmin) return;
    getDocs(collection(db, 'auditLogs'))
      .then((snap) => {
        setLogs(
          snap.docs
            .map((d) => ({ id: d.id, ...(d.data() as Omit<AuditLogRecord, 'id'>) }))
            .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''))
            .slice(0, 100)
        );
      })
      .catch(() => setLogs([]));
  }, [isSuperAdmin]);

  if (!isSuperAdmin) return <p className="text-sm text-[#68738A] bg-white border border-[#E4E9F2] rounded-xl shadow-sm p-6">Only Super Admin can inspect Audit Logs.</p>;

  return (
    <div className="space-y-6">
      <h2 className="font-serif-display text-3xl font-semibold text-[#071B63]">Immutable Audit Logs</h2>
      <div className="bg-white border border-[#E4E9F2] rounded-xl shadow-sm overflow-x-auto">
        <table className="w-full text-left border-collapse text-sm">
          <thead><tr className="border-b border-[#E4E9F2] bg-[#F5F7FC] text-xs uppercase tracking-wider text-[#68738A]"><th className="py-3.5 px-4 font-semibold">Timestamp</th><th className="py-3.5 px-4 font-semibold">Actor</th><th className="py-3.5 px-4 font-semibold">Action</th><th className="py-3.5 px-4 font-semibold">Summary</th></tr></thead>
          <tbody className="divide-y divide-[#E4E9F2]">
            {logs.map((l) => (
              <tr key={l.id} className="hover:bg-[#F5F7FC]/70 transition-colors">
                <td className="py-3 px-4 font-mono-data text-xs text-[#68738A] whitespace-nowrap">{l.createdAt.replace('T', ' ').slice(0, 19)}</td>
                <td className="py-3 px-4 text-xs text-[#17213A]">{l.actorEmail}</td>
                <td className="py-3 px-4 text-xs uppercase tracking-wider font-semibold text-[#E6007E]">{l.action}</td>
                <td className="py-3 px-4 text-[#17213A]">{l.summary}</td>
              </tr>
            ))}
            {logs.length === 0 && <tr><td colSpan={4} className="py-10 text-center text-[#68738A]">No administrative actions logged yet.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
};
