import * as React from 'react';
import { cn } from '../../lib/utils';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  asChild?: boolean;
  variant?:
    | 'primary'
    | 'secondary'
    | 'ghost'
    | 'link'
    | 'outline'
    | 'destructive'
    | 'default'
    | 'hero'
    | 'sucess'
    | 'twitter'
    | 'delete';
  size?: 'default' | 'sm' | 'lg' | 'icon' | 'sms';
  disabled?: boolean;
  loading?: boolean;
  className?: string;
}

const primaryClasses =
  'inline-flex items-center justify-center rounded-md text-sm font-medium gap-2 bg-primary px-4 py-2.5 text-primary-foreground shadow-sm hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary active:scale-[0.99] transition-colors';

export const buttonVariants = {
  primary: primaryClasses,
  // `default` is kept as an alias of `primary` for backward compatibility
  // with call sites written against the original cva-based button.
  default: primaryClasses,
  secondary:
    'inline-flex items-center justify-center rounded-md text-sm font-medium gap-2 bg-secondary px-4 py-2.5 text-secondary-foreground shadow-sm hover:bg-secondary/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-secondary active:scale-[0.99] transition-colors',
  ghost:
    'inline-flex items-center justify-center rounded-md text-sm font-medium gap-2 bg-transparent px-4 py-2.5 text-primary hover:bg-primary/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/20 transition-colors',
  link:
    'inline-flex items-center justify-center rounded-md text-sm font-medium gap-2 text-primary underline-offset-4 hover:underline transition-colors',
  outline:
    'inline-flex items-center justify-center rounded-md text-sm font-medium gap-2 border border-gray-300 bg-white px-4 py-2.5 text-gray-700 shadow-sm hover:bg-gray-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gray-400 active:scale-[0.99] transition-colors',
  destructive:
    'inline-flex items-center justify-center rounded-md text-sm font-medium gap-2 bg-red-600 px-4 py-2.5 text-white shadow-sm hover:bg-red-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500 active:scale-[0.99] transition-colors',
  hero:
    'inline-flex items-center justify-center rounded-md text-sm font-medium gap-2 bg-primary px-4 py-2.5 text-primary-foreground shadow-large hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary active:scale-[0.99] transition-all',
  delete:
    'inline-flex items-center justify-center rounded-md text-sm font-medium gap-2 bg-red-500 px-4 py-2.5 text-white shadow-large hover:bg-red-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500 active:scale-[0.99] transition-all',
  sucess:
    'inline-flex items-center justify-center rounded-md text-sm font-medium gap-2 bg-green-500 px-4 py-2.5 text-white shadow-large hover:bg-green-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-green-500 active:scale-[0.99] transition-all',
  twitter:
    'inline-flex items-center justify-center rounded-md text-sm font-medium gap-2 bg-black px-4 py-2.5 text-white shadow-lg hover:bg-black focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gray-500 active:scale-[0.99] transition-all',
};

const sizeMap: Record<string, string> = {
  default: 'h-10 py-2',
  sm: 'h-9 px-3 py-1.5',
  lg: 'h-11 px-6 text-base',
  icon: 'h-10 w-10 p-0',
  sms: 'h-7 px-3 py-1 text-[15px]',
};

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      className,
      variant = 'primary',
      size = 'default',
      loading,
      children,
      disabled,
      asChild: _asChild,
      ...props
    },
    ref
  ) => {
    return (
      <button
        ref={ref}
        className={cn(
          'disabled:pointer-events-none disabled:opacity-50',
          buttonVariants[variant],
          sizeMap[size],
          className
        )}
        disabled={disabled || loading}
        {...props}
      >
        {loading ? (
          <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
        ) : (
          children
        )}
      </button>
    );
  }
);

Button.displayName = 'Button';
