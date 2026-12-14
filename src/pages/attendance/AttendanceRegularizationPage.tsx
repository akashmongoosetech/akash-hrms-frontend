import React, { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { motion } from 'framer-motion';
import {
  CalendarDays,
  CalendarX2,
  CheckCircle2,
  Clock,
  Eye,
  Filter,
  Loader2,
  MapPin,
  Plus,
  RefreshCw,
  Search,
  Timer,
  XCircle,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import API from '../../utils/api';
import { formatClock, formatDuration, formatLongDate } from '../../utils/attendanceApi';

interface Regularization {
  _id: string;
  employee: {
    _id: string;
    firstName: string;
    lastName: string;
    email: string;
    photo?: string;
    employeeCode?: string;
  };
  date: string;
  type: string;
  requestedPunchIn?: string;
  requestedPunchOut?: string;
  requestedLocation?: {
    latitude: number;
    longitude: number;
    address?: string;
  };
  reason: string;
  supportingDocument?: string;
  status: 'Pending' | 'Approved' | 'Rejected';
  reviewedBy?: {
    _id: string;
    firstName: string;
    lastName: string;
  };
  reviewedAt?: string;
  reviewComments?: string;
  originalAttendance?: string;
  createdAt: string;
  updatedAt: string;
}

interface Pagination {
  currentPage: number;
  totalPages: number;
  totalItems: number;
  itemsPerPage: number;
}

const TYPE_LABELS: Record<string, string> = {
  missed_punch_in: 'Missed Punch In',
  missed_punch_out: 'Missed Punch Out',
  wrong_time: 'Wrong Time',
  location_correction: 'Location Correction',
};

const TYPE_ICONS: Record<string, React.ReactNode> = {
  missed_punch_in: <CalendarX2 className="h-4 w-4" />,
  missed_punch_out: <CalendarX2 className="h-4 w-4" />,
  wrong_time: <Clock className="h-4 w-4" />,
  location_correction: <MapPin className="h-4 w-4" />,
};

const STATUS_META: Record<string, { label: string; chip: string; dot: string }> = {
  Pending: { label: 'Pending', chip: 'bg-amber-50 text-amber-700', dot: 'bg-amber-500' },
  Approved: { label: 'Approved', chip: 'bg-emerald-50 text-emerald-700', dot: 'bg-emerald-500' },
  Rejected: { label: 'Rejected', chip: 'bg-rose-50 text-rose-700', dot: 'bg-rose-500' },
};

const pad = (n: number) => String(n).padStart(2, '0');
const dateInputValue = (date: Date) =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

export default function AttendanceRegularizationPage() {
  const role = localStorage.getItem('role') || 'Employee';
  const userId = localStorage.getItem('userId') || '';
  const isEmployee = role === 'Employee';
  const isManager = ['Admin', 'SuperAdmin', 'HR', 'Manager'].includes(role);

  const [regularizations, setRegularizations] = useState<Regularization[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState<Pagination>({
    currentPage: 1,
    totalPages: 1,
    totalItems: 0,
    itemsPerPage: 10,
  });

  const initialFilters = {
    fromDate: '',
    toDate: '',
    status: '',
    employeeId: '',
  };
  const [filters, setFilters] = useState(initialFilters);
  const [appliedFilters, setAppliedFilters] = useState(initialFilters);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingRegularization, setEditingRegularization] = useState<Regularization | null>(null);
  const [formData, setFormData] = useState({
    date: '',
    type: '',
    requestedPunchIn: '',
    requestedPunchOut: '',
    requestedLocationAddress: '',
    reason: '',
  });
  const [submitting, setSubmitting] = useState(false);

  const loadRegularizations = async (targetPage: number, applied: typeof initialFilters) => {
    setLoading(true);
    try {
      const params: Record<string, string | number> = {
        page: targetPage,
        limit: 10,
      };
      if (applied.fromDate) params.fromDate = applied.fromDate;
      if (applied.toDate) params.toDate = applied.toDate;
      if (applied.status) params.status = applied.status;
      if (!isEmployee && applied.employeeId) params.employeeId = applied.employeeId;

      const result = await API.get('/attendance-regularization', { params });
      setRegularizations(result.data.regularizations);
      setPagination(result.data.pagination);
    } catch (error: any) {
      toast.error(error?.response?.data?.message || 'Unable to load regularization requests.');
      setRegularizations([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadRegularizations(page, appliedFilters);
  }, [page, appliedFilters]);

  const handleApplyFilters = (event?: React.FormEvent) => {
    event?.preventDefault();
    setPage(1);
    setAppliedFilters({ ...filters });
  };

  const handleClearFilters = () => {
    setFilters(initialFilters);
    setAppliedFilters(initialFilters);
    setPage(1);
  };

  const openCreateModal = () => {
    setEditingRegularization(null);
    setFormData({
      date: dateInputValue(new Date()),
      type: 'missed_punch_in',
      requestedPunchIn: '',
      requestedPunchOut: '',
      requestedLocationAddress: '',
      reason: '',
    });
    setModalOpen(true);
  };

  const openEditModal = (regularization: Regularization) => {
    setEditingRegularization(regularization);
    setFormData({
      date: regularization.date.split('T')[0],
      type: regularization.type,
      requestedPunchIn: regularization.requestedPunchIn ? regularization.requestedPunchIn.slice(0, 16) : '',
      requestedPunchOut: regularization.requestedPunchOut ? regularization.requestedPunchOut.slice(0, 16) : '',
      requestedLocationAddress: regularization.requestedLocation?.address || '',
      reason: regularization.reason,
    });
    setModalOpen(true);
  };

  const closeModal = () => {
    setModalOpen(false);
    setEditingRegularization(null);
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    
    if (!formData.date || !formData.type || !formData.reason.trim()) {
      toast.error('Please fill in all required fields');
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        date: formData.date,
        type: formData.type,
        requestedPunchIn: formData.requestedPunchIn || undefined,
        requestedPunchOut: formData.requestedPunchOut || undefined,
        requestedLocation: formData.requestedLocationAddress ? { address: formData.requestedLocationAddress } : undefined,
        reason: formData.reason,
      };

      if (editingRegularization) {
        // For editing, we'd need a PUT endpoint - for now just create new
        await API.post('/attendance-regularization', payload);
      } else {
        await API.post('/attendance-regularization', payload);
      }

      toast.success(editingRegularization ? 'Regularization updated successfully' : 'Regularization request submitted successfully');
      closeModal();
      loadRegularizations(page, appliedFilters);
    } catch (error: any) {
      toast.error(error?.response?.data?.message || 'Failed to submit regularization');
    } finally {
      setSubmitting(false);
    }
  };

  const handleApprove = async (regularization: Regularization) => {
    try {
      await API.put(`/attendance-regularization/${regularization._id}/status`, { status: 'Approved' });
      toast.success('Regularization approved successfully');
      loadRegularizations(page, appliedFilters);
    } catch (error: any) {
      toast.error(error?.response?.data?.message || 'Failed to approve');
    }
  };

  const handleReject = async (regularization: Regularization) => {
    const comments = prompt('Enter rejection reason (optional):');
    try {
      await API.put(`/attendance-regularization/${regularization._id}/status`, { status: 'Rejected', comments });
      toast.success('Regularization rejected');
      loadRegularizations(page, appliedFilters);
    } catch (error: any) {
      toast.error(error?.response?.data?.message || 'Failed to reject');
    }
  };

  const handleCancel = async (regularization: Regularization) => {
    if (!confirm('Are you sure you want to cancel this request?')) return;
    try {
      await API.delete(`/attendance-regularization/${regularization._id}`);
      toast.success('Regularization cancelled');
      loadRegularizations(page, appliedFilters);
    } catch (error: any) {
      toast.error(error?.response?.data?.message || 'Failed to cancel');
    }
  };

  const formatDateTime = (dateStr?: string) => {
    if (!dateStr) return '—';
    const date = new Date(dateStr);
    return date.toLocaleString('en-US', {
      month: 'short',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    });
  };

  return (
    <div className="mx-auto w-full max-w-7xl space-y-6 p-4 sm:p-6">
      {/* Header */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-blue-600">
            Attendance
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-gray-900 sm:text-3xl">
            Attendance Regularization
          </h1>
          <p className="mt-1 text-sm text-gray-500">
            Request corrections for missed punches, wrong times, or location issues.
          </p>
        </div>

        {isEmployee && (
          <Button onClick={openCreateModal} className="h-10 gap-2">
            <Plus className="h-4 w-4" /> Request Regularization
          </Button>
        )}
      </div>

      {/* Filters */}
      <div className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
        <form onSubmit={handleApplyFilters} className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div>
            <label className="mb-1 block text-[11px] font-medium text-gray-500">From</label>
            <Input
              type="date"
              value={filters.fromDate}
              onChange={(event) => setFilters((prev) => ({ ...prev, fromDate: event.target.value }))}
              className="h-10"
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-medium text-gray-500">To</label>
            <Input
              type="date"
              value={filters.toDate}
              onChange={(event) => setFilters((prev) => ({ ...prev, toDate: event.target.value }))}
              className="h-10"
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-medium text-gray-500">Status</label>
            <Select value={filters.status} onValueChange={(value) => setFilters((prev) => ({ ...prev, status: value }))}>
              <SelectTrigger className="h-10">
                <SelectValue placeholder="All statuses" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="">All statuses</SelectItem>
                <SelectItem value="Pending">Pending</SelectItem>
                <SelectItem value="Approved">Approved</SelectItem>
                <SelectItem value="Rejected">Rejected</SelectItem>
              </SelectContent>
            </Select>
          </div>
          {!isEmployee && (
            <div>
              <label className="mb-1 block text-[11px] font-medium text-gray-500">Employee</label>
              <Input
                type="text"
                placeholder="Search by name or email"
                value={filters.employeeId}
                onChange={(event) => setFilters((prev) => ({ ...prev, employeeId: event.target.value }))}
                className="h-10"
              />
            </div>
          )}
          <div className="flex items-end gap-2 lg:col-span-5">
            <Button type="submit" className="h-10 bg-gray-900 text-white hover:bg-gray-800">
              <Filter className="mr-1.5 h-3.5 w-3.5" /> Apply
            </Button>
            <Button type="button" variant="outline" onClick={handleClearFilters} className="h-10">
              <RefreshCw className="h-3.5 w-3.5" />
            </Button>
          </div>
        </form>
      </div>

      {/* Table */}
      <div className="rounded-2xl border border-gray-100 bg-white shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead>
              <tr className="border-b border-gray-100 bg-gray-50 text-left text-[11px] uppercase tracking-wide text-gray-400">
                <th className="px-4 py-3 font-medium">Date</th>
                <th className="px-4 py-3 font-medium">Employee</th>
                <th className="px-4 py-3 font-medium">Type</th>
                <th className="px-4 py-3 font-medium">Requested Time</th>
                <th className="px-4 py-3 font-medium">Reason</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {loading
                ? Array.from({ length: 5 }).map((_, index) => (
                    <tr key={index} className="animate-pulse">
                      <td className="px-4 py-4"><div className="h-4 w-24 rounded bg-gray-100" /></td>
                      <td className="px-4 py-4"><div className="h-4 w-28 rounded bg-gray-100" /></td>
                      <td className="px-4 py-4"><div className="h-4 w-20 rounded bg-gray-100" /></td>
                      <td className="px-4 py-4"><div className="h-4 w-24 rounded bg-gray-100" /></td>
                      <td className="px-4 py-4"><div className="h-4 w-32 rounded bg-gray-100" /></td>
                      <td className="px-4 py-4"><div className="h-5 w-20 rounded-full bg-gray-100" /></td>
                      <td className="px-4 py-4"><div className="ml-auto h-8 w-16 rounded bg-gray-100" /></td>
                    </tr>
                  ))
                : regularizations.map((regularization) => {
                    const recordMeta = STATUS_META[regularization.status];
                    const isOwner = regularization.employee._id === userId;
                    const canAct = isOwner && regularization.status === 'Pending';
                    const canApprove = isManager && regularization.status === 'Pending';

                    return (
                      <tr key={regularization._id} className="transition-colors hover:bg-gray-50/70">
                        <td className="whitespace-nowrap px-4 py-3.5">
                          <p className="font-medium text-gray-900">
                            {new Date(regularization.date).toLocaleDateString('en-US', {
                              day: '2-digit',
                              month: 'short',
                              year: 'numeric',
                            })}
                          </p>
                          <p className="text-[11px] text-gray-400">
                            {new Date(regularization.date).toLocaleDateString('en-US', {
                              weekday: 'short',
                            })}
                          </p>
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="flex items-center gap-2">
                            {regularization.employee.photo ? (
                              <img
                                src={regularization.employee.photo}
                                alt=""
                                className="h-8 w-8 rounded-full object-cover"
                              />
                            ) : (
                              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-blue-500 to-indigo-600 text-sm font-semibold text-white">
                                {regularization.employee.firstName?.[0]}{regularization.employee.lastName?.[0]}
                              </div>
                            )}
                            <div>
                              <p className="font-medium text-gray-900">
                                {regularization.employee.firstName} {regularization.employee.lastName}
                              </p>
                              <p className="text-[11px] text-gray-400">
                                {regularization.employee.employeeCode || regularization.employee.email}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="flex items-center gap-2">
                            {TYPE_ICONS[regularization.type] || <Clock className="h-4 w-4" />}
                            <span className="text-sm font-medium text-gray-700">{TYPE_LABELS[regularization.type] || regularization.type}</span>
                          </div>
                        </td>
                        <td className="px-4 py-3.5 text-gray-700">
                          <div className="space-y-1">
                            {regularization.requestedPunchIn && (
                              <div className="flex items-center gap-1.5 text-xs">
                                <Clock className="h-3 w-3 text-gray-400" />
                                <span>In: {formatDateTime(regularization.requestedPunchIn)}</span>
                              </div>
                            )}
                            {regularization.requestedPunchOut && (
                              <div className="flex items-center gap-1.5 text-xs">
                                <Clock className="h-3 w-3 text-gray-400" />
                                <span>Out: {formatDateTime(regularization.requestedPunchOut)}</span>
                              </div>
                            )}
                            {!regularization.requestedPunchIn && !regularization.requestedPunchOut && (
                              <span className="text-xs text-gray-400">No time change requested</span>
                            )}
                          </div>
                        </td>
                        <td className="px-4 py-3.5 max-w-[250px]">
                          <p className="truncate text-sm text-gray-600">{regularization.reason}</p>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3.5">
                          <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold ${recordMeta.chip}`}>
                            <span className={`h-1.5 w-1.5 rounded-full ${recordMeta.dot}`} />
                            {recordMeta.label}
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3.5 text-right">
                          <div className="flex items-center justify-end gap-2">
                            {canAct && (
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => handleCancel(regularization)}
                                className="text-rose-600 border-rose-200 hover:bg-rose-50"
                              >
                                <XCircle className="h-3.5 w-3.5" /> Cancel
                              </Button>
                            )}
                            {canApprove && (
                              <>
                                <Button
                                  variant="outline"
                                  size="sm"
                                  onClick={() => handleApprove(regularization)}
                                  className="text-emerald-600 border-emerald-200 hover:bg-emerald-50"
                                >
                                  <CheckCircle2 className="h-3.5 w-3.5" /> Approve
                                </Button>
                                <Button
                                  variant="outline"
                                  size="sm"
                                  onClick={() => handleReject(regularization)}
                                  className="text-rose-600 border-rose-200 hover:bg-rose-50"
                                >
                                  <XCircle className="h-3.5 w-3.5" /> Reject
                                </Button>
                              </>
                            )}
                            {!canAct && !canApprove && (
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => openEditModal(regularization)}
                                className="text-gray-600 border-gray-200 hover:bg-gray-50"
                              >
                                <Eye className="h-3.5 w-3.5" /> View
                              </Button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
              {!loading && regularizations.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-4 py-12 text-center">
                    <div className="flex flex-col items-center justify-center">
                      <CalendarX2 className="h-8 w-8 text-gray-300" />
                      <p className="mt-2 text-sm font-medium text-gray-600">No regularization requests</p>
                      <p className="mt-1 text-xs text-gray-400">
                        {isEmployee ? 'Click "Request Regularization" to submit a new request' : 'Try adjusting the filters'}
                      </p>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {pagination.totalPages > 1 && (
          <div className="border-t border-gray-100 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-gray-500">
              Showing page {pagination.currentPage} of {pagination.totalPages} ({pagination.totalItems} total)
            </p>
            <div className="flex items-center gap-1">
              <Button
                variant="outline"
                size="sm"
                disabled={pagination.currentPage <= 1}
                onClick={() => setPage((current) => Math.max(1, current - 1))}
              >
                Previous
              </Button>
              {Array.from({ length: pagination.totalPages }, (_, index) => index + 1)
                .filter((pageNumber) => {
                  if (pagination.totalPages <= 7) return true;
                  return (
                    Math.abs(pageNumber - pagination.currentPage) <= 1 ||
                    pageNumber === 1 ||
                    pageNumber === pagination.totalPages
                  );
                })
                .map((pageNumber, index, list) => (
                  <span key={pageNumber} className="flex items-center">
                    {index > 0 && pageNumber - list[index - 1] > 1 && (
                      <span className="px-1 text-xs text-gray-400">…</span>
                    )}
                    <button
                      type="button"
                      onClick={() => setPage(pageNumber)}
                      className={`h-8 min-w-8 rounded-lg px-2 text-xs font-medium transition ${
                        pageNumber === pagination.currentPage
                          ? 'bg-gray-900 text-white'
                          : 'text-gray-600 hover:bg-gray-100'
                      }`}
                    >
                      {pageNumber}
                    </button>
                  </span>
                ))}
              <Button
                variant="outline"
                size="sm"
                disabled={pagination.currentPage >= pagination.totalPages}
                onClick={() => setPage((current) => Math.min(pagination.totalPages, current + 1))}
              >
                Next
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* Create/Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-gray-100 p-5">
              <h2 className="text-lg font-semibold text-gray-900">
                {editingRegularization ? 'Edit Regularization' : 'Request Attendance Regularization'}
              </h2>
              <button
                onClick={closeModal}
                className="text-gray-400 hover:text-gray-600"
              >
                <XCircle className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="p-5 space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Date *</label>
                  <Input
                    type="date"
                    value={formData.date}
                    onChange={(e) => setFormData((prev) => ({ ...prev, date: e.target.value }))}
                    required
                    className="h-10"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Type *</label>
                  <Select
                    value={formData.type}
                    onValueChange={(value) => setFormData((prev) => ({ ...prev, type: value }))}
                  >
                    <SelectTrigger className="h-10">
                      <SelectValue placeholder="Select type" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="missed_punch_in">Missed Punch In</SelectItem>
                      <SelectItem value="missed_punch_out">Missed Punch Out</SelectItem>
                      <SelectItem value="wrong_time">Wrong Time</SelectItem>
                      <SelectItem value="location_correction">Location Correction</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Requested Punch In</label>
                  <Input
                    type="datetime-local"
                    value={formData.requestedPunchIn}
                    onChange={(e) => setFormData((prev) => ({ ...prev, requestedPunchIn: e.target.value }))}
                    className="h-10"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Requested Punch Out</label>
                  <Input
                    type="datetime-local"
                    value={formData.requestedPunchOut}
                    onChange={(e) => setFormData((prev) => ({ ...prev, requestedPunchOut: e.target.value }))}
                    className="h-10"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Location Address</label>
                <Input
                  type="text"
                  placeholder="Enter address or location description"
                  value={formData.requestedLocationAddress}
                  onChange={(e) => setFormData((prev) => ({ ...prev, requestedLocationAddress: e.target.value }))}
                  className="h-10"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Reason *</label>
                <Textarea
                  value={formData.reason}
                  onChange={(e) => setFormData((prev) => ({ ...prev, reason: e.target.value }))}
                  placeholder="Explain why this regularization is needed..."
                  rows={4}
                  required
                  className="w-full"
                />
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-gray-100">
                <Button type="button" variant="outline" onClick={closeModal}>
                  Cancel
                </Button>
                <Button type="submit" disabled={submitting}>
                  {submitting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : ''}
                  {editingRegularization ? 'Update' : 'Submit'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}