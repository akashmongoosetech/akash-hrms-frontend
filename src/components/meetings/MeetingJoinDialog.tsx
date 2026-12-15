import React, { useState } from 'react';
import { Users, Video, Lock, AlertCircle, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import { useNavigate } from 'react-router-dom';

interface MeetingJoinDialogProps {
  isOpen: boolean;
  onClose: () => void;
  meeting?: {
    meetingId: string;
    title: string;
    status: string;
  } | null;
}

export const MeetingJoinDialog: React.FC<MeetingJoinDialogProps> = ({
  isOpen,
  onClose,
  meeting,
}) => {
  const navigate = useNavigate();
  const [meetingCode, setMeetingCode] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [isGuest, setIsGuest] = useState(() => !localStorage.getItem('token'));

  // Prefill the code when opened for a specific meeting, and always keep the
  // input in sync with the chosen meeting.
  React.useEffect(() => {
    if (meeting?.meetingId) setMeetingCode(meeting.meetingId);
  }, [meeting]);

  const extractCode = (value: string) => {
    const fromUrl = value.match(/[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}/i);
    return (fromUrl ? fromUrl[0] : value).toUpperCase();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const code = extractCode(meetingCode).trim();
    if (!code) {
      setError('Please enter a meeting code');
      return;
    }

    if (isGuest && !displayName.trim()) {
      setError('Please enter your display name');
      return;
    }

    // The join page performs the actual join (single participant record).
    // Posting a join here as well would create a duplicate/ghost participant.
    setLoading(true);
    onClose();
    navigate(`/meeting/join/${code}`, {
      state: { displayName: displayName.trim(), isGuest },
    });
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent className="max-w-[calc(100vw-2rem)] sm:max-w-md rounded-[24px]">
        <DialogHeader>
          <DialogTitle>Join meeting</DialogTitle>
          <DialogDescription>
            Enter the meeting code and your name — you will check your camera next.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 py-2">
          {meeting && (
            <div className="bg-meet-blue/5 border border-meet-blue/20 rounded-2xl p-3">
              <div className="flex items-center gap-2 text-meet-blue mb-1 min-w-0">
                <Video className="h-4 w-4 shrink-0" aria-hidden />
                <span className="font-medium truncate">{meeting.title}</span>
              </div>
              <div className="text-sm text-meet-blue">
                Meeting code: <code className="font-mono break-all">{meeting.meetingId}</code>
              </div>
            </div>
          )}

          <div>
            <Label htmlFor="meetingCode">Meeting code *</Label>
            <Input
              id="meetingCode"
              value={meetingCode}
              onChange={e => setMeetingCode(extractCode(e.target.value))}
              placeholder="ABC-DEF-GHI"
              className="mt-1 min-h-12 font-mono text-center text-base sm:text-lg tracking-widest"
              maxLength={14}
              disabled={!!meeting || loading}
              autoComplete="off"
              aria-describedby={error ? 'joinDialogError' : undefined}
            />
            <p className="text-xs text-meet-mutedtext mt-1.5">Paste a full meeting link or just the code.</p>
          </div>

          <div>
            <Label id="joinAsLabel">Join as</Label>
            <div className="mt-1 grid grid-cols-2 gap-2" role="radiogroup" aria-labelledby="joinAsLabel">
              <button
                type="button"
                role="radio"
                aria-checked={isGuest}
                className={`min-h-11 p-3 rounded-xl border-2 text-center transition-colors ${
                  isGuest
                    ? 'border-meet-blue bg-meet-blue/5 text-meet-blue'
                    : 'border-meet-divider hover:border-meet-subtext text-meet-ink'
                }`}
                onClick={() => setIsGuest(true)}
              >
                <Users className="h-5 w-5 mx-auto mb-1" aria-hidden />
                <span className="text-sm font-medium">Guest</span>
                <p className="text-xs text-meet-mutedtext">No account needed</p>
              </button>
              <button
                type="button"
                role="radio"
                aria-checked={!isGuest}
                className={`min-h-11 p-3 rounded-xl border-2 text-center transition-colors ${
                  !isGuest
                    ? 'border-meet-blue bg-meet-blue/5 text-meet-blue'
                    : 'border-meet-divider hover:border-meet-subtext text-meet-ink'
                }`}
                onClick={() => setIsGuest(false)}
              >
                <Lock className="h-5 w-5 mx-auto mb-1" aria-hidden />
                <span className="text-sm font-medium">HRMS user</span>
                <p className="text-xs text-meet-mutedtext">Signed in</p>
              </button>
            </div>
          </div>

          {isGuest && (
            <div>
              <Label htmlFor="displayName">Your name *</Label>
              <Input
                id="displayName"
                value={displayName}
                onChange={e => setDisplayName(e.target.value)}
                placeholder="Enter your name"
                className="mt-1 min-h-11"
                maxLength={100}
                autoComplete="name"
                aria-describedby={error ? 'joinDialogError' : undefined}
              />
            </div>
          )}

          {error && (
            <div id="joinDialogError" role="alert" className="flex items-center gap-2 text-sm text-meet-red bg-meet-red/5 border border-meet-red/30 rounded-xl p-3">
              <AlertCircle className="h-4 w-4 flex-shrink-0" aria-hidden />
              <span>{error}</span>
            </div>
          )}

          <DialogFooter className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-1">
            <Button type="button" variant="outline" className="min-h-11 rounded-full px-5" onClick={onClose} disabled={loading}>
              Cancel
            </Button>
            <Button type="submit" className="min-h-11 rounded-full px-5 bg-meet-blue hover:bg-meet-blue-hover" disabled={loading}>
              {loading ? <Loader2 className="h-4 w-4 mr-2 animate-spin" aria-hidden /> : null}
              {loading ? 'Joining…' : 'Join meeting'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};