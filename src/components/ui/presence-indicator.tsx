import * as React from 'react';

export type PresenceStatus = 'online' | 'offline' | 'away' | 'busy' | 'dnd';

interface PresenceIndicatorProps {
  status: PresenceStatus;
  lastSeen?: string | null;
  size?: 'sm' | 'md';
  showLabel?: boolean;
  showLastSeen?: boolean;
  className?: string;
}

const statusConfig: Record<PresenceStatus, { bg: string; label: string }> = {
  online: { bg: 'var(--primary)', label: 'Online' },
  offline: { bg: 'var(--muted)', label: 'Offline' },
  away: { bg: 'var(--accent)', label: 'Away' },
  busy: { bg: 'var(--destructive)', label: 'Busy' },
  dnd: { bg: 'var(--destructive)', label: 'Do Not Disturb' },
};

const relativeTime = (iso: string | null) => {
  if (!iso) return null;
  const date = new Date(iso);
  const now = new Date();
  const diff = Math.max(0, now.getTime() - date.getTime());
  const seconds = Math.floor(diff / 1000);
  if (seconds < 60) return 'just now';
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes} minute${minutes > 1 ? 's' : ''} ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} hour${hours > 1 ? 's' : ''} ago`;
  const days = Math.floor(hours / 24);
  return `${days} day${days > 1 ? 's' : ''} ago`;
};

export const PresenceIndicator: React.FC<PresenceIndicatorProps> = ({
  status = 'offline',
  lastSeen,
  size = 'sm',
  showLabel = true,
  showLastSeen = true,
  className,
}) => {
  const config = statusConfig[status] || statusConfig.offline;
  const dotSize = size === 'sm' ? 'h-2 w-2' : 'h-3 w-3';

  return (
    <span
      className={className}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: showLabel || showLastSeen ? 6 : 0,
      }}
    >
      <span
        style={{
          display: 'inline-block',
          width: size === 'sm' ? 8 : 12,
          height: size === 'sm' ? 8 : 12,
          borderRadius: '9999px',
          backgroundColor: config.bg,
          boxShadow: `0 0 0 2px ${config.bg}`,
        }}
      />
      {showLabel && (
        <span
          style={{
            fontSize: size === 'sm' ? '0.7rem' : '0.75rem',
            fontWeight: 500,
            color: status === 'offline' ? 'var(--muted-foreground)' : 'var(--foreground)',
          }}
        >
          {config.label}
        </span>
      )}
      {showLastSeen && lastSeen && status !== 'online' && (
        <span
          style={{
            fontSize: '0.65rem',
            color: 'var(--muted-foreground)',
          }}
        >
          {`Last seen ${relativeTime(lastSeen)}`}
        </span>
      )}
    </span>
  );
};

PresenceIndicator.displayName = 'PresenceIndicator';
