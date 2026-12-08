import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { Download, X } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        title="Install RedCharger App"
        aria-label="Install RedCharger App"
        className="inline-flex items-center gap-1.5 h-9 px-3 rounded-full glass-card hover:border-[#E50914] text-xs font-semibold text-[#151924] dark:text-white transition-colors cursor-pointer shrink-0"
      >
        <Download className="w-3.5 h-3.5 text-[#E50914]" />
        <span className="hidden md:inline">Install App</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          title="Install RedCharger on iOS"
          aria-label="Install RedCharger on iOS"
          className="inline-flex items-center gap-1.5 h-9 px-3 rounded-full glass-card hover:border-[#E50914] text-xs font-semibold text-[#151924] dark:text-white transition-colors cursor-pointer shrink-0"
        >
          <Download className="w-3.5 h-3.5 text-[#E50914]" />
          <span className="hidden md:inline">Install App</span>
        </button>

        {showIOSGuide &&
          typeof document !== 'undefined' &&
          createPortal(
            <div
              className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-md p-4"
              onClick={() => setShowIOSGuide(false)}
            >
              <div
                onClick={(e) => e.stopPropagation()}
                className="w-full max-w-sm rounded-3xl glass-panel p-6 shadow-2xl"
              >
                <div className="flex items-center justify-between mb-3">
                  <h3 className="font-display text-base font-bold text-[#151924] dark:text-white">
                    Install RedCharger
                  </h3>
                  <button
                    type="button"
                    onClick={() => setShowIOSGuide(false)}
                    className="w-8 h-8 rounded-full flex items-center justify-center text-slate-500 hover:bg-white/60 dark:hover:bg-white/10 cursor-pointer"
                    aria-label="Close install guide"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  1. Tap the <strong>Share</strong> button in Safari&apos;s toolbar.
                  <br />
                  2. Scroll down and tap <strong>Add to Home Screen</strong>.
                </p>
              </div>
            </div>,
            document.body,
          )}
      </>
    );
  }

  return null;
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 flex items-center gap-2 rounded-full bg-amber-500/95 backdrop-blur-md px-3.5 py-1.5 text-xs font-semibold text-white shadow-lg">
      <span className="h-2 w-2 rounded-full bg-white animate-pulse" />
      Offline Mode — Cached content active
    </div>
  );
};
