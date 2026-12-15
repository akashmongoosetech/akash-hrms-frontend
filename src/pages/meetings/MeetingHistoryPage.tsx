import React, { useState, useEffect, useCallback } from 'react';
import { Calendar, Clock, Users, Download, Search, Filter, ChevronDown, Loader2, FileText, BarChart2 } from 'lucide-react';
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
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { format, parseISO, subDays, startOfDay, endOfDay } from 'date-fns';
import API from '../../utils/api';
import { useToast } from '../../hooks/use-toast';

interface MeetingHistory {
  _id: string;
  meetingId: string;
  title: string;
  hostName: string;
  hostId: string;
  startedAt: string | null;
  endedAt: string | null;
  duration: number;
  participantCount: number;
  status: string;
  meetingType: string;
  createdAt: string;
}

interface AttendanceRecord {
  participantId: string;
  displayName: string;
  participantType: string;
  joinedAt: string | null;
  leftAt: string | null;
  duration: number;
  userId: string | null;
}

export const MeetingHistoryPage: React.FC = () => {
  const [meetings, setMeetings] = useState<MeetingHistory[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [dateRange, setDateRange] = useState<{ from: Date | undefined; to: Date | undefined }>({
    from: subDays(new Date(), 30),
    to: new Date(),
  });
  const [pagination, setPagination] = useState({ page: 1, limit: 20, total: 0, pages: 0 });
  const [selectedMeeting, setSelectedMeeting] = useState<MeetingHistory | null>(null);
  const [attendanceRecords, setAttendanceRecords] = useState<AttendanceRecord[]>([]);
  const [showAttendanceDialog, setShowAttendanceDialog] = useState(false);
  const [attendanceLoading, setAttendanceLoading] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const { toast } = useToast();

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(searchQuery), 400);
    return () => clearTimeout(t);
  }, [searchQuery]);

  useEffect(() => {
    setPagination(prev => ({ ...prev, page: 1 }));
  }, [statusFilter, dateRange, debouncedSearch]);

  const fetchMeetings = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        page: pagination.page.toString(),
        limit: pagination.limit.toString(),
      });
      if (statusFilter !== 'all') params.append('status', statusFilter);
      if (debouncedSearch.trim()) params.append('search', debouncedSearch.trim());
      if (dateRange.from) params.append('from', dateRange.from.toISOString());
      if (dateRange.to) params.append('to', dateRange.to.toISOString());

      const response = await API.get(`/meetings/history?${params.toString()}`);
      setMeetings(response.data.meetings);
      setPagination(prev => ({
        ...prev,
        total: response.data.pagination.total,
        pages: response.data.pagination.pages,
      }));
    } catch (error) {
      console.error('Error fetching meeting history:', error);
      toast({ title: 'Error', description: 'Failed to load meeting history', variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  }, [pagination.page, pagination.limit, statusFilter, dateRange, debouncedSearch, refreshKey, toast]);

  useEffect(() => {
    fetchMeetings();
  }, [fetchMeetings]);

  const fetchAttendance = async (meeting: MeetingHistory) => {
    setAttendanceLoading(true);
    try {
      const response = await API.get(`/meetings/${meeting._id}/attendance`);
      setAttendanceRecords(response.data.attendance);
      setSelectedMeeting(meeting);
      setShowAttendanceDialog(true);
    } catch (error) {
      console.error('Error fetching attendance:', error);
      toast({ title: 'Error', description: 'Failed to load attendance', variant: 'destructive' });
    } finally {
      setAttendanceLoading(false);
    }
  };

  const exportAttendance = async (meeting: MeetingHistory) => {
    try {
      const response = await API.get(`/meetings/${meeting._id}/attendance/export`, {
        responseType: 'blob',
      });
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `attendance-${meeting.meetingId}-${format(new Date(), 'yyyy-MM-dd')}.csv`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      toast({ title: 'Exported', description: 'Attendance report downloaded' });
    } catch (error) {
      console.error('Error exporting attendance:', error);
      toast({ title: 'Error', description: 'Failed to export attendance', variant: 'destructive' });
    }
  };

  const formatDuration = (seconds: number) => {
    const hrs = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    if (hrs > 0) return `${hrs}h ${mins}m`;
    return `${mins}m`;
  };

  const getStatusConfig = (status: string) => {
    const configs: Record<string, { label: string; variant: 'default' | 'secondary' | 'destructive' | 'outline' | 'success' }> = {
      scheduled: { label: 'Scheduled', variant: 'default' },
      waiting: { label: 'Waiting', variant: 'secondary' },
      live: { label: 'Live', variant: 'success' },
      ended: { label: 'Ended', variant: 'secondary' },
      cancelled: { label: 'Cancelled', variant: 'destructive' },
      expired: { label: 'Expired', variant: 'destructive' },
    };
    return configs[status] || { label: status, variant: 'default' };
  };

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-5 sm:space-y-6 max-w-[1400px] mx-auto w-full">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
        <div className="min-w-0">
          <h1 className="text-2xl sm:text-[28px] font-medium text-meet-ink">Meeting history</h1>
          <p className="text-sm sm:text-base text-meet-mutedtext mt-1">View past meetings and attendance records</p>
        </div>
        <div className="flex flex-wrap gap-2 shrink-0" role="group" aria-label="Date range presets">
          <Button type="button" variant="outline" className="min-h-11 rounded-full px-4 border-meet-divider" onClick={() => setDateRange({ from: subDays(new Date(), 7), to: new Date() })}>
            Last 7 days
          </Button>
          <Button type="button" variant="outline" className="min-h-11 rounded-full px-4 border-meet-divider" onClick={() => setDateRange({ from: subDays(new Date(), 30), to: new Date() })}>
            Last 30 days
          </Button>
          <Button type="button" variant="outline" className="min-h-11 rounded-full px-4 border-meet-divider" onClick={() => setDateRange({ from: subDays(new Date(), 90), to: new Date() })}>
            Last 90 days
          </Button>
        </div>
      </div>

      <Card className="rounded-2xl border-meet-divider shadow-none">
        <CardContent className="p-4">
          <div className="flex flex-wrap gap-3">
            <div className="relative flex-1 basis-56 min-w-[200px]">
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
                <SelectItem value="ended">Ended</SelectItem>
                <SelectItem value="cancelled">Cancelled</SelectItem>
                <SelectItem value="expired">Expired</SelectItem>
              </SelectContent>
            </Select>
            <div className="flex flex-wrap items-center gap-2 flex-1 sm:flex-none min-w-0">
              <Label htmlFor="historyFrom" className="text-sm font-medium text-meet-mutedtext shrink-0">From</Label>
              <Input
                id="historyFrom"
                type="date"
                value={dateRange.from ? format(dateRange.from, 'yyyy-MM-dd') : ''}
                onChange={e => setDateRange(prev => ({ ...prev, from: e.target.value ? new Date(e.target.value) : undefined }))}
                className="flex-1 min-w-[140px] sm:flex-none sm:w-[155px] min-h-11 rounded-full border-meet-divider"
              />
              <Label htmlFor="historyTo" className="text-sm font-medium text-meet-mutedtext shrink-0">To</Label>
              <Input
                id="historyTo"
                type="date"
                value={dateRange.to ? format(dateRange.to, 'yyyy-MM-dd') : ''}
                onChange={e => setDateRange(prev => ({ ...prev, to: e.target.value ? new Date(e.target.value) : undefined }))}
                className="flex-1 min-w-[140px] sm:flex-none sm:w-[155px] min-h-11 rounded-full border-meet-divider"
              />
            </div>
            <Button type="button" variant="outline" className="min-h-11 rounded-full px-4 border-meet-divider shrink-0" onClick={() => { setPagination(p => ({ ...p, page: 1 })); setRefreshKey(k => k + 1); }}>
              <Filter className="h-4 w-4 mr-2" aria-hidden />
              Refresh filters
            </Button>
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4">
        <Card className="rounded-2xl border-meet-divider shadow-none">
          <CardContent className="p-4">
            <div className="flex items-center gap-3 min-w-0">
              <div className="h-11 w-11 shrink-0 rounded-full bg-meet-blue/10 flex items-center justify-center" aria-hidden>
                <Users className="h-5 w-5 text-meet-blue" />
              </div>
              <div className="min-w-0">
                <p className="text-xs sm:text-sm text-meet-mutedtext truncate">Total meetings</p>
                <p className="text-xl sm:text-2xl font-medium text-meet-ink">{pagination.total}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="rounded-2xl border-meet-divider shadow-none">
          <CardContent className="p-4">
            <div className="flex items-center gap-3 min-w-0">
              <div className="h-11 w-11 shrink-0 rounded-full bg-meet-green/10 flex items-center justify-center" aria-hidden>
                <Clock className="h-5 w-5 text-meet-green" />
              </div>
              <div className="min-w-0">
                <p className="text-xs sm:text-sm text-meet-mutedtext truncate">Completed (this page)</p>
                <p className="text-xl sm:text-2xl font-medium text-meet-ink">
                  {meetings.filter(m => m.status === 'ended').length}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="rounded-2xl border-meet-divider shadow-none">
          <CardContent className="p-4">
            <div className="flex items-center gap-3 min-w-0">
              <div className="h-11 w-11 shrink-0 rounded-full bg-meet-tile/20 flex items-center justify-center" aria-hidden>
                <Clock className="h-5 w-5 text-meet-ink" />
              </div>
              <div className="min-w-0">
                <p className="text-xs sm:text-sm text-meet-mutedtext truncate">Duration (this page)</p>
                <p className="text-xl sm:text-2xl font-medium text-meet-ink">
                  {formatDuration(meetings.reduce((sum, m) => sum + m.duration, 0))}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="rounded-2xl border-meet-divider shadow-none">
          <CardContent className="p-4">
            <div className="flex items-center gap-3 min-w-0">
              <div className="h-11 w-11 shrink-0 rounded-full bg-meet-yellow/15 flex items-center justify-center" aria-hidden>
                <Users className="h-5 w-5 text-meet-ink" />
              </div>
              <div className="min-w-0">
                <p className="text-xs sm:text-sm text-meet-mutedtext truncate">Avg participants (this page)</p>
                <p className="text-xl sm:text-2xl font-medium text-meet-ink">
                  {meetings.length > 0
                    ? Math.round(meetings.reduce((sum, m) => sum + m.participantCount, 0) / meetings.length)
                    : 0}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardContent className="p-0">
          <ScrollArea className="max-h-[600px]">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Meeting</TableHead>
                  <TableHead>Host</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead>Duration</TableHead>
                  <TableHead>Participants</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableRow>
                    <TableCell colSpan={8} className="text-center py-8">
                      <Loader2 className="h-6 w-6 animate-spin mx-auto text-slate-400" />
                    </TableCell>
                  </TableRow>
                ) : meetings.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={8} className="text-center py-12">
                      <div className="flex flex-col items-center gap-2">
                        <Calendar className="h-12 w-12 text-slate-300" />
                        <p className="text-slate-500">No meetings found</p>
                      </div>
                    </TableCell>
                  </TableRow>
                ) : (
                  meetings.map(meeting => {
                    const status = getStatusConfig(meeting.status);
                    return (
                      <TableRow key={meeting._id} className="hover:bg-slate-50">
                        <TableCell>
                          <div>
                            <p className="font-medium text-slate-900">{meeting.title}</p>
                            <p className="text-xs text-slate-500 font-mono">{meeting.meetingId}</p>
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <Avatar className="h-8 w-8">
                              <AvatarFallback className="bg-blue-500 text-white text-xs">
                                {(meeting.hostName || 'U').charAt(0).toUpperCase()}
                              </AvatarFallback>
                            </Avatar>
                            <span className="text-sm text-slate-900">{meeting.hostName}</span>
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge variant="secondary" className="text-xs whitespace-nowrap">
                            {meeting.meetingType === 'instant' ? 'Instant' : meeting.meetingType === 'personal' ? 'Personal' : 'Scheduled'}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <div className="text-sm">
                            <p>{meeting.startedAt ? format(parseISO(meeting.startedAt), 'MMM d, yyyy') : 'Not started'}</p>
                            <p className="text-slate-500">{meeting.startedAt ? format(parseISO(meeting.startedAt), 'h:mm a') : '-'}</p>
                          </div>
                        </TableCell>
                        <TableCell>
                          <span className="font-mono text-sm">{formatDuration(meeting.duration)}</span>
                        </TableCell>
                        <TableCell>
                          <span className="text-sm font-medium">{meeting.participantCount}</span>
                        </TableCell>
                        <TableCell>
                          <Badge variant={status.variant}>{status.label}</Badge>
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex items-center justify-end gap-1">
                            <Button type="button" variant="ghost" size="icon" className="min-h-11 min-w-11 rounded-full text-meet-blue hover:bg-meet-blue/10" onClick={() => fetchAttendance(meeting)} aria-label={`View attendance for ${meeting.title}`} title="View attendance">
                              <FileText className="h-4 w-4" />
                            </Button>
                            <Button type="button" variant="ghost" size="icon" className="min-h-11 min-w-11 rounded-full text-meet-blue hover:bg-meet-blue/10" onClick={() => exportAttendance(meeting)} aria-label={`Export attendance CSV for ${meeting.title}`} title="Export attendance CSV">
                              <Download className="h-4 w-4" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </ScrollArea>
          {pagination.pages > 1 && (
            <div className="flex flex-wrap justify-center items-center gap-2 p-4 border-t border-meet-divider">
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
              <span className="flex items-center px-2 text-sm text-meet-mutedtext" aria-live="polite">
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
          )}
        </CardContent>
      </Card>

      <Dialog open={showAttendanceDialog} onOpenChange={setShowAttendanceDialog}>
        <DialogContent className="max-w-[calc(100vw-2rem)] sm:max-w-4xl max-h-[90dvh] rounded-[24px]">
          <DialogHeader>
            <DialogTitle>Attendance report</DialogTitle>
            <DialogDescription>
              {selectedMeeting?.title} • {selectedMeeting?.startedAt ? format(parseISO(selectedMeeting.startedAt), 'MMM d, yyyy h:mm a') : 'Not started'}
              • {attendanceRecords.length} participants
            </DialogDescription>
            <div className="flex justify-end pt-1">
              <Button type="button" variant="outline" size="sm" className="min-h-11 rounded-full px-4 border-meet-divider" onClick={() => exportAttendance(selectedMeeting!)} disabled={!selectedMeeting}>
                <Download className="h-4 w-4 mr-2" aria-hidden />
                Export CSV
              </Button>
            </div>
          </DialogHeader>
          <ScrollArea className="max-h-[60vh] p-4">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Participant</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Joined</TableHead>
                  <TableHead>Left</TableHead>
                  <TableHead>Duration</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {attendanceLoading ? (
                  <TableRow>
                    <TableCell colSpan={5} className="text-center py-8">
                      <Loader2 className="h-6 w-6 animate-spin mx-auto text-slate-400" />
                    </TableCell>
                  </TableRow>
                ) : attendanceRecords.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={5} className="text-center py-8 text-slate-500">
                      No attendance records
                    </TableCell>
                  </TableRow>
                ) : (
                  attendanceRecords.map(record => (
                    <TableRow key={record.participantId}>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <Avatar className="h-8 w-8">
                            <AvatarFallback className="bg-blue-500 text-white text-xs">
                              {(record.displayName || 'U').charAt(0).toUpperCase()}
                            </AvatarFallback>
                          </Avatar>
                          <span className="font-medium">{record.displayName}</span>
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className="text-xs capitalize">{record.participantType}</Badge>
                      </TableCell>
                      <TableCell>
                        {record.joinedAt ? format(parseISO(record.joinedAt), 'h:mm:ss a') : '-'}
                      </TableCell>
                      <TableCell>
                        {record.leftAt ? format(parseISO(record.leftAt), 'h:mm:ss a') : '-'}
                      </TableCell>
                      <TableCell>
                        <span className="font-mono">{formatDuration(record.duration)}</span>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </ScrollArea>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default MeetingHistoryPage;