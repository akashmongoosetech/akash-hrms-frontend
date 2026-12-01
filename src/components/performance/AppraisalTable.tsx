import React, { useState, useEffect } from 'react';
import { formatDate } from '../../Common/Commonfunction';
import DataTable from '@/components/common/DataTable';
import type { DataTableColumn } from '@/components/common/DataTable';
import AppraisalModal from './AppraisalModal';
import DeleteModal from '../../Common/DeleteModal';

interface Employee {
  _id: string;
  firstName: string;
  lastName: string;
  email: string;
  photo?: string;
}

interface Reviewer {
  _id: string;
  firstName: string;
  lastName: string;
  email: string;
  photo?: string;
}

interface Appraisal {
  _id: string;
  employee: Employee;
  reviewer: Reviewer;
  period: {
    startDate: string;
    endDate: string;
  };
  overallRating: number;
  categories: Array<{
    name: string;
    rating: number;
    comments: string;
  }>;
  goals: Array<{
    title: string;
    description: string;
    status: string;
    targetDate: string;
    progress: number;
  }>;
  strengths: string[];
  areasForImprovement: string[];
  developmentPlan: string;
  comments: string;
  status: 'Draft' | 'Submitted' | 'Under Review' | 'Approved' | 'Rejected';
  submittedAt?: string;
  reviewedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export default function AppraisalTable() {
  const [appraisals, setAppraisals] = useState<Appraisal[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedAppraisal, setSelectedAppraisal] = useState<Appraisal | null>(null);
  const [editingAppraisal, setEditingAppraisal] = useState<Appraisal | null>(null);
  const [showModal, setShowModal] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleteAppraisalId, setDeleteAppraisalId] = useState<string | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [submitLoading, setSubmitLoading] = useState(false);

  useEffect(() => {
    fetchAppraisals(currentPage);
  }, [currentPage]);

  const fetchAppraisals = async (page: number) => {
    try {
      const response = await fetch(`${(import.meta as any).env.VITE_API_URL || 'http://localhost:5000'}/appraisals?page=${page}&limit=10`, {
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        }
      });

      if (response.ok) {
        const data = await response.json();
        setAppraisals(data.appraisals || []);
        setTotalPages(data.pagination?.totalPages || 0);
      } else {
        setError('Failed to fetch appraisals');
      }
    } catch (err) {
      setError('Error fetching appraisals');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (formData: any) => {
    setSubmitLoading(true);
    try {
      const isUpdate = formData.id;
      const url = isUpdate
        ? `${(import.meta as any).env.VITE_API_URL || 'http://localhost:5000'}/appraisals/${formData.id}`
        : `${(import.meta as any).env.VITE_API_URL || 'http://localhost:5000'}/appraisals`;

      const method = isUpdate ? 'PUT' : 'POST';

      if (isUpdate) {
        delete formData.id;
      }

      const response = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        },
        body: JSON.stringify(formData)
      });

      if (response.ok) {
        fetchAppraisals(currentPage);
      } else {
        setError('Failed to save appraisal');
      }
    } catch (err) {
      setError('Error saving appraisal');
    } finally {
      setSubmitLoading(false);
      setShowModal(false);
      setEditingAppraisal(null);
    }
  };

  const handleDelete = (id: string) => {
    setDeleteAppraisalId(id);
    setShowDeleteModal(true);
  };

  const confirmDelete = async () => {
    if (!deleteAppraisalId) return;

    const response = await fetch(`${(import.meta as any).env.VITE_API_URL || 'http://localhost:5000'}/appraisals/${deleteAppraisalId}`, {
      method: 'DELETE',
      headers: {
        'Authorization': `Bearer ${localStorage.getItem('token')}`
      }
    });

    if (!response.ok) {
      throw new Error('Failed to delete appraisal');
    }

    fetchAppraisals(currentPage);
    setDeleteAppraisalId(null);
  };

  const handleSubmitForReview = async (id: string) => {
    try {
      const response = await fetch(`${(import.meta as any).env.VITE_API_URL || 'http://localhost:5000'}/appraisals/${id}/submit`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        }
      });

      if (response.ok) {
        fetchAppraisals(currentPage);
      } else {
        setError('Failed to submit appraisal');
      }
    } catch (err) {
      setError('Error submitting appraisal');
    }
  };

  const handleReview = async (id: string, status: 'Approved' | 'Rejected', comments?: string) => {
    try {
      const response = await fetch(`${(import.meta as any).env.VITE_API_URL || 'http://localhost:5000'}/appraisals/${id}/review`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        },
        body: JSON.stringify({ status, comments })
      });

      if (response.ok) {
        fetchAppraisals(currentPage);
      } else {
        setError('Failed to review appraisal');
      }
    } catch (err) {
      setError('Error reviewing appraisal');
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'Approved':
        return <svg className="h-5 w-5 text-green-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7"></path></svg>;
      case 'Rejected':
        return <svg className="h-5 w-5 text-red-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12"></path></svg>;
      case 'Under Review':
        return <svg className="h-5 w-5 text-blue-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"></path></svg>;
      case 'Submitted':
        return <svg className="h-5 w-5 text-yellow-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"></path></svg>;
      default:
        return <svg className="h-5 w-5 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"></path></svg>;
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'Approved':
        return 'bg-green-100 text-green-800';
      case 'Rejected':
        return 'bg-red-100 text-red-800';
      case 'Under Review':
        return 'bg-blue-100 text-blue-800';
      case 'Submitted':
        return 'bg-yellow-100 text-yellow-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  const openModal = (appraisal?: Appraisal) => {
    setEditingAppraisal(appraisal || null);
    setShowModal(true);
  };

  const role = localStorage.getItem('role');

  const columns: DataTableColumn<Appraisal>[] = [
    {
      key: '#',
      header: '#',
      accessor: '_id',
      sortable: false,
      searchable: false,
      width: 50,
      render: (_value, _row, index) => (currentPage - 1) * 10 + index + 1,
    },
    {
      key: 'employee',
      header: 'Employee',
      accessor: 'employee',
      searchable: true,
      render: (_value, row) => (
        <div className="flex items-center space-x-3">
          {row.employee.photo ? (
            <img
              src={row.employee.photo.startsWith('http') ? row.employee.photo : `${(import.meta as any).env.VITE_API_URL || 'http://localhost:5000'}/api/uploads/${row.employee.photo}`}
              alt={row.employee.firstName}
              className="h-8 w-8 rounded-full object-cover"
            />
          ) : (
            <svg className="h-8 w-8 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"></path></svg>
          )}
          <div>
            <div className="text-sm font-medium text-gray-900">
              {row.employee.firstName} {row.employee.lastName}
            </div>
            <div className="text-sm text-gray-500">{row.employee.email}</div>
          </div>
        </div>
      ),
    },
    {
      key: 'reviewer',
      header: 'Reviewer',
      accessor: 'reviewer',
      searchable: true,
      render: (_value, row) => (
        <div className="text-sm text-gray-500">
          {row.reviewer.firstName} {row.reviewer.lastName}
        </div>
      ),
    },
    {
      key: 'period',
      header: 'Period',
      accessor: 'period',
      sortable: true,
      render: (_value, row) => (
        <div className="text-sm text-gray-500">
          {formatDate(row.period.startDate)} - {formatDate(row.period.endDate)}
        </div>
      ),
    },
    {
      key: 'rating',
      header: 'Rating',
      accessor: 'overallRating',
      sortable: true,
      type: 'number',
      render: (_value, row) => (
        <div className="flex items-center space-x-1">
          <svg className="h-4 w-4 text-yellow-500 fill-current" fill="currentColor" viewBox="0 0 24 24"><path d="M12 .587l3.668 7.568 8.332 1.151-6.064 5.828 1.48 8.279-7.416-3.967-7.416 3.967 1.48-8.279-6.064-5.828 8.332-1.151z"></path></svg>
          <span>{row.overallRating}/5</span>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      accessor: 'status',
      searchable: true,
      type: 'status',
      render: (_value, row) => (
        <div className="flex items-center space-x-2">
          {getStatusIcon(row.status)}
          <span className={`px-2 py-1 rounded-full text-xs font-medium ${getStatusColor(row.status)}`}>
            {row.status}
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
      width: 200,
      render: (_value, row) => (
        <div className="flex space-x-2">
          <button
            onClick={() => setSelectedAppraisal(row)}
            className="p-2 rounded hover:bg-gray-100 text-gray-600"
            title="View Details"
          >
            <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"></path><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7m-13.5-3a3 3 0 11-6 0 3 3 0 016 0z"></path></svg>
          </button>
          {(row.status === 'Draft' || role === 'Admin' || role === 'SuperAdmin') && (
            <button
              onClick={() => openModal(row)}
              className="p-2 rounded hover:bg-gray-100 text-blue-600"
              title="Edit"
            >
              <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"></path></svg>
            </button>
          )}
          {row.status === 'Draft' && (
            <button
              onClick={() => handleSubmitForReview(row._id)}
              className="p-2 rounded hover:bg-gray-100 text-green-600"
              title="Submit for Review"
            >
              <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7"></path></svg>
            </button>
          )}
          {row.status === 'Submitted' && role !== 'Employee' && (
            <>
              <button
                onClick={() => handleReview(row._id, 'Approved')}
                className="p-2 rounded hover:bg-gray-100 text-green-600"
                title="Approve"
              >
                <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7"></path></svg>
              </button>
              <button
                onClick={() => handleReview(row._id, 'Rejected')}
                className="p-2 rounded hover:bg-gray-100 text-red-600"
                title="Reject"
              >
                <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12"></path></svg>
              </button>
            </>
          )}
          {(row.status === 'Draft' || row.status === 'Submitted' || role === 'Admin' || role === 'SuperAdmin') && (
            <button
              onClick={() => handleDelete(row._id)}
              className="p-2 rounded hover:bg-gray-100 text-red-600"
              title="Delete"
            >
              <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"></path></svg>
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
          <div className="h-6 w-32 animate-pulse rounded-md bg-gray-200" />
          <div className="h-10 w-48 animate-pulse rounded-md bg-gray-200" />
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
        <h3 className="text-lg font-semibold text-gray-900">Appraisals</h3>
        <button
          onClick={() => openModal()}
          className="flex items-center space-x-2 bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition-colors"
        >
          <span className="flex items-center gap-1.5">
            <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 4v16m8-8H4"></path></svg>
            <span>Add Appraisal</span>
          </span>
        </button>
      </div>

      <div className="overflow-x-auto">
        <DataTable
          columns={columns}
          data={appraisals}
          loading={false}
          searchable
          searchPlaceholder="Search appraisals..."
          sortable
          pagination
          pageSize={10}
          pageSizes={[5, 10, 25, 50, 100]}
          selectable={false}
          stickyHeader
          emptyTitle="No appraisals found"
          emptyDescription="There are no appraisals to display."
        />
      </div>

      {appraisals.length === 0 && (
        <div className="text-center py-8 text-gray-500">No appraisals found</div>
      )}

      <AppraisalModal
        isOpen={showModal}
        editingAppraisal={editingAppraisal}
        onClose={() => setShowModal(false)}
        onSubmit={handleSubmit}
        onDelete={handleDelete}
        loading={submitLoading}
      />

      <AppraisalModal
        isOpen={selectedAppraisal !== null}
        isViewMode={true}
        editingAppraisal={selectedAppraisal}
        onClose={() => setSelectedAppraisal(null)}
        onSubmit={handleSubmit}
        onDelete={handleDelete}
      />

      <DeleteModal
        isOpen={showDeleteModal}
        onClose={() => {
          setShowDeleteModal(false);
          setDeleteAppraisalId(null);
        }}
        onConfirm={confirmDelete}
        title="Delete Appraisal"
        message="Are you sure you want to delete this appraisal? This action cannot be undone."
        successMessage="Appraisal deleted successfully!"
      />
    </div>
  );
}
