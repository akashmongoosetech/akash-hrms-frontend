import { Handshake } from 'lucide-react';
import ClientTable from '../../components/client/ClientTable';
import PageHeader from '../../components/common/PageHeader';

export default function ClientPage() {
  return (
    <div className="page-shell page-fade-in">
      <PageHeader
        title="Client Management"
        description="Manage client accounts and contact details."
        eyebrow="Projects"
        icon={Handshake}
      />
      <ClientTable />
    </div>
  );
}
