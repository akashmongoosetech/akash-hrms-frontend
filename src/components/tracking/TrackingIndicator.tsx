import React from 'react';
import useLiveTracking from '../../hooks/useLiveTracking';

/**
 * Compact always-visible badge showing the live tracking state.
 *
 * Rendered by Layout on every authenticated page so an employee can tell at a
 * glance whether their location is being shared (and under which condition)
 * without opening the tracking page.
 */
const TrackingIndicator: React.FC = () => {
  const { watching, loginActive, attendanceActive, permission, queued, online, lastSentAt } =
    useLiveTracking();

  if (!loginActive && !attendanceActive && !watching) return null;

  const denied = permission === 'denied' || permission === 'unsupported';
  const staleMs = lastSentAt ? Date.now() - lastSentAt : null;

  let tone = 'bg-emerald-100 text-emerald-800 border-emerald-200';
  let label = 'Location sharing on';
  let dot = 'bg-emerald-500 animate-pulse';

  if (denied) {
    tone = 'bg-red-100 text-red-800 border-red-200';
    label = 'Location blocked';
    dot = 'bg-red-500';
  } else if (!online || queued > 0) {
    tone = 'bg-amber-100 text-amber-800 border-amber-200';
    label = queued > 0 ? `Offline — ${queued} queued` : 'Offline';
    dot = 'bg-amber-500';
  } else if (!watching) {
    tone = 'bg-slate-100 text-slate-600 border-slate-200';
    label = 'Location paused';
    dot = 'bg-slate-400';
  } else if (staleMs !== null && staleMs > 120000) {
    tone = 'bg-amber-100 text-amber-800 border-amber-200';
    label = 'Location stale';
    dot = 'bg-amber-500';
  }

  const conditions = [
    loginActive ? 'Login' : null,
    attendanceActive ? 'Attendance' : null,
  ].filter(Boolean);

  return (
    <div
      data-testid="tracking-indicator"
      title={
        conditions.length > 0
          ? `Tracking: ${conditions.join(' + ')}${queued > 0 ? ` · ${queued} fix(es) queued` : ''}`
          : 'Tracking'
      }
      className={`flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${tone}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${dot}`} />
      <span>{label}</span>
      {conditions.length > 0 && (
        <span className="hidden sm:inline opacity-70">· {conditions.join('+')}</span>
      )}
    </div>
  );
};

export default TrackingIndicator;
