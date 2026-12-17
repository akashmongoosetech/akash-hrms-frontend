import React from "react";
import { CalendarCheck } from "lucide-react";
import EventTable from "../../components/event/EventTable";
import PageHeader from "../../components/common/PageHeader";

export default function EventsPage() {
  return (
    <div className="page-shell page-fade-in">
      <PageHeader
        title="Events"
        description="Plan and follow company events and the shared calendar."
        eyebrow="Employees"
        icon={CalendarCheck}
      />
      <EventTable />
    </div>
  );
}
