import React from 'react';
import { Phone, Video, X, Phone as PhoneIcon, Video as VideoIcon } from 'lucide-react';
import { PresenceIndicator } from '../../ui/presence-indicator';
import { Button } from '../../ui/button';
import { Avatar, AvatarFallback, AvatarImage } from '../../ui/avatar';
interface IncomingCallProps {
  isOpen: boolean;
  callType: 'voice' | 'video';
  callerName: string;
  callerPhoto: string | null;
  onAccept: () => void;
  onReject: () => void;
  onClose: () => void;
}

const initialsOf = (first?: string, last?: string) =>
  `${first?.[0] ?? ''}${last?.[0] ?? ''}`.toUpperCase() || '?';

export const IncomingCall: React.FC<IncomingCallProps> = ({
  isOpen,
  callType,
  callerName,
  callerPhoto,
  onAccept,
  onReject,
  onClose,
}) => {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-2xl text-center"
      >
        <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-blue-50 text-blue-600 mx-auto mb-4">
          {callType === 'video' ? (
            <Video className="h-8 w-8" />
          ) : (
            <Phone className="h-8 w-8" />
          )}
        </div>
        <p className="text-[11px] font-medium uppercase tracking-wider text-slate-400 mb-1">
          {callType === 'video' ? 'Incoming Video Call' : 'Incoming Voice Call'}
        </p>
        <div className="flex items-center justify-center mb-6">
          <Avatar className="h-12 w-12 border border-slate-200">
            {callerPhoto ? (
              <AvatarImage src={callerPhoto} alt={callerName} />
            ) : (
              <AvatarFallback className="bg-gradient-to-br from-blue-500 to-indigo-500 text-[18px] font-semibold text-white">
                {initialsOf(callerName.split(' ')[0], callerName.split(' ')[1])}
              </AvatarFallback>
            )}
          </Avatar>
        </div>
        <h3 className="text-lg font-semibold text-slate-900 mb-1">{callerName}</h3>
        <p className="text-sm text-slate-500 mb-8">HRMS is calling you</p>

        <div className="flex gap-3 justify-center">
          <button
            type="button"
            onClick={onReject}
            aria-label="Reject call"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-red-50 text-red-600 transition hover:bg-red-100 hover:text-red-700"
          >
            <X className="h-5 w-5" />
          </button>
          <button
            type="button"
            onClick={onAccept}
            aria-label="Accept call"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-green-600 text-white transition hover:bg-green-700 shadow-lg shadow-green-200"
          >
            {callType === 'video' ? <VideoIcon className="h-5 w-5" /> : <PhoneIcon className="h-5 w-5" />}
          </button>
        </div>
      </div>
    </div>
  );
};
