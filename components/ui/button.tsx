import * as React from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cva } from 'class-variance-authority';
import type { VariantProps } from 'class-variance-authority';
import { Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded text-xs font-medium ' +
    'transition-all duration-120 ease-standard focus-visible:outline-none focus-visible:ring-1.5 ' +
    'focus-visible:ring-accent-structure focus-visible:ring-offset-1 focus-visible:ring-offset-app ' +
    'disabled:pointer-events-none disabled:opacity-40 select-none cursor-pointer',
  {
    variants: {
      variant: {
        default:
          'border border-border-default bg-surface-raised text-text-primary hover:bg-surface-modal hover:border-border-strong shadow-sm active:translate-y-[0.5px]',
        primary:
          'bg-accent-structure text-white dark:text-[#0B0F14] font-semibold hover:bg-accent-primary-hover shadow-sm active:translate-y-[0.5px] border border-transparent',
        generative:
          'bg-accent-generative text-[#0B0F14] font-semibold hover:brightness-110 shadow-sm active:translate-y-[0.5px] border border-transparent',
        ghost:
          'text-text-secondary hover:bg-surface-raised hover:text-text-primary active:bg-surface-modal',
        outline:
          'border border-border-default bg-transparent text-text-primary hover:bg-surface-raised hover:border-border-strong active:translate-y-[0.5px]',
        destructive:
          'border border-danger/30 bg-danger-muted text-danger hover:bg-danger/20 active:translate-y-[0.5px]',
      },
      size: {
        sm: 'h-7 px-2.5 text-[11px]',
        md: 'h-8 px-3 text-xs',
        icon: 'h-7 w-7 p-0',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'sm',
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
  isLoading?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, isLoading = false, children, disabled, ...props }, ref) => {
    const Comp = asChild ? Slot : 'button';
    return (
      <Comp
        ref={ref}
        className={cn(buttonVariants({ variant, size, className }))}
        disabled={disabled || isLoading}
        {...props}
      >
        {isLoading ? <Loader2 size={13} className="animate-spin" /> : null}
        {children}
      </Comp>
    );
  }
);
Button.displayName = 'Button';

export { Button, buttonVariants };