import React from 'react';
import { X, Copy, Calendar, Clock, Users, Video, Trash2, Edit2, ExternalLink, CheckCircle, XCircle, AlertCircle, Clock as ClockIcon } from 'lucide-react';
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
    const ok = await copyText(meeting.joinUrl);
    toast({
      title: ok ? 'Copied' : 'Copy failed',
      description: ok ? 'Meeting link copied to clipboard' : 'Unable to copy the meeting link automatically',
      variant: ok ? undefined : 'destructive',
    });
    if (ok) onCopyLink?.();
  };

  const canJoin = ['live', 'waiting', 'scheduled'].includes(meeting.status);

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-2 bg-blue-50 text-blue-600 rounded-lg px-3 py-1">
                {type.icon}
                <span className="text-sm font-medium">{type.label}</span>
              </div>
              <div>
                <h3 className="text-lg font-semibold text-slate-900">{meeting.title}</h3>
                <Badge variant={status.variant} className="gap-1">
                  {status.icon}
                  {status.label}
                </Badge>
              </div>
            </div>
            <Button variant="ghost" size="icon" onClick={onClose}>
              <X className="h-4 w-4" />
            </Button>
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4 py-4">
          {meeting.description && (
            <div className="p-4 bg-slate-50 rounded-lg">
              <p className="text-sm text-slate-600">{meeting.description}</p>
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
              onCopy={async () => { await copyText(meeting.meetingId); }}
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
            <h4 className="font-medium text-slate-900 mb-3">Join Link</h4>
            <div className="flex gap-2">
              <Input
                value={meeting.joinUrl}
                readOnly
                className="flex-1 bg-slate-50 font-mono text-sm"
              />
              <Button variant="outline" onClick={handleCopy}>
                <Copy className="h-4 w-4 mr-2" />
                Copy
              </Button>
            </div>
            <p className="text-xs text-slate-500 mt-1">
              Share this link with anyone to invite them to the meeting
            </p>
          </div>
        </div>

        <DialogFooter className="flex flex-col sm:flex-row gap-2 w-full">
          {canJoin && (
            <Button onClick={() => { onJoin?.(); onClose(); }} className="flex-1 sm:flex-none">
              <Video className="h-4 w-4 mr-2" />
              {meeting.status === 'live' ? 'Join Now' : meeting.status === 'waiting' ? 'Join Waiting Room' : 'Join Meeting'}
            </Button>
          )}
          <Button variant="outline" onClick={handleCopy} className="flex-1 sm:flex-none">
            <Copy className="h-4 w-4 mr-2" />
            Copy Link
          </Button>
          {(meeting.isHost || meeting.isCohost) && (
            <>
              {onEdit && (
                <Button variant="outline" onClick={() => { onEdit?.(); onClose(); }} className="flex-1 sm:flex-none">
                  <Edit2 className="h-4 w-4 mr-2" />
                  Edit
                </Button>
              )}
              {onDelete && (
                <Button variant="destructive" onClick={() => { onDelete?.(); onClose(); }} className="flex-1 sm:flex-none">
                  <Trash2 className="h-4 w-4 mr-2" />
                  Delete
                </Button>
              )}
            </>
          )}
          <Button variant="ghost" onClick={onClose} className="flex-1 sm:flex-none">
            Close
          </Button>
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
  <div className="p-3 bg-slate-50 rounded-lg">
    <div className="flex items-center gap-2 text-slate-400 mb-1">
      <Icon className="h-4 w-4" />
      <span className="text-xs font-medium uppercase tracking-wide">{label}</span>
    </div>
    <div className="flex items-center gap-2">
      {avatar && (
        <Avatar className="h-8 w-8">
          <AvatarImage src={avatar} alt="" />
          <AvatarFallback>{value.charAt(0).toUpperCase()}</AvatarFallback>
        </Avatar>
      )}
      <span className="text-sm font-medium text-slate-900 truncate flex-1">{value}</span>
      {copyable && onCopy && (
        <Button variant="ghost" size="icon" onClick={onCopy} className="h-6 w-6">
          <Copy className="h-3 w-3" />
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