import React, { useState } from 'react';
import { Users, CheckCircle, Calendar, PowerOff, Search } from 'lucide-react';
import EmployeeTable from '../../components/employee/EmployeeTable';
import PageHeader from '../../components/common/PageHeader';
import StatCard, { type StatTone } from '../../components/common/StatCard';

interface EmployeeStat {
  label: string;
  value: string | number;
  tone: StatTone;
  icon: React.ComponentType<{ className?: string }>;
}

const employeeStats: EmployeeStat[] = [
  { label: 'Total Employees', value: 124, tone: 'primary', icon: Users },
  { label: 'Active', value: 96, tone: 'success', icon: CheckCircle },
  { label: 'On Leave', value: 21, tone: 'info', icon: Calendar },
  { label: 'Offline', value: 7, tone: 'danger', icon: PowerOff },
];

const EmployeesPage: React.FC = () => {
  const [searchTerm, setSearchTerm] = useState('');

  const filteredStats = employeeStats.filter(
    (stat) =>
      String(stat.value).includes(searchTerm) ||
      stat.label.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="page-shell page-fade-in">
      <PageHeader
        title="Employees"
        description="Manage employee records and tracking."
        eyebrow="Employees"
        icon={Users}
        actions={
          <div className="relative w-full sm:w-72">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input
              type="text"
              placeholder="Search employees..."
              className="h-10 w-full rounded-lg border border-input bg-background pl-9 pr-3 text-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              disabled
            />
          </div>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {filteredStats.map((stat, index) => (
          <StatCard
            key={index}
            label={stat.label}
            value={stat.value}
            icon={stat.icon}
            tone={stat.tone}
          />
        ))}
      </div>

      <div className="surface-card overflow-hidden">
        <EmployeeTable />
      </div>
    </div>
  );
};

export default EmployeesPage;
