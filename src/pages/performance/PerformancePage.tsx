import React from 'react';
import { BarChart2 } from 'lucide-react';
import AppraisalTable from '../../components/performance/AppraisalTable';
import PageHeader from '../../components/common/PageHeader';

const PerformancePage: React.FC = () => {
  return (
    <div className="page-shell page-fade-in">
      <PageHeader
        title="Performance Management"
        description="Review appraisals and track employee performance."
        eyebrow="Employees"
        icon={BarChart2}
      />
      <AppraisalTable />
    </div>
  );
};

export default PerformancePage;
