import { useState, useEffect, useCallback } from 'react';
import { useNavigate, useParams, useLocation } from 'react-router-dom';
import API from '../../utils/api';
import { MeetingRoom } from '../../components/meetings/MeetingRoom';
import { MeetingPreJoin } from '../../components/meetings/MeetingPreJoin';
import { MeetingWaitingRoom } from '../../components/meetings/MeetingWaitingRoom';
import { useToast } from '../../hooks/use-toast';
import Toaster from '@/components/common/Toaster';
import { Loader2, AlertCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';

export default function MeetingJoinPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { meetingId } = useParams<{ meetingId: string }>();
  const { toast } = useToast();
  const routerState = (location.state || {}) as { displayName?: string; isGuest?: boolean };

  const [step, setStep] = useState<'validate' | 'prejoin' | 'waiting' | 'room'>('validate');
  const [meeting, setMeeting] = useState<any>(null);
  const [participantData, setParticipantData] = useState<any>(null);
  const [iceServers, setIceServers] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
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
    setLoading(true);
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
      setIceServers(response.data.iceServers);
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
      setLoading(false);
      setError(err.response?.data?.message || 'Failed to join meeting');
      toast({
        title: 'Unable to join',
        description: err.response?.data?.message || 'Failed to join meeting',
        variant: 'destructive',
      });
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
      <div className="min-h-screen flex items-center justify-center bg-slate-100">
        <div className="flex flex-col items-center gap-4">
          <Loader2 className="h-12 w-12 animate-spin text-blue-600" />
          <p className="text-slate-600">Loading meeting...</p>
        </div>
      </div>
    );
  }

  if (error && step !== 'waiting' && step !== 'room') {
    const authed = !!localStorage.getItem('token');
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-100 p-4">
        <div className="max-w-md w-full bg-white rounded-xl shadow-lg p-8 text-center">
          <div className="h-16 w-16 mx-auto mb-4 bg-red-100 rounded-full flex items-center justify-center">
            <AlertCircle className="h-8 w-8 text-red-600" />
          </div>
          <h2 className="text-xl font-semibold text-slate-900 mb-2">Unable to Join</h2>
          <p className="text-slate-600 mb-6">{error}</p>
          <div className="flex justify-center gap-2">
            <Button variant="outline" onClick={validateMeeting}>
              Retry
            </Button>
            <Button onClick={() => (authed ? navigate('/meetings') : navigate('/'))}>
              {authed ? 'Back to Meetings' : 'Go to Home'}
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-100">
      <Toaster />
      {step === 'prejoin' && meeting && (
        <MeetingPreJoin
          meeting={meeting}
          onJoin={handleJoin}
          isGuest={isGuest}
          setIsGuest={setIsGuest}
          displayName={displayName}
          setDisplayName={setDisplayName}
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
