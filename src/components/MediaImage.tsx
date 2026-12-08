import React, { useEffect, useRef, useState } from 'react';
import { Film, User as UserIcon } from 'lucide-react';

interface MediaImageProps {
  src: string | null | undefined;
  alt: string;
  className?: string;
  fallbackType?: 'media' | 'avatar';
  fallbackLabel?: string;
  eager?: boolean;
  noScaleOnLoad?: boolean;
}

export function MediaImage({
  src,
  alt,
  className = '',
  fallbackType = 'media',
  fallbackLabel,
  eager = false,
  noScaleOnLoad = false,
}: MediaImageProps) {
  const imgRef = useRef<HTMLImageElement>(null);
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
    const el = imgRef.current;
    if (el && el.complete && el.naturalWidth > 0) {
      setLoaded(true);
    } else {
      setLoaded(false);
    }
  }, [src]);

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
      ref={imgRef}
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      loading={eager ? 'eager' : 'lazy'}
      decoding={eager ? 'sync' : 'async'}
      data-loaded={loaded ? 'true' : 'false'}
      onLoad={() => setLoaded(true)}
      onError={() => setFailed(true)}
      className={`${className} ${
        noScaleOnLoad
          ? 'transition-[opacity,filter] duration-400 ease-[cubic-bezier(0.16,1,0.3,1)]'
          : 'transition-[opacity,filter,transform] duration-500 ease-[cubic-bezier(0.16,1,0.3,1)]'
      } ${
        loaded
          ? 'opacity-100 blur-0'
          : noScaleOnLoad
            ? 'opacity-0 blur-md'
            : 'opacity-0 blur-md scale-[1.03]'
      }`}
    />
  );
}
