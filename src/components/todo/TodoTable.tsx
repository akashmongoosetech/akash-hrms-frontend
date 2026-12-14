import React, { useState } from "react";
import { formatDate } from "../../Common/Commonfunction";
import DataTable from '@/components/common/DataTable';
import type { DataTableColumn } from '@/components/common/DataTable';

interface Todo {
  _id: string;
  title: string;
  employee: {
    _id: string;
    firstName: string;
    lastName: string;
    email: string;
  };
  dueDate: string;
  priority: "Low" | "Medium" | "High";
  status: "Pending" | "In Progress" | "Completed";
  description?: string;
  createdBy: {
    firstName: string;
    lastName: string;
  };
  createdAt: string;
}

interface Employee {
  _id: string;
  firstName: string;
  lastName: string;
  email: string;
  role: string;
}

interface TodoTableProps {
  filteredTodos: Todo[];
  role: string;
  searchTerm: string;
  setSearchTerm: (value: string) => void;
  statusFilter: string;
  setStatusFilter: (value: string) => void;
  priorityFilter: string;
  setPriorityFilter: (value: string) => void;
  employeeFilter: string;
  setEmployeeFilter: (value: string) => void;
  employees: Employee[];
  handleEdit: (todo: Todo) => void;
  handleDelete: (id: string) => void;
  handleStatusChange: (id: string, newStatus: "Pending" | "In Progress" | "Completed") => void;
  loading?: boolean;
}

const getPriorityColor = (priority: string) => {
  switch (priority) {
    case "High":
      return "text-red-600 bg-red-100";
    case "Medium":
      return "text-yellow-600 bg-yellow-100";
    case "Low":
      return "text-green-600 bg-green-100";
    default:
      return "text-gray-600 bg-gray-100";
  }
};

const getStatusColor = (status: string) => {
  switch (status) {
    case "Completed":
      return "text-green-600 bg-green-100";
    case "In Progress":
      return "text-blue-600 bg-blue-100";
    case "Pending":
      return "text-gray-600 bg-gray-100";
    default:
      return "text-gray-600 bg-gray-100";
  }
};

const getStatusIcon = (status: string) => {
  switch (status) {
    case "Completed":
      return <svg className="h-4 w-4 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7"></path></svg>;
    case "In Progress":
      return <svg className="h-4 w-4 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"></path></svg>;
    case "Pending":
      return <svg className="h-4 w-4 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 10V3L4 14h7v7l9-11h-7z"></path></svg>;
    default:
      return <svg className="h-4 w-4 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 10V3L4 14h7v7l9-11h-7z"></path></svg>;
  }
};

export default function TodoTable({
  filteredTodos,
  role,
  searchTerm,
  setSearchTerm,
  statusFilter,
  setStatusFilter,
  priorityFilter,
  setPriorityFilter,
  employeeFilter,
  setEmployeeFilter,
  employees,
  handleEdit,
  handleDelete,
  handleStatusChange,
  loading = false,
}: TodoTableProps) {
  const [localSearchTerm, setLocalSearchTerm] = useState(searchTerm);
  const [localStatusFilter, setLocalStatusFilter] = useState(statusFilter);
  const [localPriorityFilter, setLocalPriorityFilter] = useState(priorityFilter);
  const [localEmployeeFilter, setLocalEmployeeFilter] = useState(employeeFilter);

  const columns: DataTableColumn<Todo>[] = [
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
      key: 'title',
      header: 'Title',
      accessor: 'title',
      searchable: true,
      render: (_value, row) => (
        <div className="text-sm font-medium text-gray-900">
          {row.title}
          {row.description && (
            <div className="text-sm text-gray-500 truncate max-w-xs">
              {row.description}
            </div>
          )}
        </div>
      ),
    },
    ...(role !== 'Employee'
      ? ([
          {
            key: 'employee',
            header: 'Employee',
            accessor: 'employee',
            searchable: true,
            render: (_value, row) => (
              <div className="flex items-center">
                <svg className="h-4 w-4 text-gray-400 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"></path></svg>
                <div className="text-sm text-gray-900">
                  {row.employee ? `${row.employee.firstName} ${row.employee.lastName}` : 'Unknown Employee'}
                </div>
              </div>
            ),
          },
        ] satisfies DataTableColumn<Todo>[])
      : []),
    {
      key: 'dueDate',
      header: 'Due Date',
      accessor: 'dueDate',
      sortable: true,
      render: (_value, row) => (
        <div className="flex items-center text-sm text-gray-900">
          <svg className="h-4 w-4 text-gray-400 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"></path></svg>
          {formatDate(row.dueDate)}
        </div>
      ),
    },
    {
      key: 'priority',
      header: 'Priority',
      accessor: 'priority',
      searchable: true,
      render: (_value, row) => (
        <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${getPriorityColor(row.priority)}`}>
          {row.priority}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      accessor: 'status',
      searchable: true,
      render: (_value, row) => (
        <select
          value={row.status}
          onChange={(e) => handleStatusChange(row._id, e.target.value as "Pending" | "In Progress" | "Completed")}
          className={`inline-flex items-center px-2 py-1 text-xs font-semibold rounded-full border-0 cursor-pointer ${getStatusColor(row.status)}`}
          style={{ backgroundColor: 'transparent' }}
        >
          <option value="Pending">Pending</option>
          <option value="In Progress">In Progress</option>
          <option value="Completed">Completed</option>
        </select>
      ),
    },
    ...(role !== 'Employee'
      ? ([
          {
            key: 'actions',
            header: 'Actions',
            type: 'actions',
            sortable: false,
            searchable: false,
            width: 100,
            render: (_value, row) => (
              <div className="flex items-center space-x-2">
                <button
                  onClick={() => handleEdit(row)}
                  className="text-blue-600 hover:text-blue-900"
                >
                  <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"></path></svg>
                </button>
                <button
                  onClick={() => handleDelete(row._id)}
                  className="text-red-600 hover:text-red-900"
                >
                  <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"></path></svg>
                </button>
              </div>
            ),
          },
        ] satisfies DataTableColumn<Todo>[])
      : []),
  ];

  return (
    <>
      {/* Filters */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6 mb-6">
        <div className="grid grid-cols-1 md:grid-cols-4 lg:grid-cols-6 gap-4 items-center">
          <select
            value={localStatusFilter}
            onChange={(e) => setLocalStatusFilter(e.target.value)}
            className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
          >
            <option value="all">All Status</option>
            <option value="Pending">Pending</option>
            <option value="In Progress">In Progress</option>
            <option value="Completed">Completed</option>
          </select>

          <select
            value={localPriorityFilter}
            onChange={(e) => setLocalPriorityFilter(e.target.value)}
            className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
          >
            <option value="all">All Priority</option>
            <option value="Low">Low</option>
            <option value="Medium">Medium</option>
            <option value="High">High</option>
          </select>

          <select
            value={localEmployeeFilter}
            onChange={(e) => setLocalEmployeeFilter(e.target.value)}
            className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
          >
            <option value="all">All Employees</option>
            {employees.map((employee) => (
              <option key={employee._id} value={employee._id}>
                {employee.firstName} {employee.lastName}
              </option>
            ))}
          </select>

          <button
            onClick={() => {
              setLocalSearchTerm("");
              setLocalStatusFilter("all");
              setLocalPriorityFilter("all");
              setLocalEmployeeFilter("all");
            }}
            className="flex items-center justify-center space-x-2 px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
            aria-label="Clear filters"
          >
            <span>Clear</span>
          </button>

          <button
            onClick={() => {
              setSearchTerm(localSearchTerm);
              setStatusFilter(localStatusFilter);
              setPriorityFilter(localPriorityFilter);
              setEmployeeFilter(localEmployeeFilter);
            }}
            className="flex items-center justify-center space-x-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
            aria-label="Apply filters"
          >
            <span>Apply</span>
          </button>
        </div>
      </div>

      {/* Todo List */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden">
        <div className="overflow-x-auto overflow-y-auto max-h-96">
          <DataTable
            columns={columns}
            data={filteredTodos}
            loading={loading}
            skeletonRows={5}
            searchable={false}
            sortable={false}
            pagination={false}
            stickyHeader
            emptyTitle="No todos found"
            emptyDescription={
              searchTerm || statusFilter !== "all" || priorityFilter !== "all"
                ? "Try adjusting your filters"
                : "Get started by creating a new todo."
            }
            emptyIcon={
              <svg className="mx-auto h-12 w-12 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7"></path></svg>
            }
          />
        </div>
      </div>
    </>
  );
}
