import { cn } from '@/lib/utils';

export function Input({ className, ...props }) {
  return (
    <input
      className={cn(
        'flex h-11 w-full rounded-xl border border-forest/15 bg-white/90 px-3 text-sm outline-none ring-moss placeholder:text-ink/40 focus:ring-2 dark:bg-white/5 dark:border-white/15 dark:placeholder:text-white/40',
        className
      )}
      {...props}
    />
  );
}

export function Textarea({ className, ...props }) {
  return (
    <textarea
      className={cn(
        'flex min-h-[110px] w-full rounded-xl border border-forest/15 bg-white/90 px-3 py-2 text-sm outline-none ring-moss placeholder:text-ink/40 focus:ring-2 dark:bg-white/5 dark:border-white/15',
        className
      )}
      {...props}
    />
  );
}

export function Label({ className, ...props }) {
  return <label className={cn('text-sm font-medium text-ink/80 dark:text-sand/80', className)} {...props} />;
}
