import { cn } from '@/lib/utils';

export function Skeleton({ className }) {
  return (
    <div
      className={cn(
        'animate-pulse rounded-xl bg-forest/10 dark:bg-white/10',
        className
      )}
    />
  );
}

export function CardSkeleton({ className }) {
  return (
    <div className={cn('space-y-3 rounded-2xl border border-forest/10 p-4 dark:border-white/10', className)}>
      <Skeleton className="h-4 w-1/3" />
      <Skeleton className="h-6 w-2/3" />
      <Skeleton className="h-20 w-full" />
    </div>
  );
}
