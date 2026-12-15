import React from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import SignupPage from './pages/auth/SignupPage';
import LoginPage from './pages/auth/LoginPage';
import ForgotPasswordPage from './pages/auth/ForgotPasswordPage';
import ResetPasswordPage from './pages/auth/ResetPasswordPage';
import Dashboard from './components/dashboard/Dashboard';
import UserManagement from './components/user/UserManagement';
import ProfileManagement from './components/user/ProfileManagement';
import ProtectedRoute from './components/common/ProtectedRoute';
import Layout from './components/common/Layout';
import EmployeesPage from './pages/employee/EmployeesPage';
import EmployeeAddPage from './pages/employee/EmployeeAddPage';
import EmployeeEditPage from './pages/employee/EmployeeEditPage';
import EmployeeViewPage from './pages/employee/EmployeeViewPage';
import DepartmentPage from './pages/department/DepartmentPage';
import HolidaysPage from './pages/holiday/HolidaysPage';
import EventsPage from './pages/event/EventsPage';
import ClientPage from './pages/client/ClientPage';
import ProjectPage from './pages/project/ProjectPage';
import StatisticsPage from './pages/common/StatisticsPage';
import ActivitiesPage from './pages/common/ActivitiesPage';
import ReportsPage from './pages/common/ReportsPage';
import GalleryPage from './pages/common/GalleryPage';
import TodoPage from './pages/common/TodoPage';
import LinkPage from './pages/common/LinkPage';
import TicketPage from './pages/ticket/TicketPage';
import TicketAddPage from './pages/ticket/TicketAddPage';
import TicketEditPage from './pages/ticket/TicketEditPage';
import TicketViewPage from './pages/ticket/TicketViewPage';
import AttendancePage from './pages/common/AttendancePage';
import AttendanceRegularizationPage from './pages/attendance/AttendanceRegularizationPage';
import LeavePage from './pages/common/LeavePage';
import PayrollPage from './pages/common/PayrollPage';
import RecruitmentPage from './pages/common/RecruitmentPage';
import PunchTime from './components/Punch/PunchTime';
import SaturdaySetting from './components/SaturdaySetting/SaturdaySetting';
import TeamTable from './components/common/TeamTable';
import AccountPage from './components/accounts/AccountPage';
import BlogViewPage from './pages/blog/BlogViewPage';
import BlogAddPage from './pages/blog/BlogAddPage';
import Blog from './components/AdminPanel/elements/Blog';
import AdminPanel from './components/AdminPanel/AdminPanel';
import ChatMain from './components/Chat/ChatMain';
import CoursesPage from './pages/courses/CoursesPage';
import CertificateVerificationPage from './pages/courses/CertificateVerificationPage';
import LearningPage from './pages/learning/LearningPage';
import CourseLearn from './components/Courses/CourseLearn';
import CourseLearnPage from './pages/courses/CourseLearnPage';
import PerformancePage from './pages/performance/PerformancePage';
import AdminTracking from './pages/tracking/AdminTracking';
import TrackingPage from './pages/tracking/TrackingPage';
import OnboardingPage from './pages/onboarding/OnboardingPage';
import ShiftsPage from './pages/shifts/ShiftsPage';
import QuizAdminPage from './pages/quiz/QuizAdminPage';
import EmployeeQuizPage from './pages/quiz/EmployeeQuizPage';
import QuizAddEdit from './components/AdminPanel/elements/QuizAddEdit';
import QuizAssign from './components/AdminPanel/elements/QuizAssign';
import TakeQuiz from './components/Quiz/TakeQuiz';
import MeetingsPage from './pages/meetings/MeetingsPage';
import MeetingJoinPage from './pages/meetings/MeetingJoinPage';
import MeetingHistoryPage from './pages/meetings/MeetingHistoryPage';
import './index.css';

function AppRoutes() {
  return (
    <BrowserRouter future={{ v7_relativeSplatPath: true }}>
      <Routes>
        <Route path="/signup" element={<SignupPage/>} />
        <Route path="/login" element={<LoginPage/>} />
        <Route path="/forgot-password" element={<ForgotPasswordPage/>} />
        <Route path="/reset-password/:token" element={<ResetPasswordPage/>} />
        <Route path="/" element={<LoginPage/>} />
        <Route path="/" element={
          <ProtectedRoute>
            <Layout />
          </ProtectedRoute>
        }>
          <Route path="/dashboard" element={<Dashboard/>} />
          <Route path="/users" element={
            <ProtectedRoute requiredRole="Admin">
              <UserManagement/>
            </ProtectedRoute>
          } />
          <Route path="/profile" element={<ProfileManagement/>} />
          <Route path="/employees" element={
            <ProtectedRoute requiredRole="Admin">
              <EmployeesPage/>
            </ProtectedRoute>
          } />
          <Route path="/employees/add" element={
            <ProtectedRoute requiredRole="Admin">
              <EmployeeAddPage/>
            </ProtectedRoute>
          } />
          <Route path="/employees/edit/:id" element={
            <ProtectedRoute requiredRole="Admin">
              <EmployeeEditPage/>
            </ProtectedRoute>
          } />
          <Route path="/employees/view/:id" element={
            <ProtectedRoute requiredRole="Admin">
              <EmployeeViewPage/>
            </ProtectedRoute>
          } />
          <Route path="/department" element={
            <ProtectedRoute requiredRole="Admin">
              <DepartmentPage/>
            </ProtectedRoute>
          } />
          <Route path="/holidays" element={<HolidaysPage/>} />
          <Route path="/events" element={<EventsPage/>} />
          <Route path="/client" element={<ClientPage/>} />
          <Route path="/project" element={<ProjectPage/>} />
          <Route path="/statistics" element={
            <ProtectedRoute requiredRole="Admin">
              <StatisticsPage/>
            </ProtectedRoute>
          } />
          <Route path="/activities" element={
            <ProtectedRoute requiredRole="Employee">
              <ActivitiesPage/>
            </ProtectedRoute>
          } />
          <Route path="/reports" element={<ReportsPage/>} />
          <Route path="/gallery" element={
            <ProtectedRoute requiredRole="Admin">
              <GalleryPage/>
            </ProtectedRoute>
          } />
          <Route path="/todo" element={
            <ProtectedRoute requiredRole="Admin">
              <TodoPage/>
            </ProtectedRoute>
          } />
          <Route path="/link" element={
            <ProtectedRoute requiredRole="Admin">
              <LinkPage/>
            </ProtectedRoute>
          } />
          <Route path="/tickets" element={
            <ProtectedRoute requiredRole="Employee">
              <TicketPage/>
            </ProtectedRoute>
          } />
          <Route path="/tickets/add" element={
            <ProtectedRoute requiredRole="Admin">
              <TicketAddPage/>
            </ProtectedRoute>
          } />
          <Route path="/tickets/edit/:id" element={
            <ProtectedRoute requiredRole="Employee">
              <TicketEditPage/>
            </ProtectedRoute>
          } />
          <Route path="/tickets/view/:id" element={
            <ProtectedRoute requiredRole="Employee">
              <TicketViewPage/>
            </ProtectedRoute>
          } />
          <Route path="/saturday-setting" element={
            <ProtectedRoute requiredRole="Admin">
              <SaturdaySetting/>
            </ProtectedRoute>
          } />
          <Route path="/team" element={
            <ProtectedRoute requiredRole="Admin">
              <TeamTable />
            </ProtectedRoute>
          } />
          <Route path="/accounts" element={
            <ProtectedRoute requiredRole="Admin">
              <AccountPage />
            </ProtectedRoute>
          } />
          <Route path="/blog" element={
            <ProtectedRoute requiredRole="Employee">
              <Blog />
            </ProtectedRoute>
          } />
          <Route path="/blog/:slug" element={
            <ProtectedRoute requiredRole="Employee">
              <BlogViewPage />
            </ProtectedRoute>
          } />
          <Route path="/blog-admin" element={
            <ProtectedRoute requiredRole="Admin">
              <AdminPanel />
            </ProtectedRoute>
          } />
          <Route path="/blogs/:slug" element={
            <ProtectedRoute requiredRole="Employee">
              <BlogViewPage />
            </ProtectedRoute>
          } />
          <Route path="/blogs/add" element={
            <ProtectedRoute requiredRole="Admin">
              <BlogAddPage />
            </ProtectedRoute>
          } />
          <Route path="/blogs/edit/:slug" element={
            <ProtectedRoute requiredRole="Admin">
              <BlogAddPage />
            </ProtectedRoute>
          } />
          <Route path="/attendance" element={
            <ProtectedRoute requiredRole="Employee">
              <AttendancePage/>
            </ProtectedRoute>
          } />
          <Route path="/attendance-regularization" element={
            <ProtectedRoute requiredRole="Employee">
              <AttendanceRegularizationPage/>
            </ProtectedRoute>
          } />
          <Route path="/leave" element={<LeavePage/>} />
          <Route path="/payroll" element={
            <ProtectedRoute requiredRole="Admin">
              <PayrollPage/>
            </ProtectedRoute>
          } />
          <Route path="/recruitment" element={
            <ProtectedRoute requiredRole="Admin">
              <RecruitmentPage/>
            </ProtectedRoute>
          } />
          <Route path="/punchtime" element={
            <ProtectedRoute requiredRole="Admin">
              <PunchTime/>
            </ProtectedRoute>
          } />
          <Route path="/punch" element={
            <ProtectedRoute requiredRole="Employee">
                <PunchTime/>
            </ProtectedRoute>
          } />
          <Route path="/alternate-saturday" element={
            <ProtectedRoute requiredRole="Admin">
              <SaturdaySetting/>
            </ProtectedRoute>
          } />
          <Route path="/chat" element={
            <ProtectedRoute requiredRole="Employee">
              <ChatMain />
            </ProtectedRoute>
          } />
          <Route path="/learning" element={
            <ProtectedRoute requiredRole="Employee">
              <LearningPage />
            </ProtectedRoute>
          } />
          <Route path="/learn" element={
            <ProtectedRoute requiredRole="Employee">
              <CourseLearn />
            </ProtectedRoute>
          } />
          <Route path="/learn/:id" element={
            <ProtectedRoute requiredRole="Employee">
              <CourseLearnPage />
            </ProtectedRoute>
          } />
          <Route path="/admin-course-panel" element={
            <ProtectedRoute requiredRole="Admin">
              <CoursesPage />
            </ProtectedRoute>
          } />
          <Route path="/certificate-verification/:certificateId?" element={<CertificateVerificationPage />} />
          <Route path="/performance" element={
            <ProtectedRoute requiredRole="Admin">
              <PerformancePage />
            </ProtectedRoute>
          } />
          <Route path="/employee-tracking" element={
            <ProtectedRoute requiredRole="Admin">
              <AdminTracking />
            </ProtectedRoute>
          } />
          <Route path="/my-tracking" element={
            <ProtectedRoute requiredRole="Employee">
              <TrackingPage />
            </ProtectedRoute>
          } />
          <Route path="/onboarding" element={
            <ProtectedRoute requiredRole="Admin">
              <OnboardingPage />
            </ProtectedRoute>
          } />
          <Route path="/shifts" element={
            <ProtectedRoute requiredRole="Admin">
              <ShiftsPage />
            </ProtectedRoute>
          } />
          <Route path="/quiz-admin" element={
            <ProtectedRoute requiredRole="Admin">
              <QuizAdminPage />
            </ProtectedRoute>
          } />
          <Route path="/quiz-admin/add" element={
            <ProtectedRoute requiredRole="Admin">
              <QuizAddEdit />
            </ProtectedRoute>
          } />
          <Route path="/quiz-admin/edit/:id" element={
            <ProtectedRoute requiredRole="Admin">
              <QuizAddEdit />
            </ProtectedRoute>
          } />
          <Route path="/quiz-admin/assign" element={
            <ProtectedRoute requiredRole="Admin">
              <QuizAssign />
            </ProtectedRoute>
          } />
          <Route path="/quiz" element={
            <ProtectedRoute requiredRole="Employee">
              <EmployeeQuizPage />
            </ProtectedRoute>
          } />
          <Route path="/quiz/take/:quizId" element={
            <ProtectedRoute requiredRole="Employee">
              <TakeQuiz />
            </ProtectedRoute>
          } />
          <Route path="/meetings" element={
            <ProtectedRoute requiredRole="Employee">
              <MeetingsPage />
            </ProtectedRoute>
          } />
          <Route path="/meetings/history" element={
            <ProtectedRoute requiredRole="Employee">
              <MeetingHistoryPage />
            </ProtectedRoute>
          } />
        </Route>
        {/* Public on purpose: guests with a valid meeting link must be able to
            join without an HRMS login. Must stay outside ProtectedRoute. */}
        <Route path="/meeting/join/:meetingId" element={<MeetingJoinPage />} />
      </Routes>
    </BrowserRouter>
  );
}

createRoot(document.getElementById('root')!).render(<AppRoutes />);
