import React from 'react';
import { AlertCircle, RefreshCw } from 'lucide-react';

interface TmdbStatusBannerProps {
  error: string;
  isMissingCredentials?: boolean;
  onRetry: () => void;
}

export function TmdbStatusBanner({
  error,
  isMissingCredentials,
  onRetry,
}: TmdbStatusBannerProps) {
  return (
    <div className="rounded-3xl glass-panel p-6 sm:p-8 text-center max-w-2xl mx-auto my-8">
      <div className="w-12 h-12 rounded-2xl bg-red-500/12 text-[#E50914] flex items-center justify-center mx-auto mb-4">
        <AlertCircle className="w-6 h-6" />
      </div>
      <h3 className="font-display text-lg font-bold text-[#151924] dark:text-white mb-2">
        {isMissingCredentials ? 'Catalog Configuration Required' : 'Unable to Load Catalog'}
      </h3>
      <p className="text-sm text-slate-600 dark:text-slate-400 mb-5 leading-relaxed">
        {isMissingCredentials
          ? 'Please configure your media catalog environment variables to load titles.'
          : error}
      </p>
      <button
        onClick={onRetry}
        className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#E50914] hover:bg-[#c80812] text-white text-xs font-semibold transition-colors cursor-pointer"
      >
        <RefreshCw className="w-4 h-4" />
        Retry Connection
      </button>
    </div>
  );
}

export function TmdbAttributionFooter() {
  return (
    <footer className="mt-12 pt-6 pb-24 lg:pb-6 border-t border-slate-200/70 dark:border-white/[0.08] flex items-center justify-center text-xs text-slate-500 dark:text-slate-400">
      <span>© {new Date().getFullYear()} RedCharger. All rights reserved.</span>
    </footer>
  );
}
