import React, { useState } from 'react';
import { Mic, MicOff, Video, VideoOff, Monitor, Crown, Shield, UserPlus, MoreHorizontal, Search, Loader2, X, Check, ChevronDown, Hand } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
  DropdownMenuLabel,
} from '@/components/ui/dropdown-menu';
import { Separator } from '@/components/ui/separator';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { useToast } from '../../hooks/use-toast';

interface Participant {
  participantId: string;
  userId: string | null;
  guestName: string | null;
  participantType: 'host' | 'cohost' | 'participant' | 'guest';
  displayName: string;
  photo: string | null;
  microphoneState: boolean;
  cameraState: boolean;
  screenShareState: boolean;
  raisedHand?: boolean;
  connectionState: string;
  settings: any;
  isLocal?: boolean;
}

interface ParticipantsPanelProps {
  participants: Participant[];
  waitingParticipants?: Participant[];
  localParticipantId: string | undefined;
  localParticipantType: string | undefined;
  onModerate: (participantId: string, action: string) => void;
  onTransferHost: (participantId: string) => void;
  onManageCohost: (participantId: string, action: 'promote' | 'demote') => void;
  onAdmit?: (participantId: string) => void;
  onReject?: (participantId: string) => void;
  onAdmitAll?: () => void;
  onMuteAll?: () => void;
  joinUrl?: string;
}

export const ParticipantsPanel: React.FC<ParticipantsPanelProps> = ({
  participants,
  waitingParticipants = [],
  localParticipantId,
  localParticipantType,
  onModerate,
  onTransferHost,
  onManageCohost,
  onAdmit,
  onReject,
  onAdmitAll,
  onMuteAll,
  joinUrl,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [inviteDialogOpen, setInviteDialogOpen] = useState(false);
  const { toast } = useToast();

  const filteredParticipants = participants.filter(p =>
    p.displayName.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const canModerate = ['host', 'cohost'].includes(localParticipantType || '');
  const isHost = localParticipantType === 'host';


  return (
    <div className="flex flex-col h-full bg-meet-surface text-white">
      <div className="p-3 border-b border-meet-divider flex items-center justify-between">
        <div className="flex items-center gap-2">
          <h3 className="font-medium text-white text-base">Participants</h3>
          <Badge variant="outline" className="text-xs border-meet-divider text-meet-subtext">
            {participants.length}
          </Badge>
        </div>
        <div className="flex items-center gap-1">
          {isHost && (
            <Button variant="ghost" size="icon" className="min-h-11 min-w-11 rounded-full text-meet-subtext hover:text-white hover:bg-meet-elevated" onClick={() => onMuteAll?.()} title="Mute all participants" aria-label="Mute all participants">
              <MicOff className="h-5 w-5" />
            </Button>
          )}
          {canModerate && (
            <Button variant="ghost" size="icon" className="min-h-11 min-w-11 rounded-full text-meet-subtext hover:text-white hover:bg-meet-elevated" onClick={() => setInviteDialogOpen(true)} title="Invite others" aria-label="Invite others">
              <UserPlus className="h-5 w-5" />
            </Button>
          )}
        </div>
      </div>

      <div className="px-3 pb-3 pt-3">
        <input
          type="text"
          placeholder="Search participants..."
          aria-label="Search participants"
          value={searchQuery}
          onChange={e => setSearchQuery(e.target.value)}
          className="w-full min-h-11 px-3 py-2 bg-meet-elevated border border-meet-divider rounded-full text-white placeholder-meet-subtext text-sm focus:outline-none focus:ring-2 focus:ring-meet-blue"
        />
      </div>

      {canModerate && waitingParticipants.length > 0 && (
        <div className="px-3 pb-2">
          <div className="flex items-center justify-between gap-2 mb-2">
            <p className="text-xs font-semibold uppercase tracking-wide text-meet-yellow" role="status">
              Waiting to join ({waitingParticipants.length})
            </p>
            <Button size="sm" variant="outline" className="min-h-11 px-3 text-xs border-meet-divider text-white hover:bg-meet-elevated rounded-full shrink-0" onClick={() => onAdmitAll?.()}>
              Admit all
            </Button>
          </div>
          <div className="space-y-2">
            {waitingParticipants.map(waiter => (
              <div key={waiter.participantId} className="flex flex-wrap items-center gap-2 p-2.5 rounded-xl bg-meet-yellow/10 border border-meet-yellow/30">
                <Avatar className="h-9 w-9 shrink-0">
                  <AvatarFallback className="bg-meet-tile text-white text-xs font-medium">
                    {(waiter.displayName || '?').charAt(0).toUpperCase()}
                  </AvatarFallback>
                </Avatar>
                <span className="flex-1 min-w-[7rem] truncate text-sm text-white" title={waiter.displayName}>{waiter.displayName}</span>
                <Button size="sm" className="min-h-11 px-3 rounded-full bg-meet-blue hover:bg-meet-blue-hover" onClick={() => onAdmit?.(waiter.participantId)} aria-label={`Admit ${waiter.displayName}`}>
                  <Check className="h-4 w-4 mr-1" /> Admit
                </Button>
                <Button size="sm" variant="destructive" className="min-h-11 px-3 rounded-full bg-meet-red hover:bg-meet-red" onClick={() => onReject?.(waiter.participantId)} aria-label={`Reject ${waiter.displayName}`}>
                  <X className="h-4 w-4 mr-1" /> Reject
                </Button>
              </div>
            ))}
          </div>
          <Separator className="mt-3 bg-meet-divider" />
        </div>
      )}

      <ScrollArea className="flex-1 overflow-y-auto p-3 space-y-2">
        {filteredParticipants.length === 0 && (
          <div className="py-10 px-4 text-center" role="status">
            <p className="text-sm font-medium text-white">No participants found</p>
            <p className="text-xs text-meet-subtext mt-1">
              {searchQuery ? 'Try a different search.' : 'People in the meeting will appear here.'}
            </p>
          </div>
        )}
        {filteredParticipants.map(participant => (
          <ParticipantRow
            key={participant.participantId}
            participant={participant}
            isLocal={participant.participantId === localParticipantId}
            canModerate={canModerate}
            isHost={isHost}
            onModerate={onModerate}
            onTransferHost={onTransferHost}
            onManageCohost={onManageCohost}
          />
        ))}
      </ScrollArea>

      <InviteDialog
        isOpen={inviteDialogOpen}
        onClose={() => setInviteDialogOpen(false)}
        joinUrl={joinUrl}
        toast={toast}
      />
    </div>
  );
};

const ParticipantRow: React.FC<{
  participant: Participant;
  isLocal: boolean;
  canModerate: boolean;
  isHost: boolean;
  onModerate: (participantId: string, action: string) => void;
  onTransferHost: (participantId: string) => void;
  onManageCohost: (participantId: string, action: 'promote' | 'demote') => void;
}> = ({
  participant,
  isLocal,
  canModerate,
  isHost,
  onModerate,
  onTransferHost,
  onManageCohost,
}) => {
  const [confirmRemove, setConfirmRemove] = useState(false);

  const actions = getParticipantActions(
    participant,
    canModerate,
    isHost,
    isLocal ? participant.participantId : undefined,
    onModerate,
    onTransferHost,
    onManageCohost,
    () => setConfirmRemove(true)
  );
  const moderationActions = actions.filter(a => !a.disabled && a.label);

  return (
    <div className={`rounded-xl transition-colors ${isLocal ? 'bg-meet-blue/15' : 'hover:bg-meet-elevated'}`}>
    <div className="flex items-center gap-3 p-2">
      <Avatar className="h-10 w-10 shrink-0">
        {participant.photo ? (
          <AvatarImage src={participant.photo} alt={participant.displayName} />
        ) : (
          <AvatarFallback className="bg-meet-tile text-white font-medium">
            {(participant.displayName || '?').charAt(0).toUpperCase()}
          </AvatarFallback>
        )}
      </Avatar>

      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <p className="font-medium text-white text-sm truncate" title={participant.displayName}>{participant.displayName}</p>
          {participant.participantType === 'host' && (
            <Crown className="h-4 w-4 text-meet-yellow shrink-0" aria-label="Host" />
          )}
          {participant.participantType === 'cohost' && (
            <Shield className="h-4 w-4 text-meet-subtext shrink-0" aria-label="Co-host" />
          )}
          {participant.participantType === 'guest' && (
            <Badge variant="secondary" className="text-[11px] bg-meet-tile text-white shrink-0">Guest</Badge>
          )}
          {isLocal && (
            <Badge variant="outline" className="text-[11px] border-meet-divider text-meet-subtext shrink-0">You</Badge>
          )}
        </div>
        <div className="flex items-center gap-2 text-xs text-meet-subtext mt-0.5" aria-label={`Microphone ${participant.microphoneState ? 'on' : 'muted'}, camera ${participant.cameraState ? 'on' : 'off'}${participant.screenShareState ? ', presenting' : ''}${participant.raisedHand ? ', hand raised' : ''}`}>
          {participant.microphoneState ? <Mic className="h-3.5 w-3.5 text-meet-green" /> : <MicOff className="h-3.5 w-3.5 text-meet-red" />}
          {participant.cameraState ? <Video className="h-3.5 w-3.5 text-meet-green" /> : <VideoOff className="h-3.5 w-3.5 text-meet-subtext" />}
          {participant.screenShareState && <Monitor className="h-3.5 w-3.5 text-meet-blue" />}
          {participant.raisedHand && <span className="inline-flex items-center gap-1 text-meet-yellow"><Hand className="h-3.5 w-3.5" /> Hand raised</span>}
        </div>
      </div>

      {canModerate && moderationActions.length > 0 && (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" className="min-h-11 min-w-11 rounded-full text-meet-subtext hover:text-white hover:bg-meet-tile shrink-0" aria-label={`More actions for ${participant.displayName}`}>
              <MoreHorizontal className="h-5 w-5" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="bg-meet-surface border-meet-divider min-w-[200px]">
            <DropdownMenuLabel className="text-meet-subtext">{participant.displayName}</DropdownMenuLabel>
            <DropdownMenuSeparator className="bg-meet-divider" />
            {moderationActions.map((action, index) => (
              <DropdownMenuItem
                key={index}
                onClick={action.action}
                disabled={action.disabled}
                className={action.variant === 'destructive' ? 'text-meet-red focus:bg-meet-elevated min-h-11' : 'text-white focus:bg-meet-elevated min-h-11'}
              >
                {action.label}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      )}
    </div>
    {confirmRemove && (
      <div className="mx-2 mb-2 rounded-lg bg-meet-elevated border border-meet-divider p-3" role="alertdialog" aria-label={`Remove ${participant.displayName}`}>
        <p className="text-sm text-white">Remove {participant.displayName} from the meeting?</p>
        <div className="flex gap-2 mt-2.5">
          <Button size="sm" variant="destructive" className="min-h-11 px-4 rounded-full bg-meet-red hover:bg-meet-red flex-1" onClick={() => { setConfirmRemove(false); onModerate(participant.participantId, 'remove'); }}>
            Remove
          </Button>
          <Button size="sm" variant="ghost" className="min-h-11 px-4 rounded-full text-white hover:bg-meet-tile flex-1" onClick={() => setConfirmRemove(false)}>
            Cancel
          </Button>
        </div>
      </div>
    )}
    </div>
  );
};

function getParticipantActions(participant: Participant, canModerate: boolean, isHost: boolean, localParticipantId: string | undefined, onModerate: Function, onTransferHost: Function, onManageCohost: Function, onRequestRemove?: () => void) {
  const actions: Array<{ label: string; action: () => void; disabled?: boolean; variant?: 'default' | 'destructive' }> = [];

  if (participant.participantId === localParticipantId) {
    return actions;
  }

  if (canModerate) {
    actions.push({
      label: participant.microphoneState ? 'Mute' : 'Unmute',
      action: () => onModerate(participant.participantId, participant.microphoneState ? 'mute' : 'unmute'),
      disabled: participant.participantType === 'host' && !isHost,
    });

    actions.push({
      label: participant.cameraState ? 'Disable Camera' : 'Enable Camera',
      action: () => onModerate(participant.participantId, participant.cameraState ? 'disable_camera' : 'enable_camera'),
      disabled: participant.participantType === 'host' && !isHost,
    });

    if (participant.participantType === 'participant' || participant.participantType === 'guest') {
      if (isHost) {
        actions.push({
          label: 'Make Co-host',
          action: () => onManageCohost(participant.participantId, 'promote'),
        });
      }
    } else if (participant.participantType === 'cohost') {
      if (isHost) {
        actions.push({
          label: 'Remove Co-host',
          action: () => onManageCohost(participant.participantId, 'demote'),
        });
        actions.push({
          label: 'Make Host',
          action: () => onTransferHost(participant.participantId),
          variant: 'destructive',
        });
      }
    }

    actions.push({
      label: 'Remove from meeting',
      action: () => {
        // Confirmation is rendered inline in the row (see ParticipantRow).
        if (onRequestRemove) onRequestRemove();
        else onModerate(participant.participantId, 'remove');
      },
      variant: 'destructive',
      disabled: participant.participantType === 'host',
    });
  }

  return actions;
}

const InviteDialog: React.FC<{
  isOpen: boolean;
  onClose: () => void;
  joinUrl?: string;
  toast: (args: any) => void;
}> = ({ isOpen, onClose, joinUrl, toast }) => {
  const handleCopy = async () => {
    if (!joinUrl) return;
    try {
      await navigator.clipboard.writeText(joinUrl);
      toast({ title: 'Link copied', description: 'Share this link to invite others to the meeting' });
    } catch {
      toast({ title: 'Copy failed', description: 'Unable to copy automatically — select and copy the link manually.', variant: 'destructive' });
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Invite to Meeting</DialogTitle>
          <DialogDescription>Share this link with anyone you want to invite. Guests can join without an HRMS account when guest access is enabled.</DialogDescription>
        </DialogHeader>
        <div className="py-4 space-y-3">
          <Label htmlFor="inviteLink" className="block text-sm font-medium">Meeting Link</Label>
          <div className="flex gap-2">
            <Input
              id="inviteLink"
              value={joinUrl || ''}
              readOnly
              className="flex-1 min-w-0 font-mono text-xs min-h-11"
            />
            <Button type="button" className="min-h-11 rounded-full shrink-0" onClick={handleCopy} disabled={!joinUrl}>
              Copy link
            </Button>
          </div>
        </div>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose}>Close</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};