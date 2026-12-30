import React, { useState } from 'react';
import { MapPin } from 'lucide-react';
import { safeUrl } from '../lib/utils';

interface Props {
  src?: string;
  alt: string;
  className?: string;
  fallbackLabel?: string;
  aspectClass?: string;
}

export const ImageWithFallback: React.FC<Props> = ({
  src,
  alt,
  className = '',
  fallbackLabel = 'Photograph Pending',
  aspectClass = 'aspect-[4/3]',
}) => {
  const [failed, setFailed] = useState(false);
  const validSrc = safeUrl(src);

  if (!validSrc || failed) {
    return (
      <div
        className={`${aspectClass} bg-gradient-to-br from-[#071B63] via-[#1554C7] to-[#7025D6] flex flex-col items-center justify-center text-center px-6 ${className}`}
      >
        <MapPin className="w-6 h-6 text-white/90 mb-2" strokeWidth={1.5} />
        <span className="text-xs uppercase tracking-[0.16em] text-white/85 font-medium">
          {fallbackLabel}
        </span>
      </div>
    );
  }

  return (
    <div className={`${aspectClass} overflow-hidden bg-[#F5F7FC] ${className}`}>
      <img
        src={validSrc}
        alt={alt}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className="w-full h-full object-cover transition-transform duration-300"
        loading="lazy"
      />
    </div>
  );
};
