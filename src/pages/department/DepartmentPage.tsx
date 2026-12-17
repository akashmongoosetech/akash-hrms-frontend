import React from "react";
import { Building2 } from "lucide-react";
import DepartmentTable from "../../components/department/DepartmentTable";
import PageHeader from "../../components/common/PageHeader";

export default function DepartmentPage() {
  return (
    <div className="page-shell page-fade-in">
      <PageHeader
        title="Departments"
        description="Organise teams and department heads."
        eyebrow="Office"
        icon={Building2}
      />
      <DepartmentTable />
    </div>
  );
}
