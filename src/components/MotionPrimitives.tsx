import React, { useEffect, useRef, useState } from 'react';
import {
  AnimatePresence,
  motion,
  useInView,
  useReducedMotion,
  type HTMLMotionProps,
} from 'framer-motion';
import { AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';

export const EASE_PREMIUM = [0.22, 1, 0.36, 1] as const;

interface RevealProps extends HTMLMotionProps<'div'> {
  children: React.ReactNode;
  delay?: number;
  distance?: number;
  className?: string;
}

export const Reveal: React.FC<RevealProps> = ({
  children,
  delay = 0,
  distance = 18,
  className = '',
  ...rest
}) => {
  const prefersReduced = useReducedMotion();
  return (
    <motion.div
      initial={prefersReduced ? { opacity: 1 } : { opacity: 0, y: distance }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.12 }}
      transition={{ duration: prefersReduced ? 0 : 0.55, delay, ease: EASE_PREMIUM }}
      className={className}
      {...rest}
    >
      {children}
    </motion.div>
  );
};

interface StaggerGridProps {
  children: React.ReactNode;
  className?: string;
  stagger?: number;
}

export const StaggerGrid: React.FC<StaggerGridProps> = ({
  children,
  className = '',
  stagger = 0.06,
}) => {
  const prefersReduced = useReducedMotion();
  return (
    <motion.div
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true, amount: 0.1 }}
      variants={{
        hidden: {},
        visible: {
          transition: {
            staggerChildren: prefersReduced ? 0 : stagger,
          },
        },
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
};

export const StaggerItem: React.FC<{
  children: React.ReactNode;
  className?: string;
}> = ({ children, className = '' }) => {
  const prefersReduced = useReducedMotion();
  return (
    <motion.div
      variants={{
        hidden: prefersReduced ? { opacity: 1 } : { opacity: 0, y: 16 },
        visible: {
          opacity: 1,
          y: 0,
          transition: { duration: prefersReduced ? 0 : 0.45, ease: EASE_PREMIUM },
        },
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
};

export const AnimatedCounter: React.FC<{
  value: number;
  className?: string;
  duration?: number;
}> = ({ value, className = '', duration = 0.9 }) => {
  const ref = useRef<HTMLSpanElement | null>(null);
  const inView = useInView(ref, { once: true, amount: 0.5 });
  const prefersReduced = useReducedMotion();
  const [display, setDisplay] = useState<number>(prefersReduced ? value : 0);

  useEffect(() => {
    if (prefersReduced) {
      setDisplay(value);
      return;
    }
    if (!inView) return;
    let rafId = 0;
    const start = performance.now();
    const startVal = 0;
    const ms = Math.max(250, duration * 1000);

    const step = (now: number) => {
      const elapsed = now - start;
      const progress = Math.min(1, elapsed / ms);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(Math.round(startVal + (value - startVal) * eased));
      if (progress < 1) {
        rafId = requestAnimationFrame(step);
      }
    };
    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [value, inView, duration, prefersReduced]);

  return (
    <span ref={ref} className={className}>
      {display}
    </span>
  );
};

export const PageTransition: React.FC<{
  children: React.ReactNode;
  routeKey: string;
}> = ({ children, routeKey }) => {
  const prefersReduced = useReducedMotion();
  return (
    <AnimatePresence mode="wait">
      <motion.div
        key={routeKey}
        initial={prefersReduced ? { opacity: 1 } : { opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        exit={prefersReduced ? { opacity: 1 } : { opacity: 0, y: -6 }}
        transition={{ duration: prefersReduced ? 0 : 0.28, ease: EASE_PREMIUM }}
      >
        {children}
      </motion.div>
    </AnimatePresence>
  );
};

export const HoverCard: React.FC<HTMLMotionProps<'div'>> = ({
  children,
  className = '',
  ...rest
}) => {
  const prefersReduced = useReducedMotion();
  return (
    <motion.div
      whileHover={prefersReduced ? undefined : { y: -3 }}
      transition={{ duration: 0.2, ease: EASE_PREMIUM }}
      className={className}
      {...rest}
    >
      {children}
    </motion.div>
  );
};

export const SkeletonCard: React.FC<{ className?: string }> = ({ className = '' }) => (
  <div
    className={`animate-pulse rounded-[2px] border border-[#E4E9F2] bg-white p-5 ${className}`}
    aria-hidden="true"
  >
    <div className="h-3 w-24 bg-[#E4E9F2] rounded-sm" />
    <div className="mt-3 h-5 w-3/4 bg-[#F5F7FC] rounded-sm" />
    <div className="mt-2 h-3.5 w-full bg-[#F5F7FC] rounded-sm" />
    <div className="mt-1.5 h-3.5 w-5/6 bg-[#F5F7FC] rounded-sm" />
  </div>
);

export interface ToastNotice {
  id: string;
  tone: 'success' | 'error' | 'info';
  message: string;
}

export const MotionToast: React.FC<{
  notice: ToastNotice | null;
  onDismiss: () => void;
}> = ({ notice, onDismiss }) => (
  <div className="pointer-events-none fixed bottom-5 right-5 z-[120] max-w-sm w-[calc(100vw-2.5rem)]">
    <AnimatePresence>
      {notice && (
        <motion.div
          key={notice.id}
          initial={{ opacity: 0, y: 20, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 12, scale: 0.96 }}
          transition={{ duration: 0.24, ease: EASE_PREMIUM }}
          role="status"
          className={`pointer-events-auto flex items-start gap-3 rounded-[4px] border px-4 py-3 text-sm shadow-lg ${
            notice.tone === 'error'
              ? 'border-red-200 bg-red-50 text-red-900'
              : notice.tone === 'info'
                ? 'border-[#1554C7]/25 bg-[#F5F7FC] text-[#071B63]'
                : 'border-emerald-200 bg-emerald-50 text-emerald-900'
          }`}
        >
          {notice.tone === 'error' ? (
            <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-red-700" />
          ) : notice.tone === 'info' ? (
            <Info className="h-4 w-4 shrink-0 mt-0.5 text-[#1554C7]" />
          ) : (
            <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5 text-emerald-700" />
          )}
          <p className="flex-1 leading-snug font-medium">{notice.message}</p>
          <button
            type="button"
            onClick={onDismiss}
            className="text-current opacity-60 hover:opacity-100"
            aria-label="Dismiss notification"
          >
            <X className="h-4 w-4" />
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  </div>
);

export const ConfirmDialog: React.FC<{
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}> = ({
  open,
  title,
  description,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  destructive = true,
  onConfirm,
  onCancel,
}) => (
  <AnimatePresence>
    {open && (
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.18 }}
        className="fixed inset-0 z-[130] flex items-center justify-center bg-[#041142]/70 p-4 backdrop-blur-[2px]"
        onClick={onCancel}
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 12 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 8 }}
          transition={{ duration: 0.22, ease: EASE_PREMIUM }}
          onClick={(e) => e.stopPropagation()}
          role="dialog"
          aria-modal="true"
          className="w-full max-w-md rounded-[4px] border border-[#E4E9F2] bg-white p-6 shadow-2xl"
        >
          <div className="flex items-start gap-3">
            {destructive && (
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-red-50 text-red-700">
                <AlertTriangle className="h-4 w-4" />
              </div>
            )}
            <div className="flex-1">
              <h3 className="font-serif text-2xl text-[#071B63] leading-tight">{title}</h3>
              <p className="mt-2 text-sm text-[#68738A] leading-relaxed">{description}</p>
            </div>
          </div>
          <div className="mt-6 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onCancel}
              className="rounded-[2px] border border-[#E4E9F2] bg-white px-4 py-2 text-xs font-semibold uppercase tracking-wider text-[#17213A] hover:bg-[#F5F7FC]"
            >
              {cancelLabel}
            </button>
            <button
              type="button"
              onClick={onConfirm}
              className={`rounded-[2px] px-4 py-2 text-xs font-semibold uppercase tracking-wider text-white ${
                destructive
                  ? 'bg-red-700 hover:bg-red-800'
                  : 'bg-[#1554C7] hover:bg-[#071B63]'
              }`}
            >
              {confirmLabel}
            </button>
          </div>
        </motion.div>
      </motion.div>
    )}
  </AnimatePresence>
);
