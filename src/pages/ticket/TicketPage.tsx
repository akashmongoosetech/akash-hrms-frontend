import React from 'react';
import { Ticket } from 'lucide-react';
import TicketTable from "../../components/ticket/TicketTable";
import PageHeader from '../../components/common/PageHeader';

const TicketPage: React.FC = () => {
  return (
    <div className="page-shell page-fade-in">
      <PageHeader
        title="Tickets"
        description="Create, track and resolve support tickets."
        eyebrow="Projects"
        icon={Ticket}
      />
      <TicketTable />
    </div>
  );
};

export default TicketPage;
