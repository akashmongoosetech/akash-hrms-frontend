import * as React from 'react';
import { TrendingDown, TrendingUp } from 'lucide-react';
import { cn } from '@/lib/utils';

export type StatTone = 'primary' | 'success' | 'warning' | 'danger' | 'info' | 'neutral';

const toneStyles: Record<StatTone, { icon: string; accent: string }> = {
  primary: { icon: 'bg-primary/10 text-primary', accent: 'bg-primary' },
  success: { icon: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400', accent: 'bg-emerald-500' },
  warning: { icon: 'bg-amber-500/10 text-amber-600 dark:text-amber-400', accent: 'bg-amber-500' },
  danger: { icon: 'bg-rose-500/10 text-rose-600 dark:text-rose-400', accent: 'bg-rose-500' },
  info: { icon: 'bg-sky-500/10 text-sky-600 dark:text-sky-400', accent: 'bg-sky-500' },
  neutral: { icon: 'bg-slate-500/10 text-slate-600 dark:text-slate-300', accent: 'bg-slate-400' },
};

export interface StatCardProps {
  label: string;
  value: string | number;
  icon?: React.ComponentType<{ className?: string }>;
  tone?: StatTone;
  hint?: string;
  trend?: { value: string; direction: 'up' | 'down' | 'flat' };
  loading?: boolean;
  className?: string;
}

/** Compact KPI card shared across dashboard and module overviews. */
export function StatCard({
  label,
  value,
  icon: Icon,
  tone = 'primary',
  hint,
  trend,
  loading,
  className,
}: StatCardProps) {
  const styles = toneStyles[tone];
  return (
    <div
      className={cn(
        'group relative overflow-hidden rounded-xl border border-border/70 bg-card p-5 shadow-soft transition-all hover:-translate-y-0.5 hover:shadow-medium',
        className
      )}
    >
      <span className={cn('absolute inset-x-0 top-0 h-0.5 opacity-80', styles.accent)} />
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-xs font-medium uppercase tracking-wide text-muted-foreground">
            {label}
          </p>
          {loading ? (
            <div className="mt-2 h-7 w-20 animate-pulse rounded-md bg-muted" />
          ) : (
            <p className="mt-1.5 text-2xl font-semibold tracking-tight text-foreground tabular-nums">
              {value}
            </p>
          )}
        </div>
        {Icon && (
          <span className={cn('flex h-10 w-10 shrink-0 items-center justify-center rounded-xl', styles.icon)}>
            <Icon className="h-5 w-5" />
          </span>
        )}
      </div>
      {(hint || trend) && (
        <div className="mt-3 flex items-center gap-2 text-xs text-muted-foreground">
          {trend && (
            <span
              className={cn(
                'inline-flex items-center gap-1 font-medium',
                trend.direction === 'up' && 'text-emerald-600 dark:text-emerald-400',
                trend.direction === 'down' && 'text-rose-600 dark:text-rose-400'
              )}
            >
              {trend.direction === 'up' && <TrendingUp className="h-3.5 w-3.5" />}
              {trend.direction === 'down' && <TrendingDown className="h-3.5 w-3.5" />}
              {trend.value}
            </span>
          )}
          {hint && <span className="truncate">{hint}</span>}
        </div>
      )}
    </div>
  );
}

export default StatCard;
