import React, { useState, useEffect, useRef } from 'react';
import { Video, Mic, MicOff, Camera, CameraOff, Settings, Users, Lock, ChevronDown, X, Check, Calendar, Clock } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { Separator } from '@/components/ui/separator';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';

interface MeetingPreJoinProps {
  meeting: any;
  onJoin: (data: { name: string; isGuest: boolean; micEnabled: boolean; cameraEnabled: boolean; meetingPassword?: string }) => void;
  isGuest: boolean;
  setIsGuest: (isGuest: boolean) => void;
  displayName: string;
  setDisplayName: (name: string) => void;
  /** Inline join failure (e.g. wrong password) — preview/name are preserved. */
  joinError?: string | null;
  joining?: boolean;
}

export const MeetingPreJoin: React.FC<MeetingPreJoinProps> = ({
  meeting,
  onJoin,
  isGuest,
  setIsGuest,
  displayName,
  setDisplayName,
  joinError,
  joining,
}) => {
  const [showDeviceSettings, setShowDeviceSettings] = useState(false);
  const [audioInput, setAudioInput] = useState<string>('default');
  const [videoInput, setVideoInput] = useState<string>('default');
  const [nameError, setNameError] = useState<string | null>(null);
  const [cameraDenied, setCameraDenied] = useState(false);
  // Lobby defaults follow the meeting's entry settings (host/co-host start
  // with mic+camera on); the toggles below let the user override before joining.
  const [micEnabled, setMicEnabled] = useState(
    () => meeting.isHostOrCohost ? true : meeting.settings?.muteOnEntry === false
  );
  const [cameraEnabled, setCameraEnabled] = useState(
    () => meeting.isHostOrCohost ? true : !!meeting.settings?.videoOnEntry
  );
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [meetingPassword, setMeetingPassword] = useState('');
  const [previewStream, setPreviewStream] = useState<MediaStream | null>(null);
  const previewStreamRef = useRef<MediaStream | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);

  const stopPreview = () => {
    previewStreamRef.current?.getTracks().forEach(track => track.stop());
    previewStreamRef.current = null;
    setPreviewStream(null);
    if (videoRef.current) videoRef.current.srcObject = null;
  };

  const initPreview = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: true,
        video: true,
      });
      setCameraDenied(false);
      previewStreamRef.current = stream;
      setPreviewStream(stream);
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }

      const deviceList = await navigator.mediaDevices.enumerateDevices();
      setDevices(deviceList);

      // Set defaults
      const audioInputs = deviceList.filter(d => d.kind === 'audioinput');
      const videoInputs = deviceList.filter(d => d.kind === 'videoinput');

      if (audioInputs.length > 0) setAudioInput(audioInputs[0].deviceId);
      if (videoInputs.length > 0) setVideoInput(videoInputs[0].deviceId);
    } catch (err) {
      console.error('Error accessing media devices:', err);
      setCameraDenied(true);
      try {
        const deviceList = await navigator.mediaDevices.enumerateDevices();
        setDevices(deviceList);
      } catch { /* permissions may hide labels entirely */ }
    }
  };

  useEffect(() => {
    void initPreview();

    return () => {
      previewStreamRef.current?.getTracks().forEach(track => track.stop());
      previewStreamRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (previewStream && videoRef.current) {
      videoRef.current.srcObject = previewStream;
    }
  }, [previewStream]);

  const handleDeviceChange = async (type: 'audioinput' | 'videoinput', deviceId: string) => {
    if (type === 'audioinput') setAudioInput(deviceId);
    if (type === 'videoinput') setVideoInput(deviceId);
    if (!previewStreamRef.current) return;
    try {
      previewStreamRef.current.getTracks().forEach(track => track.stop());
      const newStream = await navigator.mediaDevices.getUserMedia({
        audio: type === 'audioinput' ? { deviceId: { exact: deviceId } } : true,
        video: type === 'videoinput' ? { deviceId: { exact: deviceId } } : true,
      });
      // Preserve the user's pre-join mute choices on the fresh tracks.
      newStream.getAudioTracks().forEach(t => { t.enabled = micEnabled; });
      newStream.getVideoTracks().forEach(t => { t.enabled = cameraEnabled; });
      previewStreamRef.current = newStream;
      setPreviewStream(newStream);
      if (videoRef.current) videoRef.current.srcObject = newStream;
    } catch (err) {
      console.error('Error switching device:', err);
    }
  };

  const toggleMic = () => {
    const next = !micEnabled;
    setMicEnabled(next);
    previewStreamRef.current?.getAudioTracks().forEach(t => { t.enabled = next; });
  };

  const toggleCamera = () => {
    const next = !cameraEnabled;
    setCameraEnabled(next);
    previewStreamRef.current?.getVideoTracks().forEach(t => { t.enabled = next; });
  };

  const handleJoin = () => {
    if (isGuest && !displayName.trim()) {
      setNameError('Please enter your name to join as a guest.');
      return;
    }
    setNameError(null);
    onJoin({
      name: displayName.trim(),
      isGuest,
      micEnabled,
      cameraEnabled,
      meetingPassword: meeting.passwordRequired ? meetingPassword : undefined,
    });
  };

  const audioInputs = devices.filter(d => d.kind === 'audioinput' && d.deviceId);
  const videoInputs = devices.filter(d => d.kind === 'videoinput' && d.deviceId);
  const hostName = meeting.hostName || 'the host';
  const hostInitials = hostName.split(/\s+/).filter(Boolean).slice(0, 2).map((n: string) => n[0]).join('').toUpperCase() || '?';
  const willWait = !!meeting.settings?.waitingRoom && !meeting.isHostOrCohost;
  const joinLabel = joining
    ? 'Joining…'
    : willWait
      ? (isGuest ? 'Request to join as guest' : 'Request to join')
      : (isGuest ? 'Join as guest' : 'Join now');

  return (
    <div className="min-h-[100dvh] bg-meet-lightbg flex items-start sm:items-center justify-center p-3 sm:p-6">
      <div className="w-full max-w-5xl bg-white rounded-[24px] shadow-[0_1px_2px_rgba(60,64,67,0.3),0_8px_24px_rgba(60,64,67,0.15)] overflow-hidden">
        {/* Header */}
        <div className="bg-meet-blue text-white px-5 py-4 sm:p-6">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2 mb-1">
                <Video className="h-6 w-6 shrink-0" aria-hidden />
                <span className="text-sm opacity-90">Meeting preview</span>
              </div>
              <h1 className="text-xl sm:text-2xl font-medium truncate" title={meeting.title}>{meeting.title}</h1>
              <p className="text-sm opacity-80 mt-1 truncate">Hosted by {hostName}</p>
            </div>
            <span className="hidden min-[420px]:inline-flex shrink-0 px-3 py-1.5 bg-white/15 rounded-full text-sm">
              {meeting.participantCount ?? 0} participants
            </span>
          </div>
        </div>

        {/* Main Content */}
        <div className="p-4 sm:p-6">
          <div className="grid lg:grid-cols-3 gap-5 sm:gap-6 items-start">
            {/* Video Preview */}
            <div className="lg:col-span-2 space-y-4 min-w-0">
              <div className="relative aspect-video bg-meet-bg rounded-2xl overflow-hidden">
                {previewStream ? (
                  <video
                    ref={videoRef}
                    autoPlay
                    playsInline
                    muted
                    className="absolute inset-0 w-full h-full object-cover -scale-x-100"
                    aria-label="Camera preview"
                  />
                ) : (
                  <div className="absolute inset-0 flex items-center justify-center p-4">
                    <div className="text-center text-meet-subtext max-w-sm">
                      <Video className="h-12 w-12 mx-auto mb-2" aria-hidden />
                      <p className="text-white font-medium">Camera access needed</p>
                      <p className="text-sm mt-1">
                        {cameraDenied
                          ? 'Allow camera and microphone permission in your browser, then try again. You can still join with them off.'
                          : 'Waiting for camera…'}
                      </p>
                      {cameraDenied && (
                        <Button
                          type="button"
                          variant="outline"
                          className="mt-3 min-h-11 rounded-full bg-transparent border-meet-divider text-white hover:bg-meet-elevated"
                          onClick={() => void initPreview()}
                        >
                          Try again
                        </Button>
                      )}
                    </div>
                  </div>
                )}
                <div className="absolute bottom-3 sm:bottom-4 left-4 right-4 flex justify-center gap-2">
                  <Button
                    variant={micEnabled ? 'ghost' : 'destructive'}
                    size="icon"
                    className={`h-12 w-12 min-h-12 min-w-12 rounded-full ${micEnabled ? 'bg-meet-elevated text-white hover:bg-meet-tile' : 'bg-meet-red hover:bg-meet-red'}`}
                    onClick={toggleMic}
                    aria-label={micEnabled ? 'Mute microphone' : 'Unmute microphone'}
                    aria-pressed={micEnabled}
                    title={micEnabled ? 'Mute' : 'Unmute'}
                  >
                    {micEnabled ? <Mic className="h-6 w-6" /> : <MicOff className="h-6 w-6" />}
                  </Button>
                  <Button
                    variant={cameraEnabled ? 'ghost' : 'destructive'}
                    size="icon"
                    className={`h-12 w-12 min-h-12 min-w-12 rounded-full ${cameraEnabled ? 'bg-meet-elevated text-white hover:bg-meet-tile' : 'bg-meet-red hover:bg-meet-red'}`}
                    onClick={toggleCamera}
                    aria-label={cameraEnabled ? 'Turn camera off' : 'Turn camera on'}
                    aria-pressed={cameraEnabled}
                    title={cameraEnabled ? 'Turn off camera' : 'Turn on camera'}
                  >
                    {cameraEnabled ? <Camera className="h-6 w-6" /> : <CameraOff className="h-6 w-6" />}
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-12 w-12 min-h-12 min-w-12 rounded-full bg-meet-elevated text-white hover:bg-meet-tile"
                    onClick={() => setShowDeviceSettings(true)}
                    aria-label="Device settings"
                    title="Device settings"
                  >
                    <Settings className="h-6 w-6" />
                  </Button>
                </div>
              </div>

              {/* Join Options */}
              <div className="grid sm:grid-cols-2 gap-4">
                <div className="p-4 bg-meet-lightbg rounded-2xl">
                  <Label className="block text-sm font-medium text-meet-ink mb-2">
                    Join as
                  </Label>
                  <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Join as">
                    <button
                      type="button"
                      role="radio"
                      aria-checked={isGuest}
                      className={`min-h-11 p-3 rounded-xl border-2 text-center transition-colors ${
                        isGuest
                          ? 'border-meet-blue bg-meet-blue/5 text-meet-blue'
                          : 'border-meet-divider bg-white hover:border-meet-subtext text-meet-ink'
                      }`}
                      onClick={() => { setIsGuest(true); setNameError(null); }}
                    >
                      <Users className="h-5 w-5 mx-auto mb-1" aria-hidden />
                      <span className="text-sm font-medium">Guest</span>
                      <p className="text-xs text-meet-mutedtext">No account</p>
                    </button>
                    <button
                      type="button"
                      role="radio"
                      aria-checked={!isGuest}
                      className={`min-h-11 p-3 rounded-xl border-2 text-center transition-colors ${
                        !isGuest
                          ? 'border-meet-blue bg-meet-blue/5 text-meet-blue'
                          : 'border-meet-divider bg-white hover:border-meet-subtext text-meet-ink'
                      }`}
                      onClick={() => { setIsGuest(false); setNameError(null); }}
                    >
                      <Lock className="h-5 w-5 mx-auto mb-1" aria-hidden />
                      <span className="text-sm font-medium">HRMS user</span>
                      <p className="text-xs text-meet-mutedtext">Signed in</p>
                    </button>
                  </div>
                </div>

                {isGuest && (
                  <div className="p-4 bg-meet-lightbg rounded-2xl">
                    <Label htmlFor="displayName" className="block text-sm font-medium text-meet-ink mb-2">
                      Your name *
                    </Label>
                    <Input
                      id="displayName"
                      value={displayName}
                      onChange={e => { setDisplayName(e.target.value); if (nameError) setNameError(null); }}
                      placeholder="Enter your name"
                      className="mt-1 min-h-11"
                      aria-invalid={!!nameError}
                      aria-describedby={nameError ? 'displayNameError' : undefined}
                      autoComplete="name"
                    />
                    {nameError && (
                      <p id="displayNameError" role="alert" className="text-xs text-meet-red mt-1.5">{nameError}</p>
                    )}
                  </div>
                )}

                {meeting.passwordRequired && (
                  <div className="p-4 bg-meet-lightbg rounded-2xl">
                    <Label htmlFor="meetingPassword" className="block text-sm font-medium text-meet-ink mb-2">
                      Meeting password *
                    </Label>
                    <Input
                      id="meetingPassword"
                      type="password"
                      value={meetingPassword}
                      onChange={e => setMeetingPassword(e.target.value)}
                      placeholder="Enter meeting password"
                      className="mt-1 min-h-11"
                      autoComplete="current-password"
                    />
                    <p className="text-xs text-meet-mutedtext mt-1">This meeting is password protected.</p>
                  </div>
                )}
              </div>
            </div>

            {/* Sidebar - Meeting Info + join panel (third grid column on lg) */}
            <div className="space-y-4 min-w-0">
            <div className="p-4 bg-meet-lightbg rounded-2xl">
              <h3 className="font-medium text-meet-ink mb-4">Meeting details</h3>
              <div className="space-y-3 text-sm text-meet-mutedtext">
                <div className="flex items-center gap-2">
                  <Video className="h-4 w-4 shrink-0" aria-hidden />
                  <span className="font-mono break-all">{meeting.meetingId}</span>
                </div>
                {meeting.scheduledAt && (
                  <div className="flex items-center gap-2">
                    <Calendar className="h-4 w-4 shrink-0" aria-hidden />
                    <span>{new Date(meeting.scheduledAt).toLocaleDateString()}</span>
                  </div>
                )}
                {meeting.scheduledAt && (
                  <div className="flex items-center gap-2">
                    <Clock className="h-4 w-4 shrink-0" aria-hidden />
                    <span>{new Date(meeting.scheduledAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                  </div>
                )}
                <div className="flex items-center gap-2">
                  <Users className="h-4 w-4 shrink-0" aria-hidden />
                  <span>{meeting.participantCount ?? 0} participants</span>
                </div>
                <div className="flex items-center gap-2">
                  <Lock className="h-4 w-4 shrink-0" aria-hidden />
                  <span>{meeting.settings?.waitingRoom ? 'Waiting room enabled' : 'Open meeting'}</span>
                </div>
              </div>
            </div>

            {/* Host Info */}
            <div className="p-4 bg-meet-lightbg rounded-2xl">
              <h3 className="font-medium text-meet-ink mb-3">Host</h3>
              <div className="flex items-center gap-3 min-w-0">
                <Avatar className="h-11 w-11 shrink-0">
                  {meeting.hostPhoto ? (
                    <AvatarImage src={meeting.hostPhoto} alt={hostName} />
                  ) : (
                    <AvatarFallback className="bg-meet-tile text-white">
                      {hostInitials}
                    </AvatarFallback>
                  )}
                </Avatar>
                <div className="min-w-0">
                  <p className="font-medium text-meet-ink truncate" title={hostName}>{hostName}</p>
                  <p className="text-sm text-meet-mutedtext">Meeting host</p>
                </div>
              </div>
            </div>

            {/* Join panel */}
            <div className="p-4 bg-meet-lightbg rounded-2xl">
              {joinError && (
                <p role="alert" className="mb-3 rounded-xl border border-meet-red/40 bg-meet-red/5 px-3 py-2.5 text-sm text-meet-red">
                  {joinError}
                </p>
              )}
              <Button
                type="button"
                onClick={handleJoin}
                disabled={joining}
                className="w-full min-h-12 py-3 text-base rounded-full bg-meet-blue hover:bg-meet-blue-hover"
                size="lg"
              >
                <Video className="h-5 w-5 mr-2" aria-hidden />
                {joinLabel}
              </Button>
              <p className="text-xs text-meet-mutedtext mt-3 text-center">
                {willWait
                  ? 'The host will review your request before you enter.'
                  : 'Check your camera and microphone before joining.'}
              </p>
            </div>
            </div>
          </div>

          {/* Device Settings Dialog */}
          <Dialog open={showDeviceSettings} onOpenChange={setShowDeviceSettings}>
            <DialogContent className="max-w-[calc(100vw-2rem)] sm:max-w-md rounded-[24px]">
              <DialogHeader>
                <DialogTitle>Device settings</DialogTitle>
                <DialogDescription>
                  Select your preferred microphone and camera.
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-4 py-4">
                <div>
                  <Label htmlFor="microphone">Microphone</Label>
                  <Select
                    value={audioInput}
                    onValueChange={v => handleDeviceChange('audioinput', v)}
                  >
                    <SelectTrigger id="microphone" className="min-h-11">
                      <SelectValue placeholder="Select microphone" />
                    </SelectTrigger>
                    <SelectContent>
                      {audioInputs.length === 0 ? (
                        <SelectItem value="__none" disabled>No microphones detected</SelectItem>
                      ) : audioInputs.map((device, i) => (
                        <SelectItem key={device.deviceId} value={device.deviceId}>
                          {device.label || `Microphone ${i + 1}`}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label htmlFor="camera">Camera</Label>
                  <Select
                    value={videoInput}
                    onValueChange={v => handleDeviceChange('videoinput', v)}
                  >
                    <SelectTrigger id="camera" className="min-h-11">
                      <SelectValue placeholder="Select camera" />
                    </SelectTrigger>
                    <SelectContent>
                      {videoInputs.length === 0 ? (
                        <SelectItem value="__none" disabled>No cameras detected</SelectItem>
                      ) : videoInputs.map((device, i) => (
                        <SelectItem key={device.deviceId} value={device.deviceId}>
                          {device.label || `Camera ${i + 1}`}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="pt-2">
                  <Button type="button" onClick={() => setShowDeviceSettings(false)} className="w-full min-h-11 rounded-full">
                    Done
                  </Button>
                </div>
              </div>
            </DialogContent>
          </Dialog>
        </div>
      </div>
    </div>
  );
};

