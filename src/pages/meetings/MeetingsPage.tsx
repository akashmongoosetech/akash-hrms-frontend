import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import API from '../../utils/api';
import {
  Plus,
  Search,
  Calendar,
  Clock,
  Users,
  Video,
  MoreVertical,
  Copy,
  Edit2,
  Trash2,
  ExternalLink,
  Filter,
  ChevronDown,
  Loader2,
  AlertCircle,
  CheckCircle,
  XCircle,
  Clock as ClockIcon,
} from 'lucide-react';
import { format, parseISO, isBefore, isAfter, startOfDay } from 'date-fns';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  DialogTrigger,
} from '@/components/ui/dialog';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { Separator } from '@/components/ui/separator';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { useToast } from '../../hooks/use-toast';
import Toaster from '@/components/common/Toaster';
import { MeetingCreateDialog } from '../../components/meetings/MeetingCreateDialog';
import { MeetingJoinDialog } from '../../components/meetings/MeetingJoinDialog';
import { MeetingDetailDialog } from '../../components/meetings/MeetingDetailDialog';

export const formatDuration = (seconds: number) => {
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  if (hrs > 0) return `${hrs}h ${mins}m`;
  return `${mins}m`;
};

interface Meeting {
  _id: string;
  meetingId: string;
  title: string;
  description: string;
  meetingType: 'instant' | 'scheduled' | 'personal';
  scheduledAt: string | null;
  duration: number;
  timeZone: string;
  status: 'scheduled' | 'waiting' | 'live' | 'ended' | 'cancelled' | 'expired';
  settings: any;
  joinUrl: string;
  hostName: string;
  hostPhoto: string | null;
  participantCount: number;
  createdAt: string;
  isHost: boolean;
  isCohost: boolean;
}

const statusConfig: Record<string, { label: string; variant: 'default' | 'secondary' | 'destructive' | 'outline' | 'success'; icon: React.ReactNode }> = {
  scheduled: { label: 'Scheduled', variant: 'default', icon: <ClockIcon className="h-3 w-3" /> },
  waiting: { label: 'Waiting', variant: 'secondary', icon: <ClockIcon className="h-3 w-3" /> },
  live: { label: 'Live', variant: 'success', icon: <Video className="h-3 w-3" /> },
  ended: { label: 'Ended', variant: 'secondary', icon: <CheckCircle className="h-3 w-3" /> },
  cancelled: { label: 'Cancelled', variant: 'destructive', icon: <XCircle className="h-3 w-3" /> },
  expired: { label: 'Expired', variant: 'destructive', icon: <AlertCircle className="h-3 w-3" /> },
};

const typeConfig: Record<string, { label: string; icon: React.ReactNode }> = {
  instant: { label: 'Instant', icon: <Video className="h-3 w-3" /> },
  scheduled: { label: 'Scheduled', icon: <Calendar className="h-3 w-3" /> },
  personal: { label: 'Personal', icon: <Users className="h-3 w-3" /> },
};

const MeetingsPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [meetings, setMeetings] = useState<Meeting[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [typeFilter, setTypeFilter] = useState<string>('all');
  const [activeTab, setActiveTab] = useState<'upcoming' | 'ongoing' | 'previous' | 'all'>('upcoming');
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, pages: 0 });
  const [selectedMeeting, setSelectedMeeting] = useState<Meeting | null>(null);
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [showJoinDialog, setShowJoinDialog] = useState(false);
  const [showDetailDialog, setShowDetailDialog] = useState(false);
  const [createPreset, setCreatePreset] = useState<'instant' | 'scheduled'>('instant');
  const [editingMeeting, setEditingMeeting] = useState<Meeting | null>(null);
  const [scopeFilter, setScopeFilter] = useState<'related' | 'created' | 'invited' | 'joined'>('related');
  const [stats, setStats] = useState({ upcoming: 0, ongoing: 0, previous: 0, total: 0 });
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const { toast } = useToast();

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(searchQuery), 400);
    return () => clearTimeout(t);
  }, [searchQuery]);

  useEffect(() => {
    setPagination(prev => ({ ...prev, page: 1 }));
  }, [statusFilter, typeFilter, debouncedSearch, scopeFilter]);

  const fetchMeetings = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        page: pagination.page.toString(),
        limit: pagination.limit.toString(),
      });
      if (statusFilter !== 'all') params.append('status', statusFilter);
      if (typeFilter !== 'all') params.append('type', typeFilter);
      if (debouncedSearch.trim()) params.append('search', debouncedSearch.trim());
      if (scopeFilter !== 'related') params.append('scope', scopeFilter);

      const response = await API.get(`/meetings?${params.toString()}`);
      setMeetings(response.data.meetings);
      setStats({
        upcoming: response.data.summary?.upcoming || 0,
        ongoing: response.data.summary?.ongoing || 0,
        previous: response.data.summary?.previous || 0,
        total: response.data.pagination?.total || 0,
      });
      setPagination(prev => ({
        ...prev,
        total: response.data.pagination.total,
        pages: response.data.pagination.pages,
      }));
    } catch (error) {
      console.error('Error fetching meetings:', error);
      toast({
        title: 'Error',
        description: 'Failed to load meetings',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  }, [pagination.page, pagination.limit, statusFilter, typeFilter, debouncedSearch, scopeFilter, toast]);

  useEffect(() => {
    fetchMeetings();
  }, [fetchMeetings]);

  const handleCopyLink = async (url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      toast({ title: 'Copied', description: 'Meeting link copied to clipboard' });
    } catch {
      const ta = document.createElement('textarea');
      ta.value = url;
      document.body.appendChild(ta);
      ta.select();
      let ok = false;
      try { ok = document.execCommand('copy'); } catch { ok = false; }
      ta.remove();
      toast({
        title: ok ? 'Copied' : 'Copy failed',
        description: ok ? 'Meeting link copied to clipboard' : 'Unable to copy the meeting link automatically',
        variant: ok ? undefined : 'destructive',
      });
    }
  };

  const handleJoinMeeting = (meeting: Meeting) => {
    if (['ended', 'cancelled', 'expired'].includes(meeting.status)) {
      toast({ title: 'Meeting unavailable', description: `This meeting has ${meeting.status}.`, variant: 'destructive' });
      return;
    }
    navigate(`/meeting/join/${meeting.meetingId}`);
  };

  const openCreate = (preset: 'instant' | 'scheduled') => {
    setEditingMeeting(null);
    setCreatePreset(preset);
    setShowCreateDialog(true);
  };

  const handleStartInstantMeeting = () => openCreate('instant');

  const handleScheduleMeeting = () => openCreate('scheduled');

  const handleEditMeeting = (meeting: Meeting) => {
    setEditingMeeting(meeting);
    setCreatePreset(meeting.meetingType === 'scheduled' ? 'scheduled' : 'instant');
    setShowCreateDialog(true);
  };

  const handleDeleteMeeting = async (meeting: Meeting) => {
    if (!window.confirm(`Delete "${meeting.title}"? The meeting will be cancelled and removed from your upcoming meetings.`)) return;
    try {
      await API.delete(`/meetings/${meeting._id}`);
      toast({ title: 'Meeting deleted', description: 'The meeting has been cancelled' });
      fetchMeetings();
    } catch (err: any) {
      toast({ title: 'Error', description: err.response?.data?.message || 'Failed to delete meeting', variant: 'destructive' });
    }
  };

  const handleStartMeeting = async (meeting: Meeting) => {
    try {
      await API.post(`/meetings/${meeting._id}/start`, {});
      toast({ title: 'Meeting started', description: 'The meeting is now live' });
      navigate(`/meeting/join/${meeting.meetingId}`);
    } catch (err: any) {
      toast({ title: 'Error', description: err.response?.data?.message || 'Failed to start meeting', variant: 'destructive' });
    }
  };

  const handleShareMeeting = async (meeting: Meeting) => {
    const url = meeting.joinUrl || `${window.location.origin}/meeting/join/${meeting.meetingId}`;
    if (navigator.share) {
      try {
        await navigator.share({ title: meeting.title, text: `Join my meeting: ${meeting.title}`, url });
        return;
      } catch {
        // User dismissed or share failed — fall through to copy.
      }
    }
    handleCopyLink(url);
  };

  const handleEndMeeting = async (meeting: Meeting) => {
    if (!window.confirm(`End "${meeting.title}" for everyone?`)) return;
    try {
      await API.post(`/meetings/${meeting._id}/end`, {});
      toast({ title: 'Meeting ended', description: 'The meeting has ended' });
      fetchMeetings();
    } catch (err: any) {
      toast({ title: 'Error', description: err.response?.data?.message || 'Failed to end meeting', variant: 'destructive' });
    }
  };

  const filteredMeetings = meetings.filter(m => {
    if (activeTab === 'upcoming') {
      return ['scheduled', 'waiting'].includes(m.status) &&
        (!m.scheduledAt || isAfter(new Date(m.scheduledAt), startOfDay(new Date())));
    }
    if (activeTab === 'ongoing') {
      return m.status === 'live';
    }
    if (activeTab === 'previous') {
      return ['ended', 'cancelled', 'expired'].includes(m.status) ||
        (m.scheduledAt && isBefore(new Date(m.scheduledAt), startOfDay(new Date())) && !['scheduled', 'waiting'].includes(m.status));
    }
    return true;
  });

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-6">
      <Toaster />

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Meetings</h1>
          <p className="text-slate-500 mt-1">Create, join, and manage your video meetings</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => navigate('/meetings/history')}>
            <Clock className="h-4 w-4 mr-2" />
            History
          </Button>
          <Button variant="outline" onClick={() => setShowJoinDialog(true)}>
            <ExternalLink className="h-4 w-4 mr-2" />
            Join Meeting
          </Button>
          <Button onClick={handleStartInstantMeeting}>
            <Video className="h-4 w-4 mr-2" />
            New Meeting
          </Button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { label: 'Upcoming', value: stats.upcoming, icon: Calendar, cls: 'bg-blue-50 text-blue-600' },
          { label: 'Ongoing Now', value: stats.ongoing, icon: Video, cls: 'bg-green-50 text-green-600' },
          { label: 'Completed', value: stats.previous, icon: CheckCircle, cls: 'bg-purple-50 text-purple-600' },
          { label: 'Total Meetings', value: stats.total, icon: Users, cls: 'bg-orange-50 text-orange-600' },
        ].map(s => (
          <Card key={s.label} className="shadow-none">
            <CardContent className="p-4 flex items-center gap-3">
              <div className={`h-10 w-10 rounded-xl flex items-center justify-center ${s.cls}`}>
                <s.icon className="h-5 w-5" />
              </div>
              <div>
                <p className="text-2xl font-bold text-slate-900 leading-none">{s.value}</p>
                <p className="text-xs text-slate-500 mt-1">{s.label}</p>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Quick Actions */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Button
          variant="outline"
          onClick={handleStartInstantMeeting}
          className="h-24 flex-col gap-2"
        >
          <Video className="h-8 w-8 text-blue-600" />
          <span className="font-medium">Start Instant</span>
          <span className="text-xs text-slate-500">Start a meeting now</span>
        </Button>
        <Button
          variant="outline"
          onClick={handleScheduleMeeting}
          className="h-24 flex-col gap-2"
        >
          <Calendar className="h-8 w-8 text-green-600" />
          <span className="font-medium">Schedule</span>
          <span className="text-xs text-slate-500">Plan for later</span>
        </Button>
        <Button
          variant="outline"
          onClick={() => setShowJoinDialog(true)}
          className="h-24 flex-col gap-2"
        >
          <ExternalLink className="h-8 w-8 text-purple-600" />
          <span className="font-medium">Join Meeting</span>
          <span className="text-xs text-slate-500">Enter meeting code</span>
        </Button>
        <Button
          variant={scopeFilter === 'created' ? 'default' : 'outline'}
          className="h-24 flex-col gap-2"
          onClick={() => { setScopeFilter(prev => (prev === 'created' ? 'related' : 'created')); setActiveTab('all'); }}
        >
          <Users className="h-8 w-8 text-orange-600" />
          <span className="font-medium">My Meetings</span>
          <span className="text-xs text-slate-500">{scopeFilter === 'created' ? 'Showing only mine' : 'Created by me'}</span>
        </Button>
      </div>

      {/* Filters & Search */}
      <Card>
        <CardContent className="p-4">
          <div className="flex flex-col sm:flex-row gap-4">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <Input
                placeholder="Search meetings..."
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                className="pl-10"
              />
            </div>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-[180px]">
                <SelectValue placeholder="All Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Status</SelectItem>
                <SelectItem value="scheduled">Scheduled</SelectItem>
                <SelectItem value="waiting">Waiting</SelectItem>
                <SelectItem value="live">Live</SelectItem>
                <SelectItem value="ended">Ended</SelectItem>
                <SelectItem value="cancelled">Cancelled</SelectItem>
              </SelectContent>
            </Select>
            <Select value={typeFilter} onValueChange={setTypeFilter}>
              <SelectTrigger className="w-[180px]">
                <SelectValue placeholder="All Types" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Types</SelectItem>
                <SelectItem value="instant">Instant</SelectItem>
                <SelectItem value="scheduled">Scheduled</SelectItem>
                <SelectItem value="personal">Personal</SelectItem>
              </SelectContent>
            </Select>
            <Select value={scopeFilter} onValueChange={(v) => setScopeFilter(v as typeof scopeFilter)}>
              <SelectTrigger className="w-[170px]">
                <SelectValue placeholder="All Related" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="related">All Related</SelectItem>
                <SelectItem value="created">Created by Me</SelectItem>
                <SelectItem value="invited">Invited to Me</SelectItem>
                <SelectItem value="joined">I've Joined</SelectItem>
              </SelectContent>
            </Select>
            <Button variant="outline" onClick={fetchMeetings} disabled={loading}>
              <Loader2 className={`h-4 w-4 mr-2 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Tabs */}
      <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as typeof activeTab)} className="w-full">
        <TabsList className="grid w-full grid-cols-4">
          <TabsTrigger value="upcoming">Upcoming</TabsTrigger>
          <TabsTrigger value="ongoing">Ongoing</TabsTrigger>
          <TabsTrigger value="previous">Previous</TabsTrigger>
          <TabsTrigger value="all">All</TabsTrigger>
        </TabsList>

        <TabsContent value="upcoming" className="mt-4">
          {loading ? (
            <div className="animate-pulse"><div className="h-20 bg-slate-200 rounded-lg" /></div>
          ) : filteredMeetings.length === 0 ? (
            <div className="text-center py-12">
              <Calendar className="h-12 w-12 text-slate-300 mx-auto mb-4" />
              <p className="text-slate-500">No upcoming meetings</p>
              <Button variant="outline" className="mt-4" onClick={handleScheduleMeeting}>
                Schedule a meeting
              </Button>
            </div>
          ) : (
            <div className="space-y-3">
              {filteredMeetings.map(meeting => (
                <MeetingCard
                  key={meeting._id}
                  meeting={meeting}
                  onJoin={() => handleJoinMeeting(meeting)}
                  onCopyLink={() => handleCopyLink(meeting.joinUrl)}
                  onViewDetails={() => {
                    setSelectedMeeting(meeting);
                    setShowDetailDialog(true);
                  }}
                  onEdit={() => handleEditMeeting(meeting)}
                  onDelete={() => handleDeleteMeeting(meeting)}
                  onStart={() => handleStartMeeting(meeting)}
                  onEnd={() => handleEndMeeting(meeting)}
                  onShare={() => handleShareMeeting(meeting)}
                />
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="ongoing" className="mt-4">
          {loading ? (
            <div className="animate-pulse"><div className="h-20 bg-slate-200 rounded-lg" /></div>
          ) : filteredMeetings.length === 0 ? (
            <div className="text-center py-12">
              <Video className="h-12 w-12 text-slate-300 mx-auto mb-4" />
              <p className="text-slate-500">No ongoing meetings</p>
            </div>
          ) : (
            <div className="space-y-3">
              {filteredMeetings.map(meeting => (
                <MeetingCard
                  key={meeting._id}
                  meeting={meeting}
                  onJoin={() => handleJoinMeeting(meeting)}
                  onCopyLink={() => handleCopyLink(meeting.joinUrl)}
                  onViewDetails={() => {
                    setSelectedMeeting(meeting);
                    setShowDetailDialog(true);
                  }}
                  onEdit={() => handleEditMeeting(meeting)}
                  onDelete={() => handleDeleteMeeting(meeting)}
                  onStart={() => handleStartMeeting(meeting)}
                  onEnd={() => handleEndMeeting(meeting)}
                  onShare={() => handleShareMeeting(meeting)}
                />
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="previous" className="mt-4">
          {loading ? (
            <div className="animate-pulse"><div className="h-20 bg-slate-200 rounded-lg" /></div>
          ) : filteredMeetings.length === 0 ? (
            <div className="text-center py-12">
              <ClockIcon className="h-12 w-12 text-slate-300 mx-auto mb-4" />
              <p className="text-slate-500">No previous meetings</p>
            </div>
          ) : (
            <div className="space-y-3">
              {filteredMeetings.map(meeting => (
                <MeetingCard
                  key={meeting._id}
                  meeting={meeting}
                  onJoin={() => handleJoinMeeting(meeting)}
                  onCopyLink={() => handleCopyLink(meeting.joinUrl)}
                  onViewDetails={() => {
                    setSelectedMeeting(meeting);
                    setShowDetailDialog(true);
                  }}
                  onEdit={() => handleEditMeeting(meeting)}
                  onDelete={() => handleDeleteMeeting(meeting)}
                  onStart={() => handleStartMeeting(meeting)}
                  onEnd={() => handleEndMeeting(meeting)}
                  onShare={() => handleShareMeeting(meeting)}
                />
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="all" className="mt-4">
          {loading ? (
            <div className="space-y-3">
              {[1, 2, 3].map(i => (
                <div key={i} className="animate-pulse">
                  <div className="h-20 bg-slate-200 rounded-lg" />
                </div>
              ))}
            </div>
          ) : filteredMeetings.length === 0 ? (
            <div className="text-center py-12">
              <Calendar className="h-12 w-12 text-slate-300 mx-auto mb-4" />
              <p className="text-slate-500">No meetings found</p>
              <Button variant="outline" className="mt-4" onClick={handleStartInstantMeeting}>
                Create your first meeting
              </Button>
            </div>
          ) : (
            <>
              <div className="space-y-3">
                {filteredMeetings.map(meeting => (
                  <MeetingCard
                    key={meeting._id}
                    meeting={meeting}
                    onJoin={() => handleJoinMeeting(meeting)}
                    onCopyLink={() => handleCopyLink(meeting.joinUrl)}
                    onViewDetails={() => {
                      setSelectedMeeting(meeting);
                      setShowDetailDialog(true);
                    }}
                    onEdit={() => handleEditMeeting(meeting)}
                    onDelete={() => handleDeleteMeeting(meeting)}
                    onStart={() => handleStartMeeting(meeting)}
                    onEnd={() => handleEndMeeting(meeting)}
                  onShare={() => handleShareMeeting(meeting)}
                  />
                ))}
              </div>
              {pagination.pages > 1 && (
                <div className="flex justify-center gap-2 mt-4">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setPagination(p => ({ ...p, page: p.page - 1 }))}
                    disabled={pagination.page === 1}
                  >
                    Previous
                  </Button>
                  <span className="flex items-center px-4 text-slate-600">
                    Page {pagination.page} of {pagination.pages}
                  </span>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setPagination(p => ({ ...p, page: p.page + 1 }))}
                    disabled={pagination.page === pagination.pages}
                  >
                    Next
                  </Button>
                </div>
              )}
            </>
          )}
        </TabsContent>
      </Tabs>

      <MeetingCreateDialog
        isOpen={showCreateDialog}
        presetType={createPreset}
        meeting={editingMeeting}
        onClose={() => { setShowCreateDialog(false); setEditingMeeting(null); }}
        onSuccess={fetchMeetings}
      />
      <MeetingJoinDialog
        isOpen={showJoinDialog}
        onClose={() => setShowJoinDialog(false)}
        meeting={null}
      />
      <MeetingDetailDialog
        isOpen={showDetailDialog}
        onClose={() => setShowDetailDialog(false)}
        meeting={selectedMeeting}
        onEdit={selectedMeeting ? () => handleEditMeeting(selectedMeeting) : undefined}
        onDelete={selectedMeeting ? () => handleDeleteMeeting(selectedMeeting) : undefined}
        onJoin={selectedMeeting ? () => handleJoinMeeting(selectedMeeting) : undefined}
        onCopyLink={selectedMeeting ? () => handleCopyLink(selectedMeeting.joinUrl) : undefined}
      />
    </div>
  );
};

interface MeetingCardProps {
  meeting: Meeting;
  onJoin: () => void;
  onCopyLink: () => void;
  onViewDetails: () => void;
  onEdit?: () => void;
  onDelete?: () => void;
  onStart?: () => void;
  onEnd?: () => void;
  onShare?: () => void;
}

const MeetingCard: React.FC<MeetingCardProps> = ({ meeting, onJoin, onCopyLink, onViewDetails, onEdit, onDelete, onStart, onEnd, onShare }) => {
  const status = statusConfig[meeting.status] || { label: meeting.status, variant: 'default', icon: null };
  const type = typeConfig[meeting.meetingType] || { label: meeting.meetingType, icon: null };

  const canJoin = ['live', 'waiting', 'scheduled'].includes(meeting.status);

  return (
    <Card className="hover:shadow-md transition-shadow">
      <CardContent className="p-4">
        <div className="flex flex-col sm:flex-row sm:items-center gap-4">
          {/* Meeting Info */}
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-3 flex-wrap">
              <div className="flex items-center gap-2 bg-blue-50 text-blue-600 rounded-lg px-3 py-1">
                {type.icon}
                <span className="text-sm font-medium">{type.label}</span>
              </div>
              <h3 className="text-lg font-semibold text-slate-900 truncate">{meeting.title}</h3>
              <Badge variant={status.variant} className="gap-1">
                {status.icon}
                {status.label}
              </Badge>
              {meeting.isHost && (
                <Badge variant="secondary" className="gap-1">
                  <Users className="h-3 w-3" />
                  Host
                </Badge>
              )}
              {meeting.isCohost && !meeting.isHost && (
                <Badge variant="outline" className="gap-1">
                  <Users className="h-3 w-3" />
                  Co-host
                </Badge>
              )}
            </div>

            <div className="mt-2 flex flex-wrap gap-4 text-sm text-slate-500">
              {meeting.scheduledAt && (
                <span className="flex items-center gap-1">
                  <Calendar className="h-4 w-4" />
                  {format(parseISO(meeting.scheduledAt), 'MMM d, yyyy')}
                </span>
              )}
              {meeting.scheduledAt && (
                <span className="flex items-center gap-1">
                  <Clock className="h-4 w-4" />
                  {format(parseISO(meeting.scheduledAt), 'h:mm a')}
                </span>
              )}
              {meeting.duration > 0 && (
                <span className="flex items-center gap-1">
                  <Clock className="h-4 w-4" />
                  {formatDuration(meeting.duration)}
                </span>
              )}
              <span className="flex items-center gap-1">
                <Users className="h-4 w-4" />
                {meeting.participantCount} participants
              </span>
              <span className="flex items-center gap-1 truncate max-w-[200px]">
                <span className="text-slate-400">Host:</span>
                {meeting.hostName}
              </span>
            </div>

            {meeting.description && (
              <p className="mt-2 text-sm text-slate-500 line-clamp-2">{meeting.description}</p>
            )}
          </div>

          {/* Actions */}
          <div className="flex flex-col sm:flex-row gap-2 sm:ml-4">
            {canJoin && (
              <Button onClick={onJoin} className="w-full sm:w-auto">
                <Video className="h-4 w-4 mr-2" />
                {meeting.status === 'live' ? 'Join Now' : meeting.status === 'waiting' ? 'Join Waiting Room' : 'Join'}
              </Button>
            )}
            <Button variant="outline" onClick={onCopyLink} className="w-full sm:w-auto">
              <Copy className="h-4 w-4" />
              <span className="hidden sm:inline">Copy Link</span>
            </Button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" aria-label="Meeting actions">
                  <MoreVertical className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={onViewDetails}>
                  <ExternalLink className="h-4 w-4 mr-2" /> View Details
                </DropdownMenuItem>
                <DropdownMenuItem onClick={onCopyLink}>
                  <Copy className="h-4 w-4 mr-2" /> Copy Link
                </DropdownMenuItem>
                {onShare && (
                  <DropdownMenuItem onClick={onShare}>
                    <ExternalLink className="h-4 w-4 mr-2" /> Share Meeting
                  </DropdownMenuItem>
                )}
                {meeting.isHost && ['scheduled', 'waiting'].includes(meeting.status) && onStart && (
                  <DropdownMenuItem onClick={onStart}>
                    <Video className="h-4 w-4 mr-2" /> Start Meeting
                  </DropdownMenuItem>
                )}
                {meeting.isHost && meeting.status === 'live' && onEnd && (
                  <DropdownMenuItem onClick={onEnd} className="text-red-600">
                    <XCircle className="h-4 w-4 mr-2" /> End Meeting
                  </DropdownMenuItem>
                )}
                {meeting.isHost && !['live', 'ended', 'cancelled'].includes(meeting.status) && onEdit && (
                  <DropdownMenuItem onClick={onEdit}>
                    <Edit2 className="h-4 w-4 mr-2" /> Edit Meeting
                  </DropdownMenuItem>
                )}
                {meeting.isHost && meeting.status !== 'live' && onDelete && (
                  <>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem onClick={onDelete} className="text-red-600">
                      <Trash2 className="h-4 w-4 mr-2" /> Delete Meeting
                    </DropdownMenuItem>
                  </>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </CardContent>
    </Card>
  );
};

export default MeetingsPage;