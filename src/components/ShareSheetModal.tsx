import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Check,
  Copy,
  ExternalLink,
  MessageCircle,
  Send,
  Share2,
  X,
} from 'lucide-react';
import { buildShareLinks } from '../lib/communityHelpers';
import { getCanonicalUrl } from '../lib/siteConfig';
import { safeUrl } from '../lib/utils';
import { EASE_PREMIUM } from './MotionPrimitives';

interface ShareSheetModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  caption?: string;
  href: string;
  thumbnailUrl?: string;
}

export const ShareSheetModal: React.FC<ShareSheetModalProps> = ({
  open,
  onClose,
  title,
  caption,
  href,
  thumbnailUrl,
}) => {
  const [copied, setCopied] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const permanentUrl = getCanonicalUrl(href);
  const { message, whatsappUrl, facebookUrl, telegramUrl } = buildShareLinks({
    title,
    caption,
    permanentUrl,
  });

  const canNativeShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  useEffect(() => {
    if (!open) return;
    setCopied(false);
    setStatusMessage(null);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(permanentUrl);
      setCopied(true);
      setStatusMessage('Permanent publication link copied to clipboard.');
      window.setTimeout(() => setCopied(false), 2600);
    } catch {
      setStatusMessage('Copy failed — please select and copy the link manually.');
    }
  };

  const handleCopyWithCaption = async () => {
    try {
      await navigator.clipboard.writeText(message);
      setStatusMessage('Caption and publication link copied.');
    } catch {
      setStatusMessage('Copy failed — please select and copy the text manually.');
    }
  };

  const handleNativeShare = async () => {
    if (!canNativeShare) return;
    try {
      await navigator.share({
        title,
        text: (caption || '').trim().slice(0, 180) || title,
        url: permanentUrl,
      });
      setStatusMessage('Shared successfully using your device share sheet.');
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') return;
      setStatusMessage('Unable to open device share sheet. Try copying the link instead.');
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          className="fixed inset-0 z-[155] bg-[#111827]/72 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="share-sheet-title"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, y: 24, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 18, scale: 0.98 }}
            transition={{ duration: 0.22, ease: EASE_PREMIUM }}
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-[440px] bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl border border-[#E5E7EB] overflow-hidden"
          >
            {/* Header */}
            <div className="px-6 pt-5 pb-4 flex items-start justify-between gap-3 border-b border-[#F1F2F4]">
              <div>
                <h2 id="share-sheet-title" className="font-display text-xl font-bold text-[#111827]">
                  Share publication
                </h2>
                <p className="text-xs text-[#6B7280] mt-0.5">
                  Send this exact post to groups, friends, or social channels.
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close share panel"
                className="w-9 h-9 rounded-full flex items-center justify-center text-[#6B7280] hover:bg-[#F1F2F4] hover:text-[#111827]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Post Preview */}
            <div className="px-6 py-4 bg-[#FAF9F6] border-b border-[#F1F2F4] flex items-center gap-3">
              {safeUrl(thumbnailUrl) ? (
                <img
                  src={safeUrl(thumbnailUrl)}
                  alt={title}
                  referrerPolicy="no-referrer"
                  className="w-14 h-14 rounded-xl object-cover shrink-0 border border-[#E5E7EB]"
                />
              ) : (
                <div className="w-14 h-14 rounded-xl ig-gradient text-white flex items-center justify-center shrink-0">
                  <Share2 className="w-6 h-6" />
                </div>
              )}
              <div className="min-w-0">
                <p className="text-sm font-bold text-[#111827] line-clamp-1">{title}</p>
                {caption && (
                  <p className="text-xs text-[#6B7280] line-clamp-1 mt-0.5">{caption}</p>
                )}
                <p className="text-[11px] font-mono-data text-[#3156A6] truncate mt-0.5">
                  {permanentUrl}
                </p>
              </div>
            </div>

            {/* Channels Grid */}
            <div className="p-6 space-y-4">
              <div className="grid grid-cols-2 gap-2.5">
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-2.5 px-4 py-3 rounded-2xl bg-[#25D366]/10 hover:bg-[#25D366]/20 border border-[#25D366]/30 text-[#0F5132] text-xs font-semibold transition-colors min-h-[46px]"
                >
                  <MessageCircle className="w-4 h-4 shrink-0 text-[#128C7E]" />
                  <span className="truncate">WhatsApp / Groups</span>
                  <ExternalLink className="w-3 h-3 ml-auto opacity-60 shrink-0" />
                </a>

                <a
                  href={facebookUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-2.5 px-4 py-3 rounded-2xl bg-[#1877F2]/10 hover:bg-[#1877F2]/20 border border-[#1877F2]/25 text-[#0D47A1] text-xs font-semibold transition-colors min-h-[46px]"
                >
                  <Share2 className="w-4 h-4 shrink-0 text-[#1877F2]" />
                  <span className="truncate">Facebook</span>
                  <ExternalLink className="w-3 h-3 ml-auto opacity-60 shrink-0" />
                </a>

                <a
                  href={telegramUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-2.5 px-4 py-3 rounded-2xl bg-[#229ED9]/10 hover:bg-[#229ED9]/20 border border-[#229ED9]/25 text-[#0C5460] text-xs font-semibold transition-colors min-h-[46px]"
                >
                  <Send className="w-4 h-4 shrink-0 text-[#229ED9]" />
                  <span className="truncate">Telegram</span>
                  <ExternalLink className="w-3 h-3 ml-auto opacity-60 shrink-0" />
                </a>

                {canNativeShare ? (
                  <button
                    type="button"
                    onClick={() => void handleNativeShare()}
                    className="flex items-center gap-2.5 px-4 py-3 rounded-2xl bg-[#8B5CF6]/10 hover:bg-[#8B5CF6]/20 border border-[#8B5CF6]/25 text-[#4C1D95] text-xs font-semibold transition-colors min-h-[46px]"
                  >
                    <Share2 className="w-4 h-4 shrink-0 text-[#8B5CF6]" />
                    <span className="truncate">More Apps...</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => void handleCopyWithCaption()}
                    className="flex items-center gap-2.5 px-4 py-3 rounded-2xl bg-[#F1F2F4] hover:bg-[#E5E7EB] text-[#111827] text-xs font-semibold transition-colors min-h-[46px]"
                  >
                    <Copy className="w-4 h-4 shrink-0 text-[#374151]" />
                    <span className="truncate">Copy Caption + Link</span>
                  </button>
                )}
              </div>

              {/* Copy Permanent Link Input */}
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  readOnly
                  value={permanentUrl}
                  aria-label="Permanent publication URL"
                  onFocus={(e) => e.currentTarget.select()}
                  className="flex-1 min-h-[44px] px-3.5 rounded-xl bg-[#FAF9F6] border border-[#D1D5DB] text-xs font-mono-data text-[#374151] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => void handleCopyLink()}
                  className={`min-h-[44px] px-4 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition-colors shrink-0 ${
                    copied
                      ? 'bg-emerald-600 text-white'
                      : 'bg-[#111827] hover:bg-[#3156A6] text-white'
                  }`}
                >
                  {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                  {copied ? 'Copied' : 'Copy'}
                </button>
              </div>

              {statusMessage && (
                <p role="status" className="text-xs text-emerald-700 font-medium text-center">
                  {statusMessage}
                </p>
              )}

              <p className="text-[11px] text-[#9CA3AF] text-center leading-relaxed">
                WhatsApp group sharing opens directly inside WhatsApp so you can choose any group
                or contact you belong to.
              </p>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
