// components/dashboard/LayoutThumbnail.tsx
import { cn } from '@/lib/utils';

function hashString(str: string): number {
  let h = 0;
  for (let i = 0; i < str.length; i++) {
    h = (Math.imul(31, h) + str.charCodeAt(i)) | 0;
  }
  return h >>> 0;
}

function mulberry32(seed: number) {
  let t = seed;
  return function next(): number {
    t = (t + 0x6d2b79f5) | 0;
    let x = Math.imul(t ^ (t >>> 15), 1 | t);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

export interface LayoutThumbnailProps {
  /** Stable per-layout seed — pass the layout id, not the title (titles can be edited). */
  seed: string;
  className?: string;
  size?: 'sm' | 'lg';
  accent?: 'structure' | 'generative';
}

/**
 * A structural wireframe preview of a layout rendered in the blueprint design language.
 * Uses thin outlined blocks, dashed frames, and navigation/content hints.
 */
export function LayoutThumbnail({
  seed,
  className,
  size = 'sm',
  accent = 'structure',
}: LayoutThumbnailProps) {
  const rand = mulberry32(hashString(seed));
  const patternType = Math.floor(rand() * 4); // 0: Hero+Cards, 1: Sidebar+Dashboard, 2: 2x2 Grid, 3: Split Hero
  const hasDashedHero = rand() > 0.4;

  const viewW = 160;
  const viewH = 100;
  const pad = 6;
  const navH = 10;
  const gap = 5;

  const accentColor = accent === 'generative' ? 'var(--color-accent-generative)' : 'var(--color-accent-structure)';
  const accentMuted =
    accent === 'generative' ? 'var(--color-accent-generative-muted)' : 'var(--color-accent-structure-muted)';

  const contentTop = pad + navH + gap;
  const contentW = viewW - pad * 2;
  const contentH = viewH - contentTop - pad;

  return (
    <svg
      viewBox={`0 0 ${viewW} ${viewH}`}
      className={cn('block h-full w-full select-none', className)}
      role="img"
      aria-label="Layout structure preview"
    >
      {/* Background ground plane */}
      <rect width={viewW} height={viewH} fill="var(--color-canvas)" />

      {/* Top Navigation Wireframe */}
      <g opacity={0.9}>
        <rect
          x={pad}
          y={pad}
          width={contentW}
          height={navH}
          rx={1.5}
          fill="var(--color-surface)"
          stroke="var(--color-border-default)"
          strokeWidth="0.75"
        />
        {/* Nav Logo */}
        <rect
          x={pad + 3}
          y={pad + 2.5}
          width={5}
          height={5}
          rx={1}
          fill={accentColor}
          opacity={0.85}
        />
        {/* Nav Links */}
        <rect
          x={pad + 12}
          y={pad + 4}
          width={10}
          height={2}
          rx={1}
          fill="var(--color-border-strong)"
          opacity={0.5}
        />
        <rect
          x={pad + 25}
          y={pad + 4}
          width={8}
          height={2}
          rx={1}
          fill="var(--color-border-strong)"
          opacity={0.35}
        />
        <rect
          x={pad + 36}
          y={pad + 4}
          width={12}
          height={2}
          rx={1}
          fill="var(--color-border-strong)"
          opacity={0.35}
        />
        {/* Nav CTA */}
        <rect
          x={viewW - pad - 13}
          y={pad + 2.5}
          width={10}
          height={5}
          rx={1}
          fill={accentMuted}
          stroke={accentColor}
          strokeWidth="0.5"
          opacity={0.9}
        />
      </g>

      {/* Pattern 0: Hero + Cards Grid */}
      {patternType === 0 && (
        <g>
          {/* Hero Wireframe Box */}
          <rect
            x={pad}
            y={contentTop}
            width={contentW}
            height={36}
            rx={1.5}
            fill="var(--color-surface)"
            stroke={hasDashedHero ? 'var(--color-border-strong)' : 'var(--color-border-default)'}
            strokeWidth="0.75"
            strokeDasharray={hasDashedHero ? '3 2' : undefined}
          />
          {/* Hero Title */}
          <rect
            x={pad + 6}
            y={contentTop + 6}
            width={48}
            height={4}
            rx={1}
            fill="var(--color-text-primary)"
            opacity={0.7}
          />
          {/* Hero Subtitle */}
          <rect
            x={pad + 6}
            y={contentTop + 13}
            width={68}
            height={2.5}
            rx={0.75}
            fill="var(--color-border-strong)"
            opacity={0.4}
          />
          <rect
            x={pad + 6}
            y={contentTop + 17.5}
            width={52}
            height={2.5}
            rx={0.75}
            fill="var(--color-border-strong)"
            opacity={0.3}
          />
          {/* Hero Action Button */}
          <rect
            x={pad + 6}
            y={contentTop + 24}
            width={20}
            height={6}
            rx={1}
            fill={accentColor}
            opacity={0.8}
          />

          {/* 3 Bottom Cards */}
          {[0, 1, 2].map((i) => {
            const cardGap = 4;
            const cardW = (contentW - cardGap * 2) / 3;
            const cardX = pad + i * (cardW + cardGap);
            const cardY = contentTop + 36 + gap;
            const cardH = contentH - 36 - gap;
            return (
              <g key={i}>
                <rect
                  x={cardX}
                  y={cardY}
                  width={cardW}
                  height={cardH}
                  rx={1.5}
                  fill="var(--color-surface)"
                  stroke="var(--color-border-default)"
                  strokeWidth="0.75"
                />
                <rect
                  x={cardX + 3}
                  y={cardY + 3}
                  width={cardW - 6}
                  height={cardH * 0.45}
                  rx={1}
                  fill="var(--color-surface-raised)"
                />
                <rect
                  x={cardX + 3}
                  y={cardY + cardH * 0.45 + 5}
                  width={cardW * 0.6}
                  height={2.5}
                  rx={0.75}
                  fill="var(--color-border-strong)"
                  opacity={0.5}
                />
                <rect
                  x={cardX + 3}
                  y={cardY + cardH * 0.45 + 9.5}
                  width={cardW * 0.4}
                  height={2}
                  rx={0.5}
                  fill="var(--color-border-subtle)"
                  opacity={0.8}
                />
              </g>
            );
          })}
        </g>
      )}

      {/* Pattern 1: Sidebar + Dashboard Panels */}
      {patternType === 1 && (
        <g>
          {/* Sidebar */}
          <rect
            x={pad}
            y={contentTop}
            width={34}
            height={contentH}
            rx={1.5}
            fill="var(--color-surface)"
            stroke="var(--color-border-default)"
            strokeWidth="0.75"
          />
          {/* Sidebar Items */}
          {[0, 1, 2, 3, 4].map((i) => (
            <rect
              key={i}
              x={pad + 3}
              y={contentTop + 5 + i * 8}
              width={i === 0 ? 22 : 18}
              height={3.5}
              rx={1}
              fill={i === 0 ? accentColor : 'var(--color-border-strong)'}
              opacity={i === 0 ? 0.75 : 0.35}
            />
          ))}

          {/* Main Area Top Cards */}
          {(() => {
            const mainX = pad + 34 + gap;
            const mainW = contentW - 34 - gap;
            const topCardW = (mainW - gap) / 2;
            const topCardH = 22;
            return (
              <>
                <rect
                  x={mainX}
                  y={contentTop}
                  width={topCardW}
                  height={topCardH}
                  rx={1.5}
                  fill="var(--color-surface)"
                  stroke="var(--color-border-default)"
                  strokeWidth="0.75"
                />
                <rect
                  x={mainX + 4}
                  y={contentTop + 4}
                  width={18}
                  height={2.5}
                  rx={0.75}
                  fill="var(--color-border-strong)"
                  opacity={0.4}
                />
                <rect
                  x={mainX + 4}
                  y={contentTop + 9}
                  width={14}
                  height={5}
                  rx={1}
                  fill={accentColor}
                  opacity={0.75}
                />

                <rect
                  x={mainX + topCardW + gap}
                  y={contentTop}
                  width={topCardW}
                  height={topCardH}
                  rx={1.5}
                  fill="var(--color-surface)"
                  stroke="var(--color-border-default)"
                  strokeWidth="0.75"
                />
                <rect
                  x={mainX + topCardW + gap + 4}
                  y={contentTop + 4}
                  width={20}
                  height={2.5}
                  rx={0.75}
                  fill="var(--color-border-strong)"
                  opacity={0.4}
                />
                <rect
                  x={mainX + topCardW + gap + 4}
                  y={contentTop + 9}
                  width={16}
                  height={5}
                  rx={1}
                  fill="var(--color-border-strong)"
                  opacity={0.6}
                />

                {/* Main Content Area Panel */}
                <rect
                  x={mainX}
                  y={contentTop + topCardH + gap}
                  width={mainW}
                  height={contentH - topCardH - gap}
                  rx={1.5}
                  fill="var(--color-surface)"
                  stroke="var(--color-border-default)"
                  strokeWidth="0.75"
                  strokeDasharray="3 2"
                />
                {/* Table/List Rows inside main panel */}
                {[0, 1, 2].map((r) => (
                  <g key={r}>
                    <rect
                      x={mainX + 5}
                      y={contentTop + topCardH + gap + 6 + r * 10}
                      width={mainW * 0.4}
                      height={2.5}
                      rx={0.75}
                      fill="var(--color-border-strong)"
                      opacity={0.45}
                    />
                    <rect
                      x={mainX + mainW - 20}
                      y={contentTop + topCardH + gap + 6 + r * 10}
                      width={14}
                      height={2.5}
                      rx={0.75}
                      fill={r === 0 ? accentColor : 'var(--color-border-subtle)'}
                      opacity={r === 0 ? 0.7 : 0.8}
                    />
                  </g>
                ))}
              </>
            );
          })()}
        </g>
      )}

      {/* Pattern 2: 2x2 Grid with thumbnails and content */}
      {patternType === 2 && (
        <g>
          {[0, 1, 2, 3].map((i) => {
            const row = Math.floor(i / 2);
            const col = i % 2;
            const cardGap = 5;
            const cardW = (contentW - cardGap) / 2;
            const cardH = (contentH - cardGap) / 2;
            const cardX = pad + col * (cardW + cardGap);
            const cardY = contentTop + row * (cardH + cardGap);
            const isHighlight = i === 0;

            return (
              <g key={i}>
                <rect
                  x={cardX}
                  y={cardY}
                  width={cardW}
                  height={cardH}
                  rx={1.5}
                  fill="var(--color-surface)"
                  stroke={isHighlight ? accentColor : 'var(--color-border-default)'}
                  strokeWidth="0.75"
                  strokeOpacity={isHighlight ? 0.6 : 1}
                />
                {/* Inner preview area */}
                <rect
                  x={cardX + 3}
                  y={cardY + 3}
                  width={cardW - 6}
                  height={cardH * 0.45}
                  rx={1}
                  fill={isHighlight ? accentMuted : 'var(--color-surface-raised)'}
                />
                {/* Text lines */}
                <rect
                  x={cardX + 3}
                  y={cardY + cardH * 0.45 + 5}
                  width={cardW * 0.65}
                  height={2.5}
                  rx={0.75}
                  fill="var(--color-border-strong)"
                  opacity={0.5}
                />
                <rect
                  x={cardX + 3}
                  y={cardY + cardH * 0.45 + 9.5}
                  width={cardW * 0.45}
                  height={2}
                  rx={0.5}
                  fill="var(--color-border-subtle)"
                  opacity={0.8}
                />
              </g>
            );
          })}
        </g>
      )}

      {/* Pattern 3: Split Hero & Feature Preview */}
      {patternType === 3 && (
        <g>
          {(() => {
            const splitW = (contentW - gap) / 2;
            return (
              <>
                {/* Left Column: Heading & Description & Actions */}
                <g>
                  <rect
                    x={pad}
                    y={contentTop}
                    width={splitW}
                    height={contentH}
                    rx={1.5}
                    fill="var(--color-surface)"
                    stroke="var(--color-border-default)"
                    strokeWidth="0.75"
                  />
                  <rect
                    x={pad + 5}
                    y={contentTop + 7}
                    width={splitW * 0.75}
                    height={4}
                    rx={1}
                    fill="var(--color-text-primary)"
                    opacity={0.7}
                  />
                  <rect
                    x={pad + 5}
                    y={contentTop + 14}
                    width={splitW * 0.85}
                    height={2.5}
                    rx={0.75}
                    fill="var(--color-border-strong)"
                    opacity={0.4}
                  />
                  <rect
                    x={pad + 5}
                    y={contentTop + 18.5}
                    width={splitW * 0.65}
                    height={2.5}
                    rx={0.75}
                    fill="var(--color-border-strong)"
                    opacity={0.3}
                  />
                  <rect
                    x={pad + 5}
                    y={contentTop + 23}
                    width={splitW * 0.7}
                    height={2.5}
                    rx={0.75}
                    fill="var(--color-border-strong)"
                    opacity={0.3}
                  />
                  {/* Action buttons */}
                  <rect
                    x={pad + 5}
                    y={contentTop + 34}
                    width={22}
                    height={6}
                    rx={1}
                    fill={accentColor}
                    opacity={0.8}
                  />
                  <rect
                    x={pad + 30}
                    y={contentTop + 34}
                    width={18}
                    height={6}
                    rx={1}
                    fill="var(--color-surface-raised)"
                    stroke="var(--color-border-default)"
                    strokeWidth="0.5"
                  />
                </g>

                {/* Right Column: Framed Graphic / Canvas */}
                <g>
                  <rect
                    x={pad + splitW + gap}
                    y={contentTop}
                    width={splitW}
                    height={contentH}
                    rx={1.5}
                    fill="var(--color-surface)"
                    stroke="var(--color-border-strong)"
                    strokeWidth="0.75"
                    strokeDasharray="3 2"
                  />
                  {/* Inner Wireframe Graphic Elements */}
                  <rect
                    x={pad + splitW + gap + 6}
                    y={contentTop + 6}
                    width={splitW - 12}
                    height={contentH - 12}
                    rx={1}
                    fill={accentMuted}
                    stroke={accentColor}
                    strokeWidth="0.5"
                    opacity={0.6}
                  />
                  <circle
                    cx={pad + splitW + gap + splitW / 2}
                    cy={contentTop + contentH / 2}
                    r={10}
                    fill="var(--color-surface)"
                    stroke={accentColor}
                    strokeWidth="0.75"
                    opacity={0.8}
                  />
                </g>
              </>
            );
          })()}
        </g>
      )}
    </svg>
  );
}
