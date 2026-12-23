import { forwardRef, type ButtonHTMLAttributes } from 'react';
import { Slot } from '@radix-ui/react-slot';
import { LoaderCircle } from 'lucide-react';
import { cn } from '@/lib/utils';
export type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'default' | 'outline' | 'ghost' | 'destructive' | 'soft' | 'success' | 'warning';
  size?: 'sm' | 'md' | 'lg' | 'icon';
  asChild?: boolean;
  loading?: boolean;
};
export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      className,
      variant = 'default',
      size = 'md',
      asChild,
      type,
      loading,
      disabled,
      children,
      ...props
    },
    ref,
  ) => {
    const Component = asChild ? Slot : 'button';
    return (
      <Component
        ref={ref}
        type={asChild ? undefined : type || 'button'}
        data-ui-button={variant}
        aria-busy={loading || undefined}
        disabled={disabled || loading}
        className={cn(
          'ui-button inline-flex items-center justify-center gap-2 rounded-[8px] text-[13px] font-semibold tracking-[-0.01em] disabled:pointer-events-none disabled:opacity-50',
          {
            sm: 'min-h-8 px-3 py-1.5 text-xs',
            md: 'min-h-[38px] px-3.5 py-2',
            lg: 'min-h-11 px-5 py-2.5 text-sm',
            icon: 'h-[38px] w-[38px] shrink-0 p-0',
          }[size],
          {
            default: 'bg-primary text-primary-foreground',
            outline: 'border bg-card text-foreground',
            ghost: 'bg-transparent text-foreground',
            destructive: 'bg-destructive text-destructive-foreground',
            soft: 'bg-primary/10 text-primary border border-primary/20',
            success: 'bg-primary-soft text-primary-dark border border-primary/30',
            warning: 'bg-warning-soft text-warning border border-warning/30',
          }[variant],
          className,
        )}
        {...props}
      >
        {asChild ? (
          children
        ) : (
          <>
            {loading && <LoaderCircle size={15} className="animate-spin" aria-hidden="true" />}
            {children}
          </>
        )}
      </Component>
    );
  },
);
Button.displayName = 'Button';
