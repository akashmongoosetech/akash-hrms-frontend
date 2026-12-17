import React from "react";
import { UserPlus } from "lucide-react";
import CandidateTable from "../../components/common/CandidateTable";
import PageHeader from "../../components/common/PageHeader";

export default function RecruitmentPage() {
  return (
    <div className="page-shell page-fade-in">
      <PageHeader
        title="Recruitment"
        description="Manage candidate requirements and hiring pipeline."
        eyebrow="Office"
        icon={UserPlus}
      />
      <CandidateTable />
    </div>
  );
}
