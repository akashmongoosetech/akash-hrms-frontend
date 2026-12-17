import * as React from 'react';
import { cn } from '@/lib/utils';

export interface EmptyStateProps {
  icon?: React.ComponentType<{ className?: string }>;
  title: string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
}

/** Consistent empty state for tables, grids and cards. */
export function EmptyState({ icon: Icon, title, description, action, className }: EmptyStateProps) {
  return (
    <div className={cn('flex flex-col items-center justify-center px-4 py-14 text-center', className)}>
      <div className="relative mb-4">
        <div className="absolute -inset-1.5 rounded-full bg-primary/10 blur-sm" />
        <div className="relative flex h-14 w-14 items-center justify-center rounded-2xl border border-border bg-muted/70 shadow-xs">
          {Icon ? (
            <Icon className="h-6 w-6 text-muted-foreground" />
          ) : (
            <span className="h-2.5 w-2.5 rounded-full bg-muted-foreground/40" />
          )}
        </div>
      </div>
      <h3 className="text-base font-semibold tracking-tight text-foreground">{title}</h3>
      {description && (
        <p className="mt-1.5 max-w-sm text-sm leading-relaxed text-muted-foreground">{description}</p>
      )}
      {action && <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">{action}</div>}
    </div>
  );
}

export default EmptyState;
