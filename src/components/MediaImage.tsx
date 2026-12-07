import React, { useState } from 'react';
import { Film, User as UserIcon } from 'lucide-react';

interface MediaImageProps {
  src: string | null | undefined;
  alt: string;
  className?: string;
  fallbackType?: 'media' | 'avatar';
  fallbackLabel?: string;
}

export function MediaImage({
  src,
  alt,
  className = '',
  fallbackType = 'media',
  fallbackLabel,
}: MediaImageProps) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-slate-200 to-slate-300 dark:from-[#20232C] dark:to-[#14161C] text-slate-500 dark:text-slate-400 select-none overflow-hidden ${className}`}
        aria-label={alt}
      >
        {fallbackType === 'avatar' ? (
          <UserIcon className="w-1/2 h-1/2 opacity-70" />
        ) : (
          <>
            <Film className="w-6 h-6 opacity-50 mb-1" />
            {fallbackLabel && (
              <span className="px-2 text-[11px] font-medium text-center line-clamp-2 opacity-75">
                {fallbackLabel}
              </span>
            )}
          </>
        )}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      loading="lazy"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
