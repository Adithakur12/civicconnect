import { cva } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 rounded-xl text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-moss disabled:opacity-50 disabled:pointer-events-none hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:shadow-none',
  {
    variants: {
      variant: {
        default: 'bg-forest text-white hover:bg-moss shadow-sm shadow-forest/20 dark:bg-leaf dark:text-ink dark:hover:bg-leaf/90',
        secondary: 'bg-white/90 text-forest border border-forest/15 hover:bg-white hover:border-leaf/40 dark:bg-white/10 dark:text-sand dark:border-white/10',
        ghost: 'hover:bg-moss/10 dark:hover:bg-white/10',
        danger: 'bg-coral text-white hover:opacity-90 shadow-sm shadow-coral/20',
        outline: 'border border-forest/20 bg-transparent hover:bg-moss/5 hover:border-moss dark:border-white/20',
      },
      size: {
        default: 'h-11 px-5',
        sm: 'h-9 px-3 text-xs',
        lg: 'h-12 px-6 text-base',
        icon: 'h-10 w-10',
      },
    },
    defaultVariants: { variant: 'default', size: 'default' },
  }
);

export function Button({ className, variant, size, ...props }) {
  return <button className={cn(buttonVariants({ variant, size }), className)} {...props} />;
}
