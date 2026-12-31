import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  CornerDownRight,
  Eye,
  EyeOff,
  Flag,
  Loader2,
  MessageCircle,
  Pencil,
  Send,
  Trash2,
  X,
} from 'lucide-react';
import { usePortal } from '../contexts/PortalContext';
import type { CommentRecord, CommentStatus, PublicationType } from '../lib/types';
import {
  createComment,
  deleteComment,
  formatRelativeTime,
  MAX_COMMENT_LENGTH,
  moderateCommentStatus,
  reportComment,
  updateCommentText,
  usePublicationComments,
  validateCommentText,
} from '../lib/community';
import { safeUrl } from '../lib/utils';

interface CommentSectionProps {
  publicationId: string;
  publicationType: PublicationType;
  publicationTitle?: string;
  dark?: boolean;
  compact?: boolean;
  title?: string;
}

function AvatarBadge({
  name,
  photoURL,
  dark,
}: {
  name: string;
  photoURL?: string;
  dark?: boolean;
}) {
  const safe = safeUrl(photoURL);
  const initials = (name || 'C')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0])
    .join('')
    .toUpperCase();

  return (
    <span
      className={`w-9 h-9 rounded-full shrink-0 overflow-hidden flex items-center justify-center text-xs font-bold ${
        dark ? 'bg-white/12 text-white' : 'bg-[#111827] text-white'
      }`}
    >
      {safe ? (
        <img
          src={safe}
          alt={name}
          className="w-full h-full object-cover"
          referrerPolicy="no-referrer"
        />
      ) : (
        initials || 'C'
      )}
    </span>
  );
}

export const CommentSection: React.FC<CommentSectionProps> = ({
  publicationId,
  publicationType,
  publicationTitle,
  dark = false,
  compact = false,
  title = 'Comments',
}) => {
  const { user, isEditor, openCommunityAuth, logAudit } = usePortal();
  const isVerifiedUser = Boolean(user && user.emailVerified);
  const { comments: liveComments, loading, error, retry } = usePublicationComments({
    publicationId,
    publicationType,
    isEditor,
    userUid: isVerifiedUser ? user?.uid : null,
  });

  const [optimisticAdds, setOptimisticAdds] = useState<CommentRecord[]>([]);
  const [optimisticEdits, setOptimisticEdits] = useState<Record<string, string>>({});
  const [optimisticDeletes, setOptimisticDeletes] = useState<Set<string>>(new Set());
  const [optimisticStatuses, setOptimisticStatuses] = useState<Record<string, CommentStatus>>({});

  const [newText, setNewText] = useState('');
  const [replyToId, setReplyToId] = useState<string | null>(null);
  const [replyText, setReplyText] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editText, setEditText] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [reportTarget, setReportTarget] = useState<CommentRecord | null>(null);
  const [reportReason, setReportReason] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'error' | 'info'; message: string } | null>(null);

  const mergedComments = useMemo(() => {
    const byId = new Map<string, CommentRecord>();
    for (const c of liveComments) {
      if (optimisticDeletes.has(c.id)) continue;
      byId.set(c.id, {
        ...c,
        text: optimisticEdits[c.id] ?? c.text,
        status: optimisticStatuses[c.id] ?? c.status,
      });
    }
    for (const c of optimisticAdds) {
      if (optimisticDeletes.has(c.id)) continue;
      if (!byId.has(c.id)) byId.set(c.id, c);
    }
    return Array.from(byId.values());
  }, [liveComments, optimisticAdds, optimisticEdits, optimisticDeletes, optimisticStatuses]);

  const { topLevel, repliesByParent } = useMemo(() => {
    const top: CommentRecord[] = [];
    const byParent: Record<string, CommentRecord[]> = {};
    for (const c of mergedComments) {
      if (!c.parentCommentId) {
        top.push(c);
      } else {
        if (!byParent[c.parentCommentId]) byParent[c.parentCommentId] = [];
        byParent[c.parentCommentId].push(c);
      }
    }
    return { topLevel: top, repliesByParent: byParent };
  }, [mergedComments]);

  const requireVerifiedUser = (reason: string): boolean => {
    if (!user) {
      openCommunityAuth(reason);
      return false;
    }
    if (!user.emailVerified) {
      openCommunityAuth('Please verify your email address to participate in discussions.');
      return false;
    }
    return true;
  };

  const handleAddComment = async (e: React.FormEvent, parentId = '') => {
    e.preventDefault();
    setFeedback(null);
    if (!requireVerifiedUser('Sign in to post a comment or reply.')) return;
    if (!user) return;

    const raw = parentId ? replyText : newText;
    const check = validateCommentText(raw);
    if (!check.ok) {
      setFeedback({ type: 'error', message: check.error || 'Please enter a valid comment.' });
      return;
    }

    const tempId = `temp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const optimistic: CommentRecord = {
      id: tempId,
      publicationId,
      publicationType,
      publicationTitle,
      userId: user.uid,
      displayName: user.displayName?.trim() || user.email?.split('@')[0] || 'Community Member',
      photoURL: safeUrl(user.photoURL || undefined) || undefined,
      text: check.cleaned,
      parentCommentId: parentId,
      status: 'published',
      isEdited: false,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };

    setOptimisticAdds((prev) => [...prev, optimistic]);
    if (parentId) {
      setReplyText('');
      setReplyToId(null);
    } else {
      setNewText('');
    }
    setSubmitting(true);

    try {
      await createComment({
        user,
        publicationId,
        publicationType,
        publicationTitle,
        text: check.cleaned,
        parentCommentId: parentId,
      });
      setOptimisticAdds((prev) => prev.filter((item) => item.id !== tempId));
    } catch (err) {
      setOptimisticAdds((prev) => prev.filter((item) => item.id !== tempId));
      if (parentId) {
        setReplyToId(parentId);
        setReplyText(check.cleaned);
      } else {
        setNewText(check.cleaned);
      }
      setFeedback({
        type: 'error',
        message: err instanceof Error ? err.message : 'Could not post your comment. Please try again.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveEdit = async (comment: CommentRecord) => {
    setFeedback(null);
    const check = validateCommentText(editText);
    if (!check.ok) {
      setFeedback({ type: 'error', message: check.error || 'Invalid comment.' });
      return;
    }
    const previousText = comment.text;
    setOptimisticEdits((prev) => ({ ...prev, [comment.id]: check.cleaned }));
    setEditingId(null);

    try {
      await updateCommentText(comment.id, check.cleaned);
      setOptimisticEdits((prev) => {
        const next = { ...prev };
        delete next[comment.id];
        return next;
      });
    } catch (err) {
      setOptimisticEdits((prev) => ({ ...prev, [comment.id]: previousText }));
      setEditingId(comment.id);
      setEditText(check.cleaned);
      setFeedback({
        type: 'error',
        message: err instanceof Error ? err.message : 'Could not update comment.',
      });
    }
  };

  const handleDelete = async (comment: CommentRecord) => {
    setFeedback(null);
    setConfirmDeleteId(null);
    setOptimisticDeletes((prev) => new Set(prev).add(comment.id));

    try {
      await deleteComment(comment.id);
      if (isEditor && comment.userId !== user?.uid) {
        await logAudit(
          'comment.delete',
          'comment',
          comment.id,
          `Deleted comment on ${comment.publicationType}:${comment.publicationId}`
        );
      }
      setFeedback({ type: 'info', message: 'Comment deleted.' });
    } catch (err) {
      setOptimisticDeletes((prev) => {
        const next = new Set(prev);
        next.delete(comment.id);
        return next;
      });
      setFeedback({
        type: 'error',
        message: err instanceof Error ? err.message : 'Could not delete comment.',
      });
    }
  };

  const handleModerate = async (comment: CommentRecord, nextStatus: CommentStatus) => {
    setFeedback(null);
    const prevStatus = comment.status;
    setOptimisticStatuses((prev) => ({ ...prev, [comment.id]: nextStatus }));
    try {
      await moderateCommentStatus(comment.id, nextStatus);
      await logAudit(
        `comment.${nextStatus}`,
        'comment',
        comment.id,
        `Changed comment status to ${nextStatus} on ${comment.publicationType}:${comment.publicationId}`
      );
      setOptimisticStatuses((prev) => {
        const next = { ...prev };
        delete next[comment.id];
        return next;
      });
    } catch (err) {
      setOptimisticStatuses((prev) => ({ ...prev, [comment.id]: prevStatus }));
      setFeedback({
        type: 'error',
        message: err instanceof Error ? err.message : 'Moderation update failed.',
      });
    }
  };

  const handleReportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reportTarget || !requireVerifiedUser('Sign in to report a comment.')) return;
    if (!user) return;
    setSubmitting(true);
    setFeedback(null);
    try {
      await reportComment({
        user,
        commentId: reportTarget.id,
        publicationId: reportTarget.publicationId,
        publicationType: reportTarget.publicationType,
        reason: reportReason,
      });
      setReportTarget(null);
      setReportReason('');
      setFeedback({
        type: 'info',
        message: 'Thank you. This comment has been flagged for moderator review.',
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not submit report.';
      setFeedback({
        type: 'error',
        message: msg.includes('insufficient permissions')
          ? 'You may have already reported this comment or it is already under review.'
          : msg,
      });
    } finally {
      setSubmitting(false);
    }
  };

  const surfaceCls = dark
    ? 'bg-[#1E293B] border-white/10 text-white'
    : 'bg-white border-[#E5E7EB] text-[#111827]';
  const mutedCls = dark ? 'text-white/65' : 'text-[#6B7280]';
  const inputCls = dark
    ? 'bg-white/6 border-white/15 text-white placeholder:text-white/45 focus:border-[#8B5CF6]'
    : 'bg-[#FAF9F6] border-[#E5E7EB] text-[#111827] placeholder:text-[#9CA3AF] focus:border-[#8B5CF6]';

  const renderComment = (comment: CommentRecord, isReply = false) => {
    const isOwner = Boolean(user && user.uid === comment.userId);
    const isEditing = editingId === comment.id;
    const isConfirmingDelete = confirmDeleteId === comment.id;
    const replies = isReply ? [] : repliesByParent[comment.id] || [];

    return (
      <div
        key={comment.id}
        className={`${isReply ? 'pl-10 sm:pl-12 pt-3' : 'py-4 border-b last:border-b-0'} ${
          dark ? 'border-white/8' : 'border-[#F1F2F4]'
        }`}
      >
        <div className="flex items-start gap-3">
          {isReply && (
            <CornerDownRight
              className={`w-3.5 h-3.5 mt-2.5 -ml-5 shrink-0 ${mutedCls}`}
              aria-hidden="true"
            />
          )}
          <AvatarBadge name={comment.displayName} photoURL={comment.photoURL} dark={dark} />
          <div className="flex-1 min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <span className={`text-[13px] font-semibold ${dark ? 'text-white' : 'text-[#111827]'}`}>
                {comment.displayName}
              </span>
              <span className={`text-[11px] ${mutedCls}`}>
                {formatRelativeTime(comment.createdAt)}
              </span>
              {comment.isEdited && (
                <span className={`text-[11px] italic ${mutedCls}`}>(edited)</span>
              )}
              {comment.status === 'reported' && (
                <span className="text-[11px] font-semibold text-amber-500">Under review</span>
              )}
              {comment.status === 'hidden' && (
                <span className="text-[11px] font-semibold text-red-500">Hidden</span>
              )}
            </div>

            {isEditing ? (
              <div className="mt-2 space-y-2">
                <textarea
                  rows={2}
                  value={editText}
                  onChange={(e) => setEditText(e.target.value)}
                  maxLength={MAX_COMMENT_LENGTH}
                  className={`w-full rounded-xl border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#8B5CF6]/30 ${inputCls}`}
                />
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void handleSaveEdit(comment)}
                    className="px-3 py-1.5 rounded-lg ig-gradient text-white text-xs font-semibold"
                  >
                    Save
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingId(null)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium ${mutedCls}`}
                  >
                    Cancel
                  </button>
                </div>
              </div>
            ) : (
              <p
                className={`mt-1 text-[13.5px] leading-relaxed whitespace-pre-wrap break-words ${
                  dark ? 'text-white/90' : 'text-[#1F2937]'
                }`}
              >
                {comment.text}
              </p>
            )}

            {/* Action Controls */}
            {!isEditing && (
              <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11.5px] font-medium">
                {!isReply && comment.status === 'published' && (
                  <button
                    type="button"
                    onClick={() => {
                      if (!requireVerifiedUser('Sign in to reply to this comment.')) return;
                      setReplyToId((prev) => (prev === comment.id ? null : comment.id));
                      setReplyText('');
                    }}
                    className={`${mutedCls} hover:text-[#8B5CF6] transition-colors`}
                  >
                    Reply
                  </button>
                )}

                {isOwner && comment.status !== 'hidden' && !comment.id.startsWith('temp-') && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingId(comment.id);
                      setEditText(comment.text);
                    }}
                    className={`inline-flex items-center gap-1 ${mutedCls} hover:text-[#3156A6] transition-colors`}
                  >
                    <Pencil className="w-3 h-3" /> Edit
                  </button>
                )}

                {!isOwner && comment.status === 'published' && !comment.id.startsWith('temp-') && (
                  <button
                    type="button"
                    onClick={() => {
                      if (!requireVerifiedUser('Sign in to report a comment.')) return;
                      setReportTarget(comment);
                      setReportReason('');
                    }}
                    className={`inline-flex items-center gap-1 ${mutedCls} hover:text-amber-500 transition-colors`}
                  >
                    <Flag className="w-3 h-3" /> Report
                  </button>
                )}

                {isEditor && !comment.id.startsWith('temp-') && (
                  <>
                    {comment.status === 'hidden' ? (
                      <button
                        type="button"
                        onClick={() => void handleModerate(comment, 'published')}
                        className="inline-flex items-center gap-1 text-emerald-500 hover:underline"
                      >
                        <Eye className="w-3 h-3" /> Restore
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => void handleModerate(comment, 'hidden')}
                        className="inline-flex items-center gap-1 text-amber-500 hover:underline"
                      >
                        <EyeOff className="w-3 h-3" /> Hide
                      </button>
                    )}
                  </>
                )}

                {(isOwner || isEditor) && !comment.id.startsWith('temp-') && (
                  isConfirmingDelete ? (
                    <span className="inline-flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => void handleDelete(comment)}
                        className="text-red-500 font-semibold hover:underline"
                      >
                        Confirm delete
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className={mutedCls}
                      >
                        Cancel
                      </button>
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(comment.id)}
                      className={`inline-flex items-center gap-1 ${mutedCls} hover:text-red-500 transition-colors`}
                    >
                      <Trash2 className="w-3 h-3" /> Delete
                    </button>
                  )
                )}
              </div>
            )}

            {/* Inline Reply Composer */}
            {replyToId === comment.id && (
              <form
                onSubmit={(e) => void handleAddComment(e, comment.id)}
                className="mt-3 flex items-start gap-2"
              >
                <input
                  type="text"
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  maxLength={MAX_COMMENT_LENGTH}
                  placeholder={`Reply to ${comment.displayName}...`}
                  className={`flex-1 min-h-[40px] rounded-xl border px-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#8B5CF6]/30 ${inputCls}`}
                />
                <button
                  type="submit"
                  disabled={submitting || !replyText.trim()}
                  className="min-h-[40px] px-3.5 rounded-xl ig-gradient text-white text-xs font-semibold disabled:opacity-50"
                >
                  Reply
                </button>
              </form>
            )}
          </div>
        </div>

        {/* One-level threaded replies */}
        {replies.length > 0 && (
          <div className="mt-1 space-y-1">{replies.map((r) => renderComment(r, true))}</div>
        )}
      </div>
    );
  };

  return (
    <section
      className={`rounded-3xl border ${surfaceCls} ${compact ? 'p-4 sm:p-5' : 'p-5 sm:p-7'}`}
      aria-label="Community Comments"
    >
      <div className="flex items-center justify-between gap-3 pb-4 border-b border-inherit">
        <div className="flex items-center gap-2">
          <MessageCircle className="w-5 h-5 text-[#8B5CF6]" />
          <h2 className="font-display text-lg font-bold tracking-tight">
            {title}
          </h2>
          <span className={`text-xs font-mono-data ${mutedCls}`}>
            ({mergedComments.length})
          </span>
        </div>
        {!isVerifiedUser && (
          <button
            type="button"
            onClick={() => openCommunityAuth('Sign in with Google or email to join the discussion.')}
            className="text-xs font-semibold text-[#8B5CF6] hover:underline"
          >
            {user && !user.emailVerified ? 'Verify email' : 'Sign in to comment'}
          </button>
        )}
      </div>

      {/* Add Comment Composer */}
      <form onSubmit={(e) => void handleAddComment(e)} className="pt-4 pb-2">
        <div className="flex items-start gap-3">
          <AvatarBadge
            name={user?.displayName || user?.email || 'G'}
            photoURL={user?.photoURL || undefined}
            dark={dark}
          />
          <div className="flex-1 min-w-0">
            <textarea
              rows={compact ? 2 : 3}
              value={newText}
              onChange={(e) => setNewText(e.target.value)}
              onFocus={() => {
                if (!user) {
                  // Allow typing or prompt cleanly on submit
                }
              }}
              maxLength={MAX_COMMENT_LENGTH}
              placeholder={
                isVerifiedUser
                  ? 'Share your thoughts with the community...'
                  : 'Sign in to add a comment...'
              }
              className={`w-full rounded-2xl border px-3.5 py-2.5 text-sm leading-relaxed focus:outline-none focus:ring-2 focus:ring-[#8B5CF6]/30 resize-none ${inputCls}`}
            />
            <div className="mt-2 flex items-center justify-between gap-3">
              <span className={`text-[11px] ${mutedCls}`}>
                {newText.length > 0 ? `${newText.length}/${MAX_COMMENT_LENGTH}` : 'Be respectful and constructive'}
              </span>
              <button
                type="submit"
                disabled={submitting || (isVerifiedUser && !newText.trim())}
                className="inline-flex items-center gap-1.5 min-h-[38px] px-4 rounded-xl ig-gradient text-white text-xs font-semibold hover:opacity-95 transition-opacity disabled:opacity-50"
              >
                {submitting ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Send className="w-3.5 h-3.5" />
                )}
                Post Comment
              </button>
            </div>
          </div>
        </div>
      </form>

      {feedback && (
        <div
          role={feedback.type === 'error' ? 'alert' : 'status'}
          className={`mt-2 mb-2 flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl text-xs border ${
            feedback.type === 'error'
              ? 'bg-red-500/10 border-red-500/30 text-red-500'
              : 'bg-emerald-500/10 border-emerald-500/30 text-emerald-600'
          }`}
        >
          <span className="inline-flex items-center gap-2">
            <AlertCircle className="w-3.5 h-3.5 shrink-0" />
            {feedback.message}
          </span>
          <button type="button" onClick={() => setFeedback(null)} aria-label="Dismiss message">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Loading Skeleton */}
      {loading && (
        <div className="py-4 space-y-4">
          {[1, 2].map((n) => (
            <div key={n} className="flex items-start gap-3 animate-pulse">
              <div className={`w-9 h-9 rounded-full ${dark ? 'bg-white/10' : 'bg-[#F1F2F4]'}`} />
              <div className="flex-1 space-y-2">
                <div className={`h-3 w-32 rounded ${dark ? 'bg-white/10' : 'bg-[#F1F2F4]'}`} />
                <div className={`h-3.5 w-3/4 rounded ${dark ? 'bg-white/10' : 'bg-[#F1F2F4]'}`} />
              </div>
            </div>
          ))}
        </div>
      )}

      {error && !loading && (
        <div
          role="alert"
          className={`my-4 rounded-2xl border p-4 text-center space-y-2.5 ${
            dark
              ? 'bg-red-500/10 border-red-500/30 text-red-200'
              : 'bg-red-50 border-red-200 text-red-800'
          }`}
        >
          <p className="text-xs font-medium">{error}</p>
          <button
            type="button"
            onClick={() => retry()}
            className="inline-flex items-center justify-center px-4 py-1.5 rounded-full bg-[#111827] hover:bg-[#3156A6] text-white text-[11px] font-semibold transition-colors min-h-[34px]"
          >
            Retry loading comments
          </button>
        </div>
      )}

      {!loading && !error && topLevel.length === 0 && (
        <div className="py-8 text-center">
          <MessageCircle className={`w-8 h-8 mx-auto mb-2 opacity-30 ${mutedCls}`} />
          <p className={`text-sm font-medium ${dark ? 'text-white/80' : 'text-[#374151]'}`}>
            No comments yet
          </p>
          <p className={`text-xs mt-1 ${mutedCls}`}>
            Start the conversation by sharing the first comment.
          </p>
        </div>
      )}

      {!loading && !error && topLevel.length > 0 && (
        <div className="mt-2">{topLevel.map((comment) => renderComment(comment, false))}</div>
      )}

      {/* Report Modal */}
      {reportTarget && (
        <div
          className="fixed inset-0 z-[150] bg-[#111827]/75 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setReportTarget(null)}
        >
          <form
            onSubmit={handleReportSubmit}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-white text-[#111827] rounded-3xl p-6 shadow-2xl border border-[#E5E7EB]"
          >
            <div className="flex items-start justify-between gap-3 mb-4">
              <div>
                <h3 className="font-display text-lg font-bold">Report comment</h3>
                <p className="text-xs text-[#6B7280] mt-0.5">
                  Flagged comments are reviewed by portal moderators.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setReportTarget(null)}
                aria-label="Close report dialog"
                className="w-8 h-8 rounded-full flex items-center justify-center text-[#6B7280] hover:bg-[#F1F2F4]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <label htmlFor="report-reason-input" className="block text-xs font-semibold mb-1.5">
              Reason for reporting
            </label>
            <textarea
              id="report-reason-input"
              rows={3}
              required
              maxLength={500}
              value={reportReason}
              onChange={(e) => setReportReason(e.target.value)}
              placeholder="Briefly describe why this comment violates community guidelines..."
              className="w-full rounded-xl border border-[#D1D5DB] bg-[#FAF9F6] px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#8B5CF6]/40"
            />
            <div className="mt-4 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setReportTarget(null)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-[#6B7280] hover:bg-[#F1F2F4]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting || !reportReason.trim()}
                className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold disabled:opacity-50"
              >
                Submit Report
              </button>
            </div>
          </form>
        </div>
      )}
    </section>
  );
};
