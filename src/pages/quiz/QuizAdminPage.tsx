import React from 'react';
import { ClipboardList } from 'lucide-react';
import QuizAdminTable from '../../components/AdminPanel/elements/QuizAdminTable';
import PageHeader from '../../components/common/PageHeader';

const QuizAdminPage: React.FC = () => {
  return (
    <div className="page-shell page-fade-in">
      <PageHeader
        title="Quiz Admin"
        description="Create quizzes, manage questions and assign them to employees."
        eyebrow="Learning"
        icon={ClipboardList}
      />
      <QuizAdminTable />
    </div>
  );
};

export default QuizAdminPage;
