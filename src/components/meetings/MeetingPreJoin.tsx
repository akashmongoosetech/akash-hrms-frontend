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
}

export const MeetingPreJoin: React.FC<MeetingPreJoinProps> = ({
  meeting,
  onJoin,
  isGuest,
  setIsGuest,
  displayName,
  setDisplayName,
}) => {
  const [showDeviceSettings, setShowDeviceSettings] = useState(false);
  const [audioInput, setAudioInput] = useState<string>('default');
  const [videoInput, setVideoInput] = useState<string>('default');
  const [audioOutput, setAudioOutput] = useState<string>('default');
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

  useEffect(() => {
    const initDevices = async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: true,
          video: true,
        });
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
        const audioOutputs = deviceList.filter(d => d.kind === 'audiooutput');

        if (audioInputs.length > 0) setAudioInput(audioInputs[0].deviceId);
        if (videoInputs.length > 0) setVideoInput(videoInputs[0].deviceId);
        if (audioOutputs.length > 0) setAudioOutput(audioOutputs[0].deviceId);
      } catch (err) {
        console.error('Error accessing media devices:', err);
      }
    };

    initDevices();

    return () => {
      previewStreamRef.current?.getTracks().forEach(track => track.stop());
      previewStreamRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (previewStream && videoRef.current) {
      videoRef.current.srcObject = previewStream;
    }
  }, [previewStream]);

  const handleDeviceChange = async (type: 'audioinput' | 'videoinput' | 'audiooutput', deviceId: string) => {
    if (type === 'audiooutput') {
      setAudioOutput(deviceId);
      return;
    }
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
      alert('Please enter your name');
      return;
    }
    onJoin({
      name: displayName.trim(),
      isGuest,
      micEnabled,
      cameraEnabled,
      meetingPassword: meeting.passwordRequired ? meetingPassword : undefined,
    });
  };

  const audioInputs = devices.filter(d => d.kind === 'audioinput');
  const videoInputs = devices.filter(d => d.kind === 'videoinput');
  const audioOutputs = devices.filter(d => d.kind === 'audiooutput');

  return (
    <div className="min-h-screen bg-slate-100 flex items-center justify-center p-4">
      <div className="w-full max-w-4xl bg-white rounded-2xl shadow-xl overflow-hidden">
        {/* Header */}
        <div className="bg-gradient-to-r from-blue-600 to-indigo-600 text-white p-6">
          <div className="flex items-center justify-between">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <Video className="h-6 w-6" />
                <span className="text-sm opacity-90">Meeting Preview</span>
              </div>
              <h1 className="text-2xl font-bold truncate">{meeting.title}</h1>
              <p className="text-sm opacity-80 mt-1">Hosted by {meeting.hostName}</p>
            </div>
            <div className="flex items-center gap-2">
              <span className="px-3 py-1 bg-white/20 rounded-full text-sm">
                {meeting.participantCount} participants
              </span>
            </div>
          </div>
        </div>

        {/* Main Content */}
        <div className="p-6">
          <div className="grid lg:grid-cols-3 gap-6">
            {/* Video Preview */}
            <div className="lg:col-span-2 space-y-4">
              <div className="relative aspect-video bg-slate-900 rounded-xl overflow-hidden">
                {previewStream ? (
                  <video
                    ref={videoRef}
                    autoPlay
                    playsInline
                    muted
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center">
                    <div className="text-center text-slate-400">
                      <Video className="h-12 w-12 mx-auto mb-2" />
                      <p>Camera access needed</p>
                    </div>
                  </div>
                )}
                <div className="absolute bottom-4 left-4 right-4 flex justify-center gap-2">
                  <Button
                    variant={micEnabled ? 'default' : 'destructive'}
                    size="icon"
                    className="h-12 w-12"
                    onClick={toggleMic}
                  >
                    {micEnabled ? <Mic className="h-6 w-6" /> : <MicOff className="h-6 w-6" />}
                  </Button>
                  <Button
                    variant={cameraEnabled ? 'default' : 'destructive'}
                    size="icon"
                    className="h-12 w-12"
                    onClick={toggleCamera}
                  >
                    {cameraEnabled ? <Camera className="h-6 w-6" /> : <CameraOff className="h-6 w-6" />}
                  </Button>
                  <Button
                    variant="outline"
                    size="icon"
                    className="h-12 w-12 bg-white/10 text-white border-white/20 hover:bg-white/20"
                    onClick={() => setShowDeviceSettings(true)}
                  >
                    <Settings className="h-6 w-6" />
                  </Button>
                </div>
              </div>

              {/* Join Options */}
              <div className="grid sm:grid-cols-2 gap-4">
                <div className="p-4 bg-slate-50 rounded-xl">
                  <Label className="block text-sm font-medium text-slate-700 mb-2">
                    Join As
                  </Label>
                  <div className="grid grid-cols-2 gap-2">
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
                      <p className="text-xs text-slate-500">No account</p>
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
                      <p className="text-xs text-slate-500">Sign in</p>
                    </button>
                  </div>
                </div>

                {isGuest && (
                  <div className="p-4 bg-slate-50 rounded-xl">
                    <Label htmlFor="displayName" className="block text-sm font-medium text-slate-700 mb-2">
                      Your Name *
                    </Label>
                    <Input
                      id="displayName"
                      value={displayName}
                      onChange={e => setDisplayName(e.target.value)}
                      placeholder="Enter your name"
                      className="mt-1"
                    />
                  </div>
                )}

                {meeting.passwordRequired && (
                  <div className="p-4 bg-slate-50 rounded-xl">
                    <Label htmlFor="meetingPassword" className="block text-sm font-medium text-slate-700 mb-2">
                      Meeting Password *
                    </Label>
                    <Input
                      id="meetingPassword"
                      type="password"
                      value={meetingPassword}
                      onChange={e => setMeetingPassword(e.target.value)}
                      placeholder="Enter meeting password"
                      className="mt-1"
                      autoComplete="current-password"
                    />
                    <p className="text-xs text-slate-500 mt-1">This meeting is password protected.</p>
                  </div>
                )}
              </div>
            </div>

            {/* Device Settings Dialog */}
            <Dialog open={showDeviceSettings} onOpenChange={setShowDeviceSettings}>
              <DialogContent className="max-w-md">
                <DialogHeader>
                  <DialogTitle>Device Settings</DialogTitle>
                  <DialogDescription>
                    Select your preferred microphone, camera, and speaker
                  </DialogDescription>
                </DialogHeader>
                <div className="space-y-4 py-4">
                  <div>
                    <Label htmlFor="microphone">Microphone</Label>
                    <Select
                      value={audioInput}
                      onValueChange={v => handleDeviceChange('audioinput', v)}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select microphone" />
                      </SelectTrigger>
                      <SelectContent>
                        {audioInputs.map(device => (
                          <SelectItem key={device.deviceId} value={device.deviceId}>
                            {device.label || `Microphone ${audioInputs.indexOf(device) + 1}`}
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
                      <SelectTrigger>
                        <SelectValue placeholder="Select camera" />
                      </SelectTrigger>
                      <SelectContent>
                        {videoInputs.map(device => (
                          <SelectItem key={device.deviceId} value={device.deviceId}>
                            {device.label || `Camera ${videoInputs.indexOf(device) + 1}`}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label htmlFor="speaker">Speaker</Label>
                    <Select
                      value={audioOutput}
                      onValueChange={v => handleDeviceChange('audiooutput', v)}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select speaker" />
                      </SelectTrigger>
                      <SelectContent>
                        {audioOutputs.map(device => (
                          <SelectItem key={device.deviceId} value={device.deviceId}>
                            {device.label || `Speaker ${audioOutputs.indexOf(device) + 1}`}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="pt-4">
                    <Button onClick={() => setShowDeviceSettings(false)} className="w-full">
                      Done
                    </Button>
                  </div>
                </div>
              </DialogContent>
            </Dialog>
          </div>

          {/* Sidebar - Meeting Info */}
          <div className="space-y-4">
            <div className="p-4 bg-slate-50 rounded-xl">
              <h3 className="font-semibold text-slate-900 mb-4">Meeting Details</h3>
              <div className="space-y-3 text-sm">
                <div className="flex items-center gap-2 text-slate-600">
                  <Video className="h-4 w-4" />
                  <span>{meeting.meetingId}</span>
                </div>
                {meeting.scheduledAt && (
                  <div className="flex items-center gap-2 text-slate-600">
                    <Calendar className="h-4 w-4" />
                    <span>{new Date(meeting.scheduledAt).toLocaleDateString()}</span>
                  </div>
                )}
                {meeting.scheduledAt && (
                  <div className="flex items-center gap-2 text-slate-600">
                    <Clock className="h-4 w-4" />
                    <span>{new Date(meeting.scheduledAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                  </div>
                )}
                <div className="flex items-center gap-2 text-slate-600">
                  <Users className="h-4 w-4" />
                  <span>{meeting.participantCount} participants</span>
                </div>
                <div className="flex items-center gap-2 text-slate-600">
                  <Lock className="h-4 w-4" />
                  <span>{meeting.settings?.waitingRoom ? 'Waiting Room Enabled' : 'Open Meeting'}</span>
                </div>
              </div>
            </div>

            {/* Host Info */}
            <div className="p-4 bg-slate-50 rounded-xl">
              <h3 className="font-semibold text-slate-900 mb-3">Host</h3>
              <div className="flex items-center gap-3">
                <Avatar className="h-12 w-12">
                  {meeting.hostPhoto ? (
                    <AvatarImage src={meeting.hostPhoto} alt={meeting.hostName} />
                  ) : (
                    <AvatarFallback className="bg-blue-500 text-white">
                      {meeting.hostName.split(' ').map(n => n[0]).join('').toUpperCase()}
                    </AvatarFallback>
                  )}
                </Avatar>
                <div>
                  <p className="font-medium text-slate-900">{meeting.hostName}</p>
                  <p className="text-sm text-slate-500">Meeting Host</p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Join Button */}
        <div className="p-6 border-t border-slate-200">
          <Button
            onClick={handleJoin}
            className="w-full py-3 text-lg"
            size="lg"
          >
            <Video className="h-5 w-5 mr-2" />
            {isGuest ? 'Join as Guest' : 'Join Meeting'}
          </Button>
        </div>
      </div>
    </div>
  );
};

