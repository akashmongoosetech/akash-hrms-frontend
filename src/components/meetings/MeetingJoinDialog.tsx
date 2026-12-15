import React, { useState } from 'react';
import { X, Users, Video, Lock, AlertCircle, CheckCircle } from 'lucide-react';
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
    onClose();
    navigate(`/meeting/join/${code}`, {
      state: { displayName: displayName.trim(), isGuest },
    });
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center justify-between">
            <span>Join Meeting</span>
            <Button variant="ghost" size="icon" onClick={onClose}>
              <X className="h-4 w-4" />
            </Button>
          </DialogTitle>
          <DialogDescription>
            Enter the meeting code and your name to join
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 py-4">
          {meeting && (
            <div className="bg-blue-50 border border-blue-100 rounded-lg p-3">
              <div className="flex items-center gap-2 text-blue-700 mb-1">
                <Video className="h-4 w-4" />
                <span className="font-medium">{meeting.title}</span>
              </div>
              <div className="text-sm text-blue-600">
                Meeting Code: <code className="font-mono">{meeting.meetingId}</code>
              </div>
            </div>
          )}

          <div>
            <Label htmlFor="meetingCode">Meeting Code *</Label>
            <Input
              id="meetingCode"
              value={meetingCode}
              onChange={e => setMeetingCode(extractCode(e.target.value))}
              placeholder="ABC-DEF-GHI"
              className="mt-1 font-mono text-center text-lg tracking-widest"
              maxLength={14}
              disabled={!!meeting}
            />
          </div>

          <div>
            <Label htmlFor="joinType">Join As</Label>
            <div className="mt-1 grid grid-cols-2 gap-2">
              <button
                type="button"
                className={`p-3 rounded-lg border-2 text-center transition-colors ${
                  isGuest
                    ? 'border-blue-500 bg-blue-50 text-blue-700'
                    : 'border-slate-200 hover:border-slate-300'
                }`}
                onClick={() => setIsGuest(true)}
              >
                <Users className="h-5 w-5 mx-auto mb-1" />
                <span className="text-sm font-medium">Guest</span>
                <p className="text-xs text-slate-500">No account needed</p>
              </button>
              <button
                type="button"
                className={`p-3 rounded-lg border-2 text-center transition-colors ${
                  !isGuest
                    ? 'border-blue-500 bg-blue-50 text-blue-700'
                    : 'border-slate-200 hover:border-slate-300'
                }`}
                onClick={() => setIsGuest(false)}
              >
                <Lock className="h-5 w-5 mx-auto mb-1" />
                <span className="text-sm font-medium">HRMS User</span>
                <p className="text-xs text-slate-500">Sign in required</p>
              </button>
            </div>
          </div>

          {isGuest && (
            <div>
              <Label htmlFor="displayName">Your Name *</Label>
              <Input
                id="displayName"
                value={displayName}
                onChange={e => setDisplayName(e.target.value)}
                placeholder="Enter your name"
                className="mt-1"
                maxLength={100}
              />
            </div>
          )}

          {error && (
            <div className="flex items-center gap-2 text-sm text-red-600 bg-red-50 border border-red-100 rounded-lg p-3">
              <AlertCircle className="h-4 w-4 flex-shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <DialogFooter className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={onClose} disabled={loading}>
              Cancel
            </Button>
            <Button type="submit" disabled={loading}>
              {loading ? 'Joining...' : 'Join Meeting'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};