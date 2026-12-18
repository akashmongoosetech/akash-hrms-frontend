import { useState, useEffect, useCallback } from 'react';
import { useNavigate, useParams, useLocation } from 'react-router-dom';
import API from '../../utils/api';
import { MeetingRoom } from '../../components/meetings/MeetingRoom';
import { MeetingPreJoin } from '../../components/meetings/MeetingPreJoin';
import { MeetingWaitingRoom } from '../../components/meetings/MeetingWaitingRoom';
import Toaster from '@/components/common/Toaster';
import { Loader2, AlertCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { IceServersInput } from '../../hooks/usePeerConnections';

export default function MeetingJoinPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { meetingId } = useParams<{ meetingId: string }>();
  const routerState = (location.state || {}) as { displayName?: string; isGuest?: boolean };

  const [step, setStep] = useState<'validate' | 'prejoin' | 'waiting' | 'room'>('validate');
  const [meeting, setMeeting] = useState<any>(null);
  const [participantData, setParticipantData] = useState<any>(null);
  const [iceServers, setIceServers] = useState<IceServersInput>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  // Join failures stay inline on the pre-join screen (preview/name preserved).
  const [joinError, setJoinError] = useState<string | null>(null);
  const [joining, setJoining] = useState(false);
  const [isGuest, setIsGuest] = useState<boolean>(
    routerState.isGuest !== undefined ? routerState.isGuest : !localStorage.getItem('token')
  );
  const [displayName, setDisplayName] = useState(routerState.displayName || '');
  const [participantToken, setParticipantToken] = useState('');
  const [waitingRoom, setWaitingRoom] = useState(false);
  const [mediaPrefs, setMediaPrefs] = useState<{ micEnabled: boolean; cameraEnabled: boolean }>({
    micEnabled: true,
    cameraEnabled: true,
  });

  const validateMeeting = useCallback(async () => {
    if (!meetingId) {
      setError('Invalid meeting link');
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      // Public summary endpoint: works for guests without an HRMS login and
      // for logged-in employees alike.
      const response = await API.get(`/meetings/code/${meetingId}`);
      const summary = response.data.meeting;
      setMeeting(summary);
      setLoading(false);
      if (summary.unavailable || ['ended', 'cancelled', 'expired'].includes(summary.status)) {
        setError('This meeting is no longer available.');
        return;
      }
      // Lock state is enforced by the join endpoint (the host/co-host are
      // exempt so they can enter and unlock). Don't block here on the
      // summary alone — a locked meeting the host owns must still open.
      setStep('prejoin');
    } catch (err: any) {
      setLoading(false);
      setError(err.response?.data?.message || 'Meeting not found or expired');
    }
  }, [meetingId]);

  const handleJoin = async (guestData: { name: string; isGuest: boolean; micEnabled?: boolean; cameraEnabled?: boolean; meetingPassword?: string }) => {
    setJoining(true);
    setJoinError(null);
    setError(null);
    try {
      const response = await API.post(`/meetings/${meetingId}/join`, {
        name: guestData.name,
        isGuest: guestData.isGuest,
        meetingPassword: guestData.meetingPassword || undefined,
        micEnabled: guestData.micEnabled,
        cameraEnabled: guestData.cameraEnabled,
      });

      setParticipantData(response.data.participant);
      setParticipantToken(response.data.participant.participantToken);
      // Extract only the iceServers array from the backend response object
      setIceServers(response.data.iceServers?.iceServers || [{ urls: ['stun:stun.l.google.com:19302'] }]);
      setWaitingRoom(response.data.waitingRoom);
      setMediaPrefs({
        micEnabled: guestData.micEnabled !== false,
        cameraEnabled: guestData.cameraEnabled !== false,
      });
      // Refresh the summary (status may have flipped to live when the host joined).
      setMeeting((prev: any) => ({ ...prev, ...response.data.meeting }));

      if (response.data.waitingRoom) {
        setStep('waiting');
      } else {
        setStep('room');
      }
    } catch (err: any) {
      setJoining(false);
      setJoinError(err.response?.data?.message || 'Failed to join meeting');
    }
  };

  const handleWaitingRoomAdmitted = () => {
    setStep('room');
  };

  useEffect(() => {
    validateMeeting();
  }, [validateMeeting]);

  if (loading && step === 'validate') {
    return (
      <div className="min-h-[100dvh] flex items-center justify-center bg-meet-lightbg p-4">
        <div className="flex flex-col items-center gap-4" role="status" aria-label="Loading meeting">
          <Loader2 className="h-12 w-12 animate-spin text-meet-blue" aria-hidden />
          <p className="text-meet-mutedtext">Loading meeting…</p>
        </div>
      </div>
    );
  }

  if (error && step !== 'waiting' && step !== 'room') {
    const authed = !!localStorage.getItem('token');
    return (
      <div className="min-h-[100dvh] flex items-center justify-center bg-meet-lightbg p-4">
        <div className="max-w-md w-full bg-white rounded-[24px] shadow-[0_1px_2px_rgba(60,64,67,0.3),0_8px_24px_rgba(60,64,67,0.15)] px-6 py-8 text-center">
          <div className="h-16 w-16 mx-auto mb-4 bg-meet-red/10 rounded-full flex items-center justify-center">
            <AlertCircle className="h-8 w-8 text-meet-red" aria-hidden />
          </div>
          <h2 className="text-xl font-medium text-meet-ink mb-2">Unable to join</h2>
          <p className="text-meet-mutedtext mb-6 break-words" role="alert">{error}</p>
          <div className="flex flex-wrap justify-center gap-2">
            <Button type="button" variant="outline" className="min-h-11 rounded-full px-5" onClick={validateMeeting}>
              Retry
            </Button>
            <Button type="button" className="min-h-11 rounded-full px-5 bg-meet-blue hover:bg-meet-blue-hover" onClick={() => (authed ? navigate('/meetings') : navigate('/'))}>
              {authed ? 'Back to meetings' : 'Go to home'}
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-[100dvh] bg-meet-lightbg">
      <Toaster />
      {step === 'prejoin' && meeting && (
        <MeetingPreJoin
          meeting={meeting}
          onJoin={handleJoin}
          isGuest={isGuest}
          setIsGuest={setIsGuest}
          displayName={displayName}
          setDisplayName={setDisplayName}
          joinError={joinError}
          joining={joining}
        />
      )}
      {step === 'waiting' && meeting && (
        <MeetingWaitingRoom
          meeting={meeting}
          participantName={participantData?.displayName || displayName}
          participantId={participantData?._id}
          participantToken={participantToken}
          onAdmitted={handleWaitingRoomAdmitted}
          onReRequest={() => {
            setParticipantData(null);
            setParticipantToken('');
            setWaitingRoom(false);
            setJoining(false);
            setJoinError(null);
            setStep('prejoin');
          }}
        />
      )}
      {step === 'room' && meeting && participantData && (
        <MeetingRoom
          meeting={meeting}
          participant={participantData}
          participantToken={participantToken}
          iceServers={iceServers}
          mediaPrefs={mediaPrefs}
        />
      )}
    </div>
  );
}
