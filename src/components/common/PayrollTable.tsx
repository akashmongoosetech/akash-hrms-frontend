import React, { useState, useEffect } from 'react';
import { formatDate, sortEmployeesAlphabetically } from '../../Common/Commonfunction';
import { Eye, Printer } from "lucide-react";
import PayrollViewModal from './modals/PayrollViewModal/PayrollViewModal';
import DataTable from '@/components/common/DataTable';
import type { DataTableColumn } from '@/components/common/DataTable';

interface Employee {
  _id: string;
  firstName: string;
  lastName: string;
  email: string;
  photo?: string;
  joiningDate: string;
  salary?: number;
  role: string;
  department?: {
    _id: string;
    name: string;
  };
  bankAccountName?: string;
  bankAccountNo?: string;
  bankName?: string;
  ifscCode?: string;
  bankAddress?: string;
}

export default function PayrollTable() {
  const [allEmployees, setAllEmployees] = useState<Employee[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showModal, setShowModal] = useState(false);
  const [selectedEmployee, setSelectedEmployee] = useState<Employee | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  const employees = allEmployees.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  );
  const totalItems = allEmployees.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / itemsPerPage));

  useEffect(() => {
    fetchEmployees();
  }, []);

  const fetchEmployees = async () => {
    const PAGE_SIZE = 200;
    const MAX_PAGES = 50;
    const collected: Employee[] = [];

    try {
      let page = 1;
      let pages = 1;

      do {
        const response = await fetch(
          `${(import.meta as any).env.VITE_API_URL || 'http://localhost:5000'}/users?page=${page}&limit=${PAGE_SIZE}&role=Employee&status=Active`,
          {
            headers: {
              'Authorization': `Bearer ${localStorage.getItem('token')}`
            }
          }
        );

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

      const sorted = sortEmployeesAlphabetically(collected);
      setAllEmployees(sorted);
      setError(null);

      const lastPage = Math.max(1, Math.ceil(sorted.length / itemsPerPage));
      if (currentPage > lastPage) setCurrentPage(lastPage);
    } catch (err) {
      setError('Error fetching employees');
    } finally {
      setLoading(false);
    }
  };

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
      key: 'employee',
      header: 'Employee',
      accessor: '_id',
      searchable: true,
      render: (_value, row) => (
        <div className="flex items-center space-x-3">
          <div className="flex-shrink-0 h-10 w-10">
            {row.photo ? (
              <img className="h-10 w-10 rounded-full object-cover" src={row.photo} alt="Profile" />
            ) : (
              <div className="h-10 w-10 rounded-full bg-gray-300 flex items-center justify-center">
                <span className="text-gray-600 font-medium text-sm">
                  {row.firstName.charAt(0)}{row.lastName.charAt(0)}
                </span>
              </div>
            )}
          </div>
          <div className="ml-4 min-w-0">
            <div className="text-sm font-medium text-gray-900 truncate">
              {row.firstName} {row.lastName}
            </div>
          </div>
        </div>
      ),
    },
    {
      key: 'joiningDate',
      header: 'Joining Date',
      accessor: 'joiningDate',
      sortable: true,
      type: 'date',
    },
    {
      key: 'department',
      header: 'Department',
      accessor: 'department.name',
      sortable: true,
      searchable: true,
    },
    {
      key: 'salary',
      header: 'Monthly Salary',
      accessor: 'salary',
      sortable: true,
      type: 'currency',
      currencySymbol: '₹',
    },
    {
      key: 'action',
      header: 'Action',
      type: 'actions',
      sortable: false,
      searchable: false,
      width: 120,
      render: (_value, row) => (
        <div className="flex space-x-2">
          <button
            className="text-gray-600 hover:text-gray-900"
            onClick={() => {
              setSelectedEmployee(row);
              setShowModal(true);
            }}
          >
            <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"></path><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7m-13.5-3a3 3 0 11-6 0 3 3 0 016 0z"></path></svg>
          </button>
          <button className="text-blue-600 hover:text-blue-900">
            <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2zm14-2v4c0 1.105-.895 2-2 2H5a2 2 0 01-2-2v-4c0-1.105.895-2 2-2h10a2 2 0 012 2z"></path></svg>
          </button>
        </div>
      ),
    },
  ];

  if (loading) {
    return (
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
        <div className="flex justify-between items-center mb-6">
          <div className="h-6 w-40 animate-pulse rounded-md bg-gray-200" />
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
        <h3 className="text-lg font-semibold text-gray-900">Employee Payroll</h3>
      </div>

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
      />

      {allEmployees.length === 0 && (
        <div className="text-center py-8 text-gray-500">No employees found</div>
      )}

      <PayrollViewModal
        showModal={showModal}
        onClose={() => setShowModal(false)}
        selectedEmployee={selectedEmployee}
        onEmployeeUpdate={(updatedEmployee) => {
          fetchEmployees();
          setSelectedEmployee(updatedEmployee);
        }}
      />
    </div>
  );
}
