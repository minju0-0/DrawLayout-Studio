'use client';

import { useEffect, useState } from 'react';
import { CheckCircle2, CloudOff, Loader2, RotateCw } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import type { AutosaveStatus } from '@/lib/persistence/useAutosave';

export interface SaveStatusIndicatorProps {
  status: AutosaveStatus;
  error: string | null;
  lastSavedAt: string | null;
  onRetry: () => void;
  className?: string;
}

function relativeTime(iso: string, now: number): string {
  const deltaSeconds = Math.max(0, Math.round((now - new Date(iso).getTime()) / 1000));
  if (deltaSeconds < 5) return 'just now';
  if (deltaSeconds < 60) return `${deltaSeconds}s ago`;
  const minutes = Math.round(deltaSeconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.round(minutes / 60);
  return `${hours}h ago`;
}

export function SaveStatusIndicator({
  status,
  error,
  lastSavedAt,
  onRetry,
  className,
}: SaveStatusIndicatorProps): React.JSX.Element {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const interval = setInterval(() => setNow(Date.now()), 15_000);
    return () => clearInterval(interval);
  }, []);

  if (status === 'error') {
    return (
      <Tooltip>
        <TooltipTrigger asChild>
          <button
            type="button"
            onClick={onRetry}
            className={cn(
              'flex items-center gap-1.5 rounded border border-danger/30 bg-danger-muted px-2 py-0.5 font-mono text-[11px] font-medium text-danger transition-colors hover:bg-danger/20',
              className
            )}
          >
            <CloudOff size={12} />
            <span>Save error</span>
            <RotateCw size={10} className="animate-spin-slow" />
          </button>
        </TooltipTrigger>
        <TooltipContent>{error ?? 'Click to retry saving layout.'}</TooltipContent>
      </Tooltip>
    );
  }

  if (status === 'saving') {
    return (
      <div className={cn('flex items-center gap-1.5 px-2 py-0.5 font-mono text-[11px] text-accent-generative', className)}>
        <span className="h-1.5 w-1.5 rounded-full bg-accent-generative animate-ping inline-block" />
        <span>Saving…</span>
      </div>
    );
  }

  if (status === 'saved' && lastSavedAt) {
    return (
      <Tooltip>
        <TooltipTrigger asChild>
          <div className={cn('flex items-center gap-1.5 px-2 py-0.5 font-mono text-[11px] text-text-muted', className)}>
            <span className="h-1.5 w-1.5 rounded-full bg-success inline-block" />
            <span className="tabular-nums">Saved {relativeTime(lastSavedAt, now)}</span>
          </div>
        </TooltipTrigger>
        <TooltipContent>{new Date(lastSavedAt).toLocaleString()}</TooltipContent>
      </Tooltip>
    );
  }

  return (
    <div className={cn('flex items-center gap-1.5 px-2 py-0.5 font-mono text-[11px] text-text-disabled', className)}>
      <span className="h-1.5 w-1.5 rounded-full bg-border-default inline-block" />
      <span>Local sync</span>
    </div>
  );
}