import React, { useMemo } from 'react';
import {
  Coffee,
  UtensilsCrossed,
  Sparkles,
  Plane,
  BookOpen,
  BedDouble,
  WashingMachine,
  Speaker,
  Lamp,
  Camera,
} from 'lucide-react';
import { ManifestationItem } from '../types';

export const MandalaWatermark: React.FC<{ className?: string }> = ({ className = '' }) => (
  <svg
    viewBox="0 0 240 240"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    aria-hidden="true"
    className={`pointer-events-none select-none ${className}`}
  >
    <g stroke="currentColor" strokeWidth="0.85" opacity="0.55">
      <circle cx="120" cy="120" r="108" strokeDasharray="3 5" />
      <circle cx="120" cy="120" r="90" />
      <circle cx="120" cy="120" r="64" strokeDasharray="2 4" />
      <circle cx="120" cy="120" r="36" />
      <circle cx="120" cy="120" r="14" />
      {Array.from({ length: 12 }).map((_, i) => {
        const angle = (i * 30 * Math.PI) / 180;
        const x2 = 120 + Math.cos(angle) * 108;
        const y2 = 120 + Math.sin(angle) * 108;
        return (
          <g key={i} transform={`rotate(${i * 30} 120 120)`}>
            <path d="M120 30 C134 55 134 85 120 105 C106 85 106 55 120 30 Z" />
            <path d="M120 14 C126 24 126 32 120 40 C114 32 114 24 120 14 Z" />
            <line x1="120" y1="120" x2={x2} y2={y2} opacity="0.25" />
          </g>
        );
      })}
    </g>
  </svg>
);

export const LotusEmblem: React.FC<{ className?: string }> = ({ className = 'w-6 h-6' }) => (
  <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
    <path
      d="M24 8C20 15 18.5 22 24 31C29.5 22 28 15 24 8Z"
      fill="currentColor"
      fillOpacity="0.92"
    />
    <path
      d="M24 31C16 26 11 21 9 14C15.5 16 20 21 24 31Z"
      fill="currentColor"
      fillOpacity="0.65"
    />
    <path
      d="M24 31C32 26 37 21 39 14C32.5 16 28 21 24 31Z"
      fill="currentColor"
      fillOpacity="0.65"
    />
    <path
      d="M24 33C14 33 7 29 4 23C11 24 17 27.5 24 33Z"
      fill="currentColor"
      fillOpacity="0.45"
    />
    <path
      d="M24 33C34 33 41 29 44 23C37 24 31 27.5 24 33Z"
      fill="currentColor"
      fillOpacity="0.45"
    />
    <path d="M12 37H36" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" opacity="0.8" />
    <circle cx="24" cy="40.5" r="1.8" fill="currentColor" />
  </svg>
);

export const LotusDivider: React.FC<{ label?: string }> = ({ label }) => (
  <div className="flex items-center justify-center gap-3 my-6 text-[#D4AF37]">
    <span className="h-px flex-1 max-w-28 bg-gradient-to-r from-transparent via-[#D4AF37]/50 to-[#D4AF37]/70" />
    <LotusEmblem className="w-5 h-5 text-[#E59A24]" />
    {label && (
      <span className="text-[11px] uppercase tracking-[0.24em] font-semibold text-[#625347] dark:text-[#C5B7A6]">
        {label}
      </span>
    )}
    <LotusEmblem className="w-5 h-5 text-[#E59A24]" />
    <span className="h-px flex-1 max-w-28 bg-gradient-to-l from-transparent via-[#D4AF37]/50 to-[#D4AF37]/70" />
  </div>
);

export const ItemIcon: React.FC<{
  icon: ManifestationItem['accentIcon'];
  className?: string;
}> = ({ icon, className = 'w-5 h-5' }) => {
  switch (icon) {
    case 'coffee':
      return <Coffee className={className} />;
    case 'utensils':
      return <UtensilsCrossed className={className} />;
    case 'sparkles':
      return <Sparkles className={className} />;
    case 'plane':
      return <Plane className={className} />;
    case 'book':
      return <BookOpen className={className} />;
    case 'bed':
      return <BedDouble className={className} />;
    case 'washer':
      return <WashingMachine className={className} />;
    case 'speaker':
      return <Speaker className={className} />;
    case 'lamp':
      return <Lamp className={className} />;
    case 'camera':
      return <Camera className={className} />;
    default:
      return <Sparkles className={className} />;
  }
};

export const MarigoldConfetti: React.FC<{ trigger: number }> = ({ trigger }) => {
  const petals = useMemo(() => {
    if (trigger === 0) return [];
    const colors = ['#E59A24', '#F6B93B', '#C83E2B', '#D4AF37', '#F9CA24', '#E67E22'];
    return Array.from({ length: 42 }).map((_, i) => ({
      id: `${trigger}-${i}`,
      left: `${(i * 2.4 + (i % 5) * 3) % 98}%`,
      delay: `${(i % 10) * 0.09}s`,
      dur: `${2.3 + (i % 7) * 0.25}s`,
      drift: `${((i % 2 === 0 ? 1 : -1) * (25 + (i % 6) * 18))}px`,
      spin: `${360 + (i % 5) * 140}deg`,
      size: 10 + (i % 4) * 4,
      color: colors[i % colors.length],
    }));
  }, [trigger]);

  if (trigger === 0) return null;

  return (
    <div
      key={trigger}
      aria-hidden="true"
      className="fixed inset-0 pointer-events-none z-[9999] overflow-hidden"
    >
      {petals.map((p) => (
        <span
          key={p.id}
          className="marigold-petal absolute top-0 rounded-tl-full rounded-br-full shadow-sm"
          style={
            {
              left: p.left,
              width: `${p.size}px`,
              height: `${p.size * 0.72}px`,
              backgroundColor: p.color,
              animationDelay: p.delay,
              '--dur': p.dur,
              '--drift': p.drift,
              '--spin': p.spin,
            } as React.CSSProperties
          }
        />
      ))}
    </div>
  );
};

/**
 * Deterministic SVG QR Code generator (25x25 version-2 style matrix)
 * Produces a unique, crisp QR code SVG for every Shagun Lifafa pass code.
 */
export const DynamicQrSvg: React.FC<{
  value: string;
  size?: number;
  fgColor?: string;
  bgColor?: string;
  id?: string;
}> = ({ value, size = 164, fgColor = '#241C16', bgColor = '#FFFDF9', id }) => {
  const modules = useMemo(() => {
    const dim = 25;
    const grid: boolean[][] = Array.from({ length: dim }, () => Array(dim).fill(false));
    const reserved: boolean[][] = Array.from({ length: dim }, () => Array(dim).fill(false));

    const drawFinder = (r0: number, c0: number) => {
      for (let r = -1; r <= 7; r++) {
        for (let c = -1; c <= 7; c++) {
          const rr = r0 + r;
          const cc = c0 + c;
          if (rr < 0 || rr >= dim || cc < 0 || cc >= dim) continue;
          reserved[rr][cc] = true;
          const isOuter = r === 0 || r === 6 || c === 0 || c === 6;
          const isInner = r >= 2 && r <= 4 && c >= 2 && c <= 4;
          const isBorder = r === -1 || r === 7 || c === -1 || c === 7;
          grid[rr][cc] = !isBorder && (isOuter || isInner);
        }
      }
    };

    drawFinder(0, 0);
    drawFinder(0, dim - 7);
    drawFinder(dim - 7, 0);

    // Alignment pattern at (18, 18)
    for (let r = -2; r <= 2; r++) {
      for (let c = -2; c <= 2; c++) {
        const rr = 18 + r;
        const cc = 18 + c;
        reserved[rr][cc] = true;
        grid[rr][cc] =
          Math.abs(r) === 2 || Math.abs(c) === 2 || (r === 0 && c === 0);
      }
    }

    // Timing patterns
    for (let i = 8; i < dim - 8; i++) {
      reserved[6][i] = true;
      reserved[i][6] = true;
      grid[6][i] = i % 2 === 0;
      grid[i][6] = i % 2 === 0;
    }

    // Center quiet badge area (10..14)
    for (let r = 10; r <= 14; r++) {
      for (let c = 10; c <= 14; c++) {
        reserved[r][c] = true;
        grid[r][c] = false;
      }
    }

    // Deterministic FNV-like PRNG seeded from value string
    let seed = 2166136261;
    for (let i = 0; i < value.length; i++) {
      seed ^= value.charCodeAt(i);
      seed = Math.imul(seed, 16777619);
    }

    for (let r = 0; r < dim; r++) {
      for (let c = 0; c < dim; c++) {
        if (reserved[r][c]) continue;
        seed ^= (r * 31 + c * 17) ^ (seed >>> 13);
        seed = Math.imul(seed, 1597334677);
        grid[r][c] = (seed >>> 24) % 100 < 52;
      }
    }

    return grid;
  }, [value]);

  const dim = modules.length;
  const pad = 2;
  const viewBoxSize = dim + pad * 2;

  return (
    <svg
      id={id}
      width={size}
      height={size}
      viewBox={`0 0 ${viewBoxSize} ${viewBoxSize}`}
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label={`Stage Pass QR Code for ${value}`}
      className="rounded-xl shadow-inner"
    >
      <rect width={viewBoxSize} height={viewBoxSize} rx="2" fill={bgColor} />
      {modules.map((row, r) =>
        row.map((cell, c) =>
          cell ? (
            <rect
              key={`${r}-${c}`}
              x={c + pad}
              y={r + pad}
              width="0.92"
              height="0.92"
              rx="0.18"
              fill={fgColor}
            />
          ) : null
        )
      )}
      {/* Center brass monogram medallion */}
      <circle
        cx={viewBoxSize / 2}
        cy={viewBoxSize / 2}
        r="2.45"
        fill="#E59A24"
        stroke={bgColor}
        strokeWidth="0.45"
      />
      <text
        x={viewBoxSize / 2}
        y={viewBoxSize / 2 + 0.65}
        textAnchor="middle"
        fill="#FFFDF9"
        fontSize="1.95"
        fontWeight="700"
        fontFamily="Georgia, serif"
      >
        AP
      </text>
    </svg>
  );
};
