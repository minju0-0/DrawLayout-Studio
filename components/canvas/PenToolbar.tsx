'use client';
import { useCallback } from 'react';
import { MousePointer2, Pen, Eraser } from 'lucide-react';
import { useCanvasStore } from '@/store/useCanvasStore';
import type { ToolMode } from '@/store/useCanvasStore';
import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { colors } from '@/lib/design/tokens';
import { cn } from '@/lib/utils';

const TOOLS: Array<{ id: ToolMode; label: string; shortcut: string; icon: React.ComponentType<{ size?: number }> }> = [
  { id: 'select', label: 'Select', shortcut: 'V', icon: MousePointer2 },
  { id: 'pen', label: 'Pen', shortcut: 'P', icon: Pen },
  { id: 'eraser', label: 'Eraser', shortcut: 'E', icon: Eraser },
];

// Token-aware swatches first (sourced from the document's DesignToken list
// where available), with the node-type "freehand" accent and a neutral
const FALLBACK_SWATCHES = ['#388BFD', '#D29922', '#3FB950', '#F85149', '#F0F3F6', '#0B0F14'];

export interface PenToolbarProps {
  className?: string;
}

export function PenToolbar({ className }: PenToolbarProps): React.JSX.Element {
  const activeTool = useCanvasStore((state) => state.activeTool);
  const strokeColor = useCanvasStore((state) => state.strokeColor);
  const strokeWidth = useCanvasStore((state) => state.strokeWidth);
  const setActiveTool = useCanvasStore((state) => state.setActiveTool);
  const setStrokeColor = useCanvasStore((state) => state.setStrokeColor);
  const setStrokeWidth = useCanvasStore((state) => state.setStrokeWidth);
  const tokens = useCanvasStore((state) => state.document.tokens);

  const tokenSwatches = tokens
    .filter((t) => t.category === 'color')
    .slice(0, 6)
    .map((t) => t.value);
  const swatches = tokenSwatches.length > 0 ? tokenSwatches : FALLBACK_SWATCHES;

  const handleWidthChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => setStrokeWidth(Number(e.target.value)),
    [setStrokeWidth]
  );

  return (
    <div
      role="toolbar"
      aria-label="Drawing tools"
      className={cn(
        'flex items-center gap-2 rounded border border-border-default bg-surface-modal/95 p-1 shadow-xl backdrop-blur-md',
        className
      )}
    >
      <div className="flex items-center gap-0.5">
        {TOOLS.map(({ id, label, shortcut, icon: Icon }) => (
          <Tooltip key={id}>
            <TooltipTrigger asChild>
              <Button
                type="button"
                variant={activeTool === id ? 'primary' : 'ghost'}
                size="icon"
                aria-pressed={activeTool === id}
                aria-label={`${label} tool (${shortcut})`}
                onClick={() => setActiveTool(id)}
                className="h-7 w-7"
              >
                <Icon size={13} />
              </Button>
            </TooltipTrigger>
            <TooltipContent>
              {label} <span className="font-mono text-text-muted">({shortcut})</span>
            </TooltipContent>
          </Tooltip>
        ))}
      </div>

      {activeTool === 'pen' && (
        <>
          <div className="h-4 w-px bg-border-default" aria-hidden />
          <div className="flex items-center gap-1" role="group" aria-label="Stroke color">
            {swatches.map((swatch) => (
              <button
                key={swatch}
                type="button"
                aria-label={`Use color ${swatch}`}
                aria-pressed={strokeColor === swatch}
                onClick={() => setStrokeColor(swatch)}
                className={cn(
                  'h-4.5 w-4.5 shrink-0 rounded-xs border transition',
                  strokeColor === swatch
                    ? 'border-accent-structure ring-1.5 ring-accent-structure ring-offset-1 ring-offset-surface'
                    : 'border-border-default hover:border-accent-structure'
                )}
                style={{ backgroundColor: swatch }}
              />
            ))}
            <label className="relative h-4.5 w-4.5 shrink-0 cursor-pointer overflow-hidden rounded-xs border border-dashed border-border-default">
              <input
                type="color"
                aria-label="Custom stroke color"
                value={strokeColor}
                onChange={(e) => setStrokeColor(e.target.value)}
                className="absolute -left-1 -top-1 h-7 w-7 cursor-pointer"
              />
            </label>
          </div>
          <div className="h-4 w-px bg-border-default" aria-hidden />
          <div className="flex items-center gap-1.5 font-mono text-[10px]">
            <label htmlFor="stroke-width" className="text-text-muted uppercase">
              Width
            </label>
            <input
              id="stroke-width"
              type="range"
              min={1}
              max={24}
              step={1}
              value={strokeWidth}
              onChange={handleWidthChange}
              className="w-14 accent-accent-structure cursor-pointer"
            />
            <span className="w-4 text-right tabular-nums text-text-primary font-semibold">{strokeWidth}</span>
          </div>
        </>
      )}
    </div>
  );
}

export default PenToolbar;