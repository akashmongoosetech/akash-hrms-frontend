import React from "react";
import { CalendarDays } from "lucide-react";
import HolidayTable from "../../components/holiday/HolidayTable";
import PageHeader from "../../components/common/PageHeader";

export default function HolidaysPage() {
  return (
    <div className="page-shell page-fade-in">
      <PageHeader
        title="Holidays"
        description="View the holiday calendar for the year."
        eyebrow="Office"
        icon={CalendarDays}
      />
      <HolidayTable />
    </div>
  );
}
