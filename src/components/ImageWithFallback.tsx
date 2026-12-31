import React, { useState } from 'react';
import { Image as ImageIcon } from 'lucide-react';
import { safeUrl } from '../lib/utils';

interface Props {
  src?: string;
  alt: string;
  className?: string;
  imgClassName?: string;
  fallbackLabel?: string;
  aspectClass?: string;
  eager?: boolean;
  dark?: boolean;
}

export const ImageWithFallback: React.FC<Props> = ({
  src,
  alt,
  className = '',
  imgClassName = '',
  fallbackLabel = 'Photograph Pending',
  aspectClass = 'aspect-[4/3]',
  eager = false,
  dark = false,
}) => {
  const [failed, setFailed] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const validSrc = safeUrl(src);

  if (!validSrc || failed) {
    return (
      <div
        className={`${aspectClass} ${
          dark
            ? 'bg-gradient-to-br from-[#1E293B] via-[#07152E] to-[#111827]'
            : 'bg-gradient-to-br from-[#F1F2F4] via-[#EFEFF2] to-[#E5E5EA]'
        } flex flex-col items-center justify-center text-center px-6 ${className}`}
      >
        <div
          className={`w-10 h-10 rounded-full flex items-center justify-center mb-2 ${
            dark ? 'bg-white/10 text-white/60' : 'bg-white/80 text-[#6B7280] shadow-apple-sm'
          }`}
        >
          <ImageIcon className="w-4 h-4" strokeWidth={1.6} />
        </div>
        <span className={`text-xs font-medium ${dark ? 'text-white/60' : 'text-[#6B7280]'}`}>
          {fallbackLabel}
        </span>
      </div>
    );
  }

  return (
    <div
      className={`relative ${aspectClass} overflow-hidden ${
        dark ? 'bg-[#07152E]' : 'bg-[#F1F2F4]'
      } ${className}`}
    >
      {!loaded && (
        <div
          className={`absolute inset-0 ${dark ? 'bg-white/[0.04]' : 'skeleton-shimmer'}`}
          aria-hidden="true"
        />
      )}
      <img
        src={validSrc}
        alt={alt}
        referrerPolicy="no-referrer"
        onLoad={() => setLoaded(true)}
        onError={() => setFailed(true)}
        className={`w-full h-full object-cover transition-opacity duration-500 ${
          loaded ? 'opacity-100' : 'opacity-0'
        } ${imgClassName}`}
        loading={eager ? 'eager' : 'lazy'}
        decoding={eager ? 'sync' : 'async'}
      />
    </div>
  );
};
