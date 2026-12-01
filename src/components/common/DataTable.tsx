import React, {
  useCallback,
  useMemo,
  useState,
  useRef,
  useEffect,
  type ReactNode,
} from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from '@/components/ui/select';
import { Checkbox } from '@/components/ui/checkbox';
import { cn } from '@/lib/utils';
import {
  Search,
  Filter,
  RefreshCw,
  Download,
  Plus,
  ChevronLeft,
  ChevronRight,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  Users,
  X,
  CheckCircle2,
  SlidersHorizontal,
} from 'lucide-react';

export type SortDirection = 'asc' | 'desc';

export interface DataTableColumn<T = any> {
  key: string;
  header: string;
  accessor?: string;
  width?: string | number;
  minWidth?: string | number;
  maxWidth?: string | number;
  align?: 'left' | 'center' | 'right';
  sortable?: boolean;
  sortableKey?: string;
  searchable?: boolean;
  render?: (value: unknown, row: T, index: number) => ReactNode;
  cellClassName?: string;
  headerClassName?: string;
  type?:
    | 'text'
    | 'number'
    | 'date'
    | 'datetime'
    | 'currency'
    | 'avatar'
    | 'status'
    | 'boolean'
    | 'actions';
  format?: (value: unknown, row: T) => string;
  statusMap?: Record<
    string,
    {
      label: string;
      variant: 'primary' | 'secondary' | 'success' | 'critical' | 'info';
    }
  >;
  currencySymbol?: string;
  dateFormat?: 'short' | 'long';
  hide?: boolean;
  /** Optional: hide column in mobile card view */
  hideOnMobile?: boolean;
}

export interface DataTableProps<T = any> {
  columns: DataTableColumn<T>[];
  data: T[];
  loading?: boolean;
  skeletonRows?: number;
  totalRecords?: number;
  idKey?: string;
  searchable?: boolean;
  searchPlaceholder?: string;
  debounceMs?: number;
  filterable?: boolean;
  filterLabel?: string;
  filterContent?: ReactNode;
  refreshable?: boolean;
  onRefresh?: () => void;
  exportable?: boolean;
  onExport?: () => void;
  addable?: boolean;
  addLabel?: string;
  onAdd?: () => void;
  customToolbarLeft?: ReactNode;
  customToolbarRight?: ReactNode;
  showRecordCount?: boolean;
  recordCountLabel?: string;
  pagination?: boolean;
  pageSize?: number;
  pageSizes?: number[];
  showPageSizeSelector?: boolean;
  sortable?: boolean;
  sortKey?: string;
  sortDirection?: SortDirection;
  onSortChange?: (key: string, direction: SortDirection) => void;
  selectable?: boolean;
  selectedIds?: (string | number)[];
  onSelectionChange?: (ids: (string | number)[]) => void;
  selectionLabel?: string;
  emptyTitle?: string;
  emptyDescription?: string;
  emptyIcon?: ReactNode;
  emptyAction?: ReactNode;
  className?: string;
  tableClassName?: string;
  stickyHeader?: boolean;
  striped?: boolean;
  size?: 'sm' | 'md' | 'lg';
  /** Enable responsive card view on mobile screens (<768px). Defaults to true */
  mobileCardView?: boolean;
  onRowClick?: (row: T, index: number) => void;
  onRowAction?: (action: string, row: T) => void;
  labels?: Partial<{
    search: string;
    filter: string;
    refresh: string;
    export: string;
    add: string;
    showing: string;
    of: string;
    records: string;
    previous: string;
    next: string;
    selectAll: string;
    noRecords: string;
    noRecordsDescription: string;
  }>;
}

const DEFAULT_LABELS: Record<string, string> = {
  search: 'Search employees, IDs, roles...',
  filter: 'Filters',
  refresh: 'Refresh',
  export: 'Export',
  add: 'Add New',
  showing: 'Showing',
  of: 'of',
  records: 'records',
  previous: 'Previous',
  next: 'Next',
  selectAll: 'Select all',
  noRecords: 'No records found',
  noRecordsDescription: 'Try adjusting your search or filter criteria to find what you are looking for.',
};

const STATUS_VARIANTS: Record<
  string,
  {
    label: string;
    variant: 'primary' | 'secondary' | 'success' | 'critical' | 'info';
  }
> = {
  active: { label: 'Active', variant: 'success' },
  present: { label: 'Present', variant: 'success' },
  inactive: { label: 'Inactive', variant: 'secondary' },
  absent: { label: 'Absent', variant: 'critical' },
  pending: { label: 'Pending', variant: 'primary' },
  'on leave': { label: 'On Leave', variant: 'info' },
  approved: { label: 'Approved', variant: 'success' },
  rejected: { label: 'Rejected', variant: 'critical' },
  draft: { label: 'Draft', variant: 'secondary' },
  published: { label: 'Published', variant: 'success' },
  archived: { label: 'Archived', variant: 'secondary' },
};

const STATUS_STYLES: Record<
  'primary' | 'secondary' | 'success' | 'critical' | 'info',
  { pill: string; dot: string }
> = {
  success: {
    pill: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20',
    dot: 'bg-emerald-500',
  },
  primary: {
    pill: 'bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/20',
    dot: 'bg-amber-500',
  },
  critical: {
    pill: 'bg-rose-500/10 text-rose-700 dark:text-rose-400 border-rose-500/20',
    dot: 'bg-rose-500',
  },
  info: {
    pill: 'bg-sky-500/10 text-sky-700 dark:text-sky-400 border-sky-500/20',
    dot: 'bg-sky-500',
  },
  secondary: {
    pill: 'bg-slate-500/10 text-slate-700 dark:text-slate-300 border-slate-500/20',
    dot: 'bg-slate-400',
  },
};

function debounce<Args extends unknown[]>(
  func: (...args: Args) => void,
  wait: number
) {
  let timeout: ReturnType<typeof setTimeout> | null = null;
  return (...args: Args) => {
    if (timeout) clearTimeout(timeout);
    timeout = setTimeout(() => func(...args), wait);
  };
}

function getValue(row: any, accessor: string): unknown {
  return accessor
    .split('.')
    .reduce((acc, key) => (acc != null ? acc[key] : undefined), row);
}

function asId(value: unknown): string | number {
  if (value == null) return '';
  return typeof value === 'string' || typeof value === 'number'
    ? value
    : String(value);
}

function formatCellValue<T>(
  value: unknown,
  column: DataTableColumn<T>,
  row: T,
  rowIndex: number
): string | ReactNode {
  if (column.render) return column.render(value, row, rowIndex);
  if (column.format) return column.format(value, row);
  if (value == null || value === '') return <span className="text-muted-foreground/60">—</span>;

  switch (column.type) {
    case 'date': {
      const d = new Date(value as string);
      if (isNaN(d.getTime())) return '—';
      return d.toLocaleDateString(undefined, {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      });
    }
    case 'datetime': {
      const d = new Date(value as string);
      if (isNaN(d.getTime())) return '—';
      return d.toLocaleString(undefined, {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
    }
    case 'currency':
      return `${column.currencySymbol ?? '₹'}${Number(value).toLocaleString()}`;
    case 'number':
      return Number(value).toLocaleString();
    case 'boolean':
      return value ? (
        <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-medium text-xs">
          <CheckCircle2 className="h-3.5 w-3.5" /> Yes
        </span>
      ) : (
        <span className="text-muted-foreground text-xs">No</span>
      );
    default:
      return String(value);
  }
}

function sortRows<T>(rows: T[], key: string, direction: SortDirection): T[] {
  return [...rows].sort((a, b) => {
    const av = getValue(a, key);
    const bv = getValue(b, key);
    if (av == null && bv == null) return 0;
    if (av == null) return 1;
    if (bv == null) return -1;
    const cmp = String(av).localeCompare(String(bv), undefined, {
      numeric: true,
    });
    return direction === 'asc' ? cmp : -cmp;
  });
}

function filterRows<T>(
  rows: T[],
  columns: DataTableColumn<T>[],
  query: string
): T[] {
  if (!query.trim()) return rows;
  const q = query.toLowerCase().trim();
  const searchableCols = columns.filter((c) => c.searchable !== false && c.type !== 'actions');
  return rows.filter((row) =>
    searchableCols.some((c) => {
      const v = getValue(row, c.accessor ?? c.key);
      return v != null && String(v).toLowerCase().includes(q);
    })
  );
}

const SIZE_CONFIG: Record<string, { px: string; py: string; head: string }> = {
  sm: { px: 'px-3.5', py: 'py-2.5', head: 'h-10' },
  md: { px: 'px-4', py: 'py-3.5', head: 'h-11' },
  lg: { px: 'px-6', py: 'py-4', head: 'h-12' },
};

const ALIGN_MAP: Record<string, string> = {
  left: 'text-left justify-start',
  center: 'text-center justify-center',
  right: 'text-right justify-end',
};

function StatusCell({
  value,
  column,
}: {
  value: unknown;
  column: DataTableColumn;
}) {
  if (value == null || value === '') {
    return <span className="text-muted-foreground/60">—</span>;
  }
  const label = String(value);
  const map = column.statusMap ?? STATUS_VARIANTS;
  const def = map[label.toLowerCase()] ?? {
    label,
    variant: 'secondary' as const,
  };
  const style = STATUS_STYLES[def.variant] ?? STATUS_STYLES.secondary;

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap transition-colors',
        style.pill
      )}
    >
      <span className={cn('h-1.5 w-1.5 rounded-full shrink-0', style.dot)} />
      {def.label}
    </span>
  );
}

function AvatarCell({ value }: { value: unknown }) {
  const str = String(value ?? 'U').trim();
  const initials = str
    .split(' ')
    .filter(Boolean)
    .map((n) => n[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

  return (
    <div className="flex items-center justify-center h-9 w-9 rounded-full bg-gradient-to-br from-primary/20 via-primary/10 to-muted border border-primary/20 text-primary text-xs font-semibold shadow-xs shrink-0">
      {initials || 'U'}
    </div>
  );
}

function TableSkeleton({
  columns,
  count = 5,
  size = 'md',
}: {
  columns: DataTableColumn[];
  count?: number;
  size?: string;
}) {
  const { px, py, head } = SIZE_CONFIG[size] ?? SIZE_CONFIG.md;
  const visibleCols = columns.filter((c) => !c.hide && c.type !== 'actions');

  return (
    <div className="p-4 sm:p-5 space-y-4 animate-pulse">
      {/* Toolbar Skeleton */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="h-9 w-full sm:w-64 rounded-lg bg-muted" />
          <div className="h-9 w-24 rounded-lg bg-muted hidden sm:block" />
        </div>
        <div className="flex items-center gap-2">
          <div className="h-9 w-20 rounded-lg bg-muted" />
          <div className="h-9 w-28 rounded-lg bg-muted" />
        </div>
      </div>

      {/* Table Skeleton */}
      <div className="overflow-hidden rounded-xl border border-border/60">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-muted/50 border-b border-border/60">
              {visibleCols.map((_, i) => (
                <th key={i} className={`${px} ${head}`}>
                  <div className="h-3.5 w-20 rounded bg-muted-foreground/15" />
                </th>
              ))}
              <th className={`${px} ${head} w-24`}>
                <div className="h-3.5 w-12 ml-auto rounded bg-muted-foreground/15" />
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/50">
            {Array.from({ length: count }).map((_, r) => (
              <tr key={r}>
                {visibleCols.map((col, c) => (
                  <td key={c} className={`${px} ${py}`}>
                    {col.type === 'avatar' ? (
                      <div className="h-9 w-9 rounded-full bg-muted" />
                    ) : col.type === 'status' ? (
                      <div className="h-6 w-20 rounded-full bg-muted" />
                    ) : (
                      <div
                        className="h-4 rounded bg-muted"
                        style={{ width: c === 0 ? '55%' : '75%' }}
                      />
                    )}
                  </td>
                ))}
                <td className={`${px} ${py}`}>
                  <div className="flex justify-end gap-1.5">
                    <div className="h-8 w-8 rounded-lg bg-muted" />
                    <div className="h-8 w-8 rounded-lg bg-muted" />
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function TableEmptyState({
  title,
  description,
  icon,
  action,
  hasSearch,
  onClearSearch,
}: {
  title: string;
  description: string;
  icon?: ReactNode;
  action?: ReactNode;
  hasSearch?: boolean;
  onClearSearch?: () => void;
}) {
  return (
    <div className="flex flex-col items-center justify-center py-14 px-4 text-center">
      {icon ?? (
        <div className="relative mb-4">
          <div className="absolute -inset-1.5 rounded-full bg-primary/10 blur-sm" />
          <div className="relative h-14 w-14 rounded-2xl bg-muted/80 border border-border flex items-center justify-center shadow-xs">
            <Users className="h-7 w-7 text-muted-foreground" />
          </div>
        </div>
      )}
      <h3 className="text-base font-semibold text-foreground tracking-tight">
        {title}
      </h3>
      <p className="mt-1.5 text-sm text-muted-foreground max-w-sm leading-relaxed">
        {description}
      </p>
      <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
        {hasSearch && onClearSearch && (
          <Button variant="outline" size="sm" onClick={onClearSearch} className="h-9">
            Clear search
          </Button>
        )}
        {action}
      </div>
    </div>
  );
}

function TableToolbar({
  searchable,
  searchPlaceholder,
  inputValue,
  onInputChange,
  onClearSearch,
  filterable,
  filterLabel,
  filterContent,
  isFilterOpen,
  onToggleFilter,
  refreshable,
  onRefresh,
  isRefreshing,
  exportable,
  onExport,
  addable,
  addLabel,
  onAdd,
  totalRecords,
  showRecordCount,
  recordCountLabel,
  labels,
  customToolbarLeft,
  customToolbarRight,
}: {
  searchable?: boolean;
  searchPlaceholder?: string;
  inputValue: string;
  onInputChange: (v: string) => void;
  onClearSearch: () => void;
  filterable?: boolean;
  filterLabel?: string;
  filterContent?: ReactNode;
  isFilterOpen: boolean;
  onToggleFilter: () => void;
  refreshable?: boolean;
  onRefresh?: () => void;
  isRefreshing?: boolean;
  exportable?: boolean;
  onExport?: () => void;
  addable?: boolean;
  addLabel?: string;
  onAdd?: () => void;
  totalRecords?: number;
  showRecordCount?: boolean;
  recordCountLabel?: string;
  labels: Record<string, string>;
  customToolbarLeft?: ReactNode;
  customToolbarRight?: ReactNode;
}) {
  const hasToolbarItems =
    searchable ||
    filterable ||
    refreshable ||
    exportable ||
    addable ||
    showRecordCount ||
    customToolbarLeft ||
    customToolbarRight;

  if (!hasToolbarItems) return null;

  return (
    <div className="p-4 sm:px-5 sm:py-4 border-b border-border/70 bg-card/50 space-y-3">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        {/* Left Section: Search, Filter Button, Record Badge */}
        <div className="flex flex-wrap items-center gap-2.5 flex-1">
          {customToolbarLeft}

          {searchable && (
            <div className="relative w-full sm:w-64 md:w-72">
              <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder={searchPlaceholder ?? labels.search}
                value={inputValue}
                onChange={(e) => onInputChange(e.target.value)}
                className="pl-9 pr-8 h-9 text-sm bg-background border-border/80 focus-visible:ring-primary/30 rounded-lg"
              />
              {inputValue && (
                <button
                  type="button"
                  onClick={onClearSearch}
                  aria-label="Clear search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          )}

          {filterable && (
            <Button
              type="button"
              variant={isFilterOpen ? 'secondary' : 'outline'}
              size="sm"
              onClick={onToggleFilter}
              className={cn(
                'h-9 text-xs font-medium rounded-lg gap-1.5',
                isFilterOpen && 'border-primary/30 bg-primary/10 text-primary'
              )}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              <span>{filterLabel ?? labels.filter}</span>
            </Button>
          )}

          {showRecordCount && totalRecords != null && (
            <div className="inline-flex items-center gap-1.5 rounded-full bg-muted/80 border border-border/60 px-2.5 py-1 text-xs font-medium text-muted-foreground whitespace-nowrap">
              {recordCountLabel ?? (
                <>
                  <span>{labels.showing}</span>
                  <span className="text-foreground font-semibold tabular-nums">
                    {totalRecords.toLocaleString()}
                  </span>
                  <span>{labels.records}</span>
                </>
              )}
            </div>
          )}
        </div>

        {/* Right Section: Actions */}
        <div className="flex flex-wrap items-center justify-end gap-2">
          {customToolbarRight}

          {refreshable && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onRefresh}
              disabled={isRefreshing}
              className="h-9 text-xs font-medium rounded-lg gap-1.5"
              title={labels.refresh}
            >
              <RefreshCw
                className={cn('h-3.5 w-3.5', isRefreshing && 'animate-spin')}
              />
              <span className="hidden sm:inline">{labels.refresh}</span>
            </Button>
          )}

          {exportable && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onExport}
              className="h-9 text-xs font-medium rounded-lg gap-1.5"
            >
              <Download className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{labels.export}</span>
            </Button>
          )}

          {addable && (
            <Button
              type="button"
              size="sm"
              onClick={onAdd}
              className="h-9 text-xs font-medium rounded-lg gap-1.5 shadow-xs"
            >
              <Plus className="h-4 w-4" />
              <span>{addLabel ?? labels.add}</span>
            </Button>
          )}
        </div>
      </div>

      {/* Collapsible Filter Area */}
      {filterable && filterContent && isFilterOpen && (
        <div className="pt-3 border-t border-border/60 flex flex-wrap items-center gap-3 animate-in fade-in slide-in-from-top-1 duration-150">
          {filterContent}
        </div>
      )}
    </div>
  );
}

function TablePagination({
  currentPage,
  totalPages,
  pageSize,
  pageSizes,
  onPageChange,
  onPageSizeChange,
  totalRecords,
  showPageSizeSelector,
  labels,
}: {
  currentPage: number;
  totalPages: number;
  pageSize: number;
  pageSizes?: number[];
  onPageChange: (page: number) => void;
  onPageSizeChange?: (size: number) => void;
  totalRecords?: number;
  showPageSizeSelector?: boolean;
  labels: Record<string, string>;
}) {
  const pages = useMemo(() => {
    const total = totalPages;
    if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
    const c = currentPage;
    const set = new Set(
      [1, total, c - 1, c, c + 1].filter((p) => p >= 1 && p <= total)
    );
    const arr = Array.from(set).sort((a, b) => a - b);
    const result: (number | '...')[] = [];
    arr.forEach((p, i) => {
      if (i > 0 && p - arr[i - 1] > 1) result.push('...');
      result.push(p);
    });
    return result;
  }, [totalPages, currentPage]);

  const startItem = totalRecords === 0 ? 0 : (currentPage - 1) * pageSize + 1;
  const endItem = Math.min(currentPage * pageSize, totalRecords ?? currentPage * pageSize);

  return (
    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 px-4 py-3.5 sm:px-5 border-t border-border/70 bg-muted/20">
      {/* Left: Range Info */}
      <div className="flex items-center justify-between sm:justify-start gap-4 text-xs text-muted-foreground">
        {totalRecords != null ? (
          <span>
            {labels.showing}{' '}
            <span className="font-semibold text-foreground tabular-nums">
              {startItem}–{endItem}
            </span>{' '}
            {labels.of}{' '}
            <span className="font-semibold text-foreground tabular-nums">
              {totalRecords.toLocaleString()}
            </span>{' '}
            {labels.records}
          </span>
        ) : (
          <span>
            Page <strong className="text-foreground">{currentPage}</strong> of{' '}
            <strong className="text-foreground">{totalPages}</strong>
          </span>
        )}

        {showPageSizeSelector && pageSizes && pageSizes.length > 0 && (
          <div className="flex sm:hidden items-center gap-1.5">
            <span>Rows:</span>
            <Select
              value={String(pageSize)}
              onValueChange={(v) => onPageSizeChange?.(Number(v))}
            >
              <SelectTrigger className="w-[68px] h-8 text-xs px-2">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {pageSizes.map((s) => (
                  <SelectItem key={s} value={String(s)}>
                    {s}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}
      </div>

      {/* Right: Page Controls + Desktop Rows Selector */}
      <div className="flex items-center justify-center sm:justify-end gap-3">
        {showPageSizeSelector && pageSizes && pageSizes.length > 0 && (
          <div className="hidden sm:flex items-center gap-2 text-xs text-muted-foreground">
            <span>Rows per page:</span>
            <Select
              value={String(pageSize)}
              onValueChange={(v) => onPageSizeChange?.(Number(v))}
            >
              <SelectTrigger className="w-[72px] h-8 text-xs px-2.5 bg-background">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {pageSizes.map((s) => (
                  <SelectItem key={s} value={String(s)}>
                    {s}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}

        <div className="flex items-center gap-1">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onPageChange(Math.max(1, currentPage - 1))}
            disabled={currentPage === 1}
            className="h-8 px-2.5 text-xs rounded-lg"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
            <span className="ml-1 hidden md:inline">{labels.previous}</span>
          </Button>

          <div className="flex items-center gap-1">
            {pages.map((p, idx) => {
              if (p === '...') {
                return (
                  <span
                    key={`ellipsis-${idx}`}
                    className="h-8 w-8 flex items-center justify-center text-xs text-muted-foreground select-none"
                  >
                    •••
                  </span>
                );
              }
              const active = p === currentPage;
              return (
                <button
                  type="button"
                  key={p}
                  onClick={() => onPageChange(p)}
                  className={cn(
                    'h-8 min-w-[32px] px-2 flex items-center justify-center rounded-lg text-xs font-medium transition-all tabular-nums',
                    active
                      ? 'bg-primary text-primary-foreground shadow-xs'
                      : 'text-muted-foreground hover:bg-muted hover:text-foreground'
                  )}
                >
                  {p}
                </button>
              );
            })}
          </div>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onPageChange(Math.min(totalPages, currentPage + 1))}
            disabled={currentPage === totalPages || totalPages === 0}
            className="h-8 px-2.5 text-xs rounded-lg"
          >
            <span className="mr-1 hidden md:inline">{labels.next}</span>
            <ChevronRight className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>
    </div>
  );
}

export default function DataTable<T = any>(props: DataTableProps<T>) {
  const {
    columns,
    data: rawData,
    loading = false,
    skeletonRows = 5,
    totalRecords: totalRecordsProp,
    idKey = '_id',
    searchable = false,
    searchPlaceholder,
    debounceMs = 300,
    filterable = false,
    filterLabel,
    filterContent,
    refreshable = false,
    onRefresh,
    exportable = false,
    onExport,
    addable = false,
    addLabel,
    onAdd,
    customToolbarLeft,
    customToolbarRight,
    showRecordCount = true,
    recordCountLabel,
    pagination = true,
    pageSize = 10,
    pageSizes = [5, 10, 25, 50, 100],
    showPageSizeSelector = true,
    sortable = false,
    sortKey: sortKeyProp,
    sortDirection: sortDirectionProp,
    onSortChange,
    selectable = false,
    selectedIds: selectedIdsProp,
    onSelectionChange,
    selectionLabel,
    emptyTitle,
    emptyDescription,
    emptyIcon,
    emptyAction,
    className,
    tableClassName,
    stickyHeader = false,
    striped = false,
    size = 'md',
    mobileCardView = true,
    onRowClick,
    labels: labelsProp,
  } = props;

  const labels = { ...DEFAULT_LABELS, ...labelsProp };

  const [inputValue, setInputValue] = useState('');
  const [searchValue, setSearchValue] = useState('');
  const [isFilterOpen, setIsFilterOpen] = useState(Boolean(filterContent));
  const [internalSortKey, setInternalSortKey] = useState<string | undefined>(
    sortKeyProp
  );
  const [internalSortDirection, setInternalSortDirection] =
    useState<SortDirection>(sortDirectionProp ?? 'asc');
  const [internalSelectedIds, setInternalSelectedIds] = useState<
    (string | number)[]
  >(selectedIdsProp ?? []);
  const [currentPage, setCurrentPage] = useState(1);
  const [currentPageSize, setCurrentPageSize] = useState(pageSize);

  useEffect(() => {
    setInternalSortKey(sortKeyProp);
  }, [sortKeyProp]);

  useEffect(() => {
    if (sortDirectionProp) setInternalSortDirection(sortDirectionProp);
  }, [sortDirectionProp]);

  useEffect(() => {
    if (selectedIdsProp) setInternalSelectedIds(selectedIdsProp);
  }, [selectedIdsProp]);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchValue, internalSortKey, internalSortDirection]);

  const debouncedSearch = useMemo(
    () => debounce((v: string) => setSearchValue(v), debounceMs),
    [debounceMs]
  );

  const handleInputChange = useCallback(
    (v: string) => {
      setInputValue(v);
      debouncedSearch(v);
    },
    [debouncedSearch]
  );

  const handleClearSearch = useCallback(() => {
    setInputValue('');
    setSearchValue('');
  }, []);

  const sortKey = internalSortKey ?? '';
  const sortDirection = internalSortDirection;

  const filteredData = useMemo(
    () => filterRows(rawData, columns, searchValue),
    [rawData, columns, searchValue]
  );

  const sortedData = useMemo(
    () =>
      sortable && sortKey
        ? sortRows(filteredData, sortKey, sortDirection)
        : filteredData,
    [filteredData, sortable, sortKey, sortDirection]
  );

  const visibleData = useMemo(() => {
    if (!pagination) return sortedData;
    const start = (currentPage - 1) * currentPageSize;
    return sortedData.slice(start, start + currentPageSize);
  }, [sortedData, pagination, currentPage, currentPageSize]);

  const totalCount = totalRecordsProp ?? sortedData.length;
  const totalPages = Math.max(1, Math.ceil(totalCount / currentPageSize));

  const handleSort = useCallback(
    (col: DataTableColumn) => {
      if (!col.sortable) return;
      const key = col.sortableKey ?? col.key;
      const nextDir: SortDirection =
        sortKey === key && sortDirection === 'asc' ? 'desc' : 'asc';
      if (onSortChange) {
        onSortChange(key, nextDir);
      } else {
        setInternalSortKey(key);
        setInternalSortDirection(nextDir);
      }
    },
    [sortKey, sortDirection, onSortChange]
  );

  const handleRowSelect = useCallback(
    (id: string | number, checked: boolean) => {
      const next = checked
        ? Array.from(new Set([...internalSelectedIds, id]))
        : internalSelectedIds.filter((i) => i !== id);
      setInternalSelectedIds(next);
      onSelectionChange?.(next);
    },
    [internalSelectedIds, onSelectionChange]
  );

  const handleSelectAll = useCallback(
    (checked: boolean) => {
      const visibleIds = visibleData.map((r, idx) =>
        asId(getValue(r, idKey) || idx)
      );
      const next = checked
        ? Array.from(new Set([...internalSelectedIds, ...visibleIds]))
        : internalSelectedIds.filter((id) => !visibleIds.includes(id));
      setInternalSelectedIds(next);
      onSelectionChange?.(next);
    },
    [visibleData, idKey, internalSelectedIds, onSelectionChange]
  );

  const clearSelection = useCallback(() => {
    setInternalSelectedIds([]);
    onSelectionChange?.([]);
  }, [onSelectionChange]);

  const allVisible =
    visibleData.length > 0 &&
    visibleData.every((r, idx) =>
      internalSelectedIds.includes(asId(getValue(r, idKey) || idx))
    );
  const someVisible =
    !allVisible &&
    visibleData.some((r, idx) =>
      internalSelectedIds.includes(asId(getValue(r, idKey) || idx))
    );

  const { px, py, head } = SIZE_CONFIG[size] ?? SIZE_CONFIG.md;

  if (loading) {
    return (
      <div
        className={cn(
          'rounded-xl border border-border/80 bg-card text-card-foreground shadow-sm overflow-hidden',
          className
        )}
      >
        <TableSkeleton columns={columns} count={skeletonRows} size={size} />
      </div>
    );
  }

  const visibleColumns = columns.filter((c) => !c.hide);
  const dataColumns = visibleColumns.filter((c) => c.type !== 'actions');
  const actionColumns = visibleColumns.filter((c) => c.type === 'actions');
  const hasActionsCol = actionColumns.length > 0;

  // Identify primary, status, avatar, and secondary columns for Mobile Card View
  const avatarCol = dataColumns.find((c) => c.type === 'avatar');
  const statusCol = dataColumns.find((c) => c.type === 'status');
  const primaryCol =
    dataColumns.find((c) => c.type !== 'avatar' && c.type !== 'status') ??
    dataColumns[0];
  const secondaryCols = dataColumns.filter(
    (c) =>
      c !== primaryCol &&
      c !== avatarCol &&
      c !== statusCol &&
      !c.hideOnMobile
  );

  const emptyState = (
    <TableEmptyState
      title={emptyTitle ?? labels.noRecords}
      description={emptyDescription ?? labels.noRecordsDescription}
      icon={emptyIcon}
      action={emptyAction}
      hasSearch={Boolean(inputValue)}
      onClearSearch={handleClearSearch}
    />
  );

  return (
    <div
      className={cn(
        'rounded-xl border border-border/80 bg-card text-card-foreground shadow-sm overflow-hidden transition-all',
        className
      )}
    >
      {/* Top Toolbar */}
      <TableToolbar
        searchable={searchable}
        searchPlaceholder={searchPlaceholder}
        inputValue={inputValue}
        onInputChange={handleInputChange}
        onClearSearch={handleClearSearch}
        filterable={filterable}
        filterLabel={filterLabel}
        filterContent={filterContent}
        isFilterOpen={isFilterOpen}
        onToggleFilter={() => setIsFilterOpen((prev) => !prev)}
        refreshable={refreshable}
        onRefresh={onRefresh}
        exportable={exportable}
        onExport={onExport}
        addable={addable}
        addLabel={addLabel}
        onAdd={onAdd}
        totalRecords={totalCount}
        showRecordCount={showRecordCount}
        recordCountLabel={recordCountLabel}
        labels={labels}
        customToolbarLeft={customToolbarLeft}
        customToolbarRight={customToolbarRight}
      />

      {/* Contextual Selection Banner */}
      {selectable && internalSelectedIds.length > 0 && (
        <div className="flex items-center justify-between px-4 sm:px-5 py-2.5 bg-primary/10 border-b border-primary/20 text-xs sm:text-sm animate-in fade-in duration-150">
          <div className="flex items-center gap-2 font-medium text-primary">
            <span className="inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-primary text-primary-foreground text-[11px] font-bold px-1.5">
              {internalSelectedIds.length}
            </span>
            <span>
              {internalSelectedIds.length === 1 ? 'record' : 'records'} selected
            </span>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={clearSelection}
            className="h-7 px-2.5 text-xs text-primary hover:bg-primary/15 hover:text-primary"
          >
            Clear selection
          </Button>
        </div>
      )}

      {/* MOBILE CARD VIEW (< md) */}
      {mobileCardView && (
        <div className="block md:hidden">
          {visibleData.length === 0 ? (
            emptyState
          ) : (
            <div className="divide-y divide-border/70">
              {visibleData.map((row, rowIndex) => {
                const id = asId(getValue(row, idKey) || rowIndex);
                const isSelected = internalSelectedIds.includes(id);

                return (
                  <div
                    key={id}
                    onClick={
                      onRowClick ? () => onRowClick(row, rowIndex) : undefined
                    }
                    className={cn(
                      'p-4 space-y-3 transition-colors',
                      isSelected ? 'bg-primary/5' : 'bg-card',
                      onRowClick && 'cursor-pointer active:bg-muted/60'
                    )}
                  >
                    {/* Card Header: Checkbox + Avatar + Primary Title + Status */}
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        {selectable && (
                          <div onClick={(e) => e.stopPropagation()}>
                            <Checkbox
                              checked={isSelected}
                              onCheckedChange={(checked) =>
                                handleRowSelect(id, Boolean(checked))
                              }
                              aria-label={`Select ${id}`}
                            />
                          </div>
                        )}
                        {avatarCol && (
                          <AvatarCell
                            value={getValue(
                              row,
                              avatarCol.accessor ?? avatarCol.key
                            )}
                          />
                        )}
                        {primaryCol && (
                          <div className="min-w-0">
                            <div className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                              {primaryCol.header}
                            </div>
                            <div className="text-sm font-semibold text-foreground truncate">
                              {formatCellValue(
                                getValue(
                                  row,
                                  primaryCol.accessor ?? primaryCol.key
                                ),
                                primaryCol,
                                row,
                                rowIndex
                              )}
                            </div>
                          </div>
                        )}
                      </div>

                      {statusCol && (
                        <div className="shrink-0">
                          <StatusCell
                            value={getValue(
                              row,
                              statusCol.accessor ?? statusCol.key
                            )}
                            column={statusCol}
                          />
                        </div>
                      )}
                    </div>

                    {/* Card Body: 2-Column Metadata Grid */}
                    {secondaryCols.length > 0 && (
                      <div className="grid grid-cols-2 gap-x-4 gap-y-2.5 pt-2.5 border-t border-border/50 text-xs">
                        {secondaryCols.map((col) => {
                          const val = getValue(row, col.accessor ?? col.key);
                          return (
                            <div key={col.key} className="min-w-0">
                              <span className="block text-[11px] text-muted-foreground truncate">
                                {col.header}
                              </span>
                              <div className="mt-0.5 font-medium text-foreground truncate">
                                {formatCellValue(val, col, row, rowIndex)}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {/* Card Footer: Row Actions */}
                    {hasActionsCol && (
                      <div
                        onClick={(e) => e.stopPropagation()}
                        className="flex items-center justify-end gap-2 pt-2.5 border-t border-border/50"
                      >
                        {actionColumns.map((col, ai) =>
                          col.render ? (
                            <React.Fragment key={ai}>
                              {col.render('actions', row, rowIndex)}
                            </React.Fragment>
                          ) : null
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* DESKTOP / TABLET DATA TABLE */}
      <div
        className={cn(
          'overflow-x-auto',
          mobileCardView ? 'hidden md:block' : 'block'
        )}
      >
        <table
          className={cn(
            'w-full text-sm border-collapse text-left',
            tableClassName
          )}
        >
          <thead
            className={cn(
              'bg-muted/50 border-b border-border/80',
              stickyHeader && 'sticky top-0 z-20 backdrop-blur-md bg-muted/85'
            )}
          >
            <tr>
              {selectable && (
                <th className={cn(px, head, 'w-11 text-left')}>
                  <Checkbox
                    checked={
                      allVisible ? true : someVisible ? 'indeterminate' : false
                    }
                    onCheckedChange={(checked) =>
                      handleSelectAll(Boolean(checked))
                    }
                    aria-label={selectionLabel ?? labels.selectAll}
                  />
                </th>
              )}

              {dataColumns.map((col) => {
                const widthStyle: React.CSSProperties = {};
                if (col.width)
                  widthStyle.width =
                    typeof col.width === 'number'
                      ? `${col.width}px`
                      : col.width;
                if (col.minWidth)
                  widthStyle.minWidth =
                    typeof col.minWidth === 'number'
                      ? `${col.minWidth}px`
                      : col.minWidth;
                if (col.maxWidth)
                  widthStyle.maxWidth =
                    typeof col.maxWidth === 'number'
                      ? `${col.maxWidth}px`
                      : col.maxWidth;

                const colSortKey = col.sortableKey ?? col.key;
                const isSorted = sortKey === colSortKey;

                return (
                  <th
                    key={col.key}
                    style={widthStyle}
                    onClick={() => col.sortable && handleSort(col)}
                    className={cn(
                      px,
                      head,
                      'text-[11px] font-semibold uppercase tracking-wider text-muted-foreground select-none whitespace-nowrap',
                      col.sortable &&
                        'cursor-pointer hover:text-foreground hover:bg-muted/80 transition-colors',
                      isSorted && 'text-foreground',
                      col.headerClassName
                    )}
                  >
                    <div
                      className={cn(
                        'flex items-center gap-1.5',
                        ALIGN_MAP[col.align ?? 'left']
                      )}
                    >
                      <span>{col.header}</span>
                      {col.sortable && (
                        <span
                          className={cn(
                            'inline-flex items-center justify-center rounded p-0.5 transition-colors',
                            isSorted
                              ? 'text-primary bg-primary/10'
                              : 'text-muted-foreground/50 group-hover:text-muted-foreground'
                          )}
                        >
                          {isSorted ? (
                            sortDirection === 'asc' ? (
                              <ArrowUp className="h-3.5 w-3.5" />
                            ) : (
                              <ArrowDown className="h-3.5 w-3.5" />
                            )
                          ) : (
                            <ArrowUpDown className="h-3.5 w-3.5" />
                          )}
                        </span>
                      )}
                    </div>
                  </th>
                );
              })}

              {hasActionsCol && (
                <th
                  className={cn(
                    px,
                    head,
                    'text-right text-[11px] font-semibold uppercase tracking-wider text-muted-foreground sticky right-0 bg-muted/90 backdrop-blur-xs'
                  )}
                >
                  Actions
                </th>
              )}
            </tr>
          </thead>

          <tbody className="divide-y divide-border/60">
            {visibleData.length === 0 ? (
              <tr>
                <td
                  colSpan={
                    dataColumns.length +
                    (selectable ? 1 : 0) +
                    (hasActionsCol ? 1 : 0)
                  }
                  className="p-0"
                >
                  {emptyState}
                </td>
              </tr>
            ) : (
              visibleData.map((row, rowIndex) => {
                const id = asId(getValue(row, idKey) || rowIndex);
                const isSelected = internalSelectedIds.includes(id);

                return (
                  <tr
                    key={id}
                    onClick={
                      onRowClick ? () => onRowClick(row, rowIndex) : undefined
                    }
                    className={cn(
                      'group transition-colors',
                      isSelected
                        ? 'bg-primary/5 hover:bg-primary/10'
                        : 'hover:bg-muted/40',
                      striped && !isSelected && rowIndex % 2 === 1 && 'bg-muted/25',
                      onRowClick && 'cursor-pointer'
                    )}
                  >
                    {selectable && (
                      <td
                        onClick={(e) => e.stopPropagation()}
                        className={cn(px, py, 'w-11 align-middle')}
                      >
                        <Checkbox
                          checked={isSelected}
                          onCheckedChange={(checked) =>
                            handleRowSelect(id, Boolean(checked))
                          }
                          aria-label={`Select ${id}`}
                        />
                      </td>
                    )}

                    {dataColumns.map((col) => {
                      const value = getValue(row, col.accessor ?? col.key);
                      return (
                        <td
                          key={col.key}
                          className={cn(
                            px,
                            py,
                            'align-middle text-foreground/90',
                            col.align === 'center' && 'text-center',
                            col.align === 'right' && 'text-right',
                            col.cellClassName
                          )}
                        >
                          {col.type === 'status' ? (
                            <StatusCell value={value} column={col} />
                          ) : col.type === 'avatar' ? (
                            <AvatarCell value={value} />
                          ) : col.render ? (
                            col.render(value, row, rowIndex)
                          ) : (
                            <span
                              className={cn(
                                'whitespace-nowrap',
                                (col.type === 'number' ||
                                  col.type === 'currency') &&
                                  'font-medium tabular-nums text-foreground'
                              )}
                            >
                              {formatCellValue(value, col, row, rowIndex)}
                            </span>
                          )}
                        </td>
                      );
                    })}

                    {hasActionsCol && (
                      <td
                        onClick={(e) => e.stopPropagation()}
                        className={cn(
                          px,
                          py,
                          'text-right align-middle sticky right-0 bg-card/95 group-hover:bg-muted/60 backdrop-blur-xs transition-colors'
                        )}
                      >
                        <div className="inline-flex items-center justify-end gap-1">
                          {actionColumns.map((col, ai) =>
                            col.render ? (
                              <React.Fragment key={ai}>
                                {col.render('actions', row, rowIndex)}
                              </React.Fragment>
                            ) : null
                          )}
                        </div>
                      </td>
                    )}
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination Footer */}
      {pagination && visibleData.length > 0 && (
        <TablePagination
          currentPage={currentPage}
          totalPages={totalPages}
          pageSize={currentPageSize}
          pageSizes={pageSizes}
          onPageChange={(page) => setCurrentPage(page)}
          onPageSizeChange={(sz) => {
            setCurrentPageSize(sz);
            setCurrentPage(1);
          }}
          totalRecords={totalCount}
          showPageSizeSelector={showPageSizeSelector}
          labels={labels}
        />
      )}
    </div>
  );
}