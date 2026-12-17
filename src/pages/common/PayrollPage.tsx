import React from "react";
import { Wallet } from "lucide-react";
import PayrollTable from "../../components/common/PayrollTable";
import PageHeader from "../../components/common/PageHeader";

export default function PayrollPage() {
  return (
    <div className="page-shell page-fade-in">
      <PageHeader
        title="Payroll"
        description="Review employee salary information and payment details."
        eyebrow="Office"
        icon={Wallet}
      />
      <PayrollTable />
    </div>
  );
}
