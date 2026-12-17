import React from "react";
import { CalendarRange } from "lucide-react";
import LeaveTable from "../../components/common/LeaveTable";
import PageHeader from "../../components/common/PageHeader";

export default function LeavePage() {
  return (
    <div className="page-shell page-fade-in">
      <PageHeader
        title="Leave Management"
        description="Apply for leave, review requests and track balances."
        eyebrow="Employees"
        icon={CalendarRange}
      />
      <LeaveTable />
    </div>
  );
}
