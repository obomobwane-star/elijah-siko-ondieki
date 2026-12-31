import React, { useEffect, useRef, useState } from 'react';
import {
  AnimatePresence,
  motion,
  useInView,
  useMotionValue,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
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
      viewport={{ once: true, amount: 0.08 }}
      transition={{ duration: prefersReduced ? 0 : 0.65, delay, ease: EASE_PREMIUM }}
      className={className}
      {...rest}
    >
      {children}
    </motion.div>
  );
};

/* Cinematic image wipe reveal using compositor clip-path + gentle settle scale */
export const ImageMaskReveal: React.FC<{
  children: React.ReactNode;
  className?: string;
  delay?: number;
}> = ({ children, className = '', delay = 0 }) => {
  const prefersReduced = useReducedMotion();
  return (
    <motion.div
      initial={
        prefersReduced
          ? { opacity: 1 }
          : { opacity: 0, clipPath: 'inset(6% 0% 0% 0% round 16px)', scale: 1.035 }
      }
      whileInView={{ opacity: 1, clipPath: 'inset(0% 0% 0% 0% round 16px)', scale: 1 }}
      viewport={{ once: true, amount: 0.12 }}
      transition={{ duration: prefersReduced ? 0 : 0.85, delay, ease: EASE_PREMIUM }}
      className={className}
    >
      {children}
    </motion.div>
  );
};

/* Scroll-linked subtle parallax wrapper (GPU transform only) */
export const ParallaxStage: React.FC<{
  children: React.ReactNode;
  offset?: number;
  className?: string;
}> = ({ children, offset = 36, className = '' }) => {
  const ref = useRef<HTMLDivElement | null>(null);
  const prefersReduced = useReducedMotion();
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ['start end', 'end start'],
  });
  const y = useTransform(scrollYProgress, [0, 1], [-offset, offset]);
  const smoothY = useSpring(y, { stiffness: 120, damping: 28, mass: 0.4 });

  return (
    <div ref={ref} className={className}>
      <motion.div style={prefersReduced ? undefined : { y: smoothY }} className="h-full w-full will-change-transform">
        {children}
      </motion.div>
    </div>
  );
};

/* Ultra-thin reading progress hairline at top of viewport */
export const ScrollProgressBar: React.FC<{ tone?: 'gold' | 'royal' | 'ig' }> = ({ tone = 'ig' }) => {
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, { stiffness: 200, damping: 32, restDelta: 0.001 });
  const prefersReduced = useReducedMotion();
  if (prefersReduced) return null;

  return (
    <motion.div
      style={{ scaleX, transformOrigin: '0% 50%' }}
      aria-hidden="true"
      className={`fixed top-0 left-0 right-0 z-[70] h-[2.5px] pointer-events-none ${
        tone === 'gold'
          ? 'bg-gradient-to-r from-[#C6A46A] via-[#F4726B] to-[#8B5CF6]'
          : tone === 'royal'
            ? 'bg-gradient-to-r from-[#3156A6] to-[#8B5CF6]'
            : 'bg-gradient-to-r from-[#3156A6] via-[#8B5CF6] to-[#F4726B]'
      }`}
    />
  );
};

/* Accessible subtle magnetic hover wrapper (pointer-fine desktop only) */
export const MagneticButton: React.FC<{
  children: React.ReactNode;
  className?: string;
  strength?: number;
}> = ({ children, className = '', strength = 0.16 }) => {
  const ref = useRef<HTMLDivElement | null>(null);
  const prefersReduced = useReducedMotion();
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const sx = useSpring(x, { stiffness: 260, damping: 20 });
  const sy = useSpring(y, { stiffness: 260, damping: 20 });

  const handleMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (prefersReduced || !ref.current) return;
    if (typeof window !== 'undefined' && !window.matchMedia('(pointer: fine)').matches) return;
    const rect = ref.current.getBoundingClientRect();
    const dx = e.clientX - (rect.left + rect.width / 2);
    const dy = e.clientY - (rect.top + rect.height / 2);
    x.set(Math.max(-6, Math.min(6, dx * strength)));
    y.set(Math.max(-5, Math.min(5, dy * strength)));
  };

  const handleLeave = () => {
    x.set(0);
    y.set(0);
  };

  return (
    <motion.div
      ref={ref}
      onMouseMove={handleMove}
      onMouseLeave={handleLeave}
      style={prefersReduced ? undefined : { x: sx, y: sy }}
      className={`inline-block ${className}`}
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
      viewport={{ once: true, amount: 0.06 }}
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
          transition: { duration: prefersReduced ? 0 : 0.55, ease: EASE_PREMIUM },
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
  const inView = useInView(ref, { once: true, amount: 0.25 });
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
    const ms = Math.max(260, duration * 1000);

    const step = (now: number) => {
      const elapsed = now - start;
      const progress = Math.min(1, elapsed / ms);
      const eased = 1 - Math.pow(1 - progress, 4);
      setDisplay(Math.round(value * eased));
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
        exit={prefersReduced ? { opacity: 1 } : { opacity: 0, y: -4 }}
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
      transition={{ duration: 0.24, ease: EASE_PREMIUM }}
      className={className}
      {...rest}
    >
      {children}
    </motion.div>
  );
};

export const SkeletonCard: React.FC<{ className?: string }> = ({ className = '' }) => (
  <div
    className={`rounded-2xl border border-[#E5E7EB] bg-white p-5 ${className}`}
    aria-hidden="true"
  >
    <div className="aspect-[4/3] w-full rounded-xl skeleton-shimmer mb-4" />
    <div className="h-3.5 w-24 rounded-full skeleton-shimmer mb-2.5" />
    <div className="h-5 w-3/4 rounded-md skeleton-shimmer" />
    <div className="mt-2 h-3.5 w-full rounded-md skeleton-shimmer" />
    <div className="mt-1.5 h-3.5 w-2/3 rounded-md skeleton-shimmer" />
  </div>
);

export const SkeletonPostGrid: React.FC<{ count?: number }> = ({ count = 6 }) => (
  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6" aria-hidden="true">
    {Array.from({ length: count }).map((_, idx) => (
      <SkeletonCard key={idx} />
    ))}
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
  <div className="pointer-events-none fixed bottom-6 right-5 z-[120] max-w-sm w-[calc(100vw-2.5rem)] pb-safe">
    <AnimatePresence>
      {notice && (
        <motion.div
          key={notice.id}
          initial={{ opacity: 0, y: 16, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 10, scale: 0.97 }}
          transition={{ duration: 0.22, ease: EASE_PREMIUM }}
          role="status"
          className={`pointer-events-auto flex items-start gap-3 rounded-2xl border px-4 py-3.5 text-sm shadow-apple-md backdrop-blur-xl ${
            notice.tone === 'error'
              ? 'border-red-200/80 bg-red-50/95 text-red-900'
              : notice.tone === 'info'
                ? 'border-[#E5E7EB] bg-white/95 text-[#111827]'
                : 'border-emerald-200/80 bg-emerald-50/95 text-emerald-900'
          }`}
        >
          {notice.tone === 'error' ? (
            <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-red-700" />
          ) : notice.tone === 'info' ? (
            <Info className="h-4 w-4 shrink-0 mt-0.5 text-[#3156A6]" />
          ) : (
            <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5 text-emerald-700" />
          )}
          <p className="flex-1 leading-snug font-medium">{notice.message}</p>
          <button
            type="button"
            onClick={onDismiss}
            className="text-current opacity-60 hover:opacity-100 rounded-full p-0.5"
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
        className="fixed inset-0 z-[130] flex items-center justify-center bg-[#111827]/60 p-4 backdrop-blur-md"
        onClick={onCancel}
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.96, y: 10 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.96, y: 6 }}
          transition={{ duration: 0.24, ease: EASE_PREMIUM }}
          onClick={(e) => e.stopPropagation()}
          role="dialog"
          aria-modal="true"
          className="w-full max-w-md rounded-2xl border border-[#E5E7EB] bg-white p-6 shadow-apple-dark"
        >
          <div className="flex items-start gap-3">
            {destructive && (
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-red-50 text-red-600">
                <AlertTriangle className="h-4 w-4" />
              </div>
            )}
            <div className="flex-1">
              <h3 className="text-lg font-semibold text-[#111827] leading-tight tracking-tight">{title}</h3>
              <p className="mt-1.5 text-sm text-[#6B7280] leading-relaxed">{description}</p>
            </div>
          </div>
          <div className="mt-6 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onCancel}
              className="rounded-xl border border-[#E5E7EB] bg-white px-4 py-2 text-xs font-semibold text-[#111827] hover:bg-[#F1F2F4] transition-colors"
            >
              {cancelLabel}
            </button>
            <button
              type="button"
              onClick={onConfirm}
              className={`rounded-xl px-4 py-2 text-xs font-semibold text-white transition-colors ${
                destructive
                  ? 'bg-red-600 hover:bg-red-700'
                  : 'bg-[#111827] hover:bg-[#3156A6]'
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
