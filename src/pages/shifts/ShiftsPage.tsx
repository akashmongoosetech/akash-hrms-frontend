import React, { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { motion } from 'framer-motion';
import {
  Plus,
  Clock,
  CalendarDays,
  Sun,
  Moon,
  Edit2,
  Trash2,
  UserPlus,
  Search,
  Filter,
  RefreshCw,
  Loader2,
  ChevronDown,
  ChevronUp,
  UserX,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import API from '../../utils/api';

interface Shift {
  _id: string;
  name: string;
  description?: string;
  startTime: string;
  endTime: string;
  gracePeriodMinutes: number;
  earlyDepartureMinutes: number;
  maxOvertimeMinutes: number;
  workingDays: number[];
  isNightShift: boolean;
  color: string;
  isActive: boolean;
  createdBy?: {
    _id: string;
    firstName: string;
    lastName: string;
  };
  createdAt: string;
  updatedAt: string;
}

interface ShiftAssignment {
  _id: string;
  employee: {
    _id: string;
    firstName: string;
    lastName: string;
    email: string;
    photo?: string;
    employeeCode?: string;
  };
  shift: {
    _id: string;
    name: string;
    startTime: string;
    endTime: string;
    color: string;
  };
  effectiveFrom: string;
  effectiveTo?: string;
  isActive: boolean;
  assignedBy?: {
    _id: string;
    firstName: string;
    lastName: string;
  };
  createdAt: string;
}

interface Pagination {
  currentPage: number;
  totalPages: number;
  totalItems: number;
  itemsPerPage: number;
}

const DAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export default function ShiftsPage() {
  const role = localStorage.getItem('role') || 'Employee';
  const isAdmin = ['Admin', 'SuperAdmin', 'HR'].includes(role);
  const isManager = ['Admin', 'SuperAdmin', 'HR', 'Manager'].includes(role);
  const canManage = isAdmin;
  const canViewAssignments = isManager;

  const [activeTab, setActiveTab] = useState<'shifts' | 'assignments' | 'my-shift'>('shifts');

  // Shifts state
  const [shifts, setShifts] = useState<Shift[]>([]);
  const [shiftsLoading, setShiftsLoading] = useState(true);
  const [shiftsPage, setShiftsPage] = useState(1);
  const [shiftsPagination, setShiftsPagination] = useState<Pagination>({
    currentPage: 1,
    totalPages: 1,
    totalItems: 0,
    itemsPerPage: 20,
  });
  const [shiftsSearch, setShiftsSearch] = useState('');
  const [shiftsStatus, setShiftsStatus] = useState('');

  // Assignments state
  const [assignments, setAssignments] = useState<ShiftAssignment[]>([]);
  const [assignmentsLoading, setAssignmentsLoading] = useState(true);
  const [assignmentsPage, setAssignmentsPage] = useState(1);
  const [assignmentsPagination, setAssignmentsPagination] = useState<Pagination>({
    currentPage: 1,
    totalPages: 1,
    totalItems: 0,
    itemsPerPage: 20,
  });
  const [assignmentsSearch, setAssignmentsSearch] = useState('');
  const [assignmentsFilter, setAssignmentsFilter] = useState('');

  // My shift state
  const [myShift, setMyShift] = useState<Shift | null>(null);
  const [myShiftLoading, setMyShiftLoading] = useState(true);

  // Modals
  const [shiftModalOpen, setShiftModalOpen] = useState(false);
  const [editingShift, setEditingShift] = useState<Shift | null>(null);
  const [shiftFormData, setShiftFormData] = useState({
    name: '',
    description: '',
    startTime: '09:00',
    endTime: '18:00',
    gracePeriodMinutes: 15,
    earlyDepartureMinutes: 10,
    maxOvertimeMinutes: 120,
    workingDays: [1, 2, 3, 4, 5],
    isNightShift: false,
    color: '#3B82F6',
  });
  const [shiftSubmitting, setShiftSubmitting] = useState(false);

  const [assignModalOpen, setAssignModalOpen] = useState(false);
  const [assignFormData, setAssignFormData] = useState({
    shiftId: '',
    employeeIds: [] as string[],
    effectiveFrom: '',
    effectiveTo: '',
  });
  const [assignSubmitting, setAssignSubmitting] = useState(false);
  const [employees, setEmployees] = useState<any[]>([]);
  const [employeesLoading, setEmployeesLoading] = useState(false);

  // Load shifts
  const loadShifts = async (targetPage: number) => {
    setShiftsLoading(true);
    try {
      const params: Record<string, string | number | boolean> = {
        page: targetPage,
        limit: 20,
      };
      if (shiftsSearch) params.search = shiftsSearch;
      if (shiftsStatus) params.isActive = shiftsStatus === 'active';

      const result = await API.get('/shifts', { params });
      setShifts(result.data.shifts);
      setShiftsPagination(result.data.pagination);
    } catch (error: any) {
      toast.error(error?.response?.data?.message || 'Unable to load shifts');
      setShifts([]);
    } finally {
      setShiftsLoading(false);
    }
  };

  // Load assignments
  const loadAssignments = async (targetPage: number) => {
    setAssignmentsLoading(true);
    try {
      const params: Record<string, string | number | boolean> = {
        page: targetPage,
        limit: 20,
      };
      if (assignmentsSearch) params.search = assignmentsSearch;
      if (assignmentsFilter) params.isActive = assignmentsFilter === 'active';

      const result = await API.get('/shifts/assignments', { params });
      setAssignments(result.data.assignments);
      setAssignmentsPagination(result.data.pagination);
    } catch (error: any) {
      toast.error(error?.response?.data?.message || 'Unable to load assignments');
      setAssignments([]);
    } finally {
      setAssignmentsLoading(false);
    }
  };

  // Load my shift
  const loadMyShift = async () => {
    setMyShiftLoading(true);
    try {
      const result = await API.get('/shifts/my-shift');
      setMyShift(result.data.shift);
    } catch (error: any) {
      console.error('Failed to load my shift:', error);
    } finally {
      setMyShiftLoading(false);
    }
  };

  // Load employees for assignment
  const loadEmployees = async () => {
    setEmployeesLoading(true);
    try {
      const result = await API.get('/users', { params: { role: 'Employee', status: 'Active', limit: 1000 } });
      setEmployees(result.data.users || []);
    } catch (error: any) {
      console.error('Failed to load employees:', error);
    } finally {
      setEmployeesLoading(false);
    }
  };

  useEffect(() => {
    loadShifts(shiftsPage);
  }, [shiftsPage, shiftsSearch, shiftsStatus]);

  useEffect(() => {
    if (activeTab === 'assignments') {
      loadAssignments(assignmentsPage);
    }
  }, [activeTab, assignmentsPage, assignmentsSearch, assignmentsFilter]);

  useEffect(() => {
    if (activeTab === 'my-shift') {
      loadMyShift();
    }
  }, [activeTab]);

  useEffect(() => {
    if (assignModalOpen) {
      loadEmployees();
    }
  }, [assignModalOpen]);

  const handleShiftSubmit = async (event: React.FormEvent) => {
    event.preventDefault();

    if (!shiftFormData.name.trim() || !shiftFormData.startTime || !shiftFormData.endTime) {
      toast.error('Please fill in all required fields');
      return;
    }

    setShiftSubmitting(true);
    try {
      const payload = {
        name: shiftFormData.name.trim(),
        description: shiftFormData.description?.trim(),
        startTime: shiftFormData.startTime,
        endTime: shiftFormData.endTime,
        gracePeriodMinutes: shiftFormData.gracePeriodMinutes,
        earlyDepartureMinutes: shiftFormData.earlyDepartureMinutes,
        maxOvertimeMinutes: shiftFormData.maxOvertimeMinutes,
        workingDays: shiftFormData.workingDays,
        isNightShift: shiftFormData.isNightShift,
        color: shiftFormData.color,
      };

      if (editingShift) {
        await API.put(`/shifts/${editingShift._id}`, payload);
        toast.success('Shift updated successfully');
      } else {
        await API.post('/shifts', payload);
        toast.success('Shift created successfully');
      }

      closeShiftModal();
      loadShifts(shiftsPage);
    } catch (error: any) {
      toast.error(error?.response?.data?.message || 'Failed to save shift');
    } finally {
      setShiftSubmitting(false);
    }
  };

  const handleAssignSubmit = async (event: React.FormEvent) => {
    event.preventDefault();

    if (!assignFormData.shiftId || assignFormData.employeeIds.length === 0 || !assignFormData.effectiveFrom) {
      toast.error('Please fill in all required fields');
      return;
    }

    setAssignSubmitting(true);
    try {
      await API.post('/shifts/assign', {
        shiftId: assignFormData.shiftId,
        employeeIds: assignFormData.employeeIds,
        effectiveFrom: assignFormData.effectiveFrom,
        effectiveTo: assignFormData.effectiveTo || undefined,
      });

      toast.success('Shift assigned successfully');
      closeAssignModal();
      loadAssignments(assignmentsPage);
    } catch (error: any) {
      toast.error(error?.response?.data?.message || 'Failed to assign shift');
    } finally {
      setAssignSubmitting(false);
    }
  };

  const openCreateShiftModal = () => {
    setEditingShift(null);
    setShiftFormData({
      name: '',
      description: '',
      startTime: '09:00',
      endTime: '18:00',
      gracePeriodMinutes: 15,
      earlyDepartureMinutes: 10,
      maxOvertimeMinutes: 120,
      workingDays: [1, 2, 3, 4, 5],
      isNightShift: false,
      color: '#3B82F6',
    });
    setShiftModalOpen(true);
  };

  const openEditShiftModal = (shift: Shift) => {
    setEditingShift(shift);
    setShiftFormData({
      name: shift.name,
      description: shift.description || '',
      startTime: shift.startTime,
      endTime: shift.endTime,
      gracePeriodMinutes: shift.gracePeriodMinutes,
      earlyDepartureMinutes: shift.earlyDepartureMinutes,
      maxOvertimeMinutes: shift.maxOvertimeMinutes,
      workingDays: shift.workingDays,
      isNightShift: shift.isNightShift,
      color: shift.color,
    });
    setShiftModalOpen(true);
  };

  const closeShiftModal = () => {
    setShiftModalOpen(false);
    setEditingShift(null);
  };

  const openAssignModal = () => {
    setAssignFormData({
      shiftId: '',
      employeeIds: [],
      effectiveFrom: new Date().toISOString().split('T')[0],
      effectiveTo: '',
    });
    setAssignModalOpen(true);
  };

  const closeAssignModal = () => {
    setAssignModalOpen(false);
  };

  const handleDeleteShift = async (shift: Shift) => {
    if (!confirm(`Are you sure you want to deactivate "${shift.name}"?`)) return;

    try {
      await API.delete(`/shifts/${shift._id}`);
      toast.success('Shift deactivated successfully');
      loadShifts(shiftsPage);
    } catch (error: any) {
      toast.error(error?.response?.data?.message || 'Failed to deactivate shift');
    }
  };

  const handleDeactivateAssignment = async (assignment: ShiftAssignment) => {
    if (!confirm('Are you sure you want to deactivate this assignment?')) return;

    try {
      await API.delete(`/shifts/assignments/${assignment._id}`);
      toast.success('Assignment deactivated successfully');
      loadAssignments(assignmentsPage);
    } catch (error: any) {
      toast.error(error?.response?.data?.message || 'Failed to deactivate assignment');
    }
  };

  const toggleWorkingDay = (day: number) => {
    setShiftFormData((prev) => ({
      ...prev,
      workingDays: prev.workingDays.includes(day)
        ? prev.workingDays.filter((d) => d !== day)
        : [...prev.workingDays, day].sort((a, b) => a - b),
    }));
  };

  const formatShiftTime = (start: string, end: string) => {
    const format = (time: string) => {
      const [h, m] = time.split(':');
      const hour = parseInt(h);
      const ampm = hour >= 12 ? 'PM' : 'AM';
      const displayHour = hour % 12 || 12;
      return `${displayHour}:${m} ${ampm}`;
    };
    return `${format(start)} - ${format(end)}`;
  };

  return (
    <div className="mx-auto w-full max-w-7xl space-y-6 p-4 sm:p-6">
      {/* Header */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-blue-600">
            Office
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-gray-900 sm:text-3xl">
            Shift Management
          </h1>
          <p className="mt-1 text-sm text-gray-500">
            Configure work shifts and assign them to employees.
          </p>
        </div>

        {canManage && activeTab === 'shifts' && (
          <Button onClick={openCreateShiftModal} className="h-10 gap-2">
            <Plus className="h-4 w-4" /> Create Shift
          </Button>
        )}

        {canManage && activeTab === 'assignments' && (
          <Button onClick={openAssignModal} className="h-10 gap-2">
            <UserPlus className="h-4 w-4" /> Assign Shift
          </Button>
        )}
      </div>

      {/* Tabs */}
      <div className="rounded-xl border border-gray-100 bg-white shadow-sm overflow-hidden">
        <div className="border-b border-gray-100">
          <nav className="flex -mb-px" aria-label="Tabs">
            <button
              onClick={() => setActiveTab('shifts')}
              className={`flex items-center gap-2 px-4 py-3 text-sm font-medium border-b-2 transition-colors ${
                activeTab === 'shifts'
                  ? 'border-blue-500 text-blue-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-200'
              }`}
            >
              <Clock className="h-4 w-4" /> Shifts
            </button>
            {canViewAssignments && (
              <button
                onClick={() => setActiveTab('assignments')}
                className={`flex items-center gap-2 px-4 py-3 text-sm font-medium border-b-2 transition-colors ${
                  activeTab === 'assignments'
                    ? 'border-blue-500 text-blue-600'
                    : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-200'
                }`}
              >
                <UserPlus className="h-4 w-4" /> Assignments
              </button>
            )}
            <button
              onClick={() => setActiveTab('my-shift')}
              className={`flex items-center gap-2 px-4 py-3 text-sm font-medium border-b-2 transition-colors ${
                activeTab === 'my-shift'
                  ? 'border-blue-500 text-blue-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-200'
              }`}
            >
              <CalendarDays className="h-4 w-4" /> My Shift
            </button>
          </nav>
        </div>

        {/* Shifts Tab */}
        {activeTab === 'shifts' && (
          <div className="p-5">
            {/* Filters */}
            <div className="mb-5 flex flex-wrap gap-3">
              <div className="relative flex-1 min-w-[200px]">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                <Input
                  type="text"
                  placeholder="Search shifts..."
                  value={shiftsSearch}
                  onChange={(e) => { setShiftsSearch(e.target.value); setShiftsPage(1); }}
                  className="h-10 pl-10"
                />
              </div>
              <Select value={shiftsStatus} onValueChange={(value) => { setShiftsStatus(value); setShiftsPage(1); }}>
                <SelectTrigger className="h-10 w-[180px]">
                  <SelectValue placeholder="All statuses" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="">All statuses</SelectItem>
                  <SelectItem value="active">Active</SelectItem>
                  <SelectItem value="inactive">Inactive</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Table */}
            <div className="rounded-lg border border-gray-100 overflow-hidden">
              <table className="min-w-full text-sm">
                <thead>
                  <tr className="border-b border-gray-100 bg-gray-50 text-left text-[11px] uppercase tracking-wide text-gray-400">
                    <th className="px-4 py-3 font-medium">Name</th>
                    <th className="px-4 py-3 font-medium">Time</th>
                    <th className="px-4 py-3 font-medium">Days</th>
                    <th className="px-4 py-3 font-medium">Type</th>
                    <th className="px-4 py-3 font-medium">Grace Period</th>
                    <th className="px-4 py-3 font-medium">Status</th>
                    <th className="px-4 py-3 font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {shiftsLoading
                    ? Array.from({ length: 5 }).map((_, index) => (
                        <tr key={index} className="animate-pulse">
                          <td className="px-4 py-4"><div className="h-4 w-24 rounded bg-gray-100" /></td>
                          <td className="px-4 py-4"><div className="h-4 w-20 rounded bg-gray-100" /></td>
                          <td className="px-4 py-4"><div className="h-4 w-28 rounded bg-gray-100" /></td>
                          <td className="px-4 py-4"><div className="h-4 w-16 rounded bg-gray-100" /></td>
                          <td className="px-4 py-4"><div className="h-4 w-16 rounded bg-gray-100" /></td>
                          <td className="px-4 py-4"><div className="h-5 w-20 rounded-full bg-gray-100" /></td>
                          <td className="px-4 py-4"><div className="ml-auto h-8 w-16 rounded bg-gray-100" /></td>
                        </tr>
                      ))
                    : shifts.map((shift) => (
                        <tr key={shift._id} className="transition-colors hover:bg-gray-50/70">
                          <td className="px-4 py-3.5">
                            <div className="flex items-center gap-3">
                              <div
                                className="h-9 w-9 rounded-lg flex items-center justify-center"
                                style={{ backgroundColor: shift.color + '20' }}
                              >
                                <span
                                  className="text-sm font-semibold"
                                  style={{ color: shift.color }}
                                >
                                  {shift.name.charAt(0)}
                                </span>
                              </div>
                              <div>
                                <p className="font-medium text-gray-900">{shift.name}</p>
                                {shift.description && (
                                  <p className="text-[11px] text-gray-400 truncate max-w-[200px]">{shift.description}</p>
                                )}
                              </div>
                            </div>
                          </td>
                          <td className="px-4 py-3.5 text-gray-700 font-medium">
                            {formatShiftTime(shift.startTime, shift.endTime)}
                          </td>
                          <td className="px-4 py-3.5">
                            <div className="flex flex-wrap gap-1">
                              {shift.workingDays.map((day) => (
                                <span
                                  key={day}
                                  className="inline-flex items-center justify-center h-5 w-5 rounded text-[10px] font-medium text-gray-600 bg-gray-100"
                                >
                                  {DAY_LABELS[day]}
                                </span>
                              ))}
                            </div>
                          </td>
                          <td className="px-4 py-3.5">
                            <span
                              className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[10px] font-medium ${
                                shift.isNightShift ? 'bg-indigo-50 text-indigo-700' : 'bg-blue-50 text-blue-700'
                              }`}
                            >
                              {shift.isNightShift ? (
                                <>
                                  <Moon className="h-3 w-3" /> Night
                                </>
                              ) : (
                                <>
                                  <Sun className="h-3 w-3" /> Day
                                </>
                              )}
                            </span>
                          </td>
                          <td className="px-4 py-3.5 text-gray-700 text-sm">
                            In: {shift.gracePeriodMinutes}min / Out: {shift.earlyDepartureMinutes}min
                          </td>
                          <td className="px-4 py-3.5">
                            <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                              shift.isActive ? 'bg-emerald-50 text-emerald-700' : 'bg-gray-50 text-gray-700'
                            }`}>
                              <span className={`h-1.5 w-1.5 rounded-full ${shift.isActive ? 'bg-emerald-500' : 'bg-gray-400'}`} />
                              {shift.isActive ? 'Active' : 'Inactive'}
                            </span>
                          </td>
                          <td className="px-4 py-3.5">
                            {canManage && (
                              <div className="flex items-center justify-end gap-2">
                                <Button
                                  variant="outline"
                                  size="sm"
                                  onClick={() => openEditShiftModal(shift)}
                                  className="text-gray-600 border-gray-200 hover:bg-gray-50"
                                >
                                  <Edit2 className="h-3.5 w-3.5" />
                                </Button>
                                <Button
                                  variant="outline"
                                  size="sm"
                                  onClick={() => handleDeleteShift(shift)}
                                  className="text-rose-600 border-rose-200 hover:bg-rose-50"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </Button>
                              </div>
                            )}
                          </td>
                        </tr>
                      ))}
                  {!shiftsLoading && shifts.length === 0 && (
                    <tr>
                      <td colSpan={7} className="px-4 py-12 text-center">
                        <div className="flex flex-col items-center justify-center">
                          <Clock className="h-8 w-8 text-gray-300" />
                          <p className="mt-2 text-sm font-medium text-gray-600">No shifts configured</p>
                          <p className="mt-1 text-xs text-gray-400">Create your first shift to get started</p>
                        </div>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            {shiftsPagination.totalPages > 1 && (
              <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-gray-100 pt-3">
                <p className="text-xs text-gray-500">
                  Showing page {shiftsPagination.currentPage} of {shiftsPagination.totalPages}
                </p>
                <div className="flex items-center gap-1">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={shiftsPagination.currentPage <= 1}
                    onClick={() => setShiftsPage((c) => Math.max(1, c - 1))}
                  >
                    Previous
                  </Button>
                  {Array.from({ length: shiftsPagination.totalPages }, (_, i) => i + 1)
                    .filter((p) => {
                      if (shiftsPagination.totalPages <= 7) return true;
                      return (
                        Math.abs(p - shiftsPagination.currentPage) <= 1 ||
                        p === 1 ||
                        p === shiftsPagination.totalPages
                      );
                    })
                    .map((p, i, list) => (
                      <span key={p} className="flex items-center">
                        {i > 0 && p - list[i - 1] > 1 && <span className="px-1 text-xs text-gray-400">…</span>}
                        <button
                          onClick={() => setShiftsPage(p)}
                          className={`h-8 min-w-8 rounded-lg px-2 text-xs font-medium transition ${
                            p === shiftsPagination.currentPage
                              ? 'bg-gray-900 text-white'
                              : 'text-gray-600 hover:bg-gray-100'
                          }`}
                        >
                          {p}
                        </button>
                      </span>
                    ))}
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={shiftsPagination.currentPage >= shiftsPagination.totalPages}
                    onClick={() => setShiftsPage((c) => Math.min(shiftsPagination.totalPages, c + 1))}
                  >
                    Next
                  </Button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Assignments Tab */}
        {activeTab === 'assignments' && canViewAssignments && (
          <div className="p-5">
            <div className="mb-5 flex flex-wrap gap-3">
              <div className="relative flex-1 min-w-[200px]">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                <Input
                  type="text"
                  placeholder="Search assignments..."
                  value={assignmentsSearch}
                  onChange={(e) => { setAssignmentsSearch(e.target.value); setAssignmentsPage(1); }}
                  className="h-10 pl-10"
                />
              </div>
              <Select value={assignmentsFilter} onValueChange={(value) => { setAssignmentsFilter(value); setAssignmentsPage(1); }}>
                <SelectTrigger className="h-10 w-[180px]">
                  <SelectValue placeholder="All" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="">All</SelectItem>
                  <SelectItem value="active">Active</SelectItem>
                  <SelectItem value="inactive">Inactive</SelectItem>
                  <SelectItem value="current">Current Only</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="rounded-lg border border-gray-100 overflow-hidden">
              <table className="min-w-full text-sm">
                <thead>
                  <tr className="border-b border-gray-100 bg-gray-50 text-left text-[11px] uppercase tracking-wide text-gray-400">
                    <th className="px-4 py-3 font-medium">Employee</th>
                    <th className="px-4 py-3 font-medium">Shift</th>
                    <th className="px-4 py-3 font-medium">Effective From</th>
                    <th className="px-4 py-3 font-medium">Effective To</th>
                    <th className="px-4 py-3 font-medium">Status</th>
                    <th className="px-4 py-3 font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {assignmentsLoading
                    ? Array.from({ length: 5 }).map((_, index) => (
                        <tr key={index} className="animate-pulse">
                          <td className="px-4 py-4"><div className="h-4 w-28 rounded bg-gray-100" /></td>
                          <td className="px-4 py-4"><div className="h-4 w-20 rounded bg-gray-100" /></td>
                          <td className="px-4 py-4"><div className="h-4 w-24 rounded bg-gray-100" /></td>
                          <td className="px-4 py-4"><div className="h-4 w-24 rounded bg-gray-100" /></td>
                          <td className="px-4 py-4"><div className="h-5 w-20 rounded-full bg-gray-100" /></td>
                          <td className="px-4 py-4"><div className="ml-auto h-8 w-16 rounded bg-gray-100" /></td>
                        </tr>
                      ))
                    : assignments.map((assignment) => (
                        <tr key={assignment._id} className="transition-colors hover:bg-gray-50/70">
                          <td className="px-4 py-3.5">
                            <div className="flex items-center gap-2">
                              {assignment.employee.photo ? (
                                <img src={assignment.employee.photo} alt="" className="h-8 w-8 rounded-full object-cover" />
                              ) : (
                                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-blue-500 to-indigo-600 text-sm font-semibold text-white">
                                  {assignment.employee.firstName?.[0]}{assignment.employee.lastName?.[0]}
                                </div>
                              )}
                              <div>
                                <p className="font-medium text-gray-900">{assignment.employee.firstName} {assignment.employee.lastName}</p>
                                <p className="text-[11px] text-gray-400">{assignment.employee.employeeCode || assignment.employee.email}</p>
                              </div>
                            </div>
                          </td>
                          <td className="px-4 py-3.5">
                            <div className="flex items-center gap-2">
                              <div
                                className="h-8 w-8 rounded-lg flex items-center justify-center"
                                style={{ backgroundColor: assignment.shift.color + '20' }}
                              >
                                <span className="text-sm font-semibold" style={{ color: assignment.shift.color }}>
                                  {assignment.shift.name.charAt(0)}
                                </span>
                              </div>
                              <span className="font-medium text-gray-900">{assignment.shift.name}</span>
                            </div>
                          </td>
                          <td className="px-4 py-3.5 text-gray-700">
                            {new Date(assignment.effectiveFrom).toLocaleDateString('en-US', { day: '2-digit', month: 'short', year: 'numeric' })}
                          </td>
                          <td className="px-4 py-3.5 text-gray-700">
                            {assignment.effectiveTo ? new Date(assignment.effectiveTo).toLocaleDateString('en-US', { day: '2-digit', month: 'short', year: 'numeric' }) : 'Ongoing'}
                          </td>
                          <td className="px-4 py-3.5">
                            <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold ${assignment.isActive ? 'bg-emerald-50 text-emerald-700' : 'bg-gray-50 text-gray-700'}`}>
                              <span className={`h-1.5 w-1.5 rounded-full ${assignment.isActive ? 'bg-emerald-500' : 'bg-gray-400'}`} />
                              {assignment.isActive ? 'Active' : 'Inactive'}
                            </span>
                          </td>
                          <td className="px-4 py-3.5">
                            {assignment.isActive && canManage && (
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => handleDeactivateAssignment(assignment)}
                                className="text-rose-600 border-rose-200 hover:bg-rose-50"
                              >
                                <UserX className="h-3.5 w-3.5" /> Deactivate
                              </Button>
                            )}
                          </td>
                        </tr>
                      ))}
                  {!assignmentsLoading && assignments.length === 0 && (
                    <tr>
                      <td colSpan={6} className="px-4 py-12 text-center">
                        <div className="flex flex-col items-center justify-center">
                          <UserPlus className="h-8 w-8 text-gray-300" />
                          <p className="mt-2 text-sm font-medium text-gray-600">No shift assignments</p>
                          <p className="mt-1 text-xs text-gray-400">Assign shifts to employees to get started</p>
                        </div>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            {assignmentsPagination.totalPages > 1 && (
              <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-gray-100 pt-3">
                <p className="text-xs text-gray-500">
                  Showing page {assignmentsPagination.currentPage} of {assignmentsPagination.totalPages}
                </p>
                <div className="flex items-center gap-1">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={assignmentsPagination.currentPage <= 1}
                    onClick={() => setAssignmentsPage((c) => Math.max(1, c - 1))}
                  >
                    Previous
                  </Button>
                  {Array.from({ length: assignmentsPagination.totalPages }, (_, i) => i + 1)
                    .filter((p) => {
                      if (assignmentsPagination.totalPages <= 7) return true;
                      return (
                        Math.abs(p - assignmentsPagination.currentPage) <= 1 ||
                        p === 1 ||
                        p === assignmentsPagination.totalPages
                      );
                    })
                    .map((p, i, list) => (
                      <span key={p} className="flex items-center">
                        {i > 0 && p - list[i - 1] > 1 && <span className="px-1 text-xs text-gray-400">…</span>}
                        <button
                          onClick={() => setAssignmentsPage(p)}
                          className={`h-8 min-w-8 rounded-lg px-2 text-xs font-medium transition ${
                            p === assignmentsPagination.currentPage
                              ? 'bg-gray-900 text-white'
                              : 'text-gray-600 hover:bg-gray-100'
                          }`}
                        >
                          {p}
                        </button>
                      </span>
                    ))}
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={assignmentsPagination.currentPage >= assignmentsPagination.totalPages}
                    onClick={() => setAssignmentsPage((c) => Math.min(assignmentsPagination.totalPages, c + 1))}
                  >
                    Next
                  </Button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* My Shift Tab */}
        {activeTab === 'my-shift' && (
          <div className="p-5">
            {myShiftLoading ? (
              <div className="flex flex-col items-center justify-center py-12">
                <Loader2 className="h-8 w-8 animate-spin text-blue-500" />
                <p className="mt-2 text-sm text-gray-500">Loading your shift...</p>
              </div>
            ) : myShift ? (
              <div className="grid gap-5 lg:grid-cols-2">
                <motion.div
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="rounded-2xl border border-gray-100 bg-white p-6 shadow-sm"
                >
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="text-lg font-semibold text-gray-900">Current Shift</h3>
                    <span
                      className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-sm font-medium ${
                        myShift.isNightShift ? 'bg-indigo-50 text-indigo-700' : 'bg-blue-50 text-blue-700'
                      }`}
                    >
                      {myShift.isNightShift ? (
                        <> <Moon className="h-4 w-4" /> Night Shift </>
                      ) : (
                        <> <Sun className="h-4 w-4" /> Day Shift </>
                      )}
                    </span>
                  </div>

                  <div className="space-y-4">
                    <div className="flex items-center gap-4">
                      <div className="flex h-14 w-14 items-center justify-center rounded-xl" style={{ backgroundColor: myShift.color + '20' }}>
                        <span className="text-2xl font-bold" style={{ color: myShift.color }}>
                          {myShift.name.charAt(0)}
                        </span>
                      </div>
                      <div>
                        <p className="text-2xl font-bold text-gray-900">{myShift.name}</p>
                        <p className="text-sm text-gray-500">{myShift.description || 'No description'}</p>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                      <div className="rounded-xl bg-gray-50/80 p-4">
                        <p className="text-[10px] uppercase tracking-wide text-gray-400 flex items-center gap-1.5">
                          <Clock className="h-3 w-3" /> Shift Hours
                        </p>
                        <p className="mt-1 text-lg font-semibold text-gray-900">{formatShiftTime(myShift.startTime, myShift.endTime)}</p>
                      </div>
                      <div className="rounded-xl bg-gray-50/80 p-4">
                        <p className="text-[10px] uppercase tracking-wide text-gray-400 flex items-center gap-1.5">
                          <CalendarDays className="h-3 w-3" /> Working Days
                        </p>
                        <p className="mt-1 text-sm font-semibold text-gray-900 flex flex-wrap gap-1">
                          {myShift.workingDays.map((day) => (
                            <span key={day} className="inline-flex items-center justify-center h-6 w-6 rounded text-[10px] font-medium text-gray-600 bg-gray-100">
                              {DAY_LABELS[day]}
                            </span>
                          ))}
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-4 pt-2 border-t border-gray-100">
                      <div className="rounded-xl bg-gray-50/80 p-4">
                        <p className="text-[10px] uppercase tracking-wide text-gray-400">Late Grace Period</p>
                        <p className="mt-1 text-lg font-semibold text-gray-900">{myShift.gracePeriodMinutes} minutes</p>
                      </div>
                      <div className="rounded-xl bg-gray-50/80 p-4">
                        <p className="text-[10px] uppercase tracking-wide text-gray-400">Early Departure Grace</p>
                        <p className="mt-1 text-lg font-semibold text-gray-900">{myShift.earlyDepartureMinutes} minutes</p>
                      </div>
                    </div>

                    <div className="rounded-xl bg-gray-50/80 p-4">
                      <p className="text-[10px] uppercase tracking-wide text-gray-400">Max Daily Overtime</p>
                      <p className="mt-1 text-lg font-semibold text-gray-900">{myShift.maxOvertimeMinutes} minutes</p>
                    </div>
                  </div>
                </motion.div>

                <motion.div
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.1 }}
                  className="rounded-2xl border border-gray-100 bg-white p-6 shadow-sm"
                >
                  <h3 className="text-lg font-semibold text-gray-900 mb-4">Shift Policies</h3>
                  <div className="space-y-3 text-sm text-gray-600">
                    <p>• You must punch in within <strong>{myShift.gracePeriodMinutes} minutes</strong> after shift start time</p>
                    <p>• You can punch out up to <strong>{myShift.earlyDepartureMinutes} minutes</strong> before shift end time</p>
                    <p>• Maximum overtime allowed per day: <strong>{myShift.maxOvertimeMinutes} minutes</strong></p>
                    <p>• Working days: <strong>{myShift.workingDays.map(d => DAY_LABELS[d]).join(', ')}</strong></p>
                    <p>• Night shift: <strong>{myShift.isNightShift ? 'Yes' : 'No'}</strong></p>
                  </div>
                </motion.div>
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center py-12">
                <Clock className="h-12 w-12 text-gray-300" />
                <p className="mt-4 text-lg font-medium text-gray-600">No shift assigned</p>
                <p className="mt-2 text-sm text-gray-400 text-center max-w-md">
                  You don't have an active shift assignment. Contact your manager or HR to get assigned to a shift.
                </p>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Create/Edit Shift Modal */}
      {shiftModalOpen && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-gray-100 p-5">
              <h2 className="text-lg font-semibold text-gray-900">
                {editingShift ? 'Edit Shift' : 'Create Shift'}
              </h2>
              <button onClick={closeShiftModal} className="text-gray-400 hover:text-gray-600">
                <ChevronDown className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleShiftSubmit} className="p-5 space-y-5">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Shift Name *</label>
                <Input
                  type="text"
                  placeholder="e.g., Morning Shift"
                  value={shiftFormData.name}
                  onChange={(e) => setShiftFormData((prev) => ({ ...prev, name: e.target.value }))}
                  required
                  className="h-10"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
                <Textarea
                  placeholder="Optional description"
                  value={shiftFormData.description}
                  onChange={(e) => setShiftFormData((prev) => ({ ...prev, description: e.target.value }))}
                  rows={3}
                  className="w-full"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Start Time *</label>
                  <Input
                    type="time"
                    value={shiftFormData.startTime}
                    onChange={(e) => setShiftFormData((prev) => ({ ...prev, startTime: e.target.value }))}
                    required
                    className="h-10"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">End Time *</label>
                  <Input
                    type="time"
                    value={shiftFormData.endTime}
                    onChange={(e) => setShiftFormData((prev) => ({ ...prev, endTime: e.target.value }))}
                    required
                    className="h-10"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Late Grace Period (min)</label>
                  <Input
                    type="number"
                    min="0"
                    max="120"
                    value={shiftFormData.gracePeriodMinutes}
                    onChange={(e) => setShiftFormData((prev) => ({ ...prev, gracePeriodMinutes: parseInt(e.target.value) || 0 }))}
                    className="h-10"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Early Departure Grace (min)</label>
                  <Input
                    type="number"
                    min="0"
                    max="60"
                    value={shiftFormData.earlyDepartureMinutes}
                    onChange={(e) => setShiftFormData((prev) => ({ ...prev, earlyDepartureMinutes: parseInt(e.target.value) || 0 }))}
                    className="h-10"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Max Overtime (min)</label>
                  <Input
                    type="number"
                    min="0"
                    max="480"
                    value={shiftFormData.maxOvertimeMinutes}
                    onChange={(e) => setShiftFormData((prev) => ({ ...prev, maxOvertimeMinutes: parseInt(e.target.value) || 0 }))}
                    className="h-10"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Working Days</label>
                <div className="flex flex-wrap gap-2">
                  {DAY_LABELS.map((day, index) => (
                    <button
                      type="button"
                      key={index}
                      onClick={() => toggleWorkingDay(index)}
                      className={`inline-flex items-center justify-center h-9 w-9 rounded-lg text-sm font-medium transition ${
                        shiftFormData.workingDays.includes(index)
                          ? 'bg-blue-500 text-white'
                          : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                      }`}
                    >
                      {day}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="flex items-center gap-2">
                  <Input
                    type="checkbox"
                    id="isNightShift"
                    checked={shiftFormData.isNightShift}
                    onChange={(e) => setShiftFormData((prev) => ({ ...prev, isNightShift: e.target.checked }))}
                    className="h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                  />
                  <label htmlFor="isNightShift" className="text-sm font-medium text-gray-700">
                    Night Shift
                  </label>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Color</label>
                  <Input
                    type="color"
                    value={shiftFormData.color}
                    onChange={(e) => setShiftFormData((prev) => ({ ...prev, color: e.target.value }))}
                    className="h-10 w-20 cursor-pointer"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-gray-100">
                <Button type="button" variant="outline" onClick={closeShiftModal}>
                  Cancel
                </Button>
                <Button type="submit" disabled={shiftSubmitting}>
                  {shiftSubmitting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : ''}
                  {editingShift ? 'Update' : 'Create'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Assign Shift Modal */}
      {assignModalOpen && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-gray-100 p-5">
              <h2 className="text-lg font-semibold text-gray-900">Assign Shift to Employees</h2>
              <button onClick={closeAssignModal} className="text-gray-400 hover:text-gray-600">
                <ChevronDown className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleAssignSubmit} className="p-5 space-y-5">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Shift *</label>
                <Select value={assignFormData.shiftId} onValueChange={(value) => setAssignFormData((prev) => ({ ...prev, shiftId: value }))}>
                  <SelectTrigger className="h-10">
                    <SelectValue placeholder="Select a shift" />
                  </SelectTrigger>
                  <SelectContent>
                    {shifts.filter(s => s.isActive).map((shift) => (
                      <SelectItem key={shift._id} value={shift._id}>
                        {shift.name} ({formatShiftTime(shift.startTime, shift.endTime)})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Employees *</label>
                <div className="border border-gray-200 rounded-lg max-h-60 overflow-y-auto">
                  {employeesLoading ? (
                    <div className="p-4 text-center text-gray-500">Loading employees...</div>
                  ) : employees.length === 0 ? (
                    <div className="p-4 text-center text-gray-500">No active employees found</div>
                  ) : (
                    <div className="p-2 space-y-1">
                      {employees.map((emp) => (
                        <label key={emp._id} className="flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-gray-50 cursor-pointer">
                          <Input
                            type="checkbox"
                            checked={assignFormData.employeeIds.includes(emp._id)}
                            onChange={(e) => setAssignFormData((prev) => ({
                              ...prev,
                              employeeIds: e.target.checked
                                ? [...prev.employeeIds, emp._id]
                                : prev.employeeIds.filter((id) => id !== emp._id),
                            }))}
                            className="h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                          />
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-medium text-gray-900 truncate">{emp.firstName} {emp.lastName}</p>
                            <p className="text-[11px] text-gray-400 truncate">{emp.employeeCode || emp.email}</p>
                          </div>
                        </label>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Effective From *</label>
                  <Input
                    type="date"
                    value={assignFormData.effectiveFrom}
                    onChange={(e) => setAssignFormData((prev) => ({ ...prev, effectiveFrom: e.target.value }))}
                    required
                    className="h-10"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Effective To (optional)</label>
                  <Input
                    type="date"
                    value={assignFormData.effectiveTo}
                    onChange={(e) => setAssignFormData((prev) => ({ ...prev, effectiveTo: e.target.value }))}
                    className="h-10"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-gray-100">
                <Button type="button" variant="outline" onClick={closeAssignModal}>
                  Cancel
                </Button>
                <Button type="submit" disabled={assignSubmitting}>
                  {assignSubmitting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : ''}
                  Assign
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}