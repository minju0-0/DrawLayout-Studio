'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Boxes } from 'lucide-react';
import { ThemeToggle } from '@/components/theme/ThemeToggle';
import { DraftingCanvas } from '@/components/canvas/DraftingCanvas';
import { FrameChrome } from '@/components/canvas/FrameChrome';
import { FRAMEWORK_ORDER, FRAMEWORK_LABELS_COMPACT } from '@/lib/framework-targets';

const COMPILE_TARGETS = FRAMEWORK_ORDER.map((t) => FRAMEWORK_LABELS_COMPACT[t]);

const WIREFRAME_BOXES = [
  { id: 'nav', label: 'NAV · 1024×64', width: 216, height: 44, delay: 0 },
  { id: 'hero', label: 'HERO · 960×420', width: 236, height: 94, delay: 4000 },
  { id: 'grid', label: 'CARD/GRID · 320×420', width: 168, height: 132, delay: 8000 },
];

function useCyclingLabel(items: string[], intervalMs = 2200): string {
  const [index, setIndex] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setIndex((i) => (i + 1) % items.length), intervalMs);
    return () => clearInterval(id);
  }, [items.length, intervalMs]);
  return items[index];
}

const WireframeStyles = () => (
  <style dangerouslySetInnerHTML={{
    __html: `
    @keyframes wf-draw {
      0% { stroke-dashoffset: 100; }
      10%, 90% { stroke-dashoffset: 0; }
      100% { stroke-dashoffset: 100; }
    }
    @keyframes wf-fade-outline {
      0%, 20% { opacity: 1; }
      25%, 85% { opacity: 0; }
      90%, 100% { opacity: 1; }
    }
    @keyframes wf-fade-preview {
      0%, 20% { opacity: 0; }
      25%, 85% { opacity: 1; }
      90%, 100% { opacity: 0; }
    }
    .wf-outline, .wf-preview {
      animation-fill-mode: both;
    }
    @media (prefers-reduced-motion: reduce) {
      .wf-outline { opacity: 0 !important; animation: none !important; }
      .wf-preview { opacity: 1 !important; animation: none !important; }
    }
  `
  }} />
);

function AnimatedWireframeBox({ frame }: { frame: typeof WIREFRAME_BOXES[0] }) {
  return (
    <div
      className="relative flex items-center justify-center"
      style={{ width: frame.width, height: frame.height }}
    >
      {/* Label */}
      <span
        className="pointer-events-none absolute left-2.5 top-0 -translate-y-1/2 whitespace-nowrap bg-canvas px-1 font-mono text-[9px] font-medium uppercase tracking-wide text-accent-structure z-10 wf-outline"
        style={{ animation: `wf-fade-outline 12s infinite ${frame.delay}ms` }}
      >
        {frame.label}
      </span>
      
      {/* Animated Dashed Outline using SVG mask */}
      <svg className="absolute inset-0 h-full w-full pointer-events-none wf-outline overflow-visible" style={{ animation: `wf-fade-outline 12s infinite ${frame.delay}ms` }}>
        <mask id={`mask-${frame.id}`}>
          <rect x="0.5" y="0.5" width="calc(100% - 1px)" height="calc(100% - 1px)" fill="none" stroke="white" strokeWidth="8" strokeDasharray="100" strokeDashoffset="100" pathLength="100" style={{ animation: `wf-draw 12s infinite ${frame.delay}ms` }} />
        </mask>
        <rect x="0.5" y="0.5" width="calc(100% - 1px)" height="calc(100% - 1px)" fill="none" stroke="currentColor" strokeWidth="1" strokeDasharray="4 4" className="text-border-strong" mask={`url(#mask-${frame.id})`} />
      </svg>
      
      {/* Rendered UI Preview */}
      <div 
        className="absolute inset-0 flex flex-col items-center justify-center p-2 wf-preview"
        style={{ animation: `wf-fade-preview 12s infinite ${frame.delay}ms` }}
      >
        {frame.id === 'nav' && (
          <div className="w-full h-full border border-border-default bg-surface rounded-xs flex items-center justify-between px-2 shadow-sm">
            <div className="w-4 h-4 bg-border-strong rounded-xs" />
            <div className="flex gap-1.5">
              <div className="w-6 h-1.5 bg-border-subtle rounded-full" />
              <div className="w-6 h-1.5 bg-border-subtle rounded-full" />
              <div className="w-6 h-1.5 bg-border-subtle rounded-full" />
            </div>
          </div>
        )}
        {frame.id === 'hero' && (
          <div className="w-full h-full border border-border-default bg-surface rounded-xs p-2 flex flex-col items-center justify-center gap-2 overflow-hidden relative shadow-sm">
            <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,_var(--color-accent-structure-muted)_0%,_transparent_70%)]" />
            <div className="w-16 h-2 bg-text-primary rounded-full z-10" />
            <div className="w-24 h-1.5 bg-text-muted rounded-full z-10" />
            <div className="w-10 h-3 bg-accent-structure rounded-xs mt-1 z-10" />
          </div>
        )}
        {frame.id === 'grid' && (
          <div className="w-full h-full grid grid-cols-2 gap-1.5">
            {[1, 2, 3, 4].map(i => (
              <div key={i} className="border border-border-default bg-surface rounded-xs p-1.5 flex flex-col gap-1 shadow-sm">
                <div className="w-full h-8 bg-surface-raised rounded-xs" />
                <div className="w-3/4 h-1 bg-border-strong rounded-full mt-0.5" />
                <div className="w-1/2 h-1 bg-border-subtle rounded-full" />
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function TypewriterHero({ label }: { label: string }) {
  const fullText = "Draw layouts with mechanical precision.\nEvery frame compiles straight to production code.";
  const [displayedText, setDisplayedText] = useState("");
  
  useEffect(() => {
    let timeout: ReturnType<typeof setTimeout>;
    let currentChar = 0;
    let isDeleting = false;

    const type = () => {
      // Respect prefers-reduced-motion
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        setDisplayedText(fullText);
        return;
      }

      if (!isDeleting && currentChar <= fullText.length) {
        setDisplayedText(fullText.slice(0, currentChar));
        currentChar++;
        
        const lastChar = fullText[currentChar - 1];
        let delay = 30 + Math.random() * 30;
        if (lastChar === '.') delay = 400;
        if (lastChar === '\n') delay = 600;
        
        timeout = setTimeout(type, delay);
      } else if (!isDeleting && currentChar > fullText.length) {
        isDeleting = true;
        timeout = setTimeout(type, 4000); 
      } else if (isDeleting && currentChar > 0) {
        currentChar--;
        setDisplayedText(fullText.slice(0, currentChar));
        timeout = setTimeout(type, 10);
      } else if (isDeleting && currentChar === 0) {
        isDeleting = false;
        timeout = setTimeout(type, 1000); 
      }
    };

    timeout = setTimeout(type, 1000);
    return () => clearTimeout(timeout);
  }, []);

  return (
    <div className="pointer-events-none z-10 w-full text-left min-h-[110px]">
      <div className="mb-4">
        <span className="font-mono text-[9px] font-medium uppercase tracking-wide text-accent-structure bg-surface px-1">
          {label}
        </span>
      </div>
      <div className="mb-2.5 h-4 w-px bg-border-strong hidden lg:block" />
      <p className="text-xs leading-relaxed text-text-secondary whitespace-pre-wrap">
        {displayedText}
        <span className="inline-block w-1.5 h-3 ml-0.5 align-middle bg-accent-structure animate-pulse" />
      </p>
    </div>
  );
}

export interface AuthBackgroundProps {
  children: React.ReactNode;
  eyebrowLabel: string;
  cardLabel: string;
}

export function AuthBackground({ children, eyebrowLabel, cardLabel }: AuthBackgroundProps) {
  const compileTarget = useCyclingLabel(COMPILE_TARGETS);

  return (
    <DraftingCanvas className="h-screen max-h-screen w-full overflow-hidden text-text-primary" dotSpacing={28} parallax={true}>
      <WireframeStyles />
      
      {/* Top chrome */}
      <header className="absolute inset-x-0 top-0 z-50 flex h-14 items-center justify-between px-6 pl-11 lg:pl-14">
        <Link href="/" className="flex items-center gap-2 transition hover:opacity-80">
          <div className="flex h-6 w-6 items-center justify-center rounded-xs bg-text-primary text-app">
            <Boxes size={14} />
          </div>
          <span className="font-mono text-xs font-semibold uppercase tracking-wide text-text-primary">
            DrawLayout
          </span>
        </Link>
        <ThemeToggle size="sm" />
      </header>

      {/* Radial depth glow behind everything but above the dot grid */}
      <div className="pointer-events-none absolute inset-0 z-0 bg-[radial-gradient(circle_at_center,_var(--color-accent-structure)_0%,_transparent_50%)] opacity-15 mix-blend-plus-lighter dark:mix-blend-screen" />

      {/* Grid Layout for non-overlapping background zones */}
      {/* p-14 provides 56px horizontal inset, pt-24 gives 96px top inset to clear header+ruler */}
      <div className="pointer-events-none absolute inset-0 z-0 hidden lg:grid grid-cols-[1fr_minmax(auto,440px)_1fr] grid-rows-[1fr_auto_1fr] gap-8 p-14 pt-24 pb-14">
        
        {/* Zone 1 (top-left): NAV wireframe box */}
        <div className="col-start-1 row-start-1 flex items-start justify-start">
          <AnimatedWireframeBox frame={WIREFRAME_BOXES[0]} />
        </div>

        {/* Zone 2 (mid-left): Eyebrow label + Typewriter */}
        <div className="col-start-1 row-start-2 flex items-center justify-start">
          <div className="w-full max-w-[260px]">
            <TypewriterHero label={eyebrowLabel} />
          </div>
        </div>

        {/* Bottom Left: Compiles to */}
        <div className="col-start-1 row-start-3 flex items-end justify-start">
          <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-wide text-text-muted">
            <span>Compiles to</span>
            <span
              key={compileTarget}
              className="animate-[frame-in_320ms_var(--ease-out)_both] tabular-nums text-accent-generative"
            >
              {compileTarget}
            </span>
          </div>
        </div>

        {/* Zone 3 (top-right): HERO wireframe box */}
        <div className="col-start-3 row-start-1 flex items-start justify-end">
          <AnimatedWireframeBox frame={WIREFRAME_BOXES[1]} />
        </div>

        {/* Zone 4 (bottom-right): CARD/GRID wireframe box */}
        <div className="col-start-3 row-start-3 flex items-end justify-end">
          <AnimatedWireframeBox frame={WIREFRAME_BOXES[2]} />
        </div>
      </div>

      {/* Responsive layout for mobile (stacked) and desktop (centered card) */}
      <div className="relative z-10 flex h-full w-full flex-col lg:flex-row items-center justify-center p-4">
        {/* Mobile-only Hero column - Normal flow on mobile, hidden on lg where the grid takes over */}
        <div className="w-full max-w-[440px] mb-8 lg:hidden">
          <TypewriterHero label={eyebrowLabel} />
        </div>

        {/* Auth Card */}
        <div className="relative z-10 w-full max-w-[440px]">
          <FrameChrome
            label={cardLabel}
            accent="structure"
            alwaysActive
            animateIn
            style={{ animationDelay: '300ms' }}
            className="w-full rounded-sm p-7 shadow-lg bg-surface-modal/70 backdrop-blur-md"
          >
            {children}
          </FrameChrome>
        </div>
      </div>
    </DraftingCanvas>
  );
}
