// components/ui/skeleton.tsx
import { cn } from '@/lib/utils';

export function Skeleton({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>): React.JSX.Element {
  return <div className={cn('animate-pulse rounded-md bg-white/[0.06]', className)} {...props} />;
}

export function CanvasSkeleton(): React.JSX.Element {
  return (
    <div className="flex h-full w-full flex-col gap-3 bg-canvas p-6">
      <Skeleton className="h-8 w-40 bg-surface-raised" />
      <div className="grid flex-1 grid-cols-3 gap-3">
        <Skeleton className="col-span-2 h-full bg-surface-raised" />
        <Skeleton className="h-full bg-surface-raised" />
      </div>
    </div>
  );
}

export function InspectorSkeleton(): React.JSX.Element {
  return (
    <div className="flex h-full flex-col gap-2 p-3">
      <Skeleton className="h-6 w-24" />
      <Skeleton className="h-full w-full" />
    </div>
  );
}