import { cn } from '@/lib/utils';

export function Progress({ value = 0, className }) {
  return (
    <div className={cn('h-2 w-full overflow-hidden rounded-full bg-forest/10 dark:bg-white/10', className)}>
      <div
        className="h-full rounded-full bg-gradient-to-r from-moss to-leaf transition-all duration-500"
        style={{ width: `${Math.min(100, Math.max(0, value))}%` }}
      />
    </div>
  );
}
