import * as React from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cva } from 'class-variance-authority';
import type { VariantProps } from 'class-variance-authority';
import { Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-md text-xs font-medium ' +
    'transition-colors duration-150 ease-standard focus-visible:outline-none focus-visible:ring-2 ' +
    'focus-visible:ring-accent-primary focus-visible:ring-offset-2 focus-visible:ring-offset-app ' +
    'disabled:pointer-events-none disabled:opacity-40',
  {
    variants: {
      variant: {
        default:
          'border border-border-default bg-white/5 text-text-secondary hover:bg-white/10 hover:text-text-primary',
        primary: 'bg-accent-primary text-[#04121a] hover:bg-accent-primary-hover',
        ghost: 'text-text-secondary hover:bg-white/5 hover:text-text-primary',
        destructive: 'border border-danger/20 bg-danger-muted text-danger hover:bg-danger/20',
      },
      size: {
        sm: 'h-7 px-2.5',
        md: 'h-9 px-3.5',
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