import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .slice(0, 80);
}

export function isValidIdString(id: string): boolean {
  return /^[a-zA-Z0-9_-]{1,128}$/.test(id);
}

export function safeUrl(url?: string): string {
  if (!url) return '';
  const trimmed = url.trim();
  if (
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://') ||
    trimmed.startsWith('/src/assets/') ||
    trimmed.startsWith('/assets/') ||
    (/^\/api\/r2\/media\?key=public(%2F|\/)[a-zA-Z0-9%._\/-]+$/.test(trimmed) &&
      !trimmed.includes('..') &&
      !trimmed.includes('//'))
  ) {
    return trimmed.slice(0, 1000);
  }
  return '';
}

export function normalizeWhatsAppUrl(raw?: string): string {
  if (!raw) return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('https://') || trimmed.startsWith('http://')) return trimmed.slice(0, 1000);
  if (trimmed.startsWith('wa.me/')) return `https://${trimmed}`.slice(0, 1000);
  const digits = trimmed.replace(/[^\d]/g, '');
  if (digits.length >= 9 && digits.length <= 15) return `https://wa.me/${digits}`;
  return '';
}

export function stripUndefined<T extends Record<string, unknown>>(obj: T): T {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) out[k] = v;
  }
  return out as T;
}

export function formatFirebaseError(error: unknown, fallback = 'Save failed.'): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code || '')
      : '';
  const message =
    error instanceof Error
      ? error.message
      : typeof error === 'string'
        ? error
        : fallback;

  if (code === 'permission-denied' || message.includes('Missing or insufficient permissions')) {
    return `Permission denied (Firestore rule rejected this write). Verify your account email is verified and holds super_admin/editor permissions, and that updated security rules are deployed. [${code || 'permission-denied'}]`;
  }
  if (code === 'unauthenticated') {
    return 'Your sign-in session expired or is missing. Sign in again and retry. [unauthenticated]';
  }
  if (code === 'invalid-argument') {
    return `Invalid data format rejected by Firestore: ${message} [invalid-argument]`;
  }
  if (code === 'failed-precondition') {
    return `Database precondition failed (index or state mismatch): ${message} [failed-precondition]`;
  }
  if (code === 'unavailable' || code === 'deadline-exceeded') {
    return `Network timeout or Firestore temporarily unavailable. Check your connection and retry. [${code}]`;
  }
  if (code === 'resource-exhausted') {
    return 'Firebase daily quota exceeded. Please try again later or check project billing. [resource-exhausted]';
  }
  if (code === 'storage/unauthorized') {
    return 'Firebase Storage denied this upload. Verify Storage security rules allow verified editor/super_admin uploads. [storage/unauthorized]';
  }
  if (code === 'storage/canceled') {
    return 'Upload was canceled. [storage/canceled]';
  }
  if (code === 'storage/quota-exceeded') {
    return 'Firebase Storage quota exceeded. [storage/quota-exceeded]';
  }
  if (code === 'storage/bucket-not-found' || code === 'storage/project-not-found') {
    return 'Firebase Storage bucket is not initialized yet in this Firebase project. Enable Storage in Firebase Console or paste a hosted https:// URL. [' + code + ']';
  }
  if (code === 'storage/retry-limit-exceeded') {
    return 'Upload timed out due to network issues. Please retry. [storage/retry-limit-exceeded]';
  }
  return code ? `${message} [${code}]` : message;
}

export interface AuthDiagnosticContext {
  uid?: string | null;
  emailVerified?: boolean | null;
  tokenEmailVerified?: boolean | null;
  role?: string | null;
  roleSource?: string | null;
  operation: string;
  targetPath: string;
}

export interface StructuredFirebaseError {
  code: string;
  message: string;
  uid: string;
  emailVerified: string;
  tokenEmailVerified: string;
  role: string;
  roleSource: string;
  operation: string;
  targetPath: string;
  hint: string;
}

export function buildFirestoreDiagnostic(
  error: unknown,
  ctx: AuthDiagnosticContext
): StructuredFirebaseError {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code || '')
      : '';
  const rawMessage =
    error instanceof Error
      ? error.message
      : typeof error === 'string'
        ? error
        : 'Unknown database error';
  const resolvedCode =
    code ||
    (rawMessage.includes('Missing or insufficient permissions')
      ? 'permission-denied'
      : 'unknown');

  let hint = 'Review the fields below and retry.';
  if (resolvedCode === 'permission-denied') {
    if (ctx.emailVerified === false || ctx.tokenEmailVerified === false) {
      hint =
        'Your Firebase ID token does not yet show a verified email. Complete email verification, then click Refresh Session / Sign In again.';
    } else if (!ctx.role || ctx.role === 'none') {
      hint =
        'No active super_admin, editor, or contributor role was recognized for this UID. Confirm your users/{uid} document is active or your custom role claim is set.';
    } else {
      hint =
        'Your account is verified, so Firestore likely rejected a field validation rule (required field, length cap, invalid URL, immutable createdAt, or unexpected field) or outdated rules are deployed.';
    }
  } else if (resolvedCode === 'unauthenticated') {
    hint = 'Your sign-in session expired. Sign in again and retry.';
  } else if (resolvedCode === 'invalid-argument') {
    hint = 'One or more fields have an invalid data type or format.';
  }

  return {
    code: resolvedCode,
    message: formatFirebaseError(error),
    uid: ctx.uid || 'signed-out',
    emailVerified:
      ctx.emailVerified === true ? 'true' : ctx.emailVerified === false ? 'false' : 'unknown',
    tokenEmailVerified:
      ctx.tokenEmailVerified === true
        ? 'true'
        : ctx.tokenEmailVerified === false
          ? 'false'
          : 'unknown',
    role: ctx.role || 'none',
    roleSource: ctx.roleSource || 'none',
    operation: ctx.operation,
    targetPath: ctx.targetPath,
    hint,
  };
}

export function getVideoEmbedUrl(url?: string): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  const ytMatch = trimmed.match(
    /(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/
  );
  if (ytMatch) {
    return `https://www.youtube.com/embed/${ytMatch[1]}`;
  }
  const vimeoMatch = trimmed.match(/vimeo\.com\/(?:video\/)?(\d+)/);
  if (vimeoMatch) {
    return `https://player.vimeo.com/video/${vimeoMatch[1]}`;
  }
  return null;
}

export function formatDate(dateStr?: string): string {
  if (!dateStr) return 'Date pending';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString('en-KE', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export function makeDocId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}-${Date.now()}-${rand}`;
}

export function parseCsvLineList(raw: string): string[] {
  return raw
    .split(/[\n,]+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

export function exportToCsv(filename: string, headers: string[], rows: (string | number)[][]) {
  const escape = (val: string | number) => {
    const str = String(val ?? '');
    if (/[",\n]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const csv = [headers.map(escape).join(','), ...rows.map((r) => r.map(escape).join(','))].join(
    '\n'
  );
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const link = document.createElement('a');
  const url = URL.createObjectURL(blob);
  link.setAttribute('href', url);
  link.setAttribute('download', filename.endsWith('.csv') ? filename : `${filename}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function exportToPdf(
  title: string,
  subtitle: string,
  headers: string[],
  rows: (string | number)[][],
  filename: string
) {
  const doc = new jsPDF({ orientation: rows[0]?.length > 5 ? 'landscape' : 'portrait' });
  doc.setFillColor(7, 27, 99);
  doc.rect(0, 0, doc.internal.pageSize.getWidth(), 28, 'F');
  doc.setFillColor(230, 0, 126);
  doc.rect(0, 28, doc.internal.pageSize.getWidth(), 1.5, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(15);
  doc.text(title, 14, 13);
  doc.setTextColor(215, 228, 255);
  doc.setFontSize(9);
  doc.text(subtitle, 14, 21);

  doc.setTextColor(104, 115, 138);
  doc.setFontSize(8);
  doc.text(
    `Generated on ${new Date().toLocaleString('en-KE')} · Figures calculated strictly from stored database records.`,
    14,
    37
  );

  autoTable(doc, {
    startY: 43,
    head: [headers],
    body: rows.length > 0 ? rows : [headers.map((_, i) => (i === 0 ? 'No records match the selected filters.' : ''))],
    styles: { fontSize: 8.5, cellPadding: 3, textColor: [23, 33, 58] },
    headStyles: { fillColor: [21, 84, 199], textColor: [255, 255, 255] },
    alternateRowStyles: { fillColor: [245, 247, 252] },
  });

  doc.save(filename.endsWith('.pdf') ? filename : `${filename}.pdf`);
}

export function exportRowsToCsv(filename: string, records: Record<string, string | number>[]) {
  if (!records.length) {
    exportToCsv(filename, ['Info'], [['No records available']]);
    return;
  }
  const headers = Object.keys(records[0]);
  const rows = records.map((r) => headers.map((h) => r[h] ?? ''));
  exportToCsv(filename, headers, rows);
}

export function toEmbedVideoUrl(url?: string): string {
  return getVideoEmbedUrl(url) || '';
}

export function statusBadgeClass(status: string): string {
  switch (status) {
    case 'completed':
      return 'bg-emerald-100 text-emerald-800';
    case 'ongoing':
      return 'bg-blue-100 text-[#1554C7]';
    case 'planned':
      return 'bg-indigo-100 text-indigo-800';
    case 'proposed':
      return 'bg-purple-100 text-[#7025D6]';
    case 'stalled':
      return 'bg-amber-100 text-amber-800';
    case 'suspended':
      return 'bg-red-100 text-red-700';
    default:
      return 'bg-slate-100 text-slate-700';
  }
}


