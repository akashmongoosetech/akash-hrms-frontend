import React from 'react';
import { formatDate, sortEmployeesAlphabetically } from '../../Common/Commonfunction';
import DataTable from '@/components/common/DataTable';
import type { DataTableColumn } from '@/components/common/DataTable';

interface Report {
  _id: string;
  employee: {
    _id: string;
    firstName: string;
    lastName: string;
    email: string;
    photo?: string;
  };
  description: string;
  startTime: string;
  breakDuration: number;
  endTime: string;
  workingHours: string;
  totalHours: string;
  note: string;
  date: string;
  createdAt: string;
}

interface Employee {
  _id: string;
  firstName: string;
  lastName: string;
  email: string;
}

interface ReportTableProps {
  reports: Report[];
  role: string | null;
  fetchingReports: boolean;
  onView: (report: Report) => void;
  onEdit: (report: Report) => void;
  onDelete: (id: string) => void;
  employees: Employee[];
  filters: {
    fromDate: string;
    toDate: string;
    employeeId: string;
  };
  onFiltersChange: (filters: { fromDate: string; toDate: string; employeeId: string }) => void;
  onApplyFilters: () => void;
}

const formatTime = (time: string) => {
  if (!time) return '';
  const [hours, minutes] = time.split(':');
  const hour = parseInt(hours);
  const ampm = hour >= 12 ? 'PM' : 'AM';
  const displayHour = hour % 12 || 12;
  return `${displayHour}:${minutes} ${ampm}`;
};

const getWorkingHoursBadge = (workingHours: string) => {
  if (!workingHours) return 'text-gray-600 bg-gray-100';

  const [hours, minutes] = workingHours.split(':');
  const totalMinutes = parseInt(hours) * 60 + parseInt(minutes);

  if (totalMinutes >= 8 * 60) {
    return 'text-green-800 bg-green-100';
  } else if (totalMinutes >= 4 * 60 && totalMinutes < 8 * 60) {
    return 'text-blue-800 bg-blue-100';
  } else {
    return 'text-red-800 bg-red-100';
  }
};

const ReportTable: React.FC<ReportTableProps> = ({
  reports,
  role,
  fetchingReports,
  onView,
  onEdit,
  onDelete,
  employees,
  filters,
  onFiltersChange,
  onApplyFilters,
}) => {
  const columns: DataTableColumn<Report>[] = [
    {
      key: '#',
      header: '#',
      accessor: '_id',
      sortable: false,
      searchable: false,
      width: 50,
      render: (_value, _row, index) => index + 1,
    },
    ...(role && role !== 'Employee'
      ? [
          {
            key: 'employee',
            header: 'Employee',
            accessor: 'employee',
            searchable: true,
            render: (_value, row) => (
              <div className="flex items-center space-x-3">
                {row.employee?.photo ? (
                  <img
                    className="h-8 w-8 rounded-full object-cover"
                    src={row.employee.photo}
                    alt={`${row.employee.firstName} ${row.employee.lastName}`}
                  />
                ) : (
                  <div className="h-8 w-8 rounded-full bg-blue-500 flex items-center justify-center">
                    <span className="text-white text-sm font-medium">
                      {row.employee.firstName[0]}{row.employee.lastName[0]}
                    </span>
                  </div>
                )}
                <div className="ml-3 min-w-0">
                  <div className="text-sm font-medium text-gray-900 truncate">
                    {row.employee.firstName} {row.employee.lastName}
                  </div>
                  <div className="text-sm text-gray-500 truncate">{row.employee.email}</div>
                </div>
              </div>
            ),
          },
        ]
      : []),
    {
      key: 'date',
      header: 'Date',
      accessor: 'date',
      sortable: true,
      type: 'date',
    },
    {
      key: 'startTime',
      header: 'Start Time',
      accessor: 'startTime',
      sortable: true,
    },
    {
      key: 'endTime',
      header: 'End Time',
      accessor: 'endTime',
      sortable: true,
    },
    {
      key: 'breakDuration',
      header: 'Break (min)',
      accessor: 'breakDuration',
      sortable: true,
      type: 'number',
    },
    {
      key: 'workingHours',
      header: 'Working Hours',
      accessor: 'workingHours',
      sortable: true,
      render: (_value, row) => (
        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${getWorkingHoursBadge(row.workingHours)}`}>
          {row.workingHours}
        </span>
      ),
    },
    {
      key: 'totalHours',
      header: 'Total Hours',
      accessor: 'totalHours',
      sortable: true,
      render: (_value, row) => (
        <span className="text-sm font-medium text-blue-600">{row.totalHours}</span>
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
            onClick={() => onView(row)}
            className="text-blue-600 hover:text-blue-900 p-1"
            title="View"
          >
            <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"></path><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7m-13.5-3a3 3 0 11-6 0 3 3 0 016 0z"></path></svg>
          </button>
          {role && (role === 'Admin' || role === 'SuperAdmin') && (
            <button
              onClick={() => onEdit(row)}
              className="text-green-600 hover:text-green-900 p-1"
              title="Edit"
            >
              <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"></path></svg>
            </button>
          )}
          {role && (role === 'Admin' || role === 'SuperAdmin') && (
            <button
              onClick={() => onDelete(row._id)}
              className="text-red-600 hover:text-red-900 p-1"
              title="Delete"
            >
              <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"></path></svg>
            </button>
          )}
          {role === 'Employee' && row.note && row.note.trim() && (
            <span className='text-red-600 hover:text-red-900' title='Note Found'>
              <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"></path></svg>
            </span>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-auto">
      {/* Filter Section */}
      <div className="p-4 border-b border-gray-200 bg-gray-50">
        <div className="flex flex-wrap gap-4 items-end">
          <div className="flex flex-col">
            <label className="text-sm font-medium text-gray-700 mb-1">From Date</label>
            <input
              type="date"
              value={filters.fromDate}
              onChange={(e) => onFiltersChange({ ...filters, fromDate: e.target.value })}
              className="px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            />
          </div>
          <div className="flex flex-col">
            <label className="text-sm font-medium text-gray-700 mb-1">To Date</label>
            <input
              type="date"
              value={filters.toDate}
              onChange={(e) => onFiltersChange({ ...filters, toDate: e.target.value })}
              className="px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            />
          </div>
          {role && role !== 'Employee' && (
            <div className="flex flex-col">
              <label className="text-sm font-medium text-gray-700 mb-1">Employee</label>
              <select
                value={filters.employeeId}
                onChange={(e) => onFiltersChange({ ...filters, employeeId: e.target.value })}
                className="px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              >
                <option value="">All Employees</option>
                {sortEmployeesAlphabetically(employees).map((employee) => (
                  <option key={employee._id} value={employee._id}>
                    {employee.firstName} {employee.lastName}
                  </option>
                ))}
              </select>
            </div>
          )}
          <button
            onClick={onApplyFilters}
            className="px-4 py-2 bg-blue-500 text-white rounded-md hover:bg-blue-600 transition-colors"
          >
            Apply Filters
          </button>
        </div>
      </div>

      {fetchingReports ? (
        <div className="p-4">
          <DataTable
            columns={columns}
            data={[]}
            loading
            skeletonRows={5}
            searchable={false}
            pagination={false}
          />
        </div>
      ) : reports.length === 0 ? (
        <div className="p-6 text-center">
          <p className="text-gray-600">No reports found.</p>
        </div>
      ) : (
        <div className="p-4">
          <DataTable
            columns={columns}
            data={reports}
            loading={false}
            searchable
            searchPlaceholder="Search reports..."
            sortable
            pagination
            pageSize={10}
            pageSizes={[5, 10, 25, 50, 100]}
            selectable={false}
            stickyHeader
            emptyTitle="No reports found."
            emptyDescription="There are no reports to display."
          />
        </div>
      )}
    </div>
  );
};

export default ReportTable;
