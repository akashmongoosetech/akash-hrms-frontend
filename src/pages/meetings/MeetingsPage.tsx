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
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { Separator } from '@/components/ui/separator';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { useToast } from '../../hooks/use-toast';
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
  }, [statusFilter, typeFilter, debouncedSearch, scopeFilter, activeTab]);

  const fetchMeetings = useCallback(async () => {
    setLoading(true);
    try {
      const buildParams = (status: string | null, page: number, limit: number) => {
        const params = new URLSearchParams({
          page: page.toString(),
          limit: limit.toString(),
        });
        if (status) params.append('status', status);
        if (typeFilter !== 'all') params.append('type', typeFilter);
        if (debouncedSearch.trim()) params.append('search', debouncedSearch.trim());
        if (scopeFilter !== 'related') params.append('scope', scopeFilter);
        return params;
      };

      // The API accepts a single exact `status`, so multi-status tabs
      // (upcoming = scheduled+waiting, previous = ended+cancelled+expired)
      // are fetched per status, merged, and paginated client-side. This
      // replaces the old behaviour of filtering only the current server
      // page, which made tabs falsely appear empty.
      const TAB_STATUSES: Record<string, string[] | null> = {
        upcoming: ['scheduled', 'waiting'],
        ongoing: ['live'],
        previous: ['ended', 'cancelled', 'expired'],
        all: null,
      };
      const explicitStatus = statusFilter !== 'all' ? [statusFilter] : TAB_STATUSES[activeTab];

      if (!explicitStatus) {
        const response = await API.get(`/meetings?${buildParams(null, pagination.page, pagination.limit).toString()}`);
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
        return;
      }

      const responses = await Promise.all(
        explicitStatus.map(status => API.get(`/meetings?${buildParams(status, 1, 100).toString()}`))
      );
      const byId = new Map<string, Meeting>();
      for (const r of responses) {
        for (const m of (r.data.meetings || []) as Meeting[]) byId.set(m._id, m);
      }
      let merged = Array.from(byId.values());
      // Preserve the date-aware upcoming/previous semantics previously done
      // by the client-side filter.
      const today = startOfDay(new Date());
      if (activeTab === 'upcoming' && statusFilter === 'all') {
        merged = merged.filter(m => !m.scheduledAt || isAfter(new Date(m.scheduledAt), today) || new Date(m.scheduledAt).getTime() === today.getTime());
        merged.sort((a, b) => {
          const at = a.scheduledAt ? new Date(a.scheduledAt).getTime() : Number.MAX_SAFE_INTEGER;
          const bt = b.scheduledAt ? new Date(b.scheduledAt).getTime() : Number.MAX_SAFE_INTEGER;
          return at - bt;
        });
      } else if (activeTab === 'previous' && statusFilter === 'all') {
        merged.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      } else {
        merged.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      }

      const first = responses[0];
      setStats({
        upcoming: first?.data.summary?.upcoming || 0,
        ongoing: first?.data.summary?.ongoing || 0,
        previous: first?.data.summary?.previous || 0,
        total: first?.data.summary
          ? (first.data.summary.upcoming || 0) + (first.data.summary.ongoing || 0) + (first.data.summary.previous || 0)
          : merged.length,
      });
      const total = merged.length;
      const pages = Math.max(1, Math.ceil(total / pagination.limit));
      const safePage = Math.min(pagination.page, pages);
      setMeetings(merged.slice((safePage - 1) * pagination.limit, safePage * pagination.limit));
      setPagination(prev => ({ ...prev, page: safePage, total, pages }));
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
  }, [pagination.page, pagination.limit, statusFilter, typeFilter, debouncedSearch, scopeFilter, activeTab, toast]);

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

  const [confirmMeeting, setConfirmMeeting] = useState<Meeting | null>(null);
  const [confirmAction, setConfirmAction] = useState<'delete' | 'end'>('delete');
  const requestDeleteMeeting = (meeting: Meeting) => { setConfirmAction('delete'); setConfirmMeeting(meeting); };
  const requestEndMeeting = (meeting: Meeting) => { setConfirmAction('end'); setConfirmMeeting(meeting); };

  const handleDeleteMeeting = async (meeting: Meeting) => {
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
    try {
      await API.post(`/meetings/${meeting._id}/end`, {});
      toast({ title: 'Meeting ended', description: 'The meeting has ended' });
      fetchMeetings();
    } catch (err: any) {
      toast({ title: 'Error', description: err.response?.data?.message || 'Failed to end meeting', variant: 'destructive' });
    }
  };

  // `meetings` already holds the current tab's page (fetchMeetings applies
  // the tab's statuses server-side / merged client-side and paginates).
  const filteredMeetings = meetings;

  const paginationControls = pagination.pages > 1 ? (
    <div className="flex flex-wrap items-center justify-center gap-2 mt-4">
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="min-h-11 rounded-full px-4"
        onClick={() => setPagination(p => ({ ...p, page: Math.max(1, p.page - 1) }))}
        disabled={pagination.page === 1}
      >
        Previous
      </Button>
      <span className="px-2 text-sm text-meet-mutedtext" aria-live="polite">
        Page {pagination.page} of {pagination.pages}
      </span>
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="min-h-11 rounded-full px-4"
        onClick={() => setPagination(p => ({ ...p, page: Math.min(pagination.pages, p.page + 1) }))}
        disabled={pagination.page === pagination.pages}
      >
        Next
      </Button>
    </div>
  ) : null;

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-5 sm:space-y-6 max-w-[1400px] mx-auto w-full">
      {/* Header */}
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl sm:text-[28px] font-medium text-meet-ink">Meetings</h1>
        <p className="text-sm sm:text-base text-meet-mutedtext">Secure video meetings for your team — create, schedule, or join with a code.</p>
      </div>

      {/* Hero: create / join (Meet home pattern, real actions only) */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="rounded-[24px] border-meet-divider shadow-none">
          <CardContent className="p-5 sm:p-6">
            <div className="flex items-center gap-2 text-meet-blue mb-2">
              <Video className="h-5 w-5" aria-hidden />
              <span className="text-sm font-medium">New meeting</span>
            </div>
            <p className="text-meet-ink font-medium text-lg leading-snug">Start or schedule a video meeting</p>
            <p className="text-sm text-meet-mutedtext mt-1">Instant meetings start now. Scheduled meetings can be shared with your team.</p>
            <div className="flex flex-wrap gap-2 mt-4">
              <Button type="button" onClick={handleStartInstantMeeting} className="min-h-11 rounded-full px-5 bg-meet-blue hover:bg-meet-blue-hover">
                <Video className="h-4 w-4 mr-2" aria-hidden />
                New meeting
              </Button>
              <Button type="button" variant="outline" onClick={handleScheduleMeeting} className="min-h-11 rounded-full px-5 border-meet-divider">
                <Calendar className="h-4 w-4 mr-2" aria-hidden />
                Schedule
              </Button>
              <Button type="button" variant="ghost" onClick={() => navigate('/meetings/history')} className="min-h-11 rounded-full px-4 text-meet-blue hover:bg-meet-blue/10">
                <Clock className="h-4 w-4 mr-2" aria-hidden />
                History
              </Button>
            </div>
          </CardContent>
        </Card>
        <Card className="rounded-[24px] border-meet-divider shadow-none">
          <CardContent className="p-5 sm:p-6">
            <div className="flex items-center gap-2 text-meet-blue mb-2">
              <ExternalLink className="h-5 w-5" aria-hidden />
              <span className="text-sm font-medium">Join a meeting</span>
            </div>
            <p className="text-meet-ink font-medium text-lg leading-snug">Have a code or link?</p>
            <p className="text-sm text-meet-mutedtext mt-1">Enter the meeting code from your invite to check your camera before joining.</p>
            <div className="mt-4">
              <Button type="button" variant="outline" onClick={() => setShowJoinDialog(true)} className="min-h-11 rounded-full px-5 border-meet-divider">
                Enter a meeting code
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Stats (from the API summary) */}
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-3">
        {[
          { label: 'Upcoming', value: stats.upcoming, icon: Calendar, cls: 'bg-meet-blue/10 text-meet-blue' },
          { label: 'Ongoing now', value: stats.ongoing, icon: Video, cls: 'bg-meet-green/10 text-meet-green' },
          { label: 'Completed', value: stats.previous, icon: CheckCircle, cls: 'bg-meet-tile/20 text-meet-ink' },
          { label: 'Total meetings', value: stats.total, icon: Users, cls: 'bg-meet-yellow/15 text-meet-ink' },
        ].map(s => (
          <Card key={s.label} className="shadow-none rounded-2xl border-meet-divider">
            <CardContent className="p-4 flex items-center gap-3 min-w-0">
              <div className={`h-10 w-10 shrink-0 rounded-full flex items-center justify-center ${s.cls}`} aria-hidden>
                <s.icon className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <p className="text-2xl font-medium text-meet-ink leading-none">{s.value}</p>
                <p className="text-xs text-meet-mutedtext mt-1 truncate">{s.label}</p>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Quick Actions */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <Button
          type="button"
          variant="outline"
          onClick={handleStartInstantMeeting}
          className="h-auto min-h-24 py-4 flex-col gap-1.5 rounded-2xl border-meet-divider"
        >
          <Video className="h-7 w-7 text-meet-blue" aria-hidden />
          <span className="font-medium text-meet-ink">Start instant</span>
          <span className="text-xs text-meet-mutedtext">Start a meeting now</span>
        </Button>
        <Button
          type="button"
          variant="outline"
          onClick={handleScheduleMeeting}
          className="h-auto min-h-24 py-4 flex-col gap-1.5 rounded-2xl border-meet-divider"
        >
          <Calendar className="h-7 w-7 text-meet-green" aria-hidden />
          <span className="font-medium text-meet-ink">Schedule</span>
          <span className="text-xs text-meet-mutedtext">Plan for later</span>
        </Button>
        <Button
          type="button"
          variant="outline"
          onClick={() => setShowJoinDialog(true)}
          className="h-auto min-h-24 py-4 flex-col gap-1.5 rounded-2xl border-meet-divider"
        >
          <ExternalLink className="h-7 w-7 text-meet-blue" aria-hidden />
          <span className="font-medium text-meet-ink">Join meeting</span>
          <span className="text-xs text-meet-mutedtext">Enter meeting code</span>
        </Button>
        <Button
          type="button"
          variant={scopeFilter === 'created' ? 'default' : 'outline'}
          className={`h-auto min-h-24 py-4 flex-col gap-1.5 rounded-2xl ${scopeFilter === 'created' ? 'bg-meet-blue hover:bg-meet-blue-hover' : 'border-meet-divider'}`}
          onClick={() => { setScopeFilter(prev => (prev === 'created' ? 'related' : 'created')); setActiveTab('all'); }}
          aria-pressed={scopeFilter === 'created'}
        >
          <Users className={`h-7 w-7 ${scopeFilter === 'created' ? 'text-white' : 'text-meet-ink'}`} aria-hidden />
          <span className="font-medium">My meetings</span>
          <span className={`text-xs ${scopeFilter === 'created' ? 'text-white/80' : 'text-meet-mutedtext'}`}>{scopeFilter === 'created' ? 'Showing only mine' : 'Created by me'}</span>
        </Button>
      </div>

      {/* Filters & Search */}
      <Card className="rounded-2xl border-meet-divider shadow-none">
        <CardContent className="p-4">
          <div className="flex flex-wrap gap-3">
            <div className="relative flex-1 basis-64 min-w-[200px]">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-meet-mutedtext" aria-hidden />
              <Input
                type="search"
                placeholder="Search meetings"
                aria-label="Search meetings"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                className="pl-10 min-h-11 rounded-full border-meet-divider"
              />
            </div>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-full sm:w-[170px] shrink-0 min-h-11 rounded-full border-meet-divider" aria-label="Filter by status">
                <SelectValue placeholder="All status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All status</SelectItem>
                <SelectItem value="scheduled">Scheduled</SelectItem>
                <SelectItem value="waiting">Waiting</SelectItem>
                <SelectItem value="live">Live</SelectItem>
                <SelectItem value="ended">Ended</SelectItem>
                <SelectItem value="cancelled">Cancelled</SelectItem>
              </SelectContent>
            </Select>
            <Select value={typeFilter} onValueChange={setTypeFilter}>
              <SelectTrigger className="w-full sm:w-[160px] shrink-0 min-h-11 rounded-full border-meet-divider" aria-label="Filter by type">
                <SelectValue placeholder="All types" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All types</SelectItem>
                <SelectItem value="instant">Instant</SelectItem>
                <SelectItem value="scheduled">Scheduled</SelectItem>
                <SelectItem value="personal">Personal</SelectItem>
              </SelectContent>
            </Select>
            <Select value={scopeFilter} onValueChange={(v) => setScopeFilter(v as typeof scopeFilter)}>
              <SelectTrigger className="w-full sm:w-[170px] shrink-0 min-h-11 rounded-full border-meet-divider" aria-label="Filter by relation">
                <SelectValue placeholder="All related" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="related">All related</SelectItem>
                <SelectItem value="created">Created by me</SelectItem>
                <SelectItem value="invited">Invited to me</SelectItem>
                <SelectItem value="joined">I've joined</SelectItem>
              </SelectContent>
            </Select>
            <Button type="button" variant="outline" className="min-h-11 rounded-full px-4 border-meet-divider shrink-0" onClick={fetchMeetings} disabled={loading}>
              <Loader2 className={`h-4 w-4 mr-2 ${loading ? 'animate-spin' : ''}`} aria-hidden />
              Refresh
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Tabs */}
      <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as typeof activeTab)} className="w-full min-w-0">
        <TabsList className="inline-flex w-full max-w-full overflow-x-auto justify-start h-auto p-1 rounded-full bg-meet-lightbg border border-meet-divider">
          <TabsTrigger value="upcoming" className="flex-1 min-w-[104px] whitespace-nowrap min-h-10 rounded-full">Upcoming</TabsTrigger>
          <TabsTrigger value="ongoing" className="flex-1 min-w-[104px] whitespace-nowrap min-h-10 rounded-full">Ongoing</TabsTrigger>
          <TabsTrigger value="previous" className="flex-1 min-w-[104px] whitespace-nowrap min-h-10 rounded-full">Previous</TabsTrigger>
          <TabsTrigger value="all" className="flex-1 min-w-[104px] whitespace-nowrap min-h-10 rounded-full">All</TabsTrigger>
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
                  onDelete={() => requestDeleteMeeting(meeting)}
                  onStart={() => handleStartMeeting(meeting)}
                  onEnd={() => requestEndMeeting(meeting)}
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
                  onDelete={() => requestDeleteMeeting(meeting)}
                  onStart={() => handleStartMeeting(meeting)}
                  onEnd={() => requestEndMeeting(meeting)}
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
                  onDelete={() => requestDeleteMeeting(meeting)}
                  onStart={() => handleStartMeeting(meeting)}
                  onEnd={() => requestEndMeeting(meeting)}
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
                    onDelete={() => requestDeleteMeeting(meeting)}
                    onStart={() => handleStartMeeting(meeting)}
                    onEnd={() => requestEndMeeting(meeting)}
                  onShare={() => handleShareMeeting(meeting)}
                  />
                ))}
              </div>
              {/* Pagination rendered once below the Tabs (all tabs paginate). */}
            </>
          )}
        </TabsContent>
      </Tabs>

      {paginationControls}

      {/* Delete / end confirmation */}
      <AlertDialog open={!!confirmMeeting} onOpenChange={(open) => { if (!open) setConfirmMeeting(null); }}>
        <AlertDialogContent className="max-w-[calc(100vw-2rem)] sm:max-w-md rounded-[24px]">
          <AlertDialogHeader>
            <AlertDialogTitle>
              {confirmAction === 'delete' ? 'Delete this meeting?' : 'End this meeting for everyone?'}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {confirmAction === 'delete'
                ? `"${confirmMeeting?.title}" will be cancelled and removed from your upcoming meetings.`
                : `"${confirmMeeting?.title}" will end for all participants.`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="flex-col-reverse sm:flex-row gap-2">
            <AlertDialogCancel className="min-h-11 rounded-full px-5">Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="min-h-11 rounded-full px-5 bg-meet-red hover:bg-meet-red text-white"
              onClick={() => {
                const m = confirmMeeting;
                setConfirmMeeting(null);
                if (!m) return;
                if (confirmAction === 'delete') void handleDeleteMeeting(m);
                else void handleEndMeeting(m);
              }}
            >
              {confirmAction === 'delete' ? 'Delete meeting' : 'End meeting'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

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
        onDelete={selectedMeeting ? () => requestDeleteMeeting(selectedMeeting) : undefined}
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
    <Card className="hover:shadow-md transition-shadow rounded-2xl border-meet-divider">
      <CardContent className="p-4">
        <div className="flex flex-col sm:flex-row sm:items-center gap-4">
          {/* Meeting Info */}
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 sm:gap-3 flex-wrap">
              <div className="flex items-center gap-1.5 bg-meet-blue/10 text-meet-blue rounded-full px-2.5 py-1 shrink-0">
                {type.icon}
                <span className="text-xs font-medium">{type.label}</span>
              </div>
              <h3 className="text-base sm:text-lg font-medium text-meet-ink truncate min-w-0 flex-1" title={meeting.title}>{meeting.title}</h3>
              <Badge variant={status.variant} className="gap-1 shrink-0">
                {status.icon}
                {status.label}
              </Badge>
              {meeting.isHost && (
                <Badge variant="secondary" className="gap-1 shrink-0">
                  <Users className="h-3 w-3" />
                  Host
                </Badge>
              )}
              {meeting.isCohost && !meeting.isHost && (
                <Badge variant="outline" className="gap-1 shrink-0">
                  <Users className="h-3 w-3" />
                  Co-host
                </Badge>
              )}
            </div>

            <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1.5 text-sm text-meet-mutedtext">
              {meeting.scheduledAt && (
                <span className="flex items-center gap-1.5">
                  <Calendar className="h-4 w-4 shrink-0" aria-hidden />
                  {format(parseISO(meeting.scheduledAt), 'MMM d, yyyy')}
                </span>
              )}
              {meeting.scheduledAt && (
                <span className="flex items-center gap-1.5">
                  <Clock className="h-4 w-4 shrink-0" aria-hidden />
                  {format(parseISO(meeting.scheduledAt), 'h:mm a')}
                </span>
              )}
              {meeting.duration > 0 && (
                <span className="flex items-center gap-1.5">
                  <Clock className="h-4 w-4 shrink-0" aria-hidden />
                  {formatDuration(meeting.duration)}
                </span>
              )}
              <span className="flex items-center gap-1.5">
                <Users className="h-4 w-4 shrink-0" aria-hidden />
                {meeting.participantCount} participants
              </span>
              <span className="flex items-center gap-1.5 min-w-0 max-w-full">
                <span className="text-meet-mutedtext shrink-0">Host:</span>
                <span className="truncate">{meeting.hostName}</span>
              </span>
            </div>

            {meeting.description && (
              <p className="mt-2 text-sm text-meet-mutedtext line-clamp-2 break-words">{meeting.description}</p>
            )}
          </div>

          {/* Actions */}
          <div className="flex flex-row sm:flex-col lg:flex-row gap-2 shrink-0 sm:ml-4">
            {canJoin && (
              <Button type="button" onClick={onJoin} className="min-h-11 rounded-full px-4 bg-meet-blue hover:bg-meet-blue-hover flex-1 sm:flex-none">
                <Video className="h-4 w-4 mr-2" aria-hidden />
                {meeting.status === 'live' ? 'Join now' : meeting.status === 'waiting' ? 'Join waiting room' : 'Join'}
              </Button>
            )}
            <Button type="button" variant="outline" onClick={onCopyLink} className="min-h-11 min-w-11 rounded-full px-3 border-meet-divider" aria-label="Copy meeting link">
              <Copy className="h-4 w-4" aria-hidden />
              <span className="hidden lg:inline ml-2">Copy link</span>
            </Button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button type="button" variant="ghost" size="icon" className="min-h-11 min-w-11 rounded-full" aria-label={`More actions for ${meeting.title}`}>
                  <MoreVertical className="h-5 w-5" />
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