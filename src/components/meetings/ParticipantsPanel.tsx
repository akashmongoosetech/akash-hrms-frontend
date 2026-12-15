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
    <div className="flex flex-col h-full bg-slate-950">
      <div className="p-3 border-b border-slate-800 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <h3 className="font-medium text-slate-100">Participants</h3>
          <Badge variant="outline" className="text-xs">
            {participants.length}
          </Badge>
        </div>
        <div className="flex items-center gap-1">
          {isHost && (
            <Button variant="ghost" size="icon" onClick={() => onMuteAll?.()} title="Mute all participants" aria-label="Mute all participants">
              <MicOff className="h-5 w-5" />
            </Button>
          )}
          {canModerate && (
            <Button variant="ghost" size="icon" onClick={() => setInviteDialogOpen(true)} title="Invite others" aria-label="Invite others">
              <UserPlus className="h-5 w-5" />
            </Button>
          )}
        </div>
      </div>

      <div className="px-3 pb-3">
        <input
          type="text"
          placeholder="Search participants..."
          value={searchQuery}
          onChange={e => setSearchQuery(e.target.value)}
          className="w-full px-3 py-2 bg-slate-800 border-slate-700 rounded-lg text-white placeholder-slate-500 text-sm focus:ring-2 focus:ring-blue-500"
        />
      </div>

      {canModerate && waitingParticipants.length > 0 && (
        <div className="px-3 pb-2">
          <div className="flex items-center justify-between mb-2">
            <p className="text-xs font-semibold uppercase tracking-wide text-amber-400">
              Waiting to join ({waitingParticipants.length})
            </p>
            <Button size="sm" variant="outline" className="h-7 px-2 text-xs" onClick={() => onAdmitAll?.()}>
              Admit All
            </Button>
          </div>
          <div className="space-y-2">
            {waitingParticipants.map(waiter => (
              <div key={waiter.participantId} className="flex items-center gap-2 p-2 rounded-lg bg-amber-500/10">
                <Avatar className="h-8 w-8">
                  <AvatarFallback className="bg-amber-500 text-white text-xs font-bold">
                    {waiter.displayName.charAt(0).toUpperCase()}
                  </AvatarFallback>
                </Avatar>
                <span className="flex-1 min-w-0 truncate text-sm text-white">{waiter.displayName}</span>
                <Button size="sm" className="h-7 px-2" onClick={() => onAdmit?.(waiter.participantId)}>
                  <Check className="h-3.5 w-3.5 mr-1" /> Admit
                </Button>
                <Button size="sm" variant="destructive" className="h-7 px-2" onClick={() => onReject?.(waiter.participantId)}>
                  <X className="h-3.5 w-3.5 mr-1" /> Reject
                </Button>
              </div>
            ))}
          </div>
          <Separator className="mt-3 bg-slate-800" />
        </div>
      )}

      <ScrollArea className="flex-1 overflow-y-auto p-3 space-y-2">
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
  const [showMenu, setShowMenu] = useState(false);

  const actions = getParticipantActions(
    participant,
    canModerate,
    isHost,
    isLocal ? participant.participantId : undefined,
    onModerate,
    onTransferHost,
    onManageCohost
  );
  const moderationActions = actions.filter(a => !a.disabled && a.label);

  return (
    <div className={`flex items-center gap-3 p-2 rounded-lg transition-colors ${isLocal ? 'bg-blue-500/10' : 'hover:bg-slate-800'}`}>
      <Avatar className="h-10 w-10">
        {participant.photo ? (
          <AvatarImage src={participant.photo} alt={participant.displayName} />
        ) : (
          <AvatarFallback className="bg-blue-500 text-white font-medium">
            {participant.displayName.charAt(0).toUpperCase()}
          </AvatarFallback>
        )}
      </Avatar>

      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <p className="font-medium text-white truncate">{participant.displayName}</p>
          {participant.participantType === 'host' && (
            <Crown className="h-4 w-4 text-yellow-400" />
          )}
          {participant.participantType === 'cohost' && (
            <Shield className="h-4 w-4 text-purple-400" />
          )}
          {participant.participantType === 'guest' && (
            <Badge variant="secondary" className="text-xs">Guest</Badge>
          )}
          {isLocal && (
            <Badge variant="outline" className="text-xs">You</Badge>
          )}
        </div>
        <div className="flex items-center gap-1 text-xs text-slate-400">
          {participant.microphoneState ? <Mic className="h-3 w-3 text-green-400" /> : <MicOff className="h-3 w-3 text-red-400" />}
          {participant.cameraState ? <Video className="h-3 w-3 text-green-400" /> : <VideoOff className="h-3 w-3 text-red-400" />}
          {participant.screenShareState && <Monitor className="h-3 w-3 text-blue-400" />}
          {participant.raisedHand && <Hand className="h-3 w-3 text-amber-400" />}
        </div>
      </div>

      {canModerate && moderationActions.length > 0 && (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" className="h-8 w-8 text-slate-400 hover:text-white">
              <MoreHorizontal className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="bg-slate-800 border-slate-700">
            <DropdownMenuLabel className="text-slate-300">{participant.displayName}</DropdownMenuLabel>
            <DropdownMenuSeparator />
            {moderationActions.map((action, index) => (
              <DropdownMenuItem
                key={index}
                onClick={action.action}
                disabled={action.disabled}
                className={action.variant === 'destructive' ? 'text-red-400' : ''}
              >
                {action.label}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      )}
    </div>
  );
};

function getParticipantActions(participant: Participant, canModerate: boolean, isHost: boolean, localParticipantId: string | undefined, onModerate: Function, onTransferHost: Function, onManageCohost: Function) {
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

    actions.push({ label: '', action: () => {}, disabled: true });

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

    actions.push({ label: '', action: () => {}, disabled: true });

    actions.push({
      label: 'Remove from Meeting',
      action: () => {
        if (confirm(`Remove ${participant.displayName} from the meeting?`)) {
          onModerate(participant.participantId, 'remove');
        }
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
              className="flex-1 font-mono text-xs"
            />
            <Button type="button" onClick={handleCopy} disabled={!joinUrl}>
              Copy Link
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