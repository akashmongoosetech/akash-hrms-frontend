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

  if (status !== 'waiting') {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-100 p-4">
        <Card className="max-w-md w-full">
          <CardContent className="p-8 text-center">
            <div className="h-16 w-16 mx-auto mb-4 bg-red-100 rounded-full flex items-center justify-center">
              <XCircle className="h-8 w-8 text-red-600" />
            </div>
            <h2 className="text-xl font-semibold text-slate-900 mb-2">
              {status === 'rejected' ? 'Request Declined' : 'Meeting Ended'}
            </h2>
            <p className="text-slate-600 mb-6">
              {status === 'rejected'
                ? 'The host has declined your request to join the meeting.'
                : 'This meeting has ended while you were waiting.'}
            </p>
            <div className="flex justify-center gap-2">
              {status === 'rejected' && onReRequest && (
                <Button onClick={onReRequest}>Request Again</Button>
              )}
              <Button variant="outline" onClick={() => window.history.back()}>
                Go Back
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-100 p-4">
      <Card className="max-w-2xl w-full">
        <CardContent className="p-8">
          <div className="text-center mb-8">
            <div className="h-20 w-20 mx-auto mb-4 bg-blue-100 rounded-full flex items-center justify-center">
              <Video className="h-10 w-10 text-blue-600" />
            </div>
            <h1 className="text-2xl font-bold text-slate-900 mb-1">Waiting for Host</h1>
            <p className="text-slate-600">
              {meeting.title} • Hosted by {meeting.hostName}
            </p>
          </div>

          <Separator className="my-6" />

          <div className="bg-slate-50 rounded-xl p-4 mb-6">
            <div className="flex items-center gap-4">
              <Avatar className="h-14 w-14 bg-blue-500">
                <AvatarFallback className="text-xl">
                  {participantName.split(' ').map(n => n[0]).join('').toUpperCase()}
                </AvatarFallback>
              </Avatar>
              <div>
                <p className="font-semibold text-slate-900 text-lg">{participantName}</p>
                <p className="text-sm text-slate-500">Waiting to be admitted</p>
              </div>
            </div>
          </div>

          <div className="text-center mb-6">
            <div className="flex justify-center gap-2 mb-4">
              {[1, 2, 3].map(i => (
                <div
                  key={i}
                  className="h-2 w-2 bg-blue-500 rounded-full animate-bounce"
                  style={{ animationDelay: `${i * 150}ms` }}
                />
              ))}
            </div>
            <p className="text-slate-500">The host has been notified. Please wait...</p>
            <p className="text-xs text-slate-400 mt-1">Waiting for {countdown}s</p>
          </div>

          <div className="border-t border-slate-200 pt-6">
            <h3 className="font-medium text-slate-900 mb-4">Meeting Details</h3>
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div className="p-3 bg-slate-50 rounded-lg">
                <p className="text-slate-500">Meeting ID</p>
                <p className="font-mono font-medium text-slate-900">{meeting.meetingId}</p>
              </div>
              <div className="p-3 bg-slate-50 rounded-lg">
                <p className="text-slate-500">Participants</p>
                <p className="font-medium text-slate-900">{meeting.participantCount} joined</p>
              </div>
              {meeting.scheduledAt && (
                <div className="p-3 bg-slate-50 rounded-lg">
                  <p className="text-slate-500">Scheduled</p>
                  <p className="font-medium text-slate-900">
                    {new Date(meeting.scheduledAt).toLocaleDateString()}
                  </p>
                </div>
              )}
              <div className="p-3 bg-slate-50 rounded-lg">
                <p className="text-slate-500">Waiting Room</p>
                <p className="font-medium text-slate-900">
                  {meeting.settings?.waitingRoom ? 'Enabled' : 'Disabled'}
                </p>
              </div>
            </div>
          </div>

          <div className="mt-6">
            <Button variant="outline" className="w-full" onClick={handleLeave}>
              <X className="h-4 w-4 mr-2" />
              Leave Waiting Room
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};
