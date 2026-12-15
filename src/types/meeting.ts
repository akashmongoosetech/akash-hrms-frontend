export interface Meeting {
  _id: string;
  meetingId: string;
  title: string;
  description: string;
  meetingType: 'instant' | 'scheduled' | 'personal';
  scheduledAt: string | null;
  startedAt: string | null;
  endedAt: string | null;
  duration: number;
  timeZone: string;
  status: 'scheduled' | 'waiting' | 'live' | 'ended' | 'cancelled' | 'expired';
  settings: MeetingSettings;
  joinUrl: string;
  hostId: string;
  coHosts: string[];
  invitedUsers?: string[];
  invitedUserIds?: string[];
  isInvited?: boolean;
  hostName: string;
  hostPhoto: string | null;
  participantCount: number;
  isHost: boolean;
  isCohost: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface MeetingSettings {
  allowGuests: boolean;
  waitingRoom: boolean;
  allowChat: boolean;
  allowScreenShare: boolean;
  allowSelfUnmute: boolean;
  allowCameraPublish: boolean;
  lockMeeting: boolean;
  muteOnEntry: boolean;
  videoOnEntry: boolean;
  recordingEnabled: boolean;
  maxParticipants: number;
}

export interface MeetingParticipant {
  _id: string;
  participantId?: string;
  meetingId: string;
  userId: string | null;
  guestName: string | null;
  participantType: 'host' | 'cohost' | 'participant' | 'guest';
  participantToken: string;
  joinedAt: string | null;
  leftAt: string | null;
  duration: number;
  microphoneState: boolean;
  cameraState: boolean;
  screenShareState: boolean;
  connectionState: 'connecting' | 'connected' | 'disconnected' | 'failed' | 'reconnecting';
  settings: ParticipantSettings;
  displayName: string;
  photo: string | null;
  mediaInfo?: {
    audioProducerId: string;
    videoProducerId: string;
    screenProducerId: string;
    transportId: string;
  };
}

export interface ParticipantSettings {
  canSendChat: boolean;
  canShareScreen: boolean;
  canUnmuteSelf: boolean;
  canPublishCamera: boolean;
  canInviteOthers: boolean;
}

export interface MeetingMessage {
  _id: string;
  meetingId: string;
  participantId: string;
  senderName: string;
  senderType: 'host' | 'cohost' | 'participant' | 'guest' | 'system';
  message: string;
  messageType: 'text' | 'system' | 'file' | 'reaction';
  file?: {
    name: string;
    path: string;
    type: string;
    size: number;
  };
  replyTo?: string;
  reactions: MessageReaction[];
  createdAt: string;
  isDeleted: boolean;
}

export interface MessageReaction {
  emoji: string;
  participantId: string;
  participantName: string;
  createdAt: string;
}

export interface MeetingActivity {
  _id: string;
  meetingId: string;
  actorId: string;
  actorName: string;
  actorType: 'host' | 'cohost' | 'participant' | 'guest' | 'system';
  action: string;
  targetParticipantId: string | null;
  targetName: string | null;
  metadata: Record<string, any>;
  createdAt: string;
}

export interface IceServersConfig {
  iceServers: RTCIceServer[];
  credentialMode: string | null;
  ttlSeconds: number | null;
  expiresAt: string | null;
  warning?: string;
}

export interface JoinMeetingResponse {
  message: string;
  meeting: {
    _id: string;
    meetingId: string;
    title: string;
    status: string;
    settings: MeetingSettings;
    hostId: string;
  };
  participant: {
    _id: string;
    participantType: string;
    participantToken: string;
    displayName: string;
    microphoneState: boolean;
    cameraState: boolean;
    settings: ParticipantSettings;
  };
  iceServers: IceServersConfig;
  waitingRoom: boolean;
}