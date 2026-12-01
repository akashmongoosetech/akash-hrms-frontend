import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import DeleteModal from '../../Common/DeleteModal';
import toast from 'react-hot-toast';
import DataTable from '@/components/common/DataTable';
import type { DataTableColumn } from '@/components/common/DataTable';

interface Employee {
  _id: string;
  firstName: string;
  lastName: string;
  email: string;
}

interface ProgressEntry {
  _id: string;
  date: string;
  workingHours: number;
  progress: number;
  updatedBy: { _id: string; firstName: string; lastName: string; role: string };
}

interface Ticket {
  _id: string;
  title: string;
  employee: Employee;
  priority: 'Low' | 'Medium' | 'High';
  dueDate: string;
  description: string;
  createdAt: string;
  currentProgress: number;
  progress?: ProgressEntry[];
  completionDate?: string;
}

export default function TicketTable() {
  const navigate = useNavigate();
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [loading, setLoading] = useState(true);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleteTicketId, setDeleteTicketId] = useState<string | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalItems, setTotalItems] = useState(0);
  const itemsPerPage = 10;

  useEffect(() => {
    fetchTickets(currentPage);
    fetchEmployees();
  }, [currentPage]);

  const fetchTickets = async (page: number = 1) => {
    try {
      const response = await fetch(`${(import.meta as any).env.VITE_API_URL || 'http://localhost:5000'}/tickets?page=${page}&limit=${itemsPerPage}`, {
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        }
      });

      if (response.ok) {
        const data = await response.json();
        setTickets(data.tickets || []);
        setTotalPages(data.pagination?.totalPages || 1);
        setTotalItems(data.pagination?.totalItems || 0);
      } else {
        toast.error('Failed to fetch tickets');
      }
    } catch (err) {
      toast.error('Error fetching tickets');
    } finally {
      setLoading(false);
    }
  };

  const fetchEmployees = async () => {
    try {
      const response = await fetch(`${(import.meta as any).env.VITE_API_URL || 'http://localhost:5000'}/users?role=Employee&limit=1000`, {
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        }
      });

      if (response.ok) {
        const data = await response.json();
        const employeesOnly = data.users.filter((user: any) => user.role === 'Employee');
        setEmployees(employeesOnly);
      }
    } catch (err) {
      console.error('Error fetching employees:', err);
    }
  };

  const handleDelete = (id: string) => {
    setDeleteTicketId(id);
    setShowDeleteModal(true);
  };

  const confirmDelete = async () => {
    if (!deleteTicketId) return;

    const response = await fetch(`${(import.meta as any).env.VITE_API_URL || 'http://localhost:5000'}/tickets/${deleteTicketId}`, {
      method: 'DELETE',
      headers: {
        'Authorization': `Bearer ${localStorage.getItem('token')}`
      }
    });

    if (!response.ok) {
      throw new Error('Failed to delete ticket');
    }

    fetchTickets(currentPage);
    setDeleteTicketId(null);
  };

  const getPriorityBadge = (priority: 'Low' | 'Medium' | 'High') => {
    switch (priority) {
      case 'High':
        return 'bg-red-100 text-red-800 border-2 border-red-800';
      case 'Medium':
        return 'bg-yellow-100 text-yellow-800 border-2 border-yellow-800';
      default:
        return 'bg-green-100 text-green-800 border-2 border-green-800';
    }
  };

  const columns: DataTableColumn<Ticket>[] = [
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
      key: 'title',
      header: 'Title',
      accessor: 'title',
      searchable: true,
      render: (_value, row) => (
        <div className="text-sm font-medium text-gray-900">{row.title}</div>
      ),
    },
    {
      key: 'description',
      header: 'Description',
      accessor: 'description',
      searchable: true,
      render: (_value, row) => (
        <div className="text-sm text-gray-500 truncate max-w-xs">{row.description}</div>
      ),
    },
    {
      key: 'employee',
      header: 'Employee',
      accessor: 'employee',
      searchable: true,
      render: (_value, row) => (
        <div className="text-sm text-gray-900">
          {row.employee ? `${row.employee.firstName} ${row.employee.lastName}` : 'No employee'}
        </div>
      ),
    },
    {
      key: 'priority',
      header: 'Priority',
      accessor: 'priority',
      searchable: true,
      render: (_value, row) => (
        <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${getPriorityBadge(row.priority)}`}>
          {row.priority}
        </span>
      ),
    },
    {
      key: 'dueDate',
      header: 'Due Date',
      accessor: 'dueDate',
      sortable: true,
      type: 'date',
    },
    {
      key: 'createdDate',
      header: 'Created Date',
      accessor: 'createdAt',
      sortable: true,
      type: 'date',
    },
    {
      key: 'progress',
      header: 'Progress',
      accessor: 'currentProgress',
      sortable: true,
      render: (_value, row) => (
        <div className="flex items-center space-x-2">
          <div className="flex-1 bg-gray-200 rounded-full h-2">
            <div
              className="bg-blue-600 h-2 rounded-full transition-all duration-300"
              style={{ width: `${row.currentProgress || 0}%` }}
            ></div>
          </div>
          <span className="text-sm text-gray-600 min-w-[3rem]">
            {row.currentProgress || 0}%
          </span>
        </div>
      ),
    },
    {
      key: 'dates',
      header: 'Duration Due Date/Completion Date',
      accessor: 'dueDate',
      sortable: false,
      render: (_value, row) => (
        <div className="flex items-center space-x-2 text-sm gap-2 flex">
          <span className="text-pink-800 bg-pink-100 border-2 border-pink-800 p-1 rounded">
            {new Date(row.dueDate).toLocaleDateString()}
          </span>
          <span className="text-green-700 bg-green-100 border-2 border-green-800 p-1 rounded">
            {(() => {
              if (row.currentProgress === 100 && Array.isArray(row.progress) && row.progress.length > 0) {
                const lastEntry = row.progress[row.progress.length - 1];
                return new Date(lastEntry.date).toLocaleDateString();
              }
              return '--/--/--';
            })()}
          </span>
        </div>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      type: 'actions',
      sortable: false,
      searchable: false,
      width: 140,
      render: (_value, row) => (
        <div className="flex items-center space-x-2">
          <button
            onClick={() => navigate(`/tickets/view/${row._id}`)}
            className="text-gray-600 hover:text-gray-900 p-1"
            title="View"
          >
            <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"></path><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7m-13.5-3a3 3 0 11-6 0 3 3 0 016 0z"></path></svg>
          </button>
          {localStorage.getItem('role') !== 'Employee' && (
            <button
              onClick={() => navigate(`/tickets/edit/${row._id}`)}
              className="text-blue-600 hover:text-blue-900 p-1"
              title="Edit"
            >
              <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"></path></svg>
            </button>
          )}
          {localStorage.getItem('role') !== 'Employee' && (
            <button
              onClick={() => handleDelete(row._id)}
              className="text-red-600 hover:text-red-900 p-1"
              title="Delete"
            >
              <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"></path></svg>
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
          <div className="h-6 w-20 animate-pulse rounded-md bg-gray-200" />
          <div className="h-10 w-32 animate-pulse rounded-md bg-gray-200" />
        </div>
        <div className="overflow-x-auto">
          <DataTable columns={columns} data={[]} loading skeletonRows={5} />
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
      <div className="flex justify-between items-center mb-6">
        <h3 className="text-lg font-semibold text-gray-900">Tickets</h3>
        {localStorage.getItem('role') !== 'Employee' && (
          <button
            onClick={() => navigate('/tickets/add')}
            className="flex items-center space-x-2 bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition-colors"
          >
            <span className="flex items-center gap-1.5">
              <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 4v16m8-8H4"></path></svg>
              <span>Add Ticket</span>
            </span>
          </button>
        )}
      </div>

      <DataTable
        columns={columns}
        data={tickets}
        loading={false}
        searchable
        searchPlaceholder="Search tickets..."
        sortable
        pagination
        pageSize={10}
        pageSizes={[5, 10, 25, 50, 100]}
        selectable={false}
        stickyHeader
        emptyTitle="No tickets found"
        emptyDescription="There are no tickets to display."
      />

      {tickets.length === 0 && (
        <div className="text-center py-8 text-gray-500">No tickets found</div>
      )}

      <DeleteModal
        isOpen={showDeleteModal}
        onClose={() => {
          setShowDeleteModal(false);
          setDeleteTicketId(null);
        }}
        onConfirm={confirmDelete}
        title="Delete Ticket"
        message="Are you sure you want to delete this ticket? This action cannot be undone."
        successMessage="Ticket deleted successfully!"
      />
    </div>
  );
}
