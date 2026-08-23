// components/canvas/FrameChrome.tsx
import { cn } from '@/lib/utils';

export interface FrameChromeProps {
  children: React.ReactNode;
  className?: string;
  /** Structural tag rendered on the top edge, e.g. "AUTH · 400×560" or "REACT+TAILWIND". */
  label?: string;
  accent?: 'structure' | 'generative' | 'neutral';
  /** Show brackets + label at rest instead of only on hover/focus. */
  alwaysActive?: boolean;
  /** Play the once-on-mount draw-in. Stagger with style.animationDelay. */
  animateIn?: boolean;
  style?: React.CSSProperties;
}

const borderAccent: Record<string, string> = {
  structure: 'border-accent-structure',
  generative: 'border-accent-generative',
  neutral: 'border-text-secondary',
};

const textAccent: Record<string, string> = {
  structure: 'text-accent-structure',
  generative: 'text-accent-generative',
  neutral: 'text-text-secondary',
};

export function FrameChrome({
  children,
  className,
  label,
  accent = 'structure',
  alwaysActive = false,
  animateIn = false,
  style,
}: FrameChromeProps) {
  return (
    <div
      style={style}
      className={cn(
        'group/frame relative border bg-surface transition-colors duration-150',
        alwaysActive ? borderAccent[accent] : 'border-border-default hover:border-border-strong',
        animateIn && 'animate-[frame-in_460ms_var(--ease-out)_both]',
        className
      )}
    >
      {label && (
        <span
          className={cn(
            'pointer-events-none absolute left-2.5 top-0 -translate-y-1/2 whitespace-nowrap bg-surface px-1 font-mono text-[9px] font-medium uppercase tracking-wide',
            'opacity-0 transition-opacity duration-150 group-hover/frame:opacity-100 group-focus-within/frame:opacity-100',
            alwaysActive && 'opacity-100',
            textAccent[accent]
          )}
        >
          {label}
        </span>
      )}

      {(['tl', 'tr', 'bl', 'br'] as const).map((corner) => (
        <span
          key={corner}
          aria-hidden
          className={cn(
            'pointer-events-none absolute h-2.5 w-2.5 opacity-0 transition-opacity duration-150 group-hover/frame:opacity-100 group-focus-within/frame:opacity-100',
            alwaysActive && 'opacity-100',
            corner === 'tl' && '-left-px -top-px border-l border-t',
            corner === 'tr' && '-right-px -top-px border-r border-t',
            corner === 'bl' && '-left-px -bottom-px border-l border-b',
            corner === 'br' && '-right-px -bottom-px border-r border-b',
            borderAccent[accent]
          )}
        />
      ))}

      {children}
    </div>
  );
}
