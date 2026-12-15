import React, { useState, useEffect } from 'react';
import API from '../../utils/api';
import { Calendar, Clock, Users, Loader2, Lock, Mic, Video, Settings } from 'lucide-react';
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
  DialogFooter,
} from '@/components/ui/dialog';
import {
  Switch,
} from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { Separator } from '@/components/ui/separator';
import { format, addMinutes, startOfHour, parseISO } from 'date-fns';
import { useToast } from '../../hooks/use-toast';
import { useNavigate } from 'react-router-dom';

interface MeetingCreateDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
  /** Initial tab when creating. */
  presetType?: 'instant' | 'scheduled';
  /** When set, the dialog edits this meeting instead of creating one. */
  meeting?: any | null;
}

interface PickerUser {
  _id: string;
  firstName?: string;
  lastName?: string;
  email?: string;
  name?: string;
}

export const MeetingCreateDialog: React.FC<MeetingCreateDialogProps> = ({
  isOpen,
  onClose,
  onSuccess,
  presetType = 'instant',
  meeting,
}) => {
  const navigate = useNavigate();
  const isEdit = !!meeting;
  const [activeTab, setActiveTab] = useState<'instant' | 'scheduled'>(presetType);
  const [loading, setLoading] = useState(false);
  const { toast } = useToast();
  const [meetingPassword, setMeetingPassword] = useState('');
  const [pickerUsers, setPickerUsers] = useState<PickerUser[]>([]);
  const [pickerLoading, setPickerLoading] = useState(false);
  const [pickerError, setPickerError] = useState(false);
  const [pickerSearch, setPickerSearch] = useState('');
  const [selectedParticipantIds, setSelectedParticipantIds] = useState<string[]>([]);

  const [formData, setFormData] = useState({
    title: '',
    description: '',
    meetingType: 'instant' as 'instant' | 'scheduled' | 'personal',
    scheduledAt: '',
    startTime: '',
    duration: 60,
    timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    settings: {
      allowGuests: true,
      waitingRoom: true,
      allowChat: true,
      allowScreenShare: true,
      allowSelfUnmute: false,
      allowCameraPublish: true,
      lockMeeting: false,
      joinBeforeHost: true,
      muteOnEntry: true,
      videoOnEntry: false,
      recordingEnabled: false,
      maxParticipants: 100,
    },
  });

  const [errors, setErrors] = useState<Record<string, string>>({});

  const validateForm = () => {
    const newErrors: Record<string, string> = {};
    if (!formData.title.trim()) {
      newErrors.title = 'Meeting title is required';
    }
    if (activeTab === 'scheduled' && !formData.scheduledAt) {
      newErrors.scheduledAt = 'Date is required for scheduled meetings';
    }
    if (activeTab === 'scheduled' && !formData.startTime) {
      newErrors.startTime = 'Start time is required for scheduled meetings';
    }
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateForm()) return;

    setLoading(true);
    try {
      const submitData = {
        title: formData.title.trim(),
        description: formData.description,
        meetingType: isEdit ? meeting.meetingType : activeTab === 'instant' ? 'instant' : 'scheduled',
        scheduledAt: activeTab === 'scheduled' ? `${formData.scheduledAt}T${formData.startTime}:00` : null,
        duration: activeTab === 'scheduled' ? formData.duration : 0,
        timeZone: formData.timeZone,
        settings: formData.settings,
        participantIds: selectedParticipantIds,
        ...(meetingPassword.trim() ? { meetingPassword: meetingPassword.trim() } : {}),
      };

      if (isEdit) {
        await API.put(`/meetings/${meeting._id}`, submitData);
        toast({ title: 'Meeting Updated', description: 'Meeting changes saved successfully' });
        onSuccess?.();
        onClose();
        return;
      }

      const response = await API.post('/meetings', submitData);
      toast({
        title: 'Meeting Created',
        description: `${activeTab === 'instant' ? 'Instant' : 'Scheduled'} meeting created successfully`,
      });
      onSuccess?.();
      onClose();
      if (activeTab === 'instant') {
        navigate(`/meeting/join/${response.data.meeting.meetingId}`);
      }
    } catch (error: any) {
      console.error('Error creating meeting:', error);
      toast({
        title: 'Error',
        description: error.response?.data?.message || (isEdit ? 'Failed to update meeting' : 'Failed to create meeting'),
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  const handleInputChange = (field: string, value: any) => {
    setFormData(prev => ({
      ...prev,
      [field]: value,
    }));
    if (errors[field]) {
      setErrors(prev => ({ ...prev, [field]: '' }));
    }
  };

  const handleSettingChange = (key: string, value: boolean | number) => {
    setFormData(prev => ({
      ...prev,
      settings: { ...prev.settings, [key]: value },
    }));
  };

  const now = new Date();
  const defaultStartTime = format(startOfHour(addMinutes(now, 15)), 'HH:mm');
  const defaultDate = format(now, 'yyyy-MM-dd');

  useEffect(() => {
    if (!formData.startTime) {
      setFormData(prev => ({ ...prev, startTime: defaultStartTime }));
    }
    if (!formData.scheduledAt && activeTab === 'scheduled') {
      setFormData(prev => ({ ...prev, scheduledAt: defaultDate }));
    }
  }, [activeTab]);

  // Initialise from preset / edited meeting and load the participant picker.
  useEffect(() => {
    if (!isOpen) return;
    setErrors({});
    setMeetingPassword('');
    setPickerSearch('');
    if (meeting) {
      const scheduled = meeting.scheduledAt ? parseISO(meeting.scheduledAt) : null;
      setActiveTab(meeting.meetingType === 'scheduled' ? 'scheduled' : 'instant');
      setFormData(prev => ({
        ...prev,
        title: meeting.title || '',
        description: meeting.description || '',
        meetingType: meeting.meetingType,
        scheduledAt: scheduled ? format(scheduled, 'yyyy-MM-dd') : '',
        startTime: scheduled ? format(scheduled, 'HH:mm') : defaultStartTime,
        duration: meeting.duration ? Math.max(15, Math.round(meeting.duration / 60)) : 60,
        timeZone: meeting.timeZone || prev.timeZone,
        settings: { ...prev.settings, ...(meeting.settings || {}) },
      }));
      setSelectedParticipantIds(meeting.invitedUserIds || meeting.invitedUsers?.map((u: any) => u._id || u) || []);
    } else {
      setActiveTab(presetType);
      setFormData(prev => ({
        ...prev,
        title: '',
        description: '',
        scheduledAt: presetType === 'scheduled' ? defaultDate : '',
        startTime: defaultStartTime,
        duration: 60,
        // Reset settings too: toggles from a previous create/edit session
        // (e.g. Lock Meeting) must not silently carry into a new meeting.
        settings: {
          allowGuests: true,
          waitingRoom: true,
          allowChat: true,
          allowScreenShare: true,
          allowSelfUnmute: false,
          allowCameraPublish: true,
          lockMeeting: false,
      joinBeforeHost: true,
          muteOnEntry: true,
          videoOnEntry: false,
          recordingEnabled: false,
          maxParticipants: 100,
        },
      }));
      setSelectedParticipantIds([]);
    }
    let cancelled = false;
    setPickerLoading(true);
    setPickerError(false);
    API.get('/users?limit=200')
      .then(res => {
        if (!cancelled) setPickerUsers(res.data.users || []);
      })
      .catch(() => {
        if (!cancelled) { setPickerUsers([]); setPickerError(true); }
      })
      .finally(() => { if (!cancelled) setPickerLoading(false); });
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  const toggleParticipant = (id: string) => {
    setSelectedParticipantIds(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);
  };

  const filteredPickerUsers = pickerUsers.filter(u => {
    const label = `${u.firstName || ''} ${u.lastName || ''} ${u.email || ''}`.toLowerCase();
    return label.includes(pickerSearch.toLowerCase());
  });

  return (
    <Dialog open={isOpen} onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent className="max-w-[calc(100vw-2rem)] sm:max-w-2xl max-h-[90dvh] overflow-y-auto rounded-[24px]">
        <DialogHeader>
          <DialogTitle>{isEdit ? 'Edit meeting' : activeTab === 'instant' ? 'Start instant meeting' : 'Schedule meeting'}</DialogTitle>
          <DialogDescription>
            {activeTab === 'instant'
              ? 'Start a meeting right now and invite participants'
              : 'Schedule a meeting for a future date and time'}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit}>
          <div className="space-y-4 py-2">
            {/* Meeting Type Tabs */}
            <div className="flex border-b border-meet-divider" role="tablist" aria-label="Meeting type">
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'instant'}
                className={`flex-1 min-h-11 py-2 px-4 text-sm font-medium border-b-2 transition-colors ${
                  activeTab === 'instant'
                    ? 'border-meet-blue text-meet-blue'
                    : 'border-transparent text-meet-mutedtext hover:text-meet-ink'
                }`}
                onClick={() => setActiveTab('instant')}
              >
                <Video className="h-4 w-4 mr-2 inline" aria-hidden />
                Instant
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'scheduled'}
                className={`flex-1 min-h-11 py-2 px-4 text-sm font-medium border-b-2 transition-colors ${
                  activeTab === 'scheduled'
                    ? 'border-meet-blue text-meet-blue'
                    : 'border-transparent text-meet-mutedtext hover:text-meet-ink'
                }`}
                onClick={() => setActiveTab('scheduled')}
              >
                <Calendar className="h-4 w-4 mr-2 inline" aria-hidden />
                Scheduled
              </button>
            </div>

            {/* Basic Info */}
            <div className="space-y-4">
              <div>
                <Label htmlFor="title">Meeting title *</Label>
                <Input
                  id="title"
                  value={formData.title}
                  onChange={e => handleInputChange('title', e.target.value)}
                  placeholder="Enter meeting title"
                  className="mt-1 min-h-11"
                  aria-invalid={!!errors.title}
                  aria-describedby={errors.title ? 'titleError' : undefined}
                />
                {errors.title && <p id="titleError" role="alert" className="text-sm text-meet-red mt-1">{errors.title}</p>}
              </div>

              <div>
                <Label htmlFor="description">Description (optional)</Label>
                <Textarea
                  id="description"
                  value={formData.description}
                  onChange={e => handleInputChange('description', e.target.value)}
                  placeholder="Add a description or agenda"
                  className="mt-1"
                  rows={3}
                />
              </div>

              <div>
                <Label htmlFor="meetingPassword">Meeting password (optional)</Label>
                <Input
                  id="meetingPassword"
                  type="password"
                  value={meetingPassword}
                  onChange={e => setMeetingPassword(e.target.value)}
                  placeholder={isEdit ? 'Leave blank to keep current password' : 'Set a password for this meeting'}
                  className="mt-1 min-h-11"
                  autoComplete="new-password"
                />
                <p className="text-xs text-meet-mutedtext mt-1.5">Participants must enter this password to join. The host is exempt.</p>
              </div>

              {/* Scheduled Meeting Fields */}
              {activeTab === 'scheduled' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="scheduledAt">Date *</Label>
                    <Input
                      id="scheduledAt"
                      type="date"
                      value={formData.scheduledAt}
                      onChange={e => handleInputChange('scheduledAt', e.target.value)}
                      min={defaultDate}
                      className="mt-1 min-h-11"
                      aria-invalid={!!errors.scheduledAt}
                      aria-describedby={errors.scheduledAt ? 'scheduledAtError' : undefined}
                    />
                    {errors.scheduledAt && <p id="scheduledAtError" role="alert" className="text-sm text-meet-red mt-1">{errors.scheduledAt}</p>}
                  </div>
                  <div>
                    <Label htmlFor="startTime">Start time *</Label>
                    <Input
                      id="startTime"
                      type="time"
                      value={formData.startTime}
                      onChange={e => handleInputChange('startTime', e.target.value)}
                      className="mt-1 min-h-11"
                      aria-invalid={!!errors.startTime}
                      aria-describedby={errors.startTime ? 'startTimeError' : undefined}
                    />
                    {errors.startTime && <p id="startTimeError" role="alert" className="text-sm text-meet-red mt-1">{errors.startTime}</p>}
                  </div>
                  <div>
                    <Label htmlFor="duration">Duration (minutes)</Label>
                    <Select
                      value={formData.duration.toString()}
                      onValueChange={v => handleInputChange('duration', parseInt(v))}
                    >
                      <SelectTrigger id="duration" className="mt-1 min-h-11">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {[15, 30, 45, 60, 90, 120, 180, 240].map(d => (
                          <SelectItem key={d} value={d.toString()}>{d} minutes</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label htmlFor="timeZone">Time zone</Label>
                    <Input
                      id="timeZone"
                      value={formData.timeZone}
                      onChange={e => handleInputChange('timeZone', e.target.value)}
                      className="mt-1 min-h-11"
                      readOnly
                    />
                  </div>
                </div>
              )}

              <Separator />

              {/* Settings */}
              <div>
                <h4 className="font-medium text-meet-ink mb-3 flex items-center gap-2">
                  <Settings className="h-4 w-4" aria-hidden />
                  Meeting settings
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <SettingToggle
                    label="Allow Guest Participants"
                    description="Allow people without HRMS accounts to join"
                    icon={Users}
                    checked={formData.settings.allowGuests}
                    onChange={v => handleSettingChange('allowGuests', v)}
                  />
                  <SettingToggle
                    label="Enable Waiting Room"
                    description="Participants wait for host approval before joining"
                    icon={Clock}
                    checked={formData.settings.waitingRoom}
                    onChange={v => handleSettingChange('waitingRoom', v)}
                  />
                  <SettingToggle
                    label="Allow Chat"
                    description="Participants can send messages during the meeting"
                    icon={Users}
                    checked={formData.settings.allowChat}
                    onChange={v => handleSettingChange('allowChat', v)}
                  />
                  <SettingToggle
                    label="Allow Screen Sharing"
                    description="Participants can share their screen"
                    icon={Video}
                    checked={formData.settings.allowScreenShare}
                    onChange={v => handleSettingChange('allowScreenShare', v)}
                  />
                  <SettingToggle
                    label="Allow Self Unmute"
                    description="Participants can unmute themselves"
                    icon={Mic}
                    checked={formData.settings.allowSelfUnmute}
                    onChange={v => handleSettingChange('allowSelfUnmute', v)}
                  />
                  <SettingToggle
                    label="Allow Camera"
                    description="Participants can turn on their camera"
                    icon={Video}
                    checked={formData.settings.allowCameraPublish}
                    onChange={v => handleSettingChange('allowCameraPublish', v)}
                  />
                  <SettingToggle
                    label="Lock Meeting"
                    description="Prevent new participants from joining"
                    icon={Lock}
                    checked={formData.settings.lockMeeting}
                    onChange={v => handleSettingChange('lockMeeting', v)}
                  />
                  <SettingToggle
                    label="Join Before Host"
                    description="Participants can enter scheduled meetings before the host starts them"
                    icon={Users}
                    checked={formData.settings.joinBeforeHost ?? true}
                    onChange={v => handleSettingChange('joinBeforeHost', v)}
                  />
                  <SettingToggle
                    label="Mute on Entry"
                    description="Participants join with microphone muted"
                    icon={Mic}
                    checked={formData.settings.muteOnEntry}
                    onChange={v => handleSettingChange('muteOnEntry', v)}
                  />
                  <SettingToggle
                    label="Video on Entry"
                    description="Participants join with camera on"
                    icon={Video}
                    checked={formData.settings.videoOnEntry}
                    onChange={v => handleSettingChange('videoOnEntry', v)}
                  />
                </div>
                <div className="mt-4">
                  <Label htmlFor="maxParticipants">Max participants</Label>
                  <Input
                    id="maxParticipants"
                    type="number"
                    value={formData.settings.maxParticipants}
                    onChange={e => handleSettingChange('maxParticipants', parseInt(e.target.value) || 100)}
                    className="mt-1 w-[150px] min-h-11"
                    min={2}
                    max={500}
                  />
                </div>
              </div>
            </div>

              {/* Participants */}
              <div>
                <Label htmlFor="participantSearch">Invite participants (optional)</Label>
                <p className="text-xs text-meet-mutedtext mt-1">
                  Invited employees see this meeting in their list. Anyone with the join link can also join as a guest when guest access is enabled.
                </p>
                <Input
                  id="participantSearch"
                  type="search"
                  value={pickerSearch}
                  onChange={e => setPickerSearch(e.target.value)}
                  placeholder="Search employees by name or email"
                  className="mt-2 min-h-11"
                  aria-label="Search employees to invite"
                />
                <div className="mt-2 max-h-44 overflow-y-auto border border-meet-divider rounded-xl divide-y divide-meet-divider/60">
                  {pickerLoading ? (
                    <p className="px-3 py-3 text-sm text-meet-mutedtext flex items-center gap-2" role="status">
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> Loading employees…
                    </p>
                  ) : pickerError ? (
                    <p className="px-3 py-3 text-sm text-meet-red" role="alert">
                      Could not load employees. You can still create the meeting without invites.
                    </p>
                  ) : filteredPickerUsers.length === 0 ? (
                    <p className="px-3 py-3 text-sm text-meet-mutedtext">No employees match your search.</p>
                  ) : filteredPickerUsers.map(user => {
                    const label = `${user.firstName || ''} ${user.lastName || ''}`.trim() || user.name || user.email || user._id;
                    const checked = selectedParticipantIds.includes(user._id);
                    return (
                      <label key={user._id} className="flex items-center gap-3 px-3 py-2 min-h-11 cursor-pointer hover:bg-meet-lightbg">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleParticipant(user._id)}
                          className="h-5 w-5 shrink-0 accent-meet-blue"
                        />
                        <span className="flex-1 min-w-0">
                          <span className="block text-sm font-medium text-meet-ink truncate">{label}</span>
                          {user.email && <span className="block text-xs text-meet-mutedtext truncate">{user.email}</span>}
                        </span>
                      </label>
                    );
                  })}
                </div>
                {selectedParticipantIds.length > 0 && (
                  <p className="text-xs text-meet-mutedtext mt-1.5" aria-live="polite">{selectedParticipantIds.length} participant(s) invited</p>
                )}
              </div>
            </div>

            <DialogFooter className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-2">
              <Button type="button" variant="outline" className="min-h-11 rounded-full px-5 border-meet-divider" onClick={onClose} disabled={loading}>
                Cancel
              </Button>
              <Button type="submit" className="min-h-11 rounded-full px-5 bg-meet-blue hover:bg-meet-blue-hover" disabled={loading}>
                {loading ? <Loader2 className="h-4 w-4 mr-2 animate-spin" aria-hidden /> : null}
                {loading ? (isEdit ? 'Saving…' : 'Creating…') : isEdit ? 'Save changes' : activeTab === 'instant' ? 'Start meeting' : 'Schedule meeting'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
  );
};

interface SettingToggleProps {
  label: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
  checked: boolean;
  onChange: (checked: boolean) => void;
}

const SettingToggle: React.FC<SettingToggleProps> = ({
  label,
  description,
  icon: Icon,
  checked,
  onChange,
}) => {
  const switchId = React.useId();
  return (
    <div className="flex items-start gap-3">
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-meet-lightbg text-meet-mutedtext" aria-hidden>
        <Icon className="h-5 w-5" />
      </div>
      <div className="flex-1 min-w-0">
        <Label htmlFor={switchId} className="text-sm font-medium text-meet-ink cursor-pointer">{label}</Label>
        <p className="text-xs text-meet-mutedtext mt-0.5">{description}</p>
      </div>
      <Switch id={switchId} checked={checked} onCheckedChange={onChange} aria-label={label} />
    </div>
  );
};