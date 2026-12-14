import React from 'react';

const SAKURA_PETALS = [
  { left: '6%', delay: '0s', duration: '6.5s', size: 14, rotate: 25 },
  { left: '22%', delay: '1.8s', duration: '7.8s', size: 18, rotate: -35 },
  { left: '38%', delay: '3.5s', duration: '6.2s', size: 13, rotate: 45 },
  { left: '54%', delay: '0.8s', duration: '8.2s', size: 16, rotate: 15 },
  { left: '69%', delay: '4.2s', duration: '7.1s', size: 15, rotate: -25 },
  { left: '83%', delay: '2.1s', duration: '6.6s', size: 17, rotate: 50 },
  { left: '94%', delay: '5.0s', duration: '8.4s', size: 12, rotate: -15 }
];

/** Animated falling sakura petals backdrop shared across Japanese study pages. */
export const SakuraFallingBackground: React.FC = () => (
  <div
    style={{
      position: 'absolute',
      inset: 0,
      pointerEvents: 'none',
      overflow: 'hidden',
      zIndex: 0
    }}
  >
    {SAKURA_PETALS.map((p, i) => (
      <span
        key={i}
        style={{
          position: 'absolute',
          left: p.left,
          top: '-20px',
          width: p.size,
          height: p.size * 1.3,
          animation: `sakuraFall ${p.duration} linear infinite`,
          animationDelay: p.delay,
          opacity: 0.75,
          display: 'block'
        }}
      >
        <svg viewBox="0 0 30 40" width="100%" height="100%" style={{ transform: `rotate(${p.rotate}deg)` }}>
          <path
            d="M 15 2 C 22 10, 30 22, 24 32 C 18 40, 8 38, 4 30 C 0 20, 8 10, 15 2 Z"
            fill="#fda4af"
            opacity="0.8"
          />
        </svg>
      </span>
    ))}
  </div>
);
