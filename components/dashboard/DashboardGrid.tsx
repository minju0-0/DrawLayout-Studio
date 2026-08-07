'use client';

import { useCallback, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { UserButton } from '@clerk/nextjs';
import { Boxes, FilePlus2, LayoutGrid, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { useToast } from '@/hooks/use-toast';
import type { FrameworkTarget, LayoutASTDocument } from '@/types/ast';
import type { LayoutSummaryDTO } from '@/app/api/layouts/route';

export interface DashboardGridProps {
  initialLayouts: LayoutSummaryDTO[];
}

const FRAMEWORK_LABELS: Record<FrameworkTarget, string> = {
  'react-tailwind': 'React / Tailwind',
  'react-css-modules': 'React / CSS Modules',
  'vue-sfc': 'Vue 3 SFC',
  flutter: 'Flutter',
  'html-css': 'HTML / CSS',
};

function frameworkLabel(target: string): string {
  return FRAMEWORK_LABELS[target as FrameworkTarget] ?? target;
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function createEmptyDocument(): LayoutASTDocument {
  const now = new Date().toISOString();
  return {
    version: '1.0.0',
    metadata: {
      title: 'Untitled Layout',
      targetFramework: 'react-tailwind',
      createdAt: now,
      updatedAt: now,
    },
    tokens: [],
    components: [],
    root: {
      id: crypto.randomUUID(),
      type: 'container',
      name: 'Root',
      layoutProps: {
        display: 'flex',
        direction: 'column',
        gap: 0,
        width: 'full',
        height: 'auto',
      },
      children: [],
    },
  };
}

export function DashboardGrid({ initialLayouts }: DashboardGridProps): React.JSX.Element {
  const router = useRouter();
  const { toast } = useToast();
  const [items, setItems] = useState<LayoutSummaryDTO[]>(initialLayouts);
  const [isCreating, setIsCreating] = useState(false);
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const sorted = useMemo(
    () => [...items].sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1)),
    [items]
  );

  const handleCreate = useCallback(async () => {
    if (isCreating) return;
    setIsCreating(true);
    try {
      const response = await fetch('/api/layouts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ document: createEmptyDocument() }),
      });
      if (!response.ok) {
        const body = (await response.json().catch(() => null)) as { error?: string } | null;
        throw new Error(body?.error ?? `Request failed with status ${response.status}.`);
      }
      const body = (await response.json()) as { item: LayoutSummaryDTO };
      router.push(`/studio/${body.item.id}`);
    } catch (err) {
      toast({
        variant: 'destructive',
        title: 'Could not create layout',
        description: err instanceof Error ? err.message : 'Unexpected error.',
      });
      setIsCreating(false);
    }
  }, [isCreating, router, toast]);

  const handleDelete = useCallback(
    async (id: string) => {
      setDeletingId(id);
      try {
        const response = await fetch(`/api/layouts/${id}`, { method: 'DELETE' });
        if (!response.ok) {
          const body = (await response.json().catch(() => null)) as { error?: string } | null;
          throw new Error(body?.error ?? `Request failed with status ${response.status}.`);
        }
        setItems((prev) => prev.filter((item) => item.id !== id));
        toast({ title: 'Layout deleted' });
      } catch (err) {
        toast({
          variant: 'destructive',
          title: 'Could not delete layout',
          description: err instanceof Error ? err.message : 'Unexpected error.',
        });
      } finally {
        setDeletingId(null);
      }
    },
    [toast]
  );

  return (
    <div className="min-h-screen bg-app text-text-primary">
      <header className="flex items-center justify-between border-b border-border-default bg-surface px-6 py-3">
        <div className="flex items-center gap-2">
          <Boxes size={18} className="text-accent-primary" />
          <span className="text-sm font-semibold tracking-tight">DrawLayout Studio</span>
        </div>
        <UserButton afterSignOutUrl="/login" />
      </header>
      <main className="mx-auto max-w-6xl px-6 py-10">
        <div className="mb-8 flex items-center justify-between">
          <div>
            <h1 className="text-xl font-semibold text-text-primary">Your layouts</h1>
            <p className="mt-1 text-sm text-text-muted">
              Pick up where you left off, or start a new canvas.
            </p>
          </div>
          <Button type="button" variant="primary" size="md" onClick={handleCreate} isLoading={isCreating}>
            {!isCreating && <FilePlus2 size={14} />}
            New layout
          </Button>
        </div>

        {sorted.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-3 rounded-lg border border-dashed border-border-default py-24 text-center">
            <LayoutGrid size={28} className="text-text-disabled" />
            <p className="text-sm text-text-muted">No saved layouts yet.</p>
            <Button type="button" variant="primary" size="sm" onClick={handleCreate} isLoading={isCreating}>
              {!isCreating && <FilePlus2 size={13} />}
              Create your first layout
            </Button>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {sorted.map((item) => (
              <div
                key={item.id}
                className="group relative flex flex-col justify-between rounded-lg border border-border-default bg-surface p-4 shadow-sm transition-colors hover:border-border-strong"
              >
                <button
                  type="button"
                  onClick={() => router.push(`/studio/${item.id}`)}
                  className="flex flex-1 flex-col items-start gap-2 text-left"
                >
                  <span className="line-clamp-1 text-sm font-medium text-text-primary">
                    {item.title}
                  </span>
                  {item.description && (
                    <span className="line-clamp-2 text-xs text-text-muted">{item.description}</span>
                  )}
                  <span className="mt-auto inline-flex items-center gap-1 rounded-full border border-border-default bg-white/5 px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide text-text-secondary">
                    {frameworkLabel(item.targetFramework)}
                  </span>
                </button>
                <div className="mt-3 flex items-center justify-between">
                  <span className="text-[11px] text-text-disabled">
                    Updated {formatDate(item.updatedAt)}
                  </span>
                  <button
                    type="button"
                    aria-label={`Delete ${item.title}`}
                    onClick={() => setPendingDeleteId(item.id)}
                    disabled={deletingId === item.id}
                    className="rounded-md p-1.5 text-text-disabled opacity-0 transition-opacity hover:bg-danger-muted hover:text-danger group-hover:opacity-100 disabled:opacity-40"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>
            ))}
            {isCreating && (
              <div className="flex flex-col gap-3 rounded-lg border border-border-default bg-surface p-4">
                <Skeleton className="h-4 w-2/3" />
                <Skeleton className="h-3 w-full" />
                <Skeleton className="h-3 w-1/3" />
              </div>
            )}
          </div>
        )}
      </main>
      <ConfirmDialog
        open={pendingDeleteId !== null}
        onOpenChange={(open) => !open && setPendingDeleteId(null)}
        title="Delete this layout?"
        description="This permanently removes the layout and its AST document. This cannot be undone."
        confirmLabel="Delete"
        variant="destructive"
        onConfirm={() => {
          if (pendingDeleteId) void handleDelete(pendingDeleteId);
        }}
      />
    </div>
  );
}