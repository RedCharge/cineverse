import React, { useEffect, useRef, useState } from 'react';
import { AlertTriangle, Film, RefreshCw, ShieldAlert, ArrowRightLeft } from 'lucide-react';
import {
  getProviderSecurityProfile,
  isAllowedProviderEmbedUrl,
  STREAM_SERVERS,
  type StreamServerId,
} from '../services/videoProviders';

export type ProtectedPlayerStatus = 'loading' | 'loaded' | 'timeout' | 'error';

interface ProtectedVideoPlayerProps {
  server: StreamServerId;
  embedUrl: string | null | undefined;
  title: string;
  subtitleLabel?: string;
  retryNonce?: number;
  timeoutMs?: number;
  hasTrailer?: boolean;
  iframeRef?: React.RefObject<HTMLIFrameElement | null>;
  onSwitchServer?: (nextServer: StreamServerId) => void;
  onOpenTrailer?: () => void;
  onReload?: () => void;
  onStatusChange?: (status: ProtectedPlayerStatus) => void;
}

const DEFAULT_LOAD_TIMEOUT_MS = 9000;

export function ProtectedVideoPlayer({
  server,
  embedUrl,
  title,
  subtitleLabel,
  retryNonce = 0,
  timeoutMs = DEFAULT_LOAD_TIMEOUT_MS,
  hasTrailer = false,
  iframeRef,
  onSwitchServer,
  onOpenTrailer,
  onReload,
  onStatusChange,
}: ProtectedVideoPlayerProps) {
  const [status, setStatus] = useState<ProtectedPlayerStatus>('loading');
  const [errorDetail, setErrorDetail] = useState<string | null>(null);
  const [internalRetryNonce, setInternalRetryNonce] = useState(0);
  const onStatusChangeRef = useRef(onStatusChange);
  onStatusChangeRef.current = onStatusChange;

  const profile = getProviderSecurityProfile(server);
  const isUrlValid = Boolean(embedUrl && isAllowedProviderEmbedUrl(embedUrl, server));
  const effectiveNonce = retryNonce + internalRetryNonce;

  const alternateProvider = STREAM_SERVERS.find((s) => s.id !== server);

  useEffect(() => {
    onStatusChangeRef.current?.(status);
  }, [status]);

  useEffect(() => {
    if (!embedUrl || !isUrlValid) {
      setStatus('error');
      setErrorDetail(
        'Playback blocked: the requested video URL did not pass strict HTTPS provider origin validation.',
      );
      return;
    }

    setStatus('loading');
    setErrorDetail(null);

    const timer = window.setTimeout(() => {
      setStatus((prev) => (prev === 'loading' ? 'timeout' : prev));
    }, timeoutMs);

    return () => window.clearTimeout(timer);
  }, [embedUrl, isUrlValid, server, effectiveNonce, timeoutMs]);

  const handleReload = () => {
    setStatus('loading');
    setErrorDetail(null);
    setInternalRetryNonce((n) => n + 1);
    onReload?.();
  };

  return (
    <div className="relative w-full h-full bg-black overflow-hidden">
      {embedUrl && isUrlValid && status !== 'error' && (
        <iframe
          ref={iframeRef}
          key={`${server}_${embedUrl}_${effectiveNonce}`}
          src={embedUrl}
          title={title}
          className="w-full h-full border-0 block"
          sandbox={profile.sandbox}
          allow={profile.allow}
          referrerPolicy={profile.referrerPolicy}
          allowFullScreen
          onLoad={() => setStatus('loaded')}
          onError={() => {
            setStatus('error');
            setErrorDetail(
              `${profile.label} could not load inside the protected frame.`,
            );
          }}
        />
      )}

      {/* Clean Loading Indicator Overlay */}
      {status === 'loading' && (
        <div className="absolute inset-0 z-20 bg-[#0D0E12]/90 backdrop-blur-sm flex flex-col items-center justify-center p-6 text-center pointer-events-none">
          <div className="w-11 h-11 rounded-full border-2 border-white/20 border-t-[#E50914] animate-spin mb-4" />
          <p className="font-display text-sm sm:text-base font-bold text-white">
            Loading {profile.label} Player...
          </p>
          <p className="text-xs text-slate-400 mt-1 font-mono tabular-nums">
            {subtitleLabel ||
              (profile.sandbox
                ? 'Sandbox pop-up & redirect guard active'
                : 'Origin & message guard active')}
          </p>
        </div>
      )}

      {/* Helpful Error / Timeout Recovery Overlay */}
      {(status === 'timeout' || status === 'error') && (
        <div className="absolute inset-0 z-30 bg-[#0D0E12]/95 backdrop-blur-md flex flex-col items-center justify-center p-6 text-center">
          <div className="w-12 h-12 rounded-2xl bg-red-500/15 text-[#E50914] flex items-center justify-center mb-4">
            {!isUrlValid ? (
              <ShieldAlert className="w-6 h-6" />
            ) : (
              <AlertTriangle className="w-6 h-6" />
            )}
          </div>

          <h2 className="font-display text-lg sm:text-xl font-bold text-white mb-2">
            {status === 'timeout'
              ? `${profile.label} Is Taking Too Long to Respond`
              : 'Video Playback Unavailable'}
          </h2>

          <p className="text-xs sm:text-sm text-slate-300 max-w-md mb-5 leading-relaxed">
            {errorDetail ||
              `${profile.label} did not finish loading in time. You can reload the player${
                alternateProvider ? ` or switch to ${alternateProvider.label}` : ''
              } to continue watching inside the app.`}
          </p>

          <div className="flex flex-wrap items-center justify-center gap-3">
            {isUrlValid && (
              <button
                type="button"
                onClick={handleReload}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#E50914] hover:bg-[#c80812] text-white text-xs sm:text-sm font-semibold transition-colors cursor-pointer"
              >
                <RefreshCw className="w-4 h-4" />
                Reload Player
              </button>
            )}

            {alternateProvider && onSwitchServer && (
              <button
                type="button"
                onClick={() => onSwitchServer(alternateProvider.id)}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/12 hover:bg-white/22 text-white text-xs sm:text-sm font-semibold transition-colors cursor-pointer"
              >
                <ArrowRightLeft className="w-4 h-4 text-[#E50914]" />
                Switch to {alternateProvider.label}
              </button>
            )}

            {hasTrailer && onOpenTrailer && (
              <button
                type="button"
                onClick={onOpenTrailer}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs sm:text-sm font-semibold transition-colors cursor-pointer"
              >
                <Film className="w-4 h-4" />
                Official Trailer
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
