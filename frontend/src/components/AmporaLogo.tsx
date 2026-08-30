import React from 'react';

interface AmporaLogoProps {
  size?: 'sm' | 'md' | 'lg' | 'xl';
  showSubtitle?: boolean;
  className?: string;
}

export const AmporaLogo: React.FC<AmporaLogoProps> = ({
  size = 'md',
  showSubtitle = true,
  className = ''
}) => {
  let iconSize = 'h-9 w-9';
  let textSize = 'text-xl';
  let subSize = 'text-[10px]';

  if (size === 'sm') {
    iconSize = 'h-7 w-7';
    textSize = 'text-base';
    subSize = 'text-[8px]';
  } else if (size === 'lg') {
    iconSize = 'h-12 w-12';
    textSize = 'text-2xl';
    subSize = 'text-xs';
  } else if (size === 'xl') {
    iconSize = 'h-16 w-16';
    textSize = 'text-4xl';
    subSize = 'text-sm';
  }

  return (
    <div className={`flex items-center gap-3 ${className}`}>
      {/* Innovative Vector Icon: Geometric Neural Compass Prism */}
      <div className={`relative ${iconSize} shrink-0`}>
        <svg
          viewBox="0 0 48 48"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="h-full w-full drop-shadow-sm"
        >
          <defs>
            <linearGradient id="amporaGrad1" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#2563EB" />
              <stop offset="50%" stopColor="#4F46E5" />
              <stop offset="100%" stopColor="#06B6D4" />
            </linearGradient>
            <linearGradient id="amporaGrad2" x1="100%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#06B6D4" />
              <stop offset="100%" stopColor="#3B82F6" />
            </linearGradient>
            <filter id="amporaGlow" x="-20%" y="-20%" width="140%" height="140%">
              <feGaussianBlur stdDeviation="2" result="blur" />
              <feComposite in="SourceGraphic" in2="blur" operator="over" />
            </filter>
          </defs>

          {/* Hexagonal Dynamic Background Container */}
          <rect width="48" height="48" rx="14" fill="url(#amporaGrad1)" />

          {/* Geometric 'A' + Pathway Compass Matrix */}
          <path
            d="M24 9L36 34H29.5L24 22L18.5 34H12L24 9Z"
            fill="white"
            fillOpacity="0.95"
          />

          {/* Inner Quantum Beacon */}
          <circle cx="24" cy="18" r="3" fill="#06B6D4" />

          {/* Dynamic Cross-Intersecting Pathway Line */}
          <path
            d="M16 28C20 25 28 25 32 28"
            stroke="white"
            strokeWidth="2.5"
            strokeLinecap="round"
          />

          {/* Neural Node Points */}
          <circle cx="16" cy="28" r="2" fill="#E0F2FE" />
          <circle cx="32" cy="28" r="2" fill="#E0F2FE" />
        </svg>
      </div>

      {/* Typography */}
      <div className="flex flex-col leading-tight">
        <span className={`${textSize} font-black tracking-tight text-slate-900 flex items-center`}>
          Ampora
          <span className="inline-block h-1.5 w-1.5 rounded-full bg-blue-600 ml-1 mb-1 animate-pulse" />
        </span>
        {showSubtitle && (
          <span className={`${subSize} font-bold uppercase tracking-widest text-slate-400 -mt-0.5`}>
            Your Path finder
          </span>
        )}
      </div>
    </div>
  );
};
