import { cn } from '@/lib/utils';

export function Badge({ className, tone = 'default', ...props }) {
  const tones = {
    default: 'bg-forest/10 text-forest dark:bg-leaf/20 dark:text-leaf',
    high: 'bg-amber-warn/15 text-amber-warn',
    critical: 'bg-coral/15 text-coral',
    success: 'bg-leaf/15 text-moss dark:text-leaf',
    muted: 'bg-black/5 text-ink/60 dark:bg-white/10 dark:text-white/60',
  };
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold',
        tones[tone] || tones.default,
        className
      )}
      {...props}
    />
  );
}
