import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { collection, limit, onSnapshot, query } from 'firebase/firestore';
import {
  CheckCircle2,
  ExternalLink,
  EyeOff,
  Flag,
  MessageCircle,
  Search,
  ShieldAlert,
  Trash2,
} from 'lucide-react';
import { usePortal } from '../../contexts/PortalContext';
import { db } from '../../lib/firebase';
import {
  deleteComment,
  formatRelativeTime,
  getPublicationUrl,
  moderateCommentStatus,
  resolveCommentReportStatus,
  timestampToMillis,
} from '../../lib/community';
import type {
  CommentRecord,
  CommentReportRecord,
  CommentStatus,
  PublicationType,
} from '../../lib/types';

export const AdminCommentsModule: React.FC = () => {
  const { isEditor, logAudit } = usePortal();
  const [comments, setComments] = useState<CommentRecord[]>([]);
  const [reports, setReports] = useState<CommentReportRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | CommentStatus>('all');
  const [typeFilter, setTypeFilter] = useState<'all' | PublicationType>('all');
  const [dateRange, setDateRange] = useState<'all' | '7d' | '30d'>('all');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    if (!isEditor) {
      setLoading(false);
      return;
    }
    const unsubComments = onSnapshot(
      query(collection(db, 'comments'), limit(500)),
      (snap) => {
        setComments(
          snap.docs
            .map((d) => ({ id: d.id, ...(d.data() as Omit<CommentRecord, 'id'>) }))
            .sort((a, b) => timestampToMillis(b.createdAt) - timestampToMillis(a.createdAt))
        );
        setLoading(false);
      },
      () => {
        setError('Unable to load comments for moderation.');
        setLoading(false);
      }
    );

    const unsubReports = onSnapshot(
      query(collection(db, 'commentReports'), limit(500)),
      (snap) => {
        setReports(
          snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<CommentReportRecord, 'id'>) }))
        );
      },
      () => {
        setReports([]);
      }
    );

    return () => {
      unsubComments();
      unsubReports();
    };
  }, [isEditor]);

  const reportsByComment = useMemo(() => {
    const map: Record<string, CommentReportRecord[]> = {};
    for (const r of reports) {
      if (!map[r.commentId]) map[r.commentId] = [];
      map[r.commentId].push(r);
    }
    return map;
  }, [reports]);

  const kpis = useMemo(
    () => ({
      total: comments.length,
      published: comments.filter((c) => c.status === 'published').length,
      reported: comments.filter((c) => c.status === 'reported').length,
      hidden: comments.filter((c) => c.status === 'hidden').length,
    }),
    [comments]
  );

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const now = Date.now();
    const cutoff =
      dateRange === '7d'
        ? now - 7 * 24 * 60 * 60 * 1000
        : dateRange === '30d'
          ? now - 30 * 24 * 60 * 60 * 1000
          : 0;

    return comments.filter((c) => {
      if (statusFilter !== 'all' && c.status !== statusFilter) return false;
      if (typeFilter !== 'all' && c.publicationType !== typeFilter) return false;
      if (cutoff && timestampToMillis(c.createdAt) < cutoff) return false;
      if (!q) return true;
      return (
        c.text.toLowerCase().includes(q) ||
        c.displayName.toLowerCase().includes(q) ||
        (c.publicationTitle || '').toLowerCase().includes(q) ||
        c.publicationId.toLowerCase().includes(q)
      );
    });
  }, [comments, searchQuery, statusFilter, typeFilter, dateRange]);

  const handleStatusChange = async (comment: CommentRecord, nextStatus: CommentStatus) => {
    setNotice(null);
    try {
      await moderateCommentStatus(comment.id, nextStatus);
      // Resolve open reports automatically when moderator approves or hides
      const openReports = (reportsByComment[comment.id] || []).filter((r) => r.status === 'open');
      for (const r of openReports) {
        await resolveCommentReportStatus(r.id, nextStatus === 'hidden' ? 'resolved' : 'dismissed');
      }
      await logAudit(
        `comment.${nextStatus}`,
        'comment',
        comment.id,
        `Moderated comment by ${comment.displayName} to ${nextStatus} on ${comment.publicationType}:${comment.publicationId}`
      );
      setNotice({ tone: 'ok', text: `Comment marked as ${nextStatus}.` });
    } catch (err) {
      setNotice({
        tone: 'err',
        text: err instanceof Error ? err.message : 'Failed to update comment status.',
      });
    }
  };

  const handleDelete = async (comment: CommentRecord) => {
    setNotice(null);
    setConfirmDeleteId(null);
    try {
      await deleteComment(comment.id);
      await logAudit(
        'comment.delete',
        'comment',
        comment.id,
        `Deleted comment by ${comment.displayName} on ${comment.publicationType}:${comment.publicationId}`
      );
      setNotice({ tone: 'ok', text: 'Comment permanently deleted.' });
    } catch (err) {
      setNotice({
        tone: 'err',
        text: err instanceof Error ? err.message : 'Failed to delete comment.',
      });
    }
  };

  const handleResolveReport = async (
    report: CommentReportRecord,
    nextStatus: 'resolved' | 'dismissed'
  ) => {
    setNotice(null);
    try {
      await resolveCommentReportStatus(report.id, nextStatus);
      await logAudit(
        `comment_report.${nextStatus}`,
        'commentReport',
        report.id,
        `Marked comment report ${report.id} as ${nextStatus}`
      );
      setNotice({ tone: 'ok', text: `Report marked as ${nextStatus}.` });
    } catch (err) {
      setNotice({
        tone: 'err',
        text: err instanceof Error ? err.message : 'Failed to update report.',
      });
    }
  };

  if (!isEditor) {
    return (
      <div className="bg-white border border-[#E5E7EB] rounded-3xl p-10 text-center">
        <ShieldAlert className="w-9 h-9 text-amber-500 mx-auto mb-3" />
        <h2 className="font-display text-xl font-bold text-[#111827]">Moderator access required</h2>
        <p className="text-sm text-[#6B7280] mt-1">
          Only Editors and Super Administrators can moderate community comments.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <p className="text-[11px] uppercase tracking-[0.18em] text-[#8B5CF6] font-semibold mb-1">
          Community Safety
        </p>
        <h1 className="type-section font-semibold text-[#111827]">Comment Moderation</h1>
        <p className="text-sm text-[#6B7280] mt-1">
          Review public comments, inspect flagged reports, approve or hide entries, and keep
          discussions constructive.
        </p>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
        {[
          { label: 'Total Comments', value: kpis.total, accent: '#111827' },
          { label: 'Published', value: kpis.published, accent: '#10B981' },
          { label: 'Reported', value: kpis.reported, accent: '#F59E0B' },
          { label: 'Hidden', value: kpis.hidden, accent: '#EF4444' },
        ].map((card) => (
          <div
            key={card.label}
            className="bg-white border border-[#E5E7EB] rounded-2xl p-5 relative overflow-hidden"
          >
            <span
              aria-hidden="true"
              className="absolute top-0 left-0 right-0 h-[3px]"
              style={{ backgroundColor: card.accent }}
            />
            <p className="font-mono-data text-3xl font-semibold text-[#111827] tabular-nums">
              {card.value}
            </p>
            <p className="text-xs text-[#6B7280] mt-1 font-medium">{card.label}</p>
          </div>
        ))}
      </div>

      {notice && (
        <div
          className={`px-4 py-3 rounded-2xl border text-xs font-medium ${
            notice.tone === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-red-50 border-red-200 text-red-800'
          }`}
        >
          {notice.text}
        </div>
      )}

      {/* Search & Filters */}
      <div className="bg-white border border-[#E5E7EB] rounded-2xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="relative">
          <Search className="w-4 h-4 text-[#9CA3AF] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search text, author, post..."
            className="w-full min-h-[40px] pl-9 pr-3 rounded-xl bg-[#FAF9F6] border border-[#E5E7EB] text-xs focus:outline-none focus:ring-2 focus:ring-[#8B5CF6]/30"
          />
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as 'all' | CommentStatus)}
          className="min-h-[40px] px-3 rounded-xl bg-[#FAF9F6] border border-[#E5E7EB] text-xs text-[#111827]"
        >
          <option value="all">All Statuses</option>
          <option value="reported">Reported Only</option>
          <option value="published">Published Only</option>
          <option value="hidden">Hidden Only</option>
        </select>

        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value as 'all' | PublicationType)}
          className="min-h-[40px] px-3 rounded-xl bg-[#FAF9F6] border border-[#E5E7EB] text-xs text-[#111827]"
        >
          <option value="all">All Publication Types</option>
          <option value="news">News</option>
          <option value="photo">Photos</option>
          <option value="video">Videos</option>
          <option value="activity">Activities</option>
          <option value="post">Posts</option>
        </select>

        <select
          value={dateRange}
          onChange={(e) => setDateRange(e.target.value as 'all' | '7d' | '30d')}
          className="min-h-[40px] px-3 rounded-xl bg-[#FAF9F6] border border-[#E5E7EB] text-xs text-[#111827]"
        >
          <option value="all">All Time</option>
          <option value="7d">Last 7 Days</option>
          <option value="30d">Last 30 Days</option>
        </select>
      </div>

      {/* Comments List */}
      {loading ? (
        <div className="bg-white border border-[#E5E7EB] rounded-2xl p-8 text-center text-sm text-[#6B7280]">
          Loading community comments...
        </div>
      ) : error ? (
        <div className="bg-red-50 border border-red-200 rounded-2xl p-6 text-sm text-red-700">
          {error}
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-white border border-dashed border-[#D1D5DB] rounded-3xl p-12 text-center">
          <MessageCircle className="w-8 h-8 text-[#9CA3AF] mx-auto mb-2" />
          <p className="font-display text-lg font-bold text-[#111827]">No matching comments</p>
          <p className="text-xs text-[#6B7280] mt-1">
            Adjust your filters or check back when community members comment.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((c) => {
            const commentReports = reportsByComment[c.id] || [];
            const openReports = commentReports.filter((r) => r.status === 'open');
            const pubUrl = getPublicationUrl(c.publicationType, c.publicationId);
            return (
              <article
                key={c.id}
                className="bg-white border border-[#E5E7EB] rounded-2xl p-5 space-y-3 shadow-sm"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold text-[#111827]">{c.displayName}</span>
                      <span
                        className={`text-[11px] font-semibold uppercase tracking-wider ${
                          c.status === 'reported'
                            ? 'text-amber-600'
                            : c.status === 'hidden'
                              ? 'text-red-600'
                              : 'text-emerald-600'
                        }`}
                      >
                        {c.status}
                      </span>
                      <span className="text-xs text-[#6B7280]">
                        · {formatRelativeTime(c.createdAt)}
                      </span>
                      {c.parentCommentId && (
                        <span className="text-[11px] text-[#6B7280]">· Reply</span>
                      )}
                    </div>
                    <p className="text-xs text-[#6B7280] mt-0.5 flex flex-wrap items-center gap-1.5">
                      <span className="uppercase font-semibold text-[#8B5CF6]">
                        {c.publicationType}
                      </span>
                      <span>·</span>
                      <span className="truncate max-w-md">
                        {c.publicationTitle || c.publicationId}
                      </span>
                      <Link
                        to={pubUrl}
                        className="inline-flex items-center gap-1 text-[#3156A6] font-semibold hover:underline"
                      >
                        View post <ExternalLink className="w-3 h-3" />
                      </Link>
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {c.status !== 'published' && (
                      <button
                        type="button"
                        onClick={() => void handleStatusChange(c, 'published')}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" /> Approve / Restore
                      </button>
                    )}
                    {c.status !== 'hidden' && (
                      <button
                        type="button"
                        onClick={() => void handleStatusChange(c, 'hidden')}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-900 text-xs font-semibold"
                      >
                        <EyeOff className="w-3.5 h-3.5" /> Hide
                      </button>
                    )}
                    {confirmDeleteId === c.id ? (
                      <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-red-50 border border-red-200">
                        <button
                          type="button"
                          onClick={() => void handleDelete(c)}
                          className="text-xs font-bold text-red-700 hover:underline"
                        >
                          Confirm Delete
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="text-xs text-[#6B7280]"
                        >
                          Cancel
                        </button>
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(c.id)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-red-200 text-red-600 hover:bg-red-50 text-xs font-semibold"
                      >
                        <Trash2 className="w-3.5 h-3.5" /> Delete
                      </button>
                    )}
                  </div>
                </div>

                <p className="text-sm text-[#1F2937] leading-relaxed whitespace-pre-wrap bg-[#FAF9F6] border border-[#F1F2F4] rounded-xl p-3.5">
                  {c.text}
                </p>

                {commentReports.length > 0 && (
                  <div className="rounded-xl bg-amber-50 border border-amber-200 p-3.5 space-y-2">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-amber-800 inline-flex items-center gap-1.5">
                      <Flag className="w-3.5 h-3.5" />
                      Reports ({openReports.length} open / {commentReports.length} total)
                    </p>
                    <ul className="space-y-1.5">
                      {commentReports.map((r) => (
                        <li
                          key={r.id}
                          className="flex flex-wrap items-center justify-between gap-2 text-xs text-amber-950"
                        >
                          <span>
                            &ldquo;{r.reason}&rdquo;{' '}
                            <span className="text-amber-700">({r.status})</span>
                          </span>
                          {r.status === 'open' && (
                            <span className="inline-flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => void handleResolveReport(r, 'resolved')}
                                className="font-semibold text-amber-900 underline"
                              >
                                Mark Resolved
                              </button>
                              <button
                                type="button"
                                onClick={() => void handleResolveReport(r, 'dismissed')}
                                className="font-medium text-amber-700 hover:underline"
                              >
                                Dismiss
                              </button>
                            </span>
                          )}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
