'use client';
import { Maximize2, RotateCcw, ZoomIn, ZoomOut } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';

export interface CanvasControlsProps {
  zoom: number;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onFitToContent: () => void;
  onResetView: () => void;
  className?: string;
}

export function CanvasControls({
  zoom,
  onZoomIn,
  onZoomOut,
  onFitToContent,
  onResetView,
  className,
}: CanvasControlsProps): React.JSX.Element {
  const zoomPercent = Math.round(zoom * 100);
  return (
    <div
      className={cn(
        'flex items-center gap-1 rounded-lg border border-border-default bg-surface/90 p-1 shadow-md backdrop-blur',
        className
      )}
    >
      <Tooltip>
        <TooltipTrigger asChild>
          <Button type="button" variant="ghost" size="icon" onClick={onZoomOut} aria-label="Zoom out">
            <ZoomOut size={14} />
          </Button>
        </TooltipTrigger>
        <TooltipContent>Zoom out</TooltipContent>
      </Tooltip>

      <span
        className="min-w-[3.25rem] select-none text-center text-xs tabular-nums text-text-muted"
        aria-live="polite"
      >
        {zoomPercent}%
      </span>

      <Tooltip>
        <TooltipTrigger asChild>
          <Button type="button" variant="ghost" size="icon" onClick={onZoomIn} aria-label="Zoom in">
            <ZoomIn size={14} />
          </Button>
        </TooltipTrigger>
        <TooltipContent>Zoom in</TooltipContent>
      </Tooltip>

      <div className="mx-0.5 h-4 w-px bg-border-default" aria-hidden />

      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={onFitToContent}
            aria-label="Zoom to fit"
          >
            <Maximize2 size={14} />
          </Button>
        </TooltipTrigger>
        <TooltipContent>Zoom to fit</TooltipContent>
      </Tooltip>

      <Tooltip>
        <TooltipTrigger asChild>
          <Button type="button" variant="ghost" size="icon" onClick={onResetView} aria-label="Reset view">
            <RotateCcw size={14} />
          </Button>
        </TooltipTrigger>
        <TooltipContent>Reset view (100%)</TooltipContent>
      </Tooltip>
    </div>
  );
}

export default CanvasControls;