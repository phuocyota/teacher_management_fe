import { Link, Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom';
import { PageHeader } from '../components/ui';
import { AccountsPage } from '../features/accounts/AccountsPage';
import { AssignLecturesPage } from '../features/assign/AssignLecturesPage';
import { AttemptsPage } from '../features/attempts/AttemptsPage';
import { LoginPage } from '../features/auth/LoginPage';
import { DownloadLogsPage } from '../features/download-logs/DownloadLogsPage';
import { ExamDetailPage } from '../features/exams/ExamDetailPage';
import { ExamListPage } from '../features/exams/ExamListPage';
import { IntroPage } from '../features/intro/IntroPage';
import { LectureAdminPage } from '../features/lecture-admin/LectureAdminPage';
import { ClassGridPage, LectureListPage, MonthGridPage } from '../features/lesson-plan/LessonPlanPages';
import { LoginLogsPage } from '../features/login-logs/LoginLogsPage';
import { MyAccountPage } from '../features/me/MyAccountPage';
import { SchoolsPage } from '../features/schools/SchoolsPage';
import { AdminLayout } from './AdminLayout';
import { useSession } from './session';

function RequireAuth() {
  const session = useSession();
  const location = useLocation();
  return session ? <Outlet /> : <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
}

export function AppRoutes() {
  return <Routes>
    <Route path="/login" element={<LoginPage />} />
    <Route element={<RequireAuth />}>
      <Route element={<AdminLayout />}>
        <Route index element={<Navigate to="/gioi-thieu" replace />} />
        <Route path="gioi-thieu" element={<IntroPage />} />
        <Route path="tai-khoan" element={<MyAccountPage />} />
        <Route path="giao-an" element={<ClassGridPage />} />
        <Route path="giao-an/:classId" element={<MonthGridPage />} />
        <Route path="giao-an/:classId/khoa/:courseId" element={<LectureListPage />} />
        <Route path="bai-giang" element={<LectureAdminPage />} />
        <Route path="lich-su-tai" element={<DownloadLogsPage />} />
        <Route path="quan-ly-tai-khoan" element={<AccountsPage />} />
        <Route path="lich-su-dang-nhap" element={<LoginLogsPage />} />
        <Route path="truong-hoc" element={<SchoolsPage />} />
        <Route path="de-thi" element={<ExamListPage />} />
        <Route path="de-thi/:examSetId" element={<ExamDetailPage />} />
        <Route path="bai-thi" element={<AttemptsPage />} />
        <Route path="giao-bai" element={<AssignLecturesPage />} />
        <Route path="*" element={<PageHeader title="Không tìm thấy trang"><Link className="button" to="/gioi-thieu">Về trang giới thiệu</Link></PageHeader>} />
      </Route>
    </Route>
  </Routes>;
}
