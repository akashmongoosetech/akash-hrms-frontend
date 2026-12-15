import React, { useState, useEffect } from 'react';
import { Mic, Video, Settings, AlertCircle } from 'lucide-react';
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
import { ScrollArea } from '@/components/ui/scroll-area';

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

type SettingsTab = 'audio' | 'video' | 'meeting';

const meetingSettingsFrom = (settings: any) => ({
  allowGuests: settings?.allowGuests ?? true,
  waitingRoom: settings?.waitingRoom ?? true,
  allowChat: settings?.allowChat ?? true,
  allowScreenShare: settings?.allowScreenShare ?? true,
  allowSelfUnmute: settings?.allowSelfUnmute ?? false,
  allowCameraPublish: settings?.allowCameraPublish ?? true,
  lockMeeting: settings?.lockMeeting ?? false,
  joinBeforeHost: settings?.joinBeforeHost ?? true,
  muteOnEntry: settings?.muteOnEntry ?? true,
  videoOnEntry: settings?.videoOnEntry ?? false,
  maxParticipants: settings?.maxParticipants ?? 100,
});

/**
 * Meeting settings panel. Only controls backed by the live media/settings
 * pipeline are shown: microphone/camera device selection (re-produces the
 * track) and the host meeting toggles (emitted via `meeting:settings:update`).
 * Volume/noise/resolution/recording controls were removed — they were never
 * applied anywhere in the media pipeline.
 */
export const SettingsPanel: React.FC<SettingsPanelProps> = ({
  meeting,
  localParticipant,
  isHost,
  onSettingsChange,
  onDevicesChange,
}) => {
  const [activeTab, setActiveTab] = useState<SettingsTab>('audio');
  const [audioInputDevice, setAudioInputDevice] = useState('');
  const [videoInputDevice, setVideoInputDevice] = useState('');
  const [meetingSettings, setMeetingSettings] = useState(() => meetingSettingsFrom(meeting.settings));
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);

  // Resync when the host (or another client) updates settings server-side.
  useEffect(() => {
    setMeetingSettings(meetingSettingsFrom(meeting.settings));
  }, [meeting.settings]);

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

  const audioInputs = devices.filter(d => d.kind === 'audioinput' && d.deviceId);
  const videoInputs = devices.filter(d => d.kind === 'videoinput' && d.deviceId);

  useEffect(() => {
    if (!audioInputDevice && audioInputs.length > 0) setAudioInputDevice(audioInputs[0].deviceId);
  }, [audioInputs, audioInputDevice]);

  useEffect(() => {
    if (!videoInputDevice && videoInputs.length > 0) setVideoInputDevice(videoInputs[0].deviceId);
  }, [videoInputs, videoInputDevice]);

  const handleMeetingSettingChange = (key: string, value: any) => {
    const newSettings = { ...meetingSettings, [key]: value };
    setMeetingSettings(newSettings);
    onSettingsChange(newSettings);
  };

  return (
    <div className="flex flex-col h-full bg-meet-surface text-white">
      <div className="flex border-b border-meet-divider bg-meet-bg/60" role="tablist" aria-label="Settings">
        {([
          { id: 'audio', label: 'Audio', icon: Mic },
          { id: 'video', label: 'Video', icon: Video },
          { id: 'meeting', label: 'Meeting', icon: Settings },
        ] as Array<{ id: SettingsTab; label: string; icon: React.ComponentType<{ className?: string }> }>).map(tab => (
          <Button
            key={tab.id}
            variant={activeTab === tab.id ? 'default' : 'ghost'}
            className={`flex-1 min-h-11 py-2 px-2 text-sm h-auto gap-1.5 rounded-none ${activeTab === tab.id ? 'bg-meet-blue hover:bg-meet-blue-hover text-white' : 'text-meet-subtext hover:text-white'}`}
            role="tab"
            aria-selected={activeTab === tab.id}
            onClick={() => setActiveTab(tab.id)}
          >
            <tab.icon className="h-4 w-4 shrink-0" />
            {tab.label}
          </Button>
        ))}
      </div>

      <ScrollArea className="flex-1 overflow-y-auto p-4 space-y-6">
        {activeTab === 'audio' && (
          <div className="space-y-3">
            <h4 className="font-medium text-white">Microphone</h4>
            <div>
              <Label htmlFor="micInput" className="text-meet-subtext">Input device</Label>
              <Select
                value={audioInputDevice || undefined}
                onValueChange={v => { setAudioInputDevice(v); onDevicesChange?.('audioinput', v); }}
              >
                <SelectTrigger id="micInput" className="mt-1 min-h-11 bg-meet-elevated border-meet-divider text-white">
                  <SelectValue placeholder="Detecting microphones…" />
                </SelectTrigger>
                <SelectContent className="bg-meet-surface border-meet-divider text-white">
                  {audioInputs.length === 0 ? (
                    <SelectItem value="__none" disabled>No devices detected — allow microphone permission</SelectItem>
                  ) : audioInputs.map((device, i) => (
                    <SelectItem key={device.deviceId} value={device.deviceId}>
                      {device.label || `Microphone ${i + 1}`}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-xs text-meet-subtext mt-2">Switching devices restarts your microphone in this meeting.</p>
            </div>
          </div>
        )}
        {activeTab === 'video' && (
          <div className="space-y-3">
            <h4 className="font-medium text-white">Camera</h4>
            <div>
              <Label htmlFor="cameraInput" className="text-meet-subtext">Camera</Label>
              <Select
                value={videoInputDevice || undefined}
                onValueChange={v => { setVideoInputDevice(v); onDevicesChange?.('videoinput', v); }}
              >
                <SelectTrigger id="cameraInput" className="mt-1 min-h-11 bg-meet-elevated border-meet-divider text-white">
                  <SelectValue placeholder="Detecting cameras…" />
                </SelectTrigger>
                <SelectContent className="bg-meet-surface border-meet-divider text-white">
                  {videoInputs.length === 0 ? (
                    <SelectItem value="__none" disabled>No devices detected — allow camera permission</SelectItem>
                  ) : videoInputs.map((device, i) => (
                    <SelectItem key={device.deviceId} value={device.deviceId}>
                      {device.label || `Camera ${i + 1}`}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-xs text-meet-subtext mt-2">Switching devices restarts your camera in this meeting.</p>
            </div>
          </div>
        )}
        {activeTab === 'meeting' && (
          <MeetingSettingsPanel
            settings={meetingSettings}
            onChange={handleMeetingSettingChange}
            isHost={isHost ?? localParticipant?.settings?.canInviteOthers}
          />
        )}
      </ScrollArea>
    </div>
  );
};

const MeetingSettingsPanel: React.FC<{
  settings: any;
  onChange: (key: string, value: any) => void;
  isHost: boolean | undefined;
}> = ({ settings, onChange, isHost }) => {
  if (!isHost) {
    return (
      <div className="text-center py-12 px-4" role="status">
        <AlertCircle className="h-12 w-12 text-meet-subtext mx-auto mb-4" aria-hidden />
        <h4 className="font-medium text-white mb-2">Host only</h4>
        <p className="text-sm text-meet-subtext">Meeting settings can only be changed by the host.</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h4 className="font-medium text-white mb-4">Access control</h4>
        <div className="space-y-4">
          <SettingToggle label="Allow guest participants" description="Allow people without accounts to join" checked={settings.allowGuests} onChange={v => onChange('allowGuests', v)} />
          <SettingToggle label="Waiting room" description="Participants wait for host approval" checked={settings.waitingRoom} onChange={v => onChange('waitingRoom', v)} />
          <SettingToggle label="Lock meeting" description="Prevent new participants from joining" checked={settings.lockMeeting} onChange={v => onChange('lockMeeting', v)} />
          <SettingToggle label="Join before host" description="Participants can enter scheduled meetings before the host starts them" checked={settings.joinBeforeHost ?? true} onChange={v => onChange('joinBeforeHost', v)} />
        </div>
      </div>
      <Separator className="bg-meet-divider" />
      <div>
        <h4 className="font-medium text-white mb-4">Participant permissions</h4>
        <div className="space-y-4">
          <SettingToggle label="Allow chat" description="Participants can send messages" checked={settings.allowChat} onChange={v => onChange('allowChat', v)} />
          <SettingToggle label="Allow screen sharing" description="Participants can share their screen" checked={settings.allowScreenShare} onChange={v => onChange('allowScreenShare', v)} />
          <SettingToggle label="Allow self unmute" description="Participants can unmute themselves" checked={settings.allowSelfUnmute} onChange={v => onChange('allowSelfUnmute', v)} />
          <SettingToggle label="Allow camera" description="Participants can turn on their camera" checked={settings.allowCameraPublish} onChange={v => onChange('allowCameraPublish', v)} />
        </div>
      </div>
      <Separator className="bg-meet-divider" />
      <div>
        <h4 className="font-medium text-white mb-4">Entry settings</h4>
        <div className="space-y-4">
          <SettingToggle label="Mute on entry" description="Participants join muted" checked={settings.muteOnEntry} onChange={v => onChange('muteOnEntry', v)} />
          <SettingToggle label="Video on entry" description="Participants join with camera on" checked={settings.videoOnEntry} onChange={v => onChange('videoOnEntry', v)} />
        </div>
      </div>
      <Separator className="bg-meet-divider" />
      <div>
        <h4 className="font-medium text-white mb-4">Limits</h4>
        <div>
          <Label htmlFor="maxParticipants" className="text-meet-subtext">Max participants</Label>
          <Input
            id="maxParticipants"
            type="number"
            value={settings.maxParticipants}
            onChange={e => onChange('maxParticipants', parseInt(e.target.value) || 100)}
            min={2}
            max={500}
            className="w-[150px] mt-1 min-h-11 bg-meet-elevated border-meet-divider text-white"
          />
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
}> = ({ label, description, checked, onChange }) => {
  const id = React.useId();
  return (
    <div className="flex items-start gap-3">
      <div className="flex-1 min-w-0">
        <Label htmlFor={id} className="text-sm font-medium text-white cursor-pointer">{label}</Label>
        <p className="text-xs text-meet-subtext mt-0.5">{description}</p>
      </div>
      <Switch id={id} checked={checked} onCheckedChange={onChange} aria-label={label} />
    </div>
  );
};
