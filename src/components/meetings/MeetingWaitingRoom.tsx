import React, { useEffect, useRef, useState } from 'react';
import { Video, X, XCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Card, CardContent } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { createMeetingSocket, disconnectMeetingSocket } from '../../utils/meetingSocket';
import API from '../../utils/api';

interface MeetingWaitingRoomProps {
  meeting: any;
  participantName: string;
  participantId?: string;
  participantToken?: string;
  onAdmitted: () => void;
  onReRequest?: () => void;
}

export const MeetingWaitingRoom: React.FC<MeetingWaitingRoomProps> = ({
  meeting,
  participantName,
  participantId,
  participantToken,
  onAdmitted,
  onReRequest,
}) => {
  const [status, setStatus] = useState<'waiting' | 'rejected' | 'ended'>('waiting');
  const [countdown, setCountdown] = useState(0);
  const admittedRef = useRef(false);
  // Stable callback ref: parents recreate inline handlers per render, and
  // depending on them would tear down/recreate this socket repeatedly.
  const onAdmittedRef = useRef(onAdmitted);
  onAdmittedRef.current = onAdmitted;

  useEffect(() => {
    const timer = setInterval(() => setCountdown(c => c + 1), 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!participantId || !participantToken) return;
    const socket = createMeetingSocket(meeting._id, participantToken, participantId);

    const handleAdmitted = () => {
      if (admittedRef.current) return;
      admittedRef.current = true;
      onAdmittedRef.current();
    };
    const handleRejected = () => setStatus('rejected');
    const handleEnded = () => {
      if (!admittedRef.current) setStatus('ended');
    };

    socket.on('meeting:admitted', handleAdmitted);
    socket.on('meeting:rejected', handleRejected);
    socket.on('meeting:ended', handleEnded);

    return () => {
      socket.off('meeting:admitted', handleAdmitted);
      socket.off('meeting:rejected', handleRejected);
      socket.off('meeting:ended', handleEnded);
      disconnectMeetingSocket();
    };
  }, [meeting._id, participantId, participantToken]);

  // API reconciliation: the DB is the source of truth for admission. Poll
  // status so a missed socket event (disconnect race, background tab) can
  // never strand the participant on this screen.
  useEffect(() => {
    if (!participantId || !participantToken) return;
    let cancelled = false;
    const checkStatus = async () => {
      if (admittedRef.current) return;
      try {
        const response = await API.get(`/meetings/${meeting._id}/participant-status`, {
          params: { participantId, pt: participantToken },
        });
        if (cancelled || admittedRef.current) return;
        if (response.data.state === 'admitted') {
          admittedRef.current = true;
          onAdmittedRef.current();
        } else if (response.data.state === 'not-found') {
          setStatus('rejected');
        } else if (response.data.state === 'left') {
          setStatus('ended');
        }
      } catch {
        // Transient failures are fine: the socket path remains primary and
        // the next poll retries.
      }
    };
    checkStatus();
    const timer = setInterval(checkStatus, 2500);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [meeting._id, participantId, participantToken]);

  const handleLeave = async () => {
    try {
      if (participantToken) {
        await API.post(`/meetings/${meeting._id}/leave`, {
          participantToken,
          participantId,
          name: participantName,
        });
      }
    } catch {
      // Best effort: the socket disconnect below also marks the participant left.
    }
    window.history.back();
  };

  const initials = (participantName || '?').split(/\s+/).filter(Boolean).slice(0, 2).map(n => n[0]).join('').toUpperCase() || '?';
  const elapsed = `${Math.floor(countdown / 60)}:${String(countdown % 60).padStart(2, '0')}`;

  if (status !== 'waiting') {
    return (
      <div className="min-h-[100dvh] flex items-center justify-center bg-meet-lightbg p-4">
        <Card className="max-w-md w-full rounded-[24px] shadow-[0_1px_2px_rgba(60,64,67,0.3),0_8px_24px_rgba(60,64,67,0.15)] border-meet-divider">
          <CardContent className="px-6 py-8 text-center">
            <div className="h-16 w-16 mx-auto mb-4 bg-meet-red/10 rounded-full flex items-center justify-center">
              <XCircle className="h-8 w-8 text-meet-red" aria-hidden />
            </div>
            <h2 className="text-xl font-medium text-meet-ink mb-2">
              {status === 'rejected' ? 'Request declined' : 'Meeting ended'}
            </h2>
            <p className="text-meet-mutedtext mb-6" role="alert">
              {status === 'rejected'
                ? 'The host has declined your request to join the meeting.'
                : 'This meeting has ended while you were waiting.'}
            </p>
            <div className="flex flex-wrap justify-center gap-2">
              {status === 'rejected' && onReRequest && (
                <Button type="button" className="min-h-11 rounded-full px-5 bg-meet-blue hover:bg-meet-blue-hover" onClick={onReRequest}>Request again</Button>
              )}
              <Button type="button" variant="outline" className="min-h-11 rounded-full px-5 border-meet-divider" onClick={() => window.history.back()}>
                Go back
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-[100dvh] flex items-center justify-center bg-meet-lightbg p-3 sm:p-6">
      <Card className="max-w-2xl w-full rounded-[24px] shadow-[0_1px_2px_rgba(60,64,67,0.3),0_8px_24px_rgba(60,64,67,0.15)] border-meet-divider">
        <CardContent className="p-5 sm:p-8">
          <div className="text-center mb-6 sm:mb-8">
            <div className="h-16 w-16 sm:h-20 sm:w-20 mx-auto mb-4 bg-meet-blue/10 rounded-full flex items-center justify-center">
              <Video className="h-8 w-8 sm:h-10 sm:w-10 text-meet-blue" aria-hidden />
            </div>
            <h1 className="text-xl sm:text-2xl font-medium text-meet-ink mb-1">Waiting for the host</h1>
            <p className="text-meet-mutedtext break-words">
              {meeting.title} • Hosted by {meeting.hostName || 'the host'}
            </p>
          </div>

          <Separator className="my-5 sm:my-6 bg-meet-divider" />

          <div className="bg-meet-lightbg rounded-2xl p-4 mb-6">
            <div className="flex items-center gap-3 sm:gap-4 min-w-0">
              <Avatar className="h-12 w-12 sm:h-14 sm:w-14 shrink-0">
                <AvatarFallback className="bg-meet-tile text-white text-lg font-medium">
                  {initials}
                </AvatarFallback>
              </Avatar>
              <div className="min-w-0">
                <p className="font-medium text-meet-ink text-base sm:text-lg truncate" title={participantName}>{participantName}</p>
                <p className="text-sm text-meet-mutedtext">Waiting to be admitted</p>
              </div>
            </div>
          </div>

          <div className="text-center mb-6" role="status" aria-live="polite">
            <div className="flex justify-center gap-2 mb-4" aria-hidden>
              {[1, 2, 3].map(i => (
                <div
                  key={i}
                  className="h-2 w-2 bg-meet-blue rounded-full animate-bounce"
                  style={{ animationDelay: `${i * 150}ms` }}
                />
              ))}
            </div>
            <p className="text-meet-mutedtext">The host has been notified. Please wait…</p>
            <p className="text-xs text-meet-mutedtext mt-1">Waiting for {elapsed}</p>
          </div>

          <div className="border-t border-meet-divider pt-6">
            <h3 className="font-medium text-meet-ink mb-4">Meeting details</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4 text-sm">
              <div className="p-3 bg-meet-lightbg rounded-xl min-w-0">
                <p className="text-meet-mutedtext">Meeting ID</p>
                <p className="font-mono font-medium text-meet-ink break-all">{meeting.meetingId}</p>
              </div>
              <div className="p-3 bg-meet-lightbg rounded-xl">
                <p className="text-meet-mutedtext">Participants</p>
                <p className="font-medium text-meet-ink">{meeting.participantCount ?? 0} joined</p>
              </div>
              {meeting.scheduledAt && (
                <div className="p-3 bg-meet-lightbg rounded-xl">
                  <p className="text-meet-mutedtext">Scheduled</p>
                  <p className="font-medium text-meet-ink">
                    {new Date(meeting.scheduledAt).toLocaleDateString()}
                  </p>
                </div>
              )}
              <div className="p-3 bg-meet-lightbg rounded-xl">
                <p className="text-meet-mutedtext">Waiting room</p>
                <p className="font-medium text-meet-ink">
                  {meeting.settings?.waitingRoom ? 'Enabled' : 'Disabled'}
                </p>
              </div>
            </div>
          </div>

          <div className="mt-6">
            <Button type="button" variant="outline" className="w-full min-h-11 rounded-full border-meet-divider" onClick={handleLeave}>
              <X className="h-4 w-4 mr-2" aria-hidden />
              Leave waiting room
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};
