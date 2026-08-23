'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { UserButton } from '@clerk/nextjs';
import { Boxes, Plus, Trash2, ArrowRight, Code2, Clock } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { useToast } from '@/hooks/use-toast';
import { ThemeToggle } from '@/components/theme/ThemeToggle';
import { LayoutThumbnail } from './LayoutThumbnail';
import { FRAMEWORK_ORDER, frameworkLabelCompact } from '@/lib/framework-targets';
import type { FrameworkTarget } from '@/types/ast';
import type { LayoutSummaryDTO } from '@/app/api/layouts/route';
import { cn } from '@/lib/utils';

export interface DashboardGridProps {
  initialLayouts: LayoutSummaryDTO[];
}

function formatDate(iso: string): string {
  const date = new Date(iso);
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(date);
}

type FilterValue = FrameworkTarget | 'all';

export function DashboardGrid({ initialLayouts }: DashboardGridProps) {
  const router = useRouter();
  const { toast } = useToast();
  const [items, setItems] = useState<LayoutSummaryDTO[]>(initialLayouts);
  const [isCreating, setIsCreating] = useState(false);
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [activeFilter, setActiveFilter] = useState<FilterValue>('all');

  const fetchSeqRef = useRef(0);
  const deletedIdsRef = useRef<Set<string>>(new Set());

  const fetchLayouts = useCallback(async () => {
    const seq = ++fetchSeqRef.current;
    try {
      const response = await fetch('/api/layouts');
      if (!response.ok) return;
      const data = (await response.json()) as { items?: LayoutSummaryDTO[] };
      if (seq !== fetchSeqRef.current) return;
      if (Array.isArray(data.items)) {
        // Reconcile and filter out any IDs deleted during this active session
        const fresh = data.items.filter(
          (item) => !deletedIdsRef.current.has(item.id)
        );
        setItems(fresh);
      }
    } catch {}
  }, []);

  useEffect(() => {
    void fetchLayouts();
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        void fetchLayouts();
      }
    };
    window.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('focus', fetchLayouts);
    return () => {
      window.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('focus', fetchLayouts);
    };
  }, [fetchLayouts]);

  const sorted = useMemo(
    () => [...items].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
    [items]
  );

  const visible = useMemo(
    () => (activeFilter === 'all' ? sorted : sorted.filter((i) => i.targetFramework === activeFilter)),
    [sorted, activeFilter]
  );

  const [primary, ...rest] = visible;

  const handleSelectTemplate = useCallback(
    async (tmpl: { id: string } | null) => {
      setIsCreating(true);
      try {
        const payload = tmpl
          ? { templateId: tmpl.id }
          : { targetFramework: 'react-tailwind' };

        const response = await fetch('/api/layouts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        if (!response.ok) {
          const body = (await response.json().catch(() => null)) as { error?: string } | null;
          throw new Error(body?.error ?? `Request failed with status ${response.status}.`);
        }
        const created = (await response.json()) as { id?: string; item?: LayoutSummaryDTO };
        const newId = created.id ?? created.item?.id;
        if (!newId) {
          throw new Error('Created layout did not return an ID.');
        }
        if (created.item) {
          setItems((prev) => [created.item!, ...prev.filter((i) => i.id !== newId)]);
        }
        router.push(`/studio/${newId}`);
      } catch (err) {
        toast({
          variant: 'destructive',
          title: 'Could not create layout',
          description: err instanceof Error ? err.message : 'Unexpected error.',
        });
        setIsCreating(false);
      }
    },
    [router, toast]
  );

  const handleCreate = useCallback(() => {
    void handleSelectTemplate(null);
  }, [handleSelectTemplate]);

  const handleDelete = useCallback(
    async (id: string) => {
      setDeletingId(id);
      deletedIdsRef.current.add(id);
      setItems((prev) => prev.filter((item) => item.id !== id));
      try {
        const response = await fetch(`/api/layouts/${id}`, { method: 'DELETE' });
        if (!response.ok) {
          const body = (await response.json().catch(() => null)) as { error?: string } | null;
          throw new Error(body?.error ?? `Request failed with status ${response.status}.`);
        }
        toast({ title: 'Layout deleted' });
      } catch (err) {
        deletedIdsRef.current.delete(id);
        void fetchLayouts();
        toast({
          variant: 'destructive',
          title: 'Could not delete layout',
          description: err instanceof Error ? err.message : 'Unexpected error.',
        });
      } finally {
        setDeletingId(null);
      }
    },
    [toast, fetchLayouts]
  );

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable ||
          target.closest('[role="dialog"]'))
      ) {
        return;
      }
      if ((e.key === 'n' || e.key === 'N') && !e.metaKey && !e.ctrlKey && !e.altKey) {
        if (pendingDeleteId === null && !isCreating) {
          e.preventDefault();
          handleCreate();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleCreate, pendingDeleteId, isCreating]);

  return (
    <div
      className="min-h-screen bg-app text-text-primary selection:bg-accent-structure selection:text-white"
      style={{
        backgroundImage: 'radial-gradient(circle, var(--color-dot-grid) 1px, transparent 1px)',
        backgroundSize: '28px 28px',
      }}
    >
      <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-border-default bg-surface/90 px-6 backdrop-blur-md">
        <div className="flex items-center gap-2">
          <div className="flex h-6 w-6 items-center justify-center rounded-xs bg-text-primary text-surface">
            <Boxes size={14} />
          </div>
          <span className="font-mono text-xs font-semibold uppercase tracking-wide">DrawLayout Studio</span>
        </div>
        <div className="flex items-center gap-4">
          <span className="font-mono text-[10px] tabular-nums text-text-muted">
            {sorted.length} RECORD{sorted.length === 1 ? '' : 'S'}
          </span>
          <ThemeToggle size="sm" />
          <UserButton afterSignOutUrl="/login" />
        </div>
      </header>

      {/* Ruler row — the same measurement device from the login canvas, here it filters */}
      <div className="sticky top-14 z-10 flex items-center gap-1 overflow-x-auto border-b border-border-subtle bg-app/90 px-6 py-2.5 backdrop-blur-md">
        {(['all', ...FRAMEWORK_ORDER] as const).map((target) => {
          const count =
            target === 'all' ? sorted.length : sorted.filter((i) => i.targetFramework === target).length;
          if (target !== 'all' && count === 0) return null;
          const active = activeFilter === target;
          return (
            <button
              key={target}
              type="button"
              onClick={() => setActiveFilter(target)}
              className={cn(
                'shrink-0 rounded-xs border-b-2 px-2 py-1 font-mono text-[10px] font-medium uppercase tracking-wide transition-colors',
                'focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-accent-structure',
                active
                  ? 'border-accent-structure text-accent-structure'
                  : 'border-transparent text-text-muted hover:text-text-secondary'
              )}
            >
              {target === 'all' ? 'ALL' : frameworkLabelCompact(target)}{' '}
              <span className="tabular-nums text-text-disabled">· {count}</span>
            </button>
          );
        })}
        <div className="ml-auto shrink-0 pl-3">
          <Button variant="primary" size="sm" onClick={handleCreate} disabled={isCreating} className="gap-1.5">
            <Plus size={13} /> New
          </Button>
        </div>
      </div>

      <main className="mx-auto max-w-5xl px-6 py-10">
        {sorted.length === 0 ? (
          <EmptyCanvas onCreate={() => handleSelectTemplate(null)} isCreating={isCreating} />
        ) : visible.length === 0 ? (
          <div className="flex min-h-[240px] items-center justify-center font-mono text-xs text-text-muted">
            No layouts on this target yet.
          </div>
        ) : (
          <div className="flex flex-col gap-9">
            {primary && (
              <section>
                <p className="mb-2.5 font-mono text-[10px] uppercase tracking-wide text-text-muted">Continue</p>
                <div className="group/primary relative overflow-hidden rounded-sm border border-border-default bg-surface shadow-sm transition-all duration-200 ease-out hover:-translate-y-0.5 hover:border-accent-structure hover:shadow-md hover:bg-surface-raised">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setPendingDeleteId(primary.id);
                    }}
                    disabled={deletingId === primary.id}
                    className="absolute right-4 top-4 z-10 flex h-8 w-8 items-center justify-center rounded-xs text-text-muted opacity-0 transition-all hover:bg-danger/10 hover:text-danger focus-visible:opacity-100 group-hover/primary:opacity-100 disabled:opacity-50"
                    aria-label="Delete layout"
                  >
                    <Trash2 size={16} />
                  </button>
                  <button
                    type="button"
                    onClick={() => router.push(`/studio/${primary.id}`)}
                    className="flex w-full flex-col gap-5 p-5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-structure sm:flex-row sm:items-stretch"
                  >
                    <div className="h-[120px] w-full shrink-0 overflow-hidden rounded-xs border border-border-subtle bg-canvas transition-colors group-hover/primary:border-border-strong sm:w-[220px]">
                      <LayoutThumbnail seed={primary.id} size="lg" accent="structure" />
                    </div>
                    <div className="flex flex-1 flex-col justify-between">
                      <div>
                        <h2 className="text-lg font-semibold tracking-tight text-text-primary transition-colors group-hover/primary:text-accent-structure">{primary.title}</h2>
                        {primary.description ? (
                          <p className="mt-1.5 line-clamp-2 text-sm text-text-secondary">{primary.description}</p>
                        ) : (
                          <p className="mt-1.5 text-sm italic text-text-muted">No description</p>
                        )}
                      </div>
                      <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5 font-mono text-[10px] uppercase tracking-wide tabular-nums text-text-muted">
                          <span className="inline-flex items-center gap-1">
                            <Code2 size={12} className="text-text-muted" />
                            {frameworkLabelCompact(primary.targetFramework)}
                          </span>
                          <span className="text-text-disabled">·</span>
                          <span suppressHydrationWarning className="inline-flex items-center gap-1">
                            <Clock size={12} className="text-text-muted" />
                            UPDATED {formatDate(primary.updatedAt)}
                          </span>
                        </div>
                        <span className="flex items-center gap-1.5 text-xs font-medium text-accent-structure">
                          Continue editing <ArrowRight size={14} className="transition-transform duration-150 group-hover/primary:translate-x-0.5" />
                        </span>
                      </div>
                    </div>
                  </button>
                </div>
              </section>

            )}

            {(rest.length > 0 || isCreating) && (
              <section>
                <p className="mb-2 font-mono text-[10px] uppercase tracking-wide text-text-muted">
                  All layouts <span className="tabular-nums text-text-disabled">· {rest.length}</span>
                </p>
                <div className="flex flex-col border-t border-border-subtle">
                  {isCreating && <PendingRow />}
                  {rest.map((item) => (
                    <LayoutRow
                      key={item.id}
                      item={item}
                      onOpen={() => router.push(`/studio/${item.id}`)}
                      onDelete={() => setPendingDeleteId(item.id)}
                      deleting={deletingId === item.id}
                    />
                  ))}
                </div>
              </section>
            )}
          </div>
        )}
      </main>

      <ConfirmDialog
        open={pendingDeleteId !== null}
        onOpenChange={(open) => !open && setPendingDeleteId(null)}
        title="Delete layout?"
        description="This will permanently delete the layout specification and its compiled code. This action cannot be undone."
        confirmLabel="Delete"
        variant="destructive"
        onConfirm={() => {
          if (pendingDeleteId) void handleDelete(pendingDeleteId);
        }}
      />
    </div>
  );
}

function LayoutRow({
  item,
  onOpen,
  onDelete,
  deleting,
}: {
  item: LayoutSummaryDTO;
  onOpen: () => void;
  onDelete: () => void;
  deleting: boolean;
}) {
  return (
    <div className="group/row relative flex items-center gap-4 border-b border-border-subtle py-3 pr-1 transition-colors hover:bg-surface-raised/60">
      <button
        type="button"
        onClick={onOpen}
        aria-label={`Open ${item.title}`}
        className="absolute inset-0 z-0 rounded-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-structure focus-visible:ring-inset"
      />
      <div className="pointer-events-none relative z-10 h-10 w-16 shrink-0 overflow-hidden rounded-xs border border-border-subtle bg-canvas transition-colors group-hover/row:border-border-strong">
        <LayoutThumbnail seed={item.id} size="sm" accent="structure" />
      </div>
      <div className="relative z-10 min-w-0 flex-1">
        <h3 className="truncate text-sm font-medium text-text-primary transition-colors group-hover/row:text-accent-structure">
          {item.title}
        </h3>
        {item.description ? <p className="truncate text-xs text-text-muted">{item.description}</p> : null}
      </div>
      <span className="relative z-10 hidden shrink-0 items-center gap-1 font-mono text-[10px] uppercase tracking-wide text-text-disabled sm:inline-flex">
        <Code2 size={11} className="text-text-disabled" />
        {frameworkLabelCompact(item.targetFramework)}
      </span>
      <span suppressHydrationWarning className="relative z-10 hidden shrink-0 items-center gap-1 font-mono text-[10px] tabular-nums text-text-disabled md:inline-flex">
        <Clock size={11} className="text-text-disabled" />
        {formatDate(item.updatedAt)}
      </span>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onDelete();
        }}
        disabled={deleting}
        className="relative z-10 flex h-7 w-7 shrink-0 items-center justify-center rounded-xs text-text-muted opacity-0 transition-all hover:bg-danger/10 hover:text-danger focus-visible:opacity-100 group-hover/row:opacity-100 disabled:opacity-50"
      >
        <Trash2 size={14} />
      </button>
    </div>
  );
}

function PendingRow() {
  return (
    <div className="flex items-center gap-4 border-b border-border-subtle py-3 opacity-80">
      <div className="h-10 w-16 shrink-0 overflow-hidden rounded-xs border border-border-subtle bg-canvas">
        <div className="h-full w-full animate-compile-strip" />
      </div>
      <div className="flex-1">
        <Skeleton className="h-4 w-40" />
        <Skeleton className="mt-1.5 h-3 w-24" />
      </div>
      <span className="font-mono text-[10px] uppercase tracking-wide text-text-disabled">Compiling…</span>
    </div>
  );
}

const EmptyFrameAnimationStyles = () => (
  <style
    dangerouslySetInnerHTML={{
      __html: `
      @keyframes empty-frame-travel {
        0% { stroke-dashoffset: 100; }
        100% { stroke-dashoffset: 0; }
      }
      @keyframes crosshair-breathe {
        0%, 100% { transform: scale(1); opacity: 0.22; }
        50% { transform: scale(1.18); opacity: 0.65; }
      }
      .traveling-highlight {
        animation: empty-frame-travel 14s linear infinite;
      }
      .crosshair-pulse-ring {
        animation: crosshair-breathe 3.6s ease-in-out infinite;
      }
      @media (prefers-reduced-motion: reduce) {
        .traveling-highlight {
          display: none !important;
        }
        .crosshair-pulse-ring {
          animation: none !important;
          transform: scale(1) !important;
          opacity: 0.28 !important;
        }
      }
    `,
    }}
  />
);

function EmptyCanvas({ onCreate, isCreating }: { onCreate: () => void; isCreating: boolean }) {
  const width = 540;
  const height = 300;
  const xTicks = [60, 120, 180, 240, 300, 360, 420, 480];
  const yTicks = [60, 120, 180, 240];

  return (
    <div className="flex min-h-[520px] flex-col items-center justify-center py-14 md:py-18">
      <EmptyFrameAnimationStyles />

      {/* Blueprint Frame Container */}
      <div className="relative flex h-[300px] w-full max-w-[540px] items-center justify-center rounded-xs bg-surface-raised/10 shadow-xs">
        {/* SVG Drawing Layer: Perimeter, Traveling Highlight, Ticks, Leader Lines */}
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="pointer-events-none absolute inset-0 h-full w-full overflow-visible"
        >
          {/* Static Dashed Blueprint Perimeter */}
          <rect
            x="0.5"
            y="0.5"
            width={width - 1}
            height={height - 1}
            fill="none"
            stroke="currentColor"
            strokeWidth="1"
            strokeDasharray="4 4"
            className="text-border-strong"
          />

          {/* Traveling Highlight (Laser tracer around perimeter) */}
          <rect
            x="0.5"
            y="0.5"
            width={width - 1}
            height={height - 1}
            fill="none"
            stroke="var(--color-accent-structure, #388bfd)"
            strokeWidth="1.5"
            strokeDasharray="14 86"
            strokeDashoffset="100"
            pathLength="100"
            className="traveling-highlight opacity-55"
          />

          {/* Ruler Edge Tick Marks */}
          {xTicks.map((x) => (
            <g key={`xtick-${x}`} className="text-border-subtle">
              <line x1={x} y1="0" x2={x} y2="5" stroke="currentColor" strokeWidth="1" />
              <line x1={x} y1={height - 5} x2={x} y2={height} stroke="currentColor" strokeWidth="1" />
            </g>
          ))}
          {yTicks.map((y) => (
            <g key={`ytick-${y}`} className="text-border-subtle">
              <line x1="0" y1={y} x2="5" y2={y} stroke="currentColor" strokeWidth="1" />
              <line x1={width - 5} y1={y} x2={width} y2={y} stroke="currentColor" strokeWidth="1" />
            </g>
          ))}

          {/* Top-Right Dimension Leader Line */}
          <g className="text-border-strong opacity-75">
            <path
              d={`M ${width - 64} -12 L ${width} -12 L ${width} 0`}
              fill="none"
              stroke="currentColor"
              strokeWidth="1"
              strokeDasharray="2 2"
            />
            <circle cx={width} cy="0" r="1.5" fill="currentColor" />
          </g>

          {/* Bottom-Right Coordinate Leader Line */}
          <g className="text-border-strong opacity-75">
            <path
              d={`M ${width - 70} ${height + 12} L ${width} ${height + 12} L ${width} ${height}`}
              fill="none"
              stroke="currentColor"
              strokeWidth="1"
              strokeDasharray="2 2"
            />
            <circle cx={width} cy={height} r="1.5" fill="currentColor" />
          </g>
        </svg>

        {/* Corner drafting ticks */}
        <span
          aria-hidden
          className="pointer-events-none absolute -left-1 -top-1 h-2 w-2 border-l border-t border-border-strong"
        />
        <span
          aria-hidden
          className="pointer-events-none absolute -right-1 -top-1 h-2 w-2 border-r border-t border-border-strong"
        />
        <span
          aria-hidden
          className="pointer-events-none absolute -bottom-1 -left-1 h-2 w-2 border-b border-l border-border-strong"
        />
        <span
          aria-hidden
          className="pointer-events-none absolute -bottom-1 -right-1 h-2 w-2 border-b border-r border-border-strong"
        />

        {/* Monospace Identifier Label (Top-Left) */}
        <div className="absolute -top-2.5 left-2 z-10 rounded-xs bg-text-primary px-1.5 font-mono text-[8px] uppercase tracking-wider text-surface shadow-sm">
          FRAME · EMPTY
        </div>

        {/* Monospace Dimension Callout (Top-Right, connected via leader line) */}
        <div className="absolute -top-5 right-[72px] z-10 rounded-xs border border-border-subtle bg-surface px-1.5 font-mono text-[8px] uppercase tracking-wider text-text-muted shadow-xs">
          540×300
        </div>

        {/* Monospace Coordinate Tag (Bottom-Right, connected via leader line) */}
        <div className="absolute -bottom-5 right-[80px] z-10 rounded-xs border border-border-subtle bg-surface px-1.5 font-mono text-[8px] uppercase tracking-wider text-text-disabled shadow-xs">
          0,0 · REL
        </div>

        {/* Interactive Crosshair / Target Mark */}
        <button
          type="button"
          onClick={onCreate}
          disabled={isCreating}
          aria-label="Draw first frame"
          className="group/target relative flex h-16 w-16 cursor-crosshair items-center justify-center rounded-full transition-transform active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-structure disabled:cursor-not-allowed disabled:opacity-50"
        >
          {/* Subtle breathing pulse ring */}
          <span
            aria-hidden
            className="crosshair-pulse-ring pointer-events-none absolute -inset-2 rounded-full border border-accent-structure/40 transition-colors group-hover/target:border-accent-structure group-hover/target:opacity-90"
          />

          {/* Extended crosshair guide lines */}
          <span className="pointer-events-none absolute h-px w-14 bg-border-strong transition-all duration-200 group-hover/target:w-18 group-hover/target:bg-accent-structure" />
          <span className="pointer-events-none absolute h-14 w-px bg-border-strong transition-all duration-200 group-hover/target:h-18 group-hover/target:bg-accent-structure" />

          {/* Target circle */}
          <span className="pointer-events-none absolute inset-2.5 rounded-full border border-dashed border-border-strong transition-all duration-200 group-hover/target:scale-110 group-hover/target:border-accent-structure group-hover/target:bg-accent-structure/10" />

          {/* Plus icon / indicator */}
          <Plus
            size={14}
            className="relative z-10 text-text-muted transition-colors duration-200 group-hover/target:text-accent-structure"
          />

          {/* Hover Tooltip / Action tag */}
          <span className="pointer-events-none absolute -bottom-8 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-xs border border-border-default bg-surface-modal px-2 py-0.5 font-mono text-[9px] uppercase tracking-wider text-text-secondary opacity-0 shadow-md transition-opacity duration-150 group-hover/target:opacity-100 group-focus-visible/target:opacity-100">
            <span className="text-accent-structure">+</span> {isCreating ? 'INITIALIZING…' : 'DRAW FRAME'}
          </span>
        </button>
      </div>

      {/* Supporting Specimen Caption below the frame */}
      <p className="mt-7 text-center text-xs text-text-muted">
        Draw your first frame to start synthesizing components.
      </p>

      {/* Secondary Micro-Hint */}
      <div className="mt-2.5 flex items-center justify-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-text-disabled">
        <span>OR PRESS</span>
        <kbd className="rounded-xs border border-border-default bg-surface px-1.5 py-0.5 font-mono text-[9px] font-semibold text-text-muted shadow-xs">
          N
        </kbd>
      </div>
    </div>
  );
}
