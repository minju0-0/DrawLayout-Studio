'use client';

import { useMemo } from 'react';
import { Laptop, Smartphone, Tablet, MonitorSmartphone, X } from 'lucide-react';
import { useCanvasStore, selectSelectedNode } from '@/store/useCanvasStore';
import { BREAKPOINT_ORDER, breakpointLabel } from '@/lib/ast/breakpoints';
import type { Breakpoint } from '@/types/ast';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';

const BREAKPOINT_ICONS: Record<Breakpoint, React.ComponentType<{ size?: number }>> = {
  sm: Smartphone,
  md: Tablet,
  lg: Laptop,
  xl: MonitorSmartphone,
};

export interface BreakpointSwitcherProps {
  className?: string;
}

export function BreakpointSwitcher({ className }: BreakpointSwitcherProps): React.JSX.Element {
  const activeBreakpoint = useCanvasStore((state) => state.activeBreakpoint);
  const setActiveBreakpoint = useCanvasStore((state) => state.setActiveBreakpoint);
  const clearResponsiveOverride = useCanvasStore((state) => state.clearResponsiveOverride);
  const selectedNode = useCanvasStore(selectSelectedNode);

  const hasOverrideAtActive = useMemo(() => {
    if (!activeBreakpoint || !selectedNode) return false;
    return Boolean(selectedNode.responsive?.[activeBreakpoint]);
  }, [activeBreakpoint, selectedNode]);

  return (
    <div
      role="toolbar"
      aria-label="Breakpoint preview"
      className={cn(
        'flex items-center gap-1 rounded-lg border border-border-default bg-surface/90 p-1 shadow-md backdrop-blur',
        className
      )}
    >
      <Tooltip>
        <TooltipTrigger asChild>
          <button
            type="button"
            onClick={() => setActiveBreakpoint(null)}
            aria-pressed={activeBreakpoint === null}
            aria-label="Base layout (no breakpoint override)"
            className={cn(
              'flex h-7 items-center gap-1.5 rounded-md px-2 text-xs font-medium transition-colors',
              activeBreakpoint === null
                ? 'bg-accent-primary text-[#04121a]'
                : 'text-text-secondary hover:bg-white/5 hover:text-text-primary'
            )}
          >
            Base
          </button>
        </TooltipTrigger>
        <TooltipContent>Edit the node&apos;s base layoutProps</TooltipContent>
      </Tooltip>

      <div className="mx-0.5 h-4 w-px bg-border-default" aria-hidden />

      {BREAKPOINT_ORDER.map((bp) => {
        const Icon = BREAKPOINT_ICONS[bp];
        const isActive = activeBreakpoint === bp;
        return (
          <Tooltip key={bp}>
            <TooltipTrigger asChild>
              <button
                type="button"
                onClick={() => setActiveBreakpoint(bp)}
                aria-pressed={isActive}
                aria-label={`Preview and edit overrides at ${breakpointLabel(bp)}`}
                className={cn(
                  'flex h-7 items-center gap-1.5 rounded-md px-2 text-xs font-medium uppercase transition-colors',
                  isActive
                    ? 'bg-accent-primary text-[#04121a]'
                    : 'text-text-secondary hover:bg-white/5 hover:text-text-primary'
                )}
              >
                <Icon size={13} />
                {bp}
              </button>
            </TooltipTrigger>
            <TooltipContent>{breakpointLabel(bp)}</TooltipContent>
          </Tooltip>
        );
      })}

      {activeBreakpoint && (
        <>
          <div className="mx-0.5 h-4 w-px bg-border-default" aria-hidden />
          <span className="px-1 text-[11px] text-text-muted">
            Edits write to <span className="font-medium text-text-secondary">{activeBreakpoint}</span> overrides
          </span>
          {hasOverrideAtActive && selectedNode && (
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  onClick={() => clearResponsiveOverride(selectedNode.id, activeBreakpoint)}
                  aria-label={`Clear ${activeBreakpoint} override for ${selectedNode.name}`}
                  className="flex h-7 w-7 items-center justify-center rounded-md text-text-disabled transition-colors hover:bg-danger-muted hover:text-danger"
                >
                  <X size={13} />
                </button>
              </TooltipTrigger>
              <TooltipContent>Clear {activeBreakpoint} override for {selectedNode.name}</TooltipContent>
            </Tooltip>
          )}
        </>
      )}
    </div>
  );
}

export default BreakpointSwitcher;