import { FolderKanban } from 'lucide-react';
import ProjectTable from '../../components/project/ProjectTable';
import PageHeader from '../../components/common/PageHeader';

export default function ProjectPage() {
  return (
    <div className="page-shell page-fade-in">
      <PageHeader
        title="Project Management"
        description="Track projects, clients and delivery status."
        eyebrow="Projects"
        icon={FolderKanban}
      />
      <ProjectTable />
    </div>
  );
}
