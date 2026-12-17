import React from 'react';

export interface CineIconProps {
  className?: string;
  active?: boolean;
}

export function IconBrowse({ className = 'w-5 h-5', active = false }: CineIconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <circle
        cx="12"
        cy="12"
        r="9"
        stroke="currentColor"
        strokeWidth="1.75"
        fill={active ? 'currentColor' : 'none'}
        fillOpacity={active ? 0.14 : 0}
      />
      <path
        d="M15.6 8.4L13.5 13.5L8.4 15.6L10.5 10.5L15.6 8.4Z"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinejoin="round"
        fill={active ? 'currentColor' : 'none'}
        fillOpacity={active ? 0.85 : 0}
      />
      <circle cx="12" cy="12" r="1" fill="currentColor" />
    </svg>
  );
}

export function IconDiscover({ className = 'w-5 h-5', active = false }: CineIconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <rect
        x="3.5"
        y="4.5"
        width="17"
        height="15"
        rx="4"
        stroke="currentColor"
        strokeWidth="1.75"
        fill={active ? 'currentColor' : 'none'}
        fillOpacity={active ? 0.14 : 0}
      />
      <path
        d="M9.75 9.2L15.25 12L9.75 14.8V9.2Z"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinejoin="round"
        fill={active ? 'currentColor' : 'none'}
      />
      <path d="M7 4.5V7M17 4.5V7M7 17V19.5M17 17V19.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

export function IconMovies({ className = 'w-5 h-5', active = false }: CineIconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <rect
        x="3.5"
        y="7.5"
        width="17"
        height="12.5"
        rx="3"
        stroke="currentColor"
        strokeWidth="1.75"
        fill={active ? 'currentColor' : 'none'}
        fillOpacity={active ? 0.14 : 0}
      />
      <path
        d="M4 7.5L19.5 4.2"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
      />
      <path
        d="M7.5 6.8L9.5 10.5M13 5.6L15 9.6"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <path
        d="M10.5 11.8L14.5 14L10.5 16.2V11.8Z"
        fill={active ? 'currentColor' : 'none'}
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function IconNollywood({ className = 'w-5 h-5', active = false }: CineIconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <rect
        x="3.25"
        y="4.75"
        width="17.5"
        height="14.5"
        rx="3.5"
        stroke="currentColor"
        strokeWidth="1.75"
        fill={active ? 'currentColor' : 'none'}
        fillOpacity={active ? 0.14 : 0}
      />
      <path
        d="M7.5 4.75V19.25M16.5 4.75V19.25"
        stroke="currentColor"
        strokeWidth="1.5"
      />
      <path
        d="M10.5 9.25L14.75 12L10.5 14.75V9.25Z"
        fill={active ? 'currentColor' : 'none'}
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function IconTvShows({ className = 'w-5 h-5', active = false }: CineIconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <rect
        x="3"
        y="6.5"
        width="18"
        height="12"
        rx="3.25"
        stroke="currentColor"
        strokeWidth="1.75"
        fill={active ? 'currentColor' : 'none'}
        fillOpacity={active ? 0.14 : 0}
      />
      <path d="M8.5 3.5L12 6.5L15.5 3.5" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M8.5 21H15.5" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
      <path d="M10.2 10.5L14.6 12.5L10.2 14.5V10.5Z" fill={active ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
    </svg>
  );
}

export function IconWatchlist({ className = 'w-5 h-5', active = false }: CineIconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path
        d="M6.25 4.75C6.25 3.92 6.92 3.25 7.75 3.25H16.25C17.08 3.25 17.75 3.92 17.75 4.75V20.25L12 16.6L6.25 20.25V4.75Z"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinejoin="round"
        fill={active ? 'currentColor' : 'none'}
        fillOpacity={active ? 0.18 : 0}
      />
      <path
        d="M9.5 9.75H14.5M12 7.25V12.25"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function IconComingSoon({ className = 'w-5 h-5', active = false }: CineIconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <rect
        x="3.5"
        y="5"
        width="17"
        height="15"
        rx="3.25"
        stroke="currentColor"
        strokeWidth="1.75"
        fill={active ? 'currentColor' : 'none'}
        fillOpacity={active ? 0.14 : 0}
      />
      <path d="M8 3.25V6.25M16 3.25V6.25M3.5 9.5H20.5" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
      <circle cx="15.5" cy="14.5" r="2.25" fill={active ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.5" />
    </svg>
  );
}

export function IconFriends({ className = 'w-5 h-5', active = false }: CineIconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <circle
        cx="9.5"
        cy="8.5"
        r="3.25"
        stroke="currentColor"
        strokeWidth="1.75"
        fill={active ? 'currentColor' : 'none'}
        fillOpacity={active ? 0.18 : 0}
      />
      <path
        d="M4 18.75C4 15.85 6.46 13.75 9.5 13.75C12.54 13.75 15 15.85 15 18.75"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
      />
      <circle cx="16.25" cy="9.5" r="2.25" stroke="currentColor" strokeWidth="1.6" />
      <path d="M16.5 14C18.65 14.3 20.25 15.95 20.25 18.25" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

export function IconParties({ className = 'w-5 h-5', active = false }: CineIconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path
        d="M4.25 7.75C4.25 6.65 5.15 5.75 6.25 5.75H17.75C18.85 5.75 19.75 6.65 19.75 7.75V9.75C18.65 9.75 17.75 10.65 17.75 11.75C17.75 12.85 18.65 13.75 19.75 13.75V16.25C19.75 17.35 18.85 18.25 17.75 18.25H6.25C5.15 18.25 4.25 17.35 4.25 16.25V13.75C5.35 13.75 6.25 12.85 6.25 11.75C6.25 10.65 5.35 9.75 4.25 9.75V7.75Z"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinejoin="round"
        fill={active ? 'currentColor' : 'none'}
        fillOpacity={active ? 0.16 : 0}
      />
      <path
        d="M10.25 9.5L14.5 12L10.25 14.5V9.5Z"
        fill={active ? 'currentColor' : 'none'}
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function IconMessages({ className = 'w-5 h-5', active = false }: CineIconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path
        d="M5.25 5.5H18.75C19.85 5.5 20.75 6.4 20.75 7.5V15.25C20.75 16.35 19.85 17.25 18.75 17.25H9.5L5 20.25V17.25C3.9 17.25 3.25 16.35 3.25 15.25V7.5C3.25 6.4 4.15 5.5 5.25 5.5Z"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinejoin="round"
        fill={active ? 'currentColor' : 'none'}
        fillOpacity={active ? 0.15 : 0}
      />
      <path d="M8 10.25H16M8 13.25H13" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
    </svg>
  );
}

export function IconSettings({ className = 'w-5 h-5', active = false }: CineIconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path d="M4.5 7.5H14.5M18 7.5H19.5" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
      <circle
        cx="16.25"
        cy="7.5"
        r="2"
        stroke="currentColor"
        strokeWidth="1.75"
        fill={active ? 'currentColor' : 'none'}
        fillOpacity={active ? 0.3 : 0}
      />
      <path d="M4.5 16.5H6.5M10 16.5H19.5" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
      <circle
        cx="8.25"
        cy="16.5"
        r="2"
        stroke="currentColor"
        strokeWidth="1.75"
        fill={active ? 'currentColor' : 'none'}
        fillOpacity={active ? 0.3 : 0}
      />
    </svg>
  );
}

export function IconProfile({ className = 'w-5 h-5', active = false }: CineIconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <circle
        cx="12"
        cy="8.5"
        r="3.5"
        stroke="currentColor"
        strokeWidth="1.75"
        fill={active ? 'currentColor' : 'none'}
        fillOpacity={active ? 0.18 : 0}
      />
      <path
        d="M5.25 19.25C5.65 15.85 8.5 14 12 14C15.5 14 18.35 15.85 18.75 19.25"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function IconSearchGlass({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <circle cx="11" cy="11" r="6.75" stroke="currentColor" strokeWidth="1.85" />
      <path d="M16 16L20.25 20.25" stroke="currentColor" strokeWidth="1.85" strokeLinecap="round" />
    </svg>
  );
}

export function IconBellGlass({ className = 'w-[18px] h-[18px]' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path
        d="M6.5 10.25C6.5 7.21 8.96 4.75 12 4.75C15.04 4.75 17.5 7.21 17.5 10.25V14.25L19.25 16.75H4.75L6.5 14.25V10.25Z"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinejoin="round"
      />
      <path d="M10 19.25C10.45 20.15 11.18 20.6 12 20.6C12.82 20.6 13.55 20.15 14 19.25" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
    </svg>
  );
}

export function IconBrandMark({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <rect x="3" y="4" width="18" height="16" rx="5" fill="#E50914" />
      <path d="M10 8.5L16 12L10 15.5V8.5Z" fill="#FFFFFF" />
    </svg>
  );
}
