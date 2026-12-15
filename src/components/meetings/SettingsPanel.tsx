import React, { useState, useEffect } from 'react';
import { Mic, Video, Monitor, Volume2, Settings, X, Check, Loader2, AlertCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Slider } from '@/components/ui/slider';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { useToast } from '../../hooks/use-toast';

interface Meeting {
  _id: string;
  meetingId: string;
  title: string;
  settings: any;
}

interface Participant {
  microphoneState: boolean;
  cameraState: boolean;
  settings: any;
}

interface SettingsPanelProps {
  meeting: Meeting;
  localParticipant: Participant | null;
  isHost?: boolean;
  onSettingsChange: (settings: any) => void;
  onDevicesChange?: (kind: 'audioinput' | 'videoinput', deviceId: string) => void;
}

export const SettingsPanel: React.FC<SettingsPanelProps> = ({
  meeting,
  localParticipant,
  isHost,
  onSettingsChange,
  onDevicesChange,
}) => {
  const [activeTab, setActiveTab] = useState<'audio' | 'video' | 'meeting' | 'recording'>('audio');
  const { toast } = useToast();

  const [audioSettings, setAudioSettings] = useState({
    inputDevice: 'default',
    outputDevice: 'default',
    inputVolume: 80,
    outputVolume: 80,
    noiseSuppression: true,
    echoCancellation: true,
    autoGainControl: true,
  });

  const [videoSettings, setVideoSettings] = useState({
    inputDevice: 'default',
    resolution: '720p',
    frameRate: 30,
    mirrorVideo: true,
    hardwareAcceleration: true,
  });

  const [meetingSettings, setMeetingSettings] = useState({
    allowGuests: meeting.settings?.allowGuests ?? true,
    waitingRoom: meeting.settings?.waitingRoom ?? true,
    allowChat: meeting.settings?.allowChat ?? true,
    allowScreenShare: meeting.settings?.allowScreenShare ?? true,
    allowSelfUnmute: meeting.settings?.allowSelfUnmute ?? false,
    allowCameraPublish: meeting.settings?.allowCameraPublish ?? true,
    lockMeeting: meeting.settings?.lockMeeting ?? false,
    joinBeforeHost: meeting.settings?.joinBeforeHost ?? true,
    muteOnEntry: meeting.settings?.muteOnEntry ?? true,
    videoOnEntry: meeting.settings?.videoOnEntry ?? false,
    maxParticipants: meeting.settings?.maxParticipants ?? 100,
  });

  const [recordingSettings, setRecordingSettings] = useState({
    enabled: meeting.settings?.recordingEnabled ?? false,
    autoRecord: false,
    recordAudio: true,
    recordVideo: true,
    recordChat: true,
    storageLocation: 'cloud',
  });

  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [testingAudio, setTestingAudio] = useState(false);

  useEffect(() => {
    const enumerateDevices = async () => {
      try {
        const deviceList = await navigator.mediaDevices.enumerateDevices();
        setDevices(deviceList);
      } catch (err) {
        console.error('Error enumerating devices:', err);
      }
    };

    enumerateDevices();
    navigator.mediaDevices.addEventListener('devicechange', enumerateDevices);
    return () => navigator.mediaDevices.removeEventListener('devicechange', enumerateDevices);
  }, []);

  const audioInputs = devices.filter(d => d.kind === 'audioinput');
  const videoInputs = devices.filter(d => d.kind === 'videoinput');
  const audioOutputs = devices.filter(d => d.kind === 'audiooutput');

  const handleAudioSettingChange = (key: string, value: any) => {
    setAudioSettings(prev => ({ ...prev, [key]: value }));
    if (key === 'inputDevice' && value && value !== 'default') {
      onDevicesChange?.('audioinput', value);
    }
  };

  const handleVideoSettingChange = (key: string, value: any) => {
    setVideoSettings(prev => ({ ...prev, [key]: value }));
    if (key === 'inputDevice' && value && value !== 'default') {
      onDevicesChange?.('videoinput', value);
    }
  };

  const handleMeetingSettingChange = (key: string, value: any) => {
    const newSettings = { ...meetingSettings, [key]: value };
    setMeetingSettings(newSettings);
    onSettingsChange(newSettings);
  };

  const handleRecordingSettingChange = (key: string, value: any) => {
    const newSettings = { ...recordingSettings, [key]: value };
    setRecordingSettings(newSettings);
    onSettingsChange({ ...meeting.settings, ...newSettings, recordingEnabled: newSettings.enabled });
  };

  const testAudio = async () => {
    setTestingAudio(true);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { deviceId: audioSettings.inputDevice === 'default' ? undefined : { exact: audioSettings.inputDevice } },
      });
      const audioContext = new AudioContext();
      const source = audioContext.createMediaStreamSource(stream);
      const analyser = audioContext.createAnalyser();
      source.connect(analyser);

      const canvas = document.createElement('canvas');
      canvas.width = 200;
      canvas.height = 50;
      const ctx = canvas.getContext('2d')!;

      const draw = () => {
        if (!testingAudio) return;
        const buffer = new Uint8Array(analyser.frequencyBinCount);
        analyser.getByteFrequencyData(buffer);
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.fillStyle = '#3b82f6';
        buffer.forEach((value, i) => {
          const x = (i / buffer.length) * canvas.width;
          const h = (value / 255) * canvas.height;
          ctx.fillRect(x, canvas.height - h, canvas.width / buffer.length, h);
        });
        requestAnimationFrame(draw);
      };
      draw();

      setTimeout(() => {
        stream.getTracks().forEach(t => t.stop());
        audioContext.close();
        setTestingAudio(false);
      }, 3000);
    } catch (err) {
      console.error('Audio test failed:', err);
      setTestingAudio(false);
    }
  };

  return (
    <div className="flex flex-col h-full bg-slate-950">
      <div className="flex border-b border-slate-800 bg-slate-900/50 px-3">
        {[
          { id: 'audio', label: 'Audio', icon: Mic },
          { id: 'video', label: 'Video', icon: Video },
          { id: 'meeting', label: 'Meeting', icon: Settings },
          { id: 'recording', label: 'Recording', icon: Monitor },
        ].map(tab => (
          <Button
            key={tab.id}
            variant={activeTab === tab.id ? 'default' : 'ghost'}
            className="flex-1 py-2 px-3 text-sm h-auto gap-1"
            onClick={() => setActiveTab(tab.id as any)}
          >
            <tab.icon className="h-4 w-4" />
            {tab.label}
          </Button>
        ))}
      </div>

      <ScrollArea className="flex-1 overflow-y-auto p-4 space-y-6">
        {activeTab === 'audio' && (
          <AudioSettingsPanel
            settings={audioSettings}
            onChange={handleAudioSettingChange}
            devices={{ audioInputs, audioOutputs }}
            testing={testingAudio}
            onTest={testAudio}
          />
        )}
        {activeTab === 'video' && (
          <VideoSettingsPanel
            settings={videoSettings}
            onChange={handleVideoSettingChange}
            devices={{ videoInputs }}
          />
        )}
        {activeTab === 'meeting' && (
          <MeetingSettingsPanel
            settings={meetingSettings}
            onChange={handleMeetingSettingChange}
            isHost={isHost ?? localParticipant?.settings?.canInviteOthers}
          />
        )}
        {activeTab === 'recording' && (
          <RecordingSettingsPanel
            settings={recordingSettings}
            onChange={handleRecordingSettingChange}
            isHost={isHost ?? localParticipant?.settings?.canInviteOthers}
          />
        )}
      </ScrollArea>
    </div>
  );
};

const AudioSettingsPanel: React.FC<{
  settings: any;
  onChange: (key: string, value: any) => void;
  devices: { audioInputs: MediaDeviceInfo[]; audioOutputs: MediaDeviceInfo[] };
  testing: boolean;
  onTest: () => void;
}> = ({ settings, onChange, devices, testing, onTest }) => (
  <div className="space-y-6">
    <div>
      <h4 className="font-medium text-slate-100 mb-4">Microphone</h4>
      <div className="space-y-3">
        <div>
          <Label htmlFor="micInput">Input Device</Label>
          <Select value={settings.inputDevice} onValueChange={v => onChange('inputDevice', v)}>
            <SelectTrigger>
              <SelectValue placeholder="Select microphone" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="default">Default</SelectItem>
              {devices.audioInputs.map(device => (
                <SelectItem key={device.deviceId} value={device.deviceId}>
                  {device.label || `Microphone ${devices.audioInputs.indexOf(device) + 1}`}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div>
          <Label htmlFor="micVolume">Input Volume</Label>
          <Slider
            value={[settings.inputVolume]}
            onValueChange={([v]) => onChange('inputVolume', v)}
            min={0}
            max={100}
            step={1}
            className="w-full"
          />
          <div className="flex justify-between text-xs text-slate-500">
            <span>0%</span>
            <span>{settings.inputVolume}%</span>
            <span>100%</span>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={onTest} disabled={testing} className="w-full">
            {testing ? 'Testing...' : 'Test Microphone'}
          </Button>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <label className="flex items-center gap-2 text-sm">
            <Switch checked={settings.noiseSuppression} onCheckedChange={v => onChange('noiseSuppression', v)} />
            <span>Noise Suppression</span>
          </label>
          <label className="flex items-center gap-2 text-sm">
            <Switch checked={settings.echoCancellation} onCheckedChange={v => onChange('echoCancellation', v)} />
            <span>Echo Cancellation</span>
          </label>
          <label className="flex items-center gap-2 text-sm">
            <Switch checked={settings.autoGainControl} onCheckedChange={v => onChange('autoGainControl', v)} />
            <span>Auto Gain Control</span>
          </label>
        </div>
      </div>
    </div>
    <Separator />
    <div>
      <h4 className="font-medium text-slate-100 mb-4">Speaker</h4>
      <div className="space-y-3">
        <div>
          <Label htmlFor="speakerOutput">Output Device</Label>
          <Select value={settings.outputDevice} onValueChange={v => onChange('outputDevice', v)}>
            <SelectTrigger>
              <SelectValue placeholder="Select speaker" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="default">Default</SelectItem>
              {devices.audioOutputs.map(device => (
                <SelectItem key={device.deviceId} value={device.deviceId}>
                  {device.label || `Speaker ${devices.audioOutputs.indexOf(device) + 1}`}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div>
          <Label htmlFor="speakerVolume">Output Volume</Label>
          <Slider
            value={[settings.outputVolume]}
            onValueChange={([v]) => onChange('outputVolume', v)}
            min={0}
            max={100}
            step={1}
            className="w-full"
          />
          <div className="flex justify-between text-xs text-slate-500">
            <span>0%</span>
            <span>{settings.outputVolume}%</span>
            <span>100%</span>
          </div>
        </div>
      </div>
    </div>
  </div>
);

const VideoSettingsPanel: React.FC<{
  settings: any;
  onChange: (key: string, value: any) => void;
  devices: { videoInputs: MediaDeviceInfo[] };
}> = ({ settings, onChange, devices }) => (
  <div className="space-y-6">
    <div>
      <h4 className="font-medium text-slate-100 mb-4">Camera</h4>
      <div className="space-y-3">
        <div>
          <Label htmlFor="cameraInput">Camera</Label>
          <Select value={settings.inputDevice} onValueChange={v => onChange('inputDevice', v)}>
            <SelectTrigger>
              <SelectValue placeholder="Select camera" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="default">Default</SelectItem>
              {devices.videoInputs.map(device => (
                <SelectItem key={device.deviceId} value={device.deviceId}>
                  {device.label || `Camera ${devices.videoInputs.indexOf(device) + 1}`}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div>
          <Label htmlFor="resolution">Resolution</Label>
          <Select value={settings.resolution} onValueChange={v => onChange('resolution', v)}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="360p">360p (Low)</SelectItem>
              <SelectItem value="480p">480p (Standard)</SelectItem>
              <SelectItem value="720p">720p (HD)</SelectItem>
              <SelectItem value="1080p">1080p (Full HD)</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div>
          <Label htmlFor="frameRate">Frame Rate</Label>
          <Select value={settings.frameRate.toString()} onValueChange={v => onChange('frameRate', parseInt(v))}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="15">15 fps</SelectItem>
              <SelectItem value="24">24 fps</SelectItem>
              <SelectItem value="30">30 fps</SelectItem>
              <SelectItem value="60">60 fps</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <label className="flex items-center gap-2 text-sm">
            <Switch checked={settings.mirrorVideo} onCheckedChange={v => onChange('mirrorVideo', v)} />
            <span>Mirror My Video</span>
          </label>
          <label className="flex items-center gap-2 text-sm">
            <Switch checked={settings.hardwareAcceleration} onCheckedChange={v => onChange('hardwareAcceleration', v)} />
            <span>Hardware Acceleration</span>
          </label>
        </div>
      </div>
    </div>
  </div>
);

const MeetingSettingsPanel: React.FC<{
  settings: any;
  onChange: (key: string, value: any) => void;
  isHost: boolean | undefined;
}> = ({ settings, onChange, isHost }) => {
  if (!isHost) {
    return (
      <div className="text-center py-12">
        <AlertCircle className="h-12 w-12 text-slate-500 mx-auto mb-4" />
        <h4 className="font-medium text-slate-100 mb-2">Host Only</h4>
        <p className="text-slate-500">Meeting settings can only be changed by the host</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h4 className="font-medium text-slate-100 mb-4">Access Control</h4>
        <div className="space-y-3">
          <SettingToggle label="Allow Guest Participants" description="Allow people without accounts to join" checked={settings.allowGuests} onChange={v => onChange('allowGuests', v)} />
          <SettingToggle label="Waiting Room" description="Participants wait for host approval" checked={settings.waitingRoom} onChange={v => onChange('waitingRoom', v)} />
          <SettingToggle label="Lock Meeting" description="Prevent new participants from joining" checked={settings.lockMeeting} onChange={v => onChange('lockMeeting', v)} />
          <SettingToggle label="Join Before Host" description="Participants can enter scheduled meetings before the host starts them" checked={settings.joinBeforeHost ?? true} onChange={v => onChange('joinBeforeHost', v)} />
        </div>
      </div>
      <Separator />
      <div>
        <h4 className="font-medium text-slate-100 mb-4">Participant Permissions</h4>
        <div className="space-y-3">
          <SettingToggle label="Allow Chat" description="Participants can send messages" checked={settings.allowChat} onChange={v => onChange('allowChat', v)} />
          <SettingToggle label="Allow Screen Sharing" description="Participants can share their screen" checked={settings.allowScreenShare} onChange={v => onChange('allowScreenShare', v)} />
          <SettingToggle label="Allow Self Unmute" description="Participants can unmute themselves" checked={settings.allowSelfUnmute} onChange={v => onChange('allowSelfUnmute', v)} />
          <SettingToggle label="Allow Camera" description="Participants can turn on camera" checked={settings.allowCameraPublish} onChange={v => onChange('allowCameraPublish', v)} />
        </div>
      </div>
      <Separator />
      <div>
        <h4 className="font-medium text-slate-100 mb-4">Entry Settings</h4>
        <div className="space-y-3">
          <SettingToggle label="Mute on Entry" description="Participants join muted" checked={settings.muteOnEntry} onChange={v => onChange('muteOnEntry', v)} />
          <SettingToggle label="Video on Entry" description="Participants join with camera on" checked={settings.videoOnEntry} onChange={v => onChange('videoOnEntry', v)} />
        </div>
      </div>
      <Separator />
      <div>
        <h4 className="font-medium text-slate-100 mb-4">Limits</h4>
        <div>
          <Label htmlFor="maxParticipants">Max Participants</Label>
          <Input
            id="maxParticipants"
            type="number"
            value={settings.maxParticipants}
            onChange={e => onChange('maxParticipants', parseInt(e.target.value) || 100)}
            min={2}
            max={500}
            className="w-[150px] mt-1"
          />
        </div>
      </div>
    </div>
  );
};

const RecordingSettingsPanel: React.FC<{
  settings: any;
  onChange: (key: string, value: any) => void;
  isHost: boolean | undefined;
}> = ({ settings, onChange, isHost }) => {
  if (!isHost) {
    return (
      <div className="text-center py-12">
        <AlertCircle className="h-12 w-12 text-slate-500 mx-auto mb-4" />
        <h4 className="font-medium text-slate-100 mb-2">Host Only</h4>
        <p className="text-slate-500">Recording settings can only be changed by the host</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h4 className="font-medium text-slate-100 mb-4">Recording</h4>
        <div className="space-y-3">
          <SettingToggle label="Enable Recording" description="Allow meeting recording" checked={settings.enabled} onChange={v => onChange('enabled', v)} />
          <SettingToggle label="Auto Record" description="Automatically start recording when meeting begins" checked={settings.autoRecord} onChange={v => onChange('autoRecord', v)} />
        </div>
      </div>
      <Separator />
      <div>
        <h4 className="font-medium text-slate-100 mb-4">Record Content</h4>
        <div className="space-y-3">
          <SettingToggle label="Record Audio" description="Record meeting audio" checked={settings.recordAudio} onChange={v => onChange('recordAudio', v)} />
          <SettingToggle label="Record Video" description="Record meeting video" checked={settings.recordVideo} onChange={v => onChange('recordVideo', v)} />
          <SettingToggle label="Record Chat" description="Record chat messages" checked={settings.recordChat} onChange={v => onChange('recordChat', v)} />
        </div>
      </div>
      <Separator />
      <div>
        <h4 className="font-medium text-slate-100 mb-4">Storage</h4>
        <div>
          <Label htmlFor="storageLocation">Storage Location</Label>
          <Select value={settings.storageLocation} onValueChange={v => onChange('storageLocation', v)}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="cloud">Cloud Storage</SelectItem>
              <SelectItem value="local">Local Download</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>
    </div>
  );
};

const SettingToggle: React.FC<{
  label: string;
  description: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}> = ({ label, description, checked, onChange }) => (
  <label className="flex items-start gap-3 cursor-pointer">
    <div className="flex-1">
      <p className="text-sm font-medium text-slate-100">{label}</p>
      <p className="text-xs text-slate-500">{description}</p>
    </div>
    <Switch checked={checked} onCheckedChange={onChange} />
  </label>
);