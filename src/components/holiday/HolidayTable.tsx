import React, { useState, useEffect } from 'react';
import { formatDate, formatDay } from '../../Common/Commonfunction';
import toast from 'react-hot-toast';
import DeleteModal from '../../Common/DeleteModal';
import DataTable from '@/components/common/DataTable';
import type { DataTableColumn } from '@/components/common/DataTable';

interface Holiday {
  _id: string;
  name: string;
  date: string;
  createdAt: string;
}

export default function HolidayTable() {
  const [holidays, setHolidays] = useState<Holiday[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingHoliday, setEditingHoliday] = useState<Holiday | null>(null);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleteHolidayId, setDeleteHolidayId] = useState<string | null>(null);
  const [formData, setFormData] = useState({ name: '', date: '' });
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const role = localStorage.getItem('role');

  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm]);

  useEffect(() => {
    fetchHolidays(currentPage);
  }, [currentPage]);

  const fetchHolidays = async (page: number) => {
    try {
      const searchParam = searchTerm ? `&search=${encodeURIComponent(searchTerm)}` : '';
      const response = await fetch(`${(import.meta as any).env.VITE_API_URL || 'http://localhost:5000'}/holidays?page=${page}&limit=10${searchParam}`, {
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        }
      });
      if (response.ok) {
        const data = await response.json();
        setHolidays(data.holidays || []);
        setTotalPages(data.pagination.totalPages);
      } else {
        console.error('Failed to fetch holidays');
        setHolidays([]);
        setTotalPages(0);
      }
    } catch (error) {
      console.error('Error fetching holidays:', error);
      setHolidays([]);
      setTotalPages(0);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      const url = editingHoliday
        ? `${(import.meta as any).env.VITE_API_URL || 'http://localhost:5000'}/holidays/${editingHoliday._id}`
        : `${(import.meta as any).env.VITE_API_URL || 'http://localhost:5000'}/holidays`;

      const method = editingHoliday ? 'PUT' : 'POST';

      const response = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        },
        body: JSON.stringify(formData)
      });

      if (response.ok) {
        fetchHolidays(currentPage);
        setShowAddModal(false);
        setEditingHoliday(null);
        setFormData({ name: '', date: '' });
        toast.success(editingHoliday ? 'Holiday updated successfully!' : 'Holiday added successfully!');
      } else {
        const error = await response.json();
        toast.error(error.message || 'Failed to save holiday');
      }
    } catch (error) {
      console.error('Error saving holiday:', error);
      toast.error('Error saving holiday');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleEdit = (holiday: Holiday) => {
    setEditingHoliday(holiday);
    setFormData({ name: holiday.name, date: holiday.date.split('T')[0] });
    setShowAddModal(true);
  };

  const handleDelete = (holidayId: string) => {
    setDeleteHolidayId(holidayId);
    setShowDeleteModal(true);
  };

  const confirmDelete = async () => {
    if (!deleteHolidayId) return;

    const response = await fetch(`${(import.meta as any).env.VITE_API_URL || 'http://localhost:5000'}/holidays/${deleteHolidayId}`, {
      method: 'DELETE',
      headers: {
        'Authorization': `Bearer ${localStorage.getItem('token')}`
      }
    });

    if (!response.ok) {
      throw new Error('Failed to delete holiday');
    }

    fetchHolidays(currentPage);
    setDeleteHolidayId(null);
  };

  const closeModal = () => {
    setShowAddModal(false);
    setEditingHoliday(null);
    setFormData({ name: '', date: '' });
  };

  const columns: DataTableColumn<Holiday>[] = [
    {
      key: '#',
      header: '#',
      accessor: '_id',
      sortable: false,
      searchable: false,
      width: 50,
      render: (_value, _row, index) => index + 1,
    },
    {
      key: 'name',
      header: 'Holiday Name',
      accessor: 'name',
      sortable: true,
      searchable: true,
    },
    {
      key: 'date',
      header: 'Holiday Date',
      accessor: 'date',
      sortable: true,
      type: 'date',
    },
    {
      key: 'day',
      header: 'Day',
      accessor: 'date',
      sortable: false,
      render: (_value, row) => formatDay(row.date),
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
            onClick={() => handleEdit(row)}
            className="text-blue-600 hover:text-blue-900"
          >
            <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"></path></svg>
          </button>
          <button
            onClick={() => handleDelete(row._id)}
            className="text-red-600 hover:text-red-900"
          >
            <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"></path></svg>
          </button>
        </div>
      ),
    },
  ];

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="flex justify-between items-center">
          <div className="h-8 w-32 animate-pulse rounded-md bg-gray-200" />
          <div className="h-10 w-32 animate-pulse rounded-md bg-gray-200" />
        </div>
        <div className="h-10 w-full animate-pulse rounded-md bg-gray-200" />
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden">
          <div className="overflow-x-auto">
            <DataTable columns={columns} data={[]} loading skeletonRows={5} />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h2 className="text-2xl font-bold text-gray-900">Holidays</h2>
        {role !== 'Employee' && (
          <button
            onClick={() => setShowAddModal(true)}
            className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 flex items-center space-x-2"
          >
            <span className="flex items-center gap-1.5">
              <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 4v16m8-8H4"></path></svg>
              <span>Add Holiday</span>
            </span>
          </button>
        )}
      </div>

      <DataTable
        columns={columns}
        data={holidays}
        loading={false}
        searchable
        searchPlaceholder="Search holidays..."
        sortable
        pagination
        pageSize={10}
        pageSizes={[5, 10, 25, 50, 100]}
        selectable={false}
        stickyHeader
        emptyTitle="No holidays found matching your search."
        emptyDescription="Try adjusting your search criteria to find what you are looking for."
        addable
        addLabel={role !== 'Employee' ? 'Add Holiday' : 'Add Holiday'}
        onAdd={() => { if (role !== 'Employee') setShowAddModal(true); }}
      />

      {role !== 'Employee' && showAddModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 w-full max-w-md">
            <h3 className="text-lg font-semibold mb-4">
              {editingHoliday ? 'Edit Holiday' : 'Add New Holiday'}
            </h3>
            <form onSubmit={handleSubmit}>
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Holiday Name
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Holiday Date
                  </label>
                  <input
                    type="date"
                    required
                    value={formData.date}
                    onChange={(e) => setFormData({ ...formData, date: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  />
                </div>
              </div>
              <div className="flex justify-end space-x-3 mt-6">
                <button
                  type="button"
                  onClick={closeModal}
                  className="px-4 py-2 text-gray-600 hover:text-gray-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isSubmitting ? (
                    <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                  ) : (
                    editingHoliday ? 'Update' : 'Add'
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <DeleteModal
        isOpen={showDeleteModal}
        onClose={() => {
          setShowDeleteModal(false);
          setDeleteHolidayId(null);
        }}
        onConfirm={confirmDelete}
        title="Delete Holiday"
        message="Are you sure you want to delete this holiday? This action cannot be undone."
        successMessage="Holiday deleted successfully!"
      />
    </div>
  );
}
