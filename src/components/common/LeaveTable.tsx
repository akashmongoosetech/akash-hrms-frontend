import React, { useState, useEffect } from 'react';
import { Edit, Trash2, Plus, Eye } from 'lucide-react';
import DeleteModal from '../../Common/DeleteModal';
import { formatDate, sortEmployeesAlphabetically } from '../../Common/Commonfunction';
import RequestLeaveModal from './modals/RequestLeaveModal/RequestLeaveModal';
import UpdateStatusModal from './modals/UpdateStatusModal/UpdateStatusModal';
import ViewLeaveModal from './modals/ViewLeaveModal/ViewLeaveModal';
import EditLeaveModal from './modals/EditLeaveModal/EditLeaveModal';
import socket from '../../utils/socket';
import toast from 'react-hot-toast';
import DataTable from '@/components/common/DataTable';
import type { DataTableColumn } from '@/components/common/DataTable';

interface Leave {
  _id: string;
  employee: {
    _id: string;
    firstName: string;
    lastName: string;
    email: string;
  };
  startDate: string;
  endDate: string;
  leaveType: 'Casual' | 'Sick' | 'Earned' | 'Vacation' | 'Personal';
  reason: string;
  status: 'Pending' | 'Approved' | 'Rejected';
  approvedBy?: {
    firstName: string;
    lastName: string;
  };
  rejectedBy?: {
    firstName: string;
    lastName: string;
  };
  comments?: string;
  daysRequested: number;
  createdAt: string;
}

export default function LeaveTable() {
  const [leaves, setLeaves] = useState<Leave[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleteLeaveId, setDeleteLeaveId] = useState<string | null>(null);
  const [showRequestModal, setShowRequestModal] = useState(false);
  const [showStatusModal, setShowStatusModal] = useState(false);
  const [showViewModal, setShowViewModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [selectedLeave, setSelectedLeave] = useState<Leave | null>(null);
  const [editingStatusId, setEditingStatusId] = useState<string | null>(null);
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [requestForm, setRequestForm] = useState({
    startDate: '',
    endDate: '',
    leaveType: 'Vacation' as 'Casual' | 'Sick' | 'Earned' | 'Vacation' | 'Personal',
    reason: ''
  });
  const [statusForm, setStatusForm] = useState({
    status: 'Approved' as 'Pending' | 'Approved' | 'Rejected',
    comments: ''
  });
  const [editForm, setEditForm] = useState({
    startDate: '',
    endDate: '',
    leaveType: 'Vacation' as 'Casual' | 'Sick' | 'Earned' | 'Vacation' | 'Personal',
    reason: ''
  });
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalItems, setTotalItems] = useState(0);
  const itemsPerPage = 10;
  const role = localStorage.getItem('role');
  const [employees, setEmployees] = useState<any[]>([]);
  const [filters, setFilters] = useState({
    employee: '',
    fromDate: '',
    toDate: ''
  });

  useEffect(() => {
    fetchLeaves(currentPage);
    fetchCurrentUser();

    socket.on('leave-created', (newLeave) => {
      setLeaves(prev => [newLeave, ...prev]);
    });

    socket.on('leave-updated', (updatedLeave) => {
      setLeaves(prev => prev.map(leave =>
        leave._id === updatedLeave._id ? updatedLeave : leave
      ));
    });

    socket.on('leave-deleted', (deletedLeaveId) => {
      setLeaves(prev => prev.filter(leave => leave._id !== deletedLeaveId));
    });

    return () => {
      socket.off('leave-created');
      socket.off('leave-updated');
      socket.off('leave-deleted');
    };
  }, []);

  useEffect(() => {
    if (currentUser && (currentUser.role === 'Admin' || currentUser.role === 'SuperAdmin')) {
      fetchEmployees();
    }
  }, [currentUser]);

  const fetchCurrentUser = async () => {
    try {
      const token = localStorage.getItem('token');
      if (!token) return;
      const payload = JSON.parse(atob(token.split('.')[1]));
      const userId = payload.id;
      const response = await fetch(`${(import.meta as any).env.VITE_API_URL || 'http://localhost:5000'}/users/${userId}`, {
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        }
      });
      if (response.ok) {
        const user = await response.json();
        setCurrentUser(user);
      }
    } catch (err) {
      console.error('Error fetching current user');
    }
  };

  const fetchEmployees = async () => {
    try {
      const response = await fetch(`${(import.meta as any).env.VITE_API_URL || 'http://localhost:5000'}/users?limit=1000`, {
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        }
      });
      if (response.ok) {
        const data = await response.json();
        setEmployees(data.users);
      }
    } catch (err) {
      console.error('Error fetching employees');
    }
  };

  const fetchLeaves = async (page: number = 1) => {
    try {
      const queryParams = new URLSearchParams();
      queryParams.append('page', page.toString());
      queryParams.append('limit', itemsPerPage.toString());
      if (filters.employee) queryParams.append('employee', filters.employee);
      if (filters.fromDate) queryParams.append('fromDate', filters.fromDate);
      if (filters.toDate) queryParams.append('toDate', filters.toDate);

      const response = await fetch(`${(import.meta as any).env.VITE_API_URL || 'http://localhost:5000'}/leaves?${queryParams.toString()}`, {
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        }
      });

      if (response.ok) {
        const data = await response.json();
        setLeaves(data.leaves || []);
        setTotalPages(data.totalPages || 1);
        setTotalItems(data.totalItems || 0);
      } else {
        setError('Failed to fetch leaves');
      }
    } catch (err) {
      setError('Error fetching leaves');
    } finally {
      setLoading(false);
    }
  };

  const handleFilterChange = (key: string, value: string) => {
    setFilters(prev => ({ ...prev, [key]: value }));
  };

  const applyFilters = () => {
    setCurrentPage(1);
    fetchLeaves(1);
  };

  const clearFilters = () => {
    setFilters({
      employee: '',
      fromDate: '',
      toDate: ''
    });
    setCurrentPage(1);
    fetchLeaves(1);
  };

  const handleRequestLeave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const response = await fetch(`${(import.meta as any).env.VITE_API_URL || 'http://localhost:5000'}/leaves`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        },
        body: JSON.stringify(requestForm)
      });

      if (response.ok) {
        fetchLeaves(currentPage);
        setShowRequestModal(false);
        setRequestForm({ startDate: '', endDate: '', leaveType: 'Vacation' as 'Casual' | 'Sick' | 'Earned' | 'Vacation' | 'Personal', reason: '' });
        toast.success('Leave request submitted successfully!');
      } else {
        const errorData = await response.json();
        toast.error(errorData.message || 'Failed to request leave');
      }
    } catch (err) {
      setError('Error requesting leave');
      toast.error('Error requesting leave');
    }
  };

  const handleUpdateStatus = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedLeave) return;
    try {
      const response = await fetch(`${(import.meta as any).env.VITE_API_URL || 'http://localhost:5000'}/leaves/${selectedLeave._id}/status`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        },
        body: JSON.stringify(statusForm)
      });

      if (response.ok) {
        fetchLeaves(currentPage);
        setShowStatusModal(false);
        setSelectedLeave(null);
        setStatusForm({ status: 'Approved' as 'Pending' | 'Approved' | 'Rejected', comments: '' });
        toast.success('Leave status updated successfully!');
      } else {
        const errorData = await response.json();
        toast.error(errorData.message || 'Failed to update status');
      }
    } catch (err) {
      setError('Error updating status');
      toast.error('Error updating status');
    }
  };

  const handleEditLeave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedLeave) return;
    try {
      const response = await fetch(`${(import.meta as any).env.VITE_API_URL || 'http://localhost:5000'}/leaves/${selectedLeave._id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        },
        body: JSON.stringify(editForm)
      });

      if (response.ok) {
        fetchLeaves(currentPage);
        setShowEditModal(false);
        setSelectedLeave(null);
        setEditForm({ startDate: '', endDate: '', leaveType: 'Vacation' as 'Casual' | 'Sick' | 'Earned' | 'Vacation' | 'Personal', reason: '' });
        toast.success('Leave updated successfully!');
      } else {
        const errorData = await response.json();
        toast.error(errorData.message || 'Failed to update leave');
      }
    } catch (err) {
      setError('Error updating leave');
      toast.error('Error updating leave');
    }
  };

  const handleDelete = (id: string) => {
    setDeleteLeaveId(id);
    setShowDeleteModal(true);
  };

  const confirmDelete = async () => {
    if (!deleteLeaveId) return;

    try {
      const response = await fetch(`${(import.meta as any).env.VITE_API_URL || 'http://localhost:5000'}/leaves/${deleteLeaveId}`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        }
      });

      if (response.ok) {
        fetchLeaves(currentPage);
        setShowDeleteModal(false);
        setDeleteLeaveId(null);
        toast.success('Leave deleted successfully!');
      } else {
        const errorData = await response.json();
        toast.error(errorData.message || 'Failed to delete leave');
      }
    } catch (err) {
      setError('Error deleting leave');
      toast.error('Error deleting leave');
    }
  };

  const handleStatusChange = async (leaveId: string, newStatus: 'Pending' | 'Approved' | 'Rejected') => {
    try {
      const response = await fetch(`${(import.meta as any).env.VITE_API_URL || 'http://localhost:5000'}/leaves/${leaveId}/status`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        },
        body: JSON.stringify({ status: newStatus, comments: '' })
      });

      if (response.ok) {
        fetchLeaves();
        setEditingStatusId(null);
        toast.success('Leave status updated successfully!');
      } else {
        const errorData = await response.json();
        toast.error(errorData.message || 'Failed to update status');
      }
    } catch (err) {
      setError('Error updating status');
      toast.error('Error updating status');
    }
  };

  const openViewModal = (leave: Leave) => {
    setSelectedLeave(leave);
    setShowViewModal(true);
  };

  const openEditModal = (leave: Leave) => {
    setSelectedLeave(leave);
    setEditForm({
      startDate: leave.startDate.split('T')[0],
      endDate: leave.endDate.split('T')[0],
      leaveType: leave.leaveType,
      reason: leave.reason
    });
    setShowEditModal(true);
  };

  const columns: DataTableColumn<Leave>[] = [
    {
      key: '#',
      header: '#',
      accessor: '_id',
      sortable: false,
      searchable: false,
      width: 50,
      render: (_value, _row, index) => (currentPage - 1) * itemsPerPage + index + 1,
    },
    {
      key: 'employee',
      header: 'Employee',
      accessor: 'employee',
      searchable: true,
      render: (_value, row) => (
        <div className="text-sm font-medium text-gray-900">
          {row.employee.firstName} {row.employee.lastName}
        </div>
      ),
    },
    {
      key: 'startDate',
      header: 'Start Date',
      accessor: 'startDate',
      sortable: true,
      type: 'date',
    },
    {
      key: 'endDate',
      header: 'End Date',
      accessor: 'endDate',
      sortable: true,
      type: 'date',
    },
    {
      key: 'reason',
      header: 'Reason',
      accessor: 'reason',
      searchable: true,
      render: (_value, row) => (
        <div className="text-sm text-gray-500">
          {row.reason.split(" ").length > 6
            ? `${row.reason.split(" ").slice(0, 6).join(" ")}...`
            : row.reason}
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      accessor: 'status',
      searchable: true,
      type: 'status',
      render: (_value, row) => {
        const isManagerOrAdmin = currentUser && (currentUser.role === 'Admin' || currentUser.role === 'SuperAdmin' || currentUser.role === 'Manager');
        if (isManagerOrAdmin && editingStatusId === row._id) {
          return (
            <select
              value={row.status}
              onChange={(e) => handleStatusChange(row._id, e.target.value as 'Pending' | 'Approved' | 'Rejected')}
              onBlur={() => setEditingStatusId(null)}
              className="px-2 py-1 rounded text-xs font-medium border border-gray-300 focus:ring-blue-500 focus:border-blue-500"
              autoFocus
            >
              <option value="Pending">Pending</option>
              <option value="Approved">Approved</option>
              <option value="Rejected">Rejected</option>
            </select>
          );
        }
        if (isManagerOrAdmin) {
          return (
            <span
              className={`px-2 py-1 rounded-full text-xs font-medium cursor-pointer ${row.status === 'Approved' ? 'bg-green-100 text-green-800' :
                row.status === 'Rejected' ? 'bg-red-100 text-red-800' :
                  'bg-yellow-100 text-yellow-800'}`}
              onClick={() => setEditingStatusId(row._id)}
            >
              {row.status}
            </span>
          );
        }
        return (
          <span className={`px-2 py-1 rounded-full text-xs font-medium ${row.status === 'Approved' ? 'bg-green-100 text-green-800' :
            row.status === 'Rejected' ? 'bg-red-100 text-red-800' :
              'bg-yellow-100 text-yellow-800'}`}>
            {row.status}
          </span>
        );
      },
    },
    {
      key: 'createdAt',
      header: 'Applied Date',
      accessor: 'createdAt',
      sortable: true,
      type: 'date',
    },
    {
      key: 'actions',
      header: 'Actions',
      type: 'actions',
      sortable: false,
      searchable: false,
      width: 120,
      render: (_value, row) => (
        <div className="flex space-x-2">
          <button
            onClick={() => openViewModal(row)}
            className="p-2 rounded hover:bg-gray-100 text-blue-600"
            title="View"
          >
            <Eye className="h-5 w-5" />
          </button>
          {currentUser && (currentUser.role === 'Admin' || currentUser.role === 'SuperAdmin') && (
            <button
              onClick={() => openEditModal(row)}
              className="p-2 rounded hover:bg-gray-100 text-purple-600"
              title="Edit"
            >
              <Edit className="h-5 w-5" />
            </button>
          )}
          {currentUser && currentUser.role === 'SuperAdmin' && (
            <button
              onClick={() => handleDelete(row._id)}
              className="p-2 rounded hover:bg-gray-100 text-red-600"
              title="Delete"
            >
              <Trash2 className="h-5 w-5" />
            </button>
          )}
        </div>
      ),
    },
  ];

  if (loading) {
    return (
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
        <div className="flex justify-between items-center mb-6">
          <div className="h-6 w-40 animate-pulse rounded-md bg-gray-200" />
          <div className="h-10 w-32 animate-pulse rounded-md bg-gray-200" />
        </div>
        <div className="overflow-x-auto">
          <DataTable columns={columns} data={[]} loading skeletonRows={5} />
        </div>
      </div>
    );
  }

  if (error) {
    return <div className="text-center py-8 text-red-600">{error}</div>;
  }

  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
      <div className="flex justify-between items-center mb-6">
        <h3 className="text-lg font-semibold text-gray-900">Leave Requests</h3>
        {role !== 'Admin' && role !== 'SuperAdmin' && (
          <button
            onClick={() => setShowRequestModal(true)}
            className="flex items-center space-x-2 bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition-colors"
          >
            <span className="flex items-center gap-1.5">
              <Plus className="h-4 w-4" />
              <span>Request Leave</span>
            </span>
          </button>
        )}
      </div>
      <div className="mb-6 grid grid-cols-1 md:grid-cols-4 gap-4">
        {(currentUser?.role === 'Admin' || currentUser?.role === 'SuperAdmin') && (
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Employee</label>
            <select
              value={filters.employee}
              onChange={(e) => handleFilterChange('employee', e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="">All Employees</option>
              {sortEmployeesAlphabetically(employees).map((emp) => (
                <option key={emp._id} value={emp._id}>
                  {emp.firstName} {emp.lastName}
                </option>
              ))}
            </select>
          </div>
        )}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">From Date</label>
          <input
            type="date"
            value={filters.fromDate}
            onChange={(e) => handleFilterChange('fromDate', e.target.value)}
            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">To Date</label>
          <input
            type="date"
            value={filters.toDate}
            onChange={(e) => handleFilterChange('toDate', e.target.value)}
            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
        <div className="flex items-end gap-2">
          <button
            onClick={applyFilters}
            className="px-4 py-2 bg-blue-500 text-white rounded-md hover:bg-blue-600 transition-colors"
          >
            Apply
          </button>
          <button
            onClick={clearFilters}
            className="px-4 py-2 bg-gray-500 text-white rounded-md hover:bg-gray-600 transition-colors"
          >
            Clear
          </button>
        </div>
      </div>
      <div className="overflow-x-auto">
        <DataTable
          columns={columns}
          data={leaves.filter(leave => leave.employee)}
          loading={false}
          searchable
          searchPlaceholder="Search leaves..."
          sortable
          pagination
          pageSize={itemsPerPage}
          pageSizes={[5, 10, 25, 50, 100]}
          selectable={false}
          stickyHeader
          totalRecords={totalItems}
          emptyTitle="No leave requests found"
          emptyDescription="There are no leave requests to display."
        />
      </div>
      {leaves.length === 0 && (
        <div className="text-center py-8 text-gray-500">No leave requests found</div>
      )}

      <div className="mt-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-t border-border pt-4">
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <span>{currentPage}</span>
          <span>/</span>
          <span className="font-medium text-foreground">{totalPages}</span>
        </div>
        <div className="flex items-center gap-1">
          <button
            onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
            disabled={currentPage === 1}
            className="h-8 w-8 flex items-center justify-center rounded-lg text-sm font-medium transition-colors text-gray-600 hover:bg-gray-100 hover:text-gray-900"
          >
            <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 19l-7-7 7-7"></path></svg>
          </button>
          {Array.from({ length: Math.min(totalPages, 7) }, (_, i) => i + 1).map(page => (
            <button
              key={page}
              onClick={() => setCurrentPage(page)}
              className={page === currentPage
                ? 'h-8 w-8 flex items-center justify-center rounded-lg text-sm font-medium transition-colors bg-primary text-primary-foreground shadow-sm'
                : 'h-8 w-8 flex items-center justify-center rounded-lg text-sm font-medium transition-colors text-gray-600 hover:bg-gray-100 hover:text-gray-900'}
            >
              {page}
            </button>
          ))}
          <button
            onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
            disabled={currentPage === totalPages || totalPages === 0}
            className="h-8 w-8 flex items-center justify-center rounded-lg text-sm font-medium transition-colors text-gray-600 hover:bg-gray-100 hover:text-gray-900"
          >
            <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 5l7 7-7 7"></path></svg>
          </button>
        </div>
      </div>

      <RequestLeaveModal
        showModal={showRequestModal}
        onClose={() => setShowRequestModal(false)}
        onSubmit={handleRequestLeave}
        requestForm={requestForm}
        setRequestForm={setRequestForm}
      />

      <UpdateStatusModal
        showModal={showStatusModal}
        onClose={() => setShowStatusModal(false)}
        onSubmit={handleUpdateStatus}
        statusForm={statusForm}
        setStatusForm={setStatusForm}
      />

      <ViewLeaveModal
        showModal={showViewModal}
        onClose={() => setShowViewModal(false)}
        selectedLeave={selectedLeave}
      />

      <EditLeaveModal
        showModal={showEditModal}
        onClose={() => setShowEditModal(false)}
        onSubmit={handleEditLeave}
        editForm={editForm}
        setEditForm={setEditForm}
        selectedLeave={selectedLeave}
      />

      <DeleteModal
        isOpen={showDeleteModal}
        onClose={() => setShowDeleteModal(false)}
        onConfirm={confirmDelete}
        title="Delete Leave Request"
        message="Are you sure you want to delete this leave request? This action cannot be undone."
      />
    </div>
  );
}
