'use client';

import { useState } from 'react';
import { Maximize2, RotateCcw, ZoomIn, ZoomOut, ChevronUp } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { useCanvasStore } from '@/store/useCanvasStore';
import { cn } from '@/lib/utils';

export interface CanvasControlsProps {
  zoom: number;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onFitToContent: () => void;
  onResetView: () => void;
  className?: string;
}

const ZOOM_PRESETS = [0.25, 0.5, 0.75, 1.0, 1.5, 2.0, 4.0, 8.0];

export function CanvasControls({
  zoom,
  onZoomIn,
  onZoomOut,
  onFitToContent,
  onResetView,
  className,
}: CanvasControlsProps): React.JSX.Element {
  const setZoom = useCanvasStore((state) => state.setZoom);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const zoomPercent = Math.round(zoom * 100);

  return (
    <div
      className={cn(
        'relative flex items-center gap-0.5 rounded border border-border-default bg-surface-modal/95 p-0.5 shadow-xl backdrop-blur-md',
        className
      )}
    >
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={onZoomOut}
            className="h-7 w-7 text-text-secondary hover:bg-surface-raised hover:text-text-primary"
            aria-label="Zoom out"
          >
            <ZoomOut size={13} />
          </Button>
        </TooltipTrigger>
        <TooltipContent>Zoom out (-)</TooltipContent>
      </Tooltip>

      {/* Zoom Preset Selector */}
      <div className="relative">
        <button
          type="button"
          onClick={() => setIsMenuOpen((o) => !o)}
          className="flex min-w-[3.5rem] items-center justify-center gap-0.5 rounded px-1.5 py-1 font-mono text-xs font-medium tabular-nums text-text-primary transition hover:bg-surface-raised focus-visible:outline-none focus-visible:ring-1.5 focus-visible:ring-accent-structure"
        >
          <span>{zoomPercent}%</span>
          <ChevronUp size={10} className="text-text-muted" />
        </button>

        {isMenuOpen && (
          <div className="absolute bottom-9 left-1/2 z-50 -translate-x-1/2 min-w-[100px] rounded border border-border-default bg-surface-modal p-1 shadow-2xl">
            {ZOOM_PRESETS.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => {
                  setZoom(preset);
                  setIsMenuOpen(false);
                }}
                className={cn(
                  'flex w-full items-center justify-between rounded px-2 py-0.5 font-mono text-xs transition',
                  Math.round(preset * 100) === zoomPercent
                    ? 'bg-accent-structure-muted font-semibold text-accent-structure'
                    : 'text-text-secondary hover:bg-surface-raised hover:text-text-primary'
                )}
              >
                <span>{Math.round(preset * 100)}%</span>
              </button>
            ))}
          </div>
        )}
      </div>

      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={onZoomIn}
            className="h-7 w-7 text-text-secondary hover:bg-surface-modal hover:text-text-primary"
            aria-label="Zoom in"
          >
            <ZoomIn size={13} />
          </Button>
        </TooltipTrigger>
        <TooltipContent>Zoom in (+)</TooltipContent>
      </Tooltip>

      <div className="mx-0.5 h-4 w-px bg-border-default" aria-hidden />

      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={onFitToContent}
            className="h-7 w-7 text-text-secondary hover:bg-surface-modal hover:text-text-primary"
            aria-label="Fit to canvas"
          >
            <Maximize2 size={13} />
          </Button>
        </TooltipTrigger>
        <TooltipContent>Fit to Canvas (Shift+1)</TooltipContent>
      </Tooltip>

      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={onResetView}
            className="h-7 w-7 text-text-secondary hover:bg-surface-modal hover:text-text-primary"
            aria-label="Reset zoom to 100%"
          >
            <RotateCcw size={13} />
          </Button>
        </TooltipTrigger>
        <TooltipContent>Reset zoom to 100% (Cmd+0)</TooltipContent>
      </Tooltip>
    </div>
  );
}

export default CanvasControls;