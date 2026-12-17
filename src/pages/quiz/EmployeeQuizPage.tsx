import React from 'react';
import { HelpCircle } from 'lucide-react';
import EmployeeQuizList from '../../components/Quiz/EmployeeQuizList';
import PageHeader from '../../components/common/PageHeader';

const EmployeeQuizPage: React.FC = () => {
  return (
    <div className="page-shell page-fade-in">
      <PageHeader
        title="My Quizzes"
        description="Take assigned quizzes and review your results."
        eyebrow="Learning"
        icon={HelpCircle}
      />
      <EmployeeQuizList />
    </div>
  );
};

export default EmployeeQuizPage;
