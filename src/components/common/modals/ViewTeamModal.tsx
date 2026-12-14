import * as React from 'react';
import { useToast } from '../../ui/toast';
import { StatusBadge } from '../../ui/status-badge';
import { Users, MapPin, Calendar, Building, Clock, X } from 'lucide-react';
import { formatDate } from '../../../Common/Commonfunction';

interface Member {
  _id: string;
  firstName: string;
  lastName: string;
  email: string;
}

interface Team {
  _id: string;
  name: string;
  manager?: Member;
  teamMembers: Member[];
  project: {
    _id: string;
    name: string;
    client?: { _id: string; name: string };
  };
  status: string;
  createdAt: string;
}

interface ViewTeamModalProps {
  isOpen: boolean;
  onClose: () => void;
  team?: Team | null;
}

export const ViewTeamModal: React.FC<ViewTeamModalProps> = ({
  isOpen,
  onClose,
  team,
}) => {
  const { notify } = useToast();

  if (!isOpen || !team) return null;

  const handleClose = () => {
    onClose();
  };

  const managerName = team.manager
    ? `${team.manager.firstName} ${team.manager.lastName}`
    : '—';

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-white/90 backdrop-blur-md rounded-2xl shadow-2xl w-full max-w-md transition-all duration-300">
        {/* Modal Header */}
        <div className="p-5 border-b border-border">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Users className="h-5 w-5 text-primary" />
              <h2 className="text-xl font-medium text-gray-900">Team Details</h2>
            </div>
            <button
              onClick={handleClose}
              className="p-2 rounded-md hover:bg-gray-100 transition-colors"
              aria-label="Close modal"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Team Profile Header */}
        <div className="p-4 mb-6 rounded-t-2xl border-b border-border">
          <div className="flex items-center justify-center h-32">
            <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center">
              <Users className="h-6 w-6 text-primary" />
            </div>
            <div className="ml-4">
              <p className="font-medium text-gray-900">{team.name}</p>
              <p className="text-sm text-gray-500">Manager: {managerName}</p>
              <StatusBadge status={team.status} size="sm" />
            </div>
          </div>
        </div>

        {/* Team Information Sections */}
        <div className="p-4 space-y-4">

          {/* Team Details */}
          <div>
            <h3 className="text-sm font-medium text-gray-500 uppercase tracking-wider mb-3">Team Information</h3>
            <div className="space-y-2">
              <div className="flex items-start gap-3">
                <div className="w-8 h-8 rounded-md bg-gray-100 flex items-center justify-center flex-shrink-0">
                  <Users className="h-4 w-4 text-gray-400" />
                </div>
                <div>
                  <p className="font-medium text-gray-900">Manager</p>
                  <p className="text-sm text-gray-500">{managerName}</p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <div className="w-8 h-8 rounded-md bg-gray-100 flex items-center justify-center flex-shrink-0">
                  <Building className="h-4 w-4 text-gray-400" />
                </div>
                <div>
                  <p className="font-medium text-gray-900">Project</p>
                  <p className="text-sm text-gray-500">
                    {team.project?.name || '—'}
                    {team.project?.client?.name ? ` · ${team.project.client.name}` : ''}
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <div className="w-8 h-8 rounded-md bg-gray-100 flex items-center justify-center flex-shrink-0">
                  <MapPin className="h-4 w-4 text-gray-400" />
                </div>
                <div>
                  <p className="font-medium text-gray-900">Members</p>
                  <p className="text-sm text-gray-500">{team.teamMembers?.length ?? 0} member{(team.teamMembers?.length ?? 0) === 1 ? '' : 's'}</p>
                </div>
              </div>
            </div>
          </div>

          {/* Created Date */}
          <div>
            <h3 className="text-sm font-medium text-gray-500 uppercase tracking-wider mb-3">Details</h3>
            <div className="space-y-2">
              <div className="flex items-start gap-3">
                <div className="w-8 h-8 rounded-md bg-gray-100 flex items-center justify-center flex-shrink-0">
                  <Calendar className="h-4 w-4 text-gray-400" />
                </div>
                <div>
                  <p className="font-medium text-gray-900">Created</p>
                  <p className="text-sm text-gray-500">{formatDate(team.createdAt)}</p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <div className="w-8 h-8 rounded-md bg-gray-100 flex items-center justify-center flex-shrink-0">
                  <Clock className="h-4 w-4 text-gray-400" />
                </div>
                <div>
                  <p className="font-medium text-gray-900">Status</p>
                  <p className="text-sm text-gray-500">{team.status.charAt(0).toUpperCase() + team.status.slice(1)}</p>
                </div>
              </div>
            </div>
          </div>

          {/* Team Status */}
          <div>
            <h3 className="text-sm font-medium text-gray-500 uppercase tracking-wider mb-3">Team Status</h3>
            <div className="flex items-center gap-3">
              <StatusBadge status={team.status} size="sm" />
              <span className="text-sm text-gray-500">{team.status.charAt(0).toUpperCase() + team.status.slice(1)}</span>
            </div>
          </div>

          {/* Additional Metadata */}
          <div>
            <h3 className="text-sm font-medium text-gray-500 uppercase tracking-wider mb-3">Additional Information</h3>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <p className="text-xs text-gray-500">Team ID</p>
                <p className="font-medium text-gray-400">{team._id}</p>
              </div>
              <div>
                <p className="text-xs text-gray-500">Team Size</p>
                <p className="font-medium text-gray-400">{team.teamMembers?.length ?? 0}</p>
              </div>
            </div>
          </div>
        </div>

        {/* Modal Footer */}
        <div className="p-5 border-t border-border">
          <button
            onClick={handleClose}
            className="w-full flex items-center justify-center py-2 rounded-md text-sm font-medium text-gray-500 hover:text-gray-900 transition-colors"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};

export default ViewTeamModal;
