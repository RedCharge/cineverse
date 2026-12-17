import React from 'react';

export function SantaHat({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 120 100"
      className={`w-9 h-9 drop-shadow-md select-none pointer-events-none ${className}`}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      {/* Pom-pom */}
      <circle cx="18" cy="42" r="9" fill="#f8fafc" stroke="#e2e8f0" strokeWidth="1.5" />
      <circle cx="16" cy="40" r="3" fill="#ffffff" opacity="0.8" />

      {/* Hat body (Red cone folded over to the left) */}
      <path
        d="M32 72C28 54 22 46 16 43C28 42 46 45 62 55C82 68 98 78 104 84C92 85 64 85 32 72Z"
        fill="url(#santaRedGrad)"
      />
      <path
        d="M54 36C45 28 32 30 22 42C26 46 38 52 56 64C78 78 98 84 104 84C98 72 82 52 54 36Z"
        fill="url(#santaRedGrad)"
      />

      {/* Fluffy white brim */}
      <path
        d="M30 70C42 66 78 66 94 76C100 80 96 90 84 92C62 95 50 90 32 90C22 90 24 73 30 70Z"
        fill="#ffffff"
        stroke="#f1f5f9"
        strokeWidth="1.5"
      />
      {/* Brim texture bumps */}
      <circle cx="36" cy="80" r="5" fill="#f8fafc" />
      <circle cx="48" cy="84" r="6" fill="#ffffff" />
      <circle cx="62" cy="82" r="5.5" fill="#f8fafc" />
      <circle cx="76" cy="81" r="5" fill="#ffffff" />
      <circle cx="88" cy="77" r="4.5" fill="#f8fafc" />

      <defs>
        <linearGradient id="santaRedGrad" x1="20" y1="35" x2="95" y2="85" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#ef4444" />
          <stop offset="50%" stopColor="#dc2626" />
          <stop offset="100%" stopColor="#991b1b" />
        </linearGradient>
      </defs>
    </svg>
  );
}
