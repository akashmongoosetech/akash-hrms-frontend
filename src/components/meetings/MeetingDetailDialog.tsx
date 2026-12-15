import React from 'react';
import { Copy, Calendar, Clock, Users, Video, Trash2, Edit2, CheckCircle, XCircle, AlertCircle, Clock as ClockIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Separator } from '@/components/ui/separator';
import { format, parseISO } from 'date-fns';
import { useToast } from '../../hooks/use-toast';
import { Input } from '@/components/ui/input';

const formatDuration = (seconds: number) => {
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  if (hrs > 0) return `${hrs}h ${mins}m`;
  return `${mins}m`;
};

interface MeetingDetailDialogProps {
  isOpen: boolean;
  onClose: () => void;
  meeting: {
    _id: string;
    meetingId: string;
    title: string;
    description: string;
    meetingType: string;
    scheduledAt: string | null;
    duration: number;
    timeZone: string;
    status: string;
    settings: any;
    joinUrl: string;
    hostName: string;
    hostPhoto: string | null;
    participantCount: number;
    createdAt: string;
    isHost: boolean;
    isCohost: boolean;
  } | null;
  onEdit?: () => void;
  onDelete?: () => void;
  onCopyLink?: () => void;
  onJoin?: () => void;
}

const statusConfig: Record<string, { label: string; variant: 'default' | 'secondary' | 'destructive' | 'outline' | 'success'; icon: React.ReactNode }> = {
  scheduled: { label: 'Scheduled', variant: 'default', icon: <ClockIcon className="h-3 w-3" /> },
  waiting: { label: 'Waiting', variant: 'secondary', icon: <ClockIcon className="h-3 w-3" /> },
  live: { label: 'Live', variant: 'success', icon: <Video className="h-3 w-3" /> },
  ended: { label: 'Ended', variant: 'secondary', icon: <CheckCircle className="h-3 w-3" /> },
  cancelled: { label: 'Cancelled', variant: 'destructive', icon: <XCircle className="h-3 w-3" /> },
  expired: { label: 'Expired', variant: 'destructive', icon: <AlertCircle className="h-3 w-3" /> },
};

const typeConfig: Record<string, { label: string; icon: React.ReactNode }> = {
  instant: { label: 'Instant', icon: <Video className="h-3 w-3" /> },
  scheduled: { label: 'Scheduled', icon: <Calendar className="h-3 w-3" /> },
  personal: { label: 'Personal', icon: <Users className="h-3 w-3" /> },
};

export const MeetingDetailDialog: React.FC<MeetingDetailDialogProps> = ({
  isOpen,
  onClose,
  meeting,
  onEdit,
  onDelete,
  onCopyLink,
  onJoin,
}) => {
  const { toast } = useToast();

  if (!meeting) return null;

  const status = statusConfig[meeting.status] || { label: meeting.status, variant: 'default', icon: null };
  const type = typeConfig[meeting.meetingType] || { label: meeting.meetingType, icon: null };

  const copyText = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      let ok = false;
      try { ok = document.execCommand('copy'); } catch { ok = false; }
      ta.remove();
      return ok;
    }
  };

  const handleCopy = async () => {
    // Single copy + single toast (the parent's onCopyLink also copies/toasts,
    // so it is intentionally not invoked here to avoid duplicate feedback).
    const ok = await copyText(meeting.joinUrl);
    toast({
      title: ok ? 'Copied' : 'Copy failed',
      description: ok ? 'Meeting link copied to clipboard' : 'Unable to copy the meeting link automatically',
      variant: ok ? undefined : 'destructive',
    });
  };

  const handleCopyId = async () => {
    const ok = await copyText(meeting.meetingId);
    toast({
      title: ok ? 'Copied' : 'Copy failed',
      description: ok ? 'Meeting ID copied to clipboard' : 'Unable to copy the meeting ID automatically',
      variant: ok ? undefined : 'destructive',
    });
  };

  const canJoin = ['live', 'waiting', 'scheduled'].includes(meeting.status);

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-[calc(100vw-2rem)] sm:max-w-2xl max-h-[90dvh] overflow-y-auto rounded-[24px]">
        <DialogHeader>
          <DialogTitle>
            <span className="flex flex-wrap items-center gap-2 sm:gap-3 pr-10">
              <span className="flex items-center gap-1.5 bg-meet-blue/10 text-meet-blue rounded-full px-2.5 py-1 shrink-0">
                {type.icon}
                <span className="text-xs font-medium">{type.label}</span>
              </span>
              <span className="text-lg font-medium text-meet-ink truncate min-w-0 flex-1" title={meeting.title}>{meeting.title}</span>
              <Badge variant={status.variant} className="gap-1 shrink-0">
                {status.icon}
                {status.label}
              </Badge>
            </span>
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4 py-2">
          {meeting.description && (
            <div className="p-4 bg-meet-lightbg rounded-2xl">
              <p className="text-sm text-meet-mutedtext break-words">{meeting.description}</p>
            </div>
          )}

          <Separator />

          {/* Meeting Details Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <DetailItem
              label="Meeting ID"
              value={meeting.meetingId}
              icon={Video}
              copyable
              onCopy={() => void handleCopyId()}
            />
            <DetailItem
              label="Host"
              value={meeting.hostName}
              icon={Users}
              avatar={meeting.hostPhoto}
            />
            {meeting.scheduledAt && (
              <DetailItem
                label="Date"
                value={format(parseISO(meeting.scheduledAt), 'MMMM d, yyyy')}
                icon={Calendar}
              />
            )}
            {meeting.scheduledAt && (
              <DetailItem
                label="Time"
                value={`${format(parseISO(meeting.scheduledAt), 'h:mm a')} (${meeting.timeZone})`}
                icon={Clock}
              />
            )}
            {meeting.duration > 0 && (
              <DetailItem
                label="Duration"
                value={formatDuration(meeting.duration)}
                icon={ClockIcon}
              />
            )}
            <DetailItem
              label="Participants"
              value={`${meeting.participantCount} joined`}
              icon={Users}
            />
            <DetailItem
              label="Created"
              value={format(parseISO(meeting.createdAt), 'MMM d, yyyy h:mm a')}
              icon={Calendar}
            />
          </div>

          <Separator />

          {/* Settings */}
          <div>
            <h4 className="font-medium text-slate-900 mb-3">Meeting Settings</h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              <SettingRow label="Guest Access" value={meeting.settings?.allowGuests ? 'Enabled' : 'Disabled'} />
              <SettingRow label="Waiting Room" value={meeting.settings?.waitingRoom ? 'Enabled' : 'Disabled'} />
              <SettingRow label="Chat" value={meeting.settings?.allowChat ? 'Enabled' : 'Disabled'} />
              <SettingRow label="Screen Share" value={meeting.settings?.allowScreenShare ? 'Enabled' : 'Disabled'} />
              <SettingRow label="Self Unmute" value={meeting.settings?.allowSelfUnmute ? 'Allowed' : 'Not Allowed'} />
              <SettingRow label="Camera" value={meeting.settings?.allowCameraPublish ? 'Allowed' : 'Not Allowed'} />
              <SettingRow label="Mute on Entry" value={meeting.settings?.muteOnEntry ? 'Yes' : 'No'} />
              <SettingRow label="Video on Entry" value={meeting.settings?.videoOnEntry ? 'Yes' : 'No'} />
              <SettingRow label="Meeting Locked" value={meeting.settings?.lockMeeting ? 'Yes' : 'No'} />
              <SettingRow label="Max Participants" value={meeting.settings?.maxParticipants?.toString() || '100'} />
            </div>
          </div>

          <Separator />

          {/* Join Link */}
          <div>
            <h4 className="font-medium text-meet-ink mb-3">Join link</h4>
            <div className="flex gap-2">
              <Input
                value={meeting.joinUrl}
                readOnly
                aria-label="Meeting join link"
                className="flex-1 min-w-0 bg-meet-lightbg font-mono text-sm min-h-11"
              />
              <Button type="button" variant="outline" className="min-h-11 rounded-full px-4 shrink-0 border-meet-divider" onClick={handleCopy}>
                <Copy className="h-4 w-4 mr-2" aria-hidden />
                Copy
              </Button>
            </div>
            <p className="text-xs text-meet-mutedtext mt-1.5">
              Share this link with anyone to invite them to the meeting.
            </p>
          </div>
        </div>

        <DialogFooter className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 w-full">
          <Button type="button" variant="ghost" onClick={onClose} className="min-h-11 rounded-full px-5 flex-1 sm:flex-none">
            Close
          </Button>
          {(meeting.isHost || meeting.isCohost) && onEdit && (
            <Button type="button" variant="outline" className="min-h-11 rounded-full px-5 flex-1 sm:flex-none border-meet-divider" onClick={() => { onEdit?.(); onClose(); }}>
              <Edit2 className="h-4 w-4 mr-2" aria-hidden />
              Edit
            </Button>
          )}
          {(meeting.isHost || meeting.isCohost) && onDelete && (
            <Button type="button" variant="destructive" className="min-h-11 rounded-full px-5 flex-1 sm:flex-none" onClick={() => { onDelete?.(); onClose(); }}>
              <Trash2 className="h-4 w-4 mr-2" aria-hidden />
              Delete
            </Button>
          )}
          <Button type="button" variant="outline" className="min-h-11 rounded-full px-5 flex-1 sm:flex-none border-meet-divider" onClick={handleCopy}>
            <Copy className="h-4 w-4 mr-2" aria-hidden />
            Copy link
          </Button>
          {canJoin && (
            <Button type="button" className="min-h-11 rounded-full px-5 flex-1 sm:flex-none bg-meet-blue hover:bg-meet-blue-hover" onClick={() => { onJoin?.(); onClose(); }}>
              <Video className="h-4 w-4 mr-2" aria-hidden />
              {meeting.status === 'live' ? 'Join now' : meeting.status === 'waiting' ? 'Join waiting room' : 'Join meeting'}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

interface DetailItemProps {
  label: string;
  value: string;
  icon: React.ComponentType<{ className?: string }>;
  copyable?: boolean;
  onCopy?: () => void;
  avatar?: string | null;
}

const DetailItem: React.FC<DetailItemProps> = ({ label, value, icon: Icon, copyable, onCopy, avatar }) => (
  <div className="p-3 bg-meet-lightbg rounded-xl min-w-0">
    <div className="flex items-center gap-2 text-meet-mutedtext mb-1">
      <Icon className="h-4 w-4 shrink-0" aria-hidden />
      <span className="text-xs font-medium uppercase tracking-wide">{label}</span>
    </div>
    <div className="flex items-center gap-2 min-w-0">
      {avatar && (
        <Avatar className="h-8 w-8 shrink-0">
          <AvatarImage src={avatar} alt={value} />
          <AvatarFallback className="bg-meet-tile text-white text-xs">{value.charAt(0).toUpperCase()}</AvatarFallback>
        </Avatar>
      )}
      <span className="text-sm font-medium text-meet-ink truncate flex-1 min-w-0" title={value}>{value}</span>
      {copyable && onCopy && (
        <Button type="button" variant="ghost" size="icon" onClick={onCopy} className="min-h-11 min-w-11 rounded-full shrink-0" aria-label={`Copy ${label}`} title={`Copy ${label}`}>
          <Copy className="h-4 w-4" />
        </Button>
      )}
    </div>
  </div>
);

interface SettingRowProps {
  label: string;
  value: string;
}

const SettingRow: React.FC<SettingRowProps> = ({ label, value }) => (
  <div className="flex justify-between py-1">
    <span className="text-slate-500">{label}</span>
    <span className="font-medium text-slate-900">{value}</span>
  </div>
);