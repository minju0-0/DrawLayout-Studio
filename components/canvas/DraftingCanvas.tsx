// components/canvas/DraftingCanvas.tsx
'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { cn } from '@/lib/utils';

export interface DraftingCanvasProps {
  children?: React.ReactNode;
  className?: string;
  /** Show the tick rulers along the top and left edges. */
  rulers?: boolean;
  /** Show the live X/Y coordinate tag that tracks the cursor. Ignored on touch/coarse pointers. */
  cursor?: boolean;
  dotSpacing?: number;
  /** Enable subtle parallax drifting of the background grid and rulers. */
  parallax?: boolean;
}

/**
 * The ground plane shared by the login canvas and the dashboard's empty
 * state. Not decoration: the ruler ticks and the cursor tag both read real
 * pixel offsets against this container, the same way a design tool reads
 * position against a canvas origin.
 */
export function DraftingCanvas({
  children,
  className,
  rulers = true,
  cursor = true,
  dotSpacing = 28,
  parallax = false,
}: DraftingCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const rafRef = useRef<number | null>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null);
  const [finePointer, setFinePointer] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia('(pointer: fine)');
    setFinePointer(mq.matches);
    const rm = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReducedMotion(rm.matches);
    
    const el = containerRef.current;
    if (!el) return;
    const ro = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (entry) setSize({ width: entry.contentRect.width, height: entry.contentRect.height });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const handleMove = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      if ((!cursor && !parallax) || !finePointer) return;
      const rect = e.currentTarget.getBoundingClientRect();
      const x = Math.round(e.clientX - rect.left);
      const y = Math.round(e.clientY - rect.top);
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      rafRef.current = requestAnimationFrame(() => setPos({ x, y }));
    },
    [cursor, parallax, finePointer]
  );

  const interval = 100;
  // Make rulers slightly wider to account for parallax shift so they don't clip
  const xTicks = size.width > 0 ? Math.floor((size.width + (parallax ? 100 : 0) - 32) / interval) : 0;
  const yTicks = size.height > 0 ? Math.floor((size.height + (parallax ? 100 : 0) - 24) / interval) : 0;

  const isParallaxActive = parallax && pos && !reducedMotion;
  const parallaxX = isParallaxActive ? (pos.x - size.width / 2) * -0.015 : 0;
  const parallaxY = isParallaxActive ? (pos.y - size.height / 2) * -0.015 : 0;

  return (
    <div
      ref={containerRef}
      onMouseMove={handleMove}
      onMouseLeave={() => setPos(null)}
      className={cn('relative overflow-hidden bg-canvas', className)}
      style={{
        backgroundImage: 'radial-gradient(circle, var(--color-dot-grid) 1px, transparent 1px)',
        backgroundSize: `${dotSpacing}px ${dotSpacing}px`,
        backgroundPosition: `${parallaxX}px ${parallaxY}px`,
      }}
    >
      {rulers && (
        <>
          <div
            aria-hidden
            className="pointer-events-none hidden sm:block absolute inset-x-0 top-0 z-[1] h-6 border-b border-border-subtle bg-canvas/80"
          >
            <div className="absolute inset-0" style={{ transform: `translateX(${parallaxX}px)` }}>
              {Array.from({ length: xTicks }).map((_, i) => (
                <span
                  key={i}
                  className="absolute top-0 h-full border-l border-border-subtle pl-1 font-mono text-[9px] tabular-nums leading-6 text-text-muted"
                  style={{ left: 32 + (i + 1) * interval }}
                >
                  {(i + 1) * interval}
                </span>
              ))}
            </div>
          </div>
          <div
            aria-hidden
            className="pointer-events-none hidden sm:block absolute inset-y-0 left-0 z-[1] w-8 border-r border-border-subtle bg-canvas/80"
          >
            <div className="absolute inset-0" style={{ transform: `translateY(${parallaxY}px)` }}>
              {Array.from({ length: yTicks }).map((_, i) => (
                <span
                  key={i}
                  className="absolute left-0 w-full border-t border-border-subtle pl-0.5 pt-0.5 font-mono text-[9px] tabular-nums text-text-muted"
                  style={{ top: 24 + (i + 1) * interval }}
                >
                  {(i + 1) * interval}
                </span>
              ))}
            </div>
          </div>
        </>
      )}

      <div className="relative z-10 h-full w-full">{children}</div>

      {cursor && finePointer && pos && (
        <div
          aria-hidden
          className="pointer-events-none absolute z-30 flex items-center gap-1.5 whitespace-nowrap rounded-xs border border-border-strong bg-surface-modal px-1.5 py-0.5 font-mono text-[10px] tabular-nums text-text-secondary shadow-md"
          style={{ left: pos.x + 16, top: pos.y + 16 }}
        >
          <span>
            <span className="text-accent-structure">X</span> {pos.x}
          </span>
          <span>
            <span className="text-accent-structure">Y</span> {pos.y}
          </span>
        </div>
      )}
    </div>
  );
}
