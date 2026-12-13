import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Edit, Trash2, Eye } from 'lucide-react';
import DeleteModal from '../../Common/DeleteModal';
import { formatDate } from '../../Common/Commonfunction';
import DataTable from '@/components/common/DataTable';
import type { DataTableColumn } from '@/components/common/DataTable';

interface Employee {
  _id: string;
  employeeCode?: string;
  firstName: string;
  lastName: string;
  email: string;
  role: string;
  joiningDate: string;
  mobile1: string;
  salary?: number;
  status?: string;
  department?: {
    _id: string;
    name: string;
  };
  photo?: string;
}

const initialsOf = (employee: Employee) =>
  `${employee.firstName.charAt(0)}${employee.lastName.charAt(0)}`.toUpperCase();

const statusBadge = (status: string | undefined) => {
  const active = (status || 'Active') === 'Active';
  return (
    <span
      className={`px-1 py-1 rounded-full text-xs font-medium ${active ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'}`}
    >
      {status || 'Active'}
    </span>
  );
};

export default function EmployeeTable() {
  const navigate = useNavigate();
  const [allEmployees, setAllEmployees] = useState<Employee[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleteEmployeeId, setDeleteEmployeeId] = useState<string | null>(null);
  const [editingEmployee, setEditingEmployee] = useState<Employee | null>(null);
  const [viewEmployee, setViewEmployee] = useState<Employee | null>(null);
  const [showModal, setShowModal] = useState(false);
  const [formData, setFormData] = useState({
    firstName: '',
    lastName: '',
    email: '',
    role: 'Employee',
    joiningDate: '',
    mobile1: '',
    salary: '',
    status: 'Active',
    department: ''
  });
  const [departments, setDepartments] = useState<{ _id: string; name: string }[]>([]);
  const [currentUser, setCurrentUser] = useState<any>(null);

  const columns: DataTableColumn<Employee>[] = [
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
      key: 'employeeCode',
      header: 'Employee Code',
      accessor: 'employeeCode',
      sortable: true,
      searchable: true,
    },
    {
      key: 'profile',
      header: 'Profile',
      accessor: '_id',
      sortable: false,
      searchable: true,
      render: (_value, row) => (
        <div className="flex items-center space-x-3">
          <div className="h-10 w-10 rounded-full overflow-hidden bg-gray-200 flex items-center justify-center">
            {row.photo ? (
              <img
                src={row.photo}
                alt={`${row.firstName} ${row.lastName}`}
                className="h-full w-full object-cover"
              />
            ) : (
              <span className="text-gray-600 text-sm font-semibold">
                {initialsOf(row)}
              </span>
            )}
          </div>
          <div className="flex flex-col">
            <span className="text-sm font-medium text-gray-900">
              {row.firstName} {row.lastName} &nbsp;
              {statusBadge(row.status)}
            </span>
            <span className="text-xs text-gray-500">{row.email}</span>
          </div>
        </div>
      ),
    },
    {
      key: 'department',
      header: 'Department',
      accessor: 'department.name',
      sortable: true,
      searchable: true,
    },
    {
      key: 'joiningDate',
      header: 'Joining Date',
      accessor: 'joiningDate',
      sortable: true,
      type: 'date',
    },
    {
      key: 'mobile',
      header: 'Mobile',
      accessor: 'mobile1',
      sortable: true,
      searchable: true,
    },
    {
      key: 'dob',
      header: 'DOB',
      accessor: 'joiningDate',
      sortable: false,
      type: 'date',
    },
    {
      key: 'salary',
      header: 'Salary',
      accessor: 'salary',
      sortable: true,
      type: 'currency',
      currencySymbol: '₹',
    },
    {
      key: 'actions',
      header: 'Actions',
      type: 'actions',
      sortable: false,
      searchable: false,
      width: 150,
      render: (_value, row) => (
        <div className="flex space-x-2">
          <button
            onClick={() => openViewEmployee(row)}
            className="p-2 rounded hover:bg-gray-100 text-gray-600"
            title="View"
          >
            <Eye className="h-5 w-5" />
          </button>
          <button
            onClick={() => navigate(`/employees/edit/${row._id}`)}
            className="p-2 rounded hover:bg-gray-100 text-blue-600"
            title="Edit"
          >
            <Edit className="h-5 w-5" />
          </button>
          <button
            onClick={() => handleDelete(row._id)}
            className="p-2 rounded hover:bg-gray-100 text-red-600"
            title="Delete"
          >
            <Trash2 className="h-5 w-5" />
          </button>
        </div>
      ),
    },
  ];

  useEffect(() => {
    fetchEmployees();
    fetchCurrentUser();
    fetchDepartments();
  }, []);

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
      if (response.status === 401) {
        localStorage.removeItem('token');
        navigate('/login');
        return;
      }
      if (response.ok) {
        const user = await response.json();
        setCurrentUser(user);
      }
    } catch (err) {
      console.error('Error fetching current user');
    }
  };

  const fetchDepartments = async () => {
    try {
      const response = await fetch(`${(import.meta as any).env.VITE_API_URL || 'http://localhost:5000'}/departments`, {
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        }
      });
      if (response.status === 401) {
        localStorage.removeItem('token');
        navigate('/login');
        return;
      }
      if (response.ok) {
        const depts = await response.json();
        // Normalize: API may return [{_id, name}, ...] or { departments: [...] } or { data: [...] }
        const normalized = Array.isArray(depts) ? depts : (depts?.departments || depts?.data || []);
        setDepartments(normalized);
      }
    } catch (err) {
      console.error('Error fetching departments');
      setDepartments([]);
    }
  };

  const fetchEmployees = async () => {
    const PAGE_SIZE = 200;
    const MAX_PAGES = 50;
    const collected: Employee[] = [];

    try {
      let page = 1;
      let pages = 1;

      do {
        const response = await fetch(
          `${(import.meta as any).env.VITE_API_URL || 'http://localhost:5000'}/users?page=${page}&limit=${PAGE_SIZE}&role=Employee`,
          {
            headers: {
              'Authorization': `Bearer ${localStorage.getItem('token')}`
            }
          }
        );

        if (response.status === 401) {
          localStorage.removeItem('token');
          navigate('/login');
          return;
        }

        if (!response.ok) {
          setError('Failed to fetch employees');
          return;
        }

        const data = await response.json();
        collected.push(...(data.users || []));

        const meta = data.pagination || data;
        pages = Math.max(1, Number(meta.totalPages) || 1);
        page += 1;
      } while (page <= pages && page <= MAX_PAGES);

      setAllEmployees(collected);
      setError(null);
    } catch (err) {
      setError('Error fetching employees');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const url = editingEmployee
        ? `${(import.meta as any).env.VITE_API_URL || 'http://localhost:5000'}/users/${editingEmployee._id}`
        : `${(import.meta as any).env.VITE_API_URL || 'http://localhost:5000'}/users`;

      const method = editingEmployee ? 'PUT' : 'POST';

      const response = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        },
        body: JSON.stringify(formData)
      });

      if (response.status === 401) {
        localStorage.removeItem('token');
        navigate('/login');
        return;
      }
      if (response.ok) {
        fetchEmployees();
        setShowModal(false);
        resetForm();
      } else {
        setError('Failed to save employee');
      }
    } catch (err) {
      setError('Error saving employee');
    }
  };

  const handleDelete = (id: string) => {
    setDeleteEmployeeId(id);
    setShowDeleteModal(true);
  };

  const confirmDelete = async () => {
    if (!deleteEmployeeId) return;

    try {
      const response = await fetch(`${(import.meta as any).env.VITE_API_URL || 'http://localhost:5000'}/users/${deleteEmployeeId}`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        }
      });

      if (response.ok) {
        fetchEmployees();
        setShowDeleteModal(false);
        setDeleteEmployeeId(null);
      } else {
        setError('Failed to delete employee');
      }
    } catch (err) {
      setError('Error deleting employee');
    }
  };

  const resetForm = () => {
    setFormData({
      firstName: '',
      lastName: '',
      email: '',
      role: 'Employee',
      joiningDate: '',
      mobile1: '',
      salary: '',
      status: 'Active',
      department: ''
    });
    setEditingEmployee(null);
  };

  const openModal = (employee?: Employee) => {
    if (employee) {
      setEditingEmployee(employee);
      setFormData({
        firstName: employee.firstName,
        lastName: employee.lastName,
        email: employee.email,
        role: employee.role,
        joiningDate: employee.joiningDate.split('T')[0],
        mobile1: employee.mobile1,
        salary: employee.salary?.toString() || '',
        status: employee.status || 'Active',
        department: employee.department?._id || ''
      });
    } else {
      resetForm();
    }
    setShowModal(true);
  };

  const openViewEmployee = (employee: Employee) => {
    setViewEmployee(employee);
  };

  if (loading) {
    return (
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
        <div className="flex justify-between items-center mb-6">
          <div className="h-6 w-32 animate-pulse rounded-md bg-gray-200" />
          <div className="h-10 w-32 animate-pulse rounded-md bg-gray-200" />
        </div>
        <div className="overflow-x-auto">
          <DataTable
            columns={columns}
            data={[]}
            loading
            skeletonRows={4}
          />
        </div>
      </div>
    );
  }

  if (error) {
    return <div className="text-center py-8 text-red-600">{error}</div>;
  }

  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
      <DataTable
        columns={columns}
        data={allEmployees}
        loading={false}
        searchable
        searchPlaceholder="Search employees..."
        sortable
        pagination
        pageSize={10}
        pageSizes={[5, 10, 25, 50, 100]}
        selectable={false}
        stickyHeader
        striped
        emptyTitle="No employees found"
        emptyDescription="There are no employees to display."
        addable
        addLabel="Add Employee"
        onAdd={() => {
          if (currentUser && (currentUser.role === 'Admin' || currentUser.role === 'SuperAdmin')) {
            navigate('/employees/add');
          } else {
            openModal();
          }
        }}
      />

      {/* View Modal */}
      {viewEmployee && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 w-full max-w-md">
            <div className="flex items-start justify-between">
              <h3 className="text-lg font-semibold">Employee Details</h3>
              <button onClick={() => setViewEmployee(null)} className="text-gray-500 hover:text-gray-700">×</button>
            </div>
            <div className="mt-4 space-y-4 text-sm">
              <div>
                <div className="text-gray-500">Name</div>
                <div className="text-gray-800">{viewEmployee.firstName} {viewEmployee.lastName}</div>
              </div>
              <div>
                <div className="text-gray-500">Email</div>
                <div className="text-gray-800">{viewEmployee.email}</div>
              </div>
              <div>
                <div className="text-gray-500">Role</div>
                <div className="text-gray-800">{viewEmployee.role}</div>
              </div>
              <div>
                <div className="text-gray-500">Joining Date</div>
                <div className="text-gray-800">{new Date(viewEmployee.joiningDate).toLocaleDateString()}</div>
              </div>
              <div>
                <div className="text-gray-500">Mobile</div>
                <div className="text-gray-800">{viewEmployee.mobile1}</div>
              </div>
              <div>
                <div className="text-gray-500">Salary</div>
                <div className="text-gray-800">{viewEmployee.salary ? `₹${viewEmployee.salary}` : '-'}</div>
              </div>
              <div>
                <div className="text-gray-500">Department</div>
                <div className="text-gray-800">{viewEmployee.department?.name || '-'}</div>
              </div>
              <div className="flex justify-end space-x-2 pt-2">
                <button
                  onClick={() => { setViewEmployee(null); openModal(viewEmployee); }}
                  className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 text-sm"
                >
                  Edit
                </button>
                <button
                  onClick={() => setViewEmployee(null)}
                  className="px-4 py-2 bg-gray-200 text-gray-700 rounded-lg hover:bg-gray-300 text-sm"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Add/Edit Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 w-full max-w-md max-h-[80vh] overflow-y-auto">
            <h3 className="text-lg font-semibold mb-4">
              {editingEmployee ? 'Edit Employee' : 'Add Employee'}
            </h3>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700">First Name</label>
                  <input
                    type="text"
                    required
                    value={formData.firstName}
                    onChange={(e) => setFormData({ ...formData, firstName: e.target.value })}
                    className="mt-1 block w-full border border-gray-300 rounded-md px-3 py-2 focus:ring-blue-500 focus:border-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700">Last Name</label>
                  <input
                    type="text"
                    required
                    value={formData.lastName}
                    onChange={(e) => setFormData({ ...formData, lastName: e.target.value })}
                    className="mt-1 block w-full border border-gray-300 rounded-md px-3 py-2 focus:ring-blue-500 focus:border-blue-500"
                  />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700">Email</label>
                <input
                  type="email"
                  required
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  className="mt-1 block w-full border border-gray-300 rounded-md px-3 py-2 focus:ring-blue-500 focus:border-blue-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700">Role</label>
                <select
                  value={formData.role}
                  onChange={(e) => setFormData({ ...formData, role: e.target.value })}
                  className="mt-1 block w-full border border-gray-300 rounded-md px-3 py-2 focus:ring-blue-500 focus:border-blue-500"
                >
                  <option value="Employee">Employee</option>
                  <option value="Manager">Manager</option>
                  <option value="Admin">Admin</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700">Joining Date</label>
                <input
                  type="date"
                  required
                  value={formData.joiningDate}
                  onChange={(e) => setFormData({ ...formData, joiningDate: e.target.value })}
                  className="mt-1 block w-full border border-gray-300 rounded-md px-3 py-2 focus:ring-blue-500 focus:border-blue-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700">Mobile</label>
                <input
                  type="text"
                  required
                  value={formData.mobile1}
                  onChange={(e) => setFormData({ ...formData, mobile1: e.target.value })}
                  className="mt-1 block w-full border border-gray-300 rounded-md px-3 py-2 focus:ring-blue-500 focus:border-blue-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700">Salary (per month)</label>
                <input
                  type="number"
                  value={formData.salary}
                  onChange={(e) => setFormData({ ...formData, salary: e.target.value })}
                  className="mt-1 block w-full border border-gray-300 rounded-md px-3 py-2 focus:ring-blue-500 focus:border-blue-500"
                  placeholder="Enter salary amount"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700">Department</label>
                <select
                  value={formData.department}
                  onChange={(e) => setFormData({ ...formData, department: e.target.value })}
                  className="mt-1 block w-full border border-gray-300 rounded-md px-3 py-2 focus:ring-blue-500 focus:border-blue-500"
                >
                  <option value="">Select Department</option>
                  {departments.map((dept) => (
                    <option key={dept._id} value={dept._id}>
                      {dept.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex justify-end space-x-3">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2 text-gray-700 bg-gray-200 rounded-lg hover:bg-gray-300"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
                >
                  {editingEmployee ? 'Update' : 'Create'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <DeleteModal
        isOpen={showDeleteModal}
        onClose={() => setShowDeleteModal(false)}
        onConfirm={confirmDelete}
        title="Delete Employee"
        message="Are you sure you want to delete this employee? This action cannot be undone."
      />
    </div>
  );
}
